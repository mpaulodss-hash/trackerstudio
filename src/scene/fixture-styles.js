import { escapeHtml } from '../ui/icons.js';

// Models are independent of a room kit. Only an explicit room reset chooses kit defaults.
export const FIXTURE_STYLES=Object.freeze({
  shelf:Object.freeze([{id:'classic',label:'Madeira clássica'},{id:'arch',label:'Arco de nogueira',asset:'room-fixture-shelf-arch.webp'},{id:'cottage',label:'Estante provençal',asset:'room-fixture-shelf-cottage.webp'}]),
  window:Object.freeze([{id:'classic',label:'Moldura de madeira'},{id:'arch',label:'Janela em arco',asset:'room-fixture-window-arch.webp'},{id:'bronze',label:'Janela bronze',asset:'room-fixture-window-bronze.webp'},{id:'panes',label:'Janela de 4 painéis'}]),
  wall:Object.freeze([{id:'classic',label:'Mural em madeira'},{id:'brass',label:'Moldura dourada',asset:'room-fixture-wall-brass.webp'},{id:'blush',label:'Moldura rosada',asset:'room-fixture-wall-blush.webp'}]),
  clock:Object.freeze([{id:'classic',label:'Relógio analógico'},{id:'digital',label:'Relógio digital'},{id:'calendar',label:'Calendário de folhas'}])
});
const labels=Object.freeze({shelf:'Estante',window:'Janela',wall:'Moldura do mural',clock:'Calendário'});
export const hasFixtureStyles=id=>Object.hasOwn(FIXTURE_STYLES,id);
export function normalizeFixtureStyle(id,input={}){
  if(!hasFixtureStyles(id))return {};
  return {
    variant:FIXTURE_STYLES[id].some(model=>model.id===input?.variant)?input.variant:'classic',
    color:typeof input?.color==='string'&&/^#[\da-f]{6}$/i.test(input.color)?input.color.toLowerCase():null
  };
}
const defaults=Object.freeze({
  rose:{wall:{variant:'blush'},window:{variant:'classic'},shelf:{variant:'classic'},clock:{variant:'classic'}},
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
  return ' data-fixture-variant="'+model.id+'"';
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
export function attachFixtureStyles(app,{store,getState,view,render,showToast}){
  if(!app?.addEventListener)return ()=>{};
  const valid=id=>view.decorate&&view.selectedObjectId===id&&hasFixtureStyles(id)&&getState()?.scene?.theme==='rose-layered';
  const restoreFocus=(id,selector,kind)=>Array.from(app.querySelectorAll?.(selector)||[]).find(e=>(e.dataset.fixtureId||e.dataset.fixtureColor||e.dataset.fixtureClearColor)===id&&(!kind||e.dataset.fixtureCycle===kind))?.focus?.();
  const click=event=>{
    const cycle=event.target?.closest?.('[data-fixture-cycle]'),clear=event.target?.closest?.('[data-fixture-clear-color]');
    if(!cycle&&!clear)return;
    const id=cycle?.dataset.fixtureId||clear?.dataset.fixtureClearColor;if(!valid(id))return;
    event.preventDefault();event.stopPropagation();
    try{if(clear)store.updateSceneObject(id,{color:null});else changeFixtureVariant(store,getState,id,cycle.dataset.fixtureCycle==='-1'?-1:1);render();
      if(clear)restoreFocus(id,'[data-fixture-color]');else restoreFocus(id,'[data-fixture-cycle]',cycle.dataset.fixtureCycle);
    }catch(error){showToast(error.message||'Não foi possível atualizar a peça.');}
  };
  // Native picker changes are committed only on change (not on every input preview).
  const change=event=>{
    const input=event.target,id=input?.dataset?.fixtureColor;if(!id||!valid(id))return;
    const color=normalizeFixtureStyle(id,{color:input.value}).color;if(!color)return;
    try{store.updateSceneObject(id,{color});render();restoreFocus(id,'[data-fixture-color]');}
    catch(error){showToast(error.message||'Não foi possível salvar a cor.');}
  };
  app.addEventListener('click',click,true);app.addEventListener('change',change,true);
  return ()=>{app.removeEventListener('click',click,true);app.removeEventListener('change',change,true);};
}

const pad=n=>String(n).padStart(2,'0');
export function fixtureTime(now=new Date()){
  return {time:pad(now.getHours())+':'+pad(now.getMinutes()),day:pad(now.getDate()),month:new Intl.DateTimeFormat('pt-BR',{month:'short'}).format(now).replace('.',''),date:new Intl.DateTimeFormat('pt-BR',{weekday:'short',day:'numeric',month:'short'}).format(now).replace(/\./g,'')};
}
export function paintFixtureTime(stage,now=new Date()){
  const t=fixtureTime(now);
  for(const [name,value] of Object.entries(t)){
    for(const node of stage.querySelectorAll?.('[data-room-digital-'+name+']')||[])if('textContent' in node)node.textContent=value;
  }
}
export function renderClockVariant(object,now=new Date()){
  const {variant,color}=normalizeFixtureStyle('clock',object),t=fixtureTime(now);
  const style=color?' style="--fixture-case:'+color+'"':'';
  if(variant==='digital')return '<span class="fixture-clock-digital"'+style+' aria-hidden="true"><span class="fixture-digital-screen"><span class="fixture-digital-reading" data-room-digital-time>'+t.time+'</span><small data-room-digital-date>'+escapeHtml(t.date)+'</small></span></span>';
  if(variant==='calendar')return '<span class="fixture-calendar-sheet"'+style+' aria-hidden="true"><span class="fixture-calendar-rings"></span><span class="fixture-calendar-month" data-room-digital-month>'+escapeHtml(t.month)+'</span><span class="fixture-calendar-day" data-room-digital-day>'+t.day+'</span><small class="fixture-calendar-date" data-room-digital-date>'+escapeHtml(t.date)+'</small></span>';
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
  const [r,g,b]=color.slice(1).match(/../g).map(n=>parseInt(n,16)/255),hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
  const asset=art.match(/<img class="room-pictorial-image" src="(\.\/assets\/room-[a-z0-9-]+\.webp)"/i)?.[1];
  if(asset){
    const end=art.lastIndexOf('</span>');
    if(end!==-1){const tinted=art.slice(0,end)+'<span class="fixture-tint" style="--fixture-swatch:'+color+';--fixture-mask:url(\''+asset+'\')"></span>'+art.slice(end);
      return tinted.replace('class="room-pictorial-art"','class="room-pictorial-art fixture-custom-tint" style="--fixture-luminance:'+(.4+.95*l).toFixed(2)+'"');}
  }
  // The local vector fallback still has a visible color effect even when the raster isn't present.
  const sat=d?d/(1-Math.abs(2*l-1)):0,h=d?((hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360:0;
  const filter='grayscale(1) sepia(1) hue-rotate('+Math.round(h-40)+'deg) saturate('+(.3+sat*2.4).toFixed(2)+') brightness('+(.46+l).toFixed(2)+')';
  return '<span class="fixture-vector-tint" style="--fixture-filter:'+filter+'">'+art+'</span>';
}
