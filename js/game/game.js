/* Lost Square: the game. The player is shown the ground at a mystery place, then the map goes to the top level and they find its
   DIGIPIN square by square. One place is one level of the game. Lives come in two kinds: 4 inside each level, and 3 for the whole game;
   running out inside a level fails it and costs one of the 3, and the game moves on to a new place.
   The places are in js/game/places.js, the looks in css/game.css. While the game is on, gameOn is true: map clicks come to gameTap
   (js/map/input.js) and the overlay calls gameDraw (js/draw/overlay.js). */
/* local: lives inside a level. global: lives for the game. levels: how many places at most (0 = until the lives run out). ms: a clock */
const GAME_MODES={
  classic:{name:'Classic',about:'Play on until you have lost 3 game lives. 4 tries in every level.',local:4,global:3,levels:0,ms:0},
  daily:{name:'Daily',about:'Five levels, the same for everyone today. Same lives as Classic.',local:4,global:3,levels:5,ms:0},
  rush:{name:'Rush',about:'Same lives as Classic, but only five minutes on the clock.',local:4,global:3,levels:0,ms:300000},
  one:{name:'One life',about:'No second chances: the first wrong square ends the game.',local:1,global:1,levels:0,ms:0}
};
const SQUARE_PTS=100,CLEAR_BONUS=500,DEPTH=10;
/* how much ground the picture shows, in metres along its shorter side: at first just round the level 9 square, then the wider views */
const GROUND_M=[80,300,1200];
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
function gameStop(){++RUN;if(GM)clearInterval(GM.clock);GM=null;gameGround(false);path=pin=null;locked=0;lockFx=null;pinDrop=0;gridB=B;prevB=null;gridA=1;interact(true)}

