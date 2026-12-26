import {escapeHtml as esc} from './icons.js';
import {applyNotebookKitToForm} from './notebook-kit-presets.js';
import {COVER_FONTS,coverFromForm,renderRoseBook} from './notebook-art.js';
import {normalizeAssets,renderAssetPicker} from '../features/life-assets.js';
import {fitImageBox,resizeImageBox,COVER_SURFACE_RATIO} from '../core/image-geometry.js';
import {normalizeCoverLayers,newCoverLayer,coverLayerStyle,makeCoverImage,COVER_LAYER_MAX,clamp} from './cover-layers.js';

export function attachCoverAtelier(app,{getAssets=()=>null,saveLibraryAsset}={}) {
  let currentForm=null, selected='', tab='material', past=[], future=[], drag=null, importing=false,fieldEdit=null;
  const form=()=>app.querySelector?.('#notebook-form');
  const getLayers=f=>{try{return normalizeCoverLayers(JSON.parse(f.elements.coverLayers.value))||[];}catch{return [];}};
  const state=f=>f.elements.coverLayers.value;
  function ensure(f){if(currentForm!==f){currentForm=f;selected='';tab='material';past=[];future=[];drag=null;importing=false;fieldEdit=null;}}
  const say=(f,msg)=>{const el=f.querySelector('.atelier-status');if(el)el.textContent=msg;};
  const draft=f=>{const data=new FormData(f);return {title:data.get('title')||'Meu caderno',emoji:data.get('emoji')||'✿',coverStyle:data.get('coverStyle'),...coverFromForm(data)};};
  const chosen=f=>getLayers(f).find(l=>l.id===selected);
  const label=l=>l.kind==='title'?'Título do caderno':l.kind==='text'?(l.text||'Texto'):l.kind==='symbol'?(l.text||'Símbolo'):l.kind==='art'?(l.art==='bow'?'Laço Rosé':'Floral Rosé'):l.kind==='image'?(l.sticker?'Adesivo':'Imagem'):'Forma';
  const remember=(f,old=state(f))=>{past.push(old);if(past.length>30)past.shift();future=[];};
  const set=(f,layers)=>{f.elements.coverLayers.value=JSON.stringify(normalizeCoverLayers(layers)||[]);};
  function select(f,id){selected=id;tab='layers';paint(f);}
  const action=(name,title,content)=>'<button type="button" title="'+title+'" aria-label="'+title+'" data-cover-command="'+name+'">'+content+'</button>';
  const field=(name,title,value,min,max,step=1)=>'<label class="atelier-field"><span>'+title+'</span><input type="number" data-layer-field="'+name+'" min="'+min+'" max="'+max+'" step="any" value="'+Number(Number(value).toFixed(2))+'"></label>';
  const options=(map,key)=>Object.entries(map).map(([k,v])=>'<option value="'+k+'"'+(key===k?' selected':'')+'>'+esc(v)+'</option>').join('');
  function paint(f,{preview=true,inspector=true}={}){
    ensure(f);
    if(preview)f.querySelector('#rose-cover-preview').innerHTML=renderRoseBook(draft(f),true,selected);
    for(const el of f.querySelectorAll('[data-cover-panel]'))el.hidden=el.dataset.coverPanel!==tab;
    for(const el of f.querySelectorAll('[data-cover-command^="tab-"]'))el.setAttribute('aria-pressed',String(el.dataset.coverCommand==='tab-'+tab));
    for(const name of ['undo','redo'])f.querySelector('[data-cover-command="'+name+'"]').disabled=!(name==='undo'?past:future).length;
    if(!inspector)return;
    const layers=getLayers(f),l=layers.find(o=>o.id===selected);
    f.querySelector('#cover-layer-list').innerHTML='<div class="atelier-layer-list">'+[...layers].reverse().map(o=>'<div class="atelier-layer-row'+(selected===o.id?' selected':'')+'"><button type="button" data-cover-select="'+esc(o.id)+'" aria-pressed="'+(selected===o.id)+'">'+esc(label(o))+'</button><button type="button" data-cover-visibility="'+esc(o.id)+'" aria-label="'+(o.hidden?'Mostrar':'Ocultar')+' camada" title="'+(o.hidden?'Mostrar':'Ocultar')+'">'+(o.hidden?'○':'●')+'</button></div>').join('')+'</div>';
    f.querySelector('#cover-layer-inspector').innerHTML=l?'<h4>'+esc(label(l))+'</h4><div class="atelier-layer-actions">'+action('back','Enviar para trás','↓')+action('front','Trazer para frente','↑')+action('duplicate','Duplicar','⧉')+action('remove','Excluir elemento','×')+'</div>'+
      (l.kind==='text'||l.kind==='symbol'?'<label class="atelier-field"><span>Conteúdo</span><input maxlength="120" data-layer-field="text" value="'+esc(l.text)+'"></label>':'')+
      (['text','title','symbol'].includes(l.kind)?'<label class="atelier-field"><span>Fonte</span><select data-layer-field="font">'+options(COVER_FONTS,l.font)+'</select></label>'+field('size','Tamanho da fonte',l.size,2,32,.5):'')+
      (['text','title','symbol','shape'].includes(l.kind)?'<label class="atelier-field"><span>Cor</span><input type="color" data-layer-field="ink" value="'+l.ink+'"></label>':'')+
      (l.kind==='shape'?'<label class="atelier-field"><span>Forma</span><select data-layer-field="shape">'+options({heart:'Coração',circle:'Círculo',oval:'Oval',label:'Etiqueta',star:'Estrela'},l.shape)+'</select></label>':'')+
      '<div class="atelier-number-grid">'+field('x','Posição X',l.x,0,100)+field('y','Posição Y',l.y,0,100)+field('w','Largura',l.w,l.kind==='image'?.01:6,100)+field('h','Altura',l.h,l.kind==='image'?.01:6,100)+field('rotate','Rotação',l.rotate,-180,180)+field('opacity','Opacidade %',l.opacity,0,100)+'</div>'+
      (l.kind==='image'?'<label class="atelier-field"><span>Força da remoção do fundo</span><input id="cover-cutout-tolerance" type="range" min="12" max="110" value="42"></label>'+action('cutout','Remover fundo uniforme','✂ Remover fundo')+action('sticker-outline','Alternar contorno adesivo','Contorno adesivo')+(saveLibraryAsset?action('save-library','Guardar na biblioteca pessoal','Guardar na biblioteca'):''):''):'<p class="atelier-hint">Toque em um elemento da capa ou escolha uma camada.</p>';
  }
  function mutate(f,patch){const l=chosen(f);if(!l)return;remember(f);set(f,getLayers(f).map(o=>o.id===l.id?{...o,...patch}:o));paint(f);}
  function append(f,kind,patch={}){if(getLayers(f).length>=COVER_LAYER_MAX){say(f,'Esta capa atingiu o limite de elementos.');return;}const l=newCoverLayer(kind,patch);if(!l)return;remember(f);set(f,[...getLayers(f),l]);select(f,l.id);}
  // Form may be replaced by the app renderer; initialise on its actual DOM instance.
  const observer=typeof MutationObserver!=='undefined'?new MutationObserver(()=>{const f=form();if(f&&f!==currentForm&&f.elements.coverLayers){ensure(f);paint(f);}}):null;
  observer?.observe(app,{childList:true,subtree:true});
  app.addEventListener('click',async e=>{
    const f=form();if(!f||!f.contains(e.target))return;ensure(f);
    const picker=e.target.closest('[data-asset-pick][data-asset-picker-mode="cover"]');
    if(picker){e.preventDefault();const a=normalizeAssets(getAssets()).items.find(x=>x.id===picker.dataset.assetPick);if(a){const {w,h}=fitImageBox(a.ratio,{surfaceRatio:COVER_SURFACE_RATIO,maxW:56,maxH:56});append(f,'image',{src:a.src,imageRatio:a.ratio,sticker:a.kind==='sticker',x:50-w/2,y:50-h/2,w,h});say(f,'Cópia adicionada à capa.');}return;}
    const b=e.target.closest('[data-cover-command],[data-cover-select],[data-cover-visibility]');
    if(!b)return;e.preventDefault();
    if(b.dataset.coverSelect){select(f,b.dataset.coverSelect);return;}
    if(b.dataset.coverVisibility){remember(f);set(f,getLayers(f).map(o=>o.id===b.dataset.coverVisibility?{...o,hidden:!o.hidden}:o));paint(f);return;}
    const c=b.dataset.coverCommand, l=chosen(f), layers=getLayers(f);
    if(c==='apply-kit'){if(applyNotebookKitToForm(f,f.elements.notebookKitChoice?.value)){paint(f);say(f,'Materiais e acabamento ajustados. As camadas continuam editáveis.');}return;}
    if(c.startsWith('tab-')){tab=c.slice(4);paint(f);return;}
    if(c==='undo'||c==='redo'){const from=c==='undo'?past:future,to=c==='undo'?future:past;if(from.length){to.push(state(f));f.elements.coverLayers.value=from.pop();paint(f);}return;}
    if(c==='add-title'){append(f,'title',{x:15,y:36,w:70,h:24});return;}
    if(c.startsWith('add-')){const type=c.slice(4);append(f,type==='floral'?'art':type,type==='floral'?{art:'floral'}:{});return;}
    if(c==='import-image'||c==='import-sticker'){const input=f.querySelector('#cover-image-file');input.dataset.mode=c;input.click();return;}
    if(!l)return;
    if(c==='remove'){remember(f);set(f,layers.filter(o=>o.id!==l.id));selected='';paint(f);return;}
    if(c==='duplicate'){append(f,l.kind,{...l,id:undefined,x:Math.min(100-l.w,l.x+6),y:Math.min(100-l.h,l.y+6)});return;}
    if(c==='front'||c==='back'){const i=layers.findIndex(o=>o.id===l.id),j=i+(c==='front'?1:-1);if(j>=0&&j<layers.length){remember(f);[layers[i],layers[j]]=[layers[j],layers[i]];set(f,layers);paint(f);}return;}
    if(c==='save-library'&&l.kind==='image'&&saveLibraryAsset&&!importing){
      importing=true;f.querySelector('button[type=submit]').disabled=true;say(f,'Guardando na biblioteca…');
      try{await saveLibraryAsset(l.src,{name:(l.sticker?'Adesivo de ':'Imagem de ')+draft(f).title,kind:l.sticker?'sticker':'image',quiet:true});if(form()===f){const picker=f.querySelector('[data-asset-picker="cover"]');if(picker)picker.outerHTML=renderAssetPicker(getAssets(),'cover');say(f,'Elemento guardado e disponível em outras capas e folhas.');}}
      catch(error){if(form()===f)say(f,error.message);}finally{importing=false;const submit=f.querySelector('button[type=submit]');if(submit)submit.disabled=false;}return;
    }
    if(c==='sticker-outline'){mutate(f,{sticker:!l.sticker});return;}
    if(c==='cutout'&&!importing){importing=true;f.querySelector('button[type=submit]').disabled=true;say(f,'Preparando seu adesivo…');const id=l.id;
      try{const result=await makeCoverImage(l.src,{cutout:true,tolerance:Number(f.querySelector('#cover-cutout-tolerance')?.value||42)});if(form()===f){remember(f);set(f,getLayers(f).map(o=>o.id===id?{...o,src:result.src,imageRatio:result.ratio,sticker:true,...fitImageBox(result.ratio,{surfaceRatio:COVER_SURFACE_RATIO,maxW:o.w,maxH:o.h})}:o));paint(f);say(f,'Adesivo criado. Pode desfazer se quiser o original.');}}
      catch(error){if(form()===f)say(f,error.message);}finally{importing=false;const submit=f.querySelector('button[type=submit]');if(submit)submit.disabled=false;}
    }
  });
  app.addEventListener('change',async e=>{
    const f=form();if(!f||!f.contains(e.target))return;ensure(f);const t=e.target;
    if(t.id==='cover-image-file'&&t.files?.[0]&&!importing){const file=t.files[0],cutout=t.dataset.mode==='import-sticker';t.value='';importing=true;f.querySelector('button[type=submit]').disabled=true;say(f,'Preparando a imagem…');
      try{const a=await makeCoverImage(file,{cutout});if(form()!==f)return;
        const {w,h}=fitImageBox(a.ratio,{surfaceRatio:COVER_SURFACE_RATIO,maxW:56,maxH:56});append(f,'image',{src:a.src,imageRatio:a.ratio,sticker:cutout||a.hasAlpha,w,h,x:50-w/2,y:48-h/2});say(f,cutout?'Adesivo criado localmente.':'Imagem adicionada à capa.');
      }catch(error){if(form()===f)say(f,error.message);}finally{importing=false;const submit=f.querySelector('button[type=submit]');if(submit)submit.disabled=false;}return;
    }
    if(t.dataset.layerField){const key=t.dataset.layerField,l=chosen(f);if(l){const before=fieldEdit?.target===t?fieldEdit.start:state(f);set(f,getLayers(f).map(o=>o.id===l.id?(o.kind==='image'&&o.imageRatio&&['w','h'].includes(key)?resizeImageBox(o,{[key]:Number(t.value)},{surfaceRatio:COVER_SURFACE_RATIO}):{...o,[key]:t.value}):o));if(before!==state(f))remember(f,before);fieldEdit=null;paint(f);}return;}
    if(t.form===f&&t.name!=='coverLayers'){if(t.name==='cover'&&f.elements.coverCustomEnabled)f.elements.coverCustomEnabled.checked=false;paint(f,{inspector:false});}
  });
  app.addEventListener('input',e=>{const f=form();if(!f||!f.contains(e.target))return;const t=e.target;if(t.dataset.layerField&&['text','color'].includes(t.type)){const l=chosen(f);if(!l)return;if(fieldEdit?.target!==t)fieldEdit={target:t,start:state(f)};set(f,getLayers(f).map(o=>o.id===l.id?{...o,[t.dataset.layerField]:t.value}:o));paint(f,{inspector:false});return;}if(t.form===f&&!t.dataset.layerField&&t.name!=='coverLayers')paint(f,{inspector:false});});
  app.addEventListener('pointerdown',e=>{
    const f=form(),node=e.target.closest('[data-cover-layer]');if(!f||!node||!f.contains(node)||e.button!==0)return;ensure(f);
    const surface=node.closest('.cover-layer-surface'),r=surface.getBoundingClientRect();
    selected=node.dataset.coverLayer;tab='layers';const l=chosen(f);if(!l||l.hidden){paint(f);return;}
    const mode=e.target.dataset.coverHandle||'move';
    drag={f,l,start:state(f),r,x:e.clientX,y:e.clientY,id:e.pointerId,mode,node,moved:false};
    // Capture on persistent preview wrapper, not the element replaced on repaint.
    const wrap=f.querySelector('#rose-cover-preview');wrap.setPointerCapture(e.pointerId);e.preventDefault();paint(f);
  });
  app.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;const {f,l,r,x,y,mode}=drag;
    const dx=(e.clientX-x)/r.width*100,dy=(e.clientY-y)/r.height*100; if(Math.hypot(dx,dy)<.5&&!drag.moved)return;drag.moved=true;
    let patch=mode==='size'?(l.kind==='image'&&l.imageRatio?resizeImageBox(l,{w:l.w+dx,h:l.h+dy},{surfaceRatio:COVER_SURFACE_RATIO}):{w:clamp(l.w+dx,6,100-l.x,l.w),h:clamp(l.h+dy,6,100-l.y,l.h)}):mode==='rotate'?{rotate:clamp(l.rotate+dx*3,-180,180,l.rotate)}:{x:clamp(l.x+dx,0,100-l.w,l.x),y:clamp(l.y+dy,0,100-l.h,l.y)};
    set(f,getLayers(f).map(o=>o.id===l.id?{...o,...patch}:o));
    const next=chosen(f),node=f.querySelector('[data-cover-layer="'+l.id+'"]');if(node)node.style.cssText=coverLayerStyle(next);
  });
  function finish(e,cancel=false){if(!drag||drag.id!==e.pointerId)return;const {f,start,moved}=drag;drag=null;if(form()!==f)return;if(cancel)f.elements.coverLayers.value=start;else if(moved)remember(f,start);paint(f);}
  app.addEventListener('pointerup',e=>finish(e));app.addEventListener('pointercancel',e=>finish(e,true));
  app.addEventListener('keydown',e=>{const f=form(),node=e.target.closest('[data-cover-layer]');if(!f||!node||!f.contains(node))return;selected=node.dataset.coverLayer;const l=chosen(f);if(!l)return;
    const d={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]}[e.key];if(d){e.preventDefault();e.stopPropagation();mutate(f,{x:l.x+d[0],y:l.y+d[1]});f.querySelector('[data-cover-layer="'+l.id+'"]')?.focus();}else if(e.key==='Enter'||e.key===' '){e.preventDefault();select(f,l.id);}});
  return f=>{if(f?.elements.coverLayers)paint(f,{inspector:false});};
}
