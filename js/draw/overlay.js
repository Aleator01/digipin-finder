/* Canvas overlay: grid, lit cells, square labels, brackets, pin (the frame loop is started in js/main.js) */
/* ---------- overlay ---------- */
let path=null,pin=null,locked=0,gridB=B,prevB=null,gridA=1,hover=null,lockFx=null,brackets=null,pinDrop=0,running=false;
const light=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
const RED='#c8102e';
function drawGrid(b,alpha,labels){
  const [x0,y0]=P(b.minLon,b.maxLat),[x1,y1]=P(b.maxLon,b.minLat);
  if(x1-x0<20||alpha<=0)return;
  const xs=[0,1,2,3,4].map(i=>P(b.minLon+(b.maxLon-b.minLon)*i/4,b.maxLat)[0]);
  const ys=[0,1,2,3,4].map(i=>P(b.minLon,b.maxLat-(b.maxLat-b.minLat)*i/4)[1]);
  ctx.save();ctx.globalAlpha=alpha;
  for(let r=0;r<4;r++)for(let c=0;c<4;c++){
    const X=xs[c],Y=ys[r],w=xs[c+1]-X,h=ys[r+1]-Y,lt=labels?light[r][c]:0;
    if(lt>.02){ctx.fillStyle=`rgba(255,184,0,${.7*lt})`;ctx.fillRect(X,Y,w,h)}
    if(labels&&lockFx&&lockFx.r===r&&lockFx.c===c){const on=Math.floor(lockFx.t/90)%2===0||lockFx.t>540;ctx.fillStyle=on?'rgba(200,16,46,.5)':'rgba(255,184,0,.5)';ctx.fillRect(X,Y,w,h)}
    if(labels&&hover&&hover.r===r&&hover.c===c&&!running&&w<ctx.canvas.clientWidth*.45&&h<ctx.canvas.clientHeight*.45){ctx.fillStyle='rgba(200,16,46,.15)';ctx.fillRect(X,Y,w,h)}
  }
  ctx.beginPath();
  for(let i=1;i<4;i++){ctx.moveTo(xs[i],y0);ctx.lineTo(xs[i],y1);ctx.moveTo(x0,ys[i]);ctx.lineTo(x1,ys[i])}
  ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=3.5;ctx.stroke();ctx.strokeStyle=RED;ctx.lineWidth=1.5;ctx.stroke();ctx.lineWidth=3;ctx.strokeRect(x0,y0,x1-x0,y1-y0);
  if(labels){
    const fs=Math.max(13,Math.min(54,Math.min(xs[1]-xs[0],ys[1]-ys[0])*.32));
    ctx.font=`700 ${fs}px "Chakra Petch",monospace`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){
      const lt=light[r][c],x=(xs[c]+xs[c+1])/2,y=(ys[r]+ys[r+1])/2;
      ctx.globalAlpha=alpha*(lt>.3?1:.75);ctx.lineWidth=4;ctx.strokeStyle='rgba(255,255,255,.85)';ctx.strokeText(G[r][c],x,y);
      ctx.fillStyle=lt>.3?'#000':RED;ctx.fillText(G[r][c],x,y);
    }
  }
  ctx.restore();
}
/* each level's square is labelled with its DIGIPIN character, centred in the part of the square that is on screen.
   If the next level's square sits where the label would go, the label moves to the biggest free strip of the
   square beside it; if the next square fills the view, the parent's label is left out. Labels are see-through. */
