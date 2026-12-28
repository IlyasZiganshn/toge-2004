"""Control-route production patch: pressed steel and seated precast drainage.

Original metric geometry authored for this build, preserving the existing
instanced batches, PBR scans, road width, and the number of material variants.
Input is the pinned release JS *after* the historical foundation patches.
"""
import json
import math
import re

MODULES = ()


def _once(s, old, new):
    count = s.count(old)
    if count != 1:
        raise ValueError("Environment: expected one anchor, got %d: %s" % (count, old[:75]))
    return s.replace(old, new, 1)


def _dist(p, a, b):
    x, y = b[0]-a[0], b[1]-a[1]
    den = x*x+y*y
    t = min(1, max(0, ((p[0]-a[0])*x+(p[1]-a[1])*y)/den)) if den else 0
    return math.hypot(p[0]-a[0]-t*x, p[1]-a[1]-t*y)


def _rdp(p, ids, tolerance=.001):
    if len(ids) < 3:
        return ids
    dist, k = max((_dist(p[i], p[ids[0]], p[ids[-1]]), j) for j, i in enumerate(ids[1:-1], 1))
    if dist <= tolerance:
        return ids[:1] + ids[-1:]
    return _rdp(p, ids[:k+1], tolerance)[:-1] + _rdp(p, ids[k:], tolerance)


def _compact_profile(s):
    # Keep front/back faces separate and never simplify the top/bottom returns
    # into one face. Reuse the exact source arc lengths at retained stations.
    pat = r'const rootPressArc=(\[[^\]]+\]),rootPressProfile=(\[\[[^;]+\]\]);F.name='
    match = re.search(pat, s)
    if not match:
        raise ValueError("Environment: missing measured rail profile")
    arcs, profile = (json.loads(v) for v in match.groups())
    if len(arcs) != 46 or len(profile) != 46 or profile[0] != profile[-1]:
        raise ValueError("Environment: changed pressed-steel source shape")
    keep = _rdp(profile, list(range(20)))[:-1] + _rdp(profile, list(range(19,46)))
    def dump(data):
        return json.dumps([data[i] for i in keep], separators=(",",":"))
    return _once(s, match[0], "const rootPressArc="+dump(arcs)+",rootPressProfile="+dump(profile)+";F.name=")


