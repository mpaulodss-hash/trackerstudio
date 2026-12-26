import {escapeHtml as esc,icon} from '../ui/icons.js';
import {ROOM_KITS,normalizeRoomKit,rasterFor} from './room-kits.js';
import {normalizeSceneCamera} from './scene-camera.js';
import {DEFAULT_LAYERED_DECOR,DECOR_CATALOG} from './rose-layered-art.js';
import {fixtureKitDefaults,fixtureModel} from './fixture-styles.js';
import {THEME_DEFAULT_DECOR,THEME_DECOR_CATALOG} from './theme-decor.js';
import {extraDecorItem} from './extra-decor.js';
import {ROOM_OBJECT_LIMIT} from './custom-room-assets.js';

const PREVIEW_VIEWS=Object.freeze({rose:'garden',clean:'city',medieval:'forest-night',magic:'magic-night',christmas:'winter-night',illustrated:'field'});
const PREVIEW_PROP=Object.freeze({rose:'garden-orchid',clean:'garden-ficus-large',medieval:'medieval-hourglass',magic:'magic-crystal',christmas:'christmas-tree',illustrated:'plant-succulent'});
const FIXTURE_POSITIONS=Object.freeze({
  window:{x:80,y:31},
  shelf:{x:14,y:34},
  wall:{x:47,y:18},
  plant:{x:87,y:56},
  clock:{x:63.2,y:17}
});

// Persist this flag only on explicit choice/dismissal. Old backups without it do not get interrupted.
export const shouldShowThemeOnboarding=state=>state?.preferences?.roomThemeConfigured===false;
const isKit=id=>typeof id==='string'&&Object.hasOwn(ROOM_KITS,id);
const catalogByArt=()=>new Map([...DECOR_CATALOG,...THEME_DECOR_CATALOG].map(entry=>[entry.art,entry]));
// New stock décor is offered only on explicit preset initialization/reset.
function curated(art,x,y,scale){
  const item=extraDecorItem(art),surface=item.anchor;
  return {art,x,y,scale,rotation:0,anchor:surface==='shelf'?{surface,dx:x-14,dy:y-34}:{surface}};
}
const EXPANDED_DEFAULTS=Object.freeze({
  rose:[
    curated('garden-pothos-trailing',8.5,28,1.05),
    curated('shelf-books-rose',18,18,.77),
    curated('shelf-cat-bookend',17,49,.82),
    curated('coquette-velvet-bow',31,41,.80),
    curated('shelf-lamp-pleated',23.5,61,1.05),
    curated('coquette-matcha',81,85,.92)
  ],
  clean:[curated('garden-monstera-large',23.5,59,.94)],
  medieval:[curated('shelf-books-vintage',17,52,.82)],
});


// All themed defaults have reserved, deterministic IDs. They are visual props only.
// A user's own copy/renamed object (including an imported photograph) is not a default.
export function themeDefaultObjects(kit) {
  const id=normalizeRoomKit(kit), entries=[...(THEME_DEFAULT_DECOR[id]||[]),...(EXPANDED_DEFAULTS[id]||[])];
  if(!Array.isArray(entries)||!entries.length)return DEFAULT_LAYERED_DECOR.map(o=>({...o,anchor:o.x<24&&o.y<62?{surface:'shelf',dx:o.x-FIXTURE_POSITIONS.shelf.x,dy:o.y-FIXTURE_POSITIONS.shelf.y}:{surface:'desk'}}));
  const byArt=catalogByArt();
  return entries.filter(entry=>byArt.has(entry.art)).map((entry,i)=>{
    const meta=byArt.get(entry.art);
    return {...entry,id:'layered-kit-'+id+'-'+(i+1),type:'custom',scope:'layered',label:meta.label,emoji:meta.emoji||'✦',visible:true};
  });
}
function stockObjects(){
  const all=[...DEFAULT_LAYERED_DECOR,...Object.keys(ROOM_KITS).flatMap(themeDefaultObjects)];
  return new Map(all.map(o=>[o.id,o]));
}
function isStockObject(object,stock){
  const original=stock.get(object.id);
  return !!original&&!object.image&&object.scope==='layered'&&object.type==='custom'&&object.art===original.art&&object.label===original.label;
}
function resetFixture(id,old,kit) {
  return {
    ...old,id,type:'hotspot',
    ...FIXTURE_POSITIONS[id],scale:id==='clock'?.85:1,rotation:0,visible:true,
    ...(id==='plant'?{art:kit==='rose'?'garden-orchid':'plant-pothos'}:{}),
    ...fixtureKitDefaults(kit,id)
  };
}

