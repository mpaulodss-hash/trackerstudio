import { buildDateKey, countTrackerDays, createTrackerDefinition } from './tracker-engine.js';
import {normalizeAssets,renderAssetPicker,prepareAssetImage,putAsset,ASSET_MAX_CHARS} from './life-assets.js';
import { escapeHtml as esc, icon } from '../ui/icons.js';
import {imageRatio,fitImageBox,resizeImageBox,JOURNAL_SURFACE_RATIO} from '../core/image-geometry.js';

export const PAGE_SYMBOLS = [
  ['', 'Automático'], ['▦', 'Calendário'], ['♡', 'Coração'], ['✿', 'Flor'], ['☾', 'Lua'],
  ['☀', 'Sol'], ['✧', 'Estrela'], ['✎', 'Lápis'], ['📚', 'Livros'], ['💧', 'Água'],
  ['🏋️', 'Treino'], ['🎧', 'Música'], ['🌷', 'Tulipa'], ['☕', 'Café'], ['🍃', 'Natureza'],
  ['💤', 'Sono'], ['🎨', 'Arte'], ['🎯', 'Alvo'], ['💌', 'Memórias'], ['⏳', 'Tempo'],
  ['💰', 'Finanças'], ['🩷', 'Saúde'], ['🦋', 'Borboleta'], ['✨', 'Brilho']
];
export const JOURNAL_FONTS = { lettering: 'Lettering à mão', classic: 'Editorial', serif: 'Clássica', mono: 'Máquina de escrever', sans: 'Minimalista' };
export const JOURNAL_PAPERS = { dots: 'Pontilhado', blank: 'Liso', grid: 'Quadriculado', ruled: 'Pautado' };
export const BACKDROP_FITS = { cover:'Preencher folha', contain:'Imagem inteira', stretch:'Esticar', tile:'Repetir como textura' };
export const JOURNAL_FILLS = { split: 'Dividido', stripes: 'Listrado', gradient: 'Degradê', single: 'Primeira cor' };
export const STICKERS = { botanical: 'Raminho botânico', heart: 'Coração', sparkle: 'Estrelas', moon: 'Lua', flower: 'Flor', ribbon: 'Laço', 'rose-bow': 'Laço costurado Rosé', 'rose-floral': 'Flores bordadas Rosé' };
const CORE_IDS = ['title', 'grid', 'legend'];
const KINDS = new Set([...CORE_IDS, 'text', 'image', 'sticker', 'legend-item','photo-frame']);
export const ALBUM_FRAMES={polaroid:'Polaroid',paper:'Passe-partout',tape:'Fita decorativa',minimal:'Sem moldura',dark:'Moldura escura'};
export const ALBUM_TEMPLATES={single:'Uma foto em destaque',duo:'Duas fotos de memórias',collage:'Colagem de quatro fotos',scrapbook:'Scrapbook artesanal',blank:'Folha livre'};
const MAX_OBJECTS = 72, MAX_IMAGE = ASSET_MAX_CHARS, MAX_BACKDROP = 450000, MAX_IMAGES_TOTAL = 3500000;
const HEX = /^#[0-9a-f]{6}$/i;
const DATA_IMAGE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const clamp = (n, min, max, fallback) => Number.isFinite(Number(n)) ? Math.max(min, Math.min(max, Number(n))) : fallback;
const color = (s, fallback) => HEX.test(String(s || '')) ? s.toLowerCase() : fallback;
const member = (s, options, fallback) => Object.hasOwn(options, s) ? s : fallback;
const txt = (v, limit) => String(v ?? '').slice(0, limit);
const uid = () => 'item-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2));
export const normalizePageSymbol = value => PAGE_SYMBOLS.some(([symbol]) => symbol === value) ? value : '';
export function renderPageSymbol(page, defaultIcon, size=18) {
  const symbol = normalizePageSymbol(page?.symbol);
  return symbol ? '<span class="journal-page-symbol" aria-hidden="true">' + esc(symbol) + '</span>' : icon(page?.type === 'tracker' ? 'calendar' : defaultIcon, size);
}
export const symbolOptions = selected => PAGE_SYMBOLS.map(([symbol, label]) => '<option value="' + esc(symbol) + '"' + (normalizePageSymbol(selected) === symbol ? ' selected' : '') + '>' + esc(symbol ? symbol + '  ' + label : label) + '</option>').join('');

