import test from 'node:test';
import assert from 'node:assert/strict';
import {clampPanelRect,defaultPanelRect,expandedPanelRect,adjustPanelRect,normalizePanelPreferences,normalizePanelViewport,isMobilePanelViewport,FLOATING_PANEL_STORAGE_KEY} from '../src/ui/floating-panel.js';
const kinds=['drawer','side','organizer','modal','cover','photo','object','tracker','backup','onboarding','journal'];
const viewports=[{width:1366,height:633},{width:390,height:844},{width:320,height:480},{width:390,height:290},{width:844,height:390},{x:19,y:90,width:352,height:250},{width:50,height:42}];
function inBounds(r,v){
 const viewport=normalizePanelViewport(v);
 assert.ok(r.width>0&&r.height>0&&r.x>=viewport.x&&r.y>=viewport.y,JSON.stringify({r,viewport}));
 assert.ok(r.x+r.width<=viewport.x+viewport.width&&r.y+r.height<=viewport.y+viewport.height,JSON.stringify({r,viewport}));
}
test('all menus, dialogs, drawer and journal editor start fully within varied real and keyboard-short viewports',()=>{
 for(const kind of kinds)for(const viewport of viewports){
   inBounds(defaultPanelRect(kind,viewport,5000),viewport);
   inBounds(defaultPanelRect(kind,viewport,100),viewport);
   const expanded=expandedPanelRect(viewport,kind);inBounds(expanded,viewport);
   assert.ok(expanded.width>=defaultPanelRect(kind,viewport,200).width);
   assert.ok(expanded.height>=defaultPanelRect(kind,viewport,200).height);
 }
 const phone={width:390,height:844},sheet=defaultPanelRect('drawer',phone,4000);
 assert.ok(sheet.y>phone.height*.25,'compact room drawer leaves scene visible');
 assert.ok(phone.height-(sheet.y+sheet.height)>=60,'compact phone drawer keeps camera dock accessible');
 assert.equal(isMobilePanelViewport(phone),true);
 assert.equal(isMobilePanelViewport({width:1366,height:633}),false);
});
test('dragging/moving/resizing and restoring old layouts cannot leave any edge clipped',()=>{
 for(const kind of kinds)for(const viewport of viewports){
   const start=defaultPanelRect(kind,viewport,700);
   for(const delta of [{x:10000,y:10000},{x:-10000,y:-10000},{x:250,y:-150},{x:-100,y:110}]){
    for(const mode of ['move','resize'])inBounds(adjustPanelRect(start,delta,mode,viewport,kind),viewport);
   }
   inBounds(clampPanelRect({x:-23242,y:5000,width:8000,height:9000},viewport,kind),viewport);
 }
 const laptop={width:1366,height:633},start=defaultPanelRect('drawer',laptop,999);
 const moved=adjustPanelRect(start,{x:-150,y:-30},'move',laptop,'drawer');
 assert.ok(moved.x<start.x);assert.ok(moved.y<start.y);
 const enlarged=adjustPanelRect(moved,{x:100,y:-60},'resize',laptop,'drawer');
 assert.ok(enlarged.width>moved.width);assert.ok(enlarged.height<moved.height);
 assert.equal(enlarged.width-moved.width,100);
});
test('only fixed panel type geometry and expansion flags persist, corrupt values are ignored safely',()=>{
 assert.equal(FLOATING_PANEL_STORAGE_KEY,'tracker-studio:panel-layout:v1');
 assert.deepEqual(normalizePanelPreferences({version:10,panels:{}}),{version:1,panels:{}});
 const raw={version:1,panels:{
   drawer:{desktop:{rect:{x:131.4,y:80,width:405,height:412,notebookTitle:'private'},expanded:false,notes:'private'},mobile:{expanded:true,records:[1,2]}},
   cover:{desktop:{rect:{x:NaN,y:40,width:12,height:100},expanded:'yes'}},
   journal:{desktop:{docked:true,expanded:false}},
   unexpected:{desktop:{expanded:true,secret:'no'}},
 }};
 const prefs=normalizePanelPreferences(raw);
 assert.deepEqual(prefs,{version:1,panels:{drawer:{desktop:{rect:{x:131,y:80,width:405,height:412},expanded:false},mobile:{expanded:true}},journal:{desktop:{expanded:false,docked:true}}}});
 assert.ok(!JSON.stringify(prefs).includes('private'));assert.ok(!JSON.stringify(prefs).includes('secret'));
 assert.deepEqual(normalizePanelPreferences(null),{version:1,panels:{}});
});

test('catalog and footer stylesheet prevents intrinsic track overflow and overlaying form content',async()=>{
 const {readFileSync}=await import('node:fs');
 const css=readFileSync(new URL('../src/floating-panel.css',import.meta.url),'utf8');
 assert.match(css,/\.modal-actions\{\s*position:static;/,'modal footer participates in scroll flow');
 assert.match(css,/\.theme-onboarding-footer\{position:static/,'onboarding footer participates in scroll flow');
 assert.match(css,/\.room-asset-picker\{\s*display:grid;grid-template-columns:minmax\(0,1fr\)/,'catalog track can shrink');
 assert.match(css,/\.decor-category-list\{\s*display:flex;flex-wrap:wrap;overflow:visible/,'category chips wrap rather than clipping');
 assert.match(css,/\.room-create-options\{\s*display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/,'all three sections retain equal shrinkable tracks');
 assert.match(css,/@container \(max-width:520px\)/,'narrow resizable panels have compact responsive tab layout');
});
