import {normalizeBoard,upcomingBirthdays,localDateKey} from './life-board.js';
const encoder=new TextEncoder();
export function calendarText(value){return String(value||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');}
export function foldCalendarLine(line){
 let current='',out=[];
 for(const char of line){if(encoder.encode(current+char).length>75){out.push(current);current=' '+char;}else current+=char;}
 out.push(current);return out.join('\r\n');
}
const stamp=now=>now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
const localTime=key=>key.replace(/-/g,'')+'T090000';
const uid=(prefix,id)=>prefix+'-'+String(id).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80)+'@tracker-studio.local';
function event({id,date,title,rule,now}){
 return ['BEGIN:VEVENT','UID:'+id,'DTSTAMP:'+stamp(now),'DTSTART:'+localTime(date),'DURATION:PT15M','SUMMARY:'+calendarText(title),'CLASS:PRIVATE',...(rule?['RRULE:'+rule]:[]),'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0S','DESCRIPTION:'+calendarText(title),'END:VALARM','END:VEVENT'];
}
export function exportLifeCalendar(section,kind,now=new Date()){
 if(!['reminders','birthdays'].includes(kind))throw Error('Tipo de agenda inválido.');
 const board=normalizeBoard(section),today=localDateKey(now);
 let items;
 if(kind==='birthdays')items=upcomingBirthdays(board.birthdays,now).map(b=>({id:uid('birthday',b.id),date:b.nextDate,title:'Aniversário: '+b.name,rule:'FREQ=YEARLY;BYMONTH='+b.month+';BYMONTHDAY='+(b.month===2&&b.day===29?-1:b.day),now}));
 else items=board.reminders.filter(t=>!t.done&&t.date&&t.date>=today).map(t=>({id:uid('reminder',t.id),date:t.date,title:'Lembrete: '+t.title,now}));
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tracker Studio//Mesa Viva//PT-BR','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Tracker - '+(kind==='birthdays'?'Aniversários':'Lembretes'),...items.flatMap(event),'END:VCALENDAR'];
 return {count:items.length,text:lines.map(foldCalendarLine).join('\r\n')+'\r\n'};
}
