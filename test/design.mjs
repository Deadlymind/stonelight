import assert from 'node:assert/strict'
import {chromium,firefox,webkit} from 'playwright'
import {photoWork,restored} from './work.mjs'
import {checkPage} from './access.mjs'
import {unmarked} from './labels.mjs'

const home='https://stonelight.deadlymind.com/'
const other='https://another-app.deadlymind.com/'
for(const engine of [chromium,firefox,webkit]){
  const browser=await engine.launch(engine===chromium?{args:['--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:443','--ignore-certificate-errors']}:{})
  try{
    for(const [width,height] of [[390,844],[1440,900]]){
      const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height},hasTouch:width===390})
      const page=await ctx.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('request',r=>{if(r.url().startsWith('https:')&&!r.url().startsWith(home))errors.push(r.url())})
      page.setDefaultTimeout(20000)
      async function ready(key){
        await page.waitForFunction(key=>{
          const {ready,look}=document.documentElement.dataset
          return ready==='true' && (look||'classic')===key && !!navigator.serviceWorker.controller
        },key)
        await page.evaluate(()=>document.fonts.ready.then(()=>true))
        assert.deepEqual(await page.evaluate(checkPage),[])
      }
      const switchTo=async key=>{
        await page.locator('[data-switch]').click()
        await ready(key)
      }
      await page.goto(home)
      await ready('classic')
      await switchTo('new')
      assert.equal(await page.evaluate(()=>document.getElementById('stone').width),1024)
      const chosen=(await ctx.cookies(other)).find(c=>c.name==='loadout-look')
      assert.equal(chosen.value,'new')
      assert(chosen.expires>Date.now()/1000+360*86400)
      assert.match(await (await page.request.get(other)).text(),/data-look="new"/)
      const theme=()=>page.locator('html').getAttribute('data-theme')
      const before=await theme()
      await page.locator('[data-theme-toggle]').click()
      assert.notEqual(await theme(),before)
      await page.evaluate(photoWork)
      await switchTo('classic')
      await page.waitForFunction(restored)
      assert(!(await ctx.cookies(other)).some(c=>c.name==='loadout-look'))
      await switchTo('new')
      await page.waitForFunction(restored)
      const pages=await page.evaluate(async()=>Promise.all(['/','/?look=new'].map(async p=>
        (await (await caches.match(p)).text()).includes('data-look="new"'))))
      assert.deepEqual(pages,[false,true])
      await ctx.setOffline(true)
      await page.reload()
      await ready('new')
      await page.waitForFunction(restored)
      await switchTo('classic')
      await switchTo('new')
      await page.waitForFunction(restored)
      await ctx.setOffline(false)
      await switchTo('classic')
      await page.goto(home+'?look=new&pseudo=1')
      await ready('new')
      assert.deepEqual(await page.evaluate(unmarked),[])
      assert(!(await ctx.cookies(other)).some(c=>c.name==='loadout-look'))
      const missing=await page.goto(home+'missing?look=new&pseudo=1')
      assert.equal(missing.status(),404)
      assert.equal(await page.locator('html').getAttribute('data-look'),'new')
      assert.deepEqual(await page.evaluate(unmarked),[])
      assert.deepEqual(errors,[])
      console.log(engine.name(),width,'both designs, theme, file, cookie, offline, pseudo, 404 passed')
      await ctx.close()
    }
  }finally{await browser.close()}
}
