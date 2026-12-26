
const WORLD_WIDTH_FACTOR=1.5;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const number=(v,f)=>typeof v==='number'&&Number.isFinite(v)?v:f;
export const DEFAULT_SCENE_CAMERA=Object.freeze({x:50,y:50,zoom:1});
export function normalizeSceneCamera(input,wide=true){
  const zoom=clamp(number(input?.zoom,1),1,2.2);
  const halfX=50/(zoom*(wide?WORLD_WIDTH_FACTOR:1));
  const halfY=50/zoom;
  return {x:clamp(number(input?.x,50),halfX,100-halfX),y:clamp(number(input?.y,50),halfY,100-halfY),zoom};
}
export function cameraFromAction(camera,action,wide=true){
  const c=normalizeSceneCamera(camera,wide);
  const presets={desk:{x:50,y:50,zoom:1},shelf:{x:18,y:35,zoom:1.45},window:{x:83,y:34,zoom:1.45},board:{x:48,y:24,zoom:1.5}};
  return Object.hasOwn(presets,action)?normalizeSceneCamera(presets[action],wide):normalizeSceneCamera({...c,zoom:c.zoom+(action==='in'?.18:action==='out'?-.18:0)},wide);
}
export function cameraFromDrag(camera,dx,dy,rect,wide=true){
  const c=normalizeSceneCamera(camera,wide);
  if(!rect?.width||!rect?.height)return c;
  return normalizeSceneCamera({...c,x:c.x-dx/rect.width*100,y:c.y-dy/rect.height*100},wide);
}
export function cameraStyle(camera,wide=true){
  const {x,y,zoom}=normalizeSceneCamera(camera,wide);
  return '--camera-x:'+x+'%;--camera-y:'+y+'%;--camera-zoom:'+zoom+';';
}
export function renderCameraControls(camera,wide=true){
  const c=normalizeSceneCamera(camera,wide);
  const actions=[['shelf','Estante'],['desk','Mesa'],['board','Mural'],['window','Janela']];
  return '<nav class="scene-camera-controls" aria-label="Explorar o ambiente"><div class="scene-camera-presets">'+actions.map(([id,label])=>'<button type="button" data-action="scene-camera" data-camera="'+id+'">'+label+'</button>').join('')+'</div><div class="scene-camera-zoom"><button type="button" data-action="scene-camera" data-camera="out" aria-label="Afastar câmera" '+(c.zoom<=1?'disabled':'')+'>−</button><output aria-label="Zoom da visão">'+Math.round(c.zoom*100)+'%</output><button type="button" data-action="scene-camera" data-camera="in" aria-label="Aproximar câmera" '+(c.zoom>=2.2?'disabled':'')+'>+</button></div><small>Arraste o fundo para olhar em volta.</small></nav>';
}
export function attachSceneCamera(app,{store,getState,view,render}){
  let active=null;
  const reset=(p)=>{if(p?.world){p.world.style.cssText=cameraStyle(p.camera,p.wide);p.world.classList.remove('is-camera-dragging');}view.isDragging=false;};
  app.addEventListener('pointerdown',e=>{
    if(active||view.decorate||view.route!=='desk'||view.modal||view.panel||e.button>0||e.target?.closest?.('[data-scene-object],button,input,select,textarea,[data-action]'))return;
    const world=e.target?.closest?.('[data-scene-world]');if(!world)return;
    const scene=getState().scene,wide=scene.theme==='rose-layered';
    if(!wide)return;
    const rect=world.getBoundingClientRect(),camera=normalizeSceneCamera(scene.camera,wide);
    active={id:e.pointerId,world,camera,wide,rect,x:e.clientX,y:e.clientY,moved:false,latest:camera};
    world.setPointerCapture?.(e.pointerId);
  });
  app.addEventListener('pointermove',e=>{
    const p=active;if(!p||p.id!==e.pointerId)return;
    if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<7)return;
    p.moved=true;view.isDragging=true;p.world.classList.add('is-camera-dragging');
    p.latest=cameraFromDrag(p.camera,e.clientX-p.x,e.clientY-p.y,p.rect,p.wide);
    p.world.style.cssText=cameraStyle(p.latest,p.wide);
  });
  app.addEventListener('pointerup',e=>{
    const p=active;if(!p||p.id!==e.pointerId)return;active=null;view.isDragging=false;
    p.world.classList.remove('is-camera-dragging');if(!p.moved)return;
    store.updateScene({camera:p.latest});
  });
  app.addEventListener('pointercancel',e=>{if(active?.id===e.pointerId){reset(active);active=null;}});
}
