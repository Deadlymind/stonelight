// Browser-only acquisition. Never sends a recording or a frame off the device.
export const FRAME_COUNT = 40
const LIMIT = 256 * 1024 * 1024

function wait(video, event, signal, timeout=9000) {
  return new Promise((resolve,reject)=>{
    const done = error => {
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
      video.removeEventListener(event,ready)
      video.removeEventListener('error',failed)
      if (error) reject(error)
      else resolve()
    }
    const ready=()=>done(), failed=()=>done(Error('decode')), abort=()=>done(Error('abort'))
    const timer = setTimeout(failed,timeout)
    video.addEventListener(event,ready,{once:true})
    video.addEventListener('error',failed,{once:true})
    signal.addEventListener('abort',abort,{once:true})
    if(signal.aborted) abort()
  })
}

function sampler(video) {
  const w=video.videoWidth||video.naturalWidth, h=video.videoHeight||video.naturalHeight
  if(Math.min(w,h)<64 || Math.max(w,h)/Math.min(w,h)>6) throw Error('dimensions')
  const scale = Math.min(1, Math.sqrt(480000/(w*h)), 1024/Math.max(w,h))
  const canvas=document.createElement('canvas')
  const width=canvas.width=Math.round(w*scale), height=canvas.height=Math.round(h*scale)
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const frames = []
  let tint=null
  function add(source=video) {
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,width,height)
    ctx.drawImage(source,0,0,width,height)
    const rgba=ctx.getImageData(0,0,width,height).data
    const grey=new Uint8Array(width*height)
    for(let i=0; i<grey.length; i++) {
      const j=4*i
      grey[i]=(rgba[j]*54+rgba[j+1]*183+rgba[j+2]*19)>>8
    }
    if (!frames.length) tint=rgba
    frames.push(grey)
  }
  return {add,data:()=>({frames,width,tint})}
}

export async function readPhotos(files,signal,progress) {
  if(files.length<4||files.length>40)throw Error('photoCount')
  if(files.reduce((n,f)=>n+f.size,0)>LIMIT)throw Error('photoSize')
  let grab,w,h
  const sort=new Intl.Collator('en',{numeric:true})
  for(const file of [...files].sort((a,b)=>sort.compare(a.name,b.name))){
    signal.throwIfAborted()
    if(!file.size||file.size>32*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type))throw Error('photoFormat')
    const img=new Image()
    const url=URL.createObjectURL(file)
    try{
      img.src=url
      try{await img.decode()}catch{throw Error('photoFormat')}
      signal.throwIfAborted()
      if(img.naturalWidth*img.naturalHeight>32e6)throw Error('photoSize')
      if(!grab){
        w=img.naturalWidth; h=img.naturalHeight
        grab=sampler(img)
      }
      if(w!==img.naturalWidth||h!==img.naturalHeight)throw Error('photoDimensions')
      grab.add(img)
      progress(grab.data().frames.length)
    }finally{
      img.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }
  return grab.data()
}

export async function readFile(file, signal, progress) {
  if (file.size>LIMIT) throw Error('size')
  if (!file.size || (file.type && !file.type.startsWith('video/'))) throw Error('decode')
  const video=document.createElement('video')
  video.muted=true
  video.playsInline=true
  video.preload='auto'
  const url=URL.createObjectURL(file)
  try {
    const ready=wait(video,'loadeddata',signal)
    video.src=url
    await ready
    // Some WebM recordings omit the duration. Seeking to the end reveals it.
    if (!Number.isFinite(video.duration)) {
      const end=wait(video,'seeked',signal)
      video.currentTime=1e6
      await end
    }
    const duration=video.duration
    if(!Number.isFinite(duration) || duration<1 || duration>120) throw Error('length')
    const grab=sampler(video)
    for(let k=0; k<FRAME_COUNT; k++) {
      const seek=wait(video,'seeked',signal)
      video.currentTime=duration*(k+.02)/FRAME_COUNT
      await seek
      grab.add()
      progress(k+1)
    }
    return grab.data()
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

export function stopCamera(video) {
  video.srcObject?.getTracks().forEach(track=>track.stop())
  video.srcObject=null
}

export async function camera(video, signal) {
  if (!navigator.mediaDevices?.getUserMedia) throw Error('secure')
  const stream=await navigator.mediaDevices.getUserMedia({
    audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}
  })
  if (signal.aborted) {
    stream.getTracks().forEach(t=>t.stop())
    throw Error('abort')
  }
  signal.addEventListener('abort',()=>stopCamera(video),{once:true})
  video.srcObject=stream
  await video.play()
}

// Keep only 40 reduced frames in memory. No intermediate movie, microphone
// or device storage. Cancel if the tab sleeps and the guided orbit is lost.
export function record(video, signal, progress) {
  const grab=sampler(video)
  const start=performance.now()
  return new Promise((resolve,reject)=>{
    let next=0
    const abort=()=>reject(Error('abort'))
    signal.addEventListener('abort',abort,{once:true})
    function tick() {
      if(signal.aborted) return
      const t=(performance.now()-start)/20000
      if(video.srcObject?.getVideoTracks()[0]?.readyState!=='live' || t-next/FRAME_COUNT>.045) {
        reject(Error('interrupted'))
        return
      }
      if (next<FRAME_COUNT && t>=next/FRAME_COUNT) {
        try { grab.add() } catch { reject(Error('interrupted')); return }
        next++
      }
      progress(Math.min(1,t))
      if (t<1) requestAnimationFrame(tick)
      else {
        signal.removeEventListener('abort',abort)
        resolve(grab.data())
      }
    }
    tick()
  })
}

export function processFilm({frames,width,tint},signal) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
    const finish=()=>{
      worker.terminate()
      signal.removeEventListener('abort',abort)
    }
    const abort=()=>{finish();reject(Error('abort'))}
    signal.addEventListener('abort',abort,{once:true})
    worker.onerror=()=>{finish();reject(Error('process'))}
    worker.onmessage=({data})=>{
      finish()
      if (data.error) reject(Error(data.error))
      else resolve({...data,tint})
    }
    worker.postMessage({frames,width},frames.map(f=>f.buffer))
  })
}
