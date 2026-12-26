import { defaultJournalLayout, normalizeJournalLayout, normalizeJournalObject, normalizeBackdrop } from './journal-editor.js';
import { normalizeTrackerDefinition, LEGEND_DISPLAYS, MAX_TRACKER_LEGENDS } from './tracker-engine.js';
import { escapeHtml as esc, icon } from '../ui/icons.js';

const SHEET_WIDTH = 700, SHEET_HEIGHT = 1000;
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;
const MAX_REFERENCE_CHARS = 245000;
const PALETTE = ['#c9848c','#9dad91','#a7adcc','#e0ba85','#be9bc0','#92b7b8','#d9a0b5','#aaa397'];
const COLORS = /^#[0-9a-f]{6}$/i;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const finite = (v, fallback) => Number.isFinite(Number(v)) ? Number(v) : fallback;
const round = v => Math.round(v*10)/10;

// Normalize exactly as the real editor does, so the preview and saved page stay aligned.
export function normalizePhotoGeometry(kind, geometry) {
  const base = defaultJournalLayout().objects.find(item => item.kind === kind);
  if (!base) throw new Error('Elemento desconhecido.');
  const item = normalizeJournalObject({...base,...geometry,id:kind,kind,gapX:0,gapY:0},base);
  return { x:round(item.x), y:round(item.y), w:round(item.w), h:round(item.h) };
}

function axisPeaks(projection, crossLength) {
  const n = projection.length;
  const sorted = Array.from(projection).sort((a,b)=>a-b);
  const baseline = sorted[Math.floor(n*.55)] || 0;
  const top = sorted[n-1] || 0;
  // At least 10% of the other axis must contain a dark line. Low contrast or blank
  // photos deliberately produce no suggestion rather than a false exact result.
  if (top < crossLength*.10 || top-baseline < crossLength*.065) return [];
  const threshold = Math.max(crossLength*.085, baseline+(top-baseline)*.24);
  const peaks=[];
  let i=1;
  while(i<n-1) {
    if(projection[i]<threshold) { i++; continue; }
    const start=i; let best=i, bestValue=projection[i];
    while(i<n-1 && projection[i]>=threshold){
      if(projection[i]>bestValue) { best=i;bestValue=projection[i]; }
      i++;
    }
    // Wide and dark areas are unlikely to be a pen stroke or ruled line.
    if(i-start<=Math.max(8,n*.013)) {
      let weighted=0, weights=0;
      for(let j=start;j<i;j++){const w=projection[j]-baseline;weighted+=j*w;weights+=w;}
      peaks.push({p:weights>0?weighted/weights:best,v:bestValue});
    }
  }
  return peaks.length<=150?peaks:peaks.sort((a,b)=>b.v-a.v).slice(0,150).sort((a,b)=>a.p-b.p);
}

function latticeCandidates(peaks,n,counts) {
  if(peaks.length<Math.min(...counts)*.7)return [];
  const found=[];
  for(const cells of counts) {
    for(let i=0;i<peaks.length;i++){
      for(let j=i+1;j<peaks.length;j++){
        const a=peaks[i].p,b=peaks[j].p,span=b-a,step=span/cells;
        if(step<3 || span<n*.145 || span>n*.97)continue;
        // Count matched distinct peaks. A blank/dotted sheet must not appear exact.
        let k=i,hits=0,error=0,strength=0;
        const tolerance=Math.max(1.5,Math.min(4.5,step*.19));
        for(let t=0;t<=cells;t++){
          const expected=a+t*step;
          while(k+1<=j && Math.abs(peaks[k+1].p-expected)<Math.abs(peaks[k].p-expected))k++;
          const d=Math.abs(peaks[k].p-expected);
          if(d<=tolerance){hits++;error+=d/tolerance;strength+=peaks[k].v;}
        }
        const coverage=hits/(cells+1);
        if(coverage<.76)continue;
        // Prefer the full run of repeated lines over an overlapping shorter run.
        const score=coverage*.76+(1-error/Math.max(1,hits))*.17+span/n*.07;
        found.push({start:a,end:b,cells,step,coverage,score,strength:strength/Math.max(1,hits)});
      }
    }
  }
  return found.sort((a,b)=>b.score-a.score || b.end-b.start-(a.end-a.start)).slice(0,24);
}

