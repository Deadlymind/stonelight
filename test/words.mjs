import {strict as assert} from 'node:assert'
import {readFileSync,existsSync} from 'node:fs'
import {text as english} from '../src/en.js'

for(const path of ['index.html','404.html','_new/index.html','_new/404.html']){
  const url=new URL('../'+path,import.meta.url)
  if(!existsSync(url))continue
  const html=readFileSync(url,'utf8')
  assert(html.includes('data-copy='),path)
  for(const [,key,copy] of html.matchAll(/data-copy="(\w+)">([^<]*)</g)){
    assert.equal(english[key],copy,path+' '+key)
  }
  for(const [,key,copy] of html.matchAll(/data-content="(\w+)" content="([^"]+)"/g)){
    assert.equal(english[key],copy,path+' '+key)
  }
}
globalThis.location={href:'http://localhost/?pseudo=1'}
const {text,t,plural}=await import('../src/words.js')
function verify(o){
  for(const value of Object.values(o)){
    if(typeof value==='string')assert(/^⟦.*⟧$/.test(value),value)
    else verify(value)
  }
}
verify(text)
assert.match(t('captureTime',{seconds:4,side:'Left'}),/^⟦.*4.*Left.*⟧$/)
assert.match(plural('frames',1),/^⟦.*1 frame⟧$/)
assert.match(plural('frames',8),/^⟦.*8 frames⟧$/)
assert.throws(()=>t('directionValue'))
console.log('Static text, pseudo language, interpolation and plural forms passed')