/* ---------- the menu ---------- */
const num=n=>n.toLocaleString('en-IN');
const plural=(n,w)=>`${num(n)} ${w}${n===1?'':'s'}`;
function gameMenu(){
  gameStop();gameNames(true);gameView('menu');
  const d=gameSave.daily,today=d&&d.day===gameDay()&&d.rows.length?d:null;
  const best=m=>{if(m==='daily')return!today?dayName(gameDay()):dailyDone(today)?`Done today: ${num(today.score)}`:`${today.rows.length} of 5 played`;
    const b=gameSave.best[bestKey(m)];return b?`Best: ${num(b)}`:'Not played yet'};
  gameEl.innerHTML=`<div class="g-top"><h2>Lost <b>Square</b></h2><button class="g-x" data-do="close" aria-label="Close the game" title="Back to the finder">✕</button></div>
    <p class="g-lead">You are shown the ground somewhere in India. Then the map goes to the top level and you guess its DIGIPIN. Every right square takes you one level deeper.</p>
    <ul class="g-rules"><li><b class="g-dots">●●●●</b> 4 tries inside each level. Use them all and the level is failed.</li><li><b class="g-hearts">♥♥♥</b> 3 game lives. Each failed level costs one, then a new place comes up.</li></ul>
    <div class="g-modes">${Object.entries(GAME_MODES).map(([k,m])=>`<button data-mode="${k}"><b>${m.name}</b><em>${best(k)}</em><span>${m.about}</span></button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="gHard"${gameSave.hard?' checked':''}> No names on the map while guessing (harder, with its own best scores; not in Daily)</label>
    <p class="g-note">Move and zoom the map as much as you like, and switch it to Satellite to compare. Tap a square to choose it, or type its character.</p>`;
}
const dailyDone=d=>d.rows.length>=GAME_MODES.daily.levels||d.lives<=0;
gameEl.addEventListener('change',e=>{if(e.target.id==='gHard'){gameSave.hard=e.target.checked;gameStore();gameMenu();$('gHard').focus()}});
gameEl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.mode)return gameStart(b.dataset.mode);
  const f={close:gameClose,menu:gameMenu,guess:gameGuess,wide:gameWide,clue:gameClue,back:()=>gameRun(gameHome),skip:()=>{if(GM.phase==='play'&&!GM.busy)gameLevelEnd(false)},next:gameNext,
    again:()=>gameStart(GM.mode),share:gameShare,layer:()=>{$('lyT').click();gameLayer()},retry:gameShot}[b.dataset.do];if(f)f()});

/* ---------- a game ----------
   GM.phase: look (the ground fills the map), play (choosing squares), card (a level is over), end (the analysis) */
/* moves are chains of animations; leaving the game changes RUN, which ends them by throwing 0 */
async function gameRun(fn){const id=++RUN;try{await fn(id)}catch(e){if(e!==0)throw e}}
function gameStart(mode){
  audioUp();const d=gameSave.daily;gameStop();
  GM={mode,...GAME_MODES[mode],lives:GAME_MODES[mode].global,score:0,rows:[],hits:Array(DEPTH).fill(0),misses:Array(DEPTH).fill(0),run:0,bestRun:0};
  if(mode==='daily'){
    const day=gameDay();GM.day=day;GM.list=dailyPlaces(day);
    if(d&&d.day===day)for(const k of DAILY_KEEP)GM[k]=Array.isArray(d[k])?d[k].slice():d[k];
    if(dailyDone(GM))return gameEnd();
  }
  GM.hard=mode!=='daily'&&!!gameSave.hard;gameNames(!GM.hard);
  if(GM.ms)GM.left=GM.ms;
  GM.clock=setInterval(gameTick,200);
  gameView('play');
  gameEl.innerHTML=`<div class="g-bar"><span id="gWhere"></span><span id="gHearts" class="g-hearts" role="img"></span><span id="gTime"></span><b id="gScore"></b><button class="g-layer" id="gLayer" data-do="layer" aria-label="Switch between the map and satellite">Satellite</button><button class="g-x" data-do="menu" aria-label="Leave this game" title="Leave this game">✕</button></div>
    <div class="g-code" id="gCode" aria-label="Squares found"></div>
    <div class="g-tries"><span id="gTries" class="g-dots" role="img"></span><em id="gSize"></em></div>
    <div class="g-shot" id="gShot">${GROUND_HTML}</div>
    <p class="g-msg" id="gMsg" aria-live="polite"></p>
    <div class="g-btns" id="gBtns"></div>`;
  gameLayer();gameSee.disconnect();gameSee.observe($('gShot'));
  gameLevel();
}
const DAILY_KEEP=['rows','score','lives','hits','misses','run','bestRun'];
/* a new level: show the ground first */
function gameLevel(){
  const p=GAME_PLACES[GM.list?GM.list[GM.rows.length]:nextPlace()],full=encode(p[2],p[3]);
  /* the spot is the middle of its level 10 square, so it never sits on a border between two squares */
  Object.assign(GM,{p,path:full,at:ctr(full[DEPTH-1].cell),lv:0,tries:GM.local,missHere:0,helps:0,bad:[],pts:0,wide:0,clue:false,took:0,busy:false,phase:'look'});
  path=pin=null;locked=0;gridB=B;prevB=null;gridA=1;
  gameGround(true);gameBar();
  gameSay(`This is the ground at the mystery spot. The yellow square is a level 9 DIGIPIN square, ${SIZE[8]} wide, and the dot is the exact spot.`);
  const h=homeCam();map.jumpTo({center:[h.lng,h.lat],zoom:h.z});
  const b=$('gBtns').querySelector('button');if(b)b.focus({preventScroll:true});
}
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
  try{await fly(fit(gridB,GM.lv?.86:.94),700,id)}finally{if(id===RUN){if(GM)GM.busy=false;gameHands()}}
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
    const got=Math.round(SQUARE_PTS/2**(GM.missHere+GM.helps));GM.pts+=got;GM.score+=got;
    GM.hits[l]++;GM.run++;GM.bestRun=Math.max(GM.bestRun,GM.run);GM.lv++;GM.missHere=0;GM.bad=[];
    const all=GM.lv===DEPTH;gameBar();gameSay(all?'':`Yes, ${sym}. +${got}. One level deeper.`);
    gameRun(async id=>{
      GM.busy=true;interact(false);lockFx={r,c,t:0};thunk();
      await tween(k=>lockFx.t=k*560,GM.ms?200:380,id,t=>t);lockFx=null;
      if(all)gameLevelEnd(true);else await gameHome(id);
    });
  }else{
    GM.misses[l]++;GM.run=0;GM.tries--;GM.missHere++;GM.bad.push([r,c]);tone(150,.28,'sawtooth',.07,70);
    if(!GM.tries)return gameLevelEnd(false);
    gameBar();gameSay(`Not ${sym}. ${GM.tries===1?'One try':GM.tries+' tries'} left in this level.`);
  }
}
addEventListener('keydown',e=>{
  if(!gameOn||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(e.key==='Escape'&&gameEl.dataset.view==='menu')return gameClose();
  const q=POS[e.key.toUpperCase()];if(q&&GM&&GM.phase==='play'&&!GM.busy)gamePick(q[0],q[1])});

/* ---------- helps: each one halves what is left to win in this level ---------- */
function gameWide(){if(GM.phase!=='play'||GM.wide>=GROUND_M.length-1)return;GM.wide++;GM.helps++;gameShot();gameBar()}
function gameClue(){if(GM.phase!=='play'||GM.clue)return;GM.clue=true;GM.helps++;gameSay('');gameBar()}

/* ---------- the end of a level ---------- */
function gameLevelEnd(ok,timeUp=false){
  const p=GM.p,full=GM.path;GM.phase='card';GM.busy=false;lockFx=null;
  if(ok){const bonus=Math.round(CLEAR_BONUS/2**GM.helps);GM.pts+=bonus;GM.score+=bonus}
  /* running out of time is not a failed level */
  else if(!timeUp)GM.lives--;
  GM.rows.push({n:p[0],lv:GM.lv,ok,pts:GM.pts,helps:GM.helps,ms:Math.round(GM.took)});
  if(GM.mode==='daily'){gameSave.daily={day:GM.day};for(const k of DAILY_KEEP)gameSave.daily[k]=GM[k];gameStore()}
  if(ok){tone(660,.12,'triangle',.08);setTimeout(()=>tone(990,.25,'triangle',.08),110)}
  /* now the answer can be drawn like any other result: its squares, characters and pin */
  path=full;locked=path.length;pin=GM.at;prevB=null;gridB=path[DEPTH-1].cell;gridA=0;
  gameBar();
  $('gMsg').innerHTML=`<b>${ok?'Level cleared.':timeUp?'Time is up.':'Level failed, one game life lost.'}</b> It was <b>${esc(p[0])}</b>, ${esc(p[1])}. <span class="g-pin">${DSYM}${esc(disp(raw(full)))}</span>`;
  gameRun(async id=>{interact(false);try{await fly(fit(path[ok?7:6].cell,.7),ok?700:1600,id)}finally{if(id===RUN)gameHands()}});
}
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
  const k=bestKey(GM.mode),old=gameSave.best[k]||0,top=GM.mode!=='daily'&&GM.score>old;if(top){gameSave.best[k]=GM.score;gameStore()}
  gameView('end');
  const sum=a=>a.reduce((x,y)=>x+y,0),hits=sum(GM.hits),misses=sum(GM.misses),n=GM.rows.length,won=GM.rows.filter(r=>r.ok).length;
  const tiles=[['Levels played',num(n)],['Levels cleared',num(won)],['Right guesses',hits+misses?Math.round(hits/(hits+misses)*100)+'%':'–'],['Squares found',num(hits)],['Longest run of right guesses',num(GM.bestRun)],['Average time a level',n?clock(sum(GM.rows.map(r=>r.ms))/n):'–']];
  const most=Math.max(...GM.misses),bad=GM.misses.indexOf(most),helped=GM.rows.filter(r=>r.helps).length;
  const word=l=>`level ${l+1} (${SIZE[l]} squares)`;
  const say=most?`You lost the most tries at ${word(bad)}: ${plural(most,'wrong guess').replace('guesss','guesses')}.${bad<3?' Working out the part of the country is the hard bit, so a wider view or a clue pays off early.':bad<6?' You find the region, then lose the town. Compare rivers, coasts and roads before you choose.':' You get close every time. Switch the map to Satellite for the last squares.'}`:hits?'Not one wrong guess.':'No squares were guessed this time.';
  gameEl.innerHTML=`<div class="g-top"><h2>${GM.lives<=0?'Game over':GM.ms&&!GM.left?'Time is up':'All five played'}</h2><button class="g-x" data-do="close" aria-label="Close the game" title="Back to the finder">✕</button></div>
    <p class="g-total"><b>${num(GM.score)}</b> points in ${GM.mode==='daily'?`the daily game, ${dayName(GM.day)}`:GM.name+(GM.hard?', no names':'')}</p>
    <p class="g-note">${GM.mode==='daily'?'Five new places arrive at midnight, India time.':top?'That is your best yet.':`Your best is ${num(old)}.`}</p>
    <div class="g-btns">${GM.mode==='daily'?'':'<button class="pri" data-do="again">Play again</button>'}<button data-do="share"${GM.mode==='daily'?' class="pri"':''}>Share result</button><button data-do="menu">Other modes</button></div>
    <p class="g-note" id="gShareNote" aria-live="polite"></p>
    <dl class="g-stats">${tiles.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
    <h3>Where you lost tries</h3><p class="g-say">${say}${helped?` You used help in ${helped} of ${plural(n,'level')}.`:''}</p>
    <ol class="g-chart" aria-label="Wrong guesses at each DIGIPIN level">${GM.misses.map((m,l)=>`<li title="Level ${l+1}, ${SIZE[l]} squares: ${m} wrong, ${GM.hits[l]} right"><span>Level ${l+1} <small>${SIZE[l]}</small></span><i><u style="width:${most?m/most*100:0}%"></u></i><b>${m}</b></li>`).join('')}</ol>
    <h3>Level by level</h3>
    <ol class="g-rows">${GM.rows.map((r,i)=>`<li><span>${i+1}. ${esc(r.n)}<small>${r.ok?'Cleared':`${r.lv} of ${DEPTH} squares`} in ${clock(r.ms)}${r.helps?`, ${plural(r.helps,'help')}`:''}</small></span><b>${num(r.pts)}</b></li>`).join('')}</ol>`;
  gameEl.scrollTop=0;
}
async function gameShare(){
  const web=/^https?:$/.test(location.protocol)?`\n${location.origin}${location.pathname}#play`:'',rows=GM.rows.slice(-10),won=GM.rows.filter(r=>r.ok).length;
  /* place names stay out of the message, so it gives nothing away */
  const t=`Lost Square, ${GM.mode==='daily'?dayName(GM.day):GM.name}${GM.hard?' (no names)':''}: ${plural(GM.score,'point')}\n${plural(GM.rows.length,'level')} played, ${won} cleared\n${rows.map(gameBars).join('\n')}${web}`;
  if(navigator.share&&mq.matches){try{await navigator.share({text:t});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(t);$('gShareNote').textContent='Copied. Paste it anywhere.'}catch(e){$('gShareNote').textContent=t}
}

/* ---------- the panel ---------- */
function gameSay(t){$('gMsg').textContent=t;if(GM.clue){const c=document.createElement('span');c.className='g-clue';c.textContent='Clue: '+GM.p[4]+'.';$('gMsg').append(c)}}
function gameBar(){
  const m=GM,play=m.phase==='play',look=m.phase==='look',marks=(on,off,n,all)=>on.repeat(n)+off.repeat(all-n);
  gameEl.dataset.phase=m.phase;
  $('gWhere').textContent=`Level ${m.rows.length+(m.phase==='card'?0:1)}${m.levels?` of ${m.levels}`:''}`;
  $('gHearts').textContent=marks('♥','♡',m.lives,m.global);$('gHearts').setAttribute('aria-label',`${m.lives} of ${m.global} game lives left`);
  $('gTries').textContent=marks('●','○',m.tries,m.local);$('gTries').setAttribute('aria-label',`${m.tries} of ${m.local} tries left in this level`);
  $('gTime').textContent=m.ms?clock(m.left):'';
  $('gScore').textContent=num(m.score);
  $('gCode').innerHTML=m.path.map((x,i)=>`<span class="${i<m.lv?'on':play&&i===m.lv?'now':''}">${i<m.lv||m.phase==='card'?x.sym:'·'}</span>${i===2||i===6?'<i></i>':''}`).join('');
  $('gSize').textContent=play?`Squares of ${SIZE[m.lv]}`:'';
  $('gBtns').innerHTML=look?'<button class="pri" data-do="guess">Guess the DIGIPIN</button>'
    :play?`<button data-do="wide"${m.wide>=GROUND_M.length-1?' disabled':''}>Wider view<small>half points</small></button><button data-do="clue"${m.clue?' disabled':''}>Clue<small>half points</small></button><button data-do="back">Back to grid<small>free</small></button><button data-do="skip">Give up<small>fails the level</small></button>`
    :`<button class="pri" data-do="next">${gameOver()?'See your score':'Next level'}</button>`;
}
/* phones: the round layers button would cover a square, so the switch is in the panel */
function gameLayer(){$('gLayer').textContent=layer==='map'?'Satellite':'Map';$('gLayer').disabled=prov==='vt'}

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
  if(!groundEl.hidden)groundTiles(groundEl,GROUND_M[0]);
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