function boxCrossSupport(dark,width,height,x,y) {
  let sum=0,count=0;
  // Verify that the candidate lines actually intersect inside a common rectangle.
  // This rejects line patterns on separate pages or decorative areas.
  for(let k=0;k<=x.cells;k++){
    const col=Math.round(x.start+k*x.step); let hit=0,total=0;
    for(let r=Math.ceil(y.start);r<=Math.floor(y.end);r+=2){
      let mark=false;
      for(let d=-1;d<=1;d++){const c=col+d;if(c>=0&&c<width&&dark[r*width+c])mark=true;}
      if(mark)hit++;total++;
    }
    sum+=hit/Math.max(1,total);count++;
  }
  for(let k=0;k<=y.cells;k++){
    const row=Math.round(y.start+k*y.step);let hit=0,total=0;
    for(let c=Math.ceil(x.start);c<=Math.floor(x.end);c+=2){
      let mark=false;
      for(let d=-1;d<=1;d++){const r=row+d;if(r>=0&&r<height&&dark[r*width+c])mark=true;}
      if(mark)hit++;total++;
    }
    sum+=hit/Math.max(1,total);count++;
  }
  return sum/Math.max(1,count);
}

/**
 * Conservative local geometric suggestion only. Receives RGBA pixels from the
 * already upright, letterboxed sheet. Recognizes a regular 12/13-column and
 * 31/32-row rectangle (not its text, colors, dates or markings).
 */
export function detectAnnualGrid(imageData) {
  const {width,height,data}=imageData||{};
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<50||height<100||
      width*height>2500000||!data||data.length<width*height*4) return null;
  const dark=new Uint8Array(width*height), xProj=new Uint32Array(width), yProj=new Uint32Array(height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x,k=i*4;
    const luminance=(data[k]*.2126+data[k+1]*.7152+data[k+2]*.0722);
    if(data[k+3]>160 && luminance<150){dark[i]=1;xProj[x]++;yProj[y]++;}
  }
  const xs=latticeCandidates(axisPeaks(xProj,height),width,[12,13]);
  const ys=latticeCandidates(axisPeaks(yProj,width),height,[31,32]);
  if(!xs.length||!ys.length)return null;
  let best=null;
  for(const x of xs)for(const y of ys){
    // The app table is 13 × 32 inclusive of month and day labels. If the
    // original grid only contains the data cells, extend it for the headings.
    const cross=boxCrossSupport(dark,width,height,x,y);
    if(cross<.56)continue;
    const score=x.score*.26+y.score*.26+cross*.48;
    if(!best||score>best.score)best={x,y,score,cross};
  }
  if(!best)return null;
  const {x,y}=best;
  const startX=x.start-(x.cells===12?x.step:0), startY=y.start-(y.cells===31?y.step:0);
  const raw={x:startX*100/width,y:startY*100/height,w:(x.end-startX)*100/width,h:(y.end-startY)*100/height};
  return {geometry:normalizePhotoGeometry('grid',raw),columns:x.cells,rows:y.cells,score:best.score};
}

