import test from 'node:test';import assert from 'node:assert/strict';
import {nativeBridge,nativeFileExport,cleanNativeFilename,encodeNativeText} from '../src/core/native-files.js';
test('web returns false, Android bridge only handles explicit local export',()=>{
 assert.equal(nativeFileExport('a.json','{}','application/json',{}),false);assert.equal(nativeBridge({}),null);
 const calls=[],host={TrackerNative:{saveBackup:(...args)=>calls.push(args)}};
 assert.equal(nativeFileExport('tracker.json','{"texto":"ação"}','application/json',host),true);assert.equal(calls[0][0],'tracker.json');assert.equal(Buffer.from(calls[0][1],'base64').toString(),'{"texto":"ação"}');
 assert.throws(()=>nativeFileExport('x.ics','DATA','text/calendar',host),/não oferece/);
});
test('generic bridge whitelists formats and sanitizes filenames',()=>{
 const calls=[],host={TrackerNative:{saveFile:(...args)=>calls.push(args)}};
 assert.equal(nativeFileExport('../agenda.ics','BEGIN:VCALENDAR','text/calendar;charset=utf-8',host),true);assert.equal(calls[0][1],'text/calendar');assert.equal(Buffer.from(calls[0][2],'base64').toString(),'BEGIN:VCALENDAR');assert.doesNotMatch(calls[0][0],/[/\\]/);
 assert.throws(()=>nativeFileExport('a.html','html','text/html',host),/não suportado/);assert.equal(cleanNativeFilename('...'),'tracker-backup.json');
 assert.equal(Buffer.from(encodeNativeText('🌷'),'base64').toString(),'🌷');
});
