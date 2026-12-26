import { escapeHtml as esc, icon } from '../ui/icons.js';
import { makeCoverImage } from '../ui/cover-layers.js';

export const ASSET_MAX_CHARS = 145000;
export const ASSET_IMAGE_BUDGET = 850000;
export const ASSET_ITEM_LIMIT = 60;
const SAFE_IMAGE=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const SAFE_ID=/^[a-zA-Z0-9_-]{1,80}$/;
const TAG_LIMIT=12;
const cleanText=(value,max)=>String(value??'').trim().slice(0,max);
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const validStamp=value=>typeof value==='string'&&value.length<=40&&Number.isFinite(Date.parse(value))?value:'';
const clamp=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;
const uid=()=> 'asset-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12));

export function normalizeAssetTags(value){
  const source=Array.isArray(value)?value:String(value??'').split(',');
  const seen=new Set(),tags=[];
  for(const raw of source){
    const tag=cleanText(raw,24),key=fold(tag);
    if(!tag||seen.has(key))continue;
    tags.push(tag);seen.add(key);if(tags.length>=TAG_LIMIT)break;
  }
  return tags;
}
function normalizeAssetItem(raw,index=0){
  if(!raw||typeof raw!=='object'||typeof raw.src!=='string'||raw.src.length>ASSET_MAX_CHARS||!SAFE_IMAGE.test(raw.src))return null;
  const id=SAFE_ID.test(String(raw.id||''))?String(raw.id):'asset-import-'+(index+1);
  return {id,name:cleanText(raw.name,80)||'Elemento sem título',tags:normalizeAssetTags(raw.tags),
    kind:raw.kind==='sticker'?'sticker':'image',src:raw.src,ratio:clamp(raw.ratio,.02,50,1),
    createdAt:validStamp(raw.createdAt),updatedAt:validStamp(raw.updatedAt)};
}
/** Local-only normalized storage; invalid or over-budget backup items are not rendered. */
export function normalizeAssets(raw) {
  const input=Array.isArray(raw)?raw:Array.isArray(raw?.items)?raw.items:[];
  const items=[],ids=new Set();let chars=0;
  for(let index=0;index<input.length&&items.length<ASSET_ITEM_LIMIT;index++){
    const item=normalizeAssetItem(input[index],index);
    if(!item||ids.has(item.id)||chars+item.src.length>ASSET_IMAGE_BUDGET)continue;
    chars+=item.src.length;ids.add(item.id);items.push(item);
  }
  return {items};
}
export function assetImageChars(section){
  const items=Array.isArray(section)?section:Array.isArray(section?.items)?section.items:[];
  return items.reduce((n,item)=>n+(typeof item?.src==='string'?item.src.length:0),0);
}
export function searchAssets(section,query='',kind='all'){
  const words=fold(query).trim().split(/\s+/).filter(Boolean);
  return normalizeAssets(section).items.filter(item=>(kind==='all'||item.kind===kind)&&words.every(word=>fold([item.name,...item.tags].join(' ')).includes(word)));
}

/** Strict local write: never silently drops another item to make space. */
export function putAsset(section,input,now=new Date()){
  const current=normalizeAssets(section),stamp=now.toISOString(),id=SAFE_ID.test(String(input?.id||''))?String(input.id):uid();
  const before=current.items.find(item=>item.id===id);
  const name=cleanText(input?.name,80);
  if(!name)throw new Error('Dê um nome ao elemento.');
  const item=normalizeAssetItem({...input,name,id,createdAt:before?.createdAt||stamp,updatedAt:stamp});
  if(!item)throw new Error('A imagem não é válida ou está grande demais.');
  const items=before?current.items.map(old=>old.id===id?item:old):[item,...current.items];
  if(items.length>ASSET_ITEM_LIMIT)throw new Error('A biblioteca atingiu o limite de elementos. Remova um elemento para continuar.');
  if(assetImageChars({items})>ASSET_IMAGE_BUDGET)throw new Error('A biblioteca está cheia. Remova um elemento ou escolha uma imagem menor.');
  return {items};
}
export function removeAsset(section,id){
  return {items:normalizeAssets(section).items.filter(item=>item.id!==id)};
}

