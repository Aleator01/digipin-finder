/* Globe view: the DIGIPIN grid drawn on the round Earth, level by level */
/* ---------- globe view: the DIGIPIN grid drawn on the round Earth ----------
   DIGIPIN cuts its box in equal steps of latitude and longitude. On a globe, lines of longitude meet towards the pole,
   so every square is narrower at its top than at its bottom, and the top row is narrower than the bottom row. */
var globe=false;
const RE=6371.0088,KM_DEG=Math.PI*RE/180;
const kmFmt=k=>k>=100?Math.round(k).toLocaleString('en-IN')+' km':k>=1?k.toFixed(1)+' km':Math.round(k*1000)+' m';
const parKm=(lat,dLon)=>KM_DEG*dLon*Math.cos(lat*Math.PI/180),merKm=dLat=>KM_DEG*dLat;
function gLines(b,n,step){const f=[],dLa=(b.maxLat-b.minLat)/n,dLo=(b.maxLon-b.minLon)/n;
  for(let i=0;i<=n;i++){const lon=b.minLon+i*dLo,la=[];for(let y=b.minLat;y<b.maxLat-1e-9;y+=step)la.push([lon,y]);la.push([lon,b.maxLat]);f.push(la);
    const lat=b.minLat+i*dLa,lo=[];for(let x=b.minLon;x<b.maxLon-1e-9;x+=step)lo.push([x,lat]);lo.push([b.maxLon,lat]);f.push(lo)}
  return{type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:f}}}
const gRing=(c,step)=>gLines(c,1,step);
function gData(){
  const lab=[],edge=[];
  for(let r=0;r<4;r++)for(let c=0;c<4;c++){const d=9;lab.push({type:'Feature',properties:{t:G[r][c]},geometry:{type:'Point',coordinates:[B.minLon+(c+.5)*d,B.maxLat-(r+.5)*d]}})}
  const mid=(B.minLon+B.maxLon)/2,w=B.maxLon-B.minLon,h=B.maxLat-B.minLat;
  edge.push({type:'Feature',properties:{t:'Top edge '+kmFmt(parKm(B.maxLat,w))},geometry:{type:'Point',coordinates:[mid,B.maxLat+1.2]}});
  edge.push({type:'Feature',properties:{t:'Bottom edge '+kmFmt(parKm(B.minLat,w))},geometry:{type:'Point',coordinates:[mid,B.minLat-1.2]}});
  edge.push({type:'Feature',properties:{t:'Side '+kmFmt(merKm(h))},geometry:{type:'Point',coordinates:[B.minLon-1.5,(B.minLat+B.maxLat)/2]}});
  const sel=[];if(path)for(let l=0;l<path.length;l++)sel.push(gRing(path[l].cell,Math.min(.5,(path[l].cell.maxLon-path[l].cell.minLon)/8)));
  return{l1:gLines(B,4,.5),l2:gLines(B,16,.5),lab:{type:'FeatureCollection',features:lab},edge:{type:'FeatureCollection',features:edge},
    sel:{type:'FeatureCollection',features:sel},pin:{type:'FeatureCollection',features:pin?[{type:'Feature',properties:{},geometry:{type:'Point',coordinates:[pin[1],pin[0]]}}]:[]}}}
