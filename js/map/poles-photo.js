/* Satellite pictures of the poles on the globe. The world imagery stops at about 85° north and south, but Esri has the same kind of
   imagery in two polar maps (seen from above each pole, not Mercator). MapLibre can't draw those, so this is a small WebGL layer of its own:
   a round sheet over each pole, coloured from the polar tiles. Until they arrive, or if they fail, the plain caps of poles.js show. */
const POLAR='https://server.arcgisonline.com/ArcGIS/rest/services/Polar/',POLAR_RES=238810.8147546; /* metres per pixel at level 0, on both maps */
/* ox, oy: corner the tiles are counted from. f: map position of the pole. s: north or south. lon0: the meridian that points down (north) or up (south).
   max: deepest level used; past level 8 the northern sea has no more detail and turns darker */
const POLES=[{s:1,name:'Arctic_Imagery',ox:-28567784.109255,oy:32567784.109255,f:2e6,lon0:-150,max:8},
  {s:-1,name:'Antarctic_Imagery',ox:-33699550.99203,oy:33699551.01703,f:0,lon0:0,max:12}];
/* the sheet starts at 83.2° and is solid from 84°, where the plain cap begins, so the two never show together */
const PH_FROM=83.2,PH_FULL=84,PH_BASE=7,PH_N=8;
/* metres from the pole on the polar map (polar stereographic on WGS84; the north map has scale .994 at the pole, the south one is true at 71°) */
const polT=lat=>{const e=Math.sqrt(WE2),p=lat*RAD,q=e*Math.sin(p);return Math.tan(Math.PI/4-p/2)/((1-q)/(1+q))**(e/2)};
function polRho(s,lat){const a=WA*1000,e=Math.sqrt(WE2),t=polT(lat);
  if(s>0)return 2*a*.994*t/Math.sqrt((1+e)**(1+e)*(1-e)**(1-e));
  const c=71*RAD;return a*Math.cos(c)/Math.sqrt(1-WE2*Math.sin(c)**2)*t/polT(71)}
/* position on the polar map, counted from the pole */
function polXY(p,lon,lat){const r=polRho(p.s,Math.abs(lat)),a=(lon-p.lon0)*RAD;return[r*Math.sin(a),-p.s*r*Math.cos(a)]}

const PH_VS=`attribute vec3 a_pos;attribute vec3 a_map;uniform mat4 u_m;uniform vec4 u_clip;varying highp vec2 v_xy;varying highp float v_lat;varying highp float v_see;
void main(){v_xy=a_map.xy;v_lat=a_map.z;v_see=dot(a_pos,u_clip.xyz)+u_clip.w;gl_Position=u_m*vec4(a_pos,1.0);gl_Position.z=0.0;}`;
/* u_a and u_b are the wide and the sharp picture; u_wa and u_wb say where each lies: left, top, 1/size. The colours are brought to those of the
   world imagery, measured where the two overlap (82° to 85°). In the north only the sea needs it: land and snow have red in them */
const PH_FS=`precision highp float;varying highp vec2 v_xy;varying highp float v_lat;varying highp float v_see;
uniform sampler2D u_a,u_b;uniform vec3 u_wa,u_wb;uniform float u_north,u_op;
vec4 pic(sampler2D t,vec3 w){vec2 q=vec2(v_xy.x-w.x,w.y-v_xy.y)*w.z;vec4 c=texture2D(t,q);return w.z==0.0||q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0?vec4(0.0):c;}
void main(){if(v_see<0.0)discard;vec4 a=pic(u_a,u_wa),b=pic(u_b,u_wb);a=b+a*(1.0-b.a);if(a.a<.004)discard;vec3 c=a.rgb/a.a;
  vec3 sea=vec3(dot(c,vec3(-.113,.604,.131))-.031,dot(c,vec3(-.532,.763,.357))+.093,dot(c,vec3(-.474,.631,.384))+.166);
  c=u_north>.5?mix(sea,c,smoothstep(.12,.35,c.r)):c*vec3(1.064,1.067,1.045);
  float o=a.a*u_op*smoothstep(${PH_FROM.toFixed(2)},${PH_FULL.toFixed(2)},v_lat);gl_FragColor=vec4(clamp(c,0.0,1.0)*o,o);}`;

