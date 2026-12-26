import {escapeHtml as esc,icon} from '../ui/icons.js';
const color=(v, fallback='#c9a7ae')=>/^#[0-9a-f]{6}$/i.test(String(v||''))?v:fallback;
const bounded=(v,lo,hi,f=lo)=>v===''||v==null||!Number.isFinite(Number(v))?f:Math.max(lo,Math.min(hi,Number(v)));
const text=(v,n=120)=>String(v||'').trim().slice(0,n);
const id=(v,p)=>String(v||globalThis.crypto?.randomUUID?.()||p+Math.random().toString(36).slice(2)).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80);
const date=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v):'';
const statusLabels={wish:'Quero ler',reading:'Lendo',done:'Concluído',paused:'Em pausa'};
let selectedBook='', selectedGoal='', readingFilter='all';
const fields=(v)=>v||{};
function distinct(items){const seen=new Set();return items.filter(x=>x.id&&!seen.has(x.id)&&seen.add(x.id));}
export function normalizeReading(raw={}) {
  const books=Array.isArray(raw?.books)?raw.books:[], clean=[];
  for(const b of books.slice(0,400)){
    if(!b||!text(b.title))continue;
    const total=Math.round(bounded(b.total,0,50000)),current=Math.round(bounded(b.current,0,total||50000));
    clean.push({id:id(b.id,'book'),title:text(b.title,120),author:text(b.author,100),status:Object.hasOwn(statusLabels,b.status)?b.status:'wish',total,current,rating:Math.round(bounded(b.rating,0,5)),notes:text(b.notes,2000),color:color(b.color),onShelf:b.onShelf===true,finished:date(b.finished)});
  }
  return {books:distinct(clean)};
}
export function normalizeGoals(raw={}) {
  const list=Array.isArray(raw?.items)?raw.items:[], items=[];
  for(const g of list.slice(0,200)){
    if(!g||!text(g.title))continue;
    items.push({id:id(g.id,'goal'),title:text(g.title),current:bounded(g.current,0,1e9),target:bounded(g.target,.01,1e9,1),unit:text(g.unit,20),due:date(g.due),color:color(g.color,'#a1af97'),notes:text(g.notes,400),archived:g.archived===true});
  }
  return {items:distinct(items)};
}
const option=(name,map,current)=>'<select name="'+name+'">'+Object.entries(map).map(([v,label])=>'<option value="'+v+'" '+(v===current?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
const fld=(title,body)=>'<label class="personal-form-field"><span>'+title+'</span>'+body+'</label>';
const input=(name,value,attrs='')=>'<input name="'+name+'" value="'+esc(value??'')+'" '+attrs+'>';
const area=(name,value,attrs='')=>'<textarea name="'+name+'" '+attrs+'>'+esc(value||'')+'</textarea>';
const btn=(kind,action,label,value='')=>'<button type="button" class="personal-action" data-personal-action="'+action+'" data-personal-kind="'+kind+'" data-personal-id="'+esc(value)+'">'+label+'</button>';
export function renderShelfBooks(raw={}){
  const visible=normalizeReading(raw).books.filter(b=>b.onShelf).slice(0,18);
  if(!visible.length)return '<span class="living-shelf-empty">Uma estante para suas histórias.</span>';
  return '<span class="living-shelf-books">'+visible.map(b=>'<span class="living-shelf-volume" style="--book:'+b.color+'" role="img" aria-label="'+esc(b.title)+'" title="'+esc(b.title)+'"><i></i><b>'+esc(b.title)+'</b><span></span></span>').join('')+'</span>';
}
function readingForm(b={}){
  return '<form class="personal-form" data-personal-form="reading" data-id="'+esc(b.id||'')+'"><h3>'+(b.id?'Editar leitura':'Adicionar livro')+'</h3><div class="personal-form-grid">'+fld('Título',input('title',b.title,'required maxlength="120" placeholder="Qual história te acompanha?"'))+fld('Autor(a)',input('author',b.author,'maxlength="100"'))+fld('Situação',option('status',statusLabels,b.status||'wish'))+fld('Cor da lombada','<input type="color" name="color" value="'+color(b.color)+'">')+fld('Página atual',input('current',b.current??0,'type="number" min="0" max="50000" step="1"'))+fld('Total de páginas (opcional)',input('total',b.total||'','type="number" min="0" max="50000" step="1"'))+fld('Avaliação',option('rating',{'0':'Sem avaliação','1':'★','2':'★★','3':'★★★','4':'★★★★','5':'★★★★★'},String(b.rating||0)))+fld('Data de conclusão (opcional)',input('finished',b.finished,'type="date"'))+'</div>'+fld('Notas e lembranças',area('notes',b.notes,'maxlength="2000" rows="3"'))+'<label class="personal-check"><input type="checkbox" name="onShelf" '+(b.onShelf?'checked':'')+'> Mostrar este livro na estante da mesa</label><div class="personal-actions">'+btn('reading','cancel','Cancelar')+'<button class="button button-primary" type="submit">Guardar livro</button></div></form>';
}
export function renderReading(raw={},view={}){
  const {books}=normalizeReading(raw),list=books.filter(b=>readingFilter==='all'||b.status===readingFilter),edit=books.find(b=>b.id===selectedBook);
  const summary=Object.entries(statusLabels).map(([k,v])=>'<div><strong>'+books.filter(b=>b.status===k).length+'</strong><small>'+v+'</small></div>').join('');
  return '<section class="personal-journal"><div class="personal-intro"><div><span class="eyebrow">ESTANTE VIVA</span><h2>Histórias que ficam.</h2><p>Guarde suas leituras e escolha quais volumes aparecem na estante.</p></div>'+btn('reading','new','+ Livro')+'</div><div class="personal-summary">'+summary+'</div><div class="personal-shelf">'+renderShelfBooks(raw)+'</div><div class="personal-filters" role="group" aria-label="Filtrar leituras">'+[['all','Todas'],...Object.entries(statusLabels)].map(([k,v])=>'<button type="button" data-personal-kind="reading" data-personal-action="filter" data-personal-id="'+k+'" aria-pressed="'+String(readingFilter===k)+'">'+v+'</button>').join('')+'</div>'+(selectedBook?readingForm(edit||{}):'')+'<div class="personal-list">'+(list.length?list.map(b=>'<article class="personal-reading-item"><div class="personal-book-cover" style="--book:'+b.color+'"><b>'+esc(b.title)+'</b><small>'+esc(b.author)+'</small></div><div><span class="eyebrow">'+statusLabels[b.status]+'</span><h3>'+esc(b.title)+'</h3><p>'+esc(b.author||'')+(b.rating?' · '+'★'.repeat(b.rating):'')+'</p>'+(b.total?'<div class="personal-progress" aria-label="Progresso '+Math.round(100*b.current/b.total)+'%"><span style="width:'+Math.min(100,100*b.current/b.total)+'%"></span></div><small>'+b.current+' de '+b.total+' páginas</small>':b.current?'<small>Página '+b.current+'</small>':'')+(b.notes?'<p class="personal-note">'+esc(b.notes)+'</p>':'')+'<div class="personal-actions">'+btn('reading','edit','Editar',b.id)+btn('reading','shelf',b.onShelf?'Tirar da estante':'Pôr na estante',b.id)+btn('reading','delete','Excluir',b.id)+'</div></div></article>').join(''):'<div class="personal-empty"><span>📖</span><h3>'+ (books.length?'Nenhum livro nesta categoria.':'Sua biblioteca começa com uma história.')+'</h3><p>Você pode adicionar aos poucos, sem metas obrigatórias.</p></div>')+'</div></section>';
}
function goalForm(g={}){
  return '<form class="personal-form" data-personal-form="goals" data-id="'+esc(g.id||'')+'"><h3>'+(g.id?'Editar intenção':'Nova intenção')+'</h3><div class="personal-form-grid">'+fld('O que deseja realizar?',input('title',g.title,'required maxlength="120"'))+fld('Unidade (ex.: livros, reais, horas)',input('unit',g.unit,'maxlength="20"'))+fld('Quanto já foi feito?',input('current',g.current??0,'type="number" min="0" step="any"'))+fld('Meta',input('target',g.target??1,'type="number" min=".01" step="any" required'))+fld('Data desejada (opcional)',input('due',g.due,'type="date"'))+fld('Cor','<input type="color" name="color" value="'+color(g.color,'#a1af97')+'">')+'</div>'+fld('Pequenos passos ou motivo',area('notes',g.notes,'maxlength="400" rows="2"'))+'<div class="personal-actions">'+btn('goals','cancel','Cancelar')+'<button class="button button-primary" type="submit">Guardar intenção</button></div></form>';
}
export function renderGoals(raw={}){
  const {items}=normalizeGoals(raw),edit=items.find(g=>g.id===selectedGoal);
  return '<section class="personal-journal"><div class="personal-intro"><div><span class="eyebrow">UM PASSO DE CADA VEZ</span><h2>O que importa para você?</h2><p>Metas flexíveis, sem cobrança por dias perfeitos.</p></div>'+btn('goals','new','+ Intenção')+'</div>'+(selectedGoal?goalForm(edit||{}):'')+'<div class="personal-list">'+(items.length?items.map(g=>{const pct=Math.min(100,Math.round(g.current/g.target*100));return '<article class="personal-goal '+(g.archived?'archived':'')+'"><div class="personal-goal-head"><span style="--goal:'+g.color+'">♡</span><div><h3>'+esc(g.title)+'</h3><small>'+g.current.toLocaleString('pt-BR')+' / '+g.target.toLocaleString('pt-BR')+' '+esc(g.unit)+(g.due?' · '+esc(g.due.split('-').reverse().join('/')):'')+'</small></div><strong>'+pct+'%</strong></div><div class="personal-progress" style="--progress:'+g.color+'"><span style="width:'+pct+'%"></span></div>'+(g.notes?'<p>'+esc(g.notes)+'</p>':'')+'<div class="personal-actions">'+btn('goals','edit','Atualizar',g.id)+btn('goals','archive',g.archived?'Reativar':'Arquivar',g.id)+btn('goals','delete','Excluir',g.id)+'</div></article>'}).join(''):'<div class="personal-empty"><span>🌱</span><h3>Um espaço para começar.</h3><p>Escolha algo significativo para você, no seu próprio ritmo.</p></div>')+'</div></section>';
}
export function attachPersonal(app,{getState,updateLife,render,showToast}){
  app.addEventListener('click',event=>{
    const b=event.target?.closest?.('[data-personal-action]');if(!b)return;event.preventDefault();
    const kind=b.dataset.personalKind,action=b.dataset.personalAction,which=b.dataset.personalId;
    if(!['reading','goals'].includes(kind))return;
    const section=kind==='reading'?normalizeReading(getState().life?.reading):normalizeGoals(getState().life?.goals), key=kind==='reading'?'books':'items';
    if(action==='new'||action==='edit'||action==='cancel'){if(kind==='reading')selectedBook=action==='cancel'?'':action==='new'?'new':which;else selectedGoal=action==='cancel'?'':action==='new'?'new':which;render();return;}
    if(action==='filter'&&kind==='reading'){readingFilter=which;render();return;}
    let list=section[key];if(action==='delete'){if(!globalThis.window?.confirm?.('Excluir este item?'))return;list=list.filter(x=>x.id!==which);}
    else if(action==='shelf'&&kind==='reading')list=list.map(b=>b.id===which?{...b,onShelf:!b.onShelf}:b);
    else if(action==='archive'&&kind==='goals')list=list.map(g=>g.id===which?{...g,archived:!g.archived}:g);else return;
    try{updateLife(kind,{[key]:list});showToast('Alteração guardada.');}catch(e){showToast(e.message);}
  });
  app.addEventListener('submit',event=>{
    const form=event.target,kind=form?.dataset?.personalForm;if(!['reading','goals'].includes(kind))return;event.preventDefault();
    const fd=new FormData(form), key=kind==='reading'?'books':'items', section=kind==='reading'?normalizeReading(getState().life?.reading):normalizeGoals(getState().life?.goals), existing=section[key].find(x=>x.id===form.dataset.id);
    const item={...existing,...Object.fromEntries(fd.entries()),id:existing?.id||id(null,kind)};
    if(kind==='reading')item.onShelf=fd.has('onShelf');
    const next=section[key].filter(x=>x.id!==item.id);next.push(item);
    try{updateLife(kind,{[key]:next});if(kind==='reading')selectedBook='';else selectedGoal='';render();showToast(kind==='reading'?'Livro guardado.':'Intenção guardada.');}catch(e){showToast(e.message);}
  });
}
