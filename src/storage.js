// A compact, versioned local file. Only the first frame and fitted maps
// travel with it. The original movie and individual exposures are discarded.
export function pack(stone,settings){
  const {w,h,count,shaky,gx,gy,mean,tint,demo}=stone
  const meta=new TextEncoder().encode(JSON.stringify({version:1,w,h,count,shaky,demo,settings}))
  const header=new Uint8Array(8)
  header.set([83,84,78,49])
  new DataView(header.buffer).setUint32(4,meta.length,true)
  return new Blob([header,meta,gx,gy,mean,tint],{type:'application/octet-stream'})
}

export async function unpack(file){
  const check=ok=>{if(!ok)throw Error('file')}
  check(file.size>=8 && file.size<=20*1024*1024)
  const raw=await file.arrayBuffer()
  const header=new DataView(raw)
  check(header.getUint32(0)===0x53544e31)
  const size=header.getUint32(4,true)
  check(size<16384 && size+8<file.size)
  const info=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(raw,8,size)))
  const {version,w,h,count,shaky,demo,settings}=info
  const pixels=w*h
  check(version===1 && [w,h].every(v=>Number.isInteger(v)&&v>=64&&v<=1320) &&
    pixels<=1320*900 && size+8+pixels*16===file.size)
  check(demo===true || (Number.isInteger(count)&&count>=4&&count<=40&&typeof shaky==='boolean'))
  const {mode,angle,gain,point,start,reverse,reading,place,date}=settings
  check(['original','relight','shape'].includes(mode)&&Number.isInteger(angle)&&angle>=0&&angle<=360)
  check(Number.isFinite(gain)&&gain>=.3&&gain<=5&&[point.x,point.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))
  check([0,90,180,270].includes(start)&&typeof reverse==='boolean')
  check(typeof reading==='string'&&reading.length<=600&&typeof place==='string'&&place.length<=180)
  check(typeof date==='string'&&(!date||(/^\d{4}-\d\d-\d\d$/.test(date)&&new Date(date).toISOString().startsWith(date))))
  const stone={w,h}
  if(demo===true)stone.demo=true
  else Object.assign(stone,{count,shaky})
  const maps=raw.slice(size+8)
  for(const [i,k] of ['gx','gy','mean'].entries()){
    const values=new Float32Array(maps,i*4*pixels,pixels)
    check(values.every(v=>Number.isFinite(v)&&Math.abs(v)<=512))
    stone[k]=values
  }
  stone.tint=new Uint8ClampedArray(maps,12*pixels,4*pixels)
  return {stone,settings:{mode,angle,gain,point:{x:point.x,y:point.y},start,reverse,reading,place,date}}
}

const request=req=>new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
})

// Avoid copying megabytes of pixels on each keystroke. Preferences, notes
// and the active record are committed together. A stale tab may never write
// over another tab's newer notes.
export async function library(warn){
  const rows=new Map(),unsaved=new Map()
  let db,last,dirty=false,pending=0
  const update=()=>document.documentElement.dataset.stored=dirty?'no':pending?'saving':'yes'
  function fail(reason){
    dirty=true
    warn(reason)
    update()
  }
  try{
    const open=indexedDB.open('stonelight',1)
    open.onupgradeneeded=()=>{
      for(const name of ['rows','stones','last'])open.result.createObjectStore(name)
    }
    db=await request(open)
    const tx=db.transaction(['rows','last'])
    const [list,selection]=await Promise.all([request(tx.objectStore('rows').getAll()),request(tx.objectStore('last').get('view'))])
    list.forEach(row=>rows.set(row.id,row))
    last=selection
  }catch{fail('storage')}

  function write(row,view,stone){
    const previous=rows.get(row.id)?.revision
    row={...row,revision:crypto.randomUUID(),changed:Date.now()}
    rows.set(row.id,row)
    if(stone)unsaved.set(row.id,stone)
    if(!db)return
    try{
      const tx=db.transaction(['rows','stones','last'],'readwrite')
      const store=tx.objectStore('rows')
      const read=store.get(row.id)
      let conflict=false
      read.onsuccess=()=>{
        if(previous!==read.result?.revision){
          conflict=true
          tx.abort()
          return
        }
        if(stone)tx.objectStore('stones').put(stone,row.id)
        if(view)tx.objectStore('last').put(view,'view')
        store.put(row,row.id)
      }
      pending++
      update()
      tx.oncomplete=()=>{
        if(stone)unsaved.delete(row.id)
        pending--
        update()
      }
      tx.onabort=()=>{pending--;fail(conflict?'conflict':'storage')}
    }catch{fail('storage')}
  }
  async function read(id){
    return unsaved.get(id)||await request(db.transaction('stones').objectStore('stones').get(id))
  }
  update()
  return {last,rows,read,write,pending:()=>dirty||pending>0}
}
