
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSceneCamera,cameraFromAction,cameraFromDrag,cameraStyle,cameraControlState,renderCameraControls,applyCameraToView} from '../src/scene/scene-camera.js';
import {DECOR_CATALOG,PLANT_ARTS,safeDecorArt,safePlantArt,DEFAULT_LAYERED_DECOR,renderDecorArt,renderLayeredProp,renderLayeredRoom,renderCatalogPicker} from '../src/scene/rose-layered-art.js';
import {renderScene} from '../src/scene/scene-view.js';
import {positionFromPointer} from '../src/scene/scene-interactions.js';

test('panoramic camera bounds keep view within world and reject invalid imported values',()=>{
  assert.deepEqual(normalizeSceneCamera({x:'bad',zoom:NaN,y:null}),{x:50,y:50,zoom:1});
  const c=normalizeSceneCamera({x:999,y:-100,zoom:999});
  assert.equal(c.zoom,2.2);assert.ok(c.x<=100-50/(1.5*c.zoom));assert.equal(c.y,50/c.zoom);
  assert.equal(normalizeSceneCamera({x:0,y:0,zoom:1},false).x,50);
  assert.match(cameraStyle(c),/--camera-zoom:2.2/);
});

test('camera presets and panning never modify stored object positions',()=>{
  const scene={camera:{x:50,y:50,zoom:1.5},objects:{book:{x:31,y:76}}};
  const before=JSON.stringify(scene.objects);
  assert.ok(cameraFromAction(scene.camera,'shelf').x<50);
  assert.ok(cameraFromAction(scene.camera,'window').x>50);
  assert.deepEqual(cameraFromAction(scene.camera,'desk'),{x:50,y:50,zoom:1});
  const moved=cameraFromDrag(scene.camera,100,30,{width:1000,height:600});
  assert.equal(moved.x,40);assert.equal(moved.y,45);assert.equal(JSON.stringify(scene.objects),before);
  assert.equal(positionFromPointer({x:50,y:50,startXPx:0,startYPx:0},{x:100,y:60},{width:1000,height:600}).x,60);
});

