// Modelled uphill cut, Shakemachi south approach. Not a survey of civil works.
// Horizontal and vertical road alignment, collision triangles and DSM samples stay unchanged.
// At the existing shoulder the coarse source was deliberately lowered even on the uphill side.
// Restore only the void between that conditioned terrain and the source hillside: one low drain,
// a rounded foot and a backslope. Never build higher than the undisturbed local DSM envelope.
import {lakeBendLookup} from './lake-bend-bank-7c35f9c345e8214b.mjs';
const lo=95,hi=335,latLimit=19,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=x=>(x=cl(x,0,1),x*x*(3-2*x));
const mix=(a,b,t)=>a+(b-a)*t;
export function designForestCut(net,at,sourceAt,isBlocked=()=>false){
 const a=net.byId?.inbound;if(!a||a.length<hi+30||typeof sourceAt!=='function')return null;
 const boundaries=new Map(),v=net.indices,pp=net.positions,center=a.pt((lo+hi)/2);
 for(let j=0;j<v.length;j+=3){if(net.triangles[j/3].id!=='inbound')continue;
  const V=v[j]*3;if(Math.hypot(pp[V]-center[0],pp[V+2]-center[2])>160)continue;
  for(let k=0;k<3;k++){const l=v[j+k],r=v[j+(k+1)%3],key=Math.min(l,r)+':'+Math.max(l,r);if(boundaries.has(key))boundaries.delete(key);else boundaries.set(key,[l,r])}}
 const rows=[];for(const k of new Set([...boundaries.values()].flat())){
  const p=pp.slice(k*3,k*3+3);let d2=100,s=-1;
  for(let i=1;i<a.d.length;i++){if(a.d[i]<lo-13||a.d[i-1]>hi+13)continue;const u=a.p[i-1],v=a.p[i],dx=v[0]-u[0],dz=v[2]-u[2],t=cl(((p[0]-u[0])*dx+(p[2]-u[2])*dz)/(dx*dx+dz*dz),0,1),q=(p[0]-u[0]-dx*t)**2+(p[2]-u[2]-dz*t)**2;if(q<d2){d2=q;s=mix(a.d[i-1],a.d[i],t)}}
  if(s<lo||s>hi)continue;const f=a.frame(s),l=(p[0]-f.p[0])*Math.cos(f.h)+(p[2]-f.p[2])*Math.sin(f.h);if(l< -a.half-.45)rows.push({s,p,k})
 }
 rows.sort((a,b)=>a.s-b.s);if(rows.length<90||rows.length>250)return null;
 const pos=[],col=[],uv=[],idx=[],sections=[],stride=26;
 for(let i=0;i<rows.length;i++){
  const row=rows[i],{s,p}=row;if(i&&!boundaries.has(Math.min(row.k,rows[i-1].k)+':'+Math.max(row.k,rows[i-1].k)))return null;
  // Stable outward normal follows the actual boundary, not the next synthetic DSM lattice row.
  const u=rows[Math.max(0,i-1)].p,v=rows[Math.min(rows.length-1,i+1)].p,dx=v[0]-u[0],dz=v[2]-u[2],n=Math.hypot(dx,dz),nx=dz/n,nz=-dx/n;
  const f=a.frame(s);if(nx*Math.cos(f.h)+nz*Math.sin(f.h)>-.6)return null;
  const fade=ease((s-lo)/15)*ease((hi-s)/18);
  const local=sourceAt(p[0]+nx*15,p[2]+nz*15)-p[1],backSlope=cl(local/14,.40,1.06);
  let arc=0,last=null;
  for(let j=0;j<stride;j++){
   const d=latLimit*j/(stride-1),x=p[0]+d*nx,z=p[2]+d*nz,old=at(x,z),raw=sourceAt(x,z),fall=cl((d-1.15)/.9,0,1),ramp=Math.max(0,d-1.15)-.90*(1-Math.exp(-Math.max(0,d-1.15)/.90));
   // The verge falls into a shallow side-drain; an asymmetric mineral foot then
   // climbs up to the forest, instead of the stock symmetric downward-facing batter.
   const ideal=p[1]-.22-.11*Math.exp(-((d-1.15)**2)/.36)+backSlope*ramp;
   const w=fade*ease((d-.40)/.95)*(1-ease((d-14)/5))*ease((local-1.7)/2.5);
   const y=mix(old-.30,Math.min(raw-.12,ideal),isBlocked(x,z,.70)||net.hit(x,z)?0:w);
   if(last)arc+=Math.hypot(x-last[0],y-last[1],z-last[2]);last=[x,y,z];
   pos.push(x,y,z);const tint=.85+.055*Math.sin(x*.15+z*.11)+.045*Math.sin(x*.037-z*.093);
   const mineral=ease((d-.6)/1.7)*(1-ease((d-3.1)/3.6))*ease((y-old)/.65);
   col.push(tint*mix(.49,.54,mineral),tint*mix(.61,.53,mineral),tint*mix(.43,.40,mineral));
   // Local surface arc only for exposed mineral foot; return to matching world UV at edges.
   const relief=(arc-d)*mineral;uv.push((x+nx*relief)/5,(-z-nz*relief)/5);
   if(i&&j){const b=i*stride+j,l=b-stride;if(((pos[3*(b-1)]-pos[3*(l-1)])*(pos[3*l+2]-pos[3*(l-1)+2])-(pos[3*(b-1)+2]-pos[3*(l-1)+2])*(pos[3*l]-pos[3*(l-1)]))<0)idx.push(l-1,b-1,l,l,b-1,b);else idx.push(l-1,l,b-1,l,b,b-1)}
  }sections.push(s);
 }
 return {p:new Float32Array(pos),i:new Uint16Array(idx),c:new Float32Array(col),uv:new Float32Array(uv),sections};
}
export function installForestCut(T,scene,net,ground,sourceAt,blocked,summerGround){
 const prior=ground.at,data=designForestCut(net,prior,sourceAt,blocked);if(!data)return {fit:()=>0,commit:()=>{},active:false,surfaceAt:prior};
 const f=lakeBendLookup(data,prior),g=new T.Geometry();g.setAttribute('position',new T.Attr(data.p,3));g.setAttribute('color',new T.Attr(data.c,3));g.setAttribute('uv',new T.Attr(data.uv,2));g.setAttribute('uv1',new T.Attr(data.uv,2));g.setIndex(Array.from(data.i));g.computeVertexNormals();g.computeBoundingSphere();
 const m=summerGround(new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98})),mesh=new T.Mesh(g,m);mesh.name='Shakemachi / wooded uphill backslope and shallow drain';mesh.receiveShadow=true;scene.add(mesh);
 return {active:true,surfaceAt:f.at,fit:rows=>{let n=0;for(const p of rows){if(!f.inside(p.x,p.z))continue;const dy=f.at(p.x,p.z)-prior(p.x,p.z);if(dy>.00001){p.y+=dy;n++}}return n},commit:()=>{const current=ground.at;ground.at=(x,z)=>f.inside(x,z)?Math.max(current(x,z),f.at(x,z)):current(x,z)}};
}