/* the sheet: rings of points from the edge to the pole. For each point: place on a ball of radius 1, place on the polar map (thousands of km), latitude */
function polMesh(p){const lats=[],v=[],ix=[],m=120;for(let a=PH_FROM;a<89.99;a+=.34)lats.push(a);lats.push(90);
  for(const a of lats)for(let k=0;k<=m;k++){const lon=k*360/m-180,la=a*RAD,lo=lon*RAD,[x,y]=polXY(p,lon,a);
    v.push(Math.sin(lo)*Math.cos(la),p.s*Math.sin(la),Math.cos(lo)*Math.cos(la),x/1e6,y/1e6,a)}
  for(let i=0;i<lats.length-1;i++)for(let k=0;k<m;k++){const a=i*(m+1)+k,b=a+m+1;ix.push(a,b,a+1,a+1,b,b+1)}
  return{v:new Float32Array(v),ix:new Uint16Array(ix)}}

/* ---------- pictures: PH_N by PH_N tiles in one texture, filled as they arrive ---------- */
function polWindow(gl,p,lv,col,row){
  const px=PH_N*256,size=POLAR_RES/2**lv*256,w={lv,col,row,left:0,queue:[],dead:false,ok:0,
    at:[(p.ox+col*size-p.f)/1e6,(p.oy-row*size-p.f)/1e6,1e6/(size*PH_N)],tex:gl.createTexture()};
  gl.bindTexture(gl.TEXTURE_2D,w.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,px,px,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.generateMipmap(gl.TEXTURE_2D);
  const far=polRho(p.s,PH_FROM),near=(a,b)=>Math.max(a,Math.min(b,0));
  for(let j=0;j<PH_N;j++)for(let i=0;i<PH_N;i++){
    const x=p.ox+(col+i)*size-p.f,y=p.oy-(row+j+1)*size-p.f;if(Math.hypot(near(x,x+size),near(y,y+size))>far)continue; /* not under the sheet */
    const im=new Image();im.crossOrigin='anonymous';w.left++;
    im.onload=()=>{w.left--;w.ok++;if(!w.dead){w.queue.push([im,i*256,j*256]);map.triggerRepaint()}};
    im.onerror=()=>{w.left--;if(!w.dead)map.triggerRepaint()};
    im.src=`${POLAR}${p.name}/MapServer/tile/${lv}/${row+j}/${col+i}`}
  return w}
function polUpload(gl,w){if(!w.queue.length)return;
  gl.bindTexture(gl.TEXTURE_2D,w.tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  for(const [im,x,y] of w.queue)gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,im);
  w.queue=[];gl.generateMipmap(gl.TEXTURE_2D)}
function polDrop(gl,w){if(w){w.dead=true;gl.deleteTexture(w.tex)}}

/* ---------- the layer ---------- */
/* is any of this pole's sheet on screen? Its nearest point to the middle of the view tells */
function polSeen(p){const c=map.getCenter(),q=onBall(c.lng,p.s*Math.max(p.s*c.lat,PH_FROM));return q[2]&&q[1]>-20&&q[1]<H+20}
/* the sharp picture for the present view: level and first tile, or null when the wide one is sharp enough */
function polWant(p){const c=map.getCenter(),mpp=6371008.8/ball.R,lv=Math.min(p.max,Math.round(Math.log2(POLAR_RES/mpp)));
  if(lv<=PH_BASE)return null;const size=POLAR_RES/2**lv*256,la=p.s*Math.max(p.s*c.lat,PH_FROM),[x,y]=polXY(p,c.lng,la);
  return{lv,col:Math.round((x+p.f-p.ox)/size-PH_N/2),row:Math.round((p.oy-y-p.f)/size-PH_N/2)}}
function polPhoto(){
  let prog,loc,sheets=[],blank;
  const sh=(gl,t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
  const same=(a,b)=>a&&b&&a.lv===b.lv&&a.col===b.col&&a.row===b.row;
  return{id:'poles_photo',type:'custom',renderingMode:'2d',
    onAdd(m,gl){
      prog=gl.createProgram();gl.attachShader(prog,sh(gl,gl.VERTEX_SHADER,PH_VS));gl.attachShader(prog,sh(gl,gl.FRAGMENT_SHADER,PH_FS));gl.linkProgram(prog);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){console.warn('polar imagery:',gl.getProgramInfoLog(prog));prog=null;return}
      loc={};for(const u of['u_m','u_clip','u_a','u_b','u_wa','u_wb','u_north','u_op'])loc[u]=gl.getUniformLocation(prog,u);
      loc.pos=gl.getAttribLocation(prog,'a_pos');loc.map=gl.getAttribLocation(prog,'a_map');
      blank=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,blank);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      sheets=POLES.map(p=>{const q=polMesh(p),vb=gl.createBuffer(),ib=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,q.v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,q.ix,gl.STATIC_DRAW);
        return{p,vb,ib,n:q.ix.length,wide:null,sharp:null,next:null,t0:0}})},
    onRemove(m,gl){for(const s of sheets){for(const w of[s.wide,s.sharp,s.next])polDrop(gl,w);gl.deleteBuffer(s.vb);gl.deleteBuffer(s.ib)}
      sheets=[];gl.deleteTexture(blank);gl.deleteProgram(prog);prog=null},
    render(gl,o){
      if(!prog||!globe)return;ballSync();const d=o.defaultProjectionData;if(!ball||d.projectionTransition<1)return;
      for(const s of sheets){const p=s.p;if(!polSeen(p))continue;
        if(!s.wide){const size=POLAR_RES/2**PH_BASE*256;s.wide=polWindow(gl,p,PH_BASE,Math.round((p.f-p.ox)/size)-PH_N/2,Math.round((p.oy-p.f)/size)-PH_N/2)}
        /* a sharper picture is fetched once the view rests, and takes over when all of it is there */
        if(!map.isMoving()){const w=polWant(p);
          if(!w){for(const k of['sharp','next']){polDrop(gl,s[k]);s[k]=null}}
          else if(same(w,s.sharp)){polDrop(gl,s.next);s.next=null}
          else if(!same(w,s.next)){polDrop(gl,s.next);s.next=polWindow(gl,p,w.lv,w.col,w.row)}}
        polUpload(gl,s.wide);if(s.next){polUpload(gl,s.next);if(!s.next.left){polDrop(gl,s.sharp);s.sharp=s.next;s.next=null}}
        /* the wide picture fades in once it is complete, so no single tiles pop up */
        if(s.wide.left||!s.wide.ok)continue;if(!s.t0)s.t0=performance.now();const op=Math.min(1,(performance.now()-s.t0)/400);if(op<1)map.triggerRepaint();
        gl.useProgram(prog);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
        gl.uniformMatrix4fv(loc.u_m,false,d.mainMatrix);gl.uniform4fv(loc.u_clip,d.clippingPlane);gl.uniform1f(loc.u_north,p.s>0?1:0);gl.uniform1f(loc.u_op,op);
        const pic=(i,w,t,a)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,w?w.tex:blank);gl.uniform1i(t,i);gl.uniform3fv(a,w?w.at:[0,0,0])};
        pic(1,s.sharp,loc.u_b,loc.u_wb);pic(0,s.wide,loc.u_a,loc.u_wa);
        gl.bindBuffer(gl.ARRAY_BUFFER,s.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.ib);
        for(const [l,off] of[[loc.pos,0],[loc.map,12]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,off)}
        gl.drawElements(gl.TRIANGLES,s.n,gl.UNSIGNED_SHORT,0)}}}}
