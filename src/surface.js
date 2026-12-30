// All input is 8-bit luminance. Coordinates start in the top left of the film.
const plane = n => new Float32Array(n)
const clip = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x

export function blur(a, w, r) {
  const h = a.length / w
  const b = plane(a.length), c = plane(a.length)
  for (let y = 0; y < h; y++) {
    const start = y * w
    let sum = 0
    for (let x = -r; x <= r; x++) sum += a[start + clip(x, 0, w-1)]
    for (let x = 0; x < w; x++) {
      b[start + x] = sum / (2*r + 1)
      sum += a[start + Math.min(w-1, x + r+1)] - a[start + Math.max(0, x-r)]
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0
    for (let y = -r; y <= r; y++) sum += b[x + w * clip(y, 0, h-1)]
    for (let y = 0; y < h; y++) {
      c[x + y*w] = sum / (2*r + 1)
      sum += b[x + w * Math.min(h-1, y + r+1)] - b[x + w * Math.max(0, y-r)]
    }
  }
  return c
}

// Fit shifts on the texture of the stone after removing shading at large scales.
// A coarse correlation search finds the peak, then we interpolate within a pixel.
function texture(a, w) {
  const high = blur(a, w, 1), low = blur(a, w, 7)
  for (let i=0; i<a.length; i++) high[i] = (high[i] - low[i]) / Math.max(30, low[i])
  return high
}

function align(ref, frame, w) {
  const h = frame.length/w, t = texture(frame, w)
  const d = clip(Math.round(Math.min(w,h)/40), 9, 12)
  const m = d+2, step = Math.max(1, Math.round(Math.sqrt(w*h/3200)))
  function score(dx, dy) {
    let dot = 0, norm = 0
    for (let y = m; y < h-m; y += step)
      for (let x = m; x < w-m; x += step) {
        const i = y*w+x, v = t[i+dy*w+dx]
        dot += ref[i] * v
        norm += v*v
      }
    return dot / Math.sqrt(1e-8 + norm)
  }
  let x = 0, y = 0, best = -Infinity
  for (let dy = -d; dy<=d; dy++)
    for (let dx = -d; dx<=d; dx++) {
      const v = score(dx,dy)
      if (v > best) { x = dx; y = dy; best = v }
    }
  const refine = (a,b) => clip((b-a) / Math.max(1e-7, 2*(2*best-a-b)), -.5, .5)
  let power=0
  for(let j=m;j<h-m;j+=step) for(let i=m;i<w-m;i+=step) power+=ref[j*w+i]**2
  const confidence=best/Math.sqrt(power+1e-8)
  return [x + refine(score(x-1,y), score(x+1,y)), y + refine(score(x,y-1), score(x,y+1)), confidence]
}

function sample(frame, w, dx, dy) {
  const result = new Uint8Array(frame.length), h = frame.length/w
  for (let y=0; y<h; y++) {
    const fy = clip(y+dy,0,h-1.0001), iy = Math.floor(fy), v = fy-iy
    for (let x=0; x<w; x++) {
      const fx = clip(x+dx,0,w-1.0001), ix = Math.floor(fx), u = fx-ix, i = iy*w+ix
      result[y*w+x] = Math.round((1-v)*((1-u)*frame[i] + u*frame[i+1]) +
        v*((1-u)*frame[i+w] + u*frame[i+w+1]))
    }
  }
  return result
}

function center(a) {
  const mean = a.reduce((s,v) => s+v,0)/a.length
  return a.map(v => v-mean)
}
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0)

// Pseudoinverse of two columns with a small diagonal damping term.
function dual(x,y) {
  const xx = dot(x,x)+1e-5, yy = dot(y,y)+1e-5, xy = dot(x,y)
  const det = xx*yy-xy*xy
  return [x.map((v,i) => (yy*v-xy*y[i])/det), y.map((v,i) => (xx*v-xy*x[i])/det)]
}

