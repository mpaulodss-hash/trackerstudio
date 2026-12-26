import {escapeHtml as esc} from '../ui/icons.js';
import {normalizeAssets,prepareAssetImage,ASSET_MAX_CHARS} from '../features/life-assets.js';
import {renderCatalogPicker} from './rose-layered-art.js';

const SAFE=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const clamp=(v,min,max,f)=>v!==null&&v!==''&&Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):f;
// Base64 data remain local; storage failures are checked atomically by the store.
export const ROOM_IMAGE_BUDGET=2400000;
export const ROOM_OBJECT_LIMIT=120;
export const ROOM_FRAMES={none:'Sem moldura',sticker:'Contorno recortado',wood:'Moldura madeira',paper:'Papel instantâneo'};
export const ROOM_SURFACES={free:'Livre',desk:'Apoiado na mesa',wall:'Fixado na parede',shelf:'Preso à estante',mural:'Preso ao mural',window:'Preso à janela'};
const fixtureBySurface={shelf:'shelf',mural:'wall',window:'window'};
export const roomObjectScaleBounds=object=>object?.image?{min:.2,max:6}:object?.art?{min:.3,max:3.5}:{min:.65,max:1.5};
function fixtureFor(scene,surface){return scene?.objects?.[fixtureBySurface[surface]]||null;}
export function normalizeRoomAnchor(raw){
  if(!raw||!Object.hasOwn(ROOM_SURFACES,raw.surface))return null;
  return {surface:raw.surface,...(Object.hasOwn(fixtureBySurface,raw.surface)?{dx:clamp(raw.dx,-100,100,0),dy:clamp(raw.dy,-100,100,0)}:{})};
}
// Relative offsets are measured in independent scene x/y axes. Moving or scaling
// a fixture moves attached objects, without changing their own art or size.
export function roomAnchorTarget(object){return fixtureBySurface[normalizeRoomAnchor(object?.anchor)?.surface]||null;}
export function roomObjectVisible(object,scene){const target=roomAnchorTarget(object);return object?.visible!==false&&(!target||scene?.objects?.[target]?.visible!==false);}
export function normalizeRoomPlacement(object,scene){
  const anchor=normalizeRoomAnchor(object?.anchor);if(!anchor){const {anchor:_,...rest}=object;return rest;}
  const fixture=fixtureFor(scene,anchor.surface);
  if(!fixture)return {...object,anchor};
  const f=clamp(fixture.scale,.1,6,1);
  return {...object,anchor,x:clamp(fixture.x+anchor.dx*f,0,100,50),y:clamp(fixture.y+anchor.dy*f,0,100,50)};
}
export function moveRoomObject(scene,object,patch={}){
  const next={...object,x:clamp(patch.x,0,100,object.x),y:clamp(patch.y,0,100,object.y)};
  const anchor=normalizeRoomAnchor(object.anchor),fixture=fixtureFor(scene,anchor?.surface);
  if(fixture){const f=clamp(fixture.scale,.1,6,1);next.anchor={surface:anchor.surface,dx:clamp((next.x-fixture.x)/f,-100,100,0),dy:clamp((next.y-fixture.y)/f,-100,100,0)};}
  return next;
}
export function attachRoomObject(scene,object,surface){
  if(!Object.hasOwn(ROOM_SURFACES,surface))return object;
  if(surface==='free')return {...object,anchor:{surface}};
  const fixture=fixtureFor(scene,surface);
  if(!fixture)return {...object,anchor:{surface},...(surface==='desk'&&object.y<62?{y:76}:surface==='wall'&&object.y>61?{y:44}:{})};
  const scale=clamp(fixture.scale,.1,6,1);
  const near=Math.abs(object.x-fixture.x)<12*scale&&Math.abs(object.y-fixture.y)<20*scale;
  return moveRoomObject(scene,{...object,anchor:{surface}},near?{x:object.x,y:object.y}:{x:fixture.x,y:fixture.y+(surface==='shelf'?10*scale:0)});
}
export function roomObjectVisual(object){
  const im=normalizeRoomImage(object?.image),anchor=normalizeRoomAnchor(object?.anchor);
  const surface=anchor?.surface||(object?.y>=62?'desk':object?.x<24&&object?.y<61&&object?.art?'shelf':'wall');
  return {classes:'room-surface-'+surface+(im?' room-personal-image':''),style:im?'--room-image-ratio:'+im.ratio+';--room-image-width-factor:'+Math.min(1,im.ratio)+';':''};
}
export function normalizeRoomImage(raw){
  if(!raw||typeof raw.src!=='string'||raw.src.length>ASSET_MAX_CHARS||!SAFE.test(raw.src))return null;
  return {src:raw.src,ratio:clamp(raw.ratio,.02,50,1),kind:raw.kind==='sticker'?'sticker':'image',frame:Object.hasOwn(ROOM_FRAMES,raw.frame)?raw.frame:raw.kind==='sticker'?'none':'wood'};
}
export function roomImageChars(scene){
  return (Array.isArray(scene?.customObjects)?scene.customObjects:[]).reduce((n,o)=>n+(typeof o?.image?.src==='string'?o.image.src.length:0),0);
}
export function normalizeRoomImages(objects){
  let total=0;
  return (Array.isArray(objects)?objects:[]).map(o=>{
    if(!o||typeof o!=='object')return o;
    if(!o.image)return o;
    const image=normalizeRoomImage(o.image);
    const {image:_,...rest}=o;
    if(!image||total+image.src.length>ROOM_IMAGE_BUDGET)return rest;
    total+=image.src.length;return {...rest,image};
  });
}
const uid=()=> 'room-image-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));
export function roomImageObject(asset,{id=uid(),label=asset?.name,frame,x=53,y=43,scale=1,rotation=0,surface='wall'}={}){
  const image=normalizeRoomImage({...asset,frame:frame??asset?.frame??(asset?.kind==='sticker'?'sticker':'wood')});if(!image)throw new Error('Imagem inválida ou grande demais para decorar.');
  return {id,type:'custom',label:String(label||'Imagem pessoal').trim().slice(0,40)||'Imagem pessoal',emoji:'✿',image,x:clamp(x,0,100,53),y:clamp(y,0,100,43),scale:clamp(scale,.2,6,1),rotation:clamp(rotation,-360,360,0),visible:true,anchor:{surface:Object.hasOwn(ROOM_SURFACES,surface)?surface:'wall'}};
}
export function addRoomImage(scene,asset,options){
  const list=Array.isArray(scene?.customObjects)?scene.customObjects:[];
  if(list.length>=ROOM_OBJECT_LIMIT)throw Error('Limite de objetos atingido. Remova um adorno para continuar.');
  const raw=roomImageObject(asset,options),object=Object.hasOwn(fixtureBySurface,raw.anchor.surface)?attachRoomObject(scene,raw,raw.anchor.surface):raw;
  if(list.some(o=>o.id===object.id))throw Error('Este objeto já está na mesa.');
  if(roomImageChars(scene)+object.image.src.length>ROOM_IMAGE_BUDGET)throw Error('Limite de imagens decorativas atingido. Remova um adorno ou escolha uma imagem menor.');
  return {object,customObjects:[...list,object]};
}
export function roomObjectPatch(object,patch={},scene){
  let next={...object};
  const {min:scaleMin,max:scaleMax}=roomObjectScaleBounds(object);
  for(const [key,min,max,f] of [['x',0,100,50],['y',0,100,50],['rotation',-360,360,0],['scale',scaleMin,scaleMax,1]])if(Object.hasOwn(patch,key))next[key]=clamp(patch[key],min,max,object[key]??f);
  if(Object.hasOwn(patch,'label'))next.label=String(patch.label||'Objeto').trim().slice(0,40)||'Objeto';
  if(scene&&Object.hasOwn(patch,'surface')&&patch.surface!==(object.anchor?.surface||'free'))next=attachRoomObject(scene,next,patch.surface);else if(scene)next=moveRoomObject(scene,next,{x:next.x,y:next.y});
  if(Object.hasOwn(patch,'frame')&&next.image&&Object.hasOwn(ROOM_FRAMES,patch.frame))next.image={...next.image,frame:patch.frame};
  return next;
}
export function renderRoomImage(object){
  const im=normalizeRoomImage(object?.image);if(!im)return '';
  return '<span class="room-image-art room-frame-'+im.frame+'" style="--room-image-ratio:'+im.ratio+'"><img src="'+esc(im.src)+'" alt="" draggable="false"></span>';
}
export function renderRoomAssetPicker(section, scene){
  const items=normalizeAssets(section).items;
  return '<section class="room-asset-picker" data-room-asset-picker><details open><summary>Catálogo de objetos</summary>'+renderCatalogPicker(scene?.kit)+'</details><details><summary>Meus elementos e fotos ('+items.length+')</summary>'+
    '<p>Copie uma imagem da biblioteca para sua mesa. A cópia permanece se você excluir o elemento original.</p>'+
    (items.length?'<div class="room-asset-gallery">'+items.map(item=>'<button type="button" class="room-asset-choice" data-room-asset-action="choose" data-room-asset-id="'+esc(item.id)+'"><img src="'+esc(item.src)+'" alt="" loading="lazy"><span>'+esc(item.name)+'</span></button>').join('')+'</div>':'<p class="room-asset-empty">Você ainda não guardou imagens na biblioteca.</p>')+
    '<fieldset><legend>Imagem nova</legend><label>Nome <input data-room-import-name maxlength="40" placeholder="Minha fotografia"></label><label><input type="checkbox" data-room-import-cutout> Remover fundo uniforme</label><p>O recorte é local e funciona melhor em fundos lisos; confira a foto depois de colocá-la. Para ajustar a sensibilidade, use o Ateliê de elementos.</p><label class="room-file-label">Escolha foto ou desenho<input type="file" data-room-import-file accept="image/png,image/jpeg,image/webp"></label><p data-room-import-status role="status" aria-live="polite"></p></fieldset></details>'+
    '<small>'+Math.round(roomImageChars(scene)/ROOM_IMAGE_BUDGET*100)+'% do espaço destinado às imagens decorativas usado. Cópias entram no backup. O limite total também depende do espaço disponível no aparelho.</small></section>';
}
export function renderRoomAssetControls(object){
  if(!object||object.type!=='custom')return '';
  const im=normalizeRoomImage(object.image);
  const {min,max}=roomObjectScaleBounds(object);
  const fields=[['x','Posição horizontal',0,100,1],['y','Posição vertical',0,100,1],['scale','Tamanho (×)',min,max,.05],['rotation','Rotação',-360,360,1]];
  const surface=normalizeRoomAnchor(object.anchor)?.surface||'free';
  return '<details class="room-object-controls" data-room-object-controls data-room-object-id="'+esc(object.id)+'"><summary>Ajustes precisos</summary><label>Nome<input maxlength="40" data-room-object-field="label" value="'+esc(object.label)+'"></label><div class="room-object-grid">'+fields.map(([key,label,min,max,step])=>'<label>'+label+'<input type="number" data-room-object-field="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+clamp(object[key],min,max,key==='scale'?1:0)+'"></label>').join('')+'</div>'+
    '<label>Fixação<select data-room-object-field="surface">'+Object.entries(ROOM_SURFACES).map(([key,label])=>'<option value="'+key+'"'+(surface===key?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label><small>Ao fixar à estante, ao mural ou à janela, o adorno acompanha seus movimentos.</small>'+
    (im?'<label>Moldura<select data-room-object-field="frame">'+Object.entries(ROOM_FRAMES).map(([key,label])=>'<option value="'+key+'"'+(im.frame===key?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>':'')+
    '<button class="button button-primary button-small" type="button" data-room-asset-action="apply">Aplicar</button><button class="button button-ghost button-small" type="button" data-room-asset-action="ask-remove">Retirar adorno</button><div data-room-remove-confirm hidden><p>Retirar apenas este adorno da mesa? Os itens da biblioteca e dos cadernos não mudam.</p><button class="button button-small" type="button" data-room-asset-action="remove">Confirmar retirada</button><button class="button button-ghost button-small" type="button" data-room-asset-action="cancel-remove">Cancelar</button></div></details>';
}
export function attachRoomAssets(app,{getState,updateScene,view,render,showToast=()=>{}}={}){
  if(!app?.addEventListener)return;
  const place=asset=>{
    const state=getState(),{object,customObjects}=addRoomImage(state.scene,asset);
    updateScene({customObjects});view.selectedObjectId=object.id;view.modal=null;render();showToast('Adorno colocado na mesa.');
  };
  app.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-room-asset-action]');if(!button)return;event.preventDefault();
    try{
      const action=button.dataset.roomAssetAction;
      if(action==='choose'){
        const asset=normalizeAssets(getState().life.assets).items.find(a=>a.id===button.dataset.roomAssetId);
        if(!asset)throw Error('Imagem não encontrada.');place(asset);return;
      }
      const controls=button.closest('[data-room-object-controls]');
      if(!controls)return;
      const id=controls.dataset.roomObjectId,list=getState().scene.customObjects,object=list.find(o=>o.id===id);
      if(!object)return;
      if(action==='ask-remove'||action==='cancel-remove'){controls.querySelector('[data-room-remove-confirm]').hidden=action!=='ask-remove';return;}
      if(action==='remove'){updateScene({customObjects:list.filter(o=>o.id!==id)});view.selectedObjectId=null;render();showToast('Adorno retirado; biblioteca e cadernos mantidos.');return;}
      if(action==='apply'){
        const patch=Object.fromEntries(Array.from(controls.querySelectorAll('[data-room-object-field]')).map(input=>[input.dataset.roomObjectField,input.value]));
        updateScene({customObjects:list.map(o=>o.id===id?roomObjectPatch(o,patch,getState().scene):o)});render();showToast('Ajustes guardados.');
      }
    }catch(e){showToast(e.message||'Não foi possível decorar.');}
  });
  app.addEventListener('change',async event=>{
    const input=event.target;if(!input.matches?.('[data-room-import-file]'))return;
    const file=input.files?.[0],picker=input.closest('[data-room-asset-picker]'),owner=view.modal;
    if(!file||!picker)return;
    const status=picker.querySelector('[data-room-import-status]'),name=picker.querySelector('[data-room-import-name]').value;
    const cutout=picker.querySelector('[data-room-import-cutout]').checked;
    input.disabled=true;status.textContent='Preparando localmente…';
    try{
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>30*1024*1024)throw Error('Escolha PNG, JPG ou WebP de até 30 MB.');
      const image=await prepareAssetImage(file,{cutout});
      if(view.modal!==owner||!app.contains(picker))return;
      place({...image,name:name||file.name.replace(/\.[^.]+$/,''),kind:cutout||image.hasAlpha?'sticker':'image'});
    }catch(e){if(view.modal===owner&&app.contains(picker)){status.textContent=e.message;showToast(e.message);}}
    finally{input.disabled=false;input.value='';}
  });
}