// Suggest a free region without moving the detected grid or a manually positioned legend.
export function photoRectsOverlap(a,b){
  return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
}
export function suggestPhotoLegend(geometry,count=1){
  const {grid:g,title:t,legend:l}=geometry;
  const height=Math.max(8,4+3.1*Math.max(1,count));
  const free=[
    {x:g.x+g.w+2,y:Math.max(2,g.y,t.y+t.h+1),w:98-(g.x+g.w+2),h:96-g.y},
    {x:2,y:Math.max(2,g.y,t.y+t.h+1),w:g.x-4,h:96-g.y},
    {x:Math.max(2,g.x),y:g.y+g.h+1.5,w:Math.min(96,g.w),h:98-(g.y+g.h+1.5)},
    {x:Math.max(2,g.x),y:t.y+t.h+1.5,w:Math.min(96,g.w),h:g.y-(t.y+t.h+3)}
  ];
  if(!photoRectsOverlap(l,g)&&!photoRectsOverlap(l,t)&&l.h>=height)return l;
  for(const box of free){
    if(box.w<22||box.h<height)continue;
    const candidate=normalizePhotoGeometry('legend',{...box,w:Math.min(box.w,46),h:height});
    if(!photoRectsOverlap(candidate,g)&&!photoRectsOverlap(candidate,t))return candidate;
  }
  return null;
}
function placeSuggestedLegend(draft){
  if(!draft.legendManual){
    const next=suggestPhotoLegend(draft.geometry,draft.legends.length);
    if(next)draft.geometry.legend=next;
  }
}
function layoutWarning(draft){
  const {grid,title,legend}=draft.geometry;
  if(photoRectsOverlap(grid,legend)||photoRectsOverlap(grid,title)||photoRectsOverlap(title,legend))
    return 'Alguns elementos se sobrepõem. Você pode ajustar as caixas ou usar Organizar folha.';
  if(legend.h<Math.max(8,4+3.1*draft.legends.length))
    return 'Talvez falte altura para todas as legendas. Aumente a caixa ou organize a folha.';
  return '';
}

function initialLegends(){return [{label:'',emoji:'✿',display:'color',color:PALETTE[0]}];}
function initialDraft(bookId) {
  const layout=defaultJournalLayout();
  const geometry=Object.fromEntries(layout.objects.filter(o=>['title','grid','legend'].includes(o.kind)).map(o=>[o.kind,normalizePhotoGeometry(o.kind,o)]));
  return {bookId,title:'',year:new Date().getFullYear(),src:'',fileName:'',keepReference:false,opacity:.24,allowMultiple:true,selected:'grid',legendManual:false,
    geometry,legends:initialLegends(),detected:null,status:'',busy:false,accepted:false};
}

/** Build a payload for a brand-new page; intentionally contains no trackerEntries. */
export function buildPhotoTrackerPayload(draft) {
  const title=String(draft?.title||'').trim().slice(0,90);
  if(!title)throw new Error('Dê um título à nova página.');
  const year=Number(draft?.year);
  if(!Number.isInteger(year)||year<1900||year>2100)throw new Error('Escolha um ano entre 1900 e 2100.');
  const legends=(Array.isArray(draft?.legends)?draft.legends:[]).slice(0,MAX_TRACKER_LEGENDS).filter(l=>String(l?.label||'').trim()).map((l,i)=>({
    id:'photo-legend-'+(i+1),label:String(l.label).trim().slice(0,40),emoji:String(l.emoji||'•').slice(0,24),
    color:COLORS.test(l.color||'')?l.color:PALETTE[i%PALETTE.length],display:Object.hasOwn(LEGEND_DISPLAYS,l.display)?l.display:'color'
  }));
  if(!legends.length)throw new Error('Cadastre pelo menos uma legenda. Você pode alterá-la depois.');
  const base=defaultJournalLayout();
  const objects=base.objects.filter(o=>['title','grid','legend'].includes(o.kind)).map(o=>({
    ...o,...normalizePhotoGeometry(o.kind,draft.geometry?.[o.kind]||o)
  }));
  const backdrop=draft.keepReference?normalizeBackdrop({src:draft.src,fit:'stretch',opacity:clamp(finite(draft.opacity,.24),.05,1)}):null;
  if(draft.keepReference&&!backdrop)throw new Error('Não foi possível guardar a imagem de referência.');
  const layout=normalizeJournalLayout({...base,paper:'blank',objects,backdrop});
  const tracker=normalizeTrackerDefinition({year,allowMultiple:draft.allowMultiple!==false,legends,numericField:{enabled:false}});
  return {title,layout,tracker};
}

