import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {FIXTURE_STYLES,hasFixtureStyles,fixtureKitDefaults,fixtureModel,normalizeFixtureStyle,cycleFixture,fixtureStyleAttrs,renderFixtureControls,renderAlternateFixture,renderClockVariant,paintFixtureTime,fixtureTime,changeFixtureVariant,normalizeMuralFrameDesign,normalizeMuralFrameArt,detectMuralAperture,fixtureStyleCSS,renderMuralFrame,renderFixtureDetailControls,fixtureFrameImageChars} from '../src/scene/fixture-styles.js';
import {renderLayeredProp} from '../src/scene/rose-layered-art.js';
import {createDefaultState,normalizeState,createStore} from '../src/core/store.js';

test('each independent room furniture piece cycles through three or more distinct models',()=>{
 for(const id of ['shelf','window','wall','clock']){
  const styles=FIXTURE_STYLES[id];
  assert.ok(styles.length>=3);
  assert.equal(cycleFixture(id,{variant:styles.at(-1).id}).variant,'classic');
  assert.equal(cycleFixture(id,{variant:'classic'},-1).variant,styles.at(-1).id);
  assert.equal(fixtureModel(id,{variant:'unknown'}).id,'classic');
  assert.match(renderFixtureControls(id),/data-fixture-cycle="1"/);
  assert.match(renderFixtureControls(id),/type="color"/);
  for(const model of styles)assert.match(fixtureStyleAttrs(id,{variant:model.id}),new RegExp('data-fixture-variant="'+model.id+'"'));
 }
 assert.equal(hasFixtureStyles('plant'),false);
 assert.equal(renderFixtureControls('diary'),'');
});

test('alternate furnishings have real bundled WebP art with vector backup and texture-aware color mask',()=>{
 for(const [id,models] of Object.entries(FIXTURE_STYLES))for(const model of models){
  if(!model.asset)continue;
  const f=new URL('../public/assets/'+model.asset,import.meta.url);
  assert.ok(existsSync(f));const bytes=readFileSync(f);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes.length>1000);
  const plain=renderAlternateFixture(id,{variant:model.id},'<svg></svg>');
  assert.ok(plain.includes(model.asset));assert.match(plain,/room-pictorial-fallback/);
  const tinted=renderLayeredProp(id,{id,variant:model.id,color:'#70567F'},'rose');
  assert.match(tinted,/fixture-tint/);assert.match(tinted,/--fixture-swatch:#70567f/);
  assert.ok(tinted.includes(model.asset));assert.doesNotMatch(tinted,/https?:\/\/evil/);
 }
 assert.match(renderLayeredProp('window',{variant:'classic',color:'#708090'}),/room-pictorial-window\.webp/);
 assert.match(renderLayeredProp('wall',{variant:'classic',color:'#708090'},'illustrated'),/fixture-vector-tint/);
});

