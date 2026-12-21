/* Current-location button */
var locating=false;
function locMsg(t,keep){status(t);const h=$('hint');h.textContent=t.replace(/<[^>]+>/g,'');h.style.opacity=1;if(!keep)setTimeout(()=>{if(h.textContent===t.replace(/<[^>]+>/g,''))h.style.opacity=0},7000)}
function locate(){
  if(running||locating)return;
  if(!navigator.geolocation){locMsg('This browser cannot share your location. Type coordinates below instead.');return}
  locating=true;$('loc').classList.add('busy');
  locMsg('Finding your location… allow location access if your browser asks.',true);
  const done=()=>{locating=false;$('loc').classList.remove('busy')};
  const ok=p=>{done();const {latitude:a,longitude:o,accuracy:r}=p.coords;$('ll').value=`${a.toFixed(6)}, ${o.toFixed(6)}`;$('hint').style.opacity=0;pick(a,o,r)};
  const fail=e=>{done();locMsg(e.code===1?'Location access was blocked. Allow location for this page in your browser settings, then try again.':'Your device did not give a location. Check that location is turned on (on Windows: Settings → Privacy & security → Location, including "Let desktop apps access your location"), then try again, or type coordinates below.')};
  /* A quick network-based fix first (desktops have no GPS, and asking for high accuracy there often times out); if that fails, try once more with high accuracy.
     Chrome counts the time the "Allow location?" prompt is open, so give the first try a minute when the prompt will show. */
  const go=wait=>navigator.geolocation.getCurrentPosition(ok,e=>{
    if(e.code===1)return fail(e);
    locMsg('Still looking for your location…',true);
    navigator.geolocation.getCurrentPosition(ok,fail,{enableHighAccuracy:true,timeout:30000,maximumAge:300000});
  },{enableHighAccuracy:false,timeout:wait,maximumAge:300000});
  (navigator.permissions?navigator.permissions.query({name:'geolocation'}).then(r=>r.state):Promise.resolve('prompt')).catch(()=>'prompt').then(st=>go(st==='granted'?20000:60000));
}
$('loc').onclick=locate;
