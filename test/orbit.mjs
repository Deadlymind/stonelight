// Independent three-glyph simulation from the finishing review. No solver filters used.
import {reconstruct,shade} from '../src/surface.js'
import assert from 'node:assert/strict'
const out=[],tau=2*Math.PI
for(let i=0;i<32;i++){
 let seed=2133+157*i
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
 const [w,h]=i%2?[116,180]:[180,116],n=w*h
 const angle=i%8<5?0:i%8===5?Math.PI/2:i%8===6?Math.PI:0
 const sign=i%8===7?-1:1,shake=i%8===4?7:i%8===3?3:1
 const a=new Float32Array(n),b=new Float32Array(n),paint=new Float32Array(n)
 const edges=[[20,18,20,62],[20,62,43,62],[55,18,55,60],[55,60,84,60],[84,60,84,18],[96,18,123,61],[123,18,96,61]]
 function depth(x,y){
   x*=152/w;y*=80/h
   let nearest=Math.min(...edges.map(([ax,ay,bx,by])=>{
    let u=bx-ax,v=by-ay,t=Math.min(1,Math.max(0,((x-ax)*u+(y-ay)*v)/(u*u+v*v)))
    return (x-ax-t*u)**2+(y-ay-t*v)**2
   }))
   return -.25*Math.exp(-nearest/6)
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const j=x+w*y
   a[j]=(depth(x-1,y)-depth(x+1,y))*.85;b[j]=(depth(x,y-1)-depth(x,y+1))*.85
   paint[j]=108+22*Math.sin(x/6+y/10+i)+17*Math.cos(y/5+i)+(random()-.5)*66
 }
 const truth=[],frames=Array.from({length:40},(_,k)=>{
   const dx=k?Math.round((random()*2-1)*shake):0,dy=k?Math.round((random()*2-1)*shake):0
   truth.push([dx,dy])
   const t=angle+sign*tau*k/40,exposure=1+(.08+.06*(i%4))*Math.sin(2*t+i)+.04*random()
   return Uint8Array.from(paint,(_,j)=>{
    const x=((j%w)-dx+w)%w,y=(Math.floor(j/w)-dy+h)%h,m=x+w*y
    return Math.max(0,Math.min(255,Math.round(exposure*paint[m]*(1+a[m]*Math.sin(t)-b[m]*Math.cos(t))+random()*3)))
   })
 })
 const rec=reconstruct(frames,w),render=shade({...rec,start:angle*360/tau,reverse:sign===-1},315,2.2)
 let p=0,q=0,r=0
 for(let j=0;j<n;j++){
   const x=j%w,y=Math.floor(j/w)
   if(x<11||x>w-12||y<11||y>h-12)continue
   const u=-(a[j]+b[j]),v=render[j]-128
   p+=u*v;q+=u*u;r+=v*v
 }
 const corr=p/Math.sqrt(q*r)
 const motion=rec.shifts.reduce((s,[x,y],k)=>s+Math.hypot(x-truth[k][0],y-truth[k][1]),0)/40
 out.push({i,w,h,sign,start:angle*360/tau,shake,corr,motion})
 out.at(-1).shaky=rec.shaky
}
for(let i=0;i<8;i++){
 const group=out.filter(t=>t.i%8===i),avg=k=>+(group.reduce((a,z)=>a+z[k],0)/4).toFixed(3)
 console.log(i,group[0].shake,group[0].sign,group[0].start,avg('corr'),avg('motion'))
}
assert.deepEqual(out.filter(t=>t.corr<.9).map(t=>t.i),[], 'Wrong light direction or poor registration')
assert.deepEqual(out.filter(t=>!!t.shaky!==(t.shake===7)).map(t=>t.i),[], 'Unreported motion or false motion warning')