const G_FONT=['Noto Sans Bold'],G_GLYPHS='https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
function gAdd(){
  if(!globe||map.getSource('g_l1'))return;
  try{map.setProjection({type:'globe'})}catch(e){}
  const d=gData(),dark=layer==='sat'||document.documentElement.dataset.theme==='dark';
  if(!map.getStyle().glyphs){try{map.setGlyphs(G_GLYPHS)}catch(e){}}
  for(const k of['l1','l2','lab','edge','sel','pin'])map.addSource('g_'+k,{type:'geojson',data:d[k]});
  map.addSource('g_dyn',{type:'geojson',data:gDyn()});map.addSource('g_dlab',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'g_dyn',type:'line',source:'g_dyn',paint:{'line-color':RED,'line-width':['case',['get','major'],1.6,.8],'line-opacity':['case',['get','major'],.9,.55]}});
  map.addLayer({id:'g_l2',type:'line',source:'g_l2',minzoom:2.6,paint:{'line-color':RED,'line-width':.9,'line-opacity':.6}});
  map.addLayer({id:'g_l1',type:'line',source:'g_l1',paint:{'line-color':RED,'line-width':2.2}});
  map.addLayer({id:'g_sel',type:'line',source:'g_sel',paint:{'line-color':'#ffb800','line-width':2.5}});
  map.addLayer({id:'g_pin',type:'circle',source:'g_pin',paint:{'circle-radius':6,'circle-color':RED,'circle-stroke-color':'#fff','circle-stroke-width':2}});
  map.addLayer({id:'g_lab',type:'symbol',source:'g_lab',layout:{'text-field':['get','t'],'text-font':G_FONT,'text-size':['interpolate',['linear'],['zoom'],1,14,4,30],'text-allow-overlap':true},
    paint:{'text-color':RED,'text-halo-color':'rgba(255,255,255,.85)','text-halo-width':2}});
  map.addLayer({id:'g_dlab',type:'symbol',source:'g_dlab',layout:{'text-field':['get','t'],'text-font':G_FONT,'text-size':20},paint:{'text-color':RED,'text-opacity':.8,'text-halo-color':'rgba(255,255,255,.85)','text-halo-width':2}});
  gDynSet();
  map.addLayer({id:'g_edge',type:'symbol',source:'g_edge',layout:{'text-field':['get','t'],'text-font':G_FONT,'text-size':13,'text-allow-overlap':true},
    paint:{'text-color':dark?'#fff':'#222','text-halo-color':dark?'rgba(0,0,0,.8)':'rgba(255,255,255,.9)','text-halo-width':2}});
}
function gRemove(){for(const id of['g_edge','g_dlab','g_dyn','g_lab','g_pin','g_sel','g_l1','g_l2'])if(map.getLayer(id))map.removeLayer(id);
  for(const k of['l1','l2','lab','edge','sel','pin','dyn','dlab'])if(map.getSource('g_'+k))map.removeSource('g_'+k);
  try{map.setProjection({type:'mercator'})}catch(e){}}
function gInfo(){const w=B.maxLon-B.minLon,h=B.maxLat-B.minLat,top=parKm(B.maxLat,w),bot=parKm(B.minLat,w),side=merKm(h),row=parKm(B.maxLat,9),row4=parKm(B.minLat,9);
  $('globeInfo').innerHTML=`<b>The DIGIPIN box on the round Earth.</b> It is cut in equal steps of latitude and longitude, and lines of longitude get closer together going north. So the box's top edge is about <b>${kmFmt(top)}</b> and its bottom edge about <b>${kmFmt(bot)}</b>, while each side is about ${kmFmt(side)}. A top-row square (like F) is about ${kmFmt(row)} wide at its top, a bottom-row square (like L) about ${kmFmt(row4)} at its bottom. Distances are on a sphere, so treat them as approximate.<br><span id="gLvl" style="display:block;margin-top:6px;color:var(--mute)"></span>`;gDynSet()}
function setGlobe(on){if(on===globe)return;
  if(on&&running)stopRun&&stopRun();
  globe=on;$('globe').setAttribute('aria-pressed',on);fig.classList.toggle('globe-on',on);$('globeInfo').hidden=!on;
  if(on){gInfo();const go=()=>{gAdd();map.easeTo({center:[(B.minLon+B.maxLon)/2,innerWidth<=820?32:(B.minLat+B.maxLat)/2-4],zoom:innerWidth<=820?1.5:2,duration:1200})};/* isStyleLoaded() is false while tiles are still coming in, so try at once and retry when the map settles */
    try{go()}catch(e){map.once('idle',()=>{try{go()}catch(x){}})}}
  else{gRemove();map.fitBounds([[B.minLon,B.minLat],[B.maxLon,B.maxLat]],{padding:20,duration:900})}}
