/* Saved places */
let bms=[];try{bms=JSON.parse(localStorage.getItem('digipin-bookmarks')||'[]');if(!Array.isArray(bms))bms=[]}catch(e){bms=[]}
const bmStore=()=>{try{localStorage.setItem('digipin-bookmarks',JSON.stringify(bms))}catch(e){}};
function bmRender(){$('bmList').innerHTML=bms.length?bms.map((b,i)=>`<li><button class="go" data-i="${i}" title="Go to ${esc(disp(b.code))}"><b>${esc(b.name)}</b><small>${DSYM}${esc(disp(b.code))}${b.place?' · '+esc(b.place.full):''}</small></button><button class="ren" data-i="${i}" aria-label="Rename ${esc(b.name)}" title="Rename">✎</button><button class="del" data-i="${i}" aria-label="Delete ${esc(b.name)}" title="Delete">×</button></li>`).join(''):'<li class="none">Nothing saved yet. Find a DIGIPIN, then name it and press Save.</li>'}
/* the same spot is saved once: same level and coordinates within about 0.1 m (so finer coordinates later still count as different places) */
const bmSame=(b,lat,lon,n)=>b.n===n&&Math.abs(b.lat-lat)<1e-6&&Math.abs(b.lon-lon)<1e-6;
function bmDup(lat,lon,n){const i=bms.findIndex(b=>bmSame(b,lat,lon,n));if(i<0)return false;
  $('saved').open=true;bmRender();const li=$('bmList').children[i];if(li){li.classList.add('flash');li.scrollIntoView({block:'nearest'});setTimeout(()=>li.classList.remove('flash'),1800)}
  $('bmNote').textContent=`Already saved as “${bms[i].name}”.`;setTimeout(()=>$('bmNote').textContent='',4000);return true}
$('bmf').addEventListener('submit',e=>{e.preventDefault();if(!path||running||!last)return;const code=fmt(path);
  if(bmDup(last[0],last[1],last[2]))return;$('bmNote').textContent='';
  bms.unshift({name:$('bmName').value.trim()||curPlace&&curPlace.code===code&&curPlace.title||code,code,lat:last[0],lon:last[1],n:last[2],place:curPlace&&curPlace.code===code?curPlace:null});bmStore();bmRender();$('bmName').value=''});
$('bmList').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const i=+t.dataset.i,b=bms[i];if(!b)return;
  if(t.classList.contains('go'))pick(b.lat,b.lon,null,b.n);
  else if(t.classList.contains('del')){bms.splice(i,1);bmStore();bmRender()}
  else if(t.classList.contains('ren')){const li=t.closest('li');li.innerHTML=`<input value="${esc(b.name)}" maxlength="40" aria-label="New name"><button class="ok">Save</button>`;const inp=li.querySelector('input');inp.focus();inp.select();
    let done=false;const commit=ok=>{if(done)return;done=true;if(ok){b.name=inp.value.trim()||b.code;bmStore()}bmRender()};
    inp.addEventListener('keydown',k=>{if(k.key==='Enter')commit(true);if(k.key==='Escape'){k.stopPropagation();commit(false)}});
    li.querySelector('.ok').addEventListener('mousedown',k=>{k.preventDefault();commit(true)});inp.addEventListener('blur',()=>commit(true))}});
bmRender();
