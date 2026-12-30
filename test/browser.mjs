// Run only in Actions. The app itself has no dependency on Playwright.
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import { chromium, firefox, webkit } from 'playwright'
import {unmarked} from './labels.mjs'
import {checkPage} from './access.mjs'
import {photoWork,restored} from './work.mjs'
import {review} from './review.mjs'
import {serve} from '../tools/serve.mjs'
const server=serve()

async function browserCheck(name,engine){
  const browser=await engine.launch()
  const errors=[]
  try {
    if(name==='chromium')await review(browser,'http://127.0.0.1:4406/')
    const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'})
    const page=await ctx.newPage()
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    page.setDefaultTimeout(15000)
    await page.goto('http://127.0.0.1:4406/')
    await page.waitForFunction(()=>document.getElementById('stone').width===1320)
    for(const width of [390,360,320,844,1440]){
      await page.setViewportSize({width,height:width===844?390:880})
      await page.evaluate(()=>scrollTo(0,0))
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      assert.deepEqual(await page.evaluate(checkPage),[])
      await page.click('#relight')
      await page.locator('#stone').click({position:{x:90,y:40}})
      const before=Number(await page.inputValue('#angle'))
      await page.focus('#stone')
      await page.keyboard.press('ArrowRight')
      assert.equal(Number(await page.inputValue('#angle')),(before+5)%360)
      await page.click('#shape')
      await page.waitForFunction(()=>{
        const p=document.querySelector('canvas').getContext('2d').getImageData(480,475,1,1).data
        return p[0]===p[1] && p[1]===p[2]
      })
      await page.click('#original')
      assert.ok(await page.isDisabled('#angle'))
    }
    await page.click('#help')
    await page.click('#closeGuide')
    await page.setInputFiles('#file',{name:'bad.mp4',mimeType:'video/mp4',buffer:Buffer.from('wrong file')})
    await page.waitForSelector('.notice:visible')
    await page.click('#dismiss')
    await page.click('#relight')
    const download=page.waitForEvent('download')
    await page.click('#save')
    assert.equal((await download).suggestedFilename(),'stonelight-relight.png')
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
    await ctx.setOffline(true)
    await page.reload()
    await page.waitForFunction(()=>document.getElementById('stone').width===1320)
    await page.click('#shape')
    if(name==='chromium'){
      // Real decode, seek, worker and render of a moving synthetic light.
      await page.evaluate(async()=>{
        const c=document.createElement('canvas')
        c.width=160; c.height=220
        const b=c.getContext('2d'), stream=c.captureStream(24)
        const rec=new MediaRecorder(stream,{mimeType:'video/webm'}), parts=[]
        rec.ondataavailable=e=>parts.push(e.data)
        const done=new Promise(resolve=>rec.onstop=resolve)
        rec.start()
        for(let i=0;i<48;i++){
          const a=i*Math.PI/24
          for(let y=0;y<c.height;y+=4) for(let x=0;x<c.width;x+=4) {
            const v=126+Math.floor(50*Math.cos(x*y/7)+35*Math.sin(a+x/7)+35*Math.cos(a+y/11))
            b.fillStyle='rgb('+v+','+v+','+v+')'
            b.fillRect(x,y,4,4)
          }
          await new Promise(resolve=>setTimeout(resolve,45))
        }
        rec.stop()
        await done
        stream.getTracks().forEach(t=>t.stop())
        const d=new DataTransfer()
        d.items.add(new File(parts,'film.webm',{type:'video/webm'}))
        const file=document.getElementById('file')
        file.files=d.files
        file.dispatchEvent(new Event('change'))
      })
      await page.waitForFunction(()=>document.querySelector('#stone').width===160||!document.querySelector('.notice').hidden)
      assert.equal(await page.innerText('#error'),'')
      await page.click('#shape')
      assert.equal(await page.locator('#stone').evaluate(c=>c.height),220)
      await page.selectOption('#firstLight','180')
      await page.selectOption('#orbit','-1')
      await page.click('#reset')
    }
    await page.evaluate(photoWork)
    await page.reload()
    await page.waitForFunction(restored)
    await page.click('#reset')
    await page.click('#undo')
    await page.waitForFunction(restored)
    const png=page.waitForEvent('download')
    await page.click('#save')
    const pathPNG=await (await png).path()
    const bytes=readFileSync(pathPNG)
    assert.equal(bytes.readUInt32BE(16),640)
    assert(bytes.readUInt32BE(20)>110)
    await page.locator('#shelf summary').click()
    const archive=page.waitForEvent('download')
    await page.click('#backup')
    const path=await (await archive).path()
    await page.click('#remove')
    await page.waitForFunction(()=>document.getElementById('stone').width===1320)
    await page.setInputFiles('#archive',path)
    await page.waitForFunction(restored)
    if(name==='chromium'){
      const movie=page.waitForEvent('download')
      await page.click('#movie')
      assert.match((await movie).suggestedFilename(),/\.(mp4|webm)$/)
    }
    await page.goto('http://127.0.0.1:4406/?pseudo=1')
    await page.waitForFunction(()=>document.documentElement.dataset.ready==='true')
    for(const id of ['original','relight','shape','help','closeGuide','photos','closePhotos']){
      await page.click('#'+id)
      assert.deepEqual(await page.evaluate(unmarked),[])
    }
    assert.deepEqual(errors,[])
    console.log(name,'passed')
    await ctx.close()
  } finally {await browser.close()}
}

try {
  for(const [name,engine] of Object.entries({chromium,firefox,webkit})) await browserCheck(name,engine)
} finally {server.close()}
