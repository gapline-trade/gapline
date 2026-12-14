(()=>{
'use strict';
/* ====== settings you can change ====== */
const CONFIG={
  name:'Gapline', ticker:'$GAPL',
  contract:'0x23072859b92d12D6Bdd9a205dE6AFf40f89e51ae',   // $GAPL on Robinhood Chain, launched on Pons
  links:{x:'https://x.com/gaplinetrade', github:'https://github.com/gapline-trade/gapline'},
  supply:'1,000,000,000',
  // holder perks: tiers read from the connected wallet's $GAPL balance (whole tokens)
  holder:{holder:100000, core:1000000},
  pons:'https://ponsfamily.com/launchpad/',
  dead:'0x000000000000000000000000000000000000dEaD',   // burn address: the live burn counter reads its $GAPL balance
  site:'https://gapline.trade',
  // Calls early access. worker.js enforces the same rules (CALLS_RULES).
  calls:{minTier:1, perDay:{1:2,2:5}, why:240},
  // Robinhood Chain (wallet side)
  chainId:4663, chainHex:'0x1237', chainName:'Robinhood Chain',
  rpc:'https://rpc.mainnet.chain.robinhood.com', explorer:'https://robinhoodchain.blockscout.com',
  usdg:'0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168', usdgAsset:3,
  lighterContract:'0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d',
  // Lighter on Robinhood Chain (exchange side)
  api:'https://api.rh.lighter.xyz/api/v1/', lighterChainId:466324,
  apiKeyIndex:222,             // the key slot Gapline uses on each user's Lighter account (4-156 or 158-254)
  slippage:0.01,               // market orders fill up to 1% past the best price, otherwise the rest is cancelled
  // Gapline fee via Lighter's partner program. account 0 = off. 500 = 0.05% (5 bps); needs the user on Lighter's Plus tier.
  integrator:{account:0, takerFee:0, makerFee:0},
  feeSide:0.0005, lighterFee:0,
  // official signer from lighter-go v1.0.14 (web-wasm/main.wasm), checked against the hash in its main.manifest.json
  signerUrl:'https://cdn.jsdelivr.net/gh/elliottech/lighter-go@v1.0.14/web-wasm/main.wasm',
  signerSha256:'f6bdb169a0ae767f08bb6a2973ef419f602c8561900515d76314c9754756859e',
  // Email/Google sign-in and WalletConnect, through Privy (privy/entry.jsx). The script is fetched only when someone
  // picks one of them, from this repo's dist folder on jsDelivr, and the browser checks it against sri before running it.
  privy:{appId:'cmxn4pl5c03dp0hk34f8bojkz', src:'__PRIVY_SRC__', sri:'__PRIVY_SRI__'}
};

/* ====== data ====== */
const SECN={Majors:'Majors',Stocks:'Stocks',Indices:'Indices',Macro:'Macro',PreIPO:'Pre-IPO',DeFi:'DeFi',Chains:'Chains',AI:'AI',Memes:'Memes',Privacy:'Privacy'};
const SECS=Object.keys(SECN);
const M={},LIST=[];
window.LB_RAW.trim().split('\n').forEach(l=>{
  const [s,sec,p,c24,v,oi,f,cs]=l.split('|');const price=+p;
  const o={s,sec,p:price,c24:+c24,v:+v*1e3,oi:+oi*1e3,f:+f,c:cs.split(',').map(x=>+x/1000*price)};
  M[s]=o;LIST.push(o);
});
const FIELD=window.LB_FIELD;
let LIVE=false,SNAP=new Date(window.LB_SNAP_AT);

/* ====== helpers ====== */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const byVol=()=>[...LIST].sort((a,b)=>b.v-a.v);
const last=a=>a[a.length-1];
function ret(o,d){const c=o.c;d=Math.min(d,c.length-1);return last(c)/c[c.length-1-d]-1}
function rets(o,n){const c=o.c,r=[];for(let i=Math.max(1,c.length-n);i<c.length;i++)r.push(c[i]/c[i-1]-1);return r}
const mean=a=>a.reduce((x,y)=>x+y,0)/(a.length||1);
function sd(a){const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)))}
function corr(a,b){const n=Math.min(a.length,b.length);a=a.slice(-n);b=b.slice(-n);const ma=mean(a),mb=mean(b);let s=0,sa=0,sb=0;for(let i=0;i<n;i++){s+=(a[i]-ma)*(b[i]-mb);sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2}return sa&&sb?s/Math.sqrt(sa*sb):0}
function beta(a,b){const n=Math.min(a.length,b.length);a=a.slice(-n);b=b.slice(-n);const ma=mean(a),mb=mean(b);let s=0,v=0;for(let i=0;i<n;i++){s+=(a[i]-ma)*(b[i]-mb);v+=(b[i]-mb)**2}return v?s/v:0}
function fp(x){const a=Math.abs(x);const d=a>=1000?1:a>=100?2:a>=1?3:a>=.1?4:a>=.01?5:6;return x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})}
function fu(v){const a=Math.abs(v);return (v<0?'−$':'$')+(a>=1e9?(a/1e9).toFixed(1)+'B':a>=1e6?(a/1e6).toFixed(1)+'M':a>=1e3?(a/1e3).toFixed(0)+'K':a.toFixed(0))}
function pc(x,d=1){if(!isFinite(x))return '—';const v=x*100;return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d)+'%'}
function pcl(x,d=1){return `<span class="${x>=0?'pos':'neg'}">${pc(x,d)}</span>`}
const hash=s=>{let h=0;for(const ch of s)h=(h*31+ch.charCodeAt(0))>>>0;return h};
function coin(s,big){const h=hash(s)%360;const t=s.replace(/^1000/,'').slice(0,1);return `<span class="coin${big?' big':''}" style="background:linear-gradient(140deg,hsl(${h} 70% 66%),hsl(${(h+40)%360} 60% 46%))">${esc(t)}</span>`}
function chip(s,side){return `<span class="chip ${side}"><span class="ar">${side==='l'?'↗':'↘'}</span>${coin(s)}${esc(s)}</span>`}
function chips(arr,side){if(!arr.length)return '';if(side==='s'&&arr.length>1)return `<span class="chip s"><span class="ar">↘</span>${arr.map(s=>coin(s)+esc(s)).join(' ')}</span>`;return arr.map(s=>chip(s,side)).join('')}
const D=new Date();
const fmtDay=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short'});
function dayAt(i,len){const d=new Date(SNAP);d.setUTCDate(d.getUTCDate()-(len-1-i));return d}
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),3200)}
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* basket maths: equal-notional legs, value starts at 1 */
function legSeries(syms,n){const ss=syms.map(s=>M[s]).filter(Boolean);if(!ss.length)return null;n=Math.min(n,...ss.map(o=>o.c.length));
  const out=[];for(let i=0;i<n;i++){let v=0;ss.forEach(o=>{const c=o.c.slice(-n);v+=c[i]/c[0]});out.push(v/ss.length)}return out}
