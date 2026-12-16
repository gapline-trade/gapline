
/* ====== Lighter on Robinhood Chain: wallet, account, trading ======
   Flow: connect wallet -> find Lighter RH account (first USDG deposit creates it) -> register a trading key
   generated in this browser (one wallet signature) -> optional integrator approval -> market orders per leg.
   The trading key can place and cancel orders and do secure withdrawals to the owner's own address only. */
const LX={addr:null,prov:null,wname:'',acct:null,key:null,ready:false,locked:null,data:null,mk:null,mkAt:0,busy:false,log:[]};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const pad32=v=>BigInt(v).toString(16).padStart(64,'0');
const padAddr=a=>a.toLowerCase().replace(/^0x/,'').padStart(64,'0');
const randHex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,'0')).join('');
const usd=n=>'$'+(+n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const short=a=>a?a.slice(0,6)+'…'+a.slice(-4):'';
/* wallets: EIP-6963 discovery, falling back to window.ethereum */
const PROVS=[];
addEventListener('eip6963:announceProvider',e=>{const d=e.detail;if(d&&d.info&&!PROVS.find(p=>p.info.uuid===d.info.uuid))PROVS.push(d)});
try{dispatchEvent(new Event('eip6963:requestProvider'))}catch(e){}
const WMATCH={metamask:/metamask/i,rabby:/rabby/i,coinbase:/coinbase/i,robinhood:/robinhood/i,bitget:/bitget|bitkeep/i};
function pickProvider(name){const re=WMATCH[name];const p=re&&PROVS.find(p=>re.test(p.info.name||'')||re.test(p.info.rdns||''));if(p)return p.provider;
  if(name==='bitget'&&window.bitkeep&&window.bitkeep.ethereum)return window.bitkeep.ethereum;
  const e=window.ethereum;if(!e)return null;if(name==='metamask'&&e.providers){return e.providers.find(x=>x.isMetaMask)||e}if(name==='coinbase'&&e.providers){return e.providers.find(x=>x.isCoinbaseWallet)||e}return e}
const rpc=(method,params=[])=>LX.prov.request({method,params});
async function ensureChain(){const id=await rpc('eth_chainId');if(parseInt(id,16)===CONFIG.chainId)return;
  try{await rpc('wallet_switchEthereumChain',[{chainId:CONFIG.chainHex}])}catch(e){if(e&&(e.code===4902||/unrecognized|not been added|unknown chain/i.test(e.message||''))){await rpc('wallet_addEthereumChain',[{chainId:CONFIG.chainHex,chainName:CONFIG.chainName,nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:[CONFIG.rpc],blockExplorerUrls:[CONFIG.explorer]}])}else throw e}}
const ethCall=(to,data)=>rpc('eth_call',[{to,data},'latest']);
async function walletTx(to,data){await ensureChain();return rpc('eth_sendTransaction',[{from:LX.addr,to,data,value:'0x0'}])}
async function waitReceipt(h,ms=240000){const t0=Date.now();while(Date.now()-t0<ms){const r=await rpc('eth_getTransactionReceipt',[h]).catch(()=>null);if(r){if(r.status==='0x1')return r;throw new Error('The transaction failed on Robinhood Chain')}await sleep(2500)}throw new Error('Still waiting for Robinhood Chain to confirm. Check your wallet, then press the button again.')}
async function personalSign(msg){const hx='0x'+[...new TextEncoder().encode(msg)].map(b=>b.toString(16).padStart(2,'0')).join('');return rpc('personal_sign',[hx,LX.addr])}
async function usdgBalance(){const r=await ethCall(CONFIG.usdg,'0x70a08231'+padAddr(LX.addr));return Number(BigInt(r))/1e6}
async function usdgAllowance(){const r=await ethCall(CONFIG.usdg,'0xdd62ed3e'+padAddr(LX.addr)+padAddr(CONFIG.lighterContract));return BigInt(r)}
async function pendingBalance(){const r=await ethCall(CONFIG.lighterContract,'0xd1cbc64f'+padAddr(LX.addr)+pad32(CONFIG.usdgAsset));return BigInt(r)}
/* Lighter REST */
async function lget(p){const r=await fetch(CONFIG.api+p,{cache:'no-store'});return r.json().catch(()=>({code:r.status}))}
async function lsend(type,info){const r=await fetch(CONFIG.api+'sendTx',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({tx_type:String(type),tx_info:info})});const j=await r.json().catch(()=>({}));if(j.code!==200)throw new Error(j.message?`Lighter: ${j.message}`:`Lighter rejected it (${j.code||r.status})`);return j}
async function nextNonce(){const j=await lget(`nextNonce?account_index=${LX.acct}&api_key_index=${CONFIG.apiKeyIndex}`);if(typeof j.nonce!=='number')throw new Error('Could not read the account nonce from Lighter');return j.nonce}
async function findAccount(){const j=await lget('accountsByL1Address?l1_address='+LX.addr);if(j.code===21100)return null;const a=(j.sub_accounts||[]);const m=a.find(x=>x.account_type===0)||a[0];return m?m.index:null}
async function loadAccount(){const j=await lget('account?by=index&value='+LX.acct);LX.data=(j.accounts&&j.accounts[0])||null;return LX.data}
async function marketMeta(){if(LX.mk&&Date.now()-LX.mkAt<60000)return LX.mk;const j=await lget('orderBookDetails');const m={};(j.order_book_details||[]).forEach(x=>{if(x.market_type==='perp'&&x.status==='active')m[x.symbol]=x});LX.mk=m;LX.mkAt=Date.now();return m}
async function topOfBook(id){const j=await lget(`orderBookOrders?market_id=${id}&limit=1`);return {ask:+((j.asks&&j.asks[0]&&j.asks[0].price)||0),bid:+((j.bids&&j.bids[0]&&j.bids[0].price)||0)}}
/* official Lighter signer (lighter-go web-wasm), loaded from a pinned release and checked against its published SHA-256 */
let SIG=null;
function signer(){if(SIG)return SIG;SIG=(async()=>{if(typeof Go!=='function')throw new Error('Signer runtime missing');const r=await fetch(CONFIG.signerUrl);if(!r.ok)throw new Error('Could not download the Lighter signer');const buf=await r.arrayBuffer();
  const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(b=>b.toString(16).padStart(2,'0')).join('');if(h!==CONFIG.signerSha256)throw new Error('The signer file failed its integrity check, so it was not loaded');
  const go=new Go();const {instance}=await WebAssembly.instantiate(buf,go.importObject);go.run(instance);for(let i=0;i<40&&window._signerVersion!==2;i++)await sleep(25);if(window._signerVersion!==2)throw new Error('Unsupported signer version');return true})();SIG.catch(()=>{SIG=null});return SIG}
