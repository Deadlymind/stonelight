const pseudo=typeof location!=='undefined'&&new URL(location.href).searchParams.get('pseudo')==='1'
function mark(value){
  if(typeof value==='string')return '⟦'+value+'⟧'
  if(Array.isArray(value))return value.map(mark)
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,mark(v)]))
}
export const text={}
export let locale,decimal
let numbers,rules,forms
function use(pack){
  locale=pack.lang
  forms=pack.forms||{}
  Object.assign(text,pseudo?mark(pack.words):pack.words)
  numbers=new Intl.NumberFormat(locale)
  rules=new Intl.PluralRules(locale)
  decimal=new Intl.NumberFormat(locale,{minimumFractionDigits:1,maximumFractionDigits:1})
}
async function english(){
  return {lang:'en',words:(await import('./en.js')).text}
}
use(await globalThis.loadoutWords||await english())
let attempt=0
export async function changeLanguage(code){
  const current=++attempt
  const pack=await globalThis.loadoutGet(code)||await english()
  if(current!==attempt)return false
  use(pack)
  document.documentElement.lang=locale
  document.documentElement.dir=['ar','ur'].includes(locale)?'rtl':'ltr'
  translate()
  return true
}
export function t(key,slots={}){
  const pattern=key.startsWith('errors.')?text.errors[key.slice(7)]:text[key]
  if(typeof pattern!=='string')throw Error('Missing phrase '+key)
  return pattern.replace(/\{(\w+)\}/gu,(_,slot)=>{
    if(!Object.hasOwn(slots,slot))throw Error('Missing value for '+slot)
    const value=slots[slot]
    const formatted=typeof value==='number'?numbers.format(value):String(value)
    return /^(ar|ur)$/.test(locale)&&(typeof value==='number'||slot==='multiple')
      ?'\u2066'+formatted+'\u2069':formatted
  })
}
export function plural(key,count){
  const category=rules.select(count)
  const variant=forms[key+'_other']?.[category]
  if(variant)return (pseudo?mark(variant):variant).replaceAll('{count}',numbers.format(count))
  const form=key+'_'+category
  return t(form in text?form:key+'_other',{count})
}
export function translate(){
  for(const [name,property] of [['copy','textContent'],['label','aria-label'],['content','content'],['placeholder','placeholder']]){
    for(const el of document.querySelectorAll('[data-'+name+']')){
      const phrase=t(el.dataset[name])
      if(property==='textContent')el.textContent=phrase
      else el.setAttribute(property,phrase)
    }
  }
  const url=new URL('https://stonelight.deadlymind.com/')
  if(document.documentElement.dataset.look==='new')url.searchParams.set('look','new')
  if(locale!=='en')url.searchParams.set('lang',locale)
  const home=document.querySelector('.missing a')
  if(home)home.href='/'+url.search
  const canonical=document.querySelector('link[rel="canonical"]')
  if(canonical){
    canonical.href=url.href
    document.querySelector('[property="og:url"]').content=url.href
    const picture=locale==='en'?'/share.jpg':'/social/'+locale+'.jpg'
    for(const el of document.querySelectorAll('[property="og:image"],[name="twitter:image"]'))el.content=url.origin+picture
    for(const el of document.querySelectorAll('[property="og:image:alt"],[name="twitter:image:alt"]'))el.content=text.intro
  }
  globalThis.loadoutShow?.()
}
