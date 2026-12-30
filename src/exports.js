export function download(blob,name){
  const link=document.createElement('a')
  link.download=name
  link.href=URL.createObjectURL(blob)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}

// Keep the pixels untouched. Add a separate band only when there are notes.
// Wrap at word boundaries, then at graphemes for long unbroken inscriptions.
export function annotate(canvas,lines){
  if(!lines.length)return canvas
  const target=document.createElement('canvas')
  target.width=Math.max(640,canvas.width)
  const font=Math.max(20,Math.round(target.width/36)),lineHeight=Math.ceil(font*1.55)
  const ctx=target.getContext('2d')
  const set=()=>ctx.font=font+'px system-ui,sans-serif'
  set()
  const rows=[]
  const segments=new Intl.Segmenter(document.documentElement.lang)
  for(const line of lines)for(const para of line.split('\n')){
    let row=''
    const fits=s=>ctx.measureText(s).width<=target.width-2*font
    for(const part of para.split(/(\s+)/)){
      if(!fits(row+part)){
        rows.push(row)
        row=''
      }
      if(fits(part))row+=part
      else for(const {segment} of segments.segment(part)){
        if(!fits(row+segment)){rows.push(row);row=''}
        row+=segment
      }
    }
    rows.push(row)
  }
  target.height=canvas.height+lineHeight*rows.length+font*2
  ctx.fillStyle='#24241e'
  ctx.fillRect(0,0,target.width,target.height)
  ctx.drawImage(canvas,(target.width-canvas.width)/2,0)
  ctx.fillStyle='#fff'
  set()
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  rows.forEach((line,i)=>{
    ctx.direction=/^[^\p{Letter}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(line)?'rtl':'ltr'
    ctx.fillText(line,target.width/2,canvas.height+font+lineHeight*(i+.5))
  })
  return target
}

export async function movie(w,h,draw,signal,progress){
  const canvas=document.createElement('canvas')
  if(!canvas.captureStream||!globalThis.MediaRecorder)throw Error('movie')
  const ratio=Math.min(1,900/Math.max(w,h))
  canvas.width=Math.round(w*ratio/2)*2
  canvas.height=Math.round(h*ratio/2)*2
  const ctx=canvas.getContext('2d')
  const stream=canvas.captureStream(20)
  let recorder
  try{
    const type=['video/webm;codecs=vp8','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
    if(!type)throw Error('movie')
    recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:4000000})
    const blobs=[]
    recorder.ondataavailable=e=>{if(e.data.size)blobs.push(e.data)}
    let failed=false
    recorder.onerror=()=>{failed=true}
    const done=new Promise(resolve=>recorder.onstop=resolve)
    recorder.start()
    const start=performance.now()
    for(let i=0;i<=72;i++){
      if(failed||signal.aborted||recorder.state!=='recording')throw Error('movie')
      ctx.drawImage(draw(i*5),0,0,canvas.width,canvas.height)
      progress(i)
      await new Promise(r=>setTimeout(r,Math.max(15,start+(i+1)*65-performance.now())))
    }
    recorder.stop()
    await done
    if(failed||!blobs.length)throw Error('movie')
    return new Blob(blobs,{type:type.split(';')[0]})
  }finally{
    if(recorder?.state==='recording')recorder.stop()
    stream.getTracks().forEach(t=>t.stop())
  }
}