// Pure plan. A kit change is stylization, never a data reset.
// Existing notebooks, pages, tracker entries, image copies, and customized user props do not enter this patch.
export function themeSelectionPatch(scene,kit,{resetLayout=false}={}){
  if(!isKit(kit))return null;
  const base={theme:'rose-layered',kit};
  if(!resetLayout)return base;
  const objects={...scene?.objects};
  for(const id of Object.keys(FIXTURE_POSITIONS))objects[id]=resetFixture(id,objects[id],kit);
  const originals=Array.isArray(scene?.customObjects)?scene.customObjects:[];
  const stock=stockObjects(),personal=originals.filter(object=>!isStockObject(object,stock));
  const next=[...personal];
  // Personal items have priority if there is no room for every new curated prop.
  const used=new Set(next.map(o=>o.id));
  for(const object of themeDefaultObjects(kit)) {
    if(next.length>=ROOM_OBJECT_LIMIT)break;
    if(!used.has(object.id)){next.push(object);used.add(object.id);}
  }
  return {...base,objects,customObjects:next,camera:normalizeSceneCamera(),layeredDecorInitialized:true,
    tone:'natural',wall:'warm',wood:'oak'};
}

function img(src,cls){
  return src?'<img class="'+cls+'" src="'+esc(src)+'" alt="" draggable="false">':'';
}
function vignette(kit,meta){
  const base=rasterFor(kit,'base');
  const art=rasterFor(kit,PREVIEW_PROP[kit]||'plant-succulent')||rasterFor(kit,'plant-pothos');
  const fixtureSource=id=>{const asset=fixtureModel(id,fixtureKitDefaults(kit,id))?.asset;return asset?'./assets/'+asset:rasterFor(kit,id);};
  const shelf=fixtureSource('shelf'),window=fixtureSource('window'),clock=fixtureSource('clock');
  const landscape=PREVIEW_VIEWS[kit]||'field',windowVariant=fixtureKitDefaults(kit,'window').variant;
  return '<div class="theme-kit-vignette" data-preview-kit="'+kit+'" aria-hidden="true" style="--preview-wall:'+esc(meta.palette[0])+';--preview-desk:'+esc(meta.palette[1])+';--preview-accent:'+esc(meta.palette[2])+'">'+
    img(base,'theme-preview-backplate')+
    (window?'<span class="theme-preview-window-stack" data-preview-window="'+esc(windowVariant)+'">'+img('./assets/room-view-'+landscape+'.webp','theme-preview-view')+img(window,'theme-preview-window')+'</span>':'<i class="theme-preview-drawn-window"></i>')+
    (shelf?img(shelf,'theme-preview-shelf'):'<i class="theme-preview-drawn-shelf"></i>')+
    img(clock,'theme-preview-clock')+
    (art?img(art,'theme-preview-prop'):'<i class="theme-preview-drawn-plant">✿</i>')+
    '<span class="theme-preview-books"><i></i><i></i></span></div>';
}
function themeOption(kit,meta,selected){
  return '<label class="theme-kit-card"><input type="radio" name="room-theme-choice" value="'+kit+'"'+(selected===kit?' checked':'')+'>'+
    '<span class="theme-kit-card-body">'+vignette(kit,meta)+'<span class="theme-kit-card-copy"><span class="theme-kit-card-title">'+esc(meta.label)+'<span class="theme-kit-check" aria-hidden="true">✓</span></span><small>'+esc(meta.description)+'</small><span class="theme-kit-palette" aria-hidden="true">'+meta.palette.map(color=>'<i style="background:'+esc(color)+'"></i>').join('')+'</span></span></span></label>';
}
export function renderThemeOnboarding(state,view={}){
  if(!['first','change'].includes(view.themeOnboarding))return '';
  const first=view.themeOnboarding==='first';
  const current=normalizeRoomKit(view.themeOnboardingKit||state.scene?.kit);
  const layout=first?'reset':view.themeOnboardingLayout==='reset'?'reset':'keep';
  return '<div class="theme-onboarding-backdrop" data-theme-onboarding><section class="theme-onboarding-panel" role="dialog" aria-modal="true" aria-labelledby="theme-onboarding-title" aria-describedby="theme-onboarding-description">'+
    '<header class="theme-onboarding-heading"><span class="theme-onboarding-overline"><span aria-hidden="true">✧</span> SEU CANTINHO</span><button type="button" class="theme-dismiss-icon" data-theme-onboarding-dismiss aria-label="Fechar escolha de ambiente">'+icon('close',19)+'</button>'+
    '<h2 id="theme-onboarding-title">'+(first?'Um lugar para você<em>.</em>':'Uma nova atmosfera<em>.</em>')+'</h2><p id="theme-onboarding-description">'+(first?'Escolha o ateliê em que você quer começar. Cada detalhe pode mudar com você.':'Experimente outra estética sem apagar seu mundo. Você pode reorganizar os detalhes quando quiser.')+'</p></header>'+
    '<form id="theme-onboarding-form"><div class="theme-onboarding-body"><fieldset class="theme-kit-grid"><legend>Escolha seu estilo</legend>'+Object.entries(ROOM_KITS).map(([id,k])=>themeOption(id,k,current)).join('')+'</fieldset>'+
    (first?'<input type="hidden" name="room-theme-layout" value="reset">':'<fieldset class="theme-layout-choices"><legend>Como aplicar?</legend><label><input type="radio" name="room-theme-layout" value="keep"'+(layout==='keep'?' checked':'')+'><span><strong>Somente a atmosfera</strong><small>Mantenha suas posições, molduras e cores personalizadas.</small></span></label><label><input type="radio" name="room-theme-layout" value="reset"'+(layout==='reset'?' checked':'')+'><span><strong>Recomeçar a decoração</strong><small>Reorganize a mobília e os adornos do kit escolhido. Seus cadernos, fotos e objetos pessoais ficam.</small></span></label></fieldset>')+
    '</div><footer class="theme-onboarding-footer"><p class="theme-onboarding-security">'+icon('checkCircle',15)+' <span>Seus cadernos, anotações e imagens continuam salvos neste aparelho.</span></p><p data-theme-onboarding-status class="theme-onboarding-status" role="status"></p><div class="theme-onboarding-actions"><button type="button" class="button button-ghost" data-theme-onboarding-dismiss>'+(first?'Escolher depois':'Cancelar')+'</button><button type="submit" class="button button-primary" data-theme-onboarding-apply>'+(first?'Entrar no meu espaço':'Aplicar atmosfera')+' <span aria-hidden="true">→</span></button></div></footer>'+
    '</form></section></div>';
}

