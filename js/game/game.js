/* Lost Square: the game. A satellite picture of a mystery place is shown; the player finds it on the map one DIGIPIN square at a time.
   The places are in js/game/places.js, the looks in css/game.css. While the game is on, gameOn is true: map clicks come to gameTap
   (js/map/input.js) and the overlay calls gameDraw (js/draw/overlay.js). */
const GAME_MODES={
  daily:{name:'Daily',about:'Five places, the same for everyone today. Three misses per place.',places:5,depth:6,unit:'points'},
  classic:{name:'Classic',about:'Five places. Three misses per place, 1,000 points each.',places:5,depth:6,unit:'points'},
  rush:{name:'Rush',about:'Three minutes, four squares per place. A miss costs 10 seconds.',places:0,depth:4,unit:'squares'},
  one:{name:'One miss',about:'Keep going until your first wrong square. Three helps for the whole run.',places:0,depth:6,unit:'squares'}
};
const RUSH_MS=180000,RUSH_MISS=10000,RUSH_HELP=5000,MISSES=3,HELPS=3,SQUARE_PTS=100,PLACE_BONUS=400;
var gameOn=false,GM=null;
let gameWas=null; /* the finder's settings to put back when the game closes */

/* ---------- what is remembered in this browser ---------- */
let gameSave={};try{const v=JSON.parse(localStorage.getItem('digipin-game')||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))gameSave=v}catch(e){}
gameSave.best=gameSave.best||{};gameSave.seen=Array.isArray(gameSave.seen)?gameSave.seen:[];
function gameStore(){try{localStorage.setItem('digipin-game',JSON.stringify(gameSave))}catch(e){}}
const bestKey=m=>m+(m!=='daily'&&gameSave.hard?'-hard':'');

