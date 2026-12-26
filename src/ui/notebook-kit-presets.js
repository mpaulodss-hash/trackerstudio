import {normalizeCoverLayers} from './cover-layers.js';
import {defaultJournalLayout,normalizeJournalLayout} from '../features/journal-editor.js';

// Proposals, not locked templates. Every result consists exclusively of editable existing primitives.
const KITS={
 rose:{label:'Papelaria Rosé',description:'Linho rosado, fita de cetim e flor bordada.',cover:'#d9b8b5',material:'linen',ink:'#67424d',font:'lettering',emoji:'✿',accent:'#a36878',paper:'dots',paperBg:'#fff8f4',paperInk:'#67424d',finish:'stitch',binding:'stitched',metal:'rose',ribbon:'single',ribbonColor:'#ae7381',second:'#8d9d87',thread:'#f0d7cc',art:'floral',mark:'♡',sticker:'rose-floral'},
 clean:{label:'Ateliê Clean',description:'Linho cru, título editorial e detalhes de sálvia.',cover:'#e5dfd2',material:'paper',ink:'#49554c',font:'sans',emoji:'✎',accent:'#788b74',paper:'blank',paperBg:'#fcfbf7',paperInk:'#49554c',finish:'deboss',binding:'hardcover',metal:'graphite',ribbon:'single',ribbonColor:'#81917d',second:'#d2c3a9',thread:'#baad99',mark:'✧',sticker:null},
 medieval:{label:'Biblioteca Medieval',description:'Couro caramelo, latão envelhecido e papel de pergaminho.',cover:'#9a6847',material:'leather',ink:'#f7e2b7',font:'classic',emoji:'▤',accent:'#e9ca8d',paper:'ruled',paperBg:'#f6ead0',paperInk:'#65472f',finish:'corners',binding:'hardcover',metal:'brass',ribbon:'double',ribbonColor:'#674138',second:'#b89759',thread:'#e5b97e',mark:'❖',sticker:null},
 magic:{label:'Estudo de Magia',description:'Veludo ameixa, estrelas douradas e folhas de tom lavanda.',cover:'#66536d',material:'velvet',ink:'#f4e1a6',font:'serif',emoji:'☾',accent:'#e1c77e',paper:'dots',paperBg:'#f6f0fa',paperInk:'#5c456d',finish:'foil',binding:'hardcover',metal:'brass',ribbon:'double',ribbonColor:'#b6a0c8',second:'#debd72',thread:'#dcc5a4',mark:'☾',sticker:'sparkle'},
 christmas:{label:'Natal acolhedor',description:'Veludo verde pinheiro, dourado suave e papel creme.',cover:'#315444',material:'velvet',ink:'#ffe4b8',font:'classic',emoji:'✧',accent:'#e9c988',paper:'dots',paperBg:'#fff7e8',paperInk:'#475c4b',finish:'foil',binding:'hardcover',metal:'brass',ribbon:'double',ribbonColor:'#a44948',second:'#d5b16c',thread:'#ead6af',mark:'✧',sticker:'sparkle'},
 illustrated:{label:'Clássico em camadas',description:'Papel texturizado, costura discreta e raminho botânico.',cover:'#a7b4a1',material:'botanical',ink:'#3f5245',font:'lettering',emoji:'✿',accent:'#806b56',paper:'grid',paperBg:'#fbf6e9',paperInk:'#49564a',finish:'stitch',binding:'stitched',metal:'brass',ribbon:'single',ribbonColor:'#927f65',second:'#c2a68a',thread:'#e2d8bc',mark:'✿',sticker:'botanical'}
};
export const NOTEBOOK_KITS=Object.freeze(Object.fromEntries(Object.entries(KITS).map(([id,k])=>[id,Object.freeze({label:k.label,description:k.description,color:k.cover})])));
export const normalizeNotebookKit=(id,fallback='rose')=>typeof id==='string'&&Object.hasOwn(KITS,id)?id:typeof fallback==='string'&&Object.hasOwn(KITS,fallback)?fallback:null;

