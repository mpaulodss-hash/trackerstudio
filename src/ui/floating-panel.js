/**
 * Viewport-bound panel geometry and presentation. This is UI-only state:
 * the layout preference key contains coordinates, dimensions and expansion
 * flags for a small fixed list of panel types; no record contents or IDs.
 */
export const FLOATING_PANEL_STORAGE_KEY='tracker-studio:panel-layout:v1';
const configs=Object.freeze({
 drawer:{width:410,minWidth:310,minHeight:220,mode:'right'},
 side:{width:410,minWidth:300,minHeight:220,mode:'right'},
 organizer:{width:445,minWidth:310,minHeight:240,mode:'right'},
 modal:{width:540,minWidth:300,minHeight:200,mode:'center'},
 cover:{width:1050,minWidth:365,minHeight:245,mode:'center'},
 photo:{width:1050,minWidth:365,minHeight:245,mode:'center'},
 object:{width:1050,minWidth:365,minHeight:245,mode:'center'},
 tracker:{width:680,minWidth:300,minHeight:240,mode:'center'},
 backup:{width:610,minWidth:300,minHeight:230,mode:'center'},
 onboarding:{width:900,minWidth:340,minHeight:250,mode:'center'},
 journal:{width:330,minWidth:290,minHeight:240,mode:'right'}
});
const finite=(v,f)=>typeof v==='number'&&Number.isFinite(v)?v:f;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
function safeConfig(kind){return Object.hasOwn(configs,kind)?configs[kind]:configs.modal;}
export function normalizePanelViewport(raw={}){
 return {x:Math.round(clamp(finite(raw.x,0),-20000,20000)),y:Math.round(clamp(finite(raw.y,0),-20000,20000)),width:Math.max(1,Math.round(clamp(finite(raw.width,1200),1,20000))),height:Math.max(1,Math.round(clamp(finite(raw.height,800),1,20000)))};
}
export function isMobilePanelViewport(raw){return normalizePanelViewport(raw).width<=760;}
function bounds(raw,gutter){
 const v=normalizePanelViewport(raw),g=Math.max(0,Math.min(gutter,Math.floor((v.width-1)/2),Math.floor((v.height-1)/2)));
 return {left:v.x+g,top:v.y+g,width:v.width-2*g,height:v.height-2*g};
}
/** Ensure *all* edges remain visible, including when the keyboard shrinks or
 * the screen is rotated. Tiny viewports reduce the normal minimum size. */
export function clampPanelRect(rect={},rawViewport={},kind='modal',gutter=8){
 const b=bounds(rawViewport,gutter),c=safeConfig(kind);
 const width=clamp(Math.round(finite(rect.width,c.width)),Math.min(c.minWidth,b.width),b.width);
 const height=clamp(Math.round(finite(rect.height,c.minHeight)),Math.min(c.minHeight,b.height),b.height);
 return {x:clamp(Math.round(finite(rect.x,b.left)),b.left,b.left+b.width-width),y:clamp(Math.round(finite(rect.y,b.top)),b.top,b.top+b.height-height),width,height};
}
export function expandedPanelRect(rawViewport={},kind='modal'){
 const b=bounds(rawViewport,8);
 return clampPanelRect({x:b.left,y:b.top,width:b.width,height:b.height},rawViewport,kind,8);
}
export function defaultPanelRect(kind,rawViewport={},naturalHeight){
 const v=normalizePanelViewport(rawViewport),c=safeConfig(kind),mobile=isMobilePanelViewport(v),b=bounds(v,8);
 if(mobile){
  const isRoomDrawer=kind==='drawer'||kind==='journal';
  const gap=kind==='drawer'&&v.height>=445?68:8; // keep the desk camera controls accessible
  const height=isRoomDrawer?Math.min(b.height-gap+8,Math.max(200,Math.round(v.height*.53))):Math.min(b.height,Math.max(c.minHeight,Math.min(Math.round(v.height*.88),finite(naturalHeight,v.height*.88))));
  return clampPanelRect({x:b.left,y:v.y+v.height-gap-height,width:b.width,height},v,kind,8);
 }
 if(c.mode==='right'){
  const drawer=kind==='drawer'||kind==='journal', top=drawer?Math.min(116,Math.max(12,Math.round(v.height*.18))):12;
  const width=Math.min(c.width,b.width),height=Math.max(c.minHeight,v.height-top-18);
  return clampPanelRect({x:v.x+v.width-width-18,y:v.y+top,width,height},v,kind,8);
 }
 const width=Math.min(c.width,v.width-32),height=Math.min(v.height-32,Math.max(c.minHeight,finite(naturalHeight,v.height-32)));
 return clampPanelRect({x:v.x+(v.width-width)/2,y:v.y+(v.height-height)/2,width,height},v,kind,8);
}
export function adjustPanelRect(start,delta={},mode='move',rawViewport={},kind='modal'){
 const dx=finite(delta.x,0),dy=finite(delta.y,0);
 return clampPanelRect(mode==='resize'?{...start,width:start.width+dx,height:start.height+dy}:{...start,x:start.x+dx,y:start.y+dy},rawViewport,kind,8);
}
function cleanRect(rect){
 if(!rect||!['x','y','width','height'].every(k=>typeof rect[k]==='number'&&Number.isFinite(rect[k])))return null;
 if(rect.width<=0||rect.height<=0)return null;
 return {x:Math.round(clamp(rect.x,-20000,20000)),y:Math.round(clamp(rect.y,-20000,20000)),width:Math.round(clamp(rect.width,1,20000)),height:Math.round(clamp(rect.height,1,20000))};
}
/** Whitelist only presentation values; corrupted/storage-unavailable preferences
 * are ignored. This key never enters application records or backups. */
