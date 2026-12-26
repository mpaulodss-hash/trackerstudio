import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePictureDesign,normalizePictureAperture,normalizePictureArtwork,detectPictureAperture,pictureFrameRatio,renderPictureFrame,renderPictureEditor} from '../src/scene/picture-frames.js';
import {normalizeRoomImage,roomImageChars,roomPictureChars,roomImageObject,roomObjectVisual,renderRoomImage,renderRoomAssetPicker,renderRoomAssetControls,ROOM_FRAMES,ROOM_IMAGE_BUDGET,addRoomImage,roomObjectPatch,normalizeRoomImages,nextPicturePlacement,roomDropPlacement} from '../src/scene/custom-room-assets.js';
const PHOTO='data:image/png;base64,AAAA',ART='data:image/webp;base64,BBBB';
const picture={src:PHOTO,kind:'image',ratio:.6,frame:'art',frameArtwork:{src:ART,ratio:2,aperture:{left:12,right:17,top:18,bottom:21},fit:'contain'}};
test('custom frame settings have safe color, finish, thickness, corner radius and aperture limits',()=>{
 assert.deepEqual(normalizePictureDesign({finish:'wood',color:'#BCA321',thickness:50,radius:-5}),{finish:'wood',color:'#bca321',thickness:24,radius:0});
 assert.deepEqual(normalizePictureDesign({finish:'bad',color:'red;position:fixed',thickness:'bad',radius:'bad'}),normalizePictureDesign());
 const aperture=normalizePictureAperture({left:75,right:90,top:75});assert.equal(aperture.left+aperture.right,88);assert.equal(aperture.top+aperture.bottom,88);
 assert.equal(normalizePictureArtwork({src:'https://example.com/frame.png'}),null);
});
function rgba(w,h){const p=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)p[4*i+3]=255;return p;}
test('automatically locates a transparent central opening, ignoring transparent outer corners',()=>{
 const w=100,h=80,p=rgba(w,h);
 for(let y=20;y<60;y++)for(let x=10;x<80;x++)p[(y*w+x)*4+3]=0;
 p[3]=0;
 assert.deepEqual(detectPictureAperture(p,w,h),{status:'detected',aperture:{left:9,right:19,top:24,bottom:24}});
 const opaque=rgba(w,h);assert.equal(detectPictureAperture(opaque,w,h).status,'opaque');
 assert.equal(detectPictureAperture(new Uint8ClampedArray(w*h*4),w,h).status,'manual');
});
test('autoral frame keeps photo and overlay independent, with actual frame ratio and opening fit',()=>{
 const o=roomImageObject(picture,{id:'frame-safe'});
 assert.equal(o.image.src,PHOTO);assert.equal(o.image.frameArtwork.src,ART);assert.equal(o.image.ratio,.6);assert.equal(pictureFrameRatio(o.image),2);
 assert.match(roomObjectVisual(o).style,/--room-image-ratio:2;/);
 const html=renderRoomImage(o);assert.match(html,/room-frame-art/);assert.match(html,/room-frame-opening/);assert.match(html,/data-room-frame-overlay/);assert.match(html,/--picture-fit:contain/);
 assert.match(html,/--picture-right:17%/);assert.ok(html.includes(PHOTO)&&html.includes(ART));
 const style=roomObjectPatch(o,{image:{...o.image,frame:'custom',frameDesign:{finish:'metal',color:'#ffccaa',radius:20,thickness:12}}});
 assert.equal(style.image.frame,'custom');assert.equal(style.image.frameArtwork.src,ART);assert.equal(pictureFrameRatio(style.image),.6);
 assert.match(renderRoomImage(style),/data-picture-finish="metal"/);assert.match(renderRoomImage(style),/--picture-color:#ffccaa/);assert.doesNotMatch(renderRoomImage(style),/data-room-frame-overlay/);
 const legacy={src:PHOTO,ratio:1,kind:'image',frame:'wood'};assert.deepEqual(normalizeRoomImage(legacy),legacy);
});
test('room budget counts both standalone frame layers and mural fixture artwork even if malformed',()=>{
 const o=roomImageObject(picture,{id:'pair'});
 const wall={frameArt:{src:ART}};
 assert.equal(roomPictureChars(o.image),PHOTO.length+ART.length);
 assert.equal(roomImageChars({objects:{wall},customObjects:[o]}),PHOTO.length+2*ART.length);
 const large='data:image/webp;base64,'+'A'.repeat(270000),item={...picture,src:large,frameArtwork:{...picture.frameArtwork,src:large}};
 let scene={objects:{wall:{frameArt:{src:large}}},customObjects:[]};
 for(let i=0;i<3;i++)scene={...scene,customObjects:addRoomImage(scene,item,{id:'pair-'+i}).customObjects};
 assert.ok(roomImageChars(scene)<ROOM_IMAGE_BUDGET);
 assert.throws(()=>addRoomImage(scene,item,{id:'over'}),/Limite de imagens/);
 assert.ok(normalizeRoomImages([...scene.customObjects,roomImageObject(item)],large.length).at(-1).image===undefined);
 assert.throws(()=>roomImageObject({...picture,frameArtwork:{src:'https://example.com/picture'}},{id:'invalid'}),/inválida/);
});
test('picker opens moldura mode explicitly and selected object exposes quick surface and visual editor fields',()=>{
 const html=renderRoomAssetPicker({items:[{...picture,id:'photo',name:'Foto <pessoal>'}]},{customObjects:[]},{section:'frame'});
 assert.match(html,/data-room-picker-section="frame" open/);assert.match(html,/data-room-asset-action="create-frame"/);assert.ok(html.includes('&lt;pessoal&gt;'));
 const editor=renderRoomAssetControls(roomImageObject(picture),{items:[]});
 assert.match(editor,/data-room-quick-controls/);assert.match(editor,/Personalizar moldura/);assert.match(editor,/data-room-surface="shelf"/);assert.match(editor,/data-room-picture-field="thickness"/);assert.match(editor,/data-room-picture-file="art"/);assert.match(editor,/data-room-picture-field="left"/);
});
test('picture placement returns a different free area when the previous slot is occupied',()=>{
 const first=nextPicturePlacement({customObjects:[]}),second=nextPicturePlacement({customObjects:[{...first,visible:true}]});
 assert.notDeepEqual(first,second);
});
test('artwork persists in backups and malformed overlay does not overwrite existing images',async()=>{
 const {createStore}=await import('../src/core/store.js');const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};const store=createStore(storage);
 store.updateScene({customObjects:[roomImageObject(picture,{id:'pair'})]});
 store.updateScene({kit:'magic'});const before=store.getState();
 assert.deepEqual(createStore(storage).getState().scene.customObjects,before.scene.customObjects);
 const clone=createStore({getItem:()=>null,setItem:()=>{}});clone.importJSON(store.exportJSON());assert.deepEqual(clone.getState().scene.customObjects,before.scene.customObjects);
 const bad=JSON.parse(store.exportJSON());bad.scene.customObjects[0].image.frameArtwork.src='https://bad.example/moldura.png';
 assert.throws(()=>store.importJSON(JSON.stringify(bad)),/backup contém imagens inválidas/);assert.deepEqual(store.getState(),before);
 assert.throws(()=>store.updateScene({customObjects:bad.scene.customObjects}),/imagem decorativa/);assert.deepEqual(store.getState(),before);
});

test('file drop converts visible screen point into world percentages and respects attachment target',()=>{
 const rect={left:-500,top:-100,width:2000,height:700};
 assert.deepEqual(roomDropPlacement({x:500,y:400},rect),{x:50,y:500/700*100,surface:'desk',camera:false});
 assert.deepEqual(roomDropPlacement({x:0,y:110},rect,'window'),{x:25,y:30,surface:'window',camera:false});
 assert.equal(roomDropPlacement({x:0,y:0},null),null);
});
