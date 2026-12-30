import {mountFrame,modern} from './frame.mjs'
import {library,pack,unpack} from './storage.js'
import {download,annotate,movie} from './exports.js'
import {text,t,plural,decimal,translate} from './words.js'
import {shade} from './surface.js'
const {example}=await import(modern?'./new/medallion.js':'./example.js')
import {camera, stopCamera, readFile, record, processFilm, readPhotos} from './film.js'

const $=id=>document.getElementById(id)
const icons={
  globe:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M2 12H22 M12 2C6 6 6 18 12 22C18 18 18 6 12 2',
  design:'M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3 M3 9H21 M10 9V21',
  photos:'M6 16V5Q6 3 8 3H19Q21 3 21 5V15Q21 17 19 17H6 M6 15L12 9L15 12L17 10L21 14 M3 7V19Q3 21 5 21H17 M10 7H11',
  notes:'M5 3H19V21H5Z M9 8H15 M9 12H15 M9 16H12',
  film:'M3 4H21V20H3Z M7 4V20 M17 4V20 M3 9H7 M3 15H7 M17 9H21 M17 15H21',
  night:'M21 14A10 10 0 0 1 10 3A10 10 0 1 0 21 14Z',
  question:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M9 9A3 3 0 1 1 14 11L12 13V14 M12 17H12.01',
  sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12 M12 1V4 M12 20V23 M1 12H4 M20 12H23 M4 4L6 6 M18 18L20 20 M20 4L18 6 M6 18L4 20',
  video:'M4 5H13Q15 5 15 7V17Q15 19 13 19H4Q2 19 2 17V7Q2 5 4 5 M15 10L22 6V18L15 14',
  folder:'M2 17V6Q2 4 4 4H9L12 7H20Q22 7 22 9V11 M2 18L5 11H23L20 19Q20 20 18 20H4Q2 20 2 18',
  shield:'M12 2L21 6V11Q21 18 12 22Q3 18 3 11V6Z M8 12L11 15L16 9',
  undo:'M8 4L3 9L8 14 M3 9H15A6 6 0 0 1 15 21H10',
  download:'M12 2V15 M6 9L12 15L18 9 M3 15V20Q3 21 4 21H20Q21 21 21 20V15'
}
$('help').setAttribute('aria-label',text.guide)
translate()
document.querySelectorAll('[data-icon]').forEach(el=>{
  el.setAttribute('aria-hidden','true')
  el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[el.dataset.icon]+'"/></svg>'
})
document.querySelector('.modes').setAttribute('aria-label',text.view)
for(const [name,body] of text.steps){
  const li=document.createElement('li'), title=document.createElement('strong')
  title.textContent=name
  li.append(title,body)
  document.querySelector('ol').append(li)
}
$('help').onclick=()=>$('guide').showModal()
$('closeGuide').onclick=()=>$('guide').close()

const stone=$('stone'), ctx=stone.getContext('2d')
stone.setAttribute('aria-label',text.light)
const controls=$('controls'), angle=$('angle'), gain=$('gain'), dial=$('dial')
const source=$('source'), status=$('status')
let model, image, mode='relight', pending=0
let point={x:.22,y:.22}

for(let i=0;i<72;i++){
  const line=document.createElementNS('http://www.w3.org/2000/svg','path')
  line.setAttribute('d','M100 3V'+(i%9===0?17:i%3===0?12:8))
  line.setAttribute('transform','rotate('+i*5+' 100 100)')
  if(i%9===0) line.setAttribute('class','major')
  $('rose').append(line)
}

