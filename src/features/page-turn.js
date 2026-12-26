export function swipeIntent(dx,dy,preferred=0){if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.35)return 0;const d=dx<0?1:-1;return !preferred||preferred===d?d:0;}
export function dragProgress(dx,width){return Math.min(.62,Math.abs(dx)/Math.max(180,Math.min(540,width||380)));}
export function shouldFinishSwipe(dx,dy,elapsed,preferred=0){const d=swipeIntent(dx,dy,preferred);return d&&(Math.abs(dx)>=58||(elapsed<220&&Math.abs(dx)>=27))?d:0;}
function reduced(){return typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;}
export function capturePageTurn(app){
  if(reduced())return null;
  const leaf=app.querySelector?.('.book-page-leaf');
  const paper=leaf?.querySelector('.journal-paper-scroll,.page-detail-card')||leaf;
  const rect=paper?.getBoundingClientRect(); if(!rect?.width||!rect?.height)return null;
  const clone=paper.cloneNode(true);clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  clone.querySelectorAll('[data-action]').forEach(el=>el.removeAttribute('data-action'));
  // The decorative outgoing leaf is inert; never expose it as a live diary input.
  clone.querySelectorAll('[data-diary-text]').forEach(el=>el.removeAttribute('data-diary-text'));
  const fields=paper.querySelectorAll('textarea,input,select');
  clone.querySelectorAll('textarea,input,select').forEach((el,i)=>{const source=fields[i];if(source){el.value=source.value;if('checked'in el)el.checked=source.checked;}});
  const front=document.createElement('div');front.className='page-turn-front book-page-leaf';
  if(paper.classList.contains('journal-paper-scroll')){const workspace=document.createElement('div');workspace.className='journal-workspace page-turn-workspace';workspace.append(clone);front.append(workspace);}else front.append(clone);
  return {rect,front,clone,scrollLeft:paper.scrollLeft,scrollTop:paper.scrollTop};
}
export function animatePageTurn(app,snapshot,direction,progress=0){
  if(!snapshot||reduced())return;
  const incoming=app.querySelector?.('.book-page-leaf');if(!incoming)return;
  document.querySelectorAll('.page-turn-overlay').forEach(n=>n.remove());
  incoming.classList.add('is-page-revealed');
  const {rect,front,clone,scrollLeft,scrollTop}=snapshot;
  const shell=document.createElement('div');shell.className='page-turn-overlay';shell.setAttribute('aria-hidden','true');shell.inert=true;
  Object.assign(shell.style,{left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`});
  shell.dataset.direction=direction>0?'next':'previous';
  const leaf=document.createElement('div');leaf.className='page-turn-moving-leaf';leaf.style.setProperty('--turn-start',`${(direction>0?-1:1)*progress*112}deg`);leaf.style.setProperty('--turn-duration',`${Math.round(810-progress*420)}ms`);
  const reverse=document.createElement('div');reverse.className='page-turn-back';leaf.append(front,reverse);shell.append(leaf);document.body.append(shell);
  clone.scrollLeft=scrollLeft;clone.scrollTop=scrollTop;
  const clean=()=>{shell.remove();incoming.removeAttribute('data-page-turn');incoming.classList.remove('is-page-revealed');};
  leaf.addEventListener('animationend',clean,{once:true});setTimeout(clean,1000);
}
export function renderTurnCorners(hasPrevious,hasNext,editing){if(editing)return '';return (hasPrevious?'<button class="leaf-corner leaf-corner-previous" data-page-turn-zone data-page-turn-dir="-1" data-action="turn-page" data-delta="-1" aria-label="Voltar uma folha" title="Arraste para a direita ou toque">‹</button>':'')+(hasNext?'<button class="leaf-corner leaf-corner-next" data-page-turn-zone data-page-turn-dir="1" data-action="turn-page" data-delta="1" aria-label="Virar a próxima folha" title="Arraste para a esquerda ou toque">›</button>':'');}
export function attachPageTurnGestures(app,{canTurn,turn}){
  let swipe=null,suppressUntil=0;
  const clear=s=>{if(s?.leaf){s.leaf.removeAttribute('data-turn-preview');s.leaf.style.removeProperty('--drag-turn-angle');s.leaf.style.removeProperty('--drag-turn-shadow');s.leaf.style.removeProperty('--drag-turn-lift');}};
  app.addEventListener('pointerdown',e=>{const zone=e.target?.closest?.('[data-page-turn-zone]');if(!zone||e.button>0||swipe)return;const preferred=Number(zone.dataset.pageTurnDir)||0;if(preferred&&!canTurn(preferred))return;const leaf=app.querySelector?.('.book-page-leaf');if(!leaf)return;swipe={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),leaf,preferred,width:leaf.getBoundingClientRect().width};zone.setPointerCapture?.(e.pointerId);});
  app.addEventListener('pointermove',e=>{if(!swipe||e.pointerId!==swipe.id)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;const d=swipeIntent(dx,dy,swipe.preferred);if(!d||!canTurn(d)){clear(swipe);return;}if(reduced())return;const p=dragProgress(dx,swipe.width);swipe.leaf.dataset.turnPreview=d>0?'next':'previous';swipe.leaf.style.setProperty('--drag-turn-angle',`${-d*p*112}deg`);swipe.leaf.style.setProperty('--drag-turn-shadow',String(Math.min(.31,p*.62)));swipe.leaf.style.setProperty('--drag-turn-lift',(-d*p*1.2)+'deg');});
  app.addEventListener('pointerup',e=>{if(!swipe||e.pointerId!==swipe.id)return;const s=swipe;swipe=null;const dx=e.clientX-s.x,dy=e.clientY-s.y;const d=shouldFinishSwipe(dx,dy,performance.now()-s.at,s.preferred);const p=dragProgress(dx,s.width);clear(s);if(d&&canTurn(d)){suppressUntil=performance.now()+320;turn(d,p);}else if(Math.abs(dx)>15){suppressUntil=performance.now()+220;}});
  app.addEventListener('pointercancel',e=>{if(swipe?.id===e.pointerId){clear(swipe);swipe=null;}});
  app.addEventListener('click',e=>{if(performance.now()<suppressUntil&&e.target?.closest?.('[data-page-turn-zone]')){e.preventDefault();e.stopImmediatePropagation();}},true);
}
