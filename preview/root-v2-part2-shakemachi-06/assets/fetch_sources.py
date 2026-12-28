#!/usr/bin/env python3
"""Extract known public OSM corridor elements at UTC cut. No unrestricted scan or accounts.
Pass --out DIR to rebuild and/or compare the pinned complete extract.
Recent records are consulted solely to locate historical versions, never as a 2004 baseline.
"""
import argparse, json, urllib.parse, urllib.request, time
from pathlib import Path
B=Path(__file__).resolve().parent
PRE=B.parent.parent/'haruna-geodata'
CUT='2017-01-01T00:00:00Z'
EXT=['198364671','215296701','215296696','215296695','214327008','78591988']
def write(data,path):
    path.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n',encoding='utf-8')
def read_many(kind,ids):
    out=[]
    ids=sorted(set(ids))
    for i in range(0,len(ids),40):
        query=','.join(ids[i:i+40])
        url='https://api.openstreetmap.org/api/0.6/'+kind+'s.json?'+kind+'s='+query
        for attempt in range(3):
            try:
                req=urllib.request.Request(url,headers={'User-Agent':'TOGE2004-Haruna-source-verification/1.0','Accept':'application/json'})
                with urllib.request.urlopen(req,timeout=90) as res:
                    rows=json.load(res)['elements']
                assert len(rows)==len(ids[i:i+40]);out+=rows;break
            except Exception:
                if attempt==2:raise
                time.sleep(3+attempt*3)
    return out
def historical(kind,ids):
    rows=read_many(kind,ids)
    # Only descend for currently too-new versions, in bounded exact batches. An element
    # created after the cut cannot be substituted for missing historical geometry.
    result={}
    while rows:
        pending=[]
        for r in rows:
            if r['timestamp']<=CUT:
                assert r.get('visible',True)
                result[str(r['id'])]=r
            else:
                assert r['version']>1,(kind,r['id'],'not present at cut')
                pending.append(str(r['id'])+'v'+str(r['version']-1))
        rows=read_many(kind,pending)
    assert set(ids)==set(result)
    return result
def snapshot(base=PRE):
    parent=json.loads((base/'osm-snapshot.json').read_text())
    ways=historical('way',EXT[:-1])
    # This final highway was deleted in 2020. Its v11 endpoint is *not* the
    # v12/current-map junction ID. Validate both sides of the historical cutoff.
    old,nextv=sorted(read_many('way',['78591988v11','78591988v12']),key=lambda r:r['version'])
    assert old['timestamp']<=CUT<nextv['timestamp'] and old.get('visible',True)
    ways[str(old['id'])]=old
    nodes=historical('node',set(str(n) for w in ways.values() for n in w['nodes']))
    # Preserve all historical node tags for this new extract; longitude, latitude,
    # timestamp and version suffice for the previously distributed parent extract.
    nr={k:{**{f:r[f] for f in ('lat','lon','version','timestamp')},**({'tags':r['tags']} if r.get('tags') else {})} for k,r in nodes.items()}
    wr={k:{**{f:r[f] for f in ('version','timestamp','tags')},'nodes':[str(n) for n in r['nodes']]} for k,r in ways.items()}
    for k,v in nr.items():
        if k in parent['nodes']:
            assert all(v[f]==c for f,c in parent['nodes'][k].items())
    return {'cutoffUTC':CUT,'licence':'ODbL 1.0; © OpenStreetMap contributors; https://www.openstreetmap.org/copyright','nodes':{**parent['nodes'],**nr},'ways':{**parent['ways'],**wr}}
def junction_evidence():
    # Endpoint membership only; Route 28 is NOT a game road or part of the length.
    ids=('77893072','215105525');versions=(13,4)
    rows=read_many('way',[wid+'v'+str(v) for wid,ver in zip(ids,versions) for v in (ver,ver+1)])
    pairs={(str(r['id']),r['version']):r for r in rows};joined=[]
    for wid,ver in zip(ids,versions):
        old,nxt=pairs[wid,ver],pairs[wid,ver+1]
        assert old['timestamp']<=CUT<nxt['timestamp'] and 915594904 in (old['nodes'][0],old['nodes'][-1])
        joined.append(dict(way=wid,version=ver,timestamp=old['timestamp'],nextEdit=nxt['timestamp'],roadRef=old['tags']['ref'],name=old['tags']['name'],firstNode=old['nodes'][0],lastNode=old['nodes'][-1]))
    return {'cutoffUTC':CUT,'junctionNode':'915594904','evidenceOnly':True,'connectedWaysNotInDriveableGraph':joined,'source':'© OpenStreetMap contributors; ODbL 1.0. Links: https://api.openstreetmap.org/api/0.6/way/{way}/{version}'}
def verify_pinned(base):
    data=json.loads((base/'osm-snapshot.json').read_bytes())
    for kind in ('way','node'):
        pinned=data[kind+'s'];rows=read_many(kind,[k+'v'+str(v['version']) for k,v in pinned.items()])
        for r in rows:
            d=pinned[str(r['id'])];assert r.get('visible',True)
            for key,value in d.items():
                expected=[str(n) for n in r['nodes']] if key=='nodes' else r.get(key)
                assert value==expected,(kind,r['id'],key)
        assert len(rows)==len(pinned)
    assert junction_evidence()==json.loads((base/'junction-evidence.json').read_bytes())
    print('Verified 11 exact-version ways, 258 exact-version nodes, and historical junction evidence.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path);p.add_argument('--base',type=Path,default=PRE);p.add_argument('--verify-pinned',type=Path,metavar='SOURCE_DIR');args=p.parse_args()
    if args.verify_pinned:verify_pinned(args.verify_pinned)
    elif args.out:
        args.out.mkdir(parents=True,exist_ok=True);data=snapshot(args.base);write(data,args.out/'osm-snapshot.json');write(junction_evidence(),args.out/'junction-evidence.json')
        print(json.dumps({'ways':len(data['ways']),'nodes':len(data['nodes']),'extensionWayVersions':[(x,data['ways'][x]['version']) for x in EXT]}))
    else:p.error('Specify --out or --verify-pinned')
