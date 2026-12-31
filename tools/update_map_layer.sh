#!/usr/bin/env bash
# Copies the shared map code and data from a checkout of the india-map-layer repository into this site.
# usage: tools/update_map_layer.sh PATH_TO_INDIA_MAP_LAYER      then raise ?v= in index.html
set -euo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); SRC=$(cd "$1" && pwd)
[ -z "$(git -C "$SRC" status --porcelain)" ] || { echo "$SRC has changes that are not committed" >&2; exit 1; }
cp "$SRC"/india-map-layer.js "$SRC"/globe-poles.js "$SRC"/vendor/pmtiles.js "$HERE/js/vendor/"
cp "$SRC"/data/admin-india.pmtiles "$SRC"/data/borders-india-view.geojson "$SRC"/data/local-names.json "$HERE/assets/"
git -C "$SRC" log -1 --format='india-map-layer at commit %H (%cs)' > "$HERE/js/vendor/india-map-layer.version.txt"
cat "$HERE/js/vendor/india-map-layer.version.txt"
