#!/usr/bin/env node
/**
 * Prepare a separate, DEBUG-only Android Studio project from an already compiled
 * Tracker Studio dist and the historical Android wrapper. No Gradle/SDK process,
 * credentials, upload, APK or device action is performed.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {inflateRawSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const SOURCE='reference/tracker-android-v0.4-source.zip';
const PREFIX='Tracker-Android-Projeto-APK-v0.4/';
const TARGET='android-preview';
const MAX_ARCHIVE=80*1024*1024, MAX_FILE=64*1024*1024,MAX_EXPANDED=256*1024*1024,MAX_ENTRIES=4000;
const utf8=new TextDecoder('utf-8',{fatal:true});
const fail=(msg)=>{throw new Error(msg);};
const check=(ok,msg)=>{if(!ok)fail(msg);};
export function safeRelativePath(name,{directory=false}={}){
 check(typeof name==='string'&&name.length>0&&name.length<=512,'Caminho vazio ou muito longo');
 check(!/[\\\u0000-\u001f\u007f:*?"<>|]/.test(name)&&!name.startsWith('/'),'Caminho ZIP/asset inseguro: '+name);
 const raw=directory&&name.endsWith('/')?name.slice(0,-1):name;
 const parts=raw.split('/');
 check(parts.every(s=>s&&s!=='.'&&s!=='..'&&!/[ .]$/.test(s)&&!(/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(s))),'Segmento de caminho inseguro: '+name);
 return parts.join('/');
}
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(buf){let c=0xffffffff;for(const b of buf)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
const sha256=buf=>createHash('sha256').update(buf).digest('hex');
function range(buffer,offset,length,msg){check(Number.isInteger(offset)&&Number.isInteger(length)&&offset>=0&&length>=0&&offset+length<=buffer.length,msg);}
function collisionKey(s){return s.normalize('NFC').toLowerCase();}
/** Read central directory and verify ZIP entries without installing/unzipping external code. Stored/deflated ordinary files only. */
export function parseWrapperZip(buffer){
 check(Buffer.isBuffer(buffer)&&buffer.length>=22&&buffer.length<=MAX_ARCHIVE,'ZIP ausente ou acima do limite');
 let eocd=-1;
 for(let p=buffer.length-22;p>=Math.max(0,buffer.length-22-65535);p--){if(buffer.readUInt32LE(p)===0x06054b50&&p+22+buffer.readUInt16LE(p+20)===buffer.length){eocd=p;break;}}
 check(eocd>=0,'Diretório central ZIP não encontrado');
 const disk=buffer.readUInt16LE(eocd+4),cdDisk=buffer.readUInt16LE(eocd+6),count=buffer.readUInt16LE(eocd+10),size=buffer.readUInt32LE(eocd+12),start=buffer.readUInt32LE(eocd+16);
 check(disk===0&&cdDisk===0&&buffer.readUInt16LE(eocd+8)===count&&count>0&&count<=MAX_ENTRIES&&start+size===eocd,'ZIP multidisco, ZIP64 ou diretório inválido não suportado');
 range(buffer,start,size,'Diretório ZIP fora dos limites');
 let cursor=start,total=0;const files=new Map(),seen=new Set(),spans=[];
 for(let i=0;i<count;i++){
  range(buffer,cursor,46,'Entrada central truncada');
  check(buffer.readUInt32LE(cursor)===0x02014b50,'Assinatura central inválida');
  const flags=buffer.readUInt16LE(cursor+8),method=buffer.readUInt16LE(cursor+10),crc=buffer.readUInt32LE(cursor+16),csize=buffer.readUInt32LE(cursor+20),usize=buffer.readUInt32LE(cursor+24),nlen=buffer.readUInt16LE(cursor+28),xlen=buffer.readUInt16LE(cursor+30),clen=buffer.readUInt16LE(cursor+32),ext=buffer.readUInt32LE(cursor+38),local=buffer.readUInt32LE(cursor+42);
  check(buffer.readUInt16LE(cursor+34)===0&&!(flags&0x2041)&&[0,8].includes(method),'Entrada ZIP criptografada, multidisco ou compressão não suportada');
  range(buffer,cursor+46,nlen+xlen+clen,'Nome ZIP truncado');
  check(cursor+46+nlen+xlen+clen<=eocd,'Entrada extrapola diretório central');
  const rawName=utf8.decode(buffer.subarray(cursor+46,cursor+46+nlen)),directory=rawName.endsWith('/'),name=safeRelativePath(rawName,{directory});
  cursor+=46+nlen+xlen+clen;
  const kind=(ext>>>16)&0o170000;
  check((!kind||kind===0o100000||kind===0o040000)&&!(kind===0o040000&&!directory)&&!(kind===0o100000&&directory)&&!(ext&0x400),'Symlink, reparse point ou arquivo especial no ZIP: '+name);
  check(name===PREFIX.slice(0,-1)||name.startsWith(PREFIX),'Entrada fora da única pasta de origem esperada: '+name);
  const key=collisionKey(name);check(!seen.has(key),'Caminhos ZIP duplicados ou conflitantes: '+name);seen.add(key);
  check(usize<=MAX_FILE&&csize<=MAX_ARCHIVE,'Entrada acima do limite: '+name);total+=usize;check(total<=MAX_EXPANDED,'ZIP descompactado acima do limite');
  range(buffer,local,30,'Cabeçalho local truncado');
  check(local<start&&buffer.readUInt32LE(local)===0x04034b50,'Cabeçalho local ZIP inválido');
  const ln=buffer.readUInt16LE(local+26),le=buffer.readUInt16LE(local+28);
  range(buffer,local+30,ln+le+csize,'Conteúdo ZIP truncado');
  check(utf8.decode(buffer.subarray(local+30,local+30+ln))===rawName&&buffer.readUInt16LE(local+8)===method&&buffer.readUInt16LE(local+6)===flags,'Entrada central e local divergentes');
  if(!(flags&8))check(buffer.readUInt32LE(local+14)===crc&&buffer.readUInt32LE(local+18)===csize&&buffer.readUInt32LE(local+22)===usize,'Tamanhos/CRC local divergem da tabela central');
  const dataStart=local+30+ln+le,dataEnd=dataStart+csize;
  check(dataEnd<=start,'Dados ZIP sobrepõem diretório central');spans.push([local,dataEnd]);
  const packed=buffer.subarray(dataStart,dataEnd);
  const bytes=method===0?Buffer.from(packed):inflateRawSync(packed,{maxOutputLength:Math.max(1,usize+1)});
  check(bytes.length===usize&&crc32(bytes)===crc,'Tamanho ou CRC incorreto: '+name);
  if(directory){check(usize===0,'Diretório ZIP contém dados');continue;}
  const rel=name.slice(PREFIX.length);check(rel,'Arquivo não está dentro do diretório de origem');files.set(rel,bytes);
 }
 check(cursor===eocd,'Diretório ZIP possui bytes inesperados');
 spans.sort((a,b)=>a[0]-b[0]);for(let i=1;i<spans.length;i++)check(spans[i][0]>=spans[i-1][1],'Entradas ZIP sobrepostas');
 const fileKeys=new Set([...files.keys()].map(collisionKey));for(const rel of files.keys()){const parts=rel.split('/');for(let i=1;i<parts.length;i++){const ancestor=parts.slice(0,i).join('/');check(!fileKeys.has(collisionKey(ancestor)),'Arquivo e diretório ZIP conflitantes: '+rel);}}
 return files;
}
function textFile(files,name){const b=files.get(name);check(b&&b.length>0,'Arquivo obrigatório ausente: '+name);return utf8.decode(b);}
const ORIGIN='https://appassets.androidplatform.net';
/** Resolve app-relative resources using the exact WebView origin. No network is used. */
export function resolveLocalAsset(ref,from='index.html'){
 if(typeof ref!=='string'||!ref.trim())fail('Referência vazia');
 const value=ref.trim();
 if(value.startsWith('#')||/^data:/i.test(value))return null;
 check(!/[\\\u0000-\u001f]/.test(value)&&!value.startsWith('//'),'Referência inválida ou remota: '+value);
 let url;try{url=new URL(value,ORIGIN+'/'+from);}catch{fail('Referência inválida: '+value);}
 check(url.origin===ORIGIN&&url.protocol==='https:'&&!url.username&&!url.password,'Recurso externo não empacotado: '+value);
 let relative;try{relative=decodeURIComponent(url.pathname.slice(1));}catch{fail('URL codificada inválida: '+value);}
 if(!relative||relative.endsWith('/'))relative+='index.html';
 return safeRelativePath(relative);
}
function requireAsset(files,ref,from,checked){
 const rel=resolveLocalAsset(ref,from);if(!rel)return;
 check(files.has(rel),'Asset ausente: '+rel+' (referido em '+from+')');checked.add(rel);
}
export function validateDistFiles(files){
 check(files instanceof Map&&files.size>0,'dist inválido; execute npm run build primeiro');
 const html=textFile(files,'index.html'),checked=new Set(['index.html']);
 check(!/\/(?:@vite\/client|src\/main\.)/.test(html),'dist parece conter o HTML de desenvolvimento, execute npm run build');
 let scriptCount=0;
 for(const m of html.matchAll(/<(?:script|link|img|source)\b[^>]*>/gi)){
  const tag=m[0];for(const a of tag.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)){
   requireAsset(files,a[1],'index.html',checked);
   if(/^<script\b/i.test(tag)&&/\.js(?:[?#]|$)/i.test(a[1]))scriptCount++;
  }
 }
 check(scriptCount>0,'dist/index.html sem script compilado');
 const manifest=JSON.parse(textFile(files,'manifest.webmanifest'));checked.add('manifest.webmanifest');
 check(Array.isArray(manifest.icons)&&manifest.icons.length>0,'Manifesto sem ícones locais');
 for(const icon of manifest.icons)requireAsset(files,icon?.src,'manifest.webmanifest',checked);
 for(const key of ['start_url','scope'])if(manifest[key])requireAsset(files,manifest[key],'manifest.webmanifest',checked);
 for(const [name,bytes] of files){
  safeRelativePath(name);
  check(!name.split('/').some(part=>part.startsWith('.')||/\.(?:pem|key|jks|keystore)$/i.test(part)||part==='local.properties'),'Arquivo potencialmente privado no dist: '+name);
  if(name.endsWith('.css')){
   const css=utf8.decode(bytes);
   for(const m of css.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)/gi))requireAsset(files,m[1]||m[2]||m[3],name,checked);
  }else if(name.endsWith('.js')){
   // Literal asset paths used by DOM markup are document-relative. Dynamic
   // concatenations and network weather APIs need separate runtime testing.
   for(const m of utf8.decode(bytes).matchAll(/["'](\.\/assets\/[a-zA-Z0-9_./-]+\.(?:png|webp|jpe?g|svg|woff2?|gif|ico))["']/g))requireAsset(files,m[1],'index.html',checked);
  }
 }
 return {checkedAssets:[...checked].sort(),fileCount:files.size};
}
async function readDirectory(root){
 const info=await fs.lstat(root);check(info.isDirectory()&&!info.isSymbolicLink(),'dist deve ser diretório real');const files=new Map(),seen=new Set();let total=0,entries=0;
 async function walk(dir,prefix=''){
  for(const de of (await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   const relative=safeRelativePath(prefix+de.name),full=path.join(dir,de.name),key=collisionKey(relative);check(!seen.has(key),'Caminho duplicado em dist: '+relative);seen.add(key);check(++entries<=MAX_ENTRIES,'dist contém arquivos demais');
   const info=await fs.lstat(full);check(!info.isSymbolicLink(),'Links simbólicos não são empacotados: '+relative);
   if(info.isDirectory())await walk(full,relative+'/');
   else {check(info.isFile()&&info.size<=MAX_FILE,'Arquivo inválido ou grande demais: '+relative);total+=info.size;check(total<=MAX_EXPANDED,'dist acima do limite de tamanho');files.set(relative,await fs.readFile(full));}
  }
 }
 await walk(root);return files;
}
function treeHash(files){const h=createHash('sha256');for(const name of [...files.keys()].sort()){h.update(name);h.update('\0');h.update(sha256(files.get(name)));h.update('\n');}return h.digest('hex');}
const nativeRoots=new Set(['build.gradle','settings.gradle','gradle.properties','app/build.gradle','app/proguard-rules.pro','app/src/main/AndroidManifest.xml']);
function nativePath(name){return nativeRoots.has(name)||name.startsWith('app/src/main/java/')||name.startsWith('app/src/main/res/');}
export function makeAndroidPlan(wrapper,dist,wrapperHash){
 const summary=validateDistFiles(dist),files=new Map();
 for(const name of nativeRoots)textFile(wrapper,name);
 check(wrapper.has('app/src/main/java/com/tracker/app/MainActivity.java'),'MainActivity Java ausente');
 check([...wrapper.keys()].some(k=>k.startsWith('app/src/main/res/mipmap-')),'Recursos nativos do ícone ausentes');
 for(const [name,bytes] of wrapper)if(nativePath(name))files.set(name,bytes);
 let gradle=textFile(files,'app/build.gradle');
 check(/applicationId\s+['"]com\.tracker\.app['"]/.test(gradle)&&/versionName\s+['"]0\.4\.0['"]/.test(gradle),'Wrapper fonte não corresponde ao contrato v0.4');
 gradle=gradle.replace(/applicationId\s+['"]com\.tracker\.app['"]/, "applicationId 'com.tracker.app.preview'").replace(/versionName\s+['"]0\.4\.0['"]/, "versionName '0.4.0-studio-preview'");
 gradle+="\n// Projeto gerado para revisão local. Apenas debug; não usar para publicação.\nandroidComponents {\n    beforeVariants(selector().withBuildType('release')) { variantBuilder ->\n        variantBuilder.enable = false\n    }\n}\n";
 files.set('app/build.gradle',Buffer.from(gradle));
 const manifest=textFile(files,'app/src/main/AndroidManifest.xml');
 check(manifest.includes('android:label="Tracker"'),'Rótulo do wrapper inesperado');
 files.set('app/src/main/AndroidManifest.xml',Buffer.from(manifest.replace('android:label="Tracker"','android:label="Tracker Studio Preview"')));
 // Never copy stale WebView app.js, legacy SW or old automated APK workflow.
 for(const [name,bytes] of dist)files.set('app/src/main/assets/'+name,bytes);
 const meta={kind:'debug-preparation-only',applicationId:'com.tracker.app.preview',wrapperVersion:'0.4.0',versionName:'0.4.0-studio-preview',wrapperSha256:wrapperHash,distSha256:treeHash(dist),...summary,apkGenerated:false};
 files.set('ANDROID-PREVIEW.json',Buffer.from(JSON.stringify(meta,null,2)+'\n'));
 files.set('README-PREVIEW.md',Buffer.from('# Tracker Studio Preview — projeto de revisão Android\n\nGerado sem Gradle e sem APK. Não publique este diretório nem tente instalar sem revisão. Consulte docs/ANDROID-PREPARATION.md no repositório principal. O app preview usa ID separado e não migra dados do app antigo automaticamente.\n'));
 return {files,meta};
}
async function exists(name){try{await fs.lstat(name);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
function inside(root,name){const safe=safeRelativePath(name),result=path.resolve(root,...safe.split('/'));check(result.startsWith(path.resolve(root)+path.sep),'Destino fora da pasta gerada');return result;}
export async function prepareAndroid({root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),checkOnly=false}={}){
 root=await fs.realpath(root);
 const output=path.join(root,TARGET);
 if(!checkOnly)check(!(await exists(output)),'android-preview já existe; não será sobrescrito. Renomeie-o manualmente ou revise-o antes de criar outro.');
 const archivePath=path.join(root,SOURCE),aInfo=await fs.lstat(archivePath);
 check((await fs.realpath(archivePath)).startsWith(root+path.sep),'ZIP de referência fora da pasta do repositório');
 check(aInfo.isFile()&&!aInfo.isSymbolicLink()&&aInfo.size<=MAX_ARCHIVE,'ZIP de referência inválido');
 const archive=await fs.readFile(archivePath),wrapper=parseWrapperZip(archive);
 check(await exists(path.join(root,'dist')),'dist ausente; execute npm run build primeiro');
 const dist=await readDirectory(path.join(root,'dist')),plan=makeAndroidPlan(wrapper,dist,sha256(archive));
 if(checkOnly)return {...plan.meta,created:false};
 const staging=await fs.mkdtemp(path.join(root,'.android-preview-'));
 let outputOwned=false;
 try{
  for(const [name,bytes] of plan.files){const dest=inside(staging,name);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes,{flag:'wx'});}
  // mkdir fails atomically if the final name exists; never overwrite an existing preview.
  await fs.mkdir(output);outputOwned=true;
  for(const name of await fs.readdir(staging)){await fs.cp(path.join(staging,name),path.join(output,name),{recursive:true,force:false,errorOnExist:true});}
  return {...plan.meta,created:true,output:TARGET};
 }catch(e){if(outputOwned)await fs.rm(output,{recursive:true,force:true});throw e;}
 finally{await fs.rm(staging,{recursive:true,force:true});}
}
const invoked=process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url;
if(invoked){
 const args=process.argv.slice(2);
 if(args.length>1||args.some(a=>a!=='--check')){console.error('Uso: node tools/prepare-android.mjs [--check]');process.exitCode=1;}
 else prepareAndroid({checkOnly:args.includes('--check')}).then(result=>console.log(JSON.stringify(result,null,2))).catch(error=>{console.error('Preparação Android interrompida: '+error.message);process.exitCode=1;});
}
