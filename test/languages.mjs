// Run on the hosted runner against the packed site in the local Caddy container.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {languages,loadPack,English} from '../tools/packs.mjs'
import {unpack} from '../src/storage.js'
import {photoWork,restored} from './work.mjs'
import {layout} from './layout.mjs'

const host='https://stonelight.deadlymind.com/'
const widths=[{width:320,height:568},{width:390,height:844},{width:1440,height:900}]
const browser=await chromium.launch({args:['--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:443','--ignore-certificate-errors']})
const context=locale=>browser.newContext({ignoreHTTPSErrors:true,reducedMotion:'reduce',colorScheme:'light',locale})
const dir=code=>['ar','ur'].includes(code)?'rtl':'ltr'
const ready=(p,code)=>p.waitForFunction(code=>{
  const html=document.documentElement
  return html.lang===code&&html.dataset.ready&&!html.hasAttribute('data-arriving')&&
    document.querySelector('[data-language]')?.value===code&&navigator.serviceWorker.controller?.state==='activated'
},code)
let pictures=0
const failed=[]
// Report each failure immediately, but still exercise the other screens and
// languages. A failed interaction only ends its own browser context.
async function check(label,task){
  try{await task()}
  catch(error){
    console.error('Failed',label,error)
    failed.push(label)
  }
}

// Parse the HTTP response separately from the running app. HTML serialization
// can spell a nonbreaking space as &nbsp; in a translated description.
function packedPage(html){
  const doc=new DOMParser().parseFromString(html,'text/html')
  return {
    lang:doc.documentElement.lang,
    title:doc.querySelector('title').textContent,
    alternatives:doc.querySelectorAll('link[hreflang]').length,
    image:doc.querySelector('meta[property="og:image"]')?.content,
    description:doc.querySelector('meta[name="description"]')?.content,
    og:doc.querySelector('meta[property="og:description"]')?.content,
    twitter:doc.querySelector('meta[name="twitter:description"]')?.content,
    missing:doc.querySelector('.missing p')?.textContent
  }
}

// Synthetic live track, no host camera, hardware or permission required.
function fakeCamera(){
  navigator.mediaDevices.getUserMedia=async()=>{
    const c=document.createElement('canvas')
    c.width=160
    c.height=220
    const g=c.getContext('2d')
    const track=c.captureStream(12)
    const paint=()=>{
      g.fillStyle='#314843'
      g.fillRect(0,0,160,220)
      g.fillStyle='#d8eae8'
      g.fillRect(50,60,60,100)
    }
    paint()
    const timer=setInterval(()=>{
      if(!track.active)clearInterval(timer)
      else paint()
    },110)
    window.testFeed=track
    return track
  }
}
async function precedence(){
  const ctx=await context('ja-JP')
  try{
    const p=await ctx.newPage()
    await p.goto(host)
    await ready(p,'ja')
    await p.selectOption('[data-language]','ru')
    await ready(p,'ru')
    await p.goto(host+'?lang=de')
    await ready(p,'de')
    await p.goto(host)
    await ready(p,'ru')
    await ctx.setOffline(true)
    await p.goto(host+'?lang=fr')
    await ready(p,'en')
    console.log('Browser, selection, URL, persisted language and offline fallback passed')
  }finally{await ctx.close()}
  const delayed=await context('en-US')
  try{
    const p=await delayed.newPage()
    await p.addInitScript(()=>{
      const get=window.fetch
      window.fetch=(url,options)=>String(url)==='/locales/de.json'
        ?new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error('delayed'))))
        :get(url,options)
    })
    await p.goto(host+'?lang=de')
    await ready(p,'en')
    assert.equal(await p.title(),English.title)
    assert.equal(await p.locator('#film span').textContent(),English.film)
  }finally{await delayed.close()}
}

