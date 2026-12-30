const prefix='stone-light-'
const version=prefix+'3'
const files=['./','./index.html','./404.html','./style.css','./icon.svg','./preview.jpg',
  './src/en.js','./src/film.js','./src/main.js','./src/example.js','./src/surface.js','./src/worker.js']
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys())
      if(name.startsWith(prefix)&&name!==version) await caches.delete(name)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET'||new URL(request.url).origin!==location.origin) return
  event.respondWith((async()=>{
    const cache=await caches.open(version)
    const hit=await cache.match(request,{ignoreSearch:true})
    if(hit) return hit
    try { return await fetch(request) }
    catch { return new Response(await (await cache.match('./404.html')).text(),
      {status:404,headers:{'Content-Type':'text/html; charset=utf-8'}}) }
  })())
})
