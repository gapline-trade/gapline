
/* ====== BUILD ====== */
const B={deck:'Top',idx:{},page:0,L:[],S:[],hist:[],secTf:7,secMode:'price',spk:'move'};
function deckList(d){if(d==='Top')return byVol().slice(0,12);return LIST.filter(o=>o.sec===d).sort((a,b)=>b.v-a.v)}
function setBasket(L,S){B.L=[...new Set(L)];B.S=[...new Set(S)].filter(s=>!B.L.includes(s));B.hist=[];renderTray();ridge()}
function deckTabs(){$('#deckTabs').innerHTML=['Top',...SECS].map(d=>`<button data-d="${d}" class="${d===B.deck?'on':''}">${SECN[d]||d}</button>`).join('');}
$('#deckTabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;B.deck=b.dataset.d;B.page=0;deckTabs();renderDeck();b.scrollIntoView({inline:'center',block:'nearest'})};
function rankOf(o,list){const s=[...list].sort((a,b)=>ret(b,7)-ret(a,7));return s.indexOf(o)}
const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');
function cardHTML(o,list,i){
  const r=rankOf(o,list),n=list.length;const st=r<n/3?['RUNS','pos']:r>=n*2/3?['LAGS','dn']:['HOLDS','mut'];
  const ref=o.s==='BTC'?M.ETH:M.BTC;const n30=Math.min(31,o.c.length,ref.c.length);
  const ratio=o.c.slice(-n30).map((v,k)=>v/ref.c.slice(-n30)[k]);const z=(last(ratio)-mean(ratio))/(sd(ratio)||1);
  const cr=corr(rets(o,30),rets(ref,30)),vol=sd(rets(o,30))*Math.sqrt(365),vb=sd(rets(ref,30))*Math.sqrt(365),bt=beta(rets(o,30),rets(ref,30));
  const rv=z<-1?'Cheap':z>1?'Rich':'Fair';
  const pages=`<div class="pg"><button data-pg="-1" aria-label="Previous page">‹</button>${[0,1].map(k=>`<span class="${k===B.page?'on':''}"></span>`).join('')}<button data-pg="1" aria-label="Next page">›</button></div>`;
  const head=`<div class="ch"><span class="lbl">${esc(B.deck==='Top'?'Top':SECN[o.sec])}</span><span><button class="cb" data-chart="${esc(o.s)}">⌁ CHART</button><span class="mono note">${String(i+1).padStart(2,'0')} / ${n}</span></span></div>
   <div class="cn"><div><div class="sym">${coin(o.s,1)}<b>${esc(o.s)}</b></div><div class="px">${fp(o.p)} ${pcl(o.c24/100,2)}</div></div><div class="st"><b class="${st[1]}">${st[0]}</b><small>${ord(r+1)} of ${n} in ${esc(B.deck==='Top'?'Top':SECN[o.sec])}</small></div></div>`;
  if(B.page===1){return pages+head+`<div class="lbl" style="margin-top:6px">${o.c.length-1} days against ${ref.s}</div><div class="p2"><svg class="cv" data-big="${esc(o.s)}"></svg></div><div class="note">Ember: ${esc(o.s)}. Cyan: ${ref.s}. Both start at the same point.</div>`}
  return pages+head+`<div class="lbl">7 days</div><div class="spk"><svg class="cv" data-spk="${esc(o.s)}"></svg></div>
   <div class="kg"><div><small>7 days</small><b class="${ret(o,7)>=0?'pos':'neg'}">${pc(ret(o,7))}</b><i>30d ${pc(ret(o,30),0)}</i></div><div><small>Volume</small><b>${fu(o.v)}</b><i>24h</i></div><div><small>Funding</small><b class="${o.f<0?'dn':''}">${o.f>0?'+':''}${o.f.toFixed(1)}%</b><i>a year</i></div><div><small>Open int.</small><b>${fu(o.oi)}</b><i>${(o.oi/(o.v||1)).toFixed(1)}x vol</i></div></div>
   <div class="ab"><div class="r1"><span>Against ${coin(ref.s)} ${ref.s}</span><span>30 days</span></div><div class="rv"><span>Relative value</span><span>${rv} ${z>=0?'+':'−'}${Math.abs(z).toFixed(1)}σ</span></div><div class="meter"><i style="left:${clamp(50+z*16,3,97)}%"></i></div><div><span>Cheap</span><span>Fair</span><span>Rich</span></div>
   <div class="g3"><div><small>Correlation</small><b>${cr.toFixed(2)}</b></div><div><small>Volatility</small><b>${Math.round(vol*100)}% <span class="note">${(vol/(vb||1)).toFixed(1)}x</span></b></div><div><small>Beta</small><b>${bt.toFixed(2)}</b></div></div></div>`;
}
function renderDeck(){
  const list=deckList(B.deck);if(!list.length){$('#deck').innerHTML='';return}
  let i=B.idx[B.deck]||0;if(i>=list.length)i=0;B.idx[B.deck]=i;
  const o=list[i],nx=list[(i+1)%list.length];
  $('#deck').innerHTML=`<div class="cardx back">${cardHTML(nx,list,(i+1)%list.length)}</div><div class="cardx front" id="front" tabindex="0" aria-label="${esc(o.s)} card"><span class="hint l">LONG</span><span class="hint s">SHORT</span>${cardHTML(o,list,i)}</div>`;
  $$('#deck [data-spk]').forEach(s=>{const m=M[s.dataset.spk];const a=m.c.slice(-8);spark(s,a,last(a)>=a[0]?'#ff9a3c':'#4fd1ff',true)});
  $$('#deck [data-big]').forEach(s=>bigChart(s,[M[s.dataset.big],M[s.dataset.big].s==='BTC'?M.ETH:M.BTC]));
  bindCard($('#front'),o);
}
function bigChart(svg,objs,extra){const draw=()=>{const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const n=Math.min(...objs.map(o=>o.c.length));const ser=objs.map(o=>{const c=o.c.slice(-n);return c.map(v=>v/c[0])});if(extra)ser.push(...extra);const all=ser.flat();const lo=Math.min(...all),hi=Math.max(...all);const X=i=>i/(n-1)*W,Y=v=>10+(hi-v)/(hi-lo||1)*(H-28);
  const cols=['#ff9a3c','#4fd1ff','rgba(255,255,255,.5)'];const one=Y(1);
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=`<line x1="0" x2="${W}" y1="${one}" y2="${one}" stroke="rgba(200,255,230,.12)" stroke-dasharray="3 4"/>`+ser.map((a,k)=>`<path d="${a.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('')}" fill="none" stroke="${cols[k]}" stroke-width="${k?1.5:2.2}" style="${k?'':'filter:drop-shadow(0 0 6px #ff9a3c)'}"/>`).join('')+`<text x="2" y="${H-4}" fill="#8ea59b" font-size="10" font-family="Azeret Mono,monospace">${fmtDay(dayAt(0,n))}</text><text x="${W-2}" y="${H-4}" fill="#8ea59b" font-size="10" text-anchor="end" font-family="Azeret Mono,monospace">${fmtDay(dayAt(n-1,n))}</text>`};draw();const ro=new ResizeObserver(draw);ro.observe(svg)}
function bindCard(el,o){
  let sx=0,sy=0,dx=0,dy=0,drag=false,moved=false;
  el.addEventListener('click',e=>{const pg=e.target.closest('[data-pg]');if(pg){e.stopPropagation();B.page=(B.page+1)%2;renderDeck();return}const ch=e.target.closest('[data-chart]');if(ch){e.stopPropagation();openChart([ch.dataset.chart],[]);return}});
  el.onpointerdown=e=>{if(e.target.closest('button'))return;drag=true;moved=false;sx=e.clientX;sy=e.clientY;dx=dy=0;el.setPointerCapture(e.pointerId);el.style.transition='none';el.style.cursor='grabbing'};
  el.onpointermove=e=>{if(!drag)return;dx=e.clientX-sx;dy=e.clientY-sy;if(Math.abs(dx)>4)moved=true;el.style.transform=`translate(${dx}px,${dy*.25}px) rotate(${dx/18}deg)`;el.querySelector('.hint.l').style.opacity=clamp(dx/110,0,1);el.querySelector('.hint.s').style.opacity=clamp(-dx/110,0,1)};
  el.onpointerup=e=>{if(!drag)return;drag=false;el.style.cursor='';el.style.transition='';
    if(dx>110)choose('l');else if(dx<-110)choose('s');else{el.style.transform='';el.querySelectorAll('.hint').forEach(h=>h.style.opacity=0);
      if(!moved){const r=el.getBoundingClientRect();if(e.clientX>r.left+r.width*.7&&!e.target.closest('button')){B.page=(B.page+1)%2;renderDeck()}}}};
}
function choose(side){const list=deckList(B.deck);const i=B.idx[B.deck]||0;const o=list[i];const el=$('#front');
  if(side==='k'){if(el){el.classList.add('fly');el.style.transform='translateY(-40px) scale(.9)';el.style.opacity=0}}
  else if(el){el.classList.add('fly');el.style.transform=`translate(${side==='l'?140:-140}%,-12%) rotate(${side==='l'?20:-20}deg)`;el.style.opacity=0;el.querySelector('.hint.'+side).style.opacity=1}
  B.hist.push({deck:B.deck,i,side,s:o.s});
  if(side==='l'){B.S=B.S.filter(s=>s!==o.s);if(!B.L.includes(o.s))B.L.push(o.s)}
  if(side==='s'){B.L=B.L.filter(s=>s!==o.s);if(!B.S.includes(o.s))B.S.push(o.s)}
  setTimeout(()=>{B.idx[B.deck]=(i+1)%list.length;B.page=0;renderDeck();renderTray();ridge();if(side!=='k'&&B.L.length&&B.S.length&&B.hist.filter(h=>h.side!=='k').length===2)openMatch()},RM?0:330)}
function undo(){const h=B.hist.pop();if(!h){toast('Nothing to undo');return}B.deck=h.deck;B.idx[h.deck]=h.i;if(h.side==='l')B.L=B.L.filter(s=>s!==h.s);if(h.side==='s')B.S=B.S.filter(s=>s!==h.s);deckTabs();renderDeck();renderTray();ridge()}
$('#aLong').onclick=()=>choose('l');$('#aShort').onclick=()=>choose('s');$('#aSkip').onclick=()=>choose('k');$('#aUndo').onclick=undo;
function renderTray(){const t=$('#tray');if(!t)return;
  if(!B.L.length&&!B.S.length){t.innerHTML='<div class="e">Pick a market</div>';return}
  const side=(arr,k)=>arr.map(s=>`<span class="chip ${k}">${coin(s)}${esc(s)}<button data-rm="${esc(s)}" aria-label="Remove ${esc(s)}">✕</button></span>`).join('')||`<span class="note">${k==='l'?'swipe right to add':'swipe left to add'}</span>`;
  t.innerHTML=`<div class="sd"><small class="pos">LONG</small>${side(B.L,'l')}</div><div class="sd"><small class="dn">SHORT</small>${side(B.S,'s')}</div><button class="btn ${B.L.length&&B.S.length?'sig':'ghost'}" id="trGo" ${B.L.length?'':'disabled'}>${B.L.length&&B.S.length?'See the match →':'Pick the other side'}</button>`;
  t.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const s=b.dataset.rm;B.L=B.L.filter(x=>x!==s);B.S=B.S.filter(x=>x!==s);renderTray();ridge()});
  $('#trGo').onclick=()=>{if(B.L.length&&B.S.length)openMatch()};
}
function ridge(){ // the ridge leans on the picked pair: the long side's lead lifts the ember peak
  let gap=.08;if(B.L.length&&B.S.length)gap=sideRet(B.L,7)-sideRet(B.S,7);else if(B.L.length)gap=sideRet(B.L,7);else if(B.S.length)gap=-sideRet(B.S,7);
  const pk=clamp(560-gap*900,330,800),lm=clamp(900+gap*120,860,960);
  const pts=[[-40,1000],[230,lm],[437,888],[770,pk],[1040,1000]];
  $('#rgPoly').setAttribute('points',pts.map(p=>p.join(',')).join(' '));
  const l=pts.slice(0,3).map(p=>p.join(',')).join(' '),r=pts.slice(2).map(p=>p.join(',')).join(' ');
  ['#rgL','#rgL1'].forEach(s=>$(s).setAttribute('points',l));['#rgR','#rgR1'].forEach(s=>$(s).setAttribute('points',r));
  const sp=$('#spark');sp.style.left='43.7%';sp.style.top='88.8%';
}
/* sectors */
function renderSectors(){
  const d=B.secTf,fund=B.secMode==='fund';
  const rows=SECS.map(sec=>{const xs=LIST.filter(o=>o.sec===sec&&o.c.length>d);if(xs.length<2)return null;
    const avg=mean(xs.map(o=>ret(o,d))),f=mean(xs.map(o=>o.f)),oi=xs.reduce((a,o)=>a+o.oi,0);
    let L,S,gap;if(fund){const s=[...xs].sort((a,b)=>a.f-b.f);L=s[0];S=last(s);gap=(S.f-L.f)/200}else{const s=[...xs].sort((a,b)=>ret(b,d)-ret(a,d));L=s[0];S=last(s);gap=ret(L,d)-ret(S,d)}
    return {sec,avg,f,oi,L,S,gap}}).filter(Boolean).sort((a,b)=>fund?b.gap-a.gap:b.avg-a.avg);
  const mx=Math.max(...rows.map(r=>Math.abs(fund?r.f:r.avg)))||1;
  $('#secNote').innerHTML=fund?'Sectors sorted by the <b>funding</b> a pair inside them could collect.':'Sectors sorted by the <b>price</b> move across their markets.';
  $('#secList').innerHTML=rows.map((r,k)=>{const v=fund?r.f:r.avg;const w=Math.abs(v)/mx*50;return `<div class="sx"><div class="t"><b>${SECN[r.sec]}</b><span class="mono ${v>=0?'pos':'neg'}">${fund?v.toFixed(0)+'%':pc(v)}</span><span class="br"><i style="left:${v>=0?50:50-w}%;width:${w}%;background:${v>=0?'var(--up)':'var(--down)'}"></i></span></div>
   <div class="m"><span class="pr" data-k="${k}">${coin(r.L.s)}${esc(r.L.s)}<span class="vs">VS</span>${coin(r.S.s)}${esc(r.S.s)} <span class="pos">${fund?'+'+(r.gap*100).toFixed(1)+'%/yr':pc(r.gap)}</span></span></div>
   <div class="a"><span class="mono note" style="margin-right:auto">OI ${fu(r.oi)}</span>${!fund&&r.gap>=.4?'<span class="str-tag">STRETCHED</span>':''}<button class="mini-b" data-ch="${k}">${fund?'CARRY':'CHASE'}</button></div></div>`}).join('');
  $$('#secList [data-ch]').forEach(b=>b.onclick=()=>{const r=rows[+b.dataset.ch];setBasket([r.L.s],[r.S.s]);openMatch()});
  $$('#secList .pr').forEach(b=>b.onclick=()=>{const r=rows[+b.dataset.k];openChart([r.L.s],[r.S.s])});
  $('#secFoot').textContent=fund?'Each line pairs the sector\'s lowest funding (long) with its highest (short): the short side collects. Carry loads that pair.':`Each line is the sector's leader against its laggard over ${d===7?'7 days':'30 days'}. Chase puts the leader on the long side and the laggard on the short side. It opens a trade, it doesn't predict one: gaps can shut as quickly as they opened.`;
}
$('#secTf').onclick=e=>{const b=e.target.closest('button');if(!b)return;B.secTf=+b.dataset.d;$$('#secTf button').forEach(x=>x.classList.toggle('on',x===b));renderSectors()};
$('#secMode').onclick=e=>{const b=e.target.closest('button');if(!b)return;B.secMode=b.dataset.v;$$('#secMode button').forEach(x=>x.classList.toggle('on',x===b));renderSectors()};
/* spikes */
function spikes(){
  const mv=LIST.filter(o=>o.c.length>20&&sd(rets(o,30))>.003).map(o=>({o,z:(o.c24/100)/(sd(rets(o,30))||1)})).filter(x=>Math.abs(x.z)>=2).sort((a,b)=>Math.abs(b.z)-Math.abs(a.z));
  const fd=LIST.filter(o=>Math.abs(o.f-10.5)>=25).map(o=>({o,z:o.f})).sort((a,b)=>Math.abs(b.z)-Math.abs(a.z));
  const lr=LIST.map(o=>Math.log((o.oi||1)/(o.v||1)));const m=mean(lr),s=sd(lr);
  const oi=LIST.map((o,i)=>({o,z:(lr[i]-m)/(s||1)})).filter(x=>x.z>=1.5).sort((a,b)=>b.z-a.z);
  return {move:mv,fund:fd,oi};
}
function renderSpikes(){const S=spikes();
  $('#spkMode').innerHTML=[['move','24H MOVE'],['fund','FUNDING'],['oi','OPEN INT.']].map(([k,t])=>`<button data-v="${k}" class="${B.spk===k?'on':''}">${t} ${S[k].length}</button>`).join('');
  const rows=S[B.spk].slice(0,9);
  $('#spkList').innerHTML=rows.length?rows.map((x,i)=>{const o=x.o;let a,z;
    if(B.spk==='move'){a=`24h ${pc(o.c24/100)} · ${fu(o.v)}`;z=`<span class="${x.z>0?'pos':'dn'}">${x.z>0?'+':'−'}${Math.abs(x.z).toFixed(1)}σ</span>`}
    else if(B.spk==='fund'){a=o.f<0?'Shorts pay longs':'Longs pay shorts';z=`<span class="${o.f<0?'dn':'pos'}">${o.f.toFixed(0)}%</span><small>a year</small>`}
    else{a=`OI ${(o.oi/(o.v||1)).toFixed(1)}x a day's volume`;z=`<span class="pos">${fu(o.oi)}</span><small>open</small>`}
    return `<div class="sp-row" data-s="${esc(o.s)}" style="animation-delay:${i*.05}s">${coin(o.s)}<div class="t"><b>${esc(o.s)}</b><small>${a}</small></div><div class="z">${z}</div></div>`}).join(''):'<p class="note">Nothing unusual right now.</p>';
  $$('#spkList .sp-row').forEach(r=>r.onclick=()=>jumpTo(r.dataset.s));
}
$('#spkMode').onclick=e=>{const b=e.target.closest('button');if(!b)return;B.spk=b.dataset.v;renderSpikes()};
function jumpTo(s){const o=M[s];if(!o)return;B.deck=o.sec;B.idx[o.sec]=deckList(o.sec).indexOf(o);B.page=0;if(CUR!=='build')go('build');deckTabs();renderDeck();closeModal()}
RENDER.build=()=>{deckTabs();renderDeck();renderSectors();renderSpikes();renderTray();ridge()};
document.addEventListener('keydown',e=>{if(CUR!=='build'||$('#mdl').classList.contains('on')||$('#tour').classList.contains('on')||/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  if(e.key==='ArrowRight'){e.preventDefault();choose('l')}else if(e.key==='ArrowLeft'){e.preventDefault();choose('s')}else if(e.key===' '){e.preventDefault();choose('k')}else if(e.key==='Backspace'){e.preventDefault();undo()}else if(e.key==='ArrowDown'){e.preventDefault();B.page=(B.page+1)%2;renderDeck()}});

/* ====== modals: match, terminal, chart, search ====== */
function openModal(html){$('#mbox').innerHTML='<button class="x" id="mX" aria-label="Close">✕</button>'+html;$('#mdl').classList.add('on');$('#mX').onclick=closeModal}
function closeModal(){$('#mdl').classList.remove('on')}
$('#mdl').onclick=e=>{if(e.target.id==='mdl')closeModal()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeModal();closeWay()}});
function openChart(L,S){const objs=L.concat(S).map(s=>M[s]);const p=S.length?pairSeries(L,S,62):null;
  openModal(`<div class="vd">${chips(L,'l')}${S.length?'<span class="note">against</span>'+chips(S,'s'):''}</div><div class="note">${S.length?'Ember: the pair, long minus short. Cyan: the short side. White: the long side alone.':'Ember: '+esc(L[0])+'. Cyan: BTC.'}</div><div class="mch" style="height:300px"><svg class="cv" id="chSvg"></svg></div><div style="display:flex;gap:8px;margin-top:14px"><button class="btn sig" id="chB">${S.length?'Build this pair':'Long '+esc(L[0])} →</button></div>`);
  if(S.length){const n=p.length;const Ls=legSeries(L,n),Ss=legSeries(S,n);const svg=$('#chSvg');/* three series: pair, short side, long side */
    const draw=()=>{const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const ser=[p,Ss,Ls];const all=ser.flat();const lo=Math.min(...all),hi=Math.max(...all);const X=i=>i/(n-1)*W,Y=v=>10+(hi-v)/(hi-lo||1)*(H-28);const cols=['#ff9a3c','#4fd1ff','rgba(255,255,255,.55)'];svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=`<line x1="0" x2="${W}" y1="${Y(1)}" y2="${Y(1)}" stroke="rgba(200,255,230,.12)" stroke-dasharray="3 4"/>`+ser.map((a,k)=>`<path d="${a.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('')}" fill="none" stroke="${cols[k]}" stroke-width="${k?1.4:2.4}" ${k?'':'style="filter:drop-shadow(0 0 6px #ff9a3c)"'}/>`).join('')+`<text x="2" y="${H-4}" fill="#8ea59b" font-size="10" font-family="Azeret Mono,monospace">${fmtDay(dayAt(0,n))}</text><text x="${W-2}" y="${H-4}" fill="#8ea59b" font-size="10" text-anchor="end" font-family="Azeret Mono,monospace">${fmtDay(dayAt(n-1,n))} · ${pc(last(p)-1)}</text>`};draw();new ResizeObserver(draw).observe(svg)}
  else bigChart($('#chSvg'),[objs[0],objs[0].s==='BTC'?M.ETH:M.BTC]);
  $('#chB').onclick=()=>{if(S.length){setBasket(L,S);closeModal();if(CUR!=='build')go('build');setTimeout(openMatch,200)}else{setBasket(L,B.S);closeModal();go('build')}};
}
/* longer daily history for the 90-day pair check (holders), fetched on demand from Lighter */
const MID={},LONGC={};
async function loadLong(syms){const now=Date.now();await Promise.all(syms.map(async s=>{if(LONGC[s])return;const id=MID[s];if(id==null)throw new Error('live data');
  const c=await (await fetch(`${CONFIG.api}candles?market_id=${id}&resolution=1d&start_timestamp=${now-86400e3*96}&end_timestamp=${now}&count_back=96`)).json();
  const cl=(c.c||[]).map(k=>+k.c).filter(v=>v>0);if(cl.length<60)throw new Error('history');cl[cl.length-1]=M[s].p;LONGC[s]=cl}))}
