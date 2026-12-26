import {paintFixtureTime} from '../scene/fixture-styles.js';
import {syncAmbientRoom} from '../scene/ambient-motion.js';
import {makeCoverImage,COVER_IMAGE_MAX} from '../ui/cover-layers.js';
// Janela viva: forecast and artwork are deliberately separate. No weather data is fabricated.
export const WEATHER_LANDSCAPES=Object.freeze({
  city:'Cidade',field:'Campo',beach:'Praia',magic:'Mundo de magia',
  forest:'Refúgio na floresta',winter:'Vila nas montanhas',garden:'Jardim florido'
});
const PALETTES=WEATHER_LANDSCAPES;
const WINDOW_IMAGE_MAX=COVER_IMAGE_MAX;
const SAFE_WINDOW_IMAGE=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const WINDOW_ALIGN=Object.freeze({center:'xMidYMid',top:'xMidYMin',bottom:'xMidYMax',left:'xMinYMid',right:'xMaxYMid'});
function windowImage(raw){
  if(!raw||typeof raw.src!=='string'||raw.src.length>WINDOW_IMAGE_MAX||!SAFE_WINDOW_IMAGE.test(raw.src))return null;
  const ratio=Number(raw.ratio);
  return {src:raw.src,ratio:Number.isFinite(ratio)?Math.max(.02,Math.min(50,ratio)):1};
}
/** Imported images are independent copies, stored locally. Never retain a filename, EXIF or URL. */
export function normalizeCustomWindow(raw){
  const image=windowImage(raw?.day);if(!image)return null;
  return {day:image,night:windowImage(raw?.night),fit:raw?.fit==='contain'?'contain':'cover',align:Object.hasOwn(WINDOW_ALIGN,raw?.align)?raw.align:'center',ambient:raw?.ambient!==false};
}
export function weatherImageChars(raw){
  return ['day','night'].reduce((n,k)=>n+(typeof raw?.customView?.[k]?.src==='string'?raw.customView[k].src.length:0),0);
}
export async function prepareWindowImage(file){
  if(!file||typeof file==='string'||!/^image\/(png|jpeg|webp|gif)$/.test(file.type))throw Error('Escolha PNG, JPG, WebP ou GIF (foto estática).');
  const image=await makeCoverImage(file,{cutout:false,trimAlpha:false,maxDimension:1400,maxChars:WINDOW_IMAGE_MAX});
  const result=windowImage(image);if(!result)throw Error('Não consegui compactar esta imagem. Tente outra foto.');
  return result;
}
const SOURCES={forecast:'https://api.open-meteo.com/v1/forecast',search:'https://geocoding-api.open-meteo.com/v1/search'};
const TTL=6*60*60*1000;
const REFRESH=60*60*1000;
const text=(v,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
const esc=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const stamp=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)&&validDate(v.slice(0,10))&&+v.slice(11,13)<24&&+v.slice(14,16)<60?v:'';
function validDate(v){
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===v;
}
function tz(v){
  const s=text(v,80);if(!s)return '';
  try{new Intl.DateTimeFormat('en-US',{timeZone:s}).format();return s;}catch{return '';}
}
function location(raw){
  if(!raw||typeof raw!=='object')return null;
  let latitude=number(raw.latitude,-90,90),longitude=number(raw.longitude,-180,180);const geo=raw.source==='approximate',name=geo?'Minha localização aproximada':text(raw.name,100);
  if(latitude===null||longitude===null||!name)return null;
  if(geo){latitude=roundLocation(latitude);longitude=roundLocation(longitude);return {id:null,name,latitude,longitude,region:'',country:'',timezone:'',source:'approximate'};}
  return {id:typeof raw.id==='number'&&Number.isSafeInteger(raw.id)?raw.id:null,name,latitude,longitude,region:text(raw.region??raw.admin1,100),country:text(raw.country,100),timezone:tz(raw.timezone)};
}
const key=l=>l?String(l.latitude)+','+String(l.longitude):'';
// Round before persistence or transmission; no exact coordinates or accuracy history is collected.
function roundLocation(n){return Number((Math.round(n*10)/10).toFixed(1));}
export function approximateWeatherLocation(coords){
  if(!coords||number(coords.latitude,-90,90)===null||number(coords.longitude,-180,180)===null)return null;
  return location({latitude:roundLocation(coords.latitude),longitude:roundLocation(coords.longitude),source:'approximate'});
}
export function locateWeather(geo){
  return new Promise((resolve,reject)=>{
    if(!geo||typeof geo.getCurrentPosition!=='function')return reject(Error('Localização indisponível. Use a busca manual.'));
    geo.getCurrentPosition(pos=>{const l=approximateWeatherLocation(pos?.coords);l?resolve(l):reject(Error('Posição inválida. Use a busca manual.'));},err=>reject(Error(err?.code===1?'Permissão não concedida. Você pode buscar a cidade manualmente.':'Não consegui obter a localização. Tente novamente ou busque a cidade.')),{enableHighAccuracy:false,timeout:12000,maximumAge:300000});
  });
}
const temp=v=>number(v,-100,100);
const code=v=>[0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99].includes(v)?v:null;
const day=v=>v===0||v===1?v:null;
const probability=v=>number(v,0,100);
function normalizeCache(raw,l){
  if(!raw||!l||raw.locationKey!==key(l))return null;
  const epoch=number(raw.fetchedAt,1,8640000000000000);
  if(epoch===null)return null;
  const timezone=tz(raw.timezone)||l.timezone;
  if(!timezone)return null;
  const seenH=new Set(),seenD=new Set();
  const hourly=(Array.isArray(raw.hourly)?raw.hourly:[]).slice(0,168).flatMap(h=>{
    const time=stamp(h?.time);
    if(!time||seenH.has(time))return [];
    seenH.add(time);
    return [{time,temperature:temp(h.temperature),code:code(h.code),probability:probability(h.probability),isDay:day(h.isDay)}];
  }).sort((a,b)=>a.time.localeCompare(b.time));
  const daily=(Array.isArray(raw.daily)?raw.daily:[]).slice(0,7).flatMap(d=>{
    if(!validDate(d?.date)||seenD.has(d.date))return [];
    seenD.add(d.date);
    const sunrise=stamp(d.sunrise),sunset=stamp(d.sunset);
    return [{date:d.date,sunrise:sunrise.startsWith(d.date)?sunrise:'',sunset:sunset.startsWith(d.date)?sunset:'',min:temp(d.min),max:temp(d.max),code:code(d.code)}];
  }).sort((a,b)=>a.date.localeCompare(b.date));
  const c=raw.current&&stamp(raw.current.time)?{
    time:raw.current.time,temperature:temp(raw.current.temperature),apparent:temp(raw.current.apparent),code:code(raw.current.code),isDay:day(raw.current.isDay)
  }:null;
  return hourly.length||daily.length||c?{locationKey:key(l),fetchedAt:epoch,timezone,hourly,daily,current:c}:null;
}
export function normalizeWeather(raw={}){
  if(!raw||typeof raw!=='object')raw={};
  const selected=location(raw.location);
  const customView=normalizeCustomWindow(raw.customView);
  const landscape=raw.landscape==='custom'&&customView?'custom':Object.hasOwn(PALETTES,raw.landscape)?raw.landscape:'field';
  return {landscape,location:selected,autoRefresh:!!selected&&raw.autoRefresh===true,cache:normalizeCache(raw.cache,selected),customView};
}
export function normalizeWeatherResults(response){
  const seen=new Set();
  return (Array.isArray(response?.results)?response.results:[]).slice(0,12).flatMap(raw=>{
    const l=location(raw);if(!l||seen.has(key(l)))return [];
    seen.add(key(l));return [l];
  });
}
export function normalizeForecast(response,selected,now=new Date()){
  const l=location(selected);if(!l||!response||response.error)throw Error('Resposta de previsão inválida.');
  const h=response.hourly??{},d=response.daily??{},c=response.current??{};
  const raw={
    locationKey:key(l),fetchedAt:now.valueOf(),timezone:response.timezone||l.timezone,
    hourly:(Array.isArray(h.time)?h.time:[]).map((time,i)=>({time,temperature:h.temperature_2m?.[i],code:h.weather_code?.[i],probability:h.precipitation_probability?.[i],isDay:h.is_day?.[i]})),
    daily:(Array.isArray(d.time)?d.time:[]).map((date,i)=>({date,sunrise:d.sunrise?.[i],sunset:d.sunset?.[i],min:d.temperature_2m_min?.[i],max:d.temperature_2m_max?.[i],code:d.weather_code?.[i]})),
    current:{time:c.time,temperature:c.temperature_2m,apparent:c.apparent_temperature,code:c.weather_code,isDay:c.is_day}
  };
  const value=normalizeCache(raw,l);
  if(!value||!value.hourly.length)throw Error('O serviço não retornou a previsão horária. Tente novamente.');
  return value;
}
function localParts(now,timezone){
  const opt={year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
  if(timezone)opt.timeZone=timezone;
  const part=Object.fromEntries(new Intl.DateTimeFormat('en-CA',opt).formatToParts(now).map(x=>[x.type,x.value]));
  return {date:part.year+'-'+part.month+'-'+part.day,time:part.hour+':'+part.minute,stamp:part.year+'-'+part.month+'-'+part.day+'T'+part.hour+':'+part.minute,minutes:+part.hour*60+(+part.minute)};
}
const minutes=s=>typeof s==='string'&&s.length>=5?+s.slice(-5,-3)*60+(+s.slice(-2)):null;
function age(cache,now){
  return cache&&cache.fetchedAt<=now.valueOf()?now.valueOf()-cache.fetchedAt:Infinity;
}
function weatherLabel(c){
  if(c===0)return ['Céu limpo','☀'];
  if(c===1||c===2)return ['Parcialmente nublado','⛅'];
  if(c===3)return ['Nublado','☁'];
  if(c===45||c===48)return ['Nevoeiro','≋'];
  if([51,53,55,56,57].includes(c))return ['Garoa','☂'];
  if([61,63,65,66,67,80,81,82].includes(c))return ['Chuva','☂'];
  if([71,73,75,77,85,86].includes(c))return ['Neve','❄'];
  if([95,96,99].includes(c))return ['Trovoadas','ϟ'];
  return ['Sem informação','·'];
}
export function weatherAt(section,now=new Date()){
  const s=normalizeWeather(section), cache=s.cache, clock=localParts(now,s.location?.timezone||cache?.timezone||'');
  const today=cache?.daily.find(d=>d.date===clock.date)||null;
  const stale=age(cache,now)>TTL;
  const hour=clock.stamp.slice(0,13)+':00';
  const h=cache?.hourly.find(x=>x.time===hour)||null;
  // Current model samples may be from the previous hour. Do not report old values as now.
  let reading=null;
  if(!stale){
    const c=cache?.current;
    if(c&&c.time.slice(0,10)===clock.date&&Math.abs(minutes(c.time)-clock.minutes)<=30&&c.time<=clock.stamp&&c.temperature!==null)reading={...c,source:'current'};
    else if(h&&h.temperature!==null)reading={...h,source:'hourly'};
  }
  const rise=minutes(today?.sunrise),set=minutes(today?.sunset);
  const hasSun=Number.isFinite(rise)&&Number.isFinite(set)&&set>rise;
  const isDay=hasSun?clock.minutes>=rise&&clock.minutes<set:(reading?.isDay!==null&&reading?.isDay!==undefined?reading.isDay===1:clock.minutes>=360&&clock.minutes<1080);
  let phase=isDay?'day':'night';
  // Fallback is visual only, never presented as real solar-event data.
  const a=hasSun?rise:360,b=hasSun?set:1080;
  if(Math.abs(clock.minutes-a)<=40)phase='dawn';
  if(Math.abs(clock.minutes-b)<=40)phase='dusk';
  return {state:s,clock,today,stale,ageMs:age(cache,now),reading,phase,condition:weatherLabel(reading?.code),hasSun};
}
export function weatherURLs(query,selected){
  const search=new URL(SOURCES.search); search.searchParams.set('name',String(query||'').slice(0,100));search.searchParams.set('count','8');search.searchParams.set('language','pt');search.searchParams.set('format','json');
  const forecast=new URL(SOURCES.forecast);
  if(selected){
    forecast.searchParams.set('latitude',String(selected.latitude));forecast.searchParams.set('longitude',String(selected.longitude));
    forecast.searchParams.set('current','temperature_2m,apparent_temperature,weather_code,is_day');
    forecast.searchParams.set('hourly','temperature_2m,weather_code,precipitation_probability,is_day');
    forecast.searchParams.set('daily','sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code');
    forecast.searchParams.set('timezone','auto');forecast.searchParams.set('forecast_days','3');forecast.searchParams.set('temperature_unit','celsius');
  }
  return {search:search.toString(),forecast:forecast.toString()};
}
const WORLD={
  field:'<path d="M0 100 Q36 65 84 91 T171 72 Q211 47 250 94 V165 H0Z" fill="var(--hill-back)"/><path d="M0 115 Q37 78 96 114 Q151 132 192 92 Q228 86 250 105 V165 H0Z" fill="var(--hill-front)"/><path d="M0 136 Q80 118 137 137 T250 128 V165 H0Z" fill="var(--ground)"/><path d="M109 165 Q95 145 157 110 Q125 141 139 165" fill="var(--path)"/><g transform="translate(151 87)"><path d="M0 16 L25 0 L51 16 v27 H0Z" fill="var(--house)"/><path d="M-4 17 L25 -4 L56 17Z" fill="#985e63"/><rect x="20" y="27" width="10" height="16" rx="1" fill="var(--trim)"/><g fill="var(--window-light)" stroke="var(--trim)" stroke-width="1"><rect x="6" y="22" width="9" height="9"/><rect x="35" y="22" width="9" height="9"/></g><path d="M40 7 v-13 h7 v17" fill="#9c7770"/></g><g fill="var(--trees)" stroke="var(--trim)" stroke-width="1.4"><path d="M28 127 v-47"/><circle cx="28" cy="83" r="14"/><circle cx="17" cy="92" r="10"/><circle cx="37" cy="93" r="12"/><path d="M217 135 v-46"/><circle cx="217" cy="91" r="13"/><circle cx="206" cy="101" r="11"/><circle cx="227" cy="104" r="12"/></g><g fill="#efc9b9"><circle cx="12" cy="148" r="2"/><circle cx="21" cy="147" r="2"/><circle cx="49" cy="153" r="2"/><circle cx="231" cy="155" r="2"/><circle cx="240" cy="148" r="2"/></g>',
  city:'<path d="M0 95 Q31 66 76 87 Q130 54 193 86 Q224 61 250 82 V165 H0Z" fill="var(--hill-back)"/><g fill="var(--house)" stroke="var(--trim)" stroke-width="1.4"><path d="M4 84 h39 v81 H4Z"/><path d="M39 107 h40 v58H39Z"/><path d="M71 65 h35 v100 H71Z"/><path d="M102 97 h41 v68 h-41Z"/><path d="M134 76 h45 v89 h-45Z"/><path d="M177 115 h27 v50 h-27Z"/><path d="M198 91 h48 v74 h-48Z"/></g><g fill="var(--window-light)" stroke="var(--trim)" stroke-width=".9"><path d="M11 93h10v11H11z M26 93h10v11H26z M11 111h10v11H11z M26 111h10v11H26z M47 118h9v12h-9z M61 118h9v12h-9z M77 74h10v11H77z M92 74h8v11h-8z M77 91h10v11H77z M92 91h8v11h-8z M77 108h10v11H77z M112 106h9v12h-9z M125 106h9v12h-9z M142 86h12v10h-12z M159 86h12v10h-12z M142 103h12v10h-12z M159 103h12v10h-12z M207 100h13v11h-13z M227 100h11v11h-11z M207 117h13v11h-13z M227 117h11v11h-11z"/></g><g fill="var(--trees)"><circle cx="33" cy="147" r="10"/><circle cx="182" cy="149" r="9"/><circle cx="190" cy="140" r="12"/></g><path d="M0 155H250V165H0Z" fill="var(--ground)"/>',
  beach:'<path d="M0 82 Q52 68 93 81 T250 77 V165 H0Z" fill="var(--sea)"/><path class="ambient-wave" d="M0 99 Q39 89 76 101 T144 99 T221 97 T250 99 M0 117 Q34 106 66 118 T135 112 T202 116 T250 110" fill="none" stroke="var(--foam)" stroke-width="4" opacity=".7"/><path d="M0 139 Q55 111 104 131 Q147 157 250 131 V165 H0Z" fill="var(--sand)"/><path d="M25 147 Q16 109 34 74" fill="none" stroke="#96716a" stroke-width="7" stroke-linecap="round"/><g fill="var(--trees)"><path d="M34 74 Q2 77 0 91 Q11 73 34 74 Q13 56 3 68 Q16 59 34 74 Q27 46 45 51 Q36 55 34 74 Q59 55 76 74 Q52 65 34 74 Q63 76 67 96 Q53 80 34 74Z"/></g><path d="M193 154 v-39" stroke="#9a7c71" stroke-width="2"/><path d="M162 118 Q193 84 222 118Z" fill="#d59d9d"/><path d="M180 118 Q193 87 206 118Z" fill="#f6ddbd"/><path d="M158 158h44" stroke="var(--path)" stroke-width="4" stroke-linecap="round"/>',
  magic:'<path d="M0 100 Q41 68 84 89 Q157 47 250 94 V165 H0Z" fill="var(--hill-back)"/><path d="M0 138 Q75 105 130 136 Q179 113 250 131 V165 H0Z" fill="var(--ground)"/><g fill="var(--house)" stroke="var(--trim)" stroke-width="1.4"><path d="M70 128 V77 h17 v51 M89 128 V61 h23 v67 M116 128 V83 h25 v45 M142 128 V55 h24 v73 M167 128 V80 h19 v48"/><path d="M68 77l10-22 11 22 M87 61l13-26 14 26 M115 83l14-24 15 24 M140 55l14-31 14 31 M165 80l12-20 11 20" fill="#b780a0"/><rect x="99" y="82" width="7" height="13" rx="4" fill="var(--window-light)"/><rect x="149" y="73" width="11" height="16" rx="5" fill="var(--window-light)"/><path d="M120 128v-16q8-18 16 0v16" fill="var(--window-light)"/></g><path d="M124 165q45-12 3-33q-12 19-34 33" fill="var(--path)"/><g fill="var(--trees)"><path d="M20 148l13-27h-7l9-19-1-10 11 25h-5l10 31Z"/><path d="M208 148l13-27h-7l9-19-1-10 11 25h-5l10 31Z"/></g><g fill="#f5c9e6"><circle cx="18" cy="145" r="2"/><circle cx="54" cy="154" r="3"/><circle cx="198" cy="147" r="2"/></g>'
};
const stars='<g class="ambient-stars" fill="#fff1d1" opacity=".84"><circle cx="16" cy="22" r="1"/><circle cx="57" cy="16" r="1.4"/><circle cx="98" cy="24" r="1"/><circle cx="139" cy="12" r="1.1"/><circle cx="183" cy="21" r="1.7"/><circle cx="234" cy="18" r="1"/><path d="M106 42v10m-5-5h10M220 42v8m-4-4h8" stroke="#fff1d1" stroke-width="1.4" stroke-linecap="round"/></g>';
function outdoorMotion(theme,dark,cloudy,wet,snow){
  // Clip these decorative details to the actual scenery; not a live observation.
  const parts=[];
  if(!dark&&!wet&&!snow)parts.push('<g class="outdoor-drift outdoor-clouds" fill="#fff8eb" opacity="'+(cloudy?'.37':'.28')+'"><g class="outdoor-drift outdoor-cloud-near"><ellipse cx="5" cy="32" rx="27" ry="5"/><ellipse cx="21" cy="29" rx="18" ry="6"/></g><g class="outdoor-drift outdoor-cloud-far"><ellipse cx="174" cy="26" rx="23" ry="4.5"/><ellipse cx="192" cy="24" rx="15" ry="5"/></g></g>');
  if(['beach','forest','magic','winter'].includes(theme)&&!wet&&!snow){
    const shimmer={beach:'M83 83q10-2 22 0m2 8q16-1 34 0m-45 7q12-1 22 0m22-17q11-1 24 0 M28 74q12-1 20 0 M190 82q12-1 25 0',forest:'M103 90q13-1 27 0 M117 96q12-1 24 0 M92 105q12-1 24 0 M100 145q6-1 12 0 M72 154q7-1 15 0',magic:'M177 123q7-1 15 0 M170 138q9-1 17 0 M158 150q7-1 14 0',winter:'M95 112q9-1 20 0 M110 123q9-1 20 0 M147 142q10-1 20 0'}[theme];
    parts.push('<g class="outdoor-drift outdoor-ripples" fill="none" stroke="#ecf5f4" stroke-width="1.05" stroke-linecap="round" opacity=".39">'+shimmer.split(' M').map((d,i)=>'<path class="outdoor-drift outdoor-ripple-line" d="'+(i?'M':'')+d+'"/>').join('')+'</g>');
  }
  if(!dark&&!wet&&!snow&&!cloudy&&['city','field','forest','garden','beach','magic'].includes(theme))parts.push('<g class="outdoor-drift outdoor-birds" fill="none" stroke="#534d48" stroke-width="1.2" stroke-linecap="round" opacity=".69"><path class="outdoor-drift outdoor-bird-wing" d="M45 31q3-4 6 1q4-4 7-1"/><path class="outdoor-drift outdoor-bird-wing" d="M63 38q3-3 5 1q3-3 6-1"/><path class="outdoor-drift outdoor-bird-wing" d="M74 29q3-3 5 1q3-3 6-1"/></g>');
  if(['garden','field','forest','magic'].includes(theme)&&!dark&&!wet&&!snow)parts.push('<g class="outdoor-drift outdoor-petals'+(theme==='garden'?'':' outdoor-leaves')+'" fill="'+(theme==='garden'?'#f3bfcc':theme==='magic'?'#e8c9a5':'#b8c394')+'" opacity=".8"><g class="outdoor-drift outdoor-leaf-flutter"><ellipse cx="25" cy="89" rx="2.4" ry="1.35" transform="rotate(32 25 89)"/></g><g class="outdoor-drift outdoor-leaf-flutter"><ellipse cx="46" cy="131" rx="2.1" ry="1.1" transform="rotate(-32 46 131)"/></g><g class="outdoor-drift outdoor-leaf-flutter"><ellipse cx="224" cy="115" rx="2" ry="1.1"/></g><g class="outdoor-drift outdoor-leaf-flutter"><ellipse cx="198" cy="142" rx="2.3" ry="1.1"/></g></g>');
  if(theme==='winter'&&!wet&&!snow)parts.push('<g class="outdoor-drift outdoor-flurries" fill="#fff8f0" opacity=".78"><circle cx="17" cy="42" r="1.5"/><circle cx="55" cy="70" r="1.2"/><circle cx="90" cy="28" r="1.05"/><circle cx="127" cy="88" r="1.45"/><circle cx="165" cy="46" r="1.2"/><circle cx="214" cy="68" r="1.55"/><circle cx="231" cy="31" r="1.25"/><circle cx="34" cy="114" r="1.25"/><circle cx="178" cy="127" r="1.25"/></g>');
  if((dark||theme==='magic')&&!wet&&!snow&&['forest','garden','magic'].includes(theme))parts.push('<g class="outdoor-drift outdoor-fireflies" fill="#f8db91" opacity=".76"><circle cx="34" cy="133" r="1.5"/><circle cx="66" cy="113" r="1.7"/><circle cx="174" cy="123" r="1.4"/><circle cx="216" cy="143" r="1.75"/><circle cx="133" cy="105" r="1.1"/></g>');
  if(theme==='city'&&dark&&!wet&&!snow)parts.push('<g class="outdoor-drift outdoor-citylight" fill="#f5d6a2" opacity=".38"><circle cx="28" cy="125" r="1.8"/><circle cx="96" cy="106" r="1.3"/><circle cx="160" cy="116" r="1.5"/><circle cx="223" cy="100" r="1.4"/></g>');
  return parts.join('');
}
function svgLandscape(theme,phase,c,{customView=null,motion=true}={}){
  // Local photographs are optional. The original detailed vector vista remains behind them.
  customView=theme==='custom'?normalizeCustomWindow(customView):null;
  theme=customView?'custom':Object.hasOwn(PALETTES,theme)?theme:'field';
  const ambient=!customView||customView.ambient;
  if(!ambient){phase='day';c=null;}
  const dark=phase==='night';
  const cloudy=[2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99].includes(c);
  const wet=[51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99].includes(c);
  const snow=[71,73,75,77,85,86].includes(c);
  let sky=(dark?stars+'<path d="M184 13a18 18 0 1 0 22 24a18 18 0 0 1-22-24Z" fill="#fff0d6"/>':'<circle cx="'+(phase==='dawn'?45:phase==='dusk'?210:188)+'" cy="'+(phase==='dawn'||phase==='dusk'?59:29)+'" r="15" fill="#fce2ac" opacity=".93"/>');
  if(cloudy)sky+='<g class="ambient-clouds" fill="var(--clouds)" opacity=".9"><path d="M8 51 q2-11 12-10q2-13 15-13q11 0 15 11q14-2 17 12Z M125 37q2-10 11-10q2-13 16-13q10 0 14 11q14-1 15 12Z M185 65q4-11 11-10q0-14 14-14q9 0 15 11q16 0 16 13Z"/></g>';
  const drops=Array.from({length:21},(_,i)=>{
    const x=(i*37+11)%248,y=25+(i*29)%105;
    return wet?'<path d="M'+x+' '+y+'l-2 7" stroke-linecap="round"/>':'<circle cx="'+x+'" cy="'+y+'" r="1.55"/>';
  }).join('');
  const overlay=wet||snow?'<g class="weather-particles '+(wet?'ambient-rain':'ambient-snow')+'" stroke="'+(wet?'#d5e6f0':'none')+'" stroke-width="1.6" fill="#fff5e5" opacity=".72">'+drops+'</g>':'';
  const align=customView?WINDOW_ALIGN[customView.align]+' '+(customView.fit==='contain'?'meet':'slice'):'xMidYMid slice';
  const image=(src,klass)=>'<image class="'+klass+'" href="'+esc(src)+'" x="0" y="0" width="250" height="165" preserveAspectRatio="'+align+'"/>';
  const daySrc=customView?customView.day.src:'./assets/room-view-'+theme+'.webp';
  const nightSrc=customView?customView.night?.src:'./assets/room-view-'+theme+'-night.webp';
  const photos=(customView&&customView.fit==='contain'?'<rect width="250" height="165" fill="#d5c6b3" opacity=".95"/>':'')+image(daySrc,'weather-pictorial-day')+(dark&&nightSrc?image(nightSrc,'weather-pictorial-night'):'');
  const haze=cloudy?'<rect class="weather-pictorial-haze" width="250" height="165" fill="'+(dark?'#a3abbc':'#e7eaec')+'" opacity="'+([45,48].includes(c)?'.4':wet?'.25':'.16')+'"/>':'';
  const starOverlay=dark&&!cloudy&&ambient&&motion?'<g class="weather-pictorial-stars" opacity=".55">'+stars+'</g>':'';
  // A portrait physical window must crop around the subject (the magic castle
  // is at the right edge, and the forest cabin is at the left), not the center.
  const outerAlign=customView?WINDOW_ALIGN[customView.align]+' '+(customView.fit==='contain'?'meet':'slice'):({magic:'xMaxYMid',forest:'xMinYMid',garden:'xMaxYMid'}[theme]||'xMidYMid')+' slice';
  return '<svg viewBox="0 0 250 165" preserveAspectRatio="'+outerAlign+'" aria-hidden="true" class="weather-landscape weather-pictorial'+(!ambient?' weather-pictorial-static':'')+'" data-ambient-landscape="'+theme+'" data-ambient-weather="'+(wet?([95,96,99].includes(c)?'storm':'rain'):snow?'snow':[45,48].includes(c)?'fog':cloudy?'cloud':c===null||c===undefined?'unknown':'clear')+'">'+sky+(WORLD[theme]||WORLD.field)+photos+(ambient&&motion?haze+starOverlay+overlay+outdoorMotion(theme,dark,cloudy,wet,snow):'')+'</svg>';
}
const attr='<a class="weather-source" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Previsão: Open-Meteo</a>';
const tempText=v=>v===null||v===undefined?'—':Math.round(v)+'°C';
const solarTime=v=>v?v.slice(11,16):'—';
function windowInner(at,{compact=false,link=true}={}){
  const {state:s,clock,reading,phase,condition,stale}=at;
  const label=reading?(reading.source==='current'?'Agora (modelo)':'Previsão '+reading.time.slice(11,16)):'';
  const badge=reading?'<span class="weather-window-reading"><strong>'+tempText(reading.temperature)+'</strong><small>'+esc(condition[0])+' · '+label+'</small></span>':'<span class="weather-window-reading"><small>'+(!s.location?'Escolher cidade':stale?'Previsão não atualizada':'Sem previsão atual')+'</small></span>';
  const city=esc(s.location?.source==='approximate'?'Perto de você':s.location?.name||'Sua janela');
  const frame='<span class="weather-window-frame phase-'+phase+'">'+svgLandscape(s.landscape,phase,reading?.code,{customView:s.customView})+'<i class="weather-window-muntin"></i></span>'+ (compact?'':'<span class="weather-window-caption"><span><strong>'+city+'</strong><small data-weather-clock>'+clock.time+'</small></span>'+badge+'</span>');
  return (link?'<button type="button" class="weather-window-button" data-action="open-life" data-life-tab="weather" aria-label="Abrir previsão e personalizar janela">'+frame+'</button>':'<div class="weather-window-button weather-window-preview">'+frame+'</div>')+(reading&&!compact?'<small>'+attr+'</small>':'');
}
export function renderWindowWeather(section,options={}){
  const now=options.now instanceof Date?options.now:new Date(),at=weatherAt(section,now);
  return '<div class="weather-window'+(options.compact?' compact':'')+'" data-weather-window data-weather-compact="'+(options.compact?'1':'0')+'" data-weather-link="'+(options.link===false?'0':'1')+'">'+windowInner(at,options)+'</div>';
}
const cityLabel=l=>[l.name,l.region,l.country].filter(Boolean).join(', ');
function forecastRows(at){
  const cache=at.state.cache;if(!cache)return '<p class="weather-empty">Escolha uma cidade e atualize a previsão para ver os horários.</p>';
  let list=cache.hourly.filter(h=>h.time.slice(0,10)===at.clock.date), dayLabel='Hoje';
  if(!list.length){const first=cache.hourly[0]?.time.slice(0,10);list=cache.hourly.filter(h=>h.time.slice(0,10)===first);dayLabel='Último dia disponível: '+(first||'—');}
  return '<h3>'+esc(dayLabel)+' · hora a hora</h3><div class="weather-hours" tabindex="0" aria-label="Previsão horária">'+list.map(h=>{
    const [name,symbol]=weatherLabel(h.code);
    return '<article class="weather-hour'+(h.time.slice(0,13)===at.clock.stamp.slice(0,13)?' is-now':'')+'"><time>'+h.time.slice(11,16)+'</time><span aria-hidden="true">'+symbol+'</span><strong>'+tempText(h.temperature)+'</strong><small>'+name+'</small><small>Chuva '+(h.probability===null?'—':Math.round(h.probability)+'%')+'</small></article>';
  }).join('')+'</div>';
}
function cacheLabel(at){
  if(!at.state.cache)return 'Nenhuma previsão salva. A decoração continua disponível offline.';
  const when=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(at.state.cache.fetchedAt));
  return (at.stale?'Última previsão salva (desatualizada). ':'Previsão salva. ')+'Atualizada em '+when+' no horário do aparelho.';
}
function customViewControls(s){
  const v=s.customView,thumb=v?'<span class="weather-scene-thumb phase-day">'+svgLandscape('custom','day',null,{customView:v,motion:false})+'</span>':'';
  const upload=(which,title,description)=>'<label class="weather-photo-upload"><span class="weather-photo-upload-icon" aria-hidden="true">＋</span><span><strong>'+title+'</strong><small>'+description+'</small></span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-weather-upload="'+which+'" aria-label="'+title+'"></label>';
  const option=(key,label,current)=>'<option value="'+key+'"'+(key===current?' selected':'')+'>'+label+'</option>';
  return '<div class="weather-custom"><div class="weather-custom-head"><div><span class="weather-kicker">MEU CANTINHO</span><h4>Crie sua própria vista</h4><p>Escolha uma foto do aparelho. Ela fica salva só aqui e nunca é enviada à previsão. GIFs são importados como foto, sem reproduzir o arquivo animado; a janela tem movimento próprio.</p></div>'+(v?'<div class="weather-custom-preview">'+thumb+'</div>':'')+'</div><div class="weather-custom-files">'+upload('day',v?'Trocar foto principal':'Enviar minha paisagem','PNG, JPG, WebP ou GIF como foto · compactada aqui')+(v?upload('night',v.night?'Trocar foto noturna':'Adicionar foto noturna','Opcional · muda automaticamente ao anoitecer'):'')+'</div>'+
    (v?'<div class="weather-custom-edit"><div class="weather-custom-selects"><label>Enquadramento<select data-weather-custom="fit">'+option('cover','Preencher janela',v.fit)+option('contain','Mostrar foto inteira',v.fit)+'</select></label><label>Alinhar foto<select data-weather-custom="align">'+option('center','Centro',v.align)+option('top','Topo',v.align)+option('bottom','Base',v.align)+option('left','Esquerda',v.align)+option('right','Direita',v.align)+'</select></label></div><label class="weather-opt"><input type="checkbox" data-weather-custom="ambient" '+(v.ambient?'checked':'')+'> Acompanhar luz e clima (efeitos decorativos)</label><div class="weather-action-row">'+(v.night?'<button type="button" data-weather-action="remove-night">Remover foto noturna</button>':'')+'<button type="button" data-weather-action="remove-custom">Remover minha vista</button></div></div>':'')+
    '<p class="weather-custom-status" data-weather-custom-status role="status" aria-live="polite"></p></div>';
}
function weatherOverviewInner(at){
  const s=at.state,sunrise=at.today?.sunrise,sunset=at.today?.sunset;
  return '<span class="weather-kicker">'+(s.location?'PREVISÃO PARA':'SEU LOCAL')+'</span><h3>'+esc(s.location?cityLabel(s.location):'Escolha uma cidade')+'</h3><p class="weather-cache'+(at.stale?' stale':'')+'">'+esc(cacheLabel(at))+'</p><div class="weather-sun-grid"><div><span aria-hidden="true">↗</span><small>Nascer do sol</small><strong>'+solarTime(sunrise)+'</strong></div><div><span aria-hidden="true">↘</span><small>Pôr do sol</small><strong>'+solarTime(sunset)+'</strong></div></div><small>'+(s.location?'Horários locais da região selecionada.':'Sem cidade, a luz utiliza o relógio do aparelho.')+'</small>'+(at.today?'<p>Mín. '+tempText(at.today.min)+' · Máx. '+tempText(at.today.max)+'</p>':'');
}
export function renderWeather(section,view={}){
  const at=weatherAt(section,view.now instanceof Date?view.now:new Date()),s=at.state;
  return '<section class="life-weather" data-weather-panel><div class="weather-intro"><span class="weather-kicker">UM CANTINHO COM VISTA</span><h2>Minha janela</h2><p>Escolha sua vista; a luz acompanha o relógio. A paisagem e suas animações são decorativas, e a previsão é opcional.</p></div><div class="weather-hero">'+renderWindowWeather(s,{link:false,now:view.now})+'<div class="weather-overview">'+weatherOverviewInner(at)+'</div></div><section class="weather-controls"><h3>Escolha sua paisagem</h3><div class="weather-scenes">'+Object.entries(PALETTES).map(([value,name])=>'<button type="button" data-weather-action="landscape" data-value="'+value+'" aria-pressed="'+(s.landscape===value)+'"><span class="weather-scene-thumb phase-day">'+svgLandscape(value,'day',null,{motion:false})+'</span><strong>'+name+'</strong></button>').join('')+(s.customView?'<button type="button" data-weather-action="landscape" data-value="custom" aria-pressed="'+(s.landscape==='custom')+'"><span class="weather-scene-thumb phase-day">'+svgLandscape('custom','day',null,{customView:s.customView,motion:false})+'</span><strong>Minha vista</strong></button>':'')+'</div>'+customViewControls(s)+'</section><section class="weather-controls"><h3>Clima da sua região</h3><p>Você pode buscar uma cidade ou permitir a localização neste aparelho. A localização é solicitada somente ao clicar abaixo. Antes de salvar e enviar ao Open-Meteo, reduzimos sua precisão a cerca de 11 km em latitude (0,1°); a coordenada exata não é armazenada nem enviada. A posição não é rastreada. Ao escolher um local, a previsão é atualizada de hora em hora enquanto o app estiver visível; você pode desligar a atualização ou remover o local.</p><div class="weather-action-row"><button type="button" data-weather-action="locate">'+(s.location?.source==='approximate'?'Atualizar minha localização aproximada':'Usar minha localização aproximada')+'</button><small>Requer permissão do navegador. Sem permissão, use a busca manual.</small></div><form id="weather-search" data-weather-form="search"><label for="weather-place">Cidade</label><div class="weather-search-row"><input id="weather-place" name="query" required minlength="2" maxlength="100" placeholder="Ex.: Campinas, SP"><button type="submit">Buscar</button></div></form><div data-weather-results></div><div class="weather-action-row"><button type="button" data-weather-action="refresh" '+(!s.location?'disabled':'')+'>Atualizar previsão</button>'+(s.location?'<button type="button" data-weather-action="clear">Remover local e previsão</button>':'')+'</div><label class="weather-opt"><input type="checkbox" data-weather-option="autoRefresh" '+(s.autoRefresh?'checked':'')+' '+(!s.location?'disabled':'')+'> Atualizar previsão automaticamente a cada hora enquanto o app estiver visível</label><p data-weather-status role="status" aria-live="polite"></p></section><section class="weather-controls weather-forecast" data-weather-forecast>'+forecastRows(at)+'</section><footer class="weather-foot">'+attr+' · <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">Cidades: GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · <a href="https://open-meteo.com/en/terms" target="_blank" rel="noopener noreferrer">Termos</a><p>Dados de modelos meteorológicos, traduzidos e arredondados. Previsão é estimativa, não observação direta. A conexão é opcional; o protótipo usa o serviço público não comercial.</p></footer></section>';
}
async function jsonRequest(url,signal){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  const cancel=()=>controller.abort();
  if(signal){if(signal.aborted)controller.abort();else signal.addEventListener('abort',cancel,{once:true});}
  try{
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
    if(!response.ok)throw Error('Serviço indisponível.');
    const data=await response.json();if(data?.error)throw Error('Dados indisponíveis.');
    return data;
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
export function paintLocalCalendar(root,now=new Date()){
  // Device-local calendar is independent from the weather region and never needs GPS.
  const dateKey=localParts(now,'').date;
  const full=new Intl.DateTimeFormat('pt-BR',{dateStyle:'full'}).format(now);
  for(const el of root.querySelectorAll?.('[data-local-date]')||[]){
    const label=el.dataset.localDate==='uppercase'?full.toLocaleUpperCase('pt-BR'):full;
    if(el.textContent!==label)el.textContent=label;
  }
  const panel=root.querySelector?.('.calendar-panel-date');
  if(!panel||panel.dataset.localDay===dateKey)return !!panel;
  panel.dataset.localDay=dateKey;
  const month=panel.querySelector('span'),dayNode=panel.querySelector('strong'),dateNode=panel.querySelector('small');
  if(month)month.textContent=new Intl.DateTimeFormat('pt-BR',{month:'long'}).format(now);
  if(dayNode)dayNode.textContent=String(now.getDate());
  if(dateNode)dateNode.textContent=full;
  const days=root.querySelector?.('.calendar-days');
  if(days&&!days.querySelector?.('button,a,input,[role=button]')){
    const start=new Date(now.getFullYear(),now.getMonth(),1).getDay(),length=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    days.innerHTML=Array.from({length:Math.ceil((start+length)/7)*7},(_,i)=>{const n=i-start+1;return n>0&&n<=length?'<span class="'+(n===now.getDate()?'today':'')+'">'+n+'</span>':'<i></i>';}).join('');
  }
  return true;
}
// Synchronize the ambient illumination and wall clock without replacing the room or moving any object.
export function paintRoomTime(root,phase,now=new Date()){
  const stage=root.querySelector?.('[data-room-phase]');
  if(!stage)return false;
  if(['day','dawn','dusk','night'].includes(phase))stage.dataset.roomPhase=phase;
  const min=now.getMinutes(),hour=now.getHours()%12+min/60;
  const hands=selector=>stage.querySelectorAll?.(selector)||[stage.querySelector?.(selector)].filter(Boolean);
  for(const hand of hands('[data-room-clock-hour]'))hand.setAttribute('transform','rotate('+hour*30+' 80 80)');
  for(const hand of hands('[data-room-clock-minute]'))hand.setAttribute('transform','rotate('+min*6+' 80 80)');
  paintFixtureTime(stage,now);
  return true;
}
export function attachWeather(app,{getState,updateLife,render,showToast}){
  if(!app?.addEventListener||typeof updateLife!=='function')return ()=>{};
  const weather=()=>normalizeWeather(getState()?.life?.weather);
  let results=[],searchAbort=null,forecastAbort=null,lastAttempt=0,forecastId=0,geoId=0,uploadId=0;
  const panel=()=>app.querySelector?.('[data-weather-panel]');
  function status(message){const el=panel()?.querySelector('[data-weather-status]');if(el)el.textContent=message;}
  const say=message=>{status(message);showToast?.(message);};
  function customStatus(message){const el=panel()?.querySelector('[data-weather-custom-status]');if(el)el.textContent=message;}
  const customSay=message=>{customStatus(message);showToast?.(message);};
  const save=(next,quiet=false)=>{const value=updateLife('weather',normalizeWeather(next),{quiet});if(value===false)throw Error('Não foi possível salvar a janela.');};
  const compactRenderKeys=new WeakMap();
  function paintWindows(){
    const s=weather(),now=new Date(),at=weatherAt(s,now);
    paintRoomTime(app,at.phase,now);
    syncAmbientRoom(app.querySelector?.('[data-room-phase]'),at);
    for(const el of app.querySelectorAll?.('[data-weather-window]')||[]){
      // Only change the inner content; parent scene's position and selection remain intact.
      if(el.contains?.(document.activeElement))continue;
      const compact=el.dataset.weatherCompact==='1';
      const key=compact?JSON.stringify([at.phase,at.reading?.code,s.landscape,s.landscape==='custom'?s.customView:null]):null;
      if(compact&&compactRenderKeys.get(el)===key)continue;
      el.innerHTML=windowInner(at,{compact,link:el.dataset.weatherLink!=='0'});
      if(compact)compactRenderKeys.set(el,key);
    }
    const forecast=panel()?.querySelector('[data-weather-forecast]');
    if(panel()&&!panel().contains(document.activeElement)){
      const overview=panel().querySelector('.weather-overview');
      if(overview)overview.innerHTML=weatherOverviewInner(at);
    }
    if(forecast&&!forecast.contains(document.activeElement))forecast.innerHTML=forecastRows(at);
  }
  async function refresh(manual=false){
    const s=weather(),l=s.location;if(!l)return;
    if(forecastAbort&&!manual)return;
    forecastAbort?.abort();const request=new AbortController(),id=++forecastId;forecastAbort=request;lastAttempt=Date.now();
    if(manual)status('Consultando a previsão…');
    try{
      const response=await jsonRequest(weatherURLs('',l).forecast,request.signal),latest=weather();
      if(id!==forecastId||!latest.location||key(latest.location)!==key(l))return;
      const cache=normalizeForecast(response,l);
      save({...latest,cache},!manual);
      paintWindows();if(manual)say('Previsão atualizada.');
    }catch(e){if(!request.signal.aborted&&id===forecastId&&manual)say('Não consegui atualizar agora. A última previsão salva foi preservada.');}
    finally{if(id===forecastId)forecastAbort=null;}
  }
  async function chooseGeolocation(){
    const attempt=++geoId;status('Aguardando sua permissão de localização…');
    try{
      const l=await locateWeather(typeof navigator!=='undefined'?navigator.geolocation:null);
      if(attempt!==geoId)return;
      const latest=weather(),same=key(latest.location)===key(l);
      forecastAbort?.abort();forecastAbort=null;forecastId++;
      save({...latest,location:l,cache:same?latest.cache:null,autoRefresh:true});results=[];refresh(true);
    }catch(err){if(attempt===geoId)say(err.message||'Localização não disponível. Use a busca manual.');}
  }
  async function onSubmit(e){
    const form=e.target?.closest?.('[data-weather-form="search"]');if(!form)return;e.preventDefault();
    geoId++;const query=text(new FormData(form).get('query'),100);if(query.length<2){status('Digite ao menos duas letras.');return;}
    searchAbort?.abort();const req=new AbortController();searchAbort=req;results=[];
    const list=panel()?.querySelector('[data-weather-results]');if(list)list.innerHTML='';
    status('Buscando cidades…');
    try{
      const response=await jsonRequest(weatherURLs(query).search,req.signal);if(searchAbort!==req||!panel())return;
      results=normalizeWeatherResults(response);const node=panel().querySelector('[data-weather-results]');
      node.innerHTML=results.length?'<div role="group" class="weather-results" aria-label="Cidades encontradas">'+results.map((l,i)=>'<button type="button" data-weather-action="choose" data-value="'+i+'">'+esc(cityLabel(l))+'</button>').join('')+'</div>':'<p class="weather-empty">Nenhuma cidade encontrada. Tente outra grafia.</p>';
      status(results.length?'Selecione uma cidade.':'Nenhum resultado.');
    }catch{if(!req.signal.aborted&&searchAbort===req)status('Busca indisponível. Tente novamente quando estiver conectado.');}
  }
  function onClick(e){
    const button=e.target?.closest?.('[data-weather-action]');if(!button||button.disabled)return;e.preventDefault();
    const action=button.dataset.weatherAction,s=weather();
    try{
      if(action==='landscape'&&(Object.hasOwn(PALETTES,button.dataset.value)||(button.dataset.value==='custom'&&s.customView))){save({...s,landscape:button.dataset.value});paintWindows();}
      if(action==='remove-night'&&s.customView){uploadId++;save({...s,customView:{...s.customView,night:null}});paintWindows();customSay('Foto noturna removida.');}
      if(action==='remove-custom'&&s.customView){uploadId++;save({...s,landscape:s.landscape==='custom'?'field':s.landscape,customView:null});paintWindows();customSay('Sua vista foi removida.');}
      if(action==='choose'){
        const l=results[Number(button.dataset.value)];if(!l)return;geoId++;
        if(s.location&&key(s.location)===key(l)){refresh(true);return;}
        forecastAbort?.abort();forecastAbort=null;forecastId++;
        save({...s,location:l,cache:null,autoRefresh:true});results=[];refresh(true);
      }
      if(action==='refresh')refresh(true);
      if(action==='locate')chooseGeolocation();
      if(action==='clear'){
        geoId++;forecastAbort?.abort();forecastAbort=null;forecastId++;
        save({...s,location:null,cache:null,autoRefresh:false});paintWindows();say('Local e previsão removidos.');
      }
    }catch{say('Não foi possível salvar a alteração.');}
  }
  async function onChange(e){
    const input=e.target,upload=input?.dataset.weatherUpload;
    if(['day','night'].includes(upload)){
      const file=input.files?.[0];if(!file)return;
      const id=++uploadId;customStatus('Preparando sua foto neste aparelho…');
      try{
        const img=await prepareWindowImage(file);if(id!==uploadId)return;
        const s=weather(),current=s.customView;
        if(upload==='night'&&!current)return;
        const customView={...current,[upload]:img};
        save({...s,landscape:'custom',customView});paintWindows();customSay(file.type==='image/gif'?'GIF salvo como foto; os efeitos da janela continuam animados.':'Sua vista foi salva!');
      }catch(err){if(id===uploadId){customSay(err.message||'Não foi possível salvar a foto.');if(input.isConnected)input.value='';}}
      return;
    }
    const key=input?.dataset.weatherCustom;
    if(['fit','align','ambient'].includes(key)){
      const s=weather();if(!s.customView)return;
      try{save({...s,customView:{...s.customView,[key]:key==='ambient'?input.checked:input.value}});paintWindows();}
      catch(err){if(input.isConnected){if(key==='ambient')input.checked=s.customView.ambient;else input.value=s.customView[key];}customSay(err.message||'Não foi possível salvar o enquadramento.');}
      return;
    }
    if(input?.dataset.weatherOption!=='autoRefresh')return;
    try{const s=weather();save({...s,autoRefresh:e.target.checked});if(e.target.checked&&s.location&&age(s.cache,new Date())>=REFRESH)refresh(false);}
    catch{say('Não foi possível salvar a preferência.');}
  }
  function tick(){
    if(typeof document==='undefined'||document.hidden)return;
    paintLocalCalendar(app,new Date());
    // Do not steal focus or reset edit forms. Only refresh the scene when no modal is active.
    if(document.querySelector?.('.modal-backdrop')||document.activeElement?.matches?.('input,textarea,select,[contenteditable=true]'))return;
    paintWindows();
    const s=weather();
    if(s.autoRefresh&&s.location&&age(s.cache,new Date())>=REFRESH&&Date.now()-lastAttempt>=15*60*1000)refresh(false);
  }
  app.addEventListener('submit',onSubmit);app.addEventListener('click',onClick);app.addEventListener('change',onChange);
  const timer=typeof document!=='undefined'?setInterval(tick,60*1000):null;
  if(typeof window!=='undefined')window.addEventListener('focus',tick);
  if(typeof document!=='undefined')document.addEventListener('visibilitychange',tick);
  return ()=>{geoId++;uploadId++;if(timer)clearInterval(timer);if(typeof document!=='undefined')document.removeEventListener('visibilitychange',tick);forecastAbort?.abort();searchAbort?.abort();app.removeEventListener?.('submit',onSubmit);app.removeEventListener?.('click',onClick);app.removeEventListener?.('change',onChange);if(typeof window!=='undefined')window.removeEventListener('focus',tick);};
}
