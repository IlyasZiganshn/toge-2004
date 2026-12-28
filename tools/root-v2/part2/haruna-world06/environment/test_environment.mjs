import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
import {geometry,SURFACES} from './boathouse-geometry.mjs';import {OBJECTS,SITE,planLakeLot,installLakeLot} from './lake-lot.mjs';
const dot=(a,b)=>a.reduce((s,v,i)=>s+b[i]*v,0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const result={models:{},site:null,gpuRendered:false},full=!!process.argv[2];
for(const {key} of OBJECTS){const n=[],bounds=[];for(let l=0;l<3;l++){
 const data=geometry(key,l),lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);let tris=0;
 for(const [m,{positions:p,colour:c}] of Object.entries(data)){assert.ok(SURFACES[m]);assert.equal(p.length,c.length*9);assert.ok(c.every(v=>Number.isInteger(v)&&v>=0&&v<=0xffffff));assert.ok(p.every(Number.isFinite));
  for(let i=0;i<p.length;i+=9){const a=p.slice(i,i+3),b=p.slice(i+3,i+6),d=p.slice(i+6,i+9);assert.ok(Math.hypot(...cross(sub(a,b),sub(d,b)))>1e-9,key+' degenerate');tris++;}
  for(let i=0;i<p.length;i++){lo[i%3]=Math.min(lo[i%3],p[i]);hi[i%3]=Math.max(hi[i%3],p[i]);}}
 n.push(tris);bounds.push({lo,hi});}
 assert(n[0]>n[1]&&n[1]>n[2]&&n[2]>0);for(const b of bounds.slice(1))for(const p of ['lo','hi'])for(let i=0;i<3;i++)assert.ok(Math.abs(b[p][i]-bounds[0][p][i])<.19,'LOD bounds pop');
 result.models[key]={triangles:n,sizeM:sub(bounds[0].hi,bounds[0].lo)};}
