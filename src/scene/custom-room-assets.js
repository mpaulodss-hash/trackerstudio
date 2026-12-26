import {escapeHtml as esc} from '../ui/icons.js';
import {normalizeAssets,prepareAssetImage,ASSET_MAX_CHARS} from '../features/life-assets.js';
import {renderCatalogPicker,safeDecorArt} from './rose-layered-art.js';
import {catalogPictureFrame,catalogPictureMarkup} from './catalog-picture.js';
import {normalizeDecorColor,renderDecorAppearanceControls,decorAppearanceVisual} from './decor-appearance.js';
import {shelfContactPlacement} from './placement-suggestions.js';
import {themeDecorItem} from './theme-decor.js';
import {extraDecorItem} from './extra-decor.js';
import {polishDecorItem} from './polish-decor.js';
import {fixtureFrameImageChars} from './fixture-styles.js';
import {sceneCameraFactor,normalizeSceneCamera,cameraFromAction,scenePointerSpace,inverseCameraDelta} from './scene-camera.js';
import {normalizePictureDesign,normalizePictureArtwork,pictureFrameRatio,renderPictureFrame,renderPictureEditor,readPictureFields,frameArtworkChars,analyzePictureArtwork} from './picture-frames.js';

const SAFE=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const clamp=(v,min,max,f)=>v!==null&&v!==''&&Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):f;
// Base64 data remain local; storage failures are checked atomically by the store.
export const ROOM_IMAGE_BUDGET=2400000;
export const ROOM_OBJECT_LIMIT=120;
export const ROOM_FRAMES={none:'Sem moldura',sticker:'Contorno recortado',wood:'Moldura madeira',paper:'Papel instantâneo',custom:'Moldura personalizada',art:'Minha arte de moldura'};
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
  const near=Math.abs(object.x-fixture.x)<12*scale&&Math.abs(object.y-fixture.y)<(surface==='shelf'?31:20)*scale;
  return moveRoomObject(scene,{...object,anchor:{surface}},near?{x:object.x,y:object.y}:{x:fixture.x,y:fixture.y+(surface==='shelf'?10*scale:0)});
}
export function roomObjectVisual(object){
  const im=normalizeRoomImage(object?.image),anchor=normalizeRoomAnchor(object?.anchor);
  const surface=anchor?.surface||(object?.y>=62?'desk':object?.x<24&&object?.y<61&&object?.art?'shelf':'wall');
  const ratio=pictureFrameRatio(im);
  return {classes:'room-surface-'+surface+(im?(im.frame==='catalog'?' room-catalog-picture':' room-personal-image'):''),style:im?'--room-image-ratio:'+ratio+';--room-image-width-factor:'+Math.min(1,ratio)+';':''};
}
export function normalizeRoomImage(raw){
  if(!raw||typeof raw.src!=='string'||raw.src.length>ASSET_MAX_CHARS||!SAFE.test(raw.src))return null;
  const artwork=normalizePictureArtwork(raw.frameArtwork);
  const catalog=catalogPictureFrame(raw.catalogFrameArt);
  const requested=raw.frame==='catalog'&&catalog?'catalog':Object.hasOwn(ROOM_FRAMES,raw.frame)?raw.frame:raw.kind==='sticker'?'none':'wood';
  const frame=requested==='art'&&!artwork?'custom':requested;
  return {src:raw.src,ratio:clamp(raw.ratio,.02,50,1),kind:raw.kind==='sticker'?'sticker':'image',frame,
    ...(raw.frameDesign||frame==='custom'?{frameDesign:normalizePictureDesign(raw.frameDesign)}:{}),
    ...(artwork?{frameArtwork:artwork}:{}),...(catalog?{catalogFrameArt:raw.catalogFrameArt,catalogFit:raw.catalogFit==='contain'?'contain':'cover'}:{})};
}
export function roomPictureChars(image){return (typeof image?.src==='string'?image.src.length:0)+frameArtworkChars(image?.frameArtwork);}
export function roomImageChars(scene){
  // Read raw byte counts as well as normalised state, so invalid images in an
  // imported backup cannot disappear silently. Shared mural artwork counts too.
  return fixtureFrameImageChars(scene)+
    (Array.isArray(scene?.customObjects)?scene.customObjects:[]).reduce((n,o)=>n+roomPictureChars(o?.image),0);
}
export function normalizeRoomImages(objects,reservedChars=0){
  let total=clamp(reservedChars,0,ROOM_IMAGE_BUDGET,0);
  return (Array.isArray(objects)?objects:[]).map(o=>{
    if(!o||typeof o!=='object')return o;
    if(!o.image)return o;
    const image=normalizeRoomImage(o.image);
    const {image:_,...rest}=o,chars=roomPictureChars(image);
    if(!image||total+chars>ROOM_IMAGE_BUDGET)return rest;
    total+=chars;return {...rest,image};
  });
}
const uid=()=> 'room-image-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));
export function roomImageObject(asset,{id=uid(),label=asset?.name,frame,x=53,y=43,scale=1,rotation=0,surface='wall'}={}){
  const image=normalizeRoomImage({...asset,frame:frame??asset?.frame??(asset?.kind==='sticker'?'sticker':'wood')});if(!image||roomPictureChars(asset)!==roomPictureChars(image))throw new Error('Imagem ou arte de moldura inválida ou grande demais para decorar.');
  return {id,type:'custom',label:String(label||'Imagem pessoal').trim().slice(0,40)||'Imagem pessoal',emoji:'✿',image,x:clamp(x,0,100,53),y:clamp(y,0,100,43),scale:clamp(scale,.2,6,1),rotation:clamp(rotation,-360,360,0),visible:true,anchor:{surface:Object.hasOwn(ROOM_SURFACES,surface)?surface:'wall'}};
}
export function nextPicturePlacement(scene){
  const slots=[[53,43],[33,40],[60,54],[29,53],[66,45],[44,56],[37,26],[58,24]];
  const occupied=[...Object.values(scene?.objects||{}),...(scene?.customObjects||[])].filter(o=>o?.visible!==false);
  const score=([x,y],i)=>Math.min(22,...occupied.map(o=>Math.hypot((x-o.x)*1.6,y-o.y)))-i*.12;
  const [x,y]=slots.reduce((best,slot,i)=>score(slot,i)>score(best,slots.indexOf(best))?slot:best,slots[0]);
  return {x,y};
}
export function addRoomImage(scene,asset,options){
  const list=Array.isArray(scene?.customObjects)?scene.customObjects:[];
  if(list.length>=ROOM_OBJECT_LIMIT)throw Error('Limite de objetos atingido. Remova um adorno para continuar.');
  const raw=roomImageObject(asset,{...nextPicturePlacement(scene),...options}),object=Object.hasOwn(fixtureBySurface,raw.anchor.surface)?attachRoomObject(scene,raw,raw.anchor.surface):raw;
  if(list.some(o=>o.id===object.id))throw Error('Este objeto já está na mesa.');
  if(roomImageChars(scene)+roomPictureChars(object.image)>ROOM_IMAGE_BUDGET)throw Error('Limite de imagens decorativas atingido. Remova um adorno ou escolha uma imagem menor.');
  return {object,customObjects:[...list,object]};
}
export function roomObjectPatch(object,patch={},scene){
  let next={...object};
  const {min:scaleMin,max:scaleMax}=roomObjectScaleBounds(object);
  for(const [key,min,max,f] of [['x',0,100,50],['y',0,100,50],['rotation',-360,360,0],['scale',scaleMin,scaleMax,1]])if(Object.hasOwn(patch,key))next[key]=clamp(patch[key],min,max,object[key]??f);
  if(Object.hasOwn(patch,'label'))next.label=String(patch.label||'Objeto').trim().slice(0,40)||'Objeto';
  if(Object.hasOwn(patch,'art')&&!next.image&&safeDecorArt(patch.art))next.art=safeDecorArt(patch.art);
  if(next.art&&(!next.image||next.image.frame==='catalog')&&Object.hasOwn(patch,'colorEnabled')){const color=patch.colorEnabled?normalizeDecorColor(patch.color):null;if(color)next.color=color;else delete next.color;}
  else if(next.art&&Object.hasOwn(patch,'color')){const color=normalizeDecorColor(patch.color);if(color)next.color=color;else delete next.color;}

  if(scene&&Object.hasOwn(patch,'surface')&&patch.surface!==(object.anchor?.surface||'free'))next=attachRoomObject(scene,next,patch.surface);else if(scene)next=moveRoomObject(scene,next,{x:next.x,y:next.y});
  if(Object.hasOwn(patch,'image')&&(next.image||catalogPictureFrame(next.art))){
    if(patch.image===null&&catalogPictureFrame(next.art)){delete next.image;return next;}
    const normalized=normalizeRoomImage(patch.image);
    if(!normalized||roomPictureChars(normalized)!==roomPictureChars(patch.image))throw Error('A moldura ou a imagem não é válida.');
    next.image=normalized;
  } else if(Object.hasOwn(patch,'frame')&&next.image&&Object.hasOwn(ROOM_FRAMES,patch.frame))next.image=normalizeRoomImage({...next.image,frame:patch.frame});
  return next;
}
export function renderRoomImage(object){const im=normalizeRoomImage(object?.image);return im?renderPictureFrame(im):'';}
const sections=Object.freeze({catalog:'Catálogo',assets:'Minhas imagens',frame:'Criar moldura'});
export function renderRoomAssetPicker(section, scene,{section:initial='catalog'}={}){
  const items=normalizeAssets(section).items;
  const active=Object.hasOwn(sections,initial)?initial:'catalog';
  const quick=[['catalog','✧','Objetos prontos'],['assets','▧','Enviar foto ou desenho'],['frame','□','Monte seu próprio quadro']];
  return '<section class="room-asset-picker" data-room-asset-picker>'+
    '<div class="room-create-options" aria-label="Como deseja decorar?">'+quick.map(([id,glyph,desc])=>'<button type="button" data-room-asset-action="open-section" data-room-section="'+id+'" aria-pressed="'+(active===id)+'"><span aria-hidden="true">'+glyph+'</span><strong>'+sections[id]+'</strong><small>'+desc+'</small></button>').join('')+'</div>'+
    '<details name="room-create-section" data-room-picker-section="catalog"'+(active==='catalog'?' open':'')+'><summary>Catálogo de objetos</summary>'+renderCatalogPicker(scene?.kit)+'</details>'+
    '<details name="room-create-section" data-room-picker-section="assets"'+(active==='assets'?' open':'')+'><summary>Meus elementos e fotos ('+items.length+')</summary>'+
    '<p>Toque na imagem que deseja colocar na mesa. A cópia continua aqui mesmo se excluir o original da biblioteca.</p>'+
    (items.length?'<div class="room-asset-gallery">'+items.map(item=>'<button type="button" class="room-asset-choice" data-room-asset-action="choose" data-room-asset-id="'+esc(item.id)+'"><img src="'+esc(item.src)+'" alt="" loading="lazy"><span>'+esc(item.name)+'</span></button>').join('')+'</div>':'<p class="room-asset-empty">Você ainda não guardou imagens na biblioteca.</p>')+
    '<fieldset><legend>Enviar uma imagem</legend><label>Nome (opcional)<input data-room-import-name maxlength="40" placeholder="Minha fotografia"></label><label class="room-check-row"><input type="checkbox" data-room-import-cutout> Recortar fundo uniforme</label><p>Imagens PNG e WebP com transparência preservam o recorte. Para ajustar a sensibilidade da remoção, use o Ateliê de elementos.</p><label class="room-file-label">Escolher foto ou desenho<input type="file" data-room-import-file accept="image/png,image/jpeg,image/webp"></label><p data-room-import-status role="status" aria-live="polite"></p></fieldset></details>'+
    '<details name="room-create-section" data-room-picker-section="frame"'+(active==='frame'?' open':'')+'><summary>Criar moldura personalizada</summary><div data-room-frame-builder><label>Nome do quadro<input data-room-frame-name maxlength="40" placeholder="Minha moldura"></label>'+renderPictureEditor(null,ROOM_FRAMES,{items,creating:true})+'<button type="button" class="button button-primary full-width" data-room-asset-action="create-frame" disabled>Colocar quadro no ambiente</button><p class="room-picture-help">Escolha a foto, personalize as bordas e confira a prévia. Você pode modificar o quadro depois.</p></div></details>'+
    '<small>'+Math.round(roomImageChars(scene)/ROOM_IMAGE_BUDGET*100)+'% do espaço destinado às imagens decorativas usado. Cópias entram no backup. O limite total também depende do espaço disponível no aparelho.</small></section>';
}
export function renderRoomAssetControls(object,assets,{studio=false}={}){
  if(!object||object.type!=='custom')return '';
  const im=normalizeRoomImage(object.image),items=normalizeAssets(assets).items,catalog=catalogPictureFrame(object.art),hasPicture=!!(im||catalog),frames=catalog?{catalog:'Moldura da peça',...ROOM_FRAMES}:ROOM_FRAMES;
  const {min,max}=roomObjectScaleBounds(object);
  const fields=[['x','Posição horizontal',0,100,1],['y','Posição vertical',0,100,1],['scale','Tamanho (×)',min,max,.05],['rotation','Rotação',-360,360,1]];
  const surface=normalizeRoomAnchor(object.anchor)?.surface||'free';
  const quick='<div data-room-quick-controls data-room-object-id="'+esc(object.id)+'" class="room-quick-controls"><div class="room-quick-head"><strong>'+esc(object.label)+'</strong><small>Personalize o objeto selecionado</small></div>'+
    '<div class="room-quick-actions"><button type="button" data-room-asset-action="quick" data-room-quick="shrink" aria-label="Diminuir objeto">−</button><span>'+Number(object.scale||1).toFixed(2)+'×</span><button type="button" data-room-asset-action="quick" data-room-quick="grow" aria-label="Aumentar objeto">＋</button><button type="button" data-room-asset-action="quick" data-room-quick="rotate">↻ Girar</button></div>'+
    '<small>Fixar em:</small><div class="room-surface-chips">'+Object.entries({free:'Livre',desk:'Mesa',wall:'Parede',shelf:'Estante',mural:'Mural',window:'Janela'}).map(([key,label])=>'<button type="button" data-room-asset-action="quick-surface" data-room-surface="'+key+'" aria-pressed="'+(key===surface)+'">'+label+'</button>').join('')+'</div>'+
    ((surface==='shelf'||(!object.anchor&&object.x<24&&object.y<61&&object.art))?'<button type="button" class="button button-soft full-width" data-room-asset-action="shelf-contact">Apoiar na prateleira mais próxima</button>':'')+
    (hasPicture?'<button type="button" class="button button-soft full-width" data-room-asset-action="open-picture">'+(im?'Personalizar moldura':'Colocar foto na moldura')+'</button>':'')+'</div>';
  const pictures=hasPicture?renderPictureEditor(im,frames,{items,catalogFrameArt:catalog?object.art:undefined,previewVisual:decorAppearanceVisual(object)}):'';
  return '<div class="room-selected-editor'+(studio?' object-studio-custom':'')+'">'+(studio?'':quick)+'<details class="room-object-controls" '+(studio?'open ':'')+'data-room-object-controls data-room-object-id="'+esc(object.id)+'"><summary>Ajustes precisos</summary>'+(studio&&pictures?'<div class="object-studio-picture-tools">'+pictures+'</div>':'')+'<label>Nome<input maxlength="40" data-room-object-field="label" value="'+esc(object.label)+'"></label><div class="room-object-grid">'+fields.map(([key,label,min,max,step])=>'<label>'+label+'<input type="number" data-room-object-field="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+clamp(object[key],min,max,key==='scale'?1:0)+'"></label>').join('')+'</div>'+
    '<label>Fixação<select data-room-object-field="surface">'+Object.entries(ROOM_SURFACES).map(([key,label])=>'<option value="'+key+'"'+(surface===key?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label><small>Ao fixar à estante, ao mural ou à janela, o adorno acompanha seus movimentos.</small>'+
    renderDecorAppearanceControls(object)+(studio?'':pictures)+
    '<button class="button button-primary button-small" type="button" data-room-asset-action="apply">Aplicar</button><button class="button button-ghost button-small" type="button" data-room-asset-action="ask-remove">Retirar adorno</button><div data-room-remove-confirm hidden><p>Retirar apenas este adorno da mesa? Os itens da biblioteca e dos cadernos não mudam.</p><button class="button button-small" type="button" data-room-asset-action="remove">Confirmar retirada</button><button class="button button-ghost button-small" type="button" data-room-asset-action="cancel-remove">Cancelar</button></div></details></div>';
}
export function roomDropPlacement(point,rect,fixture){
  if(!rect?.width||!rect?.height)return null;
  const d=inverseCameraDelta(point.x-(rect.left+rect.width/2),point.y-(rect.top+rect.height/2),rect.angle);
  const x=clamp(50+d.x/rect.width*100,0,100,53),y=clamp(50+d.y/rect.height*100,0,100,43);
  const surface={shelf:'shelf',wall:'mural',window:'window'}[fixture]||(y>=62?'desk':'wall');
  return {x,y,surface,camera:false};
}
export function attachRoomAssets(app,{getState,updateScene,view,render,showToast=()=>{}}={}){
  if(!app?.addEventListener)return;
  const drafts=new WeakMap();
  function draftFor(editor){
    let draft=drafts.get(editor);
    if(!draft){
      const id=editor.closest('[data-room-object-controls]')?.dataset.roomObjectId;
      const object=id?getState().scene.customObjects.find(o=>o.id===id):null,im=normalizeRoomImage(object?.image),catalogFrameArt=catalogPictureFrame(object?.art)?object.art:null;
      draft={photo:im,art:im?.frameArtwork||null,catalogFrameArt,busy:{photo:false,art:false},serial:{photo:0,art:0}};
      drafts.set(editor,draft);
    }
    return draft;
  }
  function compose(editor,draft=draftFor(editor),{strict=true}={}){
    const fields=readPictureFields(editor);
    if(!draft.photo){if(strict)throw Error('Escolha a foto ou desenho do quadro.');return null;}
    if(fields.frame==='art'&&!draft.art){if(strict)throw Error('Escolha primeiro uma imagem transparente para sua moldura.');return null;}
    const image={...draft.photo,frame:fields.frame};
    if(draft.catalogFrameArt){image.catalogFrameArt=draft.catalogFrameArt;image.catalogFit=fields.catalogFit;}
    delete image.frameArtwork;
    if(fields.frame==='custom'||draft.photo.frameDesign)image.frameDesign=fields.frameDesign;
    if(draft.art)image.frameArtwork={...draft.art,aperture:fields.aperture,fit:fields.fit};
    return normalizeRoomImage(image);
  }
  function repaint(editor){
    const draft=draftFor(editor),fields=readPictureFields(editor),preview=editor.querySelector('[data-room-picture-preview]');
    for(const panel of editor.querySelectorAll('[data-room-picture-mode]'))panel.hidden=panel.dataset.roomPictureMode!==fields.frame;
    for(const key of ['left','top','right','bottom']){
      const input=editor.querySelector('[data-room-picture-field="'+key+'"]');if(input)input.value=fields.aperture[key];
    }
    for(const input of editor.querySelectorAll('input[type="range"][data-room-picture-field]')){
      const output=editor.querySelector('[data-room-picture-value="'+input.dataset.roomPictureField+'"]');if(output)output.textContent=input.value+'%';
    }
    const image=compose(editor,draft,{strict:false});
    preview.innerHTML=image?'<div class="room-picture-preview-shape" style="--preview-ratio:'+pictureFrameRatio(image)+';--preview-width:'+Math.min(1,pictureFrameRatio(image))+'">'+renderPictureFrame(image)+'</div>':
      (!draft.photo&&draft.catalogFrameArt?'<div class="room-picture-preview-shape" style="--preview-ratio:'+catalogPictureFrame(draft.catalogFrameArt).ratio+';--preview-width:'+Math.min(1,catalogPictureFrame(draft.catalogFrameArt).ratio)+'">'+catalogPictureMarkup(null,draft.catalogFrameArt)+'</div>':'<span class="room-picture-placeholder"><b>＋</b>'+(!draft.photo?'Escolha uma foto para ver sua moldura aqui.':'Envie a arte transparente para completar sua moldura.')+'</span>');
    const indicator=editor.querySelector('[data-room-picture-art-indicator]'),forget=editor.querySelector('[data-room-asset-action="forget-art"]');
    if(indicator)indicator.textContent=draft.art?'Arte própria carregada':'Nenhuma arte carregada';
    if(forget)forget.hidden=!draft.art;
    const forgetPhoto=editor.querySelector('[data-room-asset-action="forget-photo"]');if(forgetPhoto)forgetPhoto.hidden=!draft.photo;
    const create=editor.closest('[data-room-frame-builder]')?.querySelector('[data-room-asset-action="create-frame"]');
    const apply=editor.closest('[data-room-object-controls]')?.querySelector('[data-room-asset-action="apply"]');
    const busy=draft.busy.photo||draft.busy.art;
    if(create)create.disabled=busy||!image;
    if(apply)apply.disabled=busy||(!image&&!(draft.catalogFrameArt&&!draft.photo));
    return image;
  }
  function cameraPatch(scene,object,preset){
    if(scene.theme!=='rose-layered'||!object)return {};
    const factor=sceneCameraFactor(app);
    const camera=normalizeSceneCamera({...cameraFromAction(scene.camera,preset||'desk',true,factor,scene.objects),x:object.x,y:object.y},true,factor);
    return {camera};
  }
  const place=(asset,options)=>{
    const state=getState(),{object,customObjects}=addRoomImage(state.scene,asset,options);
    updateScene({customObjects,...(options?.camera===false?{}:cameraPatch(state.scene,object,'desk'))});view.selectedObjectId=object.id;view.modal=null;
    view.decorate=true;view.panel=null;view.roomEditor=true;view.route='desk';
    render();showToast('Adorno colocado no ambiente.');
  };
  const patchObject=(id,patch,{pan=false}={})=>{
    const state=getState(),customObjects=state.scene.customObjects.map(o=>o.id===id?roomObjectPatch(o,patch,state.scene):o);
    const preset={shelf:'shelf',mural:'board',window:'window',desk:'desk',wall:'desk'}[patch.surface];
    updateScene({customObjects,...(pan&&preset?cameraPatch(state.scene,customObjects.find(o=>o.id===id),preset):{})});
    render();
  };
  app.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-room-asset-action]');if(!button)return;event.preventDefault();
    try{
      const action=button.dataset.roomAssetAction;
      if(action==='open-section'){
        const picker=button.closest('[data-room-asset-picker]'),section=button.dataset.roomSection;
        for(const node of picker.querySelectorAll('[data-room-picker-section]'))node.open=node.dataset.roomPickerSection===section;
        for(const control of picker.querySelectorAll('[data-room-asset-action="open-section"]'))control.setAttribute('aria-pressed',String(control===button));
        picker.querySelector('[data-room-picker-section="'+section+'"] summary')?.focus?.();return;
      }
      if(action==='choose'){
        const asset=normalizeAssets(getState().life.assets).items.find(a=>a.id===button.dataset.roomAssetId);
        if(!asset)throw Error('Imagem não encontrada.');place(asset);return;
      }
      if(action==='create-frame'){
        const builder=button.closest('[data-room-frame-builder]'),editor=builder.querySelector('[data-room-picture-editor]');
        const image=compose(editor),name=builder.querySelector('[data-room-frame-name]').value;
        place({...image,name:name||'Meu quadro'},{frame:image.frame});return;
      }
      if(action==='forget-photo'){
        const editor=button.closest('[data-room-picture-editor]'),draft=draftFor(editor);draft.photo=null;draft.art=null;
        editor.querySelector('[data-room-picture-field="frame"]').value='catalog';
        repaint(editor);editor.querySelector('[data-room-picture-status]').textContent='Foto retirada da prévia. Clique em Aplicar para guardar.';return;
      }
      if(action==='forget-art'){
        const editor=button.closest('[data-room-picture-editor]'),draft=draftFor(editor);draft.art=null;
        const selector=editor.querySelector('[data-room-picture-field="frame"]');
        if(selector.value==='art')selector.value='custom';
        repaint(editor);editor.querySelector('[data-room-picture-status]').textContent='Arte retirada da prévia. A foto permanece.';return;
      }
      const quick=button.closest('[data-room-quick-controls]');
      if(quick){
        const id=quick.dataset.roomObjectId,object=getState().scene.customObjects.find(o=>o.id===id);
        if(!object)return;
        if(action==='open-picture'){const details=quick.parentElement.querySelector('[data-room-object-controls]');details.open=true;details.querySelector('[data-room-picture-editor]')?.scrollIntoView?.({block:'nearest',behavior:'auto'});details.querySelector('[data-room-picture-field="frame"]')?.focus?.();return;}
        if(action==='shelf-contact'){
          const scene=getState().scene,world=app.querySelector('[data-scene-world]'),el=[...app.querySelectorAll('[data-object-kind="custom"]')].find(n=>n.dataset.sceneObject===id);
          const meta=themeDecorItem(object.art)||extraDecorItem(object.art)||polishDecorItem(object.art)||{};
          const position=shelfContactPlacement(scene,object,{worldHeight:world?.offsetHeight,worldWidth:world?.offsetWidth,width:el?.offsetWidth,height:el?.offsetHeight},meta);
          if(!position){showToast('A estante precisa estar visível para apoiar o adorno.');return;}
          patchObject(id,position);showToast('Adorno apoiado na prateleira.');return;
        }
        if(action==='quick-surface'){patchObject(id,{surface:button.dataset.roomSurface},{pan:true});return;}
        if(action==='quick'){
          const {min,max}=roomObjectScaleBounds(object),amount=button.dataset.roomQuick;
          if(amount==='rotate')patchObject(id,{rotation:(object.rotation+15)%360});
          else patchObject(id,{scale:clamp(object.scale*(amount==='grow'?1.15:1/1.15),min,max,1)});
          return;
        }
      }
      const controls=button.closest('[data-room-object-controls]');
      if(!controls)return;
      const id=controls.dataset.roomObjectId,list=getState().scene.customObjects,object=list.find(o=>o.id===id);
      if(!object)return;
      if(action==='ask-remove'||action==='cancel-remove'){controls.querySelector('[data-room-remove-confirm]').hidden=action!=='ask-remove';return;}
      if(action==='remove'){updateScene({customObjects:list.filter(o=>o.id!==id)});view.selectedObjectId=null;render();showToast('Adorno retirado; biblioteca e cadernos mantidos.');return;}
      if(action==='apply'){
        const patch=Object.fromEntries(Array.from(controls.querySelectorAll('[data-room-object-field]')).map(input=>[input.dataset.roomObjectField,input.type==='checkbox'?input.checked:input.value]));
        const editor=controls.querySelector('[data-room-picture-editor]');
        if(editor){const draft=draftFor(editor);if(draft.photo)patch.image=compose(editor);else if(draft.catalogFrameArt&&object.image)patch.image=null;}
        patchObject(id,patch);showToast('Ajustes guardados.');
      }
    }catch(e){showToast(e.message||'Não foi possível decorar.');}
  });
  app.addEventListener('toggle',event=>{
    const detail=event.target;if(!detail.matches?.('[data-room-picker-section]')||!detail.open)return;
    const picker=detail.closest('[data-room-asset-picker]');if(!picker)return;
    for(const other of picker.querySelectorAll('[data-room-picker-section]'))if(other!==detail)other.open=false;
    for(const control of picker.querySelectorAll('[data-room-asset-action="open-section"]'))control.setAttribute('aria-pressed',String(control.dataset.roomSection===detail.dataset.roomPickerSection));
  },true);
  app.addEventListener('input',event=>{
    const input=event.target;
    if(input.matches?.('[data-room-object-field="color"]')){const toggle=input.closest('[data-room-object-controls]')?.querySelector('[data-room-object-field="colorEnabled"]');if(toggle)toggle.checked=true;return;}
    if(!input.matches?.('input[data-room-picture-field]'))return;
    const editor=input.closest('[data-room-picture-editor]');if(editor)repaint(editor);
  });
  async function loadPicture(editor,role,source,input){
    const draft=draftFor(editor),token=++draft.serial[role],status=editor.querySelector('[data-room-picture-status]');
    draft.busy[role]=true;status.textContent='Preparando imagem localmente…';repaint(editor);
    if(input)input.disabled=true;
    try{
      if(typeof source!=='string'&&(!['image/png','image/jpeg','image/webp'].includes(source?.type)||source.size>30*1024*1024))throw Error('Escolha PNG, JPG ou WebP de até 30 MB.');
      const image=await prepareAssetImage(source,{cutout:false});
      if(!app.contains(editor)||draft.serial[role]!==token)return;
      if(role==='art'){
        const result=await analyzePictureArtwork(image);
        if(!app.contains(editor)||draft.serial[role]!==token)return;
        const previous=draft.art;
        const aperture=result.aperture||{left:15,top:15,right:15,bottom:15};draft.art={src:image.src,ratio:image.ratio,aperture,fit:previous?.fit||'cover'};
        for(const [key,value] of Object.entries(aperture)){const slider=editor.querySelector('[data-room-picture-field="'+key+'"]');if(slider)slider.value=String(value);}
        status.textContent=result.status==='detected'?'Arte carregada e abertura detectada automaticamente. Confira a prévia.':'Arte carregada. Ajuste manualmente as margens da abertura na prévia.';
      } else {draft.photo={...draft.photo,src:image.src,ratio:image.ratio,kind:'image'};status.textContent='Foto carregada. Confira a moldura.';}
    }catch(e){if(app.contains(editor)&&draft.serial[role]===token)status.textContent=e.message||'Não consegui preparar a imagem.';}
    finally{
      if(draft.serial[role]===token){draft.busy[role]=false;if(input){input.disabled=false;if(input.type==='file')input.value='';}if(app.contains(editor))repaint(editor);}
    }
  }
  app.addEventListener('change',async event=>{
    const input=event.target,editor=input.closest?.('[data-room-picture-editor]');
    if(editor){
      if(input.matches?.('[data-room-picture-field]')){repaint(editor);return;}
      if(input.matches?.('[data-room-picture-file]')){
        const file=input.files?.[0],role=input.dataset.roomPictureFile;if(file)await loadPicture(editor,role,file,input);return;
      }
      if(input.matches?.('[data-room-picture-library]')){
        const asset=normalizeAssets(getState().life.assets).items.find(a=>a.id===input.value),role=input.dataset.roomPictureLibrary;
        if(asset){if(role==='photo'){draftFor(editor).photo={...draftFor(editor).photo,src:asset.src,ratio:asset.ratio,kind:'image'};editor.querySelector('[data-room-picture-status]').textContent='Cópia da biblioteca preparada.';repaint(editor);}else await loadPicture(editor,role,asset.src,input);}return;
      }
    }
    if(!input.matches?.('[data-room-import-file]'))return;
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
  // The desktop file-drop shortcut is limited to files on the empty room
  // canvas while decorating; it cannot trigger during normal object drags.
  let dropBusy=false;
  const hasRoomFiles=event=>view.decorate&&view.route==='desk'&&!view.modal&&!view.panel&&([...(event.dataTransfer?.types||[])].includes('Files')||!!event.dataTransfer?.files?.length);
  const dropStage=event=>hasRoomFiles(event)&&!event.target?.closest?.('.room-edit-drawer,.room-floating-header,.selection-toolbar,.room-camera-dock')?event.target?.closest?.('#scene-stage')||null:null;
  app.addEventListener('dragover',event=>{
    if(!hasRoomFiles(event))return;
    const stage=dropStage(event);event.preventDefault();event.dataTransfer.dropEffect=stage?'copy':'none';
    if(stage)stage.classList.add('room-drop-ready');
    else for(const old of app.querySelectorAll?.('.room-drop-ready')||[])old.classList.remove('room-drop-ready');
  });
  app.addEventListener('dragleave',event=>{
    const stage=event.target?.closest?.('#scene-stage');if(stage&&(!event.relatedTarget||!event.relatedTarget.nodeType||!stage.contains(event.relatedTarget)))stage.classList.remove('room-drop-ready');
  });
  app.addEventListener('drop',async event=>{
    for(const stage of app.querySelectorAll?.('.room-drop-ready')||[])stage.classList.remove('room-drop-ready');
    if(!hasRoomFiles(event))return;const stage=dropStage(event);event.preventDefault();
    if(!stage){showToast('Solte a imagem diretamente sobre o ambiente, fora do menu.');return;}
    const files=Array.from(event.dataTransfer?.files||[]);
    if(dropBusy){showToast('Aguarde a imagem anterior terminar.');return;}
    if(files.length!==1){showToast('Arraste uma imagem de cada vez para o ambiente.');return;}
    const file=files[0],world=stage.querySelector('[data-scene-world]')||stage;
    const fixture=event.target.closest?.('[data-object-kind="hotspot"]')?.dataset.sceneObject;
    const options=roomDropPlacement({x:event.clientX,y:event.clientY},scenePointerSpace(world),fixture);
    if(!options)return;
    dropBusy=true;showToast('Preparando a imagem para o ambiente…');
    try{
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>30*1024*1024)throw Error('Escolha PNG, JPG ou WebP de até 30 MB.');
      const image=await prepareAssetImage(file,{cutout:false});
      if(view.route!=='desk'||!view.decorate||view.modal||view.panel)return;
      place({...image,name:file.name.replace(/\.[^.]+$/,''),kind:image.hasAlpha?'sticker':'image'},options);
    }catch(error){showToast(error.message||'Não consegui colocar a imagem no ambiente.');}
    finally{dropBusy=false;}
  });
}
