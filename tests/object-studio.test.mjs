import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefaultState,createStore} from '../src/core/store.js';
import {renderObjectEditor,renderDrawerObjectCommands} from '../src/scene/object-editor.js';
import {normalizeDecorColor,decorAppearanceVisual,relatedDecorItems,decorColorFilter} from '../src/scene/decor-appearance.js';
import {roomObjectPatch,normalizeRoomImage,roomImageChars,renderRoomImage,roomObjectVisual} from '../src/scene/custom-room-assets.js';
import {catalogPictureMarkup,catalogPictureFrame} from '../src/scene/catalog-picture.js';
import {renderScene} from '../src/scene/scene-view.js';
import {rotationFromDrag,scaleFromDrag,signedAngle,pointerAngle,transformBounds,transformHandleAllowed} from '../src/scene/scene-transform.js';

const state=()=>{const s=createDefaultState(new Date('2026-12-26T12:00:00Z'));s.scene.theme='rose-layered';s.scene.kit='rose';return s;};
const frame={id:'frame',type:'custom',art:'photo-frame',label:'Minha moldura',x:52,y:52,scale:1,rotation:0,visible:true};
const mug={id:'mug',type:'custom',art:'mug',label:'Minha caneca',x:50,y:75,scale:1,rotation:0,visible:true};
const SRC='data:image/png;base64,AAAA';

