
import { escapeHtml } from '../ui/icons.js';
import {renderRoomRaster,normalizeRoomKit} from './room-kits.js';
import {renderAlternateFixture,renderClockVariant,tintFixtureArt,renderMuralFrame} from './fixture-styles.js';
import {THEME_DECOR_CATALOG,themeDecorItem,themeDecorCategories} from './theme-decor.js';
import {EXTRA_DECOR_CATALOG,extraDecorItem,extraDecorCategories} from './extra-decor.js';
import {POLISH_DECOR_CATALOG,polishDecorItem,polishDecorCategories} from './polish-decor.js';
import {renderCatalogControls} from './catalog-controls.js';
const items=[
 ['plant-pothos','Jiboia','Plantas','🪴'],['plant-monstera','Costela-de-adão','Plantas','🌿'],['plant-snake','Espada-de-São-Jorge','Plantas','🪴'],['plant-succulent','Suculenta','Plantas','🌱'],
 ['flower-tulip','Tulipas rosadas','Flores','🌷'],['flower-daisy','Margaridas','Flores','🌼'],['flower-lavender','Lavandas','Flores','🪻'],['flower-rose','Rosas delicadas','Flores','🌹'],
 ['book-upright','Livro decorativo','Estante','📔'],['book-stack','Pilha de livros','Estante','📚'],['vase-ceramic','Vaso de cerâmica','Decoração','🏺'],['candle','Vela aromática','Decoração','🕯️'],['mug','Caneca de chá','Decoração','☕'],['pencil-holder','Porta-lápis','Decoração','✎'],['photo-frame','Moldura','Decoração','🖼️'],['rose-bow','Laço Rosé','Decoração','🎀'],['rose-floral','Flores bordadas','Decoração','✿']
];
export const DECOR_CATALOG=Object.freeze([...items.map(([art,label,category,emoji])=>Object.freeze({art,label,category,emoji})),...THEME_DECOR_CATALOG,...EXTRA_DECOR_CATALOG,...POLISH_DECOR_CATALOG]);
const decorIds=new Set(DECOR_CATALOG.map(i=>i.art));
export const PLANT_ARTS=Object.freeze(DECOR_CATALOG.filter(i=>['Plantas','Flores','Plantas grandes'].includes(i.category)));
export function safeDecorArt(input,fallback=''){return decorIds.has(input)?input:decorIds.has(fallback)?fallback:'';}
export function safePlantArt(input){return PLANT_ARTS.some(i=>i.art===input)?input:'plant-pothos';}
const key=(id)=>String(id||'art').replace(/[^a-z\d_-]/gi,'').slice(0,70)||'art';
const svg=(body,viewBox='0 0 180 220')=>'<svg viewBox="'+viewBox+'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">'+body+'</svg>';
const defs=(p)=>'<defs><linearGradient id="'+p+'-leaf" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#344f35"/><stop offset=".56" stop-color="#77966d"/><stop offset="1" stop-color="#b7c6a1"/></linearGradient><linearGradient id="'+p+'-pot"><stop stop-color="#a77864"/><stop offset=".28" stop-color="#e6c5b2"/><stop offset=".73" stop-color="#c69780"/><stop offset="1" stop-color="#8e6556"/></linearGradient><linearGradient id="'+p+'-wood"><stop stop-color="#92705a"/><stop offset=".18" stop-color="#dbbc92"/><stop offset=".52" stop-color="#c29a70"/><stop offset=".87" stop-color="#b28b66"/><stop offset="1" stop-color="#8f674a"/></linearGradient><linearGradient id="'+p+'-paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fffdf5"/><stop offset="1" stop-color="#e4d5b8"/></linearGradient><linearGradient id="'+p+'-sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#bad5e4"/><stop offset=".63" stop-color="#eaf2f0"/><stop offset="1" stop-color="#d7d0a8"/></linearGradient><linearGradient id="'+p+'-pink" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#a96b78"/><stop offset=".55" stop-color="#df9ca5"/><stop offset="1" stop-color="#f6d8cc"/></linearGradient><radialGradient id="'+p+'-shadow"><stop stop-color="#4b3727" stop-opacity=".38"/><stop offset="1" stop-color="#4b3727" stop-opacity="0"/></radialGradient></defs>';
const fill=(p,n)=>'url(#'+p+'-'+n+')';
const ellipse=(x,y,rx,ry,paint)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+paint+'"/>';
const plantPot=(p,glass=false)=>ellipse(90,205,65,10,fill(p,'shadow'))+'<ellipse cx="90" cy="157" rx="40" ry="11" fill="#705d48"/><path d="M48 156C48 166 51 193 61 204Q90 216 119 204C129 193 132 167 132 156Z" fill="'+fill(p,glass?'paper':'pot')+'" stroke="#a88676" stroke-width="1"/><ellipse cx="90" cy="157" rx="42" ry="11" fill="'+fill(p,'pot')+'"/><ellipse cx="90" cy="157" rx="34" ry="7" fill="#725a42"/><path d="M58 173Q62 196 69 203M66 167Q69 193 76 206" fill="none" stroke="#fff6e5" stroke-opacity=".35" stroke-width="2"/>';
const leaf=(p,x,y,r,scale=1,kind='heart')=>'<g transform="translate('+x+' '+y+') rotate('+r+') scale('+scale+')"><path d="'+(kind==='monstera'?'M0 36C-13 29-35 22-37 4Q-42-12-31-19L-22-8-21-28Q-10-42 0-28Q14-42 25-27L23-8 32-19Q46-11 38 9Q35 24 0 36Z':kind==='long'?'M0 30C-21 10-14-23 0-39C15-20 21 10 0 30Z':'M0 28Q-33 11-29-13Q-24-36 0-17Q23-36 29-13Q34 11 0 28Z')+'" fill="'+fill(p,'leaf')+'" stroke="#506c45" stroke-width="1.1"/><path d="M0 26Q1 0 0-18M0 7l-14-12M0 10l15-12" fill="none" stroke="#dce5c8" stroke-opacity=".5" stroke-width="1.2"/></g>';
function renderPlant(art,p){
  let foliage='';
  if(art==='plant-snake'){
    foliage=[[-28,8,-10,.92],[-12,-5,-5,1.05],[7,-12,4,1.16],[22,10,13,.95],[38,25,25,.73]].map(([x,y,r,s])=>'<g transform="translate('+(90+x)+' '+(152+y)+') rotate('+r+') scale('+s+')"><path d="M0 0C-20-32-19-95 1-137Q21-79 9-34Z" fill="'+fill(p,'leaf')+'" stroke="#adc691" stroke-width="2.1"/><path d="M1-3Q4-78 1-128" stroke="#aebc8b" fill="none" stroke-width="2"/></g>').join('');
  }else if(art==='plant-succulent'){
    foliage=Array.from({length:10},(_,i)=>leaf(p,90,137,i*36,.68,'long')).join('')+Array.from({length:6},(_,i)=>leaf(p,90,126,i*60,.46,'long')).join('');
  }else{
    const points=art==='plant-monstera'?[[59,53,-33,1.05],[112,35,25,1.2],[136,84,41,1],[38,100,-45,.9],[92,98,12,.95]]:[[50,58,-36,.82],[96,31,7,.93],[136,57,34,.83],[31,112,-49,.7],[148,115,50,.74],[80,99,-11,.7],[52,142,-27,.58]];
    foliage=points.map(([x,y])=>'<path d="M90 161Q'+(x+10)+' 102 '+x+' '+(y+12)+'" stroke="#537344" stroke-width="3" fill="none" stroke-linecap="round"/>').join('')+points.map(([x,y,r,s])=>leaf(p,x,y,r,s,art==='plant-monstera'?'monstera':'heart')).join('');
  }
  return svg(defs(p)+'<g class="ambient-foliage">'+foliage+'</g>'+plantPot(p));
}
function blossom(art,p,x,y,s){
  let petal='';
  if(art==='flower-daisy'){petal=Array.from({length:9},(_,i)=>'<ellipse cx="0" cy="-13" rx="6.7" ry="14" transform="rotate('+(i*40)+')" fill="#fdf6e7" stroke="#d9caba" stroke-width=".7"/>').join('')+ellipse(0,0,9,9,'#e2ae57')+ellipse(-2,-2,4,4,'#f6d38b');}
  else if(art==='flower-tulip'){petal='<path d="M0 17C-22 15-24-7-15-25L-3-15 4-30 13-16 21-24Q25 11 0 17Z" fill="'+fill(p,'pink')+'" stroke="#b47784" stroke-width="1"/><path d="M0 14Q-4-3 4-23" stroke="#fff1e9" opacity=".8" fill="none"/>';}
  else if(art==='flower-lavender'){petal='<path d="M0 24V-29" stroke="#729469" stroke-width="2"/>'+Array.from({length:7},(_,i)=>'<g transform="translate(0 '+(18-i*7)+')"><ellipse cx="-4" cy="-4" rx="5.5" ry="7" transform="rotate(-35)" fill="#a79bc5"/><ellipse cx="5" cy="-4" rx="5" ry="6" transform="rotate(35)" fill="#c3b2d6"/></g>').join('');}
  else {petal=Array.from({length:6},(_,i)=>'<ellipse cx="0" cy="-7" rx="14" ry="19" transform="rotate('+(i*60)+')" fill="'+fill(p,'pink')+'" stroke="#c98991" stroke-width=".6"/>').join('')+'<path d="M-9-3Q-2-15 10-7Q13 3 2 10Q-13 8-8-3Q1-8 5-1" fill="none" stroke="#a96170" stroke-width="2" stroke-linecap="round"/>';}
  return '<g transform="translate('+x+' '+y+') scale('+s+')">'+petal+'</g>';
}
function renderFlowers(art,p){
  const stems=[[47,67,.85],[90,30,1.08],[136,61,.95],[68,100,.72],[118,96,.7]];
  return svg(defs(p)+'<g class="ambient-foliage">'+stems.map(([x,y])=>'<path d="M90 166Q'+(x+8)+' 113 '+x+' '+y+'" fill="none" stroke="#67825b" stroke-width="3.5" stroke-linecap="round"/>').join('')+leaf(p,58,118,-38,.65,'long')+leaf(p,120,124,38,.61,'long')+stems.map(([x,y,s])=>blossom(art,p,x,y,s)).join('')+'</g>'+plantPot(p,true));
}
function decorOther(art,p){
 const paper=fill(p,'paper'),wood=fill(p,'wood'),pot=fill(p,'pot'),pink=fill(p,'pink'),sh=fill(p,'shadow');
 const shadow=ellipse(90,190,72,12,sh);
 if(art==='book-upright')return svg(defs(p)+shadow+'<path d="M45 30L120 23 135 36V179L61 191 45 178Z" fill="#a2a892" stroke="#786b61" stroke-width="2"/><path d="M110 36L129 43V176L110 183Z" fill="'+paper+'"/><path d="M45 30L110 37V184L45 178Z" fill="#b99f9a" stroke="#7f6960"/><path d="M55 50V163M61 45L100 49M61 145L101 149" stroke="#f8e8d4" stroke-opacity=".65" fill="none"/><path d="M72 70Q82 58 92 72Q82 91 72 70Z" fill="#ede2c8" opacity=".85"/>');
 if(art==='book-stack') return svg(defs(p)+shadow+[[18,128,147,44,'#a9ac95'],[28,84,131,46,'#c79792'],[35,44,123,42,'#d8c39c']].map(([x,y,w,h,c])=>'<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="6" fill="'+c+'" stroke="#89705c"/><path d="M'+(x+12)+' '+(y+7)+'h'+(w-24)+'v'+(h-14)+'h-'+(w-24)+'Z" fill="'+paper+'"/><path d="M'+(x+16)+' '+(y+h-10)+'h'+(w-32)+'" stroke="#ccb8a0"/><rect x="'+x+'" y="'+y+'" width="14" height="'+h+'" rx="4" fill="'+c+'"/></g>').join(''));
 if(art==='mug')return svg(defs(p)+shadow+'<path d="M123 71Q171 55 169 99Q167 133 132 136" fill="none" stroke="#9e7461" stroke-width="14"/><path d="M125 73Q158 63 157 99Q157 121 134 124" fill="none" stroke="#ebc0ad" stroke-width="7"/><path d="M35 55L49 165Q87 193 125 165L142 55" fill="'+pot+'" stroke="#a27f6b"/><ellipse cx="89" cy="55" rx="53" ry="15" fill="#e5beac"/><ellipse cx="89" cy="56" rx="45" ry="10" fill="#624331"/><path d="M68 102Q85 77 102 102Q86 131 68 102" fill="#f3dccc" opacity=".85"/>');
 if(art==='candle')return svg(defs(p)+shadow+'<rect x="49" y="67" width="83" height="120" rx="8" fill="'+pink+'" stroke="#a97079"/><ellipse cx="90" cy="67" rx="42" ry="12" fill="#f3d9cb"/><ellipse cx="90" cy="68" rx="33" ry="8" fill="#e9cbb6"/><path d="M90 66V51" stroke="#5f4230" stroke-width="3"/><rect x="59" y="103" width="62" height="42" rx="4" fill="#fff7e9"/><path d="M72 117h36M76 125h28" stroke="#a88973" stroke-width="2"/>');
 if(art==='pencil-holder')return svg(defs(p)+shadow+[-25,-10,8,25].map((x,i)=>'<g transform="translate('+(90+x)+' 105) rotate('+[-12,-6,8,16][i]+')"><path d="M-4 40V-72L0-86 4-72V40Z" fill="'+['#af786f','#b8b2a0','#a0ae99','#d2aa8d'][i]+'" stroke="#785f50"/><path d="M0-86L-4-72H4Z" fill="#e8c79d"/></g>').join('')+'<path d="M44 95L53 177Q90 201 127 177L136 95Z" fill="'+pot+'" stroke="#a9826c"/><ellipse cx="90" cy="96" rx="47" ry="15" fill="none" stroke="#d7b098" stroke-width="6"/>');
 if(art==='photo-frame')return svg(defs(p)+shadow+'<rect x="23" y="28" width="134" height="150" rx="4" fill="'+wood+'" stroke="#84664f" stroke-width="2"/><rect x="36" y="42" width="108" height="122" fill="'+paper+'"/><rect x="44" y="51" width="92" height="83" fill="#c5d4c2"/><circle cx="111" cy="69" r="12" fill="#edc98f"/><path d="M44 120Q70 65 96 109Q121 85 136 102V134H44Z" fill="#8da18b"/><path d="M68 145h44" stroke="#d2bfa6" stroke-width="2"/>');
 // Ceramic vase intentionally empty; flowers are independent choices.
 return svg(defs(p)+shadow+'<path d="M75 34H105L111 64Q143 87 132 148Q127 189 90 193Q53 189 48 148Q37 87 69 64Z" fill="'+pot+'" stroke="#ae8874"/><ellipse cx="90" cy="34" rx="16" ry="5" fill="#775f50"/><path d="M64 92Q54 132 68 166" fill="none" stroke="#f9e4cd" stroke-width="6" opacity=".5"/>');
}
function renderDecorFallback(art,id='art'){
  art=safeDecorArt(art);if(!art)return '';
  const themed=themeDecorItem(art)||extraDecorItem(art)||polishDecorItem(art);if(themed)return '<img src="./assets/'+themed.file+'" alt="" draggable="false" decoding="sync">';
  if(art==='rose-bow'||art==='rose-floral')return '<img src="./assets/'+art+'.svg" alt="" draggable="false">';
  const p=key(id)+'-'+art;
  if(art.startsWith('plant-'))return renderPlant(art,p);
  if(art.startsWith('flower-'))return renderFlowers(art,p);
  return decorOther(art,p);
}
export function renderDecorArt(art,id='art',kit=null){const fallback=renderDecorFallback(art,id);return kit?renderRoomRaster(normalizeRoomKit(kit),safeDecorArt(art),fallback):fallback;}
// Stable procedural timber strokes: irregular spacing, natural taper and a few subtle knots.
function deskGrain(){
  let seed=817;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const strokes=Array.from({length:92},(_,i)=>{
    const y=452+i*2.55+(rand()-.5)*5,x=-150+rand()*350,end=1080+rand()*490;
    const amp=2+rand()*10,thick=.25+rand()*1.2,opacity=.07+rand()*.14;
    return '<path d="M'+x.toFixed(1)+' '+y.toFixed(1)+' C'+(x+310).toFixed(1)+' '+(y-amp).toFixed(1)+' 520 '+(y+amp*.65).toFixed(1)+' 755 '+(y-amp*.5).toFixed(1)+' S1200 '+(y+amp).toFixed(1)+' '+end.toFixed(1)+' '+(y-amp*.3).toFixed(1)+'" stroke="'+(i%4===0?'#fff3d7':'#805633')+'" stroke-width="'+thick.toFixed(2)+'" opacity="'+opacity.toFixed(2)+'" fill="none"/>';
  }).join('');
  const knots=[[380,512,1],[1025,585,1.48],[1310,474,.76]].map(([x,y,scale])=>'<g transform="translate('+x+' '+y+') scale('+scale+' 1)" opacity=".21" fill="none" stroke="#805633"><path d="M-88 0C-55-20-21-12 3-5S42 8 88 0M-62 0Q-24-14 0-5T64 0M-37 0Q-9-9 13 0T37 0" stroke-width="1.2"/><ellipse cx="0" cy="0" rx="16" ry="3" stroke-width=".8"/></g>').join('');
  return strokes+knots;
}
function renderRoomFallback(){
  return `<div class="layered-room-shell" aria-hidden="true"><svg viewBox="0 0 1500 720" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="room-wall" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f7e6d3"/><stop offset=".42" stop-color="var(--layer-wall,#eadcc9)"/><stop offset="1" stop-color="#b89d88"/></linearGradient>
    <radialGradient id="room-ambient" cx="65%" cy="48%" r="66%"><stop stop-color="#fff7e5" stop-opacity=".10"/><stop offset=".75" stop-color="#6e4f38" stop-opacity=".04"/><stop offset="1" stop-color="#60412f" stop-opacity=".22"/></radialGradient>
    <linearGradient id="room-desk" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e5c29a"/><stop offset=".11" stop-color="var(--layer-wood,#cda678)"/><stop offset=".63" stop-color="var(--layer-wood,#cda678)"/><stop offset="1" stop-color="#95693f"/></linearGradient>
    <linearGradient id="room-edge" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d6aa7b"/><stop offset=".19" stop-color="#ab784c"/><stop offset=".46" stop-color="#ba8657"/><stop offset="1" stop-color="#725033"/></linearGradient>
    <radialGradient id="room-sun"><stop stop-color="#ffefd0" stop-opacity=".85"/><stop offset=".46" stop-color="#fff1d0" stop-opacity=".28"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></radialGradient>
    <linearGradient id="room-beam"><stop stop-color="#fffce9" stop-opacity=".1"/><stop offset=".55" stop-color="#fff0c7" stop-opacity=".63"/><stop offset="1" stop-color="#fffce9" stop-opacity=".13"/></linearGradient>
    <radialGradient id="room-lamp" cx="41%" cy="60%" r="62%"><stop stop-color="#ffdb9c" stop-opacity=".32"/><stop offset=".74" stop-color="#c49b72" stop-opacity=".03"/><stop offset="1" stop-color="#535367" stop-opacity=".17"/></radialGradient>
    <filter id="room-grain"><feTurbulence type="fractalNoise" baseFrequency=".58" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    <filter id="room-timber"><feTurbulence type="fractalNoise" baseFrequency=".009 .22" numOctaves="3" seed="8" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    <filter id="room-soft-light" x="-15%" y="-15%" width="130%" height="130%"><feGaussianBlur stdDeviation="13"/></filter>
    <linearGradient id="room-contact" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#62452d" stop-opacity=".40"/><stop offset="1" stop-color="#62452d" stop-opacity="0"/></linearGradient>
    <clipPath id="room-wall-clip"><rect width="1500" height="447"/></clipPath>
    <clipPath id="room-desk-clip"><rect y="445" width="1500" height="245"/></clipPath>
  </defs>
  <rect width="1500" height="455" fill="url(#room-wall)"/>
  <rect width="1500" height="447" fill="url(#room-ambient)"/>
  <rect x="0" y="0" width="90" height="445" fill="#997c67" opacity=".14"/>
  <path d="M89 0V445M1412 0V445" stroke="#af9079" stroke-width="2" opacity=".2"/>
  <rect width="1500" height="447" filter="url(#room-grain)" opacity=".048"/>
  <g class="room-daylight" clip-path="url(#room-wall-clip)">
    <ellipse cx="1200" cy="198" rx="690" ry="420" fill="url(#room-sun)" opacity=".88"/>
    <path d="M1280-30L1445-30 810 468 625 468Z M1190-30L1240-30 560 468 505 468Z" fill="url(#room-beam)" filter="url(#room-soft-light)"/>
  </g>
  <rect y="423" width="1500" height="32" fill="#9d7d62" opacity=".37"/>
  <path d="M0 425H1500" stroke="#ead8be" stroke-width="2" opacity=".64"/>
  <path d="M0 441H1500" stroke="#755841" stroke-width="3" opacity=".38"/>
  <rect y="445" width="1500" height="246" fill="url(#room-desk)"/>
  <g clip-path="url(#room-desk-clip)"><rect y="445" width="1500" height="245" filter="url(#room-timber)" opacity=".13"/>${deskGrain()}<path d="M0 509Q425 520 905 502T1500 506M0 612Q500 627 940 608T1500 611" fill="none" stroke="#875e39" stroke-width=".85" opacity=".21"/><rect y="445" width="1500" height="23" fill="url(#room-contact)"/><g class="room-daylight"><path d="M1235 443L1430 443 1020 688 810 688Z" fill="url(#room-beam)" filter="url(#room-soft-light)" opacity=".47"/></g></g>
  <rect class="room-lamplight" width="1500" height="690" fill="url(#room-lamp)" opacity="0"/>
  <path d="M0 688H1500V720H0Z" fill="url(#room-edge)"/>
  <path d="M0 689H1500" stroke="#f6d8ac" opacity=".8" stroke-width="2.5"/>
  <path d="M0 702H1500" stroke="#7e5638" opacity=".4" stroke-width="1"/>
  </svg></div>`;
}
export function renderLayeredRoom(kit='rose'){const fallback=renderRoomFallback();const inner=fallback.replace(/^<div[^>]*>/,'').replace(/<\/div>$/,'');return '<div class="layered-room-shell" aria-hidden="true">'+renderRoomRaster(normalizeRoomKit(kit),'base',inner)+'</div>';}
function renderLayeredFallback(kind,object={}){
  const p=key(object.id||kind)+'-fixture'; const wood=fill(p,'wood'),paper=fill(p,'paper'),shadow=fill(p,'shadow');
  if(kind==='plant')return renderDecorArt(safePlantArt(object.art),object.id||'plant');
  if(kind==='shelf')return svg(defs(p)+'<defs><linearGradient id="'+p+'-shelf-back" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a98b6c"/><stop offset=".4" stop-color="#d2b796"/><stop offset="1" stop-color="#b79876"/></linearGradient><linearGradient id="'+p+'-shelf-shadow" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#503a27" stop-opacity=".4"/><stop offset="1" stop-color="#503a27" stop-opacity="0"/></linearGradient></defs>'+ellipse(140,328,130,11,shadow)+'<rect x="20" y="9" width="242" height="319" rx="7" fill="'+wood+'" stroke="#805d42" stroke-width="1.5"/><rect x="36" y="24" width="210" height="286" rx="3" fill="#9b7555"/><rect x="46" y="30" width="191" height="274" fill="'+fill(p,'shelf-back')+'"/><path d="M36 24L46 30V304L36 310ZM246 24L237 30V304L246 310Z" fill="#9e7756"/>'+[102,199,295].map(y=>'<rect x="46" y="'+(y+11)+'" width="191" height="12" fill="'+fill(p,'shelf-shadow')+'"/><path d="M35 '+y+'L47 '+(y-6)+'H235L247 '+y+'V'+(y+11)+'H35Z" fill="'+wood+'" stroke="#8d6848" stroke-width="1.2"/><path d="M37 '+(y+1)+'H245" stroke="#f2d6aa" stroke-width="1.1"/>').join('')+'<path d="M23 14H258M23 320H258M26 20V314M254 20V314" stroke="#f7d8ae" stroke-opacity=".6" fill="none"/><path d="M54 42V91M65 125V179M232 215V281" stroke="#9b7654" stroke-opacity=".25" fill="none"/></svg>'.replace('</svg>',''),'0 0 280 340');
  if(kind==='window')return svg(defs(p)+ellipse(150,265,145,9,shadow)+'<rect x="11" y="7" width="278" height="247" rx="8" fill="'+wood+'" stroke="#87664c" stroke-width="2"/><rect x="26" y="21" width="248" height="221" rx="3" fill="#f1e4d1"/><rect x="34" y="29" width="232" height="205" fill="'+fill(p,'sky')+'"/><circle cx="221" cy="64" r="23" fill="#fff6d6" opacity=".85"/><path d="M34 168Q75 104 124 148Q192 101 266 150V234H34Z" fill="#9daf9c"/><path d="M34 190Q95 132 158 181Q216 127 266 165V234H34Z" fill="#637c64"/><g fill="#d2c5ac" opacity=".65"><rect x="173" y="128" width="23" height="35"/><rect x="205" y="117" width="25" height="46"/><rect x="233" y="140" width="17" height="29"/></g><path d="M34 208Q122 170 189 207Q241 184 266 201V234H34Z" fill="#7f946f"/><path d="M150 29V234M34 130H266" stroke="#f7ebd8" stroke-width="10"/><path d="M150 29V234M34 130H266" stroke="#ba9a78" stroke-width="1.4"/><path d="M44 39L112 39 44 108Z M170 34L229 34 170 98Z" fill="#fff" opacity=".16"/><rect x="3" y="244" width="294" height="16" rx="3" fill="'+wood+'" stroke="#a28160"/>','0 0 300 276');
  if(kind==='wall')return svg(defs(p)+ellipse(155,212,150,9,shadow)+'<rect x="9" y="9" width="291" height="203" rx="6" stroke="#a17b56" fill="'+wood+'" stroke-width="2"/><rect x="21" y="21" width="267" height="179" rx="4" fill="#cdc5af"/><rect x="26" y="26" width="257" height="169" rx="2" fill="#d9d9cf"/><path d="M29 36H280M29 59H280M29 82H280M29 105H280M29 128H280M29 151H280M29 174H280" stroke="#bfbfaf" opacity=".3"/><path d="M26 26L283 26" stroke="#fffcf1" stroke-width="2"/><circle cx="46" cy="39" r="4.5" fill="#c59187"/><circle cx="263" cy="39" r="4.5" fill="#96aa8d"/><path d="M120 7V3H190V7" stroke="#85694e" fill="none" stroke-width="2"/>','0 0 310 220');
  const now=new Date(),min=now.getMinutes(),hour=now.getHours()%12+min/60;
  return svg(defs(p)+ellipse(80,153,73,7,shadow)+'<circle cx="80" cy="80" r="73" fill="'+wood+'" stroke="#a38265" stroke-width="1.5"/><circle cx="80" cy="80" r="64" fill="'+paper+'" stroke="#bfaa8f"/>'+Array.from({length:12},(_,i)=>'<path d="M80 22v'+(i%3===0?9:5)+'" transform="rotate('+(i*30)+' 80 80)" stroke="#917d65" stroke-width="'+(i%3===0?2.3:1.4)+'" stroke-linecap="round"/>').join('')+'<path data-room-clock-hour d="M80 80V45" transform="rotate('+hour*30+' 80 80)" stroke="#66735d" stroke-width="5" stroke-linecap="round"/><path data-room-clock-minute d="M80 80V33" transform="rotate('+min*6+' 80 80)" stroke="#a47867" stroke-width="3" stroke-linecap="round"/><circle cx="80" cy="80" r="5" fill="#9b8066"/>','0 0 160 160');
}
export function renderLayeredProp(kind,object={},kit='rose'){const clockVariant=kind==='clock'?renderClockVariant(object):'';if(clockVariant)return clockVariant;const muralFrame=kind==='wall'?renderMuralFrame(object):'';if(muralFrame)return muralFrame;const fallback=renderLayeredFallback(kind,object);const art=tintFixtureArt(renderAlternateFixture(kind,object,fallback)||renderRoomRaster(normalizeRoomKit(kit),kind==='plant'?safePlantArt(object.art):kind,fallback),kind,object);if(kind!=='clock'||!art.includes('data-room-raster="clock"'))return art;const now=new Date(),min=now.getMinutes(),hour=now.getHours()%12+min/60;return art+'<span class="room-pictorial-clock-hands" aria-hidden="true"><svg viewBox="0 0 160 160"><path data-room-clock-hour d="M80 80V45" transform="rotate('+hour*30+' 80 80)" stroke="#58473c" stroke-width="5" stroke-linecap="round"/><path data-room-clock-minute d="M80 80V33" transform="rotate('+min*6+' 80 80)" stroke="#76574e" stroke-width="3" stroke-linecap="round"/><circle cx="80" cy="80" r="4" fill="#725344"/></svg></span>';}
export const DEFAULT_LAYERED_DECOR=Object.freeze([
 {art:'book-upright',x:11,y:19,scale:.69,rotation:-4},{art:'book-upright',x:17,y:19,scale:.72,rotation:3},{art:'book-stack',x:13,y:36,scale:.68,rotation:0},{art:'plant-succulent',x:18,y:36,scale:.68,rotation:0},{art:'vase-ceramic',x:12,y:52,scale:.67,rotation:1},{art:'pencil-holder',x:23,y:75,scale:.72,rotation:0},{art:'mug',x:90,y:81,scale:.69,rotation:6}
].map((o,i)=>Object.freeze({...o,id:'layered-decor-'+(i+1),type:'custom',scope:'layered',label:DECOR_CATALOG.find(c=>c.art===o.art).label,emoji:DECOR_CATALOG.find(c=>c.art===o.art).emoji,visible:true})));
export function renderCatalogPicker(kit=null){
 const categories=[...new Set(['Plantas','Flores','Estante','Decoração',...themeDecorCategories(),...extraDecorCategories(),...polishDecorCategories()])];
 const activeCategory=THEME_DECOR_CATALOG.find(item=>item.kit===kit)?.category;
 if(activeCategory)categories.splice(0,0,...categories.splice(categories.indexOf(activeCategory),1));
 return '<div data-decor-catalog>'+renderCatalogControls(categories,DECOR_CATALOG.length)+categories.map(category=>'<section class="scene-catalog-group" data-decor-group><h3>'+escapeHtml(category)+'</h3><div class="object-picker scene-catalog-picker">'+DECOR_CATALOG.filter(i=>i.category===category).map(i=>'<button type="button" data-action="insert-object" data-decor-item data-decor-group="'+escapeHtml(i.category)+'" data-kit="'+escapeHtml(i.kit||'')+'" data-emoji="'+escapeHtml(i.emoji)+'" data-label="'+escapeHtml(i.label)+'" data-art="'+i.art+'" aria-label="Adicionar '+escapeHtml(i.label)+'"><span class="scene-catalog-preview">'+renderDecorArt(i.art,'catalog-'+i.art,kit)+'</span><strong>'+escapeHtml(i.label)+'</strong></button>').join('')+'</div></section>').join('')+'<div class="decor-catalog-empty" data-decor-empty hidden>Nenhum objeto com esse nome. Experimente outra palavra ou coleção.</div></div>';
}
