/* Settings: theme, map pointer, square labels checkbox (names, roads and borders are in js/map/layers.js) */
/* ---------- theme: light by default, whatever the phone or computer is set to ---------- */
function setTheme(t,init){
  document.documentElement.dataset.theme=t==='auto'?'':t;
  $('csm').content=t==='light'?'only light':t==='dark'?'dark':'light dark';
  [...$('thm').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));
  try{localStorage.setItem('digipin-theme',t)}catch(e){}
  if(!init&&layer!=='sat')applyStyle();
}
$('thm').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setTheme(b.dataset.t)});
{let t='light';try{t=localStorage.getItem('digipin-theme')||t}catch(e){}setTheme(['light','dark','auto'].includes(t)?t:'light',true)}
/* ---------- map pointer choice ---------- */
function setCur(c){document.documentElement.style.setProperty('--cur',c);[...$('cur').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===c));try{localStorage.setItem('digipin-cursor',c)}catch(e){}}
$('cur').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setCur(b.dataset.c)});
{let c='crosshair';try{c=localStorage.getItem('digipin-cursor')||c}catch(e){}setCur(['crosshair','pointer','default'].includes(c)?c:'crosshair')}
var showLabels=true;try{showLabels=localStorage.getItem('digipin-labels')!=='off'}catch(e){}
$('lblChk').checked=showLabels;$('lblChk').addEventListener('change',e=>{showLabels=e.target.checked;try{localStorage.setItem('digipin-labels',showLabels?'on':'off')}catch(e){}});
