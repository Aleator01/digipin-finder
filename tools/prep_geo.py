import json,sys
from shapely.geometry import shape, box, mapping
d=sys.argv[1]
B=box(63.5,2.5,99.5,38.5)
def rings(g,tol,dp):
    g=g.intersection(B).simplify(tol,preserve_topology=True)
    out=[]
    polys=[g] if g.geom_type=='Polygon' else list(getattr(g,'geoms',[]))
    for p in polys:
        if p.geom_type!='Polygon' or p.area<tol*tol*4: continue
        out.append([v for xy in p.exterior.coords for v in (round(xy[0],dp),round(xy[1],dp))])
    return out
C=json.load(open(d+'/ne50.geojson'))
countries=[];india=[]
for f in C['features']:
    g=shape(f['geometry'])
    if not g.intersects(B): continue
    r=rings(g,0.02,2)
    if f['properties']['ADMIN']=='India': india=r
    else: countries+=r
S=json.load(open(d+'/st.geojson'))
states=[]
for f in S['features']:
    if f['properties'].get('admin')!='India': continue
    states+=rings(shape(f['geometry']),0.01,3)
P=json.load(open(d+'/pp.geojson'))
cities=[]
for f in P['features']:
    p=f['properties'];x,y=f['geometry']['coordinates']
    if not(63.5<x<99.5 and 2.5<y<38.5): continue
    pop=p.get('pop_max') or 0
    if pop<150000 and not (p.get('adm0name')=='India' and pop>=40000): continue
    cities.append([p['name'],round(x,4),round(y,4),int(pop)])
cities.sort(key=lambda c:-c[3])
json.dump({'c':countries,'i':india,'s':states,'p':cities},open('/tmp/build/geo.json','w'),separators=(',',':'))
print(len(countries),len(india),len(states),len(cities))
