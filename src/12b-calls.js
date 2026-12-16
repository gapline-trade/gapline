/* ====== CALLS: a pair posted with the reasoning behind it, tracked from the minute it goes up ======
   Early access: $GAPL holders post first, everyone can read. The author's wallet signs each call (a free
   message signature, no gas, no approval) and the server records Lighter's prices at that minute.
   Calls can be closed by their author. They are never edited or deleted. The server is worker.js. */
const CRULE=CONFIG.calls;
const CL={list:null,err:null,at:0,f:'all',sort:'new',follow:store.get('gl_follow',[]),busy:false};
/* Post-quantum seal: the server signs every call with ML-DSA-65 (FIPS 204). This page rebuilds the signed text and checks it
   against the published key, so a record that was changed after posting shows up as not matching. */
const PQ={key:null,keyAt:0,ok:{},busy:false};
const pqText=c=>'gapline-call-v1\n'+JSON.stringify([c.id,c.author,c.tier,c.long.join(','),c.short.join(','),c.why,JSON.stringify(c.entry),c.t,c.msg,c.sig,c.closed_t||0,c.exit?JSON.stringify(c.exit):'',c.close_sig||'']);
const pqId=c=>c.id+':'+(c.pq_sig||'').slice(-24);
async function pqLoadKey(){if(PQ.key&&Date.now()-PQ.keyAt<3e5)return PQ.key;try{const r=await fetch('/api/pq-key',{cache:'no-store'});if(!r.ok)return PQ.key;const j=await r.json();if(j&&j.publicKey){PQ.key=j;PQ.keyAt=Date.now()}}catch(e){}return PQ.key}
async function pqCheckAll(){if(PQ.busy||!CL.list||!window.GaplinePQ)return;const todo=CL.list.filter(c=>c.pq_sig&&PQ.ok[pqId(c)]===undefined);if(!todo.length)return;PQ.busy=true;
  try{const k=await pqLoadKey();if(!k)return;for(const c of todo){PQ.ok[pqId(c)]=GaplinePQ.verify(c.pq_sig,pqText(c),k.publicKey);pqPaint(c);await new Promise(r=>setTimeout(r,0))}}finally{PQ.busy=false}}
function pqBadge(c){const v=c.pq_sig?PQ.ok[pqId(c)]:null;const cls=!c.pq_sig?'wait':v===true?'ok':v===false?'bad':'wait';const t=!c.pq_sig?'PQ sealing…':v===true?'ML-DSA ✓':v===false?'Seal mismatch':'ML-DSA …';
  return `<button class="pqb ${cls}" data-pq="${esc(c.id)}" title="Post-quantum seal">${t}</button>`}
function pqPaint(c){document.querySelectorAll(`[data-pq="${c.id}"]`).forEach(b=>{b.outerHTML=pqBadge(c)});bindPQ(document)}
function bindPQ(root){root.querySelectorAll('[data-pq]').forEach(b=>b.onclick=()=>openPQ(b.dataset.pq))}
async function openPQ(id){const c=(CL.list||[]).find(x=>x.id===id);if(!c)return;const k=await pqLoadKey();const v=c.pq_sig?PQ.ok[pqId(c)]:null;
  const st=!c.pq_sig?'This call was just posted. Its seal is added within a minute.':v===true?'The seal matches this record. Checked in your browser just now.':v===false?'The seal does not match this record as shown. Treat it with care.':'Checking…';
  openModal(`<h3 style="margin:0 0 6px">Post-quantum seal</h3><p class="note" style="margin:0 0 12px;color:var(--ink2)">Gapline signs every call with ML-DSA-65, the lattice-based signature NIST standardised in FIPS 204 for the quantum era. The seal covers the author, both sides, the reasoning, the entry and exit prices, the times and the wallet signatures.</p>
   <div class="acrow"><span class="note">Status</span><b class="${v===true?'pos':v===false?'neg':''}">${v===true?'Verified':v===false?'Mismatch':'Pending'}</b></div><p class="note" style="margin:4px 0 10px">${st}</p>
   <div class="acrow"><span class="note">Algorithm</span><b class="mono">ML-DSA-65 · FIPS 204</b></div>
   <div class="acrow"><span class="note">Key fingerprint</span><b class="mono">${k?esc(k.fingerprint.slice(0,16)):'—'}</b></div>
   <div class="acrow"><span class="note">Seal size</span><b class="mono">${c.pq_sig?Math.floor(c.pq_sig.length*3/4).toLocaleString('en-US')+' bytes':'—'}</b></div>
   <div class="acrow"><span class="note">Author signature</span><b class="mono">${esc(short(c.sig))}</b></div>
   <p class="note" style="margin:12px 0 0">Public key: <a href="/api/pq-key" target="_blank" rel="noopener">gapline.trade/api/pq-key</a>. The check runs with @noble/post-quantum inside this page.</p>`)}
