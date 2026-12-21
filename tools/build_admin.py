"""Steps of tools/build_admin.sh, run in its work folder.
districts: India's districts from the Overture Maps files in pq/ to od.geojson
merge: joins the border lines and names into all.geojson, ready for tippecanoe"""
import json,re,sys

def districts():
    import duckdb
    from shapely import from_wkb,to_geojson
    q=duckdb.connect().execute("""select names.primary,names.common,region,geometry from read_parquet('pq/*.parquet')
      where country='IN' and subtype='county' and class='land'""")
    F=[]
    for name,common,region,geom in q.fetchall():
        # Overture gives no state for the districts of Arunachal Pradesh that another country claims
        F.append({'type':'Feature','properties':{'n':(common or {}).get('en') or name,'s':region or 'IN-AR'},'geometry':json.loads(to_geojson(from_wkb(bytes(geom))))})
    json.dump({'type':'FeatureCollection','features':F},open('od.geojson','w'),ensure_ascii=False);print(len(F),'districts')

def merge():
    import shapely
    from shapely.geometry import shape,mapping,box
    from shapely.ops import polylabel
    def L(f):
        d=json.load(open(f));I=d['features'] if 'features' in d else [{'geometry':g,'properties':{}} for g in d['geometries']]
        return [(shape(x['geometry']),x['properties']) for x in I if x['geometry']]
    def lines(f): return shapely.union_all(shapely.get_parts([g for g,_ in L(f)]))
    od=L('od_p.geojson')
    JK=box(72,32,82,38)
    land=shapely.union_all([g.simplify(.002).buffer(.02) for g,_ in od if g.intersects(JK)])
    def one(f): return shapely.line_merge(lines(f))
    ost,odi,sst,sdi,su=map(one,('od_st.geojson','od_di.geojson','sd_st.geojson','sd_di.geojson','su_l.geojson'))
    x=lambda g:shapely.union_all([p.difference(land) for p in shapely.get_parts(g) if p.within(JK)])
    st=shapely.union_all([ost,x(sst)]);di=shapely.union_all([odi,x(sdi),lines('sd_loc.geojson')])
    def chunks(g,n=12):
        for p in shapely.get_parts(g):
            c=list(p.simplify(.0002).coords)
            for i in range(0,len(c)-1,n): yield shapely.LineString(c[i:i+n+1])
    bufs=shapely.buffer(list(chunks(st))+list(chunks(di)),.012,quad_segs=2)
    tree=shapely.STRtree(bufs);ta=[]
    for p in chunks(su,40):
        h=tree.query(p,'intersects');q=p.difference(shapely.union_all(bufs[h])) if len(h) else p
        ta+=[x for x in shapely.get_parts(q) if x.geom_type=='LineString' and x.length>0]
    ta=shapely.line_merge(shapely.multilinestrings(ta))
    ta=shapely.multilinestrings([x for x in shapely.get_parts(ta) if x.length>.015])
    F=[]
    for l,g in((4,st),(5,di),(6,ta)):
        g=shapely.line_merge(g) if g.geom_type!='LineString' else g
        ps=list(shapely.get_parts(g));print(l,len(ps),round(sum(p.length for p in ps)))
        F+=[{'type':'Feature','properties':{'l':l},'geometry':mapping(p),'tippecanoe':{'layer':'lines','minzoom':{4:0,5:3,6:6}[l]}} for p in ps]
    def nm(s):
        s=re.sub(r'\s+',' ',s).strip()
        s=s.replace('>','A').replace('|','I').replace('@','U')
        s=re.sub(r'(?i)#',lambda m:'U' if s.isupper() else 'u',s)
        s=re.sub(r'(?i)\s*\((pt|p|part)\.?\)|\*$','',s)
        s=re.sub(r'(?i) (district|circle)$','',s)
        s=re.sub(r'\(\s+','(',s);s=re.sub(r'\s+\)',')',s);s=re.sub(r'(\S)\(',r'\1 (',s)
        if s.isupper() and len(s)>3: s=re.sub(r"[A-Z][A-Z']*",lambda m:m[0] if '.' in s and len(m[0])==1 else m[0].capitalize(),s)
        return re.sub(r'\bAnd\b','and',s).strip()
    def big(g):
        ps=[p for p in shapely.get_parts(g) if p.geom_type=='Polygon'];return max(ps,key=lambda p:p.area)
    n=0;bad=[]
    P=[(5,od),(5,[(g,p) for g,p in L('sd_p.geojson') if g.within(JK) and not land.contains(g.representative_point())]),(6,L('su_p.geojson'))]
    print([nm(p['n'] or '') for g,p in P[1][1]])
    for l,src in P:
        by={}
        for g,p in src:
            name=nm(p['n'] or '')
            if not name: continue
            if re.search(r'[^A-Za-zÀ-ž0-9 .\-()&/\',]',name): bad.append(name)
            k=(name,p.get('d'),p['s'])            # split parts of one taluka get one name
            if k not in by or g.area>by[k].area: by[k]=g
        for (name,_,_),g in by.items():
            b=big(g.buffer(0) if not g.is_valid else g)
            try:c=polylabel(b,.01)
            except Exception:c=b.representative_point()
            F.append({'type':'Feature','properties':{'l':l,'n':name,'a':round(g.area*1000)},'geometry':{'type':'Point','coordinates':[round(c.x,4),round(c.y,4)]},'tippecanoe':{'layer':'names','minzoom':3 if l==5 else 6}});n+=1
    print(n,bad[:40]);json.dump({'type':'FeatureCollection','features':F},open('all.geojson','w'),ensure_ascii=False)

{'districts':districts,'merge':merge}[sys.argv[1]]()
