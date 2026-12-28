#!/usr/bin/env python3
"""Reacquire the exact OSM road subset at CUT. Run only for data maintenance."""
import argparse, json, urllib.request, time
from pathlib import Path

HERE=Path(__file__).resolve().parent
CUT='2017-01-01T00:00:00Z'
WAYS={'215105525':4,'77893072':13}

def dump(obj,path):
    path.write_text(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n',encoding='utf-8')

def query(kind,ids):
    ids=sorted(set(ids));out=[]
    for start in range(0,len(ids),30):
        sub=ids[start:start+30];url=f'https://api.openstreetmap.org/api/0.6/{kind}s.json?{kind}s='+','.join(sub)
        for attempt in range(3):
            try:
                req=urllib.request.Request(url,headers={'User-Agent':'TOGE2004-Haruna-geodata/1.0','Accept':'application/json'})
                with urllib.request.urlopen(req,timeout=60) as r: rows=json.load(r)['elements']
                assert len(rows)==len(sub),(kind,sub)
                out.extend(rows);break
            except Exception:
                if attempt==2:raise
                time.sleep(2+attempt*3)
    return out

def snapshot():
    rows=query('way',[f'{i}v{v+d}' for i,v in WAYS.items() for d in (0,1)])
    wr={(str(r['id']),r['version']):r for r in rows}
    ways={}
    for wid,v in WAYS.items():
        w=wr[wid,v];nxt=wr[wid,v+1]
        assert w['timestamp']<=CUT<nxt['timestamp'] and w.get('visible',True)
        ways[wid]={'version':v,'timestamp':w['timestamp'],'nextEdit':nxt['timestamp'],'nodes':list(map(str,w['nodes'])),'tags':w['tags']}
    ids={n for w in ways.values() for n in w['nodes']};nodes={}
    # A node can move without a new version of its parent way. Find the last version
    # visible at the cutoff for *each* node. Do not use /way/id/version/full with
    # current coordinates, or a present-day vector tile.
    rows=query('node',ids)
    while rows:
        prev=[]
        for r in rows:
            i=str(r['id']);v=r['version']
            if r['timestamp']<=CUT:
                assert r.get('visible',True);nodes[i]={k:r[k] for k in ('version','timestamp','lat','lon')}
                if r.get('tags'):nodes[i]['tags']=r['tags']
            else:
                assert v>1,(i,'not present at cut');prev.append(f'{i}v{v-1}')
        rows=query('node',prev)
    assert set(nodes)==ids
    return dict(cutoffUTC=CUT,licence='© OpenStreetMap contributors, ODbL 1.0; https://www.openstreetmap.org/copyright',ways=ways,nodes=nodes)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,help='write to a new directory, otherwise compare bundled extract');a=p.parse_args()
    data=snapshot()
    if a.out:a.out.mkdir(parents=True,exist_ok=True);dump(data,a.out/'osm-snapshot.json')
    else:assert data==json.loads((HERE/'osm-snapshot.json').read_bytes())
    print(f"{len(data['ways'])} ways; {len(data['nodes'])} historical nodes; UTC {CUT}")
