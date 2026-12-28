// CPU geometry acceptance. Reads the actual prepared region, not a design image.
// Usage: node check-terrain-detail.mjs <assembled assets> [--forest] [--require-hook]
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import vm from 'node:vm';
import {buildTerrainDetail,bridgeSkirtBurial,TREATMENT} from './terrain-detail.mjs';
const dir=path.resolve(process.argv[2]),load=f=>fs.readFileSync(path.join(dir,f)),json=f=>JSON.parse(load(f)),mod=f=>import(pathToFileURL(path.join(dir,f))),sha=x=>createHash('sha256').update(x).digest('hex');
const inputs=Object.fromEntries(['haruna-network.mjs','haruna-runtime.mjs','haruna-road.json','terrain-grid.json','lake/haruna-lake.json'].map(f=>[f,sha(load(f))])),ownSHA=sha(fs.readFileSync(new URL('./terrain-detail.mjs',import.meta.url)));
if(process.argv.includes('--require-hook'))assert.equal(sha(load('terrain-detail/terrain-detail.mjs')),ownSHA,'Installed earthwork source differs from checked source');
const [n,rt,br,gr,lk,eco]=await Promise.all(['haruna-network.mjs','haruna-runtime.mjs','bridge/bridge.mjs',load('haruna-runtime.mjs').toString().includes("from './world06-ground.mjs'")?'world06-ground.mjs':'world05-ground.mjs','lake/haruna-lake.mjs','ecology/layout.mjs'].map(mod));
const data=json('haruna-road.json'),grid=json('terrain-grid.json'),water=json('lake/haruna-lake.json'),net=n.buildJunction(data),bridge=br.createBridge(net),ground=gr.buildExtensionGround(net,grid,bridge,rt.buildGround,rt.terrainSample),lake=lk.createLake(water,data.origin);lake.validate(net,grid);for(const t of ground.tiles)lake.conditionGround(t.ground);
const code=load('haruna-runtime.mjs').toString(),present=code.includes('terrainDetail.addToScene(T,scene)')&&code.includes('terrainDetail.blocked(x,z,r)')&&code.includes('bridgeSkirtBurial(roadId,A,B,bridge,baseBury,ground)');
if(process.argv.includes('--require-hook'))assert(present,'Missing live W06 hooks');
const snapshot=(v)=>{const h=createHash('sha256');for(const a of v)h.update(new Uint8Array(new Float64Array(a).buffer));return h.digest('hex')};
const native=()=>snapshot([net.positions,net.indices,net.slots,...ground.tiles.flatMap(t=>[t.ground.pos,t.ground.idx])]),before=native(),detail=buildTerrainDetail(net,ground),after=native();assert.equal(before,after);
const orient=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const lerp=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));const area=p=>p.reduce((a,v,i)=>i>=2?a+Math.abs(orient(p[0],p[i-1],v))*.5:a,0);
const box=p=>[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[2])),Math.max(...p.map(v=>v[2]))],inter=(a,b)=>a[0]<=b[1]&&b[0]<=a[1]&&a[2]<=b[3]&&b[2]<=a[3];
const merge=b=>[Math.min(...b.map(x=>x[0])),Math.max(...b.map(x=>x[1])),Math.min(...b.map(x=>x[2])),Math.max(...b.map(x=>x[3]))];
function clip(p,tri){const sign=Math.sign(orient(...tri));for(let i=0;i<3&&p.length;i++){const a=tri[i],b=tri[(i+1)%3],out=[];for(let j=0;j<p.length;j++){const u=p[j],v=p[(j+1)%p.length],x=sign*orient(a,b,u),y=sign*orient(a,b,v);if(x>=0)out.push(u);if((x>=0)!==(y>=0))out.push(lerp(u,v,x/(x-y)))}p=out}return p}
function onSegment(a,b,t){const sign=Math.sign(orient(...t));let u=0,v=1;for(let i=0;i<3;i++){const p=t[i],q=t[(i+1)%3],c=sign*orient(p,q,a),d=sign*orient(p,q,b);if(c<0&&d<0)return null;if(c<0)u=Math.max(u,c/(c-d));if(d<0)v=Math.min(v,c/(c-d))}return v>=u?[u,v]:null}
const py=(q,p)=>{const d=orient(...p);return (orient(p[1],p[2],q)*p[0][1]+orient(p[2],p[0],q)*p[1][1]+orient(p[0],p[1],q)*p[2][1])/d};
function visit(b,fn){for(let i=Math.floor(b[0]/8);i<=Math.floor(b[1]/8);i++)for(let j=Math.floor(b[2]/8);j<=Math.floor(b[3]/8);j++)fn(i+','+j)}
class Index{constructor(){this.map=new Map}insert(p){const rec={p,b:box(p)};visit(rec.b,k=>{if(!this.map.has(k))this.map.set(k,[]);this.map.get(k).push(rec)})}query(p){const b=box(p),set=new Set;visit(b,k=>{for(const obj of this.map.get(k)||[])if(inter(b,obj.b))set.add(obj.p)});return set}}
const rings=detail.sections,region=merge(detail.polys.map(box)),wbox=box([[30,0,-150],[45,0,-99]]),context=[region,wbox],soil=new Index(),road=new Index(),wet=new Index();
// Own edge ledger by actual rendered top coordinates, not a nearest-station guess.
const targetEdges=new Map(),owners=new Map();for(let i=0;i<net.indices.length;i+=3)for(let j=0;j<3;j++){
 const a=net.indices[i+j],b=net.indices[i+(j+1)%3],k=a<b?a+':'+b:b+':'+a;if(owners.has(k))owners.delete(k);else owners.set(k,[a,b,net.triangles[i/3].id])}
