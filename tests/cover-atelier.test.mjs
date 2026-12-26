import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/store.js';
import {renderRoseBook,normalizeCoverDesign,renderCoverControls,coverFromForm} from '../src/ui/notebook-art.js';
import {normalizeCoverLayers,legacyLayers,newCoverLayer,removeEdgeBackground,coverImageChars} from '../src/ui/cover-layers.js';
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v))};};
const image='data:image/png;base64,aGVsbG8=';
test('legacy covers retain artwork, title and material when opening the atelier',()=>{
 const book={title:'Diário',emoji:'✿',cover:'#c9b6a7',coverStyle:'linen'};
 const layers=legacyLayers(book,normalizeCoverDesign({motif:'floral',font:'mono',titleY:53}));
 assert.equal(layers.length,2);assert.equal(layers[0].art,'floral');assert.equal(layers[1].font,'mono');
 assert.match(renderCoverControls(book),/ATELIÊ ROSÉ/);assert.match(renderCoverControls(book),/Criar adesivo/);
});
test('layers normalize transforms, keep ordering and reject unsafe image URIs',()=>{
 const ls=normalizeCoverLayers([{id:'a',kind:'text',x:500,w:40,rotate:-900,opacity:200,text:'<script>'},{id:'b',kind:'image',src:'https://example.test/image.png'},{id:'c',kind:'image',src:image},{id:'a',kind:'symbol'}]);
 assert.deepEqual(ls.map(l=>l.id),['a','c']);assert.equal(ls[0].x,60);assert.equal(ls[0].rotate,-180);assert.equal(ls[0].opacity,100);
 const html=renderRoseBook({title:'x',coverDesign:{layers:ls}});
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.match(html,/data:image\/png/);
});
test('form round-trip and storage preserve ordered independent cover layers and existing pages',()=>{
 const storage=memory();let s=createStore(storage);const before=s.getState().notebooks[0].pages;
 const layers=[newCoverLayer('title',{x:13,rotate:-5}),newCoverLayer('image',{src:image,sticker:true}),newCoverLayer('text',{text:'Minha frase',hidden:true})];
 const patch=coverFromForm(new Map([['coverLayers',JSON.stringify(layers)],['cover','#c9b6a7']]));
 s.updateNotebook('book-diary',{...patch,coverStyle:'velvet'});s=createStore(storage);const b=s.getState().notebooks[0];
 assert.equal(b.coverStyle,'velvet');assert.deepEqual(b.coverDesign.layers,layers);assert.deepEqual(b.pages,before);
 assert.equal(coverImageChars(b.coverDesign),image.length);assert.doesNotMatch(renderRoseBook(b),/Minha frase/);
 assert.match(renderRoseBook(b,true,layers[2].id),/Minha frase/);
});
test('a transparent cutout removes edge-connected background and preserves enclosed matching pixels',()=>{
 const n=5, pixels=new Uint8ClampedArray(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4, dark=x>0&&x<4&&y>0&&y<4&&(x!==2||y!==2);
  pixels.set(dark?[20,20,20,255]:[255,255,255,255],i);
 }
 removeEdgeBackground(pixels,n,n,10);
 assert.equal(pixels[3],0);assert.equal(pixels[(1*n+1)*4+3],255);assert.equal(pixels[(2*n+2)*4+3],255);
});
test('storage failures do not apply a cover change',()=>{
 let s=createStore({getItem:()=>null,setItem(){throw Error('quota');}});
 const before=s.getState().notebooks[0].cover;
 assert.throws(()=>s.updateNotebook('book-diary',{cover:'#001122'}),/Armazenamento/);
 assert.equal(s.getState().notebooks[0].cover,before);
});
