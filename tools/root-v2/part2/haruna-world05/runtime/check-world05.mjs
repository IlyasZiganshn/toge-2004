// Compare complete, stamped World 04 and candidate native assets. No browser.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const [old,dir]=process.argv.slice(2),load=(d,n)=>JSON.parse(fs.readFileSync(path.resolve(d,n))),imp=(d,n)=>import(pathToFileURL(path.resolve(d,n)));
const [w4,w5]=await Promise.all([imp(old,'haruna-network.mjs'),imp(dir,'haruna-network.mjs')]);const od=load(old,'haruna-road.json'),d=load(dir,'haruna-road.json'),base=w4.buildJunction(od),net=w5.buildJunction(d);
const metric=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),eps=1e-6,se=net.secondary,oldLake=base.byId.lake;
assert.deepEqual(od.edges.map(e=>e.points),d.edges.slice(0,3).map(e=>e.points));assert.deepEqual(net.origin,base.origin);
const sig=t=>JSON.stringify([t.id,t.slot,t.A,t.B,t.C]),exist=new Set(net.triangles.map(sig)),adj=new Map(),owners=new Map(),bins=new Map(),added=new Set(['r28east','r28north','junction28']);let overlapPairs=0;
const sector=(v)=>Math.floor(v/12),plane=(a,b,c)=>{
 let ux=b[0]-a[0],uz=b[2]-a[2],uy=b[1]-a[1],vx=c[0]-a[0],vz=c[2]-a[2],vy=c[1]-a[1],det=ux*vz-uz*vx;
 return {det,gx:(uy*vz-uz*vy)/det,gz:(ux*vy-uy*vx)/det}};
const removed=base.triangles.filter(t=>!exist.has(sig(t))),keep=base.triangles.length-removed.length,pr=oldLake.frame(se.incomingStation),u=[Math.sin(pr.h),-Math.cos(pr.h)];
assert(removed.length>0&&removed.every(t=>t.id==='lake'&&[t.A,t.B,t.C].every(p=>(p[0]-pr.p[0])*u[0]+(p[2]-pr.p[2])*u[1]>-1e-6)));
const areas=[],peaks={},worst=[],checkHits=[.13,.35,.77],badHits=[];let samples=0;
function cross(a,b){for(const t of [a,b])for(let j=0;j<3;j++){
 const p=t[j],q=t[(j+1)%3],dx=p[2]-q[2],dz=q[0]-p[0],v=k=>k[0]*dx+k[2]*dz,A=a.map(v),B=b.map(v);
 if(Math.min(Math.max(...A),Math.max(...B))-Math.max(Math.min(...A),Math.min(...B))<=eps*Math.hypot(dx,dz))return false}return true}