// Native boundary closure evaluates A + (B - A) even at t=1; that
// expression can differ from B by an ulp near the coordinate origin.
const pointKey=v=>v.map(x=>Math.round(x*1e7)).join(','),edgeKey=(a,b)=>pointKey(a)+'|'+pointKey(b),vertex=i=>net.positions.slice(i*3,i*3+3),legacyBoxes=[];
for(const [a,b,id] of owners.values())if(id==='inbound'||id==='junction'){const v=vertex(a),w=vertex(b);targetEdges.set(edgeKey(v,w),id);legacyBoxes.push(box([v,w]))}
context.push(merge(legacyBoxes));
const meshVerts=(g,i)=>g.idx.slice(i,i+3).map(n=>g.pos.slice(n*3,n*3+3));
for(const t of net.triangles){const p=[t.A,t.B,t.C];if(inter(region,box(p)))road.insert(p)}
for(const t of ground.tiles){const tile=[t.x0,t.x1,-t.n1,-t.n0],wanted=context.filter(x=>inter(x,tile));if(!wanted.length)continue;
 const g=t.ground,v=g.pos;for(let i=0;i<g.idx.length;i+=3){const a=3*g.idx[i],b=3*g.idx[i+1],c=3*g.idx[i+2],bounds=[Math.min(v[a],v[b],v[c]),Math.max(v[a],v[b],v[c]),Math.min(v[a+2],v[b+2],v[c+2]),Math.max(v[a+2],v[b+2],v[c+2])];
 if(wanted.some(x=>inter(x,bounds)))soil.insert(meshVerts(g,i))}}
for(let i=0;i<water.triangles.length;i+=3)wet.insert(water.triangles.slice(i,i+3).map(j=>[water.ring[j][0],0,-water.ring[j][1]]));
let gap=-Infinity,soilSubintervals=0;function gapAlong(a,b){let hi=-Infinity;let coverage=[];for(const tri of soil.query([a,b])){const seg=onSegment(a,b,tri);if(!seg)continue;coverage.push(seg);for(const t of seg){const p=lerp(a,b,t);hi=Math.max(hi,p[1]-py(p,tri));soilSubintervals++}}
 coverage.sort((a,b)=>a[0]-b[0]);let extent=0;for(const [lo,u] of coverage){assert(lo<=extent+1e-6);extent=Math.max(extent,u)}assert(extent>=1-1e-6,'No exact soil below segment');return hi}
