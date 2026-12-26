import test from 'node:test';
import assert from 'node:assert/strict';
import { isLegacyTrackerBackup, convertLegacyTrackerBackup } from '../src/features/legacy-tracker-import.js';
import { createDefaultState, normalizeState } from '../src/core/store.js';
import { renderJournalGrid, layoutImageChars } from '../src/features/journal-editor.js';
const now=new Date(2026,11,26,1,30);
const PICTURE='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jM9sAAAAASUVORK5CYII=';
const baseTracker=(overrides={})=>({id:'old-one',title:'Meu ano em pixels',subtitle:'Registros antigos',emoji:'✿',year:2026,background:'#fffaf8',paperTexture:'dots',titleColor:'#705660',titleFont:'script',cellStyle:'gradient',valueLabel:'Horas',tags:[{id:'a',label:'Bem',color:'#d58fa1',symbol:'♡'}],entries:{'2026-01-01':{tags:['a'],value:'7,5',note:'Boa noite'}},...overrides});
const backup=(...trackers)=>({app:'tracker',version:1,trackers,activeId:trackers.at(-1)?.id});
const convert=(raw,options={})=>convertLegacyTrackerBackup(raw,{now,...options});
const trackerPages=book=>book.pages.filter(p=>p.type==='tracker');
const notes=book=>book.pages.find(p=>p.type==='notes')?.entries.body||'';