async function scall(name,...a){await signer();const r=await window[name](...a);const o=typeof r==='function'?await r():r;if(o&&o.error)throw new Error('Signer: '+o.error);return o}
const sselect=()=>scall('_selectClient',LX.acct,CONFIG.lighterChainId,CONFIG.apiKeyIndex);
const keyId=()=>`gl_key_${CONFIG.lighterChainId}_${LX.addr.toLowerCase()}_${LX.acct}_${CONFIG.apiKeyIndex}`;
async function registeredPk(){const j=await lget(`apikeys?account_index=${LX.acct}&api_key_index=${CONFIG.apiKeyIndex}`);const k=(j.api_keys||[]).find(x=>x.api_key_index===CONFIG.apiKeyIndex);return k?String(k.public_key).replace(/^0x/,'').toLowerCase():''}
// the key is read from the encrypted vault (12c-vault.js). With a passphrase or passkey on, it stays locked until opened.
async function restoreKey(secret){const rec=store.get(keyId(),null);if(!rec||!rec.pk)return false;const pk=await registeredPk();if(pk!==String(rec.pk).toLowerCase())return false;
  let k;try{k=await vaultOpen(rec,secret)}catch(e){if(e.message==='locked'){LX.locked=rec.prot;return false}if(secret!=null)throw e;return false}
  await scall('_createClientByPrv',k.prv,CONFIG.lighterChainId,LX.acct,0,CONFIG.apiKeyIndex);LX.key=k;LX.locked=null;return true}
async function registerKey(){const nonce=await nextNonce();const c=await scall('_createClient',randHex(32),CONFIG.lighterChainId,LX.acct,nonce,CONFIG.apiKeyIndex);
  say('Sign the "Register Lighter Account" message in your wallet');const sig=await personalSign(c.body);await sselect();
  const t=await scall('_signChangePubKey',LX.acct,sig,nonce,CONFIG.apiKeyIndex);await lsend(8,t.txInfo);say('Waiting for Lighter to register the key');
  for(let i=0;i<40;i++){await sleep(2000);if(await registeredPk()===c.pk.toLowerCase()){LX.key={prv:c.prv,pk:c.pk};LX.locked=null;try{await vaultSave(LX.key,'device')}catch(e){VAULT.mem[keyId()]=LX.key;say('This browser blocks storage, so the trading key lasts for this tab only')}return}}throw new Error('Lighter has not confirmed the key yet. Press Enable again in a minute.')}
async function approveIntegrator(){const I=CONFIG.integrator;if(!I.account)return;const done=store.get(keyId()+'_int',null);if(done&&done.a===I.account&&done.t===I.takerFee&&done.m===I.makerFee)return;
  const nonce=await nextNonce();const exp=Date.now()+365*86400e3;await sselect();let sig='';
  if(I.takerFee>0||I.makerFee>0){const b=await scall('_getApproveIntegratorTransaction',LX.acct,nonce,CONFIG.apiKeyIndex,I.account,I.takerFee,I.makerFee,0,0,exp);say('Sign the Gapline fee approval in your wallet');sig=await personalSign(b.body)}
  const t=await scall('_signApproveIntegrator',LX.acct,sig,nonce,CONFIG.apiKeyIndex,I.account,I.takerFee,I.makerFee,0,0,exp);await lsend(45,t.txInfo);store.set(keyId()+'_int',{a:I.account,t:I.takerFee,m:I.makerFee})}
/* status line */
function say(t,bad){LX.log=[{t,bad,at:Date.now()}];document.querySelectorAll('#acLog').forEach(e=>{e.textContent=t;e.className='aclog'+(bad?' bad':'')})}
/* Email/Google and WalletConnect go through Privy. Its script is large, so it loads only when someone picks one of them
   (or comes back with one), and it hands back a standard wallet provider that the rest of this file uses as is. */
let PRV=null;
function privy(){if(PRV)return PRV;PRV=new Promise((res,rej)=>{if(window.GaplinePrivy)return res(window.GaplinePrivy);const P=CONFIG.privy;if(!P||!P.appId||/^__/.test(P.src))return rej(new Error('Email and WalletConnect sign-in are not set up on this site yet'));
  window.GAPLINE_PRIVY_APP_ID=P.appId;const s=document.createElement('script');s.src=P.src;if(P.sri&&!/^__/.test(P.sri))s.integrity=P.sri;s.crossOrigin='anonymous';s.async=true;
  s.onload=()=>window.GaplinePrivy?res(window.GaplinePrivy):rej(new Error('Sign-in did not start. Refresh and try again.'));s.onerror=()=>rej(new Error('Could not load sign-in. Check your connection and try again.'));document.head.appendChild(s)});
  PRV.catch(()=>{PRV=null});return PRV}
const isPrivy=n=>/^privy-/.test(n||'');
async function connectPrivy(kind){if(LX.busy)return;LX.busy=true;say(kind==='social'?'Opening sign in…':'Opening WalletConnect…');
  try{const P=await privy();const r=await P.connect(kind);LX.prov=r.provider;LX.wname='privy-'+kind;LX.addr=r.address;await ensureChain()}catch(e){LX.busy=false;say((e&&e.message)||'Cancelled',1);return}
  LX.busy=false;store.set('gl_wallet',{name:LX.wname,addr:LX.addr});bindProviderEvents();await refreshState()}