function gRefresh(){if(!globe||!map.getSource('g_sel'))return;const d=gData();map.getSource('g_sel').setData(d.sel);map.getSource('g_pin').setData(d.pin)}
/* deeper levels: only the part on screen is drawn. The level is the first one with at most ~20 squares across the view;
   its parent's lines are drawn stronger, and each square gets its character when they are big enough to read */
var gLvl=3;
function gView(){let b;try{b=map.getBounds()}catch(e){return null}
  const v={minLon:Math.max(B.minLon,b.getWest()),maxLon:Math.min(B.maxLon,b.getEast()),minLat:Math.max(B.minLat,b.getSouth()),maxLat:Math.min(B.maxLat,b.getNorth())};
  return v.maxLon>v.minLon&&v.maxLat>v.minLat?v:null}
function gDyn(){const v=gView(),F={type:'FeatureCollection',features:[]};if(!v||map.getZoom()<4.2){gLvl=2;return F}
  const span=Math.max(v.maxLon-v.minLon,v.maxLat-v.minLat);let L=3;while(L<10&&span/(36/4**(L+1))<=20)L++;gLvl=L;
  const cs=36/4**L,cp=cs*4,lines=(c,major)=>{const i0=Math.floor((v.minLon-B.minLon)/c),i1=Math.ceil((v.maxLon-B.minLon)/c),j0=Math.floor((v.minLat-B.minLat)/c),j1=Math.ceil((v.maxLat-B.minLat)/c);
    const lo0=B.minLon+i0*c,lo1=Math.min(B.maxLon,B.minLon+i1*c),la0=B.minLat+j0*c,la1=Math.min(B.maxLat,B.minLat+j1*c),n=Math.max(2,Math.ceil((la1-la0)/.25)),m=Math.max(2,Math.ceil((lo1-lo0)/.25));
    for(let i=i0;i<=i1;i++){const x=B.minLon+i*c;if(x>B.maxLon+1e-9)break;const ln=[];for(let k=0;k<=n;k++)ln.push([x,la0+(la1-la0)*k/n]);F.features.push({type:'Feature',properties:{major},geometry:{type:'LineString',coordinates:ln}})}
    for(let j=j0;j<=j1;j++){const y=B.minLat+j*c;if(y>B.maxLat+1e-9)break;const ln=[];for(let k=0;k<=m;k++)ln.push([lo0+(lo1-lo0)*k/m,y]);F.features.push({type:'Feature',properties:{major},geometry:{type:'LineString',coordinates:ln}})}
    return{i0,i1,j0,j1}};
  lines(cp,true);const r=lines(cs,false);gDyn.cells={L,cs,...r};return F}
function gDynLab(){const F={type:'FeatureCollection',features:[]},c=gDyn.cells;if(!c||gLvl<3)return F;
  if((c.i1-c.i0)*(c.j1-c.j0)>500)return F;
  for(let i=c.i0;i<c.i1;i++)for(let j=c.j0;j<c.j1;j++){const lon=B.minLon+(i+.5)*c.cs,lat=B.minLat+(j+.5)*c.cs;if(lon>B.maxLon||lat>B.maxLat)continue;
    F.features.push({type:'Feature',properties:{t:G[3-(((j%4)+4)%4)][((i%4)+4)%4]},geometry:{type:'Point',coordinates:[lon,lat]}})}
  return F}
function gDynSet(){if(!globe||!map.getSource('g_dyn'))return;map.getSource('g_dyn').setData(gDyn());map.getSource('g_dlab').setData(gDynLab());
  const n=$('gLvl');if(n)n.textContent=gLvl>=3?`Showing level ${gLvl} squares (about ${SIZE[gLvl-1]} each). Zoom in for the next level, down to level 10.`:'Zoom in to see the smaller squares, level by level down to level 10.'}
map.on('moveend',gDynSet);
$('globe').addEventListener('click',()=>setGlobe(!globe));
map.on('style.load',()=>{if(globe)gAdd()});
