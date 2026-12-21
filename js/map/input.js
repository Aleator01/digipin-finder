/* Map input: hover, click to pick, lat/lon form, zoom buttons */
/* ---------- input ---------- */
map.on('mousemove',e=>{
  if(!onEarth(e)){hover=null;$('read').textContent='—';return}
  const {lat,lng}=e.lngLat;$('read').textContent=`${Math.abs(lat).toFixed(5)}°${lat<0?'S':'N'}  ${Math.abs(lng).toFixed(5)}°${lng<0?'W':'E'}`;
  const dLat=(gridB.maxLat-gridB.minLat)/4,dLon=(gridB.maxLon-gridB.minLon)/4;
  const r=Math.floor((gridB.maxLat-lat)/dLat),c=Math.floor((lng-gridB.minLon)/dLon);
  hover=r>=0&&r<4&&c>=0&&c<4?{r,c}:null;
});
map.on('zoomstart',()=>hover=null);
map.on('click',e=>{if(Date.now()-lpDone<1500)return;if(gameOn){gameTap(e);return}if(!running&&onEarth(e))pick(e.lngLat.lat,e.lngLat.lng)});
$('f').addEventListener('submit',e=>{e.preventDefault();const m=$('ll').value.match(/(-?\d+(?:\.\d+)?)[^\d-]+(-?\d+(?:\.\d+)?)/);if(!m){status('Type two numbers: latitude, then longitude. For example 28.622788, 77.213033.');return}pick(+m[1],+m[2])});
$('samples').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const s=SAMPLES[+b.dataset.i];$('ll').value=`${s[1]}, ${s[2]}`;pick(s[1],s[2])});
$('zin').onclick=()=>{if(!running)map.easeTo({zoom:map.getZoom()+1,duration:300})};
$('zout').onclick=()=>{if(!running)map.easeTo({zoom:map.getZoom()-1,duration:300})};
