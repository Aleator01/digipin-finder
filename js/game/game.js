/* Lost Square: the game. The player is shown the ground at a mystery place, then the map goes to the top level and they find its
   DIGIPIN square by square. One place is one level of the game. Lives come in two kinds: 4 inside each level, and 3 for the whole game;
   running out inside a level fails it and costs one of the 3, and the game moves on to a new place. A finished level can be replayed once.
   The places are in js/game/places.js, the looks in css/game.css. While the game is on, gameOn is true: map clicks come to gameTap
   (js/map/input.js) and the overlay calls gameDraw (js/draw/overlay.js). */
/* local: lives inside a level. global: lives for the game. levels: how many places at most (0 = until the lives run out). ms: a clock */
const GAME_MODES={
  classic:{name:'Classic',about:'Play on until you have lost 3 game lives. 4 tries in every level.',local:4,global:3,levels:0,ms:0},
  daily:{name:'Daily',about:'Five levels, the same for everyone today, always on Medium. Same lives as Classic.',local:4,global:3,levels:5,ms:0},
  rush:{name:'Rush',about:'Same lives as Classic, but only five minutes on the clock.',local:4,global:3,levels:0,ms:300000},
  one:{name:'One life',about:'No second chances: the first wrong square ends the game.',local:1,global:1,levels:0,ms:0}
};
/* how hard. wider / hint: true = there from the start, false = has to be bought with a quarter of what the level can earn.
   names: place names on Satellite. replay: what a replayed level is worth, as a share of the usual points. fine: what each wrong
   square in a replay takes away */
const GAME_DIFFS={
  easy:{name:'Easy',wider:true,hint:true,names:true,replay:.5,fine:0,about:'Wider view and hint from the start. A replayed level earns half the points.'},
  medium:{name:'Medium',wider:true,hint:false,names:true,replay:0,fine:0,about:'Wider view from the start. A hint costs a quarter of the points. A replayed level earns nothing.'},
  hard:{name:'Hard',wider:false,hint:false,names:false,replay:0,fine:25,about:'Close-up only and no place names. A wider view and a hint cost a quarter of the points each. A replayed level earns nothing, and each wrong square in it takes 25 points, even below zero.'}
};
const HELP_COST=.25;
const SQUARE_PTS=100,CLEAR_BONUS=500,DEPTH=10;
/* how much ground the picture shows, in metres along its shorter side: just round the level 9 square, then the wider views */
const GROUND_M=[80,300,1200];
var gameOn=false,GM=null;
let gameWas=null; /* the finder's settings to put back when the game closes */

/* ---------- what is remembered in this browser ---------- */
let gameSave={};try{const v=JSON.parse(localStorage.getItem('digipin-game')||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))gameSave=v}catch(e){}
gameSave.best=gameSave.best||{};gameSave.seen=Array.isArray(gameSave.seen)?gameSave.seen:[];
/* before there were three difficulties there was one "no names" switch */
if(!Object.hasOwn(GAME_DIFFS,gameSave.diff))gameSave.diff=gameSave.hard===true?'hard':'easy';delete gameSave.hard;
function gameStore(){try{localStorage.setItem('digipin-game',JSON.stringify(gameSave))}catch(e){}}
/* easy keeps the plain key, so best scores from before the difficulties still count */
const bestKey=(m,d)=>m==='daily'||d==='easy'?m:`${m}-${d}`;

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
  stopRun();clearMarker();map.stop();
  gameWas={prov,layer,globe};gameOn=true;hover=null;
  document.body.classList.add('gaming');gameMenu();
  await twoFrames();map.resize();const h=homeCam();map.jumpTo({center:[h.lng,h.lat],zoom:h.z});
}
async function gameClose(){
  if(!gameOn)return;
  gameStop();gameOn=false;document.body.classList.remove('gaming','gmenu');gameEl.innerHTML='';
  gameLayers(false);if(prov!==gameWas.prov&&!onVtFallback())setProv(gameWas.prov);if(layer!==gameWas.layer)setLayer(gameWas.layer);
  setGlobe(gameWas.globe);clearMarker();await twoFrames();map.resize();const h=homeCam();map.jumpTo({center:[h.lng,h.lat],zoom:h.z});$('gamePlay').focus({preventScroll:true});
}
/* the map can switch provider by itself when OpenFreeMap is down; that choice stays */
const onVtFallback=()=>prov==='vt'&&!$('provNote').hidden;
/* while guessing, each view tells half the story: the map has roads and no names, Satellite has names (not on Hard) and no roads.
   Standard has names painted in and VersaTiles has no Satellite, so both are swapped for OpenFreeMap until the game closes */
