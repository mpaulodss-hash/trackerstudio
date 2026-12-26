import {icon,escapeHtml as esc} from '../ui/icons.js';
import {renderRoseBook} from '../ui/notebook-art.js';
import {renderLayeredProp,renderDecorArt,safeDecorArt,PLANT_ARTS} from './rose-layered-art.js';
import {fixtureStyleAttrs,fixtureStyleCSS,renderFixtureControls,renderFixtureDetailControls} from './fixture-styles.js';
import {renderBookPlacementControls} from './book-placement.js';
import {renderRoomAssetControls,renderRoomImage,roomObjectPatch} from './custom-room-assets.js';
import {catalogPictureFrame} from './catalog-picture.js';
import {decorAppearanceVisual,normalizeDecorColor} from './decor-appearance.js';
import {renderWallLayoutEditor,wallPreviewRatio} from '../features/life-board.js';
import {renderWindowWeather} from '../features/life-weather.js';
import {pictureFrameRatio} from './picture-frames.js';
import {objectScaleBounds} from './scene-transform.js';

const FIXTURE_LABELS={window:'Janela',shelf:'Estante',wall:'Mural magnético',clock:'Calendário e relógio',plant:'Planta ou flores'};
const FIXTURE_RATIOS={window:24/44*2.16,shelf:22/58*2.16,wall:22/32*2.16,clock:8.6/19*2.16,plant:180/220};
const finite=(v,f)=>v!==''&&v!=null&&Number.isFinite(Number(v))?Number(v):f;
const clamp=(v,min,max,f)=>Math.max(min,Math.min(max,finite(v,f)));
const objectFor=(state,id)=>state.scene.objects[id]||state.scene.customObjects.find(o=>o.id===id);
const bookFor=(state,o)=>state.notebooks.find(b=>b.id===o?.notebookId);
export const objectEditorLabel=(state,o)=>o?.type==='notebook'?bookFor(state,o)?.title||'Caderno':o?.label||FIXTURE_LABELS[o?.id]||'Objeto';
export function renderObjectEditorButton(id){
  return '<button type="button" class="button button-primary full-width object-studio-open" data-action="open-object-editor" data-object-id="'+esc(id)+'">'+icon('edit',17)+'<span>Editar peça</span></button>';
}
export function renderDrawerObjectCommands(state,o){
  if(!o)return '';
  const shelfBook=o.type==='notebook'&&o.placement?.mode==='shelf';
  return '<section class="object-drawer-complete" aria-label="Comandos da peça selecionada"><div class="object-drawer-name"><strong>'+esc(objectEditorLabel(state,o))+'</strong><small>Personalize em uma caixa exclusiva</small></div>'+
    renderObjectEditorButton(o.id)+'<div class="object-drawer-actions">'+(shelfBook?'':'<button data-action="object-smaller" aria-label="Diminuir objeto">−</button><button data-action="object-bigger" aria-label="Aumentar objeto">＋</button><button data-action="object-rotate" aria-label="Girar objeto">'+icon('rotate',16)+'</button>')+
    '<button data-action="object-hide" aria-label="Ocultar objeto">'+icon('close',16)+'</button><button data-action="object-deselect" aria-label="Desselecionar">'+icon('check',16)+'</button></div>'+
    (state.scene.theme==='rose-layered'?renderFixtureControls(o.id,o):'')+'</section>';
}
function previewRatio(state,o){
  if(o.type==='notebook')return 5/6;
  if(o.type==='custom'){const image=o.image?pictureFrameRatio(o.image):null;return image||catalogPictureFrame(o.art)?.ratio||1;}
  if(o.id==='wall')return wallPreviewRatio(o);
  return FIXTURE_RATIOS[o.id]||1;
}
function previewMarkup(state,o){
  const ratio=previewRatio(state,o),tilt=clamp(o.rotation,-360,360,0),scale=clamp(.85+(.15*(finite(o.scale,1)-1)),.65,1.3,1);
  const finish=decorAppearanceVisual(o),style='--object-preview-ratio:'+ratio+';--object-preview-angle:'+tilt+'deg;--object-preview-scale:'+scale+';'+finish.style;
  if(o.type==='notebook'){const book=bookFor(state,o);return book?'<div class="object-studio-preview-art is-preview-book" style="'+style+'">'+renderRoseBook(book)+'</div>':'';}
  if(o.type==='custom'){
    const artwork=renderRoomImage(o)||(safeDecorArt(o.art)?renderDecorArt(o.art,'object-preview-'+o.id,state.scene.kit):'<span class="object-preview-emoji">'+esc(o.emoji||'✿')+'</span>');
    return '<div class="object-studio-preview-art is-preview-decor '+finish.classes+'" style="'+style+'"><span class="object-preview-decor-art">'+artwork+'</span></div>';
  }
  const window=o.id==='window'?
    '<div class="layered-fixture-content layered-fixture-content--window scene-window-live" aria-hidden="true" inert>'+renderWindowWeather(state.life?.weather,{compact:true,link:false})+'</div>':'';
  return '<div class="object-studio-preview-art object-preview-fixture layered-fixture prop-'+esc(o.id)+' '+finish.classes+'"'+fixtureStyleAttrs(o.id,o)+' style="'+style+fixtureStyleCSS(o.id,o)+'"><span class="prop-art">'+renderLayeredProp(o.id,o,state.scene.kit)+'</span>'+window+'</div>';
}
function previewStage(state,o){
  return '<section class="object-studio-stage scene-theme-layered" data-object-studio-preview role="img" aria-label="Prévia ampliada de '+esc(objectEditorLabel(state,o))+'"><span class="object-studio-caption">PRÉVIA DA PEÇA</span>'+previewMarkup(state,o)+'<small>Prévia ampliada · o tamanho real está na mesa</small></section>';
}
function basicControls(state,o){
  const shelfBook=o.type==='notebook'&&o.placement?.mode==='shelf',bounds=objectScaleBounds(o),book=bookFor(state,o);
  const field=(key,label,min,max,step,fallback)=>'<label>'+label+'<input type="number" data-object-editor-field="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+clamp(o[key],min,max,fallback)+'"></label>';
  const geometry=shelfBook?'<small>O livro acompanha a prateleira. A posição é ajustada nos controles de guardar.</small>':
    '<div class="object-studio-fields">'+field('x','Posição horizontal (%)',0,100,1,50)+field('y','Posição vertical (%)',0,100,1,50)+field('scale','Tamanho (×)',bounds.min,bounds.max,.05,1)+field('rotation','Rotação (°)',-360,360,1,0)+'</div>';
  const plant=o.id==='plant'?'<label>Espécie ou modelo<select data-object-editor-field="art">'+PLANT_ARTS.map(i=>'<option value="'+esc(i.art)+'"'+(o.art===i.art?' selected':'')+'>'+esc(i.label)+'</option>').join('')+'</select></label><label class="room-check-row"><input type="checkbox" data-object-editor-field="colorEnabled"'+(normalizeDecorColor(o.color)?' checked':'')+'> Personalizar tonalidade</label><label>Cor da planta<input type="color" data-object-editor-field="color" value="'+(normalizeDecorColor(o.color)||'#78976e')+'"></label>':'';
  const placement=o.type==='notebook'?renderBookPlacementControls(state,o)+(book?'<button type="button" class="button button-soft full-width" data-action="edit-notebook" data-id="'+esc(book.id)+'">'+icon('edit',16)+' Editar capa e cores</button>':''):'';
  return '<div class="object-studio-basic" data-object-editor-basic><h3>Posição e dimensão</h3>'+geometry+plant+(!shelfBook?'<button type="button" class="button button-primary full-width" data-object-editor-action="apply">Aplicar posição e tamanho</button>':'')+placement+
    (o.type!=='notebook'?'<section class="object-studio-variant"><h3>Modelo e cor</h3>'+renderFixtureControls(o.id,o)+renderFixtureDetailControls(o.id,o)+(o.id==='window'?'<button type="button" class="button button-soft full-width" data-action="open-life" data-life-tab="weather">Personalizar vista pela janela</button>':'')+'</section>':'')+
    '<p data-object-editor-status role="status" aria-live="polite"></p></div>';
}
export function renderObjectEditor(state,id){
  const object=objectFor(state,id);
  if(!object)return '<div class="modal-backdrop" data-action="close-modal"><section class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h2>Peça indisponível</h2></div><button class="button button-soft" data-action="close-modal">Voltar</button></section></div>';
  const label=objectEditorLabel(state,object),personal=object.type==='custom'&&(object.image||catalogPictureFrame(object.art));
  const body=object.type==='custom'?
    (personal?'<div class="object-studio-single-picture">'+renderRoomAssetControls(object,state.life?.assets,{studio:true})+'</div>':'<div class="object-studio-layout">'+previewStage(state,object)+'<div class="object-studio-control-panel">'+renderRoomAssetControls(object,state.life?.assets,{studio:true})+'</div></div>'):
    '<div class="object-studio-layout">'+(object.id==='wall'?'<section class="object-studio-wall-stage">'+renderWallLayoutEditor(state.life?.board,{frame:object,kit:state.scene.kit,scope:'modal'})+'</section>':previewStage(state,object))+'<div class="object-studio-control-panel">'+basicControls(state,object)+'</div></div>';
  return '<div class="modal-backdrop" data-action="close-modal"><section class="modal-card object-studio-modal" data-object-studio-editor data-object-id="'+esc(id)+'" role="dialog" aria-modal="true" aria-labelledby="object-studio-title"><div class="modal-head"><div><span class="eyebrow">ATELIÊ DA PEÇA</span><h2 id="object-studio-title">'+esc(label)+'</h2><p>Veja a peça ampliada e personalize sem cobrir o cenário. Mudanças de posição e imagem são guardadas ao aplicar.</p></div><button type="button" class="icon-button" data-action="close-modal" aria-label="Fechar edição">'+icon('close',17)+'</button></div>'+body+
    '<div class="modal-actions object-studio-footer"><button type="button" class="button button-soft full-width" data-action="close-modal">Voltar ao ambiente</button></div></section></div>';
}
function readGeometry(root,object){
  const fields=Object.fromEntries([...root.querySelectorAll('[data-object-editor-field]')].map(el=>[el.dataset.objectEditorField,el.type==='checkbox'?el.checked:el.value]));
  const b=objectScaleBounds(object),patch={};
  for(const [key,min,max] of [['x',0,100],['y',0,100],['scale',b.min,b.max],['rotation',-360,360]])if(Object.hasOwn(fields,key))patch[key]=clamp(fields[key],min,max,object[key]);
  if(object.id==='plant'){
    if(PLANT_ARTS.some(i=>i.art===fields.art))patch.art=fields.art;
    patch.color=fields.colorEnabled?normalizeDecorColor(fields.color):null;
  }
  return patch;
}
function readCustomDraft(root,scene,object){
  const fields=Object.fromEntries([...root.querySelectorAll('[data-room-object-field]')].map(el=>[el.dataset.roomObjectField,el.type==='checkbox'?el.checked:el.value]));
  return roomObjectPatch(object,fields,scene);
}
export function attachObjectEditor(app,{store,getState,view,render,showToast=()=>{}}={}){
  if(!app?.addEventListener)return ()=>{};
  const editorRoot=e=>e.target?.closest?.('[data-object-studio-editor]');
  const updatePreview=(root,state,object)=>{
    const preview=root.querySelector('[data-object-studio-preview]');
    if(preview){const draft=object.type==='custom'?readCustomDraft(root,state.scene,object):{...object,...readGeometry(root,object)};
      preview.innerHTML='<span class="object-studio-caption">PRÉVIA DA PEÇA</span>'+previewMarkup(state,draft)+'<small>Prévia ampliada · o tamanho real está na mesa</small>';
    }else if(object.type==='custom'){
      const picture=root.querySelector('[data-room-picture-preview]'),draft=readCustomDraft(root,state.scene,object),finish=decorAppearanceVisual(draft);
      if(picture){picture.classList.toggle('is-decor-tinted',!!finish.classes);picture.style.setProperty('--decor-tint-filter',finish.style.replace(/^--decor-tint-filter:/,'').replace(/;$/,''));}
    }
  };
  const input=e=>{
    const root=editorRoot(e);if(!root||!e.target.matches?.('[data-object-editor-field],[data-room-object-field]'))return;
    const state=getState(),object=objectFor(state,root.dataset.objectId);if(!object)return;
    if(e.target.matches('[data-object-editor-field="color"]')){const toggle=root.querySelector('[data-object-editor-field="colorEnabled"]');if(toggle)toggle.checked=true;}
    try{updatePreview(root,state,object);}catch{}
  };
  const click=e=>{
    const button=e.target?.closest?.('[data-object-editor-action]'),root=editorRoot(e);if(!button||!root)return;
    if(button.dataset.objectEditorAction!=='apply')return;e.preventDefault();
    const object=objectFor(getState(),root.dataset.objectId);if(!object)return;
    try{const patch=readGeometry(root,object);store.updateSceneObject(object.id,patch);render();showToast('Ajustes da peça guardados.');}
    catch(error){const status=root.querySelector('[data-object-editor-status]');if(status)status.textContent=error.message||'Não foi possível guardar os ajustes.';showToast(error.message);}
  };
  app.addEventListener('input',input);app.addEventListener('change',input);app.addEventListener('click',click);
  return ()=>{app.removeEventListener('input',input);app.removeEventListener('change',input);app.removeEventListener('click',click);};
}
