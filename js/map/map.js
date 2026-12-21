/* Map setup: MapLibre map, providers (OpenFreeMap / VersaTiles / OSM), satellite layers, India-view borders, provider fallback */
/* ---------- map ---------- */
var satLabels=true,satRoads=true,satBorders=true;try{satBorders=localStorage.getItem('digipin-sat-borders')!=='0';satLabels=localStorage.getItem('digipin-sat-labels')!=='0';satRoads=localStorage.getItem('digipin-sat-roads')!=='0'}catch(e){}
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
  const vis=on=>on?'visible':'none';
  const roads=L.layers.filter(l=>l.type==='line'&&l['source-layer']==='transportation').map(l=>({...l,id:'sr_'+l.id,layout:{...(l.layout||{}),visibility:vis(satRoads)},paint:{...(l.paint||{}),'line-opacity':.5}}));
  const labs=L.layers.filter(l=>l.type==='symbol'&&SAT_LAB.includes(l['source-layer'])).map(l=>({...l,id:'sl_'+l.id,layout:{...(l.layout||{}),visibility:vis(satLabels)},
    paint:{...(l.paint||{}),'text-color':'#fff','text-halo-color':'rgba(0,0,0,.8)','text-halo-width':1.3,'text-opacity':.82,'icon-opacity':.8}}));
    /* borders inside India: the same boundary layers the street map uses (states, union territories, districts),
     redrawn light so they read on imagery; country and disputed lines stay hidden (India-view lines are drawn instead) */
  const inner=L.layers.filter(l=>l.type==='line'&&l['source-layer']==='boundary'&&!/^(boundary_2|boundary_disputed)$|^boundary-country/.test(l.id)).map(l=>({...l,id:'sb_'+l.id,
    layout:{...(l.layout||{}),visibility:vis(satBorders)},paint:{...(l.paint||{}),'line-color':'#ffffff','line-opacity':.85,'line-dasharray':[2,1],
      /* states and union territories (levels 3-4) thicker than districts (5-6) */
      'line-width':['interpolate',['linear'],['zoom'],5,['case',['<=',['get','admin_level'],4],1.5,.6],10,['case',['<=',['get','admin_level'],4],2.6,1.2]]}}));
  const states=inner.length?inner:[{id:'sb_state',type:'line',source:'openmaptiles','source-layer':'boundary',filter:['all',['>=',['to-number',['get','admin_level']],3],['<=',['to-number',['get','admin_level']],6],['!=',['to-number',['get','maritime']],1]],
    layout:{'line-join':'round',visibility:vis(satBorders)},paint:{'line-color':'#ffffff','line-opacity':.7,'line-width':['interpolate',['linear'],['zoom'],3,.6,8,1.4,12,2],'line-dasharray':[3,2]}}];
  return{version:8,glyphs:L.glyphs,sprite:L.sprite,sources:{base,openmaptiles:L.sources.openmaptiles},layers:[{id:'base',type:'raster',source:'base'},...roads,...states,...labs]};
}
const map=new maplibregl.Map({container:'map',style:style(),bounds:[[B.minLon,B.minLat],[B.maxLon,B.maxLat]],fitBoundsOptions:{padding:20},
  maxZoom:24,minZoom:2,dragRotate:false,pitchWithRotate:false,renderWorldCopies:false,attributionControl:{compact:true}});
map.touchZoomRotate.disableRotation();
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
function satVis(){if(layer!=='sat'||!map.getStyle())return;for(const l of map.getStyle().layers){if(l.id.startsWith('sl_'))map.setLayoutProperty(l.id,'visibility',satLabels?'visible':'none');if(l.id.startsWith('sr_'))map.setLayoutProperty(l.id,'visibility',satRoads?'visible':'none')}for(const l of map.getStyle().layers)if(l.id==='inb'||l.id==='inb-halo'||l.id.startsWith('sb_'))map.setLayoutProperty(l.id,'visibility',satBorders?'visible':'none')}
/* borders: the base maps draw disputed borders as they are on the ground; hide their country borders and draw India's official view instead (Natural Earth, India point of view) */
var inbData=null;
map.on('style.load',async()=>{const st=map.getStyle();let paint=null,before;
  for(const l of st.layers){if(/^(boundary_2|boundary_disputed)$|^boundary-country(?!-maritime)/.test(l.id)){if(!paint&&l.type==='line'&&!/outline|disputed/.test(l.id))paint={...l.paint};map.setLayoutProperty(l.id,'visibility','none')}
    if(!before&&l.type==='symbol')before=l.id}
  if(!inbData){try{inbData=await fetch('assets/borders-india-view.geojson').then(r=>r.json())}catch(e){return}}
  if(map.getSource('inb'))return;const sat=layer==='sat';
  map.addSource('inb',{type:'geojson',data:inbData,attribution:'Borders: Natural Earth (India view)'});
  if(paint)delete paint['line-dasharray'];
  const bv=sat&&!satBorders?'none':'visible';
  if(sat)map.addLayer({id:'inb-halo',type:'line',source:'inb',layout:{'line-join':'round',visibility:bv},paint:{'line-color':'rgba(0,0,0,.45)','line-width':3.6}},map.getLayer(before)?before:undefined);
  map.addLayer({id:'inb',type:'line',source:'inb',layout:{'line-join':'round',visibility:bv},paint:sat?{'line-color':'#ffd166','line-width':1.6,'line-opacity':.9}:(paint||{'line-color':'#8a8299','line-width':1.4})},map.getLayer(before)?before:undefined)});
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
