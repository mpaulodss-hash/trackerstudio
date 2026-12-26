import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore,createDefaultState,STORAGE_KEY} from '../src/core/store.js';
import {applyAlbumTemplate,defaultAlbumLayout,normalizeJournalLayout,normalizeJournalObject,renderJournalPage,layoutImageChars,albumReferenceIds,planAlbumPhotoSource,createJournalEditor} from '../src/features/journal-editor.js';
import {BOOK_KINDS,normalizeBookKind,pageBatchCount,pageBatchSpecs,searchNotebookPages,renderNotebookIndex,renderPageMetadata,renderNotebookKindFields,renderQuickJump} from '../src/features/notebook-pages.js';
const memory=()=>{const map=new Map();return{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)}};
const pic='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+W8S0AAAAASUVORK5CYII=';
const photo={src:pic,ratio:1};
const getBook=(s,id)=>s.getState().notebooks.find(b=>b.id===id);

test('diary initial number, bulk additions beyond former 500 cap and backup preserve every page',()=>{
 const m=memory(),s=createStore(m),book=s.addNotebook({title:'Meu diário longo',kind:'diary',initialCount:365,initialReferenceDate:'2026-01-01'});
 assert.equal(book.kind,'diary');assert.equal(book.pages.length,365);
 assert.equal(book.pages[0].referenceDate,'2026-01-01');assert.equal(book.pages.at(-1).referenceDate,'2026-12-31');
 const extra=s.addPages(book.id,{title:'Continuação',type:'diary',topic:'Férias'},700);
 assert.equal(extra.length,700);assert.equal(new Set(getBook(s,book.id).pages.map(p=>p.id)).size,1065);
 const target=extra.at(-1);
 s.setPageBody(book.id,target.id,'Texto preservado depois da folha mil.');
 s.updatePageMetadata(book.id,target.id,{title:'Festa da família',topic:'Natal',writtenDate:'2027-01-02',referenceDate:'2026-12-25'});
 const before=getBook(s,book.id);
 assert.equal(before.pages.length,1065);assert.match(before.pages.at(-1).entries.body,/mil/);
 const restored=createStore(memory());restored.importJSON(s.exportJSON());assert.deepEqual(getBook(restored,book.id),before);
 assert.deepEqual(getBook(createStore(m),book.id),before);
 assert.throws(()=>pageBatchCount(1001),/lotes/);
});

test('dates are independent, validated, removable; migration does not invent a writing date',()=>{
 const m=memory(),raw=createDefaultState();delete raw.notebooks[0].kind;
 raw.notebooks[0].pages[0].entries={body:'Texto antigo'};
 m.setItem(STORAGE_KEY,JSON.stringify(raw));const s=createStore(m),p=getBook(s,'book-diary').pages[0];
 assert.equal(normalizeBookKind(getBook(s,'book-diary')),'diary');assert.equal(p.writtenDate,undefined);assert.equal(p.referenceDate,undefined);
 assert.equal(p.entries.body,'Texto antigo');
 s.updatePageMetadata('book-diary',p.id,{title:'Meu dia',topic:'Passeio',writtenDate:'2024-02-29',referenceDate:'2024-02-28'});
 assert.equal(getBook(s,'book-diary').pages[0].writtenDate,'2024-02-29');
 const before=s.getState();assert.throws(()=>s.updatePageMetadata('book-diary',p.id,{writtenDate:'2025-02-29'}),/Data inválida/);assert.deepEqual(s.getState(),before);
 s.updatePageMetadata('book-diary',p.id,{writtenDate:'',topic:''});const after=getBook(s,'book-diary').pages[0];assert.equal(after.writtenDate,undefined);assert.equal(after.topic,undefined);assert.equal(after.referenceDate,'2024-02-28');assert.equal(after.entries.body,'Texto antigo');
 assert.equal(pageBatchSpecs({type:'diary',referenceDate:'2024-02-28'},3)[1].referenceDate,'2024-02-29');
});

