// Check exact W04 lattice and independently probe the source-conditioned road
// cross sections, existing bridge, house, and connected tile seams.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const [old,dir]=process.argv.slice(2),json=(r,k)=>JSON.parse(fs.readFileSync(path.join(r,k))),imp=(r,k)=>import(pathToFileURL(path.resolve(r,k))),sha=s=>createHash('sha256').update(s).digest('hex');
const load=async(r,prev)=>{const [n,g,b,ex,em]=await Promise.all(['haruna-network.mjs','haruna-runtime.mjs','bridge/bridge.mjs',prev?'world04-ground.mjs':'world05-ground.mjs','ecology/layout.mjs'].map(k=>imp(r,k)));const data=json(r,'haruna-road.json'),grid=json(r,'terrain-grid.json'),net=n.buildJunction(data),bridge=b.createBridge(net),ground=ex.buildExtensionGround(net,grid,bridge,g.buildGround,g.terrainSample);
 let lake;if(!prev){const l=await imp(r,'lake/haruna-lake.mjs');lake=l.createLake(json(r,'lake/haruna-lake.json'),data.origin);lake.validate(net,grid);for(const t of ground.tiles)lake.conditionGround(t.ground)}
 return {net,ground,bridge,grid,lake,house:g.planHouse(net,ground),ecology:em}};
const a=await load(old,true),b=await load(dir,false);
const parts=(e)=>sha(JSON.stringify(e.bridge.buildParts(e.ground.bridgeGround).batches.map(m=>[m.name,m.pos,m.idx])));assert.equal(parts(a),parts(b));assert.deepEqual(a.house,b.house);
const arcs=[b.net.byId.r28east,b.net.byId.r28north],legacy=b.net.byId.lake,changed=[legacy.p.filter((p,i)=>legacy.d[i]>=b.net.secondary.incomingStation-4),...arcs.map(a=>a.p)];
const distTo=(x,z,lines,limit=40)=>{let best=Infinity;for(const line of lines)for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];if(x<Math.min(a[0],b[0])-limit||x>Math.max(a[0],b[0])+limit||z<Math.min(a[2],b[2])-limit||z>Math.max(a[2],b[2])+limit)continue;const dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz)));best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t))}return best};
// The contour-constrained ground may replace *only* cells actually crossed
// by the independent licensed shoreline. Keep every old lattice coordinate
// as an identical XZ prefix, and preserve all other old triangles by index.
// Heights outside the 76 m dry-bank feather and corridor remain bit exact.
const ring=json(dir,'lake/haruna-lake.json').ring.map(([x,n])=>[x,-n]),lines=ring.map((q,i)=>[q,ring[(i+1)%ring.length]]),
 turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),crosses=(a,b,c,d)=>{
   if(Math.max(a[0],b[0])+1e-8<Math.min(c[0],d[0])||Math.max(c[0],d[0])+1e-8<Math.min(a[0],b[0])||Math.max(a[1],b[1])+1e-8<Math.min(c[1],d[1])||Math.max(c[1],d[1])+1e-8<Math.min(a[1],b[1]))return false;
   return turn(a,b,c)*turn(a,b,d)<=1e-8&&turn(c,d,a)*turn(c,d,b)<=1e-8},
 within=(P,q)=>{const v=P.map((p,i)=>turn(p,P[(i+1)%3],q));return Math.min(...v)>=-1e-8||Math.max(...v)<=1e-8},
 touches=P=>lines.some(([c,d])=>within(P,c)||within(P,d)||P.some((a,i)=>crosses(a,P[(i+1)%3],c,d))),
 xz=(A,i)=>[A[3*i],A[3*i+2]],area=(A,idx)=>{let n=0;for(let i=0;i<idx.length;i+=3)n+=Math.abs(turn(xz(A,idx[i]),xz(A,idx[i+1]),xz(A,idx[i+2])))/2;return n},
 key=(idx,k)=>idx[k]+','+idx[k+1]+','+idx[k+2];