// Estimate a first pair of slope maps assuming a clockwise orbit. Project
// frames onto those maps to recover deviations in speed and elevation.
// Constrain the direction to the guided orbit where the evidence is weak.
// Invalid margins, clipped highlights and deep shadows would bias the fit.
function lamps(frames, mean, w, phases) {
  const n = frames.length, step = Math.max(1, Math.ceil(mean.length / 8192))
  const border = Math.ceil(Math.min(w,mean.length/w)*.06)
  const indices = []
  for (let j=w*border; j<mean.length-w*border; j+=step) {
    if (j%w > border && j%w < w-border && mean[j]>35 && mean[j]<220) indices.push(j)
  }
  const m = indices.length
  const field = frames.map(f => {
    const v = plane(m)
    for (let i=0; i<m; i++) {
      const j=indices[i]
      v[i]=clip((f[j]-mean[j])/mean[j],-.4,.4)
    }
    return v
  })
  const x = center(phases.map(t=>Math.sin(t)))
  const y = center(phases.map(t=>-Math.cos(t)))
  const [a,b] = dual(x,y), u = plane(m), v = plane(m)
  for (let k=0; k<n; k++) for (let i=0; i<m; i++) {
    u[i] += a[k]*field[k][i]
    v[i] += b[k]*field[k][i]
  }
  const [p,q] = dual(u,v)
  const guided = (initial,map) => center(field.map((f,k) =>
    initial[k]+.83*clip(dot(f,map)-initial[k],-.95,.95)))
  return [guided(x,p),guided(y,q)]
}

function flatten(a, w) {
  const low = blur(a, w, Math.max(8, Math.round(w/20)))
  for (let i=0; i<a.length; i++) a[i] -= low[i]
  return a
}

export function reconstruct(input, w) {
  // Correlation on a finite patch can have an asymmetric peak even for
  // identical pixels. Subpixel interpolation would turn that into shading.
  const first=input[0]
  const same=input.map(frame=>{
    if(frame===first)return true
    for(let i=0;i<first.length;i++)if(frame[i]!==first[i])return false
    return true
  })
  if(same.every(Boolean))throw Error('flat')
  const ref = texture(first,w), n = input.length, size = ref.length
  const mean = plane(size), shifts = [], frames = []
  const phases=[]
  let shaky=false
  for (const [index,f] of input.entries()) {
    const [dx,dy,confidence]=same[index]?[0,0,1]:align(ref,f,w)
    shifts.push([dx,dy])
    const shift=Math.max(Math.abs(dx),Math.abs(dy))
    if(shift>Math.max(3.5,Math.min(w,size/w)*.02)||confidence<.28)shaky=true
    // Reject ambiguous matches and peaks on the search boundary. Keep
    // each surviving exposure at its actual position around the orbit.
    if(confidence<.12||shift>=clip(Math.round(Math.min(w,size/w)/40),9,12)-.25)continue
    phases.push(index*2*Math.PI/input.length)
    const aligned = sample(f, w, dx,dy)
    let sum=0
    for (let i=0; i<size; i++) sum+=aligned[i]
    const scale = 125/Math.max(16, sum/size)
    for (let i=0; i<size; i++) {
      aligned[i] = Math.min(255,Math.round(aligned[i]*scale))
      mean[i] += aligned[i]
    }
    frames.push(aligned)
  }
  if(frames.length<Math.max(4,n*.65))throw Error('motion')
  for(let i=0;i<size;i++)mean[i]/=frames.length
  const [x,y] = lamps(frames,mean,w,phases)
  const [a,b] = dual(x,y), gx = plane(size), gy = plane(size)
  for (let k=0; k<frames.length; k++) {
    const frame = frames[k]
    for (let i=0; i<size; i++) {
      const r = (frame[i]-mean[i])/Math.max(30,mean[i])
      gx[i] += a[k]*r
      gy[i] += b[k]*r
    }
  }
  flatten(gx,w)
  flatten(gy,w)
  return {w, h:size/w, mean, gx, gy, shifts, shaky, count:frames.length, lights:[x,y]}
}

export function shade(surface, degrees, gain, color=false) {
  const {gx, gy, mean} = surface
  // Surface axes are relative to the first lamp position and direction of
  // travel. Rotate or reflect the virtual light instead of resampling pixels.
  degrees=(degrees-(surface.start||0))*(surface.reverse?-1:1)
  const dx = Math.sin(degrees*Math.PI/180), dy = -Math.cos(degrees*Math.PI/180)
  const out = new Uint8ClampedArray(mean.length)
  for (let i=0; i<out.length; i++) {
    const gradient = (gx[i]*dx+gy[i]*dy)*gain
    out[i] = (color ? mean[i] : 128) * (1 + gradient)
  }
  return out
}
