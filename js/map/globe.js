/* Globe view: the round Earth, where each point of it lands on screen, the smaller squares while browsing, and box sizes.
   The overlay canvas (js/draw/overlay.js) draws the grid, labels and pin in this view too, so finding a DIGIPIN works the same way as on the flat map. */
var globe=false;
/* ---------- where a point lands on screen ----------
   Up to zoom 11 MapLibre shows a ball seen from straight above the map centre. The same sum is done here because the overlay needs
   thousands of points a frame, and needs to know which are on the far side. Past zoom 11 MapLibre flattens the ball; map.project covers that. */
const RAD=Math.PI/180;
var ball=null;
function ballSync(){ball=null;if(!globe)return;const z=map.getZoom();if(z>=11)return;
  const c=map.getCenter(),f=map.transform.cameraToCenterDistance,R=512*2**z/(2*Math.PI)/Math.cos(c.lat*RAD),D=R+f,edge=R/D;
  ball={R,f,D,edge,lon:c.lng*RAD,sin:Math.sin(c.lat*RAD),cos:Math.cos(c.lat*RAD),rim:R*Math.sqrt(1-edge*edge)*f/(D-R*edge)}}
/* [x, y, seen]: points behind the horizon are moved to the rim of the ball and marked as not seen */
function onBall(lon,lat){const b=ball,p=lat*RAD,d=lon*RAD-b.lon,cp=Math.cos(p),sp=Math.sin(p),cd=Math.cos(d);
  const x=cp*Math.sin(d),y=b.cos*sp-b.sin*cp*cd,z=b.sin*sp+b.cos*cp*cd;
  if(z>=b.edge){const k=b.R*b.f/(b.D-b.R*z);return[W/2+x*k,H/2-y*k,true]}
  const n=Math.hypot(x,y)||1;return[W/2+x/n*b.rim,H/2-y/n*b.rim,false]}
/* did the pointer hit the Earth, or the space around it? */
function onEarth(e){if(!globe)return true;const p=map.project(e.lngLat);return Math.hypot(p.x-e.point.x,p.y-e.point.y)<3}

/* ---------- real sizes, on the WGS84 shape of the Earth (the one GPS and DIGIPIN use) ---------- */
const WA=6378.137,WE2=.00669437999014;
const kmFmt=k=>Math.round(k).toLocaleString('en-IN')+' km';
const parKm=(lat,dLon)=>WA*Math.cos(lat*RAD)/Math.sqrt(1-WE2*Math.sin(lat*RAD)**2)*dLon*RAD;
function merKm(a,b){const n=60,h=(b-a)/n;let s=0;for(let i=0;i<n;i++)s+=WA*(1-WE2)/(1-WE2*Math.sin((a+(i+.5)*h)*RAD)**2)**1.5;return s*h*RAD}
const ROWS=G.map((r,i)=>{const top=B.maxLat-i*9,bot=top-9;return{name:r.join(' '),first:r[0],top,bot,h:merKm(bot,top),wt:parKm(top,9),wb:parKm(bot,9)}});
function gInfo(){const mer=l=>Math.log(Math.tan(Math.PI/4+l*RAD/2)),flat=r=>mer(r.top)-mer(r.bot),F=ROWS[0],L=ROWS[3],one=k=>k.toFixed(1);
  $('globeInfo').innerHTML=`<summary>Box sizes on the round Earth</summary>
    <table><tr><th>Row</th><th>Height</th><th>Top edge</th><th>Bottom edge</th></tr>${ROWS.map(r=>`<tr><td>${r.name}</td><td>${one(r.h)} km</td><td>${kmFmt(r.wt)}</td><td>${kmFmt(r.wb)}</td></tr>`).join('')}</table>
    <p><b>Height:</b> every box is 9° of latitude tall. The Earth is slightly flattened at the poles, so that stretches from about ${one(L.h)} km in the row of L to ${one(F.h)} km in the row of F. The flat map exaggerates this and draws the row of F ${(flat(F)/flat(L)).toFixed(2)} times as tall as the row of L.</p>
    <p><b>Width:</b> lines of longitude close in towards the pole, so boxes get narrower going north. The whole grid is ${kmFmt(parKm(B.maxLat,36))} wide at the top and ${kmFmt(parKm(B.minLat,36))} at the bottom.</p>
    <p id="gLvl"></p>`}

/* ---------- switching ---------- */
const gHome=()=>({lng:(B.minLon+B.maxLon)/2,lat:(B.minLat+B.maxLat)/2,z:Math.log2(Math.min(W,H*.95)/(innerWidth<=820?1.05:1.45)/330)+1.55});
function gProj(){try{map.setProjection({type:globe?'globe':'mercator'})}catch(e){}}
function setGlobe(on){if(on===globe)return;if(running)stopRun();
  globe=on;$('globe').setAttribute('aria-pressed',on);fig.classList.toggle('globe-on',on);$('globeInfo').hidden=!on;gridB=path?gridB:B;
  gProj();gNear();
  if(on){$('globeInfo').open=innerWidth>820;gInfo();const h=gHome();map.easeTo({center:[h.lng,h.lat],zoom:h.z,duration:1200})}
  else map.fitBounds([[B.minLon,B.minLat],[B.maxLon,B.maxLat]],{padding:20,duration:900})}