export const PAPER_WIDTH = 1000;
export const PAPER_HEIGHT = PAPER_WIDTH * 10 / 7;
export const GRID_COLS = 13, GRID_ROWS = 32;
// Units are pixels on a virtual 1000px-wide sheet; the rendered page scales proportionally.
export function gridMetrics(grid) {
  const g=grid||{w:51.2,h:86.5,gapX:0,gapY:0};
  const gapX=Number(g.gapX)||0,gapY=Number(g.gapY)||0;
  return {
    colWidth:(Number(g.w)*PAPER_WIDTH/100-(GRID_COLS-1)*gapX)/GRID_COLS,
    rowHeight:(Number(g.h)*PAPER_HEIGHT/100-(GRID_ROWS-1)*gapY)/GRID_ROWS,
    gapX,gapY
  };
}
export function resizeGrid(grid,patch={}) {
  const m=gridMetrics(grid);
  // When only the spacing changes, limit that spacing rather than shrinking the cells unintentionally.
  const limitX=patch.gapX!=null&&patch.colWidth==null?Math.min(16,Math.max(0,(PAPER_WIDTH-m.colWidth*GRID_COLS)/(GRID_COLS-1))):16;
  const limitY=patch.gapY!=null&&patch.rowHeight==null?Math.min(16,Math.max(0,(PAPER_HEIGHT-m.rowHeight*GRID_ROWS)/(GRID_ROWS-1))):16;
  const gapX=clamp(patch.gapX??m.gapX,0,limitX,0),gapY=clamp(patch.gapY??m.gapY,0,limitY,0);
  const maxCol=(PAPER_WIDTH-(GRID_COLS-1)*gapX)/GRID_COLS;
  const maxRow=(PAPER_HEIGHT-(GRID_ROWS-1)*gapY)/GRID_ROWS;
  const colWidth=clamp(patch.colWidth??m.colWidth,12,maxCol,m.colWidth);
  const rowHeight=clamp(patch.rowHeight??m.rowHeight,12,maxRow,m.rowHeight);
  const w=(colWidth*GRID_COLS+gapX*(GRID_COLS-1))*100/PAPER_WIDTH;
  const h=(rowHeight*GRID_ROWS+gapY*(GRID_ROWS-1))*100/PAPER_HEIGHT;
  return normalizeJournalObject({...grid,w,h,gapX,gapY});
}
export function defaultJournalLayout() {
  return { version: 2, paper: 'dots', background: '#fffdf7', ink: '#403b38', fill: 'split', showSymbols: false, legendMode: 'group', backdrop: null,
    objects: [
      { id: 'title', kind: 'title', x: 6, y: 2.2, w: 88, h: 8.4, font: 'lettering', size: 8.2, color: '#38322f', align: 'center', rotation: 0, opacity: 1 },
      { id: 'grid', kind: 'grid', x: 4, y: 11.2, w: 51.2, h: 86.5, gapX: 0, gapY: 0, rotation: 0, opacity: 1 },
      { id: 'legend', kind: 'legend', x: 59, y: 16, w: 35, h: 44, font: 'mono', size: 2.2, color: '#403b38', align: 'left', rotation: 0, opacity: 1 },
      { id: 'botanical-first', kind: 'sticker', sticker: 'rose-floral', x: 61, y: 68, w: 27, h: 22, color: '#8b9b7d', rotation: 0, opacity: .92 }
    ]
  };
}
const albumSlots={
 single:[[9,15,82,70,0,'paper']],
 duo:[[8,14,56,48,-3,'polaroid'],[42,49,49,43,4,'polaroid']],
 collage:[[7,15,40,34,-1,'paper'],[53,15,40,34,1,'paper'],[7,55,40,34,1,'paper'],[53,55,40,34,-1,'paper']],
 scrapbook:[[7,15,55,42,-3,'tape'],[54,42,39,36,5,'polaroid'],[10,67,39,27,-2,'paper']],
 blank:[]
};
const albumPalette={rose:['#fff8f2','#684f49','blank'],clean:['#fcfbf5','#425748','blank'],medieval:['#f5e9ce','#68482f','blank'],magic:['#f6edf8','#625078','dots'],christmas:['#fff5e4','#425b45','blank'],illustrated:['#fbf6e8','#52634d','grid']};
function albumFrame(slot,index){const [x,y,w,h,rotation,frame]=slot;return {id:'album-slot-'+(index+1),kind:'photo-frame',x,y,w,h,rotation,opacity:1,frame,fit:'cover',caption:'',alt:''};}
export function defaultAlbumLayout(kit='rose',template='duo'){
 const [background,ink,paper]=albumPalette[kit]||albumPalette.rose,key=Object.hasOwn(ALBUM_TEMPLATES,template)?template:'duo';
 return {version:2,mode:'album',albumTemplate:key,paper,background,ink,fill:'split',showSymbols:false,legendMode:'group',backdrop:null,
   objects:[{id:'title',kind:'title',x:6,y:3,w:88,h:9,font:'lettering',size:7.4,color:ink,align:'center',rotation:0,opacity:1},...albumSlots[key].map(albumFrame)]};
}
export function applyAlbumTemplate(raw,template){
 const layout=normalizeJournalLayout(raw,'album');if(!Object.hasOwn(ALBUM_TEMPLATES,template))return layout;
 const frames=layout.objects.filter(o=>o.kind==='photo-frame'&&(o.src||o.assetId||o.caption||o.alt)),others=layout.objects.filter(o=>o.kind!=='photo-frame');
 const used=new Set(layout.objects.map(o=>o.id)),available=Math.max(0,MAX_OBJECTS-others.length-frames.length);const slots=albumSlots[template].slice(0,frames.length+available).map((slot,index)=>{
   const target=albumFrame(slot,index),old=frames[index];
   return old?{...old,x:target.x,y:target.y,w:target.w,h:target.h,rotation:target.rotation,frame:old.frame}: {...target,id:used.has(target.id)?uid():target.id};
 });
 // Empty preset slots can be replaced; every filled photo, caption and independent layer is retained.
 return normalizeJournalLayout({...layout,albumTemplate:template,objects:[...others,...slots,...frames.slice(slots.length)]},'album');
}
export function cloneAlbumModel(raw){
 const layout=normalizeJournalLayout(raw,'album');
 return normalizeJournalLayout({...layout,backdrop:null,objects:layout.objects.filter(o=>o.kind!=='image').map(o=>o.kind==='photo-frame'?{...o,src:undefined,assetId:undefined,caption:'',alt:''}:o.kind==='text'?{...o,text:'Meu texto'}:o)},'album');
}
export function normalizeJournalObject(raw, fallback = {}) {
  if (!raw || !KINDS.has(raw.kind)) return null;
  const kind = raw.kind, required = CORE_IDS.includes(kind);
  const id = required ? kind : !CORE_IDS.includes(raw.id) && /^[a-zA-Z0-9_-]{1,90}$/.test(String(raw.id || '')) ? String(raw.id) : uid();
  const minW = kind === 'grid' ? 15.6 : kind === 'legend' ? 14 : kind === 'image' ? .01 : 5, minH = kind === 'grid' ? (32*12*100/PAPER_HEIGHT) : kind === 'legend' ? 8 : kind === 'image' ? .01 : 4;
  const w = clamp(raw.w, minW, 100, fallback.w ?? 28), h = clamp(raw.h, minH, 100, fallback.h ?? 15);
  const o = { id, kind, w, h, x: clamp(raw.x, 0, 100-w, Math.min(55,100-w)), y: clamp(raw.y, 0, 100-h, Math.min(55,100-h)),
    rotation: kind === 'grid' ? 0 : clamp(raw.rotation,-180,180,0), opacity: required ? 1 : clamp(raw.opacity,.1,1,1) };
  if (kind === 'grid') {
    o.gapX = clamp(raw.gapX, 0, Math.min(16, Math.max(0,(w*10-13*12)/12)), 0);
    o.gapY = clamp(raw.gapY, 0, Math.min(16, Math.max(0,(h*PAPER_HEIGHT/100-32*12)/31)), 0);
  }
  if (['title','text','legend','legend-item'].includes(kind)) {
    o.font = member(raw.font, JOURNAL_FONTS, fallback.font ?? 'lettering');
    o.size = clamp(raw.size,1.3,14,fallback.size ?? 4);
    o.color = color(raw.color, fallback.color ?? '#403b38');
    o.align = ['left','center','right'].includes(raw.align) ? raw.align : fallback.align ?? 'left';
  }
  if (kind === 'legend-item') { if(!/^[a-zA-Z0-9_-]{1,80}$/.test(String(raw.legendId||'')))return null; o.legendId=raw.legendId; }
  if (kind === 'text') o.text = txt(raw.text, 500);
  if (kind === 'sticker') { o.sticker = member(raw.sticker, STICKERS,'flower'); o.color=color(raw.color,'#b47e83'); }
  if(kind==='photo-frame'){
    if(raw.src!=null&&raw.src!==''&&(typeof raw.src!=='string'||raw.src.length>MAX_IMAGE||!DATA_IMAGE.test(raw.src)))return null;
    if(raw.src)o.src=raw.src;else if(typeof raw.assetId==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(raw.assetId))o.assetId=raw.assetId;o.caption=txt(raw.caption,250);o.alt=txt(raw.alt,100);
    o.frame=member(raw.frame,ALBUM_FRAMES,'polaroid');o.fit=raw.fit==='contain'?'contain':'cover';
  }
  if (kind === 'image') {
    if (typeof raw.src !== 'string' || raw.src.length > MAX_IMAGE || !DATA_IMAGE.test(raw.src)) return null;
    o.src = raw.src; o.alt = txt(raw.alt,100);if(raw.stickerImage===true)o.stickerImage=true;if(raw.imageRatio!=null&&Number.isFinite(Number(raw.imageRatio)))o.imageRatio=imageRatio(raw.imageRatio);
  }
  return o;
}
export function normalizeBackdrop(raw) {
  if(!raw||typeof raw.src!=='string'||raw.src.length>MAX_BACKDROP||!DATA_IMAGE.test(raw.src))return null;
  return {src:raw.src,fit:member(raw.fit,BACKDROP_FITS,'cover'),opacity:clamp(raw.opacity,.05,1,.7)};
}
export function renderBackdrop(backdrop) {
  const b=normalizeBackdrop(backdrop);if(!b)return '';
  const styles={cover:'cover',contain:'contain',stretch:'100% 100%',tile:'28% auto'};
  return '<div class="journal-paper-backdrop" aria-hidden="true" style="background-image:url('+b.src+');background-size:'+styles[b.fit]+';background-repeat:'+(b.fit==='tile'?'repeat':'no-repeat')+';opacity:'+b.opacity+'"></div>';
}
export function normalizeJournalLayout(raw,mode='tracker') {
  const album=mode==='album',coreIds=album?['title']:CORE_IDS,defaults=album?defaultAlbumLayout():defaultJournalLayout();
  if (!raw || !Array.isArray(raw.objects)) return defaults;
  const backdrop=normalizeBackdrop(raw.backdrop);
  let objects = [], ids = new Set(), images = backdrop?.src.length||0;
  for (const input of raw.objects.slice(0,MAX_OBJECTS)) {
    if(album&&['grid','legend','legend-item'].includes(input?.kind)||!album&&input?.kind==='photo-frame')continue;
    const o = normalizeJournalObject(input, defaults.objects.find(x => x.kind === input?.kind) || {});
    if (!o || ids.has(o.id)) continue;
    if (['image','photo-frame'].includes(o.kind)&&o.src && (images += o.src.length) > MAX_IMAGES_TOTAL) continue;
    objects.push(o); ids.add(o.id);
  }
  for (const id of coreIds) if (!ids.has(id)) objects.push(defaults.objects.find(o => o.id === id));
  if (objects.length > MAX_OBJECTS) objects = [...objects.filter(o => coreIds.includes(o.id)), ...objects.filter(o => !coreIds.includes(o.id)).slice(0,MAX_OBJECTS-coreIds.length)];
  // Migrate only the untouched v1 arrangement. Customized positions, sizes and spacing stay intact.
  const oldGeometry={ title:{x:6,y:3.7,w:88,h:8.5}, grid:{x:5,y:14,w:46.5,h:79.5}, legend:{x:57,y:18,w:37,h:42} };
  const unchanged=id=>{
    const item=objects.find(o=>o.id===id);
    return item&&Object.entries(oldGeometry[id]).every(([k,v])=>Math.abs(item[k]-v)<.0001);
  };
  const oldGrid=objects.find(o=>o.id==='grid');
  if(!album&&raw.version!==2&&unchanged('grid')&&unchanged('title')&&unchanged('legend')&&!oldGrid.gapX&&!oldGrid.gapY){
    objects=objects.map(o=>{
      if(!oldGeometry[o.id])return o;
      const n=defaults.objects.find(i=>i.id===o.id);
      return normalizeJournalObject({...o,x:n.x,y:n.y,w:n.w,h:n.h});
    });
  }
  return { version: 2, ...(album?{mode:'album',albumTemplate:member(raw.albumTemplate,ALBUM_TEMPLATES,'duo')}:{}), paper: member(raw.paper,JOURNAL_PAPERS,defaults.paper), background: color(raw.background,defaults.background), ink: color(raw.ink,defaults.ink), fill: member(raw.fill,JOURNAL_FILLS,'split'), showSymbols: raw.showSymbols === true, legendMode: raw.legendMode === 'individual' ? 'individual' : 'group', backdrop, objects };
}
export const layoutImageChars = layout => (Array.isArray(layout?.objects)?layout.objects:[]).reduce((n,o) => n + (['image','photo-frame'].includes(o?.kind) && typeof o.src==='string' ? o.src.length : 0),typeof layout?.backdrop?.src==='string'?layout.backdrop.src.length:0);
export const JOURNAL_IMAGE_BUDGET = MAX_IMAGES_TOTAL;
export const albumReferenceIds=layout=>(Array.isArray(layout?.objects)?layout.objects:[]).filter(o=>o?.kind==='photo-frame'&&typeof o.assetId==='string'&&!o.src).map(o=>o.assetId);