export function attachThemeOnboarding(app,{store,getState,view,render,showToast=()=>{}}={}){
  if(!app?.addEventListener)return ()=>{};
  const getDialog=()=>app.querySelector?.('[data-theme-onboarding] .theme-onboarding-panel');
  const doc=app.ownerDocument;
  let previousDialog=null;
  const focusDialog=()=>{
    const dialog=getDialog();if(dialog===previousDialog)return;
    const hadDialog=!!previousDialog;previousDialog=dialog;
    if(dialog)dialog.querySelector('input[name="room-theme-choice"]:checked,button[data-theme-onboarding-apply]')?.focus({preventScroll:true});
    else if(hadDialog){const opener=[...app.querySelectorAll?.('[data-theme-onboarding-open]')||[]].find(node=>node.getClientRects?.().length);(opener||app.querySelector?.('.room-menu-trigger'))?.focus({preventScroll:true});}
  };
  const observer=typeof MutationObserver==='function'?new MutationObserver(focusDialog):null;
  observer?.observe(app,{subtree:true,childList:true});focusDialog();
  const showError=error=>{
    const status=app.querySelector?.('[data-theme-onboarding-status]');
    if(status)status.textContent=error?.message||'Não foi possível salvar a escolha. Seus registros não foram apagados.';
    else showToast(error?.message||'Não foi possível salvar a escolha.');
  };
  const close=()=>{
    const old=view.themeOnboarding;if(!old)return;
    view.themeOnboarding=null;
    let saveFailed=false;
    try{if(old==='first')store.updatePreferences({roomThemeConfigured:true});}
    catch(error){saveFailed=true;}
    delete view.themeOnboardingKit;delete view.themeOnboardingLayout;
    render();focusDialog();
    if(saveFailed)showToast('Não foi possível guardar esta preferência. Você pode escolher depois.');
  };
  const click=event=>{
    const opener=event.target?.closest?.('[data-theme-onboarding-open]');
    if(opener){
      event.preventDefault();view.modal=null;view.panel=null;view.roomMenu=false;view.themeOnboarding='change';
      view.themeOnboardingKit=normalizeRoomKit(getState().scene.kit);view.themeOnboardingLayout='keep';render();focusDialog();return;
    }
    if(event.target?.closest?.('[data-theme-onboarding-dismiss]')){event.preventDefault();close();}
  };
  const change=event=>{
    if(!view.themeOnboarding)return;
    const input=event.target;
    if(input?.name==='room-theme-choice'&&isKit(input.value))view.themeOnboardingKit=input.value;
    if(input?.name==='room-theme-layout'&&['keep','reset'].includes(input.value))view.themeOnboardingLayout=input.value;
  };
  const submit=event=>{
    if(event.target?.id!=='theme-onboarding-form')return;
    event.preventDefault();const data=new FormData(event.target),kit=data.get('room-theme-choice');
    const was=view.themeOnboarding;
    const resetLayout=was==='first'||data.get('room-theme-layout')==='reset';
    const patch=themeSelectionPatch(getState().scene,kit,{resetLayout});
    if(!patch){showError(Error('Escolha um dos estilos disponíveis.'));return;}
    // A newly initialized desktop room should reveal the full shelf and window.
    // The portrait phone keeps the immersive panoramic view; existing custom rooms stay untouched.
    if(resetLayout&&(doc?.defaultView?.innerWidth||0)>760)patch.camera={x:50,y:50,zoom:1,overview:true};
    view.themeOnboarding=null;
    try{store.applyRoomTheme(patch,{landscape:resetLayout?({rose:'garden',clean:'city',medieval:'forest',magic:'magic',christmas:'winter',illustrated:'field'}[kit]||'field'):undefined});}
    catch(error){view.themeOnboarding=was;showError(error);return;}
    view.selectedObjectId=null;view.decorate=false;view.roomMenu=false;view.modal=null;view.panel=null;
    delete view.themeOnboardingKit;delete view.themeOnboardingLayout;
    render();focusDialog();showToast('Seu ambiente está pronto. Personalize à vontade!');
  };
  const keys=event=>{
    const dialog=getDialog();if(!view.themeOnboarding||!dialog)return;
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return;}
    // Keep Tab inside the modal. Unchecked radios remain navigable by their arrow-key group.
    if(event.key!=='Tab')return;
    const focusable=[...dialog.querySelectorAll('button:not([disabled]),input[type="radio"]:checked')];
    if(!focusable.length)return;
    const first=focusable[0],last=focusable.at(-1),active=doc?.activeElement;
    if(event.shiftKey&&(active===first||!dialog.contains(active))){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&(active===last||!dialog.contains(active))){event.preventDefault();first.focus();}
  };
  app.addEventListener('click',click);app.addEventListener('change',change);app.addEventListener('submit',submit);
  doc?.addEventListener('keydown',keys,true);
  return ()=>{observer?.disconnect();app.removeEventListener?.('click',click);app.removeEventListener?.('change',change);app.removeEventListener?.('submit',submit);doc?.removeEventListener?.('keydown',keys,true);};
}
