import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSET_MAX_CHARS, ASSET_IMAGE_BUDGET, ASSET_ITEM_LIMIT, normalizeAssetTags, normalizeAssets, assetImageChars, searchAssets, putAsset, removeAsset, prepareAssetImage, renderAssets, renderAssetPicker } from '../src/features/life-assets.js';

const SRC='data:image/webp;base64,AAAA';
const ITEM={id:'rose-1',name:'Minha flor',tags:['Botânica','Aquarela'],kind:'sticker',src:SRC,ratio:1.2};
const NOW=new Date('2026-12-26T04:20:00Z');

test('normalizes asset names, tags, type and ratio without remote image sources',()=>{
  const result=normalizeAssets({items:[
    ITEM,{...ITEM,id:'rose-1',name:'duplicado'},{...ITEM,id:'bad',src:'https://example.test/picture.png'},
    {...ITEM,id:'svg',src:'data:image/svg+xml;base64,AAAA'},{...ITEM,id:'large',src:'data:image/png;base64,'+'A'.repeat(ASSET_MAX_CHARS+4)},
    {...ITEM,id:'second',name:'  Foto  ',tags:'Flôr, flor,  verão  ',kind:'other',ratio:900}
  ]});
  assert.deepEqual(result.items.map(a=>a.id),['rose-1','second']);
  assert.equal(result.items[1].name,'Foto');
  assert.deepEqual(result.items[1].tags,['Flôr','verão']);
  assert.equal(result.items[1].kind,'image');
  assert.equal(result.items[1].ratio,50);
  assert.equal(assetImageChars(result),SRC.length*2);
  assert.deepEqual(normalizeAssets(null),{items:[]});
});
test('search is accent insensitive, combines names/tags and filters the actual asset kind',()=>{
  const section={items:[ITEM,{...ITEM,id:'photo',name:'Praia',tags:['Verão'],kind:'image'}]};
  assert.deepEqual(searchAssets(section,'minha botanica').map(a=>a.id),['rose-1']);
  assert.deepEqual(searchAssets(section,'verao','image').map(a=>a.id),['photo']);
  assert.deepEqual(searchAssets(section,'verao','sticker'),[]);
  assert.deepEqual(normalizeAssetTags('a, a, Á, b, , c'),['a','b','c']);
});
test('CRUD adds an independent asset, updates metadata without replacing another item and preserves timestamps',()=>{
  const original=putAsset({items:[]},ITEM,NOW);
  assert.equal(original.items[0].id,'rose-1');
  const next=putAsset(original,{...ITEM,id:'rose-2',kind:'image',name:'Foto'},NOW);
  const later=new Date('2026-12-27T04:20:00Z');
  const edited=putAsset(next,{...ITEM,name:'Flor nova',tags:'tag'},later);
  assert.deepEqual(edited.items.map(a=>a.id),['rose-2','rose-1']);
  assert.equal(edited.items[1].name,'Flor nova');
  assert.equal(edited.items[1].createdAt,NOW.toISOString());
  assert.equal(edited.items[1].updatedAt,later.toISOString());
  assert.equal(edited.items[1].src,SRC);
  assert.deepEqual(removeAsset(edited,'rose-1').items.map(a=>a.id),['rose-2']);
  assert.equal(edited.items.length,2);
});
test('strict writes preserve all existing assets on budget or invalid input error',()=>{
  let state={items:[]};
  const big='data:image/webp;base64,'+'A'.repeat(140000);
  const max=Math.floor(ASSET_IMAGE_BUDGET/big.length);
  for(let i=0;i<max;i++)state=putAsset(state,{...ITEM,id:'item-'+i,src:big},NOW);
  assert.ok(assetImageChars(state)<ASSET_IMAGE_BUDGET);
  assert.throws(()=>putAsset(state,{...ITEM,id:'seventh',src:big},NOW),/cheia/);
  assert.equal(state.items.length,max);
  assert.throws(()=>putAsset(state,{...ITEM,id:'rose-1',src:'https://example.com/a'},NOW),/imagem/);
  assert.throws(()=>putAsset(state,{...ITEM,name:'  '},NOW),/nome/);
});
test('backup normalization enforces both item count and global character budget',()=>{
  const many=Array.from({length:ASSET_ITEM_LIMIT+20},(_,i)=>({...ITEM,id:'small-'+i}));
  assert.equal(normalizeAssets({items:many}).items.length,ASSET_ITEM_LIMIT);
  const big='data:image/webp;base64,'+'A'.repeat(140000);
  const oversized=Array.from({length:20},(_,i)=>({...ITEM,id:'big-'+i,src:big}));
  const clean=normalizeAssets({items:oversized});
  assert.ok(assetImageChars(clean)<=ASSET_IMAGE_BUDGET);
  assert.equal(clean.items.length,Math.floor(ASSET_IMAGE_BUDGET/big.length));
});
test('gallery and shared picker provide escaped titles, exact id and editor-specific callback mode',()=>{
  const section={items:[{...ITEM,name:'Flor <bonita>',tags:['<tag>']}]};
  const html=renderAssets(section);
  assert.match(html,/Flor &lt;bonita&gt;/);
  assert.match(html,/&lt;tag&gt;/);
  assert.match(html,/data-asset-action="derive"|data-asset-action="edit"/);
  assert.match(html,/copias|cópias/);
  assert.doesNotMatch(html,/<bonita>|<tag>/);
  const cover=renderAssetPicker(section,'cover'),journal=renderAssetPicker(section,'journal');
  assert.match(cover,/data-asset-pick="rose-1" data-asset-picker-mode="cover"/);
  assert.match(journal,/data-asset-pick="rose-1" data-asset-picker-mode="journal"/);
  assert.match(renderAssetPicker(null,'javascript:bad'),/data-asset-picker="journal"/);
});
test('prepareAssetImage rejects external data URLs without attempting to fetch network images',async()=>{
  await assert.rejects(()=>prepareAssetImage('https://example.org/remote.png'),/Imagem não suportada/);
});