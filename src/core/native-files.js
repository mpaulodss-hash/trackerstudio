/* Optional bridge to the existing Android Storage Access Framework wrapper.
 * No native permission is requested unless the user explicitly exports a file. */
const MAX_NATIVE_BYTES=24*1024*1024;
const isJSON=mime=>String(mime||'').split(';')[0]==='application/json';
const allowedMimes=new Set(['application/json','text/calendar']);
export function nativeBridge(host=globalThis){const bridge=host?.TrackerNative;return bridge&&typeof bridge==='object'?bridge:null;}
export function cleanNativeFilename(name){
 const safe=String(name||'tracker-backup.json').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,100);
 return safe.replace(/^\.+/,'')||'tracker-backup.json';
}
export function encodeNativeText(text){
 const bytes=new TextEncoder().encode(String(text));if(bytes.byteLength>MAX_NATIVE_BYTES)throw Error('O arquivo excede o limite de exportação neste aparelho.');
 const chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(''));
}
export function nativeFileExport(filename,text,mime='application/json',host=globalThis){
 const bridge=nativeBridge(host);if(!bridge)return false;
 const base=String(mime).split(';')[0];
 if(!allowedMimes.has(base))throw Error('Formato de exportação não suportado no aplicativo Android.');
 const name=cleanNativeFilename(filename);
 if(typeof bridge.saveFile==='function'){bridge.saveFile(name,base,encodeNativeText(text));return true;}
 if(isJSON(mime)&&typeof bridge.saveBackup==='function'){bridge.saveBackup(name,encodeNativeText(text));return true;}
 throw Error('Esta versão do Android ainda não oferece a exportação deste formato. Use a versão web ou aguarde a próxima versão nativa.');
}
