
// Calendar-only, local, optional. Predicted dates are not medical observations.
const DAY = 86400000;
const MAX_MAPPINGS = 24;
const MAX_DATES = 1000;
const ID_LIMIT = 80;
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list = value => Array.isArray(value) ? value : [];
const id = value => typeof value === 'string' ? value.slice(0, ID_LIMIT) : '';
const ids = value => [...new Set(list(value).map(id).filter(Boolean))].slice(0, 64);

function dateIndex(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y,m,d] = value.split('-').map(Number);
  if (y < 1900 || y > 2100) return null;
  const date = new Date(Date.UTC(y,m-1,d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m-1 && date.getUTCDate() === d ? Math.floor(date.getTime()/DAY) : null;
}
function keyAt(index) { return new Date(index * DAY).toISOString().slice(0,10); }
function localDateKey(now = new Date()) {
  if (typeof now === 'string' && dateIndex(now) !== null) return now;
  const d = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function addDays(date, offset) { const n = dateIndex(date); return n === null ? null : keyAt(n + offset); }
const distance = (a,b) => dateIndex(b) - dateIndex(a);
const dates = raw => [...new Set(list(raw).filter(d=>dateIndex(d)!==null))].sort().slice(-MAX_DATES);
const sourceKey = (bookId,pageId) => JSON.stringify([bookId,pageId]);

function normalizeCycle(raw = {}) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const seen = new Set(), mappings = [];
  for (const source of list(input.mappings)) {
    const bookId=id(source?.bookId), pageId=id(source?.pageId);
    const key=sourceKey(bookId,pageId);
    const startLegendIds=ids(source?.startLegendIds), flowLegendIds=ids(source?.flowLegendIds).filter(x=>!startLegendIds.includes(x));
    if (!bookId || !pageId || seen.has(key) || (!startLegendIds.length && !flowLegendIds.length)) continue;
    seen.add(key); mappings.push({ bookId,pageId,startLegendIds,flowLegendIds });
    if(mappings.length >= MAX_MAPPINGS) break;
  }
  const enabled = input.enabled === true;
  return {
    version:1,
    enabled,
    allowEstimates: enabled && input.allowEstimates === true,
    showDesk: enabled && input.showDesk === true,
    mappings,
    manualStarts: dates(input.manualStarts),
    excludedStarts: dates(input.excludedStarts)
  };
}

function trackerPages(state) {
  return list(state?.notebooks).flatMap(book => list(book?.pages).filter(page => page?.type === 'tracker').map(page => ({
    bookId: id(book?.id), pageId:id(page?.id), title:`${book?.title || 'Caderno'} · ${page?.title || 'Tracker'}`, page
  }))).filter(p=>p.bookId && p.pageId);
}
function pageLegends(page) {
  const seen=new Set();
  return [...list(page?.tracker?.legends), ...list(page?.tracker?.archivedLegends).map(v=>({...v, archived:true}))].filter(l=>{
    if (!l?.id || seen.has(l.id)) return false;
    seen.add(l.id); return true;
  });
}

// Consecutive flow markings are one episode; bridge at most one unmarked day.
// Flow-derived episode starts remain inferred, not clinically confirmed.
function flowEpisodes(flowDays) {
  const groups=[];
  for (const day of dates(flowDays)) {
    const last=groups[groups.length-1];
    if (last && distance(last.last,day)<=2) last.last=day;
    else groups.push({first:day,last:day});
  }
  return groups;
}

function collectCycleObservations(section,state = {},now=new Date()) {
  const cycle=normalizeCycle(section), today=localDateKey(now);
  const empty={today,starts:[],excluded:[],flowDays:[],unavailableSources:0};
  if (!cycle.enabled) return empty;
  const excluded = new Set(cycle.excludedStarts);
  const candidates=new Map(), flowSet=new Set(), explicitSet=new Set();
  const add=(date,kind)=>{
    if (dateIndex(date)===null || date>today) return;
    if(!candidates.has(date)) candidates.set(date,new Set());
    candidates.get(date).add(kind);
  };
  for (const day of cycle.manualStarts) add(day,'manual');
  const pages=trackerPages(state);
  let unavailableSources=0;
  for (const mapping of cycle.mappings) {
    const found=pages.find(p=>p.bookId===mapping.bookId && p.pageId===mapping.pageId);
    if (!found) { unavailableSources++; continue; }
    const labels=new Set(pageLegends(found.page).map(l=>l.id));
    // Archived legend IDs are still valid explicit mappings; removed IDs are not guessed.
    const startIds=new Set(mapping.startLegendIds.filter(x=>labels.has(x)));
    const flowIds=new Set(mapping.flowLegendIds.filter(x=>labels.has(x)));
    if (startIds.size+flowIds.size < mapping.startLegendIds.length+mapping.flowLegendIds.length) unavailableSources++;
    for (const [date,entry] of Object.entries(found.page.trackerEntries || {}).slice(0,5000)) {
      if (dateIndex(date)===null || date>today) continue;
      if (list(entry?.legendIds).some(x=>startIds.has(x))) explicitSet.add(date);
      if (list(entry?.legendIds).some(x=>flowIds.has(x))) flowSet.add(date);
    }
  }
  // Start markers repeated on adjacent dates are usually the same episode.
  for (const episode of flowEpisodes([...explicitSet])) {
    const manual = cycle.manualStarts.find(d=>d<=today && d>=addDays(episode.first,-2) && d<=addDays(episode.last,2) && !excluded.has(d));
    add(manual || episode.first,'tracker-start');
  }
  const explicitDates=[...candidates.keys()];
  for (const episode of flowEpisodes([...flowSet])) {
    // A manual/explicit start in or just before the recorded episode is authoritative.
    // An excluded candidate still suppresses a flow-derived duplicate.
    if(!explicitDates.some(d=>d>=addDays(episode.first,-2) && d<=addDays(episode.last,2))) add(episode.first,'tracker-flow');
  }
  const records=[...candidates.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([date,kinds])=>({
    date,
    sources:[...kinds],
    inferred:!kinds.has('manual') && !kinds.has('tracker-start')
  }));
  return {today,starts:records.filter(r=>!excluded.has(r.date)),excluded:records.filter(r=>excluded.has(r.date)),flowDays:[...flowSet,...explicitSet].filter((d,i,a)=>a.indexOf(d)===i).sort(),unavailableSources};
}
function median(values) {
  const sorted=[...values].sort((a,b)=>a-b), mid=Math.floor(sorted.length/2);
  return sorted.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
}

// This is a deliberately cautious calendar estimate, not validated clinical software.
// Three complete intervals minimum, up to six recent intervals, no hidden outlier deletion.
function estimateCycle(section,state = {},now=new Date()) {
  const cycle=normalizeCycle(section), observations=collectCycleObservations(cycle,state,now);
  const {today,starts,flowDays}=observations;
  const last=starts[starts.length-1];
  const observedToday=!!(starts.some(d=>d.date===today&&!d.inferred) || flowDays.includes(today));
  const base={...observations,lastStart:last?.date||null,day:last ? distance(last.date,today)+1 : null,observedToday,
    intervals:[],prediction:null,status:'unknown',label:'Fase não determinada',reason:''};
  if(!cycle.enabled) return {...base,status:'disabled',label:'Acompanhamento desativado'};
  const observedTitle=observedToday ? 'Fluxo ou início registrado hoje' : 'Fase não determinada';
  if(!cycle.allowEstimates) return {...base,status:'paused',label:observedTitle,reason:'As estimativas estão desativadas. Os registros continuam disponíveis.'};
  const recent=starts.slice(-7);
  const intervals=recent.slice(1).map((r,i)=>distance(recent[i].date,r.date));
  if(intervals.length<3) return {...base,intervals,status:'insufficient',label:observedTitle,reason:'Registre pelo menos 4 inícios de menstruação (3 intervalos completos).'};
  const min=Math.min(...intervals), max=Math.max(...intervals), typical=median(intervals);
  if(min<21 || max>35 || max-min>7) return {...base,intervals,status:'variable',label:observedTitle,reason:'O histórico teve intervalos muito diferentes ou fora da faixa conservadora usada por este calendário. Não é possível estimar uma fase com segurança.'};
  const nextMin=addDays(last.date,Math.max(1,min-2)), nextMax=addDays(last.date,max+2);
  if(today>nextMax) return {...base,intervals,status:'stale',label:observedTitle,reason:'A janela anterior passou. Registre um novo início observado; o app não inventa um ciclo.'};
  const prediction={
    typicalDays:typical, interval:[min,max], next:[nextMin,nextMax],
    ovulation:[addDays(nextMin,-19)<last.date?last.date:addDays(nextMin,-19),addDays(nextMax,-7)],
    fertile:[addDays(nextMin,-26)<last.date?last.date:addDays(nextMin,-26),addDays(nextMax,-6)],
    premenstrual:[addDays(nextMin,-14),nextMax],
    basedOn:intervals.length, inferredStart:last.inferred, includesInferred:recent.some(s=>s.inferred)
  };
  let label='Fase não determinada',status='estimated';
  if(observedToday) label='Fluxo ou início registrado hoje';
  else if(today>=nextMin) label='Janela estimada de novo início';
  else if(base.day<=7) label='Próximo ao início registrado; fluxo atual não confirmado';
  else if(today>=prediction.ovulation[0] && today<=prediction.ovulation[1]) label='Ovulação possível, não confirmada';
  else if(today<prediction.ovulation[0]) label='Possível fase folicular';
  else if(today>prediction.ovulation[1]) label='Possível fase lútea';
  return {...base,intervals,prediction,status,label,reason:prediction.includesInferred?'Parte dos inícios foi inferida dos dias de fluxo. Revise o histórico para melhorar a estimativa.':''};
}

const fmt = value => value ? new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(dateIndex(value)*DAY)) : '—';
const range = values => values?.length===2 ? `${fmt(values[0])} a ${fmt(values[1])}` : '—';
const sourceLabel = record => record.sources.map(s=>({'manual':'Manual','tracker-start':'Início marcado no tracker','tracker-flow':'Inferido do fluxo'}[s]||s)).join(' · ');
const disclaimer=`<aside class="cycle-notice"><strong>Este é um calendário educativo, não um método contraceptivo.</strong><p>As datas não confirmam ovulação, fertilidade, gravidez, menstruação futura ou TPM. Não existem indicações de “dia seguro” aqui. Ciclos podem mudar, inclusive com anticoncepcionais hormonais, gravidez, pós-parto, amamentação e perimenopausa. Nesses casos, desative as estimativas. Consulte um profissional de saúde se precisar de orientação.</p></aside>`;
const refs=`<details class="cycle-references"><summary>Metodologia e fontes de saúde</summary><p>Usamos os últimos 3 a 6 intervalos completos, a mediana e a amplitude observada com margem de dois dias; isso é uma regra do app, não um intervalo de confiança clínico. A janela de ovulação é especialmente ampla porque a duração da fase pós-ovulatória varia. A janela de sintomas pré-menstruais não prevê sintomas nem diagnostica TPM.</p><ul><li><a href="https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/" target="_blank" rel="noopener noreferrer">NHS — ciclo menstrual e fertilidade</a></li><li><a href="https://womenshealth.gov/menstrual-cycle/your-menstrual-cycle" target="_blank" rel="noopener noreferrer">Office on Women's Health — ciclo menstrual</a></li><li><a href="https://www.cdc.gov/contraception/hcp/usspr/standard-days-method.html" target="_blank" rel="noopener noreferrer">CDC — variabilidade das janelas férteis</a></li><li><a href="https://www.nhs.uk/conditions/pre-menstrual-syndrome/" target="_blank" rel="noopener noreferrer">NHS — sintomas pré-menstruais</a></li></ul></details>`;
const privacy=`<p class="cycle-privacy">Os registros deste módulo ficam no armazenamento local e nos backups que você exportar. Não são enviados a serviços externos. Não há proteção adicional por senha; oculte o resumo ao compartilhar a tela.</p>`;
function renderCycleDesk(section,state) {
  const cycle=normalizeCycle(section);
  if(!cycle.enabled || !cycle.showDesk) return '';
  const result=estimateCycle(cycle,state);
  const caption=result.observedToday ? 'Registro de hoje' : result.status==='estimated' ? 'Estimativa de calendário' : 'Acompanhamento';
  return `<button type="button" class="cycle-desk-card" data-action="open-life" data-life-tab="cycle" aria-label="Abrir acompanhamento de ciclo"><span class="cycle-desk-icon" aria-hidden="true">◉</span><span><small>${caption}</small><strong>${esc(result.label)}</strong>${result.day ? `<span>Dia ${result.day} desde o último início${result.prediction?.inferredStart ? ' inferido' : ''}</span>` : '<span>Abra para registrar</span>'}</span></button>`;
}
function legendChoices(page, mapping = {}) {
  if(!page) return '<p>Escolha um tracker existente para ver suas legendas.</p>';
  const options=pageLegends(page);
  if(!options.length) return '<p>Este tracker não tem legendas selecionáveis.</p>';
  return `<fieldset class="cycle-legend-list"><legend>O que cada marcação significa?</legend>${options.map(l=>`<div class="cycle-legend-row"><span>${esc(l.emoji||'•')} ${esc(l.label||l.id)}${l.archived?' (arquivada)':''}</span><label><input type="checkbox" name="startLegendIds" value="${esc(l.id)}" ${mapping.startLegendIds?.includes(l.id)?'checked':''}> Início</label><label><input type="checkbox" name="flowLegendIds" value="${esc(l.id)}" ${mapping.flowLegendIds?.includes(l.id)?'checked':''}> Fluxo</label></div>`).join('')}</fieldset><small>“Início” é o primeiro dia da menstruação. “Fluxo” é qualquer dia registrado com sangramento menstrual, cuja primeira marca do grupo será inferida como início até você revisar. Não selecione legendas de cólica, TPM ou escape.</small>`;
}
function renderCycle(section,view = {}) {
  const cycle=normalizeCycle(section), state=view.state||{}, now=view.now||new Date();
  if(!cycle.enabled) return `<section class="cycle-page life-feature"><header class="cycle-head"><span class="cycle-kicker">autocuidado · opcional</span><h1>Meu ciclo</h1><p>Um cantinho para conhecer seus próprios registros, sem cobranças.</p></header><article class="cycle-card cycle-empty"><span class="cycle-large-icon" aria-hidden="true">❀</span><h2>Acompanhamento privado está desativado</h2><p>Ative somente se desejar acompanhar os seus dados. O app não procura automaticamente por páginas de menstruação: você escolhe os trackers e as legendas.</p><button type="button" class="cycle-primary" data-cycle-action="enable">Ativar acompanhamento</button>${cycle.mappings.length||cycle.manualStarts.length||cycle.excludedStarts.length?'<button type="button" class="cycle-danger" data-cycle-action="erase">Apagar dados guardados deste módulo</button>':''}${privacy}</article>${disclaimer}${refs}</section>`;
  const result=estimateCycle(cycle,state,now), pages=trackerPages(state), first=pages[0], firstMapping=cycle.mappings.find(m=>m.bookId===first?.bookId && m.pageId===first?.pageId);
  const today=result.today;
  const prediction=result.prediction;
  return `<section class="cycle-page life-feature"><header class="cycle-head"><div><span class="cycle-kicker">autocuidado · opcional</span><h1>Meu ciclo</h1><p>Observar, registrar, acolher. Seus ritmos não precisam seguir um padrão.</p></div><span class="cycle-private-tag">◉ Dados locais</span></header>
    <div class="cycle-summary-grid">
    <article class="cycle-card cycle-hero"><span class="cycle-kicker">${result.observedToday?'observado hoje':prediction?'estimativa de calendário':'sem fase confirmada'}</span><h2>${esc(result.label)}</h2>${result.day?`<strong class="cycle-big-number">${result.day}</strong><span>dia(s) desde o último início ${result.starts.at(-1)?.inferred?'inferido':'registrado'}, contando o início como dia 1</span><small>Último início: ${fmt(result.lastStart)}</small>`:'<p>Comece registrando um início ou vinculando um tracker.</p>'}${result.reason?`<p class="cycle-soft-msg">${esc(result.reason)}</p>`:''}</article>
    <article class="cycle-card cycle-next"><span class="cycle-kicker">próximo início</span><h2>${prediction?'Janela estimada':'Ainda sem previsão'}</h2><p class="cycle-range">${prediction?range(prediction.next):'—'}</p>${prediction?`<small>Mediana: ${prediction.typicalDays} dias · ${prediction.basedOn} intervalos, entre ${prediction.interval[0]} e ${prediction.interval[1]} dias</small>`:'<small>Uma previsão precisa de um histórico recente suficiente e sem grande variação.</small>'}</article></div>
    ${prediction?`<article class="cycle-card"><h2>Janelas orientativas, não confirmações</h2><div class="cycle-predictions"><div><strong>Ovulação possível</strong><span>${range(prediction.ovulation)}</span></div><div><strong>Faixa em que a fertilidade pode ocorrer</strong><span>${range(prediction.fertile)}</span><small>Não define dias seguros fora dela.</small></div><div><strong>Possível fase pré-menstrual / sintomas</strong><span>${range(prediction.premenstrual)}</span><small>Não é diagnóstico nem previsão de TPM.</small></div></div></article>`:''}
    ${disclaimer}
    <div class="cycle-columns"><article class="cycle-card"><h2>Registrar início</h2><p>Marque o primeiro dia de sangramento menstrual. Não registre previsão como fato.</p><form data-cycle-form="manual" class="cycle-form"><label>Data real <input type="date" name="date" max="${today}" min="1900-01-01" value="${today}" required></label><input type="hidden" name="previous" value=""><button type="submit" class="cycle-primary">Salvar início</button></form></article>
    <article class="cycle-card"><h2>Configurações de privacidade</h2><form data-cycle-form="settings" class="cycle-form"><label class="cycle-check"><input type="checkbox" name="allowEstimates" ${cycle.allowEstimates?'checked':''}> Permitir estimativas de calendário</label><label class="cycle-check"><input type="checkbox" name="showDesk" ${cycle.showDesk?'checked':''}> Mostrar resumo íntimo na mesa</label><small>Ambas as opções são separadas e desmarcadas por padrão.</small><button type="submit" class="cycle-primary">Salvar preferências</button></form>${privacy}<button type="button" class="cycle-link" data-cycle-action="disable">Desativar acompanhamento (manter dados)</button><button type="button" class="cycle-danger" data-cycle-action="erase">Apagar dados deste módulo</button></article></div>
    <article class="cycle-card"><h2>Vincular páginas de tracker</h2><p>O app lê apenas as legendas escolhidas aqui. Seus cadernos não são alterados. Pode vincular mais de uma página, por exemplo de anos diferentes.</p>
    ${cycle.mappings.length?`<ul class="cycle-source-list">${cycle.mappings.map(m=>{const p=pages.find(x=>x.bookId===m.bookId&&x.pageId===m.pageId);return `<li><span><strong>${esc(p?.title||'Página não disponível')}</strong><small>${m.startLegendIds.length} legenda(s) de início · ${m.flowLegendIds.length} de fluxo</small></span><button type="button" class="cycle-link" data-cycle-action="remove-source" data-source-key="${esc(sourceKey(m.bookId,m.pageId))}">Desvincular</button></li>`}).join('')}</ul>`:''}
    ${result.unavailableSources?`<p class="cycle-soft-msg">${result.unavailableSources} vínculo(s) com página ou legenda ausente/arquivada sem identificação. Revise os vínculos.</p>`:''}
    ${pages.length?`<form data-cycle-form="mapping" class="cycle-form"><label>Tracker existente <select name="source" required>${pages.map(p=>`<option value="${esc(sourceKey(p.bookId,p.pageId))}">${esc(p.title)}</option>`).join('')}</select></label><div data-cycle-legend-choices>${legendChoices(first?.page,firstMapping)}</div><button type="submit" class="cycle-primary">Vincular / atualizar legendas</button></form>`:'<p>Nenhuma página de tracker encontrada. Você pode registrar datas manualmente agora e vincular uma página quando criar seu tracker.</p>'}</article>
    <article class="cycle-card"><h2>Histórico de inícios (${result.starts.length})</h2><p>Confira as datas inferidas. Se a primeira marcação de fluxo não foi o início real, exclua-a da estimativa e registre a data correta.</p>${result.starts.length?`<ul class="cycle-history">${[...result.starts].reverse().map(r=>`<li><span><strong>${fmt(r.date)}</strong><small>${esc(sourceLabel(r))}${r.inferred?' · não confirmado':''}</small></span><span class="cycle-row-actions">${r.sources.includes('manual')?`<button type="button" class="cycle-link" data-cycle-action="edit-manual" data-date="${r.date}">Editar manual</button><button type="button" class="cycle-link" data-cycle-action="remove-manual" data-date="${r.date}">Remover manual</button>`:''}<button type="button" class="cycle-link" data-cycle-action="exclude" data-date="${r.date}">Ignorar</button></span></li>`).join('')}</ul>`:'<p>Ainda não há inícios registrados.</p>'}
    ${cycle.excludedStarts.length?`<details class="cycle-references"><summary>Datas ignoradas (${cycle.excludedStarts.length})</summary><ul class="cycle-history">${[...cycle.excludedStarts].reverse().map(d=>`<li><span>${fmt(d)}</span><button type="button" class="cycle-link" data-cycle-action="restore" data-date="${d}">Incluir novamente</button></li>`).join('')}</ul></details>`:''}</article>
    ${refs}</section>`;
}

