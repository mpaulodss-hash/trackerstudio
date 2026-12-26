import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {WEATHER_LANDSCAPES,renderWindowWeather,renderWeather,prepareWindowImage} from '../src/features/life-weather.js';
const day=new Date(2026,11,26,12),night=new Date(2026,11,26,23);
test('all seven glass views use valid local day/night WebP assets and retain a clickable no-caption scene',async()=>{
 for(const view of Object.keys(WEATHER_LANDSCAPES)){
   for(const [date,suffix] of [[day,''],[night,'-night']]){
     const glass=renderWindowWeather({landscape:view},{now:date,compact:true});
     assert.match(glass,/data-action="open-life" data-life-tab="weather"/);
     assert.match(glass,new RegExp('room-view-'+view+suffix+'\\.webp'));
     assert.doesNotMatch(glass,/weather-window-caption|Previsão: Open-Meteo/);
     const bytes=await readFile(new URL('../public/assets/room-view-'+view+suffix+'.webp',import.meta.url));
     assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
   }
 }
 assert.match(renderWindowWeather({landscape:'magic'},{now:day,compact:true}),/<svg viewBox="0 0 250 165" preserveAspectRatio="xMaxYMid slice"/);
 assert.match(renderWindowWeather({landscape:'forest'},{now:day,compact:true}),/<svg viewBox="0 0 250 165" preserveAspectRatio="xMinYMid slice"/);
 assert.match(renderWeather({landscape:'magic'},{now:day}),/Previsão: Open-Meteo/);
 assert.match(renderWeather({landscape:'magic'},{now:day}),/GIFs são importados como foto/);
 assert.match(renderWeather({landscape:'magic'},{now:day}),/accept="image\/png,image\/jpeg,image\/webp,image\/gif"/);
});
test('daytime outdoor scenes move without requiring permission or forecast, and nighttime keeps scenery-specific motion',()=>{
 for(const view of Object.keys(WEATHER_LANDSCAPES)){
  const daytime=renderWindowWeather({landscape:view},{now:day});
  assert.match(daytime,/outdoor-clouds/);
 }
 const sample=(view,date)=>renderWindowWeather({landscape:view},{now:date});
 assert.match(sample('magic',day),/outdoor-fireflies/);
 assert.match(sample('field',day),/outdoor-leaves/);
 assert.match(sample('beach',day),/outdoor-ripples/);
 assert.match(sample('winter',night),/outdoor-flurries/);
 assert.match(sample('city',night),/outdoor-citylight/);
});
test('arch foreground cannot hide live magic scenery while image fallback is loading',async()=>{
 const css=await readFile(new URL('../src/weather-pictorial.css',import.meta.url),'utf8');
 assert.match(css,/\.scene-stage\.scene-theme-layered \.layered-fixture\.prop-window:is\([^}]+?\.prop-art\{z-index:1\}/);
 assert.match(css,/\.prop-art:has\(\.room-pictorial-art\[data-raster-ready="true"\]\)\{z-index:4\}/);
 assert.match(css,/\.scene-window-live\{z-index:3\}/);
 assert.match(css,/\.app-reduced-motion \.outdoor-drift[^}]+?animation:none!important/);
 const ambient=await readFile(new URL('../src/scene-ambient.css',import.meta.url),'utf8');
 assert.match(ambient,/data-ambient-weather="unknown"[^}]+?animation:ambient-soft-light/);
});
test('GIF option is local and unsupported file types stay rejected',async()=>{
 await assert.rejects(prepareWindowImage({type:'image/svg+xml'}),/PNG, JPG, WebP ou GIF/);
 await assert.rejects(prepareWindowImage('https://example.com/photo.gif'),/PNG, JPG, WebP ou GIF/);
});