async function loadCalls(force){if(!force&&CL.list&&Date.now()-CL.at<15000)return;
  try{const r=await fetch('/api/calls',{cache:'no-store'});const j=await r.json().catch(()=>({}));
    if(!r.ok){CL.err=j.error||'down';CL.list=CL.list||[];return}CL.list=j.calls||[];CL.err=null;CL.at=Date.now()}
  catch(e){CL.err='down';CL.list=CL.list||[]}}
// result of a call: average long return minus average short return, entry to exit (or entry to now while open)
function callRes(c){const closed=!!c.closed_t;const side=arr=>{const r=arr.map(s=>{const a=c.entry&&c.entry[s],b=closed?(c.exit&&c.exit[s]):(M[s]&&M[s].p);return a>0&&b>0?b/a-1:null}).filter(v=>v!=null);return r.length?mean(r):null};
  const l=side(c.long),s=side(c.short);return l==null||s==null?null:l-s}
const ago=t=>{const s=Math.max(0,(Date.now()-t)/1000);return s<60?'just now':s<3600?Math.floor(s/60)+'m ago':s<86400?Math.floor(s/3600)+'h ago':Math.floor(s/86400)+'d ago'};
function callCard(c){const r=callRes(c);const a=c.author.toLowerCase();const mine=LX.addr&&a===LX.addr.toLowerCase();const fol=CL.follow.includes(a);
  return `<article class="ccard"><div class="chd"><span class="av" style="background:hsl(${hash(a)%360} 55% 45%)"></span><div class="who"><b class="mono">${short(c.author)}</b>${c.tier?`<span class="hbadge sm t${c.tier}">${tierName(c.tier)}</span>`:''}<small>${ago(c.t)}${c.closed_t?' · closed '+ago(c.closed_t):''}</small></div><div class="res"><small>${c.closed_t?'Final':'Since posted'}</small><b class="${r==null?'':r>=0?'pos':'neg'}">${r==null?'—':pc(r)}</b></div></div>
   <div class="row">${chips(c.long,'l')}${chips(c.short,'s')}</div><p class="why">${esc(c.why)}</p>
   <div class="cf"><span class="note mono">${c.closed_t?'Closed':'Open'} · entry ${c.long.concat(c.short).map(s=>`${esc(s)} ${c.entry&&c.entry[s]?fp(c.entry[s]):'—'}`).join(' · ')}</span>
   <div class="bt">${pqBadge(c)}${mine?'':`<button class="btn ghost sm" data-fol="${esc(a)}">${fol?'Following':'Follow'}</button>`}<button class="btn ghost sm" data-pair="${esc(c.id)}">Check pair</button>${mine&&!c.closed_t?`<button class="btn ghost sm" data-close="${esc(c.id)}">Close call</button>`:''}</div></div></article>`}
function callsLeft(){const box=$('#clLeft');if(!box)return;const per=CRULE.perDay;
  let msg,btn;
  if(!LX.addr){msg=`Connect a wallet to post a call. Early access: $GAPL holders (${fmtTok(CONFIG.holder.holder)}+ GAPL) post first. Everyone can read and follow.`;btn='<button class="btn sig" style="width:100%" id="clNew">✎ NEW CALL</button>'}
  else if(HOLD.tier<CRULE.minTier){msg=`Early access: posting is open to $GAPL holders first (${fmtTok(CONFIG.holder.holder)}+ GAPL). This wallet holds ${HOLD.bal==null?'—':fmtTok(HOLD.bal)} GAPL. Reading and following stay open to everyone.`;btn='<button class="btn sig" style="width:100%" id="clNew">See holder perks</button>'}
  else{msg=`As a $GAPL ${tierName(HOLD.tier)} you can post ${per[HOLD.tier]} calls a day. Your wallet signs each one, free and with no gas.`;btn='<button class="btn sig" style="width:100%" id="clNew">✎ NEW CALL</button>'}
  box.innerHTML=`<p class="note" style="margin:0 0 10px;color:var(--ink2)">${msg}</p>${btn}`;
  $('#clNew').onclick=()=>{if(!LX.addr)return openWay();if(HOLD.tier<CRULE.minTier)return openPerks();openCallComposer()}}
