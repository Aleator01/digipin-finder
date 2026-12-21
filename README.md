# DIGIPIN finder

Click anywhere in India and watch it find the 10-character [DIGIPIN](https://www.indiapost.gov.in/) for that spot.

- **Levels 1 to 7:** the 4×4 grid lights up like a slot machine, following the DIGIPIN spiral label order, then zooms into the chosen cell.
- **Levels 8 to 10:** a "switch" style camera: one sharp cut per level, overshot and blown out, settling into focus, with a warm tint.

## Two versions

| Folder | Map | How to open |
|---|---|---|
| `index.html` (+ `css/`, `js/`) | Real map: Map view from OpenFreeMap or VersaTiles (chosen in the sidebar; VersaTiles is also the automatic backup) and Esri satellite (with OpenFreeMap only), via MapLibre GL | Open `index.html` in Chrome or Edge (keep the `css`, `js` and `assets` folders beside it), or host the folder (for example on GitHub Pages) |
| `offline/` | Built-in outline map (Natural Earth) with no outside tiles | Open `offline/index.html` through any web server (it loads `geo.json` beside it) |

## Code layout

The real-map page is split into small files: `css/style.css` for styles and `js/` for the code, grouped by feature (grid, map, globe, animation, sound, panel, share, search). [CLAUDE.md](CLAUDE.md) maps which file holds what.

## Features

- Click the map, type a latitude/longitude, enter a full or partial DIGIPIN, or use your current location (real-map version).
- Zoom buttons, Streets / Satellite switch, Fast mode, sound toggle, replay.
- Share with privacy: exact spot (≈3.8 m box), hide the last character (≈15 m box) or hide the last two (≈60 m box). Share, Copy code or Copy message.
- `#39J49LL8T4` at the end of the page address opens straight to that code (when hosted).

The grid follows the DIGIPIN technical document from the Department of Posts: bounding box 2.5–38.5°N, 63.5–99.5°E, 4×4 grid per level, symbols `F C 9 8 / J 3 2 7 / K 4 5 6 / L M P T`. Example check: Dak Bhawan (28.622788, 77.213033) → `39J49LL8T4` (shown as 39J 49LL 8T4).

`tools/prep_geo.py` builds `offline/geo.json` from Natural Earth (public domain).

## History note

Each commit is one iteration of the design, in order. Every version of the real-map `index.html` matches the original file from that round byte for byte. Versions 2 to 5 and 7 were first rebuilt by undoing later changes, then checked against the saved originals, and were identical. For `offline/index.html`, versions 1, 5 and 8 are the saved originals. Versions 2 to 4 and 7 were rebuilt the same way, and no originals of them were kept to check against.

## Third-party code and data

- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT licence, inlined in both pages with its copyright line.
- Map library: MapLibre GL JS (BSD-3-Clause). Maps: OpenFreeMap, VersaTiles, OpenStreetMap (© OpenStreetMap contributors, ODbL), Esri World Imagery.
- Borders and the offline outline map: Natural Earth (public domain).
- The DIGIPIN grid follows the Department of Posts technical document. This is an unofficial site, not made by India Post.

## How codes are shown

Following India Post's DIGIPIN representation guidelines (github.com/INDIAPOST-gov/digipin): the DIGIPIN symbol comes first, then the code in 3-4-3 groups with spaces (39J 49LL 8T4), and never with hyphens. Copied codes, links and QR codes use the 10 characters with nothing in between (39J49LL8T4). The symbol is drawn as an inline SVG traced from the official DIGIPIN_Logo.png. Saved places and history keep their old internal keys, so nothing saved is lost.
