/* India map layers for MapLibre GL JS: India's official country borders, state, district and taluka lines and names,
   and place names in English plus the local Indian script. Works on any OpenMapTiles (OpenFreeMap) or Shortbread (VersaTiles)
   style and on satellite pictures. A plain script: it sets window.IndiaMapLayers. Modules can import index.mjs instead. */
(function(){
'use strict';

const ID='iml-',SCHEME='india-map';
const DEFAULTS={names:true,admin:true,roads:true,borders:true,localNames:true};
const GLYPHS='https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const COLORS={
  light:{text:'#333',line:'#6f6390',border:'#8a8299',district:'#54407f',taluka:'#3c6470',halo:'rgba(255,255,255,.9)'},
  dark:{text:'#fff',line:'#a79fc4',border:'#8a8299',district:'#cfc3f2',taluka:'#a9d3df',halo:'rgba(0,0,0,.8)'},
  satellite:{text:'#fff',line:'#fff',border:'#ffd166',district:'#ffe9b0',taluka:'#e8f3ff',halo:'rgba(0,0,0,.8)'}
};
/* the data folder sits beside this file */
const HERE=typeof document!=='undefined'&&document.currentScript&&document.currentScript.src||'';

/* ---------- which layer of a base style is what ---------- */
/* the base maps' own country and disputed lines follow the situation on the ground, not India's official view */
const isCountry=l=>/^boundary_(2|disputed)$|^boundary[_-]country/.test(l.id)||/\["==",(\["get","admin_level"\]|"admin_level"),2\]/.test(JSON.stringify(l.filter||''));
function kindOf(l){const s=l['source-layer']||'';
  if(l.id===ID+'names')return'admin-name';
  if(l.id.startsWith(ID+'country'))return'country';
  if(l.id.startsWith(ID))return'admin-line';
  if(/^(boundary|boundaries)$/.test(s)&&l.type!=='symbol')return isCountry(l)?'base-country':'base-admin';
  if(l.type==='symbol')return/^(transportation|transportation_name|streets|street_labels)$/.test(s)?'road-name':s?'name':null;
  return/^(transportation|streets|street_polygons|bridges|ferries)$/.test(s)?'road':null}

/* ---------- the language of names: English, with the name in the local Indian script beside it ----------
   Two sources for the local name:
   1. The state: Tamil in Tamil Nadu, Marathi in Maharashtra and so on. OpenFreeMap's tiles carry eight Indian languages (name:ta ...);
      the others, and all of them for VersaTiles, come from data/local-names.json, which also has the area of each language.
   2. OpenStreetMap's own name of the place, which near the border can hold several languages at once.
      Kept: Indian scripts, Urdu, and the Tibetan script (Ladakhi is written in it). Every other script is left out.
   English is name:latin (OpenFreeMap) or name_en (VersaTiles; OpenFreeMap's name_en can be a copy of the local name, so it is checked).
   OpenStreetMap's own local name is name:nonlatin (OpenFreeMap) or name (VersaTiles). */
const TILE_LANGS=['hi','ta','te','kn','ml','bn','pa','ur'];

/* MapLibre can't join the letters of Indian scripts, so local names go into the label as small pictures drawn by the browser.
   A picture's name is iml-loc|size|layer|text; it is drawn when the map first asks for it */
const PIC=ID+'loc|',locPic=(id,px,v)=>['format',['image',['concat',PIC+px+'|'+id+'|',v]],{}];
function drawName(map,name,colors){
  const [,px,id,...rest]=name.split('|'),s=rest.join('|'),r=Math.max(2,Math.ceil(devicePixelRatio||1));
  const col=(k,d)=>{const v=map.getLayer(id)&&map.getPaintProperty(id,k);return typeof v==='string'?v:d};
  /* Tibetan letters are stacked, so they need a larger size to be readable */
  const size=px*(/[\u0f00-\u0fff]/.test(s)?1.35:1)*r,pad=3*r,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
  const font=`${size}px "Noto Sans","Nirmala UI",system-ui,sans-serif`;x.font=font;
  c.width=Math.ceil(x.measureText(s).width)+2*pad;c.height=Math.ceil(size*1.5);
  x.font=font;x.textBaseline='middle';x.lineJoin='round';x.lineWidth=2.6*r;
  x.strokeStyle=col('text-halo-color',colors.halo);x.strokeText(s,pad,c.height/2);
  x.fillStyle=col('text-color',colors.text);x.fillText(s,pad,c.height/2);
  map.addImage(name,x.getImageData(0,0,c.width,c.height),{pixelRatio:r})}

/* kind: place, village, river, lake or '' (anything else). sep: what goes between the two names. id: the map layer. px: size of the local name.
   data: what local-names.json holds, or null. inTiles: the tiles carry the languages of TILE_LANGS */
function nameText(kind,sep,id,px,data,inTiles){
  /* a style can't look inside a word, so a script is told by the first and the last letter */
  const within=(v,...r)=>['all',...[['slice',v,0,1],['slice',v,-1]].map(c=>['any',...r.map(([a,b])=>['all',['>=',c,a],['<=',c,b]])])],
    LATIN=[['\u0001','\u036f'],['\u1e00','\u206f']],INDIC=['\u0900','\u0dff'],URDU=['\u0600','\u06ff'],TIB=['\u0f00','\u0fff'],
    str=k=>['to-string',['get',k]],eng=['case',...['name:latin','name_en','name'].flatMap(k=>[within(str(k),...LATIN),str(k)]),''],
    own=['to-string',['coalesce',['get','name:nonlatin'],['get','name']]],gap=['index-of',' ',own],
    /* rivers cross borders, and their local name often comes from the far side: no Tibetan or Urdu next to a river's English name, no Urdu next to a lake's */
    far=kind==='river'||kind==='lake',
    local=all=>{const r=[INDIC],t=all||kind!=='river';if(t)r.push(TIB);if(all||!far)r.push(URDU);
      const cut=t?[['slice',own,['+',gap,1]],['slice',own,0,gap]].flatMap(v=>[within(v,TIB),v]):[];
      return['case',...r.flatMap(x=>[within(own,x),own]),...cut,'']};
  /* the state's language: cities, towns, villages and the states themselves. A let is worked out again at every use, so it is used as little as possible */
  const E=['var','eng'],box=(x,y,n)=>['within',{type:'Polygon',coordinates:[[[x,y],[x+n,y],[x+n,y+n],[x,y+n],[x,y]]]}],
    plain=v=>['case',['in','(',v],['slice',v,0,['index-of','(',v]],v]; /* without a note in brackets, such as the district */
  let loc=local();
  if(data&&(kind==='place'||kind==='village')){
    const lang=['case',...data.areas.flatMap(([x,y,parts])=>[box(x,y,data.cell),['case',...parts.flatMap(([l,co])=>[['within',{type:'MultiPolygon',coordinates:co}],l]),'']]),''],
      by=Object.keys(data.towns).flatMap(l=>{const t=data[kind==='village'?'villages':'towns'][l];
        return TILE_LANGS.includes(l)&&inTiles?[l,plain(str('name:'+l))]:t&&Object.keys(t).length?[l,['match',E,...Object.entries(t).flat(),'']]:[]});
    loc=['let','state',['match',lang,...by,''],['case',['!=',['var','state'],''],['var','state'],local()]]}
  const L=['var','loc'];
  return['let','eng',eng,['let','loc',loc,
    ['case',['==',E,''],['let','only',local(true),['case',['==',['var','only'],''],['format','',{}],locPic(id,px,['var','only'])]],
      ['==',L,''],['format',E,{}],['format',E,{},sep,{},...locPic(id,px,L).slice(1)]]]]}

/* ---------- the tile file, read under its own scheme so a page's own pmtiles:// setup is left alone ---------- */
const files=new WeakMap();
/* The file is read in small pieces. A host that ignores range requests sends all of it (5 MB) instead; then it is fetched once,
   kept, and the pieces are cut from it here. */
function source(pm,url){
  const net=new pm.FetchSource(url);let all=null;
  return{getKey:()=>url,async getBytes(at,len,signal,etag){
    if(!all)try{return await net.getBytes(at,len,signal,etag)}catch(e){
      if(!/Byte Serving/.test(e.message))throw e;
      if(!all){all=fetch(url).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer()});all.catch(()=>{all=null})}}
    return{data:(await all).slice(at,at+len)}}}}
