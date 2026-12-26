import test from 'node:test';import assert from 'node:assert/strict';
import {readLegacyLocal} from '../src/core/legacy-local.js';
test('legacy read uses only old local key and does not write or create a known missing database',async()=>{
 const raw={app:'tracker',version:1,trackers:[{id:'a',title:'Antigo',tags:[],entries:{}}]};
 let reads=0,opens=0;const storage={getItem:k=>{reads++;assert.equal(k,'bloomday-state');return JSON.stringify(raw);},setItem(){throw Error('must not write');}};
 const indexedDB={databases:async()=>[],open(){opens++;throw Error('must not create');}};
 assert.deepEqual(await readLegacyLocal({storage,indexedDB}),raw);assert.equal(reads,1);assert.equal(opens,0);
});
test('malformed local value and unavailable DB are handled quietly',async()=>{
 assert.equal(await readLegacyLocal({storage:{getItem:()=>'{broken'},indexedDB:null}),null);
});
test('existing IndexedDB is read with readonly transaction and closes without mutation',async()=>{
 const raw={app:'tracker',version:1,trackers:[{id:'db',title:'Antigo',tags:[],entries:{}}]};
 let closed=0,mode='';
 const db={objectStoreNames:{contains:x=>x==='kv'},close(){closed++;},transaction(key,access){assert.equal(key,'kv');mode=access;return {objectStore(){return {get(id){assert.equal(id,'state');const req={result:{value:raw}};queueMicrotask(()=>req.onsuccess());return req;}};}};}};
 const indexedDB={databases:async()=>[{name:'bloomday-data'}],open(name){assert.equal(name,'bloomday-data');const req={result:db};queueMicrotask(()=>req.onsuccess());return req;}};
 assert.deepEqual(await readLegacyLocal({storage:{getItem:()=>null},indexedDB}),raw);assert.equal(mode,'readonly');assert.equal(closed,1);
});
