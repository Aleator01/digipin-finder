/* Clear marker and Recent history */
/* ---------- clear marker, recent history ---------- */
const status0=$('status').innerHTML;
function clearMarker(){
  curPlace=null;$('place').hidden=true;$('place').innerHTML='';
  ++RUN;swStop(true);swQuiet=false;running=false;interact(true);camFx=null;hl=null;brackets=lockFx=null;fx.gray=fx.blur=0;fx.bright=1;pinDrop=0;pinBlink=null;
  path=null;pin=null;locked=0;gridB=B;prevB=null;gridA=1;
  $('vig').style.opacity=0;hud('');resetPanel();setRung(-1);$('drumwin').classList.remove('show');$('runbar').hidden=true;
  $('copy').disabled=$('clear').disabled=$('bmSave').disabled=true;$('share').disabled=$('copyCode').disabled=$('copyText').disabled=$('qrBtn').disabled=true;$('qrBox').hidden=true;$('qrBtn').setAttribute('aria-expanded',false);
  $('shareTxt').textContent='Find a DIGIPIN first, then share it here.';$('shareNote').textContent='';status(status0);
}
$('clear').addEventListener('click',clearMarker);$('clear2').addEventListener('click',clearMarker);
let hist=[];try{hist=JSON.parse(localStorage.getItem('digipin-history')||'[]');if(!Array.isArray(hist))hist=[]}catch(e){hist=[]}
const histStore=()=>{try{localStorage.setItem('digipin-history',JSON.stringify(hist))}catch(e){}};
const when=t=>{const d=new Date(t);return d.toLocaleDateString(undefined,{day:'numeric',month:'short'})+' '+d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})};
function histRender(){$('histClear').hidden=!hist.length;$('histList').innerHTML=hist.length?hist.map((h,i)=>`<li><button class="go" data-i="${i}" title="Go to ${esc(disp(h.code))}"><b>${DSYM}${esc(disp(h.code))}</b><small>${h.place?esc(h.place.full)+' · ':''}${h.lat.toFixed(5)}, ${h.lon.toFixed(5)} · ${when(h.t)}</small></button><button class="sv" data-i="${i}" aria-label="Save ${esc(disp(h.code))} to saved places" title="Save to saved places">☆</button></li>`).join(''):'<li class="none">Codes you find show up here.</li>'}
function histAdd(){if(!path||!last)return;const code=fmt(path);hist=hist.filter(h=>h.code!==code);
  hist.unshift({code,lat:last[0],lon:last[1],n:last[2],t:Date.now()});hist=hist.slice(0,20);histStore();histRender()}
$('histList').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const h=hist[+t.dataset.i];if(!h)return;
  if(t.classList.contains('go'))pick(h.lat,h.lon,null,h.n);
  else if(t.classList.contains('sv')){if(!bms.some(b=>bmSame(b,h.lat,h.lon,h.n)))bms.unshift({name:h.place&&h.place.title||h.code,code:h.code,lat:h.lat,lon:h.lon,n:h.n,place:h.place||null});bmStore();bmRender();t.textContent='★';t.title='Saved'}});
$('histClear').addEventListener('click',()=>{hist=[];histStore();histRender()});