export async function prepareAssetImage(fileOrSrc,options={}){
  // Reuse the verified cover pipeline for local decoding and uniform-background removal.
  const result=await makeCoverImage(fileOrSrc,{cutout:options.cutout===true,tolerance:clamp(options.tolerance,10,110,42)});
  if(typeof result.src==='string'&&SAFE_IMAGE.test(result.src)&&result.src.length<=ASSET_MAX_CHARS)
    return {src:result.src,ratio:clamp(result.ratio,.02,50,1)};
  // Covers can accept up to 240k characters; journal images only 160k. Compress
  // further without a JPEG fallback (that would erase sticker transparency).
  if(typeof result.src!=='string'||!SAFE_IMAGE.test(result.src))throw new Error('Imagem inválida.');
  const image=new Image();
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Não consegui preparar a imagem.'));image.src=result.src;});
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Não consegui redimensionar a imagem.');
  for(const max of [540,400,300,220,160]){
    const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    for(const quality of [.82,.62,.42,.30]){
      const src=canvas.toDataURL('image/webp',quality);
      if(src.length<=ASSET_MAX_CHARS&&SAFE_IMAGE.test(src))return {src,ratio:canvas.width/canvas.height};
    }
  }
  throw new Error('Não consegui compactar a imagem para os cadernos. Tente uma versão menor.');
}

const TYPE_LABEL={image:'Imagem',sticker:'Adesivo'};
const modeName=mode=>mode==='cover'?'capa':mode==='journal'?'folha':'editor';
function assetThumb(item,extra=''){
  // item is normalized, so only a safe embedded image URI can reach src.
  return '<div class="life-asset-thumb '+(item.kind==='sticker'?'life-asset-checkerboard ':'')+extra+'"><img src="'+esc(item.src)+'" loading="lazy" alt="'+esc(item.name)+'" draggable="false"></div>';
}
/** Shared picker: the host editor owns the click action and adding its layer. */
export function renderAssetPicker(section,callbackMode='journal'){
  const mode=['cover','journal'].includes(callbackMode)?callbackMode:'journal',items=normalizeAssets(section).items;
  return '<details class="life-asset-picker" data-asset-picker="'+mode+'"><summary>'+icon('image',15)+' Biblioteca pessoal <span>'+items.length+'</span></summary>'+
    '<div class="life-asset-picker-content"><p>Escolha um elemento para copiar para esta '+modeName(mode)+'. Você poderá mover, girar e redimensionar a cópia.</p>'+
    (items.length?'<div class="life-asset-picker-grid">'+items.map(item=>'<button type="button" class="life-asset-pick-button" data-asset-pick="'+esc(item.id)+'" data-asset-picker-mode="'+mode+'" title="'+esc(item.name)+'">'+assetThumb(item)+'<span>'+esc(item.name)+'</span></button>').join('')+'</div>':
      '<p class="life-assets-empty-mini">Sua biblioteca está vazia. Use o menu Elementos para guardar as imagens que quiser reutilizar.</p>')+'</div></details>';
}