test('sumário finds titles, topics, both dates and page numbers; large books page their visible index',()=>{
 const s=createStore(memory()),book=s.addNotebook({kind:'diary',initialCount:120,title:'Diário'});
 const target=book.pages[117];s.updatePageMetadata(book.id,target.id,{title:'Coração tranquilo',topic:'Viagem à praia',referenceDate:'2026-12-26',writtenDate:'2027-01-02'});
 const b=getBook(s,book.id);
 assert.equal(searchNotebookPages(b,'coracao praia')[0].page.id,target.id);
 assert.equal(searchNotebookPages(b,'26/12/2026')[0].page.id,target.id);
 assert.equal(searchNotebookPages(b,'2027-01-02')[0].page.id,target.id);
 assert.equal(searchNotebookPages(b,'118')[0].page.id,target.id);
 const html=renderNotebookIndex(b,{pageIndexBook:b.id,pageIndexQuery:'',pageIndexOffset:100});
 assert.equal((html.match(/class="page-list-item"/g)||[]).length,20);
 const found=renderNotebookIndex(b,{pageIndexBook:b.id,pageIndexQuery:'coracao',pageIndexOffset:0});
 assert.match(found,new RegExp(target.id));assert.match(found,/Coração tranquilo/);
 assert.match(renderQuickJump(b,117),/max="120"/);
 assert.match(renderPageMetadata(b.pages[117]),/Data de escrita/);assert.match(renderPageMetadata(b.pages[117]),/Data de referência/);
 assert.match(renderNotebookKindFields(null),/Álbum de fotos/);
});

