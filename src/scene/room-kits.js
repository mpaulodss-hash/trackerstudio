import {escapeHtml} from '../ui/icons.js';
import {CHRISTMAS_KIT,THEME_RASTER_FILES,THEME_BACKPLATES} from './theme-decor.js';
import {EXTRA_RASTER_FILES} from './extra-decor.js';
import {POLISH_RASTER_FILES} from './polish-decor.js';
export const ROOM_KITS=Object.freeze({
  rose:Object.freeze({label:'Papelaria Rosé',description:'Madeira clara, cerâmica rosada e tecidos naturais.',palette:['#e8d5bd','#cda678','#bc8f9b'],rasterPrefix:'room-pictorial'}),
  clean:Object.freeze({label:'Ateliê Clean',description:'Linho, carvalho claro, porcelana e luz suave.',palette:['#eeeae2','#dcc3a4','#9ea99b'],rasterPrefix:'room-clean'}),
  medieval:Object.freeze({label:'Biblioteca Medieval',description:'Pedra, carvalho envelhecido, pergaminho e latão.',palette:['#bfb09a','#846344','#cdb98a'],rasterPrefix:'room-medieval'}),
  magic:Object.freeze({label:'Estudo de Magia',description:'Madeira escura, veludo, ametista e luz de vela.',palette:['#6d627e','#745869','#d2b3a7'],rasterPrefix:'room-magic'}),
  christmas:CHRISTMAS_KIT,
  illustrated:Object.freeze({label:'Clássico em camadas',description:'Versão vetorial original, todos os objetos editáveis.',palette:['#eadcc9','#cda678','#9aa18b'],rasterPrefix:''})
});
export function normalizeRoomKit(value){return Object.hasOwn(ROOM_KITS,value)?value:'rose';}
// Only bundled, allowlisted artwork may be requested. Complete kit files can be added independently.
const pictorial=Object.freeze({base:'room-pictorial-base.webp',shelf:'room-pictorial-shelf.webp',window:'room-pictorial-window.webp',wall:'room-pictorial-wall.webp',clock:'room-pictorial-clock.webp','plant-pothos':'room-pictorial-plant.webp','pencil-holder':'room-decor-pencil-holder.webp',mug:'room-decor-mug.webp','book-stack':'room-decor-book-stack.webp','flower-tulip':'room-decor-flower-tulip.webp','plant-succulent':'room-decor-plant-succulent.webp',candle:'room-decor-candle.webp','plant-monstera':'room-refined-plant-monstera.webp','plant-snake':'room-refined-plant-snake.webp','flower-daisy':'room-refined-flower-daisy.webp','flower-lavender':'room-refined-flower-lavender.webp','flower-rose':'room-refined-flower-rose.webp','book-upright':'room-refined-book-upright.webp','vase-ceramic':'room-refined-vase-ceramic.webp','photo-frame':'room-refined-photo-frame.webp'});
export const ROOM_RASTER_MANIFEST=Object.freeze({rose:pictorial,clean:Object.freeze({...pictorial,base:'room-clean-base.webp'}),medieval:Object.freeze({...pictorial,base:'room-medieval-base.webp'}),magic:Object.freeze({...pictorial,base:'room-magic-base.webp'}),christmas:Object.freeze({...pictorial,base:THEME_BACKPLATES.christmas}),illustrated:Object.freeze({})});
const FIXTURE_IDS=new Set(['base','shelf','window','wall','clock','plant-pothos','plant-monstera','plant-snake','plant-succulent','flower-tulip','flower-daisy','flower-lavender','flower-rose','book-upright','book-stack','vase-ceramic','candle','mug','pencil-holder','photo-frame']);
export function rasterFor(kit,id,manifest=ROOM_RASTER_MANIFEST){
  const key=normalizeRoomKit(kit);
  if(!FIXTURE_IDS.has(id)&&!Object.hasOwn(THEME_RASTER_FILES,id)&&!Object.hasOwn(EXTRA_RASTER_FILES,id)&&!Object.hasOwn(POLISH_RASTER_FILES,id))return '';
  const file=manifest[key]?.[id]||((manifest===ROOM_RASTER_MANIFEST&&(THEME_RASTER_FILES[id]||EXTRA_RASTER_FILES[id]||POLISH_RASTER_FILES[id]))||'');
  return /^room-[a-z0-9-]+\.webp$/i.test(file)?'./assets/'+file:'';
}
export function renderRoomRaster(kit,id,fallback,manifest=ROOM_RASTER_MANIFEST){
  const src=rasterFor(kit,id,manifest);
  if(!src)return fallback;
  return '<span class="room-pictorial-art" data-room-raster="'+id+'" aria-hidden="true"><span class="room-pictorial-fallback">'+fallback+'</span><img class="room-pictorial-image" src="'+src+'" alt="" draggable="false" decoding="sync"></span>';
}
// The loaded artwork replaces only visual pixels. Fallback remains usable if decoding fails.
export function attachRoomRaster(app){
  if(!app?.addEventListener)return ()=>{};
  const mark=img=>{
    if(!img?.matches?.('.room-pictorial-image'))return;
    const wrapper=img.closest('[data-room-raster]');
    if(!wrapper)return;
    if(!img.complete||!img.naturalWidth){wrapper.dataset.rasterReady='false';return;}
    // Keep fallback until the decoded pixels are available for rendering, including cached images.
    if(wrapper.dataset.rasterReady==='true'||wrapper.dataset.rasterDecoding==='true')return;
    wrapper.dataset.rasterDecoding='true';
    const ready=()=>{if(!wrapper.isConnected)return;wrapper.dataset.rasterReady='true';delete wrapper.dataset.rasterDecoding;};
    if(typeof img.decode==='function')img.decode().then(ready,()=>{delete wrapper.dataset.rasterDecoding;wrapper.dataset.rasterReady='false';});else ready();
  };
  const scan=()=>{for(const img of app.querySelectorAll?.('.room-pictorial-image')||[])mark(img);};
  const handler=e=>mark(e.target);
  app.addEventListener('load',handler,true);app.addEventListener('error',handler,true);
  const observer=typeof MutationObserver!=='undefined'?new MutationObserver(scan):null;observer?.observe(app,{childList:true,subtree:true});scan();
  return ()=>{observer?.disconnect();app.removeEventListener?.('load',handler,true);app.removeEventListener?.('error',handler,true);};
}
export function roomKitPatch(value){return Object.hasOwn(ROOM_KITS,value)?{kit:value}:null;}
export function renderRoomKitPicker(value){
  const active=normalizeRoomKit(value);
  return '<div class="room-kit-picker" aria-label="Kit de decoração"><div class="room-kit-heading"><strong>Estilo do ateliê</strong><small>Altere a atmosfera sem mover ou apagar seus objetos.</small></div><div class="room-kit-options">'+Object.entries(ROOM_KITS).map(([id,k])=>'<button type="button" class="room-kit-option" data-action="room-kit" data-kit="'+id+'" aria-pressed="'+(id===active)+'"><span class="room-kit-swatches" aria-hidden="true">'+k.palette.map(c=>'<i style="--kit-swatch:'+c+'"></i>').join('')+'</span><strong>'+escapeHtml(k.label)+'</strong><small>'+escapeHtml(k.description)+'</small></button>').join('')+'</div></div>';
}