let equal=0,different=0,oldFacesKept=0,shoreFacesReplaced=0,shoreVerticesAppended=0,maxReplacedSpan=0,maxAreaError=0,maxSamplerDelta=0,remeshProbes=0,oldTriangleGeometryIdentical=0,maxChangedDryDistance=0;
for(const t of a.ground.tiles){
 const u=b.ground.tiles.find(u=>['x0','x1','n0','n1'].every(k=>u[k]===t[k]));assert(u,'World 04 ground tile footprint changed');
 const A=t.ground.pos,B=u.ground.pos,T=t.ground.idx,U=u.ground.idx;assert(B.length>=A.length&&B.length%3===0);
 for(let i=0;i<A.length;i+=3){
  assert.equal(A[i],B[i]);assert.equal(A[i+2],B[i+2]);if(A[i+1]===B[i+1]){equal++;continue}different++;
  const d=b.lake.signed(A[i],A[i+2]);if(d<76){maxChangedDryDistance=Math.max(maxChangedDryDistance,d);continue}
  assert(distTo(A[i],A[i+2],changed)<28,'Unrelated W04 ground changed at '+[A[i],A[i+2]])}
 for(let i=A.length;i<B.length;i+=3){assert(Math.abs(b.lake.signed(B[i],B[i+2]))<9+1e-5,'Unrelated extra mesh vertex');shoreVerticesAppended++}
 const fresh=new Set();for(let k=0;k<U.length;k+=3)fresh.add(key(U,k));assert.equal(fresh.size,U.length/3,'Duplicate indexed ground triangles');
 for(let k=0;k<T.length;k+=3){
  if(fresh.delete(key(T,k))){oldFacesKept++;if([T[k],T[k+1],T[k+2]].every(i=>A[i*3+1]===B[i*3+1]))oldTriangleGeometryIdentical++;continue}
  const P=T.slice(k,k+3).map(i=>xz(A,i));assert(touches(P),'Replaced W04 triangle not intersected by mapped shoreline '+P);shoreFacesReplaced++;
  maxReplacedSpan=Math.max(maxReplacedSpan,...P.map((p,i)=>Math.hypot(p[0]-P[(i+1)%3][0],p[1]-P[(i+1)%3][1])));
 }
 for(let k=0;k<U.length;k+=3){
  if(!fresh.has(key(U,k)))continue;
  const I=U.slice(k,k+3),P=I.map(i=>xz(B,i));assert(I.every(i=>Math.abs(b.lake.signed(B[3*i],B[3*i+2]))<9+1e-6));
  for(const W of [[.27,.31,.42],[.7,.17,.13]]){
   const x=W.reduce((n,w,i)=>n+w*P[i][0],0),z=W.reduce((n,w,i)=>n+w*P[i][1],0),y=W.reduce((n,w,i)=>n+w*B[3*I[i]+1],0);
   const e=Math.abs(y-u.ground.at(x,z));maxSamplerDelta=Math.max(maxSamplerDelta,e);assert(e<.00001,'Rendered/ground sampler disagreement '+e);remeshProbes++;
  }
 }
 const d=Math.abs(area(A,T)-area(B,U));maxAreaError=Math.max(maxAreaError,d);assert(d<.0001,'Old tile coverage changed '+d);
}
let joints=0,seamChecks=0,maxGap=0;for(let i=0;i<b.ground.tiles.length;i++)for(const v of b.ground.tiles.slice(i+1)){const u=b.ground.tiles[i],x0=Math.max(u.x0,v.x0),x1=Math.min(u.x1,v.x1),n0=Math.max(u.n0,v.n0),n1=Math.min(u.n1,v.n1);if(x1<x0||n1<n0||(x1===x0&&n1===n0))continue;const count=Math.ceil(Math.max(x1-x0,n1-n0));joints++;for(let k=0;k<=count;k++){let x=x0+(x1-x0)*k/count,z=-n0-(n1-n0)*k/count;maxGap=Math.max(maxGap,Math.abs(u.ground.at(x,z)-v.ground.at(x,z)));seamChecks++}}
assert(maxGap<.00002,'Tile seam '+maxGap);
let minMargin=Infinity,maxCut=0,probes=0;for(const t of b.net.triangles){for(const [u,v] of [[0,0],[1,0],[0,1],[.25,.5],[.70,.24]]){const p=t.A.map((n,k)=>n*(1-u-v)+t.B[k]*u+t.C[k]*v),d=p[1]-b.ground.at(p[0],p[2]);assert(d>.005,'Soil above pavement '+JSON.stringify({p,d,id:t.id}));minMargin=Math.min(minMargin,d);maxCut=Math.max(maxCut,d);probes++}}
let forest;if(process.argv.includes('--forest')){const get=e=>e.ecology.planEcology({net:e.net,grid:e.grid,ground:e.ground,house:e.house,exclude:(x,z,r)=>e.bridge.contains(x,z,r)||!!e.lake?.blocked(x,z,r)}),oldPlants=get(a),newPlants=get(b),byId=new Map(newPlants.map(o=>[o.id,o]));assert.equal(byId.size,newPlants.length);let same=0,diff=0;
 for(const o of oldPlants){const fresh=byId.get(o.id);if(JSON.stringify(fresh)===JSON.stringify(o)){same++;continue}diff++;if(!b.lake.blocked(o.x,o.z,o.r+80)&&distTo(o.x,o.z,changed)>38){console.error('Unrelated plant changed',o,fresh);throw Error('W04 planting drift')}}
 const waterIntrusions=newPlants.filter(o=>b.lake.blocked(o.x,o.z,o.r)).length;assert.equal(waterIntrusions,0);
 forest={world04:oldPlants.length,world05:newPlants.length,bitIdentical:same,onlyNearWaterOrNewRoad:diff,waterIntrusions}};
console.log(JSON.stringify({method:'Native rendered terrain tiles + actual lake-shore conditioning against physical road. No graphics/browser claim.',unchangedBridgeSHA256:parts(a),houseUnchanged:b.house,inputsSHA256:Object.fromEntries(['haruna-network.mjs','haruna-road.json','terrain-grid.json','haruna-runtime.mjs','world05-ground.mjs','ecology/layout.mjs','lake/haruna-lake.mjs','lake/haruna-lake.json'].map(k=>[k,sha(fs.readFileSync(path.join(dir,k)))])),groundTiles:b.ground.tiles.length,oldTriangleIndicesRetained:oldFacesKept,oldTrianglesAllCoordinatesBitIdentical:oldTriangleGeometryIdentical,oldTrianglesReplacedOnlyAtShoreCrossing:shoreFacesReplaced,appendedShoreVertices:shoreVerticesAppended,maxReplacedTriangleSpanM:maxReplacedSpan,maxTileProjectedAreaErrorM2:maxAreaError,remeshSamplerInteriorProbes:remeshProbes,maxRemeshSamplerDeltaM:maxSamplerDelta,maxChangedDryBankDistanceM:maxChangedDryDistance,oldGroundVerticesBitIdentical:equal,oldGroundVerticesAffectedNearWaterOrRoad:different,joints,seamChecks,maxGapM:maxGap,roadSoilProbes:probes,minRoadSoilClearanceM:minMargin,maxRoadSoilCutM:maxCut,forest},null,2));