function render(image,mode,degrees,point){
  const original=mode==='original', color=mode!=='shape'
  const {w,h,tint,demo}=model
  const data=image.data
  if(original) data.set(tint)
  else {
    const values=shade(model,degrees,+gain.value,color)
    const px=point.x*w,py=point.y*h
    for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++){
      const j=4*i
      let value=values[i]
      if(!color){
        data[j]=data[j+1]=data[j+2]=value
      } else {
        // Preserve the source hue while discarding first-frame brightness.
        // Only the fictional tablet has a falloff for its warm point light.
        const luma=Math.max(12,.2126*tint[j]+.7152*tint[j+1]+.0722*tint[j+2])
        if(demo){
          const d=((x-px)**2+(y-py)**2)/(w*w)
          value=(value*.92+10)*(.42+.8/(1+4.7*d))
        }
        const s=value/luma
        data[j]=tint[j]*s
        data[j+1]=tint[j+1]*s
        data[j+2]=tint[j+2]*s
      }
      data[j+3]=demo?tint[j+3]:255
    }
  }
}
function paint(){
  pending=0
  render(image,mode,+angle.value,point)
  ctx.putImageData(image,0,0)
  $('surface').hidden=false
  document.querySelector('.preview').hidden=true
}
function draw(){
  if(!loading)remember()
  $('spot').style.left=point.x*100+'%'
  $('spot').style.top=point.y*100+'%'
  $('deg').value=t('directionValue',{degrees:+angle.value})
  $('multiple').value=t('gainValue',{multiple:decimal.format(+gain.value)})
  dial.style.setProperty('--rotation',angle.value+'deg')
  for(const input of [angle,gain]){
    const pct=100*(input.value-input.min)/(input.max-input.min)
    input.style.setProperty('--filled',pct+'%')
  }
  if(!pending) pending=requestAnimationFrame(paint)
}
function fromAngle(){
  const a=angle.value*Math.PI/180
  point={x:.5+.39*Math.sin(a),y:.5-.39*Math.cos(a)}
  draw()
}
function choose(next){
  mode=next
  const fixed=mode==='original'
  for(const btn of document.querySelectorAll('.modes button'))
    btn.setAttribute('aria-pressed',btn.id===next)
  angle.disabled=gain.disabled=fixed
  $('movie').hidden=fixed
  controls.classList.toggle('inactive',fixed)
  stone.tabIndex=fixed?-1:0
  $('spot').hidden=fixed
  $('hint').textContent=fixed?(model.demo?text.dayHint:text.originalHint):text.drag
  draw()
}
for(const [i,label] of text.positions.entries())$('firstLight').add(new Option(label,i*90))
$('firstLight').onchange=$('orbit').onchange=()=>{
  model.start=+$('firstLight').value
  model.reverse=$('orbit').value==='-1'
  draw()
}
function show(data,state={}){
  loading=true
  data.start=state.start??0
  data.reverse=state.reverse??false
  model=data
  document.querySelector('.stage').classList.toggle('sample',!!data.demo)
  const ratio=data.w/data.h
  const frame=Math.max(.84,Math.min(1.6,ratio))
  document.querySelector('.stage').style.setProperty('--ratio',frame)
  document.querySelector('.stage').style.aspectRatio=frame
  $('surface').style.width=Math.min(100,100*ratio/frame)+'%'
  stone.width=data.w
  stone.height=data.h
  image=ctx.createImageData(data.w,data.h)
  source.textContent=data.demo?text.sample:plural('frames',data.count)
  $('reset').hidden=$('remove').hidden=active==='example'
  $('path').hidden=!!data.demo
  $('shaky').hidden=!data.shaky
  $('firstLight').value=data.start||0
  $('orbit').value=data.reverse?-1:1
  angle.value=state.angle??315
  gain.value=state.gain??2.2
  for(const key of ['reading','place','date'])$(key).value=state[key]||''
  fromAngle()
  if(state.point)point=state.point
  choose(state.mode||'relight')
  loading=false
}
function pointer(el,callback){
  function update(e) {
    if(mode==='original') return
    const r=el.getBoundingClientRect()
    const unit=v=>Math.min(.98,Math.max(.02,v))
    const x=unit((e.clientX-r.left)/r.width), y=unit((e.clientY-r.top)/r.height)
    angle.value=Math.round((Math.atan2(x-.5,.5-y)*180/Math.PI+360)%360)
    callback({x,y})
  }
  el.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || mode==='original') return
    el.setPointerCapture(e.pointerId)
    update(e)
  }
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)) update(e)}
}
pointer(stone,p=>{point=p;draw()})
pointer(dial,fromAngle)
stone.onkeydown=e=>{
  if(mode==='original') return
  const delta=({ArrowLeft:-5,ArrowRight:5,ArrowUp:1,ArrowDown:-1})[e.key]
  if(!delta) return
  e.preventDefault()
  if(Math.abs(delta)===5) angle.value=(+angle.value+delta+360)%360
  else gain.value=+gain.value+.1*delta
  fromAngle()
  status.textContent=t('values',{direction:$('deg').value,strength:$('multiple').value})
}
angle.oninput=fromAngle
gain.oninput=draw
for(const btn of document.querySelectorAll('.modes button')) btn.onclick=()=>choose(btn.id)
let book,active,previous,loading=true
function settings(){
  return {mode,angle:+angle.value,gain:+gain.value,point,start:model.start||0,reverse:!!model.reverse,
    reading:$('reading').value,place:$('place').value,date:$('date').value}
}
function remember(surface){
  if(loading||!active)return
  book.write({id:active,settings:settings(),sample:!!model.demo},{active,previous},surface)
}
function refresh(){
  $('undo').hidden=!previous
  $('kept').replaceChildren()
  $('trash').replaceChildren()
  const list=[...book.rows.values()].sort((a,b)=>b.changed-a.changed)
  for(const row of list){
    if(row.id==='example')continue
    const {reading,place}=row.settings
    const changed=new Intl.DateTimeFormat(document.documentElement.lang,{dateStyle:'medium',timeStyle:'medium'}).format(row.changed)
    const label=new Intl.ListFormat(document.documentElement.lang,{type:'unit'}).format([place||reading.slice(0,36)||text.yours,changed])
    const menu=$(row.removed?'trash':'kept')
    menu.add(new Option(label,row.id))
  }
  for(const id of ['kept','trash'])$(id+'Row').hidden=!$(id).length
}
for(const id of ['reading','place','date'])$(id).oninput=()=>{remember();refresh()}
function openNew(surface,state){
  previous=active
  active=crypto.randomUUID()
  show(surface,state)
  remember(surface)
  refresh()
}
async function select(id,initial=false,remove=false){
  if(!initial&&(loading||active===id))return
  loading=true
  $('tool').inert=true
  try{
    const row=book.rows.get(id)
    const subject=id==='example'?example():await book.read(id)
    if(!subject)throw Error('file')
    if(remove)book.write({...book.rows.get(active),removed:true})
    if(!initial)previous=active
    active=id
    show(subject,row?.settings)
    if(!initial)remember()
    refresh()
  }catch{
    if(initial){
      active='example'
      show(example())
      refresh()
    }
    error(text.errors.file)
  }finally{
    loading=false
    $('tool').inert=false
  }
  if(!initial)stone.focus()
}
$('reset').onclick=()=>select('example')
$('remove').onclick=()=>select('example',false,true)
$('undo').onclick=()=>select(previous)
$('reopen').onclick=()=>select($('kept').value)
$('restore').onclick=()=>select($('trash').value)
$('backup').onclick=()=>download(pack(model,settings()),'stonelight.stone')
$('import').onclick=()=>$('archive').click()
$('archive').onchange=async e=>{
  const [file]=e.target.files
  e.target.value=''
  if(!file)return
  const signal=begin(text.opening,text.local)
  try{
    const data=await unpack(file)
    if(!signal.aborted){
      openNew(data.stone,data.settings)
      end()
      stone.focus()
    }
  }catch{
    if(!signal.aborted){end();error(text.errors.file)}
  }
}
$('photos').onclick=()=>$('photoGuide').showModal()
$('closePhotos').onclick=()=>$('photoGuide').close()
$('choosePhotos').onclick=()=>{$('photoGuide').close();$('pictures').click()}
$('pictures').onchange=async e=>{
  const files=[...e.target.files]
  e.target.value=''
  if(!files.length)return
  const signal=begin(text.loadingPhotos,text.local)
  $('progress').max=files.length
  $('progress').hidden=false
  try{
    const data=await readPhotos(files,signal,n=>$('progress').value=n)
    await analyze(data,signal)
  }catch(e){fail(e,signal)}
}
$('save').onclick=()=>{
  if(pending){cancelAnimationFrame(pending);paint()}
  const {reading,place,date}=settings()
  const stamp=date?new Intl.DateTimeFormat(document.documentElement.lang,{timeZone:'UTC',dateStyle:'long'}).format(new Date(date)):''
  const name='stonelight-'+mode+'.png'
  const lines=[reading.trim(),place.trim(),stamp,model.shaky?text.shaky:''].filter(Boolean)
  annotate(stone,lines).toBlob(blob=>{
    if(!blob){error(text.savingFailed);return}
    download(blob,name)
    status.textContent=text.saved
  },'image/png')
}
$('movie').onclick=async()=>{
  const signal=begin(text.rendering,text.movieHint)
  $('progress').hidden=false
  $('progress').max=72
  const temp=document.createElement('canvas')
  temp.width=model.w
  temp.height=model.h
  const pen=temp.getContext('2d'), frame=pen.createImageData(model.w,model.h)
  function drawTurn(delta){
    const degrees=(+angle.value+delta)%360
    const a=degrees*Math.PI/180
    render(frame,mode,degrees,{x:.5+.39*Math.sin(a),y:.5-.39*Math.cos(a)})
    pen.putImageData(frame,0,0)
    return temp
  }
  try{
    const blob=await movie(model.w,model.h,drawTurn,signal,n=>$('progress').value=n)
    if(signal.aborted)return
    end()
    download(blob,blob.type==='video/mp4'?'stonelight.mp4':'stonelight.webm')
    status.textContent=text.movieReady
  }catch{fail(Error('movie'),signal)}
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&task&&phase.textContent===text.rendering){end();error(text.errors.movie)}
})