function withLong(syms,fn){const keep={};syms.forEach(s=>{keep[s]=M[s].c;M[s].c=LONGC[s]});try{return fn()}finally{syms.forEach(s=>M[s].c=keep[s])}}
const GATE=(what,v='is')=>`${what} ${v} a $GAPL holder perk (${Math.floor(CONFIG.holder.holder).toLocaleString('en-US')}+ GAPL). <a href="#" data-perks>See perks</a>`;
function openMatch(days){days=days===90?90:30;if(!B.L.length||!B.S.length){toast('Pick one market for each side first');return}
  const L=B.L,S=B.S;const legs=L.concat(S);
  if(days===90&&!legs.every(s=>LONGC[s]))days=30;
  const calc=()=>{const N=days+1,p=pairSeries(L,S,N),la=legSeries(L,N),sa=legSeries(S,N);return {p,la,sa,w7:sideRet(L,7)-sideRet(S,7),w30:sideRet(L,30)-sideRet(S,30),w90:days===90?sideRet(L,90)-sideRet(S,90):null}};
  const {p,la,sa,w7,w30,w90}=days===90?withLong(legs,calc):calc();const n=p.length;
  const cr=corr(sret(la),sret(sa));const wdP=worstDay(p),wdL=worstDay(la);const swP=sd(sret(p)),swL=sd(sret(la));const mddP=dd(p).w,mddL=dd(la).w;
  const score=(w7>0)+(w30>0)+(cr>.5)+(swP<swL);const [vt,vc]=score>=3?['GOOD MATCH','var(--up)']:score===2?['MIXED','var(--warn)']:['WEAK MATCH','var(--down)'];
  const bar=(v,mx)=>{const w=clamp(Math.abs(v)/mx*50,1,50);return `<span class="ax"><i style="left:${v>=0?50:50-w}%;width:${w}%;background:${v>=0?'var(--up)':'var(--down)'}"></i></span>`};
  const mx=Math.max(Math.abs(w7),Math.abs(w30),Math.abs(w90||0),.05);
  openModal(`<div class="vd"><span class="badge" style="background:${vc};color:#071010">${vt}</span>${chips(L,'l')}<span class="note">vs</span>${chips(S,'s')}</div>
   <p class="note" style="margin:6px 0 0">A reading of the last ${days} days. It forecasts nothing.</p>
   <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><div class="seg" id="mDays"><button data-d="30" class="${days===30?'on':''}">30 days</button><button data-d="90" class="${days===90?'on':''}">90 days · holders</button></div><span class="note" id="mGate"></span></div>
   <div class="mm"><div class="panel"><div class="lbl">Momentum · does the long side lead</div><div class="bb"><span>This week</span>${bar(w7,mx)}<b class="${w7>=0?'pos':'neg'}">${pc(w7)}</b></div><div class="bb"><span>This month</span>${bar(w30,mx)}<b class="${w30>=0?'pos':'neg'}">${pc(w30)}</b></div>${w90!=null?`<div class="bb"><span>90 days</span>${bar(w90,mx)}<b class="${w90>=0?'pos':'neg'}">${pc(w90)}</b></div>`:''}</div>
   <div class="panel"><div class="lbl">Same game · did the short side hedge</div><div class="bb"><span>Worst day</span><span class="mono" style="font-size:12px">long alone <span class="neg">${pc(wdL)}</span></span><b class="neg">${pc(wdP)}</b></div><div class="bb"><span>Swings</span><span class="mono" style="font-size:12px">long alone ${(swL*100).toFixed(1)}%</span><b>${(swP*100).toFixed(1)}%</b></div><div class="bb"><span>Correlation</span><span></span><b>${cr.toFixed(2)}</b></div>${days===90?`<div class="bb"><span>Max drawdown</span><span class="mono" style="font-size:12px">long alone <span class="neg">${pc(mddL)}</span></span><b class="neg">${pc(mddP)}</b></div>`:''}</div></div>
   <div class="mch"><svg class="cv" id="mSvg"></svg></div><div class="note">White: the long side alone. Ember: the pair. ${days} days on Lighter daily closes.</div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">${w30<0?'<button class="btn ghost" id="mFlip">⇅ Flip sides</button>':''}<button class="btn ghost" id="mLink">Copy link</button><button class="btn ghost" id="mShare">Share card</button><button class="btn ghost" id="mLab">Core Lab</button><button class="btn ghost" id="mCall">Call it</button><button class="btn sig" id="mNext">Size it →</button></div>`);
  const svg=$('#mSvg');const draw=()=>{const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const all=p.concat(la);const lo=Math.min(...all),hi=Math.max(...all);const X=i=>i/(n-1)*W,Y=v=>8+(hi-v)/(hi-lo||1)*(H-16);const path=a=>a.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=`<path d="${path(la)}" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.4"/><path d="${path(p)}" fill="none" stroke="#ff9a3c" stroke-width="2.4" style="filter:drop-shadow(0 0 6px #ff9a3c)"/>`};draw();new ResizeObserver(draw).observe(svg);
  if($('#mFlip'))$('#mFlip').onclick=()=>{setBasket(S,L);openMatch(days)};
  $('#mNext').onclick=openTerminal;
  $('#mLink').onclick=()=>copyText(pairLink(L,S),'Pair link copied');$('#mLab').onclick=()=>openLab();$('#mCall').onclick=()=>openCallComposer(L,S);
  const gate=h=>{const g=$('#mGate');g.innerHTML=h};
  $$('#mDays button').forEach(b=>b.onclick=async()=>{const d=+b.dataset.d;if(d===days)return;if(d===30)return openMatch(30);
    if(!isHolder())return gate(GATE('The 90-day view'));
    gate('Loading 90 days from Lighter…');try{await loadLong(legs);openMatch(90)}catch(e){gate('Lighter’s 90-day history isn’t reachable right now. Try again in a moment.')}});
  $('#mShare').onclick=()=>{if(!isHolder())return gate(GATE('Share cards','are'));
    const url=shareCard({L,S,days,p,la,vt,vc:score>=3?'#ff9a3c':score===2?'#ffd166':'#4fd1ff',w30,w90,wdP,mddP:days===90?mddP:null,cr});
    openModal(`<h3 style="margin:0 0 10px">Share card</h3><img src="${url}" alt="Pair check share card" style="width:100%;border-radius:12px;border:1px solid var(--line2)"><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><a class="btn sig" href="${url}" download="gapline-${L.join('-')}-vs-${S.join('-')}.png">Download image</a><button class="btn ghost" id="shBack">Back to the pair</button></div><p class="note" style="margin-top:10px">Shows the pair and its history only. Nothing from your account.</p>`);
    $('#shBack').onclick=()=>openMatch(days)};
}
/* share card: a 1200x675 image of a pair check. Pair and market history only, never account data. */
function shareCard(o){const W=1200,H=675,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  const sans='"Tektur",system-ui,sans-serif',mono='"Azeret Mono",ui-monospace,monospace';
  x.fillStyle='#0a1211';x.fillRect(0,0,W,H);x.strokeStyle='rgba(200,255,230,.05)';x.lineWidth=1;for(let i=0;i<W;i+=40){x.beginPath();x.moveTo(i+.5,0);x.lineTo(i+.5,H);x.stroke()}for(let j=0;j<H;j+=40){x.beginPath();x.moveTo(0,j+.5);x.lineTo(W,j+.5);x.stroke()}
  const t=(s,X,Y,f,c,al='left')=>{x.font=f;x.fillStyle=c;x.textAlign=al;x.fillText(s,X,Y)};
  // logo: split coin
  const lg=(cx,cy,r)=>{const g=[[-130,44],[-52,12],[-12,32],[36,-26],[130,-52]],s=r/100;x.save();x.translate(cx,cy);[[true,'#ff9a3c'],[false,'#4fd1ff']].forEach(([up,col])=>{x.save();x.beginPath();g.forEach(([a,b],i)=>i?x.lineTo(a*s,b*s):x.moveTo(a*s,b*s));x.lineTo(130*s,(up?-140:140)*s);x.lineTo(-130*s,(up?-140:140)*s);x.closePath();x.clip();x.beginPath();x.arc(0,0,r,0,7);x.fillStyle=col;x.fill();x.restore()});x.beginPath();g.forEach(([a,b],i)=>i?x.lineTo(a*s,b*s):x.moveTo(a*s,b*s));x.save();x.beginPath();x.arc(0,0,r+1,0,7);x.clip();x.beginPath();g.forEach(([a,b],i)=>i?x.lineTo(a*s,b*s):x.moveTo(a*s,b*s));x.strokeStyle='#0a1211';x.lineWidth=13*s;x.lineJoin='round';x.stroke();x.restore();x.restore()};
  lg(70,64,24);t('GAPLINE',106,74,'800 26px '+sans,'#eef5f1');t('gapline.trade/p/'+pairPath(o.L,o.S),W-50,74,'600 20px '+mono,'#8ea59b','right');
  t('LONG',60,160,'700 20px '+mono,'#ff9a3c');t(o.L.join(' + '),60,220,'800 64px '+sans,'#eef5f1');
  x.font='800 64px '+sans;const lw=x.measureText(o.L.join(' + ')).width;t('vs',60+lw+28,212,'600 26px '+mono,'#5f766d');
  const sx=60+lw+80;t('SHORT',sx,160,'700 20px '+mono,'#4fd1ff');t(o.S.join(' + '),sx,220,'800 64px '+sans,'#eef5f1');
  x.font='800 20px '+mono;const bw=x.measureText(o.vt).width+36;x.fillStyle=o.vc;x.beginPath();x.roundRect(W-50-bw,180,bw,40,10);x.fill();t(o.vt,W-50-bw/2,207,'800 20px '+mono,'#071010','center');
  // chart
  const cx0=60,cy0=270,cw=W-120,ch=250,all=o.p.concat(o.la),lo=Math.min(...all),hi=Math.max(...all),n=o.p.length;const X=i=>cx0+i/(n-1)*cw,Y=v=>cy0+(hi-v)/(hi-lo||1)*ch;
  x.strokeStyle='rgba(200,255,230,.12)';x.setLineDash([4,6]);x.beginPath();x.moveTo(cx0,Y(1));x.lineTo(cx0+cw,Y(1));x.stroke();x.setLineDash([]);
  const path=(a,col,w,glow)=>{x.save();if(glow){x.shadowColor=col;x.shadowBlur=14}x.strokeStyle=col;x.lineWidth=w;x.lineJoin='round';x.beginPath();a.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.stroke();x.restore()};
  path(o.la,'rgba(255,255,255,.45)',2,false);path(o.p,'#ff9a3c',4,true);
  t(`Ember: the pair · White: the long side alone · ${o.days} days of Lighter daily closes`,60,560,'500 17px '+mono,'#8ea59b');
  const stats=[['This month',pc(o.w30)],...(o.w90!=null?[['90 days',pc(o.w90)]]:[]),['Worst day',pc(o.wdP)],...(o.mddP!=null?[['Max drawdown',pc(o.mddP)]]:[]),['Correlation',o.cr.toFixed(2)]];
  const sw=(W-120)/stats.length;stats.forEach(([k,v],i)=>{t(k.toUpperCase(),60+i*sw,604,'700 15px '+mono,'#5f766d');t(v,60+i*sw,640,'800 30px '+sans,'#eef5f1')});
  return cv.toDataURL('image/png')}