/* state machine */
async function connect(name){
  if(name==='social'||name==='wc')return connectPrivy(name);
  const p=pickProvider(name);if(!p){toast('No browser wallet found here. Use Email or Google, or WalletConnect with a mobile wallet.');return}
  LX.prov=p;LX.wname=name;try{const acc=await rpc('eth_requestAccounts');LX.addr=acc[0];await ensureChain()}catch(e){say(e.message||'Wallet request cancelled',1);return}
  store.set('gl_wallet',{name,addr:LX.addr});bindProviderEvents();await refreshState();
}
function bindProviderEvents(){if(!LX.prov||LX.prov._glb||!LX.prov.on)return;LX.prov._glb=1;LX.prov.on('accountsChanged',a=>{LX.addr=a&&a[0]||null;LX.acct=null;LX.key=null;LX.ready=false;refreshState()});LX.prov.on('chainChanged',()=>renderAccount())}
async function refreshState(){
  LX.ready=false;LX.key=null;LX.locked=null;LX.acct=null;LX.data=null;
  if(!LX.addr){renderAccount();updateConnectBtn();refreshHolder();return}
  renderAccount('Checking your Lighter account');
  try{LX.acct=await findAccount();if(LX.acct!==null){await loadAccount();if(await restoreKey().catch(()=>false))LX.ready=true}say('')}catch(e){say('Could not reach Lighter right now ('+(e.message||e)+'). Reopen this panel to retry.',1)}
  renderAccount();updateConnectBtn();refreshHolder();if(RENDER[CUR]&&(CUR==='positions'||CUR==='portfolio'))RENDER[CUR]();
}
async function autoReconnect(){const w=store.get('gl_wallet',null);if(!w)return;
  if(isPrivy(w.name)){try{const P=await privy();const r=await P.restore(w.name.slice(6),w.addr);if(!r||LX.addr)return;LX.prov=r.provider;LX.wname=w.name;LX.addr=r.address;bindProviderEvents();await refreshState()}catch(e){}return}
  const p=pickProvider(w.name);if(!p)return;LX.prov=p;LX.wname=w.name;
  try{const acc=await rpc('eth_accounts');if(acc&&acc[0]&&acc[0].toLowerCase()===w.addr.toLowerCase()){LX.addr=acc[0];bindProviderEvents();await refreshState()}}catch(e){}}
