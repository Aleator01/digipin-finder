/* Run bar and buttons: stop, skip bar, replay, home, copy, fast, sound */
function setBar(r){$('stop').hidden=$('skip').hidden=!r;$('replay2').hidden=r}
$('replay2').addEventListener('click',()=>$('replay').click());
histRender();
function stopRun(){if(!running)return;++RUN;swStop(true);swQuiet=false;running=false;interact(true);camFx=null;hl=null;fx.gray=fx.blur=0;fx.bright=1;brackets=lockFx=null;
  $('vig').style.opacity=0;hud('');setRung(-1);setBar(false);status('Stopped. Click another spot, or press Replay to run it again.')}
$('stop').addEventListener('click',stopRun);
addEventListener('keydown',e=>{if(e.key==='Escape')stopRun()});
$('replay').addEventListener('click',()=>last&&pick(last[0],last[1],acc,last[2]));
$('home').addEventListener('click',async()=>{const id=++RUN;running=false;interact(true);fx.gray=fx.blur=0;brackets=lockFx=null;$('vig').style.opacity=0;hud('');gridB=B;prevB=null;gridA=1;try{await fly(fit(B,.94),1000,id)}catch(e){}});
$('copy').addEventListener('click',async()=>{const t=raw(path);try{await navigator.clipboard.writeText(t);$('copy').textContent='Copied';setTimeout(()=>$('copy').textContent='Copy DIGIPIN',1500)}catch(e){status(`Copy was blocked here. Your code is <b>${t}</b>; select it to copy.`)}});
$('fast').addEventListener('click',e=>{const on=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',on);SP=on?.4:(reduce?.25:1)});
$('snd').addEventListener('click',e=>{sound=!sound;e.currentTarget.setAttribute('aria-pressed',sound);e.currentTarget.textContent=sound?'Sound on':'Sound off'});
