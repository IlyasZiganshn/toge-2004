// Source mode: node bridge.test.mjs . Packaged mode: node bridge.test.mjs /path/to/overlay/assets
// Checks surfaces actually used by the Shakemachi runtime. No GPU or driving-physics claim here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const here=path.dirname(fileURLToPath(import.meta.url)),assets=process.argv[2]&&path.resolve(process.argv[2]);
const locate=(file,native=false)=>assets?path.join(assets,native?'':'bridge',file):path.join(here,native?'../../haruna-network':'.',file);
const imp=(f,n)=>import(pathToFileURL(locate(f,n)));
const {buildJunction,footprint}=await imp('haruna-network.mjs',true),{buildGround}=await imp('haruna-runtime.mjs',true),{createBridge}=await imp('bridge.mjs');
const data=f=>JSON.parse(fs.readFileSync(assets?path.join(assets,f):path.join(here,'../../haruna-geodata',f)));
const road=data('haruna-road.json'),grid=data('terrain-grid.json'),os=data('osm-snapshot.json'),water=JSON.parse(fs.readFileSync(locate('river-source.json')));
const {riverLatLon}=await imp('river-data.mjs');
assert.deepEqual(water.nodes.map(p=>[p.lat,p.lon]),riverLatLon);
assert.deepEqual([water.way.id,water.way.version,water.way.tags.waterway,water.way.tags.name],[60716302,4,'river','榛名川']);
const w=os.ways['198364672'];assert.equal(w.tags.bridge,'yes');assert.equal(w.version,4);
assert.deepEqual(w.nodes,['922090685','1750951879']);
const net=buildJunction(road),arm=net.byId.lake;
const bl=b=>createHash('sha256').update(JSON.stringify(b)).digest('hex'),native=bl([net.positions,net.indices,net.slots]);
const previous=buildGround(net,grid),b=createBridge(net),g=b.reshapeGround(previous,grid);
const {s0,s1,span}=b;assert.ok(Math.abs(span-18.931)<.002);
const loc=(id,x,z)=>{let n=os.nodes[id],or=road.origin;
 const E=.0066943799901413165,r=Math.PI/180,k=1-E*Math.sin(or.lat*r)**2;
 assert.ok(Math.hypot(x-(n.lon-or.lon)*6378137*r*Math.cos(or.lat*r)/Math.sqrt(k),z+(n.lat-or.lat)*6378137*r*(1-E)/k**1.5)<.001)};
loc(w.nodes[1],...b.anchors[0]);loc(w.nodes[0],...b.anchors[1]);
const {batches,proof}=b.buildParts(g),waterBatch=batches.at(-1),round=v=>+v.toFixed(5);
assert.equal(bl([net.positions,net.indices,net.slots]),native);
let minClear=Infinity,minSoilCover=Infinity,minRoadSoil=Infinity,roadTests=0,footprints=0;
const pt=(v,k)=>v.slice(3*k,3*k+3);
const bary=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
for(let s=s0-12;s<=s1+12;s+=.17){for(let l of [-3.12,-2.6,-1.38,0,1.38,2.6,3.12]){
 const [x,,z]=net.sample(arm,s,l),h=net.hit(x,z);assert.equal(h.arm,'lake');
 minRoadSoil=Math.min(minRoadSoil,h.y-g.at(x,z));roadTests++;
 if((s>s0+1.1&&s<s1-1.1))minClear=Math.min(minClear,h.y-1.10-g.at(x,z));
 }for(let sign of [-1,1]){const [x,,z]=net.sample(arm,s,sign*1.45);assert.ok(footprint(net,{x,z,heading:arm.frame(s).h+(sign<0?0:Math.PI)}));footprints++}}
assert.ok(minClear>1.9,'passage filled by terrain');assert.ok(minRoadSoil>.2,'road buried by sculpt');
for(const wall of proof.abutments)for(let s=0;s<=1;s+=.02)for(let l=0;l<=1;l+=.025){
 const P=wall.bottom;const p=bary(bary(P[0],P[1],s),bary(P[3],P[2],s),l);
 minSoilCover=Math.min(minSoilCover,g.at(p[0],p[2])-p[1])}