function updateConnectBtn(){const b=$('#connectBtn');b.innerHTML=LX.addr?`<span class="dot ${LX.ready?'on':''}"></span>${short(LX.addr)}`:'Connect'}
function stepOf(){return !LX.addr?0:LX.acct===null?1:!LX.ready?2:3}
/* ====== $GAPL holder perks: a read-only balance check. Nothing to stake, approve or sign. ====== */
const HOLD={bal:null,tier:0,addr:null};
const tierName=t=>['','Holder','Core'][t]||'';
const isHolder=()=>HOLD.tier>0;
const ponsUrl=()=>CONFIG.pons+CONFIG.contract;
const fmtTok=n=>Math.floor(n).toLocaleString('en-US');
async function gaplBalance(addr){const data='0x70a08231'+padAddr(addr);let r;
  try{const j=await (await fetch(CONFIG.rpc,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_call',params:[{to:CONFIG.contract,data},'latest']})})).json();if(!j||j.error||!j.result)throw new Error('rpc');r=j.result}
  catch(e){if(!LX.prov)throw e;r=await ethCall(CONFIG.contract,data)}
  return Number(BigInt(r)/10n**12n)/1e6}
async function refreshHolder(){const a=LX.addr;HOLD.addr=a;
  if(!a||!CONFIG.contract){HOLD.bal=null;HOLD.tier=0;renderHolder();return}
  try{const b=await gaplBalance(a);if(HOLD.addr!==a)return;HOLD.bal=b;HOLD.tier=b>=CONFIG.holder.core?2:b>=CONFIG.holder.holder?1:0}catch(e){if(HOLD.addr!==a)return;HOLD.bal=null;HOLD.tier=0}
  renderHolder()}
function renderHolder(){const b=$('#holderBadge');if(b){b.hidden=!HOLD.tier;b.className='hbadge t'+HOLD.tier;b.innerHTML=HOLD.tier?`<svg width="14" height="14"><use href="#i-logo"/></svg><span>${tierName(HOLD.tier)}</span>`:''}
  const c=$('#holderCard');if(c)c.innerHTML=holderCardHTML()}
function holderCardHTML(){const H=CONFIG.holder;
  if(HOLD.tier)return `<div class="hcard on"><svg width="26" height="26"><use href="#i-logo"/></svg><div><b>$GAPL ${tierName(HOLD.tier)}</b><span class="mono">${fmtTok(HOLD.bal)} GAPL · perks unlocked</span></div><button class="btn ghost sm" data-perks>Perks</button></div>`;
  const msg=!LX.addr?`Hold ${fmtTok(H.holder)}+ $GAPL to unlock the 90-day pair check, share cards, early access to Calls and a holder badge. ${fmtTok(H.core)}+ adds Core Lab.`:HOLD.bal==null?'Could not read your $GAPL balance right now.':`This wallet holds ${fmtTok(HOLD.bal)} GAPL. ${fmtTok(H.holder)}+ unlocks holder perks.`;
  return `<div class="hcard"><svg width="26" height="26"><use href="#i-logo"/></svg><div><b>Holder perks</b><span>${esc(msg)}</span></div><button class="btn ghost sm" data-perks>See perks</button></div>`}
function openPerks(){const H=CONFIG.holder,t=HOLD.tier;
  const row=(ok,name,desc)=>`<div class="perk ${ok?'on':''}"><span class="pkx">${ok?'✓':'○'}</span><div><b>${name}</b><span>${desc}</span></div></div>`;
  openModal(`<h3 style="margin:0 0 4px">$GAPL holder perks</h3><p class="note" style="margin:0 0 14px">Read straight from your wallet with balanceOf on Robinhood Chain. Nothing to stake, nothing to approve, nothing to sign. Posting a call asks for one free signature.</p>
   <div class="acrow"><span class="note">${LX.addr?short(LX.addr):'No wallet connected'}</span><b class="mono">${HOLD.bal==null?'—':fmtTok(HOLD.bal)+' GAPL'}</b></div>
   <div class="tiers"><div class="${t===1?'on':''}"><b>Holder</b><span>${fmtTok(H.holder)}+ GAPL</span></div><div class="${t===2?'on':''}"><b>Core</b><span>${fmtTok(H.core)}+ GAPL · Core Lab</span></div></div>
   ${row(t>0,'Holder badge','Shown next to your wallet in the app.')}
   ${row(t>0,'90-day pair check','Three months of Lighter daily closes plus the pair’s max drawdown. Everyone else sees 30 days.')}
   ${row(t>0,'Share cards · early access','Turn any pair check into a ready-to-post image. New features like this open to holders first.')}
   ${row(t>0,'Calls · early access','Post pairs with your reasoning while posting is open to holders first. Holders post 2 a day, Core 5.')}
   ${row(t>=2,'Core Lab · Core only','180-day pair check, an exit simulator and a correlation map for any deck.')}
   <p class="note" style="margin:14px 0 0">Trading, Ideas and Markets stay free for everyone.</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${LX.addr?'<button class="btn ghost" id="pkRe">Check again</button>':'<button class="btn sig" id="pkConn">Connect wallet</button>'}<a class="btn ${t?'ghost':'sig'}" href="${ponsUrl()}" target="_blank" rel="noopener">Get $GAPL on Pons ↗</a></div>`);
  if($('#pkRe'))$('#pkRe').onclick=async()=>{$('#pkRe').textContent='Checking…';await refreshHolder();openPerks()};
  if($('#pkConn'))$('#pkConn').onclick=()=>{closeModal();openWay()}}
/* account card rendered into the Connect overlay and the home card */
function accountHTML(){const st=stepOf();
  const steps=`<div class="acsteps">${['Wallet','Fund','Enable','Trade'].map((n,i)=>`<span class="${i<st?'done':i===st?'cur':''}">${i<st?'✓ ':''}${n}</span>`).join('')}</div>`;
  const log=`<p class="aclog${LX.log[0]&&LX.log[0].bad?' bad':''}" id="acLog" aria-live="polite">${esc((LX.log[0]&&LX.log[0].t)||'')}</p>`;
  if(st===0)return `<h3>Start trading</h3><p class="sub">Your funds sit in your own Lighter account on Robinhood Chain.</p>${steps}
   <div class="wg"><button class="wbtn" data-w="metamask"><span class="wi" style="background:#f6851b">M</span>MetaMask</button><button class="wbtn" data-w="rabby"><span class="wi" style="background:#7d6bff">R</span>Rabby</button><button class="wbtn" data-w="coinbase"><span class="wi" style="background:#1652f0">C</span>Coinbase Wallet</button><button class="wbtn" data-w="robinhood"><span class="wi" style="background:#1e7a4c">H</span>Robinhood Wallet</button><button class="wbtn" data-w="bitget"><span class="wi" style="background:#1da2b4">B</span>Bitget Wallet</button><button class="wbtn" data-w="any"><span class="wi" style="background:#2a4741">+</span>Other wallet</button></div>
   <div class="or">no browser wallet?</div><div class="wg"><button class="wbtn" data-w="social"><span class="wi" style="background:#ff9a3c;color:#0a1211">@</span>Email or Google</button><button class="wbtn" data-w="wc"><span class="wi" style="background:#3b99fc">W</span>WalletConnect</button></div>${log}`;
  const head=`<div class="acwho"><span class="dot ${LX.ready?'on':''}"></span><b>${short(LX.addr)}</b><span class="note">${LX.acct!==null?'Lighter account #'+LX.acct:'No Lighter account yet'}</span><button class="lnk" data-act="disc" style="margin-left:auto;padding:4px 8px">Disconnect</button></div>${steps}`;
  if(st===1)return `<h3>Fund</h3>${head}<p class="sub">Deposit USDG from this wallet. Your first deposit opens your Lighter account. Minimum 1 USDG; each leg of a basket needs at least $10, so start with $25 or more.</p>
   ${LX.wname==='privy-social'?`<div class="acrow"><span class="note">Your wallet</span><button class="lnk mono" data-act="copyaddr" style="padding:2px 6px">${short(LX.addr)} · copy</button></div><p class="note" style="margin:0 0 8px">This wallet was made for you when you signed in. Send USDG and a little ETH for gas to this address on Robinhood Chain, then deposit.</p><div class="acrow"><span class="note">ETH for gas</span><b class="mono" id="acEth">…</b></div>`:''}
   <div class="acrow"><span class="note">USDG in wallet</span><b class="mono" id="acBal">…</b></div>
   <label class="aclbl">Amount, USDG<input class="num" id="acAmt" type="number" min="1" step="1" value="25" inputmode="decimal"></label>
   <button class="btn sig" data-act="deposit" style="width:100%;margin-top:10px">Deposit USDG</button><p class="note" style="margin:8px 0 0">Two wallet confirmations: allow USDG, then deposit. Gas is paid in ETH on Robinhood Chain.</p>${log}`;
  if(st===2&&LX.locked)return `<h3>Unlock</h3>${head}<p class="sub">Your trading key is locked with ${LX.locked==='passkey'?'a passkey':'a passphrase'}. Open it to trade during this visit.</p>
   ${LX.locked==='passkey'?'<button class="btn sig" data-act="unlockpk" style="width:100%;margin-top:6px">Unlock with passkey</button>':'<label class="aclbl">Passphrase<input class="num" id="acPass" type="password" autocomplete="current-password"></label><button class="btn sig" data-act="unlock" style="width:100%;margin-top:10px">Unlock</button>'}
   <button class="lnk" data-act="forget" style="margin:12px auto 0;display:block">Can’t open it? Forget this key and make a new one</button>${log}`;
  if(st===2)return `<h3>Enable</h3>${head}<p class="sub">One signature registers a trading key made in this browser. It can place and cancel orders and can never send your money to anyone else.</p>
   <div class="acrow"><span class="note">Collateral</span><b class="mono">${usd(LX.data&&LX.data.collateral)}</b></div>
   <button class="btn sig" data-act="enable" style="width:100%;margin-top:10px">Enable trading</button>
   <button class="btn ghost sm" data-act="fund" style="width:100%;margin-top:8px">Deposit more USDG</button>${log}`;
  const d=LX.data||{};return `<h3>Ready</h3>${head}<div class="acrow"><span class="note">Account value</span><b class="mono">${usd(d.total_asset_value||d.collateral)}</b></div><div class="acrow"><span class="note">Available</span><b class="mono">${usd(d.available_balance)}</b></div>
   <a class="btn sig" href="#build" style="width:100%;margin-top:10px">Build a basket →</a>
   <div class="wg" style="margin-top:8px"><button class="btn ghost sm" data-act="fund">Deposit</button><button class="btn ghost sm" data-act="wd">Withdraw</button></div>
   <div class="acrow" style="margin-top:10px"><span class="note">Trading key</span><b class="mono" style="font-size:11.5px">${protName((vaultRec()||{}).prot)}</b></div>
   <div class="wg"><button class="btn ghost sm" data-act="protect">${((vaultRec()||{}).prot||'device')==='device'?'Add a lock':'Change lock'}</button>${((vaultRec()||{}).prot||'device')!=='device'?'<button class="btn ghost sm" data-act="lock">Lock now</button>':''}</div>
   <button class="lnk" data-act="forget" style="margin:10px auto 0;display:block">Forget the trading key on this device</button>${log}`}
let FUNDMODE=false;
function renderAccount(msg){if(msg)say(msg);const html=FUNDMODE&&LX.acct!==null?fundMoreHTML():accountHTML();['#wayLogin','#loginCard'].forEach(s=>{const e=$(s);if(e){e.innerHTML=html;bindAccount(e)}});
  if(stepOf()===1||FUNDMODE)usdgBalance().then(b=>$$('#acBal').forEach(e=>e.textContent=b.toLocaleString('en-US',{maximumFractionDigits:2}))).catch(()=>{});
  if(stepOf()===1&&LX.wname==='privy-social')rpc('eth_getBalance',[LX.addr,'latest']).then(v=>$$('#acEth').forEach(e=>e.textContent=(Number(BigInt(v))/1e18).toLocaleString('en-US',{maximumFractionDigits:5}))).catch(()=>{});wayStep(stepOf())}
function fundMoreHTML(){return `<h3>Deposit USDG</h3><div class="acrow"><span class="note">USDG in wallet</span><b class="mono" id="acBal">…</b></div><label class="aclbl">Amount, USDG<input class="num" id="acAmt" type="number" min="1" step="1" value="25"></label><button class="btn sig" data-act="deposit" style="width:100%;margin-top:10px">Deposit USDG</button><button class="btn ghost sm" data-act="back" style="width:100%;margin-top:8px">Back</button><p class="aclog" id="acLog"></p>`}
function bindAccount(root){root.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>connect(b.dataset.w));
  root.querySelectorAll('[data-w="social"],[data-w="wc"]').forEach(b=>b.onpointerenter=b.onfocus=()=>privy().catch(()=>{}));
  root.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>act(b.dataset.act,root,b))}
async function act(a,root,btn){if(LX.busy&&a!=='back')return;
  if(a==='disc'){const n=LX.wname;store.set('gl_wallet',null);LX.addr=null;LX.prov=null;LX.wname='';if(isPrivy(n))privy().then(P=>P.disconnect(n.slice(6))).catch(()=>{});await refreshState();return}
  if(a==='copyaddr'){try{await navigator.clipboard.writeText(LX.addr);toast('Address copied')}catch(e){toast(LX.addr)}return}
  if(a==='protect'){openProtect();return}
  if(a==='lock'){vaultLock();renderAccount();updateConnectBtn();say('Locked. Unlock to trade again.');return}
  if(a==='forget'){vaultForget();await refreshState();say('Trading key removed from this device. Press Enable to make a new one.');return}
  if(a==='fund'){FUNDMODE=true;renderAccount();return}if(a==='back'){FUNDMODE=false;renderAccount();return}
  if(a==='wd'){openWithdraw();return}
  LX.busy=true;btn.disabled=true;
  try{
    if(a==='deposit'){const amt=+(root.querySelector('#acAmt').value||0);if(!(amt>=1))throw new Error('Minimum deposit is 1 USDG');const units=BigInt(Math.round(amt*1e6));
      const bal=await usdgBalance();if(bal<amt)throw new Error(`This wallet holds ${bal.toFixed(2)} USDG on Robinhood Chain`);const prevCol=LX.acct!==null?+(((await loadAccount().catch(()=>null))||{}).collateral||0):0;
      if(await usdgAllowance()<units){say('Confirm the USDG allowance in your wallet');const h=await walletTx(CONFIG.usdg,'0x095ea7b3'+padAddr(CONFIG.lighterContract)+pad32(units));say('Waiting for the allowance to confirm');await waitReceipt(h)}
      say('Confirm the deposit in your wallet');const h2=await walletTx(CONFIG.lighterContract,'0x8a857083'+padAddr(LX.addr)+pad32(CONFIG.usdgAsset)+pad32(0)+pad32(units));say('Deposit sent. Waiting for Robinhood Chain');await waitReceipt(h2);
      say('Deposit confirmed. Lighter usually credits it within a few minutes');FUNDMODE=false;
      for(let i=0;i<90;i++){const idx=await findAccount().catch(()=>null);if(idx!==null){LX.acct=idx;const d=await loadAccount().catch(()=>null);if(d&&+d.collateral>prevCol+1e-6)break}await sleep(5000)}
      if(LX.acct===null)throw new Error('Deposit confirmed on chain, but Lighter has not credited it yet. Reopen this panel in a few minutes.');
      LX.ready=await restoreKey().catch(()=>false);say('USDG is in your Lighter account')}
    if(a==='unlock'||a==='unlockpk'){const pass=a==='unlock'?(root.querySelector('#acPass')||{}).value||'':true;if(a==='unlock'&&!pass)throw new Error('Type your passphrase');say(a==='unlock'?'Opening the key':'Confirm with your passkey');await signer();
      if(!(await restoreKey(pass)))throw new Error('Could not open the key. Reopen this panel and try again.');LX.ready=true;await loadAccount();say('Unlocked. Trading is on for this visit')}
    if(a==='enable'){say('Loading the Lighter signer');await signer();if(!(await restoreKey().catch(()=>false))){if(LX.locked)throw new Error('Unlock the key first');await registerKey()}await approveIntegrator();LX.ready=true;await loadAccount();say('Trading is on')}
  }catch(e){say((e&&e.message)||String(e),1)}finally{LX.busy=false;btn.disabled=false;renderAccount();updateConnectBtn()}}
function wayStep(st){const w=$('#wayo');if(w)w.dataset.step=st}
/* trading */
function legPlan(meta,ref,side,notional){const sd=meta.size_decimals,pd=meta.price_decimals,S=10**sd;const lim=side==='l'?ref*(1+CONFIG.slippage):ref*(1-CONFIG.slippage);
  // Lighter checks its minimum order value at the order's own limit price, which for a short sits below the market. Size every leg so it clears that minimum.
  const want=Math.round(notional/ref*S);const need=Math.max(Math.ceil(+meta.min_base_amount*S),Math.ceil(+meta.min_quote_amount*1.004/Math.min(lim,ref)*S));
  return {base:Math.max(want,need),want,need,needUsd:need/S*ref,price:Math.round(lim*10**pd)}}
/* signed position size per market, from a loaded account */
function posMap(d){const m={};((d&&d.positions)||[]).forEach(p=>{const v=+p.position||0;if(v)m[p.symbol]=(p.sign===-1?-1:1)*v});return m}
/* reduce-only orders that take back exactly the size a leg added */
async function undoLegs(deltas){const mk=await marketMeta();const orders=[];
  for(const [s,dv] of Object.entries(deltas)){const meta=mk[s];if(!meta||!dv)continue;const tb=await topOfBook(meta.market_id);const long=dv>0;const ref=long?(tb.bid||+meta.last_trade_price):(tb.ask||+meta.last_trade_price);
    const lim=long?ref*(1-CONFIG.slippage*2):ref*(1+CONFIG.slippage*2);orders.push({s,mid:meta.market_id,base:Math.round(Math.abs(dv)*10**meta.size_decimals),price:Math.round(lim*10**meta.price_decimals),isAsk:long?1:0,reduce:true})}
  return orders.length?placeOrders(orders):[]}
/* leverage: one setting for the whole basket, capped by the leg with the lowest maximum on Lighter.
   Lighter keeps it per market as an initial margin fraction in 1/10,000 (500 = 5% = 20x) and uses it for new orders. */
const levMax=m=>Math.max(1,Math.floor(10000/(+m.min_initial_margin_fraction||10000)+1e-9));
const levImf=(m,lev)=>Math.max(+m.min_initial_margin_fraction||1,Math.min(10000,Math.ceil(10000/lev)));
async function basketLev(symbols){const mk=await marketMeta();let cap=Infinity,low=null;const per={};
  for(const s of symbols){const m=mk[s];if(!m)continue;per[s]={max:levMax(m),mmf:(+m.maintenance_margin_fraction||0)/10000};if(per[s].max<cap){cap=per[s].max;low=s}}
  return {cap:cap===Infinity?null:cap,low,per}}
async function setLeverage(legs,lev,onStep){const mk=await marketMeta();const pos={};((LX.data&&LX.data.positions)||[]).forEach(p=>pos[p.symbol]=p);const todo=[];
  for(const g of legs){const m=mk[g.s];if(!m)continue;const tgt=levImf(m,lev);const p=pos[g.s];const cur=p&&+p.initial_margin_fraction>0?Math.round(+p.initial_margin_fraction*100):+m.default_initial_margin_fraction;
    const open=p&&+p.position;const mode=open&&+p.margin_mode===1?1:0;if(cur!==tgt||(p?+p.margin_mode||0:0)!==mode)todo.push({s:g.s,mid:m.market_id,imf:tgt,mode})}
  let nonce=await nextNonce();if(!todo.length)return nonce;await sselect();
  for(const t of todo){onStep&&onStep(`Setting ${lev}x on ${t.s}`);try{const tx=await scall('_signUpdateLeverage',LX.acct,t.mid,t.imf,t.mode,nonce);await lsend(20,tx.txInfo);nonce++}
    catch(e){throw new Error(`Could not set ${lev}x on ${t.s} (${String(e.message||e).replace(/^Lighter: /,'')}). Nothing was opened.`)}}
  return nonce}
async function placeOrders(orders,nonce0){ // orders: [{s,mid,base,price,isAsk,reduce}]
  let nonce=nonce0!=null?nonce0:await nextNonce();await sselect();const I=CONFIG.integrator;const out=[];
  for(let i=0;i<orders.length;i++){const o=orders[i];try{const t=await scall('_signCreateOrder',LX.acct,o.mid,(Date.now()%1e9)*10+i,String(o.base),String(o.price),o.isAsk,1,0,o.reduce?1:0,'0',0,nonce,I.account||0,I.account?I.takerFee:0,I.account?I.makerFee:0);await lsend(14,t.txInfo);nonce++;out.push({s:o.s,ok:true})}
    catch(e){out.push({s:o.s,ok:false,err:e.message});nonce=await nextNonce().catch(()=>nonce)}}
  return out}
async function tradeOpen(legs,amount,onStep,lev){ // legs [{s,side,w}] w = share within its side, amount = total notional across both sides, lev = leverage for every leg
  if(!LX.ready)throw new Error(LX.locked?'Unlock your trading key first':'Connect and enable trading first');const mk=await marketMeta();await loadAccount();
  if(lev){lev=Math.max(1,Math.round(lev));const bl=await basketLev(legs.map(g=>g.s));if(bl.cap&&lev>bl.cap)throw new Error(`${bl.low} goes up to ${bl.cap}x on Lighter. Pick ${bl.cap}x or less.`)}
  const sides={l:legs.filter(x=>x.side==='l'),s:legs.filter(x=>x.side==='s')};const per=sides.s.length&&sides.l.length?amount/2:amount;
  const orders=[];let margin=0;
  for(const g of legs){const meta=mk[g.s];if(!meta)throw new Error(`${g.s} is not open for trading on Lighter right now`);const tb=await topOfBook(meta.market_id);const ref=g.side==='l'?(tb.ask||+meta.last_trade_price):(tb.bid||+meta.last_trade_price);if(!ref)throw new Error(`No price for ${g.s}`);
    const notional=per*g.w;const p=legPlan(meta,ref,g.side,notional);if(p.need>p.want*1.08){const minBasket=Math.ceil(p.needUsd/g.w*(sides.s.length&&sides.l.length?2:1)*1.02);throw new Error(`${g.s}: Lighter's smallest order here is about ${usd(p.needUsd)}. Raise the basket to at least ${usd(minBasket)}.`)}
    margin+=notional*(lev?levImf(meta,lev):(+meta.default_initial_margin_fraction||5000))/10000;orders.push({s:g.s,mid:meta.market_id,base:p.base,price:p.price,isAsk:g.side==='l'?0:1,reduce:false})}
  const avail=+(LX.data&&LX.data.available_balance)||0;if(margin>avail*1.02)throw new Error(`This basket needs about ${usd(margin)} of margin and ${usd(avail)} is available. Deposit more or lower the amount.`);
  const before=posMap(LX.data);const n0=lev?await setLeverage(legs,lev,onStep):null;
  onStep&&onStep(`Sending ${orders.length} orders to Lighter`);const res=await placeOrders(orders,n0);
  // a market order can be accepted and still not fill, so confirm every leg against the account before calling it a basket
  const moved=s=>{const g=legs.find(x=>x.s===s);const dv=(after[s]||0)-(before[s]||0);return g.side==='l'?dv>0:dv<0};let after=before;
  const sent=res.filter(r=>r.ok).map(r=>r.s);
  for(let i=0;i<5&&sent.length;i++){onStep&&onStep('Checking fills on Lighter');await sleep(1500);after=posMap(await loadAccount());if(sent.every(moved))break}
  const missing=legs.filter(g=>!sent.includes(g.s)||!moved(g.s)).map(g=>{const r=res.find(x=>x.s===g.s);return `${g.s}: ${r&&!r.ok?r.err:'did not fill at the limit price'}`});
  if(missing.length){const deltas={};legs.forEach(g=>{if(sent.includes(g.s)&&moved(g.s))deltas[g.s]=(after[g.s]||0)-(before[g.s]||0)});let note='';
    if(Object.keys(deltas).length){onStep&&onStep('Closing the legs that did fill');try{const u=await undoLegs(deltas);const fail=u.filter(x=>!x.ok);note=fail.length?` Close ${fail.map(x=>x.s).join(', ')} from Positions.`:` Gapline closed ${Object.keys(deltas).join(', ')} so you are not left on one side.`}catch(e){note=` Close ${Object.keys(deltas).join(', ')} from Positions (${e.message}).`}}
    await loadAccount().catch(()=>{});throw new Error(`Basket not opened. ${missing.join(' · ')}.${note}`)}
  store.set('gl_baskets_'+LX.acct,[{id:Date.now(),at:new Date().toISOString(),legs:legs.map(g=>({s:g.s,side:g.side,w:g.w})),amt:amount,lev:lev||null}].concat(store.get('gl_baskets_'+LX.acct,[])).slice(0,40));
  return res}
async function closeMarkets(symbols){const mk=await marketMeta();const d=await loadAccount();const orders=[];
  for(const p of (d.positions||[])){if(!symbols.includes(p.symbol)||!(+p.position))continue;const meta=mk[p.symbol];if(!meta)continue;const tb=await topOfBook(meta.market_id);const long=p.sign===1;const ref=long?(tb.bid||+meta.last_trade_price):(tb.ask||+meta.last_trade_price);
    const base=Math.round(Math.abs(+p.position)*10**meta.size_decimals);const lim=long?ref*(1-CONFIG.slippage*2):ref*(1+CONFIG.slippage*2);orders.push({s:p.symbol,mid:meta.market_id,base,price:Math.round(lim*10**meta.price_decimals),isAsk:long?1:0,reduce:true})}
  if(!orders.length)throw new Error('No open position in those markets');return placeOrders(orders)}
function openWithdraw(){const d=LX.data||{};openModal(`<h3 style="margin:0 0 6px">Withdraw USDG</h3><p class="note" style="color:var(--ink2);margin:0 0 12px">A secure withdrawal sends USDG back to ${short(LX.addr)} on Robinhood Chain. After Lighter's next batch on chain, usually within minutes, it either lands in your wallet on its own or shows here as ready to claim.</p>
  <div class="acrow"><span class="note">Available</span><b class="mono">${usd(d.available_balance)}</b></div><label class="aclbl">Amount, USDG<input class="num" id="wdAmt" type="number" min="1" step="0.01" value="${(Math.floor((+d.available_balance||0)*100)/100).toFixed(2)}"></label>
  <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sig" id="wdGo">Withdraw</button><button class="btn ghost" id="wdClaim">Claim to wallet</button></div><p class="aclog" id="wdLog"></p>`);
  const log=(t,b)=>{const e=$('#wdLog');e.textContent=t;e.className='aclog'+(b?' bad':'')};
  pendingBalance().then(v=>{if(v>0n)log(`Ready to claim: ${(Number(v)/1e6).toFixed(2)} USDG`)}).catch(()=>{});
  $('#wdGo').onclick=async()=>{const b=$('#wdGo');if(b.disabled)return;b.disabled=true;let done=false;try{const cur=await loadAccount().catch(()=>LX.data)||d;const avail=+cur.available_balance||0;const amt=Math.floor((+$('#wdAmt').value||0)*100)/100;if(!(amt>=1))throw new Error('Minimum is 1 USDG');if(amt>avail+1e-9)throw new Error(`More than your available balance (${usd(avail)})`);const n=await nextNonce();await sselect();const t=await scall('_signWithdraw',LX.acct,CONFIG.usdgAsset,0,String(Math.round(amt*1e6)),n);await lsend(13,t.txInfo);done=true;
    log(`Withdrawal of ${amt.toFixed(2)} USDG sent to Lighter. After Lighter's next batch, usually within minutes, it lands in your wallet or shows here as ready to claim. Reopen this panel to check.`);await sleep(1500);const nd=await loadAccount().catch(()=>null);if(nd){const row=document.querySelector('#mbox .acrow b');if(row)row.textContent=usd(nd.available_balance);$('#wdAmt').value=(Math.floor((+nd.available_balance||0)*100)/100).toFixed(2)}renderAccount()}catch(e){log(e.message,1)}finally{if(!done)b.disabled=false}};
  $('#wdClaim').onclick=async()=>{try{const v=await pendingBalance();if(v===0n)throw new Error('Nothing to claim yet');const h=await walletTx(CONFIG.lighterContract,'0x2f25807e'+padAddr(LX.addr)+pad32(CONFIG.usdgAsset)+pad32(v));log('Claim sent. Waiting for Robinhood Chain');await waitReceipt(h);log('Claimed to your wallet')}catch(e){log(e.message,1)}}}
/* live positions for Positions and Portfolio */
async function livePositionsHTML(){const d=await loadAccount();if(!d)return '<p class="note">Could not read your Lighter account.</p>';
  const pos=(d.positions||[]).filter(p=>+p.position);const up=pos.reduce((a,p)=>a+(+p.unrealized_pnl||0),0);
  const bs=store.get('gl_baskets_'+LX.acct,[]);const open=new Set(pos.map(p=>p.symbol));
  const rows=pos.map(p=>`<tr><td>${coin(p.symbol)} ${esc(p.symbol)}</td><td class="${p.sign===1?'pos':'dn'}">${p.sign===1?'Long':'Short'}</td><td>${esc(p.position)}</td><td>${esc(p.avg_entry_price)}</td><td>${usd(Math.abs(+p.position_value))}</td><td class="mono">${+p.initial_margin_fraction>0?Math.round(100/+p.initial_margin_fraction)+'x':'—'}</td><td>${+p.liquidation_price>0?esc(fp(+p.liquidation_price)):'—'}</td><td class="${+p.unrealized_pnl>=0?'pos':'neg'}">${usd(p.unrealized_pnl)}</td><td><button class="btn ghost sm" data-close="${esc(p.symbol)}">Close</button></td></tr>`).join('');
  const baskets=bs.filter(b=>b.legs.some(g=>open.has(g.s))).map(b=>{const pn=pos.filter(p=>b.legs.some(g=>g.s===p.symbol)).reduce((a,p)=>a+(+p.unrealized_pnl||0),0);return `<div class="panel"><div><div style="display:flex;gap:6px;flex-wrap:wrap">${chips(b.legs.filter(g=>g.side==='l').map(g=>g.s),'l')}${chips(b.legs.filter(g=>g.side==='s').map(g=>g.s),'s')}</div><small>Opened ${new Date(b.at).toLocaleString()} · ${usd(b.amt)}${b.lev?' · '+b.lev+'x':''}</small></div><div class="mono ${pn>=0?'pos':'neg'}" style="font-weight:700">${usd(pn)}</div><button class="btn ghost sm" data-closeb="${b.legs.map(g=>g.s).join(',')}">Close basket</button></div>`}).join('');
  return `<div class="st3" style="margin:0 0 12px"><div class="panel"><div class="lbl">Account value</div><b>${usd(d.total_asset_value||d.collateral)}</b><span class="note">Lighter #${LX.acct}</span></div><div class="panel"><div class="lbl">Available</div><b>${usd(d.available_balance)}</b><span class="note">free margin</span></div><div class="panel"><div class="lbl">Unrealized</div><b class="${up>=0?'pos':'neg'}">${usd(up)}</b><span class="note">${pos.length} open positions</span></div></div>
   ${baskets?`<div class="lbl" style="margin:6px 0 8px">Baskets</div><div class="trk" style="margin:0 0 14px">${baskets}</div>`:''}
   <div class="panel" style="padding:10px 14px"><div class="lbl" style="color:var(--ink)">Positions on Lighter</div>${pos.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Market</th><th>Side</th><th>Size</th><th>Entry</th><th>Value</th><th>Lev.</th><th>Liq. price</th><th>Unrealized</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="note">No open positions.</p>'}</div><p class="aclog" id="posLog"></p>`}
function bindLive(root){const log=(t,b)=>{const e=root.querySelector('#posLog');if(e){e.textContent=t;e.className='aclog'+(b?' bad':'')}};
  const run=async(syms)=>{try{log('Closing '+syms.join(', '));const r=await closeMarkets(syms);const bad=r.filter(x=>!x.ok);log(bad.length?bad.map(x=>x.s+': '+x.err).join(' · '):'Close orders sent',bad.length>0);setTimeout(()=>RENDER[CUR]&&RENDER[CUR](),2500)}catch(e){log(e.message,1)}};
  root.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>run([b.dataset.close]));root.querySelectorAll('[data-closeb]').forEach(b=>b.onclick=()=>run(b.dataset.closeb.split(',')))}
