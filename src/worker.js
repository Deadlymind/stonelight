import { reconstruct } from './surface.js'

self.onmessage=({data:{frames,width}})=>{
  try {
    const s=reconstruct(frames,width)
    const {gx,gy,mean}=s
    let energy=0
    for(let i=0;i<gx.length;i++) energy+=gx[i]**2+gy[i]**2
    if (energy/gx.length<.000025) {
      self.postMessage({error:'flat'})
      return
    }
    self.postMessage(s,[gx.buffer,gy.buffer,mean.buffer])
  } catch(e) {
    self.postMessage({error:['motion','flat'].includes(e.message)?e.message:'process'})
  }
}
