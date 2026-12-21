/* Map setup: MapLibre map, providers (OpenFreeMap / VersaTiles / OSM), satellite layers, provider fallback. Names, roads and borders are switched in layers.js */
/* ---------- map ---------- */
/* OpenFreeMap's style, fetched once: its road lines and labels are laid over the satellite imagery */
var libJ=null;async function lib(){if(!libJ){const r=await tfetch('https://tiles.openfreemap.org/styles/liberty',8000);if(!r.ok)throw 0;libJ=await r.json()}return libJ}
const SAT_LAB=['place','transportation_name','water_name','waterway','mountain_peak','aerodrome_label','poi'];
let layer='map',prov='ofm';
function style(){
  /* map: OpenFreeMap or VersaTiles (both OpenStreetMap data, free, no key). satellite: Esri World Imagery (OpenFreeMap only) */
  if(layer==='map'&&prov==='ofm')return `https://tiles.openfreemap.org/styles/${dark()?'dark':'liberty'}`;
  /* OpenStreetMap Standard: the look of openstreetmap.org, as ready-made pictures (light only; borders are part of the picture) */
  if(layer==='map'&&prov==='osm')return{version:8,sources:{osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,maxzoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'}},layers:[{id:'osm',type:'raster',source:'osm'}]};
  if(layer==='map')return `https://tiles.versatiles.org/assets/styles/${dark()?'eclipse':'colorful'}/style.json`;
  const base={type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:18,attribution:'© Esri, Maxar, Earthstar Geographics'};
  const L=libJ;if(!L)return{version:8,sources:{base},layers:[{id:'base',type:'raster',source:'base'}]};
  const roads=L.layers.filter(l=>l.type==='line'&&l['source-layer']==='transportation').map(l=>({...l,id:'sr_'+l.id,paint:{...(l.paint||{}),'line-opacity':.5}}));
  const labs=L.layers.filter(l=>l.type==='symbol'&&SAT_LAB.includes(l['source-layer'])).map(l=>({...l,id:'sl_'+l.id,
    paint:{...(l.paint||{}),'text-color':'#fff','text-halo-color':'rgba(0,0,0,.8)','text-halo-width':1.3,'text-opacity':.82,'icon-opacity':.8}}));
  return{version:8,glyphs:L.glyphs,sprite:L.sprite,sources:{base,openmaptiles:L.sources.openmaptiles},layers:[{id:'base',type:'raster',source:'base'},...roads,...labs]};
}
const map=new maplibregl.Map({container:'map',style:style(),bounds:[[B.minLon,B.minLat],[B.maxLon,B.maxLat]],fitBoundsOptions:{padding:20},
  maxZoom:24,minZoom:2,dragRotate:false,pitchWithRotate:false,renderWorldCopies:false,attributionControl:{compact:true}});
map.touchZoomRotate.disableRotation();map.keyboard.disableRotation(); /* the overlay is drawn for a north-up map */
/* map credits shown open by default (MapLibre folds them away after a drag); if you close them, they stay closed */
{let attrClosed=false;const att=()=>document.querySelector('.maplibregl-ctrl-attrib');
  const keep=()=>{const a=att();if(a&&!attrClosed&&!a.classList.contains('maplibregl-compact-show')){a.classList.add('maplibregl-compact-show');a.setAttribute('open','')}};
  map.on('load',keep);map.on('dragend',()=>setTimeout(keep,0));map.on('resize',()=>setTimeout(keep,0));map.on('styledata',()=>setTimeout(keep,0));
  document.addEventListener('click',e=>{if(e.target.closest('.maplibregl-ctrl-attrib-button'))setTimeout(()=>{const a=att();attrClosed=!!a&&!a.classList.contains('maplibregl-compact-show')},0)},true)}
map.on('load',()=>$('hint').textContent=(matchMedia('(hover:none)').matches?'Tap':'Click')+' anywhere in India');
function syncLayerUI(){$('lyMap').setAttribute('aria-pressed',layer==='map');$('lySat').setAttribute('aria-pressed',layer==='sat');
  const sat=$('lySat');sat.disabled=prov==='vt';sat.title=prov==='vt'?'Satellite is only available with OpenFreeMap as the map provider':'Esri satellite imagery';
  [...$('prov').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===prov))}
async function applyStyle(){if(layer==='sat'){try{await lib()}catch(e){}}map.setStyle(style(),{diff:false})}
function setLayer(l){if(l==='sat'&&prov==='vt')return;layer=l;ofmErr=0;syncLayerUI();applyStyle()}
function setProv(p,auto){prov=p;$('provNote').hidden=!auto;if(p==='vt')layer='map';ofmErr=0;syncLayerUI();applyStyle()}
$('lyMap').onclick=()=>setLayer('map');$('lySat').onclick=()=>setLayer('sat');
$('prov').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.dataset.p!==prov)setProv(b.dataset.p)});
/* automatic fallback: if OpenFreeMap fails (style or several tiles), switch to VersaTiles */
var ofmErr=0,ofmOk=false;
const onOfm=()=>layer==='map'&&prov==='ofm';
function toVt(){if(!onOfm())return;setProv('vt',true);map.once('idle',()=>{const h=$('hint'),t=h.textContent;h.textContent='OpenFreeMap is not responding, switched to VersaTiles';setTimeout(()=>{if(h.textContent.startsWith('OpenFreeMap'))h.textContent=t},6000)})}
map.on('error',e=>{if(!onOfm())return;const u=(e&&e.error&&(e.error.url||e.error.message))||'';
  if(/openfreemap/.test(u)||!map.isStyleLoaded()){if(!ofmOk||++ofmErr>=4)toVt()}});
map.on('style.load',()=>{if(onOfm())ofmOk=true});
