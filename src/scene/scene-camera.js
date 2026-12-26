
const WORLD_WIDTH_FACTOR=1.5;
const CAMERA_PRESETS={desk:{x:50,y:50,zoom:1},shelf:{x:18,y:35,zoom:1.45},window:{x:83,y:34,zoom:1.45},board:{x:48,y:24,zoom:1.5}};
const PAN_ACTIONS={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
const equalCamera=(a,b)=>Math.abs(a.x-b.x)<1e-6&&Math.abs(a.y-b.y)<1e-6&&Math.abs(a.zoom-b.zoom)<1e-6;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const number=(v,f)=>typeof v==='number'&&Number.isFinite(v)?v:f;
export const DEFAULT_SCENE_CAMERA=Object.freeze({x:50,y:50,zoom:1});
export function normalizeSceneCamera(input,wide=true,factor=WORLD_WIDTH_FACTOR){
  const zoom=clamp(number(input?.zoom,1),1,2.2);
  const halfX=50/(zoom*(wide?Math.max(1,factor):1));
  const halfY=50/zoom;
  return {x:clamp(number(input?.x,50),halfX,100-halfX),y:clamp(number(input?.y,50),halfY,100-halfY),zoom};
}
export function cameraFromAction(camera,action,wide=true,factor=WORLD_WIDTH_FACTOR){
  const c=normalizeSceneCamera(camera,wide,factor);
  if(Object.hasOwn(CAMERA_PRESETS,action)){const preset=CAMERA_PRESETS[action];return normalizeSceneCamera(factor>2.4&&action!=='desk'?{...preset,y:50,zoom:1.04}:preset,wide,factor);}
  if(Object.hasOwn(PAN_ACTIONS,action)){const [dx,dy]=PAN_ACTIONS[action];return normalizeSceneCamera({...c,x:c.x+dx*12/c.zoom,y:c.y+dy*12/c.zoom},wide,factor);}
  return normalizeSceneCamera({...c,zoom:c.zoom+(action==='in'?.18:action==='out'?-.18:0)},wide,factor);
}
export function cameraFromDrag(camera,dx,dy,rect,wide=true,factor=WORLD_WIDTH_FACTOR){
  const c=normalizeSceneCamera(camera,wide,factor);
  if(!rect?.width||!rect?.height)return c;
  return normalizeSceneCamera({...c,x:c.x-dx/rect.width*100,y:c.y-dy/rect.height*100},wide,factor);
}
export function cameraStyle(camera,wide=true,factor=WORLD_WIDTH_FACTOR){
  const {x,y,zoom}=normalizeSceneCamera(camera,wide,factor);
  return '--camera-x:'+x+'%;--camera-y:'+y+'%;--camera-zoom:'+zoom+';';
}
export function cameraControlState(camera,action,wide=true,factor=WORLD_WIDTH_FACTOR){
  const c=normalizeSceneCamera(camera,wide,factor),target=cameraFromAction(c,action,wide,factor);
  return {pressed:Object.hasOwn(CAMERA_PRESETS,action)&&equalCamera(c,target),disabled:!Object.hasOwn(CAMERA_PRESETS,action)&&equalCamera(c,target)};
}
export function renderCameraControls(camera,wide=true){
  const c=normalizeSceneCamera(camera,wide);
  const actions=[['shelf','Estante'],['desk','Mesa'],['board','Mural'],['window','Janela']];
  const arrows=[['left','←','Olhar à esquerda'],['up','↑','Olhar para cima'],['down','↓','Olhar para baixo'],['right','→','Olhar à direita']];
  const btn=(id,label,aria='')=>{const state=cameraControlState(c,id,wide);return '<button type="button" data-action="scene-camera" data-camera="'+id+'" '+(aria?'aria-label="'+aria+'"':'')+(Object.hasOwn(CAMERA_PRESETS,id)?' aria-pressed="'+state.pressed+'"':'')+(state.disabled?' disabled':'')+'>'+label+'</button>';};
  return '<nav class="scene-camera-controls" aria-label="Explorar o ambiente"><div class="scene-camera-presets">'+actions.map(([id,label])=>btn(id,label)).join('')+'</div><div class="scene-camera-navigation"><div class="scene-camera-pan" role="group" aria-label="Mover a visão">'+arrows.map(([id,label,aria])=>btn(id,label,aria)).join('')+'</div><div class="scene-camera-zoom" role="group" aria-label="Ajustar aproximação">'+btn('out','−','Afastar câmera')+'<output aria-label="Zoom da visão" data-camera-readout aria-live="polite">'+Math.round(c.zoom*100)+'%</output>'+btn('in','+','Aproximar câmera')+'</div></div><small>Explore com as setas ou arraste o fundo.</small></nav>';
}
// Store broad panorama coordinates, then clamp the actual view to its responsive viewport.
export function normalizeStoredSceneCamera(input){return normalizeSceneCamera(input,true,6);}
export function sceneCameraFactor(root){const world=root?.querySelector?.('[data-scene-world]'),stage=world?.closest?.('.scene-stage');return world?.offsetWidth&&stage?.clientWidth?Math.max(WORLD_WIDTH_FACTOR,world.offsetWidth/stage.clientWidth):WORLD_WIDTH_FACTOR;}
// Only update camera-related DOM. Replacing the world interrupts CSS transitions and keyboard focus.
export function applyCameraToView(root,input,wide=true){
  const factor=sceneCameraFactor(root),c=normalizeSceneCamera(input,wide,factor),world=root.querySelector('[data-scene-world]');
  if(!world)return false;
  world.style.setProperty('--camera-x',c.x+'%');
  world.style.setProperty('--camera-y',c.y+'%');
  world.style.setProperty('--camera-zoom',String(c.zoom));
  const output=root.querySelector('[data-camera-readout]');
  if(output&&output.textContent!==Math.round(c.zoom*100)+'%')output.textContent=Math.round(c.zoom*100)+'%';
  for(const button of root.querySelectorAll('[data-action="scene-camera"][data-camera]')){
    const {pressed,disabled}=cameraControlState(c,button.dataset.camera,wide,factor);
    button.disabled=disabled;
    if(button.hasAttribute('aria-pressed'))button.setAttribute('aria-pressed',String(pressed));
  }
  return true;
}
export function attachSceneCamera(app,{store,getState,view,render,commitCamera}){
  let active=null;
  const reset=(p)=>{if(p?.world){p.world.style.cssText=cameraStyle(p.camera,p.wide,p.factor);p.world.classList.remove('is-camera-dragging');}view.isDragging=false;};
  app.addEventListener('pointerdown',e=>{
    if(active||view.decorate||view.route!=='desk'||view.modal||view.panel||e.button>0||e.target?.closest?.('[data-scene-object],button,input,select,textarea,[data-action]'))return;
    const world=e.target?.closest?.('[data-scene-world]');if(!world)return;
    const scene=getState().scene,wide=scene.theme==='rose-layered';
    if(!wide)return;
    const rect=world.getBoundingClientRect(),factor=sceneCameraFactor(app),camera=normalizeSceneCamera(scene.camera,wide,factor);
    active={id:e.pointerId,world,camera,wide,factor,rect,x:e.clientX,y:e.clientY,moved:false,latest:camera};
    world.setPointerCapture?.(e.pointerId);
  });
  app.addEventListener('pointermove',e=>{
    const p=active;if(!p||p.id!==e.pointerId)return;
    if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<7)return;
    p.moved=true;view.isDragging=true;p.world.classList.add('is-camera-dragging');
    p.latest=cameraFromDrag(p.camera,e.clientX-p.x,e.clientY-p.y,p.rect,p.wide,p.factor);
    p.world.style.cssText=cameraStyle(p.latest,p.wide,p.factor);
  });
  app.addEventListener('pointerup',e=>{
    const p=active;if(!p||p.id!==e.pointerId)return;active=null;view.isDragging=false;
    p.world.classList.remove('is-camera-dragging');if(!p.moved)return;
    if(commitCamera)commitCamera(p.latest);else store.updateScene({camera:p.latest});
  });
  app.addEventListener('pointercancel',e=>{if(active?.id===e.pointerId){reset(active);active=null;}});
}
