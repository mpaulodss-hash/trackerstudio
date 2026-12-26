import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogKey,catalogItemMatches,renderCatalogControls} from '../src/scene/catalog-controls.js';
import {suggestedDecorPlacement} from '../src/scene/placement-suggestions.js';
test('catalog search is accent insensitive; collection pills narrow results safely',()=>{
 const item={label:'Xícara de chá',art:'clean-teacup',category:'Ateliê',kit:'clean'};
 assert.equal(catalogKey(' CHÁ '),'cha');assert.ok(catalogItemMatches(item,{query:'xicara'}));assert.ok(catalogItemMatches(item,{category:'Ateliê',query:'chá'}));assert.equal(catalogItemMatches(item,{category:'Natal'}),false);
 assert.match(renderCatalogControls(['Plantas','<b>'],3),/data-decor-category="&lt;b&gt;"/);
});
test('new shelf decorations prefer an empty place on existing geometry, without moving records',()=>{
 const scene={camera:{x:50},objects:{shelf:{x:14,y:34,scale:1,visible:true},book:{id:'a',type:'notebook',x:14,y:20,visible:true}},customObjects:[{x:8,y:20,visible:true},{x:20,y:20,visible:true}]};
 const prev=JSON.stringify(scene);const p=suggestedDecorPlacement(scene,{anchor:'shelf',scale:1.2},'garden-pothos-trailing');
 assert.equal(p.surface,'shelf');assert.equal(p.scale,1.2);assert.ok(p.x>=8&&p.x<=20);assert.notEqual(p.y,20);assert.equal(JSON.stringify(scene),prev);
});
test('curtain chooses side clear of clock while remaining attached to window',()=>{
 const scene={objects:{window:{x:74,y:34,scale:1},clock:{x:63,y:23,visible:true}},customObjects:[]};
 const p=suggestedDecorPlacement(scene,{anchor:'window'},'atelier-sheer-curtain');
 assert.equal(p.surface,'window');assert.equal(p.x,81);assert.equal(p.y,34);
 scene.objects.clock.x=86;assert.equal(suggestedDecorPlacement(scene,{anchor:'window'},'atelier-sheer-curtain').x,67);
});
test('nearest shelf contact uses rendered height and does not mutate any object',async()=>{
 const {shelfContactPlacement}=await import('../src/scene/placement-suggestions.js');
 const scene={objects:{shelf:{x:14,y:34,scale:1,variant:'classic',visible:true}},customObjects:[]};
 const object={x:14,y:19,rotation:0,scale:.7};const before=JSON.stringify({scene,object});
 const p=shelfContactPlacement(scene,object,{worldHeight:633,worldWidth:1366,width:80,height:90});
 assert.equal(p.surface,'shelf');assert.equal(p.x,14);assert.ok(Math.abs(p.y+(.44*90*.7/633*100)-(34+(.335-.5)*58))<.001);
 assert.equal(JSON.stringify({scene,object}),before);
 assert.equal(shelfContactPlacement(scene,object,{}),null);
 scene.objects.shelf.visible=false;assert.equal(shelfContactPlacement(scene,object,{worldHeight:633,worldWidth:1366,width:80,height:90}),null);
});
