/* The show: slot spin, lock cell, run() (spin, switch, glide, pin drop, ease out), pick() */
/* ---------- the show ---------- */
async function slot(l,id){
  /* one pass in the spec's spiral order, starting at 2 and stopping on the target symbol:
     150 ms per cell, with the last two cells slowing to 220 and 320 ms */
  const t=SPIRAL.indexOf(path[l].sym);
  for(let k=0;k<=t;k++){
    const sym=SPIRAL[k],[r,c]=POS[sym];light[r][c]=1;
    slots[l].textContent=sym;slots[l].className='spin';tick(k);
    await wait(k===t?320:k===t-1?220:150,id);
  }
}
async function lockCell(l,id,d=420){
  const p=path[l];lockFx={r:p.r,c:p.c,t:0};thunk();lockSlot(l);
  await tween(k=>lockFx.t=k*560*420/d,d,id,t=>t);lockFx=null;locked=l+1;
}
/* one "switch" camera step: a smooth eased glide, a soft blur at peak speed, a low boom and a short hold */
async function step(to,id,up){
  whoosh(up,.4*SP+.05);
  await fly(to,380,id,ease.sine,1.6);
  boom();await wait(170,id);
}
/* Switch style push in: three short eased zoom-ins with a settle between, landing on the target */
function part(a,b,k){
  const z=a.z+(b.z-a.z)*k,w=Math.abs(b.z-a.z)>.01?(1-2**(a.z-z))/(1-2**(a.z-b.z)):k;
  const A=maplibregl.MercatorCoordinate.fromLngLat([a.lng,a.lat]),Bm=maplibregl.MercatorCoordinate.fromLngLat([b.lng,b.lat]);
  const ll=new maplibregl.MercatorCoordinate(A.x+(Bm.x-A.x)*w,A.y+(Bm.y-A.y)*w).toLngLat();
  return{lng:ll.lng,lat:ll.lat,z};
}
async function push(to,id){const a=cur();for(const k of [1/3,2/3,1])await step(part(a,to,k),id,false)}

