import {isLegacyTrackerBackup} from '../features/legacy-tracker-import.js';
const DATABASE='bloomday-data',KEY='bloomday-state';
function localBackup(storage){
 try{const text=storage?.getItem(KEY);const value=text?JSON.parse(text):null;return isLegacyTrackerBackup(value)?value:null;}catch{return null;}
}
// Only called from an explicit settings action. Read-only access to the former v0.4 app.
export async function readLegacyLocal({storage=globalThis.localStorage,indexedDB=globalThis.indexedDB}={}){
 const fallback=localBackup(storage);if(!indexedDB?.open)return fallback;
 try{
  if(typeof indexedDB.databases==='function'){const databases=await indexedDB.databases();if(!databases.some(d=>d.name===DATABASE))return fallback;}
  const value=await new Promise(resolve=>{
   let finished=false,db=null;const finish=v=>{if(finished)return;finished=true;clearTimeout(timer);db?.close();resolve(v);};
   const timer=setTimeout(()=>finish(null),3500);
   const request=indexedDB.open(DATABASE);
   request.onupgradeneeded=()=>{try{request.transaction?.abort();}catch{}finish(null);}; // never create or upgrade a database
   request.onerror=()=>finish(null);request.onblocked=()=>finish(null);
   request.onsuccess=()=>{
    db=request.result;if(finished){db.close();return;}if(!db.objectStoreNames.contains('kv')){finish(null);return;}
    try{const tx=db.transaction('kv','readonly'),get=tx.objectStore('kv').get('state');get.onsuccess=()=>finish(get.result?.value||null);get.onerror=()=>finish(null);tx.onerror=()=>finish(null);tx.onabort=()=>finish(null);}catch{finish(null);}
   };
  });
  return isLegacyTrackerBackup(value)?value:fallback;
 }catch{return fallback;}
}
