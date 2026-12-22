"""Builds assets/local-names.json: which language each part of India uses on the map, and town names in those languages.
usage: python3 tools/build_local_names.py WORKDIR      (needs pyarrow and shapely)
WORKDIR must hold
  states.geojson  https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/INDIA/INDIA_STATES.geojson
  div.parquet     the theme=divisions/type=division file of an Overture Maps release (OpenStreetMap data, about 600 MB)
Result: {areas:[[west,south,[[language,MultiPolygon coordinates],...]],...] in cells of CELL degrees (the map checks a cell first, then only what is in it,
because checking whole states for every name is slow), towns:{language:{English:local}}, villages:{...}}
OpenFreeMap's tiles carry hi, ta, te, kn, ml, bn, pa and ur names themselves, so villages are kept only for the other languages."""
import collections,json,re,sys
import pyarrow.compute as pc,pyarrow.parquet as pq,shapely
from shapely.geometry import shape,mapping,box
W=sys.argv[1]
STATES={'hi':'UTTAR PRADESH|BIHAR|JHARKHAND|CHHATTISGARH|MADHYA PRADESH|RAJASTHAN|HARYANA|DELHI|HIMACHAL PRADESH|UTTARAKHAND|CHANDIGARH',
  'ta':'TAMIL NADU','te':'ANDHRA PRADESH|TELANGANA','kn':'KARNATAKA','ml':'KERALA|LAKSHADWEEP','bn':'WEST BENGAL|TRIPURA','pa':'PUNJAB','ur':'JAMMU & KASHMIR',
  'mr':'MAHARASHTRA|GOA','gu':'GUJARAT|DAMAN & DIU|DADRA & NAGAR HAVELI','or':'ODISHA','as':'ASSAM','ne':'SIKKIM','bo':'LADAKH'}
IN_TILES={'hi','ta','te','kn','ml','bn','pa','ur'}
SCRIPT={'hi':'ऀ-ॿ','mr':'ऀ-ॿ','ne':'ऀ-ॿ','bn':'ঀ-৿','as':'ঀ-৿','pa':'਀-੿','gu':'઀-૿','or':'଀-୿','ta':'஀-௿','te':'ఀ-౿','kn':'ಀ-೿','ml':'ഀ-ൿ','ur':'؀-ۿ','bo':'ༀ-࿿'}
geo={f['properties']['STNAME'] if 'STNAME' in f['properties'] else list(f['properties'].values())[0]:shape(f['geometry']).buffer(0) for f in json.load(open(f'{W}/states.geojson'))['features']}
area={l:shapely.union_all([geo[s] for s in v.split('|')]) for l,v in STATES.items()}
# Puducherry is in four pieces, each inside another state
for b,l in((box(75,11,76,12),'ml'),(box(82,16,83,17),'te'),(box(79,10,81,13),'ta')): area[l]=area[l].union(geo['PUDUCHERRY'].intersection(b))
out={}
for l,g in area.items():
    g=g.buffer(.012).simplify(.012)      # about 1 km: takes in harbours and river banks
    out[l]=shapely.multipolygons([shapely.Polygon(p.exterior) for p in shapely.get_parts(g) if p.area>.003 or l=='ml'])
def clean(s,l):
    s=re.split(r'[/;,(]',s or '')[0].strip()
    return s if s and re.fullmatch(f'[{SCRIPT[l]}\u200c\u200d .\\-]+',s) else None
f=pq.ParquetFile(f'{W}/div.parquet');names={k:collections.defaultdict(dict) for k in('towns','villages')};clash=set();n=collections.Counter()
for i in range(f.metadata.num_row_groups):
    rg=f.metadata.row_group(i)
    st=next(rg.column(c).statistics for c in range(rg.num_columns) if rg.column(c).path_in_schema=='country')
    if st and st.has_min_max and not st.min<='IN'<=st.max: continue
    t=f.read_row_group(i,columns=['country','subtype','class','names','bbox'])
    for x in t.filter(pc.equal(t['country'],'IN')).to_pylist():
        kind='towns' if x['class'] in('city','town') or x['subtype']=='region' else 'villages' if x['class']=='village' else None
        if not kind: continue
        p=shapely.Point(x['bbox']['xmin'],x['bbox']['ymin']);l=next((l for l,g in out.items() if g.contains(p)),None)
        if not l: continue
        n[kind,l]+=1
        if kind=='villages' and l in IN_TILES: continue
        common=dict(x['names']['common'] or [])
        # an official name with no language given is the one on the signs (Guwahati has its Assamese name there)
        v=clean(common.get(l),l) or next((c for r in x['names']['rules'] or [] if r['variant']=='official' and not r['language'] and (c:=clean(r['value'],l))),None)
        if not v: continue
        for en in {common.get('en'),x['names']['primary']}:
            if not en or not re.search('[A-Za-z]',en): continue
            d=names[kind][l]
            if d.setdefault(en,v)!=v: clash.add((kind,l,en))
for k,l,en in clash: names[k][l].pop(en,None)
CELL=4;cells=[]
for x in range(68,98,CELL):
    for y in range(4,40,CELL):
        b=box(x,y,x+CELL,y+CELL);parts=[]
        for l,g in sorted(out.items(),key=lambda t:shapely.get_num_coordinates(t[1])):
            ps=[p for p in shapely.get_parts(g.intersection(b)) if p.geom_type=='Polygon' and p.area>1e-6]
            if ps: parts.append([l,shapely.multipolygons(ps)])
        if parts: cells.append([x,y,parts])
R=lambda c:[R(x) for x in c] if isinstance(c[0],(list,tuple)) else [round(c[0],3),round(c[1],3)]
json.dump({'cell':CELL,'areas':[[x,y,[[l,R(mapping(g)['coordinates'])] for l,g in ps]] for x,y,ps in cells],**{k:{l:dict(sorted(d.items())) for l,d in v.items()} for k,v in names.items()}},
  open('assets/local-names.json','w'),ensure_ascii=False,separators=(',',':'))
for l,g in out.items(): print(l,'points',shapely.get_num_coordinates(g),*(f"{k} {len(names[k][l])}/{n[k,l]}" for k in names))
print('clashes',len(clash),'cells',len(cells),'most points in a cell',max(sum(shapely.get_num_coordinates(g) for _,g in c[2]) for c in cells))
