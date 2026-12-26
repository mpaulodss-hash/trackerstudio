import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, STORAGE_KEY } from '../src/core/store.js';
import { normalizeJournalLayout, normalizeJournalObject, defaultJournalLayout, normalizePageSymbol, createJournalEditor, renderJournalGrid, renderJournalPage, renderPageSymbol, ensureLegendItems, cellFill, composeCell, renderLegendMark, gridMetrics, resizeGrid, normalizeBackdrop, layoutImageChars, fittedSheetWidth } from '../src/features/journal-editor.js';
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
  act('journal-undo');assert.equal(getPage(s).journal.objects.find(o=>o.id==='grid').x,defaultJournalLayout().objects.find(o=>o.id==='grid').x);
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


test('a color mark fills the pixel independently of an emoji-only overlay',()=>{
  const l=defaultJournalLayout();
  const d=createTrackerDefinition({year:2026,legends:[
    {id:'sleep',label:'Sono 6–8h',emoji:'☾',color:'#a9c4ed',display:'color'},
    {id:'dream',label:'Sonho bom',emoji:'♥',color:'#ff0000',display:'emoji',symbolColor:'#8035a5'},
    {id:'exercise',label:'Treino',emoji:'✓',color:'#c1d6a5',display:'both',symbolColor:'#3b5121'}
  ]});
  const entry={legendIds:['sleep','dream']};
  const both=composeCell(entry,d.legends,l);
  assert.equal(both.fill,'#a9c4ed');assert.deepEqual(both.colors,['#a9c4ed']);
  assert.deepEqual(both.symbols.map(m=>m.id),['dream']);assert.equal(both.symbols[0].symbolColor,'#8035a5');
  assert.equal(composeCell({legendIds:['dream']},d.legends,l).fill,'transparent');
  assert.equal(composeCell({legendIds:['sleep']},d.legends,l).symbols.length,0);
  assert.equal(composeCell({legendIds:['sleep','dream','exercise']},d.legends,l).symbols.length,2);
  assert.match(composeCell({legendIds:['sleep','dream','exercise']},d.legends,l).fill,/linear-gradient/);
  const html=renderJournalGrid({tracker:d,trackerEntries:{'2026-01-02':entry}},l,false);
  const pixel=html.match(/data-date="2026-01-02".*?<\/button>/)[0];
  assert.match(pixel,/--pixel:#a9c4ed/);assert.match(pixel,/data-journal-tint="#8035a5"/);assert.match(pixel,/>♥<\/span>/);
  assert.doesNotMatch(pixel,/--pixel:#ff0000/);
  assert.match(renderLegendMark(d.legends[1]),/--mark-bg:transparent/);
});
test('legend presentation is migrated safely and persists after edits, archive, reload and backup',()=>{
  const storage=memoryStorage();let s=createStore(storage),p=getPage(s);
  assert.equal(p.tracker.legends[0].display,'color');
  const d={...p.tracker,legends:[...p.tracker.legends,{id:'dream',label:'Sonho',emoji:'🌙',color:'#ecb3c1',display:'emoji',symbolColor:'#663399',tintSymbol:false}]};
  s.updateTrackerDefinition(bookId,pageId,d);s.setTrackerEntry(bookId,pageId,date,{legendIds:['done','dream']});
  s=createStore(storage);p=getPage(s);
  assert.equal(p.tracker.legends.find(l=>l.id==='dream').display,'emoji');assert.equal(p.tracker.legends.find(l=>l.id==='dream').tintSymbol,false);
  s.updateTrackerDefinition(bookId,pageId,{...p.tracker,legends:p.tracker.legends.filter(l=>l.id!=='dream')});
  s=createStore(storage);p=getPage(s);
  const archived=p.tracker.archivedLegends.find(l=>l.id==='dream');
  assert.equal(archived.display,'emoji');assert.equal(archived.symbolColor,'#663399');assert.equal(archived.tintSymbol,false);
  assert.deepEqual(p.trackerEntries[date].legendIds,['done','dream']);
  const other=createStore(memoryStorage());other.importJSON(s.exportJSON());assert.equal(getPage(other).tracker.archivedLegends.find(l=>l.id==='dream').display,'emoji');
});



test('grid column width, row height and both spacings are adjustable independently',()=>{
  const original=defaultJournalLayout().objects.find(o=>o.id==='grid');
  const before=gridMetrics(original);
  const widened=resizeGrid(original,{colWidth:42});
  const wide=gridMetrics(widened);
  assert.ok(Math.abs(wide.colWidth-42)<.01);
  assert.ok(Math.abs(wide.rowHeight-before.rowHeight)<.01);
  const tall=resizeGrid(widened,{rowHeight:38});
  const spaced=resizeGrid(tall,{gapX:3,gapY:2});
  const m=gridMetrics(spaced);
  assert.ok(Math.abs(m.colWidth-42)<.01);
  assert.ok(Math.abs(m.rowHeight-38)<.01);
  assert.equal(m.gapX,3);assert.equal(m.gapY,2);
  assert.ok(spaced.x+spaced.w<=100.0001&&spaced.y+spaced.h<=100.0001);
  const huge=resizeGrid(spaced,{colWidth:999,rowHeight:999,gapX:99,gapY:99});
  assert.ok(huge.w<=100&&huge.h<=100);
  assert.ok(gridMetrics(huge).colWidth>=12&&gridMetrics(huge).rowHeight>=12);
});
test('month initials appear in both views, accessible full month names remain, focus mode keeps registration',()=>{
  const p={id:'p',title:'Meu ano',tracker:createTrackerDefinition({year:2026}),journal:defaultJournalLayout(),trackerEntries:{'2026-01-02':{legendIds:['done'],note:'preservar'}}};
  const html=renderJournalGrid(p,p.journal,false);
  const initials=[...html.matchAll(/class="journal-grid-head" title="[^"]+">([^<]+)<\/div>/g)].map(m=>m[1]).join('');
  assert.equal(initials,'JFMAMJJASOND');
  assert.match(html,/title="Fevereiro">F<\/div>/);
  assert.match(html,/2 de Janeiro de 2026: Concluído/);
  const focus=renderJournalPage(p,{focusGrid:true,editing:false});
  assert.match(focus,/journal-grid-expanded/);
  assert.match(focus,/data-date="2026-01-02"/);
  assert.match(focus,/Voltar à folha/);
  assert.doesNotMatch(focus,/data-journal-id="grid"/);
  const paper=renderJournalPage(p,{focusGrid:false,editing:false});
  assert.match(paper,/is-zoomed/);assert.match(paper,/Marcar dias · ampliado/);
  assert.match(paper,/Ajustar tabela/);
  assert.match(renderJournalPage(p,{editing:true,selected:'grid',zoom:false}),/Largura das colunas \(px\)/);
});
test('grid inspector controls persist dimensions and spacing without changing day records or other layers',async()=>{
  const mem=memoryStorage();let s=createStore(mem);
  const handlers={};const app={addEventListener:(k,f)=>{handlers[k]=f;}};
  const view={notebookId:bookId,pageId,journal:null};
  const getBook=id=>s.getState().notebooks.find(b=>b.id===id),getP=(b,id)=>b?.pages.find(p=>p.id===id);
  const action=createJournalEditor(app,{getNotebook:getBook,getPage:getP,store:s,view,render(){},showToast:v=>{throw Error(v)}});
  const click=name=>action({dataset:{action:name}});
  const change=async(key,value)=>handlers.change({target:{dataset:{journalField:key},value:String(value)}});
  s.setTrackerEntry(bookId,pageId,date,{legendIds:['done','rest'],value:7,note:'preservar'});
  const before=getPage(s).trackerEntries, beforeTitle=getPage(s).journal.objects.find(o=>o.id==='title');
  click('journal-grid-settings');assert.equal(view.journal.selected,'grid');assert.equal(view.journal.editing,true);
  await change('colWidth',43);await change('rowHeight',38);await change('gapX',2);await change('gapY',3);
  let grid=getPage(s).journal.objects.find(o=>o.id==='grid');
  assert.equal(Math.round(gridMetrics(grid).colWidth),43);assert.equal(Math.round(gridMetrics(grid).rowHeight),38);
  assert.equal(grid.gapX,2);assert.equal(grid.gapY,3);
  click('journal-undo');assert.equal(getPage(s).journal.objects.find(o=>o.id==='grid').gapY,0);
  click('journal-redo');assert.equal(getPage(s).journal.objects.find(o=>o.id==='grid').gapY,3);
  click('journal-toggle');click('journal-focus');assert.equal(view.journal.focusGrid,true);
  s=createStore(mem);
  grid=getPage(s).journal.objects.find(o=>o.id==='grid');
  assert.equal(grid.gapX,2);assert.equal(grid.gapY,3);
  assert.deepEqual(getPage(s).trackerEntries,before);
  assert.deepEqual(getPage(s).journal.objects.find(o=>o.id==='title'),beforeTitle);
});



test('table frame is not a CSS grid itself; only the inner calendar is a grid',()=>{
  const page={id:'p',title:'Meu tracker',tracker:createTrackerDefinition({year:2026}),journal:defaultJournalLayout()};
  const html=renderJournalPage(page,{editing:true,selected:'grid'});
  assert.match(html,/class="journal-object journal-object--grid is-editable is-selected"/);
  assert.match(html,/data-journal-id="grid"[^>]*><div class="journal-object-content"><div class="journal-grid"/);
  assert.doesNotMatch(html,/class="journal-object journal-grid(?:\s|")/);
  assert.equal((html.match(/class="journal-grid"/g)||[]).length,1);
  const m=gridMetrics(page.journal.objects.find(o=>o.id==='grid'));
  assert.ok(m.colWidth>=39);assert.ok(m.rowHeight>=38);
});
test('old untouched layout receives larger default while customized grid remains unchanged',()=>{
  const original=defaultJournalLayout();
  const old={...original,version:1,objects:original.objects.map(o=>o.id==='grid'?{...o,x:5,y:14,w:46.5,h:79.5}:o.id==='title'?{...o,x:6,y:3.7,w:88,h:8.5}:o.id==='legend'?{...o,x:57,y:18,w:37,h:42}:o)};
  const migrated=normalizeJournalLayout(old);
  assert.equal(migrated.version,2);
  assert.equal(migrated.objects.find(o=>o.id==='grid').w,51.2);
  assert.equal(migrated.objects.find(o=>o.id==='grid').h,86.5);
  const custom={...old,objects:old.objects.map(o=>o.id==='grid'?{...o,w:62,gapX:2,x:7}:o)};
  const preserved=normalizeJournalLayout(custom);
  assert.equal(preserved.objects.find(o=>o.id==='grid').w,62);
  assert.equal(preserved.objects.find(o=>o.id==='grid').gapX,2);
  assert.equal(preserved.objects.find(o=>o.id==='grid').x,7);
});


test('a user photo is a separate safe sheet background behind the grid, not a movable image',()=>{
  const layout=defaultJournalLayout();
  layout.backdrop={src:img,fit:'tile',opacity:.45};
  const normalized=normalizeJournalLayout(layout);
  assert.equal(normalized.backdrop.src,img);assert.equal(normalized.backdrop.fit,'tile');
  assert.equal(layoutImageChars(normalized),img.length);
  assert.equal(normalizeBackdrop({src:'https://example.com/track.png'}),null);
  assert.equal(normalizeBackdrop({src:'data:image/svg+xml;base64,PHN2Zz4='}),null);
  const html=renderJournalPage({id:'p',title:'Papel',type:'tracker',journal:normalized},{editing:true});
  assert.ok(html.indexOf('journal-paper-backdrop')<html.indexOf('journal-object--grid'));
  assert.match(html,/background-repeat:repeat;opacity:0.45/);
  assert.match(html,/Imagem de fundo da folha/);
  assert.match(html,/Opacidade do fundo/);
});
test('sheet background persists, is reversible and never changes tracker entries',async()=>{
  const storage=memoryStorage();let s=createStore(storage);
  s.setTrackerEntry(bookId,pageId,date,{legendIds:['done'],note:'preservar'});
  const original=getPage(s).trackerEntries;
  const l=normalizeJournalLayout(getPage(s).journal);l.backdrop={src:img,fit:'cover',opacity:.6};
  s.updateTrackerLayout(bookId,pageId,l);
  s=createStore(storage);assert.deepEqual(getPage(s).journal.backdrop,l.backdrop);
  const handlers={},view={notebookId:bookId,pageId};
  const getBook=id=>s.getState().notebooks.find(b=>b.id===id),getP=(b,id)=>b?.pages.find(p=>p.id===id);
  const action=createJournalEditor({addEventListener:(k,f)=>handlers[k]=f},{getNotebook:getBook,getPage:getP,store:s,view,render(){},showToast:v=>{throw Error(v)}});
  action({dataset:{action:'journal-toggle'}});
  await handlers.change({target:{dataset:{journalField:'backdropFit'},value:'contain'}});
  await handlers.change({target:{dataset:{journalField:'backdropOpacity'},value:'30'}});
  assert.equal(getPage(s).journal.backdrop.fit,'contain');assert.equal(getPage(s).journal.backdrop.opacity,.3);
  action({dataset:{action:'journal-clear-backdrop'}});assert.equal(getPage(s).journal.backdrop,null);
  action({dataset:{action:'journal-undo'}});assert.equal(getPage(s).journal.backdrop.opacity,.3);
  assert.deepEqual(getPage(s).trackerEntries,original);
  const restored=createStore(memoryStorage());restored.importJSON(s.exportJSON());assert.deepEqual(getPage(restored).journal.backdrop,getPage(s).journal.backdrop);
});

test('whole-sheet mode fits actual free viewport height without shrinking editing or marking modes',()=>{
 const w=fittedSheetWidth({viewportBottom:1000,scrollTop:350,padding:50,availableWidth:1000});
 assert.equal(w,410);
 assert.equal(fittedSheetWidth({viewportBottom:840,scrollTop:300,padding:30,availableWidth:310}),310);
 assert.equal(fittedSheetWidth({viewportBottom:350,scrollTop:350,padding:30,availableWidth:300}),160);
 const page=getPage(createStore(memoryStorage()));
 assert.match(renderJournalPage(page,{zoom:false}),/journal-paper [^"]*is-fitted/);
 assert.doesNotMatch(renderJournalPage(page,{editing:true,zoom:false}),/journal-paper [^"]*is-fitted/);
 assert.match(renderJournalPage(page,{zoom:true}),/journal-paper [^"]*is-zoomed/);
});
