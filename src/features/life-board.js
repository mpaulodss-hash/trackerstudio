// Offline magnetic board, checklists and local-date birthdays, intentionally independent of app shell.
const esc = (v='') => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const text = (v,max=90) => String(v??'').trim().slice(0,max);
const clamp = (v,min,max,fallback) => { const n=Number(v); return v===''||v==null||!Number.isFinite(n)?fallback:Math.min(max,Math.max(min,n)); };
const hex = (v,fallback='#f2d2d8') => /^#[0-9a-f]{6}$/i.test(String(v||''))?String(v).toLowerCase():fallback;
const safeId = (v,fallback) => /^[a-z0-9_-]{1,80}$/i.test(String(v||''))?String(v):fallback;
const id = prefix => prefix+'-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9));
const IMAGE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
export const BOARD_IMAGE_MAX=280000;
export const BOARD_IMAGE_BUDGET=2200000;
export const BOARD_CARD_MAX=40;
const KINDS=['vision','photo','note'];
const RELATIONS=['Família','Amizade','Amor','Trabalho','Conhecido','Outro'];
const RELATION_COLORS={'Família':'#d7a1b4','Amizade':'#9ab49c','Amor':'#db948e','Trabalho':'#9faecc','Conhecido':'#d3b28c','Outro':'#bdabc9'};
const CARD_LABEL={vision:'Vision board',photo:'Foto favorita',note:'Bilhete'};
const PALETTES={'rose':'#f4e3df','sage':'#e0e9de','ivory':'#f7efd9','sand':'#eadbc6'};
const PINS={'rose':'Rosé','sage':'Sálvia','ivory':'Marfim','sand':'Areia'};
const TASK_FILTERS={all:'Todas',today:'Hoje',overdue:'Anteriores a hoje',upcoming:'Próximas',undated:'Sem data',done:'Concluídas'};

