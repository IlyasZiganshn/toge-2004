#!/usr/bin/env python3
"""Independent source reconstruction, one-cycle topology, lake/terrain and artifact checks."""
import argparse, collections, hashlib, json, math, subprocess, sys, tempfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
W05=HERE.parents[1]/'haruna-world05'
CUT='2017-01-01T00:00:00Z'
def read(p):return json.loads(p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def ellipsoid_xy(node,origin):
    phi=math.radians(origin['lat']);a=6378137.;q=1-.0066943799901413165*math.sin(phi)**2
    return (round(a*math.cos(phi)/math.sqrt(q)*math.radians(node['lon']-origin['lon']),3),round(a*(1-.0066943799901413165)/q**1.5*math.radians(node['lat']-origin['lat']),3))
def xy(p):return p[0],p[2]
def length(p):return sum(math.dist(xy(a),xy(b)) for a,b in zip(p,p[1:]))
def in_poly(p,ring):
    x,y=p;inside=False
    for (x1,y1),(x2,y2) in zip(ring,ring[1:]+ring[:1]):
        if (y1>y)!=(y2>y) and x<x1+(y-y1)*(x2-x1)/(y2-y1):inside=not inside
    return inside
def to_segment(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1];k=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(p[0]-a[0]-k*dx,p[1]-a[1]-k*dy)
def test(old,src,lake,rerun):
    assert sha(old/'haruna-road.json')=='3afdcc8885d0663a67bf6a0e7eef2b1cf97633e8cc43f5ecaf084fbc68995580'
    assert sha(old/'terrain-grid.json')=='da98e0920555ee3df376eed17dac930a0d3c45573364763bf1a51c9198f53a31'
    pts0=read(old/'haruna-road.json');og=read(old/'terrain-grid.json')
    road=read(src/'haruna-road.json');terrain=read(src/'terrain-grid.json');osm=read(src/'osm-snapshot.json');dem=read(src/'cop-dem-crop.json')
    assert road['origin']==pts0['origin']==terrain['origin']==og['origin']
    assert road['edges'][:-1]==pts0['edges'] and road['nodes'][:-1]==pts0['nodes']
    e={v['id']:v for v in road['edges']};host=e['r28north']['points'];new=e['shore-circuit'];p=new['points'];m=road['world06'];origin=road['origin'];nodes={v['id']:v for v in road['nodes']}
    assert m['junctions']==[dict(node='shore-west',host='r28north',pointIndex=215)]
    assert nodes['shore-west']['osmNode']=='915604003' and nodes['r28east-limit']['osmNode']=='1058377948'
    assert p[0]==host[215]==[nodes['shore-west'][k] for k in ('east','height','north')]
    assert p[-1]==e['r28east']['points'][-1]
    # Retain both halves of the old host exactly once. Connectivity/rank uses *physical* lengths;
    # never count reversed lane render meshes as additional roads.
    g=collections.defaultdict(set);links=[]
    for edge in road['edges']:
        path=[(edge['from'],edge['to'],edge['points'])]
        if edge['id']=='r28north':path=[(edge['from'],'shore-west',host[:216]),('shore-west',edge['to'],host[215:])]
        for a,b,line in path:
            assert a!=b and b not in g[a] and edge['bidirectional'];g[a].add(b);g[b].add(a);links.append((a,b,length(line)))
    seen=set();q=[next(iter(g))]
    while q:
        a=q.pop()
        if a not in seen:seen.add(a);q.extend(g[a]-seen)
    assert seen==set(nodes) and len(links)==7 and len(links)-len(seen)+1==1
    keys=['shore-west','r28east-limit','lake-limit','shore-west']
    lap=sum(next(l for a,b,l in links if {x,y}=={a,b}) for x,y in zip(keys,keys[1:]))
    assert abs(lap-m['loopHorizontalM'])<.002 and m['loopHorizontalM']==6884.102
    assert abs(sum(l for a,b,l in links)-road['uniqueHorizontalM'])<.003 and road['uniqueHorizontalM']==12019.518
    assert round(length(p),3)==m['addedUniqueHorizontalM']==new['lengthM']==4850.156
    allsegs=[tuple(sorted((xy(a),xy(b)))) for edge in e.values() for a,b in zip(edge['points'],edge['points'][1:])]
    assert len(set(allsegs))==len(allsegs)
    old_xy={xy(t) for edge in pts0['edges'] for t in edge['points']}
    assert old_xy&set(map(xy,p))=={xy(p[0]),xy(p[-1])}
    assert len(p)==1037 and len(set(map(xy,p)))==len(p)
    # Reconstruct directed source spans directly from raw way node arrays. Confirm each
    # original vertex and all interpolation points independently against WGS84 projection.
    rows=m['sourceSpans'];records=osm['ways'];ids=[];spatial=[];version=[5,3,3,3,10,6];all_expected=[]
    assert [row['way'] for row in rows]==['77894385','263787566','263787567','197294652','77893070','214327022']
    assert set(records)==set(new['osmWays'])=={r['way'] for r in rows}
    for idx,row in enumerate(rows):
        w=records[row['way']];ns=w['nodes'];start,end=ns.index(row['startNode']),ns.index(row['endNode'])
        subset=ns[start:end+1] if end>start else ns[end:start+1][::-1]
        assert w['timestamp']<=CUT and w['version']==row['version']==version[idx]
        assert w['tags'].get('highway') in {'primary','tertiary','unclassified'}
        assert not ({'service','oneway','access','vehicle','motor_vehicle','motorcar'} & set(w['tags']))
        assert not any('conditional' in k for k in w['tags'])
        assert len(subset)==row['retainedVertexCount'] and (not ids or ids[-1]==subset[0])
        seg=[ellipsoid_xy(osm['nodes'][v],origin) for v in subset]
        s,t=row['startPointIndex'],row['endPointIndex'];actual=list(map(xy,p[s:t+1]))
        assert actual[0]==seg[0] and actual[-1]==seg[-1]
        ptr=0
        for a,b in zip(seg,seg[1:]):
            nxt=actual.index(b,ptr+1);count=nxt-ptr
            assert count>=1
            for k,pt in enumerate(actual[ptr:nxt+1]):
                pred=[a[j]+(b[j]-a[j])*k/count for j in (0,1)]
                assert math.dist(pt,pred)<.0015
            ptr=nxt
        assert ptr==len(actual)-1 and abs(length(p[s:t+1])-row['lengthM'])<.001
        ids+=subset if not ids else subset[1:]
    assert len(ids)==len(set(ids))==len(osm['nodes'])==m['sourceVertices']==122
    assert set(ids)==set(osm['nodes']) and osm['cutoffUTC']==CUT
    assert all(n['timestamp']<=CUT and n['version']>0 and not ({'barrier','access','motor_vehicle','motorcar','oneway'} & set(n.get('tags',{}))) for n in osm['nodes'].values())
    ds=[math.dist(xy(a),xy(b)) for a,b in zip(p,p[1:])];grade=[(q[1]-a[1])/s for a,q,s in zip(p,p[1:],ds)]
    assert all(0<s<=5.002 for s in ds) and max(map(abs,grade))<=new['designMaxGrade']==.10
    assert abs(round(sum(math.dist(a,b) for a,b in zip(p,p[1:])),3)-new['surfaceLengthM'])<.001
    for seq,plane in [(p,m['westPlane']),(p[::-1],m['eastPlane'])]:
        dist=0
        for i,(x,y,n) in enumerate(seq):
            if i:dist+=math.dist(xy(seq[i]),xy(seq[i-1]))
            if dist>plane['collarM']:break
            assert abs(y-(plane['height']+plane['dyPerEast']*(x-plane['east'])+plane['dyPerNorth']*(n-plane['north'])))<=.00051
    ls=read(lake);ring=ls['ring'];assert ls['origin']==origin
    assert not any(in_poly(xy(q),ring) for q in p)
    # Conservative clearance of every centerline segment: distance function is 1-Lipschitz.
    # Each point along a segment is at most half max sample gap from a checked endpoint.
    shore=min(to_segment(xy(q),a,b) for q in p for a,b in zip(ring,ring[1:]+ring[:1]))
    min_clear=shore-max(ds)/2
    assert min_clear>new['designWidthM']/2+.5
    assert (terrain['cols'],terrain['rows'],terrain['step'])==(161,187,25) and dem['sourcePixelWindow']==[3027,1854,166,157]
    assert dem['tileContentMD5']=='990c02e5fb403cfc6898f0fa936fbcdf' and len(dem['metres'])==dem['rows']*dem['cols']
    for o,p1 in [(og,terrain)]:
        for row in range(o['rows']):
            for c in range(o['cols']):
                j=row+(o['n0']-p1['n0'])//25;i=c+(o['x0']-p1['x0'])//25
                assert o['heights'][row*o['cols']+c]==p1['heights'][j*p1['cols']+i]
    for x,y,n in p:
        assert all(map(math.isfinite,(x,y,n))) and min(x-terrain['x0'],n-terrain['n0'],terrain['x0']+25*(terrain['cols']-1)-x,terrain['n0']+25*(terrain['rows']-1)-n)>=150
    if rerun:
        with tempfile.TemporaryDirectory() as out:
            subprocess.run([sys.executable,'-B',str(HERE/'derive.py'),'--base',str(old),'--sources',str(src),'--out',out],check=True,stdout=subprocess.DEVNULL)
            for fname in ('haruna-road.json','terrain-grid.json'):
                assert (src/fname).read_bytes()==(Path(out)/fname).read_bytes()
    return dict(passGeodata=True,asOf=CUT,oldEdgeCount=5,oldSamplesUnchanged=sum(len(e['points']) for e in pts0['edges']),oldTerrainValuesUnchanged=og['rows']*og['cols'],
        historicalWays=len(rows),uniqueSourceNodes=len(ids),newSamples=len(p),horizontalAddedM=new['lengthM'],horizontalUniqueM=road['uniqueHorizontalM'],horizontalLapM=m['loopHorizontalM'],
        graphNodeCount=len(g),logicalLinkCount=len(links),cycleRank=1,minimumShoreCenterlineSeparationLowerBoundM=round(min_clear,3),maxAbsGrade=round(max(map(abs,grade)),5),
        exactRebuild=rerun,terrainDimensions=[terrain['cols'],terrain['rows']],roadSHA256=sha(src/'haruna-road.json'),terrainSHA256=sha(src/'terrain-grid.json'))
if __name__=='__main__':
    arg=argparse.ArgumentParser(description=__doc__);arg.add_argument('--base',type=Path,default=W05/'geodata');arg.add_argument('--sources',type=Path,default=HERE);arg.add_argument('--lake',type=Path,default=W05/'lake/haruna-lake.json');arg.add_argument('--no-rebuild',action='store_true');args=arg.parse_args()
    print(json.dumps(test(args.base,args.sources,args.lake,not args.no_rebuild),separators=(',',':')))