def patch(s):
    s = _compact_profile(s)
    # The four rows touching either end are consulted repeatedly during exact
    # normal reconstruction. Mesh positions, triangle winding, summation order
    # and edge normals are unchanged: only immutable neighborhood reuse differs.
    s = _once(s,
        "lookup=new Map(),cache=new Map(),edgeVertices=new Map();let refined=0;",
        """lookup=new Map(),cache=new Map(),edgeVertices=new Map();let refined=0;
 const astraLo=cell*64,astraHi=astraLo+64,astraSeams=new Map();
 const astraQuad=(station,column)=>{
   if(station!==astraLo-2&&station!==astraLo&&station!==astraHi-2&&station!==astraHi)
      return rootGroundQuad(n,station,column,cache);
   const key=(station-astraLo+2)*rootGroundProfile.length+column;
   let out=astraSeams.get(key);
   if(out===undefined){out=rootGroundQuad(n,station,column,cache);astraSeams.set(key,out)}
   return out;
 };""")
    s = _once(s, "let q=rootGroundQuad(n,s,j,cache);refined+=", "let q=astraQuad(s,j);refined+=")
    s = _once(s, "for(const tri of rootGroundQuad(n,s,j,cache).tri){if(!tri.some", "for(const tri of astraQuad(s,j).tri){if(!tri.some")

    # Solid stamped channel post with folded flanges. The centre mounting head
    # bears on the valley; two seam heads meet the measured double-wave crests.
    # The four-metre post array remains the only draw call for these parts.
    s = _once(s, "let ee=new wu(.047,.046,.025,12);", """const astraRailPost=(()=>{
 const pos=[],uv=[],idx=[];
 const face=(points)=>{
   const base=pos.length/3;
   for(let i=0;i<points.length;i++){
      const p=points[i];pos.push(...p);uv.push(i===0||i===3?0:1,i<=1?0:1);
   }
   for(let i=1;i+1<points.length;i++)idx.push(base,base+i,base+i+1);
 };
 const sect=[[-.046,-.060],[.047,-.060],[.047,.060],[-.046,.060],[-.046,.053],[.040,.053],[.040,-.053],[-.046,-.053]];
 for(let i=0;i<8;i++){const [x,z]=sect[i],[a,b]=sect[(i+1)%8];face([[x,-.4,z],[x,.4,z],[a,.4,b],[a,-.4,b]])}
 const top=(x,z,a,b)=>face([[x,.4,z],[x,.4,b],[a,.4,b],[a,.4,z]]);
 top(.040,-.060,.047,.060);top(-.046,-.060,.040,-.053);top(-.046,.053,.040,.060);
 // Hex shoulders, no enclosed rear caps or internal intersections.
 for(const [rear,front,y,z,r] of [[.044,.071,.195,0,.016],[.104,.116,.113,.065,.013],[.104,.116,.277,-.065,.013]]){
   const ring=x=>Array.from({length:6},(_,i)=>[x,y+r*Math.cos(i*Math.PI/3),z+r*Math.sin(i*Math.PI/3)]);
   const a=ring(rear),b=ring(front);face(b);
   for(let i=0;i<6;i++){const j=(i+1)%6;face([a[i],a[j],b[j],b[i]])}
 }
 const mesh=new xo();mesh.setAttribute("position",new q(pos,3));mesh.setAttribute("uv",new q(uv,2));mesh.setIndex(idx);mesh.computeVertexNormals();
 mesh.userData.keepAcrossRoadCells=true;mesh.name="Astra rolled channel post and lap fasteners";return mesh;
})();
let ee=new wu(.047,.046,.025,12);""")
    s = _once(s, "r===2?ee:r===1?L:new Su(.09,.8,.105)", "r===2?ee:r===1?L:astraRailPost")
    s = _once(s, "s.rotation.y=Math.atan2(d.x,d.z),s.updateMatrix(),o.setMatrixAt(c++,s.matrix)",
        """s.rotation.y=Math.atan2(d.x,d.z);if(r===0){
 // Author the post in a single frame (+X faces the carriageway). Orient
 // per road side using the surveyed surface, rather than negative scales.
 const inner=n(a,l-i*.25),toward=(inner.x-u.x)*Math.cos(s.rotation.y)-(inner.z-u.z)*Math.sin(s.rotation.y);
 if(toward<0)s.rotation.y+=Math.PI;
 }s.updateMatrix(),o.setMatrixAt(c++,s.matrix)""")
    # Stable, subpixel-filtered lip at each panel lap. vrS.y is the measured
    # centreline station in metres. Suppress marks when their width is unresolved.
    s = _once(s, "float exposure=smoothstep(.41,.76,vrH);roughnessFactor=",
        """float astraStation=vrS.y;
 float astraDelta=mod(astraStation+2.0,4.0)-2.0;
 float astraFoot=max(.001,fwidth(astraStation));
 float astraSeam=(1.0-smoothstep(.001,.004+astraFoot,abs(astraDelta)))*min(1.0,.006/astraFoot);
 diffuseColor.rgb*=1.0-.29*astraSeam;
 float exposure=smoothstep(.41,.76,vrH);roughnessFactor=""")
    # Concrete recess at each edge is 21 mm below the lip. Grate frames now
    # overlap both load-bearing shoulders; previous frames ended in the void.
    # Cast width .61 m; all bars are part of the existing merged grid prototype.
    s = _once(s, "for(let e of[-.227,.227])O(e,-.01,0,.023,.04,.72);for(let e of[-.35,.35])O(0,-.01,e,.475,.038,.021);for(let e=0;e<11;e++)O(-.193+e*.0386,-.014,0,.008,.04,.68);for(let e of[-.221,0,.221])O(0,-.023,e,.432,.011,.009)",
        "for(let e of[-.291,.291])O(e,-.010,0,.024,.020,.72);for(let e of[-.349,.349])O(0,-.010,e,.562,.020,.022);for(let e=0;e<14;e++)O(-.26+e*.040,-.016,0,.007,.032,.676);for(let e of[-.224,0,.224])O(0,-.028,e,.555,.010,.009)")
    s = _once(s, "[[4.545,-.013],[4.611,-.013],[4.645,-.223],[4.677,-.239],[5.055,-.239],[5.094,-.218],[5.132,-.028],[5.193,-.028]]",
        "[[4.545,-.013],[4.565,-.013],[4.565,-.033],[4.612,-.033],[4.645,-.223],[4.677,-.239],[5.055,-.239],[5.094,-.218],[5.128,-.033],[5.175,-.033],[5.175,-.028],[5.193,-.028]]")
    # Correct the water cross-section against the real cast invert, using the
    # bounded road slope as a gravity proxy. A steep channel carries a thinner
    # ribbon; slow, flatter segments pool across the floor. Identical station
    # math on neighboring cells prevents a boundary lip in the water mesh.
    s = _once(s, "let y=e*64+t;if(o===\x60ground\x60)", """let y=e*64+t;if(o==="astra-water"){
 const lo=n(y-.50,4.87),hi=n(y+.50,4.87);
 const grade=Math.abs(hi.y-lo.y)/Math.max(.1,Math.hypot(hi.x-lo.x,hi.z-lo.z));
 const flat=1/(1+22*grade),waterDepth=.0035+.0235*flat*flat;
 h=-.239+waterDepth;
 const left=4.677-.032*Math.min(1,waterDepth/.016);
 const right=5.055+.039*Math.min(1,waterDepth/.021);
 m=v===0?left:right;
 }if(o===\x60ground\x60)""")
    s = _once(s, "r([[4.65,-.207],[5.09,-.207]],T,2)", 'r([[4.677,-.239],[5.055,-.239]],T,2,"astra-water")')
    return s

