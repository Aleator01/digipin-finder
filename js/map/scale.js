/* Scale bar (km and m only) */
/* ---------- scale bar: km and m only ---------- */
var scaleKey='';
function updScale(){
  let mpp;
  const cv=map.getCanvas(),w=cv.clientWidth,h=cv.clientHeight;if(!w)return;
  /* measure along the bar's own line: in Mercator the ground distance per pixel changes with latitude, so a bar measured at the map centre would not match the boxes beside it */
  const sb=$('scale'),y=Math.min(h-1,sb.offsetTop+22),x=sb.offsetLeft;
  const a=map.unproject([x,y]),b=map.unproject([x+100,y]),R=6371008.8,rad=Math.PI/180;
  const dl=(b.lat-a.lat)*rad,dn=(b.lng-a.lng)*rad,q=Math.sin(dl/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dn/2)**2;
  mpp=2*R*Math.asin(Math.sqrt(q))/100;
  if(!(mpp>0))return;
  const max=mpp*120,p=10**Math.floor(Math.log10(max)),nice=[5,2,1].map(f=>f*p).find(x=>x<=max)||p,px=Math.round(nice/mpp);
  const f=m=>m>=1000?`${+(m/1000).toFixed(2)}`:`${+m.toFixed(1)}`,unit=nice>=1000?'km':'m',key=nice+'|'+px;if(key===scaleKey)return;scaleKey=key;
  const half=nice/2,hl=nice>=1000&&half<1000?`${+(half/1000).toFixed(2)}`:f(half);
  $('scale').innerHTML=`<svg width="${px+40}" height="26"><g fill="currentColor" stroke="none"><text x="0" y="10" text-anchor="middle">0</text><text x="${px/2}" y="10" text-anchor="middle">${hl}</text><text x="${px}" y="10" text-anchor="start" dx="-4">${f(nice)} ${unit}</text></g><path d="M.5 14V22H${px+.5}V14M${px/2+.5} 17V22" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M.5 14V22H${px+.5}V14M${px/2+.5} 17V22" fill="none" stroke="#222" stroke-width="1.6"/></svg>`}