/* ====== Core Lab: deeper history for $GAPL Core holders (1M+). Same Lighter daily closes, longer windows. ====== */
const HISTC={};
async function loadHist(syms,days,tolerant){const now=Date.now();const res=await Promise.allSettled(syms.map(async s=>{if(HISTC[s]&&HISTC[s].length>=Math.min(days,120))return s;const id=MID[s];if(id==null)throw new Error('live data');
  const c=await (await fetch(`${CONFIG.api}candles?market_id=${id}&resolution=1d&start_timestamp=${now-86400e3*(days+5)}&end_timestamp=${now}&count_back=${days+5}`)).json();
  const cl=(c.c||[]).map(k=>+k.c).filter(v=>v>0);if(cl.length<60)throw new Error('history');cl[cl.length-1]=M[s].p;HISTC[s]=cl;return s}));
  const ok=res.filter(r=>r.status==='fulfilled').map(r=>r.value);if(!tolerant&&ok.length<syms.length)throw res.find(r=>r.status==='rejected').reason;return ok}
function withHist(syms,fn){const keep={};syms.forEach(s=>{keep[s]=M[s].c;M[s].c=HISTC[s]});try{return fn()}finally{syms.forEach(s=>M[s].c=keep[s])}}
const LAB={tab:'check',tp:null,sl:null,maxd:30,sec:null};
const labK=(a,b,c='',d='')=>`<div><small>${a}</small><b class="${c}">${b}</b>${d?`<em>${d}</em>`:''}</div>`;
const med=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
async function openLab(tab){if(tab)LAB.tab=tab;
  if(HOLD.tier<2){openModal(`<h3 style="margin:0 0 6px">Core Lab</h3><p class="note" style="margin:0 0 12px">Six months of pair history, an exit simulator and a correlation map for any deck. Core Lab is for $GAPL Core holders (${fmtTok(CONFIG.holder.core)}+ GAPL), read straight from the connected wallet.</p>
    <div class="labt"><div><b>180-day check</b><span>Six months of the pair: drawdown, best and worst days, how often it rose.</span></div><div><b>Exit simulator</b><span>Your target and stop, tested on every day of the last six months.</span></div><div><b>Correlation map</b><span>Which markets in a deck move together, so you can spot a real hedge.</span></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px"><button class="btn ghost" data-perks>See perks</button><a class="btn sig" href="${ponsUrl()}" target="_blank" rel="noopener">Get $GAPL on Pons ↗</a></div>`);return}
  const L=B.L,S=B.S;
  openModal(`<div class="lab"><div class="labhd"><h3>Core Lab</h3><span class="hbadge sm t2">Core</span></div><div class="seg" id="labTabs">${[['check','180-day check'],['exit','Exit simulator'],['corr','Correlation map']].map(([k,t])=>`<button data-t="${k}" class="${LAB.tab===k?'on':''}">${t}</button>`).join('')}</div><div id="labBody"><p class="note">Loading Lighter history…</p></div></div>`);
  $$('#labTabs button').forEach(b=>b.onclick=()=>openLab(b.dataset.t));
  const body=$('#labBody');
  try{if(LAB.tab==='corr')return await labCorr(body);
    if(!L.length||!S.length){body.innerHTML='<p class="note">Pick one market for each side first, then open Core Lab from that pair.</p>';return}
    await loadHist(L.concat(S),185);LAB.tab==='check'?labCheck(body,L,S):labExit(body,L,S)}
  catch(e){body.innerHTML=`<p class="note">Lighter’s history isn’t reachable right now. Try again in a moment.</p>`}}