async function decodePhoto(file) {
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>MAX_PHOTO_BYTES)
    throw new Error('Use uma imagem JPG, PNG ou WebP de até 20 MB.');
  let bitmap=null,source=null,url=null;
  try {
    if(typeof createImageBitmap==='function'){
      try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});source=bitmap;}catch{/* HTML image fallback */}
    }
    if(!source){
      url=URL.createObjectURL(file);const img=new Image();
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Não consegui abrir essa imagem.'));img.src=url;});
      source=img;
    }
    const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
    if(!w||!h||w*h>50000000)throw new Error('A imagem é grande demais. Tente uma foto menor.');
    const canvas=document.createElement('canvas');canvas.width=SHEET_WIDTH;canvas.height=SHEET_HEIGHT;
    const c=canvas.getContext('2d',{willReadFrequently:true});if(!c)throw new Error('O navegador não conseguiu preparar a foto.');
    c.fillStyle='#fffdf7';c.fillRect(0,0,canvas.width,canvas.height);
    const scale=Math.min(canvas.width/w,canvas.height/h),dw=w*scale,dh=h*scale;
    c.drawImage(source,(canvas.width-dw)/2,(canvas.height-dh)/2,dw,dh);
    const detected=detectAnnualGrid(c.getImageData(0,0,canvas.width,canvas.height));
    let src='';
    for(const mime of ['image/webp','image/jpeg']){
      for(const quality of [.82,.68,.53,.40,.30]){
        const candidate=canvas.toDataURL(mime,quality);
        if(candidate.startsWith('data:'+mime+';') && candidate.length<=MAX_REFERENCE_CHARS){src=candidate;break;}
      }
      if(src)break;
    }
    if(!src){
      // A smaller JPEG of the already normalized sheet retains the same geometry.
      const thumb=document.createElement('canvas');thumb.width=490;thumb.height=700;
      const ctx=thumb.getContext('2d');if(!ctx)throw new Error('Não consegui reduzir esta imagem.');
      ctx.drawImage(canvas,0,0,thumb.width,thumb.height);
      src=thumb.toDataURL('image/jpeg',.35);
    }
    if(!normalizeBackdrop({src,fit:'stretch',opacity:.24}) || src.length>MAX_REFERENCE_CHARS)
      throw new Error('A foto ainda está grande demais. Tente uma versão menor.');
    return {src,detected,fileName:String(file.name||'Foto').slice(0,100)};
  }finally{bitmap?.close?.();if(url)URL.revokeObjectURL(url);}
}

