import test from 'node:test';
import assert from 'node:assert/strict';
import {createDecipheriv,pbkdf2Sync} from 'node:crypto';
import {encryptBackup,decryptBackup,isEncryptedBackup,validateEncryptedBackup,validateBackupPassword,canUseEncryptedBackup,ENCRYPTED_BACKUP_FORMAT,ENCRYPTED_BACKUP_VERSION,PBKDF2_ITERATIONS,MAX_PASSWORD_BYTES,MAX_BACKUP_PLAINTEXT_BYTES,MAX_ENCRYPTED_BACKUP_BYTES} from '../src/core/encrypted-backup.js';

const password='uma frase única de teste 🌷 25';
const sampleText='{\n "notebooks": [{"title":"Meu caderno, 🌿"}],\n "private": "anotação de exemplo não real"\n}';
const envelopePromise=encryptBackup(sampleText,password);
const clone=x=>JSON.parse(JSON.stringify(x));
const code=expected=>({name:'BackupCryptoError',code:expected});

test('requires genuine Web Crypto and validates strong, exact Unicode passwords',()=>{
  assert.equal(canUseEncryptedBackup(),true);
  assert.equal(validateBackupPassword(password),true);
  assert.equal(validateBackupPassword('   frase com espaços    '),true);
  assert.throws(()=>validateBackupPassword('12345678901'),code('PASSWORD_WEAK'));
  assert.throws(()=>validateBackupPassword('            '),code('PASSWORD_WEAK'));
  assert.throws(()=>validateBackupPassword(''),code('PASSWORD_REQUIRED'));
  assert.throws(()=>validateBackupPassword('x'.repeat(MAX_PASSWORD_BYTES+1)),code('PASSWORD_LENGTH'));
  assert.throws(()=>validateBackupPassword('🌷'.repeat(257)),code('PASSWORD_LENGTH'));
  assert.throws(()=>validateBackupPassword('senha longa inválida \ud800'),code('PASSWORD_INVALID'));
});
test('real PBKDF2 + AES-GCM round-trip preserves exact JSON and accepts serialized envelope',async()=>{
  const envelope=await envelopePromise;
  assert.equal(envelope.format,ENCRYPTED_BACKUP_FORMAT);assert.equal(envelope.version,ENCRYPTED_BACKUP_VERSION);
  assert.equal(envelope.kdf.name,'PBKDF2');assert.equal(envelope.kdf.hash,'SHA-256');
  assert.equal(envelope.kdf.iterations,PBKDF2_ITERATIONS);
  assert.equal(envelope.cipher.name,'AES-GCM');assert.equal(envelope.cipher.tagLength,128);
  assert.equal(Buffer.from(envelope.kdf.salt,'base64').length,16);
  assert.equal(Buffer.from(envelope.cipher.iv,'base64').length,12);
  assert.equal(Buffer.from(envelope.ciphertext,'base64').length,Buffer.byteLength(sampleText)+16);
  assert.equal(isEncryptedBackup(envelope),true);assert.equal(isEncryptedBackup(JSON.stringify(envelope)),true);
  assert.equal(decryptBackup.constructor.name,'AsyncFunction');
  assert.equal(await decryptBackup(envelope,password),sampleText);
  assert.equal(await decryptBackup(JSON.stringify(envelope,null,2),password),sampleText);
  assert.equal(JSON.stringify(envelope).includes(password),false);
  assert.equal(JSON.stringify(envelope).includes('Meu caderno'),false);
});
test('independent Node crypto implementation interoperates with envelope AAD and full tag',async()=>{
  const e=await envelopePromise;
  const key=pbkdf2Sync(Buffer.from(password,'utf8'),Buffer.from(e.kdf.salt,'base64'),e.kdf.iterations,32,'sha256');
  const combined=Buffer.from(e.ciphertext,'base64');
  const iv=Buffer.from(e.cipher.iv,'base64');
  const aead=createDecipheriv('aes-256-gcm',key,iv,{authTagLength:e.cipher.tagLength/8});
  aead.setAAD(Buffer.from(JSON.stringify([
    e.format,e.version,e.kdf.name,e.kdf.hash,e.kdf.iterations,e.kdf.salt,
    e.cipher.name,e.cipher.iv,e.cipher.tagLength
  ]),'utf8'));
  aead.setAuthTag(combined.subarray(-16));
  const plaintext=Buffer.concat([aead.update(combined.subarray(0,-16)),aead.final()]).toString('utf8');
  key.fill(0);
  assert.equal(plaintext,sampleText);
});
test('same backup and password create independent random salt, IV and ciphertext',async()=>{
  const first=await envelopePromise;
  const second=await encryptBackup(sampleText,password);
  assert.notEqual(second.kdf.salt,first.kdf.salt);assert.notEqual(second.cipher.iv,first.cipher.iv);
  assert.notEqual(second.ciphertext,first.ciphertext);
  assert.equal(await decryptBackup(second,password),sampleText);
});
test('wrong passwords, normalization changes and ciphertext tampering fail authentication',async()=>{
  const e=await envelopePromise;
  await assert.rejects(decryptBackup(e,password+'!'),code('AUTH'));
  await assert.rejects(decryptBackup(e,' '+password),code('AUTH'));
  const bytes=Buffer.from(e.ciphertext,'base64');bytes[0]^=1;
  const corrupt={...e,ciphertext:bytes.toString('base64')};
  await assert.rejects(decryptBackup(corrupt,password),code('AUTH'));
});
test('authenticated metadata changes (even syntactically compatible) are detected',async()=>{
  const e=await envelopePromise;
  const changedIterations=clone(e);changedIterations.kdf.iterations++;
  await assert.rejects(decryptBackup(changedIterations,password),code('AUTH'));
  const iv=Buffer.from(e.cipher.iv,'base64');iv[0]^=1;
  const changedIv=clone(e);changedIv.cipher.iv=iv.toString('base64');
  await assert.rejects(decryptBackup(changedIv,password),code('AUTH'));
});
test('legacy plaintext recognition, malformed encrypted marker and future versions are distinct',async()=>{
  const e=await envelopePromise;
  assert.equal(isEncryptedBackup({version:1,notebooks:[]}),false);
  assert.equal(isEncryptedBackup('{"notebooks":[]}'),false);
  assert.equal(isEncryptedBackup(null),false);assert.equal(isEncryptedBackup('não é JSON'),false);
  assert.equal(isEncryptedBackup({format:ENCRYPTED_BACKUP_FORMAT}),true);
  assert.throws(()=>validateEncryptedBackup({format:ENCRYPTED_BACKUP_FORMAT,version:88}),code('VERSION'));
  const malformed={...e};delete malformed.ciphertext;
  assert.equal(isEncryptedBackup(malformed),true);
  assert.throws(()=>validateEncryptedBackup(malformed),code('FORMAT'));
  const future={...e,version:2};
  await assert.rejects(decryptBackup(future,password),code('VERSION'));
});
test('rejects KDF downgrade, abusive iterations, incorrect cipher and malformed base64 before key derivation',async()=>{
  const e=await envelopePromise;
  for(const count of [599999,1200001,0,-1,5.5,Infinity,'600000']){
    const x=clone(e);x.kdf.iterations=count;
    assert.throws(()=>validateEncryptedBackup(x),code('PARAMETERS'));
  }
  for(const mutate of [x=>{x.kdf.hash='SHA-1';},x=>{x.cipher.name='AES-CBC';},x=>{x.cipher.tagLength=32;}]){
    const x=clone(e);mutate(x);assert.throws(()=>validateEncryptedBackup(x),code('PARAMETERS'));
  }
  for(const mutate of [
    x=>{x.kdf.salt='AAAA';},x=>{x.cipher.iv='invalid-base64!!!';},
    x=>{x.ciphertext='AAAAAAAA';},x=>{x.extra='field';},
    x=>{x.cipher.iv='AAAAAAAAAAAAAAAA';x.cipher.iv+='=';},
    x=>{x.kdf.salt='AAAAAAAAAAAAAAAAAAAAAB==';}
  ]){const x=clone(e);mutate(x);assert.throws(()=>validateEncryptedBackup(x),code('FORMAT'));}
});
test('limits plaintext/envelope and preserves no silent fallback on malformed records',async()=>{
  const e=await envelopePromise;
  await assert.rejects(encryptBackup('x'.repeat(MAX_BACKUP_PLAINTEXT_BYTES+1),password),code('SIZE'));
  await assert.rejects(encryptBackup('',password),code('PLAINTEXT'));
  await assert.rejects(encryptBackup('texto com Unicode inválido \ud800',password),code('PLAINTEXT'));
  assert.throws(()=>validateEncryptedBackup('x'.repeat(MAX_ENCRYPTED_BACKUP_BYTES+1)),code('SIZE'));
  const ciphertext='A'.repeat(4*Math.ceil((MAX_BACKUP_PLAINTEXT_BYTES+16)/3)+4);
  assert.throws(()=>validateEncryptedBackup({...e,ciphertext}),code('SIZE'));
});
test('UTF-8 with a leading BOM and whitespace in password stay exact',async()=>{
  const p='  senha longa de teste  ';
  const t='\ufeff{"texto":"café 🪴"}';
  const e=await encryptBackup(t,p);
  assert.equal(await decryptBackup(e,p),t);
  await assert.rejects(decryptBackup(e,p.trim()),code('AUTH'));
});
