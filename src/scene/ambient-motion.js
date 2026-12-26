
const PHASES=new Set(['dawn','day','dusk','night']);
const groups={
 clear:new Set([0]),cloud:new Set([1,2,3]),fog:new Set([45,48]),
 rain:new Set([51,53,55,56,57,61,63,65,66,67,80,81,82]),
 snow:new Set([71,73,75,77,85,86]),storm:new Set([95,96,99])
};
function ambientWeatherKind(code){
  if(typeof code!=='number'||!Number.isInteger(code))return 'unknown';
  for(const [kind,codes] of Object.entries(groups))if(codes.has(code))return kind;
  return 'unknown';
}
function ambientState(at){
  return {phase:PHASES.has(at?.phase)?at.phase:'day',
    kind:at?.stale===true?'unknown':ambientWeatherKind(at?.reading?.code)};
}
function ambientRoomAttributes(at,disabled=false){
  const {phase,kind}=ambientState(at);
  return `data-ambient-phase="${phase}" data-ambient-weather="${kind}" data-ambient-off="${disabled===true?'1':'0'}"`;
}
function bounded(v,otherwise){return typeof v==='number'&&Number.isFinite(v)?Math.min(100,Math.max(0,v)):otherwise;}
function renderAmbientRoomLight(at,{disabled=false,windowObject}={}){
  // Geometry is attached to the window in world coordinates, not the panned viewport.
  const {phase,kind}=ambientState(at);
  const x=bounded(windowObject?.x,56),y=bounded(windowObject?.y,30);
  const hidden=windowObject?.visible===false;
  return `<div class="ambient-room-light" data-ambient-phase="${phase}" data-ambient-weather="${kind}" data-ambient-off="${disabled===true?'1':'0'}" data-ambient-window-hidden="${hidden?'1':'0'}" style="--ambient-x:${x}%;--ambient-y:${y}%" aria-hidden="true"><i class="ambient-window-glow"></i><i class="ambient-desk-reflection"></i></div>`;
}
// Call at the existing forecast/clock repaint, not another interval.
function syncAmbientRoom(stage,at){
  if(!stage?.dataset)return;
  const {phase,kind}=ambientState(at);
  stage.dataset.ambientPhase=phase;
  stage.dataset.ambientWeather=kind;
  stage.dataset.roomPhase=phase;
  const layer=stage.querySelector?.('.ambient-room-light');
  if(layer?.dataset){layer.dataset.ambientPhase=phase;layer.dataset.ambientWeather=kind;}
}
const attached=new WeakMap();
function attachAmbientMotion(app,doc=globalThis.document){
  if(!app?.classList||!doc?.addEventListener)return ()=>{};
  if(attached.has(app))return attached.get(app);
  // Pure CSS clocks do the rendering; no JS RAF, interval, observer, fetch, or per-element timer.
  function visibility(){app.classList.toggle('ambient-page-hidden',doc.visibilityState==='hidden'||doc.hidden===true);}
  visibility();
  doc.addEventListener('visibilitychange',visibility);
  const dispose=()=>{doc.removeEventListener('visibilitychange',visibility);app.classList.remove('ambient-page-hidden');attached.delete(app);};
  attached.set(app,dispose);
  return dispose;
}

export {ambientWeatherKind,ambientState,ambientRoomAttributes,renderAmbientRoomLight,syncAmbientRoom,attachAmbientMotion};
