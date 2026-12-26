import { MAX_TRACKER_LEGENDS, MAX_TRACKER_ENTRIES, isValidDateKey, normalizeTrackerDefinition, normalizeTrackerEntries } from './tracker-engine.js';
import { defaultJournalLayout, normalizeJournalLayout, normalizePageSymbol, layoutImageChars, JOURNAL_IMAGE_BUDGET, PAPER_WIDTH, PAPER_HEIGHT } from './journal-editor.js';

const LEGACY_PAGE_LIMIT=499; // Reserve one page for recovery/review.
const LEGACY_TAG_LIMIT=500;
const LEGACY_ORPHAN_LIMIT=500;
const LEGACY_ENTRY_TAG_LIMIT=256;
const LEGACY_ENTRY_LEGEND_LIMIT=256;
const MAX_JOURNAL_OBJECTS=32;
const MAX_IMAGE=160000;
const MAX_BACKDROP=260000;
const MAX_REVIEW=320000;
const HEX=/^#[a-fA-F0-9]{6}$/;
const own=(obj,key)=>Object.hasOwn(obj||{},key);
const obj=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const arr=value=>Array.isArray(value)?value:[];
const rawText=value=>{
  if(value===null||value===undefined)return '';
  if(typeof value==='string')return value;
  if(typeof value==='object'){try{return JSON.stringify(value);}catch{return String(value);}}
  return String(value);
};
const bounded=(v,max)=>rawText(v).slice(0,max);
const clamp=(value,min,max,fallback)=>value!==null&&value!==''&&Number.isFinite(Number(value))?Math.min(max,Math.max(min,Number(value))):fallback;
const color=(v,fallback)=>HEX.test(String(v??''))?String(v).toLowerCase():fallback;
const rotation=v=>((Number.isFinite(Number(v))?Number(v):0)%360+540)%360-180;
const ownChoice=(values,key,fallback)=>own(values,key)?values[key]:fallback;
const asDateString=(input,fallback)=>typeof input==='string'&&Number.isFinite(Date.parse(input))?new Date(Date.parse(input)).toISOString():fallback;
const hasEntryData=entry=>Array.isArray(entry)?entry.length>0:obj(entry)&&(arr(entry.tags).length>0||!!rawText(entry.value).trim()||!!rawText(entry.note).trim());
const validTracker=tracker=>obj(tracker)&&(Array.isArray(tracker.tags)||obj(tracker.entries))&&(typeof tracker.title==='string'||own(tracker,'year')||own(tracker,'id'));
const extract=raw=>Array.isArray(raw)?raw:obj(raw)&&!Array.isArray(raw.notebooks)&&Array.isArray(raw.trackers)?raw.trackers:null;

function isLegacyTrackerBackup(raw) {
  const trackers=extract(raw);
  if(!trackers)return false;
  if(obj(raw)&&own(raw,'app')&&raw.app!=='tracker')return false;
  if(obj(raw)&&raw.app==='tracker')return true;
  return trackers.some(validTracker);
}

function createIdAllocator(existingIds) {
  const used=new Set();
  if(existingIds&&typeof existingIds!=='string'&&typeof existingIds[Symbol.iterator]==='function'){
    for(const value of existingIds)if(typeof value==='string')used.add(value);
  }
  return (prefix,hint,max=80)=>{
    const safe=String(hint??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,45)||'item';
    const base=(prefix+'-'+safe).slice(0,max);
    let next=base,suffix=2;
    while(used.has(next)){const tail='-'+suffix++;next=base.slice(0,max-tail.length)+tail;}
    used.add(next);return next;
  };
}

function readLegacyValue(raw) {
  const original=rawText(raw);
  const clean=original.trim();
  if(!clean)return {number:null,unmapped:original.trim()?original:''};
  // Dot/comma decimal accepted, but no ambiguous mixed separators, time, units or words.
  if(!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(clean))return {number:null,unmapped:original};
  const number=Number(clean.replace(',','.'));
  return Number.isFinite(number)&&Math.abs(number)<=1_000_000_000?{number,unmapped:''}:{number:null,unmapped:original};
}

