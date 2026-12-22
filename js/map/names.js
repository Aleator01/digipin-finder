/* The language of place names on the map: English, with the name in the local Indian script under it.
   Two sources for the local name:
   1. The state: Tamil in Tamil Nadu, Marathi in Maharashtra and so on. OpenFreeMap's tiles carry eight Indian languages (name:ta ...);
      the others, and all of them for VersaTiles, come from assets/local-names.json, built by tools/build_local_names.py.
      That file also has the area of each language.
   2. OpenStreetMap's own name of the place, which near the border can hold several languages at once ("班公错 སྤང་གོང་མཚོ།").
      Kept: Indian scripts, Urdu, and the Tibetan script (Ladakhi is written in it). Left out: Chinese and every other script.
   English is name:latin (OpenFreeMap) or name_en (VersaTiles; OpenFreeMap's name_en can be a copy of the local name, so it is checked).
   OpenStreetMap's own local name is name:nonlatin (OpenFreeMap) or name (VersaTiles). */
var locData=null;
const locReady=fetch('assets/local-names.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{locData=j},()=>{});
const TILE_LANGS=['hi','ta','te','kn','ml','bn','pa','ur'];

/* MapLibre can't join the letters of Indian scripts, so local names go into the label as small pictures drawn by the browser.
   A picture's name is loc|size|layer|text; it is drawn when the map first asks for it */
const locPic=(id,px,v)=>['format',['image',['concat',`loc|${px}|${id}|`,v]],{}];
map.on('styleimagemissing',e=>{if(!e.id.startsWith('loc|')||map.hasImage(e.id))return;
  const [,px,id,...rest]=e.id.split('|'),s=rest.join('|'),r=Math.max(2,Math.ceil(devicePixelRatio||1));
  const col=(k,d)=>{const v=map.getLayer(id)&&map.getPaintProperty(id,k);return typeof v==='string'?v:d},light=layer!=='sat'&&!dark();
  /* Tibetan letters are stacked, so they need a larger size to be readable */
  const size=px*(/[\u0f00-\u0fff]/.test(s)?1.35:1)*r,pad=3*r,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
  const font=`${size}px "Noto Sans","Nirmala UI",system-ui,sans-serif`;x.font=font;
  c.width=Math.ceil(x.measureText(s).width)+2*pad;c.height=Math.ceil(size*1.5);
  x.font=font;x.textBaseline='middle';x.lineJoin='round';x.lineWidth=2.6*r;
  x.strokeStyle=col('text-halo-color',light?'rgba(255,255,255,.9)':'rgba(0,0,0,.8)');x.strokeText(s,pad,c.height/2);
  x.fillStyle=col('text-color',light?'#333':'#fff');x.fillText(s,pad,c.height/2);
  map.addImage(e.id,x.getImageData(0,0,c.width,c.height),{pixelRatio:r})});

/* kind: place, village, river, lake or '' (anything else). id: the map layer. sep: what goes between the two names */
function nameText(kind,sep,id,px){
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
  if(locData&&(kind==='place'||kind==='village')){
    const lang=['case',...locData.areas.flatMap(([x,y,parts])=>[box(x,y,locData.cell),['case',...parts.flatMap(([l,co])=>[['within',{type:'MultiPolygon',coordinates:co}],l]),'']]),''],
      by=Object.keys(locData.towns).flatMap(l=>{const t=locData[kind==='village'?'villages':'towns'][l];
        return TILE_LANGS.includes(l)&&prov!=='vt'?[l,plain(str('name:'+l))]:t&&Object.keys(t).length?[l,['match',E,...Object.entries(t).flat(),'']]:[]});
    loc=['let','state',['match',lang,...by,''],['case',['!=',['var','state'],''],['var','state'],local()]]}
  const L=['var','loc'];
  return['let','eng',eng,['let','loc',loc,
    ['case',['==',E,''],['let','only',local(true),['case',['==',['var','only'],''],['format','',{}],locPic(id,px,['var','only'])]],
      ['==',L,''],['format',E,{}],['format',E,{},sep,{},...locPic(id,px,L).slice(1)]]]]}
function nameLang(st){for(const l of st.layers){const y=l.layout||{},t=y['text-field'],s=l['source-layer']||'';
  if(l.type!=='symbol'||!t||!/"name|\{name/.test(JSON.stringify(t)))continue;
  const country=/country|continent/.test(l.id),kind=/^(waterway|water_lines_labels)$/.test(s)?'river':/^water/.test(s)?'lake'
    :!/^(place|place_labels|boundary_labels)$/.test(s)||country?'':/village|other|suburb|hamlet|quarter|neighbo/.test(l.id)?'village':'place';
  map.setLayoutProperty(l.id,'text-field',nameText(kind,/^line/.test(y['symbol-placement'])?' ':'\n',l.id,kind==='place'||country?14:12),{validate:false})}} /* the check takes long with this much in it */
