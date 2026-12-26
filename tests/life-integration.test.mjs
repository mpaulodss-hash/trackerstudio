import test from 'node:test';import assert from 'node:assert/strict';
import {createStore,createDefaultState,STORAGE_KEY,LEGACY_STORAGE_KEY} from '../src/core/store.js';
import {defaultJournalLayout} from '../src/features/journal-editor.js';
import {renderLifeHub,renderLivingHome} from '../src/features/life-hub.js';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,String(v)),map}};
test('living desk migrates a copy of stable records and cannot overwrite stable storage',()=>{
 const m=memory();const old=createDefaultState();old.schemaVersion=1;delete old.life;old.notebooks[0].title='Meu caderno preservado';old.sampleData={trackers:[{id:'cycle',label:'Ciclo',value:'Dia 12'}],upcoming:[]};const saved=JSON.stringify(old);m.setItem(LEGACY_STORAGE_KEY,saved);
 let s=createStore(m);assert.equal(s.getState().notebooks[0].title,old.notebooks[0].title);assert.deepEqual(s.getState().sampleData.trackers,[]);
 s.updateLife('reading',{books:[{id:'a',title:'Meu livro',onShelf:true}]});
 assert.equal(m.getItem(LEGACY_STORAGE_KEY),saved);assert.ok(m.getItem(STORAGE_KEY));s=createStore(m);assert.equal(s.getState().life.reading.books[0].title,'Meu livro');
});
test('life sections persist, export and import without changing notebook pages',()=>{
 const m=memory(),s=createStore(m);const pages=s.getState().notebooks;
 s.updateLife('board',{reminders:[{id:'r1',title:'Lembrar da viagem'}],birthdays:[{id:'p1',name:'Pessoa',month:12,day:25}],cards:[]});
 s.updateLife('goals',{items:[{id:'g1',title:'Ler',target:3,current:1}]});s.updateLife('reading',{books:[{id:'b1',title:'Livro',status:'reading'}]});
 assert.deepEqual(s.getState().notebooks,pages);
 const clone=createStore(memory());clone.importJSON(s.exportJSON());assert.equal(clone.getState().life.board.reminders[0].title,'Lembrar da viagem');assert.equal(clone.getState().life.goals.items[0].title,'Ler');assert.equal(clone.getState().life.reading.books[0].title,'Livro');
 assert.throws(()=>s.updateLife('__proto__',{}),/desconhecida/);
});
test('photo import creates a distinct editable blank tracker only on explicit command',()=>{
 const s=createStore(memory()),book=s.getState().notebooks[0],prior=s.getState().notebooks[1];const page=s.createImportedTracker(book.id,{title:'Foto da grade',layout:defaultJournalLayout()});assert.equal(page.type,'tracker');assert.deepEqual(page.trackerEntries,{});assert.equal(s.getState().notebooks[0].pages.length,book.pages.length+1);assert.deepEqual(s.getState().notebooks[1],prior);
});
test('home does not invent health, finances, weather or celebrations; cycle is off by default',()=>{
 const state=createStore(memory()).getState(),html=renderLivingHome(state);
 assert.doesNotMatch(html,/Dia 12|7h 30min|R\$ 2.480/);assert.match(html,/Nenhum aniversariante/);assert.doesNotMatch(html,/cycle-desk-card/);
 assert.match(renderLifeHub(state,{lifeTab:'cycle'}),/desativado/);assert.match(renderLifeHub(state,{lifeTab:'overview'}),/Caderno financeiro/);
});
test('layered theme adds decorative items just once, preserves user camera and plant choice',()=>{
 const storage=memory(),s=createStore(storage);
 const before=s.getState().scene.objects.diary;
 s.updateScene({theme:'rose-layered'});let scene=s.getState().scene;assert.equal(scene.theme,'rose-layered');assert.ok(scene.layeredDecorInitialized);assert.ok(scene.customObjects.length>=7);
 const ids=scene.customObjects.map(o=>o.id),removed=ids[0];
 s.updateScene({camera:{x:80,y:35,zoom:1.5},customObjects:scene.customObjects.filter(o=>o.id!==removed)});
 s.updateSceneObject('plant',{art:'flower-tulip'});s.updateScene({theme:'rose'});s.updateScene({theme:'rose-layered'});
 scene=createStore(storage).getState().scene;assert.ok(scene.camera.x>50);assert.equal(scene.objects.plant.art,'flower-tulip');assert.deepEqual(scene.objects.diary,before);assert.ok(!scene.customObjects.some(o=>o.id===removed));
});
