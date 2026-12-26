// Local freehand sticker atelier. Drafts stay in this module's session memory only.
const esc=(v='')=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const clamp=(v,a,b,d)=>v==null||v===''||!Number.isFinite(Number(v))?d:Math.max(a,Math.min(b,Number(v)));
const color=v=>/^#[a-f0-9]{6}$/i.test(String(v||''))?String(v).toLowerCase():'#956379';
export const DRAWING_IMAGE_MAX=145000;
export const DRAWING_MAX_COMMANDS=160;
export const DRAWING_MAX_POINTS=2400;
export const DRAWING_SIZE={width:720,height:560};
const ALLOWED_IMAGE=/^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/;
const PALETTE=['#956379','#e59fae','#b68190','#7c9982','#e6ca87','#6e90b0','#9c8bb8','#7a5548','#2d292b','#ffffff'];
export function normalizeDrawingPoint(p={}){
  return {x:clamp(p.x,0,1,0),y:clamp(p.y,0,1,0),pressure:clamp(p.pressure,.15,1,.7)};
}
export function normalizeDrawingStroke(value){
  if(!value||!Array.isArray(value.points)||!value.points.length)return null;
  return {kind:'stroke',tool:value.tool==='eraser'?'eraser':'brush',color:color(value.color),width:clamp(value.width,1,70,8),points:value.points.slice(0,DRAWING_MAX_POINTS).map(normalizeDrawingPoint)};
}
export function emptyDrawingHistory(){return {past:[],future:[]};}
// Commands preserve complete history in session. At limit, block new commands rather than dropping artwork.
export function drawingHistoryStep(state,command){
  const history=state||emptyDrawingHistory(),past=history.past||[],future=history.future||[];
  if(command?.kind==='undo')return past.length?{past:past.slice(0,-1),future:[...future,past.at(-1)]}:history;
  if(command?.kind==='redo')return future.length?{past:[...past,future.at(-1)],future:future.slice(0,-1)}:history;
  if(past.length>=DRAWING_MAX_COMMANDS)return history;
  const next=command?.kind==='clear'?{kind:'clear'}:normalizeDrawingStroke(command);
  if(!next)return history;
  return {past:[...past,next],future:[]};
}
export function drawingActiveStrokes(state){
  const past=state?.past||[];let start=0;
  for(let i=past.length-1;i>=0;i--)if(past[i].kind==='clear'){start=i+1;break;}
  return past.slice(start).filter(c=>c.kind==='stroke');
}
export function drawingAlphaBounds(pixels,width,height,padding=6){
  if(!pixels||width<=0||height<=0||pixels.length<width*height*4)return null;
  let minX=width,minY=height,maxX=-1,maxY=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(pixels[(y*width+x)*4+3]===0)continue;
    if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
  }
  if(maxX<0)return null;
  const pad=Math.max(0,Math.floor(Number(padding)||0));
  minX=Math.max(0,minX-pad);minY=Math.max(0,minY-pad);
  maxX=Math.min(width-1,maxX+pad);maxY=Math.min(height-1,maxY+pad);
  return {x:minX,y:minY,width:maxX-minX+1,height:maxY-minY+1};
}
const brushWidth=(stroke,p)=>stroke.width*(.45+.8*p.pressure);
function paintDot(ctx,stroke,p,w,h){
  ctx.beginPath();ctx.arc(p.x*w,p.y*h,brushWidth(stroke,p)/2,0,Math.PI*2);ctx.fill();
}
function paintSegment(ctx,stroke,a,b,w,h){
  ctx.beginPath();ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(b.x*w,b.y*h);
  ctx.lineWidth=(brushWidth(stroke,a)+brushWidth(stroke,b))/2;ctx.stroke();
}
function setBrush(ctx,stroke){
  ctx.globalCompositeOperation=stroke.tool==='eraser'?'destination-out':'source-over';
  ctx.strokeStyle=stroke.color;ctx.fillStyle=stroke.color;ctx.lineCap='round';ctx.lineJoin='round';
}
function paintStroke(ctx,stroke,w,h){
  if(!stroke.points.length)return;
  ctx.save();setBrush(ctx,stroke);paintDot(ctx,stroke,stroke.points[0],w,h);
  for(let i=1;i<stroke.points.length;i++)paintSegment(ctx,stroke,stroke.points[i-1],stroke.points[i],w,h);
  ctx.restore();
}
export function paintDrawing(canvas,history){
  const ctx=canvas?.getContext?.('2d',{willReadFrequently:true});if(!ctx)return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(const s of drawingActiveStrokes(history))paintStroke(ctx,s,canvas.width,canvas.height);
}
export function makeDrawingSticker(canvas,name='Meu desenho'){
  if(!canvas)throw Error('Abra a folha de desenho primeiro.');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('A tela de desenho não está disponível neste aparelho.');
  const {width,height}=canvas,bounds=drawingAlphaBounds(ctx.getImageData(0,0,width,height).data,width,height,6);
  if(!bounds)throw Error('Desenhe algo na folha antes de guardar.');
  const doc=canvas.ownerDocument||document,out=doc.createElement('canvas'),outCtx=out.getContext('2d');
  if(!outCtx)throw Error('Não consegui preparar o elemento.');
  for(const max of [640,512,400,320,240,180]){
    const scale=Math.min(1,max/Math.max(bounds.width,bounds.height));
    out.width=Math.max(1,Math.round(bounds.width*scale));out.height=Math.max(1,Math.round(bounds.height*scale));
    outCtx.clearRect(0,0,out.width,out.height);
    outCtx.drawImage(canvas,bounds.x,bounds.y,bounds.width,bounds.height,0,0,out.width,out.height);
    // Keep alpha at every size. No JPEG, external API or background fill.
    for(const q of [.9,.76,.62]){
      const src=out.toDataURL('image/webp',q);
      if(src.length<=DRAWING_IMAGE_MAX&&ALLOWED_IMAGE.test(src))return {src,ratio:out.width/out.height,name:String(name||'Meu desenho').trim().slice(0,72)||'Meu desenho'};
      // PNG fallback from an unsupported WebP encoder is lossless: next try a smaller dimension.
      if(src.startsWith('data:image/png'))break;
    }
    const png=out.toDataURL('image/png');
    if(png.length<=DRAWING_IMAGE_MAX&&ALLOWED_IMAGE.test(png))return {src:png,ratio:out.width/out.height,name:String(name||'Meu desenho').trim().slice(0,72)||'Meu desenho'};
  }
  throw Error('O desenho está muito detalhado para o limite local de imagem. Tente simplificá-lo.');
}

