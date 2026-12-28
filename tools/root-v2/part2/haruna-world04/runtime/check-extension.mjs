// Accept exact old geometry, welded continuation, physical terrain, native read-only
// loading contracts and the bridge on the actually shipped regional modules.
// For actual compiled AE86 drives use qa/haruna-network/check-fork.mjs --ends.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [before,after]=process.argv.slice(2,4);assert(before&&after,'node check-extension.mjs <w03 assets> <w04 assets>');
const read=(r,k)=>fs.readFileSync(path.join(r,k)), json=(r,k)=>JSON.parse(read(r,k)), mod=(r,k)=>import(pathToFileURL(path.resolve(r,k))),sha=s=>createHash('sha256').update(s).digest('hex');
const [n0,n1,r0,r1,b0,b1,xa]=await Promise.all([[before,'haruna-network.mjs'],[after,'haruna-network.mjs'],[before,'haruna-runtime.mjs'],[after,'haruna-runtime.mjs'],[before,'bridge/bridge.mjs'],[after,'bridge/bridge.mjs'],[after,'world04-ground.mjs']].map(([r,k])=>mod(r,k)));
const d0=json(before,'haruna-road.json'),d1=json(after,'haruna-road.json'),g0=json(before,'terrain-grid.json'),g1=json(after,'terrain-grid.json'),a=n0.buildJunction(d0),b=n1.buildJunction(d1),A=a.byId.lake,B=b.byId.lake,cut=A.length;
assert.equal(cut,B.seam);for(const id of ['inbound','shrine'])assert.deepEqual(a.byId[id].p,b.byId[id].p);
assert.deepEqual(A.p,B.p.slice(0,A.p.length));assert(B.length>cut+100);
const canon=t=>JSON.stringify([t.id,t.slot,t.A,t.B,t.C]);const oldFace=new Set(a.triangles.map(canon)),newFace=new Set(b.triangles.map(canon));assert.equal(oldFace.size,a.triangles.length);assert.equal(newFace.size,b.triangles.length);
for(const f of oldFace)assert(newFace.has(f),'Prior road triangle changed: '+f);
const oldPaint=a.marks.map(m=>JSON.stringify(m)),paint=new Set(b.marks.map(m=>JSON.stringify(m)));for(const m of oldPaint)assert(paint.has(m),'Preexisting lane marking changed');
const edges=new Map();for(let i=0;i<b.indices.length;i+=3)for(let j=0;j<3;j++){const v=b.indices[i+j],w=b.indices[i+(j+1)%3],k=Math.min(v,w)+':'+Math.max(v,w);edges.set(k,(edges.get(k)||0)+1)}
const key=v=>v.map(c=>c.toPrecision(17)).join(','),vertices=new Map();for(let i=0;i<b.positions.length;i+=3){let k=key(b.positions.slice(i,i+3)),v=vertices.get(k)||[];v.push(i/3);vertices.set(k,v)}
const rows=[-B.half-.85,-B.half,0,B.half,B.half+.85].map(l=>{const v=vertices.get(key(b.sample(B,cut,l)));assert.equal(v?.length,1,'duplicated or missing weld vertex');return v[0]});
for(let i=1;i<5;i++)assert.equal(edges.get(Math.min(rows[i-1],rows[i])+':'+Math.max(rows[i-1],rows[i])),2,'exposed inner cap');
const br0=b0.createBridge(a),br=b1.createBridge(b),oldGround=br0.reshapeGround(r0.buildGround(a,g0),g0),ground=xa.buildExtensionGround(b,g1,br,r1.buildGround,r1.terrainSample),house0=r0.planHouse(a,oldGround),house=r1.planHouse(b,ground);
assert.deepEqual(house,house0);assert.deepEqual(br.crossing,br0.crossing);assert.equal(br.span,br0.span);
const partsHash=x=>sha(JSON.stringify(x.batches.map(g=>[g.name,g.pos,g.idx])));assert.equal(partsHash(br.buildParts(ground.bridgeGround)),partsHash(br0.buildParts(oldGround)),'Actual bridge structure or water moved');
const core=ground.tiles.find(t=>t.id==='legacy').ground;assert.equal(core.pos.length,oldGround.pos.length);assert.deepEqual(core.idx,oldGround.idx);
// Only vertices in the new corridor can differ even within the old rectangle.
const ext=B.p.slice(A.p.length-1),near=(x,z,p)=>{let d=Infinity;for(let i=1;i<p.length;i++){const u=p[i-1],v=p[i],dx=v[0]-u[0],dz=v[2]-u[2],t=Math.max(0,Math.min(1,((x-u[0])*dx+(z-u[2])*dz)/(dx*dx+dz*dz)));d=Math.min(d,Math.hypot(x-u[0]-t*dx,z-u[2]-t*dz))}return d};
let oldStable=0,oldAdjusted=0,maxOldChangeRadius=0;for(let i=0;i<core.pos.length;i+=3){assert.equal(core.pos[i],oldGround.pos[i]);assert.equal(core.pos[i+2],oldGround.pos[i+2]);if(core.pos[i+1]===oldGround.pos[i+1])oldStable++;else{let r=near(core.pos[i],core.pos[i+2],ext);maxOldChangeRadius=Math.max(r,maxOldChangeRadius);oldAdjusted++;assert(r<25,'Unrelated old ground changed: '+r)}}
let seams=0,seamProbes=0,maxJoint=0;for(let i=0;i<ground.tiles.length;i++)for(let j=i+1;j<ground.tiles.length;j++){
 const a=ground.tiles[i],b=ground.tiles[j],xlo=Math.max(a.x0,b.x0),xhi=Math.min(a.x1,b.x1),nlo=Math.max(a.n0,b.n0),nhi=Math.min(a.n1,b.n1);if(xlo>xhi||nlo>nhi||xhi===xlo&&nhi===nlo)continue;seams++;for(let k=0,lim=Math.ceil(Math.max(xhi-xlo,nhi-nlo));k<=lim;k++){let x=xlo+(xhi-xlo)*k/lim,z=-nlo-(nhi-nlo)*k/lim;maxJoint=Math.max(maxJoint,Math.abs(a.ground.at(x,z)-b.ground.at(x,z)));seamProbes++}}