assert.ok(minSoilCover>.31,'floating sill');assert.equal(proof.abutments.filter(w=>w.role==='seat').length,2);
const wetHeights=[],segAreas=[];let waterTriangleChecks=0,totalArea=0,minWet=Infinity,maxWet=-Infinity;
for(let batch of batches){assert.ok(batch.pos.every(Number.isFinite)&&batch.idx.every(i=>Number.isInteger(i)&&i>=0&&i<batch.pos.length/3));let amin=Infinity;
 for(let i=0;i<batch.idx.length;i+=3){
 const [p,q,r]=batch.idx.slice(i,i+3).map(n=>pt(batch.pos,n)),u=q.map((v,j)=>v-p[j]),v=r.map((m,j)=>m-p[j]),area=.5*Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);amin=Math.min(amin,area);
 if(batch===waterBatch){const m=p.map((a,j)=>(a+q[j]+r[j])/3),depth=m[1]-g.at(m[0],m[2]);minWet=Math.min(minWet,depth);maxWet=Math.max(maxWet,depth);waterTriangleChecks++;totalArea+=area;wetHeights.push(m[1])}
 }assert.ok(amin>1e-11,'degenerate '+batch.name+': '+amin);segAreas.push(round(amin))}
assert.ok(waterTriangleChecks>80&&minWet>=.0028&&maxWet<.5&&totalArea>50);
assert.ok(b.river.seg.every(s=>b.waterAt(s.s)>b.waterAt(s.s+s.d)));
const crossDepth=b.waterAt(b.riverAtCross)-g.at(b.crossing[0],b.crossing[2]);assert.ok(crossDepth>.16&&crossDepth<.5);
const {off,W,H}=g.bridgePatch;let seamErr=0,meshAtErr=0,outsideErr=0;
for(let j=0;j<H;j++)for(let i=0;i<W;i++){const p=pt(g.pos,off+j*W+i);if(i===0||i===W-1||j===0||j===H-1)seamErr=Math.max(seamErr,Math.abs(p[1]-previous.at(p[0],p[2])))}
assert.ok(seamErr<1e-7);
for(let i=0;i<g.idx.length;i+=3){let [p,q,r]=g.idx.slice(i,i+3).map(k=>pt(g.pos,k)),m=p.map((v,j)=>(v+q[j]+r[j])/3);meshAtErr=Math.max(meshAtErr,Math.abs(m[1]-g.at(m[0],m[2])));
 if(m[0]<b.bounds.x0||m[0]>b.bounds.x1||m[2]<b.bounds.z0||m[2]>b.bounds.z1)outsideErr=Math.max(outsideErr,Math.abs(g.at(m[0],m[2])-previous.at(m[0],m[2])))}
assert.ok(meshAtErr<1e-5&&outsideErr<1e-5);
const per=new Map();for(let i=0;i<net.indices.length;i+=3)for(let e=0;e<3;e++){
 const A=net.indices[i+e],B=net.indices[i+(e+1)%3],key=[Math.min(A,B),Math.max(A,B)].join(':');if(per.has(key))per.delete(key);else per.set(key,[A,B]);}
const open=[0,0];let partialEdges=0;
for(let [i,j] of per.values()){
 const a=pt(net.positions,i),p=pt(net.positions,j),v=b.solidEdgeIntervals(a[0],a[2],p[0],p[2]),L=Math.hypot(p[0]-a[0],p[2]-a[2]),solid=v.reduce((sum,[A,B])=>sum+B-A,0);
 if(solid<1-1e-8){if(solid>1e-8)partialEdges++;open[b.lateral(a[0],a[2])>0?1:0]+=(1-solid)*L;}
}assert.ok(open.every(x=>Math.abs(x-span)<.32));assert.equal(partialEdges,4);
const stats={sourceBridgeWay:'198364672 v4',sourceRiverWay:'60716302 v4',anchorFromS:s0,anchorToS:s1,span,riverExcerptLength:b.river.len,crossingStation:s0+b.station(b.crossing[0],b.crossing[2]),nativeContactSha256:native,roadTests,footprints,refinedCellM:[g.bridgePatch.sx,g.bridgePatch.sz],nativeRoadFaces:net.indices.length/3,nativeFacesDefiningDeck:proof.deckSource,minGirderGroundGapCentralOpeningM:minClear,minCarriagewayGroundGapAcrossBothApproachesM:minRoadSoil,minFoundationBurialM:minSoilCover,modelledWaterDepthAtMappedCrossingM:crossDepth,wetAreaM2:totalArea,allWetTrianglesChecked:waterTriangleChecks,minMaxWaterGapM:[minWet,maxWet],terrainEdgeMismatchM:seamErr,groundAtVsRenderedTriangleMaxErrorM:meshAtErr,maxOutsideChange:outsideErr,openedShoulderLengths:open,partiallyClippedBoundaryEdges:partialEdges,parts:batches.map(o=>({name:o.name,triangles:o.idx.length/3})),gpuOrHistoricalSurveySignoff:false};
console.log(JSON.stringify(stats,(k,v)=>typeof v==='number'?round(v):v,2));
