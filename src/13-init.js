/* ====== init ====== */
function init(){
  $('#caText').textContent=CONFIG.contract||'Contract posts at launch';
  document.querySelectorAll('[data-link]').forEach(a=>{const u=CONFIG.links[a.dataset.link];if(u){a.href=u;a.hidden=false}else a.hidden=true});
  renderTape();buildIdeas();route();
  let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(CUR==='home'){heroChart();fieldDraw()}if(CUR==='build')ridge()},150)});
  live().then(ok=>{if(ok)setInterval(live,20000)});
  autoReconnect();renderHolder();
  burnRead();setInterval(burnRead,60000);
  $('#holderBadge').onclick=openPerks;
  document.addEventListener('click',e=>{const b=e.target.closest('[data-perks]');if(b){e.preventDefault();openPerks()}});
  setInterval(()=>{if(LX.ready&&(CUR==='positions'||CUR==='portfolio')&&!LX.busy&&!$('#mdl').classList.contains('on'))RENDER[CUR]()},15000);
}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(init);else init();
})();
