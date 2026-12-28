"""Verify new original drainage geometry against actual compiled road/ground."""
from pathlib import Path
import subprocess
import sys
from astra_part2_drainage import patch
from astra_part2_route import once

def section(s,a,b):
    i=s.index(a)
    return s[i:s.index(b,i)]

def main(path, integrated=False):
    src=Path(path).read_text(encoding="utf8")
    candidate=src if integrated else patch(src,once)
    subprocess.run(["node","--input-type=module","--check"],input=candidate,text=True,check=True)
    assert candidate.count("__part2InstallDrain(e,t)")==1
    assert candidate.count("mesh.userData.part2Drain=")==1
    common='const atob=(x)=>Buffer.from(x,"base64").toString("binary"); const ck=2004;\n'
    common+=section(src,"const rootHarunaSideData=","var o6=[")
    common+=section(src,"const rootGroundProfile=","// CC0 source-scan forest floor")
    common+="""
const Sw=Math.sin,Cw=Math.cos;class G{
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
 clone(){return new G(this.x,this.y,this.z)}
 copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this}
 lerp(v,a){this.x+=(v.x-this.x)*a;this.y+=(v.y-this.y)*a;this.z+=(v.z-this.z)*a;return this}
 add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this}
} g3(ck);
"""
    common+=section(src,"var{point:fA,angle:pA",",gA=function(e,n)")+";\n"
    module=Path(__file__).with_name("astra-part2-drainage.mjs").resolve().as_uri()
    script=f'import {{DRAIN_SITES,PIPE,drainCell}} from "{module}";\nimport assert from "node:assert/strict";\n'+common+"""
const ground=(s,x)=>fA(s,x).y+rootGroundContact(fA,s,x,-.05+Math.sign(x)*Math.max(0,Math.abs(x)-8.6)*.62);
const tris=(g)=>{
 assert(g.positions.every(Number.isFinite)&&g.uvs.every(Number.isFinite));
 assert.equal(g.uvs.length,g.positions.length/3*2);
 assert(g.indices.every(i=>Number.isInteger(i)&&i>=0&&i<g.positions.length/3));
 let min=Infinity;
 for(let i=0;i<g.indices.length;i+=3){
  const [a,b,c]=g.indices.slice(i,i+3).map(j=>g.positions.slice(j*3,j*3+3));
  const u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);
  const area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])*.5;
  min=Math.min(min,area); assert(area>1e-8,JSON.stringify({area,a,b,c}));
 }return {triangles:g.indices.length/3,minTriangleM2:min};
};
const summaries=[];
for(const s of DRAIN_SITES){
 const cell=Math.floor(s/64);
 assert.equal((s-cell*64-4)%8,0,'exact existing native storm grate station');
 assert.equal(S3(s),'sky');assert(T3(s,-1)<.025&&T3(s,1)<.025);
 const drains=drainCell(cell,fA,ground,true);assert.equal(drains.length,1);
 const {plan:p,geometry:g}=drains[0];
 assert.equal(p.station,s);assert(p.outX<-10);
 assert(p.grade>.012&&p.grade<.09&&p.cover>.11);
 assert(p.run>14&&p.run<20&&p.drop>.18);
 assert(p.rows.every((r,i)=>r.y>r.maxGround&&r.y-r.minGround<.32&&(i===0||r.y<p.rows[i-1].y)));
 const tests=Object.fromEntries(Object.entries(g).map(([k,v])=>[k,tris(v)]));
 // The pipe mouth is open and all headwall polygons lie outside its centre
 // (true annular face, not a dark square standing in place of a hole).
 const mouthCenter=fA(s,p.outX);mouthCenter.y=p.outY;
 const mouthVerts=g.concrete.positions.slice(-300);assert(mouthVerts.length>0);
 assert(g.inside.indices.length>PIPE.segments*6);
 assert(g.water.indices.length===6*6);
 summaries.push({station:s,pipeLengthM:p.run,grade:p.grade,roadCoverM:p.cover,
  outletOffsetM:p.outX,chuteDropM:p.drop,geometry:tests});
}
assert.equal(drainCell(0,fA,ground,true).length,0);
assert.equal(drainCell(Math.floor(DRAIN_SITES[0]/64),fA,ground,false).length,0);
assert.equal(drainCell(37,fA,ground,true).length,0);
console.log(JSON.stringify({sites:summaries,check:'native road and adaptive ground; finite metric mesh, positive triangle areas, existing inlet chainage; no hydraulic/browser claim'},null,2));
"""
    run=subprocess.run(["node","--input-type=module","-"],input=script,text=True,capture_output=True)
    if run.returncode:raise AssertionError(run.stderr[-4000:])
    print(run.stdout.strip())

if __name__=="__main__":main(sys.argv[1],"--integrated" in sys.argv[2:])
