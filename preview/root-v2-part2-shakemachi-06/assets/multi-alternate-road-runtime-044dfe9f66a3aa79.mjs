// Local unshipped independent route prototype. Same authored native Float32
// triangles supply render and physical contact. Existing provider wins first.
const ARM='mikage-alternate-inbound',CELL=8,key=(x,z)=>x+','+z;
export function prepareAlternateContact(data){
 if(!data?.vertices?.length||data.indices.length!==data.slots.length||!data.contactOnlyGravelTriangles)throw Error('Incomplete alternate road data');
 const bins=new Map(),triangles=[];const legacyMin=Math.min(...data.vertices.map(x=>x[5]),...data.contactOnlyGravelTriangles.flatMap(t=>t.map(v=>v[3]))),legacyMax=Math.max(...data.vertices.map(x=>x[5]));if(!Number.isFinite(legacyMin+legacyMax))throw Error('Invalid legacy station range');let seamRecoveries=0,seamMaxDistance=0,seamMaxY=0;
 function face(A,B,C,slot,visible,component=0){
  const [ax,ay,az]=A,[bx,by,bz]=B,[cx,cy,cz]=C,det=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);
  if(![ax,ay,az,bx,by,bz,cx,cy,cz,det].every(Number.isFinite)||Math.abs(det)<1e-10)throw Error('Degenerate alternate road triangle');
  const ls0=visible?A[5]:A[3],ls1=visible?B[5]:B[3],ls2=visible?C[5]:C[3];if(![ls0,ls1,ls2].every(Number.isFinite))throw Error('Missing certified legacy source station');
  const t={ax,ay,az,bx,by,bz,cx,cy,cz,det,ls0,ls1,ls2,
   normalX:((by-ay)*(cz-az)-(cy-ay)*(bz-az))/det,
   normalZ:((bx-ax)*(cy-ay)-(cx-ax)*(by-ay))/det,surface:slot?'gravel':'asphalt',slot,visible,component};
  triangles.push(t);
  for(let x=Math.floor(Math.min(ax,bx,cx)/CELL);x<=Math.floor(Math.max(ax,bx,cx)/CELL);x++)
   for(let z=Math.floor(Math.min(az,bz,cz)/CELL);z<=Math.floor(Math.max(az,bz,cz)/CELL);z++){
    const k=key(x,z);let a=bins.get(k);if(!a)bins.set(k,a=[]);a.push(t);
   }
 }
 data.indices.forEach((q,i)=>face(...q.map(v=>data.vertices[v]),data.slots[i],true,data.components?.[i]??0));data.contactOnlyGravelTriangles.forEach((t,i)=>face(...t,1,false,data.contactOnlyComponents?.[i]??0));
 const epsM=.0001,epsY=.0003;
 // Native visible source shoulder and new visible road can quantize independently
 // at clip T junctions. Recover only two-sided shared numerical seams (≤0.1mm
 // from BOTH actual geometries with equal physical plane height); never accept
 // a one-sided outside edge or an invented off-road contact.
 function edgeDistance(t,x,z){let best=Infinity;for(const [a,b,c,d]of [[t.ax,t.az,t.bx,t.bz],[t.bx,t.bz,t.cx,t.cz],[t.cx,t.cz,t.ax,t.az]]){
   const dx=c-a,dz=d-b,u=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/Math.max(dx*dx+dz*dz,1e-12)));
   best=Math.min(best,Math.hypot(x-a-dx*u,z-b-dz*u));}return best}
 function plane(t,x,z){return t.ay+t.normalX*(x-t.ax)+t.normalZ*(z-t.az)}
 function contact(t,y,x,z){const u=((x-t.ax)*(t.cz-t.az)-(t.cx-t.ax)*(z-t.az))/t.det,v=((t.bx-t.ax)*(z-t.az)-(x-t.ax)*(t.bz-t.az))/t.det;const ls=(1-u-v)*t.ls0+u*t.ls1+v*t.ls2;return {y,normalX:t.normalX,normalZ:t.normalZ,surface:t.surface,arm:ARM,source:'connector',legacyStation:Math.max(legacyMin,Math.min(legacyMax,ls))}}
 return Object.freeze({arm:ARM,triangles,visibleFaces:data.indices.length,contactOnlyFaces:data.contactOnlyGravelTriangles.length,
  seamStats:()=>({seamRecoveries,seamMaxDistance,seamMaxY}),
  hit(x,z){let best=null,bestComponent=Infinity;const list=bins.get(key(Math.floor(x/CELL),Math.floor(z/CELL)))??[];for(const t of list){
   const u=((x-t.ax)*(t.cz-t.az)-(t.cx-t.ax)*(z-t.az))/t.det,v=((t.bx-t.ax)*(z-t.az)-(x-t.ax)*(t.bz-t.az))/t.det,w=1-u-v;
   if(Math.min(u,v,w)<-1e-7)continue;
   const y=w*t.ay+u*t.by+v*t.cy;if(!best||t.component<bestComponent||t.component===bestComponent&&y>best.y){best=contact(t,y,x,z);bestComponent=t.component}
  }
   if(best)return best;
   let v=null,g=null;const physicalVisible=new Map();for(const t of list){
    const d=edgeDistance(t,x,z);if(d>epsM)continue;
    const y=plane(t,x,z),q={t,d,y};if(t.visible){if(!v||d<v.d)v=q;const a=physicalVisible.get(t.component);if(!a||d<a.d)physicalVisible.set(t.component,q)}else if(!g||d<g.d)g=q;
   }
   if(v&&g&&Math.abs(v.y-g.y)<=epsY){const q=v.d<=g.d?v:g;seamRecoveries++;seamMaxDistance=Math.max(seamMaxDistance,v.d,g.d);seamMaxY=Math.max(seamMaxY,Math.abs(v.y-g.y));return contact(q.t,q.y,x,z)}
   const near=[...physicalVisible.entries()].sort((a,b)=>a[0]-b[0]);for(let i=0;i<near.length;i++)for(let j=i+1;j<near.length;j++){const a=near[i][1],b=near[j][1];if(Math.abs(a.y-b.y)<=epsY){const q=a.d<=b.d?a:b;seamRecoveries++;seamMaxDistance=Math.max(seamMaxDistance,a.d,b.d);seamMaxY=Math.max(seamMaxY,Math.abs(a.y-b.y));return contact(q.t,q.y,x,z)}}
   return null}
 });
}
export function makeAlternateMesh({T,data,materials}){
 if(materials?.length!==2||!T?.Geometry||!T?.Attr||!T?.BufferAttr||!T.Mesh)throw Error('Missing exact native bindings');
 const pos=[],uv=[],color=[],station=[];
 for(const [x,y,z,s,l] of data.vertices){
  pos.push(x,y,z);uv.push(x/4,z/4);color.push(...(Math.abs(l)>3.1?[.53,.46,.34]:[.62,.62,.60]));station.push(2048+s,l,3.1,Math.abs(l)<=3.1?1:0);
 }
 const g=new T.Geometry(),attr=(a,n)=>new T.BufferAttr(new Float32Array(a),n);
 g.setAttribute('position',attr(pos,3));g.setAttribute('uv',attr(uv,2));g.setAttribute('uv1',attr(uv,2));g.setAttribute('color',attr(color,3));g.setAttribute('roadStation',attr(station,4));
 const slots=[[],[]];data.indices.forEach((a,i)=>slots[data.slots[i]].push(...a));
 g.setIndex(new T.BufferAttr(new Uint32Array(slots[0].concat(slots[1])),1));g.addGroup(0,slots[0].length,0);g.addGroup(slots[0].length,slots[1].length,1);if(data.normals?.length===pos.length)g.setAttribute('normal',attr(data.normals,3));else g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new T.Mesh(g,materials);mesh.name='Modeled Mikage alternate inbound / exact physical pavement';mesh.receiveShadow=true;return mesh;
}
