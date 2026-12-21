/* Map view helpers: fallback timer, theme follow, interaction on/off, canvas size, project/fit camera */
setTimeout(()=>{if(onOfm()&&!ofmOk)toVt()},8000);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>layer!=='sat'&&!document.documentElement.dataset.theme&&applyStyle());
const interact=on=>['dragPan','scrollZoom','boxZoom','doubleClickZoom','touchZoomRotate','keyboard'].forEach(h=>map[h][on?'enable':'disable']());

let W=0,H=0,DPR=1;
new ResizeObserver(()=>{const r=fig.getBoundingClientRect();W=r.width;H=r.height;DPR=Math.min(2,devicePixelRatio||1);ov.width=W*DPR;ov.height=H*DPR;map.triggerRepaint()}).observe(fig);
const P=(lon,lat)=>{if(ball)return onBall(lon,lat);const p=map.project([lon,lat]);return[p.x,p.y]};
const cur=()=>{const c=map.getCenter();return{lng:c.lng,lat:c.lat,z:map.getZoom()}};
function fit(b,pad=.86){
  const c=map.cameraForBounds([[b.minLon,b.minLat],[b.maxLon,b.maxLat]],{padding:Math.round(Math.min(W,H)*(1-pad)/2)});
  return{lng:c.center.lng,lat:c.center.lat,z:Math.min(24,c.zoom)};
}
/* the whole DIGIPIN area, on the flat map or the globe */
const homeCam=()=>globe?gHome():fit(B,.94);