export function cellFill(colors, mode = 'split') {
  const valid = colors.filter(c => HEX.test(c));
  if (!valid.length) return 'transparent';
  if (valid.length === 1 || mode === 'single') return valid[0];
  if (mode === 'gradient') return 'linear-gradient(135deg,' + valid.join(',') + ')';
  if (mode === 'stripes') return 'repeating-linear-gradient(135deg,' + valid.map((c,i)=>c+' '+i*5+'px '+(i+1)*5+'px').join(',') + ')';
  return 'linear-gradient(135deg,' + valid.map((c,i)=>c+' '+i/valid.length*100+'% '+(i+1)/valid.length*100+'%').join(',') + ')';
}
const marksCell = legend => legend.display !== 'emoji';
const marksSymbol = legend => legend.display === 'emoji' || legend.display === 'both';
export function renderLegendGlyph(l) {
  const tint = l.tintSymbol !== false;
  const symbolColor = color(l.symbolColor,'#403b38');
  return '<span class="journal-glyph" aria-hidden="true" style="color:'+symbolColor+'"'+(tint?' data-journal-tint="'+symbolColor+'" data-journal-symbol="'+esc(l.emoji||'•')+'"':'')+'>'+esc(l.emoji||'•')+'</span>';
}
export function renderLegendMark(l, forceSymbol=false) {
  const background = marksCell(l) ? color(l.color,'#a4afc1') : 'transparent';
  return '<span class="journal-legend-mark" style="--mark-bg:'+background+'">'+(marksSymbol(l)||forceSymbol?renderLegendGlyph(l):'')+'</span>';
}
export function composeCell(entry,legends,layout) {
  const byId=new Map(legends.map(l=>[l.id,l]));
  const chosen=(entry?.legendIds||[]).map(id=>byId.get(id)||{label:'Legenda arquivada',emoji:'•',color:'#a4afc1',display:'color'});
  const colors=chosen.filter(marksCell).map(l=>l.color);
  const symbols=chosen.filter(l=>marksSymbol(l)||layout.showSymbols);
  const fill=colors.length?cellFill(colors,layout.fill):entry&&!chosen.length?'#9cae9a':'transparent';
  return {chosen,colors,symbols,fill};
}
const glyphCache=new Map();
export function renderTintedSymbols(root) {
  if(!root?.querySelectorAll||!globalThis.document?.createElement)return;
  for(const node of root.querySelectorAll('[data-journal-tint][data-journal-symbol]')){
    const ink=node.dataset.journalTint, glyph=node.dataset.journalSymbol;
    if(!HEX.test(ink)||!glyph)continue;
    const key=ink+'|'+glyph;
    try{
      let src=glyphCache.get(key);
      if(!src){
        const canvas=document.createElement('canvas');canvas.width=100;canvas.height=100;
        const ctx=canvas.getContext('2d');if(!ctx)continue;
        ctx.font='76px "Segoe UI Emoji", "Noto Color Emoji", "Apple Color Emoji", sans-serif';
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(glyph,50,51,96);
        ctx.globalCompositeOperation='source-in';ctx.fillStyle=ink;ctx.fillRect(0,0,100,100);
        src=canvas.toDataURL('image/png');
        glyphCache.set(key,src);if(glyphCache.size>100)glyphCache.delete(glyphCache.keys().next().value);
      }
      const image=document.createElement('img');image.src=src;image.alt='';image.draggable=false;image.setAttribute('aria-hidden','true');node.replaceChildren(image);
    }catch{ /* The colored text glyph is already a safe fallback. */ }
  }
}
const opts=(obj,value)=>Object.entries(obj).map(([k,label])=>'<option value="'+k+'"'+(value===k?' selected':'')+'>'+esc(label)+'</option>').join('');
const lbl={title:'Título',grid:'Tabela anual',legend:'Legendas',text:'Texto',image:'Imagem','photo-frame':'Foto em moldura',sticker:'Adesivo','legend-item':'Legenda'};
function pageLegends(page){
  const d=page.tracker||createTrackerDefinition();
  const historical=new Set(Object.values(page.trackerEntries||{}).flatMap(e=>e.legendIds||[]));
  return [...d.legends,...(d.archivedLegends||[]).filter(l=>historical.has(l.id))];
}
export function ensureLegendItems(layout,page){
  if(layout.legendMode!=='individual')return layout;
  const legends=pageLegends(page);
  const group=layout.objects.find(o=>o.id==='legend');
  const ids=new Set(layout.objects.filter(o=>o.kind==='legend-item').map(o=>o.legendId));
  for(const [index,l] of legends.entries()){
    if(ids.has(l.id)||layout.objects.length>=MAX_OBJECTS)continue;
    const o=normalizeJournalObject({kind:'legend-item',id:'key-'+l.id,legendId:l.id,x:group.x,y:Math.min(92,group.y+index*5.1),w:group.w,h:4.8,font:group.font,size:group.size,color:group.color,align:group.align,rotation:0,opacity:1});
    if(o)layout.objects.push(o);
  }
  return layout;
}
function visibleObjects(layout,page){
  if(layout.legendMode!=='individual')return layout.objects.filter(o=>o.kind!=='legend-item');
  const ids=new Set(pageLegends(page).map(l=>l.id));
  return layout.objects.filter(o=>o.kind!=='legend'&&(o.kind!=='legend-item'||ids.has(o.legendId)));
}
const monthLetters=['J','F','M','A','M','J','J','A','S','O','N','D'], monthNames=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
export function renderJournalGrid(page, layout, editing, expanded = false) {
  const d=page.tracker || createTrackerDefinition(), all=[...d.legends,...(d.archivedLegends || [])], entries=page.trackerEntries || {};
  const heads=monthLetters.map((m,i)=>'<div class="journal-grid-head" title="'+monthNames[i]+'">'+m+'</div>').join('');
  const cells=Array.from({length:31},(_,i)=>{
    const day=i+1;
    return '<div class="journal-grid-day">'+day+'</div>'+monthLetters.map((_,m)=>{
      const date=buildDateKey(d.year,m,day);
      if (!date) return '<span class="journal-pixel journal-pixel-invalid" aria-hidden="true"></span>';
      const entry=entries[date], {chosen,symbols,fill}=composeCell(entry,all,layout);
      const title=[...chosen.map(l=>l.label),entry?.value!=null?String(entry.value):'',entry?.note].filter(Boolean).join(' · ')||'Sem registro';
      const accessible=esc(day+' de '+monthNames[m]+' de '+d.year+': '+title);
      const overlay=symbols.length?'<span class="journal-overlays" data-dense="'+(symbols.length>1?'true':'false')+'">'+symbols.map(renderLegendGlyph).join('')+'</span>':entry&&!chosen.length?'•':'';
      return editing ? '<span class="journal-pixel" style="--pixel:'+fill+'">'+overlay+'</span>' :
       '<button type="button" class="journal-pixel" data-action="edit-tracker-entry" data-date="'+date+'" style="--pixel:'+fill+'" aria-label="'+accessible+'" title="'+accessible+'" aria-pressed="'+Boolean(entry)+'">'+overlay+'</button>';
    }).join('');
  }).join('');
  const g=normalizeJournalObject(layout.objects?.find(o=>o.id==='grid')||defaultJournalLayout().objects[1]);
  const gapX=expanded?2:g.gapX, gapY=expanded?2:g.gapY;
  return '<div class="journal-grid'+(expanded?' journal-grid-expanded':'')+'" data-gap-x="'+(gapX>0)+'" data-gap-y="'+(gapY>0)+'" style="--cell-gap-x:'+(gapX/10)+'cqw;--cell-gap-y:'+(gapY/10)+'cqw"><span class="journal-grid-corner"></span>'+heads+cells+'</div>';
}
const strokeArt = {
  botanical: '<path d="M51 91C50 63 53 32 49 12M50 69C35 58 26 42 16 35M52 61C64 49 80 42 83 27M49 44C38 33 29 21 31 12M50 35C57 22 65 13 77 10"/><path d="M50 69C36 73 17 56 16 35C35 40 48 52 50 69ZM52 61C56 41 68 26 83 27C84 45 67 59 52 61ZM49 44C33 36 25 22 31 12C45 19 51 30 49 44ZM50 35C49 18 61 9 77 10C73 24 63 33 50 35Z"/><path d="M49 13C37 7 41 0 49 5C57 0 62 7 49 13Z"/>',
  heart: '<path d="M50 85C33 67 9 48 9 29C9 5 36 3 50 25C64 3 91 5 91 29C91 48 67 67 50 85Z"/>',
  sparkle:'<path d="M45 7Q46 42 76 45Q46 47 45 81Q43 47 12 45Q43 42 45 7ZM79 55Q80 72 94 74Q80 76 79 92Q78 76 64 74Q78 72 79 55ZM17 10v17M9 18h16"/>',
  moon:'<path d="M72 13A41 41 0 1 0 87 78A38 38 0 0 1 72 13Z"/><path d="m81 15 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>',
  flower:'<path d="M50 42C26 12 65 0 65 33C95 10 107 49 75 55C99 84 62 103 50 72C23 100 4 69 32 55C1 46 18 12 50 42Z"/><circle cx="52" cy="55" r="10"/>',
  ribbon:'<path d="M48 44C29 18 8 8 10 34C11 55 27 59 48 52M52 44C71 18 92 8 90 34C89 55 73 59 52 52M45 53L28 90 47 82 50 58 64 88 78 82 55 53M46 44Q50 42 54 44L54 53Q50 56 46 53Z"/>'
};
const roseStickerFiles={'rose-bow':'rose-bow.svg','rose-floral':'rose-floral.svg'};
const stickerMarkup=o=>roseStickerFiles[o.sticker]?'<img src="./assets/'+roseStickerFiles[o.sticker]+'" alt="'+esc(STICKERS[o.sticker])+'" draggable="false">':'<svg viewBox="0 0 100 100" role="img" aria-label="'+esc(STICKERS[o.sticker])+'" fill="none" stroke="'+o.color+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+strokeArt[o.sticker]+'</svg>';
function renderObject(o,page,layout,editing,selected,assetMap){
  const style='left:'+o.x+'%;top:'+o.y+'%;width:'+o.w+'%;height:'+o.h+'%;--tilt:'+o.rotation+'deg;--item-opacity:'+o.opacity+';--item-color:'+(o.color||layout.ink)+';--item-size:'+(o.size||3)+'cqw;--align:'+(o.align||'left');
  let content='';
  if(o.kind==='title'||o.kind==='text') content='<div class="journal-writing font-'+o.font+'">'+esc(o.kind==='title'?page.title:o.text).replace(/\n/g,'<br>')+'</div>';
  if(o.kind==='grid') content=renderJournalGrid(page,layout,editing);
  if(o.kind==='legend'){
    const all=pageLegends(page);
    content='<div class="journal-legend font-'+o.font+'"><strong>Legenda</strong>'+all.map(l=>'<div class="journal-key">'+renderLegendMark(l,layout.showSymbols)+'<span>'+esc(l.label)+'</span></div>').join('')+'</div>';
  }
  if(o.kind==='legend-item'){
    const l=pageLegends(page).find(l=>l.id===o.legendId);
    if(l)content='<div class="journal-legend font-'+o.font+'"><div class="journal-key">'+renderLegendMark(l,layout.showSymbols)+'<span>'+esc(l.label)+'</span></div></div>';
  }
  if(o.kind==='sticker') content=stickerMarkup(o);
  if(o.kind==='photo-frame'){const src=o.src||assetMap?.get(o.assetId);content='<div class="album-photo-frame frame-'+o.frame+'" data-photo-fit="'+o.fit+'"><div class="album-photo-inner">'+(src?'<img src="'+src+'" alt="'+esc(o.alt||'Foto do álbum')+'" draggable="false">':'<span class="album-photo-placeholder">'+icon('image',21)+'<span>'+(o.assetId?'Foto não encontrada na biblioteca':'Sua fotografia aqui')+'</span></span>')+'</div>'+(o.caption||o.frame==='polaroid'?'<p class="album-photo-caption">'+esc(o.caption||'')+'</p>':'')+'</div>';}
  if(o.kind==='image') content='<img '+(o.stickerImage?'class="journal-image-sticker" ':'')+'src="'+o.src+'" alt="'+esc(o.alt||'Imagem da página')+'" draggable="false">';
  return '<div class="journal-object journal-object--'+o.kind+(editing?' is-editable':'')+(editing&&selected===o.id?' is-selected':'')+'" data-journal-id="'+esc(o.id)+'" style="'+style+'"><div class="journal-object-content">'+content+'</div>'+(editing?'<span class="journal-resize" aria-hidden="true"></span>':'')+'</div>';
}
const btn=(action,label,extra='')=>'<button type="button" class="journal-button" data-action="'+action+'" '+extra+'>'+label+'</button>';
const field=(name,label,control)=>'<label class="journal-field"><span>'+label+'</span>'+control+'</label>';
const input=(name,value,min,max,step=1)=>'<input data-journal-field="'+name+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'">';
const select=(name,obj,value)=>'<select data-journal-field="'+name+'">'+opts(obj,value)+'</select>';
const colorInput=(name,value)=>'<input data-journal-field="'+name+'" type="color" value="'+value+'">';
function backdropControls(layout){
  const b=layout.backdrop;
  return '<div class="journal-backdrop-controls"><h4>Imagem de fundo da folha</h4>'+btn('journal-background',b?'Trocar imagem de fundo':'＋ Importar plano de fundo')+
    (b?field('backdropFit','Ajustar imagem',select('backdropFit',BACKDROP_FITS,b.fit))+field('backdropOpacity','Opacidade do fundo (%)',input('backdropOpacity',Math.round(b.opacity*100),5,100))+btn('journal-clear-backdrop','Remover imagem de fundo'):'')+
    '<p>O fundo fica atrás da tabela, das legendas e dos adesivos, sem interferir nos registros.</p></div>';
}
function inspector(page,layout,state){
  const album=page.type==='gallery',visible=visibleObjects(layout,page);
  const o=visible.find(i=>i.id===state.selected)||visible[0];
  const core=CORE_IDS.includes(o.id)||o.kind==='legend-item', text=['title','text','legend','legend-item'].includes(o.kind);
  let settings='';
  if(o.kind==='title'||o.kind==='text') settings+=field('text',o.kind==='title'?'Título da página':'Seu texto','<textarea rows="2" maxlength="'+(o.kind==='title'?90:500)+'" data-journal-field="text">'+esc(o.kind==='title'?page.title:o.text)+'</textarea>');
  if(text) settings+=field('font','Fonte',select('font',JOURNAL_FONTS,o.font))+field('size','Tamanho',input('size',o.size,1.3,14,.2))+field('color','Cor',colorInput('color',o.color))+field('align','Alinhamento',select('align',{left:'Esquerda',center:'Centro',right:'Direita'},o.align));
  if(o.kind==='sticker')settings+=field('sticker','Desenho',select('sticker',STICKERS,o.sticker))+(roseStickerFiles[o.sticker]?'':field('color','Cor',colorInput('color',o.color)));
  if(o.kind==='grid'){
    const m=gridMetrics(o),r=n=>Math.round(n*10)/10;
    settings+='<div class="journal-grid-controls"><p>Controle cada quadrado de forma independente. Os valores são em pixels na folha a 100%.</p><div class="journal-field-grid">'+
      field('colWidth','Largura das colunas (px)',input('colWidth',r(m.colWidth),12,76,.1))+
      field('rowHeight','Altura das linhas (px)',input('rowHeight',r(m.rowHeight),12,44,.1))+
      field('gapX','Espaço horizontal (px)',input('gapX',r(m.gapX),0,16,.1))+
      field('gapY','Espaço vertical (px)',input('gapY',r(m.gapY),0,16,.1))+'</div>'+
      '<p>O conteúdo e as marcações são preservados ao redimensionar a tabela.</p></div>';
  }
  if(o.kind==='photo-frame')settings+=btn('journal-replace-photo',o.src||o.assetId?'Trocar fotografia':'Escolher fotografia')+(o.src||o.assetId?btn('journal-clear-photo','Retirar foto da moldura')+(o.assetId?'<p class="album-link-note">Usa a foto da biblioteca sem duplicar o arquivo.</p>':btn('journal-save-asset','Guardar foto na biblioteca')):'')+field('frame','Moldura',select('frame',ALBUM_FRAMES,o.frame))+field('fit','Encaixe da foto',select('fit',{cover:'Preencher',contain:'Imagem inteira'},o.fit))+field('caption','Legenda da foto','<textarea rows="2" maxlength="250" data-journal-field="caption">'+esc(o.caption||'')+'</textarea>')+field('alt','Descrição da foto','<input maxlength="100" data-journal-field="alt" value="'+esc(o.alt||'')+'">');
  if(o.kind==='image')settings+=field('alt','Descrição da imagem','<input data-journal-field="alt" maxlength="100" value="'+esc(o.alt)+'">')+btn('journal-toggle-sticker',o.stickerImage?'Sem contorno':'Contorno de adesivo')+btn('journal-save-asset','Guardar na biblioteca');
  return '<aside class="journal-inspector'+(o.kind==='grid'?' is-grid-selected':'')+'"><div class="journal-inspector-section"><h3>Papel &amp; estilo</h3>'+field('symbol','Ícone da página','<select data-journal-field="symbol">'+symbolOptions(page.symbol)+'</select>')+field('paper','Textura',select('paper',JOURNAL_PAPERS,layout.paper))+field('background','Cor do papel',colorInput('background',layout.background))+backdropControls(layout)+(album?'':field('ink','Cor da tabela',colorInput('ink',layout.ink))+field('fill','Múltiplas cores',select('fill',JOURNAL_FILLS,layout.fill))+field('legendMode','Posição das legendas',select('legendMode',{group:'Juntas em um bloco',individual:'Cada legenda separada'},layout.legendMode))+'<label class="journal-check"><input type="checkbox" data-journal-field="showSymbols" '+(layout.showSymbols?'checked':'')+'> Mostrar também símbolos das legendas de cor</label>')+'</div><div class="journal-inspector-section"><h3>Camadas</h3><select data-journal-field="layer" aria-label="Selecionar camada">'+visible.map(i=>'<option value="'+esc(i.id)+'" '+(i.id===o.id?'selected':'')+'>'+esc(lbl[i.kind]+(i.kind==='text'?' · '+i.text.slice(0,20):i.kind==='sticker'?' · '+STICKERS[i.sticker]:i.kind==='legend-item'?' · '+(pageLegends(page).find(l=>l.id===i.legendId)?.label||'') :''))+'</option>').join('')+'</select><h4>'+lbl[o.kind]+'</h4>'+settings+'<div class="journal-field-grid">'+field('x','X (%)',input('x',Math.round(o.x*10)/10,0,100,.5))+field('y','Y (%)',input('y',Math.round(o.y*10)/10,0,100,.5))+field('w','Largura (%)',input('w',Math.round(o.w*100)/100,o.kind==='image'?.01:5,100,.01))+field('h','Altura (%)',input('h',Math.round(o.h*100)/100,o.kind==='image'?.01:4,100,.01))+'</div>'+ (o.kind!=='grid'?field('rotation','Giro (°)',input('rotation',o.rotation,-180,180)): '')+(!core?field('opacity','Opacidade (%)',input('opacity',Math.round(o.opacity*100),10,100)): '')+'<div class="journal-actions">'+btn('journal-front','Trazer à frente')+btn('journal-back','Enviar atrás')+(!core?btn('journal-duplicate','Duplicar')+btn('journal-delete','Excluir'):'')+'</div></div></aside>';
}
export function renderJournalPage(page,state={},assets) {
  state=state||{};
  if(page.type==='gallery')return renderAlbumPage(page,state,assets);
  const d=page.tracker||createTrackerDefinition(), l=ensureLegendItems(normalizeJournalLayout(page.journal),page), editing=!!state.editing, selected=state.selected||'title', year=d.year, zoom=state.zoom!==false, focused=!!state.focusGrid&&!editing;
  return '<section class="journal-workspace"><div class="journal-toolbar"><div class="journal-year">'+btn('tracker-year','‹','data-delta="-1" aria-label="Ano anterior"'+(year<=1900?' disabled':''))+'<strong>'+year+'</strong>'+btn('tracker-year','›','data-delta="1" aria-label="Próximo ano"'+(year>=2100?' disabled':''))+'<small>'+countTrackerDays(page.trackerEntries,year)+' dias registrados</small></div><div class="journal-actions">'+btn('edit-tracker-settings','Configurar registros')+(!editing?btn('journal-focus',focused?'Voltar à folha':'Marcar dias · ampliado','data-emphasis="true"'):'')+(!focused?btn('journal-zoom',zoom?'Ver folha inteira':'Ampliar folha'):'')+(!editing?btn('journal-grid-settings','Ajustar tabela'):'')+btn('journal-toggle',editing?'✓ Concluir edição':'✎ Personalizar página',editing?'data-emphasis="true"':'')+'</div></div>'+
  (editing?'<div class="journal-tool-strip">'+btn('journal-new-text','＋ Texto')+btn('journal-new-sticker','＋ Adesivo') +btn('journal-image','＋ Imagem')+btn('journal-cutout-image','✂ Adesivo da foto')+btn('journal-background','＋ Fundo')+renderAssetPicker(assets,'journal')+'<input hidden id="journal-sticker-file" type="file" accept="image/png,image/jpeg,image/webp"><input hidden id="journal-background-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><input hidden id="journal-image-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif">'+btn('journal-undo','↶ Desfazer',state.undo?.length?'':'disabled')+btn('journal-redo','↷ Refazer',state.redo?.length?'':'disabled')+'<span>Arraste os elementos ou use os controles para posicioná-los.</span></div>':'<p class="journal-read-hint">Toque em um quadradinho para registrar o dia. Personalize a folha quando quiser.</p>')+
  (focused?'<div class="journal-focus-view"><h2>Seu ano, no seu ritmo</h2><p>Quadrados maiores para registrar com facilidade. Arraste para percorrer a tabela; este modo não muda a estética da folha.</p><div class="journal-paper-scroll journal-focus-scroll" data-page="'+esc(page.id)+':focus" style="--paper:'+l.background+';--ink:'+l.ink+'">'+renderJournalGrid(page,l,false,true)+'</div></div>':
  '<div class="journal-layout '+(editing?'is-editing'+(selected==='grid'?' is-grid-editing':''):'')+'"><div class="journal-paper-scroll" data-page="'+esc(page.id)+'"><div class="journal-paper paper-'+l.paper+(zoom?' is-zoomed':!editing?' is-fitted':'')+'" style="--paper:'+l.background+';--ink:'+l.ink+'">'+renderBackdrop(l.backdrop)+visibleObjects(l,page).map(o=>renderObject(o,page,l,editing,selected)).join('')+'</div></div>'+(editing?inspector(page,l,{...state,selected}):'')+'</div>')+'<p class="journal-read-hint">A página e os registros são salvos neste aparelho.</p></section>';
}

