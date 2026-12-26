
import {escapeHtml as esc} from './icons.js';
export const BINDING_TYPES=Object.freeze({original:'Original Rosé',spiral:'Espiral metálica',stitched:'Costura aparente',hardcover:'Capa dura e lombada',binder:'Fichário de argolas'});
export const BINDING_RIBBONS=Object.freeze({original:'Original Rosé',none:'Sem marcador',single:'Fita personalizada',double:'Duas fitas'});
export const BINDING_FINISHES=Object.freeze({none:'Sem acabamento adicional',foil:'Filete metálico',corners:'Cantoneiras de metal',stitch:'Costura delicada',deboss:'Moldura em baixo-relevo'});
export const BINDING_METALS=Object.freeze({brass:'Latão dourado',silver:'Prata escovada',rose:'Ouro rosé',graphite:'Grafite fosco'});
const metalColors={brass:['#fff1b6','#d4a766','#85613d'],silver:['#f6f8f8','#b5bdc4','#6e7880'],rose:['#ffe8d9','#d79f95','#8b565a'],graphite:['#ceced0','#74777d','#36363a']};
const own=(o,k,d)=>typeof k==='string'&&Object.hasOwn(o,k)?k:d;
const hex=(v,d)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():d;
export const DEFAULT_BINDING=Object.freeze({type:'original',metal:'rose',ribbon:'original',ribbonColor:'#bd8589',ribbonSecond:'#95a68f',finish:'none',threadColor:'#e1ba9f'});
export function normalizeBinding(raw){return {
 type:own(BINDING_TYPES,raw?.type,DEFAULT_BINDING.type),metal:own(BINDING_METALS,raw?.metal,DEFAULT_BINDING.metal),
 ribbon:own(BINDING_RIBBONS,raw?.ribbon,DEFAULT_BINDING.ribbon),ribbonColor:hex(raw?.ribbonColor,DEFAULT_BINDING.ribbonColor),ribbonSecond:hex(raw?.ribbonSecond,DEFAULT_BINDING.ribbonSecond),
 finish:own(BINDING_FINISHES,raw?.finish,DEFAULT_BINDING.finish),threadColor:hex(raw?.threadColor,DEFAULT_BINDING.threadColor)
};}
export function bindingStyle(raw){const b=normalizeBinding(raw),m=metalColors[b.metal];return '--binding-metal-light:'+m[0]+';--binding-metal-mid:'+m[1]+';--binding-metal-dark:'+m[2]+';--binding-ribbon:'+b.ribbonColor+';--binding-ribbon-second:'+b.ribbonSecond+';--binding-thread:'+b.threadColor+';';}
export function bindingAttributes(raw){const b=normalizeBinding(raw);if(b.type==='original'&&b.ribbon==='original'&&b.finish==='none')return '';return ' data-book-binding="'+b.type+'" data-binding-ribbon="'+b.ribbon+'" data-binding-finish="'+b.finish+'"';}
function rings(count,type){return Array.from({length:count},()=>'<span class="book-binding-ring book-binding-ring--'+type+'"><i class="book-binding-hole"></i><i class="book-binding-wire"></i></span>').join('');}
function spine(b){if(b.type==='spiral')return '<span class="book-binding-spine book-binding-spine--spiral">'+rings(14,'spiral')+'</span>';if(b.type==='binder')return '<span class="book-binding-spine book-binding-spine--binder">'+rings(3,'binder')+'</span>';if(b.type==='stitched')return '<span class="book-binding-spine book-binding-spine--stitched"><i></i></span>';if(b.type==='hardcover')return '<span class="book-binding-spine book-binding-spine--hardcover"><i></i></span>';return '';}
function finish(b,context){if(context!=='cover'||b.finish==='none')return '';if(b.finish==='corners')return '<span class="book-binding-finish book-binding-finish--corners">'+['tl','tr','bl','br'].map(c=>'<i class="binding-corner corner-'+c+'"></i>').join('')+'</span>';return '<span class="book-binding-finish book-binding-finish--'+b.finish+'"></span>';}
export function renderBindingOverlay(raw,context='cover'){
 const b=normalizeBinding(raw);context=context==='page'?'page':'cover';
 const showMarker=b.ribbon==='single'||b.ribbon==='double';
 if(b.type==='original'&&b.ribbon==='original'&&b.finish==='none')return '';
 let markers='';
 if(context==='cover'&&b.ribbon==='none')markers='<span class="book-binding-ribbon-mask"></span><span class="book-binding-page-repair"></span>';
 if(showMarker)markers=(context==='cover'?'<span class="book-binding-ribbon-mask"></span>':'')+'<span class="book-binding-ribbon book-binding-ribbon--first"></span>'+(b.ribbon==='double'?'<span class="book-binding-ribbon book-binding-ribbon--second"></span>':'');
 const parts=spine(b)+finish(b,context)+markers;
 return parts?'<span class="book-binding-overlay book-binding--'+context+'" aria-hidden="true" style="'+bindingStyle(b)+'">'+parts+'</span>':'';
}
const opts=(values,selected)=>Object.entries(values).map(([k,label])=>'<option value="'+k+'" '+(k===selected?'selected':'')+'>'+esc(label)+'</option>').join('');
const select=(name,label,values,current)=>'<label class="form-field"><span>'+label+'</span><select name="'+name+'">'+opts(values,current)+'</select></label>';
const color=(name,label,v)=>'<label class="form-field"><span>'+label+'</span><input type="color" name="'+name+'" value="'+v+'"></label>';
export function renderBindingControls(raw){
 const b=normalizeBinding(raw);
 return '<section class="book-binding-controls" aria-label="Encadernação e acabamento"><h4>Encadernação &amp; acabamento</h4><p>Escolha o tipo de lombada, metal, costura e fitas. O visual acompanha as folhas do caderno.</p>'+select('bindingType','Encadernação',BINDING_TYPES,b.type)+select('bindingMetal','Tom dos metais',BINDING_METALS,b.metal)+select('bindingRibbon','Marcador de fita',BINDING_RIBBONS,b.ribbon)+'<div class="binding-color-grid">'+color('bindingRibbonColor','Cor da fita',b.ribbonColor)+color('bindingRibbonSecond','Segunda fita',b.ribbonSecond)+'</div>'+select('bindingFinish','Acabamento da capa',BINDING_FINISHES,b.finish)+color('bindingThreadColor','Cor da costura',b.threadColor)+'</section>';
}
export function bindingFromForm(form,fallback){
 const b=normalizeBinding(fallback);const read=(name,old)=>form?.get?.(name)??old;
 return normalizeBinding({type:read('bindingType',b.type),metal:read('bindingMetal',b.metal),ribbon:read('bindingRibbon',b.ribbon),ribbonColor:read('bindingRibbonColor',b.ribbonColor),ribbonSecond:read('bindingRibbonSecond',b.ribbonSecond),finish:read('bindingFinish',b.finish),threadColor:read('bindingThreadColor',b.threadColor)});
}
