import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, STORAGE_KEY } from '../src/core/store.js';
import { normalizeJournalLayout, normalizeJournalObject, defaultJournalLayout, normalizePageSymbol, createJournalEditor, renderJournalGrid, renderJournalPage, renderPageSymbol, ensureLegendItems, cellFill } from '../src/features/journal-editor.js';
import { createTrackerDefinition } from '../src/features/tracker-engine.js';

const bookId='book-habits', pageId='page-habits-1', date='2026-01-02';
const img='data:image/png;base64,iVBORw0KGgo=';
const memoryStorage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),data};};
const getPage=s=>s.getState().notebooks.find(b=>b.id===bookId).pages.find(p=>p.id===pageId);

test('journal defaults emulate a portrait paper tracker: editable title, left grid, right legends',()=>{
  const l=defaultJournalLayout(),g=l.objects.find(o=>o.id==='grid'),key=l.objects.find(o=>o.id==='legend');
  assert.equal(l.paper,'dots');assert.equal(l.showSymbols,false);assert.ok(g.x+g.w<key.x);
  assert.ok(Math.abs((g.w*7/13)/(g.h*10/32)-1)<.06);
  assert.equal(l.objects.find(o=>o.id==='title').font,'lettering');
});
test('journal layout normalizes unsafe HTML, invalid data URLs, dimensions and duplicate core objects',()=>{
  const l=normalizeJournalLayout({paper:'<script>',background:'red',fill:'bad',objects:[
    {id:'title',kind:'title',x:500,y:-30,w:400,h:20,font:'bogus',color:'bad'},
    {id:'a',kind:'image',src:'https://example.com/tracking.png'},
    {id:'b',kind:'image',src:'data:image/svg+xml;base64,PHN2Zz4='},
    {id:'title',kind:'grid',w:40,h:60,x:5,y:12},
    {id:'x',kind:'text',text:'<img onerror=alert(1)>',x:1,y:1,w:20,h:5}
  ]});
  assert.equal(l.paper,'dots');assert.equal(l.fill,'split');assert.equal(l.objects.filter(o=>o.kind==='image').length,0);
  assert.equal(l.objects.filter(o=>o.id==='title').length,1);
  assert.equal(l.objects.find(o=>o.id==='title').x,0);assert.equal(l.objects.find(o=>o.id==='title').y,0);
  assert.ok(l.objects.some(o=>o.id==='legend'));
  assert.match(renderJournalPage({title:'<script>',id:'page',type:'tracker',journal:l}),/&lt;script&gt;/);
});
test('calendar has valid dates only, whole-pixel colors and edit mode does not register days',()=>{
  const p={id:'x',title:'Meu ano',tracker:createTrackerDefinition({year:2024}),trackerEntries:{'2024-02-29':{legendIds:['done','rest'],note:'teste'}}};
  const l=defaultJournalLayout(),html=renderJournalGrid(p,l,false);
  assert.equal((html.match(/data-date=/g)||[]).length,366);
  assert.match(html,/data-date="2024-02-29" style="--pixel:linear-gradient/);
  assert.doesNotMatch(html,/data-date="2024-02-30"/);
  assert.doesNotMatch(renderJournalGrid(p,l,true),/data-action="edit-tracker-entry"/);
  assert.equal(cellFill(['#123456'],'gradient'),'#123456');
  assert.match(cellFill(['#123456','#abcdef'],'stripes'),/^repeating-linear-gradient/);
  assert.match(cellFill(['#123456','#abcdef'],'gradient'),/^linear-gradient/);
  assert.equal(cellFill(['red'],'single'),'transparent');
});
test('all visual changes persist without overwriting tracker data and other notebooks or pages',()=>{
  const storage=memoryStorage();let s=createStore(storage);
  s.setTrackerEntry(bookId,pageId,date,{legendIds:['done','rest'],value:'7',note:'preservar'});
  const original=getPage(s).trackerEntries;
  const layout=normalizeJournalLayout(getPage(s).journal);
  layout.paper='grid';layout.background='#ffeedd';layout.fill='stripes';
  layout.objects.find(o=>o.id==='grid').x=12;
  layout.objects.push(normalizeJournalObject({kind:'image',id:'picture',src:img,x:50,y:60,w:30,h:20}));
  s.updateTrackerLayout(bookId,pageId,layout,{title:'Meu ano criativo',symbol:'☾'});
  s=createStore(storage);
  const p=getPage(s);assert.equal(p.title,'Meu ano criativo');assert.equal(p.symbol,'☾');
  assert.equal(p.journal.paper,'grid');assert.equal(p.journal.objects.find(o=>o.id==='picture').src,img);
  assert.deepEqual(p.trackerEntries,original);
  const other=s.getState().notebooks.find(b=>b.id===bookId).pages[1];
  assert.equal(other.symbol,undefined);assert.equal(other.journal.paper,'dots');
  const restored=createStore(memoryStorage());restored.importJSON(s.exportJSON());
  assert.deepEqual(getPage(restored).journal,p.journal);
});
test('page editor does not pretend to save when storage rejects new layout',()=>{
  const m=memoryStorage(),s=createStore(m);
  s.setTrackerEntry(bookId,pageId,date,{note:'safe'});
  const old=getPage(s);m.setItem=()=>{throw new Error('quota')};
  const l=normalizeJournalLayout(old.journal);l.paper='ruled';
  assert.throws(()=>s.updateTrackerLayout(bookId,pageId,l,{title:'new'}),/Armazenamento/);
  assert.equal(getPage(s).title,old.title);assert.deepEqual(getPage(s).trackerEntries,old.trackerEntries);
  assert.equal(getPage(s).journal.paper,old.journal.paper);
});
test('user-selected symbol is set independently and validated on new pages',()=>{
  const s=createStore(memoryStorage());
  const p=s.addPage(bookId,{title:'Moon',type:'tracker',symbol:'☾'});
  assert.equal(s.getState().notebooks.find(b=>b.id===bookId).pages.find(i=>i.id===p.id).symbol,'☾');
  assert.equal(normalizePageSymbol('<script>'),'');
  assert.match(renderPageSymbol(p,'target'),/☾/);
  assert.doesNotMatch(renderPageSymbol(p,'target'),/<circle/);
});
test('individual legends can move separately and new tracker options get new editable objects',()=>{
  const storage=memoryStorage(),s=createStore(storage);
  const p=getPage(s),l=normalizeJournalLayout(p.journal);l.legendMode='individual';
  const separated=ensureLegendItems(l,p);
  assert.equal(separated.objects.filter(o=>o.kind==='legend-item').length,p.tracker.legends.length);
  separated.objects.find(o=>o.legendId==='done').x=8;
  s.updateTrackerLayout(bookId,pageId,separated);
  s.updateTrackerDefinition(bookId,pageId,{...p.tracker,legends:[...p.tracker.legends,{id:'new',label:'Novo',emoji:'♡',color:'#abc123'}]});
  const updated=getPage(s),effective=ensureLegendItems(normalizeJournalLayout(updated.journal),updated);
  assert.equal(effective.objects.find(o=>o.legendId==='done').x,8);
  assert.ok(effective.objects.some(o=>o.legendId==='new'));
  const html=renderJournalPage(updated,{editing:true});
  assert.match(html,/data-journal-id="key-new"/);
  assert.doesNotMatch(html,/data-journal-id="legend"/);
});
test('editor interactions persist style, title, move and undo / redo; tracker data unaffected',async()=>{
  const s=createStore(memoryStorage());const handlers={};const app={addEventListener:(key,fn)=>{handlers[key]=fn;}};
  const view={notebookId:bookId,pageId,journal:null};
  const getBook=id=>s.getState().notebooks.find(b=>b.id===id),getP=(b,id)=>b?.pages.find(p=>p.id===id);
  const action=createJournalEditor(app,{getNotebook:getBook,getPage:getP,store:s,view,render(){},showToast:v=>{throw new Error(v);}});
  const act=name=>action({dataset:{action:name}});
  const change=async(key,value)=>handlers.change({target:{dataset:{journalField:key},value}});
  s.setTrackerEntry(bookId,pageId,date,{legendIds:['done'],note:'original'});
  act('journal-toggle');assert.equal(view.journal.editing,true);
  await change('text','Título novo');assert.equal(getPage(s).title,'Título novo');
  await change('layer','grid');await change('x','12');assert.equal(getPage(s).journal.objects.find(o=>o.id==='grid').x,12);
  act('journal-undo');assert.equal(getPage(s).journal.objects.find(o=>o.id==='grid').x,5);
  act('journal-redo');assert.equal(getPage(s).journal.objects.find(o=>o.id==='grid').x,12);
  act('journal-new-text');const id=view.journal.selected;assert.ok(getPage(s).journal.objects.some(o=>o.id===id));
  await change('text','Minha frase');assert.equal(getPage(s).journal.objects.find(o=>o.id===id).text,'Minha frase');
  act('journal-duplicate');assert.equal(getPage(s).journal.objects.filter(o=>o.text==='Minha frase').length,2);
  act('journal-delete');assert.equal(getPage(s).journal.objects.filter(o=>o.text==='Minha frase').length,1);
  assert.equal(getPage(s).trackerEntries[date].note,'original');
});
test('first page renders when editor has not yet been opened',()=>{
  const p=getPage(createStore(memoryStorage()));
  assert.match(renderJournalPage(p,null),/Personalizar página/);
  assert.match(renderJournalPage(p,{editing:true,selected:'title'}),/Lettering à mão/);
});
