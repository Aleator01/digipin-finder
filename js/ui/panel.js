/* Side panel: DIGIPIN slots, level drum, sample buttons, status line, HUD */
/* ---------- panel ---------- */
const code=$('code'),ladder=$('ladder'),DRUM_R=Math.round(26/Math.tan(Math.PI/10)); /* 10 faces 52 px tall */
code.innerHTML=DSYM+Array.from({length:10},(_,i)=>'<span>·</span>'+(i===2||i===6?'<i class="gap"></i>':'')).join('');
const slots=[...code.querySelectorAll('span')];
ladder.innerHTML=SIZE.map((s,i)=>`<li class="${i>=SWITCH&&i<SWITCH+SWITCH_N?'cut':''}" style="transform:rotateX(${-36*i}deg) translateZ(${DRUM_R}px)"><span>Level ${i+1}</span><em>≈ ${s}</em><b></b></li>`).join('');
function drumTo(l){ladder.style.transform=`translateZ(${-DRUM_R}px) rotateX(${36*l}deg)`}drumTo(0);
const rungs=[...ladder.children];
$('samples').innerHTML=SAMPLES.map((s,i)=>`<button data-i="${i}">${s[0]}</button>`).join('');
function resetPanel(){slots.forEach(s=>{s.textContent='·';s.className=''});rungs.forEach(r=>{r.classList.remove('on');r.querySelector('b').textContent=''});drumTo(0)}
const setRung=l=>{rungs.forEach((r,i)=>r.classList.toggle('on',i===l));if(l>=0){drumTo(l);$('drumwin').classList.add('show')}};
function lockSlot(l){slots[l].textContent=path[l].sym;slots[l].className='lock';rungs[l].querySelector('b').textContent=path[l].sym}
const status=h=>$('status').innerHTML=h;
const hud=t=>{$('hud').textContent=t||'';$('hud').style.opacity=t?1:0};