async function exercise(look,lang){
  const modern=look==='new'
  const journey=['ar','ja','ru','de','hi'].includes(lang)
  const query='?look='+(modern?'new-kept':'classic')+'&lang='+lang
  const pack=lang==='en'?{words:English}:await loadPack(lang)
  const w=pack.words
  const errors=[],tables=new Set()
  const ctx=await context('en-US')
  const p=await ctx.newPage()
  p.setDefaultTimeout(15000)
  p.on('pageerror',e=>errors.push(e.message))
  ctx.on('request',r=>{
    if(/^https?:/.test(r.url())&&!r.url().startsWith(host))errors.push(r.url())
    if(r.url().includes('/locales/'))tables.add(new URL(r.url()).pathname)
  })
  const picture=async name=>{
    const key=look+'/'+lang+'-'+p.viewportSize().width+'-'+name
    const errors=await p.evaluate(layout)
    await p.screenshot({path:'checks/'+key+'.jpg',quality:83,fullPage:!await p.locator('dialog[open]').count()})
    pictures++
    await check(key,()=>assert.deepEqual(errors,[],key+' '+JSON.stringify(errors)))
  }
  const change=async code=>{
    const picker=await p.locator('dialog[open]').count()?'[open] [data-dialog-language]':'[data-language]'
    await p.selectOption(picker,code)
    await p.waitForURL(url=>url.searchParams.get('lang')===code)
    await ready(p,code)
    assert.equal(await p.locator('html').getAttribute('dir'),dir(code))
    assert.equal(await p.evaluate(()=>localStorage.getItem('loadout.language')),code)
  }
  const escape=async()=>{
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>!document.querySelector('dialog[open]'))
  }
  const save=async id=>{
    const [file]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)])
    return {name:file.suggestedFilename(),data:await readFile(await file.path())}
  }
  try{
    const response=await p.goto(host+query)
    assert.equal(response.status(),200)
    const packed=await p.evaluate(packedPage,await response.text())
    assert.equal(packed.lang,lang)
    assert.equal(packed.title,w.title)
    assert.equal(packed.alternatives,21)
    assert.equal(packed.image,host+(lang==='en'?'share.jpg':'social/'+lang+'.jpg'))
    assert.equal(packed.description,w.intro)
    assert.equal(packed.og,w.intro)
    assert.equal(packed.twitter,w.intro)
    await ready(p,lang)
    assert.equal(await p.title(),w.title)
    assert.equal(await p.locator('html').getAttribute('dir'),dir(lang))
    assert.equal(await p.locator('html').getAttribute('data-look')==='new',modern)
    assert.equal(await p.locator('[data-language] option').count(),20)
    assert.equal(await p.locator('#help').getAttribute('aria-label'),w.guide)
    assert.equal(await p.locator('#stone').evaluate(el=>getComputedStyle(el).direction),'ltr')
    const canonical=new URL(host)
    if(modern)canonical.searchParams.set('look','new')
    if(lang!=='en')canonical.searchParams.set('lang',lang)
    assert.equal(await p.locator('[rel=canonical]').getAttribute('href'),canonical.href)
    assert.deepEqual(await p.evaluate(async()=>{
      const img=new Image()
      img.src=document.querySelector('[property="og:image"]').content
      await img.decode()
      return [img.width,img.height]
    }),[1200,630])
    assert.deepEqual([...tables],lang==='en'?[]:['/locales/'+lang+'.json'])
    if(lang!=='en'){
      await p.waitForFunction(async lang=>!!await caches.match('/locales/'+lang+'.json',{ignoreVary:true}),lang)
      assert(!await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/src/en.js'))))
    }
    if(modern){
      // At 680px in landscape the heading moves back to a half-width column.
      await p.setViewportSize({width:680,height:390})
      await check(look+'/'+lang+'-680-heading',async()=>{
        const size=await p.locator('.intro h2').evaluate(async el=>{
          await document.fonts.ready
          return {text:el.textContent,available:el.clientWidth,needed:el.scrollWidth}
        })
        assert(size.needed<=size.available+1,JSON.stringify(size))
      })
    }
    await p.evaluate(fakeCamera)
    for(const viewport of widths){
      await p.setViewportSize(viewport)
      await p.evaluate(()=>scrollTo(0,0))
      await picture('start')
      if(modern&&viewport.width===320&&['uk','ru'].includes(lang)){
        const style=await p.addStyleTag({content:`
          .intro h2, #save span {font-family:Verdana, "DejaVu Sans", sans-serif!important;font-weight:700}
        `})
        const label=look+'/'+lang+'-320-wide-font'
        try{
          const issues=await p.evaluate(layout)
          await check(label,()=>assert.deepEqual(issues,[],label+' '+JSON.stringify(issues)))
        }finally{await style.evaluate(el=>el.remove())}
      }
      await p.click('#help')
      await p.waitForSelector('#guide[open]')
      assert.equal(await p.locator('#guide').evaluate(el=>el.scrollTop),0)
      await picture('guide')
      if(journey&&viewport.width===390){
        await change('en')
        assert.equal(await p.locator('#guide-title').textContent(),English.guideTitle)
        await change(lang)
        assert.equal(await p.locator('#guide-title').textContent(),w.guideTitle)
      }
      await escape()
      assert.equal(await p.evaluate(()=>document.activeElement.id),'help')
      await p.click('#photos')
      await picture('photos')
      await escape()
      await p.click('#film')
      await p.waitForSelector('#start:visible')
      if(journey&&viewport.width===390){
        await p.click('#start')
        await change('en')
        await change(lang)
        assert.equal(await p.locator('#message').textContent(),w.recording)
        assert(await p.evaluate(()=>window.testFeed.active))
      }
      await picture('camera')
      await escape()
      assert(!await p.evaluate(()=>window.testFeed.active))
      await p.click('#stone')
      await p.keyboard.press('ArrowRight')
      await p.click('#shape')
      await picture('shape')
      await p.click('#relight')
    }
    await p.evaluate(photoWork)
    await p.waitForFunction(restored)
    for(const viewport of widths){
      await p.setViewportSize(viewport)
      await picture('result')
      await p.click('#notes summary')
      await p.click('#shelf summary')
      await p.click('#privacy summary')
      await picture('notes')
      await p.click('#privacy summary')
      await p.click('#shelf summary')
      await p.click('#notes summary')
    }
    if(journey){
      await p.setViewportSize(widths[1])
      await p.click('#notes summary')
      await ctx.setOffline(true)
      await change('en')
      await change(lang)
      assert(await p.locator('#notes').evaluate(n=>n.open))
      assert(await p.evaluate(restored))
      await p.reload()
      await ready(p,lang)
      await p.waitForFunction(restored)
      await ctx.setOffline(false)
      await p.evaluate(()=>{
        const original=CanvasRenderingContext2D.prototype.fillText
        window.lines=[]
        CanvasRenderingContext2D.prototype.fillText=function(...args){
          window.lines.push(args[0])
          return original.apply(this,args)
        }
      })
      const png=await save('save')
      assert(png.name.endsWith('.png'))
      assert(await p.evaluate(lang=>window.lines.includes(
        new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'}).format(new Date('2026-12-21'))
      ),lang))
      const size=await p.evaluate(async data=>{
        const image=new Image()
        image.src='data:image/png;base64,'+data
        await image.decode()
        return [image.width,image.height]
      },png.data.toString('base64'))
      assert.equal(size[0],640)
      assert(size[1]>110)
      const movie=await save('movie')
      assert.match(movie.name,/\.(webm|mp4)$/)
      assert.deepEqual(await p.evaluate(async src=>{
        const video=document.createElement('video')
        video.muted=true
        video.src=src
        await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=reject})
        return [video.videoWidth,video.videoHeight]
      },'data:video/'+movie.name.split('.').pop()+';base64,'+movie.data.toString('base64')),[160,110])
      await p.click('#shelf summary')
      const stone=await save('backup')
      assert.equal(stone.name,'stonelight.stone')
      const {settings}=await unpack(new Blob([stone.data]))
      assert.equal(settings.place,'القاهرة')
      assert.equal(settings.date,'2026-12-21')
      await p.click('#reset')
      await p.waitForFunction(()=>document.querySelector('#stone').width>160)
      await p.setInputFiles('#archive',{name:stone.name,buffer:stone.data,mimeType:'application/octet-stream'})
      await p.waitForFunction(restored)
    }
    const missing=await p.goto(host+'missing'+query)
    assert.equal(missing.status(),404)
    const errorPage=await p.evaluate(packedPage,await missing.text())
    assert.equal(errorPage.lang,lang)
    assert.equal(errorPage.title,w.missingTitle)
    assert.equal(errorPage.missing,w.missing)
    await p.waitForFunction(label=>document.querySelector('.missing a')?.textContent===label,w.home)
    assert.equal(await p.title(),w.missingTitle)
    for(const viewport of widths){
      await p.setViewportSize(viewport)
      await picture('404')
    }
    assert.deepEqual(errors,[])
    console.log(look,lang,'three widths, dialogs, import, result, notes and 404',journey?'plus files, camera and offline switch':'')
  }catch(error){
    console.error(look,lang,p.url(),errors,await p.evaluate(()=>document.body.innerText.slice(0,350)).catch(()=>null))
    throw error
  }finally{await ctx.close()}
}
try{
  await check('language selection',precedence)
  for(const look of ['classic','new'])for(const lang of languages)
    await check(look+'/'+lang,()=>exercise(look,lang))
  await check('screen count',()=>assert.equal(pictures,960))
  assert.deepEqual(failed,[],'Failed checks: '+failed.join(', '))
  console.log('Verified',pictures,'screens across both designs and twenty languages')
}finally{await browser.close()}
