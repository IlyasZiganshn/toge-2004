"""Audit the playable W05 output, including every local manifest URL via actual HTTP.

The previous pack, the generated overlay and the assembled mirror are separate inputs.
Checks local ESM reachability and syntax; no browser or GPU result is inferred.
"""
import argparse, json, math, sys
from pathlib import Path
from build_world05 import HERE, BASE, NAME, ENTRY, PINS, MAIN_GEO, OLD_GEODATA, PARENT_TREE, PARENT_SOURCE, PARENT_ARCHIVE, PARENT_MIRROR, checked_parent, blob, tree_hash, prefix, require

sys.path.insert(0,str(HERE.parent/'haruna-network'))
import verify_haruna
def qloads(f):return json.loads(f.read_bytes())
def audit(mirror, overlay, parent):
    base=parent/prefix(BASE)[1:];a=overlay/'assets';b=base/'assets'
    verify_haruna.NAME,verify_haruna.BASE,verify_haruna.ENTRY,verify_haruna.PINS=NAME,BASE,ENTRY,PINS
    r=verify_haruna.audit(mirror)
    old=qloads(base/'asset-origins.json');m=qloads(overlay/'asset-origins.json')
    require((m['immutableSourceCommit'],m['immutableOverlaySHA256'],m['immutableMirrorSHA256'],m['immutableArchiveSHA256'])==(PARENT_SOURCE,PARENT_TREE,PARENT_MIRROR,PARENT_ARCHIVE),'Lost parent history')
    expected={'asset-origins.json'}
    for k,v in m['resources'].items():
        if not v['url'].startswith(prefix(NAME)):continue
        require(v['url']==prefix(NAME)+k and (overlay/k).read_bytes()==(mirror/v['url'][1:]).read_bytes(),'Wrong overlay file: '+k)
        expected.add(k)
    paths={p.relative_to(overlay).as_posix() for p in overlay.rglob('*') if p.is_file()}
    require(expected==paths,'Incomplete overlay inventory')
    changed=set()
    for k,v in old['resources'].items():
        if not v['url'].startswith(prefix(BASE)):
            require(m['resources'][k]==v, 'Changed inherited origin '+k)
        elif m['resources'][k]['gitBlob']!=v['gitBlob']:changed.add(k)
    allowed={'index.html','assets/haruna-network.mjs','assets/haruna-runtime.mjs','assets/ecology/layout.mjs','assets/haruna-road.json','assets/terrain-grid.json','assets/DATA-LICENCES.md'}
    require(changed<=allowed and (allowed-{'assets/ecology/layout.mjs'})<=changed,'Unexpected W04 baseline diff '+str(changed))
    for n in OLD_GEODATA:require((b/n).read_bytes()==(a/'world04-geodata'/n).read_bytes(), 'Missing prior evidence '+n)
    for n in MAIN_GEO:require((a/n).read_bytes()==(a/'world05-geodata'/n).read_bytes(), 'Installed data does not match derived product')
    for n in ['lake/LAKE-LICENCES.md','lake/lake-osm-snapshot.json','bridge/BRIDGE-LICENCES.md','ecology/ECOLOGY-SOURCES.md','haruna-road.json','DATA-LICENCES.md','COPERNICUS-NOTICE.txt']:
        require(n in (a/'haruna-runtime.mjs').read_text() and (a/n).is_file(), 'Missing in-game notice '+n)
    game,previous=qloads(a/'haruna-road.json'),qloads(b/'haruna-road.json')
    oe={e['id']:e for e in previous['edges']};ne={e['id']:e for e in game['edges']}
    require(len(ne)==len(game['edges'])==5 and set(ne)-set(oe)=={'r28east','r28north'} and all(oe[k]==ne[k] for k in oe),'Displaced original road or missing branch')
    require(game['origin']==previous['origin'] and all(n in game['nodes'] for n in previous['nodes']),'Wrong original graph datum')
    grid=qloads(a/'terrain-grid.json');og=qloads(b/'terrain-grid.json')
    require(grid['origin']==og['origin'] and grid['step']==og['step'] and grid['step']>0,'Changed DSM lattice')
    dx,dn=(og['x0']-grid['x0'])/grid['step'],(og['n0']-grid['n0'])/grid['step']
    require(dx.is_integer() and dn.is_integer() and dx>=0 and dn>=0 and int(dx)+og['cols']<=grid['cols'] and int(dn)+og['rows']<=grid['rows'],'Misaligned predecessor crop')
    for j in range(og['rows']):
        k=(int(dn)+j)*grid['cols']+int(dx);first=j*og['cols']
        require(grid['heights'][k:k+og['cols']]==og['heights'][first:first+og['cols']],'Previous DSM changed')
    p=ne['lake']['points'][-1]
    for id in ['r28east','r28north']:
        e=ne[id];require(e['from']==ne['lake']['to'] and e['points'][0]==p,'Detached fork: '+id)
        require(e['bidirectional'] is True and len(e['points'])>20 and e['points'][-1]!=p,'Not a real road')
    lengths={k:sum(math.hypot(c[0]-d[0],c[2]-d[2]) for c,d in zip(e['points'],e['points'][1:])) for k,e in ne.items()}
    require(abs(sum(lengths.values())-game['uniqueHorizontalM'])<.02, 'Miscounted road length')
    require(sum(lengths[k] for k in ('r28east','r28north'))>2000, 'Missing physical extension')
    require(tree_hash(base)['sha256']==PARENT_TREE and tree_hash(parent)['sha256']==PARENT_MIRROR,'Predecessor mutated')
    return {**r,'unchangedWorld04Roads':sorted(oe),'changedParentResources':sorted(changed),
        'retainedDSMPosts':len(og['heights']),'newGrid':[grid['cols'],grid['rows']],
        'roadLengthsM':{k:round(v,3) for k,v in lengths.items()},'uniqueHorizontalM':round(sum(lengths.values()),3),
        'roadAddedM':round(lengths['r28east']+lengths['r28north'],3),'overlayTree':tree_hash(overlay),'mirrorTree':tree_hash(mirror)}
if __name__=='__main__':
    sys.dont_write_bytecode=True
    c=argparse.ArgumentParser(description=__doc__)
    for k in ('mirror','overlay','world04mirror'): c.add_argument(k,type=Path)
    args=c.parse_args(); print(json.dumps(audit(*(x.resolve() for x in vars(args).values())),indent=2,sort_keys=True))
