// Extract actual production-world numerical geometry, not a replacement model.
// Synthetic BufferGeometry container only; no actual rendering or FPS claims.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
const [input,output='qa/part2-functional/native-baseline.json']=process.argv.slice(2);
assert(input);const s=await readFile(input,'utf8');
const blob=crypto.createHash('sha1').update(Buffer.from('blob '+Buffer.byteLength(s)+'\0')).update(s).digest('hex');
const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,[a,b]);return s.slice(i,j)};
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}clone(){return new V(this.x,this.y,this.z)}lerp(b,t){this.x+=(b.x-this.x)*t;this.y+=(b.y-this.y)*t;this.z+=(b.z-this.z)*t;return this}add(b){this.x+=b.x;this.y+=b.y;this.z+=b.z;return this}toArray(){return [this.x,this.y,this.z]}}
class Attr{constructor(a,n){this.array=Float32Array.from(a);this.itemSize=n;this.count=a.length/n;this.version=0}getX(i){return this.array[i*this.itemSize]}getY(i){return this.array[i*this.itemSize+1]}getZ(i){return this.array[i*this.itemSize+2]}}
class Geo{attributes={};setAttribute(k,v){this.attributes[k]=v;return this}getAttribute(k){return this.attributes[k]}setIndex(a){this.index={array:a,count:a.length,getX(i){return a[i]},version:0};return this}computeVertexNormals(){}}
class Mesh{constructor(g,m){this.geometry=g;this.material=m;this.isMesh=true;this.matrixWorld={elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]};}updateWorldMatrix(){}}
const curve=cut('var{point:fA,angle:pA,height:mA,configure:hA}','gA=function(').replace(/,$/,';');
const terrain=cut('const rootHarunaSideData=','var o6='),surfaces=cut('function l6(e,t)','var u6=');
const limit=cut('function CC(e,t)','// Body-space x:'),hull=cut('const AE86contact=','function wC(e,t');
const ground=cut('const rootGroundProfile=','// CC0 source-scan forest floor');
const pavement='const '+cut('fw=[-4.1,-4.01','pw=e=>').replace(/,$/,';');
const strip=cut('function*ie(e,t){','if(r(fw,g),yield,').replace('function*ie(e,t){','function strip(e,profile,kind="road",name="",step=2){const n=fA,out=[],t={add:m=>out.push(m)},g={},ne={},_={},F={},A={},w={},j={},rootWBeam={},rootPressArc=[];')+'r(profile,kind==="layby"?ne:kind==="shoulder"?_:kind==="metal"?F:g,step,name);return out[0]}';
const roadQuery=cut('const __ae86Road=','function __ae86GroundRigidWheel');
const mod=await import(pathToFileURL(path.join(path.dirname(path.resolve(input)),'road-index.mjs')).href);
const ctx=runInNewContext([terrain,curve,surfaces,limit,hull,ground,pavement,strip,roadQuery,'g3(ck);({fA,pA,mA,hA,g3,v3,y3,C3,S3,T3,E3,t6,CC,r6,l6,c3,d3,a6,rootHarunaSideHeight,rootHarunaSideData,rootGroundProfile,rootGroundEligible,rootGroundQuad,rootGroundBuild,rootGroundContact,ae86BodyClearance,fw,strip,__ae86Road,__ae86RoadAt})'].join('\n'),{ck:2004,G:V,Sw:Math.sin,Cw:Math.cos,xo:Geo,q:Attr,J:Mesh,__v2Road:mod.createRoadIndex(),atob},{timeout:8000});
const p=(s,x=0)=>ctx.fA(s,x).toArray(),hash=q=>crypto.createHash('sha256').update(JSON.stringify(q)).digest('hex');
const max=a=>a.reduce((x,y)=>Math.max(x,y),-Infinity),min=a=>a.reduce((x,y)=>Math.min(x,y),Infinity),dist=(a,b)=>Math.hypot(...a.map((q,i)=>q-b[i])),key=v=>v.map(x=>Object.is(x,-0)?0:x).join(',');
const report={blob,method:'Actual compiled numerical geometry and collision queries, isolated containers. No browser/render/visual quality.',tests:{},observations:{}};
function test(name,body){try{report.tests[name]={status:'PASS',...body()}}catch(e){report.tests[name]={status:'FAIL',error:String(e)};console.error(name,e.message)}}
const points=(first,end,step)=>Array.from({length:Math.floor((end-first)/step)+1},(_,i)=>p(first+i*step));
test('native centerline deterministic including ring cache rewind',()=>{
 const literal=points(0,2048,1),l1=hash(literal),forward=points(0,6144,1),rewind=points(0,2048,1);
 assert.equal(l1,hash(rewind));ctx.hA(2005,'normal');ctx.g3(2005);const other=points(0,2048,4);ctx.hA(2004,'normal');ctx.g3(2004);assert.equal(l1,hash(points(0,2048,1)));assert.notEqual(hash(other),hash(points(0,2048,4)));
 const dxz=forward.slice(1).map((q,i)=>Math.hypot(q[0]-forward[i][0],q[2]-forward[i][2])),grades=forward.slice(1).map((q,i)=>Math.abs(q[1]-forward[i][1])/dxz[i]);assert(min(dxz)>.98&&max(dxz)<1.02);
 return {literalChainageM:2048,extensionSampleM:6144,hash:l1,minStepXZ:min(dxz),maxStepXZ:max(dxz),maxGradePct:max(grades)*100,altitudeRangeM:max(literal.map(x=>x[1]))-min(literal.map(x=>x[1]))};
});
test('native feature mapping and authored road categories',()=>{
 const signature=Array.from({length:32},(_,i)=>ctx.v3(2048+i*64));assert.equal(new Set(signature).size,32);ctx.g3(2005);const different=Array.from({length:32},(_,i)=>ctx.v3(2048+i*64));assert.notEqual(hash(signature),hash(different));ctx.g3(2004);assert.equal(hash(Array.from({length:32},(_,i)=>ctx.v3(2048+i*64))),hash(signature));
 assert.equal(ctx.S3(480),'bore');assert.equal(ctx.S3(1750),'gallery');assert.equal(ctx.S3(100),'sky');assert.equal(ctx.l6(224,-6),'asphalt');assert.equal(ctx.l6(300,-6),'grass');
 const counts={};for(let i=0;i<2048;i++){const type=ctx.S3(i);counts[type]=(counts[type]||0)+1}
 return {repeatedBankM:2048,seed2004SecondBank:signature,counts,layby:[192,256],character:'single s-axis; shuffled scenery is not geographic network'};
});
test('real DEM transect and ecology sampling',()=>{
 assert.equal(ctx.rootHarunaSideData.length,345*2*17);let finite=0,classes=new Map(),moist=[],rock=[],terrainHeight=[];
 for(let st=0;st<=2430;st+=5)for(const side of [-1,1])for(const lat of [0,3,7,12,18,25,33,42,53,68,86,108,136,169,207,248,298]){
  const o=ctx.d3(st,lat,side);assert(Number.isFinite(o.y));assert(o.density>=0&&o.density<=1&&o.moisture>=0&&o.moisture<=1&&o.rock>=0&&o.rock<=1);finite++;classes.set(o.species,(classes.get(o.species)||0)+1);moist.push(o.moisture);rock.push(o.rock);terrainHeight.push(o.y);
 }
 return {quantizedSamples:ctx.rootHarunaSideData.length,finite,classes:Object.fromEntries(classes),terrainRangeM:[min(terrainHeight),max(terrainHeight)],moistureRange:[min(moist),max(moist)],rockRange:[min(rock),max(rock)]};
});
const groundMap=new Map();
const groundCell=i=>{if(!groundMap.has(i))groundMap.set(i,ctx.rootGroundBuild(ctx.fA,i));return groundMap.get(i)};
const seams={pairs:0,vertices:0,missing:0,maxNormalDelta:0};
const seamMap=g=>new Map(g.seamNormals.map(([i,x,y,z])=>[key(g.vertices.slice(3*i,3*i+3)),[x,y,z]]));
function expected(st){const set=new Set(),cache=new Map();for(let j=0;j<ctx.rootGroundProfile.length-1;j++)for(const row of [st-2,st])for(const tri of ctx.rootGroundQuad(ctx.fA,row,j,cache).tri)for(const v of tri)if(v.s===st)set.add(key(v.p));return set}
test('actual ground mesh and 64m adjoining geometry/normal seams',()=>{
 let vertices=0,triangles=0,invertedXZ=0,degenerate3D=0,refined=0;
 for(let cell=-1;cell<=32;cell++){
  const g=groundCell(cell);assert(g.vertices.every(Number.isFinite));assert(g.indices.length%3===0&&g.uv.length===g.vertices.length*2/3&&g.eco.length===g.uv.length);const v=g.vertices.length/3;vertices+=v;triangles+=g.indices.length/3;refined+=g.refined;assert(g.indices.every(i=>Number.isInteger(i)&&i>=0&&i<v));
  for(let t=0;t<g.indices.length;t+=3){const [a,b,c]=g.indices.slice(t,t+3).map(i=>g.vertices.slice(i*3,i*3+3)),u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]),cross=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];if(Math.hypot(...cross)<1e-10)degenerate3D++;if(cross[1]<-1e-5)invertedXZ++}
 }
 for(let i=0;i<=32;i++){const left=seamMap(groundCell(i-1)),right=seamMap(groundCell(i));seams.pairs++;for(const k of expected(i*64)){seams.vertices++;const a=left.get(k),b=right.get(k);if(!a||!b){seams.missing++;continue}seams.maxNormalDelta=Math.max(seams.maxNormalDelta,dist(a,b))}}
 report.observations.ground={vertices,triangles,invertedXZ,degenerate3D,refined,seams};
 assert.equal(seams.missing,0);assert(seams.maxNormalDelta<1e-10);assert.equal(degenerate3D,0);return report.observations.ground;
});
function yAt(a,b,c,x,z){const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],dx=x-a[0],dz=z-a[2],den=ux*vz-uz*vx;if(Math.abs(den)<1e-10)return null;const u=(dx*vz-dz*vx)/den,v=(ux*dz-uz*dx)/den;if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);return null}
function valuesAt(g,x,z){const ys=[],p=g.vertices,idx=g.indices;for(let t=0;t<idx.length;t+=3){const [i,j,k]=idx.slice(t,t+3).map(n=>3*n),ax=p[i],bx=p[j],cx=p[k],az=p[i+2],bz=p[j+2],cz=p[k+2];if(x<Math.min(ax,bx,cx)-1e-5||x>Math.max(ax,bx,cx)+1e-5||z<Math.min(az,bz,cz)-1e-5||z>Math.max(az,bz,cz)+1e-5)continue;const y=yAt(p.slice(i,i+3),p.slice(j,j+3),p.slice(k,k+3),x,z);if(y!=null)ys.push(y)}return ys}
test('ground collision sampler vs actual triangles',()=>{
 let samples=0,noTriangle=0,ambiguous=0,mismatch=0,maximum=0;const worst=[];
 for(let st=1.37;st<2048;st+=11.53)for(const x of [-28.3,-18.1,-12.6,11.1,18.2,28.6]){
  if(!ctx.rootGroundEligible(st,x))continue;samples++;const w=p(st,x),cell=Math.floor(st/64),prof=ctx.rootGroundProfile;let i=0;while(i<prof.length-2&&x>prof[i+1][0])i++;const [a,h]=prof[i],[b,j]=prof[i+1],old=h+(j-h)*(x-a)/(b-a);
  const actual=w[1]+ctx.rootGroundContact(ctx.fA,st,x,old),ys=[cell-1,cell,cell+1].flatMap(k=>valuesAt(groundCell(k),w[0],w[2]));if(!ys.length){noTriangle++;continue}
  if(max(ys)-min(ys)>.01)ambiguous++;const err=min(ys.map(y=>Math.abs(y-actual)));maximum=Math.max(maximum,err);if(err>.01){mismatch++;worst.push({st,x,err,actual,possibles:ys.length})}
 }
 report.observations.groundCollision={samples,noTriangle,ambiguous,mismatch,maxDistanceToRenderedSurfaceM:maximum,worst:worst.sort((a,b)=>b.err-a.err).slice(0,8)};assert.equal(noTriangle,0);assert.equal(mismatch,0);return report.observations.groundCollision;
});
const strips=Array.from({length:34},(_,i)=>ctx.strip(i-1,ctx.fw));
const get=(mesh,k)=>mesh.geometry.attributes[k].array;
const chainageMap=(mesh,s)=>{const v=get(mesh,'position'),sv=get(mesh,'survey'),m=new Map();for(let i=0;i<sv.length;i+=3)if(sv[i+1]===s)m.set(sv[i],Array.from(v.slice(i,i+3)));return m};
test('actual road strip seams and road-index wheel collision',()=>{
 let vertices=0,missing=0,maxSeam=0;
 for(let i=1;i<strips.length;i++){const st=(i-1)*64,a=chainageMap(strips[i-1],st),b=chainageMap(strips[i],st);assert.equal(a.size,ctx.fw.length);assert.equal(a.size,b.size);for(const [x,v] of a){vertices++;if(!b.has(x))missing++;else maxSeam=Math.max(maxSeam,dist(v,b.get(x)))}}
 const roadIndex=mod.createRoadIndex(),cache=new Map();let wheelQueries=0,misses=0,maxOffset=0;
 for(let st=.25;st<2047;st+=4.75){const k=Math.floor(st/8),bin=cache.get(k)??new Map();if(!cache.has(k)){roadIndex.fill({traverseVisible:fn=>strips.forEach(fn)},k*8+4,bin);cache.set(k,bin)}ctx.__ae86Road.bins=bin;for(const x of [-2.6775,-1.3225,1.3225,2.6775]){wheelQueries++;const w=p(st,x),y=ctx.__ae86RoadAt(st,x,w[0],w[2],w[1]);if(!y){misses++;continue}maxOffset=Math.max(maxOffset,Math.abs(y.y-w[1]))}}
 report.observations.road={vertices,missing,maxSeamM:maxSeam,wheelQueries,misses,maxRoadDisplacementM:maxOffset};assert.equal(missing,0);assert(maxSeam<1e-6);assert.equal(misses,0);return report.observations.road;
});
test('native car footprint/rail clearance and layby',()=>{
 const lanes=[];let violation=0;for(let st=1;st<2048;st+=2)for(const x of [-2,2]){const c={s:st,x,yaw:0,wheels:Array.from({length:4},()=>({steerAngle:0}))},margin=ctx.ae86BodyClearance(c)-Math.abs(x);lanes.push(margin);if(margin<0)violation++}
 const bay=[];for(let st=192;st<=256;st++){const x=-6.1,c={s:st,x,yaw:0,wheels:Array.from({length:4},()=>({steerAngle:0}))};const margin=ctx.ae86BodyClearance(c)-Math.abs(x),surface=ctx.l6(st,x);if(margin>.05&&surface==='asphalt')bay.push(st)}
 return {laneSamples:lanes.length,minLaneClearanceM:min(lanes),violations:violation,parkUsableAtXMinus6_1:bay.length,parkS:bay,note:'Existing left layby and actual body footprint only'};
});
report.passed=Object.values(report.tests).filter(x=>x.status==='PASS').length;report.failed=Object.values(report.tests).filter(x=>x.status==='FAIL').length;
await writeFile(output,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(report.failed)process.exitCode=1;
