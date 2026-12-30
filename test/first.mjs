import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {text} from '../src/en.js'
for(const file of ['./index.html']){
  const html=readFileSync(new URL('../'+file,import.meta.url),'utf8')
  for(const id of ['intro','brand','film','open']) assert.ok(html.includes(text[id]),'Static copy missing '+id)
  assert.match(html,/src="[^"]*preview\.jpg"/)
}
