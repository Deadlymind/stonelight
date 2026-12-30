// Used with Playwright and the small local browser check.
export async function photoWork(){
  const el=id=>document.getElementById(id)
  const input=el('pictures')
  if(!input)throw Error('Missing photo input')
  const canvas=document.createElement('canvas')
  canvas.width=160;canvas.height=110
  const ctx=canvas.getContext('2d')
  const dt=new DataTransfer()
  for(let k=1;k<=8;k++){
    const image=ctx.createImageData(160,110)
    const a=(k-1)*Math.PI/4
    for(let i=0;i<160*110;i++){
      const x=i%160,y=Math.floor(i/160)
      const v=126+42*Math.cos(x*y/7)+14*Math.sin(a)*Math.sin(x)+14*Math.cos(a)*Math.cos(y)
      image.data.set([v,v,v*.84,255],i*4)
    }
    ctx.putImageData(image,0,0)
    dt.items.add(new File([await new Promise(r=>canvas.toBlob(r))],k+'.png',{type:'image/png'}))
  }
  input.files=dt.files
  input.dispatchEvent(new Event('change'))
  const wait=async predicate=>{
    for(let i=0;i<200;i++){
      if(predicate())return
      await new Promise(r=>setTimeout(r,30))
    }
    throw Error('Timeout '+el('error').textContent)
  }
  // A previous 160px stone can already be active after a design switch.
  await wait(()=>!el('capture').open&&el('stone').width===160)
  const set=(id,value,event='input')=>{
    el(id).value=value
    el(id).dispatchEvent(new Event(event))
  }
  el('shape').click()
  set('reading','東 💡 <img src=x onerror=alert(1)>')
  set('place','القاهرة')
  set('date','2026-12-21')
  set('firstLight','90','change')
  set('orbit','-1','change')
  set('angle','125')
  await wait(()=>document.documentElement.dataset.stored==='yes')
}
export function restored(){
  const el=id=>document.getElementById(id)
  return el('stone')?.width===160 && el('reading')?.value==='東 💡 <img src=x onerror=alert(1)>' &&
    el('place').value==='القاهرة' && el('date').value==='2026-12-21' && el('angle').value==='125' &&
    el('firstLight').value==='90' && el('orbit').value==='-1' && el('shape').getAttribute('aria-pressed')==='true'
}