function gameLayers(on){
  layForce=on?()=>({roads:layer==='map',names:layer==='sat'&&!!GM&&GM.diff.names}):null;
  if(on&&prov!=='ofm'&&!onVtFallback())setProv('ofm');else layVis()}
/* stop whatever is moving and wipe the overlay */
function gameStop(){++RUN;if(GM)clearInterval(GM.clock);GM=null;gameGround(false);path=pin=null;locked=0;lockFx=null;pinDrop=0;gridB=B;prevB=null;gridA=1;interact(true)}

/* ---------- the menu ---------- */
const num=n=>n.toLocaleString('en-IN');
const signed=n=>n>0?`+${num(n)}`:n<0?`−${num(-n)}`:'0';
const plural=(n,w)=>`${num(n)} ${w}${n===1?'':'s'}`;
function gameMenu(){
  gameStop();gameLayers(false);gameView('menu');
  const d=gameSave.daily,today=d&&d.day===gameDay()&&d.rows.length?d:null;
  const best=m=>{if(m==='daily')return!today?dayName(gameDay()):dailyDone(today)?`Done today: ${num(today.score)}`:`${today.rows.length} of 5 played`;
    const b=gameSave.best[bestKey(m,gameSave.diff)];return b?`Best: ${num(b)}`:'Not played yet'};
  gameEl.innerHTML=`<div class="g-top"><h2>Lost <b>Square</b></h2><button class="g-x" data-do="close" aria-label="Close the game" title="Back to the finder">✕</button></div>
    <p class="g-lead">You are shown the ground somewhere in India. Then the map goes to the top level and you guess its DIGIPIN. Every right square takes you one level deeper.</p>
    <ul class="g-rules"><li><b class="g-dots">●●●●</b> 4 tries inside each level. Use them all and the level is failed.</li><li><b class="g-hearts">♥♥♥</b> 3 game lives. Each failed level costs one, then a new place comes up.</li></ul>
    <div class="g-diff"><div class="seg" role="group" aria-label="Difficulty">${Object.entries(GAME_DIFFS).map(([k,x])=>`<button data-diff="${k}" aria-pressed="${k===gameSave.diff}">${x.name}</button>`).join('')}</div>
    <p class="g-note" aria-live="polite">${GAME_DIFFS[gameSave.diff].about}</p></div>
    <div class="g-modes">${Object.entries(GAME_MODES).map(([k,m])=>`<button data-mode="${k}"><b>${m.name}</b><em>${best(k)}</em><span>${m.about}</span></button>`).join('')}</div>
    <p class="g-note">While guessing, the map shows roads but no names, and Satellite shows no roads. Move, zoom and switch as much as you like, also to the globe. Tap a square to choose it, or type its character.</p>`;
}
const dailyDone=d=>d.rows.length>=GAME_MODES.daily.levels||d.lives<=0;
gameEl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.mode)return gameStart(b.dataset.mode);
  if(b.dataset.diff){const at=gameEl.scrollTop;gameSave.diff=b.dataset.diff;gameStore();gameMenu();gameEl.scrollTop=at;return gameEl.querySelector(`[data-diff=${gameSave.diff}]`).focus({preventScroll:true})}
  const f={close:gameClose,menu:gameMenu,guess:gameGuess,wide:gameWide,clue:gameClue,back:()=>gameRun(gameHome),skip:()=>{if(GM.phase==='play'&&!GM.busy)gameLevelEnd(false)},next:gameNext,replay:gameReplay,
    again:()=>gameStart(GM.mode),share:gameShare,layer:()=>{$('lyT').click();gameLayer()},globe:()=>setGlobe(!globe),retry:gameShot}[b.dataset.do];if(f)f()});

/* ---------- a game ----------
   GM.phase: look (the ground fills the map), play (choosing squares), card (a level is over), end (the analysis) */
