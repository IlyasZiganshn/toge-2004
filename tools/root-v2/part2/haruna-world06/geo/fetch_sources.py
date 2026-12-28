#!/usr/bin/env python3
"""Rebuild the pinned historical route extract from the OpenStreetMap data API.
Only fetch explicitly selected roads and their relevant node versions; no imagery/tiles.
The bundled data and derive.py/test_geodata.py require no network to use.
"""
import argparse, json, time, urllib.request
from pathlib import Path

HERE=Path(__file__).resolve().parent
CUT='2017-01-01T00:00:00Z'
# (way, expected version, entry node, exit node). One road is a subspan.
ROUTE=(
 ('77894385',5,'915604003','915604007'),
 ('263787566',3,'915604007','915604068'),
 ('263787567',3,'915604068','1497349410'),
 ('197294652',3,'1497349410','742653378'),
 ('77893070',10,'742653378','1750951967'),
 ('214327022',6,'1750951967','1058377948'),
)
def get(url):
    for attempt in range(4):
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'TOGE2004-Haruna-road-geodata/1.0','Accept':'application/json'})
            with urllib.request.urlopen(req,timeout=60) as r:return json.load(r)['elements']
        except Exception:
            if attempt==3:raise
            time.sleep(2**attempt)
def batched(kind,ids):
    ids=sorted(set(ids));out=[]
    for off in range(0,len(ids),35):
        seg=ids[off:off+35]
        rows=get('https://api.openstreetmap.org/api/0.6/'+kind+'s.json?'+kind+'s='+','.join(seg))
        assert len(rows)==len(seg),(kind,seg)
        out.extend(rows)
    return out
def span(nodes,start,end):
    i,j=nodes.index(start), nodes.index(end)
    return nodes[i:j+1] if i<j else nodes[j:i+1][::-1]
def fetch():
    ways={};ids=set()
    for wid,expected,start,end in ROUTE:
        history=get(f'https://api.openstreetmap.org/api/0.6/way/{wid}/history.json')
        w=max((r for r in history if r['timestamp']<=CUT),key=lambda r:r['version'])
        assert w['version']==expected and w.get('visible',True),(w['id'],w['version'])
        refs=list(map(str,w['nodes']));ids.update(span(refs,start,end))
        ways[wid]={'version':expected,'timestamp':w['timestamp'],'tags':w['tags'],'nodes':refs}
    nodes={};rows=batched('node',ids)
    while rows:
        prev=[]
        for r in rows:
            i=str(r['id']);v=r['version']
            if r['timestamp']<=CUT:
                assert r.get('visible',True);nodes[i]={k:r[k] for k in ('version','timestamp','lat','lon')}
                if r.get('tags'):nodes[i]['tags']=r['tags']
            else:
                assert v>1,(i,'not present at cutoff');prev.append(f'{i}v{v-1}')
        rows=batched('node',prev)
    assert set(nodes)==ids
    return dict(cutoffUTC=CUT,licence='© OpenStreetMap contributors, ODbL 1.0; https://www.openstreetmap.org/copyright',ways=ways,nodes=nodes)
def write(data,p):
    p.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--out',type=Path);a=p.parse_args()
    data=fetch()
    if a.out:
        a.out.mkdir(parents=True,exist_ok=True);write(data,a.out/'osm-snapshot.json')
    else:
        assert data==json.loads((HERE/'osm-snapshot.json').read_bytes())
    print(len(data['ways']),'ways;',len(data['nodes']),'as-of historical node coordinates;',CUT)
