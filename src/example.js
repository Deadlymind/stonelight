import {blur} from './surface.js'
import {text} from './words.js'

// A fictional tablet. All lettering, borders, inclusions and fissures are
// carved into a procedural surface, so the sample can be lit from any angle.
const w=1320,h=900
function tablet(ctx) {
  ctx.fillStyle=ctx.strokeStyle='#fff'
  ctx.textAlign='center'
  ctx.lineJoin='round'
  const lines=[[194,351,23],[124,532,9],[139,703,19]]
  lines.forEach(([size,y,spacing],i)=>{
    ctx.font='bold '+size+'px Georgia, "Times New Roman", serif'
    const line=text.inscription[i], advances=Array.from(line,c=>ctx.measureText(c).width+spacing)
    let x=w/2-(advances.reduce((a,b)=>a+b,0)-spacing)/2
    Array.from(line,(c,k)=>{
      ctx.fillText(c,x+(advances[k]-spacing)/2,y)
      x+=advances[k]
    })
  })
  ctx.lineWidth=7
  const path=d=>ctx.stroke(new Path2D(d))
  const shape=d=>ctx.fill(new Path2D(d))
  ctx.save()
  ctx.translate(w/2,0)
  for(const side of [-1,1]) {
    ctx.save()
    ctx.scale(side,1)
    path('M172 138H425 M215 775H32 M551 358V206Q487 206 487 138H465 M551 571V696Q487 696 487 765H447')
    path('M306 285H469 M312 657H434')
    shape('M325 285L370 275L479 285L370 295Z M350 657L380 648L449 657L380 666Z')
    shape('M508 268L526 285L508 302L490 285Z M466 641L482 657L466 673L450 657Z')
    for (let i=0; i<5; i++){
      ctx.save()
      ctx.translate(231+i*36,775-2*i*i)
      ctx.rotate(-i*.11)
      shape('M0 0Q-26 -20 -25 -48Q1 -33 0 0 M9 0Q34 -8 56 4Q32 21 9 0')
      ctx.restore()
    }
    path('M214 775Q336 784 410 714')
    ctx.restore()
  }
  ctx.translate(0,139)
  ctx.beginPath()
  ctx.arc(0,0,33,0,2*Math.PI)
  ctx.stroke()
  for(let i=0;i<16;i++){
    ctx.rotate(Math.PI/8)
    shape(i%2 ? 'M-5 -45L0 -67L5 -45Z' : 'M-6 -45L0 -85L6 -45Z')
  }
  ctx.restore()
  shape('M645 775L660 760L675 775L660 790Z')
}

export function noise(scale,rand,span=w,rise=h) {
  const width=Math.ceil(span/scale)+2, height=Math.ceil(rise/scale)+2
  const cells=new Float32Array(width*height)
  for(let i=0;i<cells.length;i++)cells[i]=rand()*2-1
  return (x,y)=>{
    const u=x/scale, v=y/scale
    const i=Math.floor(u), j=Math.floor(v), k=j*width+i
    let a=u-i,b=v-j
    a=a*a*(3-2*a)
    b=b*b*(3-2*b)
    return (cells[k]*(1-a)+cells[k+1]*a)*(1-b)+(cells[k+width]*(1-a)+cells[k+width+1]*a)*b
  }
}

export function example() {
  let state=12849
  function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296}
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  tablet(ctx)
  const alpha=()=> {
    const data=ctx.getImageData(0,0,w,h).data
    const mask=new Float32Array(w*h)
    for(let i=0;i<mask.length;i++)mask[i]=data[i*4+3]/255
    return mask
  }
  const carving=blur(blur(alpha(),w,4),w,3)
  ctx.clearRect(0,0,w,h)
  ctx.lineCap='round'
  function split(x,y,angle,n){
    for(let i=0;i<n;i++){
      const nx=x+Math.cos(angle)*7+(rand()-.5)*10
      const ny=y+Math.sin(angle)*7+(rand()-.5)*10
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(nx,ny)
      ctx.lineWidth=.7+4*(1-i/n)*rand()
      ctx.stroke()
      if(n>22&&rand()<.045) split(nx,ny,angle+rand()*3-1.5,17)
      x=nx;y=ny
      angle+=(rand()-.5)*.24
    }
  }
  split(246,-10,2,69)
  split(1050,-10,.75,67)
  split(1108,910,-.95,94)
  split(318,910,-2.48,53)
  split(1330,303,2.98,38)
  const crack=blur(alpha(),w,1)
  const [veins,clay,grain,sand,dust]=[173,43,13,5,2].map(s=>noise(s,rand))
  const field=()=>new Float32Array(w*h)
  const z=field(),mean=field(),gx=field(),gy=field(),tint=new Uint8ClampedArray(w*h*4)
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++) {
    const a=veins(x,y), b=clay(x,y), c=grain(x,y), d=sand(x,y), e=dust(x,y)
    const f=rand()-.5
    const chip=Math.max(0,d+.65*e+.42*c+.45*f-.73)
    const stain=.55*a+.36*b+.16*c+.08*d
    const edge=Math.min(x,w-x,y,h-y)+a*43+b*20+c*11+d*6
    const cut=carving[i]*(1+.23*c+.12*d)
    z[i]=3*a+.9*b+.51*c+.24*d+.087*e+.085*f-2.2*chip-3.8*crack[i]-4.8*cut+Math.min(0,edge-21)*.28
    const level=153+65*stain+12*d+13*e+24*f-49*chip-66*crack[i]-25*cut
    const wear=Math.min(1,Math.max(.18,.68+edge/140))
    mean[i]=Math.max(12,level*wear)
    const warm=Math.max(0,.5+stain)
    tint[4*i]=mean[i]*(1.1+.16*warm)
    tint[4*i+1]=mean[i]*.98
    tint[4*i+2]=mean[i]*(.87-.19*warm)
    tint[4*i+3]=255
  }
  for(let i=w;i<z.length-w;i++) {
    gx[i]=(z[i-1]-z[i+1])*.55
    gy[i]=(z[i-w]-z[i+w])*.55
  }
  return {w,h,gx,gy,mean,tint,demo:true}
}
