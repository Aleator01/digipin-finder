/* Input checks: DIGIPIN box auto-format, lat/lon box limits; code box submit and #CODE link on load */
/* ---------- input checks ---------- */
const DP_OK=ch=>!!POS[ch];
function fmtDp(raw){const t=raw.toUpperCase().replace(/[\s-]/g,'').slice(0,10);return disp(t)}
function ciCheck(){const v=$('ci').value,n=$('ciNote'),bad=[...v].some(ch=>ch!=='-'&&ch!==' '&&!DP_OK(ch));
  if(bad)n.innerHTML='Not allowed in a DIGIPIN: '+[...v].map(ch=>ch==='-'||ch===' '||DP_OK(ch)?esc(ch):`<mark>${esc(ch)}</mark>`).join('')+' <span class="tip">Use only 2–9 and C F J K L M P T.</span>';
  else n.textContent='';
  $('ci').classList.toggle('bad',bad);return !bad}
$('ci').addEventListener('input',()=>{const el=$('ci'),pos=el.selectionStart==null?el.value.length:el.selectionStart,before=el.value.slice(0,pos).replace(/[\s-]/g,'').length;
  const v=fmtDp(el.value);if(v!==el.value){el.value=v;let i=0,k=0;while(i<v.length&&k<Math.min(before,10)){if(v[i]!==' ')k++;i++}if(v[i]===' '&&k>0&&k<unsep(v).length)i++;try{el.setSelectionRange(i,i)}catch(e){}}
  ciCheck()});
$('cf').addEventListener('submit',e=>{if(!ciCheck()){e.preventDefault();e.stopImmediatePropagation();$('ci').focus()}},true);
const LL_LIM=[['Latitude',B.minLat,B.maxLat],['Longitude',B.minLon,B.maxLon]];
const canBe=(t,lo,hi)=>{if(t.includes('.')){const ip=parseInt(t,10)||0;return ip+1>lo&&ip<=hi}for(let k=0;k<3;k++){const a=+t*10**k,b=(+t+1)*10**k;if(b>lo&&a<=hi)return true}return false};
function llCheck(final){const v=$('ll').value,nums=[...v.matchAll(/\d+(?:\.\d*)?|\.\d+/g)],errs=[];
  nums.slice(0,2).forEach((m,i)=>{const [name,lo,hi]=LL_LIM[i],t=m[0],x=+t,done=final||i===0&&/[\s,]/.test(v.slice(m.index+t.length));
    if(done?!(x>=lo&&x<=hi):!canBe(t,lo,hi))errs.push(`${name} must be between ${lo} and ${hi} (the DIGIPIN area), you typed <mark>${esc(t)}</mark>.`)});
  if(final&&!errs.length&&nums.length!==2)errs.push('Type two numbers: latitude, then longitude. For example 28.622788, 77.213033.');
  if(nums.length>2)errs.push('Only two numbers please: latitude, then longitude.');
  $('llNote').innerHTML=errs.join('<br>');$('ll').classList.toggle('bad',errs.length>0);return !errs.length}
$('ll').addEventListener('input',()=>{const el=$('ll'),pos=el.selectionStart==null?el.value.length:el.selectionStart;
  /* only digits, one dot per number, comma or space between, at most 6 decimals */
  const clean=t=>t.replace(/[^\d.,\s]/g,'').replace(/(\d*\.)([\d.]*)/g,(m,a,b)=>a+b.replace(/\./g,'').slice(0,6));
  const v=clean(el.value);if(v!==el.value){const p=clean(el.value.slice(0,pos)).length;el.value=v;try{el.setSelectionRange(p,p)}catch(e){}}
  llCheck(false)});
$('ll').addEventListener('blur',()=>{if($('ll').value.trim())llCheck(true)});
$('f').addEventListener('submit',e=>{if(!llCheck(true)){e.preventDefault();e.stopImmediatePropagation()}},true);
$('cf').addEventListener('submit',e=>{e.preventDefault();findCode($('ci').value)});
{let started=false;const go=()=>{if(started)return;started=true;const h=decodeURIComponent(location.hash.slice(1));if(h&&!decode(h).err){$('ci').value=h;findCode(h)}};
  /* wait for the files after this one too: on a slow connection the map can be ready before they are */
  const page=new Promise(r=>document.readyState==='complete'?r():addEventListener('load',r)),ready=()=>page.then(go);map.once('load',ready);setTimeout(ready,3000)}
