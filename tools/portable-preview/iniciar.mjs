import http from 'node:http';
import {readFileSync,realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';

const here=dirname(fileURLToPath(import.meta.url));
const dist=realpathSync(resolve(here,'dist'));
const manifest=JSON.parse(readFileSync(resolve(here,'manifest.json'),'utf8'));
const host='127.0.0.1',port=process.argv.includes('--novo-espaco')?43862:43861,url='http://'+host+':'+port+'/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.map':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const assets=new Map();
for(const [name,expected] of Object.entries(manifest.files)){
  const path=realpathSync(resolve(dist,name));
  if(!path.startsWith(dist+sep))throw Error('Arquivo fora da previa: '+name);
  const bytes=readFileSync(path);
  if(createHash('sha256').update(bytes).digest('hex')!==expected)throw Error('Arquivo alterado ou incompleto: '+name);
  assets.set(name,{bytes,mime:mime[extname(name)]||'application/octet-stream'});
}
const server=http.createServer((req,res)=>{
  const fail=(code,message)=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(message);};
  if(req.headers.host!==host+':'+port)return fail(403,'Acesse apenas '+url);
  if(req.method!=='GET'&&req.method!=='HEAD')return fail(405,'Metodo nao permitido.');
  let name;
  try{const target=new URL(req.url,url);if(target.origin!==new URL(url).origin)return fail(403,'Origem invalida.');name=decodeURIComponent(target.pathname).slice(1)||'index.html';}
  catch{return fail(400,'Endereco invalido.');}
  const asset=assets.get(name);
  if(!asset)return fail(404,'Arquivo nao encontrado.');
  res.writeHead(200,{'Content-Type':asset.mime,'Content-Length':asset.bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(req.method==='HEAD'?undefined:asset.bytes);
});
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'A porta '+port+' esta ocupada. Feche apenas a previa deste espaco.':error.message);process.exitCode=1;});
server.listen(port,host,()=>{
  console.log('Tracker Studio - previa local: '+url+'\nMantenha esta janela aberta. Pressione Ctrl+C para encerrar.');
  if(!process.argv.includes('--no-open')&&process.platform==='win32'){
    const browser=spawn('cmd.exe',['/d','/c','start','',''+url],{stdio:'ignore'});browser.on('error',()=>{});browser.unref();
  }
});