function pairSeries(L,S,n,wl,ws){const ls=L.map(s=>M[s]).filter(Boolean),ss=S.map(s=>M[s]).filter(Boolean);if(!ls.length)return null;
  n=Math.min(n,...ls.concat(ss).map(o=>o.c.length));
  wl=wl||ls.map(()=>1/ls.length);ws=ws||ss.map(()=>1/(ss.length||1));
  const out=[];for(let i=0;i<n;i++){let a=0,b=0;ls.forEach((o,k)=>{const c=o.c.slice(-n);a+=wl[k]*(c[i]/c[0]-1)});ss.forEach((o,k)=>{const c=o.c.slice(-n);b+=ws[k]*(c[i]/c[0]-1)});out.push(1+(ss.length?(a-b)/1:a))}return out}
function sideRet(arr,d){if(!arr.length)return 0;return mean(arr.map(s=>ret(M[s],d)))}
function dd(series){let pk=series[0],w=0,wi=0;series.forEach((v,i)=>{pk=Math.max(pk,v);const x=v/pk-1;if(x<w){w=x;wi=i}});return {w,wi}}
function worstDay(series){let w=0;for(let i=1;i<series.length;i++)w=Math.min(w,series[i]/series[i-1]-1);return w}
const sret=series=>series.slice(1).map((v,i)=>v/series[i]-1);

/* ====== ticker ====== */
function renderTape(){const t=byVol().slice(0,20).map(o=>`<span><b>${esc(o.s)}</b><i>${fp(o.p)}</i>${pcl(o.c24/100,2)}</span>`).join('');$('#tape').innerHTML=t+t}

