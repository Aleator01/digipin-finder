/* Sound effects: ticks, thunk, boom, whoosh (Web Audio) */
/* ---------- sound ---------- */
let AC=null,sound=true;
/* every sound is booked a moment ahead. Booked for "now", it reaches Firefox's audio thread late, so the loud start of a 35 ms tick
   was already over and less than half of its sound came out */
const LEAD=.05;
/* browsers only allow sound after a click, so the audio starts with the first run or game */
function audioUp(){if(!AC&&sound){try{AC=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'playback'})}catch(e){}}if(AC&&AC.state==='suspended')AC.resume()}
function tone(f,d,type='square',g=.04,f2){if(!sound||!AC||swQuiet)return;const t=AC.currentTime+LEAD,o=AC.createOscillator(),v=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v).connect(AC.destination);o.start(t);o.stop(t+d)}
function whoosh(up,dur){if(!sound||!AC)return;const t=AC.currentTime+LEAD,n=Math.floor(AC.sampleRate*dur),buf=AC.createBuffer(1,n,AC.sampleRate),d=buf.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=buf;f.type='bandpass';f.Q.value=1.1;f.frequency.setValueAtTime(up?350:1800,t);f.frequency.exponentialRampToValueAtTime(up?1800:300,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.28,t+dur*.45);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f).connect(g).connect(AC.destination);s.start(t)}
const tick=k=>tone(900+k*25,.035,'square',.03);
const thunk=()=>{tone(180,.16,'sine',.25,70);tone(1320,.08,'triangle',.05)};
const boom=()=>tone(110,.35,'sine',.28,40);