function labSeries(L,S){const legs=L.concat(S);return withHist(legs,()=>{const n=Math.min(...legs.map(s=>M[s].c.length));const N=Math.min(181,n);return {p:pairSeries(L,S,N),la:legSeries(L,N),sa:legSeries(S,N),N}})}
function labHead(L,S){return `<div class="vd" style="margin:12px 0 2px">${chips(L,'l')}<span class="note">vs</span>${chips(S,'s')}</div>`}
function labCheck(body,L,S){const {p,la,sa,N}=labSeries(L,S);const pr=sret(p);const up=pr.filter(x=>x>0).length/(pr.length||1);const vol=sd(pr)*Math.sqrt(365);const md=dd(p);const cr=corr(sret(la),sret(sa));
  body.innerHTML=`${labHead(L,S)}<p class="note" style="margin:0 0 10px">${N-1} days of Lighter daily closes. A record of what happened, not a forecast.</p>
   <div class="labk">${labK(`${N-1} days`,pc(last(p)-1),last(p)>=1?'pos':'neg')}${labK('Max drawdown',pc(md.w),'neg')}${labK('Worst day',pc(Math.min(...pr)),'neg')}${labK('Best day',pc(Math.max(...pr)),'pos')}${labK('Up days',Math.round(up*100)+'%')}${labK('Yearly swing',(vol*100).toFixed(0)+'%')}${labK('Correlation',cr.toFixed(2))}</div>
   <div class="mch"><svg class="cv" id="labSvg"></svg></div><div class="note">Ember: the pair. White: the long side alone. Red band: the deepest drawdown.</div>`;
  const svg=$('#labSvg'),n=p.length;let pk=0;for(let i=0;i<=md.wi;i++)if(p[i]>p[pk])pk=i;
  const draw=()=>{const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const all=p.concat(la);const lo=Math.min(...all),hi=Math.max(...all);const X=i=>i/(n-1)*W,Y=v=>8+(hi-v)/(hi-lo||1)*(H-16);const path=a=>a.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    svg.innerHTML=`<rect x="${X(pk).toFixed(1)}" y="0" width="${Math.max(2,X(md.wi)-X(pk)).toFixed(1)}" height="${H}" fill="rgba(255,107,129,.12)"/><path d="${path(la)}" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.4"/><path d="${path(p)}" fill="none" stroke="#ff9a3c" stroke-width="2.2" style="filter:drop-shadow(0 0 6px #ff9a3c)"/>`};draw();new ResizeObserver(draw).observe(svg)}
