
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {deflateRawSync} from 'node:zlib';
import {safeRelativePath,crc32,parseWrapperZip,resolveLocalAsset,validateDistFiles,makeAndroidPlan,prepareAndroid} from '../tools/prepare-android.mjs';
const prefix='Tracker-Android-Projeto-APK-v0.4/';
const b=s=>Buffer.from(s);
function zip(entries){
 const local=[],central=[];let offset=0;
 for(const input of entries){
  const name=b(input.name),bytes=b(input.content||''),method=input.compress?8:0,packed=method===8?deflateRawSync(bytes):bytes,crc=crc32(bytes);
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(method,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(packed.length,18);h.writeUInt32LE(bytes.length,22);h.writeUInt16LE(name.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(0x0314,4);c.writeUInt16LE(20,6);c.writeUInt16LE(method,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(packed.length,20);c.writeUInt32LE(bytes.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(input.mode??(0o100644<<16)>>>0,38);c.writeUInt32LE(offset,42);
  local.push(h,name,packed);central.push(c,name);offset+=h.length+name.length+packed.length;
 }
 const directory=Buffer.concat(central),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(entries.length,8);e.writeUInt16LE(entries.length,10);e.writeUInt32LE(directory.length,12);e.writeUInt32LE(offset,16);return Buffer.concat([...local,directory,e]);
}
function fixtureDist(){return new Map(Object.entries({
 'index.html':'<link rel="manifest" href="./manifest.webmanifest"><link rel="icon" href="./assets/icon.png"><link rel="stylesheet" href="./assets/style.css"><script type="module" src="./assets/app.js"></script>',
 'manifest.webmanifest':JSON.stringify({start_url:'./',scope:'./',icons:[{src:'./assets/icon.png'}]}),
 'assets/app.js':'console.log("./assets/sheet.svg");',
 'assets/style.css':'body{background:url(./sheet.svg);font-family:sans-serif}',
 'assets/icon.png':'fake-icon-bytes-fixture',
 'assets/sheet.svg':'<svg/>'
}).map(([k,v])=>[k,b(v)]));}
function fixtureNative(){return new Map(Object.entries({
 'build.gradle':'plugins {}','settings.gradle':"include ':app'",'gradle.properties':'android.useAndroidX=true',
 'app/build.gradle':"android { defaultConfig { applicationId 'com.tracker.app'\nversionName '0.4.0' }}",
 'app/proguard-rules.pro':'# native',
 'app/src/main/AndroidManifest.xml':'<application android:label="Tracker"/>',
 'app/src/main/java/com/tracker/app/MainActivity.java':'// Java fixture',
 'app/src/main/res/mipmap-mdpi/ic_launcher.png':'native icon fixture',
 'app/src/main/assets/app.js':'old web code',
 '.github/workflows/build-apk.yml':'old CI'
}).map(([k,v])=>[k,b(v)]));}
test('ZIP parser reads actual stored and compressed entries and validates path and CRC',()=>{
 const bytes=zip([{name:prefix+'a.txt',content:'a'},{name:prefix+'b.txt',content:'bbb',compress:true}]);
 assert.equal(parseWrapperZip(bytes).get('a.txt').toString(),'a');assert.equal(parseWrapperZip(bytes).get('b.txt').toString(),'bbb');
 for(const name of [prefix+'../escape',prefix+'C:/exploit','/absolute',prefix+'CON.txt',prefix+'bad\\path',prefix+'dir//file']){
  assert.throws(()=>parseWrapperZip(zip([{name,content:'unsafe'}])));
 }
 assert.throws(()=>parseWrapperZip(zip([{name:prefix+'symlink',content:'..',mode:(0o120777<<16)>>>0}])),/Symlink/);
 assert.throws(()=>parseWrapperZip(zip([{name:prefix+'a.txt',content:'a'},{name:prefix+'A.txt',content:'b'}])),/duplicados/);
 const corrupt=Buffer.from(bytes);corrupt[30+b(prefix+'a.txt').length]^=1;assert.throws(()=>parseWrapperZip(corrupt),/CRC/);
 assert.throws(()=>safeRelativePath('../outside'));
});
test('dist references must exist and resolve to packaged WebView assets; remote resources rejected',()=>{
 const dist=fixtureDist();const summary=validateDistFiles(dist);
 assert.ok(summary.checkedAssets.includes('assets/sheet.svg'));assert.equal(resolveLocalAsset('./sheet.svg','assets/style.css'),'assets/sheet.svg');
 assert.equal(resolveLocalAsset('data:image/png;base64,AAAA'),null);
 assert.throws(()=>resolveLocalAsset('https://example.org/foo.js'),/externo/);
 const missing=new Map(dist);missing.delete('assets/icon.png');assert.throws(()=>validateDistFiles(missing),/icon.png/);
 const remote=new Map(dist);remote.set('assets/style.css',b("div{background:url('https://example.org/image.png')}"));assert.throws(()=>validateDistFiles(remote),/externo/);
 const dev=new Map(dist);dev.set('index.html',b('<script type="module" src="/src/main.js"></script>'));assert.throws(()=>validateDistFiles(dev),/desenvolvimento/);
});
test('plan keeps native icons/Java, only modern assets and isolated DEBUG configuration',()=>{
 const wrapper=fixtureNative(),dist=fixtureDist();const plan=makeAndroidPlan(wrapper,dist,'test-sha');
 assert.equal(plan.meta.apkGenerated,false);assert.equal(plan.meta.applicationId,'com.tracker.app.preview');
 assert.match(plan.files.get('app/build.gradle').toString(),/com.tracker.app.preview/);assert.match(plan.files.get('app/build.gradle').toString(),/variantBuilder.enable = false/);
 assert.match(plan.files.get('app/src/main/AndroidManifest.xml').toString(),/Tracker Studio Preview/);
 assert.equal(plan.files.get('app/src/main/res/mipmap-mdpi/ic_launcher.png').toString(),'native icon fixture');
 assert.equal(plan.files.get('app/src/main/java/com/tracker/app/MainActivity.java').toString(),'// Java fixture');
 assert.notEqual(plan.files.get('app/src/main/assets/assets/app.js').toString(),'old web code');
 assert.equal(plan.files.has('app/src/main/assets/app.js'),false);assert.equal(plan.files.has('.github/workflows/build-apk.yml'),false);
 assert.equal(makeAndroidPlan(wrapper,dist,'test-sha').meta.distSha256,plan.meta.distSha256);
 assert.match(wrapper.get('app/build.gradle').toString(),/applicationId 'com.tracker.app'/);
});
test('check-only is read-only; preparation is staged and refuses an existing preview',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'tracker-android-prep-test-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await fs.mkdir(path.join(root,'reference'));await fs.mkdir(path.join(root,'dist'));
 const data=zip([...fixtureNative()].map(([name,content])=>({name:prefix+name,content,compress:true})));
 const archive=path.join(root,'reference','tracker-android-v0.4-source.zip');await fs.writeFile(archive,data);
 for(const [name,bytes] of fixtureDist()){const file=path.join(root,'dist',...name.split('/'));await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,bytes);}
 const result=await prepareAndroid({root,checkOnly:true});assert.equal(result.created,false);await assert.rejects(fs.stat(path.join(root,'android-preview')),e=>e.code==='ENOENT');
 const prep=await prepareAndroid({root});assert.equal(prep.created,true);assert.equal(prep.apkGenerated,false);
 const output=path.join(root,'android-preview');assert.equal(await fs.readFile(path.join(output,'app','src','main','assets','assets','icon.png'),'utf8'),'fake-icon-bytes-fixture');
 const meta=JSON.parse(await fs.readFile(path.join(output,'ANDROID-PREVIEW.json'),'utf8'));assert.equal(meta.apkGenerated,false);
 await fs.writeFile(path.join(output,'keep.txt'),'do not overwrite');
 await assert.rejects(prepareAndroid({root}),/não será sobrescrito/);assert.equal(await fs.readFile(path.join(output,'keep.txt'),'utf8'),'do not overwrite');
 assert.deepEqual(await fs.readFile(archive),data);
 assert.equal((await fs.readdir(root)).filter(n=>n.startsWith('.android-preview-')).length,0);
});
