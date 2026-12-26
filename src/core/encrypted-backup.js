
const ENCRYPTED_BACKUP_FORMAT='tracker-studio-encrypted-backup';
const ENCRYPTED_BACKUP_VERSION=1;
const PBKDF2_ITERATIONS=600000;
const MIN_PBKDF2_ITERATIONS=600000;
const MAX_PBKDF2_ITERATIONS=1200000;
const MIN_BACKUP_PASSWORD_LENGTH=12;
const MAX_PASSWORD_BYTES=1024;
const MAX_BACKUP_PLAINTEXT_BYTES=16*1024*1024;
const SALT_BYTES=16;
const IV_BYTES=12;
const GCM_TAG_BITS=128;
const GCM_TAG_BYTES=GCM_TAG_BITS/8;
const MAX_CIPHERTEXT_BYTES=MAX_BACKUP_PLAINTEXT_BYTES+GCM_TAG_BYTES;
const maxB64Length=n=>4*Math.ceil(n/3);
// All exported envelope fields are ASCII. Small headroom permits ordinary JSON indentation.
const MAX_ENCRYPTED_BACKUP_BYTES=maxB64Length(MAX_CIPHERTEXT_BYTES)+4096;
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

class BackupCryptoError extends Error {
  constructor(code,message){super(message);this.name='BackupCryptoError';this.code=code;}
}
const fail=(code,message)=>{throw new BackupCryptoError(code,message);};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exactKeys=(v,keys)=>record(v)&&Object.keys(v).length===keys.length&&keys.every(k=>own(v,k));
const formatError=()=>fail('FORMAT','Arquivo de backup protegido inválido ou corrompido.');
const sizeError=()=>fail('SIZE','O arquivo de backup excede o limite de 16 MiB de dados originais.');
const authError=()=>fail('AUTH','Não foi possível abrir o backup. A senha pode estar incorreta ou o arquivo pode estar corrompido.');

