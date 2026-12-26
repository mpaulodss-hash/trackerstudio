/**
 * Original photoreal/painterly bitmap decoration packs. All art is bundled locally.
 * Decorations are available independently of the selected room aesthetic.
 * anchor is a suggested placement surface; it never locks user-created decoration.
 */
const items=[
  // art, label, category, emoji, kit, anchor, nominalWidth(% room world), Max desktop px, ratio, scale, representative color
  ['christmas-tree','Árvore iluminada','Natal','🎄','christmas','desk',8.5,156,354/506,1.12,'#315545'],
  ['christmas-garland','Festão de pinheiro','Natal','🌲','christmas','wall',17,250,517/277,1,'#435b36'],
  ['christmas-snow-globe','Globo de neve','Natal','❄️','christmas','shelf',5,85,353/443,.84,'#b8c6c2'],
  ['christmas-gifts','Presentes artesanais','Natal','🎁','christmas','desk',6.4,112,396/478,1,'#a24740'],
  ['christmas-wreath','Guirlanda de Natal','Natal','🌿','christmas','wall',6,103,474/502,1,'#6d443a'],
  ['christmas-lantern','Lampião natalino','Natal','🕯️','christmas','shelf',4.7,87,322/488,.86,'#9b573d'],
  ['magic-potion','Frasco de poção estelar','Magia','🧪','magic','shelf',4.9,85,328/467,.86,'#a47eb7'],
  ['magic-crystal','Ametista encantada','Magia','🔮','magic','shelf',5.6,95,384/473,.89,'#ac8fc5'],
  ['magic-spellbooks','Livros de feitiços','Magia','📚','magic','shelf',7,119,496/441,.9,'#503353'],
  ['magic-lantern','Lanterna de luz astral','Magia','✨','magic','desk',5.8,104,298/506,1,'#9a7c49'],
  ['magic-celestial-globe','Esfera celestial','Magia','🌌','magic','desk',6.5,120,389/488,.96,'#9a7a55'],
  ['magic-mushrooms','Redoma de cogumelos','Magia','🍄','magic','shelf',5.1,94,386/505,.84,'#b6a2c2'],
  ['medieval-scroll','Pergaminho selado','Medieval','📜','medieval','shelf',7,118,490/283,.9,'#c2aa7d'],
  ['medieval-quill','Pena e tinteiro','Medieval','🪶','medieval','desk',5.5,96,356/495,1,'#8a6e4d'],
  ['medieval-hourglass','Ampulheta de latão','Medieval','⏳','medieval','shelf',4.7,86,311/496,.86,'#a08d6d'],
  ['clean-eucalyptus','Vaso com eucalipto','Ateliê','🌿','clean','shelf',5.4,91,390/506,.87,'#dbcbbc'],
  ['clean-teacup','Xícara de chá sálvia','Ateliê','☕','clean','desk',6,104,446/328,.98,'#91a08d'],
  ['clean-travertine','Escultura de travertino','Ateliê','🪨','clean','shelf',5.6,94,377/420,.88,'#d2c0a8']
];
export const THEME_DECOR_CATALOG=Object.freeze(items.map(([art,label,category,emoji,kit,anchor,width,maxPx,ratio,scale,color])=>Object.freeze({
  art,label,category,emoji,kit,anchor,width,maxPx,ratio,scale,color,
  file:'room-theme-'+art+'.webp'
})));
const byArt=Object.freeze(Object.fromEntries(THEME_DECOR_CATALOG.map(item=>[item.art,item])));
export const THEME_RASTER_FILES=Object.freeze(Object.fromEntries(THEME_DECOR_CATALOG.map(item=>[item.art,item.file])));
export const THEME_BACKPLATES=Object.freeze({christmas:'room-christmas-base.webp'});
export const THEME_RASTER_ASSETS=Object.freeze([...Object.values(THEME_BACKPLATES),...Object.values(THEME_RASTER_FILES)]);
export const CHRISTMAS_KIT=Object.freeze({label:'Natal aconchegante',description:'Luz dourada, madeira de mel, pinheiro e laços vermelhos.',palette:['#ead4b1','#9b6b39','#3e5c45','#a1453c'],rasterPrefix:'room-christmas'});
export function themeDecorItem(art){return typeof art==='string'&&Object.hasOwn(byArt,art)?byArt[art]:null;}
export function themeDecorForKit(kit){return THEME_DECOR_CATALOG.filter(item=>item.kit===kit);}
export function themeDecorCategories(){return [...new Set(THEME_DECOR_CATALOG.map(item=>item.category))];}
// Default fixture geometry is x=14/y=34 at scale 1 for the shelf; attached
// offsets are stored relative to that fixture, while desk and wall use world positions.
function place(art,x,y,scale,rotation=0){
  const item=themeDecorItem(art);
  const surface=item.anchor;
  return Object.freeze({art,x,y,scale:scale??item.scale,rotation,anchor:Object.freeze({surface,dx:surface==='shelf'?x-14:0,dy:surface==='shelf'?y-34:0})});
}
export const THEME_DEFAULT_DECOR=Object.freeze({
  christmas:Object.freeze([
    place('christmas-garland',47,39,1.04),
    place('christmas-wreath',29,42,.88),
    place('christmas-snow-globe',13,36,.76),
    place('christmas-lantern',15,52,.8),
    place('christmas-tree',78,56,1.16),
    place('christmas-gifts',80,69,.92)
  ]),
  magic:Object.freeze([
    place('magic-spellbooks',13,20,.78),
    place('magic-potion',10,36,.76),
    place('magic-crystal',18,36,.77),
    place('magic-mushrooms',15,52,.82),
    place('magic-celestial-globe',24,69,.82),
    place('magic-lantern',81,67,1.05)
  ]),
  medieval:Object.freeze([
    place('medieval-scroll',13,20,.84),
    place('medieval-hourglass',15,36,.83),
    place('medieval-quill',24,72,.9)
  ]),
  clean:Object.freeze([
    place('clean-eucalyptus',11,51,.79),
    place('clean-travertine',16,36,.82),
    place('clean-teacup',80,72,.94)
  ])
});
/** Safe CSS variables; values come from the fixed manifest, never arbitrary user input. */
export function themeDecorVisual(art){
  const item=themeDecorItem(art);
  return item?{classes:'is-themed-decor theme-decor-'+item.kit,style:'--theme-decor-width:'+item.width+'%;--theme-decor-max:'+item.maxPx+'px;--theme-decor-ratio:'+item.ratio+';'}:{classes:'',style:''};
}
