import test from 'node:test';import assert from 'node:assert/strict';
import {exportLifeCalendar,calendarText,foldCalendarLine} from '../src/features/life-calendar-export.js';
test('birthdays recur yearly at 09:00 local, including leap birthdays on last February day',()=>{
 const result=exportLifeCalendar({birthdays:[{id:'x',name:'Pessoa, querida',month:2,day:29},{id:'y',name:'Outra',month:7,day:3}]},'birthdays',new Date(2027,1,27,12));
 assert.equal(result.count,2);assert.match(result.text,/DTSTART:20270228T090000/);assert.match(result.text,/RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1/);assert.match(result.text,/SUMMARY:Aniversário: Pessoa\\, querida/);assert.match(result.text,/BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:PT0S/);
});
test('only future dated pending reminders are exported, excluding detail and injection',()=>{
 const result=exportLifeCalendar({reminders:[{id:'a',title:'Ligar; pessoa',detail:'PRIVATE NOTE',date:'2026-12-26'},{id:'b',title:'feito',date:'2026-12-26',done:true},{id:'c',title:'atrasado',date:'2026-12-25'},{id:'d',title:'sem data'}]},'reminders',new Date(2026,11,26,8));assert.equal(result.count,1);assert.doesNotMatch(result.text,/PRIVATE NOTE|atrasado|sem data|feito/);assert.match(result.text,/Ligar\\; pessoa/);assert.equal(calendarText('A\r\nBEGIN:VEVENT'),'A\\nBEGIN:VEVENT');
});
test('unicode folding respects 75-byte lines and preserves content',()=>{
 const input='SUMMARY:'+('🌷á'.repeat(40));const line=foldCalendarLine(input);assert.ok(line.includes('\r\n '));assert.ok(line.split('\r\n').every(l=>Buffer.byteLength(l)<=75));assert.equal(line.replace(/\r\n /g,''),input);
});
