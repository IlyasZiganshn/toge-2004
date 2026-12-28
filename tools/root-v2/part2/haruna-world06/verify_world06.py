"""Audit actual HTTP and ES imports, derived graph and terrain. No GPU or historical survey claim."""
import argparse, collections, json, math, posixpath, re, subprocess, sys, tempfile
from pathlib import Path
from build_world06 import HERE,BASE,NAME,ENTRY,PINS,ALLOWED_OLD_CHANGES,PARENT_SOURCE,PARENT_TREE,PARENT_MIRROR,PARENT_ARCHIVE,blob,prefix,require,tree_hash
sys.path.insert(0,str(HERE.parent/'haruna-network'))
import verify_haruna
def read(p):return json.loads(p.read_bytes())
def graph_check(old,new):
    a,b=read(old/'haruna-road.json'),read(new/'haruna-road.json')
    require(a['origin']==b['origin'] and b['edges'][:len(a['edges'])]==a['edges'] and b['nodes'][:len(a['nodes'])]==a['nodes'],'W05 road/height/nodes changed')
    require(len(a['edges'])==5 and len(b['edges'])==6,'Improper edge inventory')
    def edges_of(data):
        G=collections.defaultdict(dict);total=0;n=0
        for e in data['edges']:
            require(e['bidirectional'],'Unexpected one-way road')
            for p,q in zip(e['points'],e['points'][1:]):
                p,q=tuple(p),tuple(q)
                require(p!=q and p not in G[q],'Duplicate centerline segment')
                d=math.hypot(p[0]-q[0],p[2]-q[2]);require(d>0,'Vertical or zero segment')
                G[p][q]=G[q][p]=d;total+=d;n+=1
        v=next(iter(G));seen={v};todo=[v]
        while todo:
            for w in G[todo.pop()]:
                if w not in seen:seen.add(w);todo.append(w)
        require(len(seen)==len(G),'Disconnected physical centerlines')
        require(abs(total-data['uniqueHorizontalM'])<.04,'Length differs from direct centerline sum')
        return G,n-len(G)+1,total
    oldGraph,r0,d0=edges_of(a);G,r1,d1=edges_of(b)
    require(r0==0 and r1==1 and d1-d0>4000,'No sizeable new physical road circuit')
    leaves=collections.deque(p for p in G if len(G[p])==1)
    while leaves:
        p=leaves.popleft()
        for q in list(G[p]):
            del G[q][p]
            if len(G[q])==1:leaves.append(q)
        del G[p]
    require(G and all(len(neighbors)==2 for neighbors in G.values()),'Remaining graph is not a simple loop')
    loop=sum(sum(e.values()) for e in G.values())/2
    require(abs(loop-b['world06']['loopHorizontalM'])<.04,'Independent lap length disagrees')
    grid0,grid1=read(old/'terrain-grid.json'),read(new/'terrain-grid.json');s=grid1['step']
    require(grid0['origin']==grid1['origin'] and s==grid0['step'] and s>0,'World coordinate system changed')
    dx,dy=(grid0['x0']-grid1['x0'])/s,(grid0['n0']-grid1['n0'])/s
    require(dx.is_integer() and dy.is_integer() and dx>=0 and dy>=0 and grid0['cols']+dx<=grid1['cols'] and grid0['rows']+dy<=grid1['rows'],'Misaligned DSM')
    for j in range(grid0['rows']):
        lo=(int(dy)+j)*grid1['cols']+int(dx);start=j*grid0['cols']
        require(grid0['heights'][start:start+grid0['cols']]==grid1['heights'][lo:lo+grid0['cols']],'Changed old DSM posts')
    return {'W05EdgesAndNodesExact':True,'oldUniqueHorizontalM':round(d0,3),'newUniqueHorizontalM':round(d1,3),'addedHorizontalM':round(d1-d0,3),'cycleRank':[r0,r1],'uniqueLapHorizontalM':round(loop,3),'oldDSMPostsUnchanged':len(grid0['heights']),'newDSMSize':[grid1['cols'],grid1['rows']]}