test('model/color import validates untrusted values, migrations keep actual geometry and state',()=>{
 const raw=createDefaultState();raw.scene.theme='rose-layered';
 raw.scene.objects.shelf={...raw.scene.objects.shelf,x:12,y:40,rotation:18,scale:1.2,variant:'arch',color:'#7650AB'};
 raw.scene.objects.wall={...raw.scene.objects.wall,variant:'<img>',color:'url(javascript:evil)'};
 const normalized=normalizeState(raw);
 assert.deepEqual(normalizeFixtureStyle('shelf',normalized.scene.objects.shelf),{variant:'arch',color:'#7650ab'});
 assert.deepEqual(normalizeFixtureStyle('wall',normalized.scene.objects.wall),{variant:'classic',color:null});
 assert.deepEqual([normalized.scene.objects.shelf.x,normalized.scene.objects.shelf.y,normalized.scene.objects.shelf.rotation,normalized.scene.objects.shelf.scale],[12,40,18,1.2]);
 assert.deepEqual(normalizeFixtureStyle('notebook',{variant:'digital',color:'#fff000'}),{});
 assert.match(renderFixtureControls('wall',{color:'" onclick="bad'}),/value="#b68d70"/);
 assert.doesNotMatch(renderLayeredProp('wall',{variant:'../evil',color:'" onclick="bad'}),/onclick="bad|\.\.\/evil/);
});

test('new theme defaults are optional and theme choice keeps saved furnishings until a room reset',()=>{
 assert.equal(fixtureKitDefaults('medieval','shelf').variant,'arch');
 assert.equal(fixtureKitDefaults('magic','window').color,'#70567f');
 assert.equal(fixtureKitDefaults('clean','clock').variant,'digital');
 assert.equal(fixtureKitDefaults('christmas','clock').variant,'calendar');
 assert.deepEqual(fixtureKitDefaults('anything','wall'),{variant:'classic',color:null});
 assert.deepEqual(fixtureKitDefaults('magic','diary'),{});
});

test('fixture edits persist across reload and export without changing notebook or room geometry',()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
 const store=createStore(storage);store.updateScene({theme:'rose-layered'});
 const before=store.getState();
 assert.equal(changeFixtureVariant(store,store.getState,'clock'),true);
 store.updateSceneObject('clock',{color:'#426658'});
 store.updateSceneObject('wall',{variant:'brass',color:'#ccaa44'});
 const after=createStore(storage).getState();
 assert.equal(after.scene.objects.clock.variant,'digital');assert.equal(after.scene.objects.clock.color,'#426658');
 for(const k of ['x','y','scale','rotation','visible'])assert.equal(after.scene.objects.clock[k],before.scene.objects.clock[k]);
 assert.deepEqual(after.notebooks,before.notebooks);
 assert.equal(JSON.parse(store.exportJSON()).scene.objects.wall.color,'#ccaa44');
 assert.equal(changeFixtureVariant(store,store.getState,'diary'),false);
});

test('digital clock and flip calendar represent real local dates and update without rerender',()=>{
 const before=new Date(2026,11,31,23,59),after=new Date(2027,0,1,0,2);
 assert.equal(fixtureTime(before).time,'23:59');
 assert.match(renderClockVariant({variant:'digital',color:'#70567f'},before),/data-room-digital-time>23:59/);
 assert.match(renderClockVariant({variant:'calendar'},before),/data-room-digital-day>31/);
 assert.match(renderClockVariant({variant:'calendar'},after),/data-room-digital-month>jan/);
 const nodes=Object.fromEntries(['time','day','month','date'].map(k=>[k,{textContent:''}]));
 const stage={querySelectorAll:selector=>[nodes[selector.match(/digital-(\w+)/)[1]]]};
 paintFixtureTime(stage,after);assert.equal(nodes.time.textContent,'00:02');assert.equal(nodes.day.textContent,'01');assert.equal(nodes.month.textContent,'jan');
 assert.equal(renderClockVariant({variant:'classic'}),'');
});

// A tiny synthetic data URI is sufficient for model/budget checks; browser integration
// independently exercises actual transparent frame decoding and aperture detection.
const sampleFrame={src:'data:image/png;base64,AAAA',ratio:1.45,aperture:{x:12,y:10,w:75,h:78}};
test('custom mural controls validate material, corners, thickness and only affect the frame',()=>{
 assert.deepEqual(normalizeMuralFrameDesign({material:'velvet',corners:'round',thickness:12}),{material:'velvet',corners:'round',thickness:12});
 assert.deepEqual(normalizeMuralFrameDesign({material:'url(evil)',corners:'"><script>',thickness:99}),{material:'lacquer',corners:'soft',thickness:8});
 const state={variant:'custom',color:'#b58eaf',frameDesign:{material:'velvet',corners:'round',thickness:12}};
 const attrs=fixtureStyleAttrs('wall',state),css=fixtureStyleCSS('wall',state);
 assert.match(attrs,/data-mural-material="velvet"/);assert.match(attrs,/data-mural-corners="round"/);
 assert.match(css,/--mural-inset-left:12%/);assert.match(css,/--mural-frame-color:#b58eaf/);
 assert.match(renderMuralFrame(state),/fixture-mural-custom/);assert.match(renderFixtureDetailControls('wall',state),/data-fixture-frame-upload/);
});

test('transparent mural frame aperture rejects exterior transparency and tiny holes',()=>{
 const w=100,h=80,frame=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)frame[(y*w+x)*4+3]=x>=13&&x<87&&y>=10&&y<70?0:255;
 const aperture=detectMuralAperture(frame,w,h);
 assert.ok(aperture&&aperture.w>=70&&aperture.h>=70);
 // A broken border connects the opening to the outside and must not pass.
 for(let y=0;y<12;y++)frame[(y*w+50)*4+3]=0;
 assert.equal(detectMuralAperture(frame,w,h),null);
 frame.fill(255);frame[(40*w+50)*4+3]=0;
 assert.equal(detectMuralAperture(frame,w,h),null);
 assert.equal(detectMuralAperture(new Uint8ClampedArray(w*h*4),w,h),null);
});

