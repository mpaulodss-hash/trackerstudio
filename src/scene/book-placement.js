import {escapeHtml as esc,icon} from '../ui/icons.js';
import {renderRoseBook} from '../ui/notebook-art.js';

export const BOOK_PLACEMENT_MODES=Object.freeze({desk:'Solto na mesa',pile:'Pilha na mesa',shelf:'Em pé na estante'});
export const BOOK_PILE_IDS=Object.freeze(['a','b','c','d']);
const PILE_POINTS=Object.freeze({a:[37,81],b:[54,82],c:[71,79],d:[48,70]});
export const SHELF_COLUMNS=8;
export const SHELF_ROWS=3;
export const SHELF_CAPACITY=SHELF_ROWS*SHELF_COLUMNS;
const SHELF_BOUNDS=Object.freeze({classic:[.335,.628,.923],arch:[.345,.61,.897],cottage:[.336,.595,.876]});
const clamp=(v,min,max,f)=>v!=null&&v!==''&&Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):f;
const validMode=v=>Object.hasOwn(BOOK_PLACEMENT_MODES,v);
const queryText=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const pileId=v=>BOOK_PILE_IDS.includes(v)?v:'a';
const pileName=v=>'Pilha '+pileId(v).toUpperCase();
const hex=v=>/^#[\da-f]{6}$/i.test(v||'')?v:'#bca99c';
const safeId=v=>esc(v||'');
const isBook=o=>o?.type==='notebook';
const placementOf=o=>normalizeBookPlacement(o?.placement);
const modeOf=o=>placementOf(o)?.mode||'desk';
const activeBook=(state,id)=>state.notebooks?.find(b=>b.id===id&&!b.archived);
function homeOf(value,fallback={}){return {x:clamp(value?.x,0,100,clamp(fallback.x,0,100,50)),y:clamp(value?.y,0,100,clamp(fallback.y,0,100,76)),scale:clamp(value?.scale,.65,1.5,clamp(fallback.scale,.65,1.5,1)),rotation:clamp(value?.rotation,-360,360,clamp(fallback.rotation,-360,360,0))};}

/**
 * Only validated placement metadata is stored on existing independent notebook
 * objects. Desk coordinates are retained separately for reversibility.
 * Missing/invalid placements remain legacy flat books.
 */
