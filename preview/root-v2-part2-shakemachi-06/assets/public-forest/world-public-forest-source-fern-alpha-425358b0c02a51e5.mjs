// Restore official separate Fern02 alpha mask; source geometry, RGB, normal and ARM exact.
// Recovery equivalent of source-only forest runtime. Original downloaded
// licensed source GLBs from the verified overnight archive are SHA-pinned.
// Existing native tree matrices, placements and source geometry/UV remain.
// This is newly reconstructed code, not the lost e20cf0c file.
const SOURCES=[
 ['pine','north-public-pine-92b4e634d5602207.glb','92b4e634d5602207fc2ec14df5f50b3695d557fbc2f0f26fb5dd4dff8fd52262',7295896],
 ['oak','north-public-oak-fd0f34342ad8cddd.glb','fd0f34342ad8cddd98ad485874f89f7f0b07fe61f5b8d4f15a65ef681b08c37f',6227496],
 ['fern','north-public-fern-alpha-fec5ce6112e058e4.glb','fec5ce6112e058e40c0d6e146d51b44e7093ed96ca6435f3e8cd4ce583960792',1723204]
];
const NAMES={pine:['Pine_big_1','Pine_medium_2'],oak:['Medium_oak_tree__001','Small_oak_tree__001'],fern:['fern_02_a','fern_02_d']};
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
const insist=(v,s)=>{if(!v)throw Error('Downloaded forest: '+s);return v};
// Exact retained prior source alpha coverage curves (original image pixels
// never edited); used for photographic leaves against native mip filtering.
const COVERAGE_CURVE={"Pine_big_1_Billboard_Mat":[0.5,0.5,0.5,0.5,0.4676,0.4287,0.4287,0.3787,0.2466,0.1847],"Clusters_Mat":[0.5,0.4971,0.4784,0.4707,0.4602,0.4343,0.3957,0.3178,0.3178,0.2412,0.2118],"Pine_medium_2_Billboard_Mat":[0.5,0.5,0.5,0.5,0.4626,0.4334,0.4115,0.3317,0.2934,0.176],"Medium_oak_tree__001_Billboard_Mat":[0.5,0.5,0.5,0.5,0.4844,0.4443,0.4382,0.3504,0.3004,0.2074],"Cluster_Mat":[0.5,0.499,0.499,0.4909,0.473,0.4345,0.3686,0.3658,0.2932,0.2674,0.2213],"Small_oak_tree__001_Billboard_Mat":[0.5,0.5,0.5,0.5,0.4492,0.4492,0.3833,0.2633,0.2184,0.1272]};
const coverageInstalled=new WeakSet();
export function configureDownloadedFoliage(m){
 const sourceName=m.userData?.sourceName??m.name,curve=COVERAGE_CURVE[sourceName];
 if(!curve||!m.map?.isTexture)return false;
 if(coverageInstalled.has(m))return true;coverageInstalled.add(m);
 m.transparent=false;m.alphaTest=.33;m.alphaToCoverage=false;m.depthWrite=true;
 m.side=2;m.shadowSide=2;m.userData={...m.userData,downloadedForestCoverage:{sourceName,curve,sourcePixelsUntouched:true,depthAlphaTest:.33}};
 const previous=m.onBeforeCompile,oldKey=m.customProgramCacheKey(),last=curve.length-1,values=curve.map(x=>x.toFixed(4)).join(',');
 m.onBeforeCompile=function(shader,renderer){previous.call(this,shader,renderer);const marker='#include <alphatest_fragment>';if(!shader.fragmentShader.includes(marker))throw Error('Native source alpha shader marker absent');
  shader.fragmentShader=shader.fragmentShader.replace(marker,`
#ifdef USE_ALPHATEST
 #ifdef USE_MAP
   vec2 sourceFootprintUv=vMapUv*vec2(textureSize(map,0));
   float sourceMip=clamp(log2(max(1.,max(length(dFdx(sourceFootprintUv)),length(dFdy(sourceFootprintUv))))),0.,${last}.);
   const float sourceCoverageCurve[${curve.length}]=float[${curve.length}](${values});
   int sourceMip0=int(floor(sourceMip)),sourceMip1=min(sourceMip0+1,${last});
   float sourceCoverageAlpha=mix(sourceCoverageCurve[sourceMip0],sourceCoverageCurve[sourceMip1],fract(sourceMip));
   if(diffuseColor.a < sourceCoverageAlpha)discard;
 #else
   if(diffuseColor.a < alphaTest)discard;
 #endif
#endif
`);
 };m.customProgramCacheKey=()=>oldKey+'|downloaded-source-alpha-coverage-v1|'+sourceName;m.needsUpdate=true;return true;
}
let modelJob;
const modelURL=n=>new URL('../public-north-art/'+n,import.meta.url).href;
export function loadDownloadedWorldForest(T,fetcher=fetch){
 if(!modelJob)modelJob=(async()=>{
  const rows=await Promise.all(SOURCES.map(async([family,file,pin,size])=>{
   const res=await fetcher(modelURL(file),{cache:'force-cache'});insist(res.ok,'HTTP '+res.status+' '+file);const bytes=await res.arrayBuffer();
   insist(bytes.byteLength===size&&await sha(bytes)===pin,'source receipt '+file);
   const v=new DataView(bytes);insist(v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===size,'GLB source header '+file);
   const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));try{const model=await T.load(url);insist(model?.isObject3D,'source GLTF decoded '+file);model.updateMatrixWorld(true);return[family,model]}finally{URL.revokeObjectURL(url)}
  }));
  return buildDownloadedForestLibrary(T,new Map(rows))
 })();
 return modelJob
}
function allMeshes(root){const r=[];root.traverse(o=>{if(o.isMesh)r.push(o)});return r}
function transformedPart(T,node,anchor){
 const g=node.geometry.clone(),m=node.matrixWorld.clone(),a=anchor.matrixWorld.elements;
 for(let i=12;i<15;i++)m.elements[i]-=a[i];
 insist(m.elements.every(Number.isFinite)&&g.getAttribute('position')&&g.getAttribute('uv')&&node.material?.isMeshStandardMaterial&&!Array.isArray(node.material),'valid native source geometry/material '+node.name);
 g.applyMatrix4(m);g.computeBoundingBox();g.computeBoundingSphere();
 return {g,sourceMaterial:node.material,name:node.name,triangles:(g.index?.count??g.attributes.position.count)/3};
}
function envelope(parts){
 let r=0,lo=Infinity,hi=-Infinity;for(const p of parts){const a=p.g.getAttribute('position');for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);r=Math.max(r,Math.hypot(x,z));lo=Math.min(lo,y);hi=Math.max(hi,y)}}
 insist(Number.isFinite(r+lo+hi)&&r>0&&hi>lo,'finite source envelope');return {r,lo,hi};
}
function boundsArray(arrays){let r=0,lo=Infinity,hi=-Infinity;for(const a of arrays){for(let i=0;i<a.length;i+=3){r=Math.max(r,Math.hypot(a[i],a[i+2]));lo=Math.min(lo,a[i+1]);hi=Math.max(hi,a[i+1])}}return {r,lo,hi}}
export function sourceNativeEnvelope(forms){return boundsArray(forms.flat().map(x=>x.p))}
export function sourceGeometryEnvelope(g){return envelope([{g}])}
const fragmentCount=g=>(g.index?.count??g.attributes.position.count)/3;
export function buildDownloadedForestLibrary(T,models){
 const library=new Map,materials=new Map,formsCache=new Map;let originalParts=0;
 for(const [family,names] of Object.entries(NAMES))for(const name of names){
  const root=insist(models.get(family),'missing '+family),tree=insist(root.getObjectByName(name),'missing authored node '+name);let levels=[];
  if(family==='fern'){
   const a=allMeshes(tree);insist(a.length===1,'fern source mesh '+name);const p=transformedPart(T,a[0],tree),b=p.g.boundingBox,cx=(b.min.x+b.max.x)*.5,cz=(b.min.z+b.max.z)*.5;
   p.g.translate(-cx,0,-cz);p.g.computeBoundingBox();p.g.computeBoundingSphere();levels=[[p]];
  }else for(let l=0;l<4;l++){
   const n=insist(tree.children.find(c=>l===3?c.name.includes('Billboard'):c.name.endsWith('_LOD'+l)),'original authored LOD '+name+'/'+l);
   const parts=allMeshes(n).map(m=>transformedPart(T,m,n));insist(parts.length=== (l===3?1:2),'source authored parts '+name+'/'+l);levels.push(parts)
  }
  const whole=envelope(levels.flat());originalParts+=levels.flat().length;
  library.set(name,{family,name,levels,bounds:whole});
 }
 function material(src,mode){
  let row=materials.get(src);if(!row)materials.set(src,row=new Map);
  if(row.has(mode))return row.get(mode);
  const m=src.clone();m.name='Licensed forest / '+src.name+' / '+mode;m.userData={...m.userData,downloadedForest:true,sourceName:src.name};
  if(m.transparent&&!configureDownloadedFoliage(m)){m.transparent=false;m.alphaTest=.5;m.depthWrite=true;m.needsUpdate=true}
  if(mode==='mikage')m.userData.ridge=true;
  const samplers=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','specularColorMap','specularIntensityMap','clearcoatMap','clearcoatRoughnessMap','clearcoatNormalMap','transmissionMap','thicknessMap'].filter(k=>m[k]?.isTexture);
  insist(samplers.length<=5,'source sampler budget '+samplers.length);row.set(mode,m);return m;
 }
 function fitted(name,lod,target,mode='regional'){
  const donor=insist(library.get(name),'unknown tree form '+name),k=[name,lod,target.r,target.lo,target.hi,mode].join(':');if(formsCache.has(k))return formsCache.get(k);
  insist(Number.isFinite(target.r+target.lo+target.hi)&&target.r>0&&target.hi>target.lo,'native fit target '+name);
  const b=donor.bounds,sx=target.r/b.r,sy=(target.hi-target.lo)/(b.hi-b.lo),offset=target.lo-sy*b.lo;
  const transform=new T.Matrix().set(sx,0,0,0,0,sy,0,offset,0,0,sx,0,0,0,0,1);
  const parts=donor.levels[lod].map(p=>{const g=p.g.clone().applyMatrix4(transform);g.computeBoundingBox();g.computeBoundingSphere();return {g,material:material(p.sourceMaterial,mode),name:p.name,triangles:p.triangles,sourceLOD:lod}});
  const fit=envelope(parts);insist(fit.r<=target.r+4e-6&&fit.lo>=target.lo-4e-6&&fit.hi<=target.hi+4e-6,'source/native envelope '+name);formsCache.set(k,parts);return parts;
 }
 return {fitted,library,originalParts,proof:{sourceGLBs:SOURCES.map(x=>({family:x[0],file:x[1],sha256:x[2],bytes:x[3]})),sourceForms:[...library.values()].map(o=>({family:o.family,name:o.name,bounds:o.bounds,triangles:o.levels.map(l=>l.reduce((n,p)=>n+p.triangles,0))})),sourceImagePixelsEdited:false,sourcePartTopologyEdited:false,reconstructed:true}};
}
// Rebuilt mapping retains conifer/broadleaf/fern botanical families and
// authored near/far source LODs. No source canonical placement changed.
export function regionalDonor(kind,variant,lod){
 if(kind>=0&&kind<2)return {name:variant%2===0?'Pine_medium_2':'Pine_big_1',lod:Math.min(3,lod+1)};
 if(kind===2)return {name:variant%2===0?'Medium_oak_tree__001':'Small_oak_tree__001',lod:Math.min(3,lod+1)};
 if(kind===3)return {name:variant%2===0?'fern_02_a':'fern_02_d',lod:0};
 return null
}
export function mikageDonor(slot,far){
 const near=slot<6?slot:slot<12?slot-6:slot<14?slot:slot-2,isConifer=near<2||near===12||near===13;
 return {name:isConifer?(near%2===0?'Pine_medium_2':'Pine_big_1'):(near%2===0?'Medium_oak_tree__001':'Small_oak_tree__001'),lod:far?3:2};
}
// Technical single InstancedMesh geometry packing with original source material
// groups; no authored mesh geometry or texture synthesized. All original
// vertex and index values are preserved, indices offset for concatenation.
export function mergeDownloadedParts(T,parts){
 insist(parts.length>0,'source parts');if(parts.length===1)return {geometry:parts[0].g,material:parts[0].material};
 const g=new T.Geometry(),sizes=parts.map(p=>p.g.attributes.position.count),total=sizes.reduce((a,b)=>a+b,0);
 const attrs={position:3,normal:3,uv:2};for(const k of ['uv1','tangent','color'])if(parts.every(p=>p.g.attributes[k]))attrs[k]=parts[0].g.attributes[k].itemSize;
 for(const [key,n]of Object.entries(attrs)){const a=new Float32Array(total*n);let cursor=0;for(const p of parts){const v=insist(p.g.attributes[key],'source attribute '+key);insist(v.itemSize===n,'source attr dimension');for(let i=0;i<v.count;i++){a[cursor++]=v.getX(i);if(n>1)a[cursor++]=v.getY(i);if(n>2)a[cursor++]=v.getZ(i);if(n>3)a[cursor++]=v.getW(i)}}g.setAttribute(key,new T.Attr(a,n))}
 const indexCount=parts.reduce((n,p)=>n+(p.g.index?.count??p.g.attributes.position.count),0),I=total>65535?Uint32Array:Uint16Array,idx=new I(indexCount);let base=0,start=0;
 for(let i=0;i<parts.length;i++){const p=parts[i],n=p.g.index?.count??sizes[i];for(let j=0;j<n;j++)idx[start+j]=base+(p.g.index?p.g.index.getX(j):j);g.addGroup(start,n,i);start+=n;base+=sizes[i]}
 g.setIndex(new T.BufferAttr(idx,1));insist(g.index.array instanceof Uint16Array||g.index.array instanceof Uint32Array,'native GL element index type');g.computeBoundingBox();g.computeBoundingSphere();insist(fragmentCount(g)===parts.reduce((n,p)=>n+p.triangles,0),'source packed triangles');
 return {geometry:g,material:parts.map(p=>p.material)};
}
