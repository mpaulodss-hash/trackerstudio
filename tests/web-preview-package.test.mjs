import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {packageWebPreview} from '../tools/package-web-preview.mjs';
const create=()=>{
  const root=mkdtempSync(join(tmpdir(),'tracker-web-preview-')),dist=join(root,'dist');
  mkdirSync(join(dist,'assets'),{recursive:true});
  for(const [f,data] of Object.entries({'index.html':'<html>Teste</html>','manifest.webmanifest':'{}','sw.js':'// test','assets/demo.js':'// demo'}))writeFileSync(join(dist,f),data);
  return root;
};
test('portable preview copies verified compiled bytes and two local launchers, without overwriting an earlier copy',()=>{
  const root=create();
  try{
    const info=packageWebPreview({root,commit:'abcdef1234567890'});
    assert.equal(info.origin,'http://127.0.0.1:43861/');assert.equal(info.files,4);assert.equal(info.freshOrigin,'http://127.0.0.1:43862/');
    const manifest=JSON.parse(readFileSync(join(info.directory,'manifest.json'),'utf8'));
    assert.equal(manifest.freshPreviewPort,43862);
    assert.match(readFileSync(join(info.directory,'ABRIR-NOVO-ESPACO.bat'),'utf8'),/--novo-espaco/);
    for(const [f,sha] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(readFileSync(join(info.directory,'dist',f))).digest('hex'),sha);
    assert.match(readFileSync(join(info.directory,'ABRIR-TRACKER.bat'),'utf8'),/node iniciar\.mjs/);
    assert.match(readFileSync(join(info.directory,'iniciar.mjs'),'utf8'),/127\.0\.0\.1/);
    assert.match(readFileSync(join(info.directory,'iniciar.py'),'utf8'),/127\.0\.0\.1/);
    assert.match(readFileSync(join(info.directory,'LEIA-PRIMEIRO.txt'),'utf8'),/abcdef1234567890/);
    assert.throws(()=>packageWebPreview({root}),/já existe/);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('portable preview refuses missing, incomplete or symlinked builds',()=>{
  const root=create();
  try{
    rmSync(join(root,'dist','sw.js'));
    assert.throws(()=>packageWebPreview({root}),/incompleto/);
    writeFileSync(join(root,'dist','sw.js'),'// test');
    symlinkSync(join(root,'dist','index.html'),join(root,'dist','assets','bad'));
    assert.throws(()=>packageWebPreview({root}),/Link simbólico/);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('the new-user preview is a different loopback origin and leaves the original preview running', {timeout:12000}, async()=>{
 const {spawn}=await import('node:child_process');
 const root=create();let original,fresh;
 try{
   const info=packageWebPreview({root,commit:'abcdef1234567890'});
   original=spawn(process.execPath,['iniciar.mjs','--no-open'],{cwd:info.directory,stdio:'ignore'});
   fresh=spawn(process.execPath,['iniciar.mjs','--no-open','--novo-espaco'],{cwd:info.directory,stdio:'ignore'});
   const wait=async(url,child)=>{for(let n=0;n<50;n++){if(child.exitCode!==null)throw Error('Local preview failed to start');try{const res=await fetch(url);if(res.ok)return res.text();}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('Local preview not reachable');};
   assert.equal(await wait(info.origin,original),'<html>Teste</html>');
   assert.equal(await wait(info.freshOrigin,fresh),'<html>Teste</html>');
   assert.notEqual(new URL(info.origin).origin,new URL(info.freshOrigin).origin);
   assert.equal(original.exitCode,null);
 }finally{
   for(const child of [original,fresh])if(child&&child.exitCode===null){child.kill();await new Promise(resolve=>child.once('exit',resolve));}
   rmSync(root,{recursive:true,force:true});
 }
});
