import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {text} from '../src/en.js'
for(const file of ['./index.html','./_new/index.html']){
  const html=readFileSync(new URL('../'+file,import.meta.url),'utf8')
  const modern=file.includes('_new')
  for(const id of [modern?'explain':'intro','brand','film','open','photos']) assert.ok(html.includes(text[id]),'Static copy missing '+id)
  assert.match(html,modern?/src="[^"]*new-preview\.webp"/:/src="[^"]*preview\.jpg"/)
  if(!modern)assert.match(html,/<link rel="preload" as="image" href="\.\/preview\.jpg" fetchpriority="high">/)
  assert(html.includes(modern?'look=classic':'look=new-kept'))
}
const load=file=>readFileSync(new URL('../'+file,import.meta.url))
const manifest=JSON.parse(load('app.webmanifest'))
assert.equal(manifest.name,text.brand)
for(const size of [180,192,512]){
  const bytes=load('icon-'+size+'.png')
  assert.equal(bytes.readUInt32BE(16),size)
  assert.equal(bytes.readUInt32BE(20),size)
}
import {languages} from '../tools/packs.mjs'
for(const lang of languages){
  const jpeg=load(lang==='en'?'share.jpg':'social/'+lang+'.jpg')
  const marker=jpeg.indexOf(Buffer.from([255,192]))
  assert(marker>0,lang)
  assert.equal(jpeg.readUInt16BE(marker+5),630,lang)
  assert.equal(jpeg.readUInt16BE(marker+7),1200,lang)
}