let last=null;
function finish(){
  running=false;interact(true);setRung(-1);locked=path.length;$('runbar').hidden=false;setBar(false);$('bmSave').disabled=false;
  status(`${doneMsg()}${acc?accNote(acc):''}`);
  $('copy').disabled=false;$('clear').disabled=false;afterDone();histAdd();lookupPlace();
}
async function run(lat,lon,n=10){
  if(globe){globe=false;$('globe').setAttribute('aria-pressed',false);fig.classList.remove('globe-on');$('globeInfo').hidden=true;gRemove()}
  if(mq.matches)drawer(false);
  const A=runAnim();
  const id=++RUN;running=true;setBar(true);curPlace=null;$('place').hidden=true;$('clear').disabled=false;interact(false);$('runbar').hidden=false;
  if(!AC&&sound){try{AC=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'playback'})}catch(e){}}
  if(AC&&AC.state==='suspended')AC.resume();
  swDecode();swStop();camFx=null;
  last=[lat,lon,n];path=encode(lat,lon).slice(0,n);pin=n===10?[lat,lon]:null;locked=0;$('share').disabled=$('copyCode').disabled=$('copyText').disabled=$('qrBtn').disabled=true;$('qrBox').hidden=true;$('qrBtn').setAttribute('aria-expanded',false);gridB=B;prevB=null;gridA=1;lockFx=null;brackets=null;fx.gray=fx.blur=0;fx.bright=1;pinDrop=0;pinBlink=null;
  resetPanel();$('copy').disabled=true;$('replay').disabled=false;$('hint').style.opacity=0;hud('');$('vig').style.opacity=0;
  status(`Finding the DIGIPIN for <b>${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E</b>…`);
  $('bmSave').disabled=true;
  if(A==='instant'){finishNow();return}
  try{
    const home=fit(B,.94),c=cur();
    if(Math.abs(c.z-home.z)>.08||Math.abs(c.lng-home.lng)>1||Math.abs(c.lat-home.lat)>1)await fly(home,800,id);
    if(A==='simple')await simpleShow(id);else{
    /* Simple zoom + switch: one smooth zoom through levels 1 to 4, then the switch and glide as in Full show */
    if(A==='zoomswitch')await simpleShow(id,Math.min(SWITCH,path.length)-1);
    else if(A==='instswitch'){const E=Math.min(SWITCH,path.length);
      for(let l=0;l<E;l++){lockSlot(l);locked=l+1}setRung(E-1);prevB=path[E-1].parent;gridB=path[E-1].cell;gridA=E<path.length?1:0;
      camAt(fit(path[E-1].cell,E===path.length?.6:.86),0);await wait(350,id)}
    else for(let l=0;l<Math.min(A==='spinonly'?SWITCH+SWITCH_N:SWITCH,path.length);l++){
      setRung(l);hud(`LEVEL ${l+1} · ${SIZE[l]}`);
      await slot(l,id);await lockCell(l,id);
      prevB=path[l].parent;
      await fly(fit(path[l].cell,l===path.length-1?.6:.86),l===0?900:700,id);
      gridB=path[l].cell;if(l<path.length-1)await tween(k=>gridA=k,220,id);else gridA=0;
      await wait(60,id);
    }
    /* levels 5 to 8: switch style. One cut per level */
    if(A!=='spinonly'&&path.length>SWITCH){
      status('Switching camera…');$('vig').style.opacity=1;hud('SWITCH');pinBlink=pin?performance.now():null;
      if(!reduce)await tween(k=>fx.gray=.8*k,300,id);
      /* level 5 is picked before the sound starts, so its cut lands on the first hit */
      const pickIt=async(l,fast)=>{setRung(l);hud(`LEVEL ${l+1} · ${SIZE[l]}`);
        brackets={b:path[l].cell,k:2.4};tone(1500,.05,'square',.04);
        await tween(k=>brackets.k=2.4-1.4*k,fast?200:360,id,ease.out);await lockCell(l,id,fast?260:420);brackets=null};
      await pickIt(SWITCH,false);
      swQuiet=!!swSrc||sound;const T0=await swStart(id);swQuiet=!!swSrc;const at=i=>T0+SW_HITS[i]*1000*SP;
      const gEnd=Math.min(path.length,SWITCH+SWITCH_N);
      for(let l=SWITCH;l<gEnd;l++){
        const i=l-SWITCH;
        if(i>0){const quick=SW_HITS[i]-SW_HITS[i-1]<1.2;await until(Math.max(performance.now(),at(i)-(quick?520:900)*SP),id);await pickIt(l,quick)}
        await until(at(i),id);
        prevB=path[l].parent;gridB=path[l].cell;gridA=l===path.length-1?0:1;
        cutNow(fit(path[l].cell,l===path.length-1?.55:.86));
      }
      const used=gEnd-SWITCH;
      if(used<SWITCH_N)await until(at(used-1)+700*SP,id).then(()=>swStop(true));else await until(at(SWITCH_N-1)+650*SP,id);
      camFx=null;swQuiet=false;pinBlink=null;
      $('vig').style.opacity=0;hud('');
      if(fx.gray)await tween(k=>fx.gray=.8*(1-k),350,id);
    }
    /* levels 9 and 10: a smooth glide into each cell, with the cell lit up before and during the move */
    for(let l=SWITCH+SWITCH_N;l<path.length;l++){
      setRung(l);hud(`LEVEL ${l+1} · ${SIZE[l]}`);
      hl={b:path[l].cell,t:performance.now()};
      await lockCell(l,id,360);prevB=path[l].parent;
      await fly(fit(path[l].cell,l===path.length-1?.55:.86),1300,id,ease.io);
      gridB=path[l].cell;
      if(l<path.length-1)await tween(k=>gridA=k,220,id);else gridA=0;
      hl=null;
    }
    }
    $('vig').style.opacity=0;hud('');fx.gray=0;
    $('flash').style.transition='none';$('flash').style.opacity=.8;await raf();
    $('flash').style.transition='opacity .6s';$('flash').style.opacity=0;
    tone(660,.12,'triangle',.08);setTimeout(()=>tone(990,.25,'triangle',.08),110);
    await tween(k=>pinDrop=1-k,700,id,t=>t);pinDrop=0;
    finish();
    /* ease out a little, like Hide last 2, so the surroundings show around the pin and its box */
    if(path.length===10)await fly(fit(path[7].cell,.7),1400,id,ease.io);
  }catch(e){camFx=null;hl=null;pinBlink=null;swStop();swQuiet=false;if(id===RUN)$('runbar').hidden=true;if(e!==0)throw e}
}
let acc=null;
const accNote=a=>{const d=a>=1000?`${Math.round(a/1000)} km`:`${Math.round(a)} m`;return a>100?` <b>Careful:</b> your device only knows where you are to within about ${d}, so this code may not be your real spot. A phone with GPS gives a much closer fix.`:` Your device reports its location is accurate to about ${d}.`};
function pick(lat,lon,a=null,n=10){
  if(!runAllowed())return;
  acc=a;
  if(!(lat>=B.minLat&&lat<=B.maxLat&&lon>=B.minLon&&lon<=B.maxLon)){status('That spot is outside the DIGIPIN area (2.5–38.5°N, 63.5–99.5°E). Try somewhere in India.');return}
  if(innerWidth<=820&&fig.getBoundingClientRect().top<-40)fig.scrollIntoView({behavior:reduce?'auto':'smooth'});
  run(lat,lon,n);
}