/* moves are chains of animations; leaving the game changes RUN, which ends them by throwing 0 */
async function gameRun(fn){const id=++RUN;try{await fn(id)}catch(e){if(e!==0)throw e}}
function gameStart(mode){
  audioUp();const d=gameSave.daily;gameStop();
  const dk=mode==='daily'?'medium':gameSave.diff;
  GM={mode,...GAME_MODES[mode],dk,diff:GAME_DIFFS[dk],lives:GAME_MODES[mode].global,score:0,rows:[],hits:Array(DEPTH).fill(0),misses:Array(DEPTH).fill(0),run:0,bestRun:0};
  if(mode==='daily'){
    const day=gameDay();GM.day=day;GM.list=dailyPlaces(day);
    if(d&&d.day===day)for(const k of DAILY_KEEP)GM[k]=Array.isArray(d[k])?d[k].slice():d[k];
    if(dailyDone(GM))return gameEnd();
  }
  gameLayers(true);
  if(GM.ms)GM.left=GM.ms;
  GM.clock=setInterval(gameTick,200);
  gameView('play');
  gameEl.innerHTML=`<div class="g-bar"><span id="gWhere"></span><span id="gHearts" class="g-hearts" role="img"></span><span id="gTime"></span><b id="gScore"></b><button class="g-layer" id="gLayer" data-do="layer" aria-label="Switch between the map and satellite">Satellite</button><button class="g-layer g-globe" id="gGlobe" data-do="globe" aria-label="Globe view" title="Globe view">${$('globe').innerHTML}</button><button class="g-x" data-do="menu" aria-label="Leave this game" title="Leave this game">✕</button></div>
    <div class="g-code" id="gCode" aria-label="Squares found"></div>
    <div class="g-tries"><span id="gTries" class="g-dots" role="img"></span><em id="gSize"></em></div>
    <div class="g-shot" id="gShot">${GROUND_HTML}</div>
    <p class="g-msg" id="gMsg" aria-live="polite"></p>
    <div class="g-btns" id="gBtns"></div>`;
  gameLayer();gameSee.disconnect();gameSee.observe($('gShot'));
  gameLevel();
}
const DAILY_KEEP=['rows','score','lives','hits','misses','run','bestRun'];
/* a new level, or the last one again: show the ground first */
function gameLevel(replay=false){
  const p=replay?GM.p:GAME_PLACES[GM.list?GM.list[GM.rows.length]:nextPlace()],full=encode(p[2],p[3]);
  /* the spot is the middle of its level 10 square, so it never sits on a border between two squares */
  Object.assign(GM,{p,path:full,at:ctr(full[DEPTH-1].cell),lv:0,tries:GM.local,missHere:0,helps:0,bad:[],wrong:[],off:[],pts:0,replay,worth:replay?GM.diff.replay:1,wide:GM.diff.wider?1:0,wideOn:GM.diff.wider,clue:GM.diff.hint,say:'',took:0,busy:false,phase:'look'});
  path=pin=null;locked=0;gridB=B;prevB=null;gridA=1;
  gameGround(true);gameBar();
  gameSay(`${replay?`Replay: ${replayDeal()}. No game life is at stake. `:''}This is the ground at the mystery spot. The yellow square is a level 9 DIGIPIN square, ${SIZE[8]} wide, and the dot is the exact spot.`);
  const h=homeCam();map.jumpTo({center:[h.lng,h.lat],zoom:h.z});
  const b=$('gBtns').querySelector('button');if(b)b.focus({preventScroll:true});
}
/* the share of the usual points this level can still earn */
const levelShare=()=>GM.worth*(1-HELP_COST*GM.helps);
/* one replay a level, straight after it. It never costs or wins back a game life, and stays out of the analysis of right and wrong guesses */
const replayDeal=()=>GM.diff.fine?`no points, −${GM.diff.fine} for a wrong square`:GM.diff.replay?'half points':'no points';
const canReplay=()=>!GM.rows[GM.rows.length-1].again&&!(GM.ms&&GM.left<=0);
function gameReplay(){if(GM&&GM.phase==='card'&&canReplay())gameLevel(true)}
/* the ground gives way to the whole grid */
function gameGuess(){
  if(!GM||GM.phase!=='look')return;
  GM.phase='play';GM.busy=true;GM.last=performance.now();gameGround(false);whoosh(true,.4);
  gameBar();gameSay('Which square is it in?');gameRun(gameHome);
}
/* the square the player is choosing inside */
const gameBox=()=>GM.lv?GM.path[GM.lv-1].cell:B;
async function gameHome(id){
  if(!GM||GM.phase!=='play')return;
  GM.busy=true;interact(false);gridB=gameBox();prevB=GM.lv?GM.path[GM.lv-1].parent:null;gridA=1;
  try{await fly(GM.lv||globe?fit(gridB):homeCam(),700,id)}finally{if(id===RUN){if(GM)GM.busy=false;gameHands()}}
}
/* the view changed between flat and globe: show the same square, or the answer, in the new one */
function gameGlobe(){
  gameLayer();
  if(GM&&GM.phase==='play')gameRun(gameHome);
  else if(path)gameAnswer(700);
  else{const h=homeCam();map.jumpTo({center:[h.lng,h.lat],zoom:h.z})}
}
/* the player may move the map, but a double click is two quick choices, not a zoom */
function gameHands(){interact(true);if(gameOn&&GM&&GM.phase==='play')map.doubleClickZoom.disable()}