let editor=null,filters={query:'',kind:'all'},deleteId='',serial=0;
function freshDraft(){
  return {token:++serial,id:null,name:'',tags:'',kind:'image',source:'',ratio:1,preview:'',previewRatio:1,tolerance:42,busy:false,dirty:false,status:'',metadataOnly:false};
}
function editDraft(item){
  return {...freshDraft(),id:item.id,name:item.name,tags:item.tags.join(', '),kind:item.kind,source:item.src,ratio:item.ratio,preview:item.src,previewRatio:item.ratio,metadataOnly:true};
}
function duplicateDraft(item){
  return {...freshDraft(),name:item.name+' · adesivo',tags:item.tags.join(', '),kind:'sticker',source:item.src,ratio:item.ratio,preview:'',dirty:true,status:'Aplique e confira o recorte antes de salvar.'};
}
function assetCard(item,visible,confirming){
  return '<article class="life-asset-card" data-asset-card="'+esc(item.id)+'"'+(!visible?' hidden':'')+'>'+
    '<button type="button" class="life-asset-thumbnail-button" data-asset-action="edit" data-asset-id="'+esc(item.id)+'" aria-label="Abrir '+esc(item.name)+'">'+assetThumb(item)+'</button>'+
    '<div class="life-asset-card-body"><small class="life-asset-type">'+TYPE_LABEL[item.kind]+'</small><h3>'+esc(item.name)+'</h3>'+
    '<div class="life-asset-tags">'+item.tags.map(tag=>'<span>'+esc(tag)+'</span>').join('')+'</div>'+
    (confirming?'<div class="life-asset-delete-confirm"><p>Excluir da biblioteca? As cópias já usadas nos cadernos ficam lá.</p><button type="button" class="button button-danger button-small" data-asset-action="confirm-delete" data-asset-id="'+esc(item.id)+'">Excluir</button><button type="button" class="button button-ghost button-small" data-asset-action="cancel-delete">Voltar</button></div>':
      '<div class="life-asset-card-actions"><button type="button" class="button button-ghost button-small" data-asset-action="edit" data-asset-id="'+esc(item.id)+'">Editar</button>'+
      (item.kind==='image'?'<button type="button" class="button button-ghost button-small" data-asset-action="derive" data-asset-id="'+esc(item.id)+'">Criar adesivo</button>':'')+
      '<button type="button" class="button button-ghost button-small" data-asset-action="ask-delete" data-asset-id="'+esc(item.id)+'" aria-label="Excluir '+esc(item.name)+'">'+icon('trash',15)+'</button></div>')+'</div></article>';
}
function editorMarkup(draft){
  if(!draft)return '<section class="life-asset-invite"><div class="life-asset-invite-icon" aria-hidden="true">✿</div><div><h2>Uma coleção com a sua cara</h2><p>Guarde ilustrações, fotos, flores e seus próprios desenhos para usar em quantas capas e folhas quiser.</p></div><button class="button button-primary" type="button" data-asset-action="new">'+icon('plus',16)+' Novo elemento</button></section>';
  const src=draft.preview||draft.source;
  const isCut=draft.kind==='sticker'&&!draft.metadataOnly;
  return '<section class="life-asset-editor" aria-labelledby="life-asset-editor-title"><div class="life-asset-editor-head"><div><span class="eyebrow">ATELIÊ DE ELEMENTOS</span><h2 id="life-asset-editor-title">'+(draft.id?'Editar elemento':isCut?'Criar um adesivo':'Guardar na biblioteca')+'</h2></div><button class="icon-button" type="button" data-asset-action="cancel" aria-label="Fechar editor">'+icon('close',16)+'</button></div>'+
    '<form id="life-asset-form"><div class="life-asset-editor-layout"><div class="life-asset-preview-column"><div class="life-asset-preview life-asset-checkerboard">'+
    (src?'<img src="'+esc(src)+'" alt="Prévia do elemento" draggable="false">':'<div><span aria-hidden="true">✿</span><strong>Seu elemento aqui</strong><small>Escolha uma foto ou desenho.</small></div>')+
    '</div><small class="life-asset-preview-note">'+(isCut?(draft.dirty?'Imagem de origem; aplique o recorte para conferir.':'Prévia do adesivo em fundo quadriculado representando áreas transparentes.'):'Prévia da imagem que será guardada.')+'</small>'+
    (!draft.metadataOnly?'<label class="life-asset-file-label"><span>Foto ou desenho do seu aparelho</span><input type="file" accept="image/png,image/jpeg,image/webp" data-asset-file'+(draft.busy?' disabled':'')+'></label>':'')+'</div>'+
    '<div class="life-asset-editor-fields"><label class="form-field"><span>Nome</span><input name="assetName" data-asset-field="name" type="text" maxlength="80" required value="'+esc(draft.name)+'" placeholder="Meu desenho de flores"></label>'+
    '<label class="form-field"><span>Tags separadas por vírgula</span><input name="assetTags" data-asset-field="tags" type="text" maxlength="310" value="'+esc(draft.tags)+'" placeholder="botânica, aquarela, verão"></label>'+
    (!draft.metadataOnly?'<fieldset class="life-asset-kind"><legend>Como quer usar?</legend><label><input type="radio" name="assetKind" data-asset-field="kind" value="image"'+(draft.kind==='image'?' checked':'')+'> Imagem completa</label><label><input type="radio" name="assetKind" data-asset-field="kind" value="sticker"'+(isCut?' checked':'')+'> Adesivo com fundo transparente</label></fieldset>':'<p class="life-asset-info">Tipo: '+TYPE_LABEL[draft.kind]+'. Para criar outra versão, importe ou derive uma cópia.</p>')+
    (isCut?'<div class="life-asset-cutout"><label class="form-field"><span>Sensibilidade do recorte: <output data-asset-tolerance>'+draft.tolerance+'</output></span><input type="range" min="10" max="110" step="2" data-asset-field="tolerance" value="'+draft.tolerance+'"></label><p>Funciona melhor com fundo uniforme, claro e bem iluminado. Identifica a cor nas bordas; não é uma IA de recorte de pessoas. Confira a prévia e ajuste a sensibilidade.</p>'+
      '<button type="button" class="button button-soft" data-asset-action="cutout"'+(!draft.source||draft.busy?' disabled':'')+'>'+icon('image',15)+' Pré-visualizar recorte</button></div>':'')+
    '<p class="life-asset-status" data-asset-status role="status" aria-live="polite">'+esc(draft.status||'Tudo fica armazenado neste aparelho.')+'</p></div></div>'+
    '<div class="life-asset-editor-footer"><button type="button" class="button button-ghost" data-asset-action="cancel">Cancelar</button><button class="button button-primary" type="submit" data-asset-save'+(!draft.preview||draft.busy||draft.dirty?' disabled':'')+'>Guardar elemento</button></div></form></section>';
}

