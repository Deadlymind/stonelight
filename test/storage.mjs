import {pack,unpack} from '../src/storage.js'
import assert from 'node:assert/strict'
const pixels=100*80, stone={w:100,h:80,count:6,shaky:true,tint:new Uint8ClampedArray(4*pixels).fill(240),
  gx:new Float32Array(pixels).fill(.2),gy:new Float32Array(pixels),mean:new Float32Array(pixels).fill(100)}
const settings={mode:'shape',angle:125,gain:3.2,point:{x:.5,y:.1},start:90,reverse:true,reading:'💡 漢字',place:'القدس',date:'2026-11-23'}
const file=pack(stone,settings)
const saved=await unpack(file)
assert.deepEqual(saved.settings,settings)
assert.deepEqual(saved.stone,stone)
for(const wrong of [new Blob(),file.slice(0,-1),new Blob(['not here']),pack(stone,{...settings,angle:990}),pack({...stone,w:70},settings)])await assert.rejects(()=>unpack(wrong))
console.log('Portable surface and notes round trip, five invalid inputs rejected')
