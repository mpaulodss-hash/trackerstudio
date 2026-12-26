import { createTrackerDefinition, normalizeTrackerDefinition, normalizeTrackerEntries, normalizeTrackerEntry, isValidDateKey } from '../features/tracker-engine.js';

import { normalizeJournalLayout, normalizePageSymbol, layoutImageChars, JOURNAL_IMAGE_BUDGET, defaultAlbumLayout, cloneAlbumModel, albumReferenceIds } from '../features/journal-editor.js';

import { coverImageChars } from '../ui/cover-layers.js';
import { COVER_MATERIALS, normalizeCoverDesign } from '../ui/notebook-art.js';
import {putAsset} from '../features/life-assets.js';
import {LIFE_NORMALIZERS,normalizeLife,lifeImageChars} from './life-state.js';
import {normalizeSceneCamera,normalizeStoredSceneCamera} from '../scene/scene-camera.js';
import {safeDecorArt,safePlantArt,DEFAULT_LAYERED_DECOR} from '../scene/rose-layered-art.js';
import {normalizeRoomKit} from '../scene/room-kits.js';
import {normalizeFixtureStyle} from '../scene/fixture-styles.js';
import {normalizeDecorColor} from '../scene/decor-appearance.js';
import {normalizeRoomImages,roomImageChars,roomObjectScaleBounds,ROOM_OBJECT_LIMIT,normalizeRoomPlacement} from '../scene/custom-room-assets.js';
import {normalizeNotebookKit,createJournalKitDefaults} from '../ui/notebook-kit-presets.js';
import {normalizeBookKind,normalizePageMeta,normalizePageDate,pageBatchCount,pageBatchSpecs,BOOK_KINDS} from '../features/notebook-pages.js';
import {normalizeBookPlacement,normalizeNotebookPlacements,patchNotebookSceneObject} from '../scene/book-placement.js';

export const LEGACY_STORAGE_KEY = 'tracker-studio:prototype:v1';
export const STORAGE_KEY = 'tracker-studio:living-desk:v2';
export const SCHEMA_VERSION = 2;

export function makeId(prefix = 'id') {
  const token = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  return `${prefix}-${token}`;
}

export function createDefaultState(now = new Date()) {
  const stamp = now.toISOString();
  const notebooks = [
    {
      id: 'book-diary', title: 'Meu diário', subtitle: 'ideias, dias e memórias', emoji: '✎', category: 'Memórias',
      cover: '#d8b6aa', coverStyle: 'linen', pages: [
        { id: 'page-diary-1', title: 'Um lugar para escrever', type: 'diary', subtitle: 'Páginas livres para o cotidiano', updatedAt: stamp },
        { id: 'page-diary-2', title: 'Pequenas memórias', type: 'gallery', subtitle: 'Fotos e lembranças', updatedAt: stamp }
      ], createdAt: stamp
    },
    {
      id: 'book-habits', title: 'Hábitos', subtitle: 'acompanhar sem pressa', emoji: '✿', category: 'Rotina',
      cover: '#899d8b', coverStyle: 'botanical', pages: [
        { id: 'page-habits-1', title: 'Meu ano em hábitos', type: 'tracker', subtitle: 'Pequenos passos, todos os dias', updatedAt: stamp },
        { id: 'page-habits-2', title: 'Sono & energia', type: 'tracker', subtitle: 'Como foram minhas noites?', updatedAt: stamp }
      ], createdAt: stamp
    },
    {
      id: 'book-finances', title: 'Finanças', subtitle: 'clareza para escolher', emoji: '◒', category: 'Planejamento',
      cover: '#a6a58a', coverStyle: 'grid', pages: [
        { id: 'page-finance-1', title: 'Resumo mensal', type: 'finance', subtitle: 'Entradas, saídas e orçamento', updatedAt: stamp },
        { id: 'page-finance-2', title: 'Metas de economia', type: 'goals', subtitle: 'Planos possíveis', updatedAt: stamp }
      ], createdAt: stamp
    },
    {
      id: 'book-reading', title: 'Leituras', subtitle: 'histórias que ficam', emoji: '▤', category: 'Biblioteca',
      cover: '#c8b79b', coverStyle: 'paper', pages: [
        { id: 'page-reading-1', title: 'Minha biblioteca', type: 'reading', subtitle: 'Lidos, lendo e quero ler', updatedAt: stamp }
      ], createdAt: stamp
    }
  ];

  const sceneObjects = {
    diary: { id: 'diary', type: 'notebook', notebookId: 'book-diary', x: 31, y: 76, scale: 1, rotation: -7, visible: true },
    habits: { id: 'habits', type: 'notebook', notebookId: 'book-habits', x: 45, y: 74, scale: 1, rotation: 2, visible: true },
    finances: { id: 'finances', type: 'notebook', notebookId: 'book-finances', x: 59, y: 76, scale: 1, rotation: 6, visible: true },
    reading: { id: 'reading', type: 'notebook', notebookId: 'book-reading', x: 73, y: 74, scale: 1, rotation: 11, visible: true },
    window: { id: 'window', type: 'hotspot', x: 80, y: 31, scale: 1, rotation: 0, visible: true },
    shelf: { id: 'shelf', type: 'hotspot', x: 14, y: 34, scale: 1, rotation: 0, visible: true },
    wall: { id: 'wall', type: 'hotspot', x: 47, y: 18, scale: 1, rotation: 0, visible: true },
    plant: { id: 'plant', type: 'hotspot', x: 87, y: 56, scale: 1, rotation: 0, visible: true },
    clock: { id: 'clock', type: 'hotspot', x: 68, y: 17, scale: 1, rotation: 0, visible: true }
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    notebooks,
    scene: {
      theme: 'rose', tone: 'natural', wood: 'oak', wall: 'warm', showHints: true,
      objects: sceneObjects,
      customObjects: [], camera:normalizeSceneCamera(), layeredDecorInitialized:false
    },
    preferences: { reduceMotion: false, compact: false, roomThemeConfigured: false },
    life: normalizeLife(),
    sampleData: {trackers:[],upcoming:[]},
    createdAt: stamp,
    updatedAt: stamp
  };
}

