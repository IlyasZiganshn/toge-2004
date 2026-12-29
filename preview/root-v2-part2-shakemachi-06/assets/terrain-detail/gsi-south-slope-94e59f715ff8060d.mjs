// Shakemachi southern approach, modern GSI-informed terrain proxy.
// Actual source face replacement; no road/physics/route or plant layout change.
// Adapted bare-earth survey elevations are not a 2004 survey or a navigation map.
import {corridorSurface} from './corridor-resource.mjs';
const PIN={"rawFile":"slope-9ee70770a9ff1fcc.bin","rawBytes":467508,"rawSHA":"9ee70770a9ff1fcc8c7f848e98f5e952b6972b1bd593eb4be251e53cd67dab4c","owners":972,"newVertices":7968,"newTriangles":15552,"sourcePositionSHA":"d35f0643cf86d612255886d2b68587cb0f9494b8cb6e3a65476089ebf3a8993f","sourceIndexSHA":"81c5019311fd146bc9f41f73214423397961d289296390d9ac5257aeb7887749","batches":7,"bounds":[-432.7054067382812,797.6028208007813,-253.45812170410156,1001.2789541015625]},DSM='Shakemachi survey DSM / road-adjusted cut and fill';
const sha=async a=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function fetchBytes(k){const r=await fetch(new URL(k,import.meta.url),{credentials:'same-origin'});if(!r.ok)throw Error(k+' HTTP '+r.status);return r.arrayBuffer()}
export function decodeSlope(b){
 if(b.byteLength!==PIN.rawBytes||new TextDecoder().decode(new Uint8Array(b,0,7))!=='TGLAND1'||new Uint8Array(b,7,1)[0]!==0)throw Error('Bad landscape data header');
 const v=new DataView(b);let off=8;const ui=()=>{const x=v.getUint32(off,true);off+=4;return x},si=()=>{const x=v.getInt32(off,true);off+=4;return x};
 const ownersN=ui(),batchN=ui(),tris=ui(),verts=ui();if(ownersN!==PIN.owners||batchN!==PIN.batches||tris!==PIN.newTriangles||verts!==PIN.newVertices)throw Error('Landscape data counts');
 const owners=new Uint32Array(b.slice(off,off+4*ownersN));off+=4*ownersN;
 if(owners.some((o,i)=>o>=124104||(i&&owners[i-1]>=o)))throw Error('Invalid landscape owners');
 const chunks=[],seen=new Set();let t=0;
 for(let j=0;j<batchN;j++){
  const x=si(),z=si(),nv=ui(),nt=ui(),key=x+','+z;
  if(seen.has(key)||nv<3||nv>=65536||!nt||off+44*nv+6*nt>b.byteLength)throw Error('Landscape bounds');
  seen.add(key);const q=new Float32Array(b.slice(off,off+44*nv));off+=44*nv;const i=new Uint16Array(b.slice(off,off+6*nt));off+=6*nt;
  if(q.some(n=>!Number.isFinite(n))||i.some(n=>n>=nv))throw Error('Nonfinite landscape vertices');
  const p=new Float32Array(nv*3),n=new Float32Array(nv*3),uv=new Float32Array(nv*2),c=new Float32Array(nv*3);
  for(let k=0;k<nv;k++){p.set(q.subarray(11*k,11*k+3),3*k);n.set(q.subarray(11*k+3,11*k+6),3*k);uv.set(q.subarray(11*k+6,11*k+8),2*k);c.set(q.subarray(11*k+8,11*k+11),3*k);
    if(p[k*3+2]<767||p[k*3]<-450||p[k*3]>-220)throw Error('Landscape outside pinned corridor');
  }chunks.push({key,p,n,c,uv,i});t+=nt;
 }
 if(off!==b.byteLength||t!==tris)throw Error('Landscape data count mismatch');return {owners,chunks};
}
export async function loadMeasuredSlope(read=fetchBytes){
 if(!globalThis.crypto?.subtle)throw Error('No secure slope verification');
 let b;try{if(typeof DecompressionStream!=='function')throw Error('No gzip');const z=await read(PIN.rawFile+'.gz');b=await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(b.byteLength!==PIN.rawBytes||await sha(b)!==PIN.rawSHA)throw Error('Compressed landscape signature');}
 catch(e){b=await read(PIN.rawFile);if(b.byteLength!==PIN.rawBytes||await sha(b)!==PIN.rawSHA)throw Error('Uncompressed landscape signature')}
 return decodeSlope(b);
}
// Height lookup operates on the same actual replacement triangles that are
// sent to the GPU. Lowering is a real face replacement, not overlay + max.
export function slopeField(data){
 const H=5,key=(x,z)=>x+','+z,lookup=new Map(),P=data.chunks;
 for(let j=0;j<P.length;j++){const {p,i}=P[j];for(let n=0;n<i.length;n+=3){const a=3*i[n],b=3*i[n+1],c=3*i[n+2],X=p[a],Z=p[a+2],dx=p[b]-X,dz=p[b+2]-Z,ex=p[c]-X,ez=p[c+2]-Z,D=dx*ez-dz*ex;if(Math.abs(D)<1e-9)throw Error('Landscape inverted/degenerate');
  const t=[X,Z,dx,dz,ex,ez,1/D,p[a+1],p[b+1]-p[a+1],p[c+1]-p[a+1]];
  for(let x=Math.floor((Math.min(X,p[b],p[c])-.00008)/H);x<=Math.floor((Math.max(X,p[b],p[c])+.00008)/H);x++)for(let z=Math.floor((Math.min(Z,p[b+2],p[c+2])-.00008)/H);z<=Math.floor((Math.max(Z,p[b+2],p[c+2])+.00008)/H);z++){const k=key(x,z);if(!lookup.has(k))lookup.set(k,[]);lookup.get(k).push(t)}
 }}
 return (x,z)=>{let yy=-Infinity;for(const [X,Z,dx,dz,ex,ez,inv,y,dy,ey] of lookup.get(key(Math.floor(x/H),Math.floor(z/H)))||[]){const u=x-X,v=z-Z,b=(u*ez-v*ex)*inv,c=(dx*v-dz*u)*inv;if(Math.min(b,c,1-b-c)>=-.000025)yy=Math.max(yy,y+dy*b+ey*c)}return yy};
}
export function surfaceAdapter(data,corr,prior){
 const atPatch=slopeField(data),corrAt=corridorSurface(corr,()=>-Infinity).at;
 return (x,z)=>{const old=prior(x,z);if(x<PIN.bounds[0]||x>PIN.bounds[2]||z<PIN.bounds[1]||z>PIN.bounds[3])return old;const p=atPatch(x,z);if(!Number.isFinite(p))return old;const next=Math.max(p,corrAt(x,z));return Math.abs(next-old)>.0003?next:old};
}
export async function installMeasuredSlope(T,scene,ground,corr,sectorReport,reader=fetchBytes){
 const prior=ground.at,roll=[],owned=[];let group;
 const noop=(reason)=>({active:false,reason,fit:()=>0,surfaceAt:prior});
 if(!sectorReport?.enabled)return noop('Verified native surface sectors required');
 try{
  const d=await loadMeasuredSlope(reader),mesh=scene.getObjectByName(DSM),wrapper=scene.getObjectByName(DSM+' / visible sectors'),g=mesh?.geometry;
  if(!g||mesh.visible||!wrapper||Array.isArray(mesh.material))throw Error('Landscape native source mismatch');
  const xp=g.attributes.position.array,ii=g.index.array;if(ii.length!==124104*3||await sha(xp)!==PIN.sourcePositionSHA||await sha(ii)!==PIN.sourceIndexSHA)throw Error('Landscape source SHA mismatch');
  const trip=(a,b,c)=>a+'|'+b+'|'+c;const owners=new Set([...d.owners].map(n=>trip(ii[n*3],ii[n*3+1],ii[n*3+2]))),seen=new Set(),staged=[];
  for(const child of wrapper.children){if(!child.isMesh||child.geometry.attributes.position!==g.attributes.position||child.material!==mesh.material)throw Error('Landscape sector ownership mismatch');const geo=child.geometry,old=geo.index,raw=old.array,next=[];let removed=0;
   for(let j=0;j<raw.length;j+=3){const k=trip(raw[j],raw[j+1],raw[j+2]);if(owners.has(k)){if(seen.has(k))throw Error('Duplicate landscape owner');seen.add(k);removed++;}else next.push(raw[j],raw[j+1],raw[j+2]);}
   if(removed)staged.push({child,geo,old,next:new old.constructor(new raw.constructor(next),1,false),visible:child.visible});
  }
  if(seen.size!==owners.size||!staged.length)throw Error('Incomplete landscape ownership');
  const at=surfaceAdapter(d,corr,prior);group=new T.Group();group.name='Haruna / south measured upper landscape';
  for(const q of d.chunks){const geom=new T.Geometry();for(const [k,arr,n] of [['position',q.p,3],['normal',q.n,3],['uv',q.uv,2],['uv1',q.uv,2],['color',q.c,3]])geom.setAttribute(k,new T.Attr(arr,n));geom.setIndex(new g.index.constructor(q.i,1,false));geom.computeBoundingSphere();const m=new T.Mesh(geom,mesh.material);m.name='Haruna south measured terrain / sector '+q.key;m.castShadow=mesh.castShadow;m.receiveShadow=mesh.receiveShadow;m.frustumCulled=true;group.add(m);owned.push(geom);}
  for(const q of staged){q.geo.setIndex(q.next);if(!q.next.count)q.child.visible=false;roll.push(()=>{q.geo.setIndex(q.old);q.child.visible=q.visible})}
  scene.add(group);ground.at=at;
  const state={active:true,stationM:[895,1125],owners:seen.size,triangles:PIN.newTriangles,raisedAndLowered:true,roots:0,trees:0,minRootDeltaM:0,maxRootDeltaM:0};
  return {state,active:true,surfaceAt:at,fit:rows=>{let roots=0;for(const p of rows){if(p.x<PIN.bounds[0]||p.x>PIN.bounds[2]||p.z<PIN.bounds[1]||p.z>PIN.bounds[3])continue;const d=at(p.x,p.z)-prior(p.x,p.z);if(Math.abs(d)<=.0003)continue;p.y+=d;roots++;if(p.kind<3)state.trees++;state.minRootDeltaM=Math.min(state.minRootDeltaM,d);state.maxRootDeltaM=Math.max(state.maxRootDeltaM,d)}state.roots=roots;return roots}};
 }catch(e){for(const f of roll.reverse())f();group?.removeFromParent?.();for(const g of owned)g.dispose?.();ground.at=prior;console.warn('Measured south landscape omitted; native surface retained',e.message);return noop(e.message)}
}

