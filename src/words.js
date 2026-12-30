import {text as english} from './en.js'

export const locale='en'
const pseudo=typeof location!=='undefined'&&new URL(location.href).searchParams.get('pseudo')==='1'
function mark(value){
  if(typeof value==='string')return '⟦'+value+'⟧'
  if(Array.isArray(value))return value.map(mark)
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,mark(v)]))
}
export const text=pseudo?mark(english):english
const numbers=new Intl.NumberFormat(locale)
const rules=new Intl.PluralRules(locale)
export const decimal=new Intl.NumberFormat(locale,{minimumFractionDigits:1,maximumFractionDigits:1})
export function t(key,slots={}){
  const pattern=text[key]
  if(typeof pattern!=='string')throw Error('Missing phrase '+key)
  return pattern.replace(/\{(\w+)\}/gu,(_,slot)=>{
    if(!Object.hasOwn(slots,slot))throw Error('Missing value for '+slot)
    const value=slots[slot]
    return typeof value==='number'?numbers.format(value):String(value)
  })
}
export function plural(key,count){
  const form=key+'_'+rules.select(count)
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
}
