import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeBoard,normalizeWallLayout,normalizeWallWidget,patchWallLayout,wallLayoutOverlaps,wallWidgetStyle,WALL_WIDGETS,DEFAULT_WALL_LAYOUT,WALL_LAYOUT_PRESETS,renderWallBoard,renderWallLayoutEditor,wallPreviewRatio,attachBoard} from '../src/features/life-board.js';
import {createStore} from '../src/core/store.js';
import {renderLayeredProp} from '../src/scene/rose-layered-art.js';
import {renderClockVariant,paintFixtureTime,FIXTURE_STYLES} from '../src/scene/fixture-styles.js';
const now=new Date(2026,11,26,18,24);
const src='data:image/png;base64,AAAA';
const board=normalizeBoard({cards:[{id:'f1',kind:'photo',title:'Minha <foto>',src,x:32,y:12,w:34}],reminders:[{id:'r1',title:'Lembrete',date:'2026-12-26'}],birthdays:[{id:'b1',name:'Pessoa querida',day:26,month:12}]});

test('legacy mural receives safe default geometry; presets keep every function inside the opening and separated',()=>{
 assert.deepEqual(board.wallLayout,DEFAULT_WALL_LAYOUT);
 for(const layout of Object.values(WALL_LAYOUT_PRESETS)){
   assert.deepEqual(normalizeWallLayout(layout),layout);
   for(const key of Object.keys(WALL_WIDGETS)){
      const b=layout[key];
      assert.ok(b.x>=2&&b.y>=2&&b.x+b.w<=98&&b.y+b.h<=98);
      assert.equal(wallLayoutOverlaps(layout,key),false);
   }
 }
 assert.equal(normalizeWallWidget('unknown',{}),null);
 assert.deepEqual(normalizeWallLayout({photos:{x:0,y:0,w:1000,h:1000}}),DEFAULT_WALL_LAYOUT);
});

test('resize and position patches clamp geometry, report overlap and do not shift unrelated widgets',()=>{
 const good=patchWallLayout(DEFAULT_WALL_LAYOUT,'photos',{w:60,h:37,x:10,y:8});
 assert.equal(good.overlap,false);
 assert.deepEqual(good.layout.photos,{x:10,y:8,w:60,h:37});
 assert.deepEqual(good.layout.checklist,DEFAULT_WALL_LAYOUT.checklist);
 assert.deepEqual(good.layout.birthdays,DEFAULT_WALL_LAYOUT.birthdays);
 const occupied=patchWallLayout(DEFAULT_WALL_LAYOUT,'photos',{y:42});
 assert.equal(occupied.overlap,true);
 assert.deepEqual(normalizeWallLayout(occupied.layout),DEFAULT_WALL_LAYOUT);
 assert.equal(patchWallLayout(DEFAULT_WALL_LAYOUT,'misbehaving',{}),null);
 assert.equal(wallWidgetStyle(good.layout.photos),'--widget-x:10%;--widget-y:8%;--widget-w:60%;--widget-h:37%;');
});

test('real wall and enlarged preview share geometry and actual frame artwork; preview cannot navigate away',()=>{
 const layout=WALL_LAYOUT_PRESETS.side,section={...board,wallLayout:layout};
 const wall=renderWallBoard(section,{now});
 const editor=renderWallLayoutEditor(section,{frame:{variant:'floral'},kit:'rose',scope:'test'});
 for(const [id,box] of Object.entries(layout)){
   const expression=new RegExp('data-wall-widget="'+id+'" style="'+wallWidgetStyle(box).replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'"');
   assert.match(wall,expression);assert.match(editor,expression);
 }
 assert.match(wall,/data-life-tab="board"/);assert.match(wall,/data-life-tab="reminders"/);assert.match(wall,/data-life-tab="birthdays"/);
 assert.match(wall,/--photo-x:32%;--photo-y:12%;--photo-w:34%/);assert.match(wall,/data:image\/png;base64,AAAA/);
 assert.match(editor,/room-fixture-wall-floral.webp/);assert.match(editor,/data-wall-layout-surface/);assert.match(editor,/data-wall-resize/);
 assert.doesNotMatch(editor,/data-action="open-life"/);
 assert.equal(wallPreviewRatio({variant:'floral'}),712/305);
 assert.equal(wallPreviewRatio({variant:'classic'},2),1.375);
 const authored={variant:'personal',frameArt:{src,ratio:1.8,aperture:{x:12,y:10,w:76,h:80}}};
 assert.match(renderWallLayoutEditor(section,{frame:authored}),/--mural-frame-ratio:1.8/);
 assert.equal(wallPreviewRatio(authored),1.8);
});

