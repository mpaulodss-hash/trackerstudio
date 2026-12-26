/**
 * Tactile atelier finishing touches, original photoreal/painterly alpha cutouts.
 * Everything is usable independently from the coordinating theme.
 * Layer base denotes empty textiles/coasters laid beneath notebook/desk decor.
 */
const items=[
 // id,label,category,emoji,theme,surface,width(%),max px,natural ratio,scale,sample color,visual pivot,motion,layer
 ['atelier-linen-mat','Passadeira de linho com franjas','Tecidos naturais','▧','clean','desk',33,520,562/246,1.05,'#d6bd97',94,'none','base'],
 ['atelier-floral-tea-set','Conjunto de chá de porcelana floral','Delicados','🫖','rose','desk',10.2,186,484/387,1,'#d7bfac',94,'none','object'],
 ['atelier-stationery-tray','Bandeja de papelaria vintage','Papelaria','✎','rose','desk',10.4,188,500/334,1,'#ab784d',94,'none','object'],
 ['atelier-paper-basket','Cesto de cartas e envelopes','Papelaria','💌','clean','shelf',8.4,153,522/411,.91,'#b88f59',94,'none','object'],
 ['atelier-amber-warmer','Luminária âmbar com vela','Iluminação','🕯️','rose','desk',7.2,145,356/530,1.05,'#c99b49',94,'glow','object'],
 ['atelier-book-nook','Miniatura cantinho de leitura','Estante','📚','medieval','shelf',8.2,151,437/545,.91,'#ac7c56',94,'glow','object'],
 ['atelier-sheer-curtain','Cortina de renda com amarração','Tecidos naturais','✧','clean','window',10.1,225,375/525,1,'#e0ccb4',4,'drape','object'],
 ['atelier-fairy-lights','Cordão de luzinhas douradas','Iluminação','✨','rose','wall',24,425,719/245,.98,'#dfbe74',8,'twinkle','object'],
 ['atelier-ribbon-bookmark','Marcadores de fita e folha dourada','Papelaria','🔖','rose','desk',6.7,121,467/501,.9,'#cb8e95',94,'none','object'],
 ['atelier-woven-coaster','Descanso de xícara trançado','Tecidos naturais','◉','clean','desk',8.2,149,647/332,1.01,'#bd915b',94,'none','base']
];
export const POLISH_DECOR_CATALOG=Object.freeze(items.map(([art,label,category,emoji,kit,anchor,width,maxPx,ratio,scale,color,pivot,motion,layer])=>Object.freeze({
 art,label,category,emoji,kit,anchor,width,maxPx,ratio,scale,color,pivot,motion,layer,
 file:'room-polish-'+art+'.webp'
})));
const byArt=Object.freeze(Object.fromEntries(POLISH_DECOR_CATALOG.map(item=>[item.art,item])));
export const POLISH_RASTER_FILES=Object.freeze(Object.fromEntries(POLISH_DECOR_CATALOG.map(item=>[item.art,item.file])));
export const POLISH_RASTER_ASSETS=Object.freeze(Object.values(POLISH_RASTER_FILES));
export function polishDecorItem(art){return typeof art==='string'&&Object.hasOwn(byArt,art)?byArt[art]:null;}
export function polishDecorCategories(){return [...new Set(POLISH_DECOR_CATALOG.map(item=>item.category))];}
export function polishDecorForKit(kit){return POLISH_DECOR_CATALOG.filter(item=>item.kit===kit);}
export function polishDecorVisual(art){
 const item=polishDecorItem(art);
 return item?{
  classes:'is-polish-decor polish-decor-'+item.layer+' polish-decor-'+item.motion+' polish-art-'+item.art,
  style:'--polish-decor-width:'+item.width+'%;--polish-decor-max:'+item.maxPx+'px;--polish-decor-ratio:'+item.ratio+';--polish-decor-pivot:'+item.pivot+'%;'
 }:{classes:'',style:''};
}
