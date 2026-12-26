import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRoomKit,rasterFor,renderRoomRaster,renderRoomKitPicker,roomKitPatch} from '../src/scene/room-kits.js';
import {renderLayeredRoom,renderLayeredProp,renderDecorArt} from '../src/scene/rose-layered-art.js';
test('kit selection is validated and only changes appearance',()=>{
 assert.equal(normalizeRoomKit('bad'),'rose');assert.equal(normalizeRoomKit('magic'),'magic');
 assert.deepEqual(roomKitPatch('medieval'),{kit:'medieval'});assert.equal(roomKitPatch('invalid'),null);
});
test('manifest accepts only local whitelisted art and fallback survives',()=>{
 const known={rose:{base:'room-pictorial-base.webp',shelf:'https://untrusted/image.webp',script:'room-evil.webp'}};
 assert.equal(rasterFor('rose','base',known),'./assets/room-pictorial-base.webp');assert.equal(rasterFor('rose','shelf',known),'');assert.equal(rasterFor('rose','script',known),'');
 assert.equal(renderRoomRaster('rose','shelf','<svg>fallback</svg>',known),'<svg>fallback</svg>');
 const markup=renderRoomRaster('rose','base','<svg>fallback</svg>',known);assert.match(markup,/data-room-raster="base"/);assert.match(markup,/room-pictorial-fallback/);
});
test('room and fixtures preserve independent fallback and picker controls',()=>{
 assert.match(renderLayeredRoom('medieval'),/layered-room-shell/);assert.match(renderLayeredRoom('magic'),/viewBox="0 0 1500 720"/);
 assert.match(renderLayeredProp('shelf',{id:'shelf'},'clean'),/viewBox="0 0 280 340"/);assert.match(renderLayeredProp('clock',{id:'clock'},'rose'),/room-pictorial-clock-hands/);assert.doesNotMatch(renderLayeredRoom('illustrated'),/room-pictorial-image/);
 assert.match(renderDecorArt('plant-pothos','p1','rose'),/ambient-foliage/);
 assert.match(renderRoomKitPicker('magic'),/data-kit="magic" aria-pressed="true"/);
});

test('all classic decorations retain their original identifiers, upgrading pixels only in photographic kits',()=>{
 const ids=['plant-monstera','plant-snake','flower-daisy','flower-lavender','flower-rose','book-upright','vase-ceramic','photo-frame'];
 for(const kit of ['rose','clean','medieval','magic','christmas'])for(const id of ids)assert.equal(rasterFor(kit,id),'./assets/room-refined-'+id+'.webp');
 for(const id of ids)assert.equal(rasterFor('illustrated',id),'');
});
