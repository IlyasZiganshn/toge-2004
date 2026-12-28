"""World 06 visual-only east earthworks and bridge approach skirt. No road/physics edits."""
from pathlib import Path
HERE=Path(__file__).resolve().parent

def patch_assets(files):
    def once(s,a,b):
        if s.count(a)!=1:
            raise ValueError('Expected one terrain-detail anchor: '+a[:80])
        return s.replace(a,b,1)
    key='assets/haruna-runtime.mjs'
    raw=files[key]; isbytes=not isinstance(raw,str)
    s=raw.decode() if isbytes else raw
    s=once(s,"import {createBridge}", "import {buildTerrainDetail,bridgeSkirtBurial} from './terrain-detail/terrain-detail.mjs';\nimport {createBridge}")
    # The native road builder may have added additional W06 curtain depths.
    # Preserve that expression IN FULL; only deepen W03's two bridge approaches.
    s=once(s,"of boundaries.values()){const bury=","of boundaries.values()){const baseBury=")
    s=once(s,"const lerp=t=>A.map((v,k)=>v+(B[k]-v)*t);for(const [t0,t1] of bridge.solidEdgeIntervals",
        "const bury=bridgeSkirtBurial(roadId,A,B,bridge,baseBury,ground);const lerp=t=>A.map((v,k)=>v+(B[k]-v)*t);for(const [t0,t1] of bridge.solidEdgeIntervals")
    s=once(s,"bridge.addToScene(T,scene,ground.bridgeGround);","const terrainDetail=buildTerrainDetail(net,ground);terrainDetail.addToScene(T,scene);\n bridge.addToScene(T,scene,ground.bridgeGround);")
    s=once(s,"bridge.contains(x,z,r)||lake.blocked(x,z,r)","bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)")
    files[key]=s.encode() if isbytes else s
    for fname in ['terrain-detail.mjs','EARTHWORKS-NOTICE.md']:
        val=(HERE/fname).read_bytes(); dest='assets/terrain-detail/'+fname
        if dest in files: raise ValueError('Duplicate '+dest)
        files[dest]=val if isbytes else val.decode()
    return files