function imageDimensions(bytes,mime) {
  const u8=i=>bytes.charCodeAt(i)||0;
  const big16=i=>u8(i)*256+u8(i+1);
  const big32=i=>u8(i)*16777216+u8(i+1)*65536+u8(i+2)*256+u8(i+3);
  const le24=i=>u8(i)+u8(i+1)*256+u8(i+2)*65536;
  const ratio=(w,h)=>w>0&&h>0&&Number.isFinite(w/h)?Math.min(20,Math.max(.05,w/h)):null;
  if(mime==='png'&&bytes.length>=24)return ratio(big32(16),big32(20));
  if(mime==='jpeg'){
    let i=2;
    while(i+9<bytes.length){
      if(u8(i)!==255){i++;continue;}
      while(i<bytes.length&&u8(i)===255)i++;
      const marker=u8(i++);
      if(marker===216||marker===217||marker===1||marker>=208&&marker<=215)continue;
      const len=big16(i);
      if(len<2||i+len>bytes.length)break;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&len>=7)return ratio(big16(i+5),big16(i+3));
      if(marker===218)break;i+=len;
    }
  }
  if(mime==='webp'&&bytes.length>=30){
    if(bytes.slice(12,16)==='VP8X')return ratio(le24(24)+1,le24(27)+1);
    if(bytes.slice(12,16)==='VP8 '&&u8(23)===157&&u8(24)===1&&u8(25)===42)return ratio((u8(26)+256*u8(27))&16383,(u8(28)+256*u8(29))&16383);
    if(bytes.slice(12,16)==='VP8L'&&u8(20)===47)return ratio(1+(u8(21)|(u8(22)&63)<<8),1+((u8(22)>>6)|u8(23)<<2|(u8(24)&15)<<10));
  }
  return null;
}

function localImage(value,limit) {
  if(typeof value!=='string')return {error:'invalid'};
  const source=value.trim();
  if(!source)return {empty:true};
  if(/^https?:\/\//i.test(source)||/^\/\//.test(source))return {error:'external'};
  const match=/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(source);
  if(!match)return {error:'format'};
  let mime=match[1].toLowerCase(),payload=match[2].replace(/\s/g,'');
  if(mime==='jpg')mime='jpeg';
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(payload)||payload.length%4===1)return {error:'invalid'};
  if(payload.length%4){if(payload.endsWith('='))return {error:'invalid'};payload+= '='.repeat(4-payload.length%4);}
  const src=`data:image/${mime};base64,${payload}`;
  if(src.length>limit)return {error:'size'};
  try {
    const bytes=globalThis.atob(payload);
    const valid=mime==='png'?bytes.startsWith('\x89PNG\r\n\x1a\n'):mime==='jpeg'?bytes.startsWith('\xff\xd8\xff'):bytes.slice(0,4)==='RIFF'&&bytes.slice(8,12)==='WEBP';
    if(!valid)return {error:'invalid'};
    const ratio=imageDimensions(bytes,mime);
    if(!ratio)return {error:'invalid'};
    return {src,ratio};
  } catch { return {error:'invalid'}; }
}

function imageBox(input,asset,w,maxH=100) {
  const width=clamp(w,5,100,16),height=Math.min(maxH,clamp(asset.ratio?width*PAPER_WIDTH/(asset.ratio*PAPER_HEIGHT):width*.7,4,100,12));
  return {
    kind:'image',id:input.id,src:asset.src,alt:input.alt,
    x:clamp(input.x,0,100-width,58),y:clamp(input.y,0,100-height,50),w:width,h:height,
    rotation:rotation(input.rotation),opacity:clamp(input.opacity,.1,1,1)
  };
}

