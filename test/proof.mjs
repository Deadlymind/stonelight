// No browser or font dependencies. The solver sees only a list of grey pictures
// and their width. The competing single-frame reader gets the actual shifts
// and lamp azimuths, plus the same knowledge of the spacing and typeface.
import { strict as assert } from 'node:assert'
import { blur, reconstruct, shade } from '../src/surface.js'

const alphabet = {
  A:'062046 1343', B:'060030414233033344453606', C:'411001051646',
  D:'06002041452606', E:'40000646 0333', F:'400006 0333',
  G:'411001051636454323', H:'0006 0343 4046', I:'0040 2026 0646',
  J:'104045361605', K:'0006 400346', L:'000646', M:'0600234046',
  N:'06004640', O:'103041453616050110', P:'06003041423303',
  Q:'103041453616050110 2446', R:'06003041423303 2346',
  S:'413010010213334445361605', T:'0040 2026', U:'000516364540',
  V:'002640', W:'0005234540', X:'0046 4006', Y:'002340 2326',
  Z:'00400646'
}
const letters = Object.keys(alphabet)
const cw=48, ch=54, cols=5, rows=5, width=cols*cw, height=rows*ch, size=width*height
const mmPerPixel = 1, depth = .25, radius = 2.5, capHeight = 40
const centerSpan = (capHeight-2*radius)/mmPerPixel
const framesPerSlab = 40
const square = x=>x*x
const bound = (v,l,h)=>Math.max(l,Math.min(v,h))
let seed = 865292
function random() {
  seed = (Math.imul(1664525,seed)+1013904223)>>>0
  return seed/4294967296
}
const gaussian = () => Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random())

function carve(path) {
  const z = new Float32Array(cw*ch)
  for (const stroke of path.split(' ')) {
    for (let k=2; k<stroke.length; k+=2) {
      const x0=12+6*stroke[k-2], y0=(ch-centerSpan)/2 + centerSpan*stroke[k-1]/6
      const dx=12+6*stroke[k]-x0, dy=(ch-centerSpan)/2+centerSpan*stroke[k+1]/6-y0
      for (let y=0; y<ch; y++) for(let x=0; x<cw; x++) {
        const t = bound(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy),0,1)
        const r = Math.hypot(x-x0-t*dx,y-y0-t*dy)*mmPerPixel
        if (r < radius) z[y*cw+x] = Math.min(z[y*cw+x], -depth*(1+Math.cos(Math.PI*r/radius))/2)
      }
    }
  }
  return z
}
const glyphs = letters.map(c => carve(alphabet[c]))
function slope(z,i,step) { return (z[i-step]-z[i+step])/(2*mmPerPixel) || 0 }
function noise(radius) {
  return blur(Float32Array.from({length:size},gaussian),width,radius).map(v=>v*(2*radius+1))
}

// Both the geometry and the stains are independent random fields. Stains have
// no information about the letters. The lens samples a continuous translation.
function slab(sharp) {
  const fine=noise(0), worn=noise(2), bumps=noise(5), grain=noise(0), clouds=noise(4), spots=noise(1)
  const z = fine.map((v,i)=> .060*v+.048*worn[i]+.09*bumps[i])
  const patina = grain.map((v,i)=>sharp
    ? bound(1+.14*v+.21*clouds[i]+.18*spots[i],.28,1.55)
    : bound(1+.19*v+.24*clouds[i]+.26*spots[i],.22,1.7))
  const truth=[]
  for(let k=0; k<rows*cols; k++) {
    const id=Math.floor(random()*letters.length), glyph=glyphs[id]
    truth.push(id)
    const offset=(k%cols)*cw+Math.floor(k/cols)*ch*width
    for(let y=0; y<ch; y++) for(let x=0; x<cw; x++) z[offset+y*width+x] += glyph[y*cw+x]
  }
  return {truth,z,patina}
}

function interpolate(buf,w,i,dx,dy) {
  const tx = Math.floor(dx), ty = Math.floor(dy), j=i+ty*w+tx, a=dx-tx, b=dy-ty
  return (1-b)*((1-a)*buf[j]+a*buf[j+1])+b*((1-a)*buf[j+w]+a*buf[j+w+1])
}
function film({z,patina},sharp) {
  const phase = random()*2*Math.PI
  return Array.from({length:framesPerSlab},(_,k)=>{
    const t=k*2*Math.PI/framesPerSlab
    const angle = t+.44*Math.sin(t+phase)+.13*Math.sin(t*3)+.04*gaussian()
    const elevation = (.4+.075*Math.sin(2*t+phase)+.025*gaussian())
    const lx=Math.sin(angle)*Math.cos(elevation), ly=-Math.cos(angle)*Math.cos(elevation)
    const lz = Math.sin(elevation), exposure=(sharp?220:143)+9*gaussian()
    const dx=random()*3-1.5, dy=random()*3-1.5
    const grey = z.map((_,i)=>{
      const nx=slope(z,i,1), ny=slope(z,i,width)
      const distance=1+.16*((i%width/width-.5)*lx+(Math.floor(i/width)/height-.5)*ly)
      const sun=Math.max(0,(nx*lx+ny*ly+lz)/Math.hypot(nx,ny,1))
      return exposure*patina[i]*((sharp?.14:.43)+distance*sun)
    })
    // A phone focused on an uneven surface still softens the strokes.
    const optical = sharp ? grey : blur(grey,width,1)
    const pixels = new Uint8ClampedArray(sharp ? size : grey)
    for(let y=3;y<height-3;y++) for(let x=3;x<width-3;x++) {
      const i=y*width+x
      pixels[i]=interpolate(optical,width,i,-dx,-dy)+3*gaussian()
    }
    return {pixels,dx,dy,angle}
  })
}