function topCallers(){const since=Date.now()-30*864e5,by={};(CL.list||[]).filter(c=>c.t>=since).forEach(c=>{const r=callRes(c);if(r==null)return;const a=c.author.toLowerCase();const o=by[a]||(by[a]={a,tier:c.tier,n:0,s:0});o.n++;o.s+=r;o.tier=Math.max(o.tier||0,c.tier||0)});
  return Object.values(by).map(o=>({...o,avg:o.s/o.n})).sort((x,y)=>y.avg-x.avg).slice(0,5)}
RENDER.calls=async()=>{callsLeft();
  const list=$('#clList'),side=$('#clTop');
  const draw=()=>{if(CUR!=='calls')return;
    $$('#clF button').forEach(b=>b.classList.toggle('on',b.dataset.f===CL.f));$$('#clS button').forEach(b=>b.classList.toggle('on',b.dataset.s===CL.sort));
    if(CL.list==null){list.innerHTML='<div class="panel empty"><b>Loading calls…</b></div>';return}
    if(CL.err==='calls_off'){list.innerHTML=`<div class="panel empty"><b>Calls are switching on</b>Posting opens to $GAPL holders first. A call is a pair posted with the reasoning behind it, tracked from the minute it is published until it closes, with the full record public.<br><br><a class="btn ghost sm" href="#ideas">SEE TODAY'S IDEAS</a></div>`;side.innerHTML='';return}
    if(CL.err){list.innerHTML=`<div class="panel empty"><b>Calls aren’t reachable right now</b>Try again in a moment.<br><br><button class="btn ghost sm" id="clRetry">Retry</button></div>`;$('#clRetry').onclick=async()=>{await loadCalls(true);draw()};return}
    let xs=CL.list.slice();if(CL.f==='open')xs=xs.filter(c=>!c.closed_t);if(CL.f==='following')xs=xs.filter(c=>CL.follow.includes(c.author.toLowerCase()));
    if(CL.sort==='top')xs.sort((a,b)=>(callRes(b)??-9)-(callRes(a)??-9));
    list.innerHTML=xs.length?xs.map(callCard).join(''):`<div class="panel empty"><b>${CL.f==='following'?'Nobody followed yet':CL.f==='open'?'No open calls':'No calls yet'}</b>${CL.f==='following'?'Follow an author and their calls collect here. Follows are kept in this browser.':'A call is a pair posted with the reasoning behind it. Its result is tracked from the minute it is published until it closes, and the full record stays public.'}<br><br><a class="btn ghost sm" href="#ideas">SEE TODAY'S IDEAS</a></div>`;
    const tc=topCallers();side.innerHTML=`<div class="lbl" style="color:var(--ink)">Top callers, 30 days</div>${tc.length?tc.map((o,i)=>`<div class="tcr"><span class="mono">${i+1}</span><span class="av" style="background:hsl(${hash(o.a)%360} 55% 45%)"></span><b class="mono">${short(o.a)}</b>${o.tier?`<span class="hbadge sm t${o.tier}">${tierName(o.tier)}</span>`:''}<span class="note">${o.n} call${o.n>1?'s':''}</span><b class="${o.avg>=0?'pos':'neg'}">${pc(o.avg)}</b></div>`).join(''):'<p class="note" style="color:var(--ink2)">No calls in the last 30 days yet.</p>'}<p class="note">Average result per call. Early exits still count toward the record.</p>`;
    list.querySelectorAll('[data-fol]').forEach(b=>b.onclick=()=>{const a=b.dataset.fol;CL.follow=CL.follow.includes(a)?CL.follow.filter(x=>x!==a):CL.follow.concat(a);store.set('gl_follow',CL.follow);draw()});
    list.querySelectorAll('[data-pair]').forEach(b=>b.onclick=()=>{const c=CL.list.find(x=>x.id===b.dataset.pair);const L=c.long.filter(s=>M[s]),S=c.short.filter(s=>M[s]);if(!L.length||!S.length)return toast('That pair is not on the board right now');setBasket(L,S);openMatch()});
    list.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeCall(b.dataset.close));bindPQ(list);pqCheckAll()};
  draw();await loadCalls();draw();
  // a call posted moments ago gets its seal right after; fetch once or twice more to show it
  for(let i=0;i<2&&CUR==='calls'&&(CL.list||[]).some(c=>!c.pq_sig);i++){await sleep(4000);if(CUR!=='calls')break;await loadCalls(true);draw()}};