for(let i=0;i<net.triangles.length;i++){
 const t=net.triangles[i],P=[t.A,t.B,t.C],{det,gx,gz}=plane(...P);assert(det< -1e-7);areas.push(-det/2);
 const grade=Math.hypot(gx,gz);peaks[t.id]=Math.max(grade,peaks[t.id]||0);if(grade>.2)worst.push([t.id,i,grade]);
 for(let j=0;j<3;j++){const a=net.indices[3*i+j],b=net.indices[3*i+(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
  const owner=owners.get(k)||[];owner.push(t.id);assert(owner.length<=2,k);owners.set(k,owner);
  if(!adj.has(a))adj.set(a,new Set());adj.get(a).add(b)}
 let seen=new Set;for(let x=sector(Math.min(...P.map(p=>p[0])));x<=sector(Math.max(...P.map(p=>p[0])));x++)for(let z=sector(Math.min(...P.map(p=>p[2])));z<=sector(Math.max(...P.map(p=>p[2])));z++){
 const k=x+','+z,bin=bins.get(k)||[];for(const j of bin){if(seen.has(j))continue;seen.add(j);const other=net.triangles[j];if(!added.has(t.id)&&!added.has(other.id))continue;
  if(cross(P,[other.A,other.B,other.C])){if(overlapPairs<5)console.error('overlap',i,j,t.id,other.id);overlapPairs++}}
 bin.push(i);bins.set(k,bin)}
 for(const f of checkHits){const w=(1-f)*.49,x=t.A[0]*(1-f-w)+t.B[0]*f+t.C[0]*w,z=t.A[2]*(1-f-w)+t.B[2]*f+t.C[2]*w,h=net.hit(x,z);
 assert(h);if(Math.abs(h.y-(t.A[1]+gx*(x-t.A[0])+gz*(z-t.A[2])))>1e-6||Math.hypot(gx-h.normalX,gz-h.normalZ)>1e-6)badHits.push(i);samples++}
}
console.error('geometry',JSON.stringify({peaks,worst:worst.slice(0,5),overlapPairs,badHits:badHits.slice(0,5),removed:removed.length,keep}));
assert.equal(overlapPairs,0);assert.equal(badHits.length,0);assert(!worst.length,'grade >20%');assert(peaks.junction28<=.12);
const vis=new Set([0]),q=[0];for(let j=0;j<q.length;j++)for(const v of adj.get(q[j])||[])if(!vis.has(v)){vis.add(v);q.push(v)}assert.equal(vis.size,net.positions.length/3);
for(const m of se.joins)for(let i=1;i<m.ring.length;i++){const a=m.ring[i-1],b=m.ring[i];assert.deepEqual(owners.get(Math.min(a,b)+','+Math.max(a,b)).sort(),[m.a,'junction28'].sort())}
let poses=0,wheels=0;for(const a of net.arms)for(let s=3;s<a.length-3;s+=.5)for(let sign of [-1,1]){
 const h=a.frame(s),c=net.sample(a,s,-1.2*sign),pose={x:c[0],z:c[2],heading:h.h+(sign<0?Math.PI:0)};
 assert(w5.footprint(net,pose),a.id+' '+s+' '+sign);
 for(const l of [-.6775,.6775])for(const f of [-1.28,1.12]){assert(net.hit(...w5.worldPoint(pose,f,l)));wheels++}poses++;
}
// Positive-area coverage of *every* removed triangle, in a local metric chart.
// Polygon clipping (not merely point sampling) proves old save positions, even
// at the former shoulder, are not lost by the graded-apron replacement.
const xy=t=>[t.A,t.B,t.C].map(p=>[p[0]-se.origin[0],p[2]-se.origin[2]]);
const area=P=>Math.abs(P.reduce((v,a,i)=>{const b=P[(i+1)%P.length];return v+a[0]*b[1]-a[1]*b[0]},0))/2;
function intersection(P,Q){let out=P.slice();for(let i=0;i<3;i++){
 const p=Q[i],q=Q[(i+1)%3],side=v=>(v[1]-p[1])*(q[0]-p[0])-(v[0]-p[0])*(q[1]-p[1]),h=[];
 for(let j=0;j<out.length;j++){const a=out[j],b=out[(j+1)%out.length],u=side(a),v=side(b);if(u<0)h.push(a);
 if((u<0)!==(v<0)){const t=u/(u-v);h.push(a.map((x,k)=>x+t*(b[k]-x)))}}
 out=h}return area(out)}
const apron=net.triangles.filter(t=>t.id==='junction28').map(xy);let lost=0,maxLost=0,totalCover=0;
for(const t of removed){const P=xy(t),A=area(P),covered=apron.reduce((n,Q)=>n+intersection(P,Q),0);totalCover+=A;lost+=Math.max(0,A-covered);maxLost=Math.max(maxLost,A-covered)}
assert(maxLost<1e-7&&lost<1e-5,'Former driveable cap not covered '+JSON.stringify({maxLost,lost}));
let oldCovered=0;for(const t of removed)for(let k=0;k<=10;k++)for(let j=0;j<=10-k;j++){const u=k/10,v=j/10,p=t.A.map((n,h)=>n*(1-u-v)+t.B[h]*u+t.C[h]*v);assert(net.hit(p[0],p[2]),'old v1 XY no longer driveable '+p);oldCovered++}
console.log(JSON.stringify({method:'Independent indexed topology, SAT interior overlap test, barycentric height & gradient including native 5-arm sampler, legacy face XY/height/color-slot identity, dense clipped old-cap save XY and full bidirectional vehicle hull & wheel envelope, CPU only.',totalFaces:net.triangles.length,legacyFaces:base.triangles.length,unchangedFaces:keep,removedOldTerminalFaces:removed.length,clippedMetres:se.cuts,peakGradeByArm:peaks,junctionWelds:se.joins.length*4,components:1,overlapPairs,smallestProjectedArea:Math.min(...areas),barycentricProbes:samples,legacyTerminalAreaM2:totalCover,uncoveredOldAreaM2:lost,legacyTerminalXYProbes:oldCovered,vehiclePoses:poses,geometricWheelContacts:wheels},null,2));