function canUseEncryptedBackup(){
  return typeof globalThis.crypto?.getRandomValues==='function'&&
    typeof globalThis.crypto?.subtle?.importKey==='function'&&
    typeof globalThis.crypto?.subtle?.deriveKey==='function'&&
    typeof globalThis.crypto?.subtle?.encrypt==='function'&&
    typeof globalThis.crypto?.subtle?.decrypt==='function'&&
    typeof globalThis.TextEncoder==='function'&&typeof globalThis.TextDecoder==='function'&&
    typeof globalThis.btoa==='function'&&typeof globalThis.atob==='function';
}
function requireWebCrypto(){
  if(!canUseEncryptedBackup())fail('UNAVAILABLE','O backup protegido exige Web Crypto em um ambiente seguro (HTTPS ou localhost) e navegador compatível.');
  return globalThis.crypto;
}
function isWellFormedUnicode(text){
  if(typeof text.isWellFormed==='function')return text.isWellFormed();
  for(let i=0;i<text.length;i++){
    const c=text.charCodeAt(i);
    if(c>=0xd800&&c<=0xdbff){
      if(i+1>=text.length)return false;
      const next=text.charCodeAt(++i);if(next<0xdc00||next>0xdfff)return false;
    }else if(c>=0xdc00&&c<=0xdfff)return false;
  }
  return true;
}
function passwordBytes(password,forExport){
  if(typeof password!=='string'||password.length===0)fail('PASSWORD_REQUIRED','Digite a senha do backup.');
  // Guard length before encoding and counting Unicode code points.
  if(password.length>MAX_PASSWORD_BYTES)fail('PASSWORD_LENGTH','A senha excede o limite de 1.024 bytes.');
  if(!isWellFormedUnicode(password))fail('PASSWORD_INVALID','A senha contém um caractere Unicode inválido.');
  if(forExport&&([...password].length<MIN_BACKUP_PASSWORD_LENGTH||!password.trim()))fail('PASSWORD_WEAK','Escolha uma senha com pelo menos 12 caracteres; prefira uma frase longa e única.');
  if(typeof globalThis.TextEncoder!=='function')fail('UNAVAILABLE','Este navegador não oferece a codificação necessária para o backup protegido.');
  const bytes=new TextEncoder().encode(password);
  if(bytes.byteLength>MAX_PASSWORD_BYTES){
    bytes.fill(0);fail('PASSWORD_LENGTH','A senha excede o limite de 1.024 bytes.');
  }
  // No trimming, normalization, caching or logging; the exact valid UTF-8 input is used.
  return bytes;
}
function validateBackupPassword(password){
  const bytes=passwordBytes(password,true);
  bytes.fill(0);
  return true;
}
function toBase64(bytes){
  const pieces=[];const chunk=16384;
  for(let i=0;i<bytes.length;i+=chunk)pieces.push(String.fromCharCode(...bytes.subarray(i,i+chunk)));
  return btoa(pieces.join(''));
}
function fromBase64(value){
  // Caller already validates alphabet, length, padding, decoded size and canonical pad bits.
  const binary=atob(value);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes;
}
function validateBase64(value,maxBytes,minBytes=1,exactBytes=null){
  if(typeof value!=='string'||value.length===0||value.length%4!==0)formatError();
  if(value.length>maxB64Length(maxBytes)){if(exactBytes!==null)formatError();sizeError();}
  if(exactBytes!==null&&value.length!==maxB64Length(exactBytes))formatError();
  const padding=value.endsWith('==')?2:value.endsWith('=')?1:0;
  const end=value.length-padding;
  // The linear alphabet check avoids deeply repeated regular-expression groups for multi-MiB input.
  if(end<2||/[^A-Za-z0-9+/]/.test(value.slice(0,end)))formatError();
  // Canonical unused bits must be zero; prevents aliases for the same decoded content.
  if(padding&&B64.indexOf(value[end-1])%(padding===2?16:4)!==0)formatError();
  const count=value.length/4*3-padding;
  if(count>maxBytes)sizeError();
  if(count<minBytes||(exactBytes!==null&&count!==exactBytes))formatError();
  return count;
}
function parseValue(value){
  if(typeof value==='string'){
    if(value.length>MAX_ENCRYPTED_BACKUP_BYTES)sizeError();
    try{return JSON.parse(value);}catch{formatError();}
  }
  return value;
}
// Marker recognition intentionally does not imply a valid envelope. An encrypted backup with
// malformed parameters or an unsupported version must not be treated as legacy plaintext.
function isEncryptedBackup(value){
  let parsed=value;
  if(typeof value==='string'){
    if(value.length>MAX_ENCRYPTED_BACKUP_BYTES)return false;
    try{parsed=JSON.parse(value);}catch{return false;}
  }
  return record(parsed)&&own(parsed,'format')&&parsed.format===ENCRYPTED_BACKUP_FORMAT;
}
function validateEncryptedBackup(value){
  const data=parseValue(value);
  if(!isEncryptedBackup(data))formatError();
  if(data.version!==ENCRYPTED_BACKUP_VERSION)fail('VERSION','Versão de backup protegido não suportada. Use uma versão compatível do Tracker Studio.');
  if(!exactKeys(data,['format','version','kdf','cipher','ciphertext'])||
    !exactKeys(data.kdf,['name','hash','iterations','salt'])||
    !exactKeys(data.cipher,['name','iv','tagLength']))formatError();
  if(data.kdf.name!=='PBKDF2'||data.kdf.hash!=='SHA-256'||data.cipher.name!=='AES-GCM'||data.cipher.tagLength!==GCM_TAG_BITS)fail('PARAMETERS','Parâmetros criptográficos do backup não são compatíveis.');
  const iterations=data.kdf.iterations;
  if(!Number.isSafeInteger(iterations)||iterations<MIN_PBKDF2_ITERATIONS||iterations>MAX_PBKDF2_ITERATIONS)fail('PARAMETERS','Parâmetros de derivação de chave fora da faixa segura desta versão.');
  validateBase64(data.kdf.salt,SALT_BYTES,SALT_BYTES,SALT_BYTES);
  validateBase64(data.cipher.iv,IV_BYTES,IV_BYTES,IV_BYTES);
  validateBase64(data.ciphertext,MAX_CIPHERTEXT_BYTES,GCM_TAG_BYTES+1);
  // Copy the permitted fields so callers cannot mutate the original envelope during async work.
  return {format:ENCRYPTED_BACKUP_FORMAT,version:ENCRYPTED_BACKUP_VERSION,
    kdf:{name:'PBKDF2',hash:'SHA-256',iterations,salt:data.kdf.salt},
    cipher:{name:'AES-GCM',iv:data.cipher.iv,tagLength:GCM_TAG_BITS},
    ciphertext:data.ciphertext};
}
function authenticatedMetadata(envelope){
  return new TextEncoder().encode(JSON.stringify([
    envelope.format,envelope.version,envelope.kdf.name,envelope.kdf.hash,
    envelope.kdf.iterations,envelope.kdf.salt,envelope.cipher.name,
    envelope.cipher.iv,envelope.cipher.tagLength
  ]));
}
async function deriveKey(webCrypto,secret,salt,iterations,usage){
  let material;
  try{
    material=await webCrypto.subtle.importKey('raw',secret,{name:'PBKDF2'},false,['deriveKey']);
  }finally{
    // The original JavaScript password string cannot be reliably erased; byte copies are not retained.
    secret.fill(0);
  }
  return webCrypto.subtle.deriveKey(
    {name:'PBKDF2',hash:'SHA-256',salt,iterations},
    material,{name:'AES-GCM',length:256},false,[usage]
  );
}
async function encryptBackup(text,password){
  const webCrypto=requireWebCrypto();
  if(typeof text!=='string'||text.length===0)fail('PLAINTEXT','Não há texto de backup para proteger.');
  if(text.length>MAX_BACKUP_PLAINTEXT_BYTES)sizeError();
  if(!isWellFormedUnicode(text))fail('PLAINTEXT','O texto do backup contém Unicode inválido.');
  const secret=passwordBytes(password,true);
  let plain;
  try{
    plain=new TextEncoder().encode(text);
    if(plain.byteLength>MAX_BACKUP_PLAINTEXT_BYTES)sizeError();
    const salt=webCrypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv=webCrypto.getRandomValues(new Uint8Array(IV_BYTES));
    const envelope={format:ENCRYPTED_BACKUP_FORMAT,version:ENCRYPTED_BACKUP_VERSION,
      kdf:{name:'PBKDF2',hash:'SHA-256',iterations:PBKDF2_ITERATIONS,salt:toBase64(salt)},
      cipher:{name:'AES-GCM',iv:toBase64(iv),tagLength:GCM_TAG_BITS}};
    const key=await deriveKey(webCrypto,secret,salt,PBKDF2_ITERATIONS,'encrypt');
    const encrypted=await webCrypto.subtle.encrypt(
      {name:'AES-GCM',iv,tagLength:GCM_TAG_BITS,additionalData:authenticatedMetadata(envelope)},key,plain
    );
    return {...envelope,ciphertext:toBase64(new Uint8Array(encrypted))};
  }catch(error){
    if(error instanceof BackupCryptoError)throw error;
    fail('ENCRYPT','Não foi possível proteger o backup neste navegador. Nenhum arquivo protegido foi gerado.');
  }finally{
    secret.fill(0);plain?.fill(0);
  }
}
async function decryptBackup(value,password){
  // Validate bounded, versioned metadata before starting the expensive password derivation.
  const envelope=validateEncryptedBackup(value);
  const webCrypto=requireWebCrypto();
  const secret=passwordBytes(password,false);
  let plain;
  try{
    const salt=fromBase64(envelope.kdf.salt),iv=fromBase64(envelope.cipher.iv);
    const ciphertext=fromBase64(envelope.ciphertext);
    const key=await deriveKey(webCrypto,secret,salt,envelope.kdf.iterations,'decrypt');
    plain=new Uint8Array(await webCrypto.subtle.decrypt(
      {name:'AES-GCM',iv,tagLength:GCM_TAG_BITS,additionalData:authenticatedMetadata(envelope)},key,ciphertext
    ));
    if(plain.byteLength>MAX_BACKUP_PLAINTEXT_BYTES)sizeError();
    // Fail closed on invalid UTF-8; ignoreBOM:true preserves an original leading U+FEFF.
    return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(plain);
  }catch(error){
    if(error instanceof BackupCryptoError)throw error;
    // A wrong password and ciphertext/authenticated metadata tampering are not distinguished.
    authError();
  }finally{
    secret.fill(0);plain?.fill(0);
  }
}

export { encryptBackup,decryptBackup,isEncryptedBackup,validateEncryptedBackup,validateBackupPassword,canUseEncryptedBackup,BackupCryptoError,ENCRYPTED_BACKUP_FORMAT,ENCRYPTED_BACKUP_VERSION,PBKDF2_ITERATIONS,MIN_BACKUP_PASSWORD_LENGTH,MAX_PASSWORD_BYTES,MAX_BACKUP_PLAINTEXT_BYTES,MAX_ENCRYPTED_BACKUP_BYTES };