if(full){
 const root=path.resolve(process.argv[2]),I=async k=>import(pathToFileURL(path.join(root,k))),J=k=>JSON.parse(fs.readFileSync(path.join(root,k)));
 if(fs.existsSync(path.join(root,'environment/lake-lot.mjs')))for(const name of ['lake-lot.mjs','boathouse-geometry.mjs']){
   assert.ok(fs.readFileSync(path.join(root,'environment',name)).equals(fs.readFileSync(new URL(name,import.meta.url))), 'Bundle/source geometry mismatch');}
 const {buildJunction}=await I('haruna-network.mjs'),{createLake}=await I('lake/haruna-lake.mjs'),{createBridge}=await I('bridge/bridge.mjs'),{buildGround,terrainSample,planHouse}=await I('haruna-runtime.mjs');
 const file=fs.existsSync(path.join(root,'world06-ground.mjs'))?'world06-ground.mjs':'world05-ground.mjs',{buildExtensionGround}=await I(file);
 const road=J('haruna-road.json'),net=buildJunction(road),grid=J('terrain-grid.json'),lake=createLake(J('lake/haruna-lake.json'),road.origin);lake.validate(net,grid);
 const bridge=createBridge(net),ground=buildExtensionGround(net,grid,bridge,buildGround,terrainSample);for(const t of ground.tiles)lake.conditionGround(t.ground);
 const lot=planLakeLot(net,ground,lake),house=planHouse(net,ground);
 // The terrace footprint is a convex rectangle. Find exact horizontal separation from ALL rendered road triangles
 // (edge crossings + inside tests + segment distance); sampling alone isn't proof of a narrow missed crossing.
 const [A,B,C,D]=SITE.outer,polygon=[[A,C],[A,D],[B,D],[B,C]].map(q=>lot.world(...q)),det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),
 toSeg=(p,a,b)=>{const v=sub(b,a),u=Math.max(0,Math.min(1,dot(sub(p,a),v)/dot(v,v)));return Math.hypot(p[0]-a[0]-v[0]*u,p[1]-a[1]-v[1]*u)},
 inside=(p,q)=>{const ds=q.map((v,i)=>det(v,q[(i+1)%q.length],p));return Math.min(...ds)>=0||Math.max(...ds)<=0;};
 let clearance=Infinity;for(const t of net.triangles){const tri=[t.A,t.B,t.C].map(p=>[p[0],p[2]]);if(Math.hypot(tri[0][0]-lot.x,tri[0][1]-lot.z)>65)continue;
 assert(!tri.some(q=>inside(q,polygon))&&!polygon.some(q=>inside(q,tri)),'Overlapping lot and road');for(let i=0;i<4;i++)for(let j=0;j<3;j++){
 const a=polygon[i],b=polygon[(i+1)%4],c=tri[j],d=tri[(j+1)%3];assert(!(det(a,b,c)*det(a,b,d)<0&&det(c,d,a)*det(c,d,b)<0));
 clearance=Math.min(clearance,toSeg(a,c,d),toSeg(b,c,d),toSeg(c,a,b),toSeg(d,a,b));}}
 const shore=J('lake/haruna-lake.json').ring.map(([x,n])=>[x,-n]);let shoreClear=Infinity;
 for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%4];for(let j=0;j<shore.length;j++){
 const c=shore[j],d=shore[(j+1)%shore.length];assert(!(det(a,b,c)*det(a,b,d)<0&&det(c,d,a)*det(c,d,b)<0),'Shore crosses lot');
 shoreClear=Math.min(shoreClear,toSeg(a,c,d),toSeg(b,c,d),toSeg(c,a,b),toSeg(d,a,b));}}
 assert(shoreClear>8&&!lake.contains(...polygon[0]));assert(clearance>1&&clearance<6,'Unreachable or overlapping terrace');assert(lot.minDry>8);assert(!bridge.contains(lot.x,lot.z,12));assert(house&&Math.hypot(house.x-lot.x,house.z-lot.z)>200);
 for(const p of polygon)assert(lot.blocked(...p,0));assert(!lot.blocked(...lot.world(20,25),2));assert(lot.blocked(...lot.world(B+3,0),2));
 let buried=Infinity,recess=Infinity;for(const [x,y,z] of lot.out){const p=lot.world(x,z);buried=Math.min(buried,ground.at(...p)-lot.y-y);}
 for(let x=SITE.flat[0];x<=SITE.flat[1];x+=.08)for(let z=SITE.flat[2];z<=SITE.flat[3];z+=.08)recess=Math.min(recess,lot.y-ground.at(...lot.world(x,z)));
 assert(buried>.038&&recess>.01);const bounds=[];
 for(const obj of OBJECTS){const q=Object.values(geometry(obj.key,0)).flatMap(u=>u.positions),corners=[Infinity,-Infinity,Infinity,-Infinity];let roadHits=0,wetPoints=0;
 for(let i=0;i<q.length;i+=3){const x=obj.x+q[i]*Math.cos(obj.yaw)+q[i+2]*Math.sin(obj.yaw),z=obj.z-q[i]*Math.sin(obj.yaw)+q[i+2]*Math.cos(obj.yaw);const w=lot.world(x,z);if(net.hit(...w))roadHits++;if(lake.contains(...w))wetPoints++;assert(lot.blocked(...w,0));corners[0]=Math.min(corners[0],x);corners[1]=Math.max(corners[1],x);corners[2]=Math.min(corners[2],z);corners[3]=Math.max(corners[3],z);}
 assert.equal(roadHits+wetPoints,0);assert(corners[0]>SITE.flat[0]&&corners[1]<SITE.flat[1]&&corners[2]>SITE.flat[2]&&corners[3]<SITE.flat[3]);bounds.push(corners);}
 for(let i=0;i<bounds.length;i++)for(let j=i+1;j<bounds.length;j++){const [a,b,c,d]=bounds[i],[e,f,g,h]=bounds[j];assert(b<e||f<a||d<g||h<c,'Props intersect');}
 // Execute real installation path against the final game adapter contract and its frame toggles; no renderer assumed.
 class Group{constructor(){this.children=[];this.position={set(){}};this.rotation={};}add(...o){this.children.push(...o);}}class Geo{setAttribute(){}computeVertexNormals(){}computeBoundingSphere(){}}
 class Material{constructor(opts){Object.assign(this,opts)}}class Color{constructor(hex){this.r=((hex>>16)&255)/255;this.g=((hex>>8)&255)/255;this.b=(hex&255)/255;}}class Mesh extends Group{}
 const sc=new Group(),install=installLakeLot({Group,Geometry:Geo,Attr:class{},Mesh,Material,Color},sc,net,ground,lake);
 assert.equal(sc.children.length,1);assert.equal(sc.children[0].children.length,4);
 for(const [d,l] of [[0,0],[83,1],[190,2],[40,0]]){install.update(...lot.world(0,d));for(const pivot of sc.children[0].children.slice(1))assert.deepEqual(pivot.children.map(o=>o.visible),[0,1,2].map(i=>i===l));}
 result.site={bundleGround:file,road:SITE.arm,stationM:SITE.stationM,setbackM:SITE.setbackM,lotCenterXYZ:[lot.x,lot.y,lot.z],minRoadTriangleClearanceM:clearance,minDryShoreGridClearanceM:lot.minDry,minExactShoreEdgeClearanceM:shoreClear,modelledFlatReliefM:lot.relief,minApronEmbedAtEdgeM:buried,minApronTopAboveSoilM:recess,houseDistanceM:Math.hypot(house.x-lot.x,house.z-lot.z),lotMeshTriangles:Object.values(lot.apron).reduce((s,g)=>s+g.colour.length,0),objectBoundsLocalXZ:bounds,visibleLODTransitions:[0,1,2,0],occupiedRoadOrWaterVertices:0};
}
console.log(JSON.stringify(result,null,2));
