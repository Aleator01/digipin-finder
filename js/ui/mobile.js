/* Phones: drawer behind the burger menu, code/place bars on the map, layers button */
/* ---------- phones: the side panel is a drawer behind ☰, and the DIGIPIN and place name sit on the map ---------- */
var mq=matchMedia('(max-width:820px)');const sideEl=$('side');
function drawer(open){$('burger').innerHTML=open?'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>':'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';sideEl.classList.toggle('open',open);$('scrim').hidden=!open;$('burger').setAttribute('aria-expanded',open);$('burger').setAttribute('aria-label',open?'Close the menu':'Open the menu')}
$('burger').onclick=()=>drawer(!sideEl.classList.contains('open'));$('scrim').onclick=()=>drawer(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sideEl.classList.contains('open'))drawer(false)});
function mobLayout(){const m=mq.matches;if(m){fig.appendChild($('code'));fig.appendChild($('place'))}else{sideEl.insertBefore($('place'),$('status'));sideEl.insertBefore($('code'),$('place'));drawer(false)}}
mq.addEventListener('change',mobLayout);mobLayout();
$('code').addEventListener('click',()=>{if(!mq.matches||!path||running)return;$('copy').click();const h=$('hint');h.textContent='DIGIPIN copied';h.style.opacity=1;setTimeout(()=>{if(h.textContent==='DIGIPIN copied')h.style.opacity=0},1500)});
$('lyT').onclick=()=>{if(prov==='vt'&&layer==='map'){const h=$('hint');h.textContent='Satellite needs OpenFreeMap as the map provider (menu → Settings)';h.style.opacity=1;setTimeout(()=>h.style.opacity=0,3000);return}setLayer(layer==='map'?'sat':'map');$('lyT').setAttribute('aria-label',layer==='map'?'Switch to satellite':'Switch to map')};
