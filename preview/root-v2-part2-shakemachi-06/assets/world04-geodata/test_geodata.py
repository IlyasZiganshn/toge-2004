#!/usr/bin/env python3
"""World04 geometry acceptance. Offline, stdlib. --base points at prior immutable road+grid."""
import argparse, json, math, subprocess, sys, tempfile
from pathlib import Path
import derive
from fetch_sources import EXT, CUT
B=Path(__file__).resolve().parent
def load(name,base):return json.loads((base/name).read_bytes())
def dist(a,b):return math.hypot(b[0]-a[0],b[2]-a[2])
def hav(a,b):
    la,lo=map(math.radians,(a['lat'],a['lon']));lb,lp=map(math.radians,(b['lat'],b['lon']))
    return 2*6371008.8*math.asin(math.sqrt(math.sin((lb-la)/2)**2+math.cos(la)*math.cos(lb)*math.sin((lp-lo)/2)**2))
def test(base,assets):
    old=load('haruna-road.json',base);road=load('haruna-road.json',assets); src=load('osm-snapshot.json',assets);grid=load('terrain-grid.json',assets);og=load('terrain-grid.json',base);dem=load('cop-dem-crop.json',assets)
    oldedges={e['id']:e for e in old['edges']};edges={e['id']:e for e in road['edges']};target=edges['lake']['points'];oldp=oldedges['lake']['points'];n=len(oldp)
    assert edges.keys()==oldedges.keys() and road['origin']==old['origin']
    assert oldedges['inbound']==edges['inbound'] and oldedges['shrine']==edges['shrine']
    assert oldp==target[:n] and target[-1]!=oldp[-1]
    assert [q for q in old['nodes'] if q['id']!='lake-limit']==[q for q in road['nodes'] if q['id']!='lake-limit']
    assert road['extension']['oldLakeSampleCount']==n
    assert src['cutoffUTC']==CUT and all(a['timestamp']<=CUT for b in ('nodes','ways') for a in src[b].values())
    assert len(src['ways'])==11 and len(src['nodes'])==258 and len(EXT)==6
    assert road['extension']['addedUniqueHorizontalM']==3091.281 and road['uniqueHorizontalM']==5047.074
    evidence=load('junction-evidence.json',assets);assert evidence['junctionNode']=='915594904'
    assert evidence['evidenceOnly'] and len(evidence['connectedWaysNotInDriveableGraph'])==2
    for item in evidence['connectedWaysNotInDriveableGraph']:
        assert item['way'] not in src['ways'] and '28' in item['roadRef'] and item['timestamp']<=CUT<item['nextEdit']
        assert int(evidence['junctionNode']) in (item['firstNode'],item['lastNode'])
    seq=['922090554'];checked=0
    for wid,span in zip(EXT,road['extension']['newWaySpans'],strict=True):
        w=src['ways'][wid];p=w['nodes'][::-1];assert p[0]==seq[-1] and span['way']==wid and span['sourceFirst']==p[0] and span['sourceLast']==p[-1]
        assert span['taggedBridge']==(w['tags'].get('bridge')=='yes') and w['tags']['ref']=='33'
        seq+=p[1:]
        measured=sum(hav(src['nodes'][a],src['nodes'][b]) for a,b in zip(p,p[1:]))
        assert abs(measured-span['lengthM'])<.004*measured
        checked+=1
    assert len(set(seq))==len(seq) and seq[-1]==road['extension']['toOsmNode']
    assert edges['lake']['osmWays']==oldedges['lake']['osmWays']+EXT
    mx,my=derive.scale(road['origin']['lat'])
    pts={(p[0],p[2]) for p in target[n-1:]}; assert len(pts)==len(target)-n+1
    for nid in seq:
        v=src['nodes'][nid];assert (round((v['lon']-road['origin']['lon'])*mx,3),round((v['lat']-road['origin']['lat'])*my,3)) in pts
    ds=[dist(a,b) for a,b in zip(target,target[1:])];gs=[(b[1]-a[1])/di for a,b,di in zip(target,target[1:],ds)]
    assert min(ds)>0 and max(ds)<5.002 and max(abs(v) for v in gs[n-1:])<=.1503
    assert abs(gs[n-1]-gs[n-2])<.0004
    assert all(abs(gs[k]-gs[k-1])<=.002*ds[k]+.0015 for k in range(n,len(ds)))
    assert abs(sum(ds[n-1:])-road['extension']['addedUniqueHorizontalM'])<=.00051
    assert abs(sum(ds)-edges['lake']['lengthM'])<.00051 and abs(sum(e['lengthM'] for e in edges.values())-road['uniqueHorizontalM'])<=.00051
    assert abs(old['uniqueHorizontalM']+sum(ds[n-1:])-road['uniqueHorizontalM'])<=.0011
    assert grid['step']==og['step']==25 and grid['origin']==og['origin'] and len(grid['heights'])==grid['cols']*grid['rows']
    x0,n0,step,cols,rows=(grid[k] for k in ('x0','n0','step','cols','rows'))
    for j in range(og['rows']):
        for i in range(og['cols']):
            c=i+(og['x0']-x0)//step;r=j+(og['n0']-n0)//step
            assert 0<=c<cols and 0<=r<rows and grid['heights'][r*cols+c]==og['heights'][j*og['cols']+i]
    for e in edges.values():
        for x,y,z in e['points']:
            assert x-x0>=150-1e-6 and z-n0>=150-1e-6 and x0+(cols-1)*step-x>=150-1e-6 and n0+(rows-1)*step-z>=150-1e-6
    assert all(map(math.isfinite,grid['heights'])) and dem['tileContentMD5']==derive.TILE_MD5
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable,'-B',str(B/'derive.py'),'--sources',str(assets),'--out',tmp,'--base',str(base)],check=True,stdout=subprocess.DEVNULL)
        for name in ('haruna-road.json','terrain-grid.json'):
            assert (assets/name).read_bytes()==(Path(tmp)/name).read_bytes()
    print(json.dumps({'pass':True,'verifiedExtensionWays':checked,'sourceNodes':len(src['nodes']),'preservedOldLakeSamples':n,'addedM':road['extension']['addedUniqueHorizontalM'],'totalM':road['uniqueHorizontalM'],'historicallyTaggedExtensionBridges':sum(span['taggedBridge'] for span in road['extension']['newWaySpans']),'oldTerrainSamplesPreserved':og['cols']*og['rows'],'grid':[cols,rows],'regeneratedIdentical':True}))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--base',type=Path);p.add_argument('--sources',type=Path,default=B);a=p.parse_args()
    test(a.base or derive.default_base(),a.sources)
