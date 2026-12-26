import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRoomImage,roomImageChars,normalizeRoomImages,roomImageObject,addRoomImage,roomObjectPatch,renderRoomImage,renderRoomAssetPicker,renderRoomAssetControls,ROOM_IMAGE_BUDGET} from '../src/scene/custom-room-assets.js';
const SRC='data:image/webp;base64,AAAA';
const item={id:'asset-1',name:'<Foto>',src:SRC,ratio:2,kind:'sticker'};
test('normalizes bounded embedded images and rejects external sources and SVG',()=>{
 assert.equal(normalizeRoomImage(item).frame,'none');
 assert.equal(normalizeRoomImage({...item,kind:'image',ratio:99}).ratio,6);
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
 assert.equal(next.rotation,360);assert.equal(next.x,0);assert.equal(next.y,78);assert.equal(next.scale,1.5);
 assert.equal(next.image.frame,'paper');assert.equal(result.object.image.frame,'none');
});
test('limits decoration count and image chars without silently discarding existing objects',()=>{
 const src='data:image/png;base64,'+'A'.repeat(140000);
 let scene={customObjects:[]};
 for(let i=0;i<4;i++)scene=addRoomImage(scene,{...item,src},{id:'room-'+i});
 assert.ok(roomImageChars(scene)<ROOM_IMAGE_BUDGET);
 assert.throws(()=>addRoomImage(scene,{...item,src},{id:'fifth'}),/Limite de imagens/);
 assert.equal(scene.customObjects.length,4);
 assert.throws(()=>addRoomImage({customObjects:Array(30).fill({})},item),/Limite de objetos/);
 assert.equal(roomImageChars({customObjects:normalizeRoomImages([...scene.customObjects,roomImageObject({...item,src})])}),roomImageChars(scene));
});
test('picker and controls escape personal labels and expose data actions',()=>{
 const html=renderRoomAssetPicker({items:[item]}, {customObjects:[]});
 assert.match(html,/data-room-asset-id="asset-1"/);assert.match(html,/&lt;Foto&gt;/);
 assert.doesNotMatch(html,/<Foto>/);
 assert.match(html,/data-room-import-file/);
 const object=roomImageObject(item,{id:'a'});
 assert.match(renderRoomImage(object),/room-frame-none/);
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
