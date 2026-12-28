"""Independently audit the actual distribution and compare it to the pinned World 03."""
import argparse,json,math,sys
from pathlib import Path
from build_world04 import NAME,BASE,ENTRY,PINS,GEODATA,PARENT_TREE,PARENT_SOURCE,HERE,tree_hash,blob,require
sys.path.insert(0,str(HERE.parent/'haruna-network'))
import verify_haruna

def audit(mirror,overlay,base):
    require(tree_hash(base)=={'sha256':PARENT_TREE,'files':43},'Wrong predecessor')
    verify_haruna.NAME,verify_haruna.BASE,verify_haruna.ENTRY,verify_haruna.PINS=NAME,BASE,ENTRY,PINS
    report=verify_haruna.audit(mirror)
    m=json.loads((overlay/'asset-origins.json').read_bytes());prior=json.loads((base/'asset-origins.json').read_bytes())
    require((m['immutableSourceCommit'],m['immutableOverlaySHA256'])==(PARENT_SOURCE,PARENT_TREE),'Lost parent provenance')
    prefix=report['route'];expect={'asset-origins.json'}
    for key,v in m['resources'].items():
        if not v['url'].startswith(prefix):continue
        f=overlay/key
        require(f.read_bytes()==(mirror/v['url'][1:]).read_bytes() and v['url']==prefix+key,'Wrong hosted asset '+key)
        expect.add(key)
    actual={p.relative_to(overlay).as_posix() for p in overlay.rglob('*') if p.is_file()}
    require(actual==expect,'Unregistered or absent files '+str(actual^expect))
    oldprefix='/toge-2004/preview/'+BASE+'/'
    altered=[]
    for key,record in prior['resources'].items():
        if not record['url'].startswith(oldprefix):require(m['resources'][key]==record,'Historical origin unexpectedly changed: '+key)
        elif m['resources'][key]['gitBlob']!=record['gitBlob']:altered.append(key)
    allowed={'assets/ecology/layout.mjs','index.html','credits/COPERNICUS-NOTICE.txt','assets/haruna-network.mjs','assets/haruna-runtime.mjs'}|{'assets/'+n for n in GEODATA}
    require(set(altered)<=allowed and {'index.html','assets/haruna-network.mjs','assets/haruna-runtime.mjs','assets/haruna-road.json','assets/terrain-grid.json'}<=set(altered),'Unexpected changed files '+str(altered))
    require(report['entryBlob']==PINS[ENTRY],'Original compiled controls bundle changed')
    A=overlay/'assets';B=base/'assets'
    for n in GEODATA:require((B/n).read_bytes()==(A/'world03-geodata'/n).read_bytes(),'Missing original geo input '+n)
    for n in ['bridge/bridge.mjs','bridge/BRIDGE-LICENCES.md','ecology/ECOLOGY-SOURCES.md','ecology/SugiGrove.glb','ecology/FernBank.glb','ecology/fern-scan.webp','ecology/sugi-droop.webp','shakemachi-frontage-lod0.glb','shakemachi-frontage-lod1.glb','shakemachi-frontage-lod2.glb']:
        require((A/n).read_bytes()==(B/n).read_bytes(),'Prior licensed asset changed '+n)
    for n in ['bridge/BRIDGE-LICENCES.md','ecology/ECOLOGY-SOURCES.md','haruna-road.json','DATA-LICENCES.md','COPERNICUS-NOTICE.txt']:
        require("url('"+n+"')" in (A/'haruna-runtime.mjs').read_text(),'Missing live notice '+n)
    old,now=(json.loads((d/'haruna-road.json').read_bytes()) for d in [B,A])
    def edges(d):return {e['id']:e for e in d['edges']}
    eb,ea=edges(old),edges(now);require(old['origin']==now['origin'] and ea.keys()==eb.keys(),'Graph origin / forks changed')
    for k in ea:require(ea[k]['points'][:len(eb[k]['points'])]==eb[k]['points'],'Existing road moved '+k)
    def length(points):return sum(math.hypot(a[0]-b[0],a[2]-b[2]) for a,b in zip(points,points[1:]))
    lengths={k:length(e['points']) for k,e in ea.items()}
    for k in ['inbound','shrine']:require(ea[k]['points']==eb[k]['points'],'Unexpected extra road '+k)
    lakeGain=lengths['lake']-length(eb['lake']['points'])
    require(lakeGain>1000 and abs(sum(lengths.values())-now['uniqueHorizontalM'])<0.15,'Missing extension or wrong claimed length')
    def grid(d):return json.loads((d/'terrain-grid.json').read_bytes())
    before,after=grid(B),grid(A)
    require(after['step']==before['step'] and after['origin']==before['origin'],'Datum/lattice mismatch')
    def offset(k):
        q=(before[k]-after[k])/before['step'];require(q.is_integer() and q>=0,'Grid not aligned');return int(q)
    x,n=offset('x0'),offset('n0')
    require(x+before['cols']<=after['cols'] and n+before['rows']<=after['rows'],'Incomplete grid')
    for i in range(before['rows']):
        start=(n+i)*after['cols']+x;end=start+before['cols']
        require(after['heights'][start:end]==before['heights'][i*before['cols']:(i+1)*before['cols']],'Changed original DSM posts')
    for e in ea.values():
        for X,Y,N in e['points']:
            require(math.isfinite(Y) and after['x0']<=X<=after['x0']+after['step']*(after['cols']-1) and after['n0']<=N<=after['n0']+after['step']*(after['rows']-1),'Road outside actual DSM')
    s=json.loads((A/'osm-snapshot.json').read_bytes());oldS=json.loads((B/'osm-snapshot.json').read_bytes())
    newWays=set(ea['lake']['osmWays'])-set(eb['lake']['osmWays'])
    require(len(newWays)>0 and all(w in s['ways'] for w in newWays) and all(all(n in s['nodes'] for n in s['ways'][w]['nodes']) for w in newWays),'Missing source ways or node versions')
    for k in ('ways','nodes'):
        for id,o in oldS[k].items():require(all(s[k][id][field]==v for field,v in o.items()),'Changed historical source '+id)
    report.update(priorChangedKeys=sorted(altered),nativeControlEntryByteExact=True,unchangedRoadPrefixSamples={k:len(eb[k]['points']) for k in eb},uniqueHorizontalM=round(sum(lengths.values()),3),newHorizontalM=round(lakeGain,3),roadLengthsM={k:round(v,3) for k,v in lengths.items()},newMappedWayVersions={k:s['ways'][k]['version'] for k in sorted(newWays)},exactLegacyDSMPosts=len(before['heights']),newDSMDimensions=[after['cols'],after['rows']],overlayTree=tree_hash(overlay),mirrorTree=tree_hash(mirror))
    return report
if __name__=='__main__':
    sys.dont_write_bytecode=True;p=argparse.ArgumentParser(description=__doc__)
    for k in ('mirror','overlay','world03overlay'):p.add_argument(k,type=Path)
    a=p.parse_args();print(json.dumps(audit(*(v.resolve() for v in [a.mirror,a.overlay,a.world03overlay])),ensure_ascii=False,sort_keys=True,indent=2))