export function renderAssets(section,view={}){
  const state=normalizeAssets(section),items=state.items,visible=new Set(searchAssets(state,filters.query,filters.kind).map(item=>item.id));
  return '<section class="life-assets-root" data-assets-root><header class="life-assets-header"><div><span class="eyebrow">SEU ARQUIVO CRIATIVO</span><h1>Meus <em>elementos</em></h1><p>Um só lugar para suas pequenas obras, sempre prontas para decorar.</p></div><div class="life-assets-count"><strong>'+items.length+'</strong><span>de '+ASSET_ITEM_LIMIT+' elementos</span></div></header>'+
    editorMarkup(editor)+
    '<div class="life-asset-toolbar"><label class="life-asset-search"><span>Buscar por nome ou tag</span><input type="search" data-asset-search value="'+esc(filters.query)+'" placeholder="Buscar flores…"></label><div class="life-asset-filters" aria-label="Filtrar por tipo">'+[['all','Todos'],['image','Imagens'],['sticker','Adesivos']].map(([kind,label])=>'<button type="button" data-asset-action="filter" data-asset-kind="'+kind+'" aria-pressed="'+(filters.kind===kind)+'" class="'+(filters.kind===kind?'is-selected':'')+'">'+label+'</button>').join('')+'</div>'+
    '<small data-asset-result-count>'+visible.size+' '+(visible.size===1?'elemento':'elementos')+'</small></div>'+
    '<div class="life-asset-grid">'+items.map(item=>assetCard(item,visible.has(item.id),deleteId===item.id)).join('')+'</div>'+
    '<div class="life-assets-empty" data-asset-empty'+(visible.size?' hidden':'')+'><span aria-hidden="true">✦</span><p>'+(!items.length?'Sua coleção ainda está em branco. Comece com uma imagem que goste.':'Nenhum elemento encontrado. Tente outro nome ou tag.')+'</p></div>'+
    '<footer class="life-assets-footer"><small>As imagens são compactadas localmente. A biblioteca e as cópias usadas em cadernos entram no backup. Excluir um item daqui não remove cópias já adicionadas.</small><label><span>Espaço reservado para a biblioteca: '+Math.round(assetImageChars(state)/ASSET_IMAGE_BUDGET*100)+'% usado</span><progress value="'+assetImageChars(state)+'" max="'+ASSET_IMAGE_BUDGET+'"></progress></label></footer></section>';
}

