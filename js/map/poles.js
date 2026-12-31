/* Polar caps on the globe. Web map tiles stop at about 85° north and south, and MapLibre stretches their last row of pixels (or their
   shapes) to the pole, which shows as streaks and wedges meeting in a point. A cap in the colour of the map around it covers that part.
   On satellite, real polar imagery is then laid over it (poles-photo.js). */
/* cap colours: [north, south]; null where the stretched map is one plain colour already (open sea) */
function capInk(){
  if(layer==='sat')return['#0a4b60','#f5f8ff'];
  if(prov==='osm')return[null,'#ddecec'];
  if(prov==='vt')return[null,dark()?'#282725':'#f8f4f0'];
  return[null,dark()?'#060606':'#e2ecec']}
/* the cap fades in between these latitudes. It is a pile of see-through rings that all reach the pole; the last one hides what is left */
const CAP_FROM=84,CAP_FULL=84.95,CAP_RINGS=16;
function capShapes(ink){const fs=[];
  ink.forEach((c,i)=>{if(!c)return;const s=i?-1:1;
    for(let k=1;k<=CAP_RINGS;k++){const a=s*(CAP_FROM+(CAP_FULL-CAP_FROM)*k/CAP_RINGS),e=s*90;
      /* ring k brings the cover from (k-1)/n to k/n */
      fs.push({type:'Feature',properties:{c,o:1/(CAP_RINGS-k+1)},geometry:{type:'Polygon',coordinates:[[[-180,a],[180,a],[180,e],[-180,e],[-180,a]]]}})}});
  return{type:'FeatureCollection',features:fs}}
/* called by gProj() whenever the globe is switched on or off and after every change of map style. The flat map needs no cap */
function capSync(){
  if(map.getLayer('poles')){map.setLayoutProperty('poles','visibility',globe?'visible':'none');return}
  if(!globe)return;let st;try{st=map.getStyle()}catch(e){}if(!st)return;
  /* above the land, ice, sea and imagery, below lines and names */
  const ground=l=>l.type==='raster'||l.type==='fill'&&/^(water|water_polygons|ocean|land|landcover)$/.test(l['source-layer']||'');
  const next=st.layers[st.layers.findLastIndex(ground)+1];
  map.addSource('poles',{type:'geojson',data:capShapes(capInk()),tolerance:0});
  map.addLayer({id:'poles',type:'fill',source:'poles',paint:{'fill-color':['get','c'],'fill-opacity':['get','o'],'fill-antialias':false}},next&&next.id)
  if(layer==='sat')map.addLayer(polPhoto(),next&&next.id)}
