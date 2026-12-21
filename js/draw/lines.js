/* Lines and letters on the overlay canvas that work on the flat map and the globe; latitude/longitude lines, equator and tropics */
/* ---------- drawing helpers ---------- */
/* a line along a parallel or a meridian. On the globe it is bent in short steps and stops at the horizon; on the flat map it is straight */
function lineTo(g,lon0,lat0,lon1,lat1){
  if(!ball){const a=P(lon0,lat0),b=P(lon1,lat1);g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);return}
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(lon1-lon0),Math.abs(lat1-lat0))/1.5));let on=false;
  for(let k=0;k<=n;k++){const p=onBall(lon0+(lon1-lon0)*k/n,lat0+(lat1-lat0)*k/n);if(p[2]){on?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])}on=p[2]}}
/* the outline of a box, closed, for filling and stroking */
function boxPath(g,b){
  if(!ball){const [x0,y0]=P(b.minLon,b.maxLat),[x1,y1]=P(b.maxLon,b.minLat);g.rect(x0,y0,Math.max(2,x1-x0),Math.max(2,y1-y0));return}
  const n=Math.max(1,Math.ceil((b.maxLon-b.minLon)/1.5)),w=b.maxLon-b.minLon,h=b.maxLat-b.minLat,q=[];
  for(let k=0;k<n;k++)q.push(onBall(b.minLon+w*k/n,b.maxLat));for(let k=0;k<n;k++)q.push(onBall(b.maxLon,b.maxLat-h*k/n));
  for(let k=0;k<n;k++)q.push(onBall(b.maxLon-w*k/n,b.minLat));for(let k=0;k<n;k++)q.push(onBall(b.minLon,b.minLat+h*k/n));
  if(!q.some(p=>p[2]))return;q.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath()}
/* the box as an upright rectangle on screen: exact on the flat map, its middle lines on the globe. null when it is behind the horizon */
function boxRect(b){
  if(!ball){const [x0,y0]=P(b.minLon,b.maxLat),[x1,y1]=P(b.maxLon,b.minLat);return{x0,y0,x1,y1}}
  const lo=(b.minLon+b.maxLon)/2,la=(b.minLat+b.maxLat)/2;if(!onBall(lo,la)[2])return null;
  return{x0:onBall(b.minLon,la)[0],y0:onBall(lo,b.maxLat)[1],x1:onBall(b.maxLon,la)[0],y1:onBall(lo,b.minLat)[1]}}
function haloText(g,t,x,y,{al='left',font,ink,halo,w=3}){g.save();g.font=font;g.textAlign=al;g.textBaseline='middle';g.lineJoin='round';g.lineWidth=w;g.strokeStyle=halo;g.strokeText(t,x,y);g.fillStyle=ink;g.fillText(t,x,y);g.restore()}
/* a square's character, the same look on the flat map and the globe */
function squareChar(g,t,x,y,fs,al,ink=RED){g.save();g.globalAlpha=al;haloText(g,t,x,y,{al:'center',font:`700 ${fs}px "Chakra Petch",monospace`,ink,halo:'rgba(255,255,255,.85)',w:4});g.restore()}

/* ---------- latitude and longitude lines; equator and tropics ---------- */
var showGrat=false,showTrop=true;try{showGrat=localStorage.getItem('digipin-latlon')==='1';showTrop=localStorage.getItem('digipin-tropics')!=='0'}catch(e){}
$('latlonChk').checked=showGrat;$('latlonChk').addEventListener('change',e=>{showGrat=e.target.checked;try{localStorage.setItem('digipin-latlon',showGrat?'1':'0')}catch(x){}});
$('tropChk').checked=showTrop;$('tropChk').addEventListener('change',e=>{showTrop=e.target.checked;try{localStorage.setItem('digipin-tropics',showTrop?'1':'0')}catch(x){}});
const TROPIC=23.436,TROPICS=[['Equator',0],['Tropic of Cancer',TROPIC],['Tropic of Capricorn',-TROPIC]];
/* the part of the world on screen */
function seenBox(){if(ball&&map.getZoom()<5)return{w:-180,e:180,s:-85,n:85,all:true};
  const a=map.unproject([0,0]),b=map.unproject([W,H]),c=map.unproject([W,0]),d=map.unproject([0,H]);
  return{w:Math.max(-180,Math.min(a.lng,d.lng)),e:Math.min(180,Math.max(b.lng,c.lng)),s:Math.max(-85,Math.min(b.lat,d.lat)),n:Math.min(85,Math.max(a.lat,c.lat)),all:false}}