test('original botanical and decor library is whitelisted and supports several real species',()=>{
  assert.ok(PLANT_ARTS.length>=20);assert.ok(PLANT_ARTS.some(i=>i.art==='garden-pothos-trailing'));
  for(const item of DECOR_CATALOG){
    const html=renderDecorArt(item.art,'item');
    assert.ok(html.startsWith('<svg')||html.startsWith('<img'));
    assert.doesNotMatch(html,/<script|onload=|https?:\/\/[^"]+\.com/i);
  }
  assert.equal(safeDecorArt('https://evil.example/x'),'');
  assert.equal(safePlantArt('book-stack'),'plant-pothos');
  assert.notEqual(renderLayeredProp('plant',{id:'p',art:'flower-tulip'}),renderLayeredProp('plant',{id:'p',art:'plant-monstera'}));
  assert.equal(new Set(DEFAULT_LAYERED_DECOR.map(o=>o.id)).size,DEFAULT_LAYERED_DECOR.length);
  assert.ok(DEFAULT_LAYERED_DECOR.every(o=>o.scope==='layered'&&safeDecorArt(o.art)));
  assert.match(renderCatalogPicker(),/Margaridas/);
});

const objects={window:{id:'window',type:'hotspot',x:80,y:31,visible:true},shelf:{id:'shelf',type:'hotspot',x:14,y:34,visible:true},wall:{id:'wall',type:'hotspot',x:47,y:18,visible:true},plant:{id:'plant',type:'hotspot',x:87,y:56,visible:true,art:'flower-tulip'},clock:{id:'clock',type:'hotspot',x:68,y:17,visible:true}};
const state={scene:{theme:'rose-layered',camera:{x:50,y:50,zoom:1.3},objects,customObjects:[...DEFAULT_LAYERED_DECOR],tone:'natural',wall:'warm',wood:'oak'},notebooks:[]};
const adapters={shelf:()=>'<span>Livro selecionado</span>',wall:()=>'<span>Mural real</span>',window:()=>'<button data-action="weather">Tempo real</button>',homeExtras:()=>'<p>Conteúdo real</p>'};

test('layered scene has a separate world and real fixture adapters; photo remains a distinct option',()=>{
  const view={decorate:false};
  const html=renderScene(state,view,()=>null,adapters);
  assert.match(html,/data-scene-world/);assert.match(html,/data-camera="shelf"/);
  assert.match(html,/data-scene-object="window"/);assert.match(html,/data-scene-object="wall"/);
  assert.match(html,/Livro selecionado/);assert.match(html,/Mural real/);assert.match(html,/Tempo real/);
  assert.match(html,/Conteúdo real/);assert.match(html,/layered-decor-1/);
  assert.doesNotMatch(html,/26°|Ciclo Dia|rose-room.webp/);
  assert.match(renderLayeredRoom(),/layered-room-shell/);
  const photo=renderScene({...state,scene:{...state.scene,theme:'rose'}},view,()=>null);
  assert.match(photo,/rose-room.webp/);assert.doesNotMatch(photo,/layered-decor-1|data-scene-world/);
  const edit=renderScene(state,{decorate:true},()=>null,adapters);
  assert.match(edit,/data-scene-plant/);assert.doesNotMatch(edit,/data-panel="shelf"/);assert.match(edit,/layered-fixture-content--window[^>]*inert aria-hidden="true"/);assert.match(edit,/Tempo real/);
});


test('camera nudges clamp at edges and show clear pressed, unavailable and zoom states',()=>{
  let c=normalizeSceneCamera();
  assert.equal(cameraControlState(c,'desk').pressed,true);
  assert.equal(cameraControlState(c,'up').disabled,true);
  assert.equal(cameraControlState(c,'out').disabled,true);
  c=cameraFromAction(c,'in');
  assert.equal(cameraControlState(c,'up').disabled,false);
  assert.ok(cameraFromAction(c,'up').y<c.y);
  assert.ok(cameraFromAction(c,'right').x>c.x);
  for(let i=0;i<20;i++)c=cameraFromAction(c,'right');
  assert.equal(cameraControlState(c,'right').disabled,true);
  assert.match(renderCameraControls(normalizeSceneCamera()),/data-camera="desk"[^>]*aria-pressed="true"/);
  assert.match(renderCameraControls(c),/data-camera="right"[^>]*disabled/);
});

test('camera applies CSS variables and controls without replacing the scene or its contents',()=>{
  const styles={},attrs={'aria-pressed':'false'},world={style:{setProperty:(k,v)=>styles[k]=v}};
  const output={textContent:'100%'},tiltOutput={textContent:'0°'};
  const preset={dataset:{camera:'shelf'},hasAttribute:k=>k in attrs,setAttribute:(k,v)=>attrs[k]=v};
  const out={dataset:{camera:'out'},hasAttribute:()=>false};
  const root={querySelector:s=>s.includes('world')?world:s.includes('tilt')?tiltOutput:output,querySelectorAll:()=>[preset,out]};
  assert.equal(applyCameraToView(root,cameraFromAction({},'shelf')),true);
  assert.equal(styles['--camera-zoom'],'1.45');assert.equal(output.textContent,'145%');
  assert.equal(attrs['aria-pressed'],'true');assert.equal(out.disabled,false);
  assert.equal(applyCameraToView({querySelector:()=>null},{}),false);
});

test('layered material art is deterministic and ambient light tracks the window without changing the photo mode',()=>{
 const art=renderLayeredRoom();
 assert.equal(art,renderLayeredRoom());assert.match(art,/room-timber/);assert.match(art,/room-soft-light/);assert.match(art,/room-lamplight/);
 assert.match(renderLayeredProp('shelf',{id:'shelf'}),/shelf-back/);
 assert.match(renderLayeredProp('clock',{id:'clock'}),/data-room-clock-minute/);
 const night=renderScene(state,{decorate:false},()=>null,{...adapters,now:new Date(2026,11,26,2,0)});
 const day=renderScene(state,{decorate:false},()=>null,{...adapters,now:new Date(2026,11,26,12,0)});
 assert.match(night,/data-room-phase="night"/);assert.match(day,/data-room-phase="day"/);
});
