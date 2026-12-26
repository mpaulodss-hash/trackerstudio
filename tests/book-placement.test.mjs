import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore,normalizeState,createDefaultState} from '../src/core/store.js';
import {arrangeSceneBooks} from '../src/scene/scene-effects.js';
import {BOOK_PILE_IDS,SHELF_CAPACITY,normalizeBookPlacement,normalizeNotebookPlacements,planNotebookPlacement,reorderNotebookPile,patchNotebookSceneObject,shelfSlotPosition,resetNotebookPositions,renderSceneNotebooks,renderBookPlacementControls,renderBookPlacementPanel} from '../src/scene/book-placement.js';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,String(v))};};
function start(storage=memory()){const store=createStore(storage);store.updateScene({theme:'rose-layered'});return {storage,store};}
function move(store,id,mode,options){const objects=planNotebookPlacement(store.getState(),id,mode,options);store.updateScene({objects});return store.getState();}
const flat=(book,o)=>'<button data-flat="'+book.id+'" data-x="'+o.x+'" data-y="'+o.y+'"></button>';
test('legacy workspaces retain original coordinates; unknown arrangement cannot inject an attribute',()=>{
 const old=createDefaultState();const before=normalizeState(old);
 assert.equal(before.scene.objects.diary.placement,undefined);
 assert.equal(before.scene.objects.diary.x,old.scene.objects.diary.x);
 assert.equal(normalizeBookPlacement({mode:'x" onclick="bad'}),null);
 assert.deepEqual(normalizeBookPlacement({mode:'pile',pile:'evil',order:999,home:{x:999,y:-4,scale:100,rotation:999}}),{mode:'pile',pile:'a',order:99,home:{x:100,y:0,scale:1.5,rotation:360}});
});
test('independent books can share a pile, reorder, resize and move as a group; originals are untouched on return',()=>{
 const {store,storage}=start(),original=store.getState();
 move(store,'diary','pile',{pile:'b'});move(store,'habits','pile',{pile:'b'});
 let state=store.getState(),a=state.scene.objects.diary,b=state.scene.objects.habits;
 assert.equal(a.placement.order,0);assert.equal(b.placement.order,1);assert.deepEqual([a.x,a.y],[b.x,b.y]);
 store.updateSceneObject('habits',{x:55,y:70,scale:1.2,rotation:12});
 state=store.getState();for(const id of ['diary','habits'])assert.deepEqual([state.scene.objects[id].x,state.scene.objects[id].y,state.scene.objects[id].scale,state.scene.objects[id].rotation],[55,70,1.2,12]);
 store.updateScene({objects:reorderNotebookPile(state,'diary',1)});
 assert.equal(store.getState().scene.objects.diary.placement.order,1);
 let reloaded=createStore(storage);
 assert.equal(reloaded.getState().scene.objects.habits.placement.order,0);
 const backed=createStore(memory());backed.importJSON(reloaded.exportJSON());
 assert.deepEqual(backed.getState().scene.objects.habits,reloaded.getState().scene.objects.habits);
 move(reloaded,'diary','desk');move(reloaded,'habits','desk');
 for(const id of ['diary','habits'])assert.deepEqual(reloaded.getState().scene.objects[id],original.scene.objects[id]);
 assert.deepEqual(reloaded.getState().notebooks,original.notebooks);
});
test('shelf slots are unique and follow actual cabinet movement, zoom-sized scale, rotation and model',()=>{
 const {store}=start();const state0=store.getState();
 move(store,'diary','shelf');move(store,'habits','shelf');move(store,'finances','shelf',{row:2});
 let state=store.getState();assert.deepEqual(['diary','habits','finances'].map(id=>state.scene.objects[id].placement.slot),[0,1,16]);
 const before=state.scene.objects.diary;
 store.updateSceneObject('shelf',{x:20,y:40,scale:1.15,rotation:17,variant:'arch'});
 state=store.getState();const shelf=state.scene.objects.shelf,book=state.scene.objects.diary;
 assert.deepEqual({x:book.x,y:book.y},shelfSlotPosition(shelf,book.placement.slot,book.scale));
 assert.notDeepEqual([before.x,before.y],[book.x,book.y]);
 store.updateSceneObject('diary',{scale:.75});
 assert.deepEqual({x:store.getState().scene.objects.diary.x,y:store.getState().scene.objects.diary.y},shelfSlotPosition(shelf,book.placement.slot,.75));
 assert.deepEqual(store.getState().notebooks,state0.notebooks);
});
test('shelf drag snaps to the nearest free slot and explicit row changes cannot collide',()=>{
 const {store}=start();move(store,'diary','shelf');move(store,'habits','shelf');const scene=store.getState().scene;
 const target=shelfSlotPosition(scene.objects.shelf,9);
 store.updateSceneObject('diary',target);
 assert.equal(store.getState().scene.objects.diary.placement.slot,9);
 const targetOccupied=shelfSlotPosition(scene.objects.shelf,1);
 store.updateSceneObject('diary',targetOccupied);
 assert.notEqual(store.getState().scene.objects.diary.placement.slot,1);
 move(store,'diary','shelf',{row:2});
 assert.equal(Math.floor(store.getState().scene.objects.diary.placement.slot/8),2);
});
test('many notebooks can use all shelf positions but capacity errors never modify their data',()=>{
 const {store}=start();
 for(let i=0;i<SHELF_CAPACITY+1;i++)store.addNotebook({title:'Caderno '+i});
 const books=store.getState().notebooks;
 for(let i=0;i<SHELF_CAPACITY;i++)move(store,books[i].id,'shelf');
 const before=store.getState(),ids=Object.values(before.scene.objects).filter(o=>o.placement?.mode==='shelf');
 assert.equal(ids.length,SHELF_CAPACITY);assert.equal(new Set(ids.map(o=>o.placement.slot)).size,SHELF_CAPACITY);
 assert.throws(()=>planNotebookPlacement(before,books[SHELF_CAPACITY].id,'shelf'),/cheia/);
 assert.deepEqual(store.getState().notebooks,before.notebooks);
});
test('hidden shelf books become visually accessible when switched to old room; changing home preserves shelf attachment',()=>{
 const {store}=start();move(store,'diary','shelf');let state=store.getState();
 const book=state.scene.objects.diary,p=book.placement;
 assert.match(renderSceneNotebooks(state,{decorate:false},flat),/data-notebook-id="book-diary"/);
 store.updateSceneObject('shelf',{visible:false});
 assert.doesNotMatch(renderSceneNotebooks(store.getState(),{decorate:false},flat),/data-notebook-id="book-diary"/);
 store.updateScene({theme:'rose'});
 let fallback=store.getState();assert.match(renderSceneNotebooks(fallback,{decorate:false},flat),/data-flat="book-diary"/);
 store.updateSceneObject('diary',{x:41,y:82,rotation:6});
 state=store.getState();assert.deepEqual(state.scene.objects.diary.placement,{...p,home:{...p.home,x:41,y:82,rotation:6}});
 store.updateScene({theme:'rose-layered'});assert.equal(store.getState().scene.objects.diary.placement.slot,p.slot);
});
test('users can reopen any book through actual spines and pile list, including hidden lower books',()=>{
 const {store}=start();
 move(store,'diary','pile',{pile:'a'});move(store,'habits','pile',{pile:'a'});move(store,'finances','shelf');
 const state=store.getState(),html=renderSceneNotebooks(state,{decorate:false},flat);
 assert.match(html,/data-book-action="open-pile"/);assert.match(html,/Pilha A · 2/);assert.match(html,/data-notebook-id="book-finances"/);
 assert.match(html,/data-book-action="open-shelf"/);
 const panel=renderBookPlacementPanel(state,{panel:'notebook-placement',bookPlacementGroup:'a'});
 assert.match(panel,/data-book-id="book-diary"/);assert.match(panel,/data-book-id="book-habits"/);assert.doesNotMatch(panel,/data-book-id="book-finances"/);
 assert.match(panel,/aria-modal="true"/);assert.match(renderBookPlacementControls(state,state.scene.objects.habits),/Mover livro para cima na pilha/);
});
test('restoring room positions preserves all notebook modes and object visibility; explicit desk arrangement clears modes only for visible books',()=>{
 const {store}=start();move(store,'diary','shelf');move(store,'habits','pile',{pile:'a'});move(store,'finances','pile',{pile:'a'});
 const b=store.addNotebook({title:'Caderno novo'}, {x:66,y:80,scale:1,rotation:0,visible:false});
 const scene=store.getState().scene,base=createDefaultState().scene.objects,next=resetNotebookPositions(scene,base);
 assert.equal(next.diary.placement.mode,'shelf');assert.equal(next.habits.placement.mode,'pile');assert.equal(next['object-'+b.id].visible,false);
 const arranged=arrangeSceneBooks({...scene,objects:next});
 for(const id of ['diary','habits','finances'])assert.equal(arranged[id].placement,undefined);
 assert.equal(arranged['object-'+b.id].visible,false);
 assert.ok(BOOK_PILE_IDS.includes('d'));
});
test('duplicate/overflow imported shelf positions resolve safely; deleted seed object is not recreated',()=>{
 const raw=createDefaultState();raw.scene.theme='rose-layered';raw.scene.objects.diary.placement={mode:'shelf',slot:0};raw.scene.objects.habits.placement={mode:'shelf',slot:0};
 const fixed=normalizeState(raw);assert.equal(fixed.scene.objects.diary.placement.slot,0);assert.equal(fixed.scene.objects.habits.placement.slot,1);
 const {store}=start();store.deleteNotebook('book-diary');assert.equal(store.getState().scene.objects.diary,undefined);
});