function cleanNotebook(book) {
  if (!book || typeof book !== 'object') return null;
  const id = String(book.id || makeId('book')).slice(0, 80);
  const pages = Array.isArray(book.pages) ? book.pages.filter(page=>page&&typeof page==='object').map(page => ({
    id: String(page.id || makeId('page')).slice(0, 80),
    title: String(page.title || 'Página sem título').slice(0, 90),
    ...normalizePageMeta(page),
    ...(page.symbol ? { symbol: normalizePageSymbol(page.symbol) } : {}),
    type: ['tracker', 'diary', 'finance', 'reading', 'goals', 'gallery', 'notes'].includes(page.type) ? page.type : 'notes',
    subtitle: String(page.subtitle || '').slice(0, 150),
    updatedAt: String(page.updatedAt || new Date().toISOString()),
    entries: page.entries && typeof page.entries === 'object' ? page.entries : {},
    ...(page.type === 'tracker' ? {
      journal: normalizeJournalLayout(page.journal),
      tracker: normalizeTrackerDefinition(page.tracker || {}, new Date()),
      trackerEntries: normalizeTrackerEntries(page.trackerEntries || page.entries?.days || {}, normalizeTrackerDefinition(page.tracker || {}, new Date()))
    } : page.type==='gallery'?{journal:normalizeJournalLayout(page.journal,'album')}: {})
  })) : [];
  return {
    id, kind:normalizeBookKind(book), archived:book.archived===true, title: String(book.title || 'Novo caderno').slice(0, 60), subtitle: String(book.subtitle || '').slice(0, 100),
    emoji: String(book.emoji || '▤').slice(0, 4), category: String(book.category || 'Pessoal').slice(0, 40),
    cover: /^#[0-9a-f]{6}$/i.test(book.cover || '') ? book.cover : '#c9b6a7',
    coverStyle: Object.hasOwn(COVER_MATERIALS,book.coverStyle) ? book.coverStyle : 'plain',
    coverDesign: normalizeCoverDesign(book.coverDesign),
    ...(normalizeNotebookKit(book.styleKit,null)?{styleKit:normalizeNotebookKit(book.styleKit,null)}:{}),
    pages, createdAt: String(book.createdAt || new Date().toISOString())
  };
}