function makeTitle(k){return {id:'kit-title',kind:'title',x:12,y:37,w:76,h:26,font:k.font,ink:k.ink,size:10,opacity:100};}
function makeLayers(k,id){
 const layers=[];
 if(k.art)layers.push({id:'kit-motif',kind:'art',art:k.art,x:35,y:12,w:30,h:26,ink:k.accent,opacity:100});
 else if(id==='medieval'||id==='magic'||id==='christmas')layers.push({id:'kit-motif',kind:'symbol',text:k.mark,x:35,y:13,w:30,h:24,font:'serif',ink:k.accent,size:19,opacity:100});
 else layers.push({id:'kit-motif',kind:'symbol',text:k.mark,x:41,y:17,w:18,h:14,font:k.font,ink:k.accent,size:12,opacity:100});
 layers.push(makeTitle(k),{id:'kit-detail',kind:'symbol',text:id==='christmas'?'❋':id==='magic'?'✧ ✧':id==='medieval'?'❧':id==='rose'?'♡':id==='clean'?'·':'✿',x:37,y:69,w:26,h:10,font:'serif',ink:k.accent,size:9,opacity:100});
 return normalizeCoverLayers(layers);
}
export function createNotebookKitDefaults(kit){
 const styleKit=normalizeNotebookKit(kit)||'rose',k=KITS[styleKit];
 const binding={type:k.binding,metal:k.metal,ribbon:k.ribbon,ribbonColor:k.ribbonColor,ribbonSecond:k.second,finish:k.finish,threadColor:k.thread};
 return {styleKit,cover:k.cover,coverStyle:k.material,emoji:k.emoji,coverDesign:{font:k.font,ink:k.ink,motif:k.art||'icon',motifX:43,motifY:30,motifSize:29,titleY:51,titleSize:9,layers:makeLayers(k,styleKit),binding}};
}

export function createJournalKitDefaults(kit){
 const styleKit=normalizeNotebookKit(kit)||'rose',k=KITS[styleKit],base=defaultJournalLayout();
 const objects=base.objects.filter(o=>['title','grid','legend'].includes(o.kind)).map(o=>o.kind==='title'?{...o,font:k.font,color:k.paperInk,size:styleKit==='clean'?6.6:8}:o.kind==='legend'?{...o,font:styleKit==='medieval'?'serif':'sans',color:k.paperInk,size:2.2}:o);
 if(k.sticker)objects.push({id:'kit-decoration',kind:'sticker',sticker:k.sticker,x:66,y:72,w:23,h:18,color:styleKit==='magic'?'#ad8d62':k.accent,opacity:.8,rotation:0});
 return normalizeJournalLayout({...base,paper:k.paper,background:k.paperBg,ink:k.paperInk,objects});
}

// Preserve custom layers by default on existing books. An explicit replacement is separate.
export function applyNotebookKitToDraft(book,kit,{replaceLayers=false}={}){
 const b=book||{},p=createNotebookKitDefaults(kit),previous=b.coverDesign||{};
 if(!replaceLayers){
   const nextDesign={...previous,binding:p.coverDesign.binding};
   return {...b,styleKit:p.styleKit,cover:p.cover,coverStyle:p.coverStyle,coverDesign:nextDesign};
 }
 return {...b,styleKit:p.styleKit,cover:p.cover,coverStyle:p.coverStyle,coverDesign:p.coverDesign};
}

export function renderNotebookKitPicker(selected){
 const key=normalizeNotebookKit(selected,null),choice=key||'rose';
 return '<section class="notebook-kit-picker form-field"><span>Inspiração inicial do caderno</span><input type="hidden" name="styleKit" value="'+(key||'')+'"><select name="notebookKitChoice" aria-label="Inspiração inicial">'+Object.entries(NOTEBOOK_KITS).map(([id,k])=>'<option value="'+id+'"'+(id===choice?' selected':'')+'>'+k.label+' · '+k.description+'</option>').join('')+'</select><button type="button" class="button button-soft button-small" data-cover-command="apply-kit">Aplicar materiais e encadernação</button><p class="atelier-hint">A inspiração não bloqueia fontes, cores ou capas. Aplicar muda apenas materiais e acabamento, sem apagar as camadas; salve para confirmar.</p></section>';
}

// A user-triggered action in a draft form only. No storage or existing notebook mutation.
export function applyNotebookKitToForm(form,kit,{replaceLayers=false}={}){
 if(!form?.elements)return false;
 const id=normalizeNotebookKit(kit,null);if(!id)return false;
 const p=createNotebookKitDefaults(id),b=p.coverDesign.binding;
 const write=(name,value)=>{const field=form.elements[name];if(field)field.value=String(value);};
 write('styleKit',p.styleKit);write('notebookKitChoice',p.styleKit);
 write('coverStyle',p.coverStyle);
 if(form.elements.coverCustomEnabled)form.elements.coverCustomEnabled.checked=true;
 write('coverCustom',p.cover);
 write('bindingType',b.type);write('bindingMetal',b.metal);write('bindingRibbon',b.ribbon);write('bindingRibbonColor',b.ribbonColor);write('bindingRibbonSecond',b.ribbonSecond);write('bindingFinish',b.finish);write('bindingThreadColor',b.threadColor);
 if(replaceLayers)write('coverLayers',JSON.stringify(p.coverDesign.layers));
 return true;
}