let history=emptyDrawingHistory();
const ui={tool:'brush',color:'#956379',width:8,name:'Meu desenho',preview:null,confirm:false,saving:false};
const pressed=(on)=>'aria-pressed="'+(on?'true':'false')+'"';
const toolButton=(action,label,extra='')=>'<button type="button" class="ld-button" data-drawing-action="'+action+'" '+extra+'>'+label+'</button>';
export function renderDrawing(view={}){
  const active=drawingActiveStrokes(history),hasDrawing=active.some(s=>s.tool==='brush');
  return '<section class="ld-panel" data-drawing-root aria-label="Ateliê de desenho">'+
    '<header class="ld-heading"><div><span>ATELIÊ · DESENHO LIVRE</span><h2>Crie seus próprios adesivos</h2><p>Uma folha transparente para rabiscar, ilustrar e guardar detalhes feitos por você.</p></div><button type="button" class="ld-button" data-action="open-life" data-life-tab="assets">Meus elementos</button></header>'+
    '<div class="ld-layout"><div class="ld-workspace"><div class="ld-tools" role="group" aria-label="Ferramentas de desenho">'+
    '<div class="ld-toolset">'+toolButton('brush','Pincel ✎',pressed(ui.tool==='brush'))+toolButton('eraser','Borracha',pressed(ui.tool==='eraser'))+'</div>'+
    '<div class="ld-toolset">'+toolButton('undo','↶ Desfazer',history.past.length?'':'disabled')+toolButton('redo','↷ Refazer',history.future.length?'':'disabled') +toolButton('clear','Limpar',hasDrawing?'':'disabled')+toolButton('new-sheet','Nova folha',history.past.length||history.future.length?'':'disabled')+'</div></div>'+
    '<div class="ld-canvas-holder"><canvas data-drawing-canvas width="'+DRAWING_SIZE.width+'" height="'+DRAWING_SIZE.height+'" tabindex="0" aria-label="Folha de desenho transparente" aria-describedby="ld-instructions">O seu navegador não oferece tela de desenho.</canvas><span class="ld-cursor" data-drawing-cursor hidden aria-hidden="true"></span></div>'+
    '<p id="ld-instructions" class="ld-help">Desenhe com mouse, dedo ou caneta. Pelo teclado, use as setas para mover o cursor e Espaço para começar ou terminar um traço.</p>'+
    '<div class="ld-confirm" data-drawing-confirm '+(ui.confirm?'':'hidden')+' role="status"><span data-drawing-confirm-text>'+ (ui.confirm==='new'?'Iniciar outro rascunho? O histórico anterior será descartado.':'Limpar a folha? Você ainda poderá desfazer.')+'</span>'+toolButton('clear-confirm',ui.confirm==='new'?'Iniciar nova folha':'Limpar desenho')+toolButton('clear-cancel','Cancelar')+'</div>'+
    '<p class="ld-status" data-drawing-status aria-live="polite">'+(history.past.length?history.past.length+' ações no rascunho.':'A folha começa em branco.')+'</p></div>'+
    '<aside class="ld-settings"><div class="ld-card"><h3>Seu pincel</h3><div class="ld-colors" role="group" aria-label="Paleta">'+PALETTE.map(c=>'<button type="button" data-drawing-action="palette" data-color="'+c+'" style="--swatch:'+c+'" class="ld-swatch" '+pressed(c===ui.color)+' aria-label="Cor '+c+'"></button>').join('')+'</div>'+
    '<label class="ld-field"><span>Cor livre</span><input type="color" data-drawing-color value="'+ui.color+'" aria-label="Cor do pincel"></label>'+
    '<label class="ld-field"><span>Traço <output data-drawing-width-label>'+ui.width+' px</output></span><input type="range" min="1" max="70" step="1" value="'+ui.width+'" data-drawing-width aria-label="Espessura do traço"></label><small>A borracha remove apenas a tinta, preservando o fundo transparente.</small></div>'+
    '<div class="ld-card"><h3>Transformar em elemento</h3><label class="ld-field"><span>Nome do adesivo</span><input data-drawing-name maxlength="72" value="'+esc(ui.name)+'" placeholder="Meu desenho"></label>'+
    '<div class="ld-preview" data-drawing-preview>'+(ui.preview?'<img src="'+esc(ui.preview.src)+'" alt="Prévia do desenho recortado">':'<small>Seu desenho aparecerá aqui, sem fundo.</small>')+'</div>'+
    '<div class="ld-toolset">'+toolButton('preview','Visualizar adesivo',hasDrawing?'':'disabled')+toolButton('save','Guardar nos meus elementos',hasDrawing&&!ui.saving?'':'disabled')+'</div>'+
    '<small>Somente ao guardar, a imagem compactada é incluída nos seus elementos locais. Voltar para outra tela mantém este rascunho durante a sessão, sem salvá-lo automaticamente.</small></div></aside></div></section>';
}