test('recognizes old Android envelope, persisted state and array but never native Mesa Viva backups',()=>{
  const t=baseTracker();
  assert.equal(isLegacyTrackerBackup(backup(t)),true);
  assert.equal(isLegacyTrackerBackup({trackers:[t],activeId:t.id}),true);
  assert.equal(isLegacyTrackerBackup([t]),true);
  assert.equal(isLegacyTrackerBackup({notebooks:[],scene:{},trackers:[t]}),false);
  assert.equal(isLegacyTrackerBackup({app:'different',trackers:[t]}),false);
  assert.equal(isLegacyTrackerBackup([{name:'x'}]),false);
  assert.throws(()=>convert({app:'tracker',version:1,trackers:[]}),/não contém trackers/);
  assert.throws(()=>convert({notebooks:[],scene:{}}),/não parece/);
});
test('new standalone editable notebook preserves real dates, legend presentation, notes and numeric BRL-style decimals',()=>{
  const source=backup(baseTracker({entries:{
    '2025-12-31':['a'],
    '2026-01-01':{tags:['a'],value:'7,5',note:'Boa noite'},
    '2026-01-02':{tags:[],value:'0',note:''},
    '2026-01-03':{tags:[],value:'08:45',note:'Horário original'},
    '2026-01-04':{tags:['a'],value:'1000000001',note:''}
  }}));
  const before=JSON.stringify(source),{notebook,report}=convert(source),page=trackerPages(notebook)[0];
  assert.equal(report.importedTrackers,1);assert.equal(report.importedEntries,5);
  assert.equal(page.type,'tracker');assert.equal(page.tracker.year,2026);
  assert.equal(page.title,'Meu ano em pixels');assert.equal(page.subtitle,'Registros antigos');assert.equal(page.symbol,'✿');
  assert.equal(page.journal.fill,'gradient');assert.equal(page.journal.paper,'dots');assert.equal(page.journal.background,'#fffaf8');
  assert.equal(page.tracker.legends[0].display,'both');assert.equal(page.tracker.legends[0].tintSymbol,false);
  assert.equal(page.trackerEntries['2025-12-31'].legendIds[0],page.tracker.legends[0].id);
  assert.equal(page.trackerEntries['2026-01-01'].value,7.5);assert.equal(page.trackerEntries['2026-01-01'].note,'Boa noite');
  assert.equal(page.trackerEntries['2026-01-02'].value,0);
  assert.equal(page.trackerEntries['2026-01-03'].value,null);assert.match(page.trackerEntries['2026-01-03'].note,/Horas \(texto original\): 08:45/);
  assert.match(page.trackerEntries['2026-01-04'].note,/1000000001/);
  assert.equal(JSON.stringify(source),before);
  assert.ok(report.warnings.some(w=>w.includes('Valores textuais')));
});
test('duplicate legend IDs map to all matching legacy options; eight active, rest archived, unknown IDs preserved without inventing meaning',()=>{
  const tags=[{id:'same',label:'A',symbol:'A',color:'#aa0000'},{id:'same',label:'B',symbol:'B',color:'#0000aa'},...Array.from({length:9},(_,i)=>({id:`old-${i}`,label:`Antiga ${i}`,symbol:'♡',color:'#ffaaaa'}))];
  const {notebook,report}=convert(backup(baseTracker({tags,entries:{'2026-01-01':{tags:['same','same','orphan','old-8'],value:'',note:''}}})));
  const p=trackerPages(notebook)[0],all=[...p.tracker.legends,...p.tracker.archivedLegends],selected=p.trackerEntries['2026-01-01'].legendIds;
  assert.equal(p.tracker.legends.length,8);assert.equal(p.tracker.archivedLegends.length,4);assert.equal(report.archivedLegends,4);
  assert.equal(new Set(all.map(l=>l.id)).size,all.length);
  assert.ok(selected.includes(p.tracker.legends[0].id));assert.ok(selected.includes(p.tracker.legends[1].id));
  assert.equal(selected.length,4);assert.equal(report.orphanLegends,1);
  assert.match(notes(notebook),/ID original sem legenda: orphan/);
  assert.match(notes(notebook),/ID de legenda duplicado same/);
});
test('validating new store round trip keeps imported notebook, original notebooks and archived marks',()=>{
  const original=createDefaultState(now),before=JSON.stringify(original.notebooks);
  const {notebook}=convert(backup(baseTracker({tags:Array.from({length:10},(_,i)=>({id:'l-'+i,label:'Legenda '+i,color:'#d58fa1',symbol:'♡'})),entries:{'2026-01-01':['l-9']}})),{existingIds:original.notebooks.map(b=>b.id)});
  const normalized=normalizeState({...original,notebooks:[...original.notebooks,notebook]},now);
  const originalNormalized=normalizeState(original,now);
  assert.deepEqual(normalized.notebooks.slice(0,originalNormalized.notebooks.length),originalNormalized.notebooks);
  const p=normalized.notebooks.at(-1).pages[0];
  assert.equal(p.tracker.archivedLegends.length,2);
  assert.ok(p.tracker.archivedLegends.some(l=>p.trackerEntries['2026-01-01'].legendIds.includes(l.id)));
  assert.equal(JSON.stringify(original.notebooks),before);
  assert.match(renderJournalGrid(p,p.journal,false),/2026-01-01/);
});
test('out-of-range view year and dates never silently retarget; invalid records retained in editable review',()=>{
  const {notebook,report}=convert(backup(baseTracker({year:2199,entries:{
    '2024-02-29':{tags:['a'],value:'1',note:'Dia bissexto'},
    '2026-02-29':{tags:['a'],value:'2',note:'Dia inválido'},
    '2101-01-01':{tags:['a'],value:'3',note:'Ano fora do intervalo'},
    '2026-01-04':'registro danificado'
  }})));
  const p=trackerPages(notebook)[0];
  assert.equal(p.tracker.year,2024); // latest valid date with actual content
  assert.equal(report.skippedEntries,3);assert.equal(report.importedEntries,1);
  assert.ok(p.trackerEntries['2024-02-29']);assert.equal(p.trackerEntries['2101-01-01'],undefined);
  assert.match(notes(notebook),/Ano fora do intervalo/);assert.match(notes(notebook),/Dia inválido/);assert.match(notes(notebook),/registro danificado/);
  assert.ok(report.recoveryPageId);
});
test('unsupported textures, cell styles and symbols become editable approximations rather than false facts',()=>{
  const {notebook,report}=convert(backup(baseTracker({year:2200,emoji:'🪷',paperTexture:'stars',paperTextureColor:'#aaaabb',paperTextureOpacity:.3,titleFont:'hand',cellStyle:'dots'})));
  const p=trackerPages(notebook)[0];
  assert.equal(p.tracker.year,2026);assert.equal(p.journal.paper,'dots');assert.equal(p.journal.fill,'split');
  assert.equal(p.journal.objects.find(o=>o.id==='title').font,'lettering');
  assert.ok(p.journal.objects.some(o=>o.kind==='text'&&o.text==='🪷'));
  assert.equal(p.entries.legacyImport.originalTextureColor,'#aaaabb');
  assert.ok(report.warnings.some(w=>w.includes('Texturas antigas')));assert.match(notes(notebook),/#aaaabb/);
});
test('local header/reference/stickers transfer into editable images and external links never fetched',()=>{
  const previousFetch=globalThis.fetch;let fetched=false;globalThis.fetch=()=>{fetched=true;throw Error('unexpected network')};
  try {
    const {notebook,report}=convert(backup(baseTracker({headerImage:PICTURE,referencePhoto:PICTURE,stickers:[
      {id:'sticker-a',src:PICTURE,x:10,y:20,w:22,rotation:270,opacity:.7,z:5},
      {id:'sticker-b',src:PICTURE,x:2,y:3,w:11,rotation:0,opacity:1,z:1},
      {id:'remote',src:'https://example.invalid/private-image.png',x:3,y:4}
    ]})));
    const p=trackerPages(notebook)[0],imgs=p.journal.objects.filter(o=>o.kind==='image');
    assert.equal(report.importedImages,4);assert.equal(report.skippedImages,1);
    assert.equal(imgs[0].id,'legacy-header');assert.equal(imgs[1].id,'legacy-reference');
    assert.equal(imgs[2].id,'legacy-sticker-2');assert.equal(imgs[3].id,'legacy-sticker-1');
    assert.equal(imgs[3].rotation,-90);assert.equal(imgs[3].opacity,.7);assert.equal(imgs[3].w,22);
    assert.equal(report.imageChars,layoutImageChars(p.journal));
    assert.equal(fetched,false);assert.doesNotMatch(JSON.stringify(notebook),/private-image\.png/);
  } finally {globalThis.fetch=previousFetch;}
});
test('oversized and unsupported data images are reported, not retained nor silently replaced',()=>{
  const oversize='data:image/png;base64,'+btoa(atob(PICTURE.split(',')[1])+'\0'.repeat(210000));
  const {notebook,report}=convert(backup(baseTracker({headerImage:oversize,referencePhoto:'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',stickers:[{id:'bad',src:'data:image/png;base64,dGV4dA=='}]})));
  assert.equal(report.skippedImages,3);assert.equal(report.importedImages,0);
  assert.equal(trackerPages(notebook)[0].journal.objects.filter(o=>o.kind==='image').length,0);
  assert.match(notes(notebook),/acima do limite por imagem/);assert.match(notes(notebook),/formato de imagem incompatível/);assert.match(notes(notebook),/dados de imagem inválidos/);
});
test('larger reference image fits backdrop limit and total image budget includes backdrop',()=>{
  const medium='data:image/png;base64,'+btoa(atob(PICTURE.split(',')[1])+'\0'.repeat(125000));
  const {notebook,report}=convert(backup(baseTracker({referencePhoto:medium,stickers:[{src:PICTURE}]})),{imageBudget:medium.length+1});
  const p=trackerPages(notebook)[0];
  assert.equal(p.journal.backdrop.src,medium);assert.equal(p.journal.backdrop.fit,'contain');
  assert.equal(report.importedImages,1);assert.equal(report.skippedImages,1);assert.equal(report.imageChars,medium.length);
  assert.match(notes(notebook),/orçamento total/);
});
test('image object count limit preserves core objects and explicitly reports omitted stickers',()=>{
  const {notebook,report}=convert(backup(baseTracker({stickers:Array.from({length:40},(_,i)=>({id:'a'+i,src:PICTURE,x:1,y:1,w:5,z:i}))})));
  const p=trackerPages(notebook)[0];
  assert.equal(p.journal.objects.length,32);
  assert.ok(p.journal.objects.some(o=>o.kind==='grid'));assert.equal(report.importedImages,29);assert.equal(report.skippedImages,11);
  assert.match(notes(notebook),/limite de objetos por página/);
});
test('all generated IDs avoid existing book/page IDs on repeated import and active legacy page is reported',()=>{
  const payload=backup(baseTracker(),baseTracker({id:'old-two',title:'Segundo'}));
  const first=convert(payload);
  const allIds=[first.notebook.id,...first.notebook.pages.map(p=>p.id)];
  const second=convert(payload,{existingIds:new Set(allIds)});
  assert.ok([second.notebook.id,...second.notebook.pages.map(p=>p.id)].every(i=>!allIds.includes(i)));
  assert.equal(second.report.activePageId,trackerPages(second.notebook)[1].id);
  assert.equal(second.report.pages,second.notebook.pages.length);
});
test('long and unusual text is safely bounded with original meaning recoverable in notes',()=>{
  const marker='__FULL_TEXT_END__';
  const hugeNote='n'.repeat(6000)+marker;
  const {notebook,report}=convert(backup(baseTracker({title:'<script>'+ 't'.repeat(120),valueLabel:'Detalhe muito longo '+ 'x'.repeat(60),tags:[{id:'a',label:'l'.repeat(80),color:'#c0ffee',symbol:'✿'}],entries:{'2026-01-01':{tags:['a'],value:'texto livre',note:hugeNote}}})));
  const p=trackerPages(notebook)[0];
  assert.ok(p.title.length<=90);assert.ok(p.tracker.numericField.label.length<=40);assert.ok(p.tracker.legends[0].label.length<=40);
  assert.ok(p.trackerEntries['2026-01-01'].note.length<=5000);assert.match(notes(notebook),new RegExp(marker));
  assert.ok(report.warnings.some(w=>w.includes('textos excederam')));
});
test('source with no defined labels still preserves orphan tags, numeric data and a neutral active legend',()=>{
  const {notebook,report}=convert(backup(baseTracker({tags:[],valueLabel:'',entries:{'2026-01-01':{tags:['missing-id'],value:'2.75',note:''},'2026-01-02':[]}})));
  const p=trackerPages(notebook)[0];
  assert.equal(p.tracker.legends[0].label,'Adicione suas legendas');
  assert.equal(p.tracker.numericField.enabled,true);assert.equal(p.trackerEntries['2026-01-01'].value,2.75);
  assert.equal(p.trackerEntries['2026-01-01'].legendIds[0],p.tracker.archivedLegends[0].id);
  assert.equal(report.emptyEntries,1);assert.equal(report.orphanLegends,1);
});
