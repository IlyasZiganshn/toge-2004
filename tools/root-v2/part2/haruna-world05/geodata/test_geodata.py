#!/usr/bin/env python3
"""Independent offline checks, incl immutable World04 inputs and byte reproducibility."""
import argparse, collections, hashlib, json, math, subprocess, sys, tempfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
OLD=HERE.parents[1]/'haruna-world04'/'geodata'
CUT='2017-01-01T00:00:00Z'
def load(folder,name):return json.loads((folder/name).read_bytes())
def digest(b):return hashlib.sha256(b).hexdigest()
def horiz(p,q):return math.hypot(q[0]-p[0],q[2]-p[2])
def hav(a,b):
    x,y=map(math.radians,(a['lat'],a['lon']));u,v=map(math.radians,(b['lat'],b['lon']))
    return 2*6371008.8*math.asin(math.sqrt(math.sin((u-x)/2)**2+math.cos(x)*math.cos(u)*math.sin((v-y)/2)**2))
def test(base,src):
    old=load(base,'haruna-road.json');og=load(base,'terrain-grid.json');graph=load(src,'haruna-road.json');grid=load(src,'terrain-grid.json');osm=load(src,'osm-snapshot.json');dem=load(src,'cop-dem-crop.json')
    assert graph['origin']==old['origin']==og['origin']==grid['origin']
    assert graph['coordinateOrder']=='east_m,relative_height_m,north_m' and graph['worldZ']=='minus north_m'
    assert graph['nodes'][:4]==old['nodes'] and graph['edges'][:3]==old['edges'] and len(graph['nodes'])==6
    # Full input source comparison, not only the final intersection sample.
    assert [len(e['points']) for e in graph['edges'][:3]]==[251,835,49]
    assert graph['extension']==old['extension']
    edges={e['id']:e for e in graph['edges']};nodes={n['id']:n for n in graph['nodes']};arms={'r28east':('77893072',13,True,1036.163),'r28north':('215105525',4,False,1086.125)}
    assert set(edges)=={'inbound','lake','shrine',*arms};assert set(osm['ways'])=={'215105525','77893072'} and len(osm['nodes'])==56
    assert graph['uniqueHorizontalM']==7169.362 and old['uniqueHorizontalM']==5047.074 and graph['r28Extension']['addedUniqueHorizontalM']==2122.288
    assert set(osm['nodes'])=={n for w in osm['ways'].values() for n in w['nodes']}
    assert osm['cutoffUTC']==CUT and all(n['timestamp']<=CUT and n['version']>=1 for n in osm['nodes'].values())
    assert {i for w in osm['ways'].values() for i in w['nodes'] if all(i in z['nodes'] for z in osm['ways'].values())}=={'915594904'}
    oldinput={w for e in old['edges'] for w in e['osmWays']};assert not(oldinput&osm['ways'].keys())
    plan=graph['r28Extension']['junctionPlane'];assert plan['collarM']==40 and plan['maxOldFitErrorM']<.17
    getpoint=lambda n:[n['east'],n['height'],n['north']]
    deg=collections.Counter();adj={n:set() for n in nodes};segments=set()
    for e in graph['edges']:
        f,t=e['from'],e['to'];assert e['bidirectional'] and e['points'][0]==getpoint(nodes[f]) and e['points'][-1]==getpoint(nodes[t])
        deg.update((f,t));adj[f].add(t);adj[t].add(f)
        for a,b in zip(e['points'],e['points'][1:]):
            k=tuple(sorted(((a[0],a[2]),(b[0],b[2]))));assert k not in segments;segments.add(k)
    seen=set();todo=['junction']
    while todo:
        here=todo.pop()
        if here not in seen:seen.add(here);todo+=list(adj[here]-seen)
    assert seen==set(nodes) and sorted(deg.values())==[1,1,1,1,3,3] and deg['lake-limit']==3 and set(adj['lake-limit'])=={'junction','r28east-limit','r28north-limit'}
    orig=graph['origin'];lat=math.radians(orig['lat']);e2=.0066943799901413165;q=1-e2*math.sin(lat)**2
    mx=math.pi/180*6378137*math.cos(lat)/math.sqrt(q);my=math.pi/180*6378137*(1-e2)/q**1.5
    for aid,(wid,version,reverse,expected) in arms.items():
        arm=edges[aid];w=osm['ways'][wid];ids=w['nodes'][::-1] if reverse else w['nodes']
        assert w['timestamp']<=CUT<w['nextEdit'] and w['version']==version and w['tags']['highway']=='primary' and w['tags']['lanes']=='2' and '28' in w['tags']['ref'].split(';')
        assert arm['osmWays']==[wid] and arm['from']=='lake-limit' and ids[0]=='915594904' and ids[-1]==nodes[arm['to']]['osmNode']
        pts=arm['points'];ordered={ (p[0],p[2]):i for i,p in enumerate(pts)};assert len(ordered)==len(pts)
        sourceidx=[]
        for nid in ids:
            n=osm['nodes'][nid];sourceidx.append(ordered[round((n['lon']-orig['lon'])*mx,3),round((n['lat']-orig['lat'])*my,3)])
        assert sourceidx==sorted(sourceidx) and sourceidx[0]==0 and sourceidx[-1]==len(pts)-1
        # Every output vertex (not just endpoints) must lie on the source segment.
        for j,k in zip(sourceidx,sourceidx[1:]):
            a,b=pts[j],pts[k];den=horiz(a,b)
            for p in pts[j+1:k]:
                perp=abs((b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]))/den
                assert perp<.0017
        ds=[horiz(a,b) for a,b in zip(pts,pts[1:])];slopes=[(b[1]-a[1])/d for a,b,d in zip(pts,pts[1:],ds)];full=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]))
        sph=sum(hav(osm['nodes'][a],osm['nodes'][b]) for a,b in zip(ids,ids[1:]))
        assert min(ds)>0 and max(ds)<=5.002 and abs(sum(ds)-expected)<=.00051 and arm['lengthM']==expected
        assert abs(sph-expected)/expected<.004 and abs(full-arm['surfaceLengthM'])<.00051
        assert max(map(abs,slopes))<.1003 and all(abs(b-a)<.0015*ds[i]+.00055 for i,(a,b) in enumerate(zip(slopes,slopes[1:]),start=1))
        s=0.
        for p,step in zip(pts,[0.]+ds):
            s+=step
            if s<=plan['collarM']:assert abs(p[1]-(plan['height']+(p[0]-plan['east'])*plan['dyPerEast']+(p[2]-plan['north'])*plan['dyPerNorth']))<=.00051
    cols,rows,step=grid['cols'],grid['rows'],grid['step'];assert (cols,rows,step)==(129,186,25) and len(grid['heights'])==cols*rows
    assert dem['tileContentMD5']=='990c02e5fb403cfc6898f0fa936fbcdf' and dem['sourcePixelWindow']==[3027,1855,134,156]
    assert len(dem['metres'])==dem['cols']*dem['rows'] and min(dem['metres'])>0
    # Check every old height and all road margins, including road far endpoints.
    for row in range(og['rows']):
        for col in range(og['cols']):
            c=col+(og['x0']-grid['x0'])//step;r=row+(og['n0']-grid['n0'])//step
            assert grid['heights'][r*cols+c]==og['heights'][row*og['cols']+col]
    # Entire historical lake bbox plus 150 m land apron fits the raw DSM viewport.
    assert grid['x0']<=1119.354-150 and grid['n0']<=1673.766-150 and grid['x0']+(cols-1)*step>=2292.397+150 and grid['n0']+(rows-1)*step>=3251.079+150
    for e in edges.values():
        for x,y,n in e['points']:
            assert all(math.isfinite(v) for v in (x,y,n)) and min(x-grid['x0'],n-grid['n0'],grid['x0']+step*(cols-1)-x,grid['n0']+step*(rows-1)-n)>=150.
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable,'-B',str(HERE/'derive.py'),'--out',tmp,'--base',str(base),'--sources',str(src)],check=True,stdout=subprocess.DEVNULL)
        for f in ('haruna-road.json','terrain-grid.json'):assert (src/f).read_bytes()==(Path(tmp)/f).read_bytes(),f
    print(json.dumps(dict(passGeodata=True,oldSamplesUnchanged=sum(len(e['points']) for e in old['edges']),oldTerrainValuesUnchanged=og['rows']*og['cols'],newHistoricalWays=len(osm['ways']),newHistoricalNodes=len(osm['nodes']),addedUniqueM=2122.288,totalUniqueM=7169.362,grid=[cols,rows],exactRebuild=True,roadSHA256=digest((src/'haruna-road.json').read_bytes()))))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--base',type=Path,default=OLD);p.add_argument('--sources',type=Path,default=HERE);a=p.parse_args();test(a.base,a.sources)