function currentRoot(app){return app.querySelector?.('[data-assets-root]')||null;}
function refreshFilter(root,section){
  const visible=new Set(searchAssets(section,filters.query,filters.kind).map(item=>item.id));
  for(const card of root.querySelectorAll('[data-asset-card]'))card.hidden=!visible.has(card.dataset.assetCard);
  const count=root.querySelector('[data-asset-result-count]');if(count)count.textContent=visible.size+' '+(visible.size===1?'elemento':'elementos');
  const empty=root.querySelector('[data-asset-empty]');if(empty){empty.hidden=!!visible.size;const text=empty.querySelector('p');if(text)text.textContent=normalizeAssets(section).items.length?'Nenhum elemento encontrado. Tente outro nome ou tag.':'Sua coleção ainda está em branco. Comece com uma imagem que goste.';}
  for(const b of root.querySelectorAll('[data-asset-kind]')){const selected=b.dataset.assetKind===filters.kind;b.classList.toggle('is-selected',selected);b.setAttribute('aria-pressed',String(selected));}
}
function isWithin(root,target){return !!root&&root.contains(target);}
function updateDirty(root,draft){
  const save=root.querySelector('[data-asset-save]');if(save)save.disabled=!draft.preview||draft.busy||draft.dirty;
  const val=root.querySelector('[data-asset-tolerance]');if(val)val.textContent=String(draft.tolerance);
  const status=root.querySelector('[data-asset-status]');if(status)status.textContent=draft.status;
}
export function attachAssets(app,{getState,updateLife,render,showToast=()=>{}}={}){
  if(!app?.addEventListener)return;
  const current=()=>normalizeAssets(getState?.().life?.assets);
  const rerender=()=>{if(currentRoot(app))render?.();};
  const reset=()=>{editor=null;deleteId='';};
  async function processImage(input,cutout){
    const draft=editor;
    if(!draft||draft.busy)return;
    const token=draft.token;draft.busy=true;draft.status=cutout?'Recortando fundo uniforme no aparelho…':'Preparando a imagem no aparelho…';rerender();
    try{
      const result=await prepareAssetImage(input,{cutout,tolerance:draft.tolerance});
      if(editor?.token!==token||!currentRoot(app))return;
      if(cutout){draft.preview=result.src;draft.previewRatio=result.ratio;draft.dirty=false;draft.status='Confira o adesivo na prévia. Se o recorte não ficou bom, ajuste a sensibilidade e tente novamente.';}
      else{draft.source=result.src;draft.ratio=result.ratio;draft.preview=draft.kind==='sticker'?'':result.src;draft.previewRatio=result.ratio;draft.dirty=draft.kind==='sticker';draft.status=draft.dirty?'A imagem está pronta. Aplique o recorte e confira.':'Imagem preparada. Dê um nome e guarde.';if(!draft.name&&typeof input?.name==='string')draft.name=cleanText(input.name.replace(/\.[^.]+$/,''),80);}
    }catch(error){if(editor?.token===token)draft.status=error.message||'Não consegui preparar o elemento.';}
    finally{if(editor?.token===token){draft.busy=false;rerender();}}
  }
  async function saveEditor(event){
    event.preventDefault();const root=currentRoot(app),draft=editor;
    if(!root||!draft||draft.busy||draft.dirty||!draft.preview)return;
    try{
      const next=putAsset(current(),{id:draft.id,name:draft.name,tags:draft.tags,kind:draft.kind,src:draft.preview,ratio:draft.previewRatio});
      if(typeof updateLife!=='function')throw new Error('Biblioteca ainda não conectada ao armazenamento.');
      draft.busy=true;updateDirty(root,draft);
      const result=await updateLife('assets',next);
      if(result===false)throw new Error('Não foi possível guardar a imagem neste aparelho.');
      if(editor===draft){reset();filters={query:'',kind:'all'};rerender();}
      showToast('Elemento guardado na sua biblioteca.');
    }catch(error){if(editor===draft){draft.busy=false;draft.status=error.message||'Não foi possível guardar.';rerender();}showToast(error.message||'Não foi possível guardar.');}
  }
  app.addEventListener('click',async event=>{
    const root=currentRoot(app),button=event.target.closest?.('[data-asset-action]');
    if(!button||!isWithin(root,button))return;event.preventDefault();
    const id=button.dataset.assetId,item=current().items.find(a=>a.id===id);
    switch(button.dataset.assetAction){
      case 'new':editor=freshDraft();deleteId='';rerender();break;
      case 'edit':if(item){editor=editDraft(item);deleteId='';rerender();}break;
      case 'derive':if(item){editor=duplicateDraft(item);deleteId='';rerender();}break;
      case 'cancel':editor=null;rerender();break;
      case 'filter':if(['all','image','sticker'].includes(button.dataset.assetKind)){filters.kind=button.dataset.assetKind;refreshFilter(root,current());}break;
      case 'cutout':if(editor?.source&&!editor.metadataOnly)await processImage(editor.source,true);break;
      case 'ask-delete':if(item){deleteId=item.id;rerender();}break;
      case 'cancel-delete':deleteId='';rerender();break;
      case 'confirm-delete':
        if(!item||deleteId!==id)break;
        try{
          if(typeof updateLife!=='function')throw new Error('Biblioteca ainda não conectada ao armazenamento.');
          const result=await updateLife('assets',removeAsset(current(),id));
          if(result===false)throw new Error('Não foi possível excluir o elemento.');
          deleteId='';if(editor?.id===id)editor=null;rerender();showToast('Elemento retirado da biblioteca. Cópias nos cadernos foram mantidas.');
        }catch(error){showToast(error.message||'Não foi possível excluir.');}
        break;
    }
  });
  function readField(event){
    const root=currentRoot(app),target=event.target;if(!isWithin(root,target))return;
    if(target.hasAttribute('data-asset-search')){filters.query=target.value;refreshFilter(root,current());return;}
    if(!editor||editor.busy||!target.hasAttribute('data-asset-field'))return;
    const key=target.dataset.assetField;
    if(key==='name'||key==='tags')editor[key]=target.value;
    else if(key==='tolerance'){
      editor.tolerance=clamp(target.value,10,110,42);editor.dirty=true;editor.status='Sensibilidade alterada. Pré-visualize o novo recorte antes de guardar.';updateDirty(root,editor);
    }else if(key==='kind'&&target.checked&&!editor.metadataOnly&&['image','sticker'].includes(target.value)&&editor.kind!==target.value){
      editor.kind=target.value;editor.preview=editor.kind==='image'?editor.source:'';editor.previewRatio=editor.ratio;editor.dirty=editor.kind==='sticker';editor.status=editor.dirty?'Pré-visualize a remoção do fundo.':'A imagem completa será guardada.';rerender();
    }
  }
  app.addEventListener('input',readField);
  app.addEventListener('change',async event=>{
    const root=currentRoot(app),target=event.target;if(!isWithin(root,target))return;
    if(target.hasAttribute('data-asset-file')){
      const file=target.files?.[0];
      if(!editor||!file||editor.busy)return;
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15*1024*1024){editor.status='Use PNG, JPG ou WebP de até 15 MB.';rerender();return;}
      await processImage(file,false);
    }else readField(event);
  });
  app.addEventListener('submit',event=>{if(event.target.id==='life-asset-form')saveEditor(event);});
  // A photo draft is ephemeral and must not remain in memory after leaving this area.
  if(typeof MutationObserver!=='undefined'){
    const observer=new MutationObserver(()=>{if(!currentRoot(app)&&editor)reset();});
    observer.observe(app,{childList:true,subtree:true});
  }
}
