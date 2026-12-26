import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStore, createDefaultState, normalizeState } from '../src/core/store.js';
import { normalizeCoverDesign, renderRoseBook, coverFromForm } from '../src/ui/notebook-art.js';
import { renderScene } from '../src/scene/scene-view.js';
import { renderJournalPage, defaultJournalLayout } from '../src/features/journal-editor.js';

const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v))};};
test('rose assets are valid local WebP artwork including the isolated SVG-wrapped assets',()=>{
  const room=fs.readFileSync(new URL('../public/assets/rose-room.webp',import.meta.url));
  assert.equal(room.subarray(0,4).toString(),'RIFF');assert.equal(room.subarray(8,12).toString(),'WEBP');
  for(const name of ['rose-notebook.svg','rose-bow.svg','rose-floral.svg']){
    const file=fs.readFileSync(new URL('../public/assets/'+name,import.meta.url),'utf8');
    assert.match(file,/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    const payload=file.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)"/)[1];
    const buffer=Buffer.from(payload,'base64');
    assert.equal(buffer.subarray(0,4).toString(),'RIFF');
    assert.equal(buffer.subarray(8,12).toString(),'WEBP');
    assert.ok(buffer.length<250000);
  }
});
test('cover design is editable, bounded and safe',()=>{
  const invalid=normalizeCoverDesign({font:'<script>',ink:'red',motif:'bad',motifX:200,motifY:-20,titleSize:200});
  assert.equal(invalid.font,'lettering');assert.equal(invalid.ink,'#4e3736');assert.equal(invalid.motif,'icon');
  assert.equal(invalid.motifX,64);assert.equal(invalid.motifY,19);assert.equal(invalid.titleSize,14);
  const form=new Map([['coverCustomEnabled','yes'],['coverCustom','#ad7b8d'],['coverFont','classic'],['coverInk','#ffffff'],['coverMotif','bow'],['coverMotifX','35'],['coverTitleSize','10']]);
  const {cover,coverDesign}=coverFromForm(form);
  const html=renderRoseBook({title:'<Meu caderno>',emoji:'✿',cover,coverDesign,coverStyle:'linen'});
  assert.equal(cover,'#ad7b8d');assert.equal(coverDesign.motif,'bow');
  assert.match(html,/rose-notebook\.svg/);assert.match(html,/rose-bow\.svg/);assert.match(html,/--cover-paint:#ad7b8d/);
  assert.match(html,/font-classic/);assert.match(html,/&lt;Meu caderno&gt;/);
});
test('rose cover design and theme persist without touching any tracker record',()=>{
  const storage=memory();let s=createStore(storage);
  s.setTrackerEntry('book-habits','page-habits-1','2026-01-01',{legendIds:['done'],note:'original'});
  const before=s.getState().notebooks.find(b=>b.id==='book-habits').pages[0].trackerEntries;
  s.updateNotebook('book-habits',{cover:'#f4c2d3',coverDesign:{ink:'#654321',font:'mono',motif:'floral',motifX:41,titleY:57}});
  s.updateScene({theme:'rose',customObjects:[{id:'rose1',type:'custom',art:'rose-bow',label:'Laço Rosé',emoji:'🎀',x:70,y:72,visible:true}]});
  s=createStore(storage);const b=s.getState().notebooks.find(b=>b.id==='book-habits');
  assert.equal(b.cover,'#f4c2d3');assert.equal(b.coverDesign.motif,'floral');assert.equal(b.coverDesign.titleY,57);
  assert.equal(s.getState().scene.theme,'rose');assert.equal(s.getState().scene.customObjects[0].art,'rose-bow');
  assert.deepEqual(b.pages[0].trackerEntries,before);
});
test('legacy scene defaults move onto wooden desk, custom locations persist',()=>{
  const legacy=createDefaultState();delete legacy.scene.theme;
  legacy.scene.objects.diary.y=58;
  legacy.scene.objects.habits.y=61;legacy.scene.objects.habits.x=40;
  const s=normalizeState(legacy);
  assert.equal(s.scene.theme,'rose');assert.equal(s.scene.objects.diary.y,76);
  assert.equal(s.scene.objects.habits.y,61);assert.equal(s.scene.objects.habits.x,40);
  const view={decorate:false};const scene=renderScene(s,view,id=>s.notebooks.find(b=>b.id===id));
  assert.match(scene,/scene-theme-rose/);assert.match(scene,/rose-room\.webp/);assert.match(scene,/rose-book-shell/);
  assert.equal((scene.match(/class="scene-object notebook-object/g)||[]).length,4);
  assert.equal((scene.match(/class="scene-object scene-hotspot/g)||[]).length,5);
  s.scene.theme='classic';
  const classic=renderScene(s,view,id=>s.notebooks.find(b=>b.id===id));
  assert.match(classic,/scene-theme-classic/);assert.doesNotMatch(classic,/rose-book-shell/);
});
test('rose floral sticker is an independent editable page object, not baked artwork',()=>{
 const l=defaultJournalLayout();const html=renderJournalPage({id:'page',title:'Minha folha',type:'tracker',journal:l},{editing:true,selected:'botanical-first'});
 assert.match(html,/data-journal-id="botanical-first"/);assert.match(html,/rose-floral\.svg/);
 assert.match(html,/Flores bordadas Rosé/);
});