def audit(mirror,overlay,parent):
    compare=parent/prefix(BASE)[1:]
    old,m=map(lambda p:read(p/'asset-origins.json'),(compare,overlay))
    require((m['immutableSourceCommit'],m['immutableOverlaySHA256'],m['immutableMirrorSHA256'],m['immutableArchiveSHA256'])==(PARENT_SOURCE,PARENT_TREE,PARENT_MIRROR,PARENT_ARCHIVE),'Incomplete immutable reference')
    artifacts={'asset-origins.json'}
    for k,v in m['resources'].items():
        if v['url'].startswith(prefix(NAME)):
            require(v['url']==prefix(NAME)+k and (overlay/k).read_bytes()==(mirror/v['url'][1:]).read_bytes(),'Bad emitted bytes');artifacts.add(k)
    require(artifacts=={p.relative_to(overlay).as_posix() for p in overlay.rglob('*') if p.is_file()},'Untracked overlay file')
    changed=[]
    for k,v in old['resources'].items():
        if not v['url'].startswith(prefix(BASE)):require(v==m['resources'][k],'Inherited resource origin changed')
        elif v['gitBlob']!=m['resources'][k]['gitBlob']:changed.append(k)
    require(set(changed)<=ALLOWED_OLD_CHANGES and (ALLOWED_OLD_CHANGES-{'assets/ecology/layout.mjs'})<=set(changed),'Wrong parent differences')
    assets=overlay/'assets';prior=compare/'assets'
    for k in ('haruna-road.json','terrain-grid.json'):
        require((assets/k).read_bytes()==(assets/'world06-geodata'/k).read_bytes(),'Installed geodata mismatches packaged sources')
    # Verify the distribution really contains reusable source data, not just references.
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable,'-B',str(assets/'world06-geodata/derive.py'),'--base',str(prior),'--sources',str(assets/'world06-geodata'),'--out',tmp],check=True,capture_output=True)
        for k in ('haruna-road.json','terrain-grid.json'):require((Path(tmp)/k).read_bytes()==(assets/k).read_bytes(),'Geodata not reproducible from bundled sources: '+k)
    reachable=set();todo=[ENTRY];pattern=rb'\b(?:from\s*|import\s*|import\s*\(\s*)["\x27](\./[^"\x27\n]*?\.mjs)["\x27]'
    while todo:
        k=todo.pop()
        if k in reachable:continue
        require(k in artifacts,'Unshipped module '+k)
        reachable.add(k)
        for dep in re.findall(pattern,(overlay/k).read_bytes()):
            todo.append(posixpath.normpath(posixpath.join(posixpath.dirname(k),dep.decode())))
    for prefix_ in ('assets/world06-','assets/environment/','assets/terrain-detail/'):
        require(any(k.startswith(prefix_) for k in reachable),'World06 source module not linked '+prefix_)
    verify_haruna.NAME,verify_haruna.BASE,verify_haruna.ENTRY,verify_haruna.PINS=NAME,BASE,ENTRY,PINS
    http=verify_haruna.audit(mirror)
    require(len(reachable)==http['bootstrapAndLocalESMSyntaxChecks'],'HTTP and offline module graph disagree')
    require(tree_hash(compare)['sha256']==PARENT_TREE and tree_hash(parent)['sha256']==PARENT_MIRROR,'Previous distribution altered')
    return dict(**http,changedParentResources=sorted(changed),activeModules=sorted(reachable),packagedGeodataReproduces=True,physicalGraph=graph_check(prior,assets),overlayTree=tree_hash(overlay),mirrorTree=tree_hash(mirror))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for x in ('mirror','overlay','world05mirror'):p.add_argument(x,type=Path)
    a=p.parse_args();print(json.dumps(audit(*(v.resolve() for v in vars(a).values())),indent=2))