function attachCycle(app,{getState,updateLife,render,showToast}={}) {
  if(!app?.addEventListener || typeof getState!=='function' || typeof updateLife!=='function') return;
  const current=()=>normalizeCycle(getState()?.life?.cycle);
  const toast=message=>showToast?.(message);
  const commit=(section,message)=>{
    try { updateLife('cycle',normalizeCycle(section)); render?.(); if(message)toast(message); return true; }
    catch(error) { toast(error?.message||'Não foi possível salvar neste aparelho.'); return false; }
  };
  app.addEventListener('click',event=>{
    const button=event.target?.closest?.('[data-cycle-action]');
    if(!button)return;
    event.preventDefault();
    const state=current(), action=button.dataset.cycleAction, date=button.dataset.date;
    if(action==='enable') { commit({...state,enabled:true},'Acompanhamento ativado.'); return; }
    if(action==='erase') {
      if(globalThis.confirm?.('Apagar vínculos, datas manuais e preferências do ciclo? Os trackers do caderno não serão alterados.')) commit({},'Dados do módulo apagados.');
      return;
    }
    if(!state.enabled)return;
    if(action==='disable') commit({...state,enabled:false,allowEstimates:false,showDesk:false},'Acompanhamento ocultado; registros mantidos.');
    else if(action==='remove-source') {
      commit({...state,mappings:state.mappings.filter(m=>sourceKey(m.bookId,m.pageId)!==button.dataset.sourceKey)},'Tracker desvinculado.');
    } else if(action==='exclude' && dateIndex(date)!==null) {
      commit({...state,excludedStarts:[...state.excludedStarts,date]},'Data ignorada na estimativa.');
    } else if(action==='restore' && dateIndex(date)!==null) {
      commit({...state,excludedStarts:state.excludedStarts.filter(d=>d!==date)},'Data incluída novamente.');
    } else if(action==='remove-manual' && dateIndex(date)!==null) {
      commit({...state,manualStarts:state.manualStarts.filter(d=>d!==date)},'Registro manual removido.');
    } else if(action==='edit-manual' && state.manualStarts.includes(date)) {
      const form=app.querySelector?.('[data-cycle-form="manual"]');
      if(form){form.elements.date.value=date;form.elements.previous.value=date;form.elements.date.focus();form.scrollIntoView?.({block:'nearest',behavior:'auto'});}
    }
  });
  app.addEventListener('change',event=>{
    const target=event.target;
    if(target?.name!=='source' || target.form?.dataset?.cycleForm!=='mapping')return;
    const found=trackerPages(getState()).find(p=>sourceKey(p.bookId,p.pageId)===target.value);
    const map=current().mappings.find(m=>sourceKey(m.bookId,m.pageId)===target.value);
    const choices=target.form.querySelector?.('[data-cycle-legend-choices]');
    if(choices) choices.innerHTML=legendChoices(found?.page,map);
  });
  app.addEventListener('submit',event=>{
    const form=event.target, kind=form?.dataset?.cycleForm;
    if(!kind)return;
    event.preventDefault();
    const state=current();
    if(!state.enabled)return;
    const data=new FormData(form);
    if(kind==='manual') {
      const date=data.get('date'), previous=data.get('previous');
      if(dateIndex(date)===null || date>localDateKey()) {toast('Informe uma data real até hoje.');return;}
      commit({...state,manualStarts:[...state.manualStarts.filter(d=>d!==previous),date],excludedStarts:state.excludedStarts.filter(d=>d!==date)},'Início registrado.');
    } else if(kind==='settings') {
      commit({...state,allowEstimates:data.get('allowEstimates')==='on',showDesk:data.get('showDesk')==='on'},'Preferências atualizadas.');
    } else if(kind==='mapping'){
      const found=trackerPages(getState()).find(p=>sourceKey(p.bookId,p.pageId)===data.get('source'));
      if(!found){toast('Escolha uma página de tracker válida.');return;}
      const valid=new Set(pageLegends(found.page).map(l=>l.id));
      const startLegendIds=ids(data.getAll('startLegendIds')).filter(x=>valid.has(x));
      const flowLegendIds=ids(data.getAll('flowLegendIds')).filter(x=>valid.has(x)&&!startLegendIds.includes(x));
      if(!startLegendIds.length&&!flowLegendIds.length){toast('Escolha pelo menos uma legenda de início ou fluxo.');return;}
      const other=state.mappings.filter(m=>m.bookId!==found.bookId || m.pageId!==found.pageId);
      if(other.length>=MAX_MAPPINGS){toast(`Limite de ${MAX_MAPPINGS} páginas vinculadas alcançado.`);return;}
      commit({...state,mappings:[...other,{bookId:found.bookId,pageId:found.pageId,startLegendIds,flowLegendIds}]},'Tracker vinculado sem alterar seus registros.');
    }
  });
}

export { normalizeCycle, renderCycle, renderCycleDesk, attachCycle, collectCycleObservations, estimateCycle, dateIndex, localDateKey, flowEpisodes };