/* ====== router ====== */
const ROUTES=['home','build','ideas','calls','markets','portfolio','positions','docs'];
const RENDER={};let CUR='';
function route(){let h=(location.hash||'#home').slice(1);let sub=null,pr=null;if(h.startsWith('d-')){sub=h;h='docs'}if(h.startsWith('pair/')){pr=parsePair(h.slice(5));h='build';if(pr)setBasket(pr.L,pr.S);else toast('That pair is not on the board');history.replaceState(null,'','#build');document.title='Gapline'}if(!ROUTES.includes(h))h='home';
  $$('.route').forEach(r=>r.classList.toggle('on',r.dataset.route===h));
  $$('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.r===h));
  document.body.classList.toggle('docs',h==='docs');
  closeWay();if(h!=='build')$('#tour').classList.remove('on');
  if(RENDER[h])RENDER[h]();
  CUR=h;
  if(sub){const el=document.getElementById(sub);if(el)setTimeout(()=>el.scrollIntoView({behavior:RM?'auto':'smooth'}),40)}else window.scrollTo(0,0);
  if(pr)setTimeout(openMatch,300);
  if(h==='build')setTimeout(maybeTour,500);
}
addEventListener('hashchange',()=>{closeModal();route()});
function go(h){if(location.hash==='#'+h)route();else location.hash=h}
/* pair links: #pair/NVDA-AMD in the app, gapline.trade/p/NVDA-AMD to share (the worker adds a preview and forwards here) */
function parsePair(str){try{str=decodeURIComponent(str)}catch(e){}const m=String(str).toUpperCase().match(/^([A-Z0-9,+]+)-([A-Z0-9,+]+)$/);if(!m)return null;const side=x=>[...new Set(x.split(/[,+]/).filter(s=>M[s]))].slice(0,4);const L=side(m[1]),S=side(m[2]).filter(s=>!L.includes(s));return L.length&&S.length?{L,S}:null}
const pairPath=(L,S)=>L.join(',')+'-'+S.join(',');
const pairLink=(L,S)=>CONFIG.site+'/p/'+pairPath(L,S);
async function copyText(t,msg){try{await navigator.clipboard.writeText(t);toast(msg||'Copied')}catch(e){toast(t)}}

/* ====== HOME ====== */
const HERO={L:['SPCX'],S:['OPENAI'],n:32,potd:null,user:false};
/* pair of the day: picked once a day from the Ideas board, among pairs where both sides trade $500K+ a day */
const utcDay=()=>new Date().toISOString().slice(0,10);
function pairOfDay(){const day=utcDay(),sv=store.get('gl_potd',null),ok=a=>a&&a.length&&a.every(s=>M[s]);
  if(sv&&sv.day===day&&ok(sv.L)&&ok(sv.S))return sv;
  const liquid=i=>i.L.concat(i.S).every(s=>M[s].v>=5e5);
  const pool=IDEAS.filter(i=>i.type==='price'&&liquid(i)).concat(IDEAS.filter(i=>i.type==='carry'&&liquid(i)));
  const list=pool.length?pool:IDEAS.filter(i=>i.type!=='eyes');if(!list.length)return null;
  const pick=list[Math.floor(Date.now()/864e5)%Math.min(list.length,5)];const r={day,L:pick.L,S:pick.S,type:pick.type};
  if(LIVE)store.set('gl_potd',r);return r}
function syncHero(){const p=pairOfDay();if(!p)return;HERO.potd=p;if(!HERO.user){HERO.L=[...p.L];HERO.S=[...p.S]}}
function heroPick(){
  $('#heroPick').innerHTML=`${chips(HERO.L,'l')}<span class="vs">against</span>${chips(HERO.S,'s')}<button class="sw" id="hSw" aria-label="Swap sides"><svg><use href="#i-swap"/></svg></button><button class="btn sig" id="hGo">Start trading →</button>`;
  $('#hSw').onclick=()=>{[HERO.L,HERO.S]=[HERO.S,HERO.L];HERO.user=true;renderHome(true)};
  const pd=HERO.potd,same=pd&&HERO.L.join()===pd.L.join()&&HERO.S.join()===pd.S.join(),flip=pd&&HERO.L.join()===pd.S.join()&&HERO.S.join()===pd.L.join();
  $('#potdTag').innerHTML=pd&&(same||flip)?`<span class="potd"><i></i>${same?'Pair of the day':'Pair of the day, flipped'} · ${fmtDay(new Date())}</span><button class="potdl" id="potdCopy">Copy link</button>`:'';
  if($('#potdCopy'))$('#potdCopy').onclick=()=>copyText(pairLink(HERO.L,HERO.S),'Pair link copied');
  $('#hGo').onclick=()=>{setBasket(HERO.L,HERO.S);go('build');setTimeout(openMatch,350)};
}
let heroAnim=0;
function heroChart(){
  const cv=$('#heroCanvas'),box=$('#hcFig');const W=box.clientWidth,H=box.clientHeight;if(!W)return;
  const dpr=devicePixelRatio||1;cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
  const n=HERO.n;const P=pairSeries(HERO.L,HERO.S,n),L=legSeries(HERO.L,n),S=legSeries(HERO.S,n);const len=P.length;
  const all=P.concat(L,S);const lo=Math.min(...all),hi=Math.max(...all);const pad=18;
  const X=i=>i/(len-1)*W,Y=v=>pad+(hi-v)/(hi-lo||1)*(H-pad*2);
  const {wi}=dd(P);
  $('#hcChips').innerHTML=chips(HERO.L,'l')+chips(HERO.S,'s');
  $('#hcRange').textContent=fmtDay(dayAt(0,len))+' to '+fmtDay(dayAt(len-1,len));
  const tag=$('#hcTag');tag.textContent=fmtDay(dayAt(wi,len));tag.style.left=X(wi)+'px';tag.style.top=(Y(P[wi])+10)+'px';
  const t0=performance.now();cancelAnimationFrame(heroAnim);
  const line=(arr,col,w,prog)=>{g.beginPath();const m=Math.max(1,Math.floor((len-1)*prog));for(let i=0;i<=m;i++){const x=X(i),y=Y(arr[i]);i?g.lineTo(x,y):g.moveTo(x,y)}g.strokeStyle=col;g.lineWidth=w;g.lineJoin='round';g.stroke();return m};
  function frame(now){const prog=RM?1:clamp((now-t0)/1500,0,1);const e=1-Math.pow(1-prog,3);const tt=now/1000;
    g.clearRect(0,0,W,H);
    // grid
    g.strokeStyle='rgba(200,255,230,.05)';g.lineWidth=1;for(let k=1;k<4;k++){const y=H*k/4;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
    // aurora above basket line
    const m=Math.max(1,Math.floor((len-1)*e));
    for(let i=0;i<=m;i++){const x=X(i),y=Y(P[i]);const a=(.08+.07*Math.sin(tt*1.3+i*.55))*(i/m*.7+.3);const gr=g.createLinearGradient(0,y-90,0,y);gr.addColorStop(0,'rgba(79,209,255,0)');gr.addColorStop(.55,`rgba(79,209,255,${a*.6})`);gr.addColorStop(1,`rgba(255,154,60,${a*1.6})`);g.fillStyle=gr;g.fillRect(x-W/len/2,y-90,W/len+1,90)}
    // area under basket
    g.beginPath();for(let i=0;i<=m;i++){const x=X(i),y=Y(P[i]);i?g.lineTo(x,y):g.moveTo(x,y)}g.lineTo(X(m),H);g.lineTo(0,H);g.closePath();
    const ag=g.createLinearGradient(0,0,0,H);ag.addColorStop(0,'rgba(255,154,60,.18)');ag.addColorStop(1,'rgba(255,154,60,0)');g.fillStyle=ag;g.fill();
    line(S,'rgba(79,209,255,.85)',1.4,e);
    line(L,'rgba(255,190,130,.55)',1.2,e);
    g.save();g.shadowColor='rgba(255,154,60,.9)';g.shadowBlur=16;line(P,'#ff9a3c',2.2,e);g.restore();
    line(P,'#ffd2a6',1,e);
    if(prog>=1){ // worst marker + ends
      const x=X(wi),y=Y(P[wi]);g.setLineDash([2,3]);g.strokeStyle='rgba(255,107,129,.7)';g.beginPath();g.moveTo(x,pad-8);g.lineTo(x,y);g.stroke();g.setLineDash([]);
      g.fillStyle='#ff6b81';g.beginPath();g.arc(x,y,3.5,0,7);g.fill();tag.style.opacity=1;
      [[P,'#ffd2a6'],[L,'#ffbe82'],[S,'#4fd1ff']].forEach(([a,c])=>{g.fillStyle=c;g.shadowColor=c;g.shadowBlur=10;g.beginPath();g.arc(X(len-1)-3,Y(last(a)),3,0,7);g.fill();g.shadowBlur=0});
    }
    if(!RM&&CUR==='home')heroAnim=requestAnimationFrame(frame);
  }
  tag.style.opacity=0;heroAnim=requestAnimationFrame(frame);
  const st=[['Worst',dd(P).w,'neg',null],['Basket',last(P)-1,'pos','#ff9a3c'],[HERO.L.join(' ')+' alone',last(L)-1,'',"#ffbe82"],[HERO.S.join(' '),last(S)-1,'','#4fd1ff']];
  $('#hcStats').innerHTML=st.map(([k,v,c,col])=>`<div><div class="k">${col?`<i style="background:${col}"></i>`:''}${esc(k)}</div><div class="v ${c||(v>=0?'pos':'')}">${pc(v)}</div></div>`).join('');
}

/* field ridge */
const FD={cat:'perps',met:'fees',t0:0,raf:0};
function fieldData(){const rows=FIELD[FD.cat].map(r=>({n:r[0],t:r[1],v:FD.met==='fees'?r[2]:r[3]}));return rows}
function fieldDraw(){
  const box=$('#fdFig'),cv=$('#fdCanvas');const W=box.clientWidth,H=box.clientHeight;if(!W)return;const dpr=devicePixelRatio||1;cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
  const rows=fieldData();const lead=rows.reduce((a,b)=>b.v>a.v?b:a);const max=lead.v||1;
  const order=[rows[1],rows[0],rows[2],rows[3],rows[4],rows[5]].filter(Boolean);// leader second from left like a skyline
  const xs=order.map((r,i)=>W*(.1+.8*i/(order.length-1)));
  const base=H-26;
  const shorts=new Set(rows.filter(r=>r!==lead&&r.t&&r.t!==lead.t).slice(0,2).map(r=>r.n));
  const peaks=order.map((r,i)=>({r,x:xs[i],h:Math.sqrt(r.v/max)*(H-92)+6,role:r===lead?'l':shorts.has(r.n)?'s':'n',w:r===lead?W*.085:W*.05}));
  // labels
  $('#fdFig').querySelectorAll('.pk').forEach(e=>e.remove());
  peaks.forEach((p,i)=>{if(W<560&&p.role==='n')return;const d=document.createElement('div');d.className='pk';d.style.left=p.x+'px';d.style.top=(base-p.h-10)+'px';d.style.animationDelay=(.15+i*.07)+'s';
    d.innerHTML=(p.role==='l'?'<div class="tg l">↗ Long</div>':p.role==='s'?'<div class="tg s">↘ Short</div>':'')+`<div class="nm">${p.r.t?coin(p.r.t):''}${esc(p.r.n)}</div><div class="vl">$${p.r.v.toFixed(1)}M</div>`;box.appendChild(d)});
  const prof=x=>{let y=0;peaks.forEach(p=>{const d=Math.abs(x-p.x);if(p.role==='l'){y=Math.max(y,p.h*Math.max(0,1-d/p.w))}else{y=Math.max(y,p.h*Math.exp(-(d*d)/(2*(p.w*.5)**2)))}});return y+4+3*Math.sin(x*.045)+2*Math.sin(x*.13)};
  FD.t0=performance.now();cancelAnimationFrame(FD.raf);
  const off=document.createElement('canvas');off.width=W*dpr;off.height=H*dpr;const og=off.getContext('2d');og.setTransform(dpr,0,0,dpr,0,0);let baked=false;
  function ridgeTo(c,e){ // body + ridge stroke coloured by the nearest peak's side
    c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x+=3)c.lineTo(x,base-prof(x)*e);c.lineTo(W,H);c.closePath();const bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#16241f');bg.addColorStop(1,'#0b1312');c.fillStyle=bg;c.fill();
    for(let x=0;x<W;x+=3){const near=peaks.reduce((a,p)=>Math.abs(p.x-x)<Math.abs(a.x-x)?p:a);const d=Math.abs(near.x-x);const inf=clamp(1-d/(near.w*1.25),0,1);
      const col=near.role==='l'?`rgba(255,${154+60*(1-inf)|0},${60+120*(1-inf)|0},${.35+.65*inf})`:near.role==='s'?`rgba(79,209,255,${.3+.6*inf})`:'rgba(200,255,230,.22)';
      c.beginPath();c.moveTo(x,base-prof(x)*e);c.lineTo(x+3,base-prof(x+3)*e);c.strokeStyle=col;c.lineWidth=near.role!=='n'&&inf>.2?2:1.2;if(near.role!=='n'&&inf>.3){c.shadowColor=col;c.shadowBlur=12}else c.shadowBlur=0;c.stroke()}
    c.shadowBlur=0}
  function frame(now){const k=RM?1:clamp((now-FD.t0)/1100,0,1);const e=1-Math.pow(1-k,3);const tt=now/1000;g.clearRect(0,0,W,H);
    peaks.forEach(p=>{if(p.role==='n')return;const c=p.role==='l'?'255,154,60':'79,209,255';const yy=base-p.h*e;const br=.75+.25*Math.sin(tt*1.6+p.x);const rg=g.createRadialGradient(p.x,yy+40,4,p.x,yy+40,p.role==='l'?170:110);rg.addColorStop(0,`rgba(${c},${.32*br})`);rg.addColorStop(1,`rgba(${c},0)`);g.fillStyle=rg;g.fillRect(0,0,W,H)});
    if(k<1)ridgeTo(g,e);else{if(!baked){ridgeTo(og,1);baked=true}g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(off,0,0);g.restore()}
    if(!RM&&CUR==='home')FD.raf=requestAnimationFrame(frame);
  }
  FD.raf=requestAnimationFrame(frame);
  // thesis
  const tot=rows.reduce((a,b)=>a+b.v,0);const rowsF=FIELD[FD.cat].map(r=>r[2]),rowsR=FIELD[FD.cat].map(r=>r[3]);
  const li=FIELD[FD.cat].findIndex(r=>r[0]===lead.n);
  const shF=rowsF[li]/rowsF.reduce((a,b)=>a+b,0),shR=rowsR[li]/(rowsR.reduce((a,b)=>a+b,0)||1);
  FD.L=lead.t?[lead.t]:[];FD.S=[...new Set(rows.filter(r=>shorts.has(r.n)).map(r=>r.t))];
  $('#fdThesis').innerHTML=`${esc(lead.n)} takes <em>${Math.round(shF*100)}%</em> of the field's fees and keeps <em>${Math.round(shR*100)}%</em> of its revenue`;
  $('#fdChips').innerHTML=chips(FD.L,'l')+chips(FD.S,'s');
  const seg=(vals)=>{const t=vals.reduce((a,b)=>a+b,0)||1;const s=vals.map(v=>v/t);const sorted=s.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]);const a=sorted[0],b=sorted[1],rest=1-a[0]-b[0];
    return `<div class="bars"><div class="a" style="width:${a[0]*100}%">${esc(FIELD[FD.cat][a[1]][0])} ${Math.round(a[0]*100)}%</div><div class="b" style="width:${b[0]*100}%">${Math.round(b[0]*100)}%</div><div class="c" style="width:${rest*100}%">${Math.round(rest*100)}%</div></div>`};
  $('#fdShares').innerHTML=`<span>Fees, 30 days</span>${seg(rowsF)}<span>Revenue, 30 days</span>${seg(rowsR)}`;
  $('#fdLegend').innerHTML=`<span><i style="background:rgba(var(--down-rgb),.5)"></i>Second</span><span><i style="background:rgba(var(--down-rgb),.25)"></i>The rest</span><span>DefiLlama, 30 days to 6 Dec</span>`;
}