/* ---------- choosing places ---------- */
function shuffled(n,rnd){const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function seeded(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/* the day changes at midnight in India for everyone */
const gameDay=()=>Math.floor((Date.now()+19800000)/864e5);
const dayName=d=>new Date(d*864e5).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
/* the whole list is dealt out five a day in a shuffled order, then shuffled again */
function dailyPlaces(day){const per=Math.floor(GAME_PLACES.length/5),at=day%per*5;return shuffled(GAME_PLACES.length,seeded(Math.floor(day/per)+1)).slice(at,at+5)}
/* places already seen on this device wait until all the others have had a turn */
function nextPlace(){
  let left=shuffled(GAME_PLACES.length,Math.random).filter(i=>!gameSave.seen.includes(i));
  if(!left.length){const last=gameSave.seen.slice(-10);gameSave.seen=last;left=shuffled(GAME_PLACES.length,Math.random).filter(i=>!last.includes(i))}
  gameSave.seen.push(left[0]);gameStore();return left[0]}

/* ---------- opening and closing ---------- */
const gameEl=$('game');
const twoFrames=async()=>{await raf();await raf()};
function gameView(v){document.body.classList.toggle('gmenu',v!=='play');gameEl.dataset.view=v}
async function gameOpen(){
  if(gameOn)return;
  if(mq.matches)drawer(false);
  stopRun();clearMarker();setGlobe(false);map.stop();
  gameWas={names:layOn.names,prov,layer};gameOn=true;hover=null;
  document.body.classList.add('gaming');gameMenu();
  await twoFrames();map.resize();const h=homeCam();map.jumpTo({center:[h.lng,h.lat],zoom:h.z});
}
async function gameClose(){
  if(!gameOn)return;
  gameStop();gameOn=false;document.body.classList.remove('gaming','gmenu');gameEl.innerHTML='';
  gameNames(true);if(prov!==gameWas.prov&&!onVtFallback())setProv(gameWas.prov);if(layer!==gameWas.layer)setLayer(gameWas.layer);
  clearMarker();await twoFrames();map.resize();const h=homeCam();map.jumpTo({center:[h.lng,h.lat],zoom:h.z});$('gamePlay').focus({preventScroll:true});
}
/* the map can switch provider by itself when OpenFreeMap is down; that choice stays */
const onVtFallback=()=>prov==='vt'&&!$('provNote').hidden;
/* hide or bring back the names without touching the player's saved setting. The Standard map has names painted in, so it is swapped */
function gameNames(on){const v=on?gameWas.names:false;if(!on&&prov==='osm')setProv('ofm');if(layOn.names!==v){layOn.names=v;layVis()}}
/* stop whatever is moving and wipe the overlay */
function gameStop(){++RUN;if(GM)clearInterval(GM.clock);GM=null;path=pin=null;locked=0;lockFx=null;pinDrop=0;gridB=B;prevB=null;gridA=1;interact(true)}

/* ---------- the menu ---------- */
function gameMenu(){
  gameStop();gameNames(true);gameView('menu');
  const d=gameSave.daily,done=d&&d.day===gameDay()&&d.rows.length===5;
  const best=m=>{if(m==='daily')return done?`Done today: ${d.score.toLocaleString('en-IN')}`:d&&d.day===gameDay()&&d.rows.length?`${d.rows.length} of 5 done`:dayName(gameDay());
    const b=gameSave.best[bestKey(m)];return b?`Best: ${b.toLocaleString('en-IN')}`:'Not played yet'};
  gameEl.innerHTML=`<div class="g-top"><h2>Lost <b>Square</b></h2><button class="g-x" data-do="close" aria-label="Close the game" title="Back to the finder">✕</button></div>
    <p class="g-lead">You get a satellite picture of a mystery place. Find it on the map one DIGIPIN square at a time, from 1,000 km down to 1 km.</p>
    <div class="g-modes">${Object.entries(GAME_MODES).map(([k,m])=>`<button data-mode="${k}"><b>${m.name}</b><em>${best(k)}</em><span>${m.about}</span></button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="gHard"${gameSave.hard?' checked':''}> No names on the map (harder, with its own best scores; not in Daily)</label>
    <p class="g-note">Move and zoom the map as much as you like, and switch to Satellite to compare it with the picture. Tap a square to choose it, or type its character.</p>`;
}
gameEl.addEventListener('change',e=>{if(e.target.id==='gHard'){gameSave.hard=e.target.checked;gameStore();gameMenu();$('gHard').focus()}});
gameEl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.mode)return gameStart(b.dataset.mode);
  const f={close:gameClose,menu:gameMenu,wide:gameWide,clue:gameClue,back:()=>gameRun(gameHome),skip:gameSkip,next:gameNext,again:()=>gameStart(GM.mode),share:gameShare,layer:()=>{$('lyT').click();gameLayer()},retry:()=>gameShot()}[b.dataset.do];if(f)f()});

/* ---------- a game ---------- */
/* moves are chains of animations; leaving the game changes RUN, which ends them by throwing 0 */
async function gameRun(fn){const id=++RUN;try{await fn(id)}catch(e){if(e!==0)throw e}}
function gameStart(mode){
  audioUp();const d=gameSave.daily;gameStop();
  GM={mode,...GAME_MODES[mode],score:0,rows:[],helpsLeft:HELPS,phase:'play'};
  if(mode==='daily'){
    const day=gameDay();GM.day=day;GM.list=dailyPlaces(day);
    if(d&&d.day===day){GM.rows=d.rows.slice();GM.score=d.score}else{gameSave.daily={day,rows:[],score:0};gameStore()}
    if(GM.rows.length===5)return gameEnd();
  }
  GM.hard=mode!=='daily'&&!!gameSave.hard;gameNames(!GM.hard);
  if(mode==='rush'){GM.left=RUSH_MS;GM.last=performance.now();GM.clock=setInterval(gameTick,200)}
  gameView('play');
  gameEl.innerHTML=`<div class="g-bar"><span id="gWhere"></span><span id="gMiss"></span><b id="gScore"></b><button class="g-layer" id="gLayer" data-do="layer" aria-label="Switch between the map and satellite">Satellite</button><button class="g-x" data-do="menu" aria-label="Leave this game" title="Leave this game">✕</button></div>
    <div class="g-code" id="gCode" aria-label="Squares found"></div>
    <div class="g-shot" id="gShot"><div class="g-tiles" id="gTiles" role="img" aria-label="Satellite picture of the mystery place"></div><i class="g-aim"></i><span class="g-wide" id="gWide"></span><span class="g-src">© Esri, Maxar, Earthstar Geographics</span><div class="g-lost" id="gLost" hidden>The picture did not load. <button data-do="retry">Try again</button></div></div>
    <p class="g-msg" id="gMsg" aria-live="polite"></p>
    <div class="g-btns" id="gBtns"></div>`;
  gameLayer();gameSee.disconnect();gameSee.observe($('gShot'));
  gamePlace();
}
function gamePlace(){
  const n=GM.rows.length,p=GAME_PLACES[GM.list?GM.list[n]:nextPlace()];
  Object.assign(GM,{p,path:encode(p[2],p[3]).slice(0,GM.depth),lv:0,miss:0,missHere:0,helps:0,bad:[],pts:0,zoom:p[4],wide:0,clue:false,busy:true,phase:'play',last:performance.now()});
  path=pin=null;locked=0;gameShot();gameBar();gameSay('Which square is this in?');
  gameRun(async id=>{await twoFrames();if(id!==RUN)throw 0;await gameHome(id)});
}
/* the square the player is choosing inside */
const gameBox=()=>GM.lv?GM.path[GM.lv-1].cell:B;
async function gameHome(id){
  if(!GM||GM.phase!=='play')return;
  GM.busy=true;interact(false);gridB=gameBox();prevB=GM.lv?GM.path[GM.lv-1].parent:null;gridA=1;
  try{await fly(fit(gridB,GM.lv?.86:.94),700,id)}finally{if(id===RUN){if(GM)GM.busy=false;gameHands()}}
}
/* the player may move the map, but a double click is two quick choices, not a zoom */
function gameHands(){interact(true);if(gameOn&&GM&&GM.phase==='play')map.doubleClickZoom.disable()}
const gameWorth=()=>Math.round(SQUARE_PTS/2**(GM.missHere+GM.helps));

function gameTap(e){
  if(!GM||GM.phase!=='play'||GM.busy)return;
  const b=gridB,r=Math.floor((b.maxLat-e.lngLat.lat)/((b.maxLat-b.minLat)/4)),c=Math.floor((e.lngLat.lng-b.minLon)/((b.maxLon-b.minLon)/4));
  if(r<0||r>3||c<0||c>3){gameSay('That is outside the grid. Pick one of the 16 squares.');return}
  gamePick(r,c);
}
function gamePick(r,c){
  const t=GM.path[GM.lv],sym=G[r][c];
  if(GM.bad.some(x=>x[0]===r&&x[1]===c))return;
  hover=null;
  if(t.r===r&&t.c===c){
    const got=GM.unit==='points'?gameWorth():1;GM.pts+=got;GM.score+=got;GM.lv++;GM.missHere=0;GM.bad=[];
    const all=GM.lv===GM.depth;if(all&&GM.unit==='points'){const bonus=Math.round(PLACE_BONUS/2**GM.helps);GM.pts+=bonus;GM.score+=bonus}
    gameBar();gameSay(all?'':`Yes, ${sym}. ${GM.unit==='points'?`+${got}. `:''}Now find the smaller square.`);
    gameRun(async id=>{
      GM.busy=true;interact(false);lockFx={r,c,t:0};thunk();
      await tween(k=>lockFx.t=k*560,GM.mode==='rush'?200:380,id,t=>t);lockFx=null;
      if(all)gameFound(true);else await gameHome(id);
    });
  }else{
    GM.miss++;GM.missHere++;GM.bad.push([r,c]);tone(150,.28,'sawtooth',.07,70);
    if(GM.mode==='rush')GM.left-=RUSH_MISS;
    gameBar();
    if(GM.mode==='one'||GM.places&&GM.miss>=MISSES)return gameFound(false);
    gameSay(`Not ${sym}. ${GM.mode==='rush'?'10 seconds gone.':MISSES-GM.miss===1?'One more miss ends this place.':'Two misses left here.'}`);
  }
}
addEventListener('keydown',e=>{
  if(!gameOn||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(e.key==='Escape'&&gameEl.dataset.view==='menu')return gameClose();
  const q=POS[e.key.toUpperCase()];if(q&&GM&&GM.phase==='play'&&!GM.busy)gamePick(q[0],q[1])});

/* ---------- helps ---------- */
function gameHelp(){
  if(!GM||GM.phase!=='play')return false;
  if(GM.mode==='one'){if(!GM.helpsLeft)return false;GM.helpsLeft--}else if(GM.mode==='rush')GM.left-=RUSH_HELP;else GM.helps++;
  return true}
function gameWide(){if(GM.wide>=2||!gameHelp())return;GM.wide++;GM.zoom-=2;gameShot();gameBar()}
function gameClue(){if(GM.clue||!gameHelp())return;GM.clue=true;gameSay('');gameBar()}
function gameSkip(){if(GM.phase!=='play'||GM.busy)return;if(GM.mode==='rush')GM.left-=RUSH_MISS;gameFound(false)}

/* ---------- the end of a place, and of the game ---------- */
function gameFound(ok){
  const p=GM.p,full=encode(p[2],p[3]);GM.phase='card';GM.busy=false;lockFx=null;
  GM.rows.push({n:p[0],lv:GM.lv,pts:GM.pts});
  if(GM.mode==='daily'){gameSave.daily={day:GM.day,rows:GM.rows,score:GM.score};gameStore()}
  if(ok){tone(660,.12,'triangle',.08);setTimeout(()=>tone(990,.25,'triangle',.08),110)}
  /* now the answer can be drawn like any other result: its squares, characters and pin */
  path=GM.path;locked=path.length;pin=[p[2],p[3]];prevB=null;gridB=path[path.length-1].cell;gridA=0;
  gameBar();
  $('gMsg').innerHTML=`<b>${esc(p[0])}</b>, ${esc(p[1])} <span class="g-pin">${DSYM}${esc(disp(raw(full)))}</span>${GM.unit==='points'?`<span>${ok?'Found. ':''}${GM.pts.toLocaleString('en-IN')} points here.</span>`:''}`;
  gameRun(async id=>{interact(false);try{await fly(fit(path[path.length-1].cell,ok?.6:.4),ok?500:1500,id)}finally{if(id===RUN)gameHands()}
    if(GM.mode==='rush'){await wait(1300,id);if(GM.left<=0)gameEnd();else gamePlace()}});
}
const gameOver=()=>GM.mode==='one'?GM.lv<GM.depth:GM.places?GM.rows.length>=GM.places:GM.left<=0;
function gameNext(){if(!GM||GM.phase!=='card'||GM.mode==='rush')return;if(gameOver())gameEnd();else gamePlace()}
function gameTick(){
  if(!GM)return;const now=performance.now();
  if(GM.phase==='play'){GM.left-=now-GM.last;if(GM.left<=0){GM.left=0;gameFound(false)}else $('gMiss').textContent=gameTime()}
  GM.last=now}
const gameTime=()=>{const s=Math.max(0,Math.ceil(GM.left/1000));return`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
const gameBars=r=>'▮'.repeat(r.lv)+'▯'.repeat(GM.depth-r.lv);
function gameEnd(){
  clearInterval(GM.clock);++RUN;GM.phase='end';gameSee.disconnect();interact(true);
  const k=bestKey(GM.mode),old=gameSave.best[k]||0,top=GM.mode!=='daily'&&GM.score>old;if(top){gameSave.best[k]=GM.score;gameStore()}
  gameView('end');const pts=GM.unit==='points';
  gameEl.innerHTML=`<div class="g-top"><h2>${GM.mode==='daily'?`Daily, ${dayName(GM.day)}`:GM.name}</h2><button class="g-x" data-do="close" aria-label="Close the game" title="Back to the finder">✕</button></div>
    <p class="g-total"><b>${GM.score.toLocaleString('en-IN')}</b> ${pts?'of 5,000 points':GM.score===1?'square':'squares'}</p>
    <p class="g-note">${GM.mode==='daily'?'Five new places arrive at midnight, India time.':top?'That is your best yet.':`Your best is ${old.toLocaleString('en-IN')}.`}</p>
    <ol class="g-rows">${GM.rows.map(r=>`<li><span>${esc(r.n)}</span><i aria-label="${r.lv} of ${GM.depth} squares">${gameBars(r)}</i>${pts?`<b>${r.pts.toLocaleString('en-IN')}</b>`:''}</li>`).join('')}</ol>
    <div class="g-btns">${GM.mode==='daily'?'':'<button class="pri" data-do="again">Play again</button>'}<button data-do="share"${GM.mode==='daily'?' class="pri"':''}>Share result</button><button data-do="menu">Other modes</button></div>
    <p class="g-note" id="gShareNote" aria-live="polite"></p>`;
}
async function gameShare(){
  const pts=GM.unit==='points',web=/^https?:$/.test(location.protocol)?`\n${location.origin}${location.pathname}#play`:'';
  /* place names stay out of the message, so it gives nothing away */
  const t=`Lost Square, ${GM.mode==='daily'?dayName(GM.day):GM.name}${GM.hard?' (no names)':''}: ${GM.score.toLocaleString('en-IN')}${pts?' / 5,000':GM.score===1?' square':' squares'}${pts?'\n'+GM.rows.map(gameBars).join('\n'):''}${web}`;
  if(navigator.share&&mq.matches){try{await navigator.share({text:t});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(t);$('gShareNote').textContent='Copied. Paste it anywhere.'}catch(e){$('gShareNote').textContent=t}
}

/* ---------- the panel ---------- */
function gameSay(t){$('gMsg').textContent=t;if(GM.clue){const c=document.createElement('span');c.className='g-clue';c.textContent='Clue: '+GM.p[5]+'.';$('gMsg').append(c)}}
function gameBar(){
  const m=GM,n=m.rows.length+(m.phase==='card'?0:1),play=m.phase==='play';
  $('gWhere').textContent=m.places?`Place ${n} of ${m.places}`:m.name;
  $('gMiss').textContent=m.mode==='rush'?gameTime():m.mode==='one'?'':'●'.repeat(Math.max(0,MISSES-m.miss))+'○'.repeat(Math.min(MISSES,m.miss));
  $('gMiss').setAttribute('aria-label',m.places?`${Math.max(0,MISSES-m.miss)} misses left`:'');
  $('gScore').textContent=m.score.toLocaleString('en-IN')+(m.unit==='points'?' pts':m.score===1?' square':' squares');
  $('gCode').innerHTML=m.path.map((x,i)=>`<span class="${i<m.lv?'on':play&&i===m.lv?'now':''}">${i<m.lv||!play?x.sym:'·'}</span>`).join('')+(play?`<em>Squares of ${SIZE[m.lv]}</em>`:'');
  const cost=m.mode==='one'?`${m.helpsLeft} left`:m.mode==='rush'?'−5 s':'half points',none=m.mode==='one'&&!m.helpsLeft;
  $('gBtns').innerHTML=play?`<button data-do="wide"${m.wide>=2||none?' disabled':''}>Wider view<small>${cost}</small></button><button data-do="clue"${m.clue||none?' disabled':''}>Clue<small>${cost}</small></button><button data-do="back">Back to grid<small>free</small></button><button data-do="skip">${m.mode==='rush'?'Skip':'Give up'}<small>${m.mode==='rush'?'−10 s':'show it'}</small></button>`
    :m.mode==='rush'?'':`<button class="pri" data-do="next">${gameOver()?'See the result':'Next place'}</button>`;
}

/* phones: the round layers button would cover a square, so the switch is in the panel */
function gameLayer(){$('gLayer').textContent=layer==='map'?'Satellite':'Map';$('gLayer').disabled=prov==='vt'}

/* ---------- the picture: plain Esri tiles round the spot, so no second map has to run ---------- */
const gameSee=new ResizeObserver(()=>{if(GM&&GM.p&&GM.phase!=='end')gameShot()});
function gameShot(){
  const el=$('gTiles'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
  const [,,la,lo]=GM.p,sharp=devicePixelRatio>1.4?1:0,z=GM.zoom+sharp,s=256/2**sharp,n=2**z;
  const x=(lo+180)/360*n,y=(1-Math.log(Math.tan(la*RAD)+1/Math.cos(la*RAD))/Math.PI)/2*n;
  const box=document.createDocumentFragment();let bad=0,all=0;$('gLost').hidden=true;
  for(let i=Math.floor(x-w/2/s);i<=Math.floor(x+w/2/s);i++)for(let j=Math.floor(y-h/2/s);j<=Math.floor(y+h/2/s);j++){
    const im=new Image();all++;im.alt='';im.draggable=false;im.style.cssText=`left:${Math.round(w/2+(i-x)*s)}px;top:${Math.round(h/2+(j-y)*s)}px;width:${s}px;height:${s}px`;
    im.onerror=()=>{im.remove();if(++bad===all)$('gLost').hidden=false};
    im.src=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${j}/${i}`;box.append(im)}
  el.replaceChildren(box);
  const km=w*40075.017*Math.cos(la*RAD)/(256*2**GM.zoom);$('gWide').textContent=`${km<10?km.toFixed(1):Math.round(km)} km across`;
}

/* ---------- on the map: squares found so far, and the wrong ones crossed out ---------- */
function gameDraw(){
  if(!GM||GM.phase!=='play')return;
  for(let l=0;l<GM.lv;l++){const q=boxRect(GM.path[l].cell);if(!q||q.x1-q.x0>W*3)continue;ctx.beginPath();boxPath(ctx,GM.path[l].cell);ctx.strokeStyle='#ffb800';ctx.lineWidth=3;ctx.stroke()}
  const b=gridB,dLa=(b.maxLat-b.minLat)/4,dLo=(b.maxLon-b.minLon)/4;
  for(const [r,c] of GM.bad){
    const cell={minLat:b.maxLat-(r+1)*dLa,maxLat:b.maxLat-r*dLa,minLon:b.minLon+c*dLo,maxLon:b.minLon+(c+1)*dLo},q=boxRect(cell);if(!q)continue;
    ctx.beginPath();boxPath(ctx,cell);ctx.fillStyle='rgba(20,20,20,.55)';ctx.fill();
    squareChar(ctx,'×',(q.x0+q.x1)/2,(q.y0+q.y1)/2,Math.max(18,Math.min(80,(q.x1-q.x0)*.6)),.9);
  }
}

$('gamePlay').addEventListener('click',gameOpen);$('gameBtn').addEventListener('click',gameOpen);
/* a shared result links to #play */
if(location.hash==='#play')addEventListener('load',gameOpen);
