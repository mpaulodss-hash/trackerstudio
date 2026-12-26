
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeBinding,DEFAULT_BINDING,BINDING_TYPES,renderBindingOverlay,renderBindingControls,bindingFromForm,bindingAttributes,bindingStyle} from '../src/ui/book-binding.js';
test('legacy covers and page leaves render identically without new binding choices',()=>{
 assert.deepEqual(normalizeBinding(),DEFAULT_BINDING);
 assert.equal(renderBindingOverlay(undefined,'cover'),'');
 assert.equal(renderBindingOverlay(undefined,'page'),'');
 assert.equal(bindingAttributes(undefined),'');
});
test('all 4 selectable binding constructions have inert visual overlays for pages and cover',()=>{
 for(const type of Object.keys(BINDING_TYPES).filter(k=>k!=='original')){
  const raw={type,metal:'silver',ribbon:'double',finish:'corners'};
  for(const context of ['cover','page']){
   const html=renderBindingOverlay(raw,context);
   assert.match(html,new RegExp('book-binding-spine--'+type));
   assert.match(html,/book-binding-ribbon--first/);assert.match(html,/book-binding-ribbon--second/);
   assert.match(html,/aria-hidden="true"/);assert.doesNotMatch(html,/data-action|<button|<input/);
   if(context==='cover')assert.match(html,/book-binding-finish--corners/);else assert.doesNotMatch(html,/book-binding-finish--corners/);
  }
  assert.match(bindingAttributes(raw),new RegExp('data-book-binding="'+type+'"'));
 }
});
test('ribbon removal, finish-only changes and no new marker on legacy page',()=>{
 const no=renderBindingOverlay({ribbon:'none'},'cover');
 assert.match(no,/book-binding-page-repair/);assert.doesNotMatch(no,/book-binding-ribbon--first/);
 assert.equal(renderBindingOverlay({ribbon:'none'},'page'),'');
 assert.match(renderBindingOverlay({finish:'foil'},'cover'),/book-binding-finish--foil/);
 assert.equal(renderBindingOverlay({finish:'foil'},'page'),'');
});
test('invalid backup/form property values cannot create CSS injection or unexpected types',()=>{
 const raw={type:'__proto__',metal:'constructor',ribbon:'" style="',ribbonColor:'#fff; background:url(x)',ribbonSecond:'url(x)',threadColor:'<script>',finish:'</span>'};
 assert.deepEqual(normalizeBinding(raw),DEFAULT_BINDING);
 assert.doesNotMatch(bindingStyle(raw),/url\(|<|"/);
 assert.equal(bindingAttributes(raw),'');
 const data=new Map([['bindingType','binder'],['bindingMetal','brass'],['bindingRibbon','single'],['bindingRibbonColor','#AABBCC'],['bindingFinish','deboss']]);
 const from=bindingFromForm(data,{threadColor:'#113355'});
 assert.equal(from.type,'binder');assert.equal(from.ribbonColor,'#aabbcc');assert.equal(from.threadColor,'#113355');assert.equal(from.finish,'deboss');
 assert.match(renderBindingControls(from),/name="bindingType"/);
 assert.match(renderBindingControls(from),/name="bindingThreadColor"/);
 assert.match(renderBindingControls(from),/value="binder" selected/);
});
