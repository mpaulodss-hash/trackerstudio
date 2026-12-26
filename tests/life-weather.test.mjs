import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeWeather,normalizeWeatherResults,normalizeForecast,weatherAt,weatherURLs,renderWindowWeather,renderWeather,paintRoomTime,approximateWeatherLocation,locateWeather,paintLocalCalendar} from '../src/features/life-weather.js';
const location={id:1,name:'Campinas',region:'São Paulo',country:'Brasil',latitude:-22.9,longitude:-47.1,timezone:'America/Sao_Paulo'};
const fetched=new Date('2026-12-26T15:10:00Z');
const response={
 timezone:'America/Sao_Paulo',
 current:{time:'2026-12-26T12:00',temperature_2m:27.4,apparent_temperature:29,weather_code:2,is_day:1},
 hourly:{time:['2026-12-26T00:00','2026-12-26T12:00','2026-12-26T13:00'],temperature_2m:[19.4,27.6,28.1],weather_code:[0,2,61],precipitation_probability:[10,20,80],is_day:[0,1,1]},
 daily:{time:['2026-12-26'],sunrise:['2026-12-26T05:22'],sunset:['2026-12-26T18:58'],temperature_2m_min:[18.5],temperature_2m_max:[29.5],weather_code:[61]}
};
const section=normalizeWeather({location,landscape:'beach',autoRefresh:true,cache:normalizeForecast(response,location,fetched)});
test('weather is empty, decorative and network-opt-in by default',()=>{
  const n=normalizeWeather();assert.equal(n.location,null);assert.equal(n.cache,null);assert.equal(n.autoRefresh,false);
  const html=renderWindowWeather(n,{now:fetched});assert.match(html,/data-life-tab="weather"/);assert.match(html,/Escolher cidade/);assert.doesNotMatch(html,/\d+°C/);
  assert.match(renderWeather(n,{now:fetched}),/Nenhuma previsão salva/);
});
test('geocoding validates and deduplicates coordinates',()=>{
  const result=normalizeWeatherResults({results:[{...location,admin1:'São Paulo'},location,{...location,latitude:900},{name:'x',longitude:1}]});
  assert.equal(result.length,1);assert.equal(result[0].name,'Campinas');assert.equal(result[0].timezone,'America/Sao_Paulo');
});
test('forecast data use location clock and source time, not UTC or stale fake current data',()=>{
  const at=weatherAt(section,fetched);
  assert.equal(at.clock.time,'12:10');assert.equal(at.reading.source,'current');assert.equal(at.reading.temperature,27.4);assert.equal(at.phase,'day');assert.equal(at.today.sunrise,'2026-12-26T05:22');
  const later=weatherAt(section,new Date('2026-12-26T16:05:00Z'));
  assert.equal(later.reading.source,'hourly');assert.equal(later.reading.temperature,28.1);assert.equal(later.condition[0],'Chuva');
  const stale=weatherAt(section,new Date('2026-12-27T03:10:00Z'));
  assert.equal(stale.stale,true);assert.equal(stale.reading,null);assert.equal(stale.phase,'night');
});
test('window uses sunrise and sunset times; stale forecast never presented as current',()=>{
  const sun=weatherAt(section,new Date('2026-12-26T21:45:00Z'));
  assert.equal(sun.phase,'dusk');
  const html=renderWindowWeather(section,{now:new Date('2026-12-27T03:10:00Z')});
  assert.match(html,/Previsão não atualizada/);assert.doesNotMatch(html,/\d+°C/);assert.match(html,/phase-night/);
});
test('invalid dates and location-mismatched caches are rejected safely',()=>{
  const mismatched=normalizeWeather({...section,location:{...location,latitude:0}});
  assert.equal(mismatched.cache,null);
  assert.equal(normalizeWeather({landscape:'constructor',location:{...location,latitude:'22'}}).landscape,'field');
  assert.throws(()=>normalizeForecast({timezone:'UTC',hourly:{time:['2026-02-31T01:00']}},location,fetched));
  const restored=normalizeWeather(JSON.parse(JSON.stringify(section)));
  assert.deepEqual(restored,section);
});
test('forecast API URLs are encoded and specify Portuguese search and local timezone',()=>{
  const urls=weatherURLs('São Paulo, Brasil',location);
  const q=new URL(urls.search),f=new URL(urls.forecast);
  assert.equal(q.hostname,'geocoding-api.open-meteo.com');assert.equal(q.searchParams.get('language'),'pt');assert.equal(q.searchParams.get('name'),'São Paulo, Brasil');
  assert.equal(f.hostname,'api.open-meteo.com');assert.equal(f.searchParams.get('timezone'),'auto');assert.match(f.searchParams.get('daily'),/sunrise,sunset/);
});
test('weather view contains local hour list, attribution and editable landscape controls',()=>{
  const html=renderWeather(section,{now:fetched});
  assert.match(html,/Nascer do sol/);assert.match(html,/05:22/);assert.match(html,/18:58/);assert.match(html,/12:00/);
  assert.match(html,/Chuva 80%/);assert.match(html,/https:\/\/open-meteo.com\//);assert.match(html,/https:\/\/creativecommons.org\/licenses\/by\/4.0\//);
  assert.match(html,/data-value="magic"/);assert.match(html,/data-weather-form="search"/);
  const evil=renderWeather({...section,location:{...location,name:'<script>alert(1)</script>'}},{now:fetched});
  assert.doesNotMatch(evil,/<script>/);assert.match(evil,/&lt;script&gt;/);
});
test('ambient phase and actual wall-clock hands update in place',()=>{
  const calls=[],hour={setAttribute:(k,v)=>calls.push(['hour',k,v])},minute={setAttribute:(k,v)=>calls.push(['minute',k,v])};
  const stage={dataset:{roomPhase:'day'},querySelector:s=>s.includes('hour')?hour:minute};
  const root={querySelector:()=>stage};
  assert.equal(paintRoomTime(root,'night',new Date(2026,11,26,22,15)),true);
  assert.equal(stage.dataset.roomPhase,'night');
  assert.deepEqual(calls,[['hour','transform','rotate(307.5 80 80)'],['minute','transform','rotate(90 80 80)']]);
  paintRoomTime(root,'invalid',new Date());assert.equal(stage.dataset.roomPhase,'night');
  assert.equal(paintRoomTime({querySelector:()=>null},'day'),false);
});

test('approximate geolocation discards exact coordinates and private metadata before storage and URL',()=>{
  const l=approximateWeatherLocation({latitude:-22.923456,longitude:-47.162345,accuracy:5,altitude:777});
  assert.equal(l.latitude,-22.9);assert.equal(l.longitude,-47.2);assert.equal(l.source,'approximate');
  assert.doesNotMatch(JSON.stringify(l),/923456|162345|accuracy|altitude/);
  const restored=normalizeWeather({location:{...l,latitude:-22.923456,longitude:-47.162345,name:'Address',timezone:'America/Sao_Paulo'}});
  assert.deepEqual(restored.location,l);
  assert.equal(new URL(weatherURLs('',restored.location).forecast).searchParams.get('latitude'),'-22.9');
  assert.equal(approximateWeatherLocation({latitude:150,longitude:1}),null);
});
test('browser permission request is single shot, coarse and rejects denied permission',async()=>{
  let requested=0,options;
  const l=await locateWeather({getCurrentPosition(ok,error,opts){requested++;options=opts;ok({coords:{latitude:10.1234,longitude:-40.1234}});}});
  assert.equal(requested,1);assert.equal(options.enableHighAccuracy,false);assert.equal(options.timeout,12000);
  assert.equal(l.latitude,10.1);assert.equal(l.longitude,-40.1);
  await assert.rejects(locateWeather({getCurrentPosition(ok,error){error({code:1});}}),/Permissão não concedida/);
  await assert.rejects(locateWeather(null),/busca manual/);
});
test('calendar follows local day without weather location and updates across midnight',()=>{
  const dateText={dataset:{localDate:'uppercase'},textContent:''};
  const month={},day={},full={},days={innerHTML:'',querySelector:()=>null};
  const panel={dataset:{},querySelector:s=>s==='span'?month:s==='strong'?day:full};
  const root={querySelectorAll:()=>[dateText],querySelector:s=>s==='.calendar-panel-date'?panel:days};
  paintLocalCalendar(root,new Date(2026,11,31,23,59));
  assert.equal(day.textContent,'31');assert.equal(month.textContent,'dezembro');assert.match(days.innerHTML,/<span class="today">31/);
  paintLocalCalendar(root,new Date(2027,0,1,0,1));
  assert.equal(day.textContent,'1');assert.equal(month.textContent,'janeiro');assert.match(days.innerHTML,/<span class="today">1/);assert.match(dateText.textContent,/JANEIRO/);
});
test('weather screen explicitly explains permission and recurring approximate forecast',()=>{
  const html=renderWeather(normalizeWeather());
  assert.match(html,/data-weather-action="locate"/);assert.match(html,/0,1°/);assert.match(html,/permissão|permissão/);assert.match(html,/cada hora/);
  assert.equal(normalizeWeather().autoRefresh,false);
});
test('pictorial vistas use local whitelisted daytime/night assets and vector fallback',()=>{
  const day=renderWindowWeather({...section,landscape:'city'},{now:fetched});
  assert.match(day,/href="\.\/assets\/room-view-city\.webp"/);
  assert.doesNotMatch(day,/room-view-city-night/);
  assert.match(day,/weather-pictorial-haze/);
  const night=renderWindowWeather({...section,landscape:'magic'},{now:new Date('2026-12-27T03:10:00Z')});
  assert.match(night,/room-view-magic\.webp/);
  assert.match(night,/room-view-magic-night\.webp/);
  const invalid=renderWindowWeather({landscape:'../evil'},{now:fetched});
  assert.match(invalid,/room-view-field\.webp/);
  assert.doesNotMatch(invalid,/evil\.webp/);
});
test('all wall-clock hands are updated when raster and vector clocks coexist',()=>{
  const calls=[],hour={setAttribute:(k,v)=>calls.push(v)},minute={setAttribute:(k,v)=>calls.push(v)};
  const stage={dataset:{roomPhase:'day'},querySelectorAll:s=>s.includes('hour')?[hour,hour]:[minute,minute]};
  paintRoomTime({querySelector:()=>stage},'day',new Date(2026,11,26,22,15));
  assert.deepEqual(calls,['rotate(307.5 80 80)','rotate(307.5 80 80)','rotate(90 80 80)','rotate(90 80 80)']);
});
test('new original landscapes use paired day and night assets, with visible specialized motion',()=>{
  const day=new Date(2026,11,26,12,0),night=new Date(2026,11,26,23,0);
  for(const name of ['forest','winter','garden']){
    const daytime=renderWindowWeather({landscape:name},{now:day}),nighttime=renderWindowWeather({landscape:name},{now:night});
    assert.match(daytime,new RegExp('room-view-'+name+'\\.webp'));
    assert.doesNotMatch(daytime,/-night\.webp/);
    assert.match(nighttime,new RegExp('room-view-'+name+'-night\\.webp'));
    assert.match(daytime,/outdoor-drift/);
  }
  assert.match(renderWindowWeather({landscape:'forest'},{now:day}),/outdoor-ripples/);
  assert.match(renderWindowWeather({landscape:'garden'},{now:day}),/outdoor-petals/);
  assert.match(renderWindowWeather({landscape:'winter'},{now:night}),/outdoor-flurries/);
  assert.match(renderWindowWeather({landscape:'forest'},{now:night}),/outdoor-fireflies/);
});

test('private vista is validated, preserves custom framing, and never renders remote URLs',async()=>{
  const {normalizeCustomWindow,weatherImageChars}=await import('../src/features/life-weather.js');
  const day={src:'data:image/webp;base64,UklGRg==',ratio:1.5},night={src:'data:image/png;base64,iVBORw0KGgo=',ratio:1.66};
  const raw={landscape:'custom',customView:{day,night,fit:'contain',align:'top'}};
  const state=normalizeWeather(raw);assert.equal(state.landscape,'custom');assert.equal(state.customView.ambient,true);
  assert.deepEqual(normalizeWeather(JSON.parse(JSON.stringify(state))),state);
  assert.equal(weatherImageChars(raw),day.src.length+night.src.length);
  const midday=renderWindowWeather(state,{now:new Date(2026,11,26,12,0)});
  assert.match(midday,/data:image\/webp;base64,UklGRg==/);assert.doesNotMatch(midday,/iVBORw0KGgo=/);assert.match(midday,/preserveAspectRatio="xMidYMin meet"/);
  const midnight=renderWindowWeather(state,{now:new Date(2026,11,26,23,0)});
  assert.match(midnight,/class="weather-pictorial-night" href="data:image\/png;base64,iVBORw0KGgo="/);
  const still=renderWindowWeather({...state,customView:{...state.customView,ambient:false}},{now:new Date(2026,11,26,23,0)});
  assert.match(still,/weather-pictorial-static/);assert.doesNotMatch(still,/iVBORw0KGgo=|outdoor-drift/);
  assert.equal(normalizeWeather({landscape:'custom',customView:{day:{src:'https://example.test/photo.jpg'}}}).landscape,'field');
  assert.equal(normalizeCustomWindow({day:{src:'data:image/svg+xml;base64,AAAA'}}),null);
  assert.match(renderWeather(state),/data-weather-upload="day".*data-weather-upload="night"/);
  assert.match(renderWeather(state),/data-weather-custom="ambient"/);
});

test('custom window images are budgeted and invalid backups are rejected atomically',async()=>{
  const {createStore}=await import('../src/core/store.js');
  const {lifeImageChars}=await import('../src/core/life-state.js');
  const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};
  const store=createStore(memory()),before=store.getState().notebooks;
  const day={src:'data:image/webp;base64,UklGRg==',ratio:1},night={src:'data:image/png;base64,iVBORw0KGgo=',ratio:1};
  store.updateLife('weather',{landscape:'custom',customView:{day,night}});
  assert.equal(lifeImageChars(store.getState().life),day.src.length+night.src.length);
  const clone=createStore(memory());clone.importJSON(store.exportJSON());
  assert.deepEqual(clone.getState().life.weather.customView,store.getState().life.weather.customView);
  assert.deepEqual(clone.getState().notebooks,before);
  assert.throws(()=>store.updateLife('weather',{landscape:'custom',customView:{day:{src:'https://example.test/bad'}}}),/imagem/i);
  assert.throws(()=>store.updateLife('weather',{landscape:'custom',customView:{day,night:{src:'data:image/webp;base64,'+'A'.repeat(300000)}}}),/imagem/i);
  const tampered=JSON.parse(store.exportJSON());tampered.life.weather.customView.day.src='data:image/svg+xml;base64,AA';
  assert.throws(()=>clone.importJSON(JSON.stringify(tampered)),/imagem|imagens/i);
  assert.equal(clone.getState().life.weather.customView.day.src,day.src);
  // Choosing a fresh thematic appearance changes only the active landscape.
  // Previously imported photographs remain available when selecting "Minha vista".
  const oldCustom=clone.getState().life.weather.customView;
  clone.applyRoomTheme({}, {landscape:'winter'});
  assert.equal(clone.getState().life.weather.landscape,'winter');
  assert.deepEqual(clone.getState().life.weather.customView,oldCustom);

});

test('outdoor motions respect app and OS reduced motion and hide while editing',async()=>{
  const {readFile}=await import('node:fs/promises');
  const css=await readFile(new URL('../src/weather-pictorial.css',import.meta.url),'utf8');
  assert.match(css,/\.app-reduced-motion \.outdoor-drift[^}]*animation:none!important/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.outdoor-drift\{animation:none!important/);
  assert.match(css,/\.scene-stage\.is-decorating \.outdoor-drift[^}]*animation-play-state:paused!important/);
  assert.match(css,/\.ambient-page-hidden \.outdoor-drift/);
});
