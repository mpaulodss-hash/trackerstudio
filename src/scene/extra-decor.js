/**
 * Original 24-piece decoration expansion. All alpha cutouts are bundled locally,
 * retain natural proportions, and remain usable regardless of room/theme preset.
 */
const items=[
 // art, label, category, emoji, coordinating kit, suggested anchor, width(% world), max px, natural ratio, editable nominal scale, sample color, visual pivot/top contact, motion
 ['garden-pothos-trailing','Jiboia pendente gigante','Plantas grandes','🌿','clean','shelf',10.8,210,395/536,1.12,'#638849',29,'trailing'],
 ['garden-pearls-trailing','Colar-de-pérolas pendente','Plantas grandes','🪴','rose','shelf',8.8,176,295/524,1.1,'#819e4b',25,'trailing'],
 ['garden-ivy-trailing','Hera de folhagem longa','Plantas grandes','🍃','medieval','shelf',10.2,205,373/526,1.12,'#456539',27,'trailing'],
 ['garden-macrame','Clorofito em macramê','Plantas grandes','🌱','clean','wall',10.8,220,415/532,1.08,'#af9f7f',7,'hanging'],
 ['garden-monstera-large','Costela-de-adão exuberante','Plantas grandes','🪴','clean','desk',14,260,464/526,1.18,'#496b3a',94,'upright'],
 ['garden-ficus-large','Figueira-lira de chão','Plantas grandes','🌳','clean','desk',12.8,250,401/538,1.2,'#516a3b',94,'upright'],
 ['garden-fern-trailing','Samambaia em vaso de latão','Plantas grandes','🌿','medieval','shelf',13.5,250,552/536,1.08,'#678846',81,'trailing'],
 ['garden-tradescantia-trailing','Lambari-roxo pendente','Plantas grandes','🌿','magic','shelf',11.4,224,424/551,1.08,'#8b597a',42,'trailing'],
 ['garden-orchid','Orquídea cor-de-rosa','Flores','🌸','rose','desk',8.8,170,492/513,1,'#c4879c',94,'upright'],
 ['garden-hydrangea','Buquê de hortênsias','Flores','💐','rose','desk',8.7,169,489/530,1,'#8f9ec8',94,'upright'],
 ['garden-lavender','Lavanda em jarro lilás','Flores','🪻','magic','desk',8.4,160,495/538,1,'#9980b7',94,'upright'],
 ['garden-bonsai','Bonsai de cerâmica','Plantas grandes','🌳','clean','desk',11.5,215,570/521,1,'#526947',94,'upright'],
 ['shelf-books-rose','Livros de linho romântico','Estante','📚','rose','shelf',9.2,166,426/432,.85,'#bc9692',94,'none'],
 ['shelf-books-vintage','Livros clássicos em couro','Estante','📚','medieval','shelf',10.2,180,468/397,.85,'#927154',94,'none'],
 ['shelf-moon-bookends','Aparadores de lua com livros','Estante','🌙','magic','shelf',9.4,169,488/392,.85,'#c29d60',94,'none'],
 ['shelf-basket-linen','Cesto de vime com mantas','Estante','🧺','clean','shelf',8.4,153,467/381,.86,'#b9986f',94,'none'],
 ['shelf-cat-bookend','Aparador gatinho porcelana','Estante','🐈','rose','shelf',5.4,98,337/490,.89,'#e1d0b5',94,'none'],
 ['shelf-lamp-pleated','Abajur de cúpula plissada','Estante','💡','rose','desk',6.7,133,335/481,1.1,'#c8a86d',94,'glow'],
 ['coquette-velvet-bow','Laço de veludo rosé','Delicados','🎀','rose','wall',8.8,158,479/501,.92,'#bb8295',8,'hanging'],
 ['coquette-heart-mirror','Espelho de coração em ouro rosé','Delicados','🪞','rose','desk',7.2,143,430/544,.97,'#c49d86',94,'none'],
 ['coquette-perfume','Frasco vintage de perfume','Delicados','🌸','rose','shelf',5.4,100,354/524,.95,'#c98fa5',94,'none'],
 ['coquette-matcha','Matcha em porcelana floral','Delicados','🍵','rose','desk',7,133,509/395,.97,'#92a660',94,'none'],
 ['coquette-music-box','Caixinha de música rosada','Delicados','🎵','rose','shelf',7.5,140,489/401,.94,'#c28f9d',94,'none'],
 ['coquette-jewelry-dish','Porta-joias de concha e pérolas','Delicados','💍','rose','desk',8,148,520/394,.9,'#c68c9f',94,'none']
];
export const EXTRA_DECOR_CATALOG=Object.freeze(items.map(([art,label,category,emoji,kit,anchor,width,maxPx,ratio,scale,color,pivot,motion])=>Object.freeze({
 art,label,category,emoji,kit,anchor,width,maxPx,ratio,scale,color,pivot,motion,
 file:'room-extra-'+art+'.webp'
})));
const byArt=Object.freeze(Object.fromEntries(EXTRA_DECOR_CATALOG.map(item=>[item.art,item])));
export const EXTRA_RASTER_FILES=Object.freeze(Object.fromEntries(EXTRA_DECOR_CATALOG.map(item=>[item.art,item.file])));
export const EXTRA_RASTER_ASSETS=Object.freeze(Object.values(EXTRA_RASTER_FILES));
export function extraDecorItem(art){return typeof art==='string'&&Object.hasOwn(byArt,art)?byArt[art]:null;}
export function extraDecorCategories(){return [...new Set(EXTRA_DECOR_CATALOG.map(item=>item.category))];}
export function extraDecorForKit(kit){return EXTRA_DECOR_CATALOG.filter(item=>item.kit===kit);}
export function extraDecorVisual(art){
 const item=extraDecorItem(art);
 return item?{
  classes:'is-extra-decor extra-decor-'+item.motion,
  style:'--extra-decor-width:'+item.width+'%;--extra-decor-max:'+item.maxPx+'px;--extra-decor-ratio:'+item.ratio+';--extra-decor-pivot:'+item.pivot+'%;'
 }:{classes:'',style:''};
}
