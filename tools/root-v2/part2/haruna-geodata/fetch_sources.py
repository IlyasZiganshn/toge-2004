#!/usr/bin/env python3
"""Optional online verification of the pinned OSM element versions; never run by the game.
Usage: python3 fetch_sources.py --verify-osm. No account, API key or credentials required.
The coordinates/ways needed for an offline build are in osm-snapshot.json.
"""
import argparse, json, urllib.request as u, xml.etree.ElementTree as E
from pathlib import Path
B=Path(__file__).resolve().parent
def fetch(kind, pairs):
    # Tiny bounded public read; at most four remote requests for this extract. No live map scan.
    tags={}
    for start in range(0,len(pairs),40):
        batch=pairs[start:start+40]
        url='https://api.openstreetmap.org/api/0.6/'+kind+'s?'+kind+'s='+','.join(k+'v'+str(v) for k,v in batch)
        req=u.Request(url,headers={'User-Agent':'Toge2004-Haruna-provenance/1.0'})
        with u.urlopen(req,timeout=60) as response:r=E.fromstring(response.read())
        for elem in r.findall(kind):
            assert elem.get('visible')=='true';tags[elem.get('id')]=elem
    return tags
def check(data):
    result={}
    for typ in ['node','way']:
        local=data[typ+'s'];items=sorted((k,v['version']) for k,v in local.items())
        remote=fetch(typ,items);assert set(remote)==set(local)
        for i,d in local.items():
            e=remote[i];assert e.get('version')==str(d['version']) and e.get('timestamp')==d['timestamp']
            if typ=='node': assert (float(e.get('lat')),float(e.get('lon')))==(d['lat'],d['lon'])
            else:
                assert [n.get('ref') for n in e.findall('nd')]==d['nodes']
                assert {q.get('k'):q.get('v') for q in e.findall('tag')}==d['tags']
        result[typ+'s']=len(remote)
    print('Verified exact OSM element versions and semantic geometry:',result)
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--verify-osm',required=True,action='store_true');a.parse_args()
    check(json.loads((B/'osm-snapshot.json').read_text()))
