import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const dimensions=Object.freeze({
 'flower-lavender':[531,580],
 'flower-daisy':[577,586],
 'flower-rose':[609,618],
 'plant-monstera':[601,627],
 'plant-snake':[454,620],
 'book-upright':[418,527],
 'vase-ceramic':[413,540],
 'photo-frame':[473,528]
});

test('eight refined classic decorations are real independent native-aspect transparent WebP cutouts',()=>{
 let total=0;
 for(const [art,[width,height]] of Object.entries(dimensions)){
  const bytes=readFileSync(new URL('../public/assets/room-refined-'+art+'.webp',import.meta.url));
  assert.equal(bytes.subarray(0,4).toString(),'RIFF');
  assert.equal(bytes.subarray(8,12).toString(),'WEBP');
  assert.equal(bytes.subarray(12,16).toString(),'VP8X');
  assert.ok(bytes[20]&0b00010000,'alpha flag: '+art);
  assert.equal(bytes.readUIntLE(24,3)+1,width);
  assert.equal(bytes.readUIntLE(27,3)+1,height);
  assert.ok(bytes.length>10_000&&bytes.length<200_000);
  total+=bytes.length;
 }
 assert.ok(total<1_000_000,'all refined replacements stay below 1 MB');
});

test('original decoration IDs still resolve to richer pictorial art in all photo-based room kits',async()=>{
 const {ROOM_KITS,rasterFor}=await import('../src/scene/room-kits.js');
 const {safeDecorArt,renderDecorArt,renderLayeredProp}=await import('../src/scene/rose-layered-art.js');
 for(const art of Object.keys(dimensions)){
  assert.equal(safeDecorArt(art),art);
  for(const kit of Object.keys(ROOM_KITS).filter(k=>k!=='illustrated')){
   const file='room-refined-'+art+'.webp';
   assert.equal(rasterFor(kit,art),'./assets/'+file);
   assert.ok(renderDecorArt(art,'refined-test',kit).includes(file));
  }
 }
 for(const art of ['flower-lavender','flower-daisy','flower-rose','plant-monstera','plant-snake']){
  const html=renderLayeredProp('plant',{art,id:'window-plant'},'rose');
  assert.ok(html.includes('room-refined-'+art+'.webp'),'fixed plant chooser uses refined art: '+art);
 }
});
