/* What is shown on every base map (street maps and satellite, flat and globe): place names, district and taluka names, roads, borders.
   The layers themselves come from js/vendor/india-map-layer.js and the poles of the globe from js/vendor/globe-poles.js, both copied from the
   india-map-layer repository; this file holds this site's switches for them */
/* ---------- the switches, remembered in this browser ---------- */
const layOn={};
function layPref(k,old){let v=null;try{v=localStorage.getItem('digipin-show-'+k);if(v===null&&old)v=localStorage.getItem(old)}catch(e){}layOn[k]=v!=='0'}
/* the first version of these switches was for satellite only; its choices carry over */
layPref('names','digipin-sat-labels');layPref('admin');layPref('roads','digipin-sat-roads');layPref('borders','digipin-sat-borders');
/* while a game is on it decides about names and roads itself, without touching the saved switches: a function giving {names, roads}, or null */
var layForce=null;
const layNow=()=>({...layOn,...(layForce?layForce():{})});
function setLay(k,on){layOn[k]=on;try{localStorage.setItem('digipin-show-'+k,on?'1':'0')}catch(e){}layVis()}

/* ---------- the shared map layers ---------- */
/* the Standard map is light only */
const layTheme=()=>layer==='sat'?'satellite':dark()&&prov!=='osm'?'dark':'light';
const india=new IndiaMapLayers.IndiaLayers(map,{data:'assets/',theme:layTheme,...layNow()});
new IndiaMapLayers.GlobePoles(map,{theme:layTheme,colors:()=>layer==='map'&&prov==='osm'?[null,'#ddecec']:null});
function layVis(){india.set(layNow())}
map.on('style.load',()=>{layVis();layNote()});

/* ---------- the checkboxes in Settings ---------- */
for(const [id,k] of [['nameChk','names'],['admChk','admin'],['roadChk','roads'],['borChk','borders']]){
  $(id).checked=layOn[k];$(id).addEventListener('change',e=>{setLay(k,e.target.checked);layNote()})}
/* the Standard map is a set of ready-made pictures, so what is painted in them can't be switched */
function layNote(){$('admChk').disabled=!layOn.names;$('layNote').hidden=!(prov==='osm'&&layer==='map')}
