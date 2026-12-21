/* DIGIPIN grid: bounding box, 4x4 symbols, encode/decode helpers, display formats */
const B={minLat:2.5,maxLat:38.5,minLon:63.5,maxLon:99.5};
const G=[['F','C','9','8'],['J','3','2','7'],['K','4','5','6'],['L','M','P','T']];
const SPIRAL='23456789CFJKLMPT'.split('');
const POS={};G.forEach((r,i)=>r.forEach((c,j)=>POS[c]=[i,j]));
const SIZE=['1000 km','250 km','62.5 km','15.6 km','3.9 km','1 km','250 m','60 m','15 m','3.8 m'];
const SWITCH=4,SWITCH_N=4; /* levels 5 to 8 use the switch style camera, 9 and 10 glide in */
const SAMPLES=[['Dak Bhawan, Delhi',28.622788,77.213033],['Gateway of India',18.9220,72.8347],['Victoria Memorial',22.5448,88.3426],['Marina Beach',13.0500,80.2824]];
const $=id=>document.getElementById(id);
const fig=$('fig'),ov=$('ov'),ctx=ov.getContext('2d');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const dark=()=>{const t=document.documentElement.dataset.theme;return t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches)};

function encode(lat,lon){
  let b={...B};const out=[];
  for(let l=0;l<10;l++){
    const dLat=(b.maxLat-b.minLat)/4,dLon=(b.maxLon-b.minLon)/4;
    const r=Math.max(0,Math.min(3,Math.ceil((b.maxLat-lat)/dLat)-1));
    const c=Math.max(0,Math.min(3,Math.floor((lon-b.minLon)/dLon)));
    const cell={minLat:b.maxLat-(r+1)*dLat,maxLat:b.maxLat-r*dLat,minLon:b.minLon+c*dLon,maxLon:b.minLon+(c+1)*dLon};
    out.push({sym:G[r][c],r,c,parent:b,cell});b=cell;
  }
  return out;
}
/* India Post representation rules: show the DIGIPIN symbol, then the code in 3-4-3 groups with spaces; copy/links/data use the plain characters. No hyphens. */
const DSYM='<svg class="dsym" viewBox="44 4 152 252" aria-label="DIGIPIN" role="img"><circle cx="119.5" cy="80" r="60" fill="none" stroke="currentColor" stroke-width="24"/><path d="M119.5 150V240M60 240H179" fill="none" stroke="currentColor" stroke-width="24" stroke-linecap="round"/></svg>';
const unsep=c=>String(c).replace(/[\s-]/g,'');
const disp=c=>{const t=unsep(c);return[t.slice(0,3),t.slice(3,7),t.slice(7)].filter(Boolean).join(' ')};
const raw=p=>p.map(x=>x.sym).join('');
const fmt=p=>{const s=p.map(x=>x.sym).join('');return[s.slice(0,3),s.slice(3,6),s.slice(6)].filter(Boolean).join('-')};
const ctr=c=>[(c.minLat+c.maxLat)/2,(c.minLon+c.maxLon)/2];
const esc=t=>String(t).replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';');
