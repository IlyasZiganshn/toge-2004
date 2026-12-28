// Offline acceptance on the *assembled* World05 runtime and its exact terrain meshes.
// node check-lake.mjs <assets-dir> [--ecology]
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const root=path.resolve(process.argv[2]),read=k=>JSON.parse(fs.readFileSync(path.join(root,k))),imp=k=>import(pathToFileURL(path.join(root,k))),hash=s=>createHash('sha256').update(s).digest('hex');
const [{buildJunction},{buildGround,terrainSample,planHouse},{createBridge},{buildExtensionGround},{createLake}]=await Promise.all(['haruna-network.mjs','haruna-runtime.mjs','bridge/bridge.mjs','world05-ground.mjs','lake/haruna-lake.mjs'].map(imp));
const data=read('lake/haruna-lake.json'),grid=read('terrain-grid.json'),road=read('haruna-road.json'),snap=read('lake/lake-osm-snapshot.json');
assert.equal(data.snapshotSHA256,hash(fs.readFileSync(path.join(root,'lake/lake-osm-snapshot.json'))));assert.equal(snap.nodes.length,214);
const net=buildJunction(road),br=createBridge(net),lake=createLake(data,road.origin),v=lake.validate(net,grid),g=buildExtensionGround(net,grid,br,buildGround,terrainSample);
const bridgeHash=()=>hash(JSON.stringify(br.buildParts(g.bridgeGround).batches.map(b=>[b.name,b.pos,b.idx]))),bh=bridgeHash(),front=planHouse(net,g),demHash=hash(JSON.stringify(grid)),netHash=hash(JSON.stringify([net.positions,net.indices]));
const ring=data.ring.map(([x,n])=>[x,-n]),B=lake.boundary,cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const edges=ring.map((a,i)=>[a,ring[(i+1)%ring.length]]);
function inside(x,z){let winding=0;const at=[x,z];for(const [a,b] of edges){if(a[1]<=z&&b[1]>z&&cross(a,b,at)>0)winding++;if(a[1]>z&&b[1]<=z&&cross(a,b,at)<0)winding--}return winding!==0}
function ds(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-u*dx,z-a[1]-u*dz)}
const near=(x,z,t)=>x>=B[0]-t&&x<=B[1]+t&&z>=B[2]-t&&z<=B[3]+t,nearest=(x,z)=>{let d=Infinity;for(const [a,b] of edges)d=Math.min(d,ds(x,z,a,b));return d};
const roadProbes=[];let closestRoad=Infinity;
for(const t of net.triangles){
 const tri=[t.A,t.B,t.C],p=tri.map(q=>[q[0],q[2]]);if(!p.some(q=>near(...q,45)))continue;
 for(const q of p){assert(!inside(...q));closestRoad=Math.min(closestRoad,nearest(...q));}
 for(const [a] of edges){for(let k=0;k<3;k++)closestRoad=Math.min(closestRoad,ds(...a,p[k],p[(k+1)%3]));}
 for(const [s,t] of [[0,0],[1,0],[0,1],[.5,0],[0,.5],[.5,.5],[.333,.333]]){
  const x=p[0][0]*(1-s-t)+p[1][0]*s+p[2][0]*t,z=p[0][1]*(1-s-t)+p[1][1]*s+p[2][1]*t;
  roadProbes.push([x,z,g.at(x,z)]);
 }
}
assert(closestRoad>14&&closestRoad<20,'Unexpected gap between lake and road formation: '+closestRoad);
const wetTris=[];
for(let k=0;k<data.triangles.length;k+=3){const P=data.triangles.slice(k,k+3).map(i=>ring[i]);wetTris.push({P,box:[Math.min(...P.map(q=>q[0])),Math.max(...P.map(q=>q[0])),Math.min(...P.map(q=>q[1])),Math.max(...P.map(q=>q[1]))]});}
function positiveOverlap(a,b){
 for(const tri of [a,b])for(let i=0;i<3;i++){const u=tri[i],v=tri[(i+1)%3],nx=u[1]-v[1],nz=v[0]-u[0],aa=a.map(q=>q[0]*nx+q[1]*nz),bb=b.map(q=>q[0]*nx+q[1]*nz);
 if(Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))<=1e-7*Math.hypot(nx,nz))return false;}
 return true;
}
let pairwiseWaterPairs=0;
for(let i=0;i<wetTris.length;i++)for(let j=i+1;j<wetTris.length;j++){
 const a=wetTris[i],b=wetTris[j];if(a.box[1]<b.box[0]||b.box[1]<a.box[0]||a.box[3]<b.box[2]||b.box[3]<a.box[2])continue;
 pairwiseWaterPairs++;assert(!positiveOverlap(a.P,b.P),'Historical fill overlaps itself');
}
let possibleExposures=0,checkedPairs=0,drySlope=[],baselineSlope=[],affectedSlope=[],affectedBefore=[],largestWedge=null,largestCreated=null,largestExtra=null,largestAllCut=null,rejectedWedge=null,maxDryDistance=0, steepArea=0,steepFaces=0,steepHeightRange=0,steepMaxFaceArea=0,affectedArea=0;
let changed=0,maxCut=0,minDryVertexDistance=Infinity,maxTerrainTriangleEdge=0,wetVertices=0,roadDelta=0;
for(const tile of g.tiles){
 const mesh=tile.ground,prior=Float64Array.from({length:mesh.pos.length/3},(_,i)=>mesh.pos[i*3+1]);lake.conditionGround(mesh);
 // Source-lattice triangle interpolant before the lake: these tiles never
 // include the separately refinished W03 bridge. Assess all newly introduced
 // shoreline vertices as well as old lattice sites, not just DSM samples.
 const dx=tile.x1-tile.x0,dn=tile.n1-tile.n0,nx=Math.ceil(dx/6)+1,ny=Math.ceil(dn/6)+1;
 const oldY=(x,z)=>{const col=Math.max(0,Math.min(nx-1-1e-8,(x-tile.x0)*(nx-1)/dx)),row=Math.max(0,Math.min(ny-1-1e-8,(-z-tile.n0)*(ny-1)/dn)),i=Math.floor(col),j=Math.floor(row),u=col-i,v=row-j,o=j*nx+i;
 return u>=v?prior[o]*(1-u)+prior[o+1]*(u-v)+prior[o+nx+1]*v:prior[o]*(1-v)+prior[o+nx]*(v-u)+prior[o+nx+1]*u;};
 for(let i=0;i<mesh.pos.length/3;i++){
  const [x,y,z]=mesh.pos.slice(i*3,i*3+3);if(!near(x,z,82))continue;const base=i<prior.length?prior[i]:oldY(x,z),delta=base-y;
  if(delta>1e-7){const d=lake.signed(x,z);maxDryDistance=Math.max(maxDryDistance,d);if(!largestAllCut||delta>largestAllCut[0])largestAllCut=[delta,x,z,d];}
 }
 for(let i=0;i<prior.length;i++){
  const [x,y,z]=mesh.pos.slice(i*3,i*3+3);if(y!==prior[i]){changed++;maxCut=Math.max(maxCut,prior[i]-y);assert(near(x,z,76));}
  if(!near(x,z,12))continue;
  if(y>=lake.level-.015){const d=nearest(x,z);assert(!inside(x,z));minDryVertexDistance=Math.min(minDryVertexDistance,d);}
  else wetVertices++;
 }
 for(let k=0;k<mesh.idx.length;k+=3){const ii=mesh.idx.slice(k,k+3),tri=ii.map(i=>[mesh.pos[3*i],mesh.pos[3*i+2]]);if(!tri.some(q=>near(...q,82)))continue;
  const x=tri.reduce((s,q)=>s+q[0],0)/3,z=tri.reduce((s,q)=>s+q[1],0)/3,dist=lake.signed(x,z),hh=ii.map(i=>mesh.pos[i*3+1]),det=cross(...tri);
  const grade=h=>Math.hypot((h[1]-h[0])*(tri[2][1]-tri[0][1])-(h[2]-h[0])*(tri[1][1]-tri[0][1]),(tri[1][0]-tri[0][0])*(h[2]-h[0])-(tri[2][0]-tri[0][0])*(h[1]-h[0]))/Math.abs(det);
  if(dist>=0&&dist<=76){
   const prev=tri.map(([x,z])=>oldY(x,z)),oldGrade=grade(prev),v=grade(hh);drySlope.push(v);
   if(!largestWedge||v>largestWedge[0])largestWedge=[v,oldGrade,x,z,Math.abs(det)/2];
   if(hh.some((h,i)=>Math.abs(h-prev[i])>1e-5)){
    affectedSlope.push(v);affectedBefore.push(oldGrade);const faceArea=Math.abs(det)/2,dy=Math.max(...hh)-Math.min(...hh);affectedArea+=faceArea;if(v>1.5){steepArea+=faceArea;steepFaces++;steepHeightRange=Math.max(steepHeightRange,dy);steepMaxFaceArea=Math.max(steepMaxFaceArea,faceArea);}const row=[v,oldGrade,x,z,faceArea,dy];
    if(!largestCreated||v>largestCreated[0])largestCreated=row;
    if(!largestExtra||v-oldGrade>largestExtra[0]-largestExtra[1])largestExtra=row;
   }
   const q=[2027.1,-2324.1];if(ii.length&&[q].some(q=>[0,1,2].every(i=>cross(tri[i],tri[(i+1)%3],q)/det>=-1e-8)))rejectedWedge=[v,oldGrade,x,z];
  }
  if(ii.every(i=>i<prior.length)&&dist>=0&&dist<=76)baselineSlope.push(grade(ii.map(i=>prior[i])));
  for(let j=0;j<3;j++)maxTerrainTriangleEdge=Math.max(maxTerrainTriangleEdge,Math.hypot(tri[j][0]-tri[(j+1)%3][0],tri[j][1]-tri[(j+1)%3][1]));
  if(dist>9||Math.max(...hh)<lake.level-.015)continue;
  const xs=tri.map(q=>q[0]),zs=tri.map(q=>q[1]),loX=Math.min(...xs),hiX=Math.max(...xs),loZ=Math.min(...zs),hiZ=Math.max(...zs);
  // SAT considers full triangle pairs and all six separating axes. Touching at the real shoreline is allowed; positive area is not.
  for(const {P,box:b} of wetTris){if(hiX<b[0]||loX>b[1]||hiZ<b[2]||loZ>b[3])continue;checkedPairs++;if(positiveOverlap(P,tri))possibleExposures++;}
 }
}
assert(maxTerrainTriangleEdge<9&&checkedPairs>0&&possibleExposures===0,'Terrain potentially exposed through mapped water: '+possibleExposures);
for(const [x,z,h] of roadProbes)roadDelta=Math.max(roadDelta,Math.abs(h-g.at(x,z)));assert.equal(roadDelta,0);
assert.equal(bridgeHash(),bh);assert.deepEqual(planHouse(net,g),front);assert.equal(hash(JSON.stringify(grid)),demHash);assert.equal(hash(JSON.stringify([net.positions,net.indices])),netHash);
const parts=lake.parts();assert(Math.abs(parts.minGap-.065)<1e-5&&Math.abs(parts.maxGap-.065)<1e-5);
const sample=s=>parts.surface.idx.slice(s,s+3).map(i=>parts.surface.pos.slice(i*3,i*3+3));let interior=0;
for(let k=0;k<parts.surface.idx.length;k+=3){const [a,b,c]=sample(k);for(const q of [a,b,c])assert.equal(q[1],lake.level);
 for(let i=1;i<6;i++)for(let j=1;j<7-i;j++){const s=i/7,t=j/7,x=a[0]*(1-s-t)+b[0]*s+c[0]*t,z=a[2]*(1-s-t)+b[2]*s+c[2]*t;
  assert(inside(x,z)&&lake.contains(x,z)&&lake.blocked(x,z)&&!net.hit(x,z)&&g.at(x,z)<lake.level-.015);interior++;}}