const deg=(v,p,n,dp)=>{const a=Math.abs(v).toFixed(dp);return+a===0?'0°':`${a}°${v>0?p:n}`};
function gratStep(){const px=512*2**map.getZoom()/360;for(const s of[30,15,10,5,2,1])if(s*px<220)return s;
  for(let k=.1;k>1e-6;k/=10)for(const m of[5,2,1])if(m*k*px<220)return m*k;return 1e-6}
function drawEarthLines(g){
  if(!showGrat&&!showTrop)return;
  const v=seenBox(),dk=dark()&&!(prov==='osm'&&layer==='map')||layer==='sat',halo=dk?'rgba(0,0,0,.7)':'rgba(255,255,255,.85)',c=map.getCenter();
  g.save();
  if(showGrat){
    const s=gratStep(),dp=s>=1?0:Math.max(1,Math.round(-Math.log10(s)+.3)),ink=dk?'#cfe3ff':'#24507a',o={font:'600 11px Inter,sans-serif',ink,halo};
    const las=[],los=[];for(let i=Math.ceil(v.s/s-1e-9);i*s<=v.n+1e-12;i++)if(Math.abs(i*s)<=85)las.push(i*s);for(let i=Math.ceil(v.w/s-1e-9);i*s<=v.e+1e-12;i++)if(!(v.all&&i*s===-180))los.push(i*s);
    g.beginPath();for(const a of las)lineTo(g,v.w,a,v.e,a);const top=v.all?Math.floor(85/s)*s:v.n,bot=v.all?-top:v.s;for(const o of los)lineTo(g,o,bot,o,top);
    g.strokeStyle=dk?'rgba(207,227,255,.5)':'rgba(36,80,122,.45)';g.lineWidth=1;g.stroke();
    /* figures: on the whole globe beside the meridian and parallel nearest the middle, otherwise along the left and top edges */
    const lx=Math.round(c.lng/s)*s-(v.all?s:0),ly=Math.round(c.lat/s)*s-(v.all?s:0);
    for(const a of las){const p=P(v.all?lx:v.w,a);if(p[2]!==false&&p[1]>30&&p[1]<H-70)haloText(g,deg(a,'N','S',dp),v.all?p[0]+4:Math.max(6,p[0]+6),p[1]-8,o)}
    for(const q of los){const p=P(q,v.all?ly:v.n);if(p[2]!==false&&p[0]>10&&p[0]<W-40)haloText(g,deg(q,'E','W',dp),p[0]+4,v.all?p[1]+9:Math.max(9,p[1]+9),o)}
  }
  if(showTrop)for(const [name,a] of TROPICS){
    if(a<v.s||a>v.n)continue;const eq=a===0,ink=dk?(eq?'#7fd4ff':'#ffd27a'):(eq?'#0b6fb8':'#a35a00');
    g.beginPath();lineTo(g,v.w,a,v.e,a);g.setLineDash(eq?[]:[9,6]);g.strokeStyle=ink;g.globalAlpha=.85;g.lineWidth=eq?2:1.6;g.stroke();g.globalAlpha=1;g.setLineDash([]);
    /* the name sits beside the DIGIPIN box on the globe where there is room for it, and a third of the way across the flat map */
    const lab=eq?'Equator 0°':`${name} ${Math.abs(a).toFixed(2)}°${a>0?'N':'S'}`;let p=[W*.3,P(c.lng,a)[1]],dy=-10;
    if(v.all){const room=q=>q[2]!==false&&q[0]>90&&q[0]<W-150,side=a<0?null:[46,-46].map(d=>P(c.lng+d,a)).find(room);p=side||P(c.lng,a);if(eq&&!side)dy=17}
    if(p[2]!==false)haloText(g,lab,p[0],p[1]+dy,{al:'center',font:'600 12px Inter,sans-serif',ink,halo});
  }
  g.restore();
}
/* these lines only change when the camera or a setting does, so they are kept on their own canvas and copied in each frame */
const backCv=document.createElement('canvas'),backG=backCv.getContext('2d');let backKey='';
function drawBack(){
  const c=map.getCenter(),key=[c.lng,c.lat,map.getZoom(),W,H,DPR,globe,showGrat,showTrop,layer,prov,dark(),running,!!path].join();
  if(key!==backKey){backKey=key;if(backCv.width!==ov.width||backCv.height!==ov.height){backCv.width=ov.width;backCv.height=ov.height}
    backG.setTransform(DPR,0,0,DPR,0,0);backG.clearRect(0,0,W,H);drawEarthLines(backG);if(globe&&!running)gSquares(backG)}
  if(backCv.width&&backCv.height)ctx.drawImage(backCv,0,0,W,H);
}
document.fonts&&document.fonts.ready.then(()=>backKey='');
