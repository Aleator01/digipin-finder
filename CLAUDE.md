# DIGIPIN finder: where the code lives

The site is `index.html` + `css/` + the files in `js/`. It opens as it is, with no build step (GitHub Pages serves the repo root that way).

For Cloudflare, `npm run build` (`tools/build_site.mjs`) makes a compressed copy in `dist/`, and `wrangler.jsonc` publishes that folder. `npm run preview` serves it on this computer with the same headers. `dist/` is never committed.

`index.html` holds only the page markup (sidebar, map, buttons), a tiny theme script in `<head>` (runs before paint so there is no flash), and the `<script>` tags.

## File map

| File | What it holds |
|---|---|
| `css/style.css` | All styles (layout, themes, phone layout, drum, runbar) |
| `css/game.css` | Styles of the Lost Square game |
| `js/core/digipin.js` | DIGIPIN grid: bounding box, 4×4 symbols, spiral order, `encode`, display formats (`disp`, `raw`, `fmt`, `DSYM`) |
| `js/map/map.js` | MapLibre map, providers (OpenFreeMap / VersaTiles / OSM), satellite style, automatic fallback |
| `js/map/names.js` | Language of map names: English plus the state's own script (`nameText`), drawn as pictures because MapLibre can't join Indian letters; `assets/local-names.json` |
| `js/map/layers.js` | District/taluka names, roads and borders on every base map: the switches, `assets/admin-india.pmtiles`, India-view country borders |
| `js/map/globe.js` | Globe view: projection (`ballSync`, `onBall`), box sizes note |
| `js/map/view.js` | Map helpers: interaction on/off, canvas size, `P` (project, flat or globe), `cur`, `fit`, `homeCam` |
| `js/map/scale.js` | Scale bar (km and m) |
| `js/map/input.js` | Hover, click to pick, lat/lon form, zoom buttons |
| `js/map/locate.js` | Current-location button |
| `js/draw/overlay.js` | Canvas overlay: grid, lit cells, square labels, brackets, pin |
| `js/draw/lines.js` | Overlay helpers for flat map and globe (`lineTo`, `boxPath`, `boxRect`, `squareChar`); latitude/longitude lines, equator, tropics |
| `js/sound/sound.js` | Synth sound effects (tick, thunk, boom, whoosh) |
| `js/sound/switch-data.js` | The switch recording (`assets/switch-slow.mp3`) as base64. Don't edit by hand |
| `js/anim/timing.js` | Run id, `wait`, ease curves, `tween`, smooth camera `fly` |
| `js/anim/switch.js` | Switch style: sound playback, hit times, camera cut settle |
| `js/anim/show.js` | The show: slot spin, lock cell, `run()`, `pick()` |
| `js/anim/options.js` | Animation style (Spin / Simple / Instant, switch, random), Skip, Simple zoom |
| `js/ui/panel.js` | Code slots, level drum, sample buttons, status line, HUD |
| `js/ui/mobile.js` | Phones: drawer behind ☰, code/place bars on the map, layers button |
| `js/ui/inputs.js` | DIGIPIN box and lat/lon box checks, code box submit, `#CODE` link on load |
| `js/ui/settings.js` | Theme, map pointer, square labels checkbox |
| `js/ui/context-menu.js` | Right-click / long-press menu: open in Google Maps |
| `js/ui/bookmarks.js` | Saved places |
| `js/ui/history.js` | Clear marker, Recent history |
| `js/ui/controls.js` | Run bar and buttons: stop, replay, home, copy, fast, sound |
| `js/share/share.js` | Share box, privacy levels, share text, enter-a-DIGIPIN decode |
| `js/share/qr.js` | QR code (what it opens, PNG, download) |
| `js/vendor/qrcode.js` | qrcode-generator (MIT), unchanged |
| `js/vendor/pmtiles.js` | pmtiles 4.5.0 (BSD-3-Clause), unchanged |
| `js/services/search.js` | Place search (Photon / Nominatim), shared 1 request/s limiter, run limit |
| `js/services/places.js` | Place name for a spot (Nominatim, Photon, India Post PIN) |
| `js/game/places.js` | Lost Square: the mystery places (name, position, clue) |
| `js/game/game.js` | Lost Square: modes, lives, scoring, ground picture, panel, analysis. `gameOn` sends map clicks and the overlay to it |
| `js/main.js` | Starts the overlay frame loop, last, once every file has loaded |

## Rules for editing

- These are plain scripts (not ES modules) that share one global scope, loaded in the order of the `<script>` tags at the end of `index.html`. A file may use anything from files above it at load time; anything from any file inside functions that run later (clicks, map events, timers).
- Don't call a function from a later file at the top level of a file. Put start-up work that needs everything in `js/main.js`.
- Never put a personal name in code, comments, docs or commit messages. The levels 5 to 8 animation is called the "switch style" animation.
- The overlay draws the grid in both views. Use `boxPath` / `boxRect` / `lineTo` rather than `P` of two corners, or it will be wrong on the globe.
- The localStorage key `digipin-game` holds the game's best scores, today's daily game and the places already seen.
- The keys `digipin-show-*`, `digipin-latlon`, `digipin-tropics` in localStorage hold the map layer switches.
- `assets/local-names.json` (language areas, town names) is built by `tools/build_local_names.py`.
- `assets/admin-india.pmtiles` is built by `tools/build_admin.sh`. It is read in pieces with range requests. Where the host ignores those (Cloudflare's static files, `python -m http.server`), `layers.js` downloads the whole 5 MB once instead.
- Every css and js link in `index.html` ends in `?v=N`. Raise N on all of them with every change to those files (`sed -i 's/?v=3"/?v=4"/' index.html`). Without it a browser can pair a new page with an old saved file, and buttons stop working.
- The Cloudflare copy has a strict Content-Security-Policy, written by `tools/build_site.mjs`. A new outside service (map, search, font, ad, counter) has to be added there, or the browser refuses to load it. The GitHub Pages copy has no such rule, so check with `npm run preview`.
- The build puts all js files inside one function and shortens the names. Don't reach a variable of ours through `window.` or an `onclick="..."` attribute: it works on GitHub Pages and breaks on Cloudflare.
- Don't lock or scramble `admin-india.pmtiles` or `local-names.json`: the ODbL asks for an open copy to be offered beside any locked one.
- MapLibre's version is named in both `index.html` and `package.json`. The build stops if they differ.
- New file: add its `<script>` tag in the right place and a line in the table above.
- `offline/index.html` (the artifact version) stays one self-contained file on purpose.