function openFile(lib,pm,url){
  let p=files.get(lib);
  if(!p){p=new pm.Protocol();files.set(lib,p);
    lib.addProtocol(SCHEME,(req,abort)=>p.tile({...req,url:req.url.replace(SCHEME+'://','pmtiles://')},abort))}
  let f=p.get(url);if(!f){f=new pm.PMTiles(source(pm,url));p.add(f)}
  return f}

class IndiaLayers{
  /* map: a MapLibre map. options:
     maplibregl, pmtiles  the two libraries (default: the globals of those names)
     data                 address of the data folder (default: data/ beside this file)
     theme                'light', 'dark' or 'satellite', or a function that returns one (asked again after every setStyle)
     names, admin, roads, borders, localNames   switches, all on by default
     colors               replaces single colours of the theme */
  constructor(map,options={}){
    const {maplibregl:lib=globalThis.maplibregl,pmtiles:pm=globalThis.pmtiles,data,theme='light',colors={},...on}=options;
    if(!lib||!pm)throw new Error('IndiaLayers needs maplibregl and pmtiles');
    if(!data&&!HERE)throw new Error('IndiaLayers needs the "data" option: the address of its data folder');
    const base=new URL(data?data.replace(/\/?$/,'/'):'data/',data?document.baseURI:HERE);
    this.map=map;this.theme=theme;this.colors=colors;this.on={...DEFAULTS};this._pick(on);
    this._url=new URL('admin-india.pmtiles',base).href;this._file=openFile(lib,pm,this._url);
    /* if a file can't be read, the base map's own lines stay on in its place */
    this._head=this._file.getHeader().catch(e=>{console.warn('IndiaLayers: no state, district and taluka data',e);return null});
    this._lines=fetch(new URL('borders-india-view.geojson',base)).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})
      .catch(e=>{console.warn('IndiaLayers: no country borders',e);return null});
    this._local=null;
    this._names=fetch(new URL('local-names.json',base)).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(j=>{this._local=j})
      .catch(e=>console.warn('IndiaLayers: no names in the language of each state',e));
    this._gen=0;this._was=new Map();
    this._onImage=id=>{if(id.startsWith(PIC)&&!map.hasImage(id))drawName(map,id,this._look())};
    /* MapLibre 6 asks one function for missing pictures, so one that is already set is called too; MapLibre 5 sends an event */
    if(map.setMissingStyleImageResolver){const old=this._oldImage=map._missingStyleImageResolver||null;
      map.setMissingStyleImageResolver(this._resolve=id=>id.startsWith(PIC)?this._onImage(id):old&&old(id))}
    else map.on('styleimagemissing',this._onEvent=e=>this._onImage(e.id));
    this._onStyle=()=>this._apply();map.on('style.load',this._onStyle);
    /* resolves once the layers are on the map for the first time */
    this.ready=new Promise(done=>this._done=done);
    if(map.getStyle())this._apply()}

  _pick(on){for(const k in on){if(!(k in DEFAULTS))throw new Error('IndiaLayers: unknown option "'+k+'"');this.on[k]=!!on[k]}}

  /* set({roads:false}) */
  set(on){this._pick(on);if('localNames' in on)this._language();this._show();return this}
  get(){return{...this.on}}

  /* takes the layers off and gives the base style its own look back */
  remove(){const m=this.map;this._gen++;m.off('style.load',this._onStyle);
    if(!this._resolve)m.off('styleimagemissing',this._onEvent);
    else if(m._missingStyleImageResolver===this._resolve)m.setMissingStyleImageResolver(this._oldImage);
    if(!m.style)return;
    for(const l of m.getStyle().layers)if(l.id.startsWith(ID))m.removeLayer(l.id);
    for(const s of ['admin','country'])if(m.getSource(ID+s))m.removeSource(ID+s);
    for(const [id,w] of this._was)if(m.getLayer(id)){m.setLayoutProperty(id,'visibility',w.visibility);if(w.text)m.setLayoutProperty(id,'text-field',w.text)}
    this._was.clear();this._clearNames()}

  /* the pictures of names outlive a change of style, but their colours belong to the old one */
  _clearNames(){const m=this.map;for(const i of m.listImages())if(i.startsWith(PIC))m.removeImage(i)}

  /* the colours for the present theme */
  _look(){const theme=typeof this.theme==='function'?this.theme():this.theme;
    if(!COLORS[theme])throw new Error('IndiaLayers: unknown theme "'+theme+'"');
    return{...COLORS[theme],...this.colors,sat:theme==='satellite'}}

  async _apply(){
    const gen=++this._gen,m=this.map,st=m.getStyle();
    this._was=new Map(st.layers.map(l=>[l.id,{visibility:(l.layout&&l.layout.visibility)||'visible',text:l.type==='symbol'&&l.layout&&l.layout['text-field']}]));
    this._hasAdmin=this._hasCountry=false;this._clearNames();this._language();this._show();
    const [head,lines]=await Promise.all([this._head,this._lines,this._local?0:this._names.then(()=>{if(gen===this._gen&&this._local)this._language()})]);
    if(gen!==this._gen)return; /* the style was switched again meanwhile, or the layers were removed */
    const first=st.layers.find(l=>l.type==='symbol'),under=first&&first.id,c=this._look(),sat=c.sat;
    if(head)this._addAdmin(st,head,c,sat,under);
    if(lines)this._addCountry(st,lines,c,sat,under);
    this._show();this._done(this)}

  /* each map style brings its own fonts; styles made of pictures have none, so they borrow OpenFreeMap's */
  _font(st){
    if(!st.glyphs){this.map.setGlyphs(GLYPHS);return['Noto Sans Regular']}
    const all=st.layers.map(l=>l.layout&&l.layout['text-font']).filter(f=>Array.isArray(f)&&typeof f[0]==='string'&&!/^(literal|step|case|match)$/.test(f[0]));
    return all.find(f=>/regular/i.test(f[0]))||all[0]||['Noto Sans Regular']}

  _addAdmin(st,h,c,sat,under){
    const m=this.map,source=ID+'admin';
    m.addSource(source,{type:'vector',tiles:[SCHEME+'://'+this._url+'/{z}/{x}/{y}'],minzoom:h.minZoom,maxzoom:h.maxZoom,bounds:[h.minLon,h.minLat,h.maxLon,h.maxLat],
      /* street maps are OpenStreetMap data too and credit it themselves; over plain pictures it has to be said here */
      attribution:(st.layers.some(l=>l['source-layer'])?'':'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors, Overture Maps, ')+'LGD / Survey of India'});
    const line=(id,l,minzoom,width,dash,op)=>m.addLayer({id:ID+id,type:'line',source,'source-layer':'lines',minzoom,filter:['==',['get','l'],l],layout:{'line-join':'round'},
      paint:{'line-color':c.line,'line-opacity':op,'line-dasharray':dash,'line-width':['interpolate',['linear'],['zoom'],...width]}},under);
    line('taluka',6,8,sat?[8,.9,13,1.6]:[8,.5,13,1.2],[2,2],sat?.8:.6);
    line('district',5,5,[5,.5,10,1.4,14,2],[4,2],sat?.85:.75);
    line('state',4,3,[3,.7,6,1.5,10,2.8],[5,1.5],.9);
    const by=(d,t)=>['match',['get','l'],5,d,t];
    /* below the towns and cities, which come first where there is no room for both; a district's name then moves aside */
    const town=st.layers.find(l=>l.type==='symbol'&&/town|city|capital/.test(l.id));
    m.addLayer({id:ID+'names',type:'symbol',source,'source-layer':'names',minzoom:6,filter:['any',['==',['get','l'],5],['>=',['zoom'],8.5]],
      layout:{'text-field':['get','n'],'text-font':this._font(st),'text-transform':by('uppercase','none'),'text-letter-spacing':by(.12,.04),'text-max-width':8,'text-padding':4,
        'text-variable-anchor':['center','top','bottom','left','right'],'text-radial-offset':2,'text-justify':'auto',
        'symbol-sort-key':['-',by(0,1e7),['get','a']],'text-size':['interpolate',['linear'],['zoom'],6,by(9.5,9),9,by(13,11),13,by(16,14)]},
      paint:{'text-color':by(c.district,c.taluka),'text-halo-color':c.halo,'text-halo-width':1.4}},town&&town.id);
    this._hasAdmin=true}

  _addCountry(st,data,c,sat,under){
    const m=this.map,source=ID+'country',layout={'line-join':'round'},own=st.layers.find(l=>l.type==='line'&&kindOf(l)==='base-country'&&!/outline|disputed/.test(l.id));
    /* drawn the way the base map draws its own country borders, unless a colour was asked for */
    let paint={'line-color':c.border,'line-width':sat?1.6:1.4,'line-opacity':sat?.9:1};
    if(own&&!sat&&!this.colors.border){paint={...own.paint};delete paint['line-dasharray']}
    m.addSource(source,{type:'geojson',data,attribution:'Natural Earth'});
    if(sat)m.addLayer({id:ID+'country-halo',type:'line',source,layout,paint:{'line-color':'rgba(0,0,0,.45)','line-width':3.6}},under);
    m.addLayer({id:ID+'country',type:'line',source,layout,paint},under);
    this._hasCountry=true}

  _language(){const m=this.map,st=m.getStyle();if(!st)return;
    for(const l of st.layers){const w=this._was.get(l.id),y=l.layout||{},s=l['source-layer']||'';
      if(!w||!w.text||!/"name|\{name/.test(JSON.stringify(w.text)))continue;
      if(!this.on.localNames){m.setLayoutProperty(l.id,'text-field',w.text);continue}
      const country=/country|continent/.test(l.id),kind=/^(waterway|water_lines_labels)$/.test(s)?'river':/^water/.test(s)?'lake'
        :!/^(place|place_labels|boundary_labels)$/.test(s)||country?'':/village|other|suburb|hamlet|quarter|neighbo/.test(l.id)?'village':'place';
      /* the check of the new value is left out: it takes long with this much in it */
      m.setLayoutProperty(l.id,'text-field',nameText(kind,/^line/.test(y['symbol-placement'])?' ':'\n',l.id,kind==='place'||country?14:12,this._local,s==='place'),{validate:false})}}

  _show(){const m=this.map,st=m.getStyle(),o=this.on;if(!st)return;
    const want={'admin-name':o.names&&o.admin,'road-name':o.names&&o.roads,name:o.names,road:o.roads,country:o.borders,'admin-line':o.borders,
      'base-country':o.borders&&!this._hasCountry,'base-admin':o.borders&&!this._hasAdmin};
    for(const l of st.layers){const k=kindOf(l);if(!k)continue;
      const w=this._was.get(l.id),v=want[k]&&!(w&&w.visibility==='none')?'visible':'none',now=(l.layout&&l.layout.visibility)||'visible';
      if(v!==now)m.setLayoutProperty(l.id,'visibility',v)}}
}

globalThis.IndiaMapLayers={...globalThis.IndiaMapLayers,IndiaLayers};
})();
