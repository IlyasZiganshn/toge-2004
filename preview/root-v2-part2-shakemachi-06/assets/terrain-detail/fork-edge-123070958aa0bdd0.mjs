// Original period-informed visual guide around the three exterior corners of
// the existing Shakemachi Y. No centre-line/priority changes: historical
// priority and no-passing regulations on this exact 2004 fork aren't proven.
// Contact geometry, all other decals and signage stay intact.
const WHITE=[.84,.82,.72];
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const vec=(p,q)=>[q[0]-p[0],q[2]-p[2]];
const unit=([x,z])=>{const n=Math.hypot(x,z);return [x/n,z/n]};
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
export function planForkEdge(net){
 const first=net.cut+1,s=first+2,ends=[],arms=['inbound','lake','shrine'];
 if(net.cut!==7||arms.some(id=>!net.byId[id]))throw Error('The original Shakemachi fork does not match');
 for(const id of arms){const a=net.byId[id];for(const side of [-1,1]){
  const l=side*(a.half-.18),p=net.sample(a,s,l),q=net.sample(a,net.cut+2,l),core=net.sample(a,net.cut,l),out=unit(vec(core,q));
  const old0=net.sample(a,first,l-.055),old1=net.sample(a,first,l+.055),old2=net.sample(a,s,l-.055),old3=net.sample(a,s,l+.055),old=[old0,old2,old3,old0,old3,old1];
  ends.push({id,a,l,side,p,out,core,old,angle:Math.atan2(p[2]-net.origin[2],p[0]-net.origin[0])});
 }}
 ends.sort((a,b)=>a.angle-b.angle);
 const rows=[],marks=[],information=[];
 for(let i=0;i<ends.length;i++){
  const A=ends[i],B=ends[(i+1)%ends.length];if(A.id===B.id)continue; // don't cross a roadway mouth
  const a=A.core,b=B.core,L=Math.hypot(b[0]-a[0],b[2]-a[2]),lead=Math.min(5.0,L*.39);
  // The stem and the branch end directions use the exact existing tangent,
  // so there is no angular discontinuity or invented transverse stop stripe.
  const P=[[a[0],a[2]],[a[0]-A.out[0]*lead,a[2]-A.out[1]*lead],[b[0]-B.out[0]*lead,b[2]-B.out[1]*lead],[b[0],b[2]]];
  const bez=(t)=>{const v=1-t;return [0,1].map(k=>P[0][k]*v*v*v+3*P[1][k]*v*v*t+3*P[2][k]*v*t*t+P[3][k]*t*t*t)};
  const count=Math.ceil(L/.10),extension=30,points=[];let length=0;
  for(let j=-extension;j<=count+extension;j++){
   const t=Math.max(0,Math.min(1,j/count));let p,d,half=.075;
   let sample;
   if(j<0||j>count){
    const entering=j<0,E=entering?A:B,w=entering?-j/extension:(j-count)/extension,st=net.cut+3*w;
    // Native contact rows here are s=7,9,11. Interpolate these exact
    // chart edges, not the curved sampled frame between those rows.
    const low=net.cut+2*Math.floor((st-net.cut)/2),u=(st-low)/2,join=smooth(Math.max(0,(w-.7)/.3));
    half=mix(.055,.075,smooth(1-w));
    const along=l=>{
     const a=net.sample(E.a,low,l),b=net.sample(E.a,low+2,l),q=net.sample(E.a,st,l);
     const x=mix(mix(a[0],b[0],u),q[0],join),z=mix(mix(a[2],b[2],u),q[2],join),h=net.hit(x,z);
     if(!h||h.surface!=='asphalt')throw Error('Original splice not on the paved row '+JSON.stringify({arm:E.id,st,x,z,h}));
     return [x,h.y,z];
    };
    sample=[along(E.l-half),along(E.l+half)];
    p=[(sample[0][0]+sample[1][0])*.5,(sample[0][2]+sample[1][2])*.5];
    d=entering?[-E.out[0],-E.out[1]]:E.out;
    if(cross(d,vec(sample[0],sample[1]))<0)sample.reverse();
   }else{
    p=bez(t);const prev=bez(Math.max(0,t-.0001)),next=bez(Math.min(1,t+.0001));d=unit([next[0]-prev[0],next[1]-prev[1]]);
    const n=[-d[1],d[0]];
    sample=[-1,1].map(k=>{
     const x=p[0]+n[0]*half*k,z=p[1]+n[1]*half*k,h=net.hit(x,z);
     if(!h||h.surface!=='asphalt')throw Error('Fork paint leaves the actual paved contact '+JSON.stringify({A:A.id,B:B.id,j,count,x,z,h}));
     return [x,h.y,z];
    });
   }
   // Exact old line endpoints: use native endpoint width and height, not a
   // second overlapping decal. All interior knots follow the true mesh Y.
   if(j===-extension||j===count+extension){
    const E=j===-extension?A:B,anchor=[net.sample(E.a,s,E.l-.055),net.sample(E.a,s,E.l+.055)];
    if(cross(d,vec(anchor[0],anchor[1]))<0)anchor.reverse();
    sample[0]=anchor[0];sample[1]=anchor[1];
   }
   if(points.length)length+=Math.hypot(p[0]-points.at(-1).center[0],p[1]-points.at(-1).center[1]);
   points.push({center:p,v:sample});
  }
  for(let j=1;j<points.length;j++){
   const [a,b]=points[j-1].v,[c,d]=points[j].v;
   const emit={p:[a,c,d,a,d,b],color:WHITE};
   // Verify interiors as well as endpoints against the authoritative
   // contact mesh. No suspended/floating paint or overlap into the gravel.
   for(let k=0;k<6;k+=3){
    const v=emit.p.slice(k,k+3),x=v.reduce((a,p)=>a+p[0],0)/3,z=v.reduce((a,p)=>a+p[2],0)/3,h=net.hit(x,z);
    if(!h||h.surface!=='asphalt')throw Error('Fork marking triangle leaves paved surface');
   }
   marks.push(emit);
  }
  information.push({from:[A.id,A.side],to:[B.id,B.side],lengthM:length,minimumWidthM:.11,maximumWidthM:.15,tessellation:points.length-1});
  rows.push(points);
 }
 if(rows.length!==3)throw Error('Expected exactly three open fork mouths');
 return {marks,rows,information,old:ends.map(e=>e.old)};
}
export function laneMarkings(net){
 try{
  const {marks,old}=planForkEdge(net),keys=new Set(old.map(p=>JSON.stringify(p)));
  const retained=net.marks.filter(m=>!keys.has(JSON.stringify(m.p)));
  if(retained.length!==net.marks.length-6)throw Error('Expected exactly six original first-approach line segments');
  // Avoid duplicate paint: six old s8–10 decals are replaced, not layered.
  // Original network/paint records retain all their exact values in net.
  return [...retained,...marks];
 }catch(e){
  // This is scenery, not a reason to prevent the native region from loading
  // if a later surveyed road revision invalidates the pinned corner layout.
  console.warn('Shakemachi fork edge markings retained original:',e.message);
  return net.marks;
 }
}

