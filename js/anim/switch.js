/* Switch style: switch sound playback and hit times, camera cut with blur/glare settle */
/* ---------- the switch sound (levels 8 to 10) ----------
   The recording, cut points measured from it: hits at 0.03 s, 0.93 s and 3.39 s, 4.07 s long.
   Each camera cut fires on its hit, so the picture follows the sound. */
/* Level 5 has no hit of its own, so it reuses level 6's: the first 0.9 s of the recording plays, then the whole recording. */
/* The recording slowed to 0.72x with pitch kept (ffmpeg atempo=0.72, assets/switch-slow.mp3), so hits sit 1.25 s apart:
   0.04, 1.29 and 4.71 s, 5.65 s long. Level 5 plays the first 1.25 s (level 6's hit), then the whole clip starts. */
const SW_PRE=1.25,SW_HITS=[0.04,1.29,2.54,5.96],SW_LEN=6.9;
var swBuf=null,swSrc=null,swQuiet=false;
/* the recording peaks at -10.8 dB; a plain gain of 2.6 (+8.3 dB) makes it louder without changing its sound, peaking just under full scale */
const SW_GAIN=2.6;
function swDecode(){if(!AC||swBuf)return;try{const bin=atob(SW_MP3.split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);swBuf=AC.decodeAudioData(u.buffer).catch(()=>null)}catch(e){swBuf=null}}
async function swStart(id){
  swStop();const lead=80;
  if(sound&&AC&&swBuf){const b=await swBuf;if(b&&id===RUN){const g=AC.createGain(),t0=AC.currentTime+lead/1000;g.gain.value=SW_GAIN;g.connect(AC.destination);
    /* each part gets its own fader: a 10 ms fade where part one stops and part two starts, so the hand-over doesn't click */
    const mk=()=>{const s=AC.createBufferSource(),f=AC.createGain();s.buffer=b;s.playbackRate.value=1/SP;s.connect(f).connect(g);return[s,f]};
    const [a,fa]=mk(),[c,fc]=mk(),t1=t0+SW_PRE*SP,X=.01;
    fa.gain.setValueAtTime(1,t1-X);fa.gain.linearRampToValueAtTime(0,t1);fc.gain.setValueAtTime(0,t1);fc.gain.linearRampToValueAtTime(1,t1+X);
    a.start(t0,0,SW_PRE+.02);c.start(t1);swSrc={s:[a,c],g,id}}}
  return performance.now()+lead;
}
function swStop(fade){if(!swSrc)return;const {s,g}=swSrc;swSrc=null;const t=AC.currentTime;if(fade){g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+.25)}s.forEach(x=>{try{x.stop(fade?t+.3:0)}catch(e){}})}
async function until(t,id){while(performance.now()<t){await raf();if(id!==RUN)throw 0}}
/* camera after a cut: overshoot that settles in 0.48 s with blur and glare, then a slow creep in, driven every frame */
var camFx=null,hl=null;
const camAt=(to,dz)=>map.jumpTo({center:[to.lng,to.lat],zoom:to.z+dz});

function camTick(now){
  if(!camFx)return;const e=(now-camFx.t)/SP;
  if(e<480){const k=1-(1-e/480)**4;camAt(camFx.to,.45*(1-k));fx.blur=reduce?0:9*(1-k);fx.bright=1+.75*(1-k)}
  else{fx.blur=0;fx.bright=1;camAt(camFx.to,.1*Math.min(1,(e-480)/1800))}
}
function cutNow(to){camFx={to,t:performance.now()};camTick(camFx.t)}
