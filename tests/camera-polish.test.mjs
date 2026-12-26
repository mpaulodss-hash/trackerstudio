import test from 'node:test';
import assert from 'node:assert/strict';
import {roomWorldFactor,normalizeStoredSceneCamera,cameraFromAction,cameraControlState,cameraVisualZoom,cameraFromDrag,inverseCameraDelta,renderCameraControls} from '../src/scene/scene-camera.js';
import {positionFromPointer} from '../src/scene/scene-interactions.js';
import {roomDropPlacement} from '../src/scene/custom-room-assets.js';
test('laptop panorama fits wide viewport without flattening furniture; mobile retains independent wide scene',()=>{
 assert.ok(Math.abs(roomWorldFactor(1366,633)-1.12)<.001);
 assert.ok(roomWorldFactor(1440,1000)>=1.49);
 assert.ok(roomWorldFactor(390,844)>3.6);
 const overview=cameraFromAction({},'overview',true,1.12);
 assert.deepEqual(overview,{x:50,y:50,zoom:1,overview:true});
 assert.deepEqual(normalizeStoredSceneCamera(overview),overview);
 assert.equal(cameraControlState(overview,'overview',true,1.12).pressed,true);
 assert.equal(cameraControlState(overview,'left',true,1.12).disabled,true);
 assert.deepEqual(cameraFromAction(overview,'desk',true,1.12),{x:50,y:50,zoom:1});
 assert.match(renderCameraControls(overview),/data-camera="overview"[^>]*aria-pressed="true"/);
});
test('panorama jumps adapt to real fixture position and size instead of moving the fixture',()=>{
 const objects={window:{x:65,y:31,scale:1.5,visible:true},wall:{x:42,y:25,scale:1.5,visible:true}};
 const before=JSON.stringify(objects);
 const window=cameraFromAction({},'window',true,1.5,objects);
 assert.ok(window.x<83);assert.ok(window.zoom<=1.12);
 const board=cameraFromAction({},'board',true,1.5,objects);assert.equal(board.x,42);assert.ok(board.zoom<1.5);
 assert.equal(JSON.stringify(objects),before);
});
test('small camera tilts persist, level/reset cleanly, and keep the viewport safely filled',()=>{
 let c={x:50,y:50,zoom:1};
 for(let i=0;i<7;i++)c=cameraFromAction(c,'tilt-right',true,1.12);
 assert.equal(c.tilt,6);
 assert.ok(cameraVisualZoom(c,2.16)>1.15);
 assert.equal(normalizeStoredSceneCamera({...c,tilt:999}).tilt,6);
 const leveled=cameraFromAction(c,'tilt-reset',true,1.12);assert.deepEqual(leveled,{x:50,y:50,zoom:1});
 assert.equal(cameraFromAction(c,'overview').tilt,undefined);
 assert.match(renderCameraControls(c),/Inclinar à esquerda/);
});
test('rotated camera drags, object placement, and local file drop use the painted inverse transform',()=>{
 const deg=6,r=deg*Math.PI/180;const dx=100*Math.cos(r),dy=100*Math.sin(r);
 const d=inverseCameraDelta(dx,dy,deg);assert.ok(Math.abs(d.x-100)<1e-9);assert.ok(Math.abs(d.y)<1e-9);
 const rect={width:1000,height:600,left:0,top:0,angle:deg};
 const p=positionFromPointer({x:50,y:50,startXPx:0,startYPx:0},{x:dx,y:dy},rect);
 assert.ok(Math.abs(p.x-60)<1e-8);assert.ok(Math.abs(p.y-50)<1e-8);
 const drop=roomDropPlacement({x:500+dx,y:300+dy},rect);
 assert.ok(Math.abs(drop.x-60)<1e-8);assert.ok(Math.abs(drop.y-50)<1e-8);
 const camera=cameraFromDrag({x:50,y:50,zoom:1.5,tilt:deg},dx,dy,rect);assert.ok(Math.abs(camera.x-40)<1e-8);assert.equal(camera.tilt,deg);
});

test('drag on the scenery turns and pans, angle-grip adjusts without moving the scene',async()=>{
 const {cameraFromGesture}=await import('../src/scene/scene-camera.js');
 const camera={x:50,y:50,zoom:1.5},rect={width:1800,height:900,angle:0};
 const moved=cameraFromGesture(camera,90,20,rect,true,1.5);
 assert.equal(moved.tilt,-3);assert.ok(moved.x<camera.x);assert.ok(moved.y<camera.y);
 const grip=cameraFromGesture(camera,200,0,rect,true,1.5,'angle');
 assert.equal(grip.tilt,6);assert.equal(grip.x,camera.x);assert.equal(grip.y,camera.y);
 const overview={x:50,y:50,zoom:1,overview:true};
 assert.deepEqual(cameraFromGesture(overview,0,0,rect,true,1.5),overview);
 assert.equal(cameraFromGesture(overview,-40,0,rect,true,1.5).overview,undefined);
 assert.match(renderCameraControls(camera),/role="slider"[^>]*aria-label="Arraste para girar a câmera"/);
});
