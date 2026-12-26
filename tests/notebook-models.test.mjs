import test from 'node:test';import assert from 'node:assert/strict';
import {createStore} from '../src/core/store.js';
import {renderScene} from '../src/scene/scene-view.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}};
test('archive and restore keep the original pages, records, and scene positions',()=>{
 const m=memory(),s=createStore(m);const b='book-habits';s.setTrackerEntry(b,'page-habits-1','2026-01-01',{legendIds:['done'],note:'private'});
 const before=s.getState().notebooks.find(x=>x.id===b),position=s.getState().scene.objects.habits;
 s.archiveNotebook(b);let state=s.getState();assert.equal(state.notebooks.find(x=>x.id===b).archived,true);assert.doesNotMatch(renderScene(state,{decorate:false},id=>state.notebooks.find(x=>x.id===id)),/data-notebook-id="book-habits"/);
 s.archiveNotebook(b,false);state=createStore(m).getState();assert.deepEqual(state.notebooks.find(x=>x.id===b),before);assert.deepEqual(state.scene.objects.habits,position);
});
test('duplicating a notebook model copies layouts and legends but not daily notes, diary text or marks',()=>{
 const s=createStore(memory());s.setTrackerEntry('book-habits','page-habits-1','2026-02-01',{legendIds:['done'],note:'private entry'});
 const original=s.getState().notebooks.find(x=>x.id==='book-habits');
 const newBook=s.duplicateNotebookModel(original.id,{x:50,y:70,scale:1,rotation:0,visible:true});
 assert.notEqual(newBook.id,original.id);assert.notEqual(newBook.pages[0].id,original.pages[0].id);assert.deepEqual(newBook.pages[0].journal,original.pages[0].journal);assert.deepEqual(newBook.pages[0].trackerEntries,{});assert.ok(s.getState().notebooks.find(x=>x.id===original.id).pages[0].trackerEntries['2026-02-01']);
 assert.equal(s.getState().scene.objects['object-'+newBook.id].notebookId,newBook.id);
});
test('reordering, duplicating and deleting pages preserve other pages and survive reload',()=>{
 const m=memory(),s=createStore(m),book=s.getState().notebooks.find(b=>b.id==='book-habits'),p=book.pages[0];const newPage=s.duplicatePageModel(book.id,p.id);
 assert.equal(s.movePage(book.id,newPage.id,-1),true);assert.equal(s.getState().notebooks.find(b=>b.id===book.id).pages[0].id,newPage.id);
 s.deletePage(book.id,newPage.id);assert.deepEqual(createStore(m).getState().notebooks.find(b=>b.id===book.id).pages,book.pages);
 assert.equal(s.movePage(book.id,p.id,-1),false);
});
test('new notebook and tabletop object are stored atomically and reduced motion is persisted',()=>{
 const m=memory();const s=createStore(m);let writes=0;const orig=m.setItem;m.setItem=(...a)=>{writes++;orig(...a)};
 const b=s.addNotebook({title:'Caderno novo'},{x:50,y:72,scale:.9,visible:true,rotation:0});assert.equal(writes,1);assert.equal(s.getState().scene.objects['object-'+b.id].notebookId,b.id);
 s.updatePreferences({reduceMotion:true});assert.equal(createStore(m).getState().preferences.reduceMotion,true);
});
test('binding settings and independent reusable asset copies survive backup and removal',()=>{
 const m=memory(),s=createStore(m);
 const asset={id:'asset1',name:'Meu desenho',kind:'sticker',src:'data:image/png;base64,AQID',ratio:1,tags:['flor']};
 s.updateLife('assets',{items:[asset]});assert.equal(s.getState().life.assets.items.length,1);
 s.updateNotebook('book-habits',{coverDesign:{binding:{type:'spiral',ribbon:'double'},layers:[{id:'img',kind:'image',src:asset.src,sticker:true}]}});
 s.updateLife('assets',{items:[]});let copy=createStore(memory());copy.importJSON(s.exportJSON());
 const cover=copy.getState().notebooks.find(b=>b.id==='book-habits').coverDesign;assert.equal(cover.layers[0].src,asset.src);assert.equal(cover.binding.type,'spiral');assert.equal(copy.getState().life.assets.items.length,0);
});