export function renderAlbumPage(page,state={},assets){
  const l=normalizeJournalLayout(page.journal,'album'),editing=!!state.editing,selected=state.selected||'title',zoom=state.zoom!==false,assetMap=new Map(normalizeAssets(assets).items.map(item=>[item.id,item.src]));
  return '<section class="journal-workspace album-workspace"><div class="journal-toolbar"><div class="album-toolbar-heading"><strong>'+icon('image',17)+' Álbum de memórias</strong><small>'+l.objects.filter(o=>o.kind==='photo-frame'&&(o.src||o.assetId)||o.kind==='image').length+' fotos e imagens</small></div><div class="journal-actions">'+btn('journal-zoom',zoom?'Ver folha inteira':'Ampliar folha')+btn('journal-toggle',editing?'✓ Concluir edição':'✎ Personalizar página',editing?'data-emphasis="true"':'')+'</div></div>'+
   (editing?'<div class="journal-tool-strip album-tool-strip"><label class="album-template-picker"><span>Composição</span><select data-journal-field="albumTemplate" aria-label="Composição do álbum">'+opts(ALBUM_TEMPLATES,l.albumTemplate)+'</select></label>'+btn('journal-new-photo-frame','＋ Moldura')+btn('journal-image','＋ Foto')+btn('journal-new-text','＋ Texto')+btn('journal-new-sticker','＋ Adesivo')+btn('journal-cutout-image','✂ Adesivo da foto')+btn('journal-background','＋ Fundo')+renderAssetPicker(assets,'album')+'<input hidden id="journal-sticker-file" type="file" accept="image/png,image/jpeg,image/webp"><input hidden id="journal-background-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><input hidden id="journal-image-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif">'+btn('journal-undo','↶ Desfazer',state.undo?.length?'':'disabled')+btn('journal-redo','↷ Refazer',state.redo?.length?'':'disabled')+'<span>Selecione uma moldura para colocar ou trocar a foto. Arraste e decore do seu jeito.</span></div>':'<p class="journal-read-hint">Suas memórias, em uma folha. Personalize para preencher as molduras com fotografias do aparelho ou da sua biblioteca.</p>')+
   '<div class="journal-layout '+(editing?'is-editing':'')+'"><div class="journal-paper-scroll" data-page="'+esc(page.id)+'"><div class="journal-paper album-paper paper-'+l.paper+(zoom?' is-zoomed':!editing?' is-fitted':'')+'" style="--paper:'+l.background+';--ink:'+l.ink+'">'+renderBackdrop(l.backdrop)+visibleObjects(l,page).map(o=>renderObject(o,page,l,editing,selected,assetMap)).join('')+'</div></div>'+(editing?inspector(page,l,{...state,selected}):'')+'</div><p class="journal-read-hint">Fotos, legendas e decoração ficam salvas neste aparelho.</p></section>';
}
function setAlbumPhoto(layout,selection,{src,assetId,alt,ratio}){
 const stored=layout.objects.find(o=>o.id===selection&&o.kind==='photo-frame');
 if(stored){delete stored.src;delete stored.assetId;if(assetId)stored.assetId=assetId;else stored.src=src;stored.alt=alt||'Foto do álbum';return stored.id;}
 if(layout.objects.length>=MAX_OBJECTS)throw Error('A página atingiu o limite de elementos.');
 const {w,h}=fitImageBox(ratio,{surfaceRatio:JOURNAL_SURFACE_RATIO,maxW:48,maxH:48});
 const id=uid(),frame=normalizeJournalObject({id,kind:'photo-frame',src,assetId,alt,x:50-w/2,y:52-h/2,w,h,frame:'paper',fit:'contain',caption:'',rotation:0,opacity:1});
 if(!frame)throw Error('Não foi possível preparar a foto.');
 layout.objects.push(frame);return id;
}

