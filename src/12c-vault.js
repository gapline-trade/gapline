/* ====== KEY VAULT: the trading key is kept encrypted with AES-256-GCM, never as plain text ======
   Layer 1, always on: a device key made in this browser by WebCrypto. It is non-extractable, so no script can read it out,
   and it is kept in IndexedDB. Layer 2, optional: a passkey (WebAuthn PRF) or a passphrase (PBKDF2-SHA-256, 600,000 rounds).
   With layer 2 on, the key is opened once per visit and held only in memory. AES-256 and SHA-256 hold up against known
   quantum attacks. Record kept in localStorage under keyId(): {v:2, pk, prot:'device'|'pass'|'passkey', box:{iv,ct}} */
const VAULT={mem:{},pbkdf:600000};
const b64e=u=>{let s='';const a=new Uint8Array(u);for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)};
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const utf8=s=>new TextEncoder().encode(s);
let DEVKEY=null;
function devKey(){if(DEVKEY)return DEVKEY;DEVKEY=new Promise((res,rej)=>{let rq;try{rq=indexedDB.open('gapline-vault',1)}catch(e){return rej(e)}
  rq.onupgradeneeded=()=>rq.result.createObjectStore('keys');rq.onerror=()=>rej(rq.error);
  rq.onsuccess=()=>{const db=rq.result;const get=db.transaction('keys').objectStore('keys').get('device-v1');
    get.onerror=()=>rej(get.error);get.onsuccess=async()=>{if(get.result)return res(get.result);
      try{const k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);const tx=db.transaction('keys','readwrite');tx.objectStore('keys').put(k,'device-v1');tx.oncomplete=()=>res(k);tx.onerror=()=>rej(tx.error)}catch(e){rej(e)}}}});
  DEVKEY.catch(()=>{DEVKEY=null});return DEVKEY}
async function aesSeal(key,bytes){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);return {iv:b64e(iv),ct:b64e(ct)}}
async function aesOpen(key,box){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(box.iv)},key,b64d(box.ct)))}
async function passKey(pass,salt,it){const base=await crypto.subtle.importKey('raw',utf8(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:it},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function prfKey(prf){const base=await crypto.subtle.importKey('raw',prf,'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:utf8('gapline trading key v1')},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
/* passkey with the PRF extension: the authenticator turns a stored salt into 32 secret bytes, after Face ID, fingerprint or PIN */
async function prfEval(credId,salt){const cred=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,allowCredentials:[{type:'public-key',id:b64d(credId)}],userVerification:'required',timeout:120000,extensions:{prf:{eval:{first:salt}}}}});
  const r=cred&&cred.getClientExtensionResults().prf;if(!r||!r.results||!r.results.first)throw new Error('This passkey cannot unlock the key on this device. Use a passphrase instead.');return new Uint8Array(r.results.first)}
async function passkeyCreate(){if(!window.PublicKeyCredential||!navigator.credentials)throw new Error('Passkeys are not available in this browser');
  const salt=crypto.getRandomValues(new Uint8Array(32));
  const cred=await navigator.credentials.create({publicKey:{rp:{name:'Gapline',id:location.hostname},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'Gapline trading key',displayName:'Gapline trading key'},challenge:crypto.getRandomValues(new Uint8Array(32)),
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{residentKey:'preferred',userVerification:'required'},timeout:120000,extensions:{prf:{eval:{first:salt}}}}});
  if(!cred)throw new Error('Passkey not created');const ext=cred.getClientExtensionResults().prf||{};const id=b64e(cred.rawId);
  if(ext.enabled===false)throw new Error('This passkey cannot hold an encryption key. Try another one, or use a passphrase.');
  const prf=ext.results&&ext.results.first?new Uint8Array(ext.results.first):await prfEval(id,salt);return {id,salt,prf}}
/* save: the inner layer (if any) first, then the device layer around everything */
async function vaultSave(k,prot,secret){const dk=await devKey();let inner;
  if(prot==='pass'){const salt=crypto.getRandomValues(new Uint8Array(16));const key=await passKey(secret,salt,VAULT.pbkdf);inner={salt:b64e(salt),it:VAULT.pbkdf,box:await aesSeal(key,utf8(k.prv))}}
  else if(prot==='passkey'){const key=await prfKey(secret.prf);inner={cred:secret.id,salt:b64e(secret.salt),box:await aesSeal(key,utf8(k.prv))}}
  else{prot='device';inner={prv:k.prv}}
  store.set(keyId(),{v:2,pk:k.pk,prot,box:await aesSeal(dk,utf8(JSON.stringify(inner)))});VAULT.mem[keyId()]={prv:k.prv,pk:k.pk};return prot}
