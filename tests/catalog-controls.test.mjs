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
