// Independent triangle-over-triangle audit. Both road and terrain are enumerated
// from the as-shipped indexed meshes; no net.sample()/ground.at() during clearance
// calculations. Usage: node check-solid.mjs <World03 overlay>/assets <World04 overlay>/assets.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [oldDir,newDir]=process.argv.slice(2);
const read=(dir,p)=>fs.readFileSync(path.join(dir,p));
const load=(dir,p)=>JSON.parse(read(dir,p));
const mod=(dir,p)=>import(pathToFileURL(path.resolve(dir,p)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const r=x=>+x.toFixed(8);
async function open(dir) {
 const [m,t,b]=await Promise.all(['haruna-network.mjs','haruna-runtime.mjs','bridge/bridge.mjs'].map(n=>mod(dir,n)));
 const d=load(dir,'haruna-road.json'),net=m.buildJunction(d),grid=load(dir,'terrain-grid.json'),bridge=b.createBridge(net);
 return {d,net,t,grid,bridge};
}
const old=await open(oldDir),v=await open(newDir),net=v.net;
const ext=await mod(newDir,'world04-ground.mjs'),ground=ext.buildExtensionGround(net,v.grid,v.bridge,v.t.buildGround,v.t.terrainSample);
const oldGround=old.bridge.reshapeGround(old.t.buildGround(old.net,old.grid),old.grid);
const oldHouse=old.t.planHouse(old.net,oldGround),newHouse=v.t.planHouse(net,ground);
const bridgeHash=(b,g)=>sha(JSON.stringify(b.buildParts(g).batches.map(o=>[o.name,o.pos,o.idx])));
const oldBridgeHash=bridgeHash(old.bridge,oldGround);
assert.equal(bridgeHash(v.bridge,ground.bridgeGround),oldBridgeHash);assert.deepEqual(newHouse,oldHouse);
const proj=v=>[v[0],v[2]],orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function tri(pos,ids){
 const p=ids.map(i=>pos.slice(3*i,3*i+3)),xy=p.map(proj),den=orient(...xy);
 assert(Math.abs(den)>1e-9);
 const [[x,y,z],b,c]=p, gx=((b[1]-y)*(c[2]-z)-(c[1]-y)*(b[2]-z))/den,
       gz=((b[0]-x)*(c[1]-y)-(c[0]-x)*(b[1]-y))/den;
 return {p,xy,den,area:Math.abs(den)/2,grade:Math.hypot(gx,gz),at:k=>y+(k[0]-x)*gx+(k[1]-z)*gz,box:[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[2])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[2]))]};
}
function clip(poly,a,b,s) {
 let next=[];for(let j=0;j<poly.length;j++){const p=poly[j],q=poly[(j+1)%poly.length],u=s*orient(a,b,p),w=s*orient(a,b,q);
 if(u>=0)next.push(p);if(u*w<0){const f=u/(u-w);next.push([p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])]);}}
 return next;
}
const overlap=(a,b)=>{let p=a.xy;for(let i=0;i<3;i++)p=clip(p,b.xy[i],b.xy[(i+1)%3],Math.sign(b.den));return p;};
const area=p=>{let a=0;for(let i=2;i<p.length;i++)a+=orient(p[0],p[i-1],p[i]);return Math.abs(a)*.5;};
const idFace=(net,i)=>JSON.stringify([net.triangles[i].id,net.slots[i],...net.indices.slice(i*3,i*3+3).map(j=>net.positions.slice(j*3,j*3+3))]);
const oldFaces=new Set(old.net.slots.map((_,i)=>idFace(old.net,i)));assert.equal(oldFaces.size,old.net.slots.length);
const seen=new Set(),saved=new Set(),road=[],idx=new Map(),step=16;
function bin(box,each){for(let i=Math.floor(box[0]/step);i<=Math.floor(box[2]/step);i++)for(let j=Math.floor(box[1]/step);j<=Math.floor(box[3]/step);j++)each(i+','+j);}
function touches(a,b){return a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];}
const peak={old:0,newAsphalt:0,newShoulder:0},sums=[0,0];let overlaps=0;
for(let i=0;i<net.slots.length;i++){
 const k=idFace(net,i);assert(!seen.has(k),'duplicate road face');seen.add(k);
 const oldFace=oldFaces.has(k);if(oldFace)saved.add(k);else assert.equal(net.triangles[i].id,'lake','unexpected new road outside lake arm');
 const t=tri(net.positions,net.indices.slice(3*i,3*i+3));assert(t.den<0,'inverted face');Object.assign(t,{oldFace,id:i,covered:0,slot:net.slots[i]});
 const pile=oldFace?'old':t.slot===0?'newAsphalt':'newShoulder';peak[pile]=Math.max(peak[pile],t.grade);
 if(!oldFace)sums[t.slot]+=t.area;
 // Certify no double-counted XY pavement area among any pair of faces.
 const tested=new Set();bin(t.box,b=>{const list=idx.get(b)||[];for(const w of list){
 if(tested.has(w.id)||!touches(t.box,w.box))continue;tested.add(w.id);
 const a=area(overlap(t,w));assert(a<1e-7,'folded/overlapping road faces '+[i,w.id,a]);overlaps++;}
 list.push(t);idx.set(b,list);});road.push(t);
}
assert.equal(saved.size,oldFaces.size);assert(Math.max(peak.old,peak.newAsphalt,peak.newShoulder)<=.20);
let intersections=0,samples=0,terrainFaces=0,lo=Infinity,hi=-Infinity;
for(const tile of ground.tiles){
 const {pos,idx:ix}=tile.ground;for(let i=0;i<ix.length;i+=3){
 // Cheap bounding box before object creation; most terrain is nowhere near tarmac.
 const ids=ix.slice(i,i+3),xx=ids.map(k=>pos[k*3]),zz=ids.map(k=>pos[k*3+2]);
 const box=[Math.min(...xx),Math.min(...zz),Math.max(...xx),Math.max(...zz)];let b,touched=false;const tested=new Set();
 bin(box,k=>{for(const a of idx.get(k)||[]){if(a.oldFace||tested.has(a.id)||!touches(box,a.box))continue;tested.add(a.id);
 b??=tri(pos,ids);const poly=overlap(a,b),ar=area(poly);if(ar<1e-10)continue;
 touched=true;intersections++;a.covered+=ar;
 for(const p of poly){const h=a.at(p)-b.at(p);lo=Math.min(h,lo);hi=Math.max(h,hi);samples++;}}});if(touched)terrainFaces++;
 }
}
let areaError=0;for(const a of road)if(!a.oldFace){const d=Math.abs(a.area-a.covered);areaError=Math.max(areaError,d);assert(d<1e-6,'uncovered or duplicate terrain under road face '+a.id+' / '+d);}
assert(lo>.01&&intersections>0&&samples>0,'terrain emerges above road or mesh missing');
const L=net.byId.lake,cut=old.net.byId.lake.length;
const end=L.p.at(-1),tail=L.frame(L.length),beyond=[end[0]+Math.sin(tail.h)*.25,end[2]-Math.cos(tail.h)*.25];
assert(net.hit(end[0],end[2]));assert(!net.hit(...beyond),'road beyond declared terminal cap');
const soilLookup=(x,z)=>{const i=Math.floor(x/step)+','+Math.floor(z/step);return idx.get(i)||[];};
function pointSeg(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);}
const dTo=(p,tri)=>{const q=tri.xy.map((a,i)=>orient(a,tri.xy[(i+1)%3],p));return Math.min(...q)>=0||Math.max(...q)<=0?0:Math.min(...tri.xy.map((a,i)=>pointSeg(p,a,tri.xy[(i+1)%3])));};
const land=(ctx,g,h)=>({net:ctx.net,grid:ctx.grid,ground:g,house:h,exclude:ctx.bridge.contains});
const layout0=(await mod(oldDir,'ecology/layout.mjs')).planEcology(land(old,oldGround,oldHouse)),layout=(await mod(newDir,'ecology/layout.mjs')).planEcology(land(v,ground,newHouse));
const orig=new Map(layout0.map(n=>[n.id,n])),actual=new Map(layout.map(n=>[n.id,n]));assert.equal(actual.size,layout.length);
let identical=0,changedOldMaxRoadDistance=0,missingOld=0,changedOld=0,nearClearance=Infinity,maxRootError=0;
for(const q of layout0){const p=actual.get(q.id);if(JSON.stringify(q)===JSON.stringify(p)){identical++;continue;}
 if(p)changedOld++;else missingOld++;
 const xy=[q.x,q.z];const near=new Set();
 bin([q.x-36,q.z-36,q.x+36,q.z+36],k=>{for(const f of idx.get(k)||[])if(!f.oldFace)near.add(f);});
 let d=Infinity;for(const f of near)d=Math.min(d,dTo(xy,f));
 assert(d<35,'unrelated old plant changed');changedOldMaxRoadDistance=Math.max(changedOldMaxRoadDistance,d);}
