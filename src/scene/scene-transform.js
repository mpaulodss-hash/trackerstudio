import { icon } from '../ui/icons.js';
import {roomObjectScaleBounds,roomObjectPatch,normalizeRoomPlacement,roomAnchorTarget} from './custom-room-assets.js';
import {normalizeNotebookPlacements,shelfNotebookFollowers} from './book-placement.js';

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
export const signedAngle=value=>((finite(value)+180)%360+360)%360-180;
export const pointerAngle=(pivot,point)=>Math.atan2(point.y-pivot.y,point.x-pivot.x)*180/Math.PI;
export function rotationFromDrag(rotation,previousAngle,nextAngle,{snap=1}={}){
  const raw=finite(rotation)+signedAngle(nextAngle-previousAngle);
  return snap?Math.round(raw/snap)*snap:raw;
}
export function scaleFromDrag(startScale,startDistance,newDistance,bounds={min:.65,max:1.5}){
  if(startDistance<1||!Number.isFinite(newDistance))return clamp(startScale,bounds.min,bounds.max);
  return Math.round(clamp(startScale*newDistance/startDistance,bounds.min,bounds.max)*1000)/1000;
}
function rotatePoint(x,y,angle){
  const r=angle*Math.PI/180;return {x:x*Math.cos(r)-y*Math.sin(r),y:x*Math.sin(r)+y*Math.cos(r)};
}
export function transformBounds({rect,width,height,localScale=1,localAngle=0,worldScale=1,worldAngle=0,originX=width/2,originY=height/2}){
  if(!rect||width<=0||height<=0)return null;
  const scale=localScale*worldScale,angle=localAngle+worldAngle,cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  const offset=rotatePoint((originX-width/2)*scale,(originY-height/2)*scale,angle);
  return {cx,cy,pivot:{x:cx+offset.x,y:cy+offset.y},width:width*scale,height:height*scale,angle};
}
export function transformHandleAllowed(object,nodeMode=''){
  return !!object&&object.visible!==false&&!(object.type==='notebook'&&(object.placement?.mode==='shelf'||nodeMode==='shelf'));
}
export const objectScaleBounds=object=>object?.type==='custom'?roomObjectScaleBounds(object):{min:.65,max:1.5};
function readMatrix(node){
  if(!node||typeof getComputedStyle!=='function')return {scale:1,angle:0};
  const style=getComputedStyle(node),m=style.transform.match(/^matrix\(([^)]+)\)$/);
  if(!m)return {scale:1,angle:0};
  const [a,b]=m[1].split(',').map(Number);return {scale:Math.hypot(a,b)||1,angle:Math.atan2(b,a)*180/Math.PI};
}
function measure(node){
  const world=node.closest('[data-scene-world]'),own=readMatrix(node),camera=readMatrix(world);
  const [ox,oy]=getComputedStyle(node).transformOrigin.split(' ').map(parseFloat);
  return transformBounds({rect:node.getBoundingClientRect(),width:node.offsetWidth,height:node.offsetHeight,localScale:own.scale,localAngle:own.angle,worldScale:camera.scale,worldAngle:camera.angle,originX:finite(ox,node.offsetWidth/2),originY:finite(oy,node.offsetHeight/2)});
}
function transformStyle(node,rotation,scale){node.style.transform='translate(-50%,-50%) rotate('+rotation+'deg) scale('+scale+')';}
const objectFor=(state,id)=>state.scene.objects[id]||state.scene.customObjects.find(o=>o.id===id);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function attachSceneTransformHandles(app,{store,getState,view,render,showToast=()=>{}}={}){
  if(!app?.addEventListener||typeof document==='undefined'||typeof requestAnimationFrame!=='function')return ()=>{};
  let box=null,frame=0,active=null,last='',cachedId=null,cachedNode=null,cachedObject=null;
  const enabled=()=>view.decorate&&view.route==='desk'&&!view.modal&&!view.panel&&!view.roomFocus;
  function remove(){
    box?.remove();box=null;last='';
  }
  function selected(){
    const stage=app.querySelector('#scene-stage'),id=view.selectedObjectId;
    const node=stage&&id?[...stage.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===id):null;
    if(id!==cachedId||node!==cachedNode){cachedId=id;cachedNode=node;cachedObject=id?objectFor(getState(),id):null;}
    return {stage,object:cachedObject,node};
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(sync);}
  function sync(){
    frame=0;
    if(!enabled()){if(active){active=null;view.isDragging=false;}remove();return;}
    const {stage,object,node}=selected();
    if(!node||!transformHandleAllowed(object,node.dataset.bookMode)){remove();return;}
    const b=measure(node),r=stage.getBoundingClientRect();
    if(!b||b.width<=0||b.height<=0||b.cx+b.width/2<r.left||b.cx-b.width/2>r.right||b.cy+b.height/2<r.top||b.cy-b.height/2>r.bottom){remove();schedule();return;}
    if(!box||!box.isConnected||box.parentElement!==stage){
      box=document.createElement('div');box.className='scene-transform-bounds';box.setAttribute('data-scene-transform-handles','');box.setAttribute('role','group');box.setAttribute('aria-label','Transformar objeto selecionado');
      box.innerHTML='<span class="scene-transform-stem" aria-hidden="true"></span><button type="button" class="scene-transform-handle scene-transform-rotate" data-scene-transform-handle="rotate" aria-label="Arraste para girar a peça; setas ajustam a rotação" title="Arraste para girar">'+icon('rotate',16)+'</button><button type="button" class="scene-transform-handle scene-transform-resize" data-scene-transform-handle="resize" aria-label="Arraste para redimensionar a peça; setas ajustam o tamanho" title="Arraste para redimensionar">↘</button>';
      stage.append(box);last='';
    }
    const css='left:'+(b.cx-r.left)+'px;top:'+(b.cy-r.top)+'px;width:'+Math.max(16,b.width)+'px;height:'+Math.max(16,b.height)+'px;transform:translate(-50%,-50%) rotate('+b.angle+'deg);';
    if(last!==css){box.style.cssText=css;last=css;}
    box.dataset.selectedId=object.id;box.classList.toggle('is-transforming',!!active);
    schedule();
  }
  const observer=typeof MutationObserver==='function'?new MutationObserver(schedule):null;
  observer?.observe(app,{childList:true,subtree:true});
  const persist=(id,patch)=>{
    const scene=getState().scene;
    if(scene.objects[id])store.updateSceneObject(id,patch);
    else store.updateScene({customObjects:scene.customObjects.map(o=>o.id===id?roomObjectPatch(o,patch,scene):o)});
  };
  const pointerDown=e=>{
    const handle=e.target?.closest?.('[data-scene-transform-handle]');if(!handle||!enabled()||active||e.button>0)return;
    const {stage,object,node}=selected(),b=node&&measure(node);
    if(!b||!transformHandleAllowed(object,node.dataset.bookMode))return;
    e.preventDefault();e.stopPropagation();
    const point={x:e.clientX,y:e.clientY},scene=getState().scene;
    const follower=scene.objects[object.id],followers=follower?scene.customObjects.filter(o=>roomAnchorTarget(o)===follower.id).map(o=>({object:o,node:[...stage.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===o.id)})):[];
    const books=follower?.id==='shelf'?shelfNotebookFollowers(scene.objects).map(o=>({object:o,node:[...stage.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===o.id)})):[];
    active={id:object.id,mode:handle.dataset.sceneTransformHandle,node,handle,object,scene,follower,followers,books,pointer:e.pointerId,pivot:b.pivot,initialRotation:finite(object.rotation),rawRotation:finite(object.rotation),angle:pointerAngle(b.pivot,point),initialScale:finite(object.scale,1),distance:distance(b.pivot,point),rotation:finite(object.rotation),scale:finite(object.scale,1),bounds:objectScaleBounds(object),moved:false};
    handle.setPointerCapture?.(e.pointerId);view.isDragging=true;schedule();
  };
  const pointerMove=e=>{
    if(!active||active.pointer!==e.pointerId)return;
    e.preventDefault();const a=active,point={x:e.clientX,y:e.clientY};
    if(a.mode==='rotate'){
      const angle=pointerAngle(a.pivot,point);a.rawRotation=rotationFromDrag(a.rawRotation,a.angle,angle,{snap:0});a.angle=angle;
      a.rotation=signedAngle(Math.round(a.rawRotation/(e.shiftKey?15:1))*(e.shiftKey?15:1));
    }else a.scale=scaleFromDrag(a.initialScale,a.distance,distance(a.pivot,point),a.bounds);
    a.moved ||= Math.abs(signedAngle(a.rotation-a.initialRotation))>=1||Math.abs(a.scale-a.initialScale)>.005;
    if(!a.moved)return;
    transformStyle(a.node,a.rotation,a.scale);
    if(a.follower&&a.mode==='resize'){
      const scene={...a.scene,objects:{...a.scene.objects,[a.id]:{...a.follower,scale:a.scale}}};
      for(const {object,node} of a.followers){if(!node)continue;const next=normalizeRoomPlacement(object,scene);node.style.left=next.x+'%';node.style.top=next.y+'%';}
      if(a.books.length){const objects=normalizeNotebookPlacements(scene.objects);for(const {object,node} of a.books){if(!node||!objects[object.id])continue;node.style.left=objects[object.id].x+'%';node.style.top=objects[object.id].y+'%';}}
    }
    schedule();
  };
  const finish=(e,cancel=false)=>{
    const a=active;if(!a||a.pointer!==e.pointerId)return;
    active=null;view.isDragging=false;
    if(!cancel&&a.moved){try{persist(a.id,a.mode==='rotate'?{rotation:a.rotation}:{scale:a.scale});showToast(a.mode==='rotate'?'Rotação salva.':'Tamanho salvo.');}catch(error){showToast(error.message||'Não foi possível salvar a transformação.');}}
    render();schedule();
  };
  const keyboard=e=>{
    const handle=e.target?.closest?.('[data-scene-transform-handle]');if(!handle||!enabled()||!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
    const {object,node}=selected();if(!transformHandleAllowed(object,node?.dataset?.bookMode))return;
    e.preventDefault();e.stopPropagation();const plus=['ArrowRight','ArrowUp'].includes(e.key),mode=handle.dataset.sceneTransformHandle;
    try{const bounds=objectScaleBounds(object);persist(object.id,mode==='rotate'?{rotation:signedAngle(finite(object.rotation)+(plus?1:-1)*(e.shiftKey?15:5))}:{scale:clamp(finite(object.scale,1)+(plus?.1:-.1),bounds.min,bounds.max)});render();schedule();requestAnimationFrame(()=>app.querySelector('[data-scene-transform-handle="'+mode+'"]')?.focus?.());}
    catch(error){showToast(error.message);}
  };
  const cancel=e=>finish(e,true),up=e=>finish(e,false);
  app.addEventListener('pointerdown',pointerDown,true);app.addEventListener('pointermove',pointerMove,{passive:false});app.addEventListener('pointerup',up);app.addEventListener('pointercancel',cancel);app.addEventListener('lostpointercapture',cancel);app.addEventListener('keydown',keyboard,true);
  schedule();
  return ()=>{observer?.disconnect();if(frame)cancelAnimationFrame(frame);remove();app.removeEventListener('pointerdown',pointerDown,true);app.removeEventListener('pointermove',pointerMove);app.removeEventListener('pointerup',up);app.removeEventListener('pointercancel',cancel);app.removeEventListener('lostpointercapture',cancel);app.removeEventListener('keydown',keyboard,true);active=null;};
}
