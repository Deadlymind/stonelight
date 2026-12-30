import {strict as assert} from 'node:assert'
import {readFileSync,existsSync} from 'node:fs'
import {text as english} from '../src/en.js'
import {languages,loadPack} from '../tools/packs.mjs'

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
for(const lang of languages.slice(1)){
  globalThis.loadoutWords=await loadPack(lang)
  const w=await import('../src/words.js?'+lang)
  assert.equal(w.locale,lang)
  // The live countdown reaches one second. The same physical light
  // positions appear in the countdown and the orientation selector.
  const {positions}=globalThis.loadoutWords.words
  if(lang==='pl')assert.deepEqual(positions,['U góry','Po prawej','Na dole','Po lewej'])
  if(lang==='es'||lang==='pt'){
    const label=lang==='es'?'Tiempo restante':'Tempo restante'
    for(const seconds of [1,20])for(const side of positions)
      assert.equal(w.t('captureTime',{seconds,side}),`⟦${label} ${seconds}\u00a0s · ${side}⟧`)
  }
  const rules=new Intl.PluralRules(lang)
  for(const count of [1,2,4,5,8,13,21,22,40]){
    const category=rules.select(count)
    const expected=globalThis.loadoutWords.forms?.frames_other?.[category]||
      globalThis.loadoutWords.words['frames_'+(category==='one'?'one':'other')]
    const result=w.plural('frames',count).replace(/[\u2066\u2069⟦⟧]/g,'')
    assert.equal(result,expected.replace('{count}',new Intl.NumberFormat(lang).format(count)))
  }
}
console.log('Static text, pseudo language, interpolation and plural forms passed')
