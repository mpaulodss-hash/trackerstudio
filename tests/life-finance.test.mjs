import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFinance,renderFinance,attachFinance,projectFinance,parseMoney,dueDate,shiftMonth,validDate,saveBill,saveOccurrence,setBillEnd,savePlan,saveMethod,toggleMethod,financeMonth} from '../src/features/life-finance.js';

const base=(patch={})=>({name:'Internet',methodId:'pix',amountCents:12990,day:31,category:'Serviços',repeat:'monthly',...patch});
function add(state,month,patch){return saveBill(state,null,month,base(patch));}
const find=(state,month,id,today='2026-03-02')=>projectFinance(state,month,today).rows.find(r=>r.billId===id);

test('finance uses integer centavos and accepts BRL input safely',()=>{
  assert.equal(parseMoney('R$ 1.234,56'),123456);
  assert.equal(parseMoney('12,5'),1250);
  assert.equal(parseMoney('90.20'),9020);
  assert.equal(parseMoney('1.000'),100000);
  assert.equal(parseMoney('0,00'),0);
  for(const x of ['','-1', '1,234', 'abc','12.34.56','1e3','9999999999999999','NaN'])assert.equal(parseMoney(x),null);
});
test('new finance notebook has no phantom transactions',()=>{
  const state=normalizeFinance(undefined);assert.equal(state.version,1);
  assert.equal(state.bills.length,0);assert.equal(state.entries.length,0);assert.equal(state.plans.length,0);
  assert.ok(state.methods.length);assert.equal(projectFinance(state,'2026-12').totals.expectedCents,0);
  assert.equal(projectFinance(state,'2026-12').plannedBalance,null);
});
test('monthly and one-time accounts are separate per competency and respect start',()=>{
  let state=add(undefined,'2026-01',{name:'Aluguel',day:5,amountCents:120000});
  state=add(state,'2026-02',{name:'Consulta',repeat:'once',amountCents:25000,methodId:'boleto'});
  assert.equal(projectFinance(state,'2025-12').rows.length,0);
  assert.equal(projectFinance(state,'2026-01').totals.expectedCents,120000);
  assert.equal(projectFinance(state,'2026-02').totals.expectedCents,145000);
  assert.equal(projectFinance(state,'2026-03').totals.expectedCents,120000);
  assert.equal(dueDate('2028-02',31),'2028-02-29');
  assert.equal(dueDate('2026-02',31),'2026-02-28');
  assert.equal(dueDate('2026-04',31),'2026-04-30');
  assert.equal(shiftMonth('2026-12',1),'2027-01');
  assert.equal(shiftMonth('2027-01',-1),'2026-12');
  assert.equal(validDate('2026-02-30'),false);
});
test('partial payment, outstanding grouped by method, paid month scope, and quick reopening',()=>{
  let state=add(undefined,'2026-01',{name:'Internet'});const id=state.bills[0].id;
  state=add(state,'2026-01',{name:'Aluguel',methodId:'pix',amountCents:100000,day:5});
  state=add(state,'2026-02',{name:'Luz',methodId:'boleto',amountCents:20000});
  state=saveOccurrence(state,id,'2026-02',{paidCents:5000,paidOn:'2026-02-27'});
  let p=projectFinance(state,'2026-02','2026-03-02');
  assert.equal(p.groups.find(x=>x.method.id==='pix').remainingCents,107990);
  assert.equal(p.totals.expectedCents,132990);
  assert.equal(p.totals.paidCents,5000);assert.equal(p.totals.remainingCents,127990);
  assert.equal(p.rows.find(r=>r.billId===id).status,'partial');
  assert.equal(p.rows.find(r=>r.billId===id).overdue,true);
  state=saveOccurrence(state,id,'2026-02',{paidCents:12990,settled:true,paidOn:'2026-02-28'});
  assert.equal(find(state,'2026-02',id).status,'paid');
  assert.equal(find(state,'2026-03',id).paidCents,0);
  state=saveOccurrence(state,id,'2026-02',{paidCents:0,settled:false,paidOn:null});
  assert.equal(find(state,'2026-02',id).status,'overdue');
  assert.equal(find(state,'2026-02',id).entry.paidOn,null);
});
test('bill amendments are effective from month, paid snapshots are not rewritten',()=>{
  let state=add(undefined,'2026-01');
  const id=state.bills[0].id;
  state=saveOccurrence(state,id,'2026-02',{snapshot:{amountCents:13990,methodId:'debito'},paidCents:13990,settled:true,paidOn:'2026-02-10'});
  state=saveBill(state,id,'2026-02',base({amountCents:15000,methodId:'credito'}));
  assert.equal(find(state,'2026-01',id).expectedCents,12990);
  assert.equal(find(state,'2026-02',id).expectedCents,13990);assert.equal(find(state,'2026-02',id).method.id,'debito');
  assert.equal(find(state,'2026-03',id).expectedCents,15000);assert.equal(find(state,'2026-03',id).method.id,'credito');
  state=setBillEnd(state,id,'2026-03');
  assert.ok(find(state,'2026-03',id));
  assert.equal(find(state,'2026-04',id),undefined);
  assert.equal(find(state,'2026-02',id).paidCents,13990);
});
test('skip/restore only changes selected month and stored version stays intact',()=>{
  let state=add(undefined,'2026-02');const id=state.bills[0].id;
  state=saveOccurrence(state,id,'2026-02',{skipped:true,paidCents:0});
  assert.equal(projectFinance(state,'2026-02').rows.length,0);
  assert.equal(projectFinance(state,'2026-03').rows.length,1);
  state.entries.find(e=>e.billId===id).skipped=false;
  assert.equal(projectFinance(state,'2026-02').rows.length,1);
});
test('custom method, archival and optional planning remain local and serializable',()=>{
  let state=normalizeFinance(undefined);
  state=saveMethod(state,null,{name:'Cartão da casa',color:'#ffccdd'});const method=state.methods.at(-1);
  state=add(state,'2026-02',{methodId:method.id});
  state=saveMethod(state,method.id,{name:'Cartão casa',color:'#ab1234'});
  state=toggleMethod(state,method.id);
  state=savePlan(state,'2026-02',{incomeCents:300000,reserveCents:50000,variableCents:60000,note:'Prioridade do mês'});
  const restored=normalizeFinance(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(restored,state);
  const p=projectFinance(restored,'2026-02','2026-02-01');
  assert.equal(p.groups[0].method.name,'Cartão casa');
  assert.equal(p.groups[0].method.archived,true);
  assert.equal(p.plannedBalance,177010);
  assert.equal(projectFinance(restored,'2026-03').plannedBalance,null);
});
test('import and render reject unsafe values and escape markup',()=>{
  const month=financeMonth();let state=add(undefined,month,{name:'<img src=x onerror=alert(1)>',note:'<script>evil()</script>'});
  state=saveMethod(state,null,{name:'<b>cartão</b>',color:'url(x)'});
  const html=renderFinance(state);
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<img src=x'));
  assert.equal(state.methods.at(-1).color,'#bda2cd');
  assert.throws(()=>saveBill(state,null,month,base({amountCents:-100})),/dados/);
  assert.throws(()=>saveOccurrence(state,state.bills[0].id,month,{paidCents:-1}),/inválido/);
});
test('actual delegated UI entry records a fake-in-memory bill and filters/changes month',()=>{
  const month=financeMonth();let state={life:{finance:add(undefined,month)}};
  const callbacks={};const app={addEventListener(type,fn){callbacks[type]=fn;}};
  let lastHTML='';
  attachFinance(app,{getState:()=>state,updateLife(k,next){state={life:{[k]:next}};},render(){lastHTML=renderFinance(state.life.finance);},showToast(){}});
  const click=(financeAction,financeId)=>callbacks.click({target:{closest:()=>({dataset:{financeAction,financeId}})},preventDefault(){},stopPropagation(){}});
  const billId=state.life.finance.bills[0].id;
  click('today');click('pay',billId);
  assert.ok(lastHTML.includes('Pago registrado'));assert.equal(find(state.life.finance,month,billId).status,'paid');
  click('next');assert.ok(lastHTML.includes('Em aberto'));
  click('prev');click('unpay',billId);assert.equal(find(state.life.finance,month,billId).paidCents,0);
  click('tab','methods');assert.ok(lastHTML.includes('Métodos de pagamento'));click('new-method');assert.ok(lastHTML.includes('data-finance-form="method"'));
  click('cancel');click('tab','plan');assert.ok(lastHTML.includes('data-finance-form="plan"'));
  assert.ok(!lastHTML.includes('script>'));click('tab','bills');
});