// open the basket at every daily close, walk forward until the target or the stop is hit, or the window runs out
function simExits(p,tp,sl,maxd){const r={t:0,s:0,o:0,dt:[],ds:[],out:[]};for(let i=0;i<p.length-1;i++){let done=false;
  for(let j=i+1;j<p.length&&j-i<=maxd;j++){const x=p[j]/p[i]-1;if(x>=tp){r.t++;r.dt.push(j-i);r.out.push(x);done=true;break}if(x<=-sl){r.s++;r.ds.push(j-i);r.out.push(x);done=true;break}}
  if(!done&&i+maxd<=p.length-1){r.o++;r.out.push(p[i+maxd]/p[i]-1)}}r.n=r.t+r.s+r.o;return r}
function labExit(body,L,S){const {p}=labSeries(L,S);if(LAB.tp==null){LAB.tp=T.tp;LAB.sl=T.sl}
  body.innerHTML=`${labHead(L,S)}<p class="note" style="margin:0 0 12px">Had this basket been opened at the close of every day in the last ${p.length-1} days with this target and stop, which would it have hit first? Daily closes only, so moves inside a day are not counted.</p>
   <div class="labin"><label>Target %<input id="lbTp" type="number" min="1" max="200" step="0.5" value="${LAB.tp}"></label><label>Stop %<input id="lbSl" type="number" min="1" max="90" step="0.5" value="${LAB.sl}"></label><label>Give up after (days)<input id="lbMd" type="number" min="3" max="90" step="1" value="${LAB.maxd}"></label></div><div id="labRes"></div>`;
  const run=()=>{const r=simExits(p,LAB.tp/100,LAB.sl/100,LAB.maxd);const pct=x=>r.n?x/r.n*100:0;
    $('#labRes').innerHTML=r.n?`<div class="labbar"><i style="width:${pct(r.t)}%;background:var(--up)"></i><i style="width:${pct(r.s)}%;background:var(--neg)"></i><i style="width:${pct(r.o)}%;background:var(--dim)"></i></div>
     <div class="labk">${labK('Target first',`${r.t} of ${r.n}`,'pos',med(r.dt)!=null?`median ${med(r.dt)} days`:'')}${labK('Stop first',`${r.s} of ${r.n}`,'neg',med(r.ds)!=null?`median ${med(r.ds)} days`:'')}${labK(`Neither in ${LAB.maxd} days`,`${r.o} of ${r.n}`)}${labK('Average result',pc(mean(r.out)),mean(r.out)>=0?'pos':'neg')}</div>`:'<p class="note">Not enough history for this window.</p>'};
  const rd=()=>{const tp=+$('#lbTp').value,sl=+$('#lbSl').value,md=Math.round(+$('#lbMd').value);if(tp>0&&sl>0&&md>=3&&md<=90){LAB.tp=tp;LAB.sl=sl;LAB.maxd=md;run()}};['#lbTp','#lbSl','#lbMd'].forEach(id=>$(id).oninput=rd);run()}
async function labCorr(body){const decks=['Top',...SECS];if(!LAB.sec)LAB.sec=B.L[0]&&M[B.L[0]]?M[B.L[0]].sec:'Stocks';
  const sel=`<div class="labin"><label>Deck<select id="lbSec">${decks.map(s=>`<option value="${s}" ${s===LAB.sec?'selected':''}>${SECN[s]||s}</option>`).join('')}</select></label></div>`;
  const pickDeck=()=>{$('#lbSec').onchange=e=>{LAB.sec=e.target.value;labCorr(body)}};
  const list=deckList(LAB.sec).slice(0,10).map(o=>o.s);
  if(list.length<3){body.innerHTML=sel+'<p class="note">This deck has fewer than three markets.</p>';pickDeck();return}
  body.innerHTML=sel+`<p class="note">Loading 90 days for ${list.length} markets…</p>`;pickDeck();
  const syms=await loadHist(list,95,true);if(syms.length<3){body.innerHTML=sel+'<p class="note">Lighter’s history isn’t reachable right now. Try again in a moment.</p>';pickDeck();return}
  const R={};syms.forEach(s=>{const c=HISTC[s].slice(-91);R[s]=c.slice(1).map((v,i)=>v/c[i]-1)});
  const col=v=>{const a=Math.min(1,Math.abs(v));return v>=0?`rgba(255,154,60,${(.1+a*.8).toFixed(2)})`:`rgba(79,209,255,${(.1+a*.8).toFixed(2)})`};
  const lab2=v=>(v<0?'−':'')+Math.abs(v).toFixed(2).replace(/^0/,'');
  let g=`<div class="corr" style="grid-template-columns:64px repeat(${syms.length},minmax(0,1fr))"><span></span>${syms.map(s=>`<span class="cx">${esc(s)}</span>`).join('')}`;
  syms.forEach(a=>{g+=`<span class="cy">${esc(a)}</span>`;syms.forEach(b=>{if(a===b){g+='<span class="cc self"></span>';return}const v=corr(R[a],R[b]);g+=`<button class="cc" data-a="${a}" data-b="${b}" style="background:${col(v)}" title="Long ${a} / short ${b}: ${v.toFixed(2)}">${lab2(v)}</button>`})});
  g+='</div>';
  body.innerHTML=sel+`<p class="note" style="margin:8px 0 12px">How the ${syms.length} most traded markets in this deck moved together over 90 days of daily closes. Orange: they move together, so one can hedge the other. Blue: they move apart. Tap a square to check that pair, with the row market long.</p>${g}`;pickDeck();
  $$('.corr .cc[data-a]').forEach(b=>b.onclick=()=>{setBasket([b.dataset.a],[b.dataset.b]);openMatch()})}
const T={mode:'eq',amt:1000,tp:15,sl:8,w:{},lev:store.get('gl_lev',2),cap:null,low:null,per:null};
function weights(){const legs=B.L.map(s=>[s,'l']).concat(B.S.map(s=>[s,'s']));
  if(T.mode==='eq'){legs.forEach(([s,k])=>T.w[s]=100/(k==='l'?B.L.length:B.S.length))}
  if(T.mode==='rp'){[B.L,B.S].forEach(arr=>{const inv=arr.map(s=>1/(sd(rets(M[s],30))||1));const t=inv.reduce((a,b)=>a+b,0);arr.forEach((s,i)=>T.w[s]=inv[i]/t*100)})}}