const capture=$('capture'), video=$('camera'), message=$('message'), phase=$('phase')
let task
function error(msg){
  $('error').textContent=msg
  $('error').parentElement.hidden=!msg
}
$('dismiss').onclick=()=>error('')
function begin(title,description){
  error('')
  task=new AbortController()
  $('progress').max=40
  phase.textContent=title
  message.textContent=description
  $('start').hidden=$('preview').hidden=$('progress').hidden=true
  $('progress').value=0
  $('ring').style.transform='rotate(0deg)'
  capture.showModal()
  return task.signal
}
function end(){
  task?.abort()
  task=null
  stopCamera(video)
  capture.close()
}
$('cancel').onclick=end
capture.oncancel=e=>{e.preventDefault();end()}
window.addEventListener('pagehide',()=>{if(task) end()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && task && video.srcObject){end();error(text.errors.interrupted)}
})
function fail(e,signal){
  if(signal.aborted) return
  end()
  const denial=['NotAllowedError','SecurityError'].includes(e.name)
  error(denial?text.errors.denied:text.errors[e.message]||text.errors.camera)
}
async function analyze(data,signal){
  if(signal.aborted) return
  stopCamera(video)
  $('preview').hidden=true
  $('progress').hidden=false
  $('progress').removeAttribute('value')
  phase.textContent=text.finish
  message.textContent=text.local
  const result=await processFilm(data,signal)
  if(signal.aborted) return
  openNew(result)
  end()
  stone.focus()
}
$('film').onclick=async()=>{
  const signal=begin(text.camera,text.permission)
  try{
    await camera(video,signal)
    if(signal.aborted) return
    $('start').hidden=$('preview').hidden=false
    message.textContent=text.prompt
    $('start').focus()
  } catch(e){fail(e,signal)}
}
$('start').onclick=async()=>{
  const signal=task.signal
  $('start').hidden=true
  $('cancel').focus()
  message.textContent=text.recording
  try{
    const frames=await record(video,signal,elapsed=>{
      phase.textContent=t('captureTime',{seconds:Math.ceil((1-elapsed)*20),side:text.positions[Math.round(4*elapsed)%4]})
      $('ring').style.transform='rotate('+360*elapsed+'deg)'
    })
    await analyze(frames,signal)
  } catch(e){fail(e,signal)}
}
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const [file]=e.target.files
  if(!file) return
  e.target.value=''
  const signal=begin(text.upload,text.local)
  $('progress').hidden=false
  try {
    const frames=await readFile(file,signal,n=>$('progress').value=n)
    await analyze(frames,signal)
  } catch(e){fail(e,signal)}
}
mountFrame(text,{languages:{en:text.languageName},pending:()=>!!task||loading||book?.pending()})
book=await library(reason=>{
  $('storageWarning').textContent=text[reason]
  $('storageWarning').hidden=false
})
previous=book.last?.previous
await select(book.last?.active||'example',true)
document.documentElement.dataset.ready='true'
