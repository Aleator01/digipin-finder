/* Right-click / long-press menu: open in Google Maps */
/* right-click on the map: open the same view, or that spot, in Google Maps (a new tab) */
let ctxAt=null;const ctxHide=()=>$('ctx').hidden=true;
/* in the game the menu waits until the level is over, or it would give the mystery place away */
const ctxOk=()=>!gameOn||!!GM&&(GM.phase==='card'||GM.phase==='end');
fig.addEventListener('contextmenu',e=>{if(!e.target.closest('.ctxmenu'))e.preventDefault()});
map.on('contextmenu',e=>{if(!ctxOk()||Date.now()-lpDone<1500)return;ctxAt=e.lngLat;const m=$('ctx');m.hidden=false;const x=Math.min(e.point.x,W-m.offsetWidth-8),y=Math.min(e.point.y,H-m.offsetHeight-8);m.style.left=Math.max(4,x)+'px';m.style.top=Math.max(4,y)+'px';m.querySelector('button').focus()});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#ctx'))ctxHide()});
function ctxOpen(ll,pt){ctxAt=ll;const m=$('ctx');m.hidden=false;const x=Math.min(pt.x,W-m.offsetWidth-8),y=Math.min(pt.y,H-m.offsetHeight-8);m.style.left=Math.max(4,x)+'px';m.style.top=Math.max(4,y)+'px'}
/* phones: hold a finger still on the map for half a second = right-click */
var lpT=null,lpAt=null,lpDone=0;
$('map').addEventListener('touchstart',e=>{clearTimeout(lpT);if(e.touches.length!==1){lpT=null;return}const t=e.touches[0],r=fig.getBoundingClientRect();lpAt=[t.clientX,t.clientY];
  lpT=setTimeout(()=>{lpT=null;if(!ctxOk())return;lpDone=Date.now();const pt={x:lpAt[0]-r.left,y:lpAt[1]-r.top};ctxOpen(map.unproject([pt.x,pt.y]),pt);if(navigator.vibrate)try{navigator.vibrate(15)}catch(x){}},550)},{passive:true});
$('map').addEventListener('touchmove',e=>{if(lpT&&e.touches[0]&&Math.hypot(e.touches[0].clientX-lpAt[0],e.touches[0].clientY-lpAt[1])>10){clearTimeout(lpT);lpT=null}},{passive:true});
['touchend','touchcancel'].forEach(n=>$('map').addEventListener(n,()=>{clearTimeout(lpT);lpT=null},{passive:true}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')ctxHide()});map.on('movestart',ctxHide);
$('ctx').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const c=map.getCenter(),z=+(map.getZoom()+1).toFixed(2);
  const u=b.dataset.g==='view'?`https://www.google.com/maps/@${c.lat.toFixed(6)},${c.lng.toFixed(6)},${z}z${layer==='sat'?'/data=!3m1!1e3':''}`:`https://www.google.com/maps/search/?api=1&query=${ctxAt.lat.toFixed(6)},${ctxAt.lng.toFixed(6)}`;
  window.open(u,'_blank','noopener');ctxHide()});