function convertLegacyTrackerBackup(raw,options={}) {
  if(!isLegacyTrackerBackup(raw))throw new Error('O arquivo não parece ser um backup JSON do Tracker Android antigo.');
  const trackers=extract(raw);
  if(!trackers?.length)throw new Error('O backup antigo não contém trackers.');
  const selectedNow=options.now instanceof Date?options.now:new Date(options.now??Date.now());
  const now=Number.isFinite(selectedNow.getTime())?selectedNow:new Date();
  const stamp=now.toISOString(),currentYear=Math.min(2100,Math.max(1900,now.getFullYear()));
  const alloc=createIdAllocator(options.existingIds);
  const report={
    sourceTrackers:trackers.length,importedTrackers:0,skippedTrackers:0,pages:0,
    sourceEntries:0,importedEntries:0,skippedEntries:0,emptyEntries:0,
    sourceImages:0,importedImages:0,skippedImages:0,imageChars:0,
    archivedLegends:0,orphanLegends:0,warningDetails:[],warnings:[],
    recoveryPageId:null,activePageId:null
  };
  const warnings=new Map(),review=[];
  let reviewChars=0,omittedReview=0;
  const warn=(code,message,n=1)=>{
    if(n<=0)return;
    const old=warnings.get(code);
    if(old)old.count+=n;else warnings.set(code,{code,message,count:n});
  };
  const addReview=text=>{
    const line=String(text);
    const room=MAX_REVIEW-reviewChars;
    if(room<=40){omittedReview++;return;}
    if(line.length+2>room){review.push(line.slice(0,Math.max(0,room-36))+'… (conteúdo adicional no original)');reviewChars=MAX_REVIEW;omittedReview++;return;}
    review.push(line);reviewChars+=line.length+2;
  };
  let imageBudget=clamp(options.imageBudget,0,JOURNAL_IMAGE_BUDGET,JOURNAL_IMAGE_BUDGET);
  const notebookId=alloc('legacy-book','tracker-importado');
  const notebook={id:notebookId,title:'Trackers importados',subtitle:'Cópia do Tracker Android antigo · arquivo original preservado',emoji:'▦',category:'Importados',cover:'#d8b6aa',coverStyle:'linen',pages:[],createdAt:stamp};

  if(obj(raw)&&own(raw,'version')&&raw.version!==1)warn('version','O arquivo indica uma versão diferente da exportação antiga v1; revise os dados reconhecidos.');
  for(let index=0;index<trackers.length;index++){
    const old=trackers[index];
    if(!validTracker(old)||notebook.pages.length>=LEGACY_PAGE_LIMIT){
      report.skippedTrackers++;
      if(obj(old)){
        const entryCount=old.entries&&typeof old.entries==='object'?Object.keys(old.entries).length:0;
        const imageCount=[old.headerImage,old.referencePhoto,...arr(old.stickers).map(s=>s?.src)].filter(Boolean).length;
        report.sourceEntries+=entryCount;report.skippedEntries+=entryCount;
        report.sourceImages+=imageCount;report.skippedImages+=imageCount;
      }
      warn(!validTracker(old)?'invalid-tracker':'page-limit',!validTracker(old)?'Um tracker inválido não pôde ser importado.':'Limite de páginas desta importação alcançado; trackers adicionais ficaram no arquivo original.');
      addReview(`Tracker #${index+1}: ${!validTracker(old)?'estrutura não reconhecida':'limite de páginas'}${obj(old)?` · ${bounded(old.title,100)}`:''}.`);
      continue;
    }
    const context=`Tracker #${index+1} — ${bounded(old.title||'Meu tracker',90)}`;
    const reviewField=(name,value,limit)=>{
      const text=rawText(value);
      if(text.length>limit){warn('text-limits','Um ou mais textos excederam os limites do app; o conteúdo original está indicado na página de revisão.');addReview(`${context} · ${name}:\n${text}`);}
      return text.slice(0,limit);
    };
    const title=reviewField('Título',old.title||'Meu tracker',90)||'Meu tracker';
    const subtitle=reviewField('Subtítulo',old.subtitle,150);
    const pageId=alloc('legacy-page',old.id||title);
    const entriesSource=old.entries!==null&&typeof old.entries==='object'?old.entries:{};
    if(old.entries!==undefined&&old.entries!==null&&typeof old.entries!=='object'){warn('entries-structure','Um tracker contém registros em formato inválido; revise o backup original.');addReview(`${context}: estrutura original de registros não reconhecida: ${rawText(old.entries)}`);}
    const validDates=Object.keys(entriesSource).filter(date=>isValidDateKey(date)&&hasEntryData(entriesSource[date])).sort();
    const requestedYear=Number(old.year);
    const year=Number.isInteger(requestedYear)&&requestedYear>=1900&&requestedYear<=2100?requestedYear:validDates.length?Number(validDates.at(-1).slice(0,4)):currentYear;
    if(year!==requestedYear){warn('year','Ano de visualização incompatível; usamos o ano válido mais recente registrado ou o ano atual.');addReview(`${context}: ano original ${rawText(old.year)||'(ausente)'}, convertido para ${year}.`);}
    const createdAt=asDateString(old.createdAt,stamp);
    if(old.createdAt&&!Number.isFinite(Date.parse(old.createdAt)))warn('timestamp','Alguma data de criação inválida foi substituída pela data da importação.');

    const imageStart=report.imageChars;
    let objects=defaultJournalLayout().objects.filter(o=>['title','grid','legend'].includes(o.kind));
    let backdrop=null;
    const paperMap={none:'blank',dots:'dots',grid:'grid',lines:'ruled',gingham:'grid',confetti:'dots',stars:'dots'};
    const fontMap={script:'lettering',hand:'lettering',serif:'serif',sans:'sans'};
    const fillMap={gradient:'gradient',stripes:'stripes',split:'split',dots:'split',solid:'single'};
    const paper=ownChoice(paperMap,old.paperTexture,'dots'),font=ownChoice(fontMap,old.titleFont,'lettering'),fill=ownChoice(fillMap,old.cellStyle,'split');
    if(['gingham','confetti','stars'].includes(old.paperTexture)||old.paperTexture&&!own(paperMap,old.paperTexture)){
      warn('texture','Texturas antigas sem equivalente foram aproximadas por um papel disponível.');addReview(`${context}: textura ${bounded(old.paperTexture,100)} → ${paper}.`);
    }
    if(old.paperTexture&&old.paperTexture!=='none'&&(own(old,'paperTextureColor')||own(old,'paperTextureOpacity'))){
      warn('texture-ink','A cor e a intensidade da textura antiga não têm ajuste equivalente nesta versão; foram anotadas para referência.');
      addReview(`${context}: textura original cor ${bounded(old.paperTextureColor,60)||'(padrão)'}, intensidade ${bounded(old.paperTextureOpacity,40)||'(padrão)'}.`);
    }
    if(old.cellStyle==='dots'||old.cellStyle&&!own(fillMap,old.cellStyle)){warn('fill','O estilo de cores antigo sem equivalente foi convertido para células divididas.');addReview(`${context}: células ${bounded(old.cellStyle,100)} → ${fill}.`);}
    if(old.titleFont==='hand'||old.titleFont&&!own(fontMap,old.titleFont)){warn('font','Uma fonte antiga foi aproximada pelo lettering atual.');addReview(`${context}: tipografia ${bounded(old.titleFont,100)} → ${font}.`);}
    const background=color(old.background,'#fffaf8'),ink=color(old.titleColor,'#705660');
    if(old.background&&!HEX.test(String(old.background))||old.titleColor&&!HEX.test(String(old.titleColor)))warn('theme-color','Cores inválidas foram substituídas por cores legíveis.');
    objects=objects.map(o=>o.kind==='title'?{...o,font,color:ink}:o);

    const takeImage=(value,role,limit=MAX_IMAGE)=>{
      if(value===undefined||value===null||value==='')return null;
      report.sourceImages++;
      const asset=localImage(value,limit);
      if(asset.empty){report.sourceImages--;return null;}
      const reason=asset.error||(asset.src.length>imageBudget?'budget':null);
      if(reason){
        report.skippedImages++;
        const reasons={external:'URL externa (não acessada)',format:'formato de imagem incompatível',size:'acima do limite por imagem',invalid:'dados de imagem inválidos',budget:'orçamento total de imagens do armazenamento local',objects:'limite de objetos por página'};
        warn('image-'+reason,`Imagem não importada: ${reasons[reason]||'motivo não reconhecido'}. O original permanece no backup.`);
        addReview(`${context}: ${role} não importado (${reasons[reason]||'incompatível'}).`);
        return null;
      }
      report.importedImages++;report.imageChars+=asset.src.length;imageBudget-=asset.src.length;return asset;
    };
    const skipImageForObjects=(value,role)=>{
      if(value===undefined||value===null||value==='')return;
      report.sourceImages++;report.skippedImages++;warn('image-objects','Imagem não importada: limite de objetos por página. O original permanece no backup.');
      addReview(`${context}: ${role} não importado (limite de objetos).`);
    };

    const header=takeImage(old.headerImage,'imagem do cabeçalho');
    if(header){
      objects=objects.map(o=>o.kind==='title'?{...o,x:5,w:71,h:8.4}:o);
      objects.push(imageBox({id:'legacy-header',alt:'Imagem de cabeçalho original',x:79,y:1,rotation:0,opacity:1},header,16,9.6));
    }
    const reference=takeImage(old.referencePhoto,'foto original de referência',MAX_BACKDROP);
    if(reference){
      if(reference.src.length>MAX_IMAGE){
        backdrop={src:reference.src,fit:'contain',opacity:.2};
        warn('reference-backdrop','Uma foto de referência maior foi mantida como fundo translúcido e editável da folha.');
        addReview(`${context}: foto de referência mantida como plano de fundo, não como elemento livre.`);
      }else objects.push(imageBox({id:'legacy-reference',alt:'Foto original de referência',x:59,y:64,rotation:0,opacity:1},reference,36,31));
    }
    const emoji=reviewField('Símbolo',old.emoji,100);
    const symbol=normalizePageSymbol(emoji);
    if(emoji&&!symbol){
      if(objects.length<MAX_JOURNAL_OBJECTS){
        objects=objects.map(o=>o.kind==='title'?{...o,x:Math.max(12,o.x),w:Math.min(o.w,header?64:82)}:o);
        objects.push({id:'legacy-symbol',kind:'text',x:2,y:2.5,w:10,h:6,size:6,font:'sans',align:'center',color:ink,text:emoji,rotation:0,opacity:1});
        warn('symbol','Símbolos fora do catálogo atual foram mantidos como elementos de texto editáveis.');
      }else{warn('symbol-limit','Um símbolo não coube na folha atual; foi mantido nas notas de revisão.');addReview(`${context}: símbolo original ${emoji}.`);}
    }
    const stickers=arr(old.stickers).map((s,i)=>({s,i})).sort((a,b)=>clamp(a.s?.z,-10000,10000,1)-clamp(b.s?.z,-10000,10000,1)||a.i-b.i);
    if(stickers.length)warn('sticker-layout','Posição e rotação dos adesivos foram adaptadas à folha atual; a ordem entre eles foi preservada.');
    for(const {s,i} of stickers){
      if(!obj(s)||!s.src){if(s!=null)warn('invalid-sticker','Um adesivo sem imagem válida não pôde ser importado.');continue;}
      if(objects.length>=MAX_JOURNAL_OBJECTS){skipImageForObjects(s.src,`adesivo #${i+1}`);continue;}
      const asset=takeImage(s.src,`adesivo #${i+1}`);
      if(!asset)continue;
      objects.push(imageBox({id:`legacy-sticker-${i+1}`,alt:'Adesivo original '+(i+1),x:s.x,y:s.y,rotation:s.rotation,opacity:s.opacity},asset,clamp(s.w,7,55,16)));
    }
    const layout=normalizeJournalLayout({version:2,paper,background,ink,fill,showSymbols:true,legendMode:'group',backdrop,objects});
    const keptImageChars=layoutImageChars(layout);
    // All objects previously validated and within budget; normalization should not silently lose one.
    const acceptedChars=report.imageChars-imageStart;
    if(keptImageChars!==acceptedChars){
      warn('image-normalized','Uma imagem mudou durante a normalização; confira a página de revisão.');
      addReview(`${context}: diferença de ${acceptedChars-keptImageChars} caracteres de imagens após normalização.`);
      imageBudget+=acceptedChars-keptImageChars;report.imageChars=imageStart+keptImageChars;
    }

    const aliases=new Map(),legends=[],archivedLegends=[];
    const legendAlloc=createIdAllocator([]);
    const addLegend=(sourceId,tag,orphan=false)=>{
      const lid=legendAlloc(orphan?'legacy-orphan':'legacy-key',sourceId||tag?.label||'sem-id',48);
      const originalLabel=rawText(tag?.label)||'Opção antiga';
      const label=orphan?`Legenda antiga ${bounded(sourceId,24)||'sem ID'}`:reviewField(`Legenda ${sourceId||'(sem id)'}`,originalLabel,40);
      const emoji=reviewField(`Símbolo da legenda ${sourceId||'(sem id)'}`,tag?.symbol||'•',12);
      const l={id:lid,label:label||'Opção antiga',emoji:emoji||'•',color:color(tag?.color,'#a4afc1'),display:'both',symbolColor:'#403b38',tintSymbol:false};
      if(tag?.color&&!HEX.test(String(tag.color)))warn('tag-color','Uma cor de legenda inválida foi substituída por uma cor neutra.');
      if(!orphan&&legends.length<MAX_TRACKER_LEGENDS)legends.push(l);else{archivedLegends.push(l);report.archivedLegends++;}
      if(orphan)report.orphanLegends++;
      if(sourceId!==null){if(!aliases.has(sourceId))aliases.set(sourceId,[]);aliases.get(sourceId).push(lid);}
      return lid;
    };
    let acceptedTags=0;
    for(const tag of arr(old.tags)){
      if(!obj(tag)||acceptedTags>=LEGACY_TAG_LIMIT){
        warn('tag-limit','Alguma legenda inválida ou acima do limite não pôde ser convertida; confira o backup original.');
        if(obj(tag))addReview(`${context}: legenda não convertida ${bounded(tag.id,100)} — ${rawText(tag.label)}.`);continue;
      }
      const sourceId=own(tag,'id')?rawText(tag.id):null;
      if(sourceId!==null&&aliases.has(sourceId)){warn('duplicate-tag','IDs de legenda antigos duplicados receberam novos IDs; as marcações históricas referenciam todas as opções correspondentes.');addReview(`${context}: ID de legenda duplicado ${bounded(sourceId,100)}.`);}
      addLegend(sourceId,tag);acceptedTags++;
    }
    if(acceptedTags>MAX_TRACKER_LEGENDS)warn('archived-limit','Só as oito primeiras legendas ficam ativas; as demais foram arquivadas para preservar as marcações.',acceptedTags-MAX_TRACKER_LEGENDS);
    if(!legends.length){
      const lid=legendAlloc('legacy-key','sem-legendas',48);
      legends.push({id:lid,label:'Adicione suas legendas',emoji:'•',color:'#a4afc1',display:'color',symbolColor:'#403b38',tintSymbol:false});
      warn('empty-legend','Um tracker sem legendas recebeu uma opção neutra editável; nenhuma marca histórica foi inventada.');
    }
    const normalizedEntries={};
    const fullValueLabel=rawText(old.valueLabel).trim()||'Valor';
    const label=reviewField('Nome do campo de valor',fullValueLabel,40);
    const labelOriginal=fullValueLabel.slice(0,200);
    let numericEnabled=!!rawText(old.valueLabel).trim();
    let orphanCount=0;
    const sourceRows=Object.entries(entriesSource).sort(([a],[b])=>a.localeCompare(b));
    report.sourceEntries+=sourceRows.length;
    const remainingDates=new Set(validDates.slice(-MAX_TRACKER_ENTRIES));
    for(const [date,source] of sourceRows){
      const isArray=Array.isArray(source);
      const value=obj(source)?source.value:'',noteOriginal=obj(source)?rawText(source.note):'';
      const sourceTags=isArray?source:arr(source?.tags);
      if(isValidDateKey(date)&&(isArray||obj(source))&&!hasEntryData(source)){report.emptyEntries++;continue;}
      if(!isValidDateKey(date)||!remainingDates.has(date)||!isArray&&!obj(source)){
        report.skippedEntries++;
        const reason=!isValidDateKey(date)?'dia inválido ou fora de 1900–2100':!remainingDates.has(date)?'limite de registros por tracker':'estrutura inválida';
        warn(!isValidDateKey(date)?'invalid-date':!remainingDates.has(date)?'entry-limit':'invalid-entry',`Registro não entrou na grade anual (${reason}); dados reconhecidos estão na página de revisão.`);
        addReview(`${context} · ${bounded(date,100)} (${reason})\nLegenda(s): ${sourceTags.map(rawText).join(', ')}\n${labelOriginal}: ${rawText(value)}\nObservação: ${noteOriginal||(!isArray&&!obj(source)?rawText(source):'')}`);
        continue;
      }
      const legendIds=new Set(),unmappedTags=[];
      const distinct=[...new Set(sourceTags.map(rawText))];
      if(distinct.length>LEGACY_ENTRY_TAG_LIMIT)unmappedTags.push(...distinct.slice(LEGACY_ENTRY_TAG_LIMIT));
      for(const tagId of distinct.slice(0,LEGACY_ENTRY_TAG_LIMIT)){
        let target=aliases.get(tagId);
        if(!target){
          if(orphanCount>=LEGACY_ORPHAN_LIMIT){unmappedTags.push(tagId);continue;}
          addLegend(tagId,{label:tagId,color:'#a4afc1',symbol:'•'},true);orphanCount++;
          warn('orphan-legend','Marcações sem legenda no arquivo original receberam uma legenda antiga arquivada, sem atribuir significado.');
          addReview(`${context}: ID original sem legenda: ${tagId||'(sem ID)'}.`);
          target=aliases.get(tagId);
        }
        for(const lid of target||[]){if(legendIds.size>=LEGACY_ENTRY_LEGEND_LIMIT&&!legendIds.has(lid)){if(!unmappedTags.includes(tagId))unmappedTags.push(tagId);break;}legendIds.add(lid);}
      }
      let note=noteOriginal;
      const parsed=readLegacyValue(value);
      if(parsed.number!==null)numericEnabled=true;
      if(parsed.unmapped){
        note+=(note?'\n':'')+`${labelOriginal} (texto original): ${parsed.unmapped}`;
        warn('text-value','Valores textuais ou incompatíveis com o campo numérico foram mantidos nas observações.');
      }
      if(unmappedTags.length){
        note+=(note?'\n':'')+'Marcações adicionais antigas: consulte a página de revisão.';
        warn('entry-tags','Algumas marcações acima dos limites foram documentadas na revisão, sem inventar legendas.');
        addReview(`${context} · ${date}, marcações adicionais sem mapeamento:\n${unmappedTags.join(', ')}`);
      }
      if(note.length>5000){
        warn('long-note','Uma observação excede 5.000 caracteres; o texto original está na revisão.');
        addReview(`${context} · ${date}, observação completa:\n${note}`);
        note=note.slice(0,4930)+'\n[…] Consulte a página Revisão da importação.';
      }
      if(!legendIds.size&&parsed.number===null&&!note.trim()){report.emptyEntries++;continue;}
      normalizedEntries[date]={legendIds:[...legendIds],value:parsed.number,note,updatedAt:asDateString(source?.updatedAt,createdAt)};
    }
    const tracker=normalizeTrackerDefinition({year,allowMultiple:true,legends,archivedLegends,numericField:{enabled:numericEnabled,label:label||'Valor',unit:''}},now);
    const trackerEntries=normalizeTrackerEntries(normalizedEntries,tracker,now);
    const entryCount=Object.keys(trackerEntries).length;
    if(entryCount!==Object.keys(normalizedEntries).length){
      const diff=Object.keys(normalizedEntries).length-entryCount;
      report.skippedEntries+=diff;warn('post-normalize','Algum registro não passou na validação final e está documentado na revisão.',diff);
      for(const [date,entry] of Object.entries(normalizedEntries))if(!own(trackerEntries,date))addReview(`${context} · ${date}: ${JSON.stringify(entry)}`);
    }
    report.importedEntries+=entryCount;
    const page={
      id:pageId,type:'tracker',title,subtitle,...(symbol?{symbol}:{}),updatedAt:createdAt,
      entries:{legacyImport:{source:'tracker-android-v0.4',sourceId:bounded(old.id,100),originalYear:bounded(old.year,12),originalEmoji:emoji,originalPaper:bounded(old.paperTexture,50),originalTextureColor:bounded(old.paperTextureColor,30),originalTextureOpacity:bounded(old.paperTextureOpacity,30),originalFont:bounded(old.titleFont,50),originalCellStyle:bounded(old.cellStyle,50),createdAt}},
      journal:layout,tracker,trackerEntries
    };
    notebook.pages.push(page);report.importedTrackers++;
    if(!report.activePageId&&obj(raw)&&own(raw,'activeId')&&rawText(old.id)===rawText(raw.activeId))report.activePageId=pageId;
  }
  if(!notebook.pages.length)throw new Error('Nenhuma página válida foi encontrada no arquivo antigo. Nenhum dado foi alterado.');
  if(omittedReview)warn('review-limit','O texto de revisão atingiu o limite de tamanho; o backup original continua sendo a referência completa.',omittedReview);
  report.warningDetails=[...warnings.values()];
  report.warnings=report.warningDetails.map(w=>w.message+(w.count>1?` (${w.count} ocorrências)`:'')); 
  if(report.warnings.length||review.length){
    const recoveryPageId=alloc('legacy-page','revisao-da-importacao');
    const intro=['Revisão da importação do Tracker Android antigo','Esta é uma cópia local. Guarde o JSON original: alguns campos visualmente incompatíveis foram adaptados, e itens fora dos limites não foram transferidos para a grade.',`Trackers importados: ${report.importedTrackers} de ${report.sourceTrackers}. Registros importados: ${report.importedEntries}. Registros fora da grade: ${report.skippedEntries}. Imagens importadas: ${report.importedImages}; não importadas: ${report.skippedImages}.`,`• ${report.warnings.join('\n• ')}`];
    notebook.pages.push({id:recoveryPageId,title:'Revisão da importação',subtitle:'Adaptações, registros fora da grade e itens para conferir',type:'notes',updatedAt:stamp,entries:{body:[...intro,...review].join('\n\n')}});
    report.recoveryPageId=recoveryPageId;
  }
  report.pages=notebook.pages.length;
  report.importedPages=report.pages;
  if(!report.activePageId)report.activePageId=notebook.pages[0].id;
  return {notebook,report};
}

export { isLegacyTrackerBackup, convertLegacyTrackerBackup };