export function planAlbumPhotoSource(section,prepared,name='Foto do álbum'){
 const existing=normalizeAssets(section).items.find(a=>a.kind==='image'&&a.src===prepared.src);
 if(existing)return {assetId:existing.id,ratio:existing.ratio,alt:existing.name};
 const asset={id:'asset-'+uid(),name:String(name||'Foto do álbum').slice(0,80),kind:'image',ratio:prepared.ratio,src:prepared.src,tags:['álbum']};
 try{putAsset(section,asset);return {assetId:asset.id,ratio:asset.ratio,alt:asset.name,newAsset:asset};}
 catch{return {src:prepared.src,ratio:prepared.ratio,alt:asset.name};}
}

export function fittedSheetWidth({viewportBottom,scrollTop,padding=0,availableWidth=700}){
  const remain=Math.max(0,Number(viewportBottom)-Math.max(0,Number(scrollTop)||0)-Math.max(0,Number(padding)||0)-14);
  return Math.max(0,Math.min(700,Math.max(0,availableWidth),Math.max(160,Math.floor(remain*0.7))));
}
export function fitJournalToViewport(root){
  const paper=root.querySelector?.('.journal-paper.is-fitted');
  if(!paper||typeof window==='undefined'||typeof getComputedStyle!=='function')return false;
  const scroll=paper.closest('.journal-paper-scroll'),box=scroll?.getBoundingClientRect();
  if(!scroll||!box)return false;
  const style=getComputedStyle(scroll),top=parseFloat(style.paddingTop)||0,bottom=parseFloat(style.paddingBottom)||0;
  const horizontal=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0);
  const nav=root.querySelector('.mobile-nav'),navBox=nav?.getBoundingClientRect();
  const height=window.visualViewport?.height||window.innerHeight;
  const viewportBottom=navBox?.height>0&&getComputedStyle(nav).display!=='none'?Math.min(height,navBox.top):height;
  const width=fittedSheetWidth({viewportBottom,scrollTop:box.top,padding:top+bottom,availableWidth:scroll.clientWidth-horizontal});
  if(width>0)paper.style.setProperty('--journal-fit-width',width+'px');
  return true;
}

