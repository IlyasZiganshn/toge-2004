// Genuine GSI FY2023 terrain reference, game-relative artistic reconstruction.
// Non-map scenery. Native PBR and road unchanged; no external runtime API,
// raw geographic grids or photographic backdrops are distributed.
import {sectorPlan} from './surface-sectors-plan.mjs';
const PIN={"rawBytes":1189120,"rawSHA":"6bf7a7d253eb32c2ee5258c1c151c12fa52ddd8beb7e0ae6947b58d516b36b9b","nativeOwnersSHA":"23462ff648e6680930bc6908f9f381ce582e5cfd901346c23ee25a366f042dcf","localizedNativeTriangleCount":1602,"renderBatches":9,"newTriangles":40050,"addedTriangles":38448,"corridorAffectedNormalVertices":991,"corridorChangedYVertices":660,"baseSource":{"sourceTrianglesTotal":124104,"sourcePositionSHA":"d35f0643cf86d612255886d2b68587cb0f9494b8cb6e3a65476089ebf3a8993f","sourceIndexSHA":"81c5019311fd146bc9f41f73214423397961d289296390d9ac5257aeb7887749","sourceNormalSHA":"4764520cea94bcbccad6f268b1110795f562f364b3879213689abf1de54f3d21","sourceUVSHA":"ba53e1b2ab3c425d725c12f9233d76f219b6039358ba4d78203a5ba59f7ef165","sourceColorSHA":"593a889b852c35a78785e90d5179f90382f4c665c17797f79368b348f3c22114"},"corridorSource":{"vertices":28665,"triangles":48078,"sourcePositionSHA":"f2d2d0a2b9fc13c3c167600fc2c37261630b290ae2e5c26739fe1c751ec38fa7","sourceIndexSHA":"7e7fff61325db03e3e0c056a29f1c1c22bb45df70b773fb7dc59b9685fd76ce9","sourceNormalSHA":"9a64976aed0c3389019b86480344f8a300321650c0724d3cf995046142c86c82"},"worldBounds":[[-319.1824035644531,-61.116539001464844,462.14056396484375],[-139.93710327148438,26.614742279052734,749.6804809570312]]};
const DSM='Shakemachi survey DSM / road-adjusted cut and fill',COR='Shakemachi Route 33 / modelled metric earth shoulders';
const file=name=>new URL('./gsi-surface/'+name,import.meta.url).href;
const sha=async a=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(x=>x.toString(16).padStart(2,'0')).join('');
const read=async h=>{const r=await fetch(h,{credentials:'same-origin'});if(!r.ok)throw Error('GSI surface HTTP '+r.status);return r.arrayBuffer()};
export function decodeSurface(b){
 const v=new DataView(b);if(b.byteLength!==PIN.rawBytes||new TextDecoder().decode(new Uint8Array(b,0,7))!=='TGSRF01'||v.getUint8(7)!==0)throw Error('GSI surface header');
 let off=8;const ui=()=>{const n=v.getUint32(off,true);off+=4;return n},si=()=>{const n=v.getInt32(off,true);off+=4;return n};
 const version=ui(),num=ui(),nb=ui(),nvTotal=ui(),ntTotal=ui(),nc=ui();
 if(version!==1||num!==PIN.localizedNativeTriangleCount||nb!==PIN.renderBatches||ntTotal!==PIN.newTriangles||nvTotal<20000||nvTotal>45000||nc!==PIN.corridorAffectedNormalVertices)throw Error('GSI surface pinned counts');
 const owners=new Uint32Array(b.slice(off,off+4*num));off+=4*num;if(owners.some((a,i)=>a>=PIN.baseSource.sourceTrianglesTotal||(i&&owners[i-1]>=a)))throw Error('GSI surface owner IDs');
 const keys=new Set(),batches=[];let totalV=0,totalT=0;
 for(let j=0;j<nb;j++){
  const x=si(),z=si(),nv=ui(),nt=ui(),key=x+','+z;
  if(keys.has(key)||nv<3||nv>=65536||!(nt>0)||off+nv*44+nt*6>b.byteLength)throw Error('GSI surface batch bounds');keys.add(key);
  const inter=new Float32Array(b.slice(off,off+nv*44));off+=nv*44;
  const index=new Uint16Array(b.slice(off,off+nt*6));off+=nt*6;
  if(inter.some(n=>!Number.isFinite(n))||index.some(n=>n>=nv))throw Error('GSI surface invalid finite geometry');
  totalV+=nv;totalT+=nt;batches.push({key,nv,nt,inter,index});
 }
 if(totalV!==nvTotal||totalT!==ntTotal||off+20*nc!==b.byteLength)throw Error('GSI surface incomplete');
 const changes=[];let prior=-1;
 for(let i=0;i<nc;i++){
  const id=ui(),q=[];for(let j=0;j<4;j++){q.push(v.getFloat32(off,true));off+=4}
  if(id<=prior||id>=PIN.corridorSource.vertices||!q.every(Number.isFinite)||q[2]<0)throw Error('GSI shoulder change invalid');prior=id;changes.push([id,...q]);
 }
 return {owners,batches,changes};
}
export async function loadGsiSurface(reader=read){
 const t=performance.now();
 if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1'&&new URLSearchParams(location.search).get('gsiSurface')==='off')return {error:'QA original terrain control'};
 try{
  if(!globalThis.crypto?.subtle)throw Error('Secure geometry verification unavailable');
  let raw;
  try{
   raw=await reader(file('right-ground.bin.gz'));const a=new Uint8Array(raw);
   if(a[0]===31&&a[1]===139){if(typeof DecompressionStream!=='function')throw Error('gzip unsupported');raw=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
   if(raw.byteLength!==PIN.rawBytes||await sha(raw)!==PIN.rawSHA)throw Error('GSI geometry decoded SHA mismatch');
  }catch(e){raw=await reader(file('right-ground.bin'));if(raw.byteLength!==PIN.rawBytes||await sha(raw)!==PIN.rawSHA)throw Error('GSI raw SHA mismatch')}
  const data=decodeSurface(raw);if(await sha(data.owners)!==PIN.nativeOwnersSHA)throw Error('GSI owner signature');
  return {data,loadMs:performance.now()-t};
 }catch(e){console.warn('GSI reconstructed terrain not loaded; native terrain retained:',e.message);return {error:e.message||String(e)}}
}
function source(scene,name,tri,nv){
 const mesh=scene.getObjectByName(name),wrapper=scene.getObjectByName(name+' / visible sectors'),plan=sectorPlan.sources.find(a=>a.name===name);
 if(!mesh?.isMesh||mesh.visible||!wrapper||!plan||plan.triangles!==tri||wrapper.children.length!==plan.chunks.length||Array.isArray(mesh.material))throw Error('Native GSI source/sector mismatch: '+name);
 const geometry=mesh.geometry,p=geometry.attributes.position.array,i=geometry.index.array;
 if(i.length!==tri*3||(nv&&p.length!==nv*3)||geometry.attributes.normal.array.length!==p.length)throw Error('Native source count: '+name);
 return {mesh,wrapper,plan,geometry,p,i};
}
function sectorObjects(src){
 const all=[];for(const p of src.plan.chunks){
  const mesh=src.wrapper.children.find(m=>m.name===src.mesh.name+' / render sector '+p.key);
  if(!mesh||mesh.material!==src.mesh.material||mesh.geometry.attributes.position!==src.geometry.attributes.position)throw Error('Native sector missing: '+p.key);
  all.push({p,mesh});
 }return all
}
async function exactSource(base,cor){
 const src=[
  [base.p,PIN.baseSource.sourcePositionSHA],[base.i,PIN.baseSource.sourceIndexSHA],[base.geometry.attributes.normal.array,PIN.baseSource.sourceNormalSHA],
  [base.geometry.attributes.uv.array,PIN.baseSource.sourceUVSHA],[base.geometry.attributes.color.array,PIN.baseSource.sourceColorSHA],
  [cor.p,PIN.corridorSource.sourcePositionSHA],[cor.i,PIN.corridorSource.sourceIndexSHA],[cor.geometry.attributes.normal.array,PIN.corridorSource.sourceNormalSHA]
 ];
 const hashes=await Promise.all(src.map(([a])=>sha(a)));if(hashes.some((h,i)=>h!==src[i][1]))throw Error('Actual DSM / shoulder source bytes changed');
}
function field(){
 const bins=new Map(),sources=[],H=4,EPS=.00006;
 const key=(x,z)=>x+','+z;
 function add(p,i,box){
  const sid=sources.length;sources.push({p,i});
  for(let n=0;n<i.length;n+=3){const a=i[n]*3,b=i[n+1]*3,c=i[n+2]*3,x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c]),z0=Math.min(p[a+2],p[b+2],p[c+2]),z1=Math.max(p[a+2],p[b+2],p[c+2]);
   if(box&&(x1<box[0]||x0>box[2]||z1<box[1]||z0>box[3]))continue;
   for(let x=Math.floor((x0-EPS)/H);x<=Math.floor((x1+EPS)/H);x++)for(let z=Math.floor((z0-EPS)/H);z<=Math.floor((z1+EPS)/H);z++){
    const k=key(x,z);let v=bins.get(k);if(!v){v=[];bins.set(k,v)}v.push(sid,n);
   }
  }
 }
 function at(x,z){
  let h=-Infinity;const rows=bins.get(key(Math.floor(x/H),Math.floor(z/H)))||[];
  for(let j=0;j<rows.length;j+=2){
   const {p,i}=sources[rows[j]],n=rows[j+1],a=3*i[n],b=3*i[n+1],c=3*i[n+2],ux=p[b]-p[a],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vz=p[c+2]-p[a+2],qx=x-p[a],qz=z-p[a+2],det=ux*vz-uz*vx;
   if(Math.abs(det)<1e-12)continue;
   const f=(qx*vz-qz*vx)/det,g=(ux*qz-uz*qx)/det;
   if(Math.min(f,g,1-f-g)<-1e-8)continue;h=Math.max(h,p[a+1]+f*(p[b+1]-p[a+1])+g*(p[c+1]-p[a+1]));
  }return h
 }
 return {add,at,get cells(){return bins.size}};
}
function geometry(T,b,C){
 const g=new T.Geometry();
 for(const [k,n,start] of [['position',3,0],['normal',3,3],['uv',2,6],['color',3,8]]){
  const a=new Float32Array(b.nv*n);for(let j=0;j<b.nv;j++)for(let c=0;c<n;c++)a[j*n+c]=b.inter[j*11+start+c];
  const v=new T.Attr(a,n);g.setAttribute(k,v);if(k==='uv')g.setAttribute('uv1',v);
 }
 g.setIndex(new C(b.index,1,false));g.computeBoundingSphere();return g;
}
function indexedSphere(old,p,idx){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const i of idx)for(let k=0;k<3;k++){const a=p[i*3+k];lo[k]=Math.min(lo[k],a);hi[k]=Math.max(hi[k],a)}
 const center=lo.map((a,k)=>(a+hi[k])*.5),radius=Math.hypot(...lo.map((a,k)=>(hi[k]-a)*.5))+.0001;
 const s=old.clone();s.center.set(...center);s.radius=radius;return s;
}
export async function installGsiSurface(T,scene,sectorReport,ground,baseGroundAt,sourceData){
 const t=performance.now(),prior=ground.at,stats={enabled:false,reportVersion:1};
 if(!sourceData?.data)return {stats:{...stats,reason:sourceData?.error||'Unavailable'}};
 const roll=[],owned=[];let group;
 try{
  if(!sectorReport?.enabled)throw Error('Validated native surface sectors required');
  const base=source(scene,DSM,PIN.baseSource.sourceTrianglesTotal),cor=source(scene,COR,PIN.corridorSource.triangles,PIN.corridorSource.vertices);
  await exactSource(base,cor);
  const validationMs=performance.now()-t,d=sourceData.data,chosen=new Set(d.owners),seen=new Set(),staged=[],originalTypes=base.geometry.index.constructor;
  // Stage replacement of exactly the precomputed owner triangles. Recheck
  // native index spans and keep every other source triangle bit-for-bit.
  for(const {p,mesh} of sectorObjects(base)){
   const g=mesh.geometry,old=g.index,ar=old.array;
   let n=0,removed=0;for(const q of p.groups)for(const [start,count]of q.runs)for(let j=start;j<start+count;j++){n++;if(chosen.has(j))removed++}
   if(n*3!==ar.length)throw Error('Base sector count changed');
   if(!removed)continue;
   const kept=new ar.constructor(ar.length-removed*3);let ptr=0,out=0;
   for(const q of p.groups)for(const [start,count]of q.runs)for(let j=start;j<start+count;j++){
    const drop=chosen.has(j);if(drop){if(seen.has(j))throw Error('Duplicate owner triangle');seen.add(j)}
    for(let k=0;k<3;k++){const val=ar[ptr++];if(val!==base.i[j*3+k])throw Error('Base sector ordering changed');if(!drop)kept[out++]=val}
   }
   if(ptr!==ar.length||out!==kept.length)throw Error('Invalid base sector partition');
   staged.push({mesh,g,old,visible:mesh.visible,next:new old.constructor(kept,1,old.normalized)});
  }
  if(seen.size!==chosen.size||seen.size!==PIN.localizedNativeTriangleCount)throw Error('Missing owner triangle');
  const P=new Float32Array(cor.p),N=new Float32Array(cor.geometry.attributes.normal.array),changed=new Uint8Array(P.length/3);
  let changedY=0;for(const [id,y,nx,ny,nz]of d.changes){if(P[3*id+1]!==y)changedY++;P[3*id+1]=y;N[3*id]=nx;N[3*id+1]=ny;N[3*id+2]=nz;changed[id]=1}
  if(changedY!==PIN.corridorChangedYVertices)throw Error('Native shoulder displacement count changed');
  const Pattr=new T.Attr(P,3),Nattr=new T.Attr(N,3),corrStaged=[];
  for(const {p,mesh}of sectorObjects(cor)){
   const g=mesh.geometry,ar=g.index.array;
   if(!ar.some(i=>changed[i]))continue;
   // Source remains pinned hidden. Render sibling's vertex attr shared
   // among changed sectors, untouched index, UV, color and material.
   let ptr=0;for(const q of p.groups)for(const [start,count] of q.runs)for(let j=start;j<start+count;j++)for(let k=0;k<3;k++)if(ar[ptr++]!==cor.i[j*3+k])throw Error('Shoulder sector source ordering changed');
   if(ptr!==ar.length)throw Error('Shoulder sector incomplete');
   corrStaged.push({g,oldP:g.attributes.position,oldN:g.attributes.normal,oldSphere:g.boundingSphere,nextSphere:indexedSphere(g.boundingSphere,P,ar)});
  }
  if(!corrStaged.length)throw Error('Missing affected shoulder sector');
  // Same native stock earth material for all 9 static meshes. No extra
  // shader program; existing day/night, mirrors, wetness and shadow policy.
  const baseField=field(),corrField=field(),bounds=PIN.worldBounds,box=[bounds[0][0]-3,bounds[0][2]-3,bounds[1][0]+3,bounds[1][2]+3];
  group=new T.Group();group.name='Haruna / actual GSI-informed right terrain contours';
  for(const b of d.batches){const geo=geometry(T,b,originalTypes),m=new T.Mesh(geo,base.mesh.material);m.name='Haruna right terrain / fixed sector '+b.key;m.receiveShadow=base.mesh.receiveShadow;m.castShadow=base.mesh.castShadow;m.frustumCulled=true;
   // Respect active performance epoch's cull metadata: no false dynamic
   // render sectors or unbounded spheres. Exact static 96m world bounds.
   group.add(m);owned.push(geo);baseField.add(geo.attributes.position.array,geo.index.array);
  }
  corrField.add(P,cor.i,box);
  function at(x,z){
   const old=prior(x,z);if(x<box[0]||z<box[1]||x>box[2]||z>box[3])return old;
   const baseY=baseField.at(x,z),corrY=corrField.at(x,z),next=Math.max(Number.isFinite(baseY)?baseY:baseGroundAt(x,z),corrY);
   // Outside altered triangles, Float32 render arrays versus original
   // double lookup can differ by microns. Keep original exact query there.
   return Number.isFinite(next)&&Math.abs(next-old)>.0002?next:old;
  }
  // Commit atomically after all source, geometry and spatial checks.
  for(const q of staged){q.g.setIndex(q.next);if(q.next.count===0)q.mesh.visible=false;roll.push(()=>{q.g.setIndex(q.old);q.mesh.visible=q.visible})}
  for(const q of corrStaged){q.g.setAttribute('position',Pattr);q.g.setAttribute('normal',Nattr);q.g.boundingSphere=q.nextSphere;roll.push(()=>{q.g.setAttribute('position',q.oldP);q.g.setAttribute('normal',q.oldN);q.g.boundingSphere=q.oldSphere})}
  scene.add(group);ground.at=at;
  Object.assign(stats,{enabled:true,source:'GSI DEM1A / FY2023 / processed 2004-inspired scenery',supportStationM:[540,815],sourceGeometryUntouched:true,replacedNativeTriangles:seen.size,authoredTriangles:PIN.newTriangles,addedTriangles:PIN.addedTriangles,batches:group.children.length,changedSourceSectors:staged.length,changedShoulderSectors:corrStaged.length,changedShoulderVertices:changedY,baseLookupCells:baseField.cells,shoulderLookupCells:corrField.cells,loadMs:sourceData.loadMs,validationMs,installMs:performance.now()-t});
  const reanchor=layout=>{
   const start=performance.now(),rooted={trees:0,lowPlants:0,total:0,minDeltaM:Infinity,maxDeltaM:-Infinity,maxOldRootOffsetM:0,maxResidualM:0};
   // Called after exact original ecological selection and all source
   // variant checks, before matrices/LOD bounds and shadow forms. Only Y
   // changes; original IDs, XZ, species, scale, variants and rotations stay.
   for(const p of layout){
    if(p.x<box[0]||p.z<box[1]||p.x>box[2]||p.z>box[3])continue;
    const old=prior(p.x,p.z),next=at(p.x,p.z),dy=next-old;if(Math.abs(dy)<=.0002)continue;
    const oldOffset=p.y-old;p.y+=dy;rooted.maxOldRootOffsetM=Math.max(rooted.maxOldRootOffsetM,Math.abs(oldOffset));rooted.maxResidualM=Math.max(rooted.maxResidualM,Math.abs((p.y-next)-oldOffset));
    rooted.total++;if(p.kind<3)rooted.trees++;else rooted.lowPlants++;rooted.minDeltaM=Math.min(rooted.minDeltaM,dy);rooted.maxDeltaM=Math.max(rooted.maxDeltaM,dy);
   }
   if(!rooted.total){rooted.minDeltaM=0;rooted.maxDeltaM=0}
   rooted.ms=performance.now()-start;stats.roots=rooted;return rooted;
  };
  return {stats,reanchor};
 }catch(e){
  for(const undo of roll.reverse())undo();group?.removeFromParent?.();for(const g of owned)g.dispose?.();ground.at=prior;
  console.warn('GSI surface omitted; exact native terrain retained:',e.message);return {stats:{...stats,enabled:false,reason:e.message||String(e),installMs:performance.now()-t}};
 }
}
