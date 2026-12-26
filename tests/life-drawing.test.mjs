import test from 'node:test';
import assert from 'node:assert/strict';
import {
 DRAWING_IMAGE_MAX,DRAWING_MAX_COMMANDS,normalizeDrawingPoint,normalizeDrawingStroke,emptyDrawingHistory,
 drawingHistoryStep,drawingActiveStrokes,drawingAlphaBounds,makeDrawingSticker,paintDrawing,renderDrawing,attachDrawing
} from '../src/features/life-drawing.js';

const stroke=(tool='brush')=>({kind:'stroke',tool,color:'#abcdee',width:9,points:[{x:.2,y:.3,pressure:.5},{x:.4,y:.6,pressure:.7}]});
test('freehand command validates coordinates, pressure, color and width',()=>{
 assert.deepEqual(normalizeDrawingPoint({x:100,y:-5,pressure:8}),{x:1,y:0,pressure:1});
 const s=normalizeDrawingStroke({tool:'external',width:900,color:'url(x)',points:[{x:.3,y:.6}]});
 assert.equal(s.tool,'brush');assert.equal(s.width,70);assert.equal(s.color,'#956379');
 assert.equal(normalizeDrawingStroke({points:[]}),null);
});
test('undo and redo preserve independent strokes; a new stroke clears redo',()=>{
 const initial=emptyDrawingHistory();let s=drawingHistoryStep(initial,stroke());
 assert.equal(initial.past.length,0);assert.equal(s.past.length,1);
 s=drawingHistoryStep(s,stroke('eraser'));assert.equal(s.past[1].tool,'eraser');
 s=drawingHistoryStep(s,{kind:'undo'});assert.equal(s.past.length,1);assert.equal(s.future.length,1);
 s=drawingHistoryStep(s,{kind:'redo'});assert.equal(s.past.length,2);assert.equal(s.future.length,0);
 s=drawingHistoryStep(s,{kind:'undo'});s=drawingHistoryStep(s,stroke());assert.equal(s.future.length,0);
});
test('clear is an explicit reversible operation, without modifying old history',()=>{
 let s=drawingHistoryStep(emptyDrawingHistory(),stroke());
 const cleared=drawingHistoryStep(s,{kind:'clear'});assert.equal(drawingActiveStrokes(cleared).length,0);
 assert.equal(drawingActiveStrokes(s).length,1);
 assert.equal(drawingActiveStrokes(drawingHistoryStep(cleared,{kind:'undo'})).length,1);
 let full=emptyDrawingHistory();for(let i=0;i<DRAWING_MAX_COMMANDS;i++)full=drawingHistoryStep(full,stroke());
 assert.equal(drawingHistoryStep(full,stroke()),full);
});
test('alpha trim preserves transparent corners and rejects a completely blank sticker',()=>{
 const w=8,h=6,p=new Uint8ClampedArray(w*h*4);
 assert.equal(drawingAlphaBounds(p,w,h),null);
 p[(2*w+3)*4+3]=255;p[(3*w+5)*4+3]=128;
 assert.deepEqual(drawingAlphaBounds(p,w,h,0),{x:3,y:2,width:3,height:2});
 assert.deepEqual(drawingAlphaBounds(p,w,h,1),{x:2,y:1,width:5,height:4});
});
function fakeCanvas({blank=false}={}){
 const width=32,height=24,rgba=new Uint8ClampedArray(width*height*4);
 if(!blank){rgba[(10*width+12)*4+3]=255;rgba[(12*width+16)*4+3]=255;}
 const modes=[],mimeCalls=[],draws=[];
 const ctx={getImageData:()=>({data:rgba}),clearRect(){},save(){},restore(){},beginPath(){},arc(){},fill(){},moveTo(){},lineTo(){},stroke(){},
   set globalCompositeOperation(v){modes.push(v);},get globalCompositeOperation(){return modes.at(-1);}};
 const out={width:0,height:0,getContext(){return{clearRect(){},drawImage(...args){draws.push(args);}};},
   toDataURL(type){mimeCalls.push(type);return 'data:image/webp;base64,YQ==';}};
 const canvas={width,height,isConnected:true,getContext:()=>ctx,ownerDocument:{createElement:()=>out},matches:()=>true,
   getBoundingClientRect:()=>({left:0,top:0,width,height}),setPointerCapture(){},hasPointerCapture(){return false;},focus(){}};
 return {canvas,modes,mimeCalls,draws};
}
test('sticker exports only transparent formats, respects the image size and crops content',()=>{
 const {canvas,mimeCalls,draws}=fakeCanvas();
 const asset=makeDrawingSticker(canvas,'Meu ♥');
 assert.equal(asset.name,'Meu ♥');assert.match(asset.src,/^data:image\/webp;base64,/);
 assert.ok(asset.src.length<=DRAWING_IMAGE_MAX);assert.ok(asset.ratio>0);
 assert.deepEqual(mimeCalls,['image/webp']);assert.equal(draws.length,1);
 const empty=fakeCanvas({blank:true});assert.throws(()=>makeDrawingSticker(empty.canvas),/Desenhe algo/);
});
test('renderer uses actual Canvas compositing, and buttons are labelled',()=>{
 const {canvas,modes}=fakeCanvas();
 const h=drawingHistoryStep(drawingHistoryStep(emptyDrawingHistory(),stroke()),stroke('eraser'));paintDrawing(canvas,h);
 assert.deepEqual(modes,['source-over','destination-out']);
 const html=renderDrawing();assert.match(html,/data-drawing-canvas/);assert.match(html,/data-drawing-action="brush"/);assert.match(html,/data-drawing-action="eraser"/);
 assert.match(html,/data-drawing-action="preview"/);assert.match(html,/data-drawing-action="clear-confirm"/);
 assert.match(html,/data-drawing-action="save"/);assert.match(html,/tabindex="0"/);
});
test('pointer stroke and explicit save callback are wired; a successful save preserves the draft',async()=>{
 const {canvas}=fakeCanvas();const listeners={};let saves=[];
 const app={querySelector:selector=>selector==='[data-drawing-canvas]'?canvas:null,addEventListener(type,fn){(listeners[type]??=[]).push(fn);}};
 attachDrawing(app,{saveDrawing:asset=>{saves.push(asset);return true;},showToast:()=>{}});
 const base={target:canvas,pointerId:1,button:0,isPrimary:true,pointerType:'mouse',clientX:8,clientY:8,preventDefault(){},stopPropagation(){}};
 listeners.pointerdown[0](base);listeners.pointermove[0]({...base,clientX:15,clientY:12});listeners.pointerup[0](base);
 assert.equal(saves.length,0);
 const click=async action=>{for(const fn of listeners.click)await fn({target:{closest:()=>({dataset:{drawingAction:action}})},preventDefault(){}});};
 await click('preview');assert.equal(saves.length,0);
 await click('save');assert.equal(saves.length,1);assert.ok(saves[0].src.length<=DRAWING_IMAGE_MAX);
 const after=renderDrawing();assert.doesNotMatch(after,/data-drawing-action="save" disabled/);
});
