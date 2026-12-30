import assert from 'node:assert/strict'
import {text} from '../src/en.js'
import {photoWork,restored} from './work.mjs'

// Check the alert against its own painted background, including dark mode.
export function alertSize(){
  const button=document.getElementById('dismiss')
  const luminance=rgb=>rgb.match(/[\d.]+/g).slice(0,3).reduce((v,c,i)=>{
    const s=c/255
    return v+[.2126,.7152,.0722][i]*(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)
  },.05)
  const bg=luminance(getComputedStyle(button.parentElement).backgroundColor)
  const fg=luminance(getComputedStyle(button).color)
  const {width,height}=button.getBoundingClientRect()
  return {width,height,contrast:Math.max(bg/fg,fg/bg)}
}

export function enlarge(reset=false){
  const all=Array.from(document.querySelectorAll('body *:not(svg *)'))
  if(reset){
    for(const el of all)el.style.removeProperty('font-size')
    return
  }
  const sizes=all.map(el=>parseFloat(getComputedStyle(el).fontSize))
  all.forEach((el,i)=>el.style.fontSize=2*sizes[i]+'px')
  const results=[]
  for(const el of document.querySelectorAll('html,.intro h2,.control,.control label,.control output,footer,#privacy,#privacy summary,#privacy summary span,#save,#save span,#save small')){
    if(el.scrollWidth>el.clientWidth+1)results.push([el.id||el.dataset.copy||el.tagName,el.scrollWidth,el.clientWidth])
  }
  for(const el of document.querySelectorAll('.control')){
    const a=el.querySelector('label').getBoundingClientRect()
    const b=el.querySelector('output').getBoundingClientRect()
    if(Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1)
      results.push('overlap '+el.innerText)
  }
  if(document.documentElement.lang==='uk'){
    const range=document.createRange()
    range.selectNodeContents(document.querySelector('#privacy summary span'))
    const lines=Array.from(range.getClientRects())
    if(lines.some(r=>Math.abs(r.top-lines[0].top)>5))results.push('split Ukrainian privacy label')
  }
  return results
}

// A textured but motionless image can bias subpixel registration enough to
// create false relief. Test the actual decoder and worker with separate files.
export async function identical({format,count,source}){
  const $=id=>document.getElementById(id)
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d')
  canvas.width=126
  canvas.height=82
  const frame=ctx.createImageData(126,82)
  for(let i=0;i<126*82;i++){
    const x=i%126,y=i/126|0
    const v=140+43*Math.cos(x*y*.16)+24*Math.cos(y*.37)
    frame.data.set([v,.85*v,.68*v,255],4*i)
  }
  ctx.putImageData(frame,0,0)
  const type='image/'+format
  const still=source?new Blob([Uint8Array.from(atob(source),c=>c.charCodeAt(0))],{type}):
    await new Promise(done=>canvas.toBlob(done,type,.98))
  const files=new DataTransfer()
  for(let i=1;i<=count;i++)files.items.add(new File([still],i+'.'+format,{type}))
  const total=$('kept').length
  $('pictures').files=files.files
  $('pictures').dispatchEvent(new Event('change'))
  for(let i=0;i<500&&$('capture').open;i++)await new Promise(done=>setTimeout(done,20))
  return {open:$('capture').open,created:$('kept').length-total,error:$('error').textContent}
}

export function monitorPaint(){
  const watch=new MutationObserver(()=>{
    const preview=document.querySelector('img.preview')
    if(!preview)return
    watch.disconnect()
    preview.setAttribute('elementtiming','stone-preview')
  })
  watch.observe(document,{subtree:true,childList:true})
  const observer=new PerformanceObserver(list=>{
    for(const e of list.getEntries())
      if(e.identifier==='stone-preview'&&e.renderTime)window.previewPaint=e.renderTime
  })
  observer.observe({type:'element',buffered:true})
}
export const connection={offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'}

export async function review(browser,home){
  for(const [height,delayImage] of [[844,false],[660,false],[844,true]]){
    const ctx=await browser.newContext({viewport:{width:390,height}})
    try{
      const p=await ctx.newPage()
      const session=await ctx.newCDPSession(p)
      await p.addInitScript(monitorPaint)
      await session.send('Network.enable')
      await session.send('Network.setCacheDisabled',{cacheDisabled:true})
      if(delayImage){
        // Let the modules arrive first to force the old startup race.
        await p.route('**/preview.jpg',async route=>{
          await new Promise(done=>setTimeout(done,800))
          await route.continue()
        })
      }else await session.send('Network.emulateNetworkConditions',connection)
      await session.send('Emulation.setCPUThrottlingRate',{rate:4})
      await p.goto(home+'?look=classic')
      await p.waitForFunction(()=>window.previewPaint,null,{timeout:6000})
      const paint=await p.evaluate(()=>window.previewPaint)
      console.log('Classic preview at 390 ×',height,delayImage?'delayed image':'slow 4G',paint,'ms')
      assert(paint<=2500)
    }finally{await ctx.close()}
  }
  for(const look of ['classic','new']){
    const ctx=await browser.newContext({colorScheme:'dark',locale:'en-US'})
    try{
      const p=await ctx.newPage()
      await p.goto(home+'?look='+look+'&lang=en')
      await p.waitForFunction(()=>document.documentElement.dataset.ready)
      await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
      await p.click('#film')
      await p.waitForSelector('#dismiss:visible')
      for(const width of [320,390]){
        await p.setViewportSize({width,height:660})
        const data=await p.evaluate(alertSize)
        assert(data.width>=44&&data.height>=44&&data.contrast>=4.5,JSON.stringify(data))
      }
      await p.click('#dismiss')
      for(const lang of ['de','uk','ar']){
        await p.selectOption('[data-language]',lang)
        await p.waitForFunction(code=>document.documentElement.lang===code,lang)
        for(const [width,height] of [[320,568],[390,844],[390,660],[844,390]]){
          await p.setViewportSize({width,height})
          const result=await p.evaluate(enlarge)
          await p.evaluate(enlarge,true)
          assert.deepEqual(result,[],[look,lang,width,height,JSON.stringify(result)].join(' '))
          if(lang==='uk'&&width===320){
            // Exercise a wide Cyrillic fallback independently of the host default.
            const style=await p.addStyleTag({content:`
              #privacy summary span, #save span {font-family:Verdana, "DejaVu Sans", sans-serif; font-weight:700}
            `})
            const wide=await p.evaluate(enlarge)
            await p.evaluate(enlarge,true)
            await style.evaluate(el=>el.remove())
            assert.deepEqual(wide,[],[look,lang,width,'fallback',JSON.stringify(wide)].join(' '))
          }
        }
      }
      await p.selectOption('[data-language]','en')
      await p.waitForFunction(()=>document.documentElement.lang==='en')
      await p.evaluate(photoWork)
      for(const format of ['jpeg','png'])for(const count of [4,5,8]){
        const result=await p.evaluate(identical,{format,count})
        assert.deepEqual(result,{open:false,created:0,error:text.errors.flat})
        assert(await p.evaluate(restored))
      }
      console.log(look,'notice, doubled text, repeated stills and prior work passed')
    }finally{await ctx.close()}
  }
}
