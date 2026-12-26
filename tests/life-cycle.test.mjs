import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCycle, collectCycleObservations, estimateCycle, renderCycleDesk, renderCycle, dateIndex, localDateKey, flowEpisodes, attachCycle } from '../src/features/life-cycle.js';

const enabled = (raw = {}) => normalizeCycle({enabled:true,allowEstimates:true,...raw});
const sourceState = () => ({notebooks:[
  {id:'a',title:'<Anotações>',pages:[{id:'p',title:'Tracker',type:'tracker',tracker:{legends:[{id:'start',label:'Início'},{id:'flow',label:'Fluxo'},{id:'pain',label:'Dor'}],archivedLegends:[{id:'old-flow',label:'Fluxo antigo'}]},trackerEntries:{
    '2026-01-01':{legendIds:['start','flow']},'2026-01-02':{legendIds:['flow']},'2026-01-03':{legendIds:['flow']},'2026-01-05':{legendIds:['flow']},'2026-01-16':{legendIds:['pain']},
    '2026-01-29':{legendIds:['old-flow']},'2026-01-30':{legendIds:['old-flow']},'2026-02-26':{legendIds:['start']},'2026-02-27':{legendIds:['start','flow']},
    '2026-03-26':{legendIds:['start']},'2026-05-01':{legendIds:['start']}
  }}]},
  {id:'unlinked',title:'Outro',pages:[{id:'p',type:'tracker',tracker:{legends:[{id:'start',label:'Início'}]},trackerEntries:{'2026-03-15':{legendIds:['start']}}}]}
]});
const mapping={bookId:'a',pageId:'p',startLegendIds:['start'],flowLegendIds:['flow','old-flow']};
const regular=['2026-01-01','2026-01-29','2026-02-26','2026-03-26'];