$('#clF').onclick=e=>{const b=e.target.closest('button');if(!b)return;CL.f=b.dataset.f;RENDER.calls()};
$('#clS').onclick=e=>{const b=e.target.closest('button');if(!b)return;CL.sort=b.dataset.s;RENDER.calls()};
async function postSigned(path,msg){const sig=await personalSign(msg);const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({msg,sig})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||'The server said no');return j}
function openCallComposer(L,S){
  if(!LX.addr){closeModal();openWay();return}
  if(HOLD.tier<CRULE.minTier){openModal(`<h3 style="margin:0 0 6px">Post a call</h3><p class="note">${GATE('Posting calls during early access')}</p>`);return}
  L=L&&L.length?L:B.L;S=S&&S.length?S:B.S;
  if(!L.length||!S.length){closeModal();toast('Pick one market for each side first');go('build');return}
  openModal(`<h3 style="margin:0 0 4px">Post a call</h3><p class="note" style="margin:0 0 12px">Your wallet signs the call: free, no gas, no approval. Gapline records Lighter’s prices at that minute and tracks the pair from there. A call can be closed, never edited or deleted.</p>
   <div class="vd">${chips(L,'l')}<span class="note">vs</span>${chips(S,'s')}</div>
   <label class="lbl" style="display:block;margin:16px 0 6px">Why this pair</label><textarea id="cwWhy" class="cw" maxlength="${CRULE.why}" rows="4" placeholder="What makes the long side stronger than the short side?"></textarea>
   <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px"><span class="note" id="cwMsg"></span><span class="note mono" id="cwCnt">0 / ${CRULE.why}</span></div>
   <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sig" id="cwGo">Sign and post</button><button class="btn ghost" id="cwX">Cancel</button></div>`);
  const ta=$('#cwWhy');ta.oninput=()=>{$('#cwCnt').textContent=ta.value.length+' / '+CRULE.why};$('#cwX').onclick=closeModal;ta.focus();
  $('#cwGo').onclick=async()=>{const why=ta.value.replace(/\s+/g,' ').trim();const m=$('#cwMsg');if(why.length<12){m.textContent='Write at least one sentence.';return}
    const btn=$('#cwGo');btn.disabled=true;btn.textContent='Check your wallet…';m.textContent='';
    const msg=`Gapline call\nLong: ${L.join(',')}\nShort: ${S.join(',')}\nWhy: ${why}\nWallet: ${LX.addr.toLowerCase()}\nTime: ${Date.now()}`;
    try{await postSigned('/api/calls',msg);closeModal();toast('Call posted. It is tracked from now.');CL.f='all';CL.sort='new';await loadCalls(true);if(CUR==='calls')RENDER.calls();else go('calls')}
    catch(e){btn.disabled=false;btn.textContent='Sign and post';m.textContent=/reject|denied|cancel/i.test(e.message||'')?'Signature cancelled.':e.message}}}
async function closeCall(id){const c=(CL.list||[]).find(x=>x.id===id);if(!c||!LX.addr)return;
  openModal(`<h3 style="margin:0 0 6px">Close this call?</h3><p class="note">Gapline records Lighter’s prices now as the exit. The call and its final result stay public. This can’t be undone.</p><div class="vd" style="margin-top:10px">${chips(c.long,'l')}<span class="note">vs</span>${chips(c.short,'s')}</div><div style="display:flex;gap:8px;margin-top:14px"><button class="btn sig" id="ccGo">Sign and close</button><button class="btn ghost" id="ccX">Keep it open</button></div><div class="note" id="ccMsg" style="margin-top:8px"></div>`);
  $('#ccX').onclick=closeModal;
  $('#ccGo').onclick=async()=>{const b=$('#ccGo');b.disabled=true;b.textContent='Check your wallet…';
    try{await postSigned('/api/calls/close',`Gapline close\nCall: ${id}\nWallet: ${LX.addr.toLowerCase()}\nTime: ${Date.now()}`);closeModal();toast('Call closed. The record stays public.');await loadCalls(true);RENDER.calls()}
    catch(e){b.disabled=false;b.textContent='Sign and close';$('#ccMsg').textContent=/reject|denied|cancel/i.test(e.message||'')?'Signature cancelled.':e.message}}}