export function clonePageModel(page,{title=page.title}={}) {
  const copy={id:makeId('page'),title:String(title||'Nova folha').slice(0,90),subtitle:page.subtitle||'',type:page.type,symbol:page.symbol||'',updatedAt:new Date().toISOString(),entries:{}};
  if(page.type==='tracker'){copy.tracker=normalizeTrackerDefinition(page.tracker||{});copy.journal=normalizeJournalLayout(page.journal);copy.trackerEntries={};}
  if(page.type==='gallery')copy.journal=cloneAlbumModel(page.journal);
  if(page.topic)copy.topic=page.topic;
  return copy;
}

function newPageRecord(input,kit) {
  const symbol=normalizePageSymbol(input.symbol),type=['tracker','diary','finance','reading','goals','gallery','notes'].includes(input.type)?input.type:'notes';
  return {id:input.id||makeId('page'),title:String(input.title||'Nova página').trim().slice(0,90)||'Nova página',type,
    ...(symbol?{symbol}:{}),...normalizePageMeta(input),subtitle:String(input.subtitle||'').slice(0,150),updatedAt:new Date().toISOString(),entries:{},
    ...(type==='tracker'?{tracker:createTrackerDefinition(),trackerEntries:{},journal:createJournalKitDefaults(kit)}:type==='gallery'?{journal:defaultAlbumLayout(kit)}:{})};
}
export function normalizeState(raw, now = new Date()) {
  const fallback = createDefaultState(now);
  if (!raw || typeof raw !== 'object') return fallback;
  const notebooks = Array.isArray(raw.notebooks) ? raw.notebooks.map(cleanNotebook).filter(Boolean).slice(0, 100) : fallback.notebooks;
  const allowedObjects = {};
  const sourceObjects = raw.scene?.objects && typeof raw.scene.objects === 'object' ? raw.scene.objects : fallback.scene.objects;
  for (const [key, base] of Object.entries(fallback.scene.objects)) {
    if(base.notebookId&&!notebooks.some(book=>book.id===base.notebookId))continue;
    const input = sourceObjects[key] || base;
    const legacyY={diary:58,habits:56,finances:58,reading:56}[key];
    const migrateUntouched=raw.scene?.theme==null&&legacyY!=null&&Number(input.x)===base.x&&Number(input.y)===legacyY;
    allowedObjects[key] = {
      id: key, type: base.type, ...(base.notebookId ? { notebookId: base.notebookId } : {}),
      x: clamp(input.x, 0, 100, base.x), y: migrateUntouched?base.y:clamp(input.y, 0, 100, base.y),
      scale: clamp(input.scale, 0.65, 1.5, 1), rotation: clamp(input.rotation, -360, 360, base.rotation),
      visible: input.visible !== false, ...(base.notebookId&&normalizeBookPlacement(input.placement,input)?{placement:normalizeBookPlacement(input.placement,input)}:{}), ...(key==='plant'?{art:safePlantArt(input.art),...(normalizeDecorColor(input.color)?{color:normalizeDecorColor(input.color)}:{})}:{}),...normalizeFixtureStyle(key,input)
    };
  }
  // User-created notebook objects are stored separately from the fixed room hotspots.
  const notebookIds = new Set(notebooks.map(book => book.id));
  for (const [key, input] of Object.entries(sourceObjects)) {
    if (allowedObjects[key] || !input || input.type !== 'notebook' || !notebookIds.has(input.notebookId)) continue;
    allowedObjects[key] = {
      id: key, type: 'notebook', notebookId: input.notebookId,
      x: clamp(input.x, 0, 100, 84), y: clamp(input.y, 0, 100, 72),
      scale: clamp(input.scale, 0.65, 1.5, 1), rotation: clamp(input.rotation, -360, 360, 0),
      visible: input.visible !== false, ...(normalizeBookPlacement(input.placement,input)?{placement:normalizeBookPlacement(input.placement,input)}:{})
    };
  }
  Object.assign(allowedObjects,normalizeNotebookPlacements(allowedObjects));
  const theme=['rose','rose-layered','classic'].includes(raw.scene?.theme)?raw.scene.theme:'rose';
  const incomingCustom=Array.isArray(raw.scene?.customObjects)?raw.scene.customObjects.filter(v=>v&&typeof v==='object'):[];
  const layeredDecorInitialized=raw.scene?.layeredDecorInitialized===true||theme==='rose-layered';
  const initialDecor=theme==='rose-layered'&&!raw.scene?.layeredDecorInitialized?DEFAULT_LAYERED_DECOR.filter(o=>!incomingCustom.some(c=>c.id===o.id)):[];
  return {
    schemaVersion: SCHEMA_VERSION,
    notebooks,
    scene: {
      theme, kit:normalizeRoomKit(raw.scene?.kit), camera:normalizeStoredSceneCamera(raw.scene?.camera),layeredDecorInitialized,
      tone: ['natural', 'sage', 'evening'].includes(raw.scene?.tone) ? raw.scene.tone : 'natural',
      wood: ['oak', 'walnut', 'light'].includes(raw.scene?.wood) ? raw.scene.wood : 'oak',
      wall: ['warm', 'white', 'sage'].includes(raw.scene?.wall) ? raw.scene.wall : 'warm',
      showHints: raw.scene?.showHints !== false,
      objects: allowedObjects,
      customObjects: normalizeRoomImages([...incomingCustom,...initialDecor].slice(0, ROOM_OBJECT_LIMIT).map(item => normalizeRoomPlacement({
        id: String(item.id || makeId('object')).slice(0, 80), type: 'custom',
        label: String(item.label || 'Objeto').slice(0, 40), emoji: String(item.emoji || '✿').slice(0, 8), ...(safeDecorArt(item.art)?{art:safeDecorArt(item.art)}:{}),...(safeDecorArt(item.art)&&normalizeDecorColor(item.color)?{color:normalizeDecorColor(item.color)}:{}),...(item.scope==='layered'?{scope:'layered'}:{}),...(item.image?{image:item.image}:{}),...(item.anchor?{anchor:item.anchor}:{}),
        x: clamp(item.x, 0, 100, 50), y: clamp(item.y, 0, 100, 50),
        scale: clamp(item.scale, roomObjectScaleBounds(item).min, roomObjectScaleBounds(item).max, 1), rotation: clamp(item.rotation, -360, 360, 0),
        visible: item.visible !== false
      },{objects:allowedObjects})),roomImageChars({objects:allowedObjects}))
    },
    preferences: { reduceMotion: !!raw.preferences?.reduceMotion, compact: !!raw.preferences?.compact, roomThemeConfigured: raw.preferences?.roomThemeConfigured !== false },
    life:normalizeLife(raw.life),
    // Demo values never become private factual records during migration.
    sampleData:{trackers:[],upcoming:[]},
    createdAt: String(raw.createdAt || fallback.createdAt), updatedAt: String(raw.updatedAt || fallback.updatedAt)
  };
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

export function createStore(storage = globalThis.localStorage, key = STORAGE_KEY) {
  let state;
  const listeners = new Set();
  try {
    const saved = storage?.getItem(key);
    const legacy = !saved && key===STORAGE_KEY ? storage?.getItem(LEGACY_STORAGE_KEY) : null;
    state = normalizeState(saved ? JSON.parse(saved) : legacy ? JSON.parse(legacy) : createDefaultState());
    // The experimental version uses an isolated key. Opening the stable build cannot erase new data.
    if(legacy){try{storage?.setItem(key,JSON.stringify(state));}catch(error){console.warn('Tracker migration could not persist yet',error);}}
  } catch {
    state = normalizeState(createDefaultState());
  }

  const getState = () => structuredClone(state);
  const commit = (next, requireSave = false) => {
    const normalized = normalizeState({ ...next, updatedAt: new Date().toISOString() });
    try { storage?.setItem(key, JSON.stringify(normalized)); }
    catch (error) {
      if (requireSave) throw new Error('Armazenamento cheio ou indisponível. Exclua uma imagem ou exporte um backup.');
      console.warn('Tracker storage write failed', error);
    }
    state = normalized;
    for (const listener of listeners) listener(getState());
    return getState();
  };

  const checkCoverImages=(design,excludedId)=>{
    const normalized=normalizeCoverDesign(design);
    if(coverImageChars(normalized)!==coverImageChars(design))throw new Error('Uma imagem da capa não pôde ser salva.');
    const other=roomImageChars(state.scene)+lifeImageChars(state.life)+state.notebooks.reduce((n,b)=>n+(b.id===excludedId?0:coverImageChars(b.coverDesign))+b.pages.reduce((sum,p)=>sum+layoutImageChars(p.journal),0),0);
    if(coverImageChars(normalized)+other>JOURNAL_IMAGE_BUDGET)throw new Error('Limite de imagens locais atingido. Remova uma imagem ou exporte o backup.');
  };
  const allAlbumReferences=notebooks=>(Array.isArray(notebooks)?notebooks:[]).flatMap(b=>(Array.isArray(b?.pages)?b.pages:[]).filter(p=>p?.type==='gallery').flatMap(p=>albumReferenceIds(p.journal)));
  const allNotebookImages=(notebooks=state.notebooks)=>notebooks.reduce((n,b)=>n+coverImageChars(b.coverDesign)+b.pages.reduce((sum,p)=>sum+layoutImageChars(p.journal),0),0);
  const checkImageBudget=(notebooks,life,scene=state.scene)=>{
    const assetIds=new Set((life?.assets?.items||[]).map(item=>item.id));
    for(const b of notebooks)for(const p of b.pages)if(p.type==='gallery'&&albumReferenceIds(p.journal).some(id=>!assetIds.has(id)))throw new Error('Uma foto está vinculada a um álbum e precisa permanecer na biblioteca. Retire a foto das molduras antes de excluir o arquivo.');
    if(roomImageChars(scene)+allNotebookImages(notebooks)+lifeImageChars(life)>JOURNAL_IMAGE_BUDGET)throw new Error('Limite de imagens locais atingido. Remova uma imagem ou exporte um backup.');
  };
  return {
    getState,
    updateLife(section,input) {
      if(!Object.hasOwn(LIFE_NORMALIZERS,section))throw new Error('Área de organização desconhecida.');
      const normalized=LIFE_NORMALIZERS[section](input);
      if(['board','assets','weather'].includes(section)&&lifeImageChars({[section]:normalized})!==lifeImageChars({[section]:input}))throw new Error('Uma imagem não pôde ser salva. Escolha um arquivo menor.');
      const life={...state.life,[section]:normalized};checkImageBudget(state.notebooks,life);
      return commit({...state,life},true);
    },
    createImportedTracker(notebookId,{title,layout,tracker}={}) {
      const book=state.notebooks.find(b=>b.id===notebookId);
      if(!book)throw new Error('Caderno não encontrado.');
      const journal=normalizeJournalLayout(layout);
      if(layoutImageChars(journal)!==layoutImageChars(layout))throw new Error('Não foi possível guardar a foto de referência.');
      const page={id:makeId('page'),title:String(title||'Tracker importado').slice(0,90),subtitle:'Importado de uma foto · registre seus dias manualmente',type:'tracker',updatedAt:new Date().toISOString(),entries:{},tracker:normalizeTrackerDefinition(tracker||createTrackerDefinition()),trackerEntries:{},journal};
      const notebooks=state.notebooks.map(b=>b.id===notebookId?{...b,pages:[...b.pages,page]}:b);checkImageBudget(notebooks,state.life);commit({...state,notebooks},true);return page;
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    addNotebook(input,placement=null) {
      checkCoverImages(input.coverDesign);
      if(state.notebooks.length>=100)throw new Error('Limite de cadernos atingido.');
      const kind=normalizeBookKind(input),kit=normalizeNotebookKit(input.styleKit,null)||(state.scene.theme==='classic'?'illustrated':state.scene.kit);
      const count=input.initialCount==null?0:pageBatchCount(input.initialCount,{allowZero:true});
      const initialTitle=kind==='diary'?'Meu dia':kind==='album'?'Minhas memórias':'Minha folha';
      const pages=Array.isArray(input.pages)?input.pages:pageBatchSpecs({type:BOOK_KINDS[kind].pageType,title:initialTitle,referenceDate:input.initialReferenceDate||''},count).map(spec=>newPageRecord(spec,kit));
      const book=cleanNotebook({...input,kind,id:input.id||makeId('book'),pages,createdAt:new Date().toISOString()});
      const notebooks=[...state.notebooks,book];checkImageBudget(notebooks,state.life);
      const scene=placement?{...state.scene,objects:{...state.scene.objects,['object-'+book.id]:{...placement,id:'object-'+book.id,type:'notebook',notebookId:book.id}}}:state.scene;
      commit({...state,notebooks,scene},true);return book;
    },
    archiveNotebook(notebookId,archived=true) {
      if(!state.notebooks.some(b=>b.id===notebookId))throw new Error('Caderno não encontrado.');
      return commit({...state,notebooks:state.notebooks.map(b=>b.id===notebookId?{...b,archived:!!archived}:b)},true);
    },
    duplicateNotebookModel(notebookId,placement=null) {
      const source=state.notebooks.find(b=>b.id===notebookId);
      if(!source)throw new Error('Caderno não encontrado.');
      if(state.notebooks.length>=100)throw new Error('Limite de cadernos atingido.');
      const book=cleanNotebook({...source,id:makeId('book'),title:(source.title+' · cópia').slice(0,60),archived:false,pages:source.pages.map(p=>clonePageModel(p)),createdAt:new Date().toISOString()});
      const notebooks=[...state.notebooks,book];checkImageBudget(notebooks,state.life);
      const scene=placement?{...state.scene,objects:{...state.scene.objects,['object-'+book.id]:{...placement,id:'object-'+book.id,type:'notebook',notebookId:book.id}}}:state.scene;
      commit({...state,notebooks,scene},true);return book;
    },
    duplicatePageModel(notebookId,pageId) {
      const book=state.notebooks.find(b=>b.id===notebookId),source=book?.pages.find(p=>p.id===pageId);
      if(!source)throw new Error('Página não encontrada.');
      const page=clonePageModel(source,{title:(source.title+' · cópia').slice(0,90)});const notebooks=state.notebooks.map(b=>b.id!==notebookId?b:{...b,pages:b.pages.flatMap(p=>p.id===pageId?[p,page]:[p])});
      checkImageBudget(notebooks,state.life);commit({...state,notebooks},true);return page;
    },
    movePage(notebookId,pageId,direction) {
      const book=state.notebooks.find(b=>b.id===notebookId),from=book?.pages.findIndex(p=>p.id===pageId);
      if(!book||from<0||![-1,1].includes(direction)||from+direction<0||from+direction>=book.pages.length)return false;
      const pages=[...book.pages];[pages[from],pages[from+direction]]=[pages[from+direction],pages[from]];
      commit({...state,notebooks:state.notebooks.map(b=>b.id===notebookId?{...b,pages}:b)},true);return true;
    },
    deletePage(notebookId,pageId) {
      if(!state.notebooks.some(b=>b.id===notebookId&&b.pages.some(p=>p.id===pageId)))throw new Error('Página não encontrada.');
      return commit({...state,notebooks:state.notebooks.map(b=>b.id===notebookId?{...b,pages:b.pages.filter(p=>p.id!==pageId)}:b)},true);
    },
    updatePreferences(patch){return commit({...state,preferences:{...state.preferences,...patch}},true);},
    applyRoomTheme(patch,{landscape}={}){
      const scene={...state.scene,...patch},preferences={...state.preferences,roomThemeConfigured:true};
      const life=['city','field','beach','magic','forest','winter','garden'].includes(landscape)?{...state.life,weather:{...state.life.weather,landscape}}:state.life;
      if(Array.isArray(scene.customObjects)&&scene.customObjects.length>ROOM_OBJECT_LIMIT)throw Error('Limite de objetos atingido.');
      const normalized=normalizeState({...state,scene,preferences,life});
      if(roomImageChars(scene)!==roomImageChars(normalized.scene))throw Error('Uma imagem decorativa não pôde ser preservada. Seus registros continuam guardados.');
      checkImageBudget(normalized.notebooks,normalized.life,normalized.scene);
      return commit(normalized,true);
    },
    updateNotebook(id, patch) {
      if(Object.hasOwn(patch,'coverDesign'))checkCoverImages(patch.coverDesign,id);
      const notebooks = state.notebooks.map(book => book.id === id ? cleanNotebook({ ...book, ...patch }) : book);
      commit({ ...state, notebooks }, true);
    },
    deleteNotebook(id) {
      commit({ ...state, notebooks: state.notebooks.filter(book => book.id !== id), scene: { ...state.scene, objects: Object.fromEntries(Object.entries(state.scene.objects).filter(([, object]) => object.notebookId !== id)) } },true);
    },
    addPage(notebookId,input){return this.addPages(notebookId,input,1)[0];},
    addPages(notebookId,input={},count=1){
      const current=state.notebooks.find(b=>b.id===notebookId);if(!current)throw new Error('Caderno não encontrado.');
      const kit=normalizeNotebookKit(input.styleKit,null)||current.styleKit||(state.scene.theme==='classic'?'illustrated':state.scene.kit);
      const specs=pageBatchSpecs({...input,type:input.type||BOOK_KINDS[normalizeBookKind(current)].pageType},pageBatchCount(count),{start:current.pages.length});
      const pages=specs.map(spec=>newPageRecord(spec,kit));
      const notebooks=state.notebooks.map(book=>book.id===notebookId?{...book,pages:[...book.pages,...pages]}:book);
      checkImageBudget(notebooks,state.life);commit({...state,notebooks},true);return pages;
    },
    updatePageMetadata(notebookId,pageId,patch={}){
      const existing=state.notebooks.find(book=>book.id===notebookId)?.pages.find(page=>page.id===pageId);
      if(!existing)throw Error('Página não encontrada.');
      for(const field of ['writtenDate','referenceDate'])if(patch[field]&&!normalizePageDate(patch[field]))throw Error('Data inválida. Escolha uma data entre 1900 e 2100.');
      const candidate={...existing,...normalizePageMeta({...existing,...patch})};
      for(const field of ['topic','writtenDate','referenceDate'])if(Object.hasOwn(patch,field)&&!normalizePageMeta({[field]:patch[field]})[field])delete candidate[field];
      if(Object.hasOwn(patch,'title'))candidate.title=String(patch.title||'Minha página').trim().slice(0,90)||'Minha página';
      candidate.updatedAt=new Date().toISOString();
      return commit({...state,notebooks:state.notebooks.map(book=>book.id===notebookId?{...book,pages:book.pages.map(page=>page.id===pageId?candidate:page)}:book)},true);
    },
    setPageBody(notebookId,pageId,body){
      const existing=state.notebooks.find(book=>book.id===notebookId)?.pages.find(page=>page.id===pageId);
      if(!existing||!['diary','notes','gallery'].includes(existing.type))throw Error('Página não encontrada.');
      return commit({...state,notebooks:state.notebooks.map(book=>book.id===notebookId?{...book,pages:book.pages.map(page=>page.id===pageId?{...page,entries:{...page.entries,body:String(body??'')},updatedAt:new Date().toISOString()}:page)}:book)},true);
    },
    updateTrackerLayout(notebookId, pageId, layout, patch = {}) {
      const existing = state.notebooks.find(book => book.id === notebookId)?.pages.find(page => page.id === pageId);
      if (!existing || !['tracker','gallery'].includes(existing.type)) throw new Error('Página não encontrada.');
      const rawImages = layoutImageChars(layout);
      const life=existing.type==='gallery'&&patch.albumAsset?{...state.life,assets:putAsset(state.life.assets,patch.albumAsset)}:state.life;
      const otherImages = roomImageChars(state.scene)+lifeImageChars(life)+state.notebooks.reduce((n,book) => n + coverImageChars(book.coverDesign) + book.pages.reduce((sum,page) => sum + (book.id === notebookId && page.id === pageId ? 0 : layoutImageChars(page.journal)),0),0);
      if (rawImages + otherImages > JOURNAL_IMAGE_BUDGET) throw new Error('Limite de imagens locais atingido. Remova uma imagem antes de importar outra.');
      const journal = normalizeJournalLayout(layout,existing.type==='gallery'?'album':'tracker');
      if (layoutImageChars(journal) !== rawImages||JSON.stringify(albumReferenceIds(journal))!==JSON.stringify(albumReferenceIds(layout))) throw new Error('Uma imagem não pôde ser salva. Escolha outro arquivo.');
      const notebooks = state.notebooks.map(book => book.id !== notebookId ? book : {
        ...book, pages: book.pages.map(page => page.id === pageId ? {
          ...page, journal,
          ...(Object.hasOwn(patch,'title') ? { title: String(patch.title || 'Minha página').slice(0,90) } : {}),
          ...(Object.hasOwn(patch,'symbol') ? { symbol: normalizePageSymbol(patch.symbol) } : {}),
          updatedAt: new Date().toISOString()
        } : page)
      });
      checkImageBudget(notebooks,life);return commit({ ...state, notebooks,life }, true);
    },
    updateTrackerDefinition(notebookId, pageId, definition) {
      const notebooks = state.notebooks.map(book => book.id !== notebookId ? book : {
        ...book,
        pages: book.pages.map(page => page.id !== pageId || page.type !== 'tracker' ? page : {
          ...page,
          tracker: normalizeTrackerDefinition({ ...definition, archivedLegends: [...(page.tracker?.archivedLegends || []), ...(page.tracker?.legends || []), ...(definition.archivedLegends || [])] }),
          trackerEntries: page.trackerEntries || {},
          updatedAt: new Date().toISOString()
        })
      });
      commit({ ...state, notebooks },true);
    },
    setTrackerEntry(notebookId, pageId, date, entry) {
      if (!isValidDateKey(date)) return;
      const notebooks = state.notebooks.map(book => book.id !== notebookId ? book : {
        ...book,
        pages: book.pages.map(page => {
          if (page.id !== pageId || page.type !== 'tracker') return page;
          const definition = normalizeTrackerDefinition(page.tracker || {});
          const trackerEntries = { ...(page.trackerEntries || {}) };
          const previous = trackerEntries[date] || {};
          const has = key => Object.prototype.hasOwnProperty.call(entry, key);
          // An empty object explicitly clears a day. Partial edits retain hidden fields and archived choices.
          let normalized = null;
          if (Object.keys(entry).length) {
            const activeIds = new Set(definition.legends.map(item => item.id));
            const selected = has('legendIds') ? (normalizeTrackerEntry({ legendIds: entry.legendIds }, definition)?.legendIds || []) : (previous.legendIds || []);
            const archived = has('legendIds') ? (previous.legendIds || []).filter(id => !activeIds.has(id)) : [];
            normalized = normalizeTrackerEntry({
              ...previous, ...entry, legendIds: [...selected, ...archived], updatedAt: new Date().toISOString()
            }, definition, new Date(), true);
          }
          if (normalized) trackerEntries[date] = normalized;
          else delete trackerEntries[date];
          return { ...page, trackerEntries, updatedAt: new Date().toISOString() };
        })
      });
      commit({ ...state, notebooks },true);
    },
    updateSceneObject(id, patch) {
      const current = state.scene.objects[id];
      if (!current) return;
      if(current.type==='notebook')return commit({...state,scene:{...state.scene,objects:patchNotebookSceneObject(state.scene.objects,id,patch,state.scene.theme)}},true);
      const scene={...state.scene,objects:{...state.scene.objects,[id]:{...current,...patch}}};
      if(id==='wall'&&Object.hasOwn(patch,'frameArt')) {
        const normalized=normalizeState({...state,scene});
        if((patch.frameArt!=null&&!normalized.scene.objects.wall.frameArt)||roomImageChars(scene)!==roomImageChars(normalized.scene))throw Error('A arte da moldura é inválida ou ultrapassa o limite. O mural anterior continua guardado.');
        checkImageBudget(normalized.notebooks,normalized.life,normalized.scene);
        return commit(normalized,true);
      }
      return commit({...state,scene},true);
    },
    updateScene(patch) { const scene={...state.scene,...patch}; if(Array.isArray(scene.customObjects)&&scene.customObjects.length>ROOM_OBJECT_LIMIT)throw Error('Limite de objetos atingido.'); const normalized=normalizeState({...state,scene}); if(roomImageChars(scene)!==roomImageChars(normalized.scene))throw Error('Uma imagem decorativa não pôde ser salva. Escolha uma imagem menor ou remova outro adorno.');checkImageBudget(normalized.notebooks,normalized.life,normalized.scene);return commit(normalized,true); },
    exportJSON() { return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2); },
    importJSON(text) {
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.notebooks) || !parsed.scene || typeof parsed.scene!=='object' || Array.isArray(parsed.scene)) throw new Error('Arquivo de backup inválido.');
      const normalized=normalizeState(parsed);if(Array.isArray(parsed.scene.customObjects)&&parsed.scene.customObjects.length>ROOM_OBJECT_LIMIT)throw Error('O backup contém mais objetos do que o limite.');if(JSON.stringify(allAlbumReferences(parsed.notebooks))!==JSON.stringify(allAlbumReferences(normalized.notebooks))||roomImageChars(parsed.scene)!==roomImageChars(normalized.scene)||lifeImageChars(parsed.life)!==lifeImageChars(normalized.life)||allNotebookImages(parsed.notebooks.filter(b=>b&&typeof b==='object').map(b=>({...b,pages:Array.isArray(b.pages)?b.pages.filter(p=>p&&typeof p==='object'):[]})))!==allNotebookImages(normalized.notebooks))throw Error('O backup contém imagens inválidas ou acima do limite. Nenhuma alteração foi salva.');checkImageBudget(normalized.notebooks,normalized.life,normalized.scene);return commit(normalized,true);
    },
    reset() { return commit(createDefaultState()); }
  };
}


