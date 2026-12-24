/* Builds dist/, the copy of the site that Cloudflare serves (`npm run build`).
   - joins the js files, in the order of index.html, into one compressed file with short names, and the css into another
   - scrambles the game's places, so the answers can't be read or searched for in the file. A browser has to unscramble them
     to play, so this stops a curious player, not a determined one
   - serves MapLibre from the site itself instead of unpkg.com
   - writes the security headers (_headers), robots.txt, 404.html and licenses.txt
   assets/ is copied as it is: the map data is under the ODbL, which does not allow a locked copy without an open one beside it.
   offline/, tools/ and the notes are not published. */
import {readFile,writeFile,mkdir,rm,cp} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import {transform} from 'esbuild';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'dist');
const src=f=>readFile(path.join(ROOT,f),'utf8');
const put=async(f,data)=>{await mkdir(path.dirname(path.join(OUT,f)),{recursive:true});await writeFile(path.join(OUT,f),data)};
/* the name changes with the content, so a browser can keep these files for good */
const putHashed=async(name,ext,data)=>{const f=`static/${name}.${createHash('sha256').update(data).digest('hex').slice(0,10)}.${ext}`;await put(f,data);return f};
const must=(ok,msg)=>{if(!ok)throw new Error(msg)};

const PLACES='js/game/places.js';
async function scrambledPlaces(){
  const list=vm.runInNewContext(`${await src(PLACES)};GAME_PLACES`);must(list.length>=5,'no game places found');
  const key=randomBytes(32),data=Buffer.from(JSON.stringify(list)).map((b,i)=>b^key[i%32]^(i*31&255));
  return `const GAME_PLACES=(()=>{const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),k=un('${key.toString('base64')}');
    return JSON.parse(new TextDecoder().decode(un('${Buffer.from(data).toString('base64')}').map((b,i)=>b^k[i%32]^(i*31&255))))})();`}

await rm(OUT,{recursive:true,force:true});
let html=await src('index.html');

/* js */
const scripts=[...html.matchAll(/<script src="(js\/[^"?]+)[^"]*"><\/script>\n?/g)];must(scripts.length>20,'script tags not found in index.html');
const parts=await Promise.all(scripts.map(m=>m[1]===PLACES?scrambledPlaces():src(m[1])));
/* one wrapper function: every name in it is private, so it can be shortened */
const js=await transform(`(function(){\n${parts.join('\n;\n')}\n})();`,{loader:'js',minify:true,target:'es2020',legalComments:'none',charset:'utf8'});
const app=await putHashed('app','js',js.code);

/* css */
const sheets=[...html.matchAll(/<link href="(css\/[^"?]+)[^"]*" rel="stylesheet">\n?/g)];must(sheets.length>=2,'css links not found in index.html');
const css=await transform((await Promise.all(sheets.map(m=>src(m[1])))).join('\n'),{loader:'css',minify:true,charset:'utf8'});
const style=await putHashed('style','css',css.code);

/* MapLibre, the version index.html asks for */
const ML=path.join(ROOT,'node_modules/maplibre-gl'),mlV=JSON.parse(await readFile(path.join(ML,'package.json'),'utf8')).version;
must(html.includes(`maplibre-gl@${mlV}/`),`index.html and package.json name different MapLibre versions (package.json: ${mlV})`);
const mlJs=await putHashed('maplibre-gl','js',await readFile(path.join(ML,'dist/maplibre-gl.js')));
const mlCss=await putHashed('maplibre-gl','css',await readFile(path.join(ML,'dist/maplibre-gl.css')));

/* page */
scripts.forEach((m,i)=>{html=html.replace(m[0],i?'':`<script src="${app}"></script>\n`)});
sheets.forEach((m,i)=>{html=html.replace(m[0],i?'':`<link href="${style}" rel="stylesheet">\n`)});
html=html.replace(/https:\/\/unpkg\.com\/maplibre-gl@[^"]+\.js/,mlJs).replace(/https:\/\/unpkg\.com\/maplibre-gl@[^"]+\.css/,mlCss).replace(/<!--[\s\S]*?-->\n?/g,'');
must(!/unpkg\.com|"js\/|"css\//.test(html),'a link in index.html was not replaced');
await put('index.html',html);
await cp(path.join(ROOT,'assets'),path.join(OUT,'assets'),{recursive:true});

/* security headers. A new outside service must be added here, or the browser will refuse to load it */
const inline=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
const tiles='https://tiles.openfreemap.org https://tiles.versatiles.org https://tile.openstreetmap.org https://server.arcgisonline.com';
const csp=[`default-src 'none'`,`script-src 'self' ${inline}`,`worker-src blob:`,`style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,`font-src https://fonts.gstatic.com`,
  `img-src 'self' data: blob: ${tiles}`,`connect-src 'self' ${tiles} https://photon.komoot.io https://nominatim.openstreetmap.org https://api.postalpincode.in`,
  `base-uri 'none'`,`form-action 'self'`,`frame-ancestors 'none'`].join('; ');
must(csp.length<1900,'the security rule is too long for one line of _headers');
await put('_headers',`/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin

/static/*
  Cache-Control: public, max-age=31536000, immutable

/assets/*
  Cache-Control: public, max-age=86400
`);

/* asks, politely: only bots that follow the rules read this */
const AI=['GPTBot','ClaudeBot','CCBot','Google-Extended','Applebot-Extended','Bytespider','meta-externalagent','PerplexityBot','Amazonbot'];
await put('robots.txt',`${AI.map(b=>`User-agent: ${b}`).join('\n')}\nDisallow: /\n\nUser-agent: *\nAllow: /\n`);
await put('404.html','<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found</title><body style="font:18px system-ui;text-align:center;padding:15vh 20px"><h1>Page not found</h1><p><a href="/">Open the DIGIPIN finder</a></p></body></html>\n');
await put('licenses.txt',`Third-party code and data on this site

Map data in /assets/admin-india.pmtiles and /assets/local-names.json: (c) OpenStreetMap contributors, through Overture Maps,
with Local Government Directory / Survey of India data. Both files are under the Open Database License 1.0
(https://opendatacommons.org/licenses/odbl/1-0/) and can be downloaded from those addresses.
Country borders: Natural Earth, public domain.

MapLibre GL JS ${mlV}
${await readFile(path.join(ML,'LICENSE.txt'),'utf8')}
qrcode-generator, Copyright (c) 2009 Kazuhiko Arase, MIT licence (https://github.com/kazuhikoarase/qrcode-generator)
pmtiles 4.5.0, Copyright Protomaps LLC, BSD-3-Clause licence (https://github.com/protomaps/PMTiles)
Survey of India shapes packed by INDIAN-SHAPEFILES, MIT licence (https://github.com/datta07/INDIAN-SHAPEFILES)
`);
console.log(`dist/ is ready: app ${(js.code.length/1024).toFixed(0)} KB, css ${(css.code.length/1024).toFixed(0)} KB`);
