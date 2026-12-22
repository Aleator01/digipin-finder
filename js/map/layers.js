/* What is shown on every base map (street maps and satellite, flat and globe): place names, district and taluka names, roads, borders */
/* ---------- the switches, remembered in this browser ---------- */
const layOn={};
function layPref(k,old){let v=null;try{v=localStorage.getItem('digipin-show-'+k);if(v===null&&old)v=localStorage.getItem(old)}catch(e){}layOn[k]=v!=='0'}
/* the first version of these switches was for satellite only; its choices carry over */
layPref('names','digipin-sat-labels');layPref('admin');layPref('roads','digipin-sat-roads');layPref('borders','digipin-sat-borders');
/* while a game is on it decides about names and roads itself, without touching the saved switches: a function giving {names, roads}, or null */
var layForce=null;
const layIs=k=>{const f=layForce&&layForce();return f&&k in f?f[k]:layOn[k]};
function setLay(k,on){layOn[k]=on;try{localStorage.setItem('digipin-show-'+k,on?'1':'0')}catch(e){}layVis()}

/* ---------- which layer of a base style is what (OpenFreeMap uses the OpenMapTiles names, VersaTiles the Shortbread names) ---------- */
function layKind(l){const s=l['source-layer']||'';
  if(l.id==='adm_names')return'admin';
  if(/^(inb|adm_)/.test(l.id))return'borders';
  if(/^(boundary|boundaries)$/.test(s)&&l.type!=='symbol')return'base-border';
  if(l.type==='symbol')return/^(transportation|transportation_name|streets|street_labels)$/.test(s)?'road-name':'names';
  return/^(transportation|streets|street_polygons|bridges|ferries)$/.test(s)?'roads':null}
/* the base maps' own country and disputed lines are never shown: they follow the situation on the ground, not India's official view */
const baseCountry=id=>/^boundary_(2|disputed)$|^boundary[_-]country/.test(id);
function layShown(l){const k=layKind(l);
  return k==='admin'?layIs('names')&&layIs('admin'):k==='road-name'?layIs('names')&&layIs('roads')
    :k==='base-border'?layIs('borders')&&!admUp&&!baseCountry(l.id):k?layIs(k):null}
function layVis(){let st;try{st=map.getStyle()}catch(e){}if(!st)return;
  for(const l of st.layers){const on=layShown(l);if(on===null)continue;const v=on?'visible':'none',now=(l.layout&&l.layout.visibility)||'visible';if(v!==now)map.setLayoutProperty(l.id,'visibility',v)}}

/* ---------- state, district and taluka lines and names, from one file for every base map ----------
   The base maps leave out borders inside Arunachal Pradesh (they are marked as claimed by another country) and carry no district
   or taluka names, so both come from assets/admin-india.pmtiles, built by tools/build_admin.sh. If that file can't be read,
   the base map's own state and district lines stay on. */
const ADM_URL=new URL('assets/admin-india.pmtiles',location.href).href;
var admUp=false,admFile=new pmtiles.PMTiles(ADM_URL);
{const pr=new pmtiles.Protocol();pr.add(admFile);maplibregl.addProtocol('pmtiles',pr.tile)}
const admReady=admFile.getHeader().then(()=>true,()=>false);
/* each map style brings its own fonts; styles made of pictures have none, so they borrow OpenFreeMap's */
function admFont(){if(prov==='vt'&&layer==='map')return['noto_sans_regular'];
  if(!map.getStyle().glyphs)map.setGlyphs('https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf');return['Noto Sans Regular']}
function admAdd(before){
  if(map.getSource('adm'))return;
  const light=layer!=='sat'&&!(dark()&&prov!=='osm'),sat=layer==='sat',ink=sat?'#fff':light?'#6f6390':'#a79fc4',under=map.getLayer(before)?before:undefined;
  map.addSource('adm',{type:'vector',url:'pmtiles://'+ADM_URL,attribution:'LGD / Survey of India'});
  const line=(id,l,minzoom,width,dash,op)=>map.addLayer({id,type:'line',source:'adm','source-layer':'lines',minzoom,filter:['==',['get','l'],l],layout:{'line-join':'round'},
    paint:{'line-color':ink,'line-opacity':op,'line-dasharray':dash,'line-width':['interpolate',['linear'],['zoom'],...width]}},under);
  line('adm_taluka',6,8,sat?[8,.9,13,1.6]:[8,.5,13,1.2],[2,2],sat?.8:.6);
  line('adm_district',5,5,[5,.5,10,1.4,14,2],[4,2],sat?.85:.75);
  line('adm_state',4,3,[3,.7,6,1.5,10,2.8],[5,1.5],.9);
  const by=(d,t)=>['match',['get','l'],5,d,t];
  map.addLayer({id:'adm_names',type:'symbol',source:'adm','source-layer':'names',minzoom:6,filter:['any',['==',['get','l'],5],['>=',['zoom'],8.5]],
    layout:{'text-field':['get','n'],'text-font':admFont(),'text-transform':by('uppercase','none'),'text-letter-spacing':by(.12,.04),'text-max-width':8,'text-padding':4,
      'symbol-sort-key':['-',by(0,1e7),['get','a']],'text-size':['interpolate',['linear'],['zoom'],6,by(9.5,9),9,by(13,11),13,by(16,14)]},
    paint:{'text-color':sat?by('#ffe9b0','#e8f3ff'):light?by('#54407f','#3c6470'):by('#cfc3f2','#a9d3df'),'text-halo-color':light?'rgba(255,255,255,.9)':'rgba(0,0,0,.8)','text-halo-width':1.4}});
}

