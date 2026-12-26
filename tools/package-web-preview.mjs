// Package the compiled app and local-only launchers. No installation, network or APK.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, realpathSync, lstatSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative, sep, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HOME=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const TEMPLATE=resolve(HOME,'tools/portable-preview');
const launches=['ABRIR-TRACKER.bat','ABRIR-NOVO-ESPACO.bat','iniciar.mjs','iniciar.py','LEIA-PRIMEIRO.txt'];
function walk(root,dir=root){
  return readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(item=>{
    const p=resolve(dir,item.name);
    if(item.isSymbolicLink())throw Error('Link simbólico não permitido no build: '+p);
    if(item.isDirectory())return walk(root,p);
    if(!item.isFile())throw Error('Arquivo especial não permitido: '+p);
    return [{file:p,name:relative(root,p).split(sep).join('/')}];
  });
}
export function packageWebPreview({root=HOME,commit='local'}={}){
  const base=realpathSync(root),dist=resolve(base,'dist'),out=resolve(base,'web-preview');
  if(existsSync(out))throw Error('A pasta web-preview já existe. Guarde ou renomeie a cópia antes de preparar outra.');
  if(!existsSync(dist)||!lstatSync(dist).isDirectory()||lstatSync(dist).isSymbolicLink())throw Error('Execute npm run build primeiro.');
  const files=walk(dist);
  if(!['index.html','manifest.webmanifest','sw.js'].every(name=>files.some(f=>f.name===name)))throw Error('Build web incompleto.');
  const normalized=/^[a-f0-9]{7,40}$/i.test(commit)?commit:'local';
  const hashes={};
  mkdirSync(out);
  try{
    for(const f of files){
      const target=resolve(out,'dist',f.name),rel=relative(out,target);
      if(rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('Caminho inválido.');
      const bytes=readFileSync(f.file);
      mkdirSync(dirname(target),{recursive:true});
      writeFileSync(target,bytes);
      hashes[f.name]=createHash('sha256').update(bytes).digest('hex');
    }
    for(const name of launches){
      if(name==='LEIA-PRIMEIRO.txt')writeFileSync(resolve(out,name),readFileSync(resolve(TEMPLATE,name),'utf8').replace('{{COMMIT}}',normalized));
      else copyFileSync(resolve(TEMPLATE,name),resolve(out,name));
    }
    writeFileSync(resolve(out,'manifest.json'),JSON.stringify({commit:normalized,port:43861,freshPreviewPort:43862,files:hashes},null,2)+'\n');
  }catch(error){rmSync(out,{recursive:true,force:true});throw error;}
  return {directory:out,commit:normalized,files:Object.keys(hashes).length,origin:'http://127.0.0.1:43861/',freshOrigin:'http://127.0.0.1:43862/'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const i=process.argv.indexOf('--commit'),git=spawnSync('git',['rev-parse','HEAD'],{cwd:HOME,encoding:'utf8'});
    console.log(JSON.stringify(packageWebPreview({commit:i>=0?process.argv[i+1]:git.status===0?git.stdout.trim():'local'}),null,2));
  }catch(error){console.error(error.message);process.exitCode=1;}
}
