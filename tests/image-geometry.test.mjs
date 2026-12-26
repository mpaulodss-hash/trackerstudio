import test from 'node:test';
import assert from 'node:assert/strict';
import {imageAlphaBounds,normalizeCoverLayers} from '../src/ui/cover-layers.js';
import {fitImageBox,resizeImageBox,COVER_SURFACE_RATIO,JOURNAL_SURFACE_RATIO} from '../src/core/image-geometry.js';
import {normalizeJournalObject,JOURNAL_IMAGE_BUDGET} from '../src/features/journal-editor.js';
test('transparent margins trim to visible shape including anti-aliased edges',()=>{
 const p=new Uint8ClampedArray(10*8*4);p[(2*10+3)*4+3]=1;p[(5*10+8)*4+3]=255;
 assert.deepEqual(imageAlphaBounds(p,10,8),{hasAlpha:true,empty:false,x:3,y:2,w:6,h:4});
 assert.equal(imageAlphaBounds(new Uint8ClampedArray(4),1,1).empty,true);
 assert.deepEqual(imageAlphaBounds(Uint8ClampedArray.of(1,2,3,255),1,1),{hasAlpha:false,empty:false,x:0,y:0,w:1,h:1});
});
test('fit and resize preserve actual pixel ratio in both paper and cover surfaces',()=>{
 for(const surfaceRatio of [COVER_SURFACE_RATIO,JOURNAL_SURFACE_RATIO])for(const ratio of [.1,.5,1,2,12]){
 const box=fitImageBox(ratio,{surfaceRatio,maxW:60,maxH:55});assert.ok(Math.abs(box.w/box.h*surfaceRatio-ratio)<1e-10);
 const next=resizeImageBox({...box,x:90-box.w,y:90-box.h,imageRatio:ratio},{w:100,h:100},{surfaceRatio});
 assert.ok(next.w<=100&&next.h<=100&&next.x>=0&&next.y>=0&&next.x+next.w<=100+.0001&&next.y+next.h<=100+.0001);
 assert.ok(Math.abs(next.w/next.h*surfaceRatio-ratio)<1e-10);
 }
});
test('image dimensions and ratio survive normalization, including enlarged embedded image budget',()=>{
 const src='data:image/webp;base64,'+'A'.repeat(230000),image={id:'x',kind:'image',src,imageRatio:12,w:70,h:5,x:10,y:20};
 assert.equal(normalizeCoverLayers([image])[0].imageRatio,12);assert.equal(normalizeJournalObject(image).imageRatio,12);
 assert.ok(JOURNAL_IMAGE_BUDGET>=3000000);
});
test('full storage never marks tracker entries or definitions as saved without persistence',async()=>{
 const {createStore}=await import('../src/core/store.js');
 const map=new Map();let fail=false;const storage={getItem:k=>map.get(k)||null,setItem(k,v){if(fail)throw new Error('quota');map.set(k,v);}};
 const store=createStore(storage),book='book-habits',page='page-habits-1';store.setTrackerEntry(book,page,'2026-12-25',{note:'salvo'});
 const before=store.getState(),definition=before.notebooks.find(b=>b.id===book).pages.find(p=>p.id===page).tracker;
 fail=true;assert.throws(()=>store.setTrackerEntry(book,page,'2026-12-26',{note:'não salvo'}),/Armazenamento/);
 assert.throws(()=>store.updateTrackerDefinition(book,page,{...definition,year:2027}),/Armazenamento/);
 assert.deepEqual(store.getState(),before);assert.deepEqual(createStore(storage).getState().notebooks,before.notebooks);
});
test('backup import refuses images silently removed by normalization',async()=>{
 const {createStore}=await import('../src/core/store.js');const s=createStore({getItem:()=>null,setItem:()=>{}});
 const before=s.getState(),backup=JSON.parse(s.exportJSON());
 backup.life.assets.items.push({id:'bad',name:'Foto',src:'data:image/svg+xml;base64,AAAA'});
 assert.throws(()=>s.importJSON(JSON.stringify(backup)),/backup contém imagens inválidas/);assert.deepEqual(s.getState(),before);
});
