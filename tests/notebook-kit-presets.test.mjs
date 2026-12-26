import test from 'node:test';
import assert from 'node:assert/strict';
import {NOTEBOOK_KITS,normalizeNotebookKit,createNotebookKitDefaults,createJournalKitDefaults,applyNotebookKitToDraft,applyNotebookKitToForm,renderNotebookKitPicker} from '../src/ui/notebook-kit-presets.js';
import {COVER_MATERIALS,COVER_FONTS,normalizeCoverDesign} from '../src/ui/notebook-art.js';
import {normalizeBinding} from '../src/ui/book-binding.js';
import {normalizeJournalLayout} from '../src/features/journal-editor.js';

test('all six coordinated kits use supported editable materials, fonts, bindings and layers',()=>{
 const ids=['rose','clean','medieval','magic','christmas','illustrated'];assert.deepEqual(Object.keys(NOTEBOOK_KITS),ids);
 for(const id of ids){const p=createNotebookKitDefaults(id);assert.equal(p.styleKit,id);assert.ok(COVER_MATERIALS[p.coverStyle]);assert.ok(COVER_FONTS[p.coverDesign.font]);assert.deepEqual(normalizeBinding(p.coverDesign.binding),p.coverDesign.binding);assert.deepEqual(normalizeCoverDesign(p.coverDesign).layers,p.coverDesign.layers);assert.ok(p.coverDesign.layers.some(l=>l.kind==='title'));assert.equal(createJournalKitDefaults(id).objects.some(o=>o.kind==='grid'),true);}
 assert.equal(new Set(ids.map(id=>createNotebookKitDefaults(id).cover)).size,6);
});
test('journal layouts normalize and do not invent tracker data',()=>{
 for(const id of Object.keys(NOTEBOOK_KITS)){const p=createJournalKitDefaults(id);assert.deepEqual(normalizeJournalLayout(p),p);assert.equal(p.backdrop,null);assert.ok(p.objects.every(o=>['title','grid','legend','sticker'].includes(o.kind)));}
 assert.equal(createJournalKitDefaults('clean').paper,'blank');assert.equal(createJournalKitDefaults('medieval').paper,'ruled');
});
test('each call creates independent mutable editor data, invalid kit safe',()=>{
 const first=createNotebookKitDefaults('rose'),next=createNotebookKitDefaults('rose');first.coverDesign.layers[0].x=1;assert.notEqual(first.coverDesign.layers[0].x,next.coverDesign.layers[0].x);assert.equal(normalizeNotebookKit('__proto__',null),null);assert.equal(createNotebookKitDefaults('__proto__').styleKit,'rose');
 const j=createJournalKitDefaults('magic');j.objects[0].font='mono';assert.notEqual(j.objects[0].font,createJournalKitDefaults('magic').objects[0].font);
});
test('explicit material application leaves all existing user fields, layers and pages intact',()=>{
 const original={id:'a',title:'Minha vida',cover:'#ff0000',coverStyle:'plain',emoji:'♡',pages:[{id:'entry',entries:{body:'preservar'}}],coverDesign:{font:'mono',ink:'#111111',layers:[{id:'user',kind:'text',text:'não apagar'}]}};
 const snapshot=structuredClone(original),updated=applyNotebookKitToDraft(original,'medieval');assert.deepEqual(original,snapshot);assert.equal(updated.coverStyle,'leather');assert.deepEqual(updated.pages,original.pages);assert.deepEqual(updated.coverDesign.layers,original.coverDesign.layers);assert.equal(updated.coverDesign.font,'mono');assert.equal(updated.emoji,'♡');
});
test('form changes only draft materials and binding; layers untouched unless separate explicit option',()=>{
 const f={elements:Object.fromEntries(['styleKit','notebookKitChoice','coverStyle','coverCustomEnabled','coverCustom','bindingType','bindingMetal','bindingRibbon','bindingRibbonColor','bindingRibbonSecond','bindingFinish','bindingThreadColor','coverLayers','title'].map(name=>[name,{value:'old',checked:false}]))};
 assert.equal(applyNotebookKitToForm(f,'magic'),true);assert.equal(f.elements.coverStyle.value,'velvet');assert.equal(f.elements.coverCustomEnabled.checked,true);assert.equal(f.elements.coverLayers.value,'old');assert.equal(f.elements.title.value,'old');
 assert.equal(applyNotebookKitToForm(f,'unknown'),false);assert.equal(f.elements.styleKit.value,'magic');
 assert.equal(applyNotebookKitToForm(f,'clean',{replaceLayers:true}),true);assert.ok(Array.isArray(JSON.parse(f.elements.coverLayers.value)));
 assert.match(renderNotebookKitPicker('medieval'),/data-cover-command="apply-kit"/);assert.match(renderNotebookKitPicker('medieval'),/value="medieval" selected/);assert.match(renderNotebookKitPicker(null),/name="styleKit" value=""/);
});
