import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRoomImage,roomImageChars,normalizeRoomImages,roomImageObject,addRoomImage,roomObjectPatch,renderRoomImage,renderRoomAssetPicker,renderRoomAssetControls,ROOM_IMAGE_BUDGET,ROOM_OBJECT_LIMIT,roomObjectVisual,attachRoomObject,moveRoomObject,normalizeRoomPlacement,roomObjectScaleBounds} from '../src/scene/custom-room-assets.js';
const SRC='data:image/webp;base64,AAAA';
const item={id:'asset-1',name:'<Foto>',src:SRC,ratio:2,kind:'sticker'};
test('normalizes bounded embedded images and rejects external sources and SVG',()=>{
 assert.equal(normalizeRoomImage(item).frame,'none');
 assert.equal(normalizeRoomImage({...item,kind:'image',ratio:99}).ratio,50);
 assert.equal(normalizeRoomImage({...item,src:'https://example.com/a'}),null);
 assert.equal(normalizeRoomImage({...item,src:'data:image/svg+xml;base64,AAAA'}),null);
});
test('adorns the scene with an independent copy and preserves the original library object',()=>{
 const result=addRoomImage({customObjects:[]},item,{id:'room-1'});
 assert.equal(result.object.type,'custom');
 assert.equal(result.object.image.src,item.src);
 assert.equal(result.object.label,item.name);
 assert.equal(roomImageChars(result),SRC.length);
 assert.equal(item.id,'asset-1');
 const next=roomObjectPatch(result.object,{rotation:999,x:-10,y:78,scale:3,frame:'paper'});
 assert.equal(next.rotation,360);assert.equal(next.x,0);assert.equal(next.y,78);assert.equal(next.scale,3);
 assert.equal(next.image.frame,'paper');assert.equal(result.object.image.frame,'sticker');
});
test('limits decoration count and image chars without silently discarding existing objects',()=>{
 const src='data:image/png;base64,'+'A'.repeat(140000);
 let scene={customObjects:[]};
 const max=Math.floor(ROOM_IMAGE_BUDGET/src.length);
 for(let i=0;i<max;i++)scene=addRoomImage(scene,{...item,src},{id:'room-'+i});
 assert.ok(roomImageChars(scene)<ROOM_IMAGE_BUDGET);
 assert.throws(()=>addRoomImage(scene,{...item,src},{id:'overflow'}),/Limite de imagens/);
 assert.equal(scene.customObjects.length,max);
 assert.throws(()=>addRoomImage({customObjects:Array(ROOM_OBJECT_LIMIT).fill({})},item),/Limite de objetos/);
 assert.equal(roomImageChars({customObjects:normalizeRoomImages([...scene.customObjects,roomImageObject({...item,src})])}),roomImageChars(scene));
});
test('picker and controls escape personal labels and expose data actions',()=>{
 const html=renderRoomAssetPicker({items:[item]}, {customObjects:[]});
 assert.match(html,/data-room-asset-id="asset-1"/);assert.match(html,/&lt;Foto&gt;/);
 assert.doesNotMatch(html,/<Foto>/);
 assert.match(html,/data-room-import-file/);
 const object=roomImageObject(item,{id:'a'});
 assert.match(renderRoomImage(object),/room-frame-sticker/);
 assert.match(renderRoomAssetControls(object),/data-room-object-field="rotation"/);
 assert.match(renderRoomAssetControls(object),/Confirmar retirada/);
 assert.equal(renderRoomImage({image:{src:'https://bad'}}),'');
});

test('store persists decorative image copies, kit selection does not alter object positions and removal preserves asset',async()=>{
 const {createStore}=await import('../src/core/store.js');
 const mem=new Map(),storage={getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v)};
 const store=createStore(storage);
 const raw={id:'room-test-img',type:'custom',label:'Minha foto',image:{src:'data:image/png;base64,AAAA',ratio:1,kind:'image',frame:'wood'},x:41,y:32,scale:1,rotation:0,visible:true};
 store.updateScene({customObjects:[raw]});
 const before=store.getState().scene.customObjects;
 store.updateScene({kit:'magic'});
 assert.deepEqual(store.getState().scene.customObjects,before);
 assert.equal(createStore(storage).getState().scene.customObjects[0].image.src,raw.image.src);
 assert.throws(()=>store.updateScene({customObjects:[{...raw,image:{src:'https://example.com/unsafe.png'}}]}),/imagem decorativa/);
 assert.deepEqual(store.getState().scene.customObjects,before);
});

