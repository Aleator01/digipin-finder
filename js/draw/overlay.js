/* Canvas overlay, on the flat map and the globe: grid, lit cells, square labels, brackets, pin (the frame loop is started in js/main.js) */
/* ---------- overlay ---------- */
let path=null,pin=null,locked=0,gridB=B,prevB=null,gridA=1,hover=null,lockFx=null,brackets=null,pinDrop=0,running=false;
const light=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
const RED='#c8102e';
function drawGrid(b,alpha,labels){
  const box=boxRect(b);if(!box||box.x1-box.x0<20||alpha<=0)return;
  const dLon=(b.maxLon-b.minLon)/4,dLat=(b.maxLat-b.minLat)/4,lon=i=>b.minLon+dLon*i,lat=i=>b.maxLat-dLat*i;
  const cell=(r,c)=>({minLon:lon(c),maxLon:lon(c+1),minLat:lat(r+1),maxLat:lat(r)});
  const fill=(r,c,ink)=>{ctx.fillStyle=ink;ctx.beginPath();boxPath(ctx,cell(r,c));ctx.fill()};
  ctx.save();ctx.globalAlpha=alpha;
  if(labels)for(let r=0;r<4;r++)for(let c=0;c<4;c++){
    const lt=light[r][c];if(lt>.02)fill(r,c,`rgba(255,184,0,${.7*lt})`);
    if(lockFx&&lockFx.r===r&&lockFx.c===c){const on=Math.floor(lockFx.t/90)%2===0||lockFx.t>540;fill(r,c,on?'rgba(200,16,46,.5)':'rgba(255,184,0,.5)')}
    if(hover&&hover.r===r&&hover.c===c&&!running&&(box.x1-box.x0)/4<W*.45&&(box.y1-box.y0)/4<H*.45)fill(r,c,'rgba(200,16,46,.15)');
  }
  ctx.beginPath();
  for(let i=1;i<4;i++){lineTo(ctx,lon(i),b.maxLat,lon(i),b.minLat);lineTo(ctx,b.minLon,lat(i),b.maxLon,lat(i))}
  ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=3.5;ctx.stroke();ctx.strokeStyle=RED;ctx.lineWidth=1.5;ctx.stroke();
  ctx.beginPath();lineTo(ctx,lon(0),b.maxLat,lon(0),b.minLat);lineTo(ctx,lon(4),b.maxLat,lon(4),b.minLat);lineTo(ctx,b.minLon,lat(0),b.maxLon,lat(0));lineTo(ctx,b.minLon,lat(4),b.maxLon,lat(4));
  ctx.lineWidth=3;ctx.lineCap='square';ctx.stroke();
  if(labels){
    const fs=Math.max(13,Math.min(54,Math.min(box.x1-box.x0,box.y1-box.y0)/4*.32));
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){
      const q=boxRect(cell(r,c));if(!q)continue;const lt=light[r][c];
      squareChar(ctx,G[r][c],(q.x0+q.x1)/2,(q.y0+q.y1)/2,fs,alpha*(lt>.3?1:.75),lt>.3?'#000':RED);
    }
  }
  ctx.restore();
}
/* each level's square is labelled with its DIGIPIN character, centred in the part of the square that is on screen.
   If the next level's square sits where the label would go, the label moves to the biggest free strip of the
   square beside it; if the next square fills the view, the parent's label is left out. Labels are see-through. */
function drawChips(){
  if(!showLabels||!path||running||!locked)return;
  const R=[];for(let l=0;l<locked;l++){R.push(boxRect(path[l].cell))}
  const cut=(a,b)=>{const r={x0:Math.max(a.x0,b.x0),y0:Math.max(a.y0,b.y0),x1:Math.min(a.x1,b.x1),y1:Math.min(a.y1,b.y1)};return r.x1>r.x0&&r.y1>r.y0?r:null};
  const sz=r=>Math.min(r.x1-r.x0,r.y1-r.y0),view={x0:0,y0:0,x1:W-64,y1:H-(innerWidth<=1180?134:60)}; /* keep clear of the zoom buttons and the bars at the bottom */
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  for(let l=0;l<locked;l++){
    const r=R[l],v=r&&cut(r,view);if(!v)continue;
    const ch=l+1<locked&&R[l+1]?cut(R[l+1],v):null;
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
  ballSync();drawBack();
  if(prevB)drawGrid(prevB,.35,false);
  drawGrid(gridB,gridA,true);
  if(gameOn)gameDraw();
  if(globe&&!gameOn)gSizes(ctx);
  const stroke=(b,ink,w)=>{ctx.beginPath();boxPath(ctx,b);ctx.strokeStyle=ink;ctx.lineWidth=w;ctx.stroke()},wide=q=>!q||q.x1-q.x0>W*3;
  if(path)for(let l=0;l<locked;l++){
    const c=path[l].cell,q=boxRect(c);if(wide(q))continue;
    stroke(c,RED,q.x1-q.x0<4?1.5:3);
  }
  if(hl){
    const a=.55+.45*Math.sin((performance.now()-hl.t)/140);
    if(!wide(boxRect(hl.b))){ctx.save();ctx.beginPath();boxPath(ctx,hl.b);ctx.fillStyle=`rgba(255,184,0,${.18+.17*a})`;ctx.fill();ctx.globalAlpha=.6+.4*a;stroke(hl.b,'#ffb800',4);ctx.restore()}
  }
  const bk=brackets&&boxRect(brackets.b);
  if(bk){
    const {x0,y0,x1,y1}=bk,k=brackets.k;
    const cx=(x0+x1)/2,cy=(y0+y1)/2,hw=(x1-x0)/2*k+4,hh=(y1-y0)/2*k+4,L=Math.min(hw,hh)*.45;
    ctx.strokeStyle='#ffb800';ctx.lineWidth=4;ctx.beginPath();
    for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const px=cx+sx*hw,py=cy+sy*hh;ctx.moveTo(px,py-sy*L);ctx.lineTo(px,py);ctx.lineTo(px-sx*L,py)}
    ctx.stroke();
  }
  if(path&&!running){
    const box=(c,dash)=>{const q=boxRect(c);if(!q||q.x1-q.x0>W*4)return;ctx.save();ctx.setLineDash(dash?[8,6]:[]);ctx.beginPath();boxPath(ctx,c);ctx.fillStyle='rgba(255,184,0,.22)';ctx.fill();stroke(c,'#ffb800',3);ctx.restore()};
    if(path.length<10)box(path[path.length-1].cell,false);
    else if(prec<10)box(path[prec-1].cell,true);
  }
  drawChips();
  const at=pin&&P(pin[1],pin[0]);
  if(at&&at[2]!==false){
    const [x,y]=at,h=pinDrop>0?-Math.abs(Math.sin(pinDrop*9))*22*pinDrop:0;
    ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(x,y,6,2.5,0,0,7);ctx.fill();
    /* during the switch the pin flashes red / amber at a calm pace (no rings, no strobe, no pulsing) */
    ctx.save();ctx.translate(x,y+h);if(pinBlink)ctx.scale(1.2,1.2);ctx.fillStyle=pinBlink&&Math.floor((performance.now()-pinBlink)/450)%2?'#ffb800':RED;ctx.strokeStyle='#fff';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-4,-10,-11,-14,-11,-22);ctx.arc(0,-22,11,Math.PI,0);ctx.bezierCurveTo(11,-14,4,-10,0,0);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,-22,4,0,7);ctx.fill();ctx.restore();
  }
}
const fx={gray:0,blur:0,bright:1};var pinBlink=null;