/* the scale bar only makes sense once the view is close to flat */
function gNear(){fig.classList.toggle('globe-near',globe&&map.getZoom()>=5);
  const n=$('gLvl');if(n&&globe){const L=gLevel(gView());n.textContent=L>=3?`Showing level ${L} squares (about ${SIZE[L-1]} each). Zoom in for the next level, down to level 10.`:'Zoom in to see the smaller squares, level by level down to level 10.'}}

/* ---------- smaller squares while browsing the globe: only the part on screen ----------
   The level is the deepest one with at most about 20 squares across the view; its parent's lines are drawn stronger, and each
   square gets its character once it is big enough to read. */
function gView(){let b;try{b=map.getBounds()}catch(e){return null}
  const v={minLon:Math.max(B.minLon,b.getWest()),maxLon:Math.min(B.maxLon,b.getEast()),minLat:Math.max(B.minLat,b.getSouth()),maxLat:Math.min(B.maxLat,b.getNorth())};
  return v.maxLon>v.minLon&&v.maxLat>v.minLat?v:null}
function gLevel(v){const z=map.getZoom();if(!v||z<2.6)return 1;if(z<4.2)return 2;
  const span=Math.max(v.maxLon-v.minLon,v.maxLat-v.minLat);let L=3;while(L<10&&span/(36/4**(L+1))<=20)L++;return L}
function gSquares(g){
  let v=gView();const L=gLevel(v);if(L<2)return;if(L===2)v=B;
  const cs=36/4**L,rng=c=>({i0:Math.floor((v.minLon-B.minLon)/c+1e-9),i1:Math.min(Math.ceil((v.maxLon-B.minLon)/c-1e-9),Math.round(36/c)),j0:Math.floor((v.minLat-B.minLat)/c+1e-9),j1:Math.min(Math.ceil((v.maxLat-B.minLat)/c-1e-9),Math.round(36/c))});
  const lines=(c,w,op)=>{const {i0,i1,j0,j1}=rng(c),x0=B.minLon+i0*c,x1=B.minLon+i1*c,y0=B.minLat+j0*c,y1=B.minLat+j1*c;
    g.beginPath();for(let i=i0;i<=i1;i++)lineTo(g,B.minLon+i*c,y0,B.minLon+i*c,y1);for(let j=j0;j<=j1;j++)lineTo(g,x0,B.minLat+j*c,x1,B.minLat+j*c);
    g.strokeStyle=`rgba(200,16,46,${op})`;g.lineWidth=w;g.stroke()};
  if(L>2)lines(cs*4,1.6,.9);lines(cs,.9,.55);
  if(L<3||path)return;
  const r=rng(cs),mid=[(v.minLon+v.maxLon)/2,(v.minLat+v.maxLat)/2],a=P(mid[0],mid[1]),px=Math.abs(P(mid[0]+cs,mid[1])[0]-a[0]);
  if(px<26||(r.i1-r.i0)*(r.j1-r.j0)>500)return;
  const fs=Math.min(40,Math.max(13,px*.32));
  for(let i=r.i0;i<r.i1;i++)for(let j=r.j0;j<r.j1;j++){const [x,y,seen]=P(B.minLon+(i+.5)*cs,B.minLat+(j+.5)*cs);
    if(seen!==false&&x>-20&&y>-20&&x<W+20&&y<H+20)squareChar(g,G[3-j%4][i%4],x,y,fs,.75)}}
/* sizes written beside the big boxes */
function gSizes(g){if(map.getZoom()>=4.2||path||running)return;
  const t=(s,x,y,al)=>haloText(g,s,x,y,{al,font:'600 13px Inter,sans-serif',ink:dark()||layer==='sat'?'#fff':'#222',halo:dark()||layer==='sat'?'rgba(0,0,0,.75)':'rgba(255,255,255,.9)'});
  for(const r of ROWS){const [x,y,seen]=P(B.maxLon,(r.top+r.bot)/2);if(seen!==false)t(`↕ ${r.h.toFixed(1)} km`,x+9,y,'left')}
  const mid=(B.minLon+B.maxLon)/2,a=P(mid,B.maxLat),b=P(mid,B.minLat);
  if(a[2]!==false)t(`↔ ${kmFmt(parKm(B.maxLat,36))}`,a[0],a[1]-14,'center');if(b[2]!==false)t(`↔ ${kmFmt(parKm(B.minLat,36))}`,b[0],b[1]+15,'center')}
map.on('moveend',gNear);map.on('zoom',()=>{if(globe)fig.classList.toggle('globe-near',map.getZoom()>=5)});
$('globe').addEventListener('click',()=>setGlobe(!globe));
map.on('style.load',()=>{if(globe)gProj()});
