// Period-informed game earthwork at the existing south bridge APPROACH only.
// The original corridor generator suppresses fill inside a broad rectangular
// river bounds mask. Restore support only where native road, actual mapped
// channel, refined civil-work support and existing authored exclusions permit.
// No new road, physics, bridge, river, DSM or botanical source modifications.
import {lakeBendLookup} from './lake-bend-bank-7c35f9c345e8214b.mjs';
export const APPROACH=Object.freeze({lo:86,hi:126.7,lip:.035,bench:.48,grade:1/1.57,maxToe:12,edgeInset:.008,minRiver:8,minBack:11,featherStart:8,featherEnd:4.8});
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),sm=t=>(t=cl(t,0,1),t*t*(3-2*t)),mix=(a,b,t)=>a+(b-a)*t;
const det=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const key=(a,b)=>a<b?a+':'+b:b+':'+a;
export function designBridgeApproach(net,prior,bridge,blocked=()=>false){
 const lim=APPROACH,arm=net?.byId?.lake;
 if(!arm||Math.abs(arm.length-3675.635083823076)>.002||Math.abs(bridge?.s0-140.0864544078052)>.002||Math.abs(bridge?.s1-159.0177639314722)>.002||typeof prior!=='function')throw Error('Bridge approach source alignment mismatched');
 const p=net.positions,edges=new Map(),center=arm.pt((lim.lo+lim.hi)*.5);
 for(let n=0;n<net.indices.length;n+=3){
  if(net.triangles[n/3].id!=='lake')continue;const id=net.indices[n];if(Math.hypot(p[id*3]-center[0],p[id*3+2]-center[2])>85)continue;
  for(let j=0;j<3;j++){const a=net.indices[n+j],b=net.indices[n+(j+1)%3],k=key(a,b);if(edges.has(k))edges.delete(k);else edges.set(k,[a,b])}
 }
 const verts=new Set([...edges.values()].flat()),rows=[[],[]];
 for(const id of verts){
  const P=p.slice(id*3,id*3+3);let best=100,s=null;
  for(let j=1;j<arm.d.length;j++){if(arm.d[j]<lim.lo-18||arm.d[j-1]>lim.hi+18)continue;const a=arm.p[j-1],b=arm.p[j],dx=b[0]-a[0],dz=b[2]-a[2],t=cl(((P[0]-a[0])*dx+(P[2]-a[2])*dz)/(dx*dx+dz*dz),0,1),d=(P[0]-a[0]-dx*t)**2+(P[2]-a[2]-dz*t)**2;if(d<best){best=d;s=mix(arm.d[j-1],arm.d[j],t)}}
  if(s===null||s<lim.lo||s>lim.hi)continue;
  const f=arm.frame(s),lat=(P[0]-f.p[0])*Math.cos(f.h)+(P[2]-f.p[2])*Math.sin(f.h);if(Math.abs(lat)<arm.half+.55)continue;
  rows[lat<0?0:1].push({s,P,id});
 }
 const xyz=[],c=[],uv=[],idx=[],sections=[],stride=24;
 let minRiverM=Infinity,minBackM=Infinity,maxToeM=0,raisedSamples=0,maxRaiseM=0,minArea=Infinity;
 function safe(x,z,r=.12){
  const river=bridge.river.near(x,z).dist,back=-bridge.station(x,z);minRiverM=Math.min(minRiverM,river);minBackM=Math.min(minBackM,back);
  return river>=lim.minRiver+r&&back>=lim.minBack+r&&!bridge.contains(x,z,r)&&!blocked(x,z,r)&&!net.hit(x,z);
 }
 for(let side=0;side<2;side++){
  const sign=side?1:-1,R=rows[side].sort((a,b)=>a.s-b.s),meta=[];
  if(R.length<15||R.length>35||R[0].s>lim.lo+2.5||R.at(-1).s<lim.hi-2.5)throw Error('Bridge approach boundary coverage changed');
  const begin=R[0].s,end=R.at(-1).s,offset=xyz.length/3;
  for(let i=0;i<R.length;i++){
   const row=R[i],{s,P,id}=row;if(i&&!edges.has(key(id,R[i-1].id)))throw Error('Disconnected bridge approach boundary');
   const u=R[Math.max(0,i-1)].P,v=R[Math.min(R.length-1,i+1)].P,dx=v[0]-u[0],dz=v[2]-u[2],l=Math.hypot(dx,dz);if(l<.1)throw Error('Degenerate bridge approach direction');
   const nx=-dz/l*sign,nz=dx/l*sign,f=arm.frame(s);
   if(sign*(nx*Math.cos(f.h)+nz*Math.sin(f.h))<.73)throw Error('Inverted bridge approach normal');
   const fade=sm((s-begin)/lim.featherStart)*sm((end-s)/lim.featherEnd);
   // Lower the crest itself through the longitudinal feather (the same
   // rooted toe principle as the already published lower-bend earthwork).
   // This shortens the toe before the existing bridge back-support starts.
   const pos=d=>[P[0]+nx*d,P[2]+nz*d],crest=mix(prior(...pos(lim.edgeInset))-.24,P[1]-lim.lip,fade);
   const at=d=>crest-.043*Math.min(d,lim.bench)-lim.grade*Math.max(0,d-lim.bench);
   let toe=lim.bench+.12;
   for(;toe<=lim.maxToe;toe+=.18){const [x,z]=pos(toe);if(at(toe)<prior(x,z)-.18)break}
   if(toe>lim.maxToe+.0001)throw Error('Unresolved natural bridge approach toe');
   maxToeM=Math.max(maxToeM,toe);
   for(let j=0;j<stride;j++){
    const t=j/(stride-1),d=mix(lim.edgeInset,toe,t),[x,z]=pos(d),old=prior(x,z),ideal=at(d);
    if(!safe(x,z))throw Error('Bridge approach protected sample '+JSON.stringify({s,d,sign,x,z,river:bridge.river.near(x,z).dist,back:-bridge.station(x,z),bridge:bridge.contains(x,z,.12),blocked:blocked(x,z,.12),road:!!net.hit(x,z)}));
    const y=ideal,rise=y-old;
    if(rise>.001){raisedSamples++;maxRaiseM=Math.max(maxRaiseM,rise)}
    xyz.push(x,y,z);uv.push(x/5,-z/5);
    const tint=.85+.055*Math.sin(x*.15+z*.11)+.045*Math.sin(x*.037-z*.093),mineral=sm(rise/.7)*(1-sm((d-1.2)/4.3));
    c.push(tint*mix(.49,.51,mineral),tint*mix(.61,.50,mineral),tint*mix(.43,.405,mineral));
    if(i&&j){const b=offset+i*stride+j,a=b-stride;
     for(const tri of [[a-1,b-1,a],[a,b-1,b]]){
      const A=xyz.slice(tri[0]*3,tri[0]*3+3),B=xyz.slice(tri[1]*3,tri[1]*3+3),C=xyz.slice(tri[2]*3,tri[2]*3+3),area=det(A,B,C);
      if(Math.abs(area)<1e-6)throw Error('Folded bridge approach triangle');minArea=Math.min(minArea,Math.abs(area));
      if(area>0)[tri[1],tri[2]]=[tri[2],tri[1]];
      // Interior checks supplement exact offline contact/geometry tests.
      for(const [x,z] of [[(A[0]+B[0]+C[0])/3,(A[2]+B[2]+C[2])/3],[(A[0]+B[0])*.5,(A[2]+B[2])*.5],[(B[0]+C[0])*.5,(B[2]+C[2])*.5],[(C[0]+A[0])*.5,(C[2]+A[2])*.5]])if(!safe(x,z))throw Error('Protected bridge approach triangle');
      idx.push(...tri);
     }
    }
   }
   meta.push({s,P,n:[nx,nz],toe,fade});
  }
  sections.push({...{side:sign,begin,end,rows:R.length},profiles:meta});
 }
 if(!raisedSamples||maxRaiseM>4.2||xyz.length/3>=65536||idx.length<1000)throw Error('Bridge approach fill outside modeled bounds');
 return {p:new Float32Array(xyz),i:new Uint16Array(idx),c:new Float32Array(c),uv:new Float32Array(uv),sections,checks:{minRiverM,minBackM,maxToeM,minArea,raisedSamples,maxRaiseM}};
}
export function installBridgeApproach(T,scene,net,ground,bridge,blocked,summerGround){
 const prior=ground.at;
 try{
  const data=designBridgeApproach(net,prior,bridge,blocked),f=lakeBendLookup(data,prior),g=new T.Geometry();
  g.setAttribute('position',new T.Attr(data.p,3));g.setAttribute('color',new T.Attr(data.c,3));g.setAttribute('uv',new T.Attr(data.uv,2));g.setAttribute('uv1',new T.Attr(data.uv,2));g.setIndex(Array.from(data.i));g.computeVertexNormals();g.computeBoundingSphere();
  const m=summerGround(new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98}));const mesh=new T.Mesh(g,m);mesh.name='Haruna / south bridge approach modeled earthwork';mesh.receiveShadow=true;scene.add(mesh);
  return {active:true,reason:null,state:{active:true,stationM:[APPROACH.lo,APPROACH.hi],triangles:data.i.length/3,vertices:data.p.length/3,...data.checks},surfaceAt:f.at,
   fitRoots:rows=>{let n=0;for(const p of rows){if(!f.inside(p.x,p.z))continue;const dy=f.at(p.x,p.z)-prior(p.x,p.z);if(dy>.00001){p.y+=dy;n++}}return n},
   commit:()=>{const cur=ground.at;ground.at=(x,z)=>f.inside(x,z)?Math.max(cur(x,z),f.at(x,z)):cur(x,z)}};
 }catch(e){console.warn('Retaining original bridge approach:',e.message);return {active:false,reason:e.message,state:{active:false,reason:e.message},surfaceAt:prior,fitRoots:()=>0,commit:()=>{}}}
}