/* ideas engine (shared by home + ideas page) */
/* ====== live burn counter: the $GAPL held by the dead address, read from Robinhood Chain ====== */
const BURN={v:null};
async function burnRead(){if(!CONFIG.contract||!CONFIG.dead)return;try{const data='0x70a08231'+CONFIG.dead.slice(2).toLowerCase().padStart(64,'0');
  const j=await (await fetch(CONFIG.rpc,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_call',params:[{to:CONFIG.contract,data},'latest']})})).json();
  if(!j||!j.result||j.result==='0x')return;BURN.v=Number(BigInt(j.result)/10n**12n)/1e6;renderBurn()}catch(e){}}
function renderBurn(){if(BURN.v==null)return;const t=Math.round(BURN.v).toLocaleString('en-US');$$('[data-burn]').forEach(e=>e.textContent=t);$$('[data-burnwrap]').forEach(e=>e.hidden=false)}

let IDEAS=[];
function buildIdeas(){
  const out=[];const btc=M.BTC;
  const carryOf=(L,S)=>((S.f||0)-(L.f||0))/2/100;
  const pairStats=(L,S)=>{const p=pairSeries([L.s],[S.s],31);const c=corr(rets(L,30),rets(S,30));return {wd:worstDay(p),r30:last(p)-1,r7:ret(L,7)-ret(S,7),c,carry:carryOf(L,S)}};
  // PRICE: sector leader vs laggard on 7d
  SECS.forEach(sec=>{const xs=LIST.filter(o=>o.sec===sec&&o.c.length>8);if(xs.length<2)return;const s=[...xs].sort((a,b)=>ret(b,7)-ret(a,7));const L=s[0],S=last(s);const ps=pairStats(L,S);
    out.push({type:'price',sec,L:[L.s],S:[S.s],...ps,gap:ret(L,7)-ret(S,7),
      why:`${L.s} led ${SECN[sec]} this week, <b>${pc(ret(L,7)-ret(S,7))}</b> ahead of ${S.s}. The pair bets the gap stays open.`,
      risk:`${L.s} moved ${pc(ret(L,30))} over 30 days and the pair's worst day was ${pc(ps.wd)}. Gaps this size can close as fast as they opened.`})});
  // CARRY: same-sector pairs that move together where funding pays
  SECS.forEach(sec=>{const xs=LIST.filter(o=>o.sec===sec&&o.c.length>20);for(const a of xs)for(const b of xs){if(a===b)continue;const cr=corr(rets(a,30),rets(b,30));const cy=carryOf(a,b);if(cr>.6&&cy>.04){const ps=pairStats(a,b);
      out.push({type:'carry',sec,L:[a.s],S:[b.s],...ps,score:cy*cr,
        why:`Funding pays this pair <b>${(cy*100).toFixed(1)}%</b> a year at half on each side, and the two move together (${cr.toFixed(2)}). The pair bets on collecting funding while price stays close.`,
        risk:`The pair moved ${pc(ps.r30)} over 30 days and its worst day was ${pc(ps.wd)}, so price can outrun the carry.`})}}});
  // EYES ON: 24h spikes measured against BTC
  LIST.forEach(o=>{if(o.s==='BTC'||o.c.length<20||sd(rets(o,30))<.003)return;const z=(o.c24/100)/(sd(rets(o,30))||1);if(Math.abs(z)<2)return;const up=o.c24>0;const ref=o.sec==='Macro'||o.sec==='Indices'||o.sec==='Stocks'?M.SPY:btc;if(o===ref)return;const L=up?o:ref,S=up?ref:o;const ps=pairStats(L,S);
    out.push({type:'eyes',sec:o.sec,L:[L.s],S:[S.s],...ps,z,
      why:`${o.s} moved <b>${pc(o.c24/100)}</b> in a day, ${Math.abs(z).toFixed(1)}σ past its usual daily swing. ${up?'Long it':'Short it'} against ${ref.s} to keep the move and drop the market.`,
      risk:`${o.s} is ${pc(ret(o,30))} over 30 days. A spike describes now, not next, and the pair's worst day was ${pc(ps.wd)}.`})});
  // FUNDING spikes: where funding pays one side a lot
  LIST.forEach(o=>{if(Math.abs(o.f-10.5)<60||o.c.length<20)return;const ref=o.sec==='Macro'||o.sec==='Indices'||o.sec==='Stocks'||o.sec==='PreIPO'?M.SPY:M.BTC;if(o===ref)return;const longIt=o.f<0;const L=longIt?o:ref,S=longIt?ref:o;const ps=pairStats(L,S);
    out.push({type:'eyes',sec:o.sec,L:[L.s],S:[S.s],...ps,z:0,funding:o.f,
      why:`${o.s} funding sits at <b>${o.f.toFixed(1)}%</b> a year, so ${o.f<0?'shorts pay longs':'longs pay shorts'}. ${longIt?'Long':'Short'} ${o.s} against ${ref.s} collects that while the two move together.`,
      risk:`${o.s} moved ${pc(ret(o,7))} on the week and the pair's worst day in 30 was ${pc(ps.wd)}. Funding can flip in hours.`})});
  const pr=out.filter(i=>i.type==='price').sort((a,b)=>b.gap-a.gap);
  const ca=out.filter(i=>i.type==='carry').sort((a,b)=>b.score-a.score);const seen=new Set(),seenL={};const ca2=ca.filter(i=>{const k=[i.L[0],i.S[0]].sort().join();if(seen.has(k)||(seenL[i.L[0]]||0)>=2)return false;seen.add(k);seenL[i.L[0]]=(seenL[i.L[0]]||0)+1;return true}).sort((a,b)=>(seenL[a.L[0]]>1)-(seenL[b.L[0]]>1)).slice(0,6);
  const ey=out.filter(i=>i.type==='eyes').sort((a,b)=>Math.abs(b.funding||0)/50+Math.abs(b.z||0)-(Math.abs(a.funding||0)/50+Math.abs(a.z||0))).slice(0,8);
  IDEAS=[...ey,...pr,...ca2];
}
function homeIdeas(){
  const pick=[IDEAS.find(i=>i.type==='price'),IDEAS.find(i=>i.type==='eyes'),IDEAS.find(i=>i.type==='carry')].filter(Boolean);
  const nm={price:'Price',carry:'Carry',eyes:'Eyes on'};
  $('#homeIdeas').innerHTML=pick.map((i,k)=>`<div class="irow" data-k="${IDEAS.indexOf(i)}"><div><div class="lbl">${nm[i.type]}</div><div style="display:flex;gap:4px;flex-wrap:wrap">${chips(i.L,'l')}${chips(i.S,'s')}</div></div><div class="why">${i.why.split('. ')[0]}.</div><div class="n"><small>Worst day</small><div class="neg">${pc(i.wd)}</div></div><div class="n"><small>30 days</small><div class="${i.r30>=0?'pos':'neg'}">${pc(i.r30)}</div></div></div>`).join('');
  $$('#homeIdeas .irow').forEach(r=>r.onclick=()=>{const i=IDEAS[+r.dataset.k];setBasket(i.L,i.S);go('build');setTimeout(openMatch,350)});
  $('#ideaCount').textContent=IDEAS.length+' ideas';
}
function homeCall(){
  const p=pairSeries(FD.L,FD.S,31)||[1,1];
  $('#homeCall').innerHTML=`<div class="who"><span class="av"></span><div><b>Call it</b><small>Example of a published call</small></div></div><p>${$('#fdThesis').textContent}. The rest are priced as if they will catch up.</p><div class="row">${chips(FD.L,'l')}${chips(FD.S,'s')}</div><div class="mini"><svg class="cv" id="callSvg"></svg></div><div class="two"><div><small>Worst</small><div class="neg">${pc(dd(p).w)}</div></div><div><small>30 days</small><div class="${last(p)>=1?'pos':'neg'}">${pc(last(p)-1)}</div></div></div><div class="acts"><button class="btn ghost" id="callIt">Call it</button><button class="btn sig" id="callTrade">Trade it</button></div>`;
  spark($('#callSvg'),p,'#ff9a3c',true);
  $('#callIt').onclick=()=>openCallComposer(FD.L,FD.S);
  $('#callTrade').onclick=()=>{setBasket(FD.L,FD.S);go('build');setTimeout(openMatch,350)};
}
function spark(svg,arr,col,area){const draw=()=>{const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const lo=Math.min(...arr),hi=Math.max(...arr);const pts=arr.map((v,i)=>[i/(arr.length-1)*W,4+(hi-v)/(hi-lo||1)*(H-8)]);const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');const id='g'+Math.random().toString(36).slice(2,7);
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=`<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${area?`<path d="${d}L${W} ${H}L0 ${H}Z" fill="url(#${id})"/>`:''}<path d="${d}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round" style="filter:drop-shadow(0 0 5px ${col})"/><circle cx="${last(pts)[0]-2}" cy="${last(pts)[1]}" r="2.8" fill="${col}"/>`};draw();if(!svg._ro){svg._ro=new ResizeObserver(draw);svg._ro.observe(svg)}else{svg._ro.disconnect();svg._ro=new ResizeObserver(draw);svg._ro.observe(svg)}}
function stepper(){
  const p=FD;const fees=FIELD[p.cat].map(r=>r[2]),rv=FIELD[p.cat].map(r=>r[3]);const li=FIELD[p.cat].findIndex(r=>r[1]===p.L[0]);const sf=fees[li]/fees.reduce((a,b)=>a+b,0),sr=rv[li]/(rv.reduce((a,b)=>a+b,0)||1);
  const legs=[[p.L[0],'l',p.S.length?50:100]].concat(p.S.map(s=>[s,'s',50/p.S.length]));
  $('#stepper').innerHTML=`<div class="track"><span class="fill" id="stFill"></span>${[0,1,2,3].map(i=>`<i style="left:${i*33.33}%"></i>`).join('')}</div><div class="cols">
   <div><div class="lbl">Thesis</div><div style="font-weight:600;font-size:14px;line-height:1.4">${$('#fdThesis').innerHTML}</div></div>
   <div><div class="lbl">Evidence</div><div class="note">Fees, 30 days</div><div class="mbar"><div style="width:${sf*100}%">${Math.round(sf*100)}%</div></div><div class="note">Revenue, 30 days</div><div class="mbar"><div style="width:${sr*100}%">${Math.round(sr*100)}%</div></div></div>
   <div><div class="lbl">Basket</div>${legs.map(([s,sd,w])=>`<div class="leg">${chip(s,sd)}<b class="mono">${Math.round(w)}%</b></div>`).join('')}</div>
   <div><div class="lbl">Exits on $1,000</div><div class="leg"><span>Stop <span class="mut">−10%</span></span><b class="mono neg">−$100.00</b></div><div class="leg"><span>Target <span class="mut">+20%</span></span><b class="mono pos">+$200.00</b></div><div class="leg"><span>Then</span><button class="btn sig sm" id="stOpen">Open</button></div></div></div>`;
  $('#stOpen').onclick=()=>{setBasket(p.L,p.S);go('build');setTimeout(openMatch,350)};
  const cols=$$('#stepper .cols>div'),dots=$$('#stepper .track i');let k=0;cols.forEach(c=>c.classList.add('off'));
  const tick=()=>{if(k>3)return;dots[k].classList.add('on');cols[k].classList.remove('off');$('#stFill').style.width=(k*33.33)+'%';k++;setTimeout(tick,650)};
  const io=new IntersectionObserver(es=>{if(es[0].isIntersecting){tick();io.disconnect()}},{threshold:.4});io.observe($('#stepper'));
}
function renderHome(soft){syncHero();heroPick();heroChart();if(!soft){fieldDraw();homeIdeas();homeCall();stepper();renderAccount()}else{homeIdeas()}}
RENDER.home=()=>renderHome();
$('#fdCat').onclick=e=>{const b=e.target.closest('button');if(!b||!b.dataset.v)return;FD.cat=b.dataset.v;$$('#fdCat button').forEach(x=>x.classList.toggle('on',x===b));fieldDraw();homeCall();stepper()};
$('#fdMet').onclick=e=>{const b=e.target.closest('button');if(!b||!b.dataset.v)return;FD.met=b.dataset.v;$$('#fdMet button').forEach(x=>x.classList.toggle('on',x===b));fieldDraw()};
$('#fdTrade').onclick=()=>{setBasket(FD.L,FD.S);go('build');setTimeout(openMatch,350)};
$('#caCopy').onclick=async()=>{if(!CONFIG.contract){toast('The $GAPL contract posts at launch.');return}try{await navigator.clipboard.writeText(CONFIG.contract);toast('Contract copied')}catch(e){toast(CONFIG.contract)}};

/* ====== connect overlay ====== */
function wayBg(){const svg=$('#wayBg');const layers=[['#0f1c19',.55,.9],['#0c1715',.42,.7],['#0a1311',.3,.5]];let h='';
  layers.forEach(([c,amp,base],k)=>{let d='M0 600';for(let x=0;x<=1200;x+=20){const y=600*base-amp*140*(Math.sin(x*.006+k*2)+.6*Math.sin(x*.017+k)+.3*Math.sin(x*.05+k*3))-k*30;d+=` L${x} ${y.toFixed(1)}`}h+=`<path d="${d} L1200 600Z" fill="${c}"/>`});
  const path=[[0,470],[90,452],[180,440],[260,430],[330,415],[400,380],[470,360],[520,385],[600,305],[660,330],[760,235],[830,300],[880,280],[960,170],[1010,230],[1080,255],[1200,240]];
  const pd=path.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' ');
  h+=`<defs><filter id="wglow"><feGaussianBlur stdDeviation="5"/></filter><radialGradient id="wsky" cx=".85" cy="0" r=".8"><stop offset="0" stop-color="rgba(255,154,60,.18)"/><stop offset="1" stop-color="rgba(255,154,60,0)"/></radialGradient></defs><rect width="1200" height="600" fill="url(#wsky)"/>`;
  h+=`<path d="${pd} L1200 600 L0 600Z" fill="#0d1816"/><path d="${pd}" fill="none" stroke="rgba(200,255,230,.18)" stroke-width="1.2"/>`;
  h+=`<path d="M0 470 L90 452 L180 440 L260 430 L330 415 L400 380 L470 360 L520 385 L600 305" fill="none" stroke="var(--up)" stroke-width="6" opacity=".45" filter="url(#wglow)"/><path class="draw" d="M0 470 L90 452 L180 440 L260 430 L330 415 L400 380 L470 360 L520 385 L600 305" fill="none" stroke="var(--up)" stroke-width="2"/>`;
  svg.innerHTML=h;
  $('#wayPl').innerHTML=[[50,51,'Fund','USDG → Lighter','from Robinhood Chain'],[63.3,39,'Enable','One signature','a key that trades; withdrawals go only to you'],[80,28,'Trade','Your first basket','']].map(([x,y,a,b,c],i)=>`<div class="pl" style="left:${x}%;top:${y}%;animation-delay:${.3+i*.2}s"><b>${a}</b>${b}${c?'<br><span style="font-size:11px">'+c+'</span>':''}</div>`).join('');
}
function openWay(){const w=$('#wayo');if(!w._b){wayBg();w._b=1}FUNDMODE=false;renderAccount();w.classList.add('on');
  // no browser wallet on this device (most phones): start loading Email/Google and WalletConnect right away
  if(!LX.addr&&!PROVS.length&&!window.ethereum)privy().catch(()=>{})}
function closeWay(){$('#wayo').classList.remove('on')}
$('#wayX').onclick=closeWay;
document.addEventListener('click',e=>{if(e.target.closest('a[href^="#"]'))closeWay()});
$('#connectBtn').onclick=()=>openWay();
document.addEventListener('click',e=>{const n=e.target.closest('[data-need="connect"]');if(n){e.preventDefault();if(LX.ready&&n.dataset.go){go(n.dataset.go);return}if(LX.ready)go('build');else openWay()}});