export function normalizeBookPlacement(raw, fallback={}){
  if(!raw||!validMode(raw.mode)||raw.mode==='desk')return null;
  const home=homeOf(raw.home,fallback);
  if(raw.mode==='shelf')return {mode:'shelf',slot:Math.round(clamp(raw.slot,0,SHELF_CAPACITY-1,0)),home};
  return {mode:'pile',pile:pileId(raw.pile),order:Math.round(clamp(raw.order,0,99,0)),home};
}
function withPlacement(o,p){return p?{...o,placement:p}:{...o};}
export function forgetBookPlacement(o){
 const {placement,...rest}=o||{};
 return rest;
}
function geometryField(o,key,f){return clamp(o[key],key==='scale'?.65:key==='rotation'?-360:0,key==='scale'?1.5:key==='rotation'?360:100,f);}
export function shelfSlotPosition(shelf={},slot=0,bookScale=1){
  const s=Math.round(clamp(slot,0,SHELF_CAPACITY-1,0)), row=Math.floor(s/SHELF_COLUMNS), col=s%SHELF_COLUMNS;
  const bounds=SHELF_BOUNDS[shelf.variant]||SHELF_BOUNDS.classic, factor=geometryField(shelf,'scale',1);
  // Fixture sprite occupies 22% world width and 58% world height. Centers
  // sit over each shelf board (with inner frame margins) rather than floating.
  const dx=((col-(SHELF_COLUMNS-1)/2)*2.02)*factor,dy=((bounds[row]-.5)*58 - 5.4*Math.min(1.06,clamp(bookScale,.65,1.5,1)))*factor;
  const theta=geometryField(shelf,'rotation',0)*Math.PI/180;
  // Typical panoramic width/height is at least 1.7; this compensates for
  // non-square world percentages when the cabinet is turned.
  const aspect=1.7,rx=dx*Math.cos(theta)-dy/aspect*Math.sin(theta),ry=dx*aspect*Math.sin(theta)+dy*Math.cos(theta);
  return {x:clamp(geometryField(shelf,'x',14)+rx,0,100,14),y:clamp(geometryField(shelf,'y',34)+ry,0,100,34)};
}
function usedShelfSlots(objects,except){
 const used=new Set();
 for(const o of Object.values(objects||{})){const p=placementOf(o);if(isBook(o)&&o.id!==except&&p?.mode==='shelf')used.add(p.slot);}
 return used;
}
function openShelfSlots(objects,except,row=null){
 const used=usedShelfSlots(objects,except);
 return Array.from({length:SHELF_CAPACITY},(_,i)=>i).filter(i=>!used.has(i)&&(row==null||Math.floor(i/SHELF_COLUMNS)===row));
}
function nearestShelfSlot(objects,except,x,y){
 const shelf=objects.shelf,free=openShelfSlots(objects,except);
 if(!free.length)return null;
 const score=slot=>{const p=shelfSlotPosition(shelf,slot);return Math.hypot((p.x-x)*1.7,p.y-y);};
 return free.reduce((a,b)=>score(b)<score(a)?b:a,free[0]);
}
function pileEntries(objects,pile){
 return Object.values(objects||{}).filter(o=>isBook(o)&&placementOf(o)?.mode==='pile'&&placementOf(o).pile===pile).sort((a,b)=>placementOf(a).order-placementOf(b).order||String(a.id).localeCompare(String(b.id)));
}
/** Normalize after fixture transforms and after restore/import. No notebook records are edited. */
export function normalizeNotebookPlacements(objects={}){
  const next={...objects}, used=new Set();
  for(const o of Object.values(next)){
    if(!isBook(o))continue;
    const p=normalizeBookPlacement(o.placement,o);
    if(!p){next[o.id]=forgetBookPlacement(o);continue;}
    if(p.mode==='shelf'){
      let slot=p.slot;
      if(used.has(slot)){slot=Array.from({length:SHELF_CAPACITY},(_,i)=>i).find(i=>!used.has(i));}
      if(slot===undefined){next[o.id]={...forgetBookPlacement(o),...p.home};continue;}
      used.add(slot);
      next[o.id]={...o,...shelfSlotPosition(next.shelf,slot,o.scale),placement:{...p,slot}};
    }else next[o.id]={...o,placement:p};
  }
  for(const pile of BOOK_PILE_IDS){
    const members=pileEntries(next,pile);if(!members.length)continue;
    const point={x:geometryField(members[0],'x',PILE_POINTS[pile][0]),y:geometryField(members[0],'y',PILE_POINTS[pile][1]),scale:geometryField(members[0],'scale',1),rotation:geometryField(members[0],'rotation',0)};
    members.forEach((o,index)=>{next[o.id]={...o,...point,placement:{...placementOf(o),order:index}};});
  }
  return next;
}
function getObject(state,id){
 return state.scene?.objects?.[id]||Object.values(state.scene?.objects||{}).find(o=>isBook(o)&&o.notebookId===id);
}
function ensureBookObject(state,id){
 const existing=getObject(state,id);
 if(isBook(existing)&&activeBook(state,existing.notebookId))return existing;
 const book=activeBook(state,id);
 if(!book)throw Error('Caderno não encontrado.');
 return {id:'object-'+book.id,type:'notebook',notebookId:book.id,x:54,y:76,scale:1,rotation:0,visible:true};
}
function deskHome(o){return placementOf(o)?.home||homeOf(o);}
function normalizedHomeForScene(home,scene){
 return {...home,y:scene?.theme==='classic'?Math.min(home.y,75):Math.max(62,home.y)};
}
/** Plan all scene objects for the explicit target; callers commit atomically. */
export function planNotebookPlacement(state,id,mode,{pile='a',row=null,slot=null}={}){
 if(!validMode(mode))throw Error('Escolha uma posição válida.');
 const scene=state.scene||{}, objects=scene.objects||{},o=ensureBookObject(state,id),prev=placementOf(o),home=deskHome(o);
 let next={...objects};
 if(mode==='desk'){
   next[o.id]={...forgetBookPlacement(o),...normalizedHomeForScene(home,scene),visible:true};
 }else if(mode==='shelf'){
   if(scene.theme!=='rose-layered')throw Error('Ative o cenário editável para usar a estante.');
   const r=row==null?null:Math.round(clamp(row,0,SHELF_ROWS-1,0));
   const free=openShelfSlots(objects,o.id,r);
   const requested=slot==null?null:Math.round(clamp(slot,0,SHELF_CAPACITY-1,0));
   const chosen=requested!=null&&free.includes(requested)?requested:prev?.mode==='shelf'&&free.includes(prev.slot)?prev.slot:free[0];
   if(chosen===undefined)throw Error(r==null?'A estante está cheia.':'Esta prateleira está cheia. Escolha outra.');
   next[o.id]={...o,visible:true,scale:prev?.mode==='shelf'?o.scale:1,rotation:prev?.mode==='shelf'?o.rotation:0,placement:{mode:'shelf',slot:chosen,home}};
   // User can choose the shelf even when it was hidden earlier.
   if(next.shelf)next.shelf={...next.shelf,visible:true};
 }else{
   const group=pileId(pile),others=pileEntries(objects,group).filter(b=>b.id!==o.id);
   const point=others.length?{x:others[0].x,y:others[0].y}:{x:PILE_POINTS[group][0],y:scene.theme==='classic'?PILE_POINTS[group][1]-18:PILE_POINTS[group][1]};
   const order=prev?.mode==='pile'&&prev.pile===group?prev.order:Math.max(-1,...others.map(b=>placementOf(b).order))+1;
   next[o.id]={...o,...point,scale:prev?.mode==='pile'?o.scale:1,rotation:prev?.mode==='pile'?o.rotation:0,visible:true,placement:{mode:'pile',pile:group,order,home}};
 }
 return normalizeNotebookPlacements(next);
}
/** Classify the actual painted room surface, not the screen viewport. A
 * rotated/resized fixture uses its local coordinates; a filled row never
 * silently displaces another notebook. */
