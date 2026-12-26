import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHRISTMAS_KIT,THEME_BACKPLATES,THEME_DECOR_CATALOG,THEME_DEFAULT_DECOR,THEME_RASTER_ASSETS,THEME_RASTER_FILES,themeDecorItem,themeDecorCategories,themeDecorForKit,themeDecorVisual} from '../src/scene/theme-decor.js';

test('all seasonal and enchanted decor have unique, local transparent raster assets',()=>{
 assert.equal(THEME_DECOR_CATALOG.length,18);
 assert.equal(THEME_RASTER_ASSETS.length,19);
 assert.equal(new Set(THEME_RASTER_ASSETS).size,19);
 assert.ok(CHRISTMAS_KIT.label.includes('Natal'));
 assert.ok(THEME_BACKPLATES.christmas.startsWith('room-christmas-'));
 let total=0;
 for(const file of THEME_RASTER_ASSETS){
   assert.match(file,/^room-[a-z0-9-]+\.webp$/);
   const bytes=readFileSync(new URL('../public/assets/'+file,import.meta.url));
   assert.equal(bytes.subarray(0,4).toString(),'RIFF');
   assert.equal(bytes.subarray(8,12).toString(),'WEBP');
   total+=bytes.length;
   if(file.startsWith('room-theme-')){
     assert.equal(bytes.subarray(12,16).toString(),'VP8X');
     assert.ok(bytes[20]&0b00010000,'alpha flag for '+file);
   }
 }
 assert.ok(total<2_500_000,'all decor packs plus base should be < 2.5 MB');
 assert.equal(themeDecorForKit('christmas').length,6);
 assert.equal(themeDecorForKit('magic').length,6);
 assert.deepEqual(themeDecorCategories(),['Natal','Magia','Medieval','Ateliê']);
});

test('default seasonal decorations are editable objects with valid contact surfaces and positions',()=>{
 for(const [kit,objects] of Object.entries(THEME_DEFAULT_DECOR)){
   assert.ok(objects.length>0);
   for(const object of objects){
     const item=themeDecorItem(object.art);
     assert.ok(item);assert.equal(item.kit,kit);
     assert.equal(THEME_RASTER_FILES[item.art],item.file);
     assert.ok(object.x>=0&&object.x<=100&&object.y>=0&&object.y<=100);
     assert.ok(object.scale>=.7&&object.scale<=1.2);
     assert.equal(object.anchor.surface,item.anchor);
     if(item.anchor==='shelf'){assert.equal(object.anchor.dx,object.x-14);assert.equal(object.anchor.dy,object.y-34);}
     else {assert.equal(object.anchor.dx,0);assert.equal(object.anchor.dy,0);}
     assert.ok(item.ratio>0&&item.width>0&&item.maxPx>0);
     assert.match(themeDecorVisual(item.art).classes,/is-themed-decor/);
     assert.match(themeDecorVisual(item.art).style,/--theme-decor-ratio:/);
   }
 }
 assert.equal(themeDecorItem('__proto__'),null);
 assert.equal(themeDecorItem('<img>'),null);
 assert.deepEqual(themeDecorVisual('not-a-theme'),{classes:'',style:''});
});

test('themed assets remain available when their catalog kit is not active',async()=>{
 const {rasterFor,ROOM_KITS}=await import('../src/scene/room-kits.js');
 const {safeDecorArt,renderDecorArt,renderCatalogPicker}=await import('../src/scene/rose-layered-art.js');
 assert.ok(ROOM_KITS.christmas);
 assert.equal(rasterFor('christmas','base'),'./assets/'+THEME_BACKPLATES.christmas);
 for(const item of THEME_DECOR_CATALOG){
   assert.equal(safeDecorArt(item.art),item.art);
   for(const kit of Object.keys(ROOM_KITS)){
     assert.equal(rasterFor(kit,item.art),'./assets/'+item.file);
     assert.ok(renderDecorArt(item.art,'theme-test',kit).includes(item.file));
   }
 }
 assert.match(renderCatalogPicker('christmas'),/data-art="christmas-tree"/);
 assert.match(renderCatalogPicker('magic'),/data-art="christmas-tree"/);
});