function openTerminal(){T.w={};weights();T.cap=null;T.per=null;const legs=(arr,k)=>arr.map(s=>`<div class="lg">${chip(s,k)}<input type="number" min="0" max="100" step="1" inputmode="decimal" data-w="${esc(s)}" value="${Math.round(T.w[s])}" aria-label="${esc(s)} weight"><span class="note">%</span></div>`).join('');
  openModal(`<div class="vd"><b style="font-size:18px">Basket</b><div class="seg" id="tMode"><button data-v="eq" class="${T.mode==='eq'?'on':''}">Equal</button><button data-v="rp" class="${T.mode==='rp'?'on':''}">Balanced risk</button></div></div>
   <div class="mm"><div class="panel"><div class="lbl pos">Long</div>${legs(B.L,'l')}</div><div class="panel"><div class="lbl dn">Short</div>${legs(B.S,'s')}</div></div>
   <div class="lbl" style="margin-top:14px">Long over short, 30 days, with your exits</div><div class="mch"><svg class="cv" id="tSvg"></svg></div>
   <div class="levb"><div class="levh"><span class="lbl" style="margin:0">Leverage</span><b class="mono" id="tLevV">${T.lev}x</b></div><input type="range" id="tLev" min="1" max="${T.cap||Math.max(T.lev,2)}" step="1" value="${T.lev}" ${T.cap?'':'disabled'} aria-label="Leverage"><div class="note" id="tLevS">Reading Lighter's limits…</div></div>
   <div class="tg2"><label>Size, USDG<input class="num" id="tAmt" type="number" min="10" step="10" value="${T.amt}"></label><label>Target %<input class="num" id="tTp" type="number" min="0" step="1" value="${T.tp}"></label><label>Stop %<input class="num" id="tSl" type="number" min="0" step="1" value="${T.sl}"></label></div>
   <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:16px"><div class="note" id="tCost"></div><div style="display:flex;gap:8px"><button class="btn ghost" id="tTrack">Track it</button><button class="btn sig" id="tOpen">Open basket</button></div></div>`);
  const upd=()=>{T.amt=Math.max(10,+$('#tAmt').value||10);T.tp=+$('#tTp').value||0;T.sl=+$('#tSl').value||0;$$('#mbox [data-w]').forEach(i=>T.w[i.dataset.w]=+i.value||0);
    const wl=B.L.map(s=>T.w[s]/100),ws=B.S.map(s=>T.w[s]/100);const p=pairSeries(B.L,B.S,31,wl,ws);const n=p.length;const svg=$('#tSvg');const W=svg.clientWidth,H=svg.clientHeight;
    const e=last(p);const tpv=e*(1+T.tp/100),slv=e*(1-T.sl/100);const all=p.concat(T.tp?[tpv]:[],T.sl?[slv]:[]);const lo=Math.min(...all),hi=Math.max(...all);const X=i=>i/(n-1)*W,Y=v=>10+(hi-v)/(hi-lo||1)*(H-20);
    if(W){svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=(T.tp?`<line x1="0" x2="${W}" y1="${Y(tpv)}" y2="${Y(tpv)}" stroke="var(--up)" stroke-dasharray="4 4"/><text x="${W-4}" y="${Y(tpv)+14}" fill="var(--up)" font-size="10.5" text-anchor="end" font-family="Azeret Mono,monospace">Target +${T.tp}%</text>`:'')+(T.sl?`<line x1="0" x2="${W}" y1="${Y(slv)}" y2="${Y(slv)}" stroke="var(--neg)" stroke-dasharray="4 4"/><text x="${W-4}" y="${Y(slv)-5}" fill="var(--neg)" font-size="10.5" text-anchor="end" font-family="Azeret Mono,monospace">Stop −${T.sl}%</text>`:'')+`<path d="${p.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('')}" fill="none" stroke="#ff9a3c" stroke-width="2.2"/>`}
    const lv=$('#tLev');if(lv&&!lv.disabled){T.lev=+lv.value||1;store.set('gl_lev',T.lev)}$('#tLevV').textContent=T.lev+'x';
    if(T.cap){const legs=B.L.map(s=>[s,'l']).concat(B.S.map(s=>[s,'s']));const two=B.L.length&&B.S.length;const tl=B.L.reduce((a,s)=>a+(T.w[s]||0),0)||1,ts=B.S.reduce((a,s)=>a+(T.w[s]||0),0)||1;
      const mmf=legs.reduce((a,[s,k])=>a+((T.w[s]||0)/(k==='l'?tl:ts))*(two?.5:1)*((T.per[s]&&T.per[s].mmf)||0),0);const room=(two?2:1)*(1/T.lev-mmf);
      $('#tLevS').innerHTML=`Margin about <b class="mono">${usd(T.amt/T.lev)}</b> · the pair would have to move about <b class="mono">${room>=1?'100%+':Math.max(0,Math.round(room*100))+'%'}</b> against you to use it up · up to ${T.cap}x here (${esc(T.low)})`}
    const I=CONFIG.integrator;const fee=T.amt*((I.account?I.takerFee:0)/1e6+CONFIG.lighterFee);$('#tCost').innerHTML=(fee>0?`Fees to open <b class="mono">$${fee.toFixed(2)}</b> · round trip <b class="mono">$${(fee*2).toFixed(2)}</b>`:`No trading fee on a Standard Lighter account`)+` · $${T.amt.toLocaleString()} across ${B.L.length+B.S.length} legs at ${T.lev}x · market orders, ${CONFIG.slippage*100}% max slippage`+(LX.ready?'':' · connect to open')};
  upd();$('#mbox').addEventListener('input',upd);
  const legsNow=B.L.concat(B.S).join(',');basketLev(B.L.concat(B.S)).then(r=>{if(!$('#tLev')||B.L.concat(B.S).join(',')!==legsNow||!r.cap)return;T.cap=r.cap;T.low=r.low;T.per=r.per;T.lev=Math.min(Math.max(1,T.lev),r.cap);
    const lv=$('#tLev');lv.max=r.cap;lv.value=T.lev;lv.disabled=false;upd()}).catch(()=>{const e=$('#tLevS');if(e)e.textContent='Could not read Lighter’s leverage limits right now. Reopen to try again.'});
  $('#tMode').onclick=e=>{const b=e.target.closest('button');if(!b)return;T.mode=b.dataset.v;openTerminal()};
  $('#tTrack').onclick=()=>{track();closeModal();go('positions');toast('Tracked from now. You can watch it on Positions.')};
  $('#tOpen').onclick=async()=>{if(!LX.ready){closeModal();openWay();return}const btn=$('#tOpen');btn.disabled=true;const msg=t=>{$('#tCost').textContent=t};
    const norm=(arr,side)=>{const tot=arr.reduce((a,s)=>a+(T.w[s]||0),0)||1;return arr.map(s=>({s,side,w:(T.w[s]||0)/tot}))};
    try{msg('Preparing orders');if(!T.cap)throw new Error('Leverage limits are still loading. Try again in a moment.');const r=await tradeOpen(norm(B.L,'l').concat(norm(B.S,'s')),T.amt,msg,T.lev);closeModal();go('positions');toast('Basket open on Lighter')}catch(e){msg(e.message);btn.disabled=false}};
}
function track(){const a=store.get('lb_tracked',[]);a.unshift({id:Date.now(),L:B.L,S:B.S,w:{...T.w},amt:T.amt,tp:T.tp,sl:T.sl,at:new Date().toISOString(),e:Object.fromEntries(B.L.concat(B.S).map(s=>[s,M[s].p]))});store.set('lb_tracked',a.slice(0,30))}
function trackedHTML(){const a=store.get('lb_tracked',[]);if(!a.length)return '<p class="note">Nothing tracked yet. Build a basket and press Track it.</p>';
  return a.map(t=>{const r=s=>M[s]?M[s].p/t.e[s]-1:0;const lr=t.L.reduce((x,s)=>x+(t.w[s]||0)/100*r(s),0),sr=t.S.reduce((x,s)=>x+(t.w[s]||0)/100*r(s),0);const pr=lr-sr;
    return `<div class="panel"><div><div style="display:flex;gap:6px;flex-wrap:wrap">${chips(t.L,'l')}${chips(t.S,'s')}</div><small>Since ${new Date(t.at).toLocaleString()} · $${t.amt.toLocaleString()}</small></div><div class="mono ${pr>=0?'pos':'neg'}" style="font-weight:700;text-align:right">${pc(pr,2)}<br><small>${pr>=0?'+':'−'}$${Math.abs(pr*t.amt/2).toFixed(2)}</small></div><button class="btn ghost sm" data-del="${t.id}">Close</button></div>`}).join('')}
function bindTracked(root){root.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{store.set('lb_tracked',store.get('lb_tracked',[]).filter(t=>t.id!==+b.dataset.del));RENDER[CUR]()})}
async function liveInto(e){e.innerHTML='<p class="note">Reading your Lighter account…</p>';try{e.innerHTML=await livePositionsHTML();bindLive(e)}catch(err){e.innerHTML='<p class="aclog bad">'+esc(err.message)+'</p>'}
  const t=store.get('lb_tracked',[]);if(t.length){e.insertAdjacentHTML('beforeend','<div class="lbl" style="margin-top:18px">Tracked without trading</div><div class="trk">'+trackedHTML()+'</div>');bindTracked(e)}}
RENDER.positions=()=>{const e=$('#posTrk');if(LX.ready)return liveInto(e);e.innerHTML=trackedHTML();bindTracked(e)};
RENDER.portfolio=()=>{const e=$('#pfTrk');if(LX.ready){const d=LX.data||{};$('#pfVal').textContent=usd(d.total_asset_value||d.collateral);return liveInto(e)}$('#pfVal').textContent='$0.00';e.innerHTML=trackedHTML();bindTracked(e)};
$('#srchBtn').onclick=()=>{openModal(`<input class="num" id="sQ" placeholder="Search ${LIST.length} markets" style="text-align:left;font-size:16px;padding:10px 12px" autocomplete="off"><div id="sR" style="margin-top:10px"></div>`);const q=$('#sQ');const f=()=>{const v=q.value.trim().toUpperCase();$('#sR').innerHTML=byVol().filter(o=>!v||o.s.includes(v)||SECN[o.sec].toUpperCase().includes(v)).slice(0,14).map(o=>`<div class="srow" data-s="${esc(o.s)}"><span style="display:flex;gap:8px;align-items:center">${coin(o.s)}<b>${esc(o.s)}</b><span class="note">${SECN[o.sec]}</span></span><span class="mono">${fp(o.p)} ${pcl(o.c24/100)}</span></div>`).join('');$$('#sR .srow').forEach(r=>r.onclick=()=>jumpTo(r.dataset.s))};q.oninput=f;f();q.focus()};

/* ====== IDEAS ====== */
let IF='all';
function ideaCard(i,k){const nm={price:'PRICE',carry:'CARRY',eyes:'EYES ON'}[i.type];const fund=i.carry;
  return `<article class="ic" style="animation-delay:${(k%9)*.05}s"><div class="hd"><span>${k<3&&IF==='_top'?String(k+1).padStart(2,'0')+' ':''}<b>${nm}</b></span><span>${esc(SECN[i.sec]||'')}</span></div>
  <div class="pr">${coin(i.L[0])}<span class="pos">${esc(i.L[0])}</span><span class="vs">VS</span>${coin(i.S[0])}<span class="dn">${esc(i.S[0])}</span></div>
  <div class="tx"><p>${i.why}</p><p><b class="rk">RISK</b>${esc(i.risk)}</p></div>
  <div class="ks"><span>Worst day <b>${pc(i.wd)}</b></span><span>Same game <b>${i.c.toFixed(2)}</b></span><span>7D <b>${pc(i.r7)}</b></span><span>Funding ${fund>=0?'pays':'costs'} <b>${Math.abs(fund*100).toFixed(1)}%</b></span></div>
  <div class="bt"><button class="btn sig sm" data-b="${IDEAS.indexOf(i)}">BUILD IT →</button><button class="btn ghost sm" data-c="${IDEAS.indexOf(i)}">CHART</button><button class="btn ghost sm" data-call="${IDEAS.indexOf(i)}">CALL OUT</button></div></article>`}