export function createJournalEditor(app,{getPage,getNotebook,store,view,render,showToast,saveLibraryAsset}) {
  const state=()=>view.journal||(view.journal={editing:false,selected:'title',zoom:true,focusGrid:false,undo:[],redo:[]});
  const current=()=>{const book=getNotebook(view.notebookId);const page=getPage(book,view.pageId);return page?.type==='tracker'?{book,page,layout:ensureLegendItems(normalizeJournalLayout(page.journal),page)}:page?.type==='gallery'?{book,page,layout:normalizeJournalLayout(page.journal,'album')}:null;};
  const snapshot=c=>({layout:normalizeJournalLayout(c.page.journal,c.page.type==='gallery'?'album':'tracker'),title:c.page.title,symbol:c.page.symbol||''});
  function save(c,layout,patch={},history=true){
    const s=state();
    try{
      store.updateTrackerLayout(c.book.id,c.page.id,layout,patch);
      if(history){s.undo.push(snapshot(c));if(s.undo.length>25)s.undo.shift();s.redo=[];}
      render();return true;
    }catch(e){showToast(e.message||'Não foi possível salvar a página.');return false;}
  }
  function handler(button){
    const s=state(), c=current(), a=button.dataset.action;
    if(!c)return;
    if(a==='journal-toggle'){s.editing=!s.editing;s.selected='title';s.focusGrid=false;s.zoom=!s.editing;render();return;}
    if(a==='journal-grid-settings'){s.editing=true;s.selected='grid';s.focusGrid=false;s.zoom=false;render();return;}
    if(a==='journal-focus'&&!s.editing){s.focusGrid=!s.focusGrid;render();return;}
    if(a==='journal-zoom'){s.zoom=s.zoom===false;render();if(!s.zoom&&!s.editing){const paperScroll=app.querySelector?.('.journal-paper-scroll');if(paperScroll){paperScroll.scrollTop=0;paperScroll.scrollLeft=0;}fitJournalToViewport(app);}return;}
    if(!s.editing)return;
    if(a==='journal-cutout-image'){app.querySelector('#journal-sticker-file')?.click();return;}
    if(a==='journal-image'||a==='journal-replace-photo'){app.querySelector('#journal-image-file')?.click();return;}
    if(a==='journal-background'){app.querySelector('#journal-background-file')?.click();return;}
    if(a==='journal-clear-backdrop'){c.layout.backdrop=null;save(c,c.layout);return;}
    if(a==='journal-undo'||a==='journal-redo'){
      const from=a==='journal-undo'?s.undo:s.redo,to=a==='journal-undo'?s.redo:s.undo, item=from.at(-1);
      if(item&&save(c,item.layout,{title:item.title,symbol:item.symbol},false)){from.pop();to.push(snapshot(c));render();}
      return;
    }
    let l=c.layout, o=l.objects.find(i=>i.id===s.selected)||l.objects[0];
    if(a==='journal-save-asset'&&['image','photo-frame'].includes(o.kind)&&o.src&&saveLibraryAsset){saveLibraryAsset(o.src,{name:o.alt||'Elemento da folha',kind:o.stickerImage?'sticker':'image'}).then(()=>showToast('Elemento guardado na biblioteca.')).catch(e=>showToast(e.message));return;}
    if(a==='journal-clear-photo'&&o.kind==='photo-frame'){delete o.src;delete o.assetId;delete o.alt;save(c,l);return;}
    if(a==='journal-toggle-sticker'&&o.kind==='image'){if(o.stickerImage)delete o.stickerImage;else o.stickerImage=true;save(c,l);return;}
    if(a==='journal-new-photo-frame'||a==='journal-new-text'||a==='journal-new-sticker'||a==='journal-duplicate'){
      if(l.objects.length>=MAX_OBJECTS){showToast('A página atingiu o limite de elementos.');return;}
      if(a==='journal-duplicate'&&(CORE_IDS.includes(o.id)||o.kind==='legend-item'))return;
      const next=normalizeJournalObject(a==='journal-duplicate'?{...o,id:uid(),x:o.x+3,y:o.y+3}:a==='journal-new-photo-frame'?{kind:'photo-frame',id:uid(),x:25,y:27,w:50,h:44,frame:'polaroid',fit:'cover',caption:''}:a==='journal-new-text'?{kind:'text',id:uid(),text:'Meu texto',x:56,y:58,w:36,h:9,font:'lettering',size:4,color:'#66504b'}:{kind:'sticker',id:uid(),sticker:'flower',x:59,y:64,w:25,h:18,color:'#b47e83'});
      s.selected=next.id;l.objects.push(next);
    }else if(a==='journal-delete'){
      if((CORE_IDS.includes(o.id)||o.kind==='legend-item'))return;
      l.objects=l.objects.filter(i=>i.id!==o.id);s.selected='title';
    }else if(a==='journal-front'||a==='journal-back'){
      l.objects=l.objects.filter(i=>i.id!==o.id);a==='journal-front'?l.objects.push(o):l.objects.unshift(o);
    }else return;
    save(c,l);
  }
  app.addEventListener('click',e=>{
    const picker=e.target?.closest?.('[data-asset-pick][data-asset-picker-mode="journal"],[data-asset-pick][data-asset-picker-mode="album"]');if(!picker||!state().editing)return;e.preventDefault();
    const c=current();if(!c)return;const a=normalizeAssets(store.getState().life?.assets).items.find(x=>x.id===picker.dataset.assetPick);if(!a)return;
    if(c.page.type==='gallery'&&a.kind!=='sticker'){try{state().selected=setAlbumPhoto(c.layout,state().selected,{assetId:a.id,alt:a.name,ratio:a.ratio});save(c,c.layout);}catch(e){showToast(e.message);}return;}
    if(c.layout.objects.length>=MAX_OBJECTS){showToast('A página atingiu o limite de elementos.');return;}
    const {w,h}=fitImageBox(a.ratio,{surfaceRatio:JOURNAL_SURFACE_RATIO,maxW:45,maxH:45});
    const o=normalizeJournalObject({id:uid(),kind:'image',src:a.src,alt:a.name,imageRatio:a.ratio,stickerImage:a.kind==='sticker',x:50-w/2,y:60-h/2,w,h,rotation:0,opacity:1});
    if(o){state().selected=o.id;c.layout.objects.push(o);save(c,c.layout);}
  });
  app.addEventListener('change',async e=>{
    const t=e.target,s=state(),c=current();
    if(!c||!s.editing)return;
    if(['journal-image-file','journal-background-file','journal-sticker-file'].includes(t.id)){
      const background=t.id==='journal-background-file',cutout=t.id==='journal-sticker-file';
      const file=t.files?.[0];if(!file)return;
      const target={book:c.book.id,page:c.page.id};
      try{
        const prepared=background?{src:await prepareImage(file,true)}:await prepareAssetImage(file,{cutout}),src=prepared.src;
        const latest=current();if(!latest||latest.book.id!==target.book||latest.page.id!==target.page||!state().editing)return;
        if(background){
          latest.layout.backdrop={src,fit:latest.layout.backdrop?.fit||'cover',opacity:latest.layout.backdrop?.opacity??.70};
          save(latest,latest.layout);return;
        }
        if(latest.page.type==='gallery'&&!cutout){const plan=planAlbumPhotoSource(store.getState().life?.assets,prepared,file.name);s.selected=setAlbumPhoto(latest.layout,s.selected,plan);save(latest,latest.layout,plan.newAsset?{albumAsset:plan.newAsset}:{});return;}
        if(latest.layout.objects.length>=MAX_OBJECTS)throw new Error('A página atingiu o limite de elementos.');
        const {w,h}=fitImageBox(prepared.ratio,{surfaceRatio:JOURNAL_SURFACE_RATIO,maxW:45,maxH:45});
        const image=normalizeJournalObject({id:uid(),kind:'image',src,alt:file.name,imageRatio:prepared.ratio,stickerImage:cutout||prepared.hasAlpha,x:50-w/2,y:60-h/2,w,h,rotation:0,opacity:1});
        if(!image)throw new Error('Não foi possível preparar a imagem.');
        s.selected=image.id;latest.layout.objects.push(image);save(latest,latest.layout);
      }catch(err){showToast(err.message||'Não foi possível importar a imagem.');}finally{t.value='';}
      return;
    }
    const key=t.dataset.journalField;if(!key)return;
    const l=c.layout,val=t.type==='checkbox'?t.checked:t.value;
    if(key==='layer'){s.selected=String(val);render();return;}
    if(key==='albumTemplate'&&c.page.type==='gallery'){s.selected='title';save(c,applyAlbumTemplate(l,val));return;}
    if(key==='backdropFit'||key==='backdropOpacity'){
      if(!l.backdrop||val==='')return;
      if(key==='backdropFit')l.backdrop.fit=val;else l.backdrop.opacity=Number(val)/100;
      save(c,l);return;
    }
    if(key==='symbol'){save(c,l,{symbol:normalizePageSymbol(val)});return;}
    if(['paper','background','ink','fill','showSymbols','legendMode'].includes(key)){l[key]=val;if(key==='legendMode'){s.selected='title';ensureLegendItems(l,c.page);}save(c,l);return;}
    const o=l.objects.find(i=>i.id===s.selected)||l.objects[0];
    if(o.kind==='grid'&&['colWidth','rowHeight','gapX','gapY'].includes(key)){
      if(val==='')return;
      l.objects=l.objects.map(i=>i.id===o.id?resizeGrid(o,{[key]:Number(val)}):i);
      save(c,l);return;
    }
    if(key==='text'&&o.kind==='title'){save(c,l,{title:txt(val,90).trim()||'Minha página'});return;}
    if(['x','y','w','h','rotation','size','opacity'].includes(key)&&val==='')return;
    if(key==='opacity')o.opacity=Number(val)/100;
    else if(o.kind==='image'&&o.imageRatio&&['w','h'].includes(key))Object.assign(o,resizeImageBox(o,{[key]:Number(val)},{surfaceRatio:JOURNAL_SURFACE_RATIO}));
    else if(['x','y','w','h','rotation','size','color','font','align','text','sticker','alt','caption','frame','fit'].includes(key))o[key]=val;
    else return;
    save(c,l);
  });
  let drag=null;
  app.addEventListener('pointerdown',e=>{
    if(!state().editing||e.button>0)return;
    const node=e.target.closest('[data-journal-id]');if(!node)return;
    const c=current(),o=c?.layout.objects.find(i=>i.id===node.dataset.journalId);
    const paper=node.closest('.journal-paper'),rect=paper?.getBoundingClientRect();if(!o||!rect?.width||!rect.height)return;
    e.preventDefault();
    state().selected=o.id;
    paper.querySelectorAll('.journal-object.is-selected').forEach(n=>n.classList.remove('is-selected'));node.classList.add('is-selected');
    drag={pointer:e.pointerId, node,paper,rect,o:{...o},x:e.clientX,y:e.clientY,resize:!!e.target.closest('.journal-resize'),next:{...o},moved:false};
    node.setPointerCapture?.(e.pointerId);
  });
  app.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const d=drag,dx=(e.clientX-d.x)*100/d.rect.width,dy=(e.clientY-d.y)*100/d.rect.height;
    d.moved ||= Math.abs(e.clientX-d.x)+Math.abs(e.clientY-d.y)>3;
    d.next=normalizeJournalObject(d.resize?(d.o.kind==='image'&&d.o.imageRatio?resizeImageBox(d.o,{w:d.o.w+dx,h:d.o.h+dy},{surfaceRatio:JOURNAL_SURFACE_RATIO}):{...d.o,w:Math.min(100-d.o.x,d.o.w+dx),h:Math.min(100-d.o.y,d.o.h+dy)}):{...d.o,x:d.o.x+dx,y:d.o.y+dy});
    for(const [key,prop] of [['x','left'],['y','top'],['w','width'],['h','height']])d.node.style[prop]=d.next[key]+'%';
  });
  function finish(e,cancel=false){
    if(!drag||e.pointerId!==drag.pointer)return;
    const d=drag;drag=null;const c=current();
    if(!c||cancel||!d.moved){render();return;}
    c.layout.objects=c.layout.objects.map(o=>o.id===d.next.id?d.next:o);
    if(!save(c,c.layout))render();
  }
  app.addEventListener('pointerup',e=>finish(e));app.addEventListener('pointercancel',e=>finish(e,true));
  return handler;
}
async function prepareImage(file,background=false){
  if(!file.type.startsWith('image/')||file.type==='image/svg+xml'||file.size>30*1024*1024)throw new Error('Escolha uma foto PNG, JPG ou WebP de até 30 MB.');
  const url=URL.createObjectURL(file),image=new Image();
  try{
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Formato de imagem não suportado.'));image.src=url;});
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Não foi possível processar a imagem.');
    for(const max of (background?[1200,960,720,540,360]:[640,480,360,256])){
      const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for(const q of [.82,.65,.48]){const src=canvas.toDataURL('image/webp',q);if(src.length<=(background?MAX_BACKDROP:MAX_IMAGE)&&DATA_IMAGE.test(src))return src;}
    }
    throw new Error('A imagem é grande demais. Experimente uma foto menor.');
  }finally{URL.revokeObjectURL(url);}
}


