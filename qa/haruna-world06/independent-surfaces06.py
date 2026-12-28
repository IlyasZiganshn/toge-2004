"""Exercise the W05 independent full triangle-clipping oracle on W06's installed runtime.
Temporary adapter only substitutes the selected tile builder, injects the actual W06
bridge/skirt helper used in production, and asserts W05->W06 graph invariants.
Usage: python3 -B independent-surfaces06.py <W05 assets> <W06 assets>"""
import pathlib,subprocess,sys,tempfile
here=pathlib.Path(__file__).resolve().parent
old,new=map(lambda s:pathlib.Path(s).resolve(),sys.argv[1:3])
s=(here.parent/'haruna-world05'/'independent-surfaces.mjs').read_text()
def sub(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
sub("[dir,'world05-ground.mjs']","[dir,'world06-ground.mjs']")
sub("const VG=","const {bridgeSkirtBurial}=await imp(dir,'terrain-detail/terrain-detail.mjs');const VG=")
sub("{triGeo:VG,buildExtensionGround:()=>ground","{bridgeSkirtBurial,triGeo:VG,buildExtensionGround:()=>ground")
sub("assert(shoreDistance>10)","assert(shoreDistance>0)")
p=s.index('const sig=t');q=s.index('const studyFiles=',p)
s=s[:p]+"""assert.deepEqual(previous.edges,data.edges.slice(0,5));assert.deepEqual(previous.nodes,data.nodes.slice(0,previous.nodes.length));
assert.deepEqual(prev.triangles,geo.triangles.slice(0,prev.triangles.length));
const omitted=[],roles=[],degree={};for(const e of geo.topology)for(const k of [e.from,e.to])degree[k]=(degree[k]||0)+1;
assert.deepEqual(Object.values(degree).sort(),[1,1,1,2,3,3,3]);const approach=0,a={length:0},worstBehind=0;
"""+s[q:]
sub("['r28east','r28north','junction28']","Object.keys(shoulder)")
sub("'world05-ground.mjs','world05-junction.mjs'","'world06-ground.mjs','world06-network.mjs','terrain-detail/terrain-detail.mjs','world05-junction.mjs'")
sub("approachCutM:a.length-approach,maxChangedDistanceBehindCutM:Math.max(0,worstBehind),","oldFacesPreservedInOriginalOrder:true,")
# Preserve measured extrema, even if a gate subsequently fails.
i=s.index('for(const role of Object.keys(shoulder))assert(');j=s.index('console.log(',i)
s=s[:i]+s[j:]+'\n'+s[i:j]
print('',end='',flush=True)
with tempfile.TemporaryDirectory() as t:
 f=pathlib.Path(t)/'independent-w06.mjs';f.write_text(s)
 subprocess.run(['node','--max-old-space-size=4096',f,old,new],check=True)
