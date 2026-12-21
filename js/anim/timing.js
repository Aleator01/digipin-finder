/* Animation timing: run id, wait, ease curves, tween, smooth camera fly */
/* ---------- timing ---------- */
let RUN=0,SP=reduce?.25:1;
const raf=()=>new Promise(r=>requestAnimationFrame(r));
async function wait(ms,id){const end=performance.now()+ms*SP;while(performance.now()<end){await raf();if(id!==RUN)throw 0}}
const ease={io:t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,sine:t=>-(Math.cos(Math.PI*t)-1)/2,out:t=>1-(1-t)**4};
async function fly(to,ms,id,e=ease.io,blur=0){
  const a=cur(),A=maplibregl.MercatorCoordinate.fromLngLat([a.lng,a.lat]),Bm=maplibregl.MercatorCoordinate.fromLngLat([to.lng,to.lat]);
  const t0=performance.now(),dur=Math.max(1,ms*SP),dz=to.z-a.z;
  for(;;){
    await raf();if(id!==RUN)throw 0;
    const t=Math.min(1,(performance.now()-t0)/dur),k=e(t),z=a.z+dz*k;
    const w=Math.abs(dz)>.01?(1-2**(a.z-z))/(1-2**(a.z-to.z)):k;
    const ll=new maplibregl.MercatorCoordinate(A.x+(Bm.x-A.x)*w,A.y+(Bm.y-A.y)*w).toLngLat();
    map.jumpTo({center:ll,zoom:z});
    if(blur&&!reduce)fx.blur=blur*Math.sin(Math.PI*t)**2;
    if(t>=1){fx.blur=0;return}
  }
}
async function tween(fn,ms,id,e=ease.io){const t0=performance.now(),dur=Math.max(1,ms*SP);for(;;){await raf();if(id!==RUN)throw 0;const t=Math.min(1,(performance.now()-t0)/dur);fn(e(t));if(t>=1)return}}
