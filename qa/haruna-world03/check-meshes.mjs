// Independent release test of shipped mesh/contact fields. No DOM, GPU or screenshot.
// Usage: node check-meshes.mjs <World03 overlay>/assets
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import vm from 'node:vm';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const root=path.resolve(process.argv[2]);const read=f=>fs.readFileSync(path.join(root,f));const imp=f=>import(pathToFileURL(path.join(root,f)));const j=f=>JSON.parse(read(f));const sha=x=>createHash('sha256').update(x).digest('hex');const r=x=>+x.toFixed(8);
const {buildJunction}=await imp('haruna-network.mjs'),{buildGround,planHouse}=await imp('haruna-runtime.mjs'),{createBridge}=await imp('bridge/bridge.mjs'),{loadEcologyAssets,buildEcology}=await imp('ecology/ecology.mjs');
const net=buildJunction(j('haruna-road.json')),grid=j('terrain-grid.json'),br=createBridge(net),land=br.reshapeGround(buildGround(net,grid),grid),house=planHouse(net,land),{batches}=br.buildParts(land);
const out={method:'Release modules; independent X/Z indexed triangle overlap, world-space batch matrices, disk/triangle distance. Not a browser or survey.'};
const geom=(p,idx)=>{let o=[];for(let i=0;i<idx.length;i+=3){const tri=idx.slice(i,i+3).map(k=>p.slice(k*3,k*3+3));const [a,b,c]=tri;tri.box=[Math.min(a[0],b[0],c[0]),Math.min(a[2],b[2],c[2]),Math.max(a[0],b[0],c[0]),Math.max(a[2],b[2],c[2])];o.push(tri)}return o};
const bdis=(a,b)=>a[2]<b[0]-1e-8||b[2]<a[0]-1e-8||a[3]<b[1]-1e-8||b[3]<a[1]-1e-8;
const P=v=>[v[0],v[2]], orient=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2);
const height=(t,p)=>{let [a,b,c]=t,aa=P(a),bb=P(b),cc=P(c),d=orient(aa,bb,cc);assert.ok(Math.abs(d)>1e-12);return a[1]+(b[1]-a[1])*orient(aa,p,cc)/d+(c[1]-a[1])*orient(aa,bb,p)/d};
const clip=(poly,h)=>{let out=[];for(let i=0;i<poly.length;i++){let p=poly[i],q=poly[(i+1)%poly.length],a=h(p),b=h(q);if(a>=0)out.push(p);if((a>0&&b<0)||(a<0&&b>0)){let u=a/(a-b);out.push([p[0]+u*(q[0]-p[0]),p[1]+u*(q[1]-p[1])])}}return out};
const cross=(a,b)=>{let q=a.map(P),f=b.map(P),sign=Math.sign(orient(...f));if(!sign)return [];for(let i=0;i<3;i++)q=clip(q,p=>sign*orient(f[i],f[(i+1)%3],p));return q};
const index=(tris,step=12)=>{const bins=new Map();for(let i=0;i<tris.length;i++){const b=tris[i].box;for(let x=Math.floor(b[0]/step);x<=Math.floor(b[2]/step);x++)for(let z=Math.floor(b[1]/step);z<=Math.floor(b[3]/step);z++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i)}}return box=>{const a=new Set();for(let x=Math.floor(box[0]/step);x<=Math.floor(box[2]/step);x++)for(let z=Math.floor(box[1]/step);z<=Math.floor(box[3]/step);z++)for(const i of bins.get(x+','+z)||[])if(!bdis(box,tris[i].box))a.add(i);return [...a].map(i=>tris[i])}};
const soil=geom(land.pos,land.idx),road=geom(net.positions,net.indices),R=index(road),G=index(soil),B=batches.map(b=>geom(b.pos,b.idx)),W=index(B.at(-1));
function overlap(as,others,domain=(p=>p)){let regions=0,points=0,sq=0,lo=Infinity,hi=-Infinity;for(const a of as){if(area(a.map(P))<1e-8)continue;for(const b of others(a.box)){if(area(b.map(P))<1e-8)continue;let s=domain(cross(a,b));const ar=area(s);if(ar<1e-8)continue;regions++;sq+=ar;for(const v of s){const delta=height(a,v)-height(b,v);lo=Math.min(lo,delta);hi=Math.max(hi,delta);points++}}}return {intersections:regions,extremumVertices:points,projectedAreaM2:r(sq),minM:regions?r(lo):null,maxM:regions?r(hi):null}};
const st=p=>br.station(...p),roadAtCross=road.filter(t=>t.some(p=>Math.abs(br.lateral(p[0],p[2]))<8&&st(P(p))>=-16&&st(P(p))<=br.span+16)),domain=(l,h)=>p=>clip(clip(p,v=>st(v)-l),v=>h-st(v));
const penetration=overlap(roadAtCross,G,domain(-10,br.span+10)),roadWater=overlap(roadAtCross,W,domain(0,br.span)),waterSoil=overlap(B.at(-1),G),girderSoil=overlap(B[1],G,domain(1.4,br.span-1.4));
const slab=overlap(B[0],R),widthArea=overlap(roadAtCross,G,domain(0,br.span)).projectedAreaM2;
assert.ok(penetration.minM>0&&roadWater.minM>2&&waterSoil.minM>0&&girderSoil.minM>1);
assert.ok(Math.abs(slab.minM+.42)<.001&&Math.abs(slab.maxM+.42)<.001);assert.ok(Math.abs(slab.projectedAreaM2-widthArea)<.001);
const feet=B[2].filter(t=>Math.max(...t.map(v=>v[1]))-Math.min(...t.map(v=>v[1]))<1e-9);assert.equal(feet.length,12);const footSoil=overlap(feet,G);assert.ok(footSoil.maxM<-.25);
out.bridge={spanM:r(br.span),roadAboveSoil:penetration,roadAboveWater:roadWater,waterAboveBed:waterSoil,centralGirderSurfacesAboveSoil:girderSoil,slabUndersideMinusPhysicalRoad:slab,deckProjectedAreaM2:widthArea,footBottomMinusSoil:footSoil};
const entry=fs.readdirSync(root).find(n=>/^game-.*\.js$/.test(n)),code=read(entry).toString(),start=code.indexOf('var e=`attached`'),end=code.indexOf(',v4=512,y4=',start);assert.ok(start>0&&end>start);
const T=vm.runInNewContext(code.slice(start,end)+';({Geometry:xo,Attr:q,Mesh:J,Material:Y,Group:hi,Color:K,Instanced:hl,Matrix:fr})',{console,performance,TextEncoder,TextDecoder,setTimeout,clearTimeout},{timeout:4000});T.pbr=()=>({});T.ecologyTexture=()=>null;
const assets=await loadEcologyAssets(async url=>Uint8Array.from(fs.readFileSync(new URL(url))).buffer),args={net,grid,house,ground:land,assets,exclude:br.contains};
const scene=buildEcology(T,args),layout=scene.layout;const names=['sugi','pine','maple','fern','sedge'],counts=[0,0,0,0,0];let minR=Infinity,minW=Infinity,minBuilding=Infinity,maxRoot=0,minProj=0;
function pointSeg(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)}
function pd(p,t){const a=t.map(P),q=a.map((v,i)=>orient(v,a[(i+1)%3],p));return Math.min(...q)>=-1e-8||Math.max(...q)<=1e-8?0:Math.min(...a.map((v,i)=>pointSeg(p,v,a[(i+1)%3])))}
for(const tree of layout){const {x,y,z,r:radius}=tree,p=[x,z],near=radius+10,box=[x-near,z-near,x+near,z+near];counts[tree.kind]++;for(const t of R(box))minR=Math.min(minR,pd(p,t)-radius);for(const t of W(box))minW=Math.min(minW,pd(p,t)-radius);
 const yy=G([x,z,x,z]).filter(t=>pd(p,t)<1e-8).map(t=>height(t,p));assert.ok(yy.length>0);maxRoot=Math.max(maxRoot,...yy.map(h=>Math.abs(y-h)));
 if(house){const dx=x-house.x,dz=z-house.z,c=Math.cos(house.yaw),s=Math.sin(house.yaw);const hx=dx*c-dz*s,hz=dx*s+dz*c;minBuilding=Math.min(minBuilding,Math.hypot(Math.max(0,Math.abs(hx)-4.9),Math.max(0,Math.abs(hz)-3.9))-radius)}}
