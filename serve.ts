import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(fileURLToPath(new URL('./game/', import.meta.url)));
const types: Record<string,string> = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
const port=Number(process.env.PORT)||8080;
createServer((req,res)=>{
  let path=decodeURIComponent((req.url||'/').split('?')[0]);if(path==='/')path='/index.html';
  const file=resolve(root,'.'+normalize(path));if(file!==root&&!file.startsWith(root+sep)){ res.writeHead(403).end('forbidden');return;}
  try{if(!statSync(file).isFile())throw new Error('not file');res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(readFileSync(file));}catch{res.writeHead(404).end('not found');}
}).listen(port,'0.0.0.0',()=>process.stdout.write(`Wreckyard on http://localhost:${port}\n`));
