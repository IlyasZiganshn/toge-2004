// Local candidate, modeled—not surveyed—independent Mikage→Haruna link.
// All old providers retain precedence. Simultaneous actual visual and physical
// triangle asset. No per-frame triangulation or asynchronous contact loads.
import {prepareAlternateContact,makeAlternateMesh} from './multi-alternate-road-runtime-044dfe9f66a3aa79.mjs';
import {ALT_WORLD_PINS} from './alternate-world-earliest-pins-37d73486e8c785dd.mjs';
import {rigidWorldFrame} from './legacy-world-contact.mjs';
import {MIKAGE_SOUTH_FRAME} from './mikage-south-connector.mjs';
const legacyFrame=rigidWorldFrame(MIKAGE_SOUTH_FRAME.translation,MIKAGE_SOUTH_FRAME.yaw);
let main=null,mainJob=null,worker=null,workerJob=null;
const hex=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),b=>b.toString(16).padStart(2,'0')).join('');
async function load(pin,fetcher=fetch){
 const r=await fetcher(new URL(pin.file,import.meta.url),{cache:'force-cache'});
 if(!r.ok||!r.body)throw Error('Alternate road pinned asset HTTP '+r.status);
 const b=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 if(b.byteLength!==pin.rawBytes||await hex(b)!==pin.rawSHA256)throw Error('Alternate road data pin mismatch');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
}
export async function loadAlternateWorld(fetcher=fetch){
 if(!mainJob)mainJob=load(ALT_WORLD_PINS.main,fetcher).then(data=>{
  if(data.schema!==1||data.roadChunks.length!==ALT_WORLD_PINS.roadChunks||data.supportChunks.length!==ALT_WORLD_PINS.supportChunks)throw Error('Alternate world data census');
  const contact=prepareAlternateContact(data.road);
  main={data,contact,patches:new Map(data.patches.map(p=>[p.id,p])),placement:makeLegacyPlacement(data,contact)};
  return main;
 });return mainJob;
}
export function alternateWorld(){if(!main)throw Error('Alternate native road not loaded');return main}
export async function loadAlternateWorker(fetcher=fetch){if(!workerJob)workerJob=load(ALT_WORLD_PINS.worker,fetcher).then(rows=>{worker=new Map(rows.map(p=>[p.id,p]));return worker});return workerJob}
export const alternateCoarseDelta=ALT_WORLD_PINS.coarseDelta;
export function alternatePartFaceCount(name,old){const x=alternateWorld().data.terrainPartFaceDelta[name];return old+(x??0)}
const crcTable=new Uint32Array(256);for(let i=0;i<256;i++){let x=i;for(let j=0;j<8;j++)x=x&1?0xedb88320^(x>>>1):x>>>1;crcTable[i]=x}
function crc(a){let x=0xffffffff;const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let i=0;i<b.length;i++)x=crcTable[(x^b[i])&255]^(x>>>8);return(x^0xffffffff)>>>0}
function guard(attrs,index,p){
 if(index.length!==p.sourceIndexCount||attrs.position.array.length!==p.sourceVertexCount*3||crc(Uint32Array.from(index))!==p.sourceIndexCRC32)throw Error('Alternate ground original index/position count changed '+p.id);
 if(Object.keys(attrs).length!==Object.keys(p.sourceAttrCRC32).length)throw Error('Alternate source attribute count changed '+p.id);
 for(const [k,v]of Object.entries(attrs)){if(!p.sourceAttrCRC32.hasOwnProperty(k)||!(v.array instanceof Float32Array)||crc(v.array)!==p.sourceAttrCRC32[k])throw Error('Alternate source attribute changed '+p.id+'/'+k)}
}
function appendArray(base,tail){const out=new base.constructor(base.length+tail.length);out.set(base);out.set(tail,base.length);return out}
function patchDecoded(d,p){
 guard(d.attributes,d.index,p);const attrs={};
 for(const [k,v]of Object.entries(d.attributes))attrs[k]={...v,array:appendArray(v.array,p.appendAttrs[k]??[])};
 const index=Uint32Array.from(p.index);return {...d,attributes:attrs,index,header:{...d.header,vertices:attrs.position.array.length/3,triangles:index.length/3}};
}
export async function applyAlternateTerrainPart(name,decoded,sha){
 const map=await loadAlternateWorker();const p=map.get(name);if(!p)return decoded;
 if(sha!==p.sourceHash)throw Error('Alternate native terrain file pin changed '+name);
 return patchDecoded(decoded,p);
}
function patchGeometry(T,g,p){
 guard(g.attributes,g.index.array,p);
 for(const [k,a]of Object.entries(g.attributes)){
  const b=new T.BufferAttr(appendArray(a.array,p.appendAttrs[k]??[]),a.itemSize,a.normalized);
  g.setAttribute(k,b);
 }
 g.setIndex(new T.BufferAttr(Uint32Array.from(p.index),1));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function applyAlternateLegacyGround(T,cell,mesh){
 if(!main)return false;const p=main.patches.get('legacy-ground-'+cell);if(!p)return false;
 patchGeometry(T,mesh.geometry,p);return true;
}
export function applyAlternateCriticalGround(T,baseCritical){
 let faces=0,records=0;
 for(const p of alternateWorld().data.patches){if(p.kind!=='critical')continue;
  const r=baseCritical.byKey.get(p.id.slice(0,-5));
  if(!r||r.sha256!==p.sourceHash||r.faces!==p.sourceIndexCount/3||p.postApron&&!r.modelledApronCut)throw Error('Alternate critical native source changed '+p.id);
  if(r.alternateSourceProof)throw Error('Alternate source cut already attached '+p.id);
  r.alternateSourceProof=Object.freeze({originalFaces:r.faces,sourceSHA:r.sha256,...p.proof});
  patchGeometry(T,r.geometry,p);r.index=r.geometry.index;r.attributes=Object.freeze({...r.geometry.attributes});r.faces=r.index.count/3;faces+=r.faces;records++;
 }
 baseCritical.assertAttached();return {records,renderedFaces:faces};
}
function triSampler(verts,faces,filter=()=>true){
 const bins=new Map(),cell=8;
 for(let i=0;i<faces.length;i++){if(!filter(i))continue;const t=faces[i].map(k=>verts[k]),[a,b,c]=t,det=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]);if(Math.abs(det)<1e-10)continue;
 for(let x=Math.floor(Math.min(a[0],b[0],c[0])/cell);x<=Math.floor(Math.max(a[0],b[0],c[0])/cell);x++)for(let z=Math.floor(Math.min(a[2],b[2],c[2])/cell);z<=Math.floor(Math.max(a[2],b[2],c[2])/cell);z++){
  const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push([a,b,c,det]);}
 }
 return (x,z)=>{let best=null;for(const [a,b,c,det]of bins.get(Math.floor(x/cell)+','+Math.floor(z/cell))??[]){
 const u=((x-a[0])*(c[2]-a[2])-(c[0]-a[0])*(z-a[2]))/det,v=((b[0]-a[0])*(z-a[2])-(x-a[0])*(b[2]-a[2]))/det,w=1-u-v;if(Math.min(u,v,w)<-1e-5)continue;const y=w*a[1]+u*b[1]+v*c[1];if(best===null||y>best)best=y;}return best}
}
function triples(a){const out=[];for(let j=0;j<a.length;j+=3)out.push(a.slice(j,j+3));return out}
function makeLegacyPlacement(data,contact){
 const oldV=[],oldF=[];for(const q of data.oldLegacyGround){const off=oldV.length;oldV.push(...triples(q.worldPositions));oldF.push(...triples(q.index).map(a=>a.map(i=>i+off)))}
 const bandV=[],bandF=[];for(const q of data.supportChunks){const off=bandV.length;bandV.push(...q.vertices);bandF.push(...q.indices.filter((t,i)=>q.slots[i]===0).map(t=>t.map(j=>j+off)))}
 const soil=triSampler(oldV,oldF),band=triSampler(bandV,bandF),axes=data.exclusionAxes??[data.exclusionAxis],bins=new Map(),CELL=16,M=4.35;
 for(const axis of axes)for(let i=1;i<axis.length;i++){const a=axis[i-1],b=axis[i],x0=Math.floor((Math.min(a[0],b[0])-M)/CELL),x1=Math.floor((Math.max(a[0],b[0])+M)/CELL),z0=Math.floor((Math.min(a[1],b[1])-M)/CELL),z1=Math.floor((Math.max(a[1],b[1])+M)/CELL);
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push([a,b])}}
 return (station,x,z)=>{
  if(station<data.road.certifiedLegacyStation.range[0]-24||station>2048)return null;const [X,,Z]=legacyFrame.position([x,0,z]);const candidates=bins.get(Math.floor(X/CELL)+','+Math.floor(Z/CELL))??[];
  for(const [a,b]of candidates){const dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz,q=Math.max(0,Math.min(1,((X-a[0])*dx+(Z-a[1])*dz)/Math.max(d,1e-15)));if(Math.hypot(X-a[0]-q*dx,Z-a[1]-q*dz)<=M)return {exclude:true,dy:0}}
  const old=soil(X,Z),next=band(X,Z);if(old!==null&&next!==null)return {exclude:false,dy:next-old};return null
 };
}
export function alternateLegacyAdjustment(station,x,z){return main?.placement(station,x,z)??null}
export function alternateGuardGap(station){return !!main&&(main.data.proof.guard.guardGaps??[main.data.proof.guard.guardGapProposal]).some(q=>station>q[0]&&station<q[1])}
export function alternateGuardTerminal(station){return !!main&&(main.data.proof.guard.guardGaps??[main.data.proof.guard.guardGapProposal]).some(q=>q.includes(station))}
function nativeSimpleMesh(T,pos,idx,material,{color=[.49,.61,.43],scale=5,guide=false,normals=null}={}){
 const g=new T.Geometry(),A=(a,n)=>new T.BufferAttr(new Float32Array(a),n),P=pos.flat?pos.flat():pos;
 const uv=[],C=[];for(let i=0;i<P.length;i+=3){uv.push(P[i]/scale,-P[i+2]/scale);C.push(...color)}
 g.setAttribute('position',A(P,3));g.setAttribute('uv',A(uv,2));g.setAttribute('uv1',A(uv,2));g.setAttribute('color',A(C,3));g.setIndex(new T.BufferAttr(new Uint32Array(idx.flat?idx.flat():idx),1));if(normals?.length)g.setAttribute('normal',A(normals,3));else g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;mesh.frustumCulled=true;return mesh;
}
export function installAlternateVisual({T,rootScene,frame,materials,soilMaterial,paintMaterial}){
 if(!rootScene?.isScene||!T?.Group||!soilMaterial||!paintMaterial)throw Error('Alternate road missing root render bindings');const a=alternateWorld(),d=a.data,group=new T.Group(),meshes=[];
 group.name='Toge / independent modeled Mikage alternate inbound';group.position.set(...frame.inverse([0,0,0]));group.rotation.set(0,frame.yaw,0);group.updateMatrix();group.matrixAutoUpdate=false;
 for(const r of d.roadChunks){const m=makeAlternateMesh({T,data:r,materials});group.add(m);meshes.push(m)}
 for(const r of d.supportChunks){const m=nativeSimpleMesh(T,r.vertices,r.indices,soilMaterial,{normals:r.normals});m.name='Alternate road / physically graded earthwork '+r.key;group.add(m);meshes.push(m)}
 const g=nativeSimpleMesh(T,d.guide.positions,d.guide.indices,paintMaterial,{color:[.88,.88,.84],scale:4,guide:true});g.name='Alternate road / modelled navigation paint';group.add(g);meshes.push(g);
 rootScene.add(group);rootScene.updateMatrixWorld(true);return {group,meshes,contact:a.contact,proof:d.proof,dispose(){group.removeFromParent();for(const m of meshes)m.geometry.dispose()}};
}
// Thin physical closed profile at the actual left W-beam cut endpoints.
// Existing source profile, measured lateral/up shell; no new barrier across road.
export function makeAlternateGuardCap(T,course,profile,s,material){
 if(!alternateGuardTerminal(s))return null;const points=profile.slice(0,-1),P=[],UV=[],Y=[];
 for(const [x,h]of points){const p=course(s,-x);P.push(p.x,p.y+h,p.z);UV.push(x,h);Y.push(h)}
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),ids=points.map((_,i)=>i),I=[];
 if(points.reduce((a,b,i)=>a+cross([0,0],b,points[(i+1)%points.length]),0)<0)ids.reverse();
 for(let k=0;k<100&&ids.length>3;k++){let ok=false;for(let i=0;i<ids.length;i++){const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length],A=points[a],B=points[b],C=points[c];if(cross(A,B,C)<=1e-12)continue;if(ids.some(j=>j!==a&&j!==b&&j!==c&&Math.min(cross(A,B,points[j]),cross(B,C,points[j]),cross(C,A,points[j]))>1e-10))continue;I.push(a,b,c);ids.splice(i,1);ok=true;break}if(!ok)throw Error('Native W-beam terminal profile triangulation')}
 if(ids.length===3)I.push(...ids);const g=new T.Geometry(),attr=(a,n)=>new T.BufferAttr(new Float32Array(a),n);g.setAttribute('position',attr(P,3));g.setAttribute('uv',attr(UV,2));g.setAttribute('aboveRoad',attr(Y,1));g.setIndex(new T.BufferAttr(new Uint16Array(I),1));g.computeVertexNormals();g.computeBoundingSphere();const m=new T.Mesh(g,material);m.receiveShadow=true;m.castShadow=true;return m
}

