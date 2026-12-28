import {test} from "node:test";
import assert from "node:assert/strict";
import {buildVergeGrass,vergeVariant,installGrassWind} from "./astra-part2-botany.mjs";
const close=(a,b,eps=1e-9)=>Math.abs(a-b)<eps;
test("six distinct deterministic rooted meshes; all blades taper into real nondegenerate surfaces",()=>{
 const seen=new Set();
 for(let v=0;v<6;v++){
   const m=buildVergeGrass(v);
   assert.deepEqual(buildVergeGrass(v),m);
   assert.ok(m.bladeCount>=45 && m.bladeCount<=52);
   assert.equal(m.position.length/3,m.color.length/3);
   assert.equal(m.position.length/3,m.uv.length/2);
   assert.equal(m.position.length/3,m.bladeCount*19);
   assert.equal(m.indices.length/3,m.bladeCount*22);
   assert.ok(m.color.every(x=>Number.isFinite(x)&&x>0&&x<1));
   assert.ok(m.roots.every(p=>p[1]<=0&&p[1]>=-.01));
   const at=i=>m.position.slice(i*3,i*3+3);
   const y=m.position.filter((_,i)=>i%3===1);
   assert.ok(Math.min(...y)>-.03 && Math.max(...y)<1.17);
   assert.ok(Math.max(...y)>.65);
   for(let i=0;i<m.indices.length;i+=3){
     const[a,b,c]=m.indices.slice(i,i+3).map(at);
     assert.ok(a.every(Number.isFinite)&&b.every(Number.isFinite)&&c.every(Number.isFinite));
     const u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]);
     assert.ok(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])>1e-8);
   }
   // At least three non-coplanar coordinates on each leaf, a folded midrib.
   const [a,b,c,d]=[0,1,2,4].map(at),u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]),r=d.map((x,k)=>x-a[k]);
   assert.ok(Math.abs((u[1]*w[2]-u[2]*w[1])*r[0]+(u[2]*w[0]-u[0]*w[2])*r[1]+(u[0]*w[1]-u[1]*w[0])*r[2])>1e-9);
   seen.add(m.position.slice(0,12).join(","));
 }
 assert.equal(seen.size,6);
});
test("location-derived growth patches are deterministic, non-repeating, bounded",()=>{
 const samples=new Set();
 for(let i=0;i<1000;i++){
   const x=7.1+Math.sin(i*.012)*23,z=i*.91;
   const a=vergeVariant(x,z);assert.deepEqual(a,vergeVariant(x,z));
   assert.ok(a.width>=.88&&a.width<=1.10);
   assert.ok(a.height>=.82&&a.height<=1.12);
   samples.add(a.variant);
 }
 assert.equal(samples.size,6);
});
test("depth and visible vertex hooks share exactly the same rooted deformation",()=>{
 const mat=()=>({onBeforeCompile(s){s.prior=true;},customProgramCacheKey(){return "old";}});
 const vertex="#include <beginnormal_vertex>\n#include <begin_vertex>";
 const s={uniforms:{},vertexShader:vertex,fragmentShader:"#include <map_fragment>"};
 const d={uniforms:{},vertexShader:vertex,fragmentShader:""};
 const time={value:0};
 installGrassWind(mat(),time,true).onBeforeCompile(s);
 installGrassWind(mat(),time,false).onBeforeCompile(d);
 assert.equal(s.uniforms.uVergeWindTime,d.uniforms.uVergeWindTime);
 const bend="transformed.xz+=vergeBend()*vergeHeight*vergeHeight;";
 assert.ok(s.vertexShader.includes(bend)&&d.vertexShader.includes(bend));
 assert.ok(s.vertexShader.includes("objectNormal.y-="));
 assert.ok(s.fragmentShader.includes("diffuseColor.rgb"));
 assert.ok(s.prior&&d.prior);
});

