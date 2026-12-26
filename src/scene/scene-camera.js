
const WORLD_WIDTH_FACTOR=1.5;
const CAMERA_PRESETS={overview:{x:50,y:50,zoom:1,overview:true},desk:{x:50,y:50,zoom:1},shelf:{x:18,y:35,zoom:1.45},window:{x:83,y:34,zoom:1.45},board:{x:48,y:24,zoom:1.5}};
const PAN_ACTIONS={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
const equalCamera=(a,b)=>!!a.overview===!!b.overview&&Math.abs(a.x-b.x)<1e-6&&Math.abs(a.y-b.y)<1e-6&&Math.abs(a.zoom-b.zoom)<1e-6&&(a.tilt||0)===(b.tilt||0);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const number=(v,f)=>typeof v==='number'&&Number.isFinite(v)?v:f;
export const DEFAULT_SCENE_CAMERA=Object.freeze({x:50,y:50,zoom:1});
export function normalizeSceneCamera(input,wide=true,factor=WORLD_WIDTH_FACTOR){
  if(wide&&input?.overview===true)return {x:50,y:50,zoom:1,overview:true};
  const zoom=clamp(number(input?.zoom,1),1,2.2);
  const halfX=50/(zoom*(wide?Math.max(1,factor):1));
  const halfY=50/zoom;
  const tilt=wide?clamp(number(input?.tilt,0),-6,6):0;
  return {x:clamp(number(input?.x,50),halfX,100-halfX),y:clamp(number(input?.y,50),halfY,100-halfY),zoom,...(tilt?{tilt}:{})};
}
// The normal panorama follows the screen aspect, instead of stretching the
// furniture 50% wider even on already-wide laptop windows.
export function roomWorldFactor(width,height){
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return WORLD_WIDTH_FACTOR;
  return width<=760?Math.max(1.5,1.7*height/width):Math.max(1.12,2.16*height/width);
}
export function cameraFromAction(camera,action,wide=true,factor=WORLD_WIDTH_FACTOR,objects=null){
  const c=normalizeSceneCamera(camera,wide,factor);
  if(action==='overview')return wide?{x:50,y:50,zoom:1,overview:true}:c;
  if(Object.hasOwn(CAMERA_PRESETS,action)){
    const preset=CAMERA_PRESETS[action],id={shelf:'shelf',window:'window',board:'wall'}[action],fixture=objects?.[id];
    const visible=fixture&&fixture.visible!==false&&Number.isFinite(fixture.x)&&Number.isFinite(fixture.y);
    const height={shelf:.58,window:.44,board:.32}[action],target={shelf:.84,window:.73,board:.56}[action];
    let focus=visible?{x:fixture.x,y:fixture.y,zoom:Math.max(1,Math.min(preset.zoom,target/(height*Math.max(.65,number(fixture.scale,1)))))}:preset;
    if(factor>2.4&&action!=='desk')focus={...focus,y:50,zoom:Math.min(focus.zoom,1.04)};
    return normalizeSceneCamera(focus,wide,factor);
  }
  if(['tilt-left','tilt-right','tilt-reset'].includes(action)){if(!wide)return c;const base=c.overview?{x:50,y:50,zoom:1}:c;return normalizeSceneCamera({...base,tilt:action==='tilt-reset'?0:(base.tilt||0)+(action==='tilt-left'?-2:2)},wide,factor);}
  if(c.overview){if(action==='in')return normalizeSceneCamera({x:50,y:50,zoom:1.18},wide,factor);return c;}
  if(Object.hasOwn(PAN_ACTIONS,action)){const [dx,dy]=PAN_ACTIONS[action];return normalizeSceneCamera({...c,x:c.x+dx*12/c.zoom,y:c.y+dy*12/c.zoom},wide,factor);}
  return normalizeSceneCamera({...c,zoom:c.zoom+(action==='in'?.18:action==='out'?-.18:0)},wide,factor);
}
export function cameraFromDrag(camera,dx,dy,rect,wide=true,factor=WORLD_WIDTH_FACTOR){
  const c=normalizeSceneCamera(camera,wide,factor);
  if(c.overview||!rect?.width||!rect?.height)return c;
  const delta=inverseCameraDelta(dx,dy,rect.angle);
  return normalizeSceneCamera({...c,x:c.x-delta.x/rect.width*100,y:c.y-delta.y/rect.height*100},wide,factor);
}
// A direct drag turns the layered camera while panning; a dedicated grip allows
// finer angle-only changes. No scene-object position is modified.
export function cameraFromGesture(camera,dx,dy,rect,wide=true,factor=WORLD_WIDTH_FACTOR,mode='pan-orbit'){
 const original=normalizeSceneCamera(camera,wide,factor);
 if(!wide||!rect?.width||!rect?.height||!Number.isFinite(dx)||!Number.isFinite(dy))return original;
 if(Math.hypot(dx,dy)<.01)return original;
 const base=original.overview?{x:50,y:50,zoom:1}:original;
 const next=mode==='angle'?base:cameraFromDrag(base,dx,dy,rect,wide,factor);
 const delta=mode==='angle'?dx/14:-dx/30;
 const tilt=Math.round(clamp((base.tilt||0)+delta,-6,6)*10)/10;
 return normalizeSceneCamera({...next,tilt},wide,factor);
}
export function cameraVisualZoom(camera,aspect=1.6){
 const radians=Math.abs(camera?.tilt||0)*Math.PI/180,a=clamp(number(aspect,1.6),.3,4);
 return (camera?.zoom||1)*Math.max(Math.cos(radians)+Math.sin(radians)*a,Math.cos(radians)+Math.sin(radians)/a,1);
}
export function inverseCameraDelta(dx,dy,angle=0){
 const r=-number(angle,0)*Math.PI/180;
 return {x:dx*Math.cos(r)-dy*Math.sin(r),y:dx*Math.sin(r)+dy*Math.cos(r)};
}
// Use the currently painted transform, not a rotated bounding-box width,
// so dragging or dropping remains aligned to the cursor even during a tilt.
export function scenePointerSpace(world){
 const rect=world.getBoundingClientRect();
 if(!world.offsetWidth||!world.offsetHeight||typeof getComputedStyle!=='function')return rect;
 const matrix=getComputedStyle(world).transform.match(/^matrix\(([^)]+)\)$/);
 if(!matrix)return rect;
 const values=matrix[1].split(',').map(Number),scale=Math.hypot(values[0],values[1]);
 if(!scale||!Number.isFinite(scale))return rect;
 const width=world.offsetWidth*scale,height=world.offsetHeight*scale;
 const angle=Math.atan2(values[1],values[0])*180/Math.PI;
 return {left:rect.left+(rect.width-width)/2,top:rect.top+(rect.height-height)/2,width,height,angle};
}
export function cameraStyle(camera,wide=true,factor=WORLD_WIDTH_FACTOR,aspect=1.6){
  const c=normalizeSceneCamera(camera,wide,factor);
  return '--camera-x:'+c.x+'%;--camera-y:'+c.y+'%;--camera-zoom:'+c.zoom+';--camera-tilt:'+(c.tilt||0)+'deg;--camera-visual-zoom:'+cameraVisualZoom(c,aspect)+';';
}
export function cameraControlState(camera,action,wide=true,factor=WORLD_WIDTH_FACTOR,objects=null){
  const c=normalizeSceneCamera(camera,wide,factor),target=cameraFromAction(c,action,wide,factor,objects);
  return {pressed:Object.hasOwn(CAMERA_PRESETS,action)&&equalCamera(c,target),disabled:!Object.hasOwn(CAMERA_PRESETS,action)&&equalCamera(c,target)};
}
export function renderCameraControls(camera,wide=true,objects=null){
  const c=normalizeSceneCamera(camera,wide);
  const actions=[['overview','Geral'],['shelf','Estante'],['desk','Mesa'],['board','Mural'],['window','Janela']];
  const arrows=[['left','←','Olhar à esquerda'],['up','↑','Olhar para cima'],['down','↓','Olhar para baixo'],['right','→','Olhar à direita']];
  const btn=(id,label,aria='')=>{const state=cameraControlState(c,id,wide,WORLD_WIDTH_FACTOR,objects);return '<button type="button" data-action="scene-camera" data-camera="'+id+'" '+(aria?'aria-label="'+aria+'"':'')+(Object.hasOwn(CAMERA_PRESETS,id)?' aria-pressed="'+state.pressed+'"':'')+(state.disabled?' disabled':'')+'>'+label+'</button>';};
  return '<nav class="scene-camera-controls" aria-label="Explorar o ambiente"><div class="scene-camera-presets">'+actions.map(([id,label])=>btn(id,label)).join('')+'</div><div class="scene-camera-navigation"><div class="scene-camera-pan" role="group" aria-label="Mover a visão">'+arrows.map(([id,label,aria])=>btn(id,label,aria)).join('')+'</div><div class="scene-camera-zoom" role="group" aria-label="Ajustar aproximação">'+btn('out','−','Afastar câmera')+'<output aria-label="Zoom da visão" data-camera-readout aria-live="polite">'+(c.overview?'Geral':Math.round(c.zoom*100)+'%')+'</output>'+btn('in','+','Aproximar câmera')+'</div><div class="scene-camera-tilt" role="group" aria-label="Inclinar a câmera">'+btn('tilt-left','↶','Inclinar à esquerda')+'<output aria-label="Inclinação da câmera" data-camera-tilt-readout aria-live="polite">'+(c.tilt||0)+'°</output>'+btn('tilt-right','↷','Inclinar à direita')+btn('tilt-reset','0°','Nivelar câmera')+'</div><div class="scene-camera-drag-grip" data-camera-orbit-grip role="slider" tabindex="0" aria-label="Arraste para girar a câmera" aria-valuemin="-6" aria-valuemax="6" aria-valuenow="'+(c.tilt||0)+'" aria-valuetext="'+(c.tilt||0)+' graus" title="Arraste para a esquerda ou direita"><span aria-hidden="true">↔</span><small>Arraste para girar</small></div></div><small>Arraste o cenário para explorar; use a alça para girar.</small></nav>';
}
// Store broad panorama coordinates, then clamp the actual view to its responsive viewport.
export function normalizeStoredSceneCamera(input){return normalizeSceneCamera(input,true,6);}
export function sceneCameraFactor(root){const world=root?.querySelector?.('[data-scene-world]'),stage=world?.closest?.('.scene-stage');return stage?.clientWidth&&stage?.clientHeight?roomWorldFactor(stage.clientWidth,stage.clientHeight):world?.offsetWidth&&stage?.clientWidth?Math.max(1,world.offsetWidth/stage.clientWidth):WORLD_WIDTH_FACTOR;}
// Only update camera-related DOM. Replacing the world interrupts CSS transitions and keyboard focus.
export function applyCameraToView(root,input,wide=true,objects=null){
  const world=root.querySelector('[data-scene-world]');if(!world)return false;
  const stage=world.closest?.('.scene-stage');if(stage?.dataset)stage.dataset.viewOverview=String(wide&&input?.overview===true);
  const factor=sceneCameraFactor(root),c=normalizeSceneCamera(input,wide,factor);
  world.style.setProperty('--camera-x',c.x+'%');
  world.style.setProperty('--camera-y',c.y+'%');
  world.style.setProperty('--camera-zoom',String(c.zoom));
  world.style.setProperty('--camera-tilt',(c.tilt||0)+'deg');world.style.setProperty('--camera-visual-zoom',String(cameraVisualZoom(c,stage?.clientWidth&&stage?.clientHeight?stage.clientWidth/stage.clientHeight:1.6)));
  const tiltOutput=root.querySelector('[data-camera-tilt-readout]');if(tiltOutput&&tiltOutput.textContent!==(c.tilt||0)+'°')tiltOutput.textContent=(c.tilt||0)+'°';
  const grip=root.querySelector('[data-camera-orbit-grip]');if(grip?.setAttribute){grip.setAttribute('aria-valuenow',String(c.tilt||0));grip.setAttribute('aria-valuetext',(c.tilt||0)+' graus');}
  const output=root.querySelector('[data-camera-readout]');
  const readout=c.overview?'Geral':Math.round(c.zoom*100)+'%';if(output&&output.textContent!==readout)output.textContent=readout;
  for(const button of root.querySelectorAll('[data-action="scene-camera"][data-camera]')){
    const {pressed,disabled}=cameraControlState(c,button.dataset.camera,wide,factor,objects);
    button.disabled=disabled;
    if(button.hasAttribute('aria-pressed'))button.setAttribute('aria-pressed',String(pressed));
  }
  return true;
}
export function attachSceneCamera(app,{store,getState,view,render,commitCamera}){
  let active=null;
  const display=(p,c)=>applyCameraToView(app,c,p.wide,getState().scene.objects);
  const reset=(p)=>{if(p?.world){display(p,p.camera);p.world.classList.remove('is-camera-dragging');p.target?.classList?.remove('is-orbit-dragging');}view.isDragging=false;};
  const save=c=>commitCamera?commitCamera(c):store.updateScene({camera:c});
  app.addEventListener('pointerdown',e=>{
    if(active||view.route!=='desk'||view.modal||view.panel||e.button>0)return;
    const grip=e.target?.closest?.('[data-camera-orbit-grip]');
    if(!grip&&e.target?.closest?.('[data-scene-object],button,input,select,textarea,[data-action],[data-transform-handle],[data-floating-panel]'))return;
    const world=grip?app.querySelector('[data-scene-world]'):e.target?.closest?.('[data-scene-world]');if(!world)return;
    const scene=getState().scene,wide=scene.theme==='rose-layered';
    if(!wide)return;
    const rect=scenePointerSpace(world),factor=sceneCameraFactor(app),camera=normalizeSceneCamera(scene.camera,wide,factor);
    const target=grip||world;
    active={id:e.pointerId,world,target,camera,wide,factor,rect,x:e.clientX,y:e.clientY,moved:false,latest:camera,mode:grip?'angle':'pan-orbit'};
    target.setPointerCapture?.(e.pointerId);
  });
  app.addEventListener('pointermove',e=>{
    const p=active;if(!p||p.id!==e.pointerId)return;
    if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<7)return;
    p.moved=true;view.isDragging=true;p.world.classList.add('is-camera-dragging');p.target.classList.add('is-orbit-dragging');
    p.latest=cameraFromGesture(p.camera,e.clientX-p.x,e.clientY-p.y,p.rect,p.wide,p.factor,p.mode);
    display(p,p.latest);
  });
  app.addEventListener('pointerup',e=>{
    const p=active;if(!p||p.id!==e.pointerId)return;active=null;view.isDragging=false;
    p.world.classList.remove('is-camera-dragging');p.target.classList.remove('is-orbit-dragging');if(!p.moved)return;
    save(p.latest);
  });
  const cancel=e=>{if(active?.id===e.pointerId){reset(active);active=null;}};
  app.addEventListener('pointercancel',cancel);
  app.addEventListener('lostpointercapture',cancel);
  app.addEventListener('keydown',e=>{
    if(!e.target.closest?.('[data-camera-orbit-grip]')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','0'].includes(e.key))return;
    e.preventDefault();const scene=getState().scene,factor=sceneCameraFactor(app),base=normalizeSceneCamera(scene.camera,true,factor);
    const dir=['ArrowLeft','ArrowDown'].includes(e.key)?-1:1;
    const tilt=e.key==='Home'?-6:e.key==='End'?6:e.key==='0'?0:(base.tilt||0)+dir;
    save(normalizeSceneCamera({...base,overview:false,tilt},true,factor));
  });
}
