import { escapeHtml } from '../ui/icons.js';
import {makeCoverImage,COVER_IMAGE_MAX} from '../ui/cover-layers.js';

// Models are independent of a room kit. Only an explicit room reset chooses kit defaults.
export const FIXTURE_STYLES=Object.freeze({
  shelf:Object.freeze([{id:'classic',label:'Madeira clássica'},{id:'arch',label:'Arco de nogueira',asset:'room-fixture-shelf-arch.webp'},{id:'cottage',label:'Estante provençal',asset:'room-fixture-shelf-cottage.webp'}]),
  window:Object.freeze([{id:'classic',label:'Moldura de madeira'},{id:'arch',label:'Janela em arco',asset:'room-fixture-window-arch.webp'},{id:'bronze',label:'Janela bronze',asset:'room-fixture-window-bronze.webp'},{id:'panes',label:'Janela de 4 painéis'}]),
  wall:Object.freeze([{id:'classic',label:'Mural em madeira'},{id:'brass',label:'Moldura dourada',asset:'room-fixture-wall-brass.webp'},{id:'blush',label:'Moldura rosada',asset:'room-fixture-wall-blush.webp'},{id:'pearl',label:'Pérola rococó',asset:'room-fixture-wall-pearl.webp'},{id:'velvet',label:'Veludo lilás',asset:'room-fixture-wall-velvet.webp'},{id:'floral',label:'Rosinhas em relevo',asset:'room-fixture-wall-floral.webp'},{id:'custom',label:'Minha moldura'},{id:'personal',label:'Moldura autoral'}]),
  clock:Object.freeze([{id:'classic',label:'Relógio analógico'},{id:'digital',label:'Relógio digital'},{id:'calendar',label:'Calendário de folhas'},{id:'analog-floral',label:'Porcelana florida',asset:'room-fixture-clock-floral.webp'},{id:'analog-celestial',label:'Relógio celestial',asset:'room-fixture-clock-celestial.webp'},{id:'digital-flip',label:'Flip vintage de nogueira',asset:'room-fixture-clock-flip.webp'},{id:'digital-mint',label:'Digital Retrô Menta',asset:'room-fixture-clock-mint.webp'},{id:'digital-rose',label:'Digital Rosé',asset:'room-fixture-clock-rose.webp'},{id:'digital-heart',label:'Digital Coração',asset:'room-fixture-clock-heart.webp'},{id:'digital-bow',label:'Digital Laço de pérola',asset:'room-fixture-clock-bow.webp'}])
});
const labels=Object.freeze({shelf:'Estante',window:'Janela',wall:'Moldura do mural',clock:'Calendário'});
export const MURAL_FRAME_MATERIALS=Object.freeze({wood:'Madeira acetinada',metal:'Metal escovado',velvet:'Veludo',ceramic:'Porcelana',lacquer:'Laca brilhante',paper:'Papel texturizado'});
export const MURAL_FRAME_CORNERS=Object.freeze({square:'Retas',soft:'Suaves',round:'Arredondadas'});
export const MURAL_FRAME_THICKNESS=Object.freeze([4,6,8,10,12,14,16]);
export const DEFAULT_MURAL_FRAME_DESIGN=Object.freeze({material:'lacquer',corners:'soft',thickness:8});
const FRAME_DATA=/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
export function normalizeMuralFrameDesign(raw={}){
  return {material:Object.hasOwn(MURAL_FRAME_MATERIALS,raw?.material)?raw.material:DEFAULT_MURAL_FRAME_DESIGN.material,
    corners:Object.hasOwn(MURAL_FRAME_CORNERS,raw?.corners)?raw.corners:DEFAULT_MURAL_FRAME_DESIGN.corners,
    thickness:MURAL_FRAME_THICKNESS.includes(Number(raw?.thickness))?Number(raw.thickness):DEFAULT_MURAL_FRAME_DESIGN.thickness};
}
// The aperture is the usable rectangular opening in normalized artwork coordinates (%).
export function normalizeMuralAperture(raw){
  if(!raw||!['x','y','w','h'].every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;
  const {x,y,w,h}=raw;
  if(x<0||y<0||w<45||h<35||x+w>100.00001||y+h>100.00001||w*h<2000)return null;
  const next=Object.fromEntries(Object.entries({x,y,w,h}).map(([k,v])=>[k,Math.round(v*1000)/1000]));
  next.w=Math.min(next.w,100-next.x);next.h=Math.min(next.h,100-next.y);return next;
}
export function normalizeMuralFrameArt(raw){
  if(!raw||typeof raw.src!=='string'||raw.src.length>COVER_IMAGE_MAX||!FRAME_DATA.test(raw.src))return null;
  const ratio=Number(raw.ratio),aperture=normalizeMuralAperture(raw.aperture);
  if(!Number.isFinite(ratio)||ratio<.85||ratio>3||!aperture)return null;
  return {src:raw.src,ratio,aperture};
}
// Count raw bytes even before validation, so an invalid backup cannot silently lose artwork.
export const fixtureFrameImageChars=scene=>typeof scene?.objects?.wall?.frameArt?.src==='string'?scene.objects.wall.frameArt.src.length:0;

export const hasFixtureStyles=id=>Object.hasOwn(FIXTURE_STYLES,id);
export function normalizeFixtureStyle(id,input={}){
  if(!hasFixtureStyles(id))return {};
  const variant=FIXTURE_STYLES[id].some(model=>model.id===input?.variant)?input.variant:'classic';
  const art=id==='wall'?normalizeMuralFrameArt(input?.frameArt):null;
  return {
    variant,
    color:typeof input?.color==='string'&&/^#[\da-f]{6}$/i.test(input.color)?input.color.toLowerCase():null,
    ...(id==='wall'&&(input?.frameDesign||variant==='custom'||variant==='personal')?{frameDesign:normalizeMuralFrameDesign(input?.frameDesign)}:{}),
    ...(art?{frameArt:art}:{})
  };
}
const defaults=Object.freeze({
  rose:{wall:{variant:'floral'},window:{variant:'classic'},shelf:{variant:'classic'},clock:{variant:'digital-rose'}},
  clean:{shelf:{variant:'cottage'},window:{variant:'arch'},wall:{variant:'blush',color:'#a6aca0'},clock:{variant:'digital'}},
  medieval:{shelf:{variant:'arch'},window:{variant:'bronze'},wall:{variant:'brass'},clock:{variant:'classic'}},
  magic:{shelf:{variant:'arch'},window:{variant:'arch',color:'#70567f'},wall:{variant:'brass',color:'#bd9f74'},clock:{variant:'calendar',color:'#70567f'}},
  christmas:{shelf:{variant:'cottage'},window:{variant:'panes'},wall:{variant:'blush',color:'#85504c'},clock:{variant:'calendar',color:'#55705c'}}
});
export function fixtureKitDefaults(kit,id){return normalizeFixtureStyle(id,defaults[kit]?.[id]);}
export function fixtureModel(id,object={}){
  const style=normalizeFixtureStyle(id,object);
  return hasFixtureStyles(id)?FIXTURE_STYLES[id].find(model=>model.id===style.variant):null;
}
export function cycleFixture(id,object={},delta=1){
  if(!hasFixtureStyles(id))return null;
  const model=fixtureModel(id,object),list=FIXTURE_STYLES[id],step=delta===-1?-1:1;
  const i=(list.indexOf(model)+step+list.length)%list.length;
  return {variant:list[i].id};
}
export function fixtureStyleAttrs(id,object){
  const model=fixtureModel(id,object);if(!model)return '';
  const style=normalizeFixtureStyle(id,object);
  return ' data-fixture-variant="'+model.id+'"'+(id==='wall'&&(model.id==='custom'||model.id==='personal')?' data-mural-material="'+normalizeMuralFrameDesign(style.frameDesign).material+'" data-mural-corners="'+normalizeMuralFrameDesign(style.frameDesign).corners+'"':'');
}
// Inline CSS is generated exclusively from validated finite percentages and allowlisted style fields.
export function fixtureStyleCSS(id,object){
 if(id!=='wall')return '';
 const {variant,frameDesign,frameArt,color}=normalizeFixtureStyle(id,object);
 const design=normalizeMuralFrameDesign(frameDesign);
 if(variant==='personal'&&frameArt){
   const a=frameArt.aperture;
   return '--mural-frame-ratio:'+frameArt.ratio+';--mural-inset-left:'+a.x+'%;--mural-inset-right:'+Math.max(0,100-a.x-a.w)+'%;--mural-inset-top:'+a.y+'%;--mural-inset-bottom:'+Math.max(0,100-a.y-a.h)+'%;';
 }
 if(variant!=='custom'&&variant!=='personal')return '';
 const inset=design.thickness,vert=Math.min(19,inset*1.25);
 return '--mural-inset-left:'+inset+'%;--mural-inset-right:'+inset+'%;--mural-inset-top:'+vert+'%;--mural-inset-bottom:'+vert+'%;'+(color?'--mural-frame-color:'+color+';':'');
}
function optionList(entries,selected){return Object.entries(entries).map(([v,label])=>'<option value="'+v+'"'+(v===selected?' selected':'')+'>'+escapeHtml(label)+'</option>').join('');}
export function renderFixtureDetailControls(id,object={}){
 if(id!=='wall')return '';
 const {frameDesign,frameArt,color,variant}=normalizeFixtureStyle(id,object),design=normalizeMuralFrameDesign(frameDesign);
 return '<section class="fixture-detail-controls" data-fixture-details="wall" aria-label="Ateliê da moldura do mural"><header><strong>Ateliê da moldura</strong><small>O mural, suas fotos e lembretes continuam no mesmo lugar.</small></header><div class="fixture-detail-grid"><label>Material<select data-fixture-frame-field="material">'+optionList(MURAL_FRAME_MATERIALS,design.material)+'</select></label><label>Cantos<select data-fixture-frame-field="corners">'+optionList(MURAL_FRAME_CORNERS,design.corners)+'</select></label><label>Espessura<select data-fixture-frame-field="thickness">'+MURAL_FRAME_THICKNESS.map(v=>'<option value="'+v+'"'+(v===design.thickness?' selected':'')+'>'+v+'%</option>').join('')+'</select></label><label>Cor da moldura<input type="color" data-fixture-color="wall" value="'+(color||'#d7aabb')+'"></label></div><small>Alterar material, cantos ou espessura ativa Minha moldura. Volte aos modelos prontos quando quiser.</small><div class="fixture-detail-own-art"><strong>Moldura autoral</strong><p>Escolha uma moldura PNG ou WebP com centro transparente. A abertura precisa comportar seu mural. A arte fica no aparelho e no backup, sem envio externo.</p><label class="fixture-frame-file">Enviar minha moldura<input type="file" accept="image/png,image/webp" data-fixture-frame-upload></label>'+(frameArt?'<div class="fixture-frame-preview"><img src="'+escapeHtml(frameArt.src)+'" alt="Sua moldura transparente" loading="lazy"><div><button type="button" data-fixture-frame-use class="button button-small">Usar moldura autoral</button><button type="button" data-fixture-frame-remove class="button button-small button-ghost">Retirar arte autoral</button></div></div>':'')+'<small role="status" aria-live="polite" data-fixture-frame-status>'+(variant==='personal'&&!frameArt?'Envie uma arte para personalizar este modelo.':'')+'</small></div></section>';
}
export function renderMuralFrame(object={}){
 const {variant,frameArt}=normalizeFixtureStyle('wall',object);
 if(variant==='personal'&&frameArt){const {color}=normalizeFixtureStyle('wall',object);return '<span class="fixture-mural-personal" aria-hidden="true"><img src="'+escapeHtml(frameArt.src)+'" alt="" draggable="false"'+(color?' style="filter:'+fixtureColorFilter(color)+'"':'')+'></span>';}
 if(variant==='custom'||variant==='personal')return '<span class="fixture-mural-custom" aria-hidden="true"><i class="fixture-mural-board"></i><i class="fixture-mural-hardware"></i></span>';
 return '';
}

// UI is a local adjunct in the existing selection strip; colors never affect functional overlays.
export function renderFixtureControls(id,object={}){
  const model=fixtureModel(id,object);if(!model)return '';
  const {color}=normalizeFixtureStyle(id,object),list=FIXTURE_STYLES[id],count=list.indexOf(model)+1;
  return '<span class="fixture-variant-controls" data-fixture-controls="'+id+'"><button type="button" class="fixture-cycle-arrow" data-fixture-cycle="-1" data-fixture-id="'+id+'" aria-label="Modelo anterior de '+labels[id]+'" title="Modelo anterior">‹</button><button type="button" class="fixture-cycle-label" data-fixture-cycle="1" data-fixture-id="'+id+'" aria-label="Trocar modelo de '+labels[id]+': '+escapeHtml(model.label)+', '+count+' de '+list.length+'" title="Toque para trocar o modelo"><span>'+escapeHtml(model.label)+'</span><small>'+count+' / '+list.length+' · trocar ↻</small></button><button type="button" class="fixture-cycle-arrow" data-fixture-cycle="1" data-fixture-id="'+id+'" aria-label="Próximo modelo de '+labels[id]+'" title="Próximo modelo">›</button><label class="fixture-color-control" title="Alterar cor da peça"><span>Cor</span><input type="color" data-fixture-color="'+id+'" value="'+(color||'#b68d70')+'" aria-label="Cor de '+labels[id]+'"></label>'+(color?'<button type="button" class="fixture-color-reset" data-fixture-clear-color="'+id+'" aria-label="Restaurar cor original" title="Cor original">Original</button>':'')+'</span>';
}
export function changeFixtureVariant(store,getState,id,delta=1){
  const scene=getState()?.scene;if(scene?.theme!=='rose-layered'||!scene.objects?.[id])return false;
  const patch=cycleFixture(id,scene.objects[id],delta);if(!patch)return false;
  store.updateSceneObject(id,patch);return true;
}
// Find the largest safe rectangular area wholly inside an enclosed, transparent opening.
// The flood-fill starts at the center and rejects transparent outer margins; histogram scan
// allows rounded/arced openings without placing the interactive mural under opaque art.
export function detectMuralAperture(pixels,width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<8||width*height>65536||pixels?.length!==width*height*4)return null;
 const cx=Math.floor(width/2),cy=Math.floor(height/2),center=cy*width+cx,open=i=>pixels[i*4+3]<=32;
 if(!open(center))return null;
 const seen=new Uint8Array(width*height),queue=new Int32Array(width*height);let head=0,tail=0;
 seen[center]=1;queue[tail++]=center;
 while(head<tail){
   const i=queue[head++],x=i%width,y=Math.floor(i/width);
   if(x===0||x===width-1||y===0||y===height-1)return null;
   for(const j of [i-1,i+1,i-width,i+width])if(!seen[j]&&open(j)){seen[j]=1;queue[tail++]=j;}
 }
 const levels=new Uint16Array(width);let best=null,area=0;
 for(let y=0;y<height;y++){
   for(let x=0;x<width;x++)levels[x]=seen[y*width+x]?levels[x]+1:0;
   const stack=[];
   for(let x=0;x<=width;x++){
     const level=x===width?0:levels[x];let start=x;
     while(stack.length&&stack.at(-1).height>level){const bar=stack.pop(),w=x-bar.start,h=bar.height,startY=y-h+1;start=bar.start;
       // Require a center-covering opening, not a transparent ornamental corner.
       if(bar.start<=cx&&x>cx&&startY<=cy&&y>=cy&&w*h>area){area=w*h;best={x:bar.start,y:startY,w,h};}
     }
     if(level&&(!stack.length||stack.at(-1).height<level))stack.push({start,height:level});
   }
 }
 if(!best)return null;
 // Keep one pixel of breathing room for anti-aliased borders.
 const inset=1,b={x:(best.x+inset)/width*100,y:(best.y+inset)/height*100,w:(best.w-inset*2)/width*100,h:(best.h-inset*2)/height*100};
 return normalizeMuralAperture(b);
}
export async function prepareMuralFrameArtwork(file){
 if(!file||!['image/png','image/webp'].includes(file.type)||file.size>30*1024*1024)throw Error('Escolha uma moldura PNG ou WebP de até 30 MB, com centro transparente.');
 const image=await makeCoverImage(file,{cutout:false,maxDimension:1200,maxChars:COVER_IMAGE_MAX,trimAlpha:true});
 if(!image.hasAlpha)throw Error('A moldura precisa ter uma abertura transparente no centro.');
 if(image.ratio<.85||image.ratio>3)throw Error('Para o mural funcional, escolha uma moldura quadrada ou horizontal, com um vão amplo.');
 const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Não consegui ler a moldura.'));img.src=image.src;});
 const factor=Math.min(1,160/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
 canvas.width=Math.max(8,Math.round(img.naturalWidth*factor));canvas.height=Math.max(8,Math.round(img.naturalHeight*factor));
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Não consegui analisar a abertura da moldura.');
 ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 const aperture=detectMuralAperture(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
 if(!aperture)throw Error('Não encontrei uma abertura central fechada e suficientemente ampla. Escolha uma moldura transparente com borda completa.');
 const frame=normalizeMuralFrameArt({...image,aperture});if(!frame)throw Error('A moldura não pôde ser guardada. Escolha uma imagem menor.');
 return frame;
}
export function attachFixtureStyles(app,{store,getState,view,render,showToast}){
  if(!app?.addEventListener)return ()=>{};
  const valid=id=>view.decorate&&view.selectedObjectId===id&&hasFixtureStyles(id)&&getState()?.scene?.theme==='rose-layered';
  const restoreFocus=(id,selector,kind)=>Array.from(app.querySelectorAll?.(selector)||[]).find(e=>(e.dataset.fixtureId||e.dataset.fixtureColor||e.dataset.fixtureClearColor)===id&&(!kind||e.dataset.fixtureCycle===kind))?.focus?.();
  let uploadToken=0;
  const saveWallArt=patch=>{
    // Strict scene write checks all existing image budgets before the new artwork enters storage.
    const scene=getState().scene;
    store.updateScene({objects:{...scene.objects,wall:{...scene.objects.wall,...patch}}});
  };
  const click=event=>{
    const cycle=event.target?.closest?.('[data-fixture-cycle]'),clear=event.target?.closest?.('[data-fixture-clear-color]'),use=event.target?.closest?.('[data-fixture-frame-use]'),remove=event.target?.closest?.('[data-fixture-frame-remove]');
    if(!cycle&&!clear&&!use&&!remove)return;
    const id=cycle?.dataset.fixtureId||clear?.dataset.fixtureClearColor||'wall';if(!valid(id))return;
    event.preventDefault();event.stopPropagation();
    try{
      if(remove){if(typeof globalThis.confirm==='function'&&!globalThis.confirm('Retirar apenas a arte da moldura? O mural e suas fotos continuam guardados.'))return;uploadToken++;saveWallArt({frameArt:null,variant:'custom'});}
      else if(use){if(!normalizeMuralFrameArt(getState().scene.objects.wall.frameArt))return;store.updateSceneObject('wall',{variant:'personal'});}
      else if(clear)store.updateSceneObject(id,{color:null});
      else changeFixtureVariant(store,getState,id,cycle.dataset.fixtureCycle==='-1'?-1:1);
      render();
      if(clear)restoreFocus(id,'[data-fixture-color]');else if(cycle)restoreFocus(id,'[data-fixture-cycle]',cycle.dataset.fixtureCycle);
    }catch(error){showToast(error.message||'Não foi possível atualizar a peça.');}
  };
  // Native picker changes are committed only on change (not on every input preview).
  const change=async event=>{
    const input=event.target,id=input?.dataset?.fixtureColor,field=input?.dataset?.fixtureFrameField;
    if(['material','corners','thickness'].includes(field)&&valid('wall')){
      try{
        const current=normalizeMuralFrameDesign(getState().scene.objects.wall.frameDesign),frameDesign=normalizeMuralFrameDesign({...current,[field]:input.value});
        store.updateSceneObject('wall',{variant:'custom',frameDesign});render();
        app.querySelector?.('[data-fixture-frame-field="'+field+'"]')?.focus?.();
      }catch(error){showToast(error.message||'Não foi possível personalizar a moldura.');}
      return;
    }
    if(input?.matches?.('[data-fixture-frame-upload]')&&valid('wall')){
      const file=input.files?.[0];if(!file)return;
      const token=++uploadToken,status=app.querySelector?.('[data-fixture-frame-status]');
      input.disabled=true;if(status)status.textContent='Analisando a abertura no seu aparelho…';
      try{
        const frameArt=await prepareMuralFrameArtwork(file);
        if(token!==uploadToken||!valid('wall'))return;
        saveWallArt({variant:'personal',frameArt,color:null});render();showToast('Moldura autoral salva. Seu mural continua aqui.');
      }catch(error){if(token===uploadToken&&valid('wall')){const currentStatus=app.querySelector?.('[data-fixture-frame-status]');if(currentStatus)currentStatus.textContent=error.message;showToast(error.message);}}
      finally{input.disabled=false;input.value='';}
      return;
    }
    if(!id||!valid(id))return;
    const color=normalizeFixtureStyle(id,{color:input.value}).color;if(!color)return;
    try{store.updateSceneObject(id,{color});render();restoreFocus(id,'[data-fixture-color]');}
    catch(error){showToast(error.message||'Não foi possível salvar a cor.');}
  };
  app.addEventListener('click',click,true);app.addEventListener('change',change,true);
  return ()=>{uploadToken++;app.removeEventListener('click',click,true);app.removeEventListener('change',change,true);};
}

const pad=n=>String(n).padStart(2,'0');
export function fixtureTime(now=new Date()){
  return {time:pad(now.getHours())+':'+pad(now.getMinutes()),hours:pad(now.getHours()),minutes:pad(now.getMinutes()),day:pad(now.getDate()),month:new Intl.DateTimeFormat('pt-BR',{month:'short'}).format(now).replace('.',''),date:new Intl.DateTimeFormat('pt-BR',{weekday:'short',day:'numeric',month:'short'}).format(now).replace(/\./g,'')};
}
export function paintFixtureTime(stage,now=new Date()){
  const t=fixtureTime(now);
  for(const [name,value] of Object.entries(t)){
    for(const node of stage.querySelectorAll?.('[data-room-digital-'+name+']')||[])if(node&&'textContent' in node)node.textContent=value;
  }
}
export function renderClockVariant(object,now=new Date()){
  const {variant,color}=normalizeFixtureStyle('clock',object),t=fixtureTime(now);
  const style=color?' style="--fixture-case:'+color+'"':'';
  if(variant==='digital')return '<span class="fixture-clock-digital"'+style+' aria-hidden="true"><span class="fixture-digital-screen"><span class="fixture-digital-reading" data-room-digital-time>'+t.time+'</span><small data-room-digital-date>'+escapeHtml(t.date)+'</small></span></span>';
  if(variant==='calendar')return '<span class="fixture-calendar-sheet"'+style+' aria-hidden="true"><span class="fixture-calendar-rings"></span><span class="fixture-calendar-month" data-room-digital-month>'+escapeHtml(t.month)+'</span><span class="fixture-calendar-day" data-room-digital-day>'+t.day+'</span><small class="fixture-calendar-date" data-room-digital-date>'+escapeHtml(t.date)+'</small></span>';
  if(['digital-rose','digital-heart','digital-bow','digital-mint'].includes(variant)){
    const art=tintFixtureArt(renderAlternateFixture('clock',object,'<span class="fixture-designer-fallback"><i></i></span>'),'clock',object);
    return art+'<span class="fixture-designer-reading" aria-hidden="true"><span class="fixture-designer-time" data-room-digital-time>'+t.time+'</span><small data-room-digital-date>'+escapeHtml(t.date)+'</small></span>';
  }
  if(variant==='digital-flip'){
    const art=tintFixtureArt(renderAlternateFixture('clock',object,'<span class="fixture-designer-fallback"><i></i></span>'),'clock',object);
    return art+'<span class="fixture-flip-reading" aria-hidden="true"><span class="fixture-flip-half" data-room-digital-hours>'+t.hours+'</span><span class="fixture-flip-half" data-room-digital-minutes>'+t.minutes+'</span></span><span class="fixture-flip-time-audit" data-room-digital-time aria-hidden="true">'+t.time+'</span><small class="fixture-flip-date" data-room-digital-date aria-hidden="true">'+escapeHtml(t.date)+'</small>';
  }
  return '';
}

// Static manifest for alternate sprites. The same ready/fallback observer as the base artwork is reused.
export function renderAlternateFixture(id,object,fallback){
  const model=fixtureModel(id,object);if(!model?.asset)return '';
  const src='./assets/'+model.asset;
  return '<span class="room-pictorial-art" data-room-raster="'+id+'" aria-hidden="true"><span class="room-pictorial-fallback">'+fallback+'</span><img class="room-pictorial-image" src="'+src+'" alt="" draggable="false" decoding="sync"></span>';
}
// Preserve wood texture: the user color is blended with the underlying sprite luminance.
// The raster's alpha masks transparent window openings and exterior padding.
export function tintFixtureArt(art,id,object={}){
  const {color}=normalizeFixtureStyle(id,object);if(!color)return art;
  const channels=color.slice(1).match(/../g).map(n=>parseInt(n,16)/255),l=(Math.max(...channels)+Math.min(...channels))/2;
  const asset=art.match(/<img class="room-pictorial-image" src="(\.\/assets\/room-[a-z0-9-]+\.webp)"/i)?.[1];
  if(asset){
    const end=art.lastIndexOf('</span>');
    if(end!==-1){const tinted=art.slice(0,end)+'<span class="fixture-tint" style="--fixture-swatch:'+color+';--fixture-mask:url(\''+asset+'\')"></span>'+art.slice(end);
      return tinted.replace('class="room-pictorial-art"','class="room-pictorial-art fixture-custom-tint" style="--fixture-luminance:'+(.4+.95*l).toFixed(2)+'"');}
  }
  // The local vector fallback still has a visible color effect even when the raster isn't present.
  return '<span class="fixture-vector-tint" style="--fixture-filter:'+fixtureColorFilter(color)+'">'+art+'</span>';
}
function fixtureColorFilter(color){
  const [r,g,b]=color.slice(1).match(/../g).map(n=>parseInt(n,16)/255),hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
  const sat=d?d/(1-Math.abs(2*l-1)):0,h=d?((hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360:0;
  return 'grayscale(1) sepia(1) hue-rotate('+Math.round(h-40)+'deg) saturate('+(.3+sat*2.4).toFixed(2)+') brightness('+(.46+l).toFixed(2)+')';
}
