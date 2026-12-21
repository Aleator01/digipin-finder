/* Place name for a spot: Nominatim, Photon nearby, India Post PIN */
/* ---------- place name: OpenStreetMap Nominatim (no key, at most 1 request a second, cached), PIN from India Post when OSM has none ---------- */
var curPlace=null;
try{localStorage.removeItem('digipin-places2')}catch(e){}
let placeCache={};try{placeCache=JSON.parse(localStorage.getItem('digipin-places3')||'{}')||{}}catch(e){}
let nomiLast=0;
async function nomi(lat,lon){const gap=nomiLast+1100-Date.now();if(gap>0)await new Promise(r=>setTimeout(r,gap));nomiLast=Date.now();
  const r=await tfetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&zoom=18&addressdetails=1&accept-language=en`,8000);
  if(!r.ok)throw new Error('nominatim '+r.status);return r.json()}
async function photon(lat,lon){if(!photonUp())throw 0;await svcSlot();const r=await pfetch(`https://photon.komoot.io/reverse?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&limit=1&lang=en`);
  const f=(await r.json()).features?.[0];if(!f)throw 0;const q=f.properties,[lo,la]=f.geometry.coordinates;
  return{lat:la,lon:lo,name:q.name,category:q.osm_key,address:{suburb:q.district||q.locality,city:q.city,state_district:q.county,state:q.state,postcode:q.postcode,country:q.country,country_code:(q.countrycode||'').toLowerCase()}}}
async function postPin(place,a){try{await svcSlot();const r=await tfetch(`https://api.postalpincode.in/postoffice/${encodeURIComponent(place)}`,6000);const j=await r.json();
  const list=(j&&j[0]&&j[0].PostOffice)||[],low=x=>String(x||'').toLowerCase().replace(/ (tehsil|taluka|district)$/,'');
  const d=low(a.state_district||a.county);const hit=d&&list.find(o=>low(o.District)===d);return hit?hit.Pincode:null}catch(e){return null}}
/* nearest named places and PIN areas around a point, from Photon (OpenStreetMap data), sorted by distance */
async function nearby(lat,lon){if(!photonUp())throw 0;await svcSlot();const r=await pfetch(`https://photon.komoot.io/reverse?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&limit=10&lang=en&radius=25&osm_tag=place`);
  const fs=(await r.json()).features||[];
  const places=fs.filter(f=>f.properties.osm_value!=='postcode'&&f.properties.name).map(f=>({name:f.properties.name,pin:f.properties.postcode,d:km(lat,lon,f.geometry.coordinates[1],f.geometry.coordinates[0])}));
  const pc=fs.find(f=>f.properties.osm_value==='postcode'&&/^\d{6}$/.test(f.properties.name||''));
  return{place:places[0]||null,pin:pc?pc.properties.name:null}}
const km=(a,b,c,d)=>{const R=6371,x=(c-a)*Math.PI/180,y=(d-b)*Math.PI/180*Math.cos((a+c)/2*Math.PI/180);return R*Math.hypot(x,y)};
async function resolvePlace(lat,lon){
  let j=null;try{j=await nomi(lat,lon)}catch(e){try{j=await photon(lat,lon)}catch(e2){}}
  const a=(j&&j.address)||{};
  /* the DIGIPIN box reaches past India's borders; for a spot OpenStreetMap places in another country, name the country and look up no Indian PIN */
  const abroad=a.country_code&&a.country_code!=='in'?(a.country||a.country_code.toUpperCase()):'';
  const poi=j&&j.name&&!/^(place|highway|boundary|landuse|natural)$/.test(j.category||'')?j.name:'';
  let local=a.neighbourhood||a.suburb||a.quarter||a.hamlet||a.village||'',near=false;
  const town=a.town||a.city||a.municipality||'';
  let pin=abroad?null:(String(a.postcode||'').match(/\d{6}/)||[])[0]||null,pinGuess=false;
  if(!local||!abroad&&!pin||!j){let nb=null;try{nb=await nearby(lat,lon)}catch(e){}
    if(nb){if(!local&&nb.place){local=nb.place.name;near=nb.place.d>0.5}
      if(!pin&&!abroad){pin=(!near&&nb.place&&/^\d{6}$/.test(nb.place.pin||'')?nb.place.pin:null)||nb.pin||(nb.place&&/^\d{6}$/.test(nb.place.pin||'')?nb.place.pin:null);pinGuess=!!pin}}}
  if(!pin&&!abroad){for(const name of [local,town,a.state_district].filter(Boolean)){pin=await postPin(name,a);if(pin){pinGuess=true;break}}}
  const dist=(a.state_district||a.county||'').replace(/ (Tehsil|Taluka|Mandal)$/,'');
  const uniq=[];for(const x of [local,town,dist,a.state,abroad])if(x&&!uniq.includes(x))uniq.push(x);
  if(!uniq.length)throw new Error('no place');
  return{abroad,area:uniq.join(', '),landmark:!near&&poi&&poi!==local&&poi!==town?poi:'',near,pin,pinGuess,title:(!near&&poi)||local||town||a.state}}
function placeFor(n){const p=curPlace;if(!p||!path||p.code!==fmt(path))return'';
  const area=(p.near?'near ':'')+(n===10&&p.landmark?p.landmark+', ':'')+p.area;return area+(p.pin?` (PIN ${p.pin})`:'')}
function showPlace(p){const el=$('place');if(!p){el.hidden=true;return}
  p.full=(p.near?'Near ':'')+(p.landmark?p.landmark+', ':'')+p.area+(p.pin?' · PIN '+p.pin:'')+(p.abroad?' · no Indian PIN here':'');
  el.innerHTML=`📍 ${esc(p.full)}${p.pinGuess?' <span style="color:var(--mute);font-size:13px">(nearest PIN area)</span>':''}<small>Place names © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</small>`;el.hidden=false}
async function lookupPlace(){
  if(!path||!last)return;const code=fmt(path),n=path.length;
  const [lat,lon]=n===10&&pin?pin:ctr(path[n-1].cell);
  $('place').hidden=false;$('place').innerHTML='<span style="color:var(--mute);font-size:14px">Finding the place name…</span>';
  let p=placeCache[code];
  if(!p){try{p=await resolvePlace(lat,lon);p.code=code;placeCache[code]=p;const ks=Object.keys(placeCache);if(ks.length>300)delete placeCache[ks[0]];try{localStorage.setItem('digipin-places3',JSON.stringify(placeCache))}catch(e){}}
    catch(e){if(path&&fmt(path)===code){$('place').hidden=true}return}}
  if(!path||fmt(path)!==code)return;
  curPlace=p;showPlace(p);refreshShare();
  const h=hist.find(x=>x.code===code);if(h&&!h.place){h.place=p;histStore();histRender()}
}
