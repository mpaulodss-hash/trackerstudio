import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/store.js';
import {attachBookPlacement,notebookDropTarget,planNotebookDrop,planNotebookPlacement,shelfSlotPosition,renderBookPlacementPanel,renderBookPlacementControls} from '../src/scene/book-placement.js';
import {attachScenePointerInteractions} from '../src/scene/scene-interactions.js';
const start=()=>{const storage=new Map(), store=createStore({getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)});store.updateScene({theme:'rose-layered'});return store;};
const transfer=(store,id,mode,options={})=>store.updateScene({objects:planNotebookPlacement(store.getState(),id,mode,options)});
const drop=(store,id,position)=>{const target=notebookDropTarget(store.getState(),id,position);store.updateScene({objects:planNotebookDrop(store.getState(),id,target)});return target;};
test('drop to shelf then actual desk position, retain original cover/page records and safe home',()=>{
 const store=start(),before=store.getState(),shelf=before.scene.objects.shelf;
 const target=drop(store,'diary',shelfSlotPosition(shelf,9));
 assert.equal(target.slot,9);assert.equal(store.getState().scene.objects.diary.placement.mode,'shelf');
 assert.equal(store.getState().scene.objects.diary.placement.home.x,before.scene.objects.diary.x);
 assert.equal(drop(store,'diary',{x:40,y:86}).mode,'desk');
 assert.deepEqual([store.getState().scene.objects.diary.x,store.getState().scene.objects.diary.y],[40,86]);
 assert.equal(store.getState().scene.objects.diary.placement,undefined);
 assert.deepEqual(store.getState().notebooks,before.notebooks);
});
test('occupied row gives safe failure, another slot remains available; outside desk and shelf is invalid',()=>{
 const store=start(),shelf=store.getState().scene.objects.shelf;
 for(let i=0;i<8;i++){const b=store.addNotebook({title:'Volume '+i});transfer(store,b.id,'shelf',{slot:i});}
 const before=store.getState(),full=notebookDropTarget(before,'diary',shelfSlotPosition(shelf,4));
 assert.equal(full.mode,'full');assert.throws(()=>planNotebookDrop(before,'diary',full),/cheia/);
 assert.equal(notebookDropTarget(before,'diary',{x:60,y:20}).mode,'invalid');
 assert.equal(drop(store,'diary',shelfSlotPosition(shelf,12)).slot,12);
});
test('pile moved intact on desk, only representative volume stored on shelf; retrieved book can join existing pile',()=>{
 const store=start();transfer(store,'diary','pile');transfer(store,'habits','pile');
 const before=store.getState().notebooks;
 drop(store,'habits',{x:55,y:80});
 assert.deepEqual([store.getState().scene.objects.diary.x,store.getState().scene.objects.diary.y],[55,80]);
 drop(store,'habits',shelfSlotPosition(store.getState().scene.objects.shelf,4));
 assert.equal(store.getState().scene.objects.diary.placement.mode,'pile');
 assert.equal(store.getState().scene.objects.habits.placement.mode,'shelf');
 assert.equal(drop(store,'habits',{x:55,y:80}).mode,'pile');
 assert.equal(store.getState().scene.objects.habits.placement.order,1);
 assert.deepEqual(store.getState().notebooks,before);
});
test('rotated shelf snaps to an interior slot and hidden shelf cannot accept drops',()=>{
 const store=start();store.updateSceneObject('shelf',{x:29,y:38,rotation:22,scale:.9});
 let state=store.getState(),shelf=state.scene.objects.shelf;
 assert.equal(drop(store,'diary',shelfSlotPosition(shelf,5)).slot,5);
 store.updateSceneObject('shelf',{visible:false});state=store.getState();
 assert.equal(notebookDropTarget(state,'habits',shelfSlotPosition(shelf,5)).mode,'invalid');
});
function mockApp(){
 const listeners=new Map();
 return {querySelector:()=>null,querySelectorAll:()=>[],addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn);},removeEventListener(){},emit(type,event){for(const fn of listeners.get(type)||[])fn(event);}};
}
test('real quick action handler stores/retrieves from organizer and drawer',()=>{
 const app=mockApp(),store=start(),before=store.getState(),view={decorate:false,panel:'notebook-placement',bookPlacementGroup:'all'};
 let renders=0;attachBookPlacement(app,{store,getState:store.getState,view,render:()=>renders++});
 const action=(name,id)=>app.emit('click',{target:{closest:()=>({dataset:{bookAction:name,bookId:id}})},preventDefault(){},stopPropagation(){}});
 assert.match(renderBookPlacementPanel(before,view),/Guardar na estante/);
 action('store','diary');
 assert.match(renderBookPlacementControls(store.getState(),store.getState().scene.objects.diary),/Retirar para a mesa/);
 action('retrieve','diary');
 assert.deepEqual(store.getState().scene.objects.diary,before.scene.objects.diary);
 assert.equal(renders,2);
});
test('normal-mode pointer handler preserves tap, then handles touch transfer and cancellation',()=>{
 const store=start(),app=mockApp(),view={route:'desk',decorate:false},prior=store.getState();
 const originalDocument=globalThis.document;
 const stage={getBoundingClientRect:()=>({width:1700,height:1000}),append(){}};
 const doc={querySelector:()=>stage,createElement:()=>({style:{},dataset:{},className:'',setAttribute(){},remove(){}})};
 globalThis.document=doc;
 try{
 const book=prior.scene.objects.diary,element={dataset:{sceneObject:'diary',objectKind:'notebook'},style:{left:book.x+'%',top:book.y+'%'},ownerDocument:doc,classList:{add(){},remove(){}},setPointerCapture(){},closest(selector){return selector==='[data-scene-object]'?this:selector==='#scene-stage'?stage:null;}};
 const event=(x,y)=>({target:element,pointerId:2,button:0,pointerType:'touch',clientX:x,clientY:y,preventDefault(){},stopImmediatePropagation(){}});
 let renders=0;attachScenePointerInteractions(app,{store,getState:store.getState,view,render:()=>renders++,showToast(){}});
 const x=book.x*17,y=book.y*10,to=shelfSlotPosition(prior.scene.objects.shelf,4);
 app.emit('pointerdown',event(x,y));app.emit('pointermove',event(x+4,y));app.emit('pointerup',event(x+4,y));
 assert.equal(renders,0);assert.deepEqual(store.getState().scene.objects.diary,book);
 app.emit('pointerdown',event(x,y));app.emit('pointermove',event(to.x*17,to.y*10));app.emit('pointercancel',event(to.x*17,to.y*10));
 assert.deepEqual(store.getState().scene.objects.diary,book);
 element.style.left=book.x+'%';element.style.top=book.y+'%';
 app.emit('pointerdown',event(x,y));app.emit('pointermove',event(to.x*17,to.y*10));app.emit('pointerup',event(to.x*17,to.y*10));
 assert.equal(store.getState().scene.objects.diary.placement.slot,4);
 assert.deepEqual(store.getState().notebooks,prior.notebooks);
 }finally{globalThis.document=originalDocument;}
});
