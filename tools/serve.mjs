import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const root=new URL('../',import.meta.url)
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',jpg:'image/jpeg'}
export const server=createServer(async(req,res)=>{
  let path
  try {
    path=new URL(req.url,'http://localhost').pathname
    if(path==='/') path='/index.html'
    if(!/^\/(?:[\w-]+\.(?:html|css|svg|jpg|js)|src\/[\w-]+\.js)$/.test(path)) throw Error()
    const data=await readFile(new URL(path.slice(1),root))
    res.writeHead(200,{'Content-Type':types[path.split('.').pop()]+'; charset=utf-8','Cache-Control':'no-cache'})
    res.end(data)
  } catch {
    res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'})
    res.end(await readFile(new URL('404.html',root)))
  }
})
server.listen(4406,'127.0.0.1',()=>console.log('StoneLight · http://localhost:4406/'))