let earthArea=0,stoneArea=0,soilArea=0,waterOverlap=0,roadOverlap=0,fold=0,nTests=0,earthSoilPairs=0,interiorCrests=0,maxCrestGap=0,maxCrossGrade=0;
let noEscape=0;const earthIdx=new Index;
for(let bi=0;bi<detail.batches.length;bi++){const g=detail.batches[bi];assert.equal(g.pos.length,g.col.length);assert.equal(g.pos.length/3,g.uv.length/2);
 for(let i=0;i<g.idx.length;i+=3){const p=meshVerts(g,i),ar=area(p);assert(ar>0&&orient(...p)<0);if(bi===0){earthArea+=ar;
   for(const other of earthIdx.query(p))fold+=area(clip(p,other));earthIdx.insert(p);
   for(const tri of soil.query(p)){const overlap=area(clip(p,tri));if(overlap>1e-10)earthSoilPairs++;soilArea+=overlap}
  }else stoneArea+=ar;
  if(bi===1){const q=p.reduce((o,v)=>o.map((n,i)=>n+v[i]/3),[0,0,0]);if(!detail.blocked(q[0],q[2],0))noEscape++}
  for(const tri of road.query(p)){roadOverlap+=area(clip(p,tri));nTests++}for(const tri of wet.query(p))waterOverlap+=area(clip(p,tri));
  const cen=p.reduce((a,v)=>a.map((n,j)=>n+v[j]/3),[0,0,0]);assert(detail.blocked(cen[0],cen[2],0),'unmasked face centre');
 }}
for(const rr of rings){for(let i=0;i<rr.length;i++){const r=rr[i];if(r.w>.99999){interiorCrests++;maxCrestGap=Math.max(maxCrestGap,r.edge[1]-r.profile[0][1]);assert.equal(r.edge[0],r.profile[0][0]);assert.equal(r.edge[2],r.profile[0][2]);}
 for(let j=1;j<r.profile.length;j++){const a=r.profile[j-1],b=r.profile[j];maxCrossGrade=Math.max(maxCrossGrade,(a[1]-b[1])/Math.hypot(a[0]-b[0],a[2]-b[2]))}
 if(i)gap=Math.max(gap,gapAlong(rr[i-1].profile.at(-1),r.profile.at(-1)));}for(const i of [0,rr.length-1])for(let j=1;j<rr[i].profile.length;j++)assert(gapAlong(rr[i].profile[j-1],rr[i].profile[j])<0,'open end');}
assert(roadOverlap<1e-5&&waterOverlap<1e-6&&fold<1e-6&&Math.abs(soilArea-earthArea)<1e-5&&noEscape===0,JSON.stringify({roadOverlap,waterOverlap,fold,soilArea,earthArea,noEscape,gap}));assert(gap<0&&maxCrossGrade<.619&&maxCrestGap<.035001,JSON.stringify({gap,maxCrossGrade,maxCrestGap}));
console.error('Earthwork exact road/water/soil/self intersections passed; checking native bridge and legacy skirts');
const skCode=code.slice(code.indexOf('function addTerrainAndRoad('),code.indexOf('export function planHouse('));const fake=fn=>{let strips=null;const mock=vm.runInNewContext('('+skCode.trim()+')',{triGeo:(T,pos,idx)=>({pos,idx,addGroup(){}}),buildExtensionGround:()=>ground,buildGround(){},terrainSample(){},bridgeSkirtBurial:fn});
 class Mesh{constructor(g){this.g=g}} class M{};mock({Mesh,Material:M,pbr:()=>({})},{add:m=>{if(m.name==='Shoulder / terrain seams')strips=m.g}},net,grid,bridge,{conditionGround(){}});assert(strips);return strips};
