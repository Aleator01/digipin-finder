/* Share box: privacy levels, share text, copy; enter-a-DIGIPIN decode */
/* ---------- share, privacy, enter a code ---------- */
let prec=10;
function doneMsg(){
  const n=path.length,c=ctr(path[n-1].cell);
  return n===10&&pin?`<b>${DSYM}${disp(fmt(path))}</b> is the DIGIPIN for ${pin[0].toFixed(6)}°N, ${pin[1].toFixed(6)}°E. The pin sits inside a ≈3.8 m square.`
    :`<b>${DSYM}${disp(fmt(path))}</b> covers a box about ${SIZE[n-1]} across, centred on ${c[0].toFixed(6)}°N, ${c[1].toFixed(6)}°E.`;
}
function shareCode(){const n=path.length===10?prec:path.length;return{n,p:path.slice(0,n)}}
function shareText(){
  const {n,p}=shareCode(),c=ctr(p[n-1].cell),code=disp(fmt(p));
  const page=/^https?:$/.test(location.protocol)&&!false?`\nOpen in DIGIPIN finder: ${location.origin+location.pathname}#${unsep(code)}`:'';
  return `My DIGIPIN: ${code}`+(n<10?` (general area, a box about ${SIZE[n-1]} across)`:'')+
    (placeFor(n)?`\nPlace: ${placeFor(n)}`:'')+
    `\nMap: https://www.google.com/maps?q=${c[0].toFixed(6)},${c[1].toFixed(6)}`+page;
}
function afterDone(){$('share').disabled=$('copyCode').disabled=$('copyText').disabled=$('qrBtn').disabled=false;$('shareNote').textContent='';refreshShare()}
function refreshShare(){
  const eff=path&&path.length<10?10:prec;
  [...$('prec').children].forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.n===eff);b.disabled=!!path&&path.length<10&&+b.dataset.n!==10});
  if(!path||running)return;
  $('shareTxt').textContent=shareText();qrDraw();
}
$('prec').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;prec=+b.dataset.n;refreshShare();
  if(path&&path.length===10&&!running){const id=++RUN;fly(fit(path[prec-1].cell,prec===10?.55:.7),700,id).catch(()=>{})}});
$('share').addEventListener('click',async()=>{
  const text=shareText();
  if(navigator.share&&!false){try{await navigator.share({title:'My DIGIPIN',text});$('shareNote').textContent='Shared.';return}catch(e){if(e&&e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(text);$('shareNote').textContent='Copied. Paste it anywhere to share.'}
  catch(e){$('shareNote').textContent='Copying was blocked. Select the text above to copy it.'}
});
async function copyOut(t,what){try{await navigator.clipboard.writeText(t);$('shareNote').textContent=`Copied ${what}: ${t.split('\n')[0]}`}catch(e){$('shareNote').textContent='Copying was blocked. Select the text above to copy it.'}}
$('copyCode').addEventListener('click',()=>copyOut(raw(shareCode().p),'the code'));
$('copyText').addEventListener('click',()=>copyOut(shareText(),'the message'));
function decode(str){
  const s=String(str).toUpperCase().replace(/[\s-]/g,'');
  if(!s)return{err:'Type a DIGIPIN, for example 39J 49LL 8T4.'};
  if(s.length>10)return{err:'A DIGIPIN has at most 10 characters.'};
  const bad=[...s].find(ch=>!POS[ch]);
  if(bad)return{err:`“${esc(bad)}” is not used in DIGIPINs. They only use 2–9, C, F, J, K, L, M, P and T.`};
  let b={...B};
  for(const ch of s){const [r,c]=POS[ch],dLat=(b.maxLat-b.minLat)/4,dLon=(b.maxLon-b.minLon)/4;b={minLat:b.maxLat-(r+1)*dLat,maxLat:b.maxLat-r*dLat,minLon:b.minLon+c*dLon,maxLon:b.minLon+(c+1)*dLon}}
  return{n:s.length,lat:(b.minLat+b.maxLat)/2,lon:(b.minLon+b.maxLon)/2};
}
function findCode(str){const d=decode(str);if(d.err){status(d.err);return false}pick(d.lat,d.lon,null,d.n);return true}
