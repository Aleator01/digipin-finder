/* Settings: theme, map pointer, satellite labels/roads/borders, square labels checkbox */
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
$('satLabChk').checked=satLabels;$('satRoadChk').checked=satRoads;
$('satLabChk').addEventListener('change',e=>{satLabels=e.target.checked;try{localStorage.setItem('digipin-sat-labels',satLabels?'1':'0')}catch(x){}satVis()});
$('satRoadChk').addEventListener('change',e=>{satRoads=e.target.checked;try{localStorage.setItem('digipin-sat-roads',satRoads?'1':'0')}catch(x){}satVis()});
$('satBorChk').checked=satBorders;$('satBorChk').addEventListener('change',e=>{satBorders=e.target.checked;try{localStorage.setItem('digipin-sat-borders',satBorders?'1':'0')}catch(x){}satVis()});
var showLabels=true;try{showLabels=localStorage.getItem('digipin-labels')!=='off'}catch(e){}
$('lblChk').checked=showLabels;$('lblChk').addEventListener('change',e=>{showLabels=e.target.checked;try{localStorage.setItem('digipin-labels',showLabels?'on':'off')}catch(e){}});