test('wide and portrait image selections follow exact source ratio, allowing large stickers',()=>{
 for(const ratio of [.1,.5,1,2,12]){const o=roomImageObject({...item,ratio},{scale:6});assert.equal(o.image.ratio,ratio);assert.match(roomObjectVisual(o).style,new RegExp('--room-image-ratio:'+ratio+';'));assert.equal(o.scale,6);assert.match(renderRoomAssetControls(o),/max="6"/);assert.match(renderRoomAssetControls(o),/Contorno recortado/);}
 assert.deepEqual(roomObjectScaleBounds({art:'book-upright'}),{min:.3,max:3.5});
 assert.equal(roomObjectPatch(roomImageObject(item),{scale:12}).scale,6);
});
test('attached decorative objects follow fixture position and rescaling; dragging recomputes offset',()=>{
 const scene={objects:{shelf:{x:14,y:34,scale:1}}},o=roomImageObject(item,{x:16,y:43});
 const mounted=attachRoomObject(scene,o,'shelf');assert.deepEqual(mounted.anchor,{surface:'shelf',dx:2,dy:9});
 const moved=normalizeRoomPlacement(mounted,{objects:{shelf:{x:24,y:40,scale:1.5}}});assert.equal(moved.x,27);assert.equal(moved.y,53.5);
 const drag=moveRoomObject(scene,mounted,{x:15,y:38});assert.deepEqual(drag.anchor,{surface:'shelf',dx:1,dy:4});
 assert.equal(normalizeRoomPlacement(drag,{objects:{shelf:{x:20,y:25,scale:1}}}).y,29);
 const free=attachRoomObject(scene,mounted,'free');assert.deepEqual(normalizeRoomPlacement(free,{objects:{shelf:{x:50,y:50,scale:2}}}),free);
});
test('attachment, larger sticker and larger object capacity persist across reload and backup',async()=>{
 const {createStore}=await import('../src/core/store.js');const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const s=createStore(storage),o=attachRoomObject(s.getState().scene,roomImageObject(item,{id:'mount',scale:4}), 'shelf');
 s.updateScene({customObjects:[o,...Array.from({length:40},(_,i)=>({id:'extra-'+i,type:'custom',label:'Extra',x:50,y:76,art:'mug',scale:2}))]});
 s.updateSceneObject('shelf',{x:24,y:40});
 const saved=s.getState().scene.customObjects[0];assert.equal(saved.scale,4);assert.equal(saved.x,24);assert.equal(saved.y,50);
 const restored=createStore(storage);assert.deepEqual(restored.getState().scene.customObjects,s.getState().scene.customObjects);
 const clone=createStore({getItem:()=>null,setItem:()=>{}});clone.importJSON(s.exportJSON());assert.deepEqual(clone.getState().scene.customObjects,s.getState().scene.customObjects);
});

test('a decoration placed on the bottom board stays there, and the snap command is opt-in',()=>{
 const scene={objects:{shelf:{x:14,y:34,scale:1,visible:true}},customObjects:[]};
 const original={id:'legacy-book',type:'custom',art:'book-upright',label:'Livro decorativo',emoji:'📔',x:15,y:57,rotation:0,scale:.65,visible:true};
 const attached=attachRoomObject(scene,original,'shelf');
 assert.equal(attached.y,57);assert.equal(attached.x,15);assert.deepEqual(attached.anchor,{surface:'shelf',dx:1,dy:23});
 assert.equal(original.anchor,undefined);
 assert.match(renderRoomAssetControls(attached,{}),/data-room-asset-action="shelf-contact"/);
});
