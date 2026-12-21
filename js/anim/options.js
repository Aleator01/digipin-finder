/* Animation style choice (Spin / Simple / Instant, switch, random), Skip, Simple zoom show */
/* ---------- animation style, skip, saved places ---------- */
var anim='spin';try{anim=({full:'spin',zoomswitch:'simple'})[localStorage.getItem('digipin-anim')]||localStorage.getItem('digipin-anim')||'spin'}catch(e){}
function setAnim(a){if(!['spin','simple','instant'].includes(a))a='spin';anim=a;[...$('anim').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.a===a));try{localStorage.setItem('digipin-anim',a)}catch(e){}}
$('anim').addEventListener('click',e=>{const b=e.target.closest('button');if(b){setAnim(b.dataset.a);if(animRnd)setRnd(false)}});setAnim(anim);
var animRnd=true;try{animRnd=localStorage.getItem('digipin-anim-random')!=='0'}catch(e){}
function setRnd(v){animRnd=!!v;$('rndChk').checked=animRnd;$('anim').classList.toggle('rnd',animRnd);try{localStorage.setItem('digipin-anim-random',animRnd?'1':'0')}catch(e){}}
$('rndChk').addEventListener('change',e=>setRnd(e.target.checked));setRnd(animRnd);
var animSw=true;try{animSw=localStorage.getItem('digipin-switch')!=='0'}catch(e){}
$('swChk').checked=animSw;$('swChk').addEventListener('change',e=>{animSw=e.target.checked;try{localStorage.setItem('digipin-switch',animSw?'1':'0')}catch(e){}});
/* the style for one run: full (spin + switch), spinonly, zoomswitch (simple + switch), simple, instswitch (instant + switch) or instant */
var rndFirst=true;
const RND_STYLES=['full','spinonly','zoomswitch','simple','instswitch','instant'];
function runAnim(){
  if(animRnd){if(rndFirst){rndFirst=false;return'full'}return RND_STYLES[Math.floor(Math.random()*RND_STYLES.length)]}
  return anim==='instant'?(animSw?'instswitch':'instant'):anim==='spin'?(animSw?'full':'spinonly'):(animSw?'zoomswitch':'simple')}
const ZOF=c=>c.z,ZNOW=()=>map.getZoom();
/* jump straight to the result: Instant mode, and the Skip button */
function finishNow(){
  camFx=null;hl=null;swStop();swQuiet=false;brackets=lockFx=null;fx.gray=fx.blur=0;fx.bright=1;pinDrop=0;pinBlink=null;
  $('vig').style.opacity=0;hud('');
  path.forEach((_,l)=>lockSlot(l));const L=path.length-1;setRung(L);prevB=path[L].parent;gridB=path[L].cell;gridA=0;
  camAt(L===9?fit(path[7].cell,.7):fit(path[L].cell,.6),0);
  finish();
}
function skipRun(){if(!running)return;++RUN;finishNow()}
$('skip').addEventListener('click',skipRun);
/* Simple zoom: one smooth zoom from all of India down to the last level; digits fill in as each level is passed */
async function simpleShow(id,upto=path.length-1){
  const L=upto,zl=path.map(p=>ZOF(fit(p.cell,.86)));let next=0;
  const passTo=z=>{while(next<=L&&z>=zl[next]-.25){lockSlot(next);locked=next+1;prevB=path[next].parent;gridB=path[next].cell;gridA=next<path.length-1?1:0;setRung(next);
    hud(`LEVEL ${next+1} · ${SIZE[next]}`);if(next<path.length-1)tone(880+next*90,.04,'square',.03);next++}};
  let done=false;const f=fly(fit(path[L].cell,L===9?.55:L<path.length-1?.86:.6),2400+L*380,id,ease.sine).finally(()=>done=true);
  while(!done){await raf();if(id!==RUN)break;passTo(ZNOW())}
  await f;passTo(99);
}