export function normalizePanelPreferences(raw){
 const out={version:1,panels:{}};
 if(raw?.version!==1||!raw.panels||typeof raw.panels!=='object')return out;
 for(const key of Object.keys(configs)){
  const pref=raw.panels[key];if(!pref||typeof pref!=='object')continue;
  const next={};
  if(pref.desktop&&typeof pref.desktop==='object'){
   const rect=cleanRect(pref.desktop.rect);
   const expanded=typeof pref.desktop.expanded==='boolean'?pref.desktop.expanded:undefined;
   const docked=key==='journal'&&typeof pref.desktop.docked==='boolean'?pref.desktop.docked:undefined;
   if(rect||expanded!==undefined||docked!==undefined)next.desktop={...(rect?{rect}:{}),...(expanded!==undefined?{expanded}:{}),...(docked!==undefined?{docked}:{})};
  }
  if(pref.mobile&&typeof pref.mobile.expanded==='boolean')next.mobile={expanded:pref.mobile.expanded};
  if(Object.keys(next).length)out.panels[key]=next;
 }
 return out;
}
const PANEL_SELECTOR='.room-edit-drawer,.side-panel,.modal-card,.theme-onboarding-panel,.journal-inspector';
function panelKind(panel){
 if(panel.matches('.room-edit-drawer'))return 'drawer';
 if(panel.matches('.book-placement-panel'))return 'organizer';
 if(panel.matches('.side-panel'))return 'side';
 if(panel.matches('.theme-onboarding-panel'))return 'onboarding';
 if(panel.matches('.cover-atelier-modal'))return 'cover';
 if(panel.matches('.photo-import-modal'))return 'photo';
 if(panel.matches('.object-studio-modal'))return 'object';
 if(panel.matches('.tracker-modal'))return 'tracker';
 if(panel.matches('.backup-modal'))return 'backup';
 if(panel.matches('.journal-inspector'))return 'journal';
 return 'modal';
}
const headerSelector='.room-edit-drawer-head,.side-panel-head,.modal-head,.theme-onboarding-heading,.fp-journal-heading';
function viewportOf(win){const v=win.visualViewport;return normalizePanelViewport(v?{x:v.offsetLeft,y:v.offsetTop,width:v.width,height:v.height}:{x:0,y:0,width:win.innerWidth,height:win.innerHeight});}
function rectOf(panel){const r=panel.getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height};}
function focusable(panel){
 return [...panel.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(n=>n.tabIndex>=0&&!n.hidden&&!n.closest('[hidden],[inert]')&&n.getClientRects().length>0&&panel.ownerDocument.defaultView.getComputedStyle(n).visibility!=='hidden');
}
function control(doc,action,text,label){
 const b=doc.createElement('button');b.type='button';b.dataset.fpAction=action;b.className='fp-control fp-control-'+action;b.textContent=text;b.setAttribute('aria-label',label);b.title=label;
 return b;
}
function portalDrawer(panel,app){const shell=app.querySelector('.app-shell');if(shell&&panel.parentElement!==shell){shell.append(panel);panel.dataset.fpPortaled='true';}}
export function attachFloatingPanels(app,{storage}={}){
 const doc=app?.ownerDocument,win=doc?.defaultView;
 if(!doc||!win||!app.addEventListener)return {refresh(){},destroy(){}};
 let prefs=normalizePanelPreferences(),activeDrag=null,currentTop=null,refreshQueued=false,returnTarget=null;
 // Storage access may itself throw in private/restricted WebViews.
 const getStorage=()=>storage??win.localStorage;
 try{prefs=normalizePanelPreferences(JSON.parse(getStorage().getItem(FLOATING_PANEL_STORAGE_KEY)||'null'));}catch{}
 const persist=()=>{try{getStorage().setItem(FLOATING_PANEL_STORAGE_KEY,JSON.stringify(prefs));}catch{}};
 // Keep a placeholder for the notebook inspector only while it is detached.
 // All editor events continue to bubble to app; the book/page object itself is unchanged.
 const journalOrigins=new WeakMap();
 function portalJournal(panel,docked){
  const prior=journalOrigins.get(panel);
  if(docked){
   if(prior?.marker.isConnected){prior.marker.replaceWith(panel);prior.parent.classList.remove('fp-inspector-detached');journalOrigins.delete(panel);}
   return;
  }
  const parent=panel.closest('.journal-layout'),shell=app.querySelector('.app-shell');
  if(parent&&shell&&!prior){
   const marker=doc.createComment('journal inspector dock');panel.replaceWith(marker);parent.classList.add('fp-inspector-detached');journalOrigins.set(panel,{marker,parent});shell.append(panel);
  }
 }
 const getMode=()=>isMobilePanelViewport(viewportOf(win))?'mobile':'desktop';
 const preference=(kind,mode=getMode())=>prefs.panels[kind]?.[mode]||{};
 function write(kind,mode,patch){
  const old=prefs.panels[kind]||{};prefs=normalizePanelPreferences({version:1,panels:{...prefs.panels,[kind]:{...old,[mode]:{...old[mode],...patch}}}});persist();
 }
 function layout(panel,options={}){
  const kind=panel.dataset.fpKind,v=viewportOf(win),mode=getMode(),p=preference(kind,mode);
  const expanded=!!p.expanded;
  // Journal inspector keeps its original side-by-side edit layout until explicitly detached.
  const docked=kind==='journal'&&mode==='desktop'&&!expanded&&p.docked!==false&&!p.rect;
  // On mobile the journal inspector is initially docked in document flow as well;
  // expanding it intentionally makes a full-height sheet, and restoring gives flow back.
  const mobileJournalDock=kind==='journal'&&mode==='mobile'&&!expanded;
  panel.classList.toggle('fp-docked',docked||mobileJournalDock);
  panel.dataset.fpMode=mode;panel.dataset.fpExpanded=String(expanded);panel.dataset.fpShort=String(v.height<465);
  panel.dataset.fpLayout=docked||mobileJournalDock?'docked':'managed';
  if(kind==='journal')portalJournal(panel,docked||mobileJournalDock);
  if(!(docked||mobileJournalDock)){
   const natural=finite(Number(panel.dataset.fpNaturalHeight),v.height-32);
   const rect=options.rect?clampPanelRect(options.rect,v,kind):expanded?expandedPanelRect(v,kind):mode==='desktop'&&p.rect?clampPanelRect(p.rect,v,kind):defaultPanelRect(kind,v,natural);
   for(const [key,val] of Object.entries(rect))panel.style.setProperty('--fp-'+key,val+'px');
  }else for(const key of ['x','y','width','height'])panel.style.removeProperty('--fp-'+key);
  const toggle=panel.querySelector('[data-fp-action="expand"]');
  if(toggle){toggle.textContent=expanded?'↙ Retrair':'⤢ Expandir';toggle.setAttribute('aria-label',expanded?'Retrair caixa para tamanho anterior':'Expandir caixa');toggle.setAttribute('aria-pressed',String(expanded));toggle.title=toggle.getAttribute('aria-label');}
  for(const action of ['move','resize','reset']){
   const b=panel.querySelector('[data-fp-action="'+action+'"]');if(b)b.hidden=mode==='mobile'||(expanded&&action!=='reset');
  }
  const head=panel.querySelector(headerSelector),foot=panel.querySelector('.modal-actions,.theme-onboarding-footer');
  if(head)panel.style.setProperty('--fp-head-height',Math.ceil(head.getBoundingClientRect().height)+'px');
  if(foot)panel.style.setProperty('--fp-foot-height',Math.ceil(foot.getBoundingClientRect().height)+'px');
 }
 function mount(panel){
  const kind=panelKind(panel);
  if(!panel.dataset.fpKind){
   const natural=Math.max(panel.scrollHeight,panel.getBoundingClientRect().height);
   panel.dataset.fpNaturalHeight=String(Math.round(natural||safeConfig(kind).minHeight));
   panel.dataset.fpKind=kind;panel.dataset.floatingPanel=kind;panel.classList.add('fp-panel');
   if(kind==='side'&&!panel.hasAttribute('role')){panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');}
   if(!panel.hasAttribute('tabindex'))panel.tabIndex=-1;
  }
  if(kind==='drawer')portalDrawer(panel,app);
  let head=panel.querySelector(headerSelector);
  if(!head&&kind==='journal'){
   head=doc.createElement('div');head.className='fp-journal-heading';const title=doc.createElement('strong');title.textContent='Ferramentas da folha';head.append(title);panel.prepend(head);
  }
  if(panel.getAttribute('role')==='dialog'&&!panel.hasAttribute('aria-labelledby')&&!panel.hasAttribute('aria-label'))panel.setAttribute('aria-label',head?.querySelector('h2,h3,strong')?.textContent?.trim()||'Caixa de edição');
  if(head&&!head.querySelector('.fp-tools')){
   const tools=doc.createElement('div');tools.className='fp-tools';tools.setAttribute('role','group');tools.setAttribute('aria-label','Ajustar caixa de edição');
   tools.append(control(doc,'move','✥','Mover caixa: arraste ou use as setas do teclado'),control(doc,'resize','↘','Redimensionar caixa: arraste ou use as setas do teclado'),control(doc,'expand','⤢ Expandir','Expandir caixa'),control(doc,'reset','↺','Restaurar posição e tamanho padrão'));
   head.append(tools);
  }
  layout(panel);
 }
 let mountedKeys=new Set(),scrolls=new Map();
 function refresh(){
  // Ignore hidden inactive surfaces. Reparenting an editor retains its existing form
  // fields and delegated app handlers, but removes the scene's touch-action:none.
  const panels=[...app.querySelectorAll(PANEL_SELECTOR)];const keys=new Set();
  for(const panel of panels){
   const wasMounted=!!panel.dataset.fpKind;mount(panel);const key=panel.dataset.fpKind;keys.add(key);
   if(!wasMounted&&mountedKeys.has(key)&&key!=='drawer'&&key!=='journal'&&scrolls.has(key))panel.scrollTop=scrolls.get(key);
  }
  for(const key of mountedKeys)if(!keys.has(key))scrolls.delete(key);
  mountedKeys=keys;
  // Modal-on-modal ordering: onboarding > app dialog > book/side panel. Drawer
  // and journal inspector are nonmodal so the room/page stays interactive.
  const top=app.querySelector('.theme-onboarding-panel')||[...app.querySelectorAll('.modal-card')].at(-1)||app.querySelector('.side-panel[aria-modal="true"]');
  const topKey=top?.dataset.fpKind||null;
  if(top&&topKey!==currentTop&&!top.contains(doc.activeElement)){
   try{top.focus({preventScroll:true});}catch{}
  }
  if(!top&&currentTop&&!app.contains(doc.activeElement)&&returnTarget){
   const attrs=returnTarget.attrs;
   const matches=[...app.querySelectorAll('button,a,[tabindex="0"]')].filter(n=>attrs.every(([key,value])=>n.getAttribute(key)===value)&&!n.disabled&&!n.closest('[hidden],[inert]')&&n.getClientRects().length);
   const origin=returnTarget.id?doc.getElementById(returnTarget.id):matches[0];
   if(origin&&app.contains(origin)&&origin.getClientRects().length)try{origin.focus({preventScroll:true});}catch{}
  }
  if(!top&&currentTop)returnTarget=null;currentTop=topKey;
 }
 const rememberOrigin=event=>{
  if(currentTop)return;
  const n=event.target?.closest?.('button,a,[tabindex="0"]');if(!n||n.closest('.fp-panel[aria-modal="true"]'))return;
  const attrs=['data-action','data-book-action','data-theme-onboarding-open','data-room-asset-action','data-life-tab','data-route','data-panel','data-id','data-book-id'].filter(key=>n.hasAttribute(key)).map(key=>[key,n.getAttribute(key)]);
  if(n.id||attrs.length)returnTarget={id:n.id||null,attrs};
 };
 // The two quick-control popovers must remain in the gesture canvas for
 // compatibility with the existing selection/camera handlers. On a very
 // short touch screen its touch-action:none suppresses native scroll;
 // forward deliberate scroll gestures only within an overflowing popover.
 let quickTouch=null;
 const onQuickTouchStart=e=>{
  if(e.touches.length!==1){quickTouch=null;return;}
  const box=e.target?.closest?.('.selection-toolbar,.scene-camera-navigation,.room-camera-dock .scene-camera-controls');
  if(!box||(box.scrollHeight<=box.clientHeight+2&&box.scrollWidth<=box.clientWidth+2))return;
  const t=e.touches[0];quickTouch={box,id:t.identifier,x:t.clientX,y:t.clientY,sx:box.scrollLeft,sy:box.scrollTop,moved:false};
 };
 const onQuickTouchMove=e=>{
  const d=quickTouch;if(!d||!d.box.isConnected)return;
  const t=[...e.touches].find(p=>p.identifier===d.id);if(!t)return;
  const x=t.clientX-d.x,y=t.clientY-d.y;
  if(!d.moved&&Math.hypot(x,y)<6)return;
  d.moved=true;if(e.cancelable)e.preventDefault();e.stopPropagation();
  d.box.scrollLeft=d.sx-x;d.box.scrollTop=d.sy-y;
 };
 const onQuickTouchEnd=()=>{quickTouch=null;};
 const onScroll=e=>{const panel=e.target;if(panel?.dataset?.fpKind)scrolls.set(panel.dataset.fpKind,panel.scrollTop);};
 function updateViewport(){
  for(const panel of app.querySelectorAll(PANEL_SELECTOR))if(panel.dataset.fpKind)layout(panel);
 }
 function activePanel(event){return event.target?.closest?.('.fp-panel');}
 const onClick=event=>{
  const btn=event.target?.closest?.('[data-fp-action]');if(!btn)return;
  const panel=activePanel(event);if(!panel)return;
  event.preventDefault();event.stopPropagation();
  const kind=panel.dataset.fpKind,mode=getMode(),action=btn.dataset.fpAction,p=preference(kind,mode);
  if(action==='expand'){
   const patch={expanded:!p.expanded};
   if(!p.expanded&&mode==='desktop'&&panel.dataset.fpLayout==='managed')patch.rect=rectOf(panel);
   write(kind,mode,patch);layout(panel);btn.focus({preventScroll:true});
  }else if(action==='reset'){
   write(kind,mode,{rect:null,expanded:false,...(kind==='journal'?{docked:true}:{})});layout(panel);btn.focus({preventScroll:true});
  }
 };
 function beginFloatingJournal(panel,kind){
  if(kind==='journal'&&panel.dataset.fpLayout==='docked'){
   const p=preference(kind,'desktop');write(kind,'desktop',{rect:p.rect||defaultPanelRect(kind,viewportOf(win)),expanded:false,docked:false});layout(panel);
  }
 }
 const onPointerDown=event=>{
  const btn=event.target?.closest?.('[data-fp-action="move"],[data-fp-action="resize"]');
  if(!btn||activeDrag||getMode()!=='desktop'||event.button!==0||event.isPrimary===false)return;
  const panel=activePanel(event);if(!panel||panel.dataset.fpExpanded==='true')return;
  event.preventDefault();event.stopPropagation();btn.focus({preventScroll:true});
  const kind=panel.dataset.fpKind;beginFloatingJournal(panel,kind);
  activeDrag={panel,kind,mode:btn.dataset.fpAction,pointer:event.pointerId,handle:btn,start:rectOf(panel),x:event.clientX,y:event.clientY};
  panel.classList.add('fp-dragging');btn.setPointerCapture?.(event.pointerId);
 };
 const onPointerMove=event=>{
  const d=activeDrag;if(!d||event.pointerId!==d.pointer)return;
  event.preventDefault();if(!d.panel.isConnected){activeDrag=null;return;}
  d.next=adjustPanelRect(d.start,{x:event.clientX-d.x,y:event.clientY-d.y},d.mode,viewportOf(win),d.kind);layout(d.panel,{rect:d.next});
 };
 function finishPointer(event,commit=true){
  const d=activeDrag;if(!d||event.pointerId!==d.pointer)return;
  activeDrag=null;d.panel.classList.remove('fp-dragging');
  if(d.handle.hasPointerCapture?.(d.pointer))d.handle.releasePointerCapture(d.pointer);
  if(commit&&d.next)write(d.kind,'desktop',{rect:d.next,expanded:false,...(d.kind==='journal'?{docked:false}:{})});
  if(d.panel.isConnected)layout(d.panel);
 }
 const onPointerUp=event=>finishPointer(event,true),onPointerCancel=event=>finishPointer(event,false);
 const onKeyDown=event=>{
  if(event.key==='Escape'&&activeDrag){event.preventDefault();event.stopPropagation();finishPointer({pointerId:activeDrag.pointer},false);return;}
  const btn=event.target?.closest?.('[data-fp-action="move"],[data-fp-action="resize"]');
  if(btn&&getMode()==='desktop'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
   const panel=activePanel(event);if(!panel||panel.dataset.fpExpanded==='true')return;
   event.preventDefault();event.stopPropagation();
   const kind=panel.dataset.fpKind;beginFloatingJournal(panel,kind);const step=event.shiftKey?40:12;
   const next=adjustPanelRect(rectOf(panel),{x:event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0,y:event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0},btn.dataset.fpAction,viewportOf(win),kind);
   write(kind,'desktop',{rect:next,expanded:false,...(kind==='journal'?{docked:false}:{})});layout(panel);return;
  }
  if(event.key==='Tab'){
   const top=app.querySelector('.theme-onboarding-panel')||[...app.querySelectorAll('.modal-card')].at(-1)||app.querySelector('.side-panel[aria-modal="true"]');
   if(!top)return;const items=focusable(top);
   if(!items.length){event.preventDefault();top.focus({preventScroll:true});return;}
   const first=items[0],last=items.at(-1),active=doc.activeElement;
   if(!top.contains(active)||(event.shiftKey&&(active===first||active===top))||(!event.shiftKey&&active===last)){
    event.preventDefault();(event.shiftKey?last:first).focus();
   }
  }
 };
 const observer=typeof win.MutationObserver==='function'?new win.MutationObserver(records=>{
  // React only to replaced mounted UI; adding our own control nodes or moving
  // an already mounted drawer must not create an endless observer loop.
  if(!records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&((n.matches?.(PANEL_SELECTOR)&&!n.dataset.fpKind)||n.querySelector?.(PANEL_SELECTOR)))))return;
  if(!refreshQueued){refreshQueued=true;win.queueMicrotask(()=>{refreshQueued=false;refresh();});}
 }):null;
 observer?.observe(app,{childList:true,subtree:true});
 app.addEventListener('touchstart',onQuickTouchStart,{capture:true,passive:true});app.addEventListener('touchmove',onQuickTouchMove,{capture:true,passive:false});app.addEventListener('touchend',onQuickTouchEnd,true);app.addEventListener('touchcancel',onQuickTouchEnd,true);
 app.addEventListener('focusin',rememberOrigin,true);app.addEventListener('pointerdown',rememberOrigin,true);
 app.addEventListener('click',onClick,true);app.addEventListener('pointerdown',onPointerDown,true);app.addEventListener('keydown',onKeyDown,true);app.addEventListener('scroll',onScroll,true);
 win.addEventListener('pointermove',onPointerMove,{passive:false});win.addEventListener('pointerup',onPointerUp);win.addEventListener('pointercancel',onPointerCancel);
 win.addEventListener('resize',updateViewport);win.visualViewport?.addEventListener('resize',updateViewport);win.visualViewport?.addEventListener('scroll',updateViewport);
 refresh();
 return {refresh,destroy(){
  observer?.disconnect();app.removeEventListener('touchstart',onQuickTouchStart,true);app.removeEventListener('touchmove',onQuickTouchMove,true);app.removeEventListener('touchend',onQuickTouchEnd,true);app.removeEventListener('touchcancel',onQuickTouchEnd,true);app.removeEventListener('focusin',rememberOrigin,true);app.removeEventListener('pointerdown',rememberOrigin,true);app.removeEventListener('click',onClick,true);app.removeEventListener('pointerdown',onPointerDown,true);app.removeEventListener('keydown',onKeyDown,true);app.removeEventListener('scroll',onScroll,true);
  win.removeEventListener('pointermove',onPointerMove);win.removeEventListener('pointerup',onPointerUp);win.removeEventListener('pointercancel',onPointerCancel);win.removeEventListener('resize',updateViewport);win.visualViewport?.removeEventListener('resize',updateViewport);win.visualViewport?.removeEventListener('scroll',updateViewport);
 }};
}