test('room object editor isolates each type with dedicated preview or actual mural/cover controls',()=>{
 const s=state();s.scene.customObjects=[frame,mug];
 const clock=renderObjectEditor(s,'clock'),shelf=renderObjectEditor(s,'shelf'),wall=renderObjectEditor(s,'wall'),window=renderObjectEditor(s,'window'),book=renderObjectEditor(s,'diary'),plant=renderObjectEditor(s,'plant'),decor=renderObjectEditor(s,'mug');
 for(const html of [clock,shelf,wall,window,book,plant,decor]){assert.match(html,/class="modal-card object-studio-modal"/);assert.match(html,/data-object-studio-editor/);assert.match(html,/Voltar ao ambiente/);}
 assert.match(clock,/data-fixture-controls="clock"/);assert.match(shelf,/data-fixture-controls="shelf"/);assert.match(window,/data-weather-window/);
 assert.match(wall,/data-wall-layout-editor/);assert.match(wall,/data-fixture-details="wall"/);
 assert.match(book,/data-action="edit-notebook"/);assert.match(book,/data-book-position/);
 assert.match(plant,/data-object-editor-field="art"/);assert.match(decor,/data-room-object-field="art"/);assert.match(decor,/data-room-object-field="colorEnabled"/);
 assert.match(renderDrawerObjectCommands(s,mug),/data-action="open-object-editor"/);
 const scene=renderScene(s,{decorate:true,selectedObjectId:'mug',roomEditor:true,roomCamera:false},id=>s.notebooks.find(b=>b.id===id));
 assert.doesNotMatch(scene,/id="selection-toolbar"/);assert.match(scene,/data-action="object-rotate"/);assert.match(scene,/data-action="open-object-editor"/);
 const modalScene=renderScene(s,{decorate:true,selectedObjectId:'mug',roomEditor:true,modal:{type:'object-editor',objectId:'mug'}},id=>s.notebooks.find(b=>b.id===id));
 assert.doesNotMatch(modalScene,/class="room-edit-drawer"/);assert.doesNotMatch(modalScene,/data-room-object-controls/);
});
test('catalog frame offers upload and local gallery even before a photo is attached',()=>{
 const s=state();s.scene.customObjects=[frame];s.life.assets.items=[{id:'photo',name:'Minha foto',src:SRC,ratio:2,kind:'image'}];
 const html=renderObjectEditor(s,frame.id);
 assert.match(html,/room-refined-photo-frame.webp/);assert.match(html,/data-room-picture-file="photo"/);assert.match(html,/data-room-picture-library="photo"/);assert.match(html,/option value="catalog" selected/);
 assert.doesNotMatch(html,/data-room-picture-preview[^>]*>\s*<span class="room-picture-placeholder"/);
});
test('catalog image maintains perspective frame, natural photo, ratio and styling across reload and backup',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)},store=createStore(storage);
 const picture={src:SRC,ratio:2.4,kind:'image',frame:'catalog',catalogFrameArt:'photo-frame',catalogFit:'contain'};
 const placed=roomObjectPatch(frame,{image:picture,colorEnabled:true,color:'#bf98c0'},store.getState().scene);
 assert.equal(placed.image.frame,'catalog');assert.equal(placed.image.catalogFrameArt,'photo-frame');assert.equal(placed.art,'photo-frame');assert.equal(placed.color,'#bf98c0');
 const markup=renderRoomImage(placed);assert.match(markup,/room-refined-photo-frame.webp/);assert.match(markup,/room-catalog-picture-opening/);assert.match(markup,/--catalog-fit:contain/);
 assert.match(roomObjectVisual(placed).classes,/room-catalog-picture/);assert.equal(roomImageChars({customObjects:[placed]}),SRC.length);
 store.updateScene({customObjects:[placed]});const copy=createStore(storage).getState().scene.customObjects[0];assert.deepEqual(copy,store.getState().scene.customObjects[0]);
 const restored=createStore({getItem:()=>null,setItem:()=>{}});restored.importJSON(store.exportJSON());assert.equal(restored.getState().scene.customObjects[0].image.src,SRC);
 const empty=roomObjectPatch(placed,{image:null});assert.equal(empty.image,undefined);assert.equal(empty.art,'photo-frame');
 assert.equal(catalogPictureMarkup({src:'https://bad.example/photo',catalogFrameArt:'photo-frame'}).includes('bad.example'),false);
 assert.equal(normalizeRoomImage({...picture,catalogFrameArt:'unknown'}).frame,'wood');
});
test('catalog art color is validated, persisted and keeps private picture layers untinted',()=>{
 const s=state(),painted=roomObjectPatch(mug,{colorEnabled:true,color:'#9A75B4'},s.scene);
 assert.equal(painted.color,'#9a75b4');assert.match(decorAppearanceVisual(painted).style,/hue-rotate/);
 assert.equal(normalizeDecorColor('red;background:url(https://bad)'),null);assert.equal(decorColorFilter('not a color'),'');
 assert.equal(roomObjectPatch(painted,{colorEnabled:false,color:'#9a75b4'}).color,undefined);
 assert.ok(relatedDecorItems('mug').some(o=>o.art==='vase-ceramic'));
 const personal={...mug,image:{src:SRC,ratio:1,frame:'custom',kind:'image'},color:'#9a75b4'};assert.deepEqual(decorAppearanceVisual(personal),{classes:'',style:''});
 const store=createStore({getItem:()=>null,setItem:()=>{}});store.updateScene({customObjects:[painted]});assert.equal(store.getState().scene.customObjects[0].color,'#9a75b4');
 store.updateSceneObject('plant',{color:'#8899aa'});assert.equal(store.getState().scene.objects.plant.color,'#8899aa');
});
test('transform handle geometry composes object rotation, camera inclination and contact pivot',()=>{
 const b=transformBounds({rect:{left:100,top:200,width:200,height:100},width:50,height:100,localScale:2,localAngle:90,worldScale:1,worldAngle:0,originX:25,originY:100});
 assert.deepEqual({width:b.width,height:b.height,angle:b.angle},{width:100,height:200,angle:90});
 assert.ok(Math.abs(b.pivot.x-100)<.0001&&Math.abs(b.pivot.y-250)<.0001);
 const tilted=transformBounds({rect:{left:0,top:0,width:100,height:100},width:80,height:50,localScale:1.4,localAngle:25,worldScale:1.2,worldAngle:6});assert.equal(tilted.angle,31);assert.ok(Math.abs(tilted.width-80*1.4*1.2)<.0001);assert.deepEqual(tilted.pivot,{x:50,y:50});
});
test('rotation follows the pointer across ±180°, scale remains uniform and shelf books keep their row geometry',()=>{
 assert.equal(signedAngle(181),-179);assert.equal(rotationFromDrag(12,178,-179),15);assert.equal(rotationFromDrag(0,-178,179),-3);
 assert.equal(pointerAngle({x:2,y:2},{x:2,y:6}),90);
 assert.equal(scaleFromDrag(1.2,50,100,{min:.2,max:6}),2.4);
 assert.equal(scaleFromDrag(1,10,10000,{min:.2,max:6}),6);assert.equal(scaleFromDrag(1,10,.01,{min:.2,max:6}),.2);
 assert.equal(transformHandleAllowed({type:'notebook',visible:true,placement:{mode:'shelf'}}),false);
 assert.equal(transformHandleAllowed({type:'notebook',placement:{mode:'pile'},visible:true}),true);
 assert.equal(transformHandleAllowed(mug),true);
});