function bindIdeas(root){root.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{const i=IDEAS[+b.dataset.b];setBasket(i.L,i.S);go('build');setTimeout(openMatch,350)});root.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const i=IDEAS[+b.dataset.c];openChart(i.L,i.S)});root.querySelectorAll('[data-call]').forEach(b=>b.onclick=()=>{const i=IDEAS[+b.dataset.call];openCallComposer(i.L,i.S)})}
RENDER.ideas=()=>{
  const btc=M.BTC;const secs=SECS.map(s=>({s,a:mean(LIST.filter(o=>o.sec===s).map(o=>ret(o,7)))})).sort((a,b)=>b.a-a.a);
  const top=IDEAS.find(i=>i.type==='eyes')||IDEAS[0];
  $('#recDate').textContent='Daily recap, '+fmtDay(SNAP);
  const f=top.funding!==undefined?top.funding:null;
  $('#recHead').textContent=f!==null?`Eyes on ${top.L[0]===('BTC')||top.L[0]==='SPY'?top.S[0]:top.L[0]}, where funding sits at ${f.toFixed(0)}% a year and ${f<0?'shorts pay longs':'longs pay shorts'}.`:`Eyes on ${top.L[0]}, ${pc(M[top.L[0]].c24/100)} in a day and ${Math.abs(top.z).toFixed(1)}σ past its usual swing.`;
  $('#recText').textContent=`BTC is ${pc(btc.c24/100)} on the day, ${pc(ret(btc,7))} on the week and ${pc(ret(btc,30))} over 30 days. ${SECN[secs[0].s]} led the board at ${pc(secs[0].a)} on the week while ${SECN[last(secs).s]} trailed at ${pc(last(secs).a)}. ${LIST.filter(o=>ret(o,7)>0).length} of ${LIST.length} markets rose over 7 days.`;
  $('#igPrice').innerHTML=IDEAS.filter(i=>i.type==='price').slice(0,3).map(ideaCard).join('');
  $('#igCarry').innerHTML=IDEAS.filter(i=>i.type==='carry').slice(0,3).map(ideaCard).join('')||'<p class="note">No carry pair clears the bar today.</p>';
  const cnt={all:IDEAS.length,eyes:0,price:0,carry:0};IDEAS.forEach(i=>cnt[i.type]++);
  $('#igChips').innerHTML=[['all','All'],['eyes','Eyes on'],['price','Price'],['carry','Carry']].map(([k,t])=>`<button data-f="${k}" class="${IF===k?'on':''}">${t}<small>${cnt[k]}</small></button>`).join('');
  $('#igBoard').innerHTML=IDEAS.filter(i=>IF==='all'||i.type===IF).map(ideaCard).join('');
  bindIdeas($('[data-route="ideas"]'));
};
$('#igChips').onclick=e=>{const b=e.target.closest('button');if(!b)return;IF=b.dataset.f;RENDER.ideas()};

/* ====== MARKETS ====== */
const MK={sec:'Overview',d:7};
function treemap(items,x,y,w,h,out){if(!items.length)return;if(items.length===1){out.push({...items[0],x,y,w,h});return}
  const tot=items.reduce((a,b)=>a+b.v,0);let acc=0,k=0;while(k<items.length-1&&acc+items[k].v<tot/2){acc+=items[k].v;k++}if(k===0){acc=items[0].v;k=1}
  const A=items.slice(0,k),Bx=items.slice(k);const f=acc/tot;
  if(w>=h){treemap(A,x,y,w*f,h,out);treemap(Bx,x+w*f,y,w*(1-f),h,out)}else{treemap(A,x,y,w,h*f,out);treemap(Bx,x,y+h*f,w,h*(1-f),out)}}
function moveCol(m){const a=clamp(Math.abs(m)/.25,.12,.75);return m>=0?`linear-gradient(160deg,rgba(255,154,60,${a}),rgba(255,154,60,${a*.45}))`:`linear-gradient(160deg,rgba(79,209,255,${a*.8}),rgba(40,90,110,${a*.6}))`}
function renderMarkets(){
  $('#mkChips').innerHTML=['Overview',...SECS].map(s=>`<button data-s="${s}" class="${MK.sec===s?'on':''}">${SECN[s]||s}</button>`).join('');
  const d=MK.d,body=$('#mkBody');const totOI=LIST.reduce((a,o)=>a+o.oi,0),totV=LIST.reduce((a,o)=>a+o.v,0);
  const stamp=LIVE?'<span class="live">Live from Lighter</span>':`Lighter snapshot, ${SNAP.toUTCString().slice(5,22)} UTC`;
  if(MK.sec==='Overview'){
    const rs=LIST.map(o=>ret(o,d)).sort((a,b)=>a-b);const med=rs[Math.floor(rs.length/2)];const up=rs.filter(x=>x>0).length;
    const secs=SECS.map(s=>{const xs=LIST.filter(o=>o.sec===s);return {s,v:xs.reduce((a,o)=>a+o.v,0),m:mean(xs.map(o=>ret(o,d))),n:xs.length,up:xs.filter(o=>ret(o,d)>0).length,best:[...xs].sort((a,b)=>ret(b,d)-ret(a,d))[0]}}).sort((a,b)=>b.v-a.v);
    const srt=[...LIST].sort((a,b)=>ret(b,d)-ret(a,d));
    body.innerHTML=`<div class="panel mk-hero"><div><div class="lbl">Every perp listed here</div><h1>THE WHOLE<br>BOARD</h1><div class="cnt"><b>${up}<small>/${LIST.length}</small></b><span class="lbl">rose over ${d===7?'7 days':'30 days'}</span><span class="med">median ${pc(med)}</span></div></div><div><div class="seg" style="width:100%;display:grid;grid-template-columns:1fr 1fr"><button class="on">PRICE</button><button disabled title="Arrives with protocol data">FUNDAMENTALS</button></div><p class="note" style="margin:10px 0 0;color:var(--ink2)">All markets by price move, plus volume and open interest. ${stamp}.</p></div></div>
    <div class="st3"><div class="panel"><div class="lbl">Open interest</div><b>${fu(totOI)}</b><span class="note">across ${LIST.length} perps</span></div><div class="panel"><div class="lbl">Volume, a day</div><b>${fu(totV)}</b><span class="note">last 24 hours</span></div><div class="panel"><div class="lbl">BTC, ${d===7?'7 days':'30 days'}</div><b class="${ret(M.BTC,d)>=0?'pos':'neg'}">${pc(ret(M.BTC,d))}</b><span class="note">$${fp(M.BTC.p)}</span></div></div>
    <div class="mg"><div class="panel"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl" style="color:var(--ink)">Sectors, price over ${d===7?'7 days':'30 days'}</span><span class="note">box size: volume, square root</span></div><div class="tm" id="tm"></div></div>
     <div class="panel"><div class="lbl" style="color:var(--ink)">Rising most, ${d===7?'7 days':'30 days'}</div>${srt.slice(0,5).map((o,i)=>`<div class="mv-l" style="animation-delay:${i*.05}s" data-s="${esc(o.s)}"><span>${coin(o.s)}${esc(o.s)}</span><b class="mono pos">${pc(ret(o,d))}</b></div>`).join('')}<div class="lbl" style="color:var(--ink);margin-top:14px">Falling most</div>${srt.slice(-5).reverse().map((o,i)=>`<div class="mv-l" style="animation-delay:${i*.05+.25}s" data-s="${esc(o.s)}"><span>${coin(o.s)}${esc(o.s)}</span><b class="mono neg">${pc(ret(o,d))}</b></div>`).join('')}</div></div>
    <div class="panel" style="padding:14px;margin-top:12px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><span class="lbl" style="color:var(--ink)">Venues, fees over 30 days</span><span class="note">DefiLlama, 30 days to 6 Dec</span></div><div class="scroll"><table class="tbl"><thead><tr><th>Perps venue</th><th>Fees</th><th>Revenue</th><th>Share of fees</th></tr></thead><tbody>${FIELD.perps.map(r=>{const t=FIELD.perps.reduce((a,b)=>a+b[2],0);return `<tr><td>${r[1]?coin(r[1])+' ':''}${esc(r[0])}</td><td>$${r[2].toFixed(1)}M</td><td>$${r[3].toFixed(1)}M</td><td>${(r[2]/t*100).toFixed(1)}%</td></tr>`}).join('')}</tbody></table></div></div>
    <div class="panel" style="padding:14px;margin-top:12px"><span class="lbl" style="color:var(--ink)">Move against volume</span><p class="note" style="margin:4px 0 0">Vertical: price change over ${d===7?'7 days':'30 days'}. Horizontal: daily volume, log scale. Bubble size: open interest.</p><div class="scat"><svg class="cv" id="scat"></svg></div></div>`;
    const tm=$('#tm');const draw=()=>{const W=tm.clientWidth,H=tm.clientHeight;const out=[];treemap(secs.map(s=>({...s,vol:s.v,v:Math.sqrt(s.v)})),0,0,W,H,out);
      tm.innerHTML=out.map((r,i)=>{const sm=r.w<120||r.h<80;return `<div class="${sm?'sm':''}" data-sec="${r.s}" style="left:${r.x+2}px;top:${r.y+2}px;width:${r.w-4}px;height:${r.h-4}px;background:${moveCol(r.m)};animation-delay:${i*.04}s"><b>${SECN[r.s]}</b>${sm?'':'<small>Average move</small>'}<div class="mv">${pc(r.m)}</div>${sm?'':`<small style="margin-top:4px">${r.up} of ${r.n} rose · ${(r.vol/totV*100).toFixed(0)}% of volume</small>`}</div>`}).join('')};draw();new ResizeObserver(draw).observe(tm);
    tm.onclick=e=>{const b=e.target.closest('[data-sec]');if(b){MK.sec=b.dataset.sec;renderMarkets()}};
    body.querySelectorAll('.mv-l').forEach(r=>r.onclick=()=>openChart([r.dataset.s],[]));
    scatter($('#scat'),d);
  }else{
    const xs=LIST.filter(o=>o.sec===MK.sec).sort((a,b)=>b.v-a.v);const m=mean(xs.map(o=>ret(o,d)));const v=xs.reduce((a,o)=>a+o.v,0);
    body.innerHTML=`<div class="panel mk-hero" style="min-height:200px"><div><div class="lbl">${xs.length} perps on Lighter</div><h1>${esc(SECN[MK.sec].toUpperCase())}</h1><div class="cnt"><b class="${m>=0?'pos':'neg'}" style="font-size:32px">${pc(m)}</b><span class="lbl">average, ${d===7?'7 days':'30 days'}</span><span class="med">${(v/totV*100).toFixed(1)}% of all volume</span></div></div><div><p class="note" style="color:var(--ink2)">${stamp}. Tap a row for its chart against BTC.</p></div></div>
     <div class="panel" style="padding:10px 14px;margin-top:12px"><div class="scroll"><table class="tbl"><thead><tr><th>Market</th><th>Price</th><th>24h</th><th>7d</th><th>30d</th><th>Volume</th><th>Open int.</th><th>Funding / yr</th></tr></thead><tbody>${xs.map(o=>`<tr data-s="${esc(o.s)}"><td>${coin(o.s)} ${esc(o.s)}</td><td>${fp(o.p)}</td><td>${pcl(o.c24/100)}</td><td>${pcl(ret(o,7))}</td><td>${pcl(ret(o,30))}</td><td>${fu(o.v)}</td><td>${fu(o.oi)}</td><td>${o.f.toFixed(1)}%</td></tr>`).join('')}</tbody></table></div></div>`;
    body.querySelectorAll('tr[data-s]').forEach(r=>r.onclick=()=>openChart([r.dataset.s],[]));
  }
}
function scatter(svg,d){const draw=()=>{const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const pts=LIST.filter(o=>o.v>0);const lv=pts.map(o=>Math.log10(o.v)),mv=pts.map(o=>ret(o,d));
  const x0=Math.min(...lv),x1=Math.max(...lv),y0=Math.min(...mv,-.05),y1=Math.max(...mv,.05);const pl=46,pr=16,pt=14,pb=26;const X=v=>pl+(v-x0)/(x1-x0)*(W-pl-pr),Y=v=>pt+(y1-v)/(y1-y0)*(H-pt-pb);
  const maxoi=Math.max(...pts.map(o=>o.oi));const big=new Set(byVol().slice(0,W<520?8:16).map(o=>o.s));
  let h=`<line x1="${pl}" x2="${W-pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="rgba(200,255,230,.18)"/>`;
  [y0,y0/2,0,y1/2,y1].forEach(v=>{h+=`<text x="${pl-6}" y="${Y(v)+3}" fill="#8ea59b" font-size="10" text-anchor="end" font-family="Azeret Mono,monospace">${pc(v,0)}</text>`});
  for(let e=Math.ceil(x0);e<=x1;e++){h+=`<line x1="${X(e)}" x2="${X(e)}" y1="${pt}" y2="${H-pb}" stroke="rgba(200,255,230,.05)"/><text x="${X(e)}" y="${H-8}" fill="#8ea59b" font-size="10" text-anchor="middle" font-family="Azeret Mono,monospace">${fu(10**e)}</text>`}
  pts.forEach((o,i)=>{const r=3+Math.sqrt(o.oi/maxoi)*16;const c=mv[i]>=0?'255,154,60':'79,209,255';h+=`<circle cx="${X(lv[i])}" cy="${Y(mv[i])}" r="${r.toFixed(1)}" fill="rgba(${c},.22)" stroke="rgba(${c},.9)" stroke-width="1"><title>${o.s}: ${pc(mv[i])}, ${fu(o.v)} a day</title></circle>`});
  pts.forEach((o,i)=>{if(big.has(o.s))h+=`<text x="${X(lv[i])+8}" y="${Y(mv[i])+3}" fill="#eef5f1" font-size="10.5" font-family="Tektur,sans-serif" font-weight="600">${o.s}</text>`});
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=h};draw();new ResizeObserver(draw).observe(svg)}
$('#mkChips').onclick=e=>{const b=e.target.closest('button');if(!b)return;MK.sec=b.dataset.s;renderMarkets()};
$('#mkTf').onclick=e=>{const b=e.target.closest('button');if(!b)return;MK.d=+b.dataset.d;$$('#mkTf button').forEach(x=>x.classList.toggle('on',x===b));renderMarkets()};
RENDER.markets=renderMarkets;
RENDER.calls=()=>{};
RENDER.docs=()=>{$('#docCA').textContent=CONFIG.contract||'Posts at launch';$('#docSupply').textContent=CONFIG.supply;
  const links=$$('#dside a');const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){links.forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id))}})},{rootMargin:'-20% 0px -70% 0px'});$$('.ds').forEach(s=>io.observe(s))};

