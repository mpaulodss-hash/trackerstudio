import test from 'node:test';
import assert from 'node:assert/strict';
import {
 normalizeBoard, boardImageChars, localDateKey, validBoardDate, birthdayInfo, upcomingBirthdays,
 reminderStatus, reminderSummary, filterReminders, renderWallBoard, renderBoard, renderBirthdays, renderReminders, attachBoard,
 BOARD_IMAGE_MAX, BOARD_IMAGE_BUDGET
} from '../src/features/life-board.js';
const now=new Date(2026,1,28,12);
test('normalizes empty or old backups without generating private data',()=>{
 const b=normalizeBoard();assert.deepEqual(b.reminders,[]);assert.deepEqual(b.birthdays,[]);assert.deepEqual(b.cards,[]);
 assert.deepEqual(normalizeBoard(b),b);assert.equal(normalizeBoard(null).version,1);
});
test('dates are local and validated as real calendar dates',()=>{
 assert.equal(localDateKey(now),'2026-02-28');
 assert.equal(validBoardDate('2026-02-29'),'');assert.equal(validBoardDate('2028-02-29'),'2028-02-29');
 assert.equal(validBoardDate('2026-04-31'),'');assert.equal(validBoardDate('2026-01-01T00:00:00Z'),'');
});
test('birthdays recur, preserve original dates and observe leap day on February 28 in a common year',()=>{
 const b={day:29,month:2,year:2000,name:'Ana'};
 assert.equal(birthdayInfo(b,now).today,true);
 assert.equal(birthdayInfo(b,now).nextDay,28);assert.equal(birthdayInfo(b,now).age,26);
 assert.equal(birthdayInfo(b,new Date(2028,1,28,14)).daysUntil,1);
 assert.equal(birthdayInfo(b,new Date(2028,1,29,12)).today,true);
 const sorted=upcomingBirthdays([b,{name:'Bea',day:1,month:1},{name:'Céu',day:1,month:3}],now);
 assert.equal(sorted[0].name,'Ana');assert.equal(sorted[0].day,29);
 assert.equal(sorted[1].name,'Céu');assert.equal(sorted[1].daysUntil,1);assert.equal(sorted[1].age,null);
 assert.equal(sorted[2].nextYear,2027);
});
test('reminders expose actual date filters and completion without guilt labels',()=>{
 const tasks=[{id:'1',title:'Um',date:'2026-02-28'},{id:'2',title:'Dois',date:'2026-02-27'},
  {id:'3',title:'Três',date:'2026-03-01'},{id:'4',title:'Quatro'},{id:'5',title:'Cinco',done:true,date:'2026-02-28'}];
 assert.deepEqual(reminderSummary(tasks,now),{today:1,overdue:1,upcoming:1,undated:1,done:1,pending:4});
 assert.equal(reminderStatus(tasks[4],now),'done');
 assert.deepEqual(filterReminders(tasks,'today',now).map(t=>t.id),['1']);
 assert.deepEqual(filterReminders(tasks,'overdue',now).map(t=>t.id),['2']);
 assert.equal(filterReminders(tasks,'done',now)[0].id,'5');
});
test('board positions, image URI and backup content are bounded, sanitized and stable',()=>{
 const b=normalizeBoard({cards:[{id:'a',title:'<img>',src:'javascript:alert(1)',w:400,x:400,y:-5,rotate:-99,color:'bad'},
  {id:'a',title:'Duplicate'}, {id:'b',src:'data:image/webp;base64,YWJj'}],birthdays:[{name:'Valid',day:29,month:2,relation:'Parceiro',color:'#abcdef'},{name:'Invalid',day:31,month:4}]});
 assert.equal(b.cards.length,2);assert.equal(b.cards[0].w,48);assert.equal(b.cards[0].x,52);assert.equal(b.cards[0].y,0);
 assert.equal(b.cards[0].rotate,-18);assert.equal(b.cards[0].src,'');assert.equal(b.cards[1].src,'data:image/webp;base64,YWJj');
 assert.equal(b.birthdays.length,1);assert.equal(b.birthdays[0].relation,'Parceiro');
 assert.ok(boardImageChars(b)<BOARD_IMAGE_BUDGET);assert.ok(boardImageChars(b)<BOARD_IMAGE_MAX);
 assert.deepEqual(normalizeBoard(JSON.parse(JSON.stringify(b))),b);
});
test('scene magnet buttons are real entry points and output escaped names, photos and counts',()=>{
 const s=normalizeBoard({cards:[{title:'<script>',src:'data:image/webp;base64,YWJj'}],birthdays:[{name:'<Ana>',day:28,month:2}],reminders:[{title:'Remember',date:'2026-02-28'}]});
 const scene=renderWallBoard(s,{now});
 for(const name of ['board','reminders','birthdays'])assert.match(scene,new RegExp('data-action="open-life" data-life-tab="'+name+'"'));
 assert.ok(scene.includes('1 para hoje'));assert.match(scene,/lb-postit-compact[^>]*>1 pend\./);assert.match(scene,/lb-postit-compact[^>]*>1 hoje/);assert.ok(scene.includes('1 hoje'));assert.ok(scene.includes('&lt;Ana&gt;'));assert.ok(!scene.includes('<Ana>'));
 const board=renderBoard(s);assert.match(board,/data-board-form="card"/);assert.ok(board.includes('&lt;script&gt;'));assert.ok(!board.includes('<script>'));
 assert.match(renderReminders(s,{now}),/data-board-action="toggle-task"/);
 assert.match(renderBirthdays(s,{now}),/data-board-form="person"/);
});
test('click attachment toggles reminder through shared store and restores an accidental deletion',()=>{
 let state={life:{board:normalizeBoard({reminders:[{id:'task-a',title:'Recordar',date:'2026-02-28'}]})}};
 let renders=0;const listeners={};const app={addEventListener(type,fn){(listeners[type]??=[]).push(fn);}};
 attachBoard(app,{getState:()=>state,updateLife:(section,next)=>{state={life:{...state.life,[section]:next}};},render:()=>renders++,showToast:()=>{}});
 const click=(action,id)=>{for(const fn of listeners.click)fn({target:{closest:()=>({dataset:{boardAction:action,id}})},preventDefault(){}});};
 click('toggle-task','task-a');assert.equal(state.life.board.reminders[0].done,true);assert.ok(state.life.board.reminders[0].completedOn);
 click('toggle-task','task-a');assert.equal(state.life.board.reminders[0].done,false);
 click('delete-task','task-a');assert.equal(state.life.board.reminders.length,0);
 click('undo');assert.equal(state.life.board.reminders[0].id,'task-a');assert.ok(renders>=4);
});
