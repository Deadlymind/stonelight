import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {text} from '../src/en.js'
for(const file of ['./index.html']){
  const html=readFileSync(new URL('../'+file,import.meta.url),'utf8')
  for(const id of ['intro','brand','film','open']) assert.ok(html.includes(text[id]),'Static copy missing '+id)
  assert.match(html,/src="[^"]*preview\.jpg"/)
}
const load=file=>readFileSync(new URL('../'+file,import.meta.url))
const manifest=JSON.parse(load('app.webmanifest'))
assert.equal(manifest.name,text.brand)
for(const size of [180,192,512]){
  const bytes=load('icon-'+size+'.png')
  assert.equal(bytes.readUInt32BE(16),size)
  assert.equal(bytes.readUInt32BE(20),size)
}
const jpeg=load('share.jpg')
const marker=jpeg.indexOf(Buffer.from([255,192]))
assert(marker>0)
assert.equal(jpeg.readUInt16BE(marker+5),630)
assert.equal(jpeg.readUInt16BE(marker+7),1200)