const pad=n=>String(n).padStart(2,'0');
export function localDateKey(now=new Date()) {
  return String(now.getFullYear()).padStart(4,'0')+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
}
const isLeap=y=>y%4===0&&(y%100!==0||y%400===0);
const daysInMonth=(y,m)=>[31,isLeap(y)?29:28,31,30,31,30,31,31,30,31,30,31][m-1]||0;
export function validBoardDate(value) {
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));
  if(!m)return '';
  const y=+m[1],mo=+m[2],d=+m[3];
  return y>=1900&&y<=2199&&d>=1&&d<=daysInMonth(y,mo)?m[0]:'';
}
function normalizeList(list,prefix,max,fn) {
  const seen=new Set(),out=[];
  if(!Array.isArray(list))return out;
  for(let i=0;i<list.length&&out.length<max;i++) {
    const value=list[i];
    if(!value||typeof value!=='object')continue;
    let itemId=safeId(value.id,prefix+'-'+i);
    if(seen.has(itemId))continue;
    const item=fn(value,itemId,i);
    if(item){seen.add(itemId);out.push(item);}
  }
  return out;
}
const position=i=>({x:3+(i%3)*32,y:5+(Math.floor(i/3)%3)*30});
export function normalizeBoard(raw={}) {
  raw=raw&&typeof raw==='object'?raw:{};
  const reminders=normalizeList(raw.reminders,'task',240,(v,itemId)=>{
    const title=text(v.title,110); if(!title)return null;
    return {id:itemId,title,detail:text(v.detail,500),date:validBoardDate(v.date),done:v.done===true,
      pinned:v.pinned===true,createdOn:validBoardDate(v.createdOn),completedOn:v.done===true?validBoardDate(v.completedOn):''};
  });
  const birthdays=normalizeList(raw.birthdays,'person',240,(v,itemId)=>{
    const name=text(v.name,100); if(!name)return null;
    const month=Number(v.month),day=Number(v.day),year=(v.year==null||v.year==='')?null:Number(v.year);
    if(!Number.isInteger(month)||!Number.isInteger(day)||month<1||month>12||day<1||day>daysInMonth(year||2000,month))return null;
    if(year!==null&&(!Number.isInteger(year)||year<1900||year>2199))return null;
    const relation=text(v.relation,45)||'Conhecido';
    return {id:itemId,name,month,day,year,relation,color:hex(v.color,RELATION_COLORS[relation]||RELATION_COLORS.Outro),note:text(v.note,300)};
  });
  let imageChars=0;
  const cards=normalizeList(raw.cards,'card',BOARD_CARD_MAX,(v,itemId,i)=>{
    const kind=KINDS.includes(v.kind)?v.kind:'note',w=clamp(v.w,18,48,28),p=position(i);
    let src=typeof v.src==='string'&&v.src.length<=BOARD_IMAGE_MAX&&IMAGE.test(v.src)?v.src:'';
    if(imageChars+src.length>BOARD_IMAGE_BUDGET)src='';
    imageChars+=src.length;
    return {id:itemId,kind,title:text(v.title,84),body:text(v.body,260),src,x:clamp(v.x,0,100-w,Math.min(p.x,100-w)),
      y:clamp(v.y,0,86,p.y),w,rotate:clamp(v.rotate,-18,18,[-5,3,-2][i%3]),color:hex(v.color,kind==='vision'?'#dce5d4':'#f5dfca')};
  });
  const style=raw.style&&typeof raw.style==='object'?raw.style:{};
  return {version:1,reminders,birthdays,cards,style:{color:hex(style.color,'#e6deda'),frame:Object.hasOwn(PINS,style.frame)?style.frame:'rose'}};
}
export const boardImageChars=section=>(Array.isArray(section?.cards)?section.cards:[]).reduce((sum,c)=>sum+(typeof c?.src==='string'?c.src.length:0),0);
function dateStamp(y,m,d){return Date.UTC(y,m-1,d)/86400000;}
function observedBirthday(b,year){
  const day=b.month===2&&b.day===29&&!isLeap(year)?28:b.day;
  return {year,month:b.month,day,key:String(year).padStart(4,'0')+'-'+pad(b.month)+'-'+pad(day),observed:day!==b.day};
}
export function birthdayInfo(b,now=new Date()){
  const year=now.getFullYear(), today=dateStamp(year,now.getMonth()+1,now.getDate());
  let next=observedBirthday(b,year),delta=dateStamp(next.year,next.month,next.day)-today;
  if(delta<0){next=observedBirthday(b,year+1);delta=dateStamp(next.year,next.month,next.day)-today;}
  return {nextYear:next.year,nextMonth:next.month,nextDay:next.day,nextDate:next.key,observed:next.observed,daysUntil:delta,today:delta===0,age:b.year&&next.year>=b.year?next.year-b.year:null};
}
export function upcomingBirthdays(birthdays,now=new Date()){
  return normalizeBoard({birthdays}).birthdays.map(b=>({...b,...birthdayInfo(b,now)})).sort((a,b)=>a.daysUntil-b.daysUntil||a.name.localeCompare(b.name,'pt-BR'));
}
export function reminderStatus(task,now=new Date()){
  if(task.done)return 'done';
  if(!task.date)return 'undated';
  const today=localDateKey(now);
  return task.date<today?'overdue':task.date===today?'today':'upcoming';
}
export function reminderSummary(reminders,now=new Date()){
  const summary={today:0,overdue:0,upcoming:0,undated:0,done:0,pending:0};
  for(const task of normalizeBoard({reminders}).reminders){const status=reminderStatus(task,now);summary[status]++;if(status!=='done')summary.pending++;}
  return summary;
}
export function filterReminders(reminders,filter='all',now=new Date()){
  const tasks=normalizeBoard({reminders}).reminders;
  return tasks.filter(t=>filter==='all'||reminderStatus(t,now)===filter).sort((a,b)=>(+a.done)-(+b.done)||(+b.pinned)-(+a.pinned)||(a.date||'9999').localeCompare(b.date||'9999')||a.title.localeCompare(b.title,'pt-BR'));
}
const fmtDate=key=>{const safe=validBoardDate(key);return safe?safe.slice(8,10)+'/'+safe.slice(5,7)+'/'+safe.slice(0,4):'Sem data';};
const ui={cardId:null,taskId:null,personId:null,filter:'all',birthdayFilter:'all',undo:null};
const button=(action,label,extra='')=>'<button type="button" class="lb-button" data-board-action="'+action+'" '+extra+'>'+label+'</button>';
const open=(tab,label,cls='lb-button')=>'<button type="button" class="'+cls+'" data-action="open-life" data-life-tab="'+tab+'">'+label+'</button>';
const input=(name,value='',extra='')=>'<input name="'+name+'" value="'+esc(value)+'" '+extra+'>';
const field=(label,control)=>'<label class="lb-field"><span>'+label+'</span>'+control+'</label>';
const select=(name,values,selected)=>'<select name="'+name+'">'+Object.entries(values).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===selected?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>';
const textArea=(name,value,max=260)=>'<textarea name="'+name+'" maxlength="'+max+'" rows="3">'+esc(value||'')+'</textarea>';
const panel=(title,desc,body)=>'<section class="lb-panel"><header class="lb-heading"><div><span class="lb-kicker">MEU CANTINHO · PAPELARIA ROSÉ</span><h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p></div><nav class="lb-nav" aria-label="Navegar no mural">'+open('board','Mural')+open('reminders','Checklist')+open('birthdays','Aniversários')+'</nav></header>'+body+'</section>';
const undo=(kind)=>ui.undo?.kind===kind?'<div class="lb-undo" role="status">Item removido. '+button('undo','Desfazer')+'</div>':'';
const pinContents=c=>'<span class="lb-magnet" aria-hidden="true"></span>'+(c.src?'<img src="'+esc(c.src)+'" alt="'+esc(c.title||CARD_LABEL[c.kind])+'" draggable="false">':'')+(c.title?'<strong>'+esc(c.title)+'</strong>':'')+(c.body?'<span>'+esc(c.body)+'</span>':'')+(!c.src&&!c.title&&!c.body?'<span>'+CARD_LABEL[c.kind]+'</span>':'');
const pinStyle=c=>'--pin-x:'+c.x+'%;--pin-y:'+c.y+'%;--pin-w:'+c.w+'%;--pin-rot:'+c.rotate+'deg;--paper:'+c.color+';';
function boardSurface(section,{editable=false}={}){
  const frame=PALETTES[section.style.frame]||PALETTES.rose;
  const cards=section.cards.map(c=>editable?'<button type="button" data-board-action="edit-card" data-id="'+c.id+'" data-board-pin="'+c.id+'" class="lb-pin '+(c.src?'lb-photo':'')+(ui.cardId===c.id?' is-selected':'')+'" style="'+pinStyle(c)+'" aria-label="Editar '+esc(c.title||CARD_LABEL[c.kind])+'">'+pinContents(c)+'</button>':'<span class="lb-pin" style="'+pinStyle(c)+'">'+pinContents(c)+'</span>').join('');
  return '<div class="lb-magnetic" style="--frame:'+frame+';--board:'+section.style.color+'" data-board-surface>'+cards+(!cards?'<div class="lb-board-empty"><span aria-hidden="true">✿</span><strong>Um cantinho só seu</strong><small>Adicione sonhos, fotos e bilhetes quando quiser.</small></div>':'')+'</div>';
}
export function renderWallBoard(raw,options={}){
  const section=normalizeBoard(raw),now=options.now||new Date(),counts=reminderSummary(section.reminders,now),birthdays=upcomingBirthdays(section.birthdays,now),today=birthdays.filter(b=>b.today);
  const pins=section.cards.slice(0,3).map(c=>'<span class="lb-wall-photo" style="--paper:'+c.color+';--rot:'+c.rotate+'deg">'+(c.src?'<img src="'+esc(c.src)+'" alt="" draggable="false">':'<span>'+esc(c.title||CARD_LABEL[c.kind])+'</span>')+'</span>').join('');
  const reminderLine=counts.today?counts.today+' para hoje':counts.overdue?counts.overdue+' pendente'+(counts.overdue===1?'':'s'):'Tudo no seu ritmo';
  const birthdayLine=today.length?today.map(b=>b.name.split(/\s+/)[0]).slice(0,2).join(', ')+(today.length>2?' +'+(today.length-2):''):'Sem aniversários hoje';
  return '<div class="lb-wall-board" style="--wall-frame:'+PALETTES[section.style.frame]+';--wall-board:'+section.style.color+'" role="group" aria-label="Mural magnético">'+
    '<button type="button" class="lb-wall-main" data-action="open-life" data-life-tab="board" aria-label="Abrir vision board e fotos"><span class="lb-wall-title">Meu mural</span><span class="lb-wall-photos">'+(pins||'<span class="lb-wall-empty" aria-hidden="true">✿ <span>sonhos &amp; memórias</span></span>')+'</span></button>'+
    '<div class="lb-wall-postits"><button type="button" class="lb-wall-check" data-action="open-life" data-life-tab="reminders" aria-label="Abrir checklist; '+counts.pending+' lembretes pendentes"><i aria-hidden="true"></i><span aria-hidden="true">☑</span><strong>Checklist</strong><small class="lb-postit-full">'+esc(reminderLine)+'</small><small class="lb-postit-compact" aria-hidden="true">'+counts.pending+' pend.</small></button>'+
    '<button type="button" class="lb-wall-birth'+(today.length?' is-celebrating':'')+'" data-action="open-life" data-life-tab="birthdays" aria-label="'+(today.length?'Aniversariantes hoje: '+esc(today.map(b=>b.name).join(', ')):'Abrir aniversários; nenhum hoje')+'"><i aria-hidden="true"></i><span aria-hidden="true">🎂</span><strong>'+ (today.length?today.length+' hoje':'Aniversários')+'</strong><small class="lb-postit-full">'+esc(birthdayLine)+'</small><small class="lb-postit-compact" aria-hidden="true">'+today.length+' hoje</small></button></div></div>';
}
export function renderBoard(raw,view={}){
  const section=normalizeBoard(raw),card=section.cards.find(c=>c.id===ui.cardId);
  const c=card||{kind:'vision',title:'',body:'',src:'',x:5,y:5,w:28,rotate:-4,color:'#dce5d4'};
  const canAdd=section.cards.length<BOARD_CARD_MAX||!!card;
  const counts=reminderSummary(section.reminders),today=upcomingBirthdays(section.birthdays).filter(b=>b.today);
  const form='<form class="lb-form" data-board-form="card" data-id="'+esc(card?.id||'')+'"><h3>'+(card?'Editar elemento':'Pendurar algo')+'</h3>'+
    field('Tipo',select('kind',{vision:'Vision board',photo:'Foto favorita',note:'Bilhete'},c.kind))+
    field('Título',input('title',c.title,'maxlength="84" placeholder="O que quero celebrar…"'))+
    field('Anotação',textArea('body',c.body))+
    field('Imagem (opcional)','<input type="file" name="picture" accept="image/jpeg,image/png,image/webp">')+
    (c.src?'<div class="lb-form-preview"><img src="'+esc(c.src)+'" alt="Imagem atual"><label><input type="checkbox" name="removeImage"> Retirar imagem</label></div>':'')+
    '<div class="lb-form-grid">'+field('Cor do papel',input('color',c.color,'type="color"'))+field('Largura %',input('w',c.w,'type="number" min="18" max="48" step="1"'))+
    field('Posição X %',input('x',Math.round(c.x),'type="number" min="0" max="82" step="1"'))+field('Posição Y %',input('y',Math.round(c.y),'type="number" min="0" max="86" step="1"'))+
    field('Inclinação °',input('rotate',c.rotate,'type="number" min="-18" max="18" step="1"'))+'</div>'+
    '<div class="lb-actions"><button class="lb-button lb-primary" type="submit" '+(!canAdd?'disabled':'')+'>'+(card?'Salvar elemento':'Adicionar ao mural')+'</button>'+
    (card?button('new-card','Novo')+button('delete-card','Excluir','data-id="'+card.id+'"'):'')+'</div>'+
    '<small>Fotos são compactadas no aparelho, sem envio. Até '+BOARD_CARD_MAX+' elementos; imagens compartilham o espaço local.</small></form>';
  const appearance='<form class="lb-form lb-appearance" data-board-form="appearance"><h3>Meu quadro</h3><div class="lb-form-grid">'+field('Cor da superfície',input('color',section.style.color,'type="color"'))+field('Moldura',select('frame',PINS,section.style.frame))+'</div><button class="lb-button" type="submit">Aplicar acabamento</button></form>';
  return panel('Meu mural','Memórias, intenções e pequenos compromissos.',undo('cards')+
    '<div class="lb-board-shortcuts">'+open('reminders','☑ Checklist · '+counts.pending)+' '+open('birthdays','🎂 Aniversários · '+today.length+' hoje')+'</div>'+
    '<div class="lb-board-layout"><div><div class="lb-surface-tools"><small>Arraste os cartões para arrumar o mural.</small>'+button('arrange','Organizar em grade')+'</div>'+boardSurface(section,{editable:true})+
    '<div class="lb-card-index">'+section.cards.map(c=>button('edit-card',esc(c.title||CARD_LABEL[c.kind]),'data-id="'+c.id+'" aria-pressed="'+(card?.id===c.id)+'"')).join('')+'</div></div><aside>'+form+appearance+'</aside></div>');
}
function taskForm(task){
  const t=task||{title:'',detail:'',date:'',pinned:false};
  return '<form class="lb-form" data-board-form="task" data-id="'+esc(task?.id||'')+'"><h3>'+(task?'Editar lembrete':'Novo lembrete')+'</h3>'+
    field('O que quero lembrar?',input('title',t.title,'required maxlength="110" placeholder="Ex.: Enviar uma mensagem"'))+
    field('Quando (opcional)',input('date',t.date,'type="date" min="1900-01-01" max="2199-12-31"'))+
    field('Detalhes',textArea('detail',t.detail,500))+
    '<label class="lb-check"><input type="checkbox" name="pinned" '+(t.pinned?'checked':'')+'> Fixar no topo da checklist</label>'+
    '<div class="lb-actions"><button class="lb-button lb-primary" type="submit">'+(task?'Salvar alterações':'Adicionar lembrete')+'</button>'+(task?button('new-task','Cancelar'):'')+'</div></form>';
}
const taskDue=(task,status)=>status==='done'?'Concluído'+(task.completedOn?' · '+fmtDate(task.completedOn):''):status==='today'?'Hoje':status==='overdue'?'Data já passou · '+fmtDate(task.date):fmtDate(task.date);
export function renderReminders(raw,view={}){
  const section=normalizeBoard(raw),now=view.now||new Date(),counts=reminderSummary(section.reminders,now),tasks=filterReminders(section.reminders,ui.filter,now),selected=section.reminders.find(t=>t.id===ui.taskId);
  const stats='<div class="lb-stats"><div><span>Para hoje</span><strong>'+counts.today+'</strong></div><div><span>Concluídas</span><strong>'+counts.done+'</strong></div><div><span>Outras pendentes</span><strong>'+(counts.pending-counts.today)+'</strong></div></div>';
  const filters='<div class="lb-filters" aria-label="Filtrar lembretes">'+Object.entries(TASK_FILTERS).map(([f,label])=>button('task-filter',esc(label),'data-filter="'+f+'" aria-pressed="'+(ui.filter===f)+'"')).join('')+'</div>';
  const list='<div class="lb-checklist">'+tasks.map(t=>{const status=reminderStatus(t,now);return '<article class="lb-task '+(t.done?'is-done':'')+'"><button type="button" role="checkbox" aria-checked="'+t.done+'" class="lb-tick" data-board-action="toggle-task" data-id="'+t.id+'" aria-label="'+(t.done?'Reabrir ':'Concluir ')+esc(t.title)+'">'+(t.done?'✓':'')+'</button><div class="lb-task-body"><strong>'+esc(t.title)+(t.pinned?' <span title="Fixado">✦</span>':'')+'</strong><small>'+esc(taskDue(t,status))+'</small>'+(t.detail?'<p>'+esc(t.detail)+'</p>':'')+'</div><div class="lb-item-actions">'+button('edit-task','Editar','data-id="'+t.id+'"')+button('delete-task','Excluir','data-id="'+t.id+'" aria-label="Excluir '+esc(t.title)+'"')+'</div></article>';}).join('')+
    (!tasks.length?'<p class="lb-empty">Nenhum lembrete neste recorte. Você pode fazer as coisas no seu ritmo.</p>':'')+'</div>';
  return panel('Minha checklist','Organize o que importa, sem transformar o dia em cobrança.',undo('reminders')+stats+filters+'<div class="lb-list-layout"><div>'+list+'</div><aside>'+taskForm(selected)+'<p class="lb-small-note">O mural avisa quando você abre o Tracker Studio. Não há notificações em segundo plano enquanto o aplicativo estiver fechado.</p></aside></div>');
}
function birthdayForm(person){
  const p=person||{name:'',day:'',month:'',year:'',relation:'Conhecido',color:RELATION_COLORS.Conhecido,note:''};
  const rels=Array.from(new Set([...RELATIONS,p.relation]));
  return '<form class="lb-form" data-board-form="person" data-id="'+esc(person?.id||'')+'"><h3>'+(person?'Editar aniversário':'Adicionar pessoa')+'</h3>'+
    field('Nome',input('name',p.name,'required maxlength="100" placeholder="Nome da pessoa"'))+
    '<div class="lb-form-grid">'+field('Dia',input('day',p.day,'required type="number" min="1" max="31"'))+
    field('Mês','<select required name="month"><option value="">Escolher</option>'+['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'].map((m,i)=>'<option value="'+(i+1)+'" '+(+p.month===i+1?'selected':'')+'>'+m+'</option>').join('')+'</select>')+
    field('Ano (opcional)',input('year',p.year??'','type="number" min="1900" max="2199"'))+field('Cor do vínculo',input('color',p.color,'type="color"'))+'</div>'+
    field('Vínculo',input('relation',p.relation,'list="lb-relations" maxlength="45" required')+'<datalist id="lb-relations">'+rels.map(r=>'<option value="'+esc(r)+'"></option>').join('')+'</datalist>')+
    field('Anotação',textArea('note',p.note,300))+'<div class="lb-actions"><button class="lb-button lb-primary" type="submit">'+(person?'Salvar aniversário':'Adicionar aniversário')+'</button>'+(person?button('new-person','Cancelar'):'')+'</div></form>';
}
export function renderBirthdays(raw,view={}){
  const section=normalizeBoard(raw),now=view.now||new Date(),people=upcomingBirthdays(section.birthdays,now),today=people.filter(b=>b.today),selected=section.birthdays.find(b=>b.id===ui.personId);
  const visible=people.filter(b=>ui.birthdayFilter==='all'||ui.birthdayFilter==='today'&&b.today||ui.birthdayFilter==='month'&&b.month===now.getMonth()+1||ui.birthdayFilter==='30'&&b.daysUntil<=30);
  const filters='<div class="lb-filters">'+Object.entries({all:'Todos',today:'Hoje',month:'Este mês','30':'Próximos 30 dias'}).map(([f,label])=>button('birthday-filter',label,'data-filter="'+f+'" aria-pressed="'+(ui.birthdayFilter===f)+'"')).join('')+'</div>';
  const list='<div class="lb-birth-list">'+visible.map(b=>'<article class="lb-person" style="--relation:'+b.color+'"><span class="lb-date-chip"><strong>'+pad(b.day)+'</strong><small>'+pad(b.month)+'</small></span><div><strong>'+esc(b.name)+'</strong><small class="lb-relation"><i aria-hidden="true"></i>'+esc(b.relation)+'</small><small>'+(b.today?'Hoje!':b.daysUntil===1?'Amanhã':'Em '+b.daysUntil+' dias')+(b.age!==null?' · '+b.age+' anos':'')+(b.observed?' · celebrado em 28/02 neste ano':'')+'</small>'+(b.note?'<p>'+esc(b.note)+'</p>':'')+'</div><div class="lb-item-actions">'+button('edit-person','Editar','data-id="'+b.id+'"')+button('delete-person','Excluir','data-id="'+b.id+'" aria-label="Excluir '+esc(b.name)+'"')+'</div></article>').join('')+(!visible.length?'<p class="lb-empty">Nenhum aniversário neste período.</p>':'')+'</div>';
  const hero='<div class="lb-birth-hero"><span aria-hidden="true">🎂</span><div><h3>'+(today.length?'Hoje merece carinho!':'Dia tranquilo por aqui')+'</h3><p>'+(today.length?today.map(b=>esc(b.name)).join(', '):'Nenhum aniversário registrado para hoje.')+'</p></div></div>';
  return panel('Pessoas queridas','Datas para lembrar e celebrar do seu jeito.',undo('birthdays')+hero+filters+'<div class="lb-list-layout"><div>'+list+'</div><aside>'+birthdayForm(selected)+'<p class="lb-small-note">Datas anuais funcionam offline. Para quem nasceu em 29 de fevereiro, o lembrete aparece em 28/02 nos anos comuns. O aviso é exibido dentro do app, não como push externo.</p></aside></div>');
}
export async function prepareBoardImage(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>30*1024*1024)throw Error('Escolha uma imagem PNG, JPG ou WebP de até 30 MB.');
  const url=URL.createObjectURL(file),img=new Image();
  try{
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Não consegui abrir a imagem.'));img.src=url;});
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Não consegui preparar a imagem.');
    for(const max of [1200,1000,800,600,480,360,270]){
      const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      for(const q of [.84,.69,.52]){
        let src=canvas.toDataURL('image/webp',q);
        if(!src.startsWith('data:image/webp')){ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff7ef';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='source-over';src=canvas.toDataURL('image/jpeg',q);}
        if(src.length<=BOARD_IMAGE_MAX&&IMAGE.test(src))return src;
      }
    }
    throw Error('A foto ficou grande demais para o espaço local.');
  }finally{URL.revokeObjectURL(url);}
}
export function attachBoard(app,{getState,updateLife,render,showToast=()=>{}}){
  const get=()=>normalizeBoard(getState().life?.board);
  function save(next,message){
    const normalized=normalizeBoard(next);
    if(boardImageChars(next)!==boardImageChars(normalized))throw Error('O espaço de imagens do mural está cheio. Retire uma foto antes de adicionar outra.');
    updateLife('board',normalized);render();if(message)showToast(message);
  }
  function ensureLimit(list,max,label){if(list.length>=max)throw Error('Limite de '+label+' atingido.');}
  const edit=(collection,oldId,patch)=>collection.map(item=>item.id===oldId?{...item,...patch}:item);
  let drag=null,suppressed=0;
  function onClick(e){
    const b=e.target?.closest?.('[data-board-action]');if(!b)return;
    const action=b.dataset.boardAction,itemId=b.dataset.id,s=get();
    if(Date.now()<suppressed&&action==='edit-card'){e.preventDefault();return;}
    e.preventDefault();
    try{
      if(action==='edit-card'||action==='new-card'){ui.cardId=action==='edit-card'?itemId:null;render();}
      else if(action==='edit-task'||action==='new-task'){ui.taskId=action==='edit-task'?itemId:null;render();}
      else if(action==='edit-person'||action==='new-person'){ui.personId=action==='edit-person'?itemId:null;render();}
      else if(action==='task-filter'&&Object.hasOwn(TASK_FILTERS,b.dataset.filter)){ui.filter=b.dataset.filter;render();}
      else if(action==='birthday-filter'&&['all','today','month','30'].includes(b.dataset.filter)){ui.birthdayFilter=b.dataset.filter;render();}
      else if(action==='arrange'){
        const cards=s.cards.map((c,i)=>({...c,w:28,x:3+(i%3)*32,y:Math.min(86,4+Math.floor(i/3)*16),rotate:[-3,2,0][i%3]}));
        save({...s,cards},'Mural organizado.');
      }else if(action==='toggle-task'){
        const t=s.reminders.find(v=>v.id===itemId);if(!t)return;
        save({...s,reminders:edit(s.reminders,itemId,{done:!t.done,completedOn:!t.done?localDateKey():''})},t.done?'Lembrete reaberto.':'Lembrete concluído.');
      }else if(['delete-task','delete-card','delete-person'].includes(action)){
        const kind={'delete-task':'reminders','delete-card':'cards','delete-person':'birthdays'}[action],index=s[kind].findIndex(v=>v.id===itemId);
        if(index<0)return;const old={kind,item:s[kind][index],index}; const previous=ui.undo;
        ui.undo=old;
        try{save({...s,[kind]:s[kind].filter(v=>v.id!==itemId)},'Item removido.');}
        catch(err){ui.undo=previous;throw err;}
        if(kind==='cards')ui.cardId=null;if(kind==='reminders')ui.taskId=null;if(kind==='birthdays')ui.personId=null;render();
      }else if(action==='undo'&&ui.undo){
        const {kind,item,index}=ui.undo,list=s[kind].slice();list.splice(index,0,item);
        const previous=ui.undo;ui.undo=null;
        try{save({...s,[kind]:list},'Item restaurado.');}catch(err){ui.undo=previous;throw err;}
      }
    }catch(err){showToast(err.message||'Não consegui guardar esta alteração.');}
  }
  app.addEventListener('click',onClick);
  app.addEventListener('change',e=>{
    const target=e.target;if(target?.name==='relation'&&target.form?.dataset?.boardForm==='person'){
      const color=target.form.elements.color;if(color&&Object.hasOwn(RELATION_COLORS,target.value))color.value=RELATION_COLORS[target.value];
    }
  });
  app.addEventListener('submit',async e=>{
    const f=e.target;if(!f?.dataset?.boardForm)return;
    e.preventDefault();const type=f.dataset.boardForm,oldId=f.dataset.id,data=new FormData(f),s=get();
    try{
      if(type==='task'){
        const title=text(data.get('title'),110);if(!title)throw Error('Escreva o lembrete.');
        const rawDate=String(data.get('date')||''),date=validBoardDate(rawDate);if(rawDate&&!date)throw Error('Confira a data do lembrete.');
        const patch={title,date,detail:text(data.get('detail'),500),pinned:data.has('pinned')};
        const existing=s.reminders.find(t=>t.id===oldId);if(!existing)ensureLimit(s.reminders,240,'lembretes');
        ui.taskId=null;save({...s,reminders:existing?edit(s.reminders,oldId,patch):[...s.reminders,{id:id('task'),...patch,createdOn:localDateKey(),done:false}]},'Lembrete salvo.');
      }else if(type==='person'){
        const raw={id:id('person'),name:data.get('name'),day:Number(data.get('day')),month:Number(data.get('month')),year:data.get('year'),relation:data.get('relation'),color:data.get('color'),note:data.get('note')};
        const [person]=normalizeBoard({birthdays:[raw]}).birthdays;
        if(!person)throw Error('Confira o nome e a data do aniversário.');
        const existing=s.birthdays.find(b=>b.id===oldId);if(!existing)ensureLimit(s.birthdays,240,'aniversários');
        ui.personId=null;save({...s,birthdays:existing?edit(s.birthdays,oldId,{...person,id:oldId}):[...s.birthdays,person]},'Aniversário salvo.');
      }else if(type==='appearance'){
        save({...s,style:{color:data.get('color'),frame:data.get('frame')}},'Acabamento alterado.');
      }else if(type==='card'){
        const old=s.cards.find(c=>c.id===oldId),file=data.get('picture'),submit=f.querySelector('button[type=submit]');
        if(!old)ensureLimit(s.cards,BOARD_CARD_MAX,'elementos');
        let src=data.has('removeImage')?'':old?.src||'';
        if(file?.size){submit.disabled=true;try{src=await prepareBoardImage(file);}finally{if(f.isConnected)submit.disabled=false;}}
        if(!f.isConnected)return; // User navigated away, don't save a stale draft.
        const fresh=get(),remaining=fresh.cards.filter(c=>c.id!==oldId);
        if(boardImageChars({cards:remaining})+src.length>BOARD_IMAGE_BUDGET)throw Error('O espaço de fotos do mural está cheio. Retire alguma imagem primeiro.');
        const kind=String(data.get('kind')),title=text(data.get('title'),84),body=text(data.get('body'),260);
        if(!title&&!body&&!src)throw Error('Adicione uma imagem, título ou anotação.');
        const patch={kind,title,body,src,x:Number(data.get('x')),y:Number(data.get('y')),w:Number(data.get('w')),rotate:Number(data.get('rotate')),color:data.get('color')};
        const exists=fresh.cards.some(c=>c.id===oldId);if(!exists)ensureLimit(fresh.cards,BOARD_CARD_MAX,'elementos');
        const newId=exists?oldId:id('card');ui.cardId=newId;
        save({...fresh,cards:exists?edit(fresh.cards,oldId,patch):[...fresh.cards,{id:newId,...patch}]},'Elemento guardado no mural.');
      }
    }catch(err){showToast(err.message||'Não consegui salvar.');}
  });
  app.addEventListener('pointerdown',e=>{
    const pin=e.target?.closest?.('[data-board-pin]');if(!pin||e.button!==0||drag)return;
    const surface=pin.closest('[data-board-surface]'),rect=surface?.getBoundingClientRect(),c=get().cards.find(x=>x.id===pin.dataset.boardPin);
    if(!rect?.width||!rect?.height||!c)return;
    drag={id:e.pointerId,pin,card:c,rect,startX:e.clientX,startY:e.clientY,moved:false,x:c.x,y:c.y};
    pin.setPointerCapture?.(e.pointerId);
  });
  app.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;drag.moved=true;e.preventDefault();
    drag.x=clamp(drag.card.x+dx/drag.rect.width*100,0,100-drag.card.w,drag.card.x);
    drag.y=clamp(drag.card.y+dy/drag.rect.height*100,0,86,drag.card.y);
    drag.pin.style.setProperty('--pin-x',drag.x+'%');drag.pin.style.setProperty('--pin-y',drag.y+'%');
  });
  const finish=(e,cancel=false)=>{
    if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;
    if(cancel){d.pin.style.setProperty('--pin-x',d.card.x+'%');d.pin.style.setProperty('--pin-y',d.card.y+'%');return;}
    if(!d.moved)return;suppressed=Date.now()+400;const s=get();ui.cardId=d.card.id;
    try{save({...s,cards:edit(s.cards,d.card.id,{x:d.x,y:d.y})});}catch(err){render();showToast(err.message);}
  };
  app.addEventListener('pointerup',finish);app.addEventListener('pointercancel',e=>finish(e,true));
}