assert(maxJoint<.00002,'Open terrain tile seam: '+maxJoint);assert(ground.tiles.length>1&&seams>0);
// Independent dense lane/body contacts and paved-vs-rendered-terrain clearances.
let minSoil=Infinity,maxSoil=-Infinity,newContacts=0,maxContactJump=0,lanePoses=0;const previous=new Map();
for(let s=cut-4;s<=B.length-3;s+=.5){const f=B.frame(s);for(let l of [-3.75,-2.8,-1.45,0,1.45,2.8,3.75]){const p=b.sample(B,s,l),hit=b.hit(p[0],p[2]);assert(hit&&hit.arm==='lake','Missing contact at '+s+' / '+l);
 const margin=hit.y-ground.at(p[0],p[2]);assert(margin>.01,'Ground intersects road at '+s+' / '+l+' / '+margin);minSoil=Math.min(margin,minSoil);maxSoil=Math.max(margin,maxSoil);if(previous.has(l))maxContactJump=Math.max(maxContactJump,Math.abs(hit.y-previous.get(l)));previous.set(l,hit.y);newContacts++}
 for(const dir of [-1,1]){const p=b.sample(B,s,-1.40*dir),pose={x:p[0],z:p[2],heading:f.h+(dir<0?Math.PI:0)};assert(n1.footprint(b,pose),'AE86 body outside left lane: '+s+'/'+dir);lanePoses++}}
assert(maxContactJump<.20,'Unexpected elevation jump at a 0.5m step');
const entries=r=>fs.readdirSync(r).filter(n=>/^game-.*\.js$/.test(n));const oe=entries(before),ne=entries(after);assert.equal(ne.length,1);assert.equal(oe.length,1);
const entry=read(after,ne[0]).toString();assert(entry.includes("from './haruna-runtime.mjs'")||entry.includes('from "./haruna-runtime.mjs"'));const runtime=read(after,'haruna-runtime.mjs').toString();
for(const token of ['net=buildJunction(data)','buildExtensionGround(net,grid,bridge,buildGround,terrainSample)','for(const tile of ground.tiles)','driveStep(net,pose,car,1/120','T.render(ride.scene,car,dt,c,paused)',"const key='toge.shakemachi.checkpoint.1'",'footprint(net,v.pose)'])assert(runtime.includes(token),token);
let forest;
if(process.argv.includes('--forest')){
 const [oldE,newE]=await Promise.all([mod(before,'ecology/layout.mjs'),mod(after,'ecology/layout.mjs')]);
 const old=oldE.planEcology({net:a,grid:g0,ground:oldGround,house:house0,exclude:br0.contains}), fresh=newE.planEcology({net:b,grid:g1,ground,house,exclude:br.contains}),lookup=new Map(fresh.map(o=>[o.id,o]));
 assert.equal(lookup.size,fresh.length);let same=0,diff=0,maxRadius=0,legacyTrees=0,newTrees=0;
 for(let o of fresh)if(o.kind<3)newTrees++;for(const o of old){
  if(o.kind<3)legacyTrees++;if(JSON.stringify(lookup.get(o.id))===JSON.stringify(o)){same++;continue}
  diff++;maxRadius=Math.max(maxRadius,near(o.x,o.z,ext));assert(maxRadius<35,'Changed old ecology unrelated to extension: '+maxRadius)
 }
 assert(same>old.length*.97&&newTrees>=legacyTrees);forest={legacy:old.length,complete:fresh.length,unchanged:same,adjustedNearNewFormation:diff,furthestAdjustedMetres:maxRadius,oldTrees:legacyTrees,newTrees};
}
console.log(JSON.stringify({forest,method:'Shipped native modules: exact legacy faces/paint/bridge, common-index cap, terrain sampling and both left-hand lanes. CPU probes, no browser/GPU claim; see separate compiled-car six-direction --ends replay.',oldNativeEntry:oe[0],newNativeEntry:ne[0],oldRoadM:a.arms.reduce((v,t)=>v+t.length,0),newRoadM:b.arms.reduce((v,t)=>v+t.length,0),newOnlyM:B.length-A.length,lakeM:B.length,seamStation:cut,seamSharedVertices:rows.length,internalCapEdges:4,oldFaces:oldFace.size,newFaces:newFace.size,oldPaint:oldPaint.length,newPaint:b.marks.length,unchangedBridgeSHA256:partsHash(br.buildParts(ground.bridgeGround)),bridgeSpanM:br.span,unchangedHouse:house,oldTerrainVerticesStable:oldStable,adjustedForNewCutOnly:oldAdjusted,maxOldChangeRadiusM:maxOldChangeRadius,tiles:ground.tiles.map(t=>({id:t.id,triangles:t.ground.idx.length/3})),terrainSeams:seams,terrainSeamProbes:seamProbes,maxTerrainSeamM:maxJoint,newRoadContactProbes:newContacts,leftAndRightDirectionFootprints:lanePoses,minGroundClearanceM:minSoil,maxCutM:maxSoil,maxConsecutiveHalfMetreHeightChangeM:maxContactJump},null,2));