async function vaultInner(rec){const dk=await devKey();return JSON.parse(new TextDecoder().decode(await aesOpen(dk,rec.box)))}
/* open: returns {prv,pk}, or throws 'locked' when a passphrase or passkey is needed */
async function vaultOpen(rec,secret){const id=keyId();if(VAULT.mem[id]&&VAULT.mem[id].pk===rec.pk)return VAULT.mem[id];
  if(rec.prv){const k={prv:rec.prv,pk:rec.pk};await vaultSave(k,'device').catch(()=>{});return k} // older plain record: encrypt it now
  const inner=await vaultInner(rec);let prv;
  if(rec.prot==='device')prv=inner.prv;
  else if(rec.prot==='pass'){if(secret==null)throw new Error('locked');try{prv=new TextDecoder().decode(await aesOpen(await passKey(secret,b64d(inner.salt),inner.it),inner.box))}catch(e){throw new Error('That passphrase did not open the key')}}
  else if(rec.prot==='passkey'){if(!secret)throw new Error('locked');const prf=await prfEval(inner.cred,b64d(inner.salt));try{prv=new TextDecoder().decode(await aesOpen(await prfKey(prf),inner.box))}catch(e){throw new Error('That passkey did not open the key')}}
  const k={prv,pk:rec.pk};VAULT.mem[id]=k;return k}
const vaultRec=()=>LX.addr&&LX.acct!==null?store.get(keyId(),null):null;
const protName=p=>({device:'AES-256 · this device',pass:'AES-256 · passphrase',passkey:'AES-256 · passkey'})[p]||'AES-256 · this device';
function vaultForget(){if(LX.addr&&LX.acct!==null){delete VAULT.mem[keyId()];store.set(keyId(),null)}}
function vaultLock(){if(LX.addr&&LX.acct!==null)delete VAULT.mem[keyId()];LX.ready=false;LX.key=null;LX.locked=(vaultRec()||{}).prot||null}
async function passkeyOK(){try{if(!window.PublicKeyCredential)return false;if(PublicKeyCredential.getClientCapabilities){const c=await PublicKeyCredential.getClientCapabilities();if(c&&c['extension:prf']===false)return false}return true}catch(e){return true}}
/* the Protect panel, opened from the account panel once trading is on */
async function openProtect(){const rec=vaultRec();if(!rec||!LX.key){toast('Enable trading first');return}const pk=await passkeyOK();const cur=rec.prot||'device';
  openModal(`<h3 style="margin:0 0 6px">Protect your trading key</h3><p class="note" style="margin:0 0 12px;color:var(--ink2)">Your trading key is stored encrypted with AES-256-GCM. The device key that opens it was made in this browser and cannot be read out by any script. Add a passkey or a passphrase and the key opens only after you confirm, once per visit.</p>
   <div class="acrow"><span class="note">Now</span><b class="mono">${protName(cur)}</b></div>
   <div class="pro">${pk?`<button class="btn ${cur==='passkey'?'ghost':'sig'}" id="prPk" style="width:100%">${cur==='passkey'?'Use a new passkey':'Lock with a passkey'}</button><p class="note">Face ID, fingerprint, Windows Hello or your phone.</p>`:''}
   <label class="aclbl">Passphrase, 8+ characters<input class="num" id="prPass" type="password" autocomplete="new-password" minlength="8"></label><label class="aclbl">Repeat it<input class="num" id="prPass2" type="password" autocomplete="new-password"></label>
   <button class="btn ${pk?'ghost':'sig'}" id="prPs" style="width:100%;margin-top:10px">${cur==='pass'?'Change passphrase':'Lock with a passphrase'}</button>
   ${cur!=='device'?'<button class="lnk" id="prDev" style="display:block;margin:12px auto 0">Remove the extra lock (device key only)</button>':''}</div>
   <p class="note" style="margin:12px 0 0">Forget your passphrase or lose the passkey and the key cannot be opened. Your money stays safe in your Lighter account: forget the key and press Enable to make a new one.</p><p class="aclog" id="prLog"></p>`);
  const log=(t,b)=>{const e=$('#prLog');e.textContent=t;e.className='aclog'+(b?' bad':'')};
  const done=p=>{closeModal();toast('Trading key: '+protName(p));renderAccount()};
  if($('#prPk'))$('#prPk').onclick=async()=>{log('Follow your browser to create the passkey');try{const s=await passkeyCreate();done(await vaultSave(LX.key,'passkey',s))}catch(e){log(/NotAllowed|abort|cancel/i.test(e.name+e.message)?'Passkey cancelled.':e.message,1)}};
  $('#prPs').onclick=async()=>{const a=$('#prPass').value,b=$('#prPass2').value;if(a.length<8)return log('Use at least 8 characters.',1);if(a!==b)return log('The two passphrases are not the same.',1);
    log('Encrypting…');try{done(await vaultSave(LX.key,'pass',a))}catch(e){log(e.message,1)}};
  if($('#prDev'))$('#prDev').onclick=async()=>{try{done(await vaultSave(LX.key,'device'))}catch(e){log(e.message,1)}}}