export function attachDrawing(app,{render,showToast=()=>{},saveDrawing}){
  if(!app?.addEventListener)return ()=>{};
  let canvas=null,drag=null,keyboardStroke=null,cursor={x:.5,y:.5},scheduled=false;
  const activeRoot=()=>app.querySelector?.('[data-drawing-root]');
  const status=message=>{const el=activeRoot()?.querySelector('[data-drawing-status]');if(el)el.textContent=message;};
  const currentStroke=p=>({kind:'stroke',tool:ui.tool,color:ui.color,width:ui.width,points:[p]});
  const patchControl=(action,disabled,active)=>{for(const el of activeRoot()?.querySelectorAll('[data-drawing-action="'+action+'"]')||[]){if(typeof disabled==='boolean')el.disabled=disabled;if(typeof active==='boolean')el.setAttribute('aria-pressed',String(active));}};
  function updateControls(){
    const root=activeRoot();if(!root)return;
    const active=drawingActiveStrokes(history),hasDrawing=active.some(s=>s.tool==='brush');
    patchControl('undo',!history.past.length);patchControl('redo',!history.future.length);patchControl('clear',!hasDrawing);
    patchControl('save',!hasDrawing||ui.saving);patchControl('preview',!hasDrawing);patchControl('new-sheet',!history.past.length&&!history.future.length);
    patchControl('brush',undefined,ui.tool==='brush');patchControl('eraser',undefined,ui.tool==='eraser');
    for(const el of root.querySelectorAll('[data-drawing-action="palette"]'))el.setAttribute('aria-pressed',String(el.dataset.color===ui.color));
    const picker=root.querySelector('[data-drawing-color]');if(picker&&picker.value!==ui.color)picker.value=ui.color;
    const confirm=root.querySelector('[data-drawing-confirm]');if(confirm){confirm.hidden=!ui.confirm;const textNode=confirm.querySelector('[data-drawing-confirm-text]'),confirmButton=confirm.querySelector('[data-drawing-action="clear-confirm"]');if(textNode)textNode.textContent=ui.confirm==='new'?'Iniciar outro rascunho? O histórico anterior será descartado.':'Limpar a folha? Você ainda poderá desfazer.';if(confirmButton)confirmButton.textContent=ui.confirm==='new'?'Iniciar nova folha':'Limpar desenho';}
    const widthLabel=root.querySelector('[data-drawing-width-label]');if(widthLabel)widthLabel.textContent=ui.width+' px';
  }
  function putPreview(preview){
    ui.preview=preview;
    const el=activeRoot()?.querySelector('[data-drawing-preview]');if(!el)return;el.replaceChildren();
    if(preview){const img=el.ownerDocument.createElement('img');img.src=preview.src;img.alt='Prévia do desenho recortado';el.append(img);}
    else{const small=el.ownerDocument.createElement('small');small.textContent='Seu desenho aparecerá aqui, sem fundo.';el.append(small);}
  }
  function redraw(){if(canvas?.isConnected)paintDrawing(canvas,history);updateControls();}
  function syncCanvas(){
    const next=app.querySelector?.('[data-drawing-canvas]');
    if(next!==canvas){
      // Explicit navigation away discards only an unfinished pointer action; committed strokes survive.
      drag=null;keyboardStroke=null;canvas=next;
      if(canvas)redraw();
    }
  }
  function scheduleSync(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;syncCanvas();});}
  const observer=typeof MutationObserver!=='undefined'?new MutationObserver(scheduleSync):null;
  observer?.observe(app,{childList:true,subtree:true});syncCanvas();
  const canDraw=()=>history.past.length<DRAWING_MAX_COMMANDS;
  function commit(stroke){
    const next=drawingHistoryStep(history,stroke);
    if(next===history){redraw();status('Histórico da sessão cheio. Desfaça ações ou guarde o desenho antes de iniciar outra sessão.');return false;}
    history=next;ui.confirm=false;putPreview(null);redraw();status(history.past.length+' ações no rascunho.');return true;
  }
  function resetCanvasDraft(){if(!drag&&!keyboardStroke)return;drag=null;keyboardStroke=null;redraw();}
  function pointerPoint(event){
    const rect=canvas?.getBoundingClientRect?.();if(!rect?.width||!rect?.height)return null;
    return normalizeDrawingPoint({x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height,pressure:event.pointerType==='pen'&&event.pressure>0?event.pressure:.7});
  }
  function paintLiveDot(stroke){const ctx=canvas?.getContext('2d',{willReadFrequently:true});if(!ctx)return;ctx.save();setBrush(ctx,stroke);paintDot(ctx,stroke,stroke.points[0],canvas.width,canvas.height);ctx.restore();}
  function addPoint(stroke,p){
    if(!p||stroke.points.length>=DRAWING_MAX_POINTS)return;
    const last=stroke.points.at(-1);if(Math.hypot(last.x-p.x,last.y-p.y)<.0007)return;
    stroke.points.push(p);const ctx=canvas?.getContext('2d',{willReadFrequently:true});if(!ctx)return;
    ctx.save();setBrush(ctx,stroke);paintSegment(ctx,stroke,last,p,canvas.width,canvas.height);ctx.restore();
  }
  app.addEventListener('pointerdown',e=>{
    if(!e.target?.matches?.('[data-drawing-canvas]')||e.isPrimary===false||(e.button??0)!==0||drag)return;
    syncCanvas();if(!canvas||!canDraw()){status('O histórico de desenho está cheio. Guarde ou desfaça antes de continuar.');return;}
    const p=pointerPoint(e);if(!p)return;e.preventDefault();resetCanvasDraft();
    drag={id:e.pointerId,stroke:currentStroke(p)};canvas.setPointerCapture?.(e.pointerId);canvas.focus?.({preventScroll:true});
    const indicator=activeRoot()?.querySelector('[data-drawing-cursor]');if(indicator)indicator.hidden=true;paintLiveDot(drag.stroke);
  });
  app.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||!canvas)return;e.preventDefault();
    const coalesced=e.getCoalescedEvents?.()||[];
    for(const event of coalesced.length?coalesced:[e])addPoint(drag.stroke,pointerPoint(event));
  });
  app.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(canvas?.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture?.(e.pointerId);
    commit(d.stroke);
  });
  app.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId)resetCanvasDraft();});
  app.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)resetCanvasDraft();});
  app.addEventListener('input',e=>{
    const t=e.target;if(t?.matches?.('[data-drawing-color]')){ui.color=color(t.value);updateControls();}
    else if(t?.matches?.('[data-drawing-width]')){ui.width=clamp(t.value,1,70,8);updateControls();}
    else if(t?.matches?.('[data-drawing-name]'))ui.name=String(t.value||'').slice(0,72);
  });
  app.addEventListener('click',async e=>{
    const b=e.target?.closest?.('[data-drawing-action]');if(!b)return;
    e.preventDefault();syncCanvas();const action=b.dataset.drawingAction;
    try{
      if(action==='brush'||action==='eraser'){ui.tool=action;updateControls();}
      else if(action==='palette'){ui.color=color(b.dataset.color);updateControls();}
      else if(action==='undo'||action==='redo'){
        resetCanvasDraft();history=drawingHistoryStep(history,{kind:action});ui.confirm=false;putPreview(null);redraw();status(action==='undo'?'Ação desfeita.':'Ação refeita.');
      }else if(action==='clear'||action==='new-sheet'){ui.confirm=action==='new-sheet'?'new':'clear';updateControls();activeRoot()?.querySelector('[data-drawing-action="clear-cancel"]')?.focus();}
      else if(action==='clear-cancel'){ui.confirm=false;updateControls();}
      else if(action==='clear-confirm'){
        resetCanvasDraft();if(ui.confirm==='new'){history=emptyDrawingHistory();putPreview(null);ui.confirm=false;redraw();status('Nova folha em branco.');}else{const cleared=commit({kind:'clear'});ui.confirm=false;redraw();if(cleared)status('Folha limpa. Use Desfazer para recuperar.');}
      }else if(action==='preview'){
        if(keyboardStroke){const s=keyboardStroke;keyboardStroke=null;commit(s);}
        putPreview(makeDrawingSticker(canvas,ui.name));status('Prévia pronta. O desenho ainda não foi salvo.');
      }else if(action==='save'&&!ui.saving){
        if(typeof saveDrawing!=='function')throw Error('A biblioteca de elementos ainda não está disponível.');
        if(keyboardStroke){const s=keyboardStroke;keyboardStroke=null;commit(s);}
        const asset=makeDrawingSticker(canvas,ui.name);putPreview(asset);
        ui.saving=true;updateControls();
        try{
          const saved=await saveDrawing(asset);if(saved===false)throw Error('O desenho não foi guardado. Seu rascunho está preservado.');
          status('Desenho guardado nos elementos. Seu rascunho foi preservado.');showToast('Desenho guardado como adesivo.');
        }finally{ui.saving=false;updateControls();}
      }
    }catch(err){status(err.message||'Não consegui guardar o desenho.');showToast(err.message||'Não consegui guardar o desenho.');}
  });
  function cursorDisplay(){
    const node=activeRoot()?.querySelector('[data-drawing-cursor]');if(!node)return;
    node.hidden=false;node.style.left=cursor.x*100+'%';node.style.top=cursor.y*100+'%';
  }
  app.addEventListener('keydown',e=>{
    if(!e.target?.matches?.('[data-drawing-canvas]'))return;
    syncCanvas();const key=e.key,steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(Object.hasOwn(steps,key)){
      e.preventDefault();e.stopPropagation();
      const delta=e.shiftKey ? .04 : .015;
      cursor={x:clamp(cursor.x+steps[key][0]*delta,0,1,.5),y:clamp(cursor.y+steps[key][1]*delta,0,1,.5)};
      cursorDisplay();if(keyboardStroke)addPoint(keyboardStroke,normalizeDrawingPoint(cursor));return;
    }
    if(key===' '||key==='Enter'){
      e.preventDefault();e.stopPropagation();if(e.repeat)return;cursorDisplay();
      if(keyboardStroke){const s=keyboardStroke;keyboardStroke=null;commit(s);}
      else if(canDraw()){keyboardStroke=currentStroke(normalizeDrawingPoint(cursor));paintLiveDot(keyboardStroke);status('Traço iniciado. Use as setas e Espaço para terminar.');if(key==='Enter'){const s=keyboardStroke;keyboardStroke=null;commit(s);}}
    }else if(key==='Escape'&&keyboardStroke){e.preventDefault();e.stopPropagation();resetCanvasDraft();status('Traço cancelado.');}
  });
  app.addEventListener('focusout',e=>{
    if(!e.target?.matches?.('[data-drawing-canvas]'))return;
    const node=activeRoot()?.querySelector('[data-drawing-cursor]');if(node)node.hidden=true;
    if(keyboardStroke){const s=keyboardStroke;keyboardStroke=null;commit(s);}
  });
  return ()=>observer?.disconnect();
}