export function notebookDropTarget(state,id,position,aspect=1.7){
 const scene=state.scene||{},objects=scene.objects||{},o=getObject(state,id);
 if(!isBook(o)||!Number.isFinite(position?.x)||!Number.isFinite(position?.y))return {mode:'invalid'};
 const shelf=objects.shelf,scale=geometryField(shelf||{},'scale',1),ratio=clamp(aspect,.5,5,1.7);
 if(scene.theme==='rose-layered'&&shelf&&shelf.visible!==false){
   const theta=-(shelf.rotation||0)*Math.PI/180, dx=(position.x-shelf.x)*ratio,dy=position.y-shelf.y;
   const lx=(dx*Math.cos(theta)-dy*Math.sin(theta))/ratio,ly=dx*Math.sin(theta)+dy*Math.cos(theta);
   if(Math.abs(lx)<=11*scale&&Math.abs(ly)<=29*scale){
     const row=SHELF_BOUNDS[shelf.variant]||SHELF_BOUNDS.classic;
     const localY=ly/scale;
     const targetRow=row.reduce((best,v,index)=>Math.abs((v-.5)*58-5.4-localY)<Math.abs((row[best]-.5)*58-5.4-localY)?index:best,0);
     const slots=openShelfSlots(objects,o.id,targetRow);
     if(!slots.length)return {mode:'full',row:targetRow};
     const slot=slots.reduce((a,b)=>Math.abs((b%SHELF_COLUMNS-3.5)*2.02-lx/scale)<Math.abs((a%SHELF_COLUMNS-3.5)*2.02-lx/scale)?b:a);
     return {mode:'shelf',slot,row:targetRow,...shelfSlotPosition(shelf,slot,o.scale)};
   }
 }
 if(position.y>=62){
   // A pile dragged across the desk is still a pile. Individual books may
   // join another stack by dropping directly over it.
   if(modeOf(o)!=='pile'){
      for(const pile of BOOK_PILE_IDS){const base=pileEntries(objects,pile).find(b=>b.visible&&activeBook(state,b.notebookId));if(base&&Math.abs(base.x-position.x)<3.6*base.scale&&Math.abs(base.y-position.y)<4.5*base.scale)return {mode:'pile',pile,x:base.x,y:base.y};}
   }
   return {mode:'desk',x:clamp(position.x,3,97,50),y:clamp(position.y,62,96,76)};
 }
 return {mode:'invalid'};
}
export function planNotebookDrop(state,id,target){
 const objects=state.scene.objects,o=getObject(state,id);if(!isBook(o))throw Error('Caderno não encontrado.');
 if(target.mode==='full')throw Error('Esta prateleira está cheia. Escolha outra.');
 if(target.mode==='invalid')throw Error('Solte o caderno na mesa ou na estante.');
 if(target.mode==='shelf')return planNotebookPlacement(state,id,'shelf',{slot:target.slot,row:target.row});
 if(target.mode==='pile')return planNotebookPlacement(state,id,'pile',{pile:target.pile});
 if(target.mode==='desk'){
   if(modeOf(o)==='pile')return patchNotebookSceneObject(objects,o.id,targetGeometry(target),state.scene.theme);
   const next=planNotebookPlacement(state,id,'desk');
   return normalizeNotebookPlacements({...next,[o.id]:{...next[o.id],...targetGeometry(target)}});
 }
 throw Error('Escolha uma posição válida.');
}
const targetGeometry=t=>({x:t.x,y:t.y});
function quickTransferButton(state,o,id){
 if(state.scene.theme!=='rose-layered')return '';
 const stored=placementOf(o)?.mode==='shelf';
 return '<button type="button" class="button button-soft book-transfer-button" data-book-action="'+(stored?'retrieve':'store')+'" data-book-id="'+safeId(id)+'">'+icon('books',16)+' '+(stored?'Retirar para a mesa':'Guardar na estante')+'</button>';
}
export function reorderNotebookPile(state,id,delta){
 const o=ensureBookObject(state,id),p=placementOf(o);if(p?.mode!=='pile')return state.scene.objects;
 const members=pileEntries(state.scene.objects,p.pile),index=members.findIndex(b=>b.id===o.id),target=index+(delta<0?-1:1);
 if(index<0||target<0||target>=members.length)return state.scene.objects;
 const other=members[target],next={...state.scene.objects,[o.id]:{...o,placement:{...p,order:target}},[other.id]:{...other,placement:{...placementOf(other),order:index}}};
 return normalizeNotebookPlacements(next);
}
/** Scene pointer/keyboard movement: a pile moves together; shelf books snap
 * to the nearest unoccupied slot and continue following the fixture. */