test('layout remains independent of records and is persisted through local store and backup',()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)},store=createStore(storage);
 store.updateLife('board',board);store.updateLife('board',{...store.getState().life.board,wallLayout:WALL_LAYOUT_PRESETS.reverse});
 const saved=createStore(storage).getState().life.board;
 assert.deepEqual(saved.wallLayout,WALL_LAYOUT_PRESETS.reverse);
 assert.deepEqual(saved.cards,board.cards);assert.deepEqual(saved.reminders,board.reminders);assert.deepEqual(saved.birthdays,board.birthdays);
 const other=createStore({getItem:()=>null,setItem(){}});other.importJSON(store.exportJSON());
 assert.deepEqual(other.getState().life.board.wallLayout,saved.wallLayout);
});

test('editor submit commits only valid normalized geometry and rejects overlap in the same attachment handler',()=>{
 let state={life:{board}},toasts=[],renders=0;const listeners={};
 const app={addEventListener(type,fn){(listeners[type]??=[]).push(fn);}};
 attachBoard(app,{getState:()=>state,updateLife:(section,next)=>{state={life:{[section]:next}};},render:()=>renders++,showToast:m=>toasts.push(m)});
 const submit=async values=>{const target={hasAttribute:name=>name==='data-wall-layout-form',dataset:{wallLayoutKey:'photos'},elements:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,{value:String(v)}]))};
   for(const fn of listeners.submit)await fn({target,preventDefault(){}});};
 return submit({x:3,y:3,w:60,h:42}).then(async()=>{
   assert.equal(state.life.board.wallLayout.photos.w,60);assert.ok(renders);
   const before=state.life.board.wallLayout;
   await submit({x:3,y:48,w:60,h:42});
   assert.deepEqual(state.life.board.wallLayout,before);assert.match(toasts.at(-1),/Separe/);
   assert.deepEqual(state.life.board.cards,board.cards);
 });
});

test('direct resize handle commits geometry via pointer events (same room editor listener)',()=>{
 let state={life:{board}},renders=0;const listeners={},styles={};
 const app={addEventListener(type,fn){(listeners[type]??=[]).push(fn);}};
 const form={dataset:{wallLayoutKey:'photos'},elements:{x:{},y:{},w:{},h:{}}};
 const surface={getBoundingClientRect:()=>({width:300,height:200})};
 const widget={dataset:{wallWidget:'photos'},style:{setProperty:(k,v)=>styles[k]=v},classList:{toggle(){}},setPointerCapture(){},closest(sel){if(sel==='[data-wall-layout-surface]')return surface;if(sel==='[data-wall-layout-editor]')return editor;return null;}};
 const editor={querySelector(sel){if(sel.includes('data-wall-widget='))return widget;if(sel.includes('data-wall-layout-form'))return form;return null;}};
 const handle={closest(sel){if(sel==='[data-wall-widget]')return widget;if(sel==='[data-wall-resize]')return {};return null;}};
 attachBoard(app,{getState:()=>state,updateLife:(section,next)=>{state={life:{[section]:next}};},render:()=>renders++,showToast(){}});
 const dispatch=(type,extra={})=>{for(const fn of listeners[type]||[])fn({target:handle,pointerId:1,button:0,clientX:0,clientY:0,preventDefault(){},...extra});};
 dispatch('pointerdown');dispatch('pointermove',{clientX:-60,clientY:-20});dispatch('pointerup');
 assert.equal(state.life.board.wallLayout.photos.w,74);assert.equal(state.life.board.wallLayout.photos.h,43);
 assert.equal(styles['--widget-w'],'74%');assert.ok(renders);
});

test('four new decorative clock models keep runtime analog hands and actual split digital time',()=>{
 for(const variant of ['analog-floral','analog-celestial']){
   assert.ok(FIXTURE_STYLES.clock.some(model=>model.id===variant));
   const html=renderLayeredProp('clock',{id:'clock',variant},'rose');
   assert.match(html,/room-fixture-clock-(floral|celestial)\.webp/);assert.match(html,/data-room-clock-hour/);assert.match(html,/data-room-clock-minute/);
 }
 const flip=renderClockVariant({variant:'digital-flip'},now);
 assert.match(flip,/data-room-digital-hours>18/);assert.match(flip,/data-room-digital-minutes>24/);
 assert.match(renderClockVariant({variant:'digital-mint'},now),/data-room-digital-time>18:24/);
 const nodes={hours:{textContent:''},minutes:{textContent:''},time:{textContent:''}};
 paintFixtureTime({querySelectorAll:s=>[nodes[s.match(/digital-(\w+)/)[1]]].filter(Boolean)},new Date(2027,0,1,0,1));
 assert.deepEqual(Object.values(nodes).map(n=>n.textContent),['00','01','00:01']);
});