assert.ok(counts.every(n=>n>100)&&maxRoot<1e-5&&minR>0&&minW>0&&minBuilding>0);
const camera=[[0,0],...net.arms.flatMap(a=>[a.pt(.33*a.length),a.pt(.95*a.length),a.pt(.5*a.length)].map(P)),[0,0]];
const by=new Map(layout.map(t=>[Math.fround(t.x)+':'+Math.fround(t.z),t]));
function trace(ec){const rows=[];let matrixSamples=0;const canopyCount=counts.slice(0,3).reduce((a,b)=>a+b);
 for(const pos of camera){ec.update(...pos);const groups=new Map(),hum=[];
  for(const mesh of ec.group.children){const [sp,v,l,mat]=mesh.name.split(' '),A=mesh.instanceMatrix.array;
   for(let i=0;i<mesh.count;i++){const a=i*16,k=A[a+12]+':'+A[a+14],p=by.get(k),lod=+l.slice(1);assert.ok(p&&names[p.kind]===sp&&p.variant===+v);assert.equal(A[a+13],Math.fround(p.y));assert.ok(Math.abs(A[a+5]-p.h)<1e-4&&Math.abs(Math.hypot(A[a],A[a+2])-p.r)<1e-5);
    if(groups.has(k))assert.equal(lod,groups.get(k),'two LODs shown for one stem');else groups.set(k,lod);matrixSamples++;
   }}
  let nt=0,levels=[0,0,0];for(const [key,lod] of groups){let t=by.get(key);if(t.kind<3)nt++;levels[lod]++;hum.push(t.id+':'+lod)}assert.equal(nt,canopyCount);assert.deepEqual(levels,Array.from(ec.stats.active));
  rows.push({levels,identityAndLOD:sha(hum.sort().join('\n'))})}
 return {rows,matrixSamples}}
const one=trace(scene),s2=buildEcology(T,args),two=trace(s2);assert.deepEqual(one,two);scene.dispose();s2.dispose();
out.ecology={layoutCount:layout.length,counts:Object.fromEntries(names.map((n,i)=>[n,counts[i]])),maxRootToActualIndexedGroundM:r(maxRoot),minCrownToActualRoadM:r(minR),minCrownToActualWaterM:r(minW),minCrownToFrontageEnvelopeM:r(minBuilding),consecutiveIndependentRuns:2,deterministicTrace:one};
console.log(JSON.stringify(out,null,2));
