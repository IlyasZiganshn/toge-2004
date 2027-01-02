/**
 * Camera-local conservative clipping of opaque, licensed vehicle shell triangles.
 * The first half of the index buffer is the original source order; the second
 * half is an exact triangle permutation in local-z bins. Every bin AABB
 * conservatively contains its source triangles. No vertex/material changes.
 */
export function installSourceExteriorMainFrustum({body,mainCamera,isInspection,Geometry,Attribute,Vector,Frustum,Matrix}){
 const stats={meshes:0,originalTriangles:0,extraIndexBytes:0,mainTests:0,mainSavedTriangles:0,fullPasses:0};
 const rows=[];
 body.traverse(mesh=>{
  if(!mesh.isMesh||!/^CarBody_/.test(mesh.name)||mesh.isSkinnedMesh||mesh.morphTargetInfluences?.length||Array.isArray(mesh.material)||mesh.material?.transparent||mesh.material?.alphaTest>0||mesh.material?.transmission>0||mesh.material?.displacementMap)return;
  const src=mesh.geometry,p=src?.getAttribute('position'),ix=src?.index,n=ix?.count??0;
  if(!p||!ix||n<1200||n%3||src.drawRange.start!==0||!(src.drawRange.count===Infinity||src.drawRange.count===n)||src.groups.length>1)return;
  if(src.groups.length===1&&(src.groups[0].start!==0||!(src.groups[0].count===n||src.groups[0].count===Infinity)))return;
  const b=src.boundingBox??(src.computeBoundingBox(),src.boundingBox),span=b.max.z-b.min.z;if(!(span>.3))return;
  const N=12,buckets=Array.from({length:N},()=>({ids:[],min:new Vector(Infinity,Infinity,Infinity),max:new Vector(-Infinity,-Infinity,-Infinity)}));
  const include=(box,i)=>{const x=p.getX(i),y=p.getY(i),z=p.getZ(i);box.min.x=Math.min(box.min.x,x);box.min.y=Math.min(box.min.y,y);box.min.z=Math.min(box.min.z,z);box.max.x=Math.max(box.max.x,x);box.max.y=Math.max(box.max.y,y);box.max.z=Math.max(box.max.z,z);};
  for(let i=0;i<n;i+=3){const a=ix.getX(i),b0=ix.getX(i+1),c=ix.getX(i+2),z=(p.getZ(a)+p.getZ(b0)+p.getZ(c))/3,k=Math.max(0,Math.min(N-1,Math.floor((z-b.min.z)/span*N))),box=buckets[k];box.ids.push(a,b0,c);include(box,a);include(box,b0);include(box,c);}
  const arr=new ix.array.constructor(n*2);for(let i=0;i<n;i++)arr[i]=ix.getX(i);
  let end=n;const bins=[];for(const box of buckets){if(!box.ids.length)continue;box.start=end;arr.set(box.ids,end);end+=box.ids.length;box.count=box.ids.length;delete box.ids;box.min.addScalar(-1e-5);box.max.addScalar(1e-5);bins.push(box);}
  if(end!==2*n)return;
  const g=new Geometry;for(const [k,a] of Object.entries(src.attributes))g.setAttribute(k,a);
  g.setIndex(new Attribute(arr,1));g.boundingBox=src.boundingBox?.clone()??null;g.boundingSphere=src.boundingSphere?.clone()??null;g.userData={...src.userData,sourceOriginalIndexCount:n};
  if(src.groups.length===1)g.addGroup(0,n*2,src.groups[0].materialIndex);
  g.setDrawRange(0,n);
  const old={before:mesh.onBeforeRender,after:mesh.onAfterRender,beforeShadow:mesh.onBeforeShadow,afterShadow:mesh.onAfterShadow},frustum=new Frustum,matrix=new Matrix;
  const row={name:mesh.name,original:n/3,selected:n/3,bins:bins.length,extraIndexBytes:arr.byteLength-ix.array.byteLength};rows.push(row);
  function select(camera){
   g.setDrawRange(0,n);
   if(camera!==mainCamera||isInspection()){stats.fullPasses++;return;}
   matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
   frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth??false);
   let first=-1,last=-1;for(let i=0;i<bins.length;i++)if(frustum.intersectsBox(bins[i])){if(first<0)first=i;last=i;}
   let count=first<0?0:bins[last].start+bins[last].count-bins[first].start;
   if(count<n)g.setDrawRange(first<0?n:bins[first].start,count);
   row.selected=count/3;stats.mainTests++;stats.mainSavedTriangles+=(n-count)/3;
  }
  mesh.geometry=g;
  mesh.onBeforeRender=function(renderer,scene,camera){old.before?.apply(this,arguments);select(camera)};
  mesh.onAfterRender=function(){try{old.after?.apply(this,arguments)}finally{g.setDrawRange(0,n)}};
  mesh.onBeforeShadow=function(){g.setDrawRange(0,n);stats.fullPasses++;old.beforeShadow?.apply(this,arguments)};
  mesh.onAfterShadow=function(){try{old.afterShadow?.apply(this,arguments)}finally{g.setDrawRange(0,n)}};
  stats.meshes++;stats.originalTriangles+=n/3;stats.extraIndexBytes+=row.extraIndexBytes;
 });
 return {stats,rows};
}
