import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {POLISH_DECOR_CATALOG,POLISH_RASTER_ASSETS,POLISH_RASTER_FILES,polishDecorCategories,polishDecorForKit,polishDecorItem,polishDecorVisual} from '../src/scene/polish-decor.js';

test('atelier finishing touches have ten independent alpha WebPs with honest dimensions',()=>{
 assert.equal(POLISH_DECOR_CATALOG.length,10);assert.equal(POLISH_RASTER_ASSETS.length,10);
 assert.equal(new Set(POLISH_RASTER_ASSETS).size,10);
 let total=0;
 for(const item of POLISH_DECOR_CATALOG){
   const {art,file,ratio}=item,bytes=readFileSync(new URL('../public/assets/'+file,import.meta.url));
   assert.match(file,/^room-polish-atelier-[a-z-]+\.webp$/);
   assert.equal(POLISH_RASTER_FILES[art],file);
   assert.equal(bytes.subarray(0,4).toString(),'RIFF');
   assert.equal(bytes.subarray(8,12).toString(),'WEBP');
   assert.equal(bytes.subarray(12,16).toString(),'VP8X');
   assert.ok(bytes[20]&0b00010000,'true alpha flag for '+file);
   const w=bytes.readUIntLE(24,3)+1,h=bytes.readUIntLE(27,3)+1;
   assert.ok(w>=200&&h>=200&&w<=740&&h<=740);
   assert.ok(Math.abs(w/h-ratio)<1e-10,art+': intrinsic aspect');
   total+=bytes.length;
 }
 assert.ok(total<1_000_000,'all finishing touches use less than 1 MB');
 assert.deepEqual(polishDecorCategories(),['Tecidos naturais','Delicados','Papelaria','Iluminação','Estante']);
 assert.ok(polishDecorForKit('rose').length>=4);
});

test('flat textiles sit beneath books, curtain has a window attachment and animations respect reduced motion',()=>{
 for(const art of ['atelier-linen-mat','atelier-woven-coaster']){
   const item=polishDecorItem(art);assert.equal(item.layer,'base');assert.equal(item.anchor,'desk');assert.ok(item.ratio>1.9);
   assert.match(polishDecorVisual(art).classes,/polish-decor-base/);
 }
 assert.ok(polishDecorItem('atelier-linen-mat').width>=30);
 assert.equal(polishDecorItem('atelier-sheer-curtain').anchor,'window');assert.equal(polishDecorItem('atelier-sheer-curtain').motion,'drape');
 assert.equal(polishDecorItem('atelier-fairy-lights').motion,'twinkle');
 assert.equal(polishDecorItem('__proto__'),null);
 assert.deepEqual(polishDecorVisual('unknown'),{classes:'',style:''});
 const css=readFileSync(new URL('../src/polish-decor.css',import.meta.url),'utf8');
 assert.match(css,/\.polish-decor-base\{[^}]*z-index:1/s);
 assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/ambient-page-hidden/);
 assert.match(css,/is-camera-dragging/);assert.match(css,/scene-stage\.is-decorating/);
});

test('finishing touches are present in every aesthetic catalog and rendered from bundled alpha assets',async()=>{
 const {ROOM_KITS,rasterFor}=await import('../src/scene/room-kits.js');
 const {safeDecorArt,renderDecorArt,renderCatalogPicker}=await import('../src/scene/rose-layered-art.js');
 for(const item of POLISH_DECOR_CATALOG){
   assert.equal(safeDecorArt(item.art),item.art);
   for(const kit of Object.keys(ROOM_KITS)){
     assert.equal(rasterFor(kit,item.art),'./assets/'+item.file);
     assert.ok(renderDecorArt(item.art,'polish-test',kit).includes(item.file));
   }
 }
 const catalog=renderCatalogPicker('magic');
 for(const id of ['atelier-linen-mat','atelier-sheer-curtain','atelier-fairy-lights'])assert.ok(catalog.includes('data-art="'+id+'"'));
 assert.ok(catalog.includes('Tecidos naturais'));assert.ok(catalog.includes('Iluminação'));
});