// Surface-sector partitioning validates the original marking geometry's
// native Float32 and UInt32 hashes as well as triangle coverage. Install this
// late, never by changing net.marks or the source before that validation.
const MARKING_SOURCE='Modelled lane markings / widths estimated';
export function installForkEdge(T,scene,net){
 try{
  const plan=planForkEdge(net),keys=new Set(plan.old.map(p=>JSON.stringify(p))),excluded=new Set();
  for(let i=0;i<net.marks.length;i++)if(keys.has(JSON.stringify(net.marks[i].p)))excluded.add(i);
  if(excluded.size!==6)throw Error('Expected six old native approach lines');
  const source=scene.getObjectByName(MARKING_SOURCE),wrapper=scene.getObjectByName(MARKING_SOURCE+' / visible sectors');
  // A fallback without the immutable validated partition keeps the original
  // painting. This optional art change never prevents a regional boot.
  if(!source?.isMesh||source.visible||!wrapper?.children?.length)return {enabled:false,reason:'Native marking sectors unavailable'};
  const g=source.geometry,original=g.index,position=g.attributes.position,color=g.attributes.color;
  if(original.count!==net.marks.length*6||position.count!==original.count||!color||Array.isArray(source.material))throw Error('Native marking source mismatch');
  // Confirm the actual indexed positions, not merely the array length.
  for(const i of excluded)for(let j=0;j<6;j++){
   const k=i*6+j,v=net.marks[i].p[j];
   if(original.array[k]!==k||position.getX(k)!==Math.fround(v[0])||position.getY(k)!==Math.fround(v[1]+.014)||position.getZ(k)!==Math.fround(v[2]))throw Error('Native marking source changed at splice');
  }
  const stage=[],removed=new Set(),count=wrapper.children.length;
  for(const m of wrapper.children){
   if(!m.isMesh||m.material!==source.material||m.geometry.attributes.position!==position||m.geometry.attributes.color!==color)throw Error('Native marking sector sharing changed');
   const index=m.geometry.index,ar=index.array,kept=[];let cut=0;
   for(let q=0;q<ar.length;q+=3){
    const a=ar[q],b=ar[q+1],c=ar[q+2],n=Math.floor(a/6);
    if(excluded.has(n)){
     if(Math.floor(b/6)!==n||Math.floor(c/6)!==n||a%3!==0||b!==a+1||c!==a+2||removed.has(a))throw Error('Unexpected old marking triangle ownership');
     removed.add(a);cut++;
    }else kept.push(a,b,c);
   }
   if(cut)stage.push({mesh:m,next:new index.constructor(new ar.constructor(kept),1,index.normalized),old:index});
  }
  if(removed.size!==12||!stage.length)throw Error('Removing exactly twelve old decals was not possible');
  const p=[],c=[],i=[];for(const mark of plan.marks)for(const v of mark.p){i.push(i.length);p.push(v[0],v[1]+.014,v[2]);c.push(...mark.color);}
  const geom=new T.Geometry();geom.setAttribute('position',new T.Attr(p,3));geom.setAttribute('color',new T.Attr(c,3));geom.setIndex(i);geom.computeVertexNormals();geom.computeBoundingSphere();
  const patch=new T.Mesh(geom,source.material);patch.name='Shakemachi fork / period-informed outer lane paint';patch.layers.mask=source.layers.mask;
  patch.receiveShadow=source.receiveShadow;patch.castShadow=source.castShadow;patch.renderOrder=source.renderOrder;patch.frustumCulled=true;
  const changed=[];
  try{
   for(const row of stage){row.mesh.geometry.setIndex(row.next);changed.push(row)}
   scene.add(patch);
  }catch(e){for(const row of changed)row.mesh.geometry.setIndex(row.old);if(patch.parent)patch.parent.remove(patch);throw e}
  return {enabled:true,sourceTriangles:original.count/3,originalSectors:count,changedSectors:stage.length,removedTriangles:removed.size,addedTriangles:i.length/3};
 }catch(e){console.warn('Shakemachi fork edge kept original:',e.message);return {enabled:false,reason:e.message}}
}
