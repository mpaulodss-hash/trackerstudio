import test from 'node:test';
import assert from 'node:assert/strict';
import {ambientWeatherKind,ambientState,ambientRoomAttributes,renderAmbientRoomLight,syncAmbientRoom,attachAmbientMotion} from '../src/scene/ambient-motion.js';

test('ambient weather uses WMO code only when current reading is available',()=>{
 assert.equal(ambientWeatherKind(0),'clear');assert.equal(ambientWeatherKind(2),'cloud');
 assert.equal(ambientWeatherKind(45),'fog');assert.equal(ambientWeatherKind(61),'rain');assert.equal(ambientWeatherKind(85),'snow');assert.equal(ambientWeatherKind(95),'storm');
 for(const code of [undefined,null,'61',-1,100,NaN])assert.equal(ambientWeatherKind(code),'unknown');
 assert.deepEqual(ambientState({phase:'night',reading:{code:61},stale:true}),{phase:'night',kind:'unknown'});
 assert.deepEqual(ambientState({phase:'invalid',reading:null}),{phase:'day',kind:'unknown'});
});
test('room attributes and light geometry are validated; no unsafe style interpolation',()=>{
 assert.equal(ambientRoomAttributes({phase:'dawn',reading:{code:3}},true),'data-ambient-phase="dawn" data-ambient-weather="cloud" data-ambient-off="1"');
 const html=renderAmbientRoomLight({phase:'dusk',reading:{code:0}},{windowObject:{x:200,y:-5}});
 assert.match(html,/--ambient-x:100%;--ambient-y:0%/);assert.match(html,/aria-hidden="true"/);
 const hidden=renderAmbientRoomLight(null,{windowObject:{visible:false,x:'" onclick="evil',y:NaN}});
 assert.match(hidden,/data-ambient-window-hidden="1"/);assert.match(hidden,/--ambient-x:56%;--ambient-y:30%/);assert.doesNotMatch(hidden,/onclick/);
});
test('forecast repaint updates room shell, static light and weather attributes',()=>{
 const layer={dataset:{}},stage={dataset:{ambientOff:'1'},querySelector:s=>s==='.ambient-room-light'?layer:null};
 syncAmbientRoom(stage,{phase:'night',reading:{code:95}});
 assert.deepEqual(stage.dataset,{ambientOff:'1',ambientPhase:'night',ambientWeather:'storm',roomPhase:'night'});
 assert.deepEqual(layer.dataset,{ambientPhase:'night',ambientWeather:'storm'});
 syncAmbientRoom(stage,{phase:'day',stale:true,reading:{code:95}});
 assert.equal(layer.dataset.ambientWeather,'unknown');assert.equal(stage.dataset.roomPhase,'day');
});
test('visibility handler is singleton, pauses hidden and resumes visible, disposes cleanly',()=>{
 const names=new Set(),events=new Map();
 const doc={visibilityState:'hidden',hidden:true,addEventListener:(n,f)=>events.set(n,f),removeEventListener:(n,f)=>{if(events.get(n)===f)events.delete(n);}};
 const app={classList:{toggle:(c,v)=>v?names.add(c):names.delete(c),remove:c=>names.delete(c)}};
 const cleanup=attachAmbientMotion(app,doc);assert.ok(names.has('ambient-page-hidden'));
 assert.equal(attachAmbientMotion(app,doc),cleanup);
 doc.visibilityState='visible';doc.hidden=false;events.get('visibilitychange')();assert.ok(!names.has('ambient-page-hidden'));
 cleanup();assert.equal(events.size,0);assert.equal(names.size,0);
});
