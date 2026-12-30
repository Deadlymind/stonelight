import {text as English} from '../src/en.js';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
export {English};
export const languages='en fr ar tr es de it pt nl pl ru uk hi bn id vi ja ko zh ur'.split(' ');
const slots=t=>(t.match(/\{\w+\}/g) || []).sort();
// Shared labels and words identical in those languages are intentional.
const shared=new Set(['languageName','brand','medallion','missingTitle','missingCode','directionValue',
 'gainValue','values','saveFormat','repo','loadout','inscription']);
const sameWords=new Set('de.strength fr.strength pl.strength de.original es.original fr.original pt.original fr.notes fr.date it.privacyTitle nl.privacyTitle'.split(' '));
function compare(source,result,path){
 if(typeof source==='string'){
  assert.equal(typeof result,'string',path);
  if(source===result)assert(shared.has(path.split('.')[1]) || sameWords.has(path),'English unchanged at '+path);
  assert(result.length||!source.length,path);
  assert(!/[⟦⟧\uFFFD]/.test(result),path);
  assert.deepEqual(slots(source),slots(result),path);
  assert.equal(source.split('\n').length,result.split('\n').length,path);
  return;
 }
 assert.equal(Array.isArray(result),Array.isArray(source),path);
 assert.deepEqual(Object.keys(source).sort(),Object.keys(result).sort(),path);
 for(const key of Object.keys(source))compare(source[key],result[key],path+'.'+key);
}
export async function loadPack(lang){
 assert(languages.includes(lang));
 const pack=JSON.parse(await readFile(new URL('../locales/'+lang+'.json',import.meta.url)));
 assert.equal(pack.lang,lang);
 compare(English,pack.words,lang);
 const categories=new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
 for(const [path,variants] of Object.entries(pack.forms)){
   const source=path.split('.').reduce((value,k)=>value[k],English);
   assert.equal(typeof source,'string',path);
   for(const [category,text] of Object.entries(variants)){
     assert(categories.includes(category),lang+' '+category);
     compare(source,text,lang+'.'+path+'.'+category);
   }
 }
 if(['ru','uk'].includes(lang))assert(pack.forms.frames_other?.few);
 assert.deepEqual(pack.words.inscription,English.inscription);
 assert.equal(pack.words.medallion,English.medallion);
 return pack;
}