test('album is a real editable notebook kind, default layouts have no tracker grid and reference photos once',()=>{
 const m=memory(),s=createStore(m),album=s.addNotebook({kind:'album',initialCount:3,title:'Fotos do ano',styleKit:'magic'});
 assert.equal(album.pages.length,3);assert.ok(album.pages.every(p=>p.type==='gallery'&&p.journal.mode==='album'));
 assert.ok(album.pages[0].journal.objects.every(o=>!['grid','legend'].includes(o.kind)));
 const p=album.pages[0],plan=planAlbumPhotoSource(s.getState().life.assets,photo,'Foto sintética');
 assert.ok(plan.newAsset);assert.ok(plan.assetId);assert.equal(plan.src,undefined);
 const l=structuredClone(p.journal);l.objects.find(o=>o.kind==='photo-frame').assetId=plan.assetId;l.objects.find(o=>o.kind==='photo-frame').caption='Legenda pessoal';
 s.updateTrackerLayout(album.id,p.id,l,{albumAsset:plan.newAsset});
 let state=s.getState();assert.equal(state.life.assets.items.length,1);
 const stored=getBook(s,album.id).pages[0];assert.equal(layoutImageChars(stored.journal),0);
 assert.deepEqual(albumReferenceIds(stored.journal),[plan.assetId]);
 assert.match(renderJournalPage(stored,{},state.life.assets),/<img src="data:image\/png;base64/);
 assert.match(renderJournalPage(stored,{},state.life.assets),/Legenda pessoal/);
 const secondPlan=planAlbumPhotoSource(state.life.assets,photo,'Outra foto igual');assert.equal(secondPlan.assetId,plan.assetId);assert.equal(secondPlan.newAsset,undefined);
 const p2=getBook(s,album.id).pages[1],l2=structuredClone(p2.journal);l2.objects.find(o=>o.kind==='photo-frame').assetId=plan.assetId;
 s.updateTrackerLayout(album.id,p2.id,l2);
 assert.equal(s.getState().life.assets.items.length,1);
 const exported=s.exportJSON();assert.equal(exported.split(pic).length-1,1);
 const restored=createStore(memory());restored.importJSON(exported);
 assert.deepEqual(getBook(restored,album.id),getBook(s,album.id));
 assert.throws(()=>restored.updateLife('assets',{items:[]}),/vinculada a um álbum/);
 const broken=JSON.parse(exported);broken.life.assets.items=[];const before=restored.getState();
 assert.throws(()=>restored.importJSON(JSON.stringify(broken)),/vinculada a um álbum/);assert.deepEqual(restored.getState(),before);
});

test('scrapbook templates preserve each actual image and caption, gallery photos count in budget and model duplication omits private photos',()=>{
 const s=createStore(memory()),b=s.addNotebook({kind:'album',initialCount:1,title:'Viagens'}),p=b.pages[0];
 let l=defaultAlbumLayout('rose','collage');const frames=l.objects.filter(o=>o.kind==='photo-frame');
 for(const [index,o] of frames.entries()){o.src=pic;o.caption='Memória '+index;}
 l=applyAlbumTemplate(l,'single');assert.equal(l.objects.filter(o=>o.kind==='photo-frame'&&o.src).length,4);assert.equal(layoutImageChars(l),pic.length*4);
 assert.deepEqual(l.objects.filter(o=>o.kind==='photo-frame').map(o=>o.caption),['Memória 0','Memória 1','Memória 2','Memória 3']);
 s.updateTrackerLayout(b.id,p.id,l);
 const copy=s.duplicatePageModel(b.id,p.id);
 assert.equal(layoutImageChars(copy.journal),0);assert.ok(copy.journal.objects.filter(o=>o.kind==='photo-frame').every(o=>!o.caption&&!o.src&&!o.assetId));
 const markup=renderJournalPage(getBook(s,b.id).pages[0],{editing:true,selected:frames[0].id},s.getState().life.assets);
 assert.doesNotMatch(markup,/journal-grid-corner/);assert.match(markup,/data-journal-field="caption"/);assert.match(markup,/Composição do álbum/);
 const invalid=normalizeJournalObject({kind:'photo-frame',id:'unsafe',src:'https://example.com/x.jpg'});assert.equal(invalid,null);
});

test('album upload and metadata are atomic if storage fails; photo room budget is honored',()=>{
 const m=memory(),s=createStore(m),b=s.addNotebook({kind:'album',initialCount:1,title:'Álbum'}),p=b.pages[0],before=s.getState();
 const plan=planAlbumPhotoSource(before.life.assets,photo,'Foto'),l=structuredClone(p.journal);l.objects.find(o=>o.kind==='photo-frame').assetId=plan.assetId;
 m.setItem=()=>{throw Error('quota');};
 assert.throws(()=>s.updateTrackerLayout(b.id,p.id,l,{albumAsset:plan.newAsset}),/Armazenamento/);assert.deepEqual(s.getState(),before);
 assert.throws(()=>s.updatePageMetadata(b.id,p.id,{title:'Alterado'}),/Armazenamento/);assert.deepEqual(s.getState(),before);
});

test('journal editor gallery action uses selected frame and stores a single reference to an existing library asset',()=>{
 const s=createStore(memory()),b=s.addNotebook({kind:'album',initialCount:1,title:'Álbum'}),p=b.pages[0];
 s.updateLife('assets',{items:[{id:'photo1',src:pic,ratio:1,kind:'image',name:'Foto sintética'}]});
 const events={},app={addEventListener:(event,fn)=>{events[event]=fn},querySelector:()=>null};
 const view={notebookId:b.id,pageId:p.id,journal:{editing:true,selected:'album-slot-1',zoom:false,undo:[],redo:[]}};
 createJournalEditor(app,{getPage:(book,id)=>book.pages.find(p=>p.id===id),getNotebook:id=>getBook(s,id),store:s,view,render(){},showToast(){},saveLibraryAsset(){}});
 events.click({target:{closest:()=>({dataset:{assetPick:'photo1'}})},preventDefault(){}});
 const after=getBook(s,b.id).pages[0].journal;assert.equal(after.objects.find(o=>o.id==='album-slot-1').assetId,'photo1');assert.equal(layoutImageChars(after),0);assert.equal(view.journal.undo.length,1);
});