/* ---------- country borders: Natural Earth lines, India's official view ---------- */
var inbData=null;
function inbAdd(st,before){
  if(!inbData||map.getSource('inb'))return;const sat=layer==='sat',under=map.getLayer(before)?before:undefined;
  const base=st.layers.find(l=>l.type==='line'&&baseCountry(l.id)&&!/outline|disputed/.test(l.id)),paint=base&&{...base.paint};if(paint)delete paint['line-dasharray'];
  map.addSource('inb',{type:'geojson',data:inbData,attribution:'Natural Earth'});
  if(sat)map.addLayer({id:'inb-halo',type:'line',source:'inb',layout:{'line-join':'round'},paint:{'line-color':'rgba(0,0,0,.45)','line-width':3.6}},under);
  map.addLayer({id:'inb',type:'line',source:'inb',layout:{'line-join':'round'},paint:sat?{'line-color':'#ffd166','line-width':1.6,'line-opacity':.9}:(paint||{'line-color':'#8a8299','line-width':1.4})},under)}
/* ---------- the language of names: English, with the name in the local Indian script under it where the map has one ----------
   OpenStreetMap's own name of a place near the border can hold several languages at once ("班公错 སྤང་གོང་མཚོ།"). Kept: English,
   Indian scripts, Urdu, and the Tibetan script (Ladakhi is written in it). Left out: Chinese and every other script.
   English is name:latin (OpenFreeMap) or name_en (VersaTiles; OpenFreeMap's name_en can be a copy of the local name, so it is checked).
   The local name is name:nonlatin (OpenFreeMap) or name (VersaTiles). */
function nameText(kind,sep){
  /* a style can't look inside a word, so a script is told by the first and the last letter */
  const within=(v,...r)=>['all',...[['slice',v,0,1],['slice',v,-1]].map(c=>['any',...r.map(([a,b])=>['all',['>=',c,a],['<=',c,b]])])],
    LATIN=[['\u0001','\u036f'],['\u1e00','\u206f']],INDIC=['\u0900','\u0dff'],URDU=['\u0600','\u06ff'],TIB=['\u0f00','\u0fff'],
    str=k=>['to-string',['get',k]],eng=['case',...['name:latin','name_en','name'].flatMap(k=>[within(str(k),...LATIN),str(k)]),''],
    own=['to-string',['coalesce',['get','name:nonlatin'],['get','name']]],gap=['index-of',' ',own],
    /* rivers cross borders, and their local name often comes from the far side: no Tibetan or Urdu next to a river's English name, no Urdu next to a lake's */
    local=all=>{const r=[INDIC],t=all||kind!=='river';if(t)r.push(TIB);if(all||!kind)r.push(URDU);
      const cut=t?[['slice',own,['+',gap,1]],['slice',own,0,gap]].flatMap(v=>[within(v,TIB),v]):[];
      return['case',...r.flatMap(x=>[within(own,x),own]),...cut,'']};
  return['case',['==',eng,''],local(true),['==',local(),''],eng,['concat',eng,sep,local()]]}
function nameLang(st){for(const l of st.layers){const y=l.layout||{},t=y['text-field'],s=l['source-layer']||'';
  if(l.type!=='symbol'||!t||!/"name|\{name/.test(JSON.stringify(t)))continue;
  map.setLayoutProperty(l.id,'text-field',nameText(/^(waterway|water_lines_labels)$/.test(s)?'river':/^water/.test(s)?'lake':'',/^line/.test(y['symbol-placement'])?' ':'\n'))}}
var layGen=0;
map.on('style.load',async()=>{const gen=++layGen,st=map.getStyle(),first=st.layers.find(l=>l.type==='symbol'),before=first&&first.id;
  admUp=false;nameLang(st);layVis();layNote();
  const [ok]=await Promise.all([admReady,inbData||fetch('assets/borders-india-view.geojson').then(r=>r.json()).then(j=>inbData=j).catch(()=>{})]);
  if(gen!==layGen)return; /* the style was switched again meanwhile */
  if(ok){admUp=true;admAdd(before)}
  inbAdd(st,before);layVis()});

/* ---------- the checkboxes in Settings ---------- */
for(const [id,k] of [['nameChk','names'],['admChk','admin'],['roadChk','roads'],['borChk','borders']]){
  $(id).checked=layOn[k];$(id).addEventListener('change',e=>{setLay(k,e.target.checked);layNote()})}
/* the Standard map is a set of ready-made pictures, so what is painted in them can't be switched */
function layNote(){$('admChk').disabled=!layOn.names;$('layNote').hidden=!(prov==='osm'&&layer==='map')}
