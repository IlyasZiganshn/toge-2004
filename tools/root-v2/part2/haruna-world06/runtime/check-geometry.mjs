// Independent CPU geometry contract on built W05/W06 assets.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const args=process.argv.slice(2),[b,d]=await Promise.all(args.map(async q=>{const dir=path.resolve(q),data=JSON.parse(fs.readFileSync(path.join(dir,'haruna-road.json'))),mod=await import(pathToFileURL(path.join(dir,'haruna-network.mjs')));return{mod,dir,data,net:mod.buildJunction(data)}}));
const B=b.net,D=d.net,first=B.triangles.length;
assert.deepEqual(b.data.edges,d.data.edges.slice(0,5));assert.deepEqual(b.data.nodes,d.data.nodes.slice(0,b.data.nodes.length));
for(const key of ['indices','slots','positions','colors','uv'])assert.deepEqual(B[key],D[key].slice(0,B[key].length),'Unchanged road attribute '+key);
assert.deepEqual(B.triangles,D.triangles.slice(0,first));
const key=m=>m.p[0][0]+','+m.p[0][2],remaining=new Set(D.marks.map(key)),removedMark=B.marks.filter(m=>!remaining.has(key(m)));const j=D.circuit;
for(const m of removedMark)assert(m.color[0]===.84&&Math.hypot(m.p[0][0]-j.origin[0],m.p[0][2]-j.origin[2])<27);
const eps=1e-6,owners=new Map(),adj=new Map(),bins=new Map(),grades={},newPaths=new Set(['shore-west','shore-circuit']);let tests=0,overlaps=0,wrong=0,maxGrade=0,poses=0,wheels=0,bankClear=0;const failures=[];
function overlap(a,b){for(const ar of [a,b])for(let i=0;i<3;i++){const p=ar[i],q=ar[(i+1)%3],dx=p[2]-q[2],dz=q[0]-p[0],dot=v=>(v[0]-p[0])*dx+(v[2]-p[2])*dz,aa=a.map(dot),bb=b.map(dot);
 if(Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))<=eps*Math.hypot(dx,dz))return false}return true}
for(let i=0;i<D.triangles.length;i++){const tr=D.triangles[i],P=[tr.A,tr.B,tr.C],I=D.indices.slice(3*i,3*i+3);assert(tr.det<-1e-7);
 for(let k=0;k<3;k++){const a=I[k],b=I[(k+1)%3],id=Math.min(a,b)+','+Math.max(a,b);const v=owners.get(id)||[];v.push(tr.id);assert(v.length<=2);owners.set(id,v);if(!adj.has(a))adj.set(a,[]);adj.get(a).push(b)}
 const ids=new Set();for(let x=Math.floor(Math.min(...P.map(p=>p[0]))/12);x<=Math.floor(Math.max(...P.map(p=>p[0]))/12);x++)for(let z=Math.floor(Math.min(...P.map(p=>p[2]))/12);z<=Math.floor(Math.max(...P.map(p=>p[2]))/12);z++){let key=x+','+z;if(!bins.has(key))bins.set(key,[]);const v=bins.get(key);if(i>=first)for(const n of v){if(ids.has(n))continue;ids.add(n);const o=D.triangles[n];if(overlap(P,[o.A,o.B,o.C])){overlaps++;if(failures.length<10)failures.push([i,n,tr.id,o.id])}} v.push(i)}
 if(i<first)continue;
 const [p,q,r]=P,ux=q[0]-p[0],uz=q[2]-p[2],vy=r[1]-p[1],uy=q[1]-p[1],vx=r[0]-p[0],vz=r[2]-p[2];
 const gx=(uy*vz-vy*uz)/tr.det,gz=(ux*vy-vx*uy)/tr.det;const grade=Math.hypot(gx,gz);
 grades[tr.id]=Math.max(grades[tr.id]||0,grade);maxGrade=Math.max(maxGrade,grade);
 for(const v of [.11,.30,.79]){const w=(1-v)*.43;const c=p.map((a,k)=>a*(1-v-w)+q[k]*v+r[k]*w),hit=D.hit(c[0],c[2]);tests++;if(!hit||Math.abs(hit.y-c[1])>1e-6||Math.hypot(hit.normalX-gx,hit.normalZ-gz)>1e-6)wrong++;
 }
}
for(const spec of j.joins){for(let i=1;i<spec.ids.length;i++){const a=spec.ids[i-1],b=spec.ids[i],ids=owners.get(Math.min(a,b)+','+Math.max(a,b));assert.deepEqual(ids.slice().sort(),(spec.node==='shore-west'?[spec.arm,'shore-west']:[spec.arm,'shore-circuit']).sort());bankClear++}}
const seen=new Set([0]),queue=[0];for(let i=0;i<queue.length;i++)for(const v of adj.get(queue[i])||[])if(!seen.has(v)){seen.add(v);queue.push(v)}assert.equal(seen.size,D.positions.length/3);
for(const a of D.arms){for(let s=3;s<a.length-3;s+=.5)for(const dir of [-1,1]){const f=a.frame(s),p=D.sample(a,s,-1.15*dir),q={x:p[0],z:p[2],heading:f.h+(dir<0?Math.PI:0)};assert(d.mod.footprint(D,q),a.id+':'+s);poses++;for(const offset of [-.6775,.6775])for(const along of [-1.28,1.12]){assert(D.hit(...d.mod.worldPoint(q,along,offset)));wheels++}}}
const ab=D.byId,graph=D.topology;assert.equal(graph.length,7);const nodes=new Set(graph.flatMap(e=>[e.from,e.to]));assert.equal(graph.length-nodes.size+1,1);
assert(Math.abs(graph.reduce((n,e)=>n+Math.abs(e.s1-e.s0),0)-d.data.uniqueHorizontalM)<.003);
const summary={oldTriangles:first,unchangedOldTriangles:first,newTriangles:D.triangles.length-first,newRoadKm:ab['shore-circuit'].length/1000,graphEdges:graph.length,graphVertices:nodes.size,cycleRank:1,existingOuterMarkSectionsRemoved:removedMark.length,westCollar:j.areaCut,indexWelds:bankClear,connectedRoadVertexCount:seen.size,barycentricProbes:tests,wrongContact:wrong,overlapPairs:overlaps,overlapExamples:failures,vehiclePoses:poses,geometryWheelProbes:wheels,maxGradeByNewSurface:grades};console.log(JSON.stringify(summary,null,2));
assert.equal(overlaps,0,'New projected overlaps');assert.equal(wrong,0);assert(maxGrade<.20,'physics surface exceeds 20%');