for(const q of layout){const {x,y,z,r}=q,p=[x,z],s=r+8,seen=new Set();
 bin([x-s,z-s,x+s,z+s],k=>{for(const f of idx.get(k)||[]){if(seen.has(f.id))continue;seen.add(f.id);nearClearance=Math.min(nearClearance,dTo(p,f)-r);}});maxRootError=Math.max(maxRootError,Math.abs(y-ground.at(x,z)));}
assert(nearClearance>0&&maxRootError<.0001);
console.log(JSON.stringify({method:'Geometry from distributed indexed triangles. Pairwise XY clipping tests for double coverage, exact extrema on road/terrain intersection polygons. Numeric regression; not a GPU, 2004 survey or driving claim.',inputSHA256:{entry:sha(read(newDir,fs.readdirSync(newDir).find(x=>/^game-.*\.js$/.test(x)))),network:sha(read(newDir,'haruna-network.mjs')),road:sha(read(newDir,'haruna-road.json')),ground:sha(read(newDir,'world04-ground.mjs')),runtime:sha(read(newDir,'haruna-runtime.mjs')),ecology:sha(read(newDir,'ecology/layout.mjs'))},roads:{priorFaces:oldFaces.size,identicallyRetained:saved.size,allFaces:road.length,newFaces:road.length-saved.size,maxNativeTriangleGradeRatio:peak,testedRoadFacePairs:overlaps,overlappingFacePairs:0,projectedNewAsphaltAreaM2:r(sums[0]),projectedNewShoulderAreaM2:r(sums[1]),lakeSeamStationM:r(cut),terminalEndCapY:r(end[1]),noRoadQuarterMetreBeyondCap:true},terrain:{indexedTerrainFacesUnderNewRoad:terrainFaces,intersectionPolygons:intersections,extremumVertices:samples,minimumRoadAboveGroundM:r(lo),maximumRoadAboveGroundM:r(hi),maximumAreaIntegrationErrorM2:r(areaError)},legacy:{bridgePositionsIndicesSHA256:oldBridgeHash,housePlacementByteEquivalent:true},ecology:{oldCount:layout0.length,newCount:layout.length,oldIdentical:identical,oldMissing:missingOld,oldChanged:changedOld,furthestChangedOrRemovedOldPlantToNewRoadM:r(changedOldMaxRoadDistance),minimumAllCrownClearanceToRoadM:r(nearClearance),maxRootErrorM:r(maxRootError)}},null,2));
