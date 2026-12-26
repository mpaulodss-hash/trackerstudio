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
    assert.equal(info.origin,'http://127.0.0.1:43861/');assert.equal(info.files,4);
    const manifest=JSON.parse(readFileSync(join(info.directory,'manifest.json'),'utf8'));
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