test('uploaded frame retains its shape and actual aperture, never an external URL',()=>{
 assert.deepEqual(normalizeMuralFrameArt(sampleFrame),sampleFrame);
 assert.equal(normalizeMuralFrameArt({...sampleFrame,src:'https://example.invalid/frame.png'}),null);
 assert.equal(normalizeMuralFrameArt({...sampleFrame,ratio:100}),null);
 assert.equal(normalizeMuralFrameArt({...sampleFrame,aperture:{x:95,y:0,w:50,h:60}}),null);
 assert.equal(normalizeMuralFrameArt({...sampleFrame,aperture:{x:10,y:10,w:30,h:37}}),null);
 const object={variant:'personal',frameArt:sampleFrame},css=fixtureStyleCSS('wall',object);
 assert.match(css,/--mural-frame-ratio:1.45/);assert.match(css,/--mural-inset-right:13%/);assert.match(css,/--mural-inset-top:10%/);
 assert.match(renderMuralFrame(object),/fixture-mural-personal/);
 assert.equal(fixtureFrameImageChars({objects:{wall:{frameArt:sampleFrame}}}),sampleFrame.src.length);
 assert.equal(fixtureFrameImageChars({objects:{wall:{frameArt:{src:'bad'}}}}),3);
});

test('personal mural frame persists in backup and invalid writes leave previous mural unchanged',()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
 const store=createStore(storage);store.updateScene({theme:'rose-layered'});
 store.updateSceneObject('wall',{variant:'personal',frameArt:sampleFrame});
 const saved=createStore(storage).getState();
 assert.deepEqual(saved.scene.objects.wall.frameArt,sampleFrame);
 assert.throws(()=>store.updateSceneObject('wall',{frameArt:{...sampleFrame,src:'https://invalid/'}}),/inválida|limite/);
 assert.deepEqual(store.getState().scene.objects.wall.frameArt,sampleFrame);
 const raw=JSON.parse(store.exportJSON());raw.scene.objects.wall.frameArt.src='https://invalid/';
 assert.throws(()=>store.importJSON(JSON.stringify(raw)),/inválid|limite/);
 assert.deepEqual(store.getState().scene.objects.wall.frameArt,sampleFrame);
 const geom=saved.scene.objects.wall;
 store.updateSceneObject('wall',{variant:'classic'});assert.deepEqual(store.getState().scene.objects.wall.frameArt,sampleFrame);
 assert.equal(store.getState().scene.objects.wall.x,geom.x);assert.deepEqual(store.getState().life.board,saved.life.board);
 store.updateSceneObject('wall',{frameArt:null});assert.equal(store.getState().scene.objects.wall.frameArt,undefined);
});

test('three romantic digital clock options preserve the local time and date in real text',()=>{
 const now=new Date(2026,11,26,12,34);
 for(const variant of ['digital-rose','digital-heart','digital-bow']){
   const markup=renderClockVariant({variant,color:'#e1b8c6'},now);
   assert.match(markup,/fixture-designer-reading/);assert.match(markup,/data-room-digital-time>12:34/);assert.match(markup,/data-room-digital-date>/);
   assert.match(markup,/fixture-tint/);
 }
});
