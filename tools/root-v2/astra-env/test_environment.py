"""Regression checks for the immutable Pages control route, no dependencies.

python -B tools/root-v2/astra-env/test_environment.py PATH_TO_PINNED_JS
The deterministic terrain fixture compares actual production geometry functions,
not browser FPS or an assertion that photorealism has been achieved.
"""
import json
import math
from pathlib import Path
import re
import subprocess
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from astra_environment import _dist, _rdp, patch


def node(src, args=()):
    proc = subprocess.run(["node", "--input-type=module", *args, "-"], input=src,
                          text=True, encoding="utf-8", capture_output=True)
    if proc.returncode:
        raise AssertionError(proc.stderr[-2000:])
    return proc.stdout


def extract(text, a, b):
    return text[text.index(a):text.index(b, text.index(a))]


def terrain(text):
    body = extract(text, "const rootGroundProfile=", "function rootGroundContact(")
    return body.replace("function rootGroundQuad(n,s,j,cache){",
                        "function rootGroundQuad(n,s,j,cache){quadCalls++;")


def main(path):
    src = Path(path).read_text(encoding="utf-8")
    result = patch(src)
    # Full production artifact, not just the new helper.
    node(result, ["--check"])
    assert result.count("astraRailPost") == 2
    try:
        patch(result)
    except ValueError:
        pass
    else:
        raise AssertionError("applying production patch twice must fail closed")
    prof_re = r"rootPressProfile=(\[\[[^;]+\]\]);F.name="
    old, new = (json.loads(re.search(prof_re, s)[1]) for s in [src,result])
    ids = _rdp(old, list(range(20)))[:-1] + _rdp(old, list(range(19,46)))
    assert new == [old[i] for i in ids]
    err = max(_dist(old[i],old[a],old[b]) for a,b in zip(ids,ids[1:]) for i in range(a,b+1))
    assert err <= .00101 and len(new) < len(old)
    # Steel frame overlaps both formed shoulders instead of spanning the void.
    for x,seat in [(4.87-.291,(4.565,4.612)),(4.87+.291,(5.128,5.175))]:
        assert seat[0] <= x-.012 <= x+.012 <= seat[1]
    assert abs((-.012-.010-.020/2)-(-.033)) < .0011

    post = extract(result,"const astraRailPost=", "let ee=new wu(.047")
    water = extract(result,'if(o==="astra-water"){', 'if(o===\x60ground\x60)')
    fixture = """
      import assert from 'node:assert/strict';
      const S3=()=> 'sky',T3=()=>0;
      const d3=(s,x)=>({rock:.38+.32*Math.sin(s*.03+x*.2),moisture:.5+.22*Math.cos(s*.07+x*.13)});
      const a6=(s,x,h)=>h+.53*Math.sin(s*.17)*Math.sin(x*.64)+.24*Math.sin(s*.52+x*.57);
      const road=(s,x)=>({x:x+.012*s*Math.sin(.02*s),y:10+.08*s,z:-s+x*Math.sin(.02*s)*.1});
      const run=build=>{const out=[];for(const c of [-1,0,1,8,12,20,31])out.push(build(road,c));return out;};
    """
    fixtures = (fixture +
        "function baseline(){let quadCalls=0;"+terrain(src)+
        "return{out:run(rootGroundBuild),quadCalls}};" +
        "function candidate(){let quadCalls=0;"+terrain(result)+
        "return{out:run(rootGroundBuild),quadCalls}};" + """
        const a=baseline(),b=candidate();
        assert.deepEqual(b.out,a.out);
        assert(b.quadCalls<a.quadCalls);
        class xo{constructor(){this.attributes={};this.userData={}}setAttribute(k,v){this.attributes[k]=v}setIndex(v){this.index=v}computeVertexNormals(){}}
        class q{constructor(a,d){this.array=a;this.itemSize=d}}
        """ + post + """
        const p=astraRailPost.attributes.position.array, ix=astraRailPost.index;
        assert(ix.length===70*3);assert(p.every(Number.isFinite));assert(ix.every(i=>i>=0&&i<p.length/3));assert(astraRailPost.userData.keepAcrossRoadCells);
        // Every authored face is nondegenerate.
        for(let i=0;i<ix.length;i+=3){const at=j=>p.slice(3*ix[i+j],3*ix[i+j]+3),[a,b,c]=[at(0),at(1),at(2)];
          const u=b.map((v,k)=>v-a[k]),v=c.map((t,k)=>t-a[k]);
          assert(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-7);}
        function waterPoint(slope,v,y=64){let m=0,h=0;const n=(station,x)=>({x,y:slope*station,z:-station}),o="astra-water";
        """ + water + """
        return {x:m,depth:h+.239};}
        assert(waterPoint(0,0).depth>waterPoint(.12,0).depth);
        for(const slope of [0,.015,-.02,.05,.12,-.18]){const l=waterPoint(slope,0),r=waterPoint(slope,1);
          assert(l.x>=4.644&&r.x<=5.095&&r.x>l.x);assert(l.depth>.003&&l.depth<.028);}
        console.log(JSON.stringify({terrainCells:b.out.length,originalQuadQueries:a.quadCalls,candidateQuadQueries:b.quadCalls,
          testedTerrainVertices:b.out.reduce((sum,o)=>sum+o.vertices.length/3,0),postTriangles:ix.length/3,
          retainedNormals:b.out.reduce((sum,o)=>sum+o.seamNormals.length,0),fullBundleSyntax:"ok"}));
        """)
    data = json.loads(node(fixtures))
    data.update({"originalProfilePoints":len(old),"newProfilePoints":len(new),"maxProfileDeltaMm":round(err*1000,4)})
    print(json.dumps(data,indent=2))


if __name__ == "__main__":
    main(sys.argv[1])