function drawChips(){
  if(!showLabels||!path||running||!locked)return;
  const R=[];for(let l=0;l<locked;l++){const c=path[l].cell,[x0,y0]=P(c.minLon,c.maxLat),[x1,y1]=P(c.maxLon,c.minLat);R.push({x0,y0,x1,y1})}
  const cut=(a,b)=>{const r={x0:Math.max(a.x0,b.x0),y0:Math.max(a.y0,b.y0),x1:Math.min(a.x1,b.x1),y1:Math.min(a.y1,b.y1)};return r.x1>r.x0&&r.y1>r.y0?r:null};
  const sz=r=>Math.min(r.x1-r.x0,r.y1-r.y0),view={x0:0,y0:0,x1:W-64,y1:H-(innerWidth<=1180?134:60)}; /* keep clear of the zoom buttons and the bars at the bottom */
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  for(let l=0;l<locked;l++){
    const r=R[l],v=cut(r,view);if(!v)continue;
    const ch=l+1<locked?cut(R[l+1],v):null;
    if(ch&&ch.x0-v.x0<2&&ch.y0-v.y0<2&&v.x1-ch.x1<2&&v.y1-ch.y1<2)continue;
    let area=v;
    if(ch){const strips=[{x0:v.x0,y0:v.y0,x1:v.x1,y1:ch.y0},{x0:v.x0,y0:ch.y1,x1:v.x1,y1:v.y1},{x0:v.x0,y0:v.y0,x1:ch.x0,y1:v.y1},{x0:ch.x1,y0:v.y0,x1:v.x1,y1:v.y1}]
      .filter(s=>s.x1>s.x0&&s.y1>s.y0);area=strips.sort((a,b)=>sz(b)-sz(a))[0];if(!area)continue}
    let fs=Math.max(16,Math.min(80,sz(r)*.32));fs=Math.min(fs,sz(area)*.75);if(fs<13)continue;
    const x=(area.x0+area.x1)/2,sym=path[l].sym,lv=String(l+1);
    /* the last square holds the pin, so its label sits in the lower part, clear of the pin head */
    const y=l===path.length-1&&pin?area.y0+(area.y1-area.y0)*.74:(area.y0+area.y1)/2;
    ctx.font=`700 ${fs}px "Chakra Petch",monospace`;const w=ctx.measureText(sym).width;
    ctx.lineWidth=Math.max(3,fs*.14);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.strokeText(sym,x,y);
    ctx.fillStyle='rgba(200,16,46,.62)';ctx.fillText(sym,x,y);
    const fs2=Math.max(9,fs*.3);ctx.font=`600 ${fs2}px Inter,sans-serif`;
    ctx.lineWidth=3;ctx.strokeText(lv,x+w/2+fs2*.55,y+fs*.28);ctx.fillStyle='rgba(60,60,60,.6)';ctx.fillText(lv,x+w/2+fs2*.55,y+fs*.28);
  }
  ctx.restore();
}
function draw(){
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  if(globe)return;
  if(prevB)drawGrid(prevB,.35,false);
  drawGrid(gridB,gridA,true);
  if(path)for(let l=0;l<locked;l++){
    const c=path[l].cell,[x0,y0]=P(c.minLon,c.maxLat),[x1,y1]=P(c.maxLon,c.minLat);
    if(x1-x0>W*3)continue;
    ctx.strokeStyle=RED;ctx.lineWidth=x1-x0<4?1.5:3;ctx.strokeRect(x0,y0,Math.max(2,x1-x0),Math.max(2,y1-y0));
  }
  if(hl){
    const c=hl.b,[x0,y0]=P(c.minLon,c.maxLat),[x1,y1]=P(c.maxLon,c.minLat),a=.55+.45*Math.sin((performance.now()-hl.t)/140);
    if(x1-x0<W*3){ctx.save();ctx.fillStyle=`rgba(255,184,0,${.18+.17*a})`;ctx.fillRect(x0,y0,x1-x0,y1-y0);ctx.strokeStyle='#ffb800';ctx.lineWidth=4;ctx.globalAlpha=.6+.4*a;ctx.strokeRect(x0,y0,x1-x0,y1-y0);ctx.restore()}
  }
  if(brackets){
    const c=brackets.b,[x0,y0]=P(c.minLon,c.maxLat),[x1,y1]=P(c.maxLon,c.minLat),k=brackets.k;
    const cx=(x0+x1)/2,cy=(y0+y1)/2,hw=(x1-x0)/2*k+4,hh=(y1-y0)/2*k+4,L=Math.min(hw,hh)*.45;
    ctx.strokeStyle='#ffb800';ctx.lineWidth=4;ctx.beginPath();
    for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const px=cx+sx*hw,py=cy+sy*hh;ctx.moveTo(px,py-sy*L);ctx.lineTo(px,py);ctx.lineTo(px-sx*L,py)}
    ctx.stroke();
  }
  if(path&&!running){
    const box=(c,dash)=>{const [x0,y0]=P(c.minLon,c.maxLat),[x1,y1]=P(c.maxLon,c.minLat);if(x1-x0>W*4)return;ctx.save();ctx.setLineDash(dash?[8,6]:[]);ctx.fillStyle='rgba(255,184,0,.22)';ctx.fillRect(x0,y0,x1-x0,y1-y0);ctx.strokeStyle='#ffb800';ctx.lineWidth=3;ctx.strokeRect(x0,y0,x1-x0,y1-y0);ctx.restore()};
    if(path.length<10)box(path[path.length-1].cell,false);
    else if(prec<10)box(path[prec-1].cell,true);
  }
  drawChips();
  if(pin){
    const [x,y]=P(pin[1],pin[0]),h=pinDrop>0?-Math.abs(Math.sin(pinDrop*9))*22*pinDrop:0;
    ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(x,y,6,2.5,0,0,7);ctx.fill();
    /* during the switch the pin flashes red / amber at a calm pace (no rings, no strobe, no pulsing) */
    ctx.save();ctx.translate(x,y+h);if(pinBlink)ctx.scale(1.2,1.2);ctx.fillStyle=pinBlink&&Math.floor((performance.now()-pinBlink)/450)%2?'#ffb800':RED;ctx.strokeStyle='#fff';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-4,-10,-11,-14,-11,-22);ctx.arc(0,-22,11,Math.PI,0);ctx.bezierCurveTo(11,-14,4,-10,0,0);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,-22,4,0,7);ctx.fill();ctx.restore();
  }
}
const fx={gray:0,blur:0,bright:1};var pinBlink=null;
