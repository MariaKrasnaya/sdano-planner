import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const types=new Map([['index.html','text/html'],['style.css','text/css'],['app.js','text/javascript'],['core.js','text/javascript']])
createServer(async(req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html'
 if(!types.has(file))return res.writeHead(404).end()
 try{const content=await readFile(new URL(file,import.meta.url))
 res.writeHead(200,{'Content-Type':types.get(file)+'; charset=utf-8','Cache-Control':'no-store'}).end(content)}
 catch{res.writeHead(500).end()}
}).listen(5173,'127.0.0.1',()=>console.log('http://127.0.0.1:5173/'))