const KINDS={grid:'Grade anual',title:'Título',legend:'Legenda'};
let session=null, modalCounter=0;
function getSession(book,view){
  const owner=view?.modal||view;
  if(!session||session.owner!==owner||session.draft.bookId!==book.id) {
    session={owner,token:String(++modalCounter),draft:initialDraft(book.id)};
  }
  return session;
}
function overlayMarkup(draft,kind){
  const g=draft.geometry[kind];
  return '<div class="photo-import-overlay photo-import-overlay-'+kind+(draft.selected===kind?' is-selected':'')+'" data-photo-overlay="'+kind+
    '" style="left:'+g.x+'%;top:'+g.y+'%;width:'+g.w+'%;height:'+g.h+'%;" aria-hidden="true"><span class="photo-overlay-label">'+
    esc(kind==='title'?(draft.title||'Título'):KINDS[kind])+'</span><span class="photo-overlay-handle" data-photo-resize="'+kind+'"></span></div>';
}
function legendRows(draft){
  return draft.legends.map((l,i)=>'<div class="photo-legend-row" data-photo-legend-row="'+i+'"><span class="photo-legend-index">'+(i+1)+'</span>'+
    '<label class="photo-legend-label"><span>Nome</span><input data-photo-legend="'+i+'" data-photo-legend-field="label" type="text" maxlength="40" value="'+esc(l.label)+'" placeholder="Ex.: Dia tranquilo"></label>'+
    '<label><span>Cor</span><input data-photo-legend="'+i+'" data-photo-legend-field="color" type="color" value="'+(COLORS.test(l.color)?l.color:PALETTE[i])+'"></label>'+
    '<label><span>Símbolo</span><input data-photo-legend="'+i+'" data-photo-legend-field="emoji" type="text" maxlength="24" value="'+esc(l.emoji)+'" placeholder="♥"></label>'+
    '<label><span>Marca</span><select data-photo-legend="'+i+'" data-photo-legend-field="display">'+Object.entries(LEGEND_DISPLAYS).map(([v,label])=>'<option value="'+v+'"'+(l.display===v?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>'+
    '<button type="button" class="photo-remove-legend" data-photo-action="remove-legend" data-photo-index="'+i+'" aria-label="Remover legenda '+(i+1)+'"'+(draft.legends.length===1?' disabled':'')+'>×</button></div>').join('');
}
function geometryControls(draft){
  const g=draft.geometry[draft.selected];
  return '<div class="photo-geometry-fields">'+[['x','Esquerda'],['y','Topo'],['w','Largura'],['h','Altura']].map(([key,label])=>
    '<label><span>'+label+' (%)</span><input type="number" min="0" max="100" step="0.1" inputmode="decimal" data-photo-geometry="'+key+'" value="'+g[key]+'"></label>').join('')+'</div>';
}
function renderStage(draft){
  return '<div class="photo-import-stage" data-photo-stage>'+
    (draft.src?'<img class="photo-import-reference" src="'+draft.src+'" alt="Foto de referência da sua página" draggable="false">':
      '<div class="photo-import-empty"><span aria-hidden="true">✎</span><strong>Seu papel é único</strong><small>Escolha uma foto para procurar a grade.</small></div>')+
    ['title','grid','legend'].map(k=>overlayMarkup(draft,k)).join('')+'</div>';
}
/**
 * Complete modal. The parent owns opening/closing and persistence.
 * Pass the complete view with view.modal as its session identity.
 */
export function renderPhotoImport(book,view={}) {
  if(!book)return '';
  const {token,draft}=getSession(book,view);
  return '<div class="modal-backdrop" data-action="close-modal"><section class="modal-card photo-import-modal" role="dialog" aria-modal="true" aria-labelledby="photo-import-title" data-photo-session="'+token+'">'+
    '<div class="modal-head"><div><span class="eyebrow">DA SUA MESA PARA O CADERNO</span><h2 id="photo-import-title">Uma folha de verdade</h2><p>Transforme uma foto do seu tracker anual em uma página editável de '+esc(book.title)+'.</p></div>'+
    '<button class="icon-button" type="button" data-photo-action="cancel" aria-label="Fechar">'+icon('close',17)+'</button></div>'+
    '<form id="photo-import-form"><div class="photo-import-layout"><div class="photo-import-preview">'+
    '<label class="photo-file-label"><span>1 · Escolher foto</span><input type="file" accept="image/jpeg,image/png,image/webp" data-photo-file></label>'+
    '<p class="photo-import-tip">Fotografe de frente, com a folha inteira, em boa luz. A foto fica no aparelho; nenhuma imagem é enviada para fora.</p>'+
    '<div data-photo-stage-wrap>'+renderStage(draft)+'</div><p class="photo-import-file" data-photo-file-name>'+esc(draft.fileName)+'</p>'+
    '<p class="photo-import-status" data-photo-status role="status" aria-live="polite">'+esc(draft.status||'Ajuste as caixas sobre a foto para orientar o editor.')+'</p>'+
    '<p class="photo-import-tip" data-photo-layout-warning role="status">'+esc(layoutWarning(draft))+'</p><div class="photo-preview-actions"><button class="button button-soft button-small" type="button" data-photo-action="detect"'+(!draft.detected?' disabled':'')+'>Usar sugestão da foto</button><button class="button button-ghost button-small" type="button" data-photo-action="reset">Restaurar posições</button><button class="button button-ghost button-small" type="button" data-photo-action="tidy">Organizar folha</button></div></div>'+
    '<div class="photo-import-fields"><fieldset><legend>2 · Confirmar o desenho</legend><p class="photo-import-tip">A sugestão procura linhas regulares, não interpreta o texto. Arraste as caixas ou ajuste os números. A grade final tem 12 meses e 31 dias, mais cabeçalhos.</p>'+
    '<div class="photo-object-tabs">'+Object.entries(KINDS).map(([k,label])=>'<button type="button" class="photo-object-tab'+(draft.selected===k?' is-selected':'')+'" data-photo-action="select" data-photo-kind="'+k+'" aria-pressed="'+(draft.selected===k)+'">'+label+'</button>').join('')+'</div><div data-photo-geometry-wrap>'+geometryControls(draft)+'</div>'+
    '<label class="form-field"><span>Título que você quer usar</span><input type="text" maxlength="90" data-photo-field="title" value="'+esc(draft.title)+'" required placeholder="Meu ano em pixels"></label>'+
    '<label class="form-field"><span>Ano dos registros</span><input type="number" inputmode="numeric" min="1900" max="2100" data-photo-field="year" value="'+draft.year+'" required></label></fieldset>'+
    '<fieldset><legend>3 · Suas legendas</legend><p class="photo-import-tip">Digite as categorias da sua folha. Não deduzimos o que cada cor ou marca significa.</p><div data-photo-legend-wrap>'+legendRows(draft)+'</div><button class="button button-soft button-small" type="button" data-photo-action="add-legend"'+(draft.legends.length>=MAX_TRACKER_LEGENDS?' disabled':'')+'>+ Adicionar legenda</button>'+
    '<label class="photo-import-check"><input type="checkbox" data-photo-field="allowMultiple"'+(draft.allowMultiple?' checked':'')+'> Permitir mais de uma marca por dia</label></fieldset>'+
    '<fieldset><legend>4 · Referência</legend><label class="photo-import-check"><input type="checkbox" data-photo-field="keepReference"'+(draft.keepReference?' checked':'')+'> Guardar a foto como fundo removível</label>'+
    '<label class="form-field"><span>Opacidade do fundo</span><input type="range" data-photo-field="opacity" min=".05" max="1" step=".05" value="'+draft.opacity+'"></label>'+
    '<p class="photo-import-tip">Por padrão, criamos uma folha limpa para evitar linhas duplicadas. O fundo é uma referência opcional, não registros importados. Depois você pode removê-lo, redimensionar elementos e trocar texturas no editor.</p>'+
    '<label class="photo-import-check photo-import-confirm"><input type="checkbox" required data-photo-field="accepted"'+(draft.accepted?' checked':'')+'> Entendi que a nova página terá os dias vazios. Vou marcar meus registros manualmente.</label></fieldset>'+
    '</div></div><div class="photo-import-footer"><p class="photo-import-tip">Nada será salvo até você confirmar.</p><button class="button button-ghost" type="button" data-photo-action="cancel">Cancelar</button>'+
    '<button class="button button-primary" type="submit" data-photo-submit'+(!draft.src||draft.busy?' disabled':'')+'>Criar página editável</button></div></form></section></div>';
}
function updateOverlays(modal,draft,updateFields=true){
  for(const node of modal.querySelectorAll('[data-photo-overlay]')){
    const kind=node.dataset.photoOverlay,g=draft.geometry[kind];
    node.style.left=g.x+'%';node.style.top=g.y+'%';node.style.width=g.w+'%';node.style.height=g.h+'%';
    node.classList.toggle('is-selected',kind===draft.selected);
    if(kind==='title')node.querySelector('.photo-overlay-label').textContent=draft.title||'Título';
  }
  for(const tab of modal.querySelectorAll('[data-photo-kind]')){
    const selected=tab.dataset.photoKind===draft.selected;tab.setAttribute('aria-pressed',String(selected));tab.classList.toggle('is-selected',selected);
  }
  const warning=modal.querySelector('[data-photo-layout-warning]');if(warning)warning.textContent=layoutWarning(draft);
  if(updateFields){const g=draft.geometry[draft.selected];for(const input of modal.querySelectorAll('[data-photo-geometry]'))input.value=g[input.dataset.photoGeometry];}
}
function updatePreview(modal,draft){
  modal.querySelector('[data-photo-stage-wrap]').innerHTML=renderStage(draft);
  modal.querySelector('[data-photo-file-name]').textContent=draft.fileName;
  modal.querySelector('[data-photo-status]').textContent=draft.status;
  modal.querySelector('[data-photo-action="detect"]').disabled=!draft.detected||draft.busy;
  modal.querySelector('[data-photo-submit]').disabled=!draft.src||draft.busy;
  modal.querySelector('[data-photo-file]').disabled=draft.busy;
  updateOverlays(modal,draft);
}
function updateLegends(modal,draft){
  modal.querySelector('[data-photo-legend-wrap]').innerHTML=legendRows(draft);
  modal.querySelector('[data-photo-action="add-legend"]').disabled=draft.legends.length>=MAX_TRACKER_LEGENDS;
}
function activeModal(app){
  const m=app.querySelector('[data-photo-session]');
  return m&&session?.token===m.dataset.photoSession?m:null;
}
function readInput(input,modal,draft){
  if(input.hasAttribute('data-photo-geometry')){
    if(input.value===''||!Number.isFinite(Number(input.value)))return;
    const kind=draft.selected,key=input.dataset.photoGeometry;
    draft.geometry[kind]=normalizePhotoGeometry(kind,{...draft.geometry[kind],[key]:Number(input.value)});if(kind==='legend')draft.legendManual=true;
    updateOverlays(modal,draft,false);
  }else if(input.hasAttribute('data-photo-field')){
    const key=input.dataset.photoField;
    draft[key]=input.type==='checkbox'?input.checked:input.type==='number'||input.type==='range'?Number(input.value):input.value;
    if(key==='title')updateOverlays(modal,draft,false);
  }else if(input.hasAttribute('data-photo-legend')){
    const row=draft.legends[Number(input.dataset.photoLegend)];
    if(row)row[input.dataset.photoLegendField]=input.value;
  }
}

/** Install after app creation. Never mutates an existing tracker. */
export function attachPhotoImport(app,{getState,createImportedTracker,showToast=()=>{},closeModal}={}) {
  if(!app?.addEventListener)return;
  let drag=null;
  const cancel=()=>{session=null;drag=null;closeModal?.();};
  app.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-photo-action]'),modal=activeModal(app);
    if(!button||!modal?.contains(button))return;
    event.preventDefault();const draft=session.draft;
    switch(button.dataset.photoAction){
      case 'cancel':cancel();break;
      case 'select':draft.selected=button.dataset.photoKind;updateOverlays(modal,draft);break;
      case 'detect':
        if(draft.detected){draft.geometry.grid={...draft.detected.geometry};placeSuggestedLegend(draft);draft.selected='grid';draft.status='Sugestão aplicada. Confira cada limite e faça os ajustes que precisar.';updatePreview(modal,draft);}
        break;
      case 'reset': {
        const base=initialDraft(draft.bookId);draft.geometry=base.geometry;draft.legendManual=false;draft.selected='grid';updateOverlays(modal,draft);break;
      }
      case 'tidy':{
        const base=initialDraft(draft.bookId);draft.geometry=base.geometry;draft.legendManual=false;draft.selected='grid';draft.keepReference=false;modal.querySelector('[data-photo-field="keepReference"]').checked=false;draft.status='Folha organizada. A grade e a legenda agora usam espaços separados, sem o fundo da foto.';updatePreview(modal,draft);break;
      }
      case 'add-legend':
        if(draft.legends.length<MAX_TRACKER_LEGENDS){draft.legends.push({label:'',emoji:'•',display:'color',color:PALETTE[draft.legends.length]});placeSuggestedLegend(draft);updateLegends(modal,draft);updateOverlays(modal,draft);modal.querySelector('[data-photo-legend="'+(draft.legends.length-1)+'"][data-photo-legend-field="label"]')?.focus();}
        break;
      case 'remove-legend':
        if(draft.legends.length>1){draft.legends.splice(Number(button.dataset.photoIndex),1);updateLegends(modal,draft);}
        break;
    }
  });
  app.addEventListener('input',event=>{const modal=activeModal(app);if(modal?.contains(event.target))readInput(event.target,modal,session.draft);});
  app.addEventListener('change',async event=>{
    const modal=activeModal(app);if(!modal?.contains(event.target))return;
    const draft=session.draft;
    if(!event.target.hasAttribute('data-photo-file')){
      readInput(event.target,modal,draft);
      if(event.target.hasAttribute('data-photo-geometry'))updateOverlays(modal,draft);
      return;
    }
    const file=event.target.files?.[0];
    if(!file)return;
    const token=session.token;draft.busy=true;draft.status='Preparando a imagem e procurando traços regulares…';updatePreview(modal,draft);
    try{
      const result=await decodePhoto(file);
      if(session?.token!==token||!activeModal(app))return;
      Object.assign(draft,result);
      if(result.detected){
        draft.geometry.grid={...result.detected.geometry};placeSuggestedLegend(draft);
        draft.status='Encontrei um possível padrão de '+result.detected.columns+' colunas por '+result.detected.rows+' linhas. Confira a caixa antes de criar.';
      }else draft.status='Não encontrei uma grade confiável nesta foto. Você pode posicionar tudo manualmente.';
      draft.selected='grid';
    }catch(error){if(session?.token===token)draft.status=error.message||'Não consegui carregar a imagem.';}
    finally{if(session?.token===token){draft.busy=false;const current=activeModal(app);if(current)updatePreview(current,draft);}}
  });
  app.addEventListener('pointerdown',event=>{
    const modal=activeModal(app),overlay=event.target.closest?.('[data-photo-overlay]');
    if(!modal||!overlay||!modal.contains(overlay)||!session.draft.src||event.button>0)return;
    const draft=session.draft,kind=overlay.dataset.photoOverlay,stage=overlay.closest('[data-photo-stage]'),rect=stage.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    draft.selected=kind;updateOverlays(modal,draft);
    drag={token:session.token,id:event.pointerId,kind,resize:!!event.target.closest('[data-photo-resize]'),startX:event.clientX,startY:event.clientY,geometry:{...draft.geometry[kind]},width:rect.width,height:rect.height};
    overlay.setPointerCapture?.(event.pointerId);event.preventDefault();
  });
  app.addEventListener('pointermove',event=>{
    const modal=activeModal(app);if(!modal||!drag||session.token!==drag.token||event.pointerId!==drag.id)return;
    const dx=(event.clientX-drag.startX)*100/drag.width,dy=(event.clientY-drag.startY)*100/drag.height, g=drag.geometry;
    const patch=drag.resize?{w:clamp(g.w+dx,0,100-g.x),h:clamp(g.h+dy,0,100-g.y)}:{x:g.x+dx,y:g.y+dy};
    if(drag.kind==='legend')session.draft.legendManual=true;
    session.draft.geometry[drag.kind]=normalizePhotoGeometry(drag.kind,{...g,...patch});updateOverlays(modal,session.draft);
  });
  const stop=event=>{if(drag?.id===event.pointerId)drag=null;};
  app.addEventListener('pointerup',stop);app.addEventListener('pointercancel',stop);app.addEventListener('lostpointercapture',stop);
  app.addEventListener('submit',async event=>{
    if(event.target.id!=='photo-import-form')return;
    event.preventDefault();
    const modal=activeModal(app),current=session;
    if(!modal||!current||current.draft.busy)return;
    const draft=current.draft;
    if(!draft.src||!draft.accepted){showToast('Escolha uma foto e confirme a revisão das marcas.');return;}
    try{
      const payload=buildPhotoTrackerPayload(draft);
      if(!getState?.().notebooks?.some(b=>b.id===draft.bookId))throw new Error('O caderno não está mais disponível.');
      if(typeof createImportedTracker!=='function')throw new Error('Importação ainda não conectada ao caderno.');
      draft.busy=true;updatePreview(modal,draft);
      const result=await createImportedTracker(draft.bookId,payload);
      if(result===false)throw new Error('Não foi possível salvar a página.');
      if(session===current){const stillOpen=!!activeModal(app);session=null;if(stillOpen)closeModal?.();} // parent may already navigate
      showToast('Página criada sem registros importados. Você já pode editar!');
    }catch(error){if(session===current){draft.busy=false;const m=activeModal(app);if(m){draft.status=error.message||'Não foi possível criar a página.';updatePreview(m,draft);}}showToast(error.message||'Não foi possível importar a página.');}
  });
  // Closing the modal via Escape/backdrop drops the temporary photo and draft.
  if(typeof MutationObserver!=='undefined'){
    const observer=new MutationObserver(()=>{if(session&&!app.querySelector('[data-photo-session]')){session=null;drag=null;}});
    observer.observe(app,{childList:true,subtree:true});
  }
}