export function patchNotebookSceneObject(objects,id,patch={},theme='rose-layered'){
 const o=objects[id]; if(!isBook(o))return {...objects,[id]:{...o,...patch}};
 const p=placementOf(o);
 const next={...objects,[id]:{...o,...patch}};
 const moved=Object.hasOwn(patch,'x')||Object.hasOwn(patch,'y');
 if(!p)return next;
 if(p.mode==='shelf'&&theme!=='rose-layered'){
   // The photographic/classic room displays a temporary flat book instead.
   // Moving it updates its desk home, leaving the hidden shelf slot intact.
   const o2=next[id],home=homeOf({...p.home,...patch},p.home);
   next[id]={...o,...(Object.hasOwn(patch,'visible')?{visible:o2.visible}:{}),placement:{...p,home}};
   return normalizeNotebookPlacements(next);
 }
 if(p.mode==='shelf'&&moved){
   const slot=nearestShelfSlot(objects,id,clamp(patch.x,0,100,o.x),clamp(patch.y,0,100,o.y));
   next[id]={...o,...patch,placement:{...p,slot:slot??p.slot}};
 }else if(p.mode==='pile'&&(moved||Object.hasOwn(patch,'scale')||Object.hasOwn(patch,'rotation'))){
   const point={x:clamp(patch.x,0,100,o.x),y:clamp(patch.y,0,100,o.y),scale:clamp(patch.scale,.65,1.5,o.scale),rotation:clamp(patch.rotation,-360,360,o.rotation)};
   for(const member of pileEntries(objects,p.pile))next[member.id]={...member,...(member.id===id?patch:{}),...point};
 }
 return normalizeNotebookPlacements(next);
}
/**
 * Reset scenery coordinates while preserving actual existing book objects,
 * visibility and explicit modes. Shelf slots follow the newly restored shelf;
 * stacks return together to their designated resting point.
 */