const oldSk=fake((id,a,b,br,base)=>base),newSk=fake(bridgeSkirtBurial);assert.equal(oldSk.idx.length,newSk.idx.length);assert(oldSk.idx.every((v,i)=>v===newSk.idx[i]));const legacyClosure=Object.fromEntries(['inbound','junction'].map(id=>[id,{examined:0,targeted:0,oldMaxBottomAboveGroundM:-Infinity,newMaxBottomAboveGroundM:-Infinity,maximumAdditionalDepthM:0}]));
let fixed=0,oldBridgeGap=-Infinity,newBridgeGap=-Infinity,bridgeEdges=0;
for(let i=0;i<oldSk.pos.length;i+=12){const seg=(g,o)=>Array.from(g.pos.slice(i+o,i+o+3)),oa=seg(oldSk,9),ob=seg(oldSk,6),a=seg(newSk,9),b=seg(newSk,6);const id=targetEdges.get(edgeKey(seg(newSk,0),seg(newSk,3)))??targetEdges.get(edgeKey(seg(newSk,3),seg(newSk,0)));if(id){const l=legacyClosure[id];l.examined++;
  const yo=gapAlong(oa,ob),yn=gapAlong(a,b);l.oldMaxBottomAboveGroundM=Math.max(l.oldMaxBottomAboveGroundM,yo);l.newMaxBottomAboveGroundM=Math.max(l.newMaxBottomAboveGroundM,yn);
  const delta=Math.max(oa[1]-a[1],ob[1]-b[1]);if(delta>1e-10){l.targeted++;assert(yo>=-.000101&&yn<=-.011999);l.maximumAdditionalDepthM=Math.max(l.maximumAdditionalDepthM,delta)}
 }
 if(!inter(wbox,box([a,b])))continue;
 const s=bridge.station((a[0]+b[0])/2,(a[2]+b[2])/2);if(Math.abs(bridge.lateral((a[0]+b[0])/2,(a[2]+b[2])/2))>5.35||Math.min(Math.abs(s),Math.abs(s-bridge.span))>=6.5)continue;bridgeEdges++;
 const ya=gapAlong(oa,ob),yb=gapAlong(a,b);oldBridgeGap=Math.max(oldBridgeGap,ya);newBridgeGap=Math.max(newBridgeGap,yb);
 assert(s<=1e-8||s>=bridge.span-1e-8,'closure inside bridge span');if(a[1]!==oa[1]||b[1]!==ob[1]){fixed++;assert.deepEqual(seg(oldSk,0),seg(newSk,0));assert.deepEqual(seg(oldSk,3),seg(newSk,3));assert(Math.abs(oa[1]-a[1]-.73)<1e-8);assert(Math.abs(ob[1]-b[1]-.73)<1e-8)}
}
if(present){assert(fixed>0&&oldBridgeGap>.47&&newBridgeGap<0);for(const l of Object.values(legacyClosure)){assert(l.examined>0&&l.targeted>0&&l.oldMaxBottomAboveGroundM>0&&l.newMaxBottomAboveGroundM<0,JSON.stringify(legacyClosure))}}
console.error('Native skirt extrema:',JSON.stringify({oldBridgeGap,newBridgeGap,legacyClosure}));
let forest=null;if(process.argv.includes('--forest')){const house=rt.planHouse(net,ground),common={ground,grid,net,house},lot=fs.existsSync(path.join(dir,'environment/lake-lot.mjs'))?(await mod('environment/lake-lot.mjs')).sitePose(net).blocked:()=>false,base=(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||lot(x,z,r),old=eco.planEcology({...common,exclude:base}),fresh=eco.planEcology({...common,exclude:(x,z,r)=>base(x,z,r)||detail.blocked(x,z,r)}),bad=fresh.filter(o=>detail.blocked(o.x,o.z,o.r)),suppressed=old.filter(o=>detail.blocked(o.x,o.z,o.r));assert.equal(bad.length,0);assert(suppressed.length>0);forest={oldCount:old.length,withEarthwork:fresh.length,oldFootprintsInEarthwork:suppressed.length,remainingFootprintsInEarthwork:bad.length}}
const sectionResults=rings.map(rr=>({side:rr[0].side,rows:rr.length,stationM:[rr[0].s,rr.at(-1).s],maxEastRoadToConditionedGroundM:Math.max(...rr.map(r=>r.height)),maxCrestToToeHorizontalM:Math.max(...rr.map(r=>r.toe)),fullLipRows:rr.filter(r=>r.w>.99999).length}));
console.log(JSON.stringify({method:'Headless native CPU geometry + exact planar clipping and strip/soil interval endpoint extrema; not an observed GPU frame. Earthwork only; no traffic or physics added.',inputHashes:inputs,detailSHA256:ownSHA,drawHook:present,nativeRoadAndSoilArraysBeforeAfter:before,roadFaces:net.indices.length/3,sectionResults,batches:detail.batches.map(b=>({name:b.name,vertices:b.pos.length/3,triangles:b.idx.length/3})),earthAreaM2:earthArea,earthSoilOverlapM2:soilArea,earthSoilOverlapPairs:earthSoilPairs,earthSelfOverlapM2:fold,stonePlanAreaM2:stoneArea,roadCandidates:nTests,allDetailRoadOverlapM2:roadOverlap,allDetailWaterOverlapM2:waterOverlap,exactToeMaxAboveSoilM:gap,soilSegmentExtrema:soilSubintervals,fullWidthCrestRows:interiorCrests,maxFullCrestDropBelowRoadM:maxCrestGap,maxCrossGradeAbs:maxCrossGrade,originalApproachGapM:oldBridgeGap,correctedApproachGapM:newBridgeGap,examinedBridgeApproachStrips:bridgeEdges,changedOfExaminedBridgeApproachStrips:fixed,legacyClosure,forest},null,2));