// Matched filters for all 26 letters. Dot products with the two components of
// the ideal shading also give the maximum correlation over any illumination.
const templates = glyphs.map(g=>{
  const points = []
  let xx=0,yy=0,xy=0
  for(let i=0;i<g.length;i++) {
    const x=slope(g,i,1), y=slope(g,i,cw)
    if(!x&&!y) continue
    points.push({id:i,x,y})
    xx+=x*x; yy+=y*y; xy+=x*y
  }
  return {points,xx,yy,xy}
})
function read({pixels,dx,dy,angle},truth) {
  const low=blur(pixels,width,4), patch=new Float32Array(cw*ch)
  const high=pixels instanceof Uint8ClampedArray ? new Float32Array(size) : pixels.slice()
  for(let i=0; i<size; i++) high[i]=(pixels[i]-low[i])/Math.max(25,low[i])
  let known=0, free=0
  const a=Math.sin(angle), b=-Math.cos(angle)
  truth.forEach((letter,k)=>{
    const offset=k%cols*cw+Math.floor(k/cols)*ch*width
    for(let y=3;y<ch-3;y++) for(let x=3;x<cw-3;x++)
      patch[y*cw+x] = interpolate(high,width,offset+y*width+x,dx,dy)
    let max=-Infinity, best=-1, maxFree=-Infinity, bestFree=-1
    templates.forEach(({points,xx,yy,xy},index)=>{
      let u=0,v=0
      for (const {id,x,y} of points) { u+=patch[id]*x; v+=patch[id]*y }
      const score=(u*a+v*b)/Math.sqrt(xx*a*a+yy*b*b+2*xy*a*b)
      const any=(u*u*yy+v*v*xx-2*u*v*xy)/(xx*yy-xy*xy)
      if (score>max) { best=index; max=score }
      if (any>maxFree) { bestFree=index; maxFree=any }
    })
    if (best===letter) known++
    if (bestFree===letter) free++
  })
  return Math.max(known,free)
}

const trials=8, total=2*trials*rows*cols
let single=0, combined=0, error=0, lampError=0
for(const sharp of [true,false]) {
  seed=865292 // paired comparison, same geometry in both lighting conditions
  let bestTotal=0, recoveredTotal=0
  for(let trial=0;trial<trials;trial++) {
  const stone=slab(sharp), movie=film(stone,sharp)
  const best=Math.max(...movie.map(f=>read(f,stone.truth)))
  const surface=reconstruct(movie.map(f=>f.pixels),width)
  const angle=315*Math.PI/180
  const recovered=read({...movie[0],pixels:shade(surface,315,2.2),angle},stone.truth)
  console.log('Stone',trial+1,'best frame',best,'shape',recovered)
  recoveredTotal+=recovered; bestTotal+=best
  for (const [k,f] of movie.entries()) {
    const [tx,ty]=surface.shifts[k]
    error+=Math.hypot(tx-f.dx+movie[0].dx,ty-f.dy+movie[0].dy)
    const predicted=Math.atan2(surface.lights[0][k],-surface.lights[1][k])
    lampError+=Math.acos(Math.cos(predicted-f.angle))*180/Math.PI
  }
  }
  console.log(sharp?'Sharp':'Soft',{bestTotal,recoveredTotal})
  single+=bestTotal; combined+=recoveredTotal
}
const gain=(combined-single)*100/total
const shiftErrorPx=error/(2*trials*framesPerSlab)
const lampErrorDeg=lampError/(2*trials*framesPerSlab)
console.log({total,single,combined,gain,shiftErrorPx,lampErrorDeg})
assert.ok(gain>=10,'Must recover at least ten more letters per hundred')
assert.ok(combined/total>=.75,'Recovered letters should also be readable in absolute terms')
assert.ok(shiftErrorPx<.5 && lampErrorDeg<16,'Estimate shifts and improve on the fixed-speed orbit')
