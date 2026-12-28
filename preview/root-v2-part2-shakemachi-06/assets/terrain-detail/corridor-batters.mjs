// Shakemachi 06, authored regional road-cut/fill model. Width/elevations
// here are a visual adaptation of the existing game mesh, not a 2004 survey.
// No modification to net's contact triangles, way data or bridge/lake geometry.
export const EARTH=Object.freeze({cell:1.25,bench:.48,lip:.035,grade:1/1.57,range:17.5,fadeStart:11.5,lakeEnd:650,shrineEnd:44});
const clip=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=x=>(x=clip(x,0,1),x*x*(3-2*x)),mix=(a,b,t)=>a+t*(b-a);
const det=(p,a,b)=>(a[0]-p[0])*(b[1]-p[1])-(a[1]-p[1])*(b[0]-p[0]);
const area=P=>P.reduce((s,p,i)=>{let q=P[(i+1)%P.length];return s+p[0]*q[1]-p[1]*q[0]},0)*.5;
const xy=p=>[p[0],p[2]];
const snap=v=>Math.round(v*1e7)/1e7;
const bbox=P=>[Math.min(...P.map(p=>p[0])),Math.max(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[1]))];
const outside=(a,b)=>a[0]>b[1]+1e-9||a[1]<b[0]-1e-9||a[2]>b[3]+1e-9||a[3]<b[2]-1e-9;
const key=(i,j)=>i+','+j,cellID=(x,z,h)=>key(Math.floor(x/h),Math.floor(z/h));
function put(map,k,v){let b=map.get(k);if(!b){b=[];map.set(k,b)}b.push(v)}
function bins(box,h,fn,pad=0){
 for(let j=Math.floor((box[2]-pad)/h);j<=Math.floor((box[3]+pad)/h);j++)
 for(let i=Math.floor((box[0]-pad)/h);i<=Math.floor((box[1]+pad)/h);i++)fn(i,j,key(i,j))
}
export function roadBoundary(net){
 const edges=new Map(),v=net.indices;
 for(let i=0;i<v.length;i+=3)for(let j=0;j<3;j++){const a=v[i+j],b=v[i+(j+1)%3],k=a<b?a+':'+b:b+':'+a;if(edges.has(k))edges.delete(k);else edges.set(k,{i:a,j:b,arm:net.triangles[i/3].id})}
 const P=n=>net.positions.slice(n*3,n*3+3);
 return [...edges.values()].map(e=>{const A=P(e.i),B=P(e.j),a=xy(A),b=xy(B),box=bbox([a,b]),dx=b[0]-a[0],dz=b[1]-a[1],inv=1/(dx*dx+dz*dz);return {...e,A,B,a,b,box,dx,dz,inv}})
}
const near=(x,z,e)=>{const u=clip(((x-e.a[0])*e.dx+(z-e.a[1])*e.dz)*e.inv,0,1);return {d:Math.hypot(x-e.a[0]-u*e.dx,z-e.a[1]-u*e.dz),y:mix(e.A[1],e.B[1],u),u}}
const station=(a,x,z)=>{let s=0,d=Infinity;for(let i=1;i<a.p.length;i++){const P=a.p[i-1],Q=a.p[i],dx=Q[0]-P[0],dz=Q[2]-P[2],t=clip(((x-P[0])*dx+(z-P[2])*dz)/(dx*dx+dz*dz),0,1),q=(x-P[0]-dx*t)**2+(z-P[2]-dz*t)**2;if(q<d){d=q;s=mix(a.d[i-1],a.d[i],t)}}return s};
function split(poly,A,B){
 const L=[],R=[];for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],a=det(A,B,p),b=det(A,B,q);
  if(a>=-1e-8)L.push(p);if(a<=1e-8)R.push(p);
  if(a>1e-8&&b< -1e-8||a< -1e-8&&b>1e-8){const t=a/(a-b),v=[mix(p[0],q[0],t),mix(p[1],q[1],t)];L.push(v);R.push(v)}
 }return [L,R]
}
const intersects=(e,b)=>{if(outside(e.box,b))return false;const P=[[b[0],b[2]],[b[1],b[2]],[b[1],b[3]],[b[0],b[3]]],c=P.map(p=>det(e.a,e.b,p));return Math.min(...c)<=1e-8&&Math.max(...c)>=-1e-8};
const outsideBox=(p,b)=>Math.hypot(Math.max(b.x0-p[0],0,p[0]-b.x1),Math.max(b.z0-p[1],0,p[1]-b.z1));
export function buildCorridorBatters(net,ground,bridge,lake,house){
 const {cell:h,bench,lip,grade,range,fadeStart,lakeEnd,shrineEnd}=EARTH,all=roadBoundary(net),cells=new Set(),boundaryBins=new Map(),fieldBins=new Map(),coarse=16,oldAt=ground.at;
 for(const e of all){bins(e.box,h,(_i,_j,k)=>put(boundaryBins,k,e));bins(e.box,coarse,(_i,_j,k)=>put(fieldBins,k,e),range+1)}
 const included=[];
 for(const e of all){
  if(e.arm==='inbound'||e.arm==='junction')e.weight=1;
  else if(e.arm==='lake'||e.arm==='shrine'){
   const a=net.byId[e.arm],s=station(a,(e.a[0]+e.b[0])*.5,(e.a[1]+e.b[1])*.5),limit=e.arm==='lake'?lakeEnd:shrineEnd;
   e.weight=smooth((limit-s)/25);
  }else continue;
  if(!e.weight)continue;included.push(e);
  bins(e.box,h,(i,j,k)=>{const x=(i+.5)*h,z=(j+.5)*h;if(near(x,z,e).d<=range+1.5)cells.add(k)},range+1.5);
 }
 const collar=[];for(const k of cells){const [i,j]=k.split(',').map(Number);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const q=key(a,b);if(!cells.has(q))collar.push(q)}}for(const k of collar)cells.add(k);
 const protectedFactor=(x,z)=>{
  const riverBuffer=smooth((outsideBox([x,z],bridge.bounds)-3)/12);
  const lakeBuffer=smooth((lake.signed(x,z)-50)/20);
  const houseBuffer=house?smooth((Math.hypot(x-house.x,z-house.z)-16)/8):1;
  return riverBuffer*lakeBuffer*houseBuffer;
 };
 const candidate=(x,z)=>{
  const orig=oldAt(x,z);if(net.hit(x,z)||lake.contains(x,z))return {old:orig,y:orig-.55,d:0};
  const shield=protectedFactor(x,z);if(shield<=0)return {old:orig,y:orig-.55,d:range};
  let fill=orig-.55,upper=Infinity,nearest=Infinity;
  for(const e of fieldBins.get(cellID(x,z,coarse))||[]){
   const n=near(x,z,e);if(n.d>range)continue;
   nearest=Math.min(nearest,n.d);
   upper=Math.min(upper,n.y-lip+grade*n.d); // never raise a lower neighbouring road edge
   if(!e.weight)continue;
   const target=n.y-lip-.043*Math.min(n.d,bench)-grade*Math.max(0,n.d-bench);
   const w=e.weight*shield*smooth((range-n.d)/(range-fadeStart));
   fill=Math.max(fill,mix(orig-.55,target,w));
  }
  return {old:orig,y:Math.min(fill,upper),d:nearest};
 };
 // Road boundaries can be shared by adjacent cells. Their points use exact
 // interpolated road height rather than the generic "inside pavement" result.
 // The underlying original skirt remains for starter/transition spans.
 const value=(x,z)=>{
  let E,D=.00020;for(const e of fieldBins.get(cellID(x,z,coarse))||[]){const n=near(x,z,e);if(n.d<D){D=n.d;E={e,n}}}
  if(E){const {e,n}=E,old=oldAt(x,z),w=(e.weight||0)*protectedFactor(x,z);return {old,y:mix(old-.55,n.y-lip,w),d:0}}
  return candidate(x,z);
 };
 const pos=[],idx=[],uv=[],col=[],vertices=new Map(),lookup=new Map(),sections=[];
 const pnt=(x,z,v)=>{
  // Weld numerical copies at nearly coincident arrangement intersections.
  // The 20 micrometre tolerance is below Float32 resolution over much of the
  // surveyed ENU map, yet orders of magnitude below the modelled lip.
  const W=.00002,ix=Math.floor(x/W),iz=Math.floor(z/W);
  for(let a=ix-1;a<=ix+1;a++)for(let b=iz-1;b<=iz+1;b++)for(const i of vertices.get(key(a,b))||[]){
   if(Math.hypot(x-pos[i*3],z-pos[i*3+2])<W)return i
  }
  const i=pos.length/3;put(vertices,key(ix,iz),i);pos.push(x,v.y,z);uv.push(x/5,-z/5);
  const tint=.85+.055*Math.sin(x*.15+z*.11)+.045*Math.sin(x*.037-z*.093),damp=smooth((v.y-v.old)/.7)*(1-smooth((v.d-1.2)/4.3));
  col.push(tint*mix(.49,.51,damp),tint*mix(.61,.50,damp),tint*mix(.43,.405,damp));return i;
 };
 const P=i=>[pos[i*3],pos[i*3+2]],Y=i=>pos[3*i+1];
 const addedFaces=new Set();
 function add(a,b,c,k){
  const d=det(P(a),P(b),P(c));if(Math.abs(d)<1.e-8||a===b||b===c||a===c)return;const signature=[a,b,c].sort((u,v)=>u-v).join(':');if(addedFaces.has(signature))return;addedFaces.add(signature);
  if(d>0)[b,c]=[c,b];idx.push(a,b,c);put(lookup,k,[a,b,c])
 }
 // Canonical grid-side anchors prevent T-junctions when a finite road edge
 // ends inside just one of two neighbouring cells. The neighbouring triangle
 // must interpolate the same *height* at the same XY point, not only agree
 // on the grid's endpoints.
 const prepared=new Map(),shared=new Map();
 const anchorKey=(p,i,j)=>{
  const x=i*h,z=j*h,kk=[];
  if(Math.abs(p[0]-x)<1e-7)kk.push('x'+i+','+j);
  if(Math.abs(p[0]-x-h)<1e-7)kk.push('x'+(i+1)+','+j);
  if(Math.abs(p[1]-z)<1e-7)kk.push('z'+j+','+i);
  if(Math.abs(p[1]-z-h)<1e-7)kk.push('z'+(j+1)+','+i);return kk
 };
 let clipped=0,dead=0;
 for(const k of cells){const [i,j]=k.split(',').map(Number),x=i*h,z=j*h;
  const b=[x,x+h,z,z+h],corners=[[x,z],[x+h,z],[x+h,z+h],[x,z+h]];
  if(!corners.some(p=>protectedFactor(...p)>0))continue;
  let polys=[corners];for(const edge of boundaryBins.get(k)||[]){
   if(!intersects(edge,b))continue;
   const next=[];for(const poly of polys){const ds=poly.map(p=>det(edge.a,edge.b,p));if(Math.min(...ds)< -1e-8&&Math.max(...ds)>1e-8)next.push(...split(poly,edge.a,edge.b));else next.push(poly)}polys=next;
  }
  prepared.set(k,polys);
  for(const poly of polys)for(const p of poly)for(const a of anchorKey(p,i,j)){let m=shared.get(a);if(!m){m=new Map();shared.set(a,m)}m.set(snap(p[0])+':'+snap(p[1]),p)}
 }
 for(const [k,polys] of prepared){
  const [i,j]=k.split(',').map(Number),others=polys.flat();
  for(let poly of polys){
   const expanded=[];
   for(let n=0;n<poly.length;n++){
    const a=poly[n],b=poly[(n+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],dd=dx*dx+dz*dz;expanded.push(a);
    if(dd<=1e-16)continue;
    const c=[],seen=new Set(),ka=anchorKey(a,i,j),kb=anchorKey(b,i,j),common=ka.filter(q=>kb.includes(q));
    for(const p of [...others,...common.flatMap(q=>[...shared.get(q).values()])]){
     const t=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/dd;
     if(t<=1e-8||t>=1-1e-8||Math.abs(det(a,b,p))>1e-7)continue;
     const id=snap(p[0])+':'+snap(p[1]);if(seen.has(id))continue;seen.add(id);c.push({p,t})
    }
    c.sort((a,b)=>a.t-b.t);expanded.push(...c.map(q=>q.p))
   }
   poly=expanded;
   if(poly.length<3||Math.abs(area(poly))<1e-8)continue;
   const c=poly.reduce((a,p)=>[a[0]+p[0]/poly.length,a[1]+p[1]/poly.length],[0,0]);if(net.hit(...c)){clipped++;continue}
   // Center fan rather than an arbitrary long diagonal: bounds edge interpolation
   // and retains local slopes. Exclude wholly-buried cells.
   const vs=poly.map(p=>value(...p)),vc=value(...c);
   if(vs.every(v=>v.y<v.old-.012)&&vc.y<vc.old-.012){
    // At the old ~6m terrain's diagonal, terrain may be lower between two
    // endpoints. Both owners retain the same surface if any sampled edge
    // interpolant is exposed; never leave a free-hanging toe triangle.
    let exposed=false;for(let n=0;n<poly.length&&!exposed;n++){
     const m=(n+1)%poly.length;for(let t of [.125,.25,.375,.5,.625,.75,.875]){
      const x=mix(poly[n][0],poly[m][0],t),z=mix(poly[n][1],poly[m][1],t),y=mix(vs[n].y,vs[m].y,t);
      if(y>oldAt(x,z)+.004){exposed=true;break}
     }
    }
    if(!exposed){dead++;continue}
   }
   const center=pnt(...c,vc),ring=poly.map((p,i)=>pnt(...p,vs[i]));
   for(let l=0;l<ring.length;l++)add(center,ring[l],ring[(l+1)%ring.length],k);
  }
 }
 const height=(x,z)=>{
  let y=oldAt(x,z);
  const i=Math.floor(x/h),j=Math.floor(z/h),S=.00005,ix=Math.floor((x-S)/h),iy=Math.floor((z-S)/h),ex=Math.floor((x+S)/h),ey=Math.floor((z+S)/h);
  for(let a=ix;a<=ex;a++)for(let b=iy;b<=ey;b++)for(const ids of lookup.get(key(a,b))||[]){const [A,B,C]=ids.map(P),q=[x,z],D=det(A,B,C),v=det(q,B,C),w=det(A,q,C),r=D-v-w;
   const signed=(q,a,b)=>Math.sign(D)*q/Math.hypot(a[0]-b[0],a[1]-b[1]);
   if(Math.min(signed(v,B,C),signed(w,A,C),signed(r,A,B))>=-S){const A=Math.max(0,v/D),B=Math.max(0,w/D),C=Math.max(0,r/D);y=Math.max(y,(A*Y(ids[0])+B*Y(ids[1])+C*Y(ids[2]))/(A+B+C))}
  }
  return y
 };
 const addToScene=(T,scene)=>{
  const g=new T.Geometry();g.setAttribute('position',new T.Attr(pos,3));g.setAttribute('uv',new T.Attr(uv,2));g.setAttribute('uv1',new T.Attr(uv,2));g.setAttribute('color',new T.Attr(col,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98,metalness:0}),o=new T.Mesh(g,m);o.name='Shakemachi Route 33 / modelled metric earth shoulders';o.receiveShadow=true;scene.add(o);
 };
 return {pos,idx,uv,col,height,addToScene,edges:included,lookup,oldAt,stats:{cells:cells.size,activeCells:lookup.size,vertices:pos.length/3,triangles:idx.length/3,clipped,dead,edgeSegments:included.length}};
}
