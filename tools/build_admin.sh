#!/usr/bin/env bash
# Builds assets/admin-india.pmtiles: state, district and taluka lines and names.
# Needs: node (npx mapshaper), python3 with duckdb and shapely, tippecanoe. Downloads about 5 GB from Overture Maps.
# usage: tools/build_admin.sh WORKDIR [OVERTURE_RELEASE]
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1"; cd "$1"; REL=${2:-2026-12-16.0}
S3=https://overturemaps-us-west-2.s3.amazonaws.com; MS="npx -y mapshaper@0.8.25"

# districts: OpenStreetMap, through Overture Maps
mkdir -p pq
curl -s "$S3/?list-type=2&prefix=release/$REL/theme=divisions/type=division_area/" | grep -oE '<Key>[^<]*' | sed 's/<Key>//' |
  while read -r k; do [ -s "pq/$(basename "$k")" ] || curl -fsS -o "pq/$(basename "$k")" "$S3/${k//=/%3D}"; done
python3 "$HERE/build_admin.py" districts

# talukas, and the districts beyond the Line of Control: Local Government Directory / Survey of India data
[ -d shapes ] || git clone -q --depth 1 --filter=blob:none --no-checkout https://github.com/datta07/INDIAN-SHAPEFILES shapes
git -C shapes show HEAD:INDIA/INDIAN_SUB_DISTRICTS.geojson > sub.geojson
git -C shapes show HEAD:INDIA/INDIA_DISTRICTS.geojson > dist.geojson

# simplify to 40 m, keeping shared borders shared, and pull out the border lines
SIMP="-simplify dp interval=40 keep-shapes"
$MS od.geojson snap $SIMP -clean -o od_s.json format=topojson force
$MS dist.geojson snap -filter 'statecode!="0"' -each 'n=district,s=state' -filter-fields n,s $SIMP -clean gap-fill-area=400km2 -o sd_s.json format=topojson force
$MS sub.geojson snap -each 'n=sdtname,d=dtname,s=stname' -filter-fields n,d,s $SIMP -clean -o su_s.json format=topojson force
for k in od sd; do
  $MS ${k}_s.json -innerlines + where='A.s!=B.s' name=st -o ${k}_st.geojson target=st force
  $MS ${k}_s.json -innerlines where='A.s==B.s' -o ${k}_di.geojson force
done
$MS sd_s.json -innerlines where='A.s==B.s && /MIRPUR|MUZ/i.test(A.n+"|"+B.n)' -o sd_loc.geojson force
$MS su_s.json -innerlines -o su_l.geojson force
for k in od sd su; do $MS ${k}_s.json -o ${k}_p.geojson format=geojson force; done

python3 "$HERE/build_admin.py" merge
tippecanoe -q -f -o "$HERE/../assets/admin-india.pmtiles" -Z3 -z10 -r1 --no-tile-size-limit --no-feature-limit -S4 --simplify-only-low-zooms -b2 -n "India districts and talukas" all.geojson
