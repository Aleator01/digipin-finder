# DIGIPIN finder

Click anywhere in India and watch it find the 10-character [DIGIPIN](https://www.indiapost.gov.in/) for that spot.

- **Levels 1 to 4:** the 4×4 grid lights up like a slot machine, following the DIGIPIN spiral label order, then zooms into the chosen cell.
- **Levels 5 to 8:** a "switch" style camera: one sharp cut per level, overshot and blown out, settling into focus, with a warm tint.
- **Levels 9 and 10:** a smooth glide down to the 3.8 m square.

## Two versions

| Folder | Map | How to open |
|---|---|---|
| `index.html` (+ `css/`, `js/`) | Real map: Map view from OpenFreeMap or VersaTiles (chosen in the sidebar; VersaTiles is also the automatic backup) and Esri satellite (with OpenFreeMap only), via MapLibre GL | Open `index.html` in Chrome or Edge (keep the `css`, `js` and `assets` folders beside it), or host the folder (for example on GitHub Pages) |
| `offline/` | Built-in outline map (Natural Earth) with no outside tiles | Open `offline/index.html` through any web server (it loads `geo.json` beside it) |

## Code layout

The real-map page is split into small files: `css/` for styles and `js/` for the code, grouped by feature (grid, map, globe, animation, sound, panel, share, search, game). [CLAUDE.md](CLAUDE.md) maps which file holds what.

## Hosting on Cloudflare

`npm install`, then `npm run build` writes the site to `dist/`: joined and compressed code, scrambled game answers, MapLibre served from the site itself, and security headers. In Cloudflare (Workers & Pages, import the repository) the build command is `npm run build` and the deploy command is `npx wrangler deploy`. `npm run preview` tries it on your own computer first.

## Features

- Click the map, type a latitude/longitude, enter a full or partial DIGIPIN, or use your current location (real-map version).
- Globe view: the grid on the round Earth, with real box sizes. Finding a DIGIPIN works there too.
- City, town and village names in English with the state's own script under them (சென்னை, मुंबई, ਅੰਮ੍ਰਿਤਸਰ), where the map data has one.
- Settings for every map (street, satellite, flat, globe): place names, district and taluka names, roads, borders, latitude and longitude lines, equator and tropics.
- Lost Square, a game: you see the ground at a mystery spot, then guess its DIGIPIN square by square from the top level down. 4 tries inside each level, 3 lives for the game, and an analysis at the end. Modes: Classic, Daily, Rush and One life, on Easy (wider view and hint from the start), Medium (a hint costs a quarter of the points) or Hard (a wider view and a hint cost a quarter each, and no place names). After each level you see how far off every wrong guess was. A finished level can be replayed once: half points on Easy, none on Medium, and 25 points off for each wrong square on Hard.
- Zoom buttons, Streets / Satellite switch, Fast mode, sound toggle, replay.
- Share with privacy: exact spot (≈3.8 m box), hide the last character (≈15 m box) or hide the last two (≈60 m box). Share, Copy code or Copy message.
- `#39J49LL8T4` at the end of the page address opens straight to that code (when hosted).

The grid follows the DIGIPIN technical document from the Department of Posts: bounding box 2.5–38.5°N, 63.5–99.5°E, 4×4 grid per level, symbols `F C 9 8 / J 3 2 7 / K 4 5 6 / L M P T`. Example check: Dak Bhawan (28.622788, 77.213033) → `39J49LL8T4` (shown as 39J 49LL 8T4).

`tools/prep_geo.py` builds `offline/geo.json` from Natural Earth (public domain).

## Third-party code and data

- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT licence, inlined in both pages with its copyright line.
- Map library: MapLibre GL JS (BSD-3-Clause). Maps: OpenFreeMap, VersaTiles, OpenStreetMap (© OpenStreetMap contributors, ODbL), Esri World Imagery.
- Country borders and the offline outline map: Natural Earth (public domain).
- Town names in the local language, and the areas each language is used in: OpenStreetMap through Overture Maps (© OpenStreetMap contributors, ODbL) and Survey of India state borders from [INDIAN-SHAPEFILES](https://github.com/datta07/INDIAN-SHAPEFILES) (MIT), packed in `assets/local-names.json` by `tools/build_local_names.py`. That file is under the ODbL.
- State and district borders and names: OpenStreetMap through Overture Maps (© OpenStreetMap contributors, ODbL), with the districts beyond the Line of Control from Survey of India data. Taluka borders and names: Local Government Directory / Survey of India data from [INDIAN-SHAPEFILES](https://github.com/datta07/INDIAN-SHAPEFILES) (MIT). They are packed in `assets/admin-india.pmtiles` by `tools/build_admin.sh`, and that file is under the ODbL. Talukas change often, so a few may be out of date.
- PMTiles reader: [pmtiles](https://github.com/protomaps/PMTiles) (BSD-3-Clause).
- The DIGIPIN grid follows the Department of Posts technical document. This is an unofficial site, not made by India Post.

## How codes are shown

Following India Post's DIGIPIN representation guidelines (github.com/INDIAPOST-gov/digipin): the DIGIPIN symbol comes first, then the code in 3-4-3 groups with spaces (39J 49LL 8T4), and never with hyphens. Copied codes, links and QR codes use the 10 characters with nothing in between (39J49LL8T4). The symbol is drawn as an inline SVG traced from the official DIGIPIN_Logo.png. Saved places and history keep their old internal keys, so nothing saved is lost.