// Exact active original drainage s860 source persists. This small modeled
// native concrete drop inlet, covered pipe and stepped outlet use native
// original water/concrete material and are VISUAL ONLY, never survey/contact.
export function installAlternateDrain(T,cell,group,concrete,lining,water){
 if(!main)return;
 const d=(main.data.drains??[main.data.drain]).find(q=>q&&Math.floor(q.proof.sourceDrainStation/64)===cell);if(!d)return;if(![364,860].includes(d.proof.sourceDrainStation)||d.proof.minimumActualRoadCoverM<.2||d.proof.roadCollisionAdded||d.proof.roadHoleAdded)throw Error('Invalid alternate source drainage proof');
 for(const [name,mat] of [['concrete',concrete],['lining',lining],['water',water]]){
  const q=d[name],P=[];for(let i=0;i<q.positions.length;i+=3)P.push(...legacyFrame.inverse(q.positions.slice(i,i+3)));
  const g=new T.Geometry();g.setAttribute('position',new T.BufferAttr(new Float32Array(P),3));g.setAttribute('uv',new T.BufferAttr(new Float32Array(q.uv),2));g.setIndex(new T.BufferAttr(Uint32Array.from(q.indices),1));g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mat);mesh.name='Mikage modeled collector drain / '+name+' / '+d.proof.sourceDrainStation;mesh.castShadow=name!=='water';mesh.receiveShadow=true;mesh.userData.sourceDrainProof=d.proof;group.add(mesh);
 }
}
