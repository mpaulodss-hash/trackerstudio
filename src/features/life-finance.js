
const DEFAULT_METHODS = [
  {id:'pix',name:'Pix',color:'#92aca2'}, {id:'boleto',name:'Boleto',color:'#c6a779'},
  {id:'credito',name:'Cartão de crédito',color:'#bda2cd'}, {id:'debito',name:'Cartão de débito',color:'#81aab9'},
  {id:'automatico',name:'Débito automático',color:'#c9979d'}, {id:'dinheiro',name:'Dinheiro',color:'#d7bba0'}
];
const COLORS=['#92aca2','#c9979d','#bda2cd','#c6a779','#81aab9','#b0ba86','#d0a3ba','#b3a59c'];
const CATEGORIES=['Moradia','Serviços','Saúde','Transporte','Educação','Lazer','Assinaturas','Família','Outros'];
const LIMIT_CENTS=99999999999;
const cleanText=(v,max=100)=>typeof v==='string'?v.trim().slice(0,max):'';
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const color=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:'#bda2cd';
const cents=v=>Number.isSafeInteger(v)&&v>=0&&v<=LIMIT_CENTS?v:0;
const id=prefix=>prefix+'_'+(globalThis.crypto?.randomUUID?.()??(Date.now().toString(36)+Math.random().toString(36).slice(2)));
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
function financeDate(date=new Date()){return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());}
function financeMonth(date=new Date()){return financeDate(date).slice(0,7);}
function validMonth(v){return typeof v==='string'&&/^(19\d\d|20\d\d|21\d\d)-(0[1-9]|1[0-2])$/.test(v);}
function shiftMonth(month,delta){
  if(!validMonth(month)||!Number.isInteger(delta))return financeMonth();
  const [y,m]=month.split('-').map(Number);
  const date=new Date(Date.UTC(y,m-1+delta,1));
  const result=date.getUTCFullYear()+'-'+pad(date.getUTCMonth()+1);
  return validMonth(result)?result:month;
}
function dueDate(month,day){
  if(!validMonth(month))return '';
  const [year,m]=month.split('-').map(Number);
  const max=new Date(Date.UTC(year,m,0)).getUTCDate();
  const wanted=Number.isInteger(day)?Math.max(1,Math.min(31,day)):1;
  return month+'-'+pad(Math.min(max,wanted));
}
function validDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&validMonth(v.slice(0,7))&&dueDate(v.slice(0,7),Number(v.slice(-2)))===v;}
function parseMoney(input){
  if(typeof input!=='string')return null;
  let s=input.trim().replace(/^R\$\s*/i,'').replace(/\s/g,'');
  if(!s)return null;
  if(/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(s))s=s.replace(/\./g,'').replace(',','.');
  else if(/^\d+(?:,\d{1,2})?$/.test(s))s=s.replace(',','.');
  else if(!/^\d+\.\d{1,2}$/.test(s))return null;
  const [int,fraction='']=s.split('.');
  const result=Number(int)*100+Number(fraction.padEnd(2,'0'));
  return Number.isSafeInteger(result)&&result>=0&&result<=LIMIT_CENTS?result:null;
}
const money=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((Number(v)||0)/100);
const moneyInput=v=>Number.isSafeInteger(v)?(v/100).toFixed(2).replace('.',','):'';
const monthTitle=v=>new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'-01T12:00:00Z'));
function normalizeVersion(raw){
  if(!raw||!validMonth(raw.from))return null;
  const name=cleanText(raw.name,120);if(!name||!validId(raw.methodId))return null;
  return {from:raw.from,name,amountCents:cents(raw.amountCents),methodId:raw.methodId,
    day:Number.isInteger(raw.day)?Math.min(31,Math.max(1,raw.day)):1,
    category:cleanText(raw.category,70)||'Outros',note:cleanText(raw.note,400),
    repeat:raw.repeat==='once'?'once':'monthly',active:raw.active!==false};
}
function normalizeFinance(raw){
  const o=raw&&typeof raw==='object'?raw:{};
  const methods=[];const methodIds=new Set();
  for(const m of Array.isArray(o.methods)?o.methods.slice(0,100):DEFAULT_METHODS){
    const name=cleanText(m?.name,60);if(!name||!validId(m?.id)||methodIds.has(m.id))continue;
    methodIds.add(m.id);methods.push({id:m.id,name,color:color(m.color),archived:m.archived===true});
  }
  if(!methods.length){for(const m of DEFAULT_METHODS){methods.push({...m,archived:false});methodIds.add(m.id);}}
  if(methods.every(m=>m.archived))methods[0].archived=false;
  const bills=[],billIds=new Set();
  for(const b of Array.isArray(o.bills)?o.bills.slice(0,1500):[]){
    if(!validId(b?.id)||billIds.has(b.id))continue;
    const versionMap=new Map();
    for(const v of Array.isArray(b.versions)?b.versions.slice(0,240):[]){const x=normalizeVersion(v);if(x)versionMap.set(x.from,x);}
    const versions=[...versionMap.values()].sort((a,b)=>a.from.localeCompare(b.from));
    if(!versions.length)continue;
    billIds.add(b.id);bills.push({id:b.id,versions});
  }
  const entries=[];const entryKeys=new Set();
  for(const e of Array.isArray(o.entries)?o.entries.slice(0,10000):[]){
    if(!validId(e?.billId)||!billIds.has(e.billId)||!validMonth(e.month))continue;
    const key=e.billId+'|'+e.month;if(entryKeys.has(key))continue;
    const snapshot=normalizeVersion({...e.snapshot,from:e.month});if(!snapshot)continue;
    entryKeys.add(key);entries.push({billId:e.billId,month:e.month,snapshot,
      paidCents:cents(e.paidCents),settled:e.settled===true,paidOn:validDate(e.paidOn)?e.paidOn:null,
      skipped:e.skipped===true,note:cleanText(e.note,400)});
  }
  const plans=[];const planKeys=new Set();
  for(const p of Array.isArray(o.plans)?o.plans.slice(0,1200):[]){
    if(!validMonth(p?.month)||planKeys.has(p.month))continue;
    planKeys.add(p.month);plans.push({month:p.month,incomeCents:p.incomeCents===null||p.incomeCents===undefined?null:cents(p.incomeCents),
      reserveCents:cents(p.reserveCents),variableCents:cents(p.variableCents),note:cleanText(p.note,400)});
  }
  return {version:1,methods,bills,entries,plans};
}
function activeVersion(bill,month){
  let latest=null;
  for(const v of bill.versions){if(v.from<=month)latest=v;else break;}
  return latest&&latest.active&&(latest.repeat==='monthly'||latest.from===month)?latest:null;
}
function projectFinance(raw,month=financeMonth(),today=financeDate()){
  const section=normalizeFinance(raw);if(!validMonth(month))month=financeMonth();
  if(!validDate(today))today=financeDate();
  const methodMap=new Map(section.methods.map(m=>[m.id,m]));
  const entryMap=new Map(section.entries.filter(e=>e.month===month).map(e=>[e.billId,e]));
  const rows=[];
  for(const b of section.bills){
    const entry=entryMap.get(b.id);const current=activeVersion(b,month);
    if(!entry&&!current)continue;
    // Uma ocorrência já registrada tem identidade/valor preservados; editar recorrência não reescreve história.
    const snapshot=entry?.snapshot||current;
    if(!snapshot||entry?.skipped)continue;
    const paidCents=entry?.paidCents||0;const target=snapshot.amountCents;
    const settled=entry?.settled===true&&(target===0||paidCents>=target) || (target>0&&paidCents>=target);
    const remaining=settled?0:Math.max(0,target-paidCents);
    const date=dueDate(month,snapshot.day);
    const status=settled?'paid':paidCents>0?'partial':date<today?'overdue':'pending';
    rows.push({billId:b.id,month,snapshot,current,entry,due:date,status,overdue:!settled&&date<today,
      expectedCents:target,paidCents,remainingCents:remaining,settled,
      method:methodMap.get(snapshot.methodId)||{id:snapshot.methodId,name:'Método não disponível',color:'#b3a59c',archived:true}});
  }
  rows.sort((a,b)=>a.due.localeCompare(b.due)||a.snapshot.name.localeCompare(b.snapshot.name,'pt-BR'));
  const totals={expectedCents:0,paidCents:0,remainingCents:0,settled:0,count:rows.length,overdue:0};
  const map=new Map();
  for(const row of rows){
    for(const key of ['expectedCents','paidCents','remainingCents'])totals[key]+=row[key];
    if(row.settled)totals.settled++;if(row.overdue)totals.overdue++;
    if(!map.has(row.method.id))map.set(row.method.id,{method:row.method,expectedCents:0,paidCents:0,remainingCents:0,count:0,pending:0});
    const group=map.get(row.method.id);
    for(const key of ['expectedCents','paidCents','remainingCents'])group[key]+=row[key];
    group.count++;if(!row.settled)group.pending++;
  }
  const groups=[...map.values()].sort((a,b)=>b.remainingCents-a.remainingCents||a.method.name.localeCompare(b.method.name,'pt-BR'));
  const plan=section.plans.find(p=>p.month===month)||{month,incomeCents:null,reserveCents:0,variableCents:0,note:''};
  const plannedExpenses=totals.expectedCents+plan.reserveCents+plan.variableCents;
  return {section,month,today,rows,totals,groups,plan,plannedExpenses,plannedBalance:plan.incomeCents===null?null:plan.incomeCents-plannedExpenses};
}
function saveBill(raw,idValue,month,patch){
  const state=normalizeFinance(raw);
  if(!validMonth(month))throw new Error('Competência inválida.');
  const v=normalizeVersion({...patch,from:month});
  if(!v||!Number.isSafeInteger(patch.amountCents)||patch.amountCents<0||patch.amountCents>LIMIT_CENTS||!state.methods.some(m=>m.id===v.methodId))throw new Error('Preencha os dados da conta.');
  const existing=state.bills.find(b=>b.id===idValue);
  if(idValue&&!existing)throw new Error('Conta não encontrada.');
  if(existing){if(existing.versions.length>=240&&!existing.versions.some(x=>x.from===month))throw new Error('Limite de versões da conta atingido.');existing.versions=existing.versions.filter(x=>x.from!==month).concat(v).sort((a,b)=>a.from.localeCompare(b.from));}
  else {if(state.bills.length>=1500)throw new Error('Limite de contas atingido.');state.bills.push({id:id('conta'),versions:[v]});}
  return state;
}
function saveOccurrence(raw,billId,month,patch){
  const projected=projectFinance(raw,month);const row=projected.rows.find(r=>r.billId===billId);
  if(!row)throw new Error('Conta não encontrada nesta competência.');
  const state=projected.section;
  const snapshot={...row.snapshot,...patch.snapshot,from:month};
  const checked=normalizeVersion(snapshot);
  if(!checked||!state.methods.some(m=>m.id===checked.methodId)&&checked.methodId!==row.snapshot.methodId)throw new Error('Detalhes de pagamento inválidos.');
  if(patch.paidCents!==undefined&&(!Number.isSafeInteger(patch.paidCents)||patch.paidCents<0||patch.paidCents>LIMIT_CENTS))throw new Error('Valor pago inválido.');
  if(patch.snapshot?.amountCents!==undefined&&(!Number.isSafeInteger(patch.snapshot.amountCents)||patch.snapshot.amountCents<0||patch.snapshot.amountCents>LIMIT_CENTS))throw new Error('Valor da cobrança inválido.');
  if(state.entries.length>=10000&&!row.entry)throw new Error('Limite de registros mensais atingido.');
  const paid=cents(patch.paidCents??row.paidCents);
  const settled=patch.settled??(patch.paidCents===undefined?row.entry?.settled??row.settled:paid>=checked.amountCents&&checked.amountCents>0);
  const e={billId,month,snapshot:checked,paidCents:paid,settled:!!settled,paidOn:validDate(patch.paidOn)?patch.paidOn:paid===0&&!settled?null:row.entry?.paidOn||financeDate(),note:cleanText(patch.note??row.entry?.note,400),skipped:patch.skipped===true};
  state.entries=state.entries.filter(x=>!(x.month===month&&x.billId===billId)).concat(e);
  return state;
}
function setBillEnd(raw,billId,month){
  const state=normalizeFinance(raw);
  const bill=state.bills.find(b=>b.id===billId);
  const current=bill&&activeVersion(bill,month);
  if(!current)throw new Error('Conta recorrente não encontrada.');
  if(current.repeat!=='monthly')throw new Error('Esta conta acontece apenas uma vez.');
  const next=shiftMonth(month,1);if(next===month)throw new Error('Não há próxima competência disponível.');
  // Encerrar após o mês selecionado, inclusive quando existirem revisões futuras previamente programadas.
  bill.versions=bill.versions.filter(v=>v.from<next).concat({...current,from:next,active:false}).sort((a,b)=>a.from.localeCompare(b.from));
  return state;
}
function savePlan(raw,month,patch){
  const state=normalizeFinance(raw);
  if(!validMonth(month))throw new Error('Competência inválida.');
  if(state.plans.length>=1200&&!state.plans.some(p=>p.month===month))throw new Error('Limite de planejamentos atingido.');
  state.plans=state.plans.filter(p=>p.month!==month);
  state.plans.push({month,incomeCents:patch.incomeCents===null?null:cents(patch.incomeCents),reserveCents:cents(patch.reserveCents),variableCents:cents(patch.variableCents),note:cleanText(patch.note,400)});
  return state;
}
function saveMethod(raw,idValue,patch){
  const state=normalizeFinance(raw);
  const name=cleanText(patch.name,60);
  if(!name)throw new Error('Dê um nome ao método de pagamento.');
  if(state.methods.some(m=>m.id!==idValue&&m.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')&&!m.archived))throw new Error('Já existe um método com esse nome.');
  const method=state.methods.find(m=>m.id===idValue);
  if(idValue&&!method)throw new Error('Método não encontrado.');
  if(method){method.name=name;method.color=color(patch.color);}
  else{if(state.methods.length>=100)throw new Error('Limite de métodos atingido.');state.methods.push({id:id('metodo'),name,color:color(patch.color),archived:false});}
  return state;
}
function toggleMethod(raw,idValue){
  const state=normalizeFinance(raw);
  const method=state.methods.find(m=>m.id===idValue);
  if(!method)throw new Error('Método não encontrado.');
  if(!method.archived&&state.methods.filter(m=>!m.archived).length===1)throw new Error('Mantenha pelo menos um método ativo.');
  method.archived=!method.archived;return state;
}
const ui={month:null,status:'all',method:'all',tab:'bills',panel:null,error:''};
const nowMonth=()=>validMonth(ui.month)?ui.month:financeMonth();
function action(name,label,extra='',className=''){return `<button type="button" class="fin-btn ${className}" data-finance-action="${name}" ${extra}>${label}</button>`;}
function methodOptions(methods,selected,allowArchived=false){
  return (validId(selected)&&!methods.some(m=>m.id===selected)?`<option value="${escapeHTML(selected)}" selected>Método não disponível (preservado)</option>`:'')+methods.filter(m=>!m.archived||m.id===selected||allowArchived).map(m=>`<option value="${escapeHTML(m.id)}" ${m.id===selected?'selected':''}>${escapeHTML(m.name)}${m.archived?' (arquivado)':''}</option>`).join('');
}
const categoryOptions=()=>CATEGORIES.map(c=>`<option value="${escapeHTML(c)}"></option>`).join('');
const moneyField=(name,label,value,required=true)=>`<label>${label}<span class="fin-money-input"><span>R$</span><input name="${name}" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${escapeHTML(moneyInput(value))}" ${required?'required':''} maxlength="22"></span></label>`;
const submit=(label='Salvar')=>`<button type="submit" class="fin-btn fin-primary">${label}</button>`;
const statusLabels={paid:'Pago',partial:'Parcial',overdue:'Vencida',pending:'Em aberto'};
function rowsForFilter(rows){
  return rows.filter(r=>(ui.method==='all'||r.method.id===ui.method)&&(
    ui.status==='all'||ui.status==='open'&&!r.settled||ui.status==='late'&&r.overdue||ui.status==='paid'&&r.settled));
}
function renderPanel(projected){
  if(!ui.panel)return '';
  const {section,month,rows}=projected;
  const selected=rows.find(r=>r.billId===ui.panel.id);
  const close=action('cancel','Fechar','aria-label="Fechar formulário"','fin-secondary');
  let heading='',body='';
  if(ui.panel.type==='bill'){
    const bill=selected?.current||selected?.snapshot; const defaultMethod=section.methods.find(m=>!m.archived)?.id||section.methods[0]?.id;
    heading=bill?'Editar recorrência':'Nova conta';
    body=`<form data-finance-form="bill"><label>Nome da conta<input name="name" required maxlength="120" placeholder="Aluguel, internet, mensalidade..." value="${escapeHTML(bill?.name||'')}"></label>
      <div class="fin-form-grid">${moneyField('amount','Valor previsto',bill?.amountCents)}
      <label>Vencimento (dia do mês)<input name="day" type="number" min="1" max="31" required value="${bill?.day||10}"></label>
      <label>Método de pagamento<select name="method" required>${methodOptions(section.methods,bill?.methodId||defaultMethod)}</select></label>
      <label>Categoria<input name="category" list="fin-category-options" maxlength="70" value="${escapeHTML(bill?.category||'Outros')}"><datalist id="fin-category-options">${categoryOptions()}</datalist></label>
      <label>Periodicidade<select name="repeat"><option value="monthly" ${bill?.repeat!=='once'?'selected':''}>Todo mês</option><option value="once" ${bill?.repeat==='once'?'selected':''}>Só nesta competência</option></select></label>
      <label>Começa em<input type="month" name="start" min="1900-01" max="2199-12" value="${escapeHTML(month)}" ${bill?'readonly':''} required></label></div>
      <label>Observações (opcional)<textarea name="note" maxlength="400" rows="2" placeholder="Identificação, lembrete...">${escapeHTML(bill?.note||'')}</textarea></label>
      <p class="fin-hint">${bill?'A alteração vale a partir desta competência. Ocorrências já registradas mantêm seu valor e dados; use “Registrar” para ajustar este mês.':'Uma conta mensal aparece automaticamente nos próximos meses, sem registrar pagamento.'}</p>
      <div class="fin-actions">${submit(bill?'Salvar alteração':'Adicionar conta')}${close}</div></form>`;
  }else if(ui.panel.type==='payment'&&selected){
    heading='Registrar • '+selected.snapshot.name;
    body=`<form data-finance-form="payment"><div class="fin-form-grid">
      ${moneyField('amount','Valor real da conta',selected.expectedCents)}
      ${moneyField('paid','Total já pago',selected.paidCents)}
      <label>Método usado<select name="method">${methodOptions(section.methods,selected.snapshot.methodId)}</select></label>
      <label>Data do pagamento (opcional)<input type="date" name="paidOn" value="${escapeHTML(selected.entry?.paidOn||'')}"></label></div>
      <label>Observações da competência<textarea name="note" rows="2" maxlength="400" placeholder="Comprovante, ajuste ou parcelamento">${escapeHTML(selected.entry?.note||'')}</textarea></label>
      <p class="fin-hint">Registre o valor acumulado pago nesta competência. Pagamentos parciais aparecem como saldo em aberto. Isto não paga contas nem acessa bancos.</p>
      <div class="fin-actions">${submit('Salvar registro')}${close}</div></form>`;
  }else if(ui.panel.type==='method'){
    const method=section.methods.find(m=>m.id===ui.panel.id);
    heading=method?'Editar método':'Novo método de pagamento';
    body=`<form data-finance-form="method"><div class="fin-form-grid"><label>Nome<input name="name" maxlength="60" required value="${escapeHTML(method?.name||'')}" placeholder="Cartão pessoal, Pix conta conjunta..."></label>
      <label>Cor<input type="color" name="color" value="${color(method?.color||COLORS[section.methods.length%COLORS.length])}"></label></div>
      <div class="fin-actions">${submit()}${close}</div></form>`;
  }else if(ui.panel.type==='end'&&selected){
    heading='Encerrar recorrência';
    body=`<p>“${escapeHTML(selected.snapshot.name)}” deixa de aparecer a partir de ${escapeHTML(monthTitle(shiftMonth(month,1)))}. Os registros já lançados ficam preservados.</p>
      <div class="fin-actions">${action('confirm-end','Encerrar recorrência','','fin-primary')}${close}</div>`;
  }else if(ui.panel.type==='skip'&&selected){
    heading='Retirar somente esta competência';
    body=`<p>“${escapeHTML(selected.snapshot.name)}” não entrará no total de ${escapeHTML(monthTitle(month))}. Outros meses e registros ficam intactos. Esta opção é indicada quando a cobrança deste mês foi cancelada.</p>
      <div class="fin-actions">${action('confirm-skip','Retirar deste mês','','fin-primary')}${close}</div>`;
  }else return '';
  return `<section class="fin-form-paper" role="region" aria-label="${escapeHTML(heading)}"><h3>${escapeHTML(heading)}</h3>${body}${ui.error?`<p class="fin-error" role="alert">${escapeHTML(ui.error)}</p>`:''}</section>`;
}
function renderRows(p){
  const rows=rowsForFilter(p.rows);
  const groupsFilter=p.groups.map(g=>`<option value="${escapeHTML(g.method.id)}" ${ui.method===g.method.id?'selected':''}>${escapeHTML(g.method.name)}</option>`).join('');
  const skipped=p.section.entries.filter(e=>e.month===p.month&&e.skipped);
  return `<div class="fin-page-toolbar"><div><span class="fin-kicker">01 · Registro</span><h3>Contas da competência</h3><small>Organizadas por vencimento.</small></div>${action('new-bill','+ Nova conta','aria-label="Adicionar nova conta"','fin-primary')}</div>
  <div class="fin-filters">
    <label>Exibir <select data-finance-filter="status"><option value="all" ${ui.status==='all'?'selected':''}>Todas</option><option value="open" ${ui.status==='open'?'selected':''}>Em aberto</option><option value="late" ${ui.status==='late'?'selected':''}>Vencidas</option><option value="paid" ${ui.status==='paid'?'selected':''}>Pagas</option></select></label>
    <label>Pagamento <select data-finance-filter="method"><option value="all">Todos os métodos</option>${groupsFilter}</select></label>
  </div>
  ${renderPanel(p)}
  <div class="fin-table-list">
  ${rows.length?rows.map(r=>{
    const x=escapeHTML(r.billId);
    const label=r.overdue&&r.status==='partial'?'Parcial · vencida':statusLabels[r.status];
    return `<article class="fin-bill-row"><span class="fin-date-chip" title="Vencimento ${escapeHTML(r.due.split('-').reverse().join('/'))}"><strong>${r.due.slice(-2)}</strong><small>${r.due.slice(5,7)}</small></span>
      <div class="fin-bill-detail"><strong>${escapeHTML(r.snapshot.name)}</strong><span><i class="fin-method-dot" style="--fin-color:${color(r.method.color)}"></i>${escapeHTML(r.method.name)} · ${escapeHTML(r.snapshot.category)}</span><small>${r.snapshot.repeat==='monthly'?'Mensal':'Pontual'}${r.snapshot.note?' · '+escapeHTML(r.snapshot.note):''}</small></div>
      <div class="fin-bill-money"><strong>${money(r.expectedCents)}</strong><span class="fin-state fin-state-${r.status}">${label}</span>${!r.settled?`<small>${money(r.remainingCents)} em aberto</small>`:`<small>${money(r.paidCents)} registrado</small>`}</div>
      <div class="fin-row-actions">${action(r.settled?'unpay':'pay',r.settled?'↶ Reabrir':'✓ Dar baixa',`data-finance-id="${x}"`,r.settled?'fin-secondary':'fin-soft')}
      ${action('payment','Registrar',`data-finance-id="${x}"`,'fin-secondary')}${r.current?action('edit-bill','Editar',`data-finance-id="${x}"`,'fin-secondary'):''}
      ${!r.settled&&r.paidCents===0?action('skip','Retirar deste mês',`data-finance-id="${x}"`,'fin-text'):''}${r.current?.repeat==='monthly'?action('end','Encerrar',`data-finance-id="${x}"`,'fin-text'):''}</div></article>`;
  }).join(''):`<div class="fin-empty"><span aria-hidden="true">✿</span><strong>${p.rows.length?'Nenhuma conta corresponde aos filtros.':'Um mês em branco, do seu jeito.'}</strong><p>${p.rows.length?'Escolha outra visualização para encontrar suas contas.':'Comece pelas contas que se repetem. Você poderá registrar o pagamento quando acontecer.'}</p>${!p.rows.length?action('new-bill','Adicionar primeira conta','','fin-primary'):''}</div>`}
  </div>${skipped.length?`<details class="fin-skipped"><summary>Retiradas desta competência (${skipped.length})</summary>${skipped.map(e=>`<div><span>${escapeHTML(e.snapshot.name)}</span>${action('restore','Restaurar',`data-finance-id="${escapeHTML(e.billId)}"`,'fin-secondary')}</div>`).join('')}</details>`:''}`;
}
function renderGroups(p){
  const groups=p.groups;
  return `<span class="fin-kicker">02 · Visão geral</span><h3>O que falta pagar</h3><p class="fin-hint">Veja o saldo pendente por forma de pagamento e selecione um método para filtrar suas contas.</p>
    ${groups.length?`<div class="fin-groups">${groups.map(g=>{
      const ratio=g.expectedCents?Math.max(0,Math.min(100,Math.round((g.expectedCents-g.remainingCents)*100/g.expectedCents))):g.pending?0:100;
      return `<article class="fin-method-card" style="--fin-color:${color(g.method.color)}"><button type="button" data-finance-action="filter-method" data-finance-id="${escapeHTML(g.method.id)}"><i class="fin-method-dot"></i><strong>${escapeHTML(g.method.name)}</strong><small>${g.pending} de ${g.count} em aberto</small><span class="fin-method-value">${money(g.remainingCents)}</span></button><div class="fin-method-track" aria-label="${ratio}% do previsto coberto"><i style="width:${ratio}%"></i></div><div class="fin-method-meta"><span>Pago ${money(g.paidCents)}</span><span>Previsto ${money(g.expectedCents)}</span></div></article>`;
    }).join('')}</div>`:`<div class="fin-empty fin-quiet"><p>Os métodos aparecerão aqui quando você adicionar contas.</p></div>`}
    <div class="fin-note"><strong>Uma dica de organização</strong><p>Inclua uma fatura de cartão ou as compras que a compõem, mas não os dois como contas independentes, para evitar duplicidade no orçamento.</p></div>`;
}
function renderPlan(p){
  const {plan}=p;
  return `<div class="fin-page-toolbar"><div><span class="fin-kicker">03 · Planejamento</span><h3>Meu roteiro financeiro</h3><small>Um plano opcional, sem metas impostas.</small></div></div>
    <form class="fin-plan-form" data-finance-form="plan"><div class="fin-form-grid">${moneyField('income','Receita prevista (opcional)',plan.incomeCents,false)}
      ${moneyField('reserve','Reserva ou metas do mês',plan.reserveCents,false)}${moneyField('variable','Outras despesas previstas',plan.variableCents,false)}</div>
      <label>Anotações e prioridades<textarea name="note" rows="3" maxlength="400" placeholder="O que é importante para você neste mês?">${escapeHTML(plan.note)}</textarea></label>
      <div class="fin-actions">${submit('Salvar planejamento')}</div></form>
      <div class="fin-plan-summary"><div><span>Contas cadastradas</span><strong>${money(p.totals.expectedCents)}</strong></div><div><span>Destinado no plano</span><strong>${money(p.plannedExpenses)}</strong></div><div><span>Saldo planejado</span><strong>${p.plannedBalance===null?'—':money(p.plannedBalance)}</strong></div></div>
      <p class="fin-hint">O saldo é apenas uma estimativa a partir das informações registradas. Não é o saldo bancário. As outras despesas previstas funcionam como um envelope para gastos que não aparecem na lista.</p>`;
}
function renderMethods(p){
  return `<div class="fin-page-toolbar"><div><span class="fin-kicker">04 · Organização</span><h3>Métodos de pagamento</h3><small>Personalize nomes e cores dos grupos.</small></div>${action('new-method','+ Novo método','','fin-primary')}</div>${renderPanel(p)}
      <div class="fin-method-list">${p.section.methods.map(m=>`<article><div><i class="fin-method-dot" style="--fin-color:${color(m.color)}"></i><strong>${escapeHTML(m.name)}</strong>${m.archived?'<small>Arquivado</small>':''}</div><div>${action('edit-method','Editar',`data-finance-id="${escapeHTML(m.id)}"`,'fin-secondary')}${action('toggle-method',m.archived?'Reativar':'Arquivar',`data-finance-id="${escapeHTML(m.id)}"`,'fin-secondary')}</div></article>`).join('')}</div>
      <p class="fin-hint">Arquivar retira um método da lista para novas contas, sem apagar pagamentos anteriores. Não inclua senhas, números completos de cartões nem dados de acesso.</p>`;
}
function renderFinance(section,view={}){
  const month=nowMonth();const p=projectFinance(section,month);
  if(ui.method!=='all'&&!p.groups.some(g=>g.method.id===ui.method))ui.method='all';
  const {totals:t}=p;
  const incomplete=t.count-t.settled;
  const percent=t.count?Math.round(100*t.settled/t.count):0;
  const tabs=[['bills','Contas'],['plan','Planejamento'],['methods','Métodos']];
  return `<section class="life-finance" aria-label="Caderno de finanças"><div class="fin-cover"><div class="fin-title-block"><span class="fin-kicker">Meu caderno · Finanças</span><h2>Dinheiro com propósito</h2><p>Um espaço tranquilo para cuidar das suas contas, no seu ritmo.</p></div><span aria-hidden="true" class="fin-cover-badge">✿</span></div>
  <div class="fin-month-bar"><div class="fin-month-controls">${action('prev','‹','aria-label="Mês anterior"')}<label class="fin-month-label"><span>${escapeHTML(monthTitle(month))}</span><input type="month" min="1900-01" max="2199-12" aria-label="Escolher competência" data-finance-filter="month" value="${escapeHTML(month)}"></label>${action('next','›','aria-label="Próximo mês"')}${action('today','Hoje','','fin-secondary')}</div><div class="fin-tabs" role="group" aria-label="Seções do caderno">${tabs.map(([key,label])=>`<button type="button" class="fin-btn ${ui.tab===key?'fin-current':''}" data-finance-action="tab" data-finance-id="${key}" aria-pressed="${ui.tab===key}">${label}</button>`).join('')}</div></div>
  <div class="fin-summary"><div><span>Previsto no mês</span><strong>${money(t.expectedCents)}</strong><small>${t.count} conta${t.count!==1?'s':''}</small></div><div><span>Pago registrado</span><strong>${money(t.paidCents)}</strong><small>${t.settled} concluída${t.settled!==1?'s':''}</small></div><div class="fin-summary-open"><span>Falta pagar</span><strong>${money(t.remainingCents)}</strong><small>${incomplete} em aberto${t.overdue?' · '+t.overdue+' vencida'+(t.overdue!==1?'s':''):''}</small></div></div>
  <div class="fin-progress"><span>${t.count?`${t.settled} de ${t.count} contas concluídas`:'Comece quando quiser'}</span><div><i style="width:${percent}%"></i></div></div>
  <div class="fin-book"><div class="fin-paper fin-paper-main">${ui.tab==='plan'?renderPlan(p):ui.tab==='methods'?renderMethods(p):renderRows(p)}</div><aside class="fin-paper fin-paper-side">${renderGroups(p)}</aside></div>
  <footer class="fin-footer">♡ Dados neste dispositivo · nenhum acesso bancário · nenhum pagamento automático</footer>
  </section>`;
}
function attachFinance(app,{getState,updateLife,render,showToast}){
  if(!app?.addEventListener)return;
  function current(){return normalizeFinance(getState()?.life?.finance);}
  function set(next,message,preservePanel=false){updateLife('finance',normalizeFinance(next));if(!preservePanel)ui.panel=null;ui.error='';render();if(message)showToast(message);}
  function reRender(){ui.error='';render();}
  function selectMonth(month){if(!validMonth(month))return;ui.month=month;ui.panel=null;ui.status='all';ui.method='all';reRender();}
  function error(e){ui.error=e?.message||'Não foi possível salvar.';if(ui.panel){const node=app.querySelector?.('.fin-form-paper .fin-error');if(node)node.textContent=ui.error;else {const form=app.querySelector?.('.fin-form-paper');if(form&&globalThis.document?.createElement){const el=document.createElement('p');el.className='fin-error';el.setAttribute('role','alert');el.textContent=ui.error;form.append(el);}}}showToast(ui.error);}
  app.addEventListener('click',event=>{
    const target=event.target?.closest?.('[data-finance-action]');if(!target)return;
    event.preventDefault();event.stopPropagation();
    const name=target.dataset.financeAction,billId=target.dataset.financeId;
    const month=nowMonth(),section=current(),row=projectFinance(section,month).rows.find(r=>r.billId===billId);
    try{
      if(name==='prev'||name==='next')return selectMonth(shiftMonth(month,name==='prev'?-1:1));
      if(name==='today')return selectMonth(financeMonth());
      if(name==='tab'&&['bills','plan','methods'].includes(billId)){ui.tab=billId;ui.panel=null;return reRender();}
      if(name==='filter-method'){ui.tab='bills';ui.method=billId;ui.status='open';ui.panel=null;return reRender();}
      if(name==='new-bill'){ui.tab='bills';ui.panel={type:'bill'};return reRender();}
      if(name==='edit-bill'&&row){ui.tab='bills';ui.panel={type:'bill',id:billId};return reRender();}
      if(name==='payment'&&row){ui.tab='bills';ui.panel={type:'payment',id:billId};return reRender();}
      if(name==='new-method'){ui.tab='methods';ui.panel={type:'method'};return reRender();}
      if(name==='edit-method'){ui.tab='methods';ui.panel={type:'method',id:billId};return reRender();}
      if(name==='cancel'){ui.panel=null;return reRender();}
      if(name==='pay'&&row)return set(saveOccurrence(section,billId,month,{paidCents:row.expectedCents,settled:true,paidOn:financeDate()}),'Pagamento registrado no caderno.');
      if(name==='unpay'&&row)return set(saveOccurrence(section,billId,month,{paidCents:0,settled:false,paidOn:null}),'Conta reaberta.');
      if(name==='end'&&row){ui.panel={type:'end',id:billId};return reRender();}
      if(name==='confirm-end'&&ui.panel?.type==='end')return set(setBillEnd(section,ui.panel.id,month),'Recorrência encerrada após este mês.');
      if(name==='skip'&&row&&row.paidCents===0&&!row.settled){ui.panel={type:'skip',id:billId};return reRender();}
      if(name==='confirm-skip'&&ui.panel?.type==='skip')return set(saveOccurrence(section,ui.panel.id,month,{skipped:true,paidCents:0,settled:false}),'Retirada apenas desta competência.');
      if(name==='restore'){const e=section.entries.find(x=>x.billId===billId&&x.month===month&&x.skipped);if(e){e.skipped=false;return set(section,'Conta restaurada.');}}
      if(name==='toggle-method')return set(toggleMethod(section,billId),'Método atualizado.');
    }catch(e){error(e);}
  });
  app.addEventListener('change',event=>{
    const target=event.target?.closest?.('[data-finance-filter]');if(!target)return;
    event.stopPropagation();
    if(target.dataset.financeFilter==='month')return selectMonth(target.value);
    if(target.dataset.financeFilter==='status'){ui.status=target.value;ui.panel=null;return reRender();}
    if(target.dataset.financeFilter==='method'){ui.method=target.value;ui.panel=null;return reRender();}
  });
  app.addEventListener('submit',event=>{
    const form=event.target?.closest?.('[data-finance-form]');if(!form)return;
    event.preventDefault();event.stopPropagation();
    try{
      const data=new FormData(form);const section=current(),month=nowMonth(),type=form.dataset.financeForm;
      const amount=(field,optional=false,blank=null)=>{
        const raw=String(data.get(field)||'');
        if(optional&&!raw.trim())return blank;
        const value=parseMoney(raw);
        if(value===null)throw new Error('Digite um valor válido em reais, como 125,50.');
        return value;
      };
      if(type==='bill'){
        const start=String(data.get('start')||''),day=Number(data.get('day'));
        if(!validMonth(start)||!Number.isInteger(day)||day<1||day>31)throw new Error('Escolha uma competência e um dia de vencimento válido.');
        const idValue=ui.panel?.id;
        const next=saveBill(section,idValue,idValue?month:start,{name:String(data.get('name')||''),amountCents:amount('amount'),methodId:String(data.get('method')||''),day,category:String(data.get('category')||''),note:String(data.get('note')||''),repeat:String(data.get('repeat')||''),active:true});
        if(!idValue){ui.month=start;ui.status='all';ui.method='all';}
        return set(next,idValue?'Conta atualizada.':'Conta adicionada.');
      }
      if(type==='payment'){
        const paid=amount('paid'),target=amount('amount'),paidOn=String(data.get('paidOn')||'');
        if(paidOn&&!validDate(paidOn))throw new Error('Escolha uma data válida.');
        return set(saveOccurrence(section,ui.panel?.id,month,{snapshot:{amountCents:target,methodId:String(data.get('method')||'')},paidCents:paid,settled:target>0&&paid>=target,paidOn:paidOn||null,note:String(data.get('note')||'')}),'Registro salvo.');
      }
      if(type==='method')return set(saveMethod(section,ui.panel?.id,{name:String(data.get('name')||''),color:String(data.get('color')||'')}),'Método salvo.');
      if(type==='plan')return set(savePlan(section,month,{incomeCents:amount('income',true,null),reserveCents:amount('reserve',true,0),variableCents:amount('variable',true,0),note:String(data.get('note')||'')}),'Planejamento salvo.');
    }catch(e){error(e);}
  });
}

export {normalizeFinance,renderFinance,attachFinance,projectFinance,parseMoney,dueDate,shiftMonth,validMonth,validDate,saveBill,saveOccurrence,setBillEnd,savePlan,saveMethod,toggleMethod,financeMonth};
