/* QR code: what it opens, PNG drawing, download */
var qrTo='g';
const hosted=()=>/^https?:$/.test(location.protocol);
function qrUrl(){const {n,p}=shareCode(),c=ctr(p[n-1].cell);
  return qrTo==='f'&&hosted()?`${location.origin+location.pathname}#${raw(p)}`:`https://www.google.com/maps?q=${c[0].toFixed(6)},${c[1].toFixed(6)}`}
function qrMake(){const q=qrcode(0,'M');q.addData(qrUrl());q.make();return q}
function qrPng(){const q=qrMake(),k=q.getModuleCount(),m=12,pad=4,cv=document.createElement('canvas');cv.width=cv.height=(k+pad*2)*m;
  const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.fillStyle='#000';
  for(let r=0;r<k;r++)for(let c=0;c<k;c++)if(q.isDark(r,c))g.fillRect((c+pad)*m,(r+pad)*m,m,m);return cv.toDataURL('image/png')}
function qrDraw(){if($('qrBox').hidden||!path||running)return;$('qrImg').innerHTML=`<img src="${qrPng()}" alt="QR code for ${esc(qrUrl())}">`;$('qrImg').title=qrUrl()}
$('qrBtn').addEventListener('click',()=>{const b=$('qrBox');b.hidden=!b.hidden;$('qrBtn').setAttribute('aria-expanded',!b.hidden);qrDraw()});
{const f=$('qrTo').children[1];if(!hosted()){f.disabled=true;f.title='Only when the site is opened from the web'}}
$('qrTo').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;qrTo=b.dataset.t;[...$('qrTo').children].forEach(x=>x.setAttribute('aria-pressed',x===b));qrDraw()});
$('qrDl').addEventListener('click',()=>{if(!path)return;const a=document.createElement('a');a.href=qrPng();a.download=`DIGIPIN-${raw(shareCode().p)}.png`;document.body.appendChild(a);a.click();a.remove()});