function gameTap(e){
  if(!GM||GM.phase!=='play'||GM.busy)return;
  const b=gridB,r=Math.floor((b.maxLat-e.lngLat.lat)/((b.maxLat-b.minLat)/4)),c=Math.floor((e.lngLat.lng-b.minLon)/((b.maxLon-b.minLon)/4));
  if(r<0||r>3||c<0||c>3){gameSay('That is outside the grid. Pick one of the 16 squares.');return}
  gamePick(r,c);
}
function gamePick(r,c){
  const l=GM.lv,t=GM.path[l],sym=G[r][c];
  if(GM.bad.some(x=>x[0]===r&&x[1]===c))return;
  hover=null;
  if(t.r===r&&t.c===c){
    const got=Math.round(SQUARE_PTS*levelShare()/2**GM.missHere);GM.pts+=got;GM.score+=got;
    if(!GM.replay){GM.hits[l]++;GM.run++;GM.bestRun=Math.max(GM.bestRun,GM.run)}GM.lv++;GM.missHere=0;GM.bad=[];
    const all=GM.lv===DEPTH;gameBar();gameSay(all?'':`Yes, ${sym}.${got?` +${got}.`:''} One level deeper.`);
    gameRun(async id=>{
      GM.busy=true;interact(false);lockFx={r,c,t:0};thunk();
      await tween(k=>lockFx.t=k*560,GM.ms?200:380,id,t=>t);lockFx=null;
      if(all)gameLevelEnd(true);else await gameHome(id);
    });
  }else{
    if(!GM.replay){GM.misses[l]++;GM.run=0}
    /* this can take the score below 0 */
    const fine=GM.replay?GM.diff.fine:0;GM.score-=fine;GM.pts-=fine;
    GM.tries--;GM.missHere++;GM.bad.push([r,c]);{const cell=subCell(gridB,r,c);GM.wrong.push({l,cell});GM.off.push({l,sym,right:t.sym,...howFar(cell,t.cell)})}tone(150,.28,'sawtooth',.07,70);
    if(!GM.tries)return gameLevelEnd(false);
    gameBar();gameSay(`Not ${sym}.${fine?` −${fine} points.`:''} ${GM.tries===1?'One try':GM.tries+' tries'} left in this level.`);
  }
}
addEventListener('keydown',e=>{
  if(!gameOn||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(e.key==='Escape'&&gameEl.dataset.view==='menu')return gameClose();
  const q=POS[e.key.toUpperCase()];if(q&&GM&&GM.phase==='play'&&!GM.busy)gamePick(q[0],q[1])});

/* ---------- helps: a bought one takes a quarter off what the level can earn from then on ---------- */
const canHelp=()=>GM&&!GM.busy&&(GM.phase==='look'||GM.phase==='play');
/* once there is a wider view, the picture steps through its sizes for nothing */
function gameWide(){if(!canHelp())return;if(GM.wideOn)GM.wide=(GM.wide+1)%GROUND_M.length;else{GM.wideOn=true;GM.wide=1;if(GM.worth)GM.helps++}gameShot();gameBar()}
function gameClue(){if(!canHelp()||GM.clue)return;GM.clue=true;if(GM.worth)GM.helps++;gameSay(GM.say);gameBar()}

/* ---------- how far off a wrong square was: from its middle to the middle of the right one ---------- */
function howFar(a,b){
  const [la,lo]=ctr(a),[lb,lp]=ctr(b),dy=(la<lb?-1:1)*merKm(Math.min(la,lb),Math.max(la,lb)),dx=parKm((la+lb)/2,lo-lp);
  return{km:Math.hypot(dx,dy),way:['east','north-east','north','north-west','west','south-west','south','south-east'][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8]}}
const farFmt=k=>k>=10?`${num(Math.round(k))} km`:k>=1?`${k.toFixed(1)} km`:k>=.01?`${Math.round(k*1000)} m`:`${(k*1000).toFixed(1)} m`;
/* rows saved before this was kept have no list */
function offList(o){return!o?'':!o.length?'<span class="g-off">No wrong guesses.</span>':`<ul class="g-off">${o.map(x=>`<li><b>Level ${x.l+1}:</b> ${x.sym} was ${farFmt(x.km)} ${x.way} of ${x.right}</li>`).join('')}</ul>`}

/* ---------- the end of a level ---------- */
function gameLevelEnd(ok,timeUp=false){
  const p=GM.p,full=GM.path,again=GM.replay;GM.phase='card';GM.busy=false;lockFx=null;
  if(ok){const bonus=Math.round(CLEAR_BONUS*levelShare());GM.pts+=bonus;GM.score+=bonus}
  /* running out of time is not a failed level */
  else if(!timeUp&&!again)GM.lives--;
  if(again)GM.rows[GM.rows.length-1].again={ok,lv:GM.lv,pts:GM.pts};
  else GM.rows.push({n:p[0],lv:GM.lv,ok,pts:GM.pts,helps:GM.helps,off:GM.off,ms:Math.round(GM.took)});
  if(GM.mode==='daily'){gameSave.daily={day:GM.day};for(const k of DAILY_KEEP)gameSave.daily[k]=GM[k];gameStore()}
  if(ok){tone(660,.12,'triangle',.08);setTimeout(()=>tone(990,.25,'triangle',.08),110)}
  /* now the answer can be drawn like any other result: its squares, characters and pin */
  path=full;locked=path.length;pin=GM.at;prevB=null;gridB=path[DEPTH-1].cell;gridA=0;
  gameBar();
  $('gMsg').innerHTML=`<b>${timeUp?'Time is up.':again?`Replay ${ok?'cleared':'over'}, ${GM.pts?`${signed(GM.pts)} points`:'no points'}.`:ok?'Level cleared.':'Level failed, one game life lost.'}</b> It was <b>${esc(p[0])}</b>, ${esc(p[1])}. <span class="g-pin">${DSYM}${esc(disp(raw(full)))}</span>${offList(GM.off)}`;
  gameAnswer(ok?1200:1600);
}
/* the last squares are picked inside the level 9 square; the view then backs out two levels, to the level 7 square */
const gameAnswer=ms=>gameRun(async id=>{interact(false);try{await fly(fit(path[6].cell),ms,id)}finally{if(id===RUN)gameHands()}});
const gameOver=()=>GM.lives<=0||GM.levels&&GM.rows.length>=GM.levels||GM.ms&&GM.left<=0;
function gameNext(){if(!GM||GM.phase!=='card')return;if(gameOver())gameEnd();else gameLevel()}
/* the clock only runs while the player is guessing */
function gameTick(){
  if(!GM)return;const now=performance.now();
  if(GM.phase==='play'){GM.took+=now-GM.last;if(GM.ms){GM.left=Math.max(0,GM.left-(now-GM.last));$('gTime').textContent=clock(GM.left);if(!GM.left)gameLevelEnd(false,true)}}
  GM.last=now}
const clock=ms=>{const s=Math.ceil(ms/1000);return`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};

/* ---------- game over: score and analysis ---------- */
const gameBars=r=>'▮'.repeat(r.lv)+'▯'.repeat(DEPTH-r.lv);
function gameEnd(){
  clearInterval(GM.clock);++RUN;GM.phase='end';gameSee.disconnect();gameGround(false);interact(true);
  const k=bestKey(GM.mode,GM.dk),old=gameSave.best[k]||0,top=GM.mode!=='daily'&&GM.score>old;if(top){gameSave.best[k]=GM.score;gameStore()}
  gameView('end');
  const sum=a=>a.reduce((x,y)=>x+y,0),hits=sum(GM.hits),misses=sum(GM.misses),n=GM.rows.length,won=GM.rows.filter(r=>r.ok).length;
  const tiles=[['Levels played',num(n)],['Levels cleared',num(won)],['Right guesses',hits+misses?Math.round(hits/(hits+misses)*100)+'%':'–'],['Squares found',num(hits)],['Longest run of right guesses',num(GM.bestRun)],['Average time a level',n?clock(sum(GM.rows.map(r=>r.ms))/n):'–']];
  const most=Math.max(...GM.misses),bad=GM.misses.indexOf(most),helped=GM.rows.filter(r=>r.helps).length;
  const word=l=>`level ${l+1} (${SIZE[l]} squares)`;
  const say=most?`You lost the most tries at ${word(bad)}: ${plural(most,'wrong guess').replace('guesss','guesses')}.${bad<3?' Working out the part of the country is the hard bit, so '+(GM.diff.hint?'read the hint and zoom the picture out before you choose.':GM.diff.wider?'a hint can be worth its quarter of the points.':'a hint or a wider view can be worth its quarter of the points.'):bad<6?' You find the region, then lose the town. Compare rivers, coasts and roads before you choose.':' You get close every time. Switch the map to Satellite for the last squares.'}`:hits?'Not one wrong guess.':'No squares were guessed this time.';
  gameEl.innerHTML=`<div class="g-top"><h2>${GM.lives<=0?'Game over':GM.ms&&!GM.left?'Time is up':'All five played'}</h2><button class="g-x" data-do="close" aria-label="Close the game" title="Back to the finder">✕</button></div>
    <p class="g-total"><b>${num(GM.score)}</b> points in ${GM.mode==='daily'?`the daily game, ${dayName(GM.day)}`:`${GM.name}, ${GM.diff.name}`}</p>
    <p class="g-note">${GM.mode==='daily'?'Five new places arrive at midnight, India time.':top?'That is your best yet.':`Your best is ${num(old)}.`}</p>
    <div class="g-btns">${GM.mode==='daily'?'':'<button class="pri" data-do="again">Play again</button>'}<button data-do="share"${GM.mode==='daily'?' class="pri"':''}>Share result</button><button data-do="menu">Other modes</button></div>
    <p class="g-note" id="gShareNote" aria-live="polite"></p>
    <dl class="g-stats">${tiles.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
    <h3>Where you lost tries</h3><p class="g-say">${say}${helped?` You paid for help in ${helped} of ${plural(n,'level')}.`:''}</p>
    <ol class="g-chart" aria-label="Wrong guesses at each DIGIPIN level">${GM.misses.map((m,l)=>`<li title="Level ${l+1}, ${SIZE[l]} squares: ${m} wrong, ${GM.hits[l]} right"><span>Level ${l+1} <small>${SIZE[l]}</small></span><i><u style="width:${most?m/most*100:0}%"></u></i><b>${m}</b></li>`).join('')}</ol>
    <h3>Level by level</h3>
    <ol class="g-rows">${GM.rows.map((r,i)=>`<li><span>${i+1}. ${esc(r.n)}<small>${r.ok?'Cleared':`${r.lv} of ${DEPTH} squares`} in ${clock(r.ms)}${r.helps?`, ${plural(r.helps,'help')}`:''}${r.again?`. Replay: ${r.again.ok?'cleared':`${r.again.lv} of ${DEPTH}`}, ${signed(r.again.pts)}`:''}</small>${offList(r.off)}</span><b>${num(r.pts+(r.again?r.again.pts:0))}</b></li>`).join('')}</ol>`;
  gameEl.scrollTop=0;
}
async function gameShare(){
  const web=/^https?:$/.test(location.protocol)?`\n${location.origin}${location.pathname}#play`:'',rows=GM.rows.slice(-10),won=GM.rows.filter(r=>r.ok).length;
  /* place names stay out of the message, so it gives nothing away */
  const t=`Lost Square, ${GM.mode==='daily'?dayName(GM.day):GM.name}${GM.mode==='daily'?'':` (${GM.diff.name})`}: ${plural(GM.score,'point')}\n${plural(GM.rows.length,'level')} played, ${won} cleared\n${rows.map(gameBars).join('\n')}${web}`;
  if(navigator.share&&mq.matches){try{await navigator.share({text:t});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(t);$('gShareNote').textContent='Copied. Paste it anywhere.'}catch(e){$('gShareNote').textContent=t}
}

/* ---------- the panel ---------- */
function gameSay(t){GM.say=t;$('gMsg').textContent=t;if(GM.clue){const c=document.createElement('span');c.className='g-clue';c.textContent='Hint: '+GM.p[4]+'.';$('gMsg').append(c)}}
function gameBar(){
  const m=GM,cost=`<small>${m.worth?'costs ¼ of points':'free'}</small>`,play=m.phase==='play',look=m.phase==='look',marks=(on,off,n,all)=>on.repeat(n)+off.repeat(all-n);
  gameEl.dataset.phase=m.phase;
  $('gWhere').textContent=`Level ${m.rows.length+(m.phase==='card'||m.replay?0:1)}${m.levels?` of ${m.levels}`:''}${m.replay?', replay':''}`;
  $('gHearts').textContent=marks('♥','♡',m.lives,m.global);$('gHearts').setAttribute('aria-label',`${m.lives} of ${m.global} game lives left`);
  $('gTries').textContent=marks('●','○',m.tries,m.local);$('gTries').setAttribute('aria-label',`${m.tries} of ${m.local} tries left in this level`);
  $('gTime').textContent=m.ms?clock(m.left):'';
  $('gScore').textContent=num(m.score);
  $('gCode').innerHTML=m.path.map((x,i)=>`<span class="${i<m.lv?'on':play&&i===m.lv?'now':''}">${i<m.lv||m.phase==='card'?x.sym:'·'}</span>${i===2||i===6?'<i></i>':''}`).join('');
  $('gSize').textContent=play?`Squares of ${SIZE[m.lv]}, ${levelShare()?`earning ${+(levelShare()*100).toFixed(1)}%`:'no points'}`:'';
  const helps=`<button data-do="wide">${m.wideOn?`Zoom<small>picture: ${GROUND_M[m.wide]} m</small>`:`Wider view${cost}`}</button>${m.diff.hint?'':`<button data-do="clue"${m.clue?' disabled':''}>Hint${m.clue?'<small>shown</small>':cost}</button>`}`;
  $('gBtns').innerHTML=look?`<button class="pri" data-do="guess">Guess the DIGIPIN</button>${helps}`
    :play?`${helps}<button data-do="back">Back to grid<small>free</small></button><button data-do="skip">Give up<small>${m.replay?'ends the replay':'fails the level'}</small></button>`
    :`<button class="pri" data-do="next">${gameOver()?'See your score':'Next level'}</button>${canReplay()?`<button data-do="replay">Replay level<small>${replayDeal()}</small></button>`:''}`;
}
/* phones: the round layers and globe buttons would cover a square, so those switches are in the panel */
function gameLayer(){if(!$('gLayer'))return;$('gGlobe').setAttribute('aria-pressed',globe);$('gLayer').textContent=layer==='map'?'Satellite':'Map';$('gLayer').disabled=prov==='vt'}

/* ---------- the ground: plain Esri tiles round the spot, with no names or labels, so no second map has to run ----------
   Esri's pictures stop at zoom 18, about half a metre a dot. A level 9 square is only some 25 dots wide there, so the picture shows it
   marked in the middle with a little of what is round it, rather than filling the view with it. */
const GROUND_HTML='<div class="g-tiles" role="img" aria-label="Satellite picture of the mystery spot"></div><i class="g-nine"></i><i class="g-aim"></i><span class="g-wide"></span><span class="g-src">© Esri, Maxar, Earthstar Geographics</span><div class="g-lost" hidden>The picture did not load. <button data-do="retry">Try again</button></div>';
const groundEl=document.createElement('div');groundEl.className='g-ground';groundEl.hidden=true;groundEl.innerHTML=GROUND_HTML;fig.appendChild(groundEl);
groundEl.querySelector('[data-do]').addEventListener('click',gameShot);
/* the big picture over the map at the start of a level */
function gameGround(on){groundEl.hidden=!on;if(on)gameShot()}
const gameSee=new ResizeObserver(()=>gameShot());gameSee.observe(groundEl);
function gameShot(){
  if(!GM||!GM.p||GM.phase==='end')return;
  if(!groundEl.hidden)groundTiles(groundEl,GROUND_M[GM.wide]);
  if($('gShot'))groundTiles($('gShot'),GROUND_M[GM.wide]);
}
function groundTiles(el,metres){
  const box=el.querySelector('.g-tiles'),lost=el.querySelector('.g-lost'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
  const [la,lo]=GM.at,merc=a=>(1-Math.log(Math.tan(a*RAD)+1/Math.cos(a*RAD))/Math.PI)/2,X=o=>(o+180)/360;
  const world=Math.min(w,h)/metres*40075017*Math.cos(la*RAD); /* the whole world's width in screen pixels at this scale */
  const z=Math.min(18,Math.ceil(Math.log2(world*Math.min(2,devicePixelRatio||1)/256))),n=2**z,s=world/n,x=X(lo)*n,y=merc(la)*n;
  const px=i=>Math.round(w/2+(i-x)*s),py=j=>Math.round(h/2+(j-y)*s),all=document.createDocumentFragment();let bad=0,sum=0;lost.hidden=true;
  for(let i=Math.floor(x-w/2/s);i<=Math.floor(x+w/2/s);i++)for(let j=Math.floor(y-h/2/s);j<=Math.floor(y+h/2/s);j++){
    const im=new Image();sum++;im.alt='';im.draggable=false;im.style.cssText=`left:${px(i)}px;top:${py(j)}px;width:${px(i+1)-px(i)}px;height:${py(j+1)-py(j)}px`;
    im.onerror=()=>{im.remove();if(++bad===sum)lost.hidden=false};
    im.src=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${j}/${i}`;all.append(im)}
  box.replaceChildren(all);
  const c=GM.path[8].cell,x0=px(X(c.minLon)*n),x1=px(X(c.maxLon)*n),y0=py(merc(c.maxLat)*n),y1=py(merc(c.minLat)*n),nine=el.querySelector('.g-nine');
  nine.style.cssText=`left:${x0}px;top:${y0}px;width:${x1-x0}px;height:${y1-y0}px`;
  const wide=metres*w/Math.min(w,h);el.querySelector('.g-wide').textContent=wide<1000?`${Math.round(wide)} m across`:`${(wide/1000).toFixed(1)} km across`;
}

/* ---------- on the map: squares found so far, and the wrong ones outlined in blue ----------
   The wrong squares of the level being guessed are also crossed out. All of them stay outlined when the answer is shown. */
const WRONG_INK='#1769ff';
const subCell=(b,r,c)=>{const h=(b.maxLat-b.minLat)/4,w=(b.maxLon-b.minLon)/4;return{minLat:b.maxLat-(r+1)*h,maxLat:b.maxLat-r*h,minLon:b.minLon+c*w,maxLon:b.minLon+(c+1)*w}};
function gameDraw(){
  if(!GM||GM.phase!=='play'&&GM.phase!=='card')return;
  const play=GM.phase==='play',line=(cell,ink,w)=>{ctx.beginPath();boxPath(ctx,cell);ctx.strokeStyle=ink;ctx.lineWidth=w;ctx.stroke()};
  if(play)for(let l=0;l<GM.lv;l++){const q=boxRect(GM.path[l].cell);if(q&&q.x1-q.x0<=W*3)line(GM.path[l].cell,'#ffb800',3)}
  const seen=GM.wrong.map(x=>({...x,q:boxRect(x.cell)})).filter(x=>x.q&&x.q.x1-x.q.x0<=W*3);
  for(const {l,cell,q} of seen)if(play&&l===GM.lv){
    ctx.beginPath();boxPath(ctx,cell);ctx.fillStyle='rgba(20,20,20,.55)';ctx.fill();
    squareChar(ctx,'×',(q.x0+q.x1)/2,(q.y0+q.y1)/2,Math.max(18,Math.min(80,(q.x1-q.x0)*.6)),.9,WRONG_INK);
  }
  /* outlines last, so no square's shade covers its neighbour's line, and just inside the square, so the red grid does not cover them.
     White beside the blue keeps it clear on satellite */
  for(const {cell:c,q} of seen){const w=q.x1-q.x0,h=q.y1-q.y0,thin=w<24,d=thin?1:5,dx=Math.min(d/w,.4)*(c.maxLon-c.minLon),dy=Math.min(d/h,.4)*(c.maxLat-c.minLat);
    const inner={minLon:c.minLon+dx,maxLon:c.maxLon-dx,minLat:c.minLat+dy,maxLat:c.maxLat-dy};
    for(const [ink,t] of [['rgba(255,255,255,.9)',thin?3:7],[WRONG_INK,thin?2:4]])line(inner,ink,t)}
}

$('gamePlay').addEventListener('click',gameOpen);$('gameBtn').addEventListener('click',gameOpen);
/* a shared result links to #play */
if(location.hash==='#play')addEventListener('load',gameOpen);