/* ====== TOUR ====== */
const TOUR=[
 [null,'Welcome to Gapline','Pick one market to go <b>long</b> (you think it rises) and one to go <b>short</b> (you think it falls). You trade the <b>gap</b> between them, not the whole market.'],
 ['#tourDecks','Pick a deck','Markets come in decks: Top, Majors, Stocks, Macro and more. <b>Search</b> finds any market.'],
 ['#deck','Each card is a market','Its price, last 7 days, and how it trades against BTC. Tap the right edge or › for the 30-day chart.'],
 ['#tourActs','Choose a side','Long if you think it rises, Short if it falls. Skip passes, Undo steps back. With one of each you get the match, then size and exits.'],
 ['#tourSectors','Sectors','Sectors sorted by how their markets moved. Chase pairs the top market with the bottom one.'],
 ['#tourSpikes','Spikes','Markets doing something unusual in price, funding or open interest. A reading, not a forecast.'],
 ['#nav','The rest of the app','Ideas: ready-made pairs. Markets: the board in depth. Positions: your baskets.'],
 ['#connectBtn','Connect to trade','Browsing needs no wallet. The trading key you approve can trade, and withdrawals only go back to your wallet.'],
 [null,"You're set",'Keys: → long, ← short, space skip, ↓ next page.<br>Nothing here is advice: it is the data, laid out to read.']];
let TI=0;
function maybeTour(){if(store.get('lb_tour',0)||$('#mdl').classList.contains('on')||CUR!=='build')return;startTour()}
function startTour(){if(CUR!=='build'){go('build');setTimeout(startTour,450);return}TI=0;$('#tour').classList.add('on');showStep()}
function showStep(){const [sel,h,p]=TOUR[TI];const hole=$('#tHole'),pop=$('#tPop');const last=TI===TOUR.length-1;
  pop.innerHTML=`<small>${TI+1} / ${TOUR.length}</small><h4>${h}</h4><p>${p}</p><div class="r">${last?'<span></span>':'<button class="btn ghost sm" id="tSkip">Skip</button>'}<span style="display:flex;gap:6px">${TI?'<button class="btn ghost sm" id="tBack">Back</button>':''}<button class="btn sig sm" id="tNext">${TI===0?'Show me':last?'Start trading':'Next'}</button></span></div>`;
  const el=sel&&$(sel);if(el&&el.offsetParent!==null){const r=el.getBoundingClientRect();hole.style.cssText=`left:${r.left-6}px;top:${r.top-6}px;width:${r.width+12}px;height:${r.height+12}px`;
    let x=r.right+16,y=r.top;if(x+290>innerWidth)x=r.left-296;if(x<8){x=clamp(r.left,8,innerWidth-290);y=r.bottom+14}if(y+200>innerHeight)y=Math.max(8,innerHeight-220);pop.style.left=x+'px';pop.style.top=y+'px'}
  else{hole.style.cssText=`left:50%;top:50%;width:0;height:0`;pop.style.left=(innerWidth/2-140)+'px';pop.style.top=(innerHeight/2-110)+'px'}
  $('#tNext').onclick=()=>{if(last)endTour();else{TI++;showStep()}};if($('#tBack'))$('#tBack').onclick=()=>{TI--;showStep()};if($('#tSkip'))$('#tSkip').onclick=endTour}
function endTour(){$('#tour').classList.remove('on');store.set('lb_tour',1)}
$('#howBtn').onclick=startTour;

/* ====== live refresh when the host allows it ====== */
/* Daily closes come market by market. A market only takes the live price into its series once its own fresh history has
   loaded, so a slow or rate-limited fetch never mixes the bundled snapshot with today's price. Misses are retried on
   the next refresh, a few at a time. */
const FRESH={};let LIVEIDS={};
async function freshHist(syms){const now=Date.now();let got=0;
  for(let i=0;i<syms.length;i+=4){await Promise.all(syms.slice(i,i+4).map(async s=>{try{const r=await fetch(`${CONFIG.api}candles?market_id=${LIVEIDS[s]}&resolution=1d&start_timestamp=${now-86400e3*64}&end_timestamp=${now}&count_back=64`,{cache:'no-store'});if(!r.ok)return;const c=await r.json();const cl=(c.c||[]).map(k=>+k.c).filter(v=>v>0);if(cl.length>8){if(M[s].p>0)cl[cl.length-1]=M[s].p;M[s].c=cl.slice(-62);FRESH[s]=true;got++}}catch(e){}}));if(i+4<syms.length)await sleep(180)}
  return got}
async function live(){try{
  const r=await fetch(CONFIG.api+'orderBookDetails',{cache:'no-store'});if(!r.ok)return false;const j=await r.json();const ids={};
  (j.order_book_details||[]).forEach(x=>{const o=M[x.symbol];if(!o||x.market_type!=='perp')return;ids[x.symbol]=x.market_id;MID[x.symbol]=x.market_id;const p=+x.last_trade_price;if(p>0){o.p=p;if(FRESH[x.symbol])o.c[o.c.length-1]=p}o.c24=+x.daily_price_change;o.v=+x.daily_quote_token_volume;o.oi=+x.open_interest_usd});
  LIVEIDS=ids;
  try{const f=await (await fetch(CONFIG.api+'funding-rates',{cache:'no-store'})).json();(f.funding_rates||[]).forEach(x=>{if(x.exchange==='lighter'&&M[x.symbol])M[x.symbol].f=+(x.rate*1095*100).toFixed(1)})}catch(e){}
  let changed=!LIVE;if(!LIVE){LIVE=true;await freshHist(Object.keys(ids));SNAP=new Date()}
  else{const miss=Object.keys(ids).filter(s=>!FRESH[s]).slice(0,8);if(miss.length&&await freshHist(miss))changed=true}
  renderTape();buildIdeas();if(CUR==='markets'||CUR==='ideas')RENDER[CUR]();if(CUR==='home')renderHome(true);
  if(CUR==='build'){renderSectors();renderSpikes();const f=$('#front');if(changed&&!(f&&(f.classList.contains('fly')||f.style.transform)))renderDeck()}
  return true}catch(e){return false}}