test('cycle defaults private; disabling never scans tracker entries or renders desk summary',()=>{
  const raw=normalizeCycle({showDesk:true,allowEstimates:true,manualStarts:['2026-01-01'],mappings:[mapping]});
  assert.equal(raw.enabled,false);assert.equal(raw.showDesk,false);assert.equal(raw.allowEstimates,false);
  const sensitive={get notebooks(){throw new Error('should not access tracker data while disabled')}};
  assert.equal(renderCycleDesk(raw,sensitive),'');
  assert.equal(collectCycleObservations(raw,sensitive,'2026-03-31').starts.length,0);
  const view=renderCycle(raw,{state:sensitive,now:'2026-03-31'});
  assert.match(view,/desativado/);assert.doesNotMatch(view,/01 de jan/);
});
test('explicit opt-in still leaves desk summary hidden and estimates disabled by default',()=>{
  const section=normalizeCycle({enabled:true,manualStarts:regular});
  assert.equal(section.allowEstimates,false);
  assert.equal(renderCycleDesk(section,sourceState()),'');
  assert.equal(estimateCycle(section,{},'2026-04-01').status,'paused');
  const html=renderCycle(section,{state:sourceState(),now:'2026-04-01'});
  assert.match(html,/Mostrar resumo íntimo na mesa/);
  assert.match(html,/&lt;Anotações&gt;/);assert.doesNotMatch(html,/<Anotações>/);
});
test('only explicitly linked notebook, page and legend IDs count; group flow and preserve archived history',()=>{
  const before=JSON.stringify(sourceState()),state=JSON.parse(before);
  const result=collectCycleObservations(enabled({mappings:[mapping]}),state,'2026-04-10');
  assert.deepEqual(result.starts.map(r=>r.date),regular);
  assert.equal(result.starts[1].inferred,true);
  assert.equal(result.starts[2].inferred,false);
  assert.ok(!result.flowDays.includes('2026-01-16'));
  assert.ok(!result.flowDays.includes('2026-03-15'));
  assert.ok(!result.flowDays.includes('2026-05-01'));
  assert.equal(JSON.stringify(state),before);
});
test('manual date matches a nearby marked episode and contradictory flow duplicates are suppressed',()=>{
  let result=collectCycleObservations(enabled({mappings:[mapping],manualStarts:['2026-01-28','2026-03-26','2026-03-26']}),sourceState(),'2026-04-10');
  assert.deepEqual(result.starts.map(r=>r.date),['2026-01-01','2026-01-28','2026-02-26','2026-03-26']);
  assert.equal(result.starts[1].inferred,false);
  result=collectCycleObservations(enabled({mappings:[mapping],excludedStarts:['2026-01-01']}),sourceState(),'2026-04-10');
  assert.equal(result.starts[0].date,'2026-01-29');
  assert.equal(result.excluded[0].date,'2026-01-01');
});
test('missing/deleted or unmapped tracker pages never guessed and invalid/future dates ignored',()=>{
  const result=collectCycleObservations(enabled({
    mappings:[mapping,{bookId:'not-present',pageId:'p',startLegendIds:['start']},{bookId:'unlinked',pageId:'p',startLegendIds:['made-up']}],
    manualStarts:['2026-02-30','2026-13-01','2027-01-01','2026-02-26']
  }),sourceState(),'2026-04-10');
  assert.equal(result.unavailableSources,2);
  assert.deepEqual(result.starts.map(x=>x.date),regular);
});
test('regular calendar requires four starts; median, margins, fertility and premenstrual windows disclosed',()=>{
  const scarce=estimateCycle(enabled({manualStarts:regular.slice(0,3)}),{},'2026-03-10');
  assert.equal(scarce.status,'insufficient');assert.equal(scarce.prediction,null);
  const result=estimateCycle(enabled({manualStarts:regular}),{},'2026-04-10');
  assert.equal(result.status,'estimated');assert.equal(result.label,'Ovulação possível, não confirmada');
  assert.equal(result.day,16);assert.equal(result.prediction.typicalDays,28);
  assert.deepEqual(result.prediction.next,['2026-04-21','2026-04-25']);
  assert.deepEqual(result.prediction.ovulation,['2026-04-02','2026-04-18']);
  assert.deepEqual(result.prediction.fertile,['2026-03-26','2026-04-19']);
  assert.equal(result.prediction.includesInferred,false);
  const html=renderCycle(enabled({manualStarts:regular}),{state:{},now:'2026-04-10'});
  assert.match(html,/não um método contraceptivo/);assert.match(html,/Não define dias seguros/);assert.match(html,/Não é diagnóstico nem previsão de TPM/);
});
test('flow today is observed, calendar-only period or ovulation never called observed',()=>{
  const result=estimateCycle(enabled({mappings:[mapping]}),sourceState(),'2026-03-26');
  assert.equal(result.observedToday,true);assert.equal(result.label,'Fluxo ou início registrado hoje');
  const later=estimateCycle(enabled({manualStarts:regular}),{},'2026-03-27');
  assert.equal(later.observedToday,false);assert.match(later.label,/fluxo atual não confirmado/);
});
test('variable and stale histories withhold predictions instead of projecting unobserved cycles',()=>{
  const variable=estimateCycle(enabled({manualStarts:['2025-12-20','2026-01-10','2026-02-10','2026-03-10']}),{},'2026-03-20');
  assert.equal(variable.status,'variable');assert.equal(variable.prediction,null);
  const stale=estimateCycle(enabled({manualStarts:regular}),{},'2026-04-26');
  assert.equal(stale.status,'stale');assert.equal(stale.prediction,null);
});
test('date arithmetic handles leap days and years without local TZ drift',()=>{
  assert.notEqual(dateIndex('2024-02-29'),null);
  assert.equal(dateIndex('2025-02-29'),null);
  assert.equal(dateIndex('2026-01-01')-dateIndex('2025-12-31'),1);
  assert.equal(localDateKey(new Date(2026,11,31,23,50)),'2026-12-31');
  assert.deepEqual(flowEpisodes(['2025-12-31','2026-01-01','2026-01-03','2026-01-10']),[{first:'2025-12-31',last:'2026-01-03'},{first:'2026-01-10',last:'2026-01-10'}]);
});
test('desk card exists only with both explicit opt-ins and routes internally',()=>{
  const state=sourceState(),cycle=enabled({mappings:[mapping],showDesk:true});
  const card=renderCycleDesk(cycle,state);
  assert.match(card,/data-action="open-life"/);assert.match(card,/data-life-tab="cycle"/);
  assert.equal(renderCycleDesk({...cycle,showDesk:false},state),'');
  assert.equal(renderCycleDesk({...cycle,enabled:false},state),'');
});
test('delegated UI enable, disable, restore and erase commit only cycle section',()=>{
  let state={life:{cycle:normalizeCycle({manualStarts:regular,mappings:[mapping]})},notebooks:['untouched']};
  const handlers={},app={addEventListener(name,handler){handlers[name]=handler;}};
  attachCycle(app,{getState:()=>state,updateLife(section,next){assert.equal(section,'cycle');state={...state,life:{...state.life,cycle:next}};},render(){},showToast(){}});
  const click=(action,date)=>handlers.click({preventDefault(){},target:{closest:()=>({dataset:{cycleAction:action,date}})}});
  click('enable');assert.equal(state.life.cycle.enabled,true);
  click('exclude',regular[0]);assert.deepEqual(state.life.cycle.excludedStarts,[regular[0]]);
  click('restore',regular[0]);assert.deepEqual(state.life.cycle.excludedStarts,[]);
  click('disable');assert.equal(state.life.cycle.enabled,false);assert.equal(state.life.cycle.manualStarts.length,4);
  const previous=globalThis.confirm;try{globalThis.confirm=()=>true;click('erase');}finally{if(previous)globalThis.confirm=previous;else delete globalThis.confirm;}
  assert.equal(state.life.cycle.manualStarts.length,0);assert.equal(state.life.cycle.mappings.length,0);
  assert.deepEqual(state.notebooks,['untouched']);
});