assert.throws(()=>createLake(data,{...road.origin,elevationM:0}));assert.throws(()=>createLake(data,road.origin).validate(net,{...grid,cols:10}));
// A tiny road triangle INSIDE the lake; a long road triangle crossing it with
// all vertices outside; and a large triangle completely covering the lake.
for(const tt of [
 [[1650,0,-2500],[1653,0,-2500],[1650,0,-2504]],
 [[800,0,-2380],[2550,0,-2380],[2550,0,-2377]],
 [[-6000,0,-1000],[9500,0,-1000],[1700,0,-9000]]
]){assert.throws(()=>createLake(data,road.origin).validate({triangles:[{A:tt[0],B:tt[1],C:tt[2]}]},grid),/overlap|intersect/)}
let ecology=null;
if(process.argv.includes('--ecology')){
 const {planEcology}=await imp('ecology/layout.mjs');const items=planEcology({net,ground:g,grid,house:front,exclude:(x,z,r)=>br.contains(x,z,r)||lake.blocked(x,z,r)});
 let lakeside=0,under=0;
 for(const o of items){if(!near(o.x,o.z,25+o.r))continue;lakeside++;if(inside(o.x,o.z)||nearest(o.x,o.z)<o.r)under++;}
 assert(lakeside>20&&under===0);ecology={checkedLayout:items.length,lakeside,overlappingWater:under};
}
const quantiles=list=>{list.sort((a,b)=>a-b);return Object.fromEntries([.5,.90,.95,.99,1].map(q=>[q,list[Math.min(list.length-1,Math.floor(q*list.length))]]))};
console.log(JSON.stringify({pairwiseWaterFillPairs:pairwiseWaterPairs,shoreFacesReplaced:lake.stats.shoreFacesReplaced,shoreFacesNew:lake.stats.shoreFacesNew,checkedWaterTerrainPairs:checkedPairs,potentialTerrainExposures:possibleExposures,dryBankGrade:quantiles(drySlope),unmodifiedDEMGradeOnOriginalTriangles:quantiles(baselineSlope),steepestDryTriangle:largestWedge,method:'Exact historical water area, native triangle clearance, triangle/shore and road-surface regression, render-bed exposure bound, edge contact and optional full crown layout; CPU/GIS checks, not a survey or live GPU proof.',...v,perimeterM:data.perimeterM,closestRoadFormationM:closestRoad,potentialDryVertexDistanceM:minDryVertexDistance,maxTerrainTriangleEdgeM:maxTerrainTriangleEdge,undersurfaceVertices:wetVertices,waterInteriorProbes:interior,changedDryAreaM2:affectedArea,changedOver1_5:{faces:steepFaces,totalAreaM2:steepArea,maxProjectedFaceM2:steepMaxFaceArea,maxHeightSpanM:steepHeightRange},changedDryGradeQuantiles:quantiles(affectedSlope),changedDryReferenceQuantiles:quantiles(affectedBefore),steepestChangedVsPrior:largestCreated,largestChangedSlopeIncrease:largestExtra,rejectedNarrowBankProfileNow:rejectedWedge,maxVisibleSourceCorrectionAtAnyVertex:largestAllCut,outermostChangedDryVertexM:maxDryDistance,groundVerticesChanged:changed,maxLocalRenderBedCutM:maxCut,roadGroundProbes:roadProbes.length,maxRoadGroundChangeM:roadDelta,minWettedSeamM:parts.minGap,maxWettedSeamM:parts.maxGap,wettedEdgeTriangles:parts.shore.idx.length/3,unchangedBridgeSHA256:bh,ecology},null,2));
