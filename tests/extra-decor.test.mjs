import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXTRA_DECOR_CATALOG,EXTRA_RASTER_ASSETS,EXTRA_RASTER_FILES,extraDecorCategories,extraDecorForKit,extraDecorItem,extraDecorVisual} from '../src/scene/extra-decor.js';
import {ROOM_KITS,rasterFor} from '../src/scene/room-kits.js';
import {safeDecorArt,renderDecorArt,renderCatalogPicker} from '../src/scene/rose-layered-art.js';

test('expanded decor includes 24 independent transparent with correct natural ratio',()=>{
 assert.equal(EXTRA_DECOR_CATALOG.length,24);
 assert.equal(EXTRA_RASTER_ASSETS.length,24);
 assert.equal(new Set(EXTRA_RASTER_ASSETS).size,24);
 let bytesTotal=0;
 const counts={garden:0,shelf:0,coquette:0};
 for(const item of EXTRA_DECOR_CATALOG){
   const {art,file,ratio}=item, bytes=readFileSync(new URL('../public/assets/'+file,import.meta.url));
   assert.match(file,/^room-extra-[a-z0-9-]+\.webp$/);
   assert.equal(EXTRA_RASTER_FILES[art],file);
   assert.equal(bytes.subarray(0,4).toString(),'RIFF');
   assert.equal(bytes.subarray(8,12).toString(),'WEBP');
   assert.equal(bytes.subarray(12,16).toString(),'VP8X');
   assert.ok(bytes[20]&0b00010000,'alpha flag for '+file);
   const w=bytes.readUIntLE(24,3)+1,h=bytes.readUIntLE(27,3)+1;
   assert.ok(w>=200&&h>=200&&w<=580&&h<=580);
   assert.ok(Math.abs(w/h-ratio)<1e-10,art+': correct intrinsic aspect');
   bytesTotal+=bytes.length;
   counts[art.split('-')[0]]++;
 }
 assert.ok(bytesTotal<2_500_000);
 assert.deepEqual(counts,{garden:12,shelf:6,coquette:6});
 assert.deepEqual(extraDecorCategories(),['Plantas grandes','Flores','Estante','Delicados']);
});

test('long, hanging and large plants are genuinely sizable, independently placeable objects',()=>{
 for(const id of ['garden-pothos-trailing','garden-pearls-trailing','garden-ivy-trailing','garden-fern-trailing','garden-tradescantia-trailing']){
   const art=extraDecorItem(id);
   assert.ok(art.maxPx>=176&&art.width>=8.8&&art.scale>=1.08);
   assert.equal(art.anchor,'shelf');
   assert.equal(art.motion,'trailing');
   assert.ok(art.pivot>=10&&art.pivot<=85);
   const visual=extraDecorVisual(id);
   assert.match(visual.classes,/is-extra-decor extra-decor-trailing/);
   assert.match(visual.style,/--extra-decor-pivot:/);
 }
 for(const id of ['garden-monstera-large','garden-ficus-large']){
   const art=extraDecorItem(id);assert.ok(art.maxPx>=250&&art.width>=12.8&&art.scale>=1.18);
   assert.equal(art.anchor,'desk');assert.equal(art.motion,'upright');
 }
 assert.equal(extraDecorItem('garden-macrame').anchor,'wall');
 assert.equal(extraDecorItem('__proto__'),null);
 assert.deepEqual(extraDecorVisual('unknown'),{classes:'',style:''});
 assert.ok(extraDecorForKit('rose').length>=8);
});

test('expanded objects are available in the actual catalog and raster renderer in every aesthetic',()=>{
 for(const item of EXTRA_DECOR_CATALOG){
   assert.equal(safeDecorArt(item.art),item.art);
   for(const kit of Object.keys(ROOM_KITS)){
     assert.equal(rasterFor(kit,item.art),'./assets/'+item.file);
     assert.ok(renderDecorArt(item.art,'extra-test',kit).includes(item.file));
   }
 }
 const catalog=renderCatalogPicker('magic');
 for(const id of ['garden-pothos-trailing','shelf-books-rose','coquette-velvet-bow'])assert.ok(catalog.includes('data-art="'+id+'"'));
 assert.ok(catalog.includes('Plantas grandes'));assert.ok(catalog.includes('Delicados'));
});
