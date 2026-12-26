import {DECOR_CATALOG,safeDecorArt} from './rose-layered-art.js';
import {catalogPictureFrame} from './catalog-picture.js';
import {escapeHtml as esc} from '../ui/icons.js';

export const normalizeDecorColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():null;
const defaultColor='#b48c70';
const itemFor=art=>DECOR_CATALOG.find(item=>item.art===art);
function hsl(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
  let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4;h*=60;}return {h,s,l};
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function decorColorFilter(color,original=defaultColor){
  const target=normalizeDecorColor(color);if(!target)return '';
  const from=hsl(normalizeDecorColor(original)||defaultColor),to=hsl(target);
  return 'hue-rotate('+Math.round(to.h-from.h)+'deg) saturate('+clamp(to.s/Math.max(.15,from.s),0,3).toFixed(2)+') brightness('+clamp((to.l+.13)/(from.l+.13),.5,1.8).toFixed(2)+')';
}
export function decorAppearanceVisual(object){
  const image=object?.image;
  if(!object?.art||(image&&image.frame!=='catalog'))return {classes:'',style:''};
  const color=normalizeDecorColor(object.color),meta=itemFor(object.art);
  return color?{classes:'is-decor-tinted',style:'--decor-tint-filter:'+decorColorFilter(color,meta?.color||defaultColor)+';'}:{classes:'',style:''};
}
export function relatedDecorItems(art){
  const current=itemFor(art);if(!current)return [];
  if(catalogPictureFrame(art))return [current];
  const plant=['Plantas','Plantas grandes','Flores'];
  return DECOR_CATALOG.filter(i=>plant.includes(current.category)?plant.includes(i.category):i.category===current.category);
}
export function renderDecorAppearanceControls(object){
  if(!safeDecorArt(object?.art)||(object?.image&&object.image.frame!=='catalog'))return '';
  const choice=relatedDecorItems(object.art),color=normalizeDecorColor(object.color),meta=itemFor(object.art);
  return '<div class="room-decor-appearance"><strong>Acabamento da peça</strong>'+
    (!object.image&&choice.length>1?'<label>Modelo<select data-room-object-field="art">'+choice.map(i=>'<option value="'+esc(i.art)+'"'+(object.art===i.art?' selected':'')+'>'+esc(i.label)+'</option>').join('')+'</select></label>':'')+
    '<label class="room-check-row"><input type="checkbox" data-room-object-field="colorEnabled"'+(color?' checked':'')+'> Personalizar tonalidade</label><label>Cor<input type="color" data-room-object-field="color" value="'+(color||normalizeDecorColor(meta?.color)||defaultColor)+'"></label><small>A tonalidade preserva a textura e as sombras da peça; fotos pessoais não são tingidas.</small></div>';
}