export function resetNotebookPositions(scene,baseline={}){
 const current=scene.objects||{};
 const next=Object.fromEntries(Object.entries(baseline).filter(([,o])=>!isBook(o)));
 for(const [id,o] of Object.entries(current)){
   if(!isBook(o))continue;
   const base=baseline[id], p=placementOf(o);
   if(p?.mode==='shelf')next[id]={...o};
   else if(p?.mode==='pile')next[id]={...o,x:PILE_POINTS[p.pile][0],y:scene.theme==='classic'?PILE_POINTS[p.pile][1]-18:PILE_POINTS[p.pile][1]};
   else next[id]=base?{...o,x:base.x,y:base.y,scale:base.scale,rotation:base.rotation}:o;
 }
 return normalizeNotebookPlacements(next);
}
export function shelfNotebookFollowers(objects={}){
 return Object.values(objects).filter(o=>isBook(o)&&modeOf(o)==='shelf');
}
function visualInk(fill){
 const parts=hex(fill).match(/[a-f\d]{2}/ig).map(v=>parseInt(v,16));
 return parts[0]*.299+parts[1]*.587+parts[2]*.114>145?'#443a36':'#fff4df';
}
function renderSpine(book,o,shelf,selected){
 const color=hex(book.cover),f=geometryField(shelf,'scale',1),rotation=geometryField(shelf,'rotation',0)+geometryField(o,'rotation',0);
 // Scaling independently is capped to the usable row height/width, keeping
 // neighboring spines from spilling through the shelf. Other layouts retain
 // the user's full scale.
 const scale=Math.min(1.06,geometryField(o,'scale',1));
 const width=1.77*f*scale,height=10.8*f*scale;
 return '<button type="button" class="scene-object notebook-object shelf-notebook-spine '+(selected?'is-selected':'')+'" data-scene-object="'+safeId(o.id)+'" data-object-kind="notebook" data-notebook-id="'+safeId(book.id)+'" data-book-mode="shelf" style="left:'+o.x+'%;top:'+o.y+'%;width:'+width+'%;height:'+height+'%;transform:translate(-50%,-50%) rotate('+rotation+'deg);--spine-cover:'+color+';--spine-ink:'+visualInk(color)+'" aria-label="Abrir caderno '+esc(book.title)+'" title="'+esc(book.title)+'"><span class="shelf-spine-paper"></span><span class="shelf-spine-texture material-'+esc(['linen','botanical','grid','paper','plain','leather','velvet','denim','marbled'].includes(book.coverStyle)?book.coverStyle:'plain')+'"></span><span class="shelf-spine-stamp" aria-hidden="true">'+esc(book.emoji||'✿')+'</span><strong>'+esc(book.title)+'</strong><i aria-hidden="true"></i><span class="notebook-name">'+esc(book.title)+'</span></button>';
}
function renderPile(state,view,pile,members){
 const booksById=new Map(state.notebooks.map(b=>[b.id,b]));
 const top=members[members.length-1],book=booksById.get(top.notebookId);
 const selected=members.find(o=>o.id===view.selectedObjectId),rep=selected||top,base=members[0];
 const colors=members.slice(-6).map((o,i)=>'<span class="pile-volume" style="--pile-cover:'+hex(booksById.get(o.notebookId)?.cover)+';--pile-shift:'+([0,-1,1,-.5,1,0][i])+'%"></span>').join('');
 const name=pileName(pile),count=members.length;
 const aria=(view.decorate?'Mover '+name+' · '+book.title:'Abrir '+name+' com '+count+' '+(count===1?'caderno':'cadernos'));
 const scale=geometryField(rep,'scale',1),rot=geometryField(rep,'rotation',0);
 return '<button type="button" class="scene-object notebook-pile '+(selected?'is-selected':'')+'" data-scene-object="'+safeId(rep.id)+'" data-object-kind="notebook" data-notebook-id="'+safeId(rep.notebookId)+'" data-book-mode="pile" data-book-pile="'+pile+'" '+(!view.decorate?'data-book-action="open-pile" ':'')+'style="left:'+base.x+'%;top:'+base.y+'%;transform:translate(-50%,-50%) rotate('+rot+'deg) scale('+scale+');z-index:'+(5+Math.round(base.y/20))+'" aria-label="'+esc(aria)+'" title="'+esc(name)+'">'+
   '<span class="pile-crown">'+renderRoseBook(book)+'</span><span class="pile-spines" aria-hidden="true">'+colors+'</span><span class="pile-count">'+esc(name)+' · '+count+'</span></button>';
}
function renderShelfOpenButton(shelf,count){
 const f=geometryField(shelf,'scale',1),x=geometryField(shelf,'x',14),y=clamp(geometryField(shelf,'y',34)+32*f,0,96,66);
 return '<button type="button" class="scene-shelf-notebooks-shortcut" data-book-action="open-shelf" style="left:'+x+'%;top:'+y+'%" aria-label="Abrir lista dos '+count+' cadernos na estante" title="Cadernos na estante">'+icon('books',16)+'<span>'+count+' caderno'+(count===1?'':'s')+'</span></button>';
}
/** Root delegates rendering through the original flat cover renderer. */
export function renderSceneNotebooks(state,view,renderFlatBook){
 const objects=state.scene.objects||{},byNotebook=new Map(Object.values(objects).filter(isBook).map(o=>[o.notebookId,o]));
 const visible=state.notebooks.filter(b=>!b.archived).map(b=>({book:b,o:byNotebook.get(b.id)})).filter(v=>v.o?.visible);
 const layered=state.scene.theme==='rose-layered',rose=state.scene.theme!=='classic',shelf=objects.shelf;
 let html='',shelfCount=0;
 for(const {book,o} of visible){
  const p=placementOf(o);
  if(p?.mode==='pile')continue;
  if(p?.mode==='shelf'&&layered){
    if(shelf?.visible!==false){html+=renderSpine(book,o,shelf,view.selectedObjectId===o.id);shelfCount++;}
  }else{
    // Original photograph/illustration cannot show the editable shelf. Keep
    // books accessible at their remembered desk position until users return.
    const placed=p?.mode==='shelf'?{...o,...normalizedHomeForScene(p.home,state.scene)}:o;
    html+=renderFlatBook(book,placed,view.selectedObjectId===o.id,rose);
  }
 }
 for(const group of BOOK_PILE_IDS){
  const members=pileEntries(objects,group).filter(o=>o.visible&&activeBook(state,o.notebookId));
  if(members.length)html+=renderPile(state,view,group,members);
 }
 if(shelfCount&&!view.decorate)html+=renderShelfOpenButton(shelf,shelfCount);
 return html;
}
function positionSummary(o){
 const p=placementOf(o);if(!o||!o.visible)return 'Fora da cena';
 if(p?.mode==='shelf')return 'Estante · '+(Math.floor(p.slot/SHELF_COLUMNS)+1)+'ª prateleira';
 if(p?.mode==='pile')return pileName(p.pile)+' · posição '+(p.order+1);
 return 'Solto na mesa';
}
function choiceOptions(state,o){
 const p=placementOf(o),value=!o||!o.visible?'hidden':p?.mode==='shelf'?'shelf':p?.mode==='pile'?'pile-'+p.pile:'desk';
 const choices=[['desk','Solto na mesa'],...(state.scene.theme==='rose-layered'||p?.mode==='shelf'?[['shelf','Em pé na estante']]:[]),...BOOK_PILE_IDS.map(p=>['pile-'+p,pileName(p)]),['hidden','Fora da cena']];
 return choices.map(([k,label])=>'<option value="'+k+'"'+(value===k?' selected':'')+'>'+label+'</option>').join('');
}
export function renderNotebookOrganizer(state){
 const active=state.notebooks?.filter(b=>!b.archived)||[],shelf=shelfNotebookFollowers(state.scene.objects).filter(o=>o.visible&&active.some(b=>b.id===o.notebookId));
 const piles=BOOK_PILE_IDS.filter(p=>pileEntries(state.scene.objects,p).some(o=>o.visible&&active.some(b=>b.id===o.notebookId)));
 return '<div class="book-organizer-summary"><span><strong>Seus cadernos no cenário</strong><small>'+active.length+' cadernos · '+shelf.length+' na estante · '+piles.length+' pilhas</small></span><button type="button" class="button button-soft" data-book-action="open-organizer">'+icon('books',17)+' Organizar</button></div>';
}
export function renderBookPlacementControls(state,o){
 if(!isBook(o)||!activeBook(state,o.notebookId))return '';
 const book=activeBook(state,o.notebookId),p=placementOf(o),id=safeId(o.id);
 return '<section class="book-placement-controls" aria-label="Posição do caderno"><div class="book-placement-head"><span class="book-placement-swatch" style="--spine-cover:'+hex(book.cover)+'"></span><span><strong>'+esc(book.title)+'</strong><small>'+positionSummary(o)+'</small></span></div><label>Como guardar este caderno?<select data-book-position="'+id+'">'+choiceOptions(state,o)+'</select></label>'+
 quickTransferButton(state,o,o.id)+(p?.mode==='shelf'?'<label>Prateleira<select data-book-row="'+id+'">'+Array.from({length:SHELF_ROWS},(_,i)=>'<option value="'+i+'"'+(Math.floor(p.slot/SHELF_COLUMNS)===i?' selected':'')+'>'+(i+1)+'ª prateleira</option>').join('')+'</select></label><p>Arraste para uma posição livre ou retire o caderno para a mesa. Ele acompanha a estante.</p>':'')+
 (p?.mode==='pile'?'<div class="book-placement-order"><button class="button button-soft" type="button" data-book-action="lower" data-book-id="'+id+'" aria-label="Mover livro para baixo na pilha" '+(p.order===0?'disabled':'')+'>↓ Abaixo</button><button class="button button-soft" type="button" data-book-action="raise" data-book-id="'+id+'" aria-label="Mover livro para cima na pilha" '+(p.order===pileEntries(state.scene.objects,p.pile).length-1?'disabled':'')+'>↑ Acima</button></div><button class="button button-ghost full-width" type="button" data-book-action="open-pile" data-book-pile="'+p.pile+'">Ver todos da '+pileName(p.pile).toLowerCase()+'</button><p>Arraste na mesa para mover a pilha inteira. Para guardar na estante, arraste o caderno do topo ou use o botão individual.</p>':'')+
 '<button type="button" class="button button-soft full-width" data-book-action="open-notebook" data-book-id="'+safeId(book.id)+'">'+icon('book',17)+' Abrir caderno</button></section>';
}
function renderBookPanelRow(state,book,o,hidden=false){
 const placement=placementOf(o);
 return '<article class="book-placement-list-row" data-book-search-name="'+esc(queryText(book.title))+'"'+(hidden?' hidden':'')+'><button type="button" class="book-placement-open" data-book-action="open-notebook" data-book-id="'+safeId(book.id)+'"><span class="book-placement-mini-spine" style="--spine-cover:'+hex(book.cover)+';--spine-ink:'+visualInk(book.cover)+'">'+esc(book.emoji||'✿')+'</span><span><strong>'+esc(book.title)+'</strong><small>'+positionSummary(o)+'</small></span><span aria-hidden="true">›</span></button><label class="book-panel-position"><span>Posição de '+esc(book.title)+'</span><select data-book-position="'+safeId(o?.id||book.id)+'" aria-label="Posição de '+esc(book.title)+'">'+choiceOptions(state,o)+'</select></label>'+
 quickTransferButton(state,o,o?.id||book.id)+(placement?.mode==='pile'?'<div class="book-placement-order"><button type="button" class="button button-soft" data-book-action="lower" data-book-id="'+safeId(o.id)+'" aria-label="Mover '+esc(book.title)+' para baixo" '+(placement.order===0?'disabled':'')+'>↓ Abaixo</button><button type="button" class="button button-soft" data-book-action="raise" data-book-id="'+safeId(o.id)+'" aria-label="Mover '+esc(book.title)+' para cima" '+(placement.order===pileEntries(state.scene.objects,placement.pile).length-1?'disabled':'')+'>↑ Acima</button></div>':'')+'</article>';
}
export function renderBookPlacementPanel(state,view){
 if(view.panel!=='notebook-placement')return '';
 const group=typeof view.bookPlacementGroup==='string'?view.bookPlacementGroup:'all';
 const objects=state.scene.objects||{},bookMap=new Map(Object.values(objects).filter(isBook).map(o=>[o.notebookId,o]));
 let books=state.notebooks.filter(b=>!b.archived);
 if(group==='shelf')books=books.filter(b=>bookMap.get(b.id)?.visible&&modeOf(bookMap.get(b.id))==='shelf').sort((a,b)=>placementOf(bookMap.get(a.id)).slot-placementOf(bookMap.get(b.id)).slot);
 else if(BOOK_PILE_IDS.includes(group))books=books.filter(b=>bookMap.get(b.id)?.visible&&placementOf(bookMap.get(b.id))?.mode==='pile'&&placementOf(bookMap.get(b.id)).pile===group).sort((a,b)=>placementOf(bookMap.get(b.id)).order-placementOf(bookMap.get(a.id)).order);
 const title=group==='shelf'?'Cadernos na estante':BOOK_PILE_IDS.includes(group)?pileName(group):'Organizar cadernos';
 const search=group==='all'?queryText(view.bookPlacementSearch):'',searchCount=books.filter(book=>queryText(book.title).includes(search)).length;
 const subtitle=group==='all'?'Escolha onde guardar e abra qualquer caderno, mesmo fora da cena.':group==='shelf'?'Toque num livro para abri-lo. As posições ficam ligadas à estante.':'Do primeiro ao último; toque para abrir qualquer caderno.';
 return '<button type="button" class="side-panel-backdrop book-placement-backdrop" data-book-action="close" aria-label="Fechar organização dos cadernos"></button><aside class="side-panel book-placement-panel" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="side-panel-head"><div><span class="eyebrow">SUA BIBLIOTECA</span><h2>'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div><button type="button" class="icon-button" data-book-action="close" aria-label="Fechar">'+icon('close',17)+'</button></div><div class="book-placement-panel-tools"><button type="button" class="button button-soft" data-book-action="open-organizer" aria-pressed="'+(group==='all')+'">Todos os cadernos</button><button type="button" class="button button-soft" data-book-action="open-shelf" aria-pressed="'+(group==='shelf')+'" '+(state.scene.theme!=='rose-layered'?'disabled':'')+'>Estante</button>'+BOOK_PILE_IDS.filter(id=>pileEntries(objects,id).some(o=>o.visible&&activeBook(state,o.notebookId))).map(id=>'<button type="button" class="button button-soft" data-book-action="open-pile" data-book-pile="'+id+'" aria-pressed="'+(group===id)+'">'+pileName(id)+'</button>').join('')+'</div>'+(group==='all'?'<label class="book-placement-search">'+icon('search',17)+'<input type="search" data-book-search placeholder="Pesquisar caderno" aria-label="Pesquisar caderno" value="'+esc(view.bookPlacementSearch||'')+'"><small data-book-search-count aria-live="polite">'+searchCount+' '+(searchCount===1?'caderno':'cadernos')+'</small></label>':'')+'<div class="book-placement-list">'+(books.length?books.map(b=>renderBookPanelRow(state,b,bookMap.get(b.id),!queryText(b.title).includes(search))).join(''):'<p class="book-placement-empty">Ainda não há cadernos aqui. Escolha onde colocar um caderno em “Todos os cadernos”.</p>')+'</div></aside>';
}
export function attachBookPlacement(app,{store,getState,view,render,showToast=()=>{},openNotebook}={}){
 const filter=()=>{const input=app.querySelector?.('[data-book-search]');if(!input)return;const q=queryText(input.value);let show=0;for(const row of app.querySelectorAll?.('[data-book-search-name]')||[]){row.hidden=!String(row.dataset.bookSearchName).includes(q);if(!row.hidden)show++;}const count=app.querySelector?.('[data-book-search-count]');if(count)count.textContent=show+' '+(show===1?'caderno':'cadernos');};
 const open=group=>{view.panel='notebook-placement';view.bookPlacementGroup=group;view.bookPlacementSearch='';view.roomMenu=false;render();filter();app.querySelector?.('.book-placement-panel .side-panel-head button')?.focus?.();};
 const update=(objects,message,focus)=>{const list=app.querySelector?.('.book-placement-list'),scroll=list?.scrollTop||0;store.updateScene({objects});render();filter();const nextList=app.querySelector?.('.book-placement-list');if(nextList)nextList.scrollTop=scroll;if(focus){const found=[...app.querySelectorAll?.('[data-book-position],[data-book-row]')||[]].find(n=>n.dataset.bookPosition===focus||n.dataset.bookRow===focus);found?.focus?.({preventScroll:true});}if(message)showToast(message);};
 const close=()=>{const group=view.bookPlacementGroup;view.panel=null;view.bookPlacementGroup=null;view.bookPlacementSearch='';render();const selector=view.decorate?'.room-edit-drawer [data-book-action="open-organizer"]':group==='shelf'?'.scene-shelf-notebooks-shortcut':BOOK_PILE_IDS.includes(group)?'.notebook-pile[data-book-pile="'+group+'"]':'.room-menu-trigger';app.querySelector?.(selector)?.focus?.();};
 const onClick=event=>{
  const btn=event.target?.closest?.('[data-book-action]');if(!btn)return;
  event.preventDefault();event.stopPropagation();
  const action=btn.dataset.bookAction;
  try{
    if(action==='open-organizer'){open('all');return;}
    if(action==='open-shelf'){open('shelf');return;}
    if(action==='open-pile'){open(pileId(btn.dataset.bookPile));return;}
    if(action==='close'){close();return;}
    if(action==='open-notebook'){if(activeBook(getState(),btn.dataset.bookId)){view.panel=null;view.bookPlacementGroup=null;view.bookPlacementSearch='';view.decorate=false;view.selectedObjectId=null;openNotebook(btn.dataset.bookId);}return;}
    if(action==='store'||action==='retrieve'){
      const state=getState(),id=btn.dataset.bookId,mode=action==='store'?'shelf':'desk';
      update(planNotebookPlacement(state,id,mode),mode==='shelf'?'Caderno guardado na estante.':'Caderno retirado para a mesa.',id);return;
    }
    if(action==='raise'||action==='lower'){update(reorderNotebookPile(getState(),btn.dataset.bookId,action==='raise'?1:-1),'Ordem guardada.');return;}
  }catch(error){showToast(error.message||'Não foi possível organizar este caderno.');}
 };
 const onChange=event=>{
  const field=event.target;if(!field?.dataset||(!field.dataset.bookPosition&&!field.dataset.bookRow))return;
  event.stopPropagation();
  const state=getState(),id=field.dataset.bookPosition||field.dataset.bookRow;let value=field.value;
  try{
    if(field.dataset.bookRow){update(planNotebookPlacement(state,id,'shelf',{row:Number(value)}),'Posição guardada.',id);return;}
    if(value==='hidden'){
      const object=getObject(state,id);if(object)update({...state.scene.objects,[object.id]:{...object,visible:false}},'Caderno guardado fora da cena.',id);return;
    }
    const mode=value.startsWith('pile-')?'pile':value;
    const objects=planNotebookPlacement(state,id,mode,{pile:value.slice(-1)});
    const object=Object.values(objects).find(o=>o.id===id||o.notebookId===id);
    if(view.decorate&&object){view.selectedObjectId=object.id;view.roomEditTab='selected';}
    update(objects,'Caderno organizado.',object?.id||id);
  }catch(error){showToast(error.message||'Não foi possível organizar este caderno.');render();}
 };
 const onInput=event=>{if(event.target?.matches?.('[data-book-search]')){view.bookPlacementSearch=event.target.value;filter();}};
 const onKeyDown=event=>{
  if(view.panel!=='notebook-placement')return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return;}
  if(event.key!=='Tab')return;
  const panel=app.querySelector?.('.book-placement-panel'),items=[...panel?.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled])')||[]].filter(n=>!n.closest('[hidden]')&&n.getClientRects().length);
  if(!items.length)return;const first=items[0],last=items.at(-1),active=app.ownerDocument?.activeElement;
  if(event.shiftKey&&(active===first||!panel.contains(active))){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&(active===last||!panel.contains(active))){event.preventDefault();first.focus();}
 };
 app.addEventListener('keydown',onKeyDown,true);
 app.addEventListener('input',onInput,true);
 app.addEventListener('click',onClick,true);
 app.addEventListener('change',onChange,true);
 return ()=>{app.removeEventListener('keydown',onKeyDown,true);app.removeEventListener('input',onInput,true);app.removeEventListener('click',onClick,true);app.removeEventListener('change',onChange,true);};
}
