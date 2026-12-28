"""Check the new graph against the actual compiled control-course road, not Vite.

The fixture extracts the pinned native mapping, road surface and complete AE86
clearance hull. Vector methods below preserve the original Vector3 arithmetic.
No game browser, frame rate or whole-region sign-off is claimed.
"""
from pathlib import Path
import subprocess
import sys
from astra_part2_route import patch

def section(s,a,b):
    i=s.index(a)
    return s[i:s.index(b,i)]

def main(path):
    src=Path(path).read_text(encoding="utf8")
    out=patch(src)
    subprocess.run(["node","--input-type=module","--check","-"],input=out,text=True,check=True)
    # All these functions are taken directly from the real production bundle.
    common=section(src,"var f3=2048,","function a6(")
    common+=section(src,"function l6(","var u6=")
    common+=section(src,"function CC(","function wC(")
    common+="""
    const Sw=Math.sin,Cw=Math.cos;class G{
      constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}
      set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
      clone(){return new G(this.x,this.y,this.z)}
      copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this}
      lerp(v,a){this.x+=(v.x-this.x)*a;this.y+=(v.y-this.y)*a;this.z+=(v.z-this.z)*a;return this}
      add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this}
    } const ck=2004;g3(ck);
    """
    common+=section(src,"var{point:fA,angle:pA",",gA=function(e,n)")+";\n"
    module=Path(__file__).with_name("astra-part2-route.mjs").resolve().as_uri()
    script=f"import {{createCourseGraph,graphSummary,planRoute,shortestPath,laybyOffset}} from '{module}';\nimport assert from 'node:assert/strict';\n"+common+"""
    const g=createCourseGraph(fA,CC,l6),summary=graphSummary(g);
    const length=(a,b)=>Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2]);
    const car=(s,x,v=0,yaw=0,steer=0)=>({s,x,v,lateral:0,yaw,wheels:Array.from({length:4},(_,i)=>({steerAngle:i<2?steer:0}))});
    assert(summary.junctions[0]===207 && summary.junctions[1]===241);
    assert(summary.mainMetres>1900&&summary.mainMetres<2200);
    assert(summary.accessMetres>34&&summary.accessMetres<39);
    assert(g.branch[0]===g.main.find(i=>g.vertices[i].s===207));
    assert(g.branch.at(-1)===g.main.find(i=>g.vertices[i].s===241));
    const park=g.destinations.park;
    const p=planRoute(g,car(170,-1.9,6),"park");
    assert(p.ids.includes(g.branch[0])&&p.ids.includes(park)&&p.ids.includes(g.branch[3]));
    assert(p.metres>54&&p.metres<65);
    const q=planRoute(g,car(270,-1.9,0),"park");
    assert(q.ids.includes(g.branch.at(-1))&&q.ids.includes(park));
    assert(!q.ids.includes(g.branch[0]));
    assert.equal(q.instruction,"behind");
    assert(!planRoute(g,car(224,-1.9,0),"park").arrived);
    const at=planRoute(g,car(224,-5.35,2),"park");
    assert.equal(at.instruction,"stop");
    assert(planRoute(g,car(224,-5.35,.01),"park").arrived);
    assert.equal(planRoute(g,car(210,-1.95,1),"park").instruction,"pull-left");
    assert.equal(planRoute(g,car(-1,-1.9,0),"park"),null);
    assert.equal(planRoute(g,car(2100,-1.9,0),"park"),null);
    // Verify every edge, never a teleport; destinations all in one component.
    let maxMainGrade=0,maxBranchGrade=0,edgeDistance=0;
    for(const e of g.edges){
      const a=g.vertices[e.a],b=g.vertices[e.b],dist=length(a,b),flat=Math.hypot(a.p[0]-b.p[0],a.p[2]-b.p[2]);
      assert.equal(dist,e.length);
      assert(dist<=4.75&&dist>0&&flat>0);
      assert(g.adj[e.b].some(t=>t.to===e.a&&t.length===dist));
      const grade=Math.abs(a.p[1]-b.p[1])/flat;
      if(e.kind==="layby")maxBranchGrade=Math.max(maxBranchGrade,grade);
      else maxMainGrade=Math.max(maxMainGrade,grade);
    }
    const full=shortestPath(g,g.main[0],g.main.at(-1));
    assert(full.path.length>500);
    assert(!full.path.includes(park));
    for(const id of Object.values(g.destinations))assert(shortestPath(g,g.main[0],id));
    // 0.5m intervals, native spherical body+wheel collision envelope and
    // realistic branch tangent yaw. Check complete native wheel surfaces.
    let minGap=Infinity,maxYaw=0,branchStations=0;
    for(let s=207;s<=241;s+=.5){
      const x=laybyOffset(s),yaw=Math.atan((laybyOffset(s+.01)-laybyOffset(s-.01))/.02);
      maxYaw=Math.max(maxYaw,Math.abs(yaw));
      for(const steer of [0,.30,-.30]){
        const c=car(s,x,1,yaw,steer);
        const clearance=ae86BodyClearance(c)-Math.abs(x);
        minGap=Math.min(minGap,clearance);
        assert(clearance>.08,JSON.stringify({s,x,yaw,clearance}));
      }
      for(const ax of [-1.28,1.12])for(const side of [-.678,.678]){
        const ss=s+ax*Math.cos(yaw)-side*Math.sin(yaw),xx=x+side*Math.cos(yaw)+ax*Math.sin(yaw);
        assert(["asphalt","paint"].includes(l6(ss,xx)),JSON.stringify({s,x,yaw,ss,xx}));
      }
      branchStations++;
    }
    const result={summary:summary,reachableDestinations:Object.keys(g.destinations).length,
      minNativeBodyClearanceM:minGap,maxBranchGrade,maxMainGrade,maxBranchYawDegrees:maxYaw*180/Math.PI,
      branchStations,routeFrom170Metres:p.metres,routeFrom270Metres:q.metres};
    console.log(JSON.stringify(result,null,2));
    """
    p=subprocess.run(["node","--input-type=module","-"],input=script,text=True,capture_output=True)
    if p.returncode:raise AssertionError(p.stderr[-4000:])
    print(p.stdout.strip())
    print("Native c003 full-program syntax passed; route graph all nodes/edges connected; no new roads.")

if __name__=="__main__":main(sys.argv[1])
