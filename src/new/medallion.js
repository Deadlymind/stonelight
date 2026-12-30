import {blur} from '../surface.js'
import {noise} from '../example.js'
import {text} from '../words.js'

// A fictional owl seal. Paint the burin strokes as a depth mask, then
// combine those incisions with the mineral, flakes and the broken edge.
const w=1024,h=1024,size=w*h
function engrave(ctx){
  ctx.translate(w/2,h/2)
  ctx.lineJoin='round'
  ctx.lineCap='round'
  ctx.fillStyle=ctx.strokeStyle='#fff'
  const fill=d=>ctx.fill(new Path2D(d))
  const line=(d,thickness=10)=>{
    ctx.lineWidth=thickness
    ctx.stroke(new Path2D(d))
  }
  const ring=(x,y,r,thickness=10)=>{
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    if(thickness){ctx.lineWidth=thickness;ctx.stroke()}else ctx.fill()
  }
  ring(0,0,414,9)
  ring(0,0,380,6)
  for(let i=0;i<88;i++){
    ring(0,-397,i%11===0?10:5,0)
    ctx.rotate(Math.PI/44)
  }
  // A crescent, the forehead, two mirrored wings and olive branches.
  fill('M40 -347 A56 56 0 1 0 65 -271 A49 49 0 0 1 40 -347')
  fill('M0 -214 L14 -192 L0 -168 L-14 -192Z')
  fill('M0 -100 Q43 -94 0 -22 Q-43 -94 0 -100')
  line('M-218 196 H218',13)
  for(const side of [-1,1]){
    ctx.save()
    ctx.scale(side,1)
    line('M0 -149 C41 -210 103 -173 180 -243 Q164 -204 161 -152 Q221 -62 129 -8 Q195 19 184 163 Q131 149 101 128 Q78 168 31 165 H0',15)
    line('M14 -148 Q80 -179 130 -173 Q113 -154 110 -144',7)
    ring(87,-92,69,11)
    ring(87,-92,44,7)
    ring(87,-92,23,0)
    line('M53 -8 Q104 5 101 72 Q104 122 168 151 M118 13 Q132 81 163 115 M139 4 Q191 38 184 163',10)
    for(const [x,y] of [[32,13],[62,57],[30,101]]){
      ctx.save()
      ctx.translate(x,y)
      fill('M-21 -8 Q0 5 21 -8 Q11 29 0 29 Q-11 29 -21 -8')
      ctx.restore()
    }
    for(let i=0;i<3;i++){
      const x=45+i*24
      line('M'+x+' 172q-10 23 1 39',12)
    }
    line('M211 157 Q338 61 272 -111',8)
    for(const [x,y,a] of [[232,137,.65],[265,96,.4],[284,48,.17],[291,-5,-.08],[286,-56,-.21]]){
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(a)
      fill('M0 0 Q-44 -9 -41 -65 Q-5 -53 0 0 M3 -5 Q45 -9 46 -67 Q7 -45 3 -5')
      ctx.restore()
    }
    fill('M234 -140 Q260 -193 226 -235 Q204 -173 234 -140')
    for(const [x,y] of [[117,-282],[310,128],[217,236]]){
      ctx.save()
      ctx.translate(x,y)
      fill('M0 -26 L7 -6 L23 0 L7 6 L0 26 L-7 6 L-23 0 L-7 -6 Z')
      ctx.restore()
    }
    ctx.restore()
  }
  const chars=Array.from(text.medallion)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='bold 87px Georgia,serif'
  const delta=Math.min(.235,1.48/chars.length)
  for(const [i,c] of chars.entries()){
    ctx.save()
    ctx.rotate(((chars.length-1)/2-i)*delta)
    ctx.fillText(c,0,295,delta*285)
    ctx.restore()
  }
}

export function example(){
  let seed=810259
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const ctx=canvas.getContext('2d')
  engrave(ctx)
  const alpha=ctx.getImageData(0,0,w,h).data
  const cut=blur(blur(Float32Array.from({length:size},(_,i)=>alpha[4*i+3]/255),w,3),w,2)
  const [rock,ore,grain,fleck,dust]=[142,37,13,5,2].map(s=>noise(s,rand,w,h))
  const plane=()=>new Float32Array(size)
  const gx=plane(),gy=plane(),z=plane(),mean=plane(),tint=new Uint8ClampedArray(4*size)
  for(let j=0,y=0;y<h;y++)for(let x=0;x<w;x++,j++){
    const a=rock(x,y),b=ore(x,y),c=grain(x,y),d=fleck(x,y),e=dust(x,y),r=rand()-.5
    const radius=Math.hypot(x-512,y-512)
    const rim=465-radius+24*a+18*b+8*c+3*d+2*e
    if(rim<0)continue
    const pore=Math.max(0,b*.25+c*.45+d*.65+e*.8+r*.6-.74)
    const copper=Math.max(0,Math.min(1,.14+a*.31+b*.36+c*.23+d*.18))
    const seam=Math.max(0,1-Math.abs(y-.45*x-118+b*19+c*6+d*2)/4)
    const etch=cut[j]*(.96+.23*c+.08*d)
    z[j]=12+2.9*a+1.3*b+.48*c+.21*d+.10*e+.1*r-2*pore
      -5.25*etch-1.6*seam+Math.min(0,rim-27)*.35
    const value=Math.max(16,Math.min(214,115+21*a+17*b+11*c+9*d+8*e+22*r
      -45*pore-37*etch-20*seam+Math.min(0,rim-30)*1.5))
    mean[j]=value
    tint[j*4]=value*(.89-.21*copper)
    tint[j*4+1]=value*(.98+.08*copper)
    tint[j*4+2]=value*(1.04+.05*copper)
    tint[j*4+3]=255
  }
  for(let j=w;j<size-w;j++){
    gx[j]=(z[j-1]-z[j+1])*.56
    gy[j]=(z[j-w]-z[j+w])*.56
  }
  return {w,h,gx,gy,mean,tint,demo:true}
}
