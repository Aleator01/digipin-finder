/* Place search (Photon / Nominatim), shared request limiter, run limit */
/* ---------- place search (Photon as you type, Nominatim on Enter; both keyless, limited to India) and fair-use limits ---------- */
/* one shared limiter for every call to the free map services: at most one request a second from this page */
/* every call to a free service gives up after a few seconds; if Photon stops answering, it is skipped for 5 minutes */
const tfetch=(u,ms)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);return fetch(u,{signal:c.signal}).finally(()=>clearTimeout(t))};
let photonDownUntil=0;const photonUp=()=>Date.now()>photonDownUntil;
async function pfetch(u){if(!photonUp())throw 0;try{const r=await tfetch(u,5000);if(!r.ok)throw 0;return r}catch(e){photonDownUntil=Date.now()+300000;throw e}}
let svcLast=0;async function svcSlot(){const gap=svcLast+1000-Date.now();if(gap>0)await new Promise(r=>setTimeout(r,gap));svcLast=Date.now()}
let sCache={};try{sCache=JSON.parse(localStorage.getItem('digipin-search')||'{}')||{}}catch(e){}
const sSave=()=>{const ks=Object.keys(sCache);while(ks.length>150)delete sCache[ks.shift()];try{localStorage.setItem('digipin-search',JSON.stringify(sCache))}catch(e){}};
const inBox=(la,lo)=>la>=B.minLat&&la<=B.maxLat&&lo>=B.minLon&&lo<=B.maxLon;
async function photonSearch(q){if(!photonUp())throw 0;await svcSlot();const r=await pfetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lang=en&bbox=${B.minLon},${B.minLat},${B.maxLon},${B.maxLat}`);
  return((await r.json()).features||[]).map(f=>{const q=f.properties,[lo,la]=f.geometry.coordinates,abroad=q.countrycode&&q.countrycode!=='IN';
    const sub=[q.street,q.district||q.locality,q.city||q.county,q.state,abroad?q.country:q.postcode].filter((x,i,a)=>x&&x!==q.name&&a.indexOf(x)===i).join(', ');return{name:q.name||sub,sub,lat:la,lon:lo,abroad}}).filter(x=>x.name&&inBox(x.lat,x.lon)).sort((a,b)=>a.abroad-b.abroad)}
async function nomiSearch(q){const gap=nomiLast+1100-Date.now();if(gap>0)await new Promise(r=>setTimeout(r,gap));nomiLast=Date.now();
  const r=await tfetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=en&viewbox=${B.minLon},${B.maxLat},${B.maxLon},${B.minLat}&bounded=1&q=${encodeURIComponent(q)}`,8000);if(!r.ok)throw 0;
  return(await r.json()).map(x=>{const parts=x.display_name.split(', ');return{name:x.name||parts[0],sub:parts.slice(1).filter(t=>t!=='India').join(', '),lat:+x.lat,lon:+x.lon,abroad:parts[parts.length-1]!=='India'}}).filter(x=>inBox(x.lat,x.lon)).sort((a,b)=>a.abroad-b.abroad)}
let sItems=[],sSel=-1,sTimer=0,sSeq=0;
function sShow(items){sItems=items;sSel=-1;const ul=$('sres');
  ul.innerHTML=items.map((x,i)=>`<li role="option" id="sr${i}" data-i="${i}" aria-selected="false">${esc(x.name)}${x.sub?`<small>${esc(x.sub)}</small>`:''}</li>`).join('');ul.hidden=!items.length}
function sMark(i){sSel=i;[...$('sres').children].forEach((li,k)=>li.setAttribute('aria-selected',k===i));if(i>=0)$('sres').children[i].scrollIntoView({block:'nearest'})}
function sChoose(x){$('sres').hidden=true;$('sq').value=x.name;$('snote').textContent='';pick(x.lat,x.lon)}
async function sRun(q,enter){q=q.replace(/\b(mt|mount)\.?\s+/ig,'Mount ').replace(/\s+/g,' ');const key=(enter?'n:':'p:')+q.toLowerCase();const seq=++sSeq;
  if(sCache[key]){sShow(sCache[key]);if(enter&&!sCache[key].length)$('snote').textContent='No places found with that name in the DIGIPIN area.';return}
  if(!enter&&!photonUp()){$('snote').textContent='Suggestions are not loading right now. Press Enter to search.';return}
  $('snote').textContent=enter?'Searching…':'';
  let res=[],ok=0;try{res=await photonSearch(q);ok++}catch(e){}
  if(enter&&!res.length){try{res=await nomiSearch(q);ok++}catch(e){}}
  if(seq!==sSeq)return;if(ok){sCache[key]=res;sSave()}sShow(res);
  $('snote').textContent=res.length?'':!ok?(enter?'Search couldn\'t reach the map service just now. Check your connection, or try again in a moment.':'Suggestions are not loading right now. Press Enter to search.'):(enter?'No places found with that name in the DIGIPIN area. Try a nearby town or a fuller name.':'')}
$('sq').addEventListener('input',()=>{clearTimeout(sTimer);const q=$('sq').value.trim();if(q.length<3){sShow([]);return}sTimer=setTimeout(()=>sRun(q,false),450)});
$('sq').addEventListener('keydown',e=>{const n=sItems.length;
  if(e.key==='ArrowDown'&&n){e.preventDefault();sMark((sSel+1)%n)}else if(e.key==='ArrowUp'&&n){e.preventDefault();sMark((sSel-1+n)%n)}
  else if(e.key==='Escape'){$('sres').hidden=true;e.stopPropagation()}
  else if(e.key==='Enter'&&sSel>=0&&!$('sres').hidden){e.preventDefault();sChoose(sItems[sSel])}});
$('sf').addEventListener('submit',e=>{e.preventDefault();clearTimeout(sTimer);const q=$('sq').value.trim();if(q.length<2)return;sRun(q,true).then(()=>{if(sItems.length===1)sChoose(sItems[0])})});
$('sres').addEventListener('mousedown',e=>{const li=e.target.closest('li');if(li){e.preventDefault();sChoose(sItems[+li.dataset.i])}});
$('sq').addEventListener('blur',()=>setTimeout(()=>$('sres').hidden=true,150));
$('sq').addEventListener('focus',()=>{if(sItems.length)$('sres').hidden=false});
/* run limit: more than 6 runs in 15 s starts a 10 s cool-down */
let runTimes=[],coolUntil=0;
function runAllowed(){const now=Date.now();if(now<coolUntil){status(`Slow down a little: the free map services are shared by everyone. Try again in ${Math.ceil((coolUntil-now)/1000)} s.`);return false}
  runTimes=runTimes.filter(t=>now-t<15000);runTimes.push(now);if(runTimes.length>6){coolUntil=now+10000;runTimes=[];status('Slow down a little: the free map services are shared by everyone. Try again in 10 s.');return false}return true}
