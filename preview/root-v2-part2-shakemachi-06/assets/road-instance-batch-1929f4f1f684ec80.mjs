// Mikage immutable native hardware: exact per-camera instancing, no change
// to road cells, contact triangles, authored poses, materials or lighting.
// Shadow refresh partitions by known native frusta; unknown shadow casters
// stay on their original meshes. No new pass, no changed shadow distances.
const scenes=new WeakMap(),approvedMaterialHooks=new WeakMap();
// Only the exact existing Mikage W-beam shader is registered at construction:
// homogeneous native instances read their local height and shared rain, not ID.
export function registerRoadInstanceMaterial(m){approvedMaterialHooks.set(m,[m.onBeforeCompile,m.customProgramCacheKey]);}
// The native Mikage tj aerial wrapper is installed AFTER road construction.
// Explicitly advance ONLY a registered original hardware material at that
// exact synchronous shader-decoration site. Its instanced world position
// is modelMatrix*instanceMatrix*transformed and shared valley uniforms;
// no per-object state, gl_InstanceID or changed shader code. A later or
// unknown hook mutation remains ineligible.
export function advanceRoadInstanceValleyMaterial(m,beforeCompile,beforeCache,beforeKey){
 const prior=approvedMaterialHooks.get(m);
 if(!prior||prior[0]!==beforeCompile||prior[1]!==beforeCache||typeof beforeKey!=='string'||m.onBeforeCompile===beforeCompile||m.customProgramCacheKey===beforeCache)return false;
 const expected=beforeKey+'|valley-aerial-2'+(m.userData.ridge?'R':'');
 if(m.customProgramCacheKey()!==expected)return false;
 approvedMaterialHooks.set(m,[m.onBeforeCompile,m.customProgramCacheKey]);return true;
}

const sameMaterialHooks=m=>{const p=Object.getPrototypeOf(m),a=approvedMaterialHooks.get(m);return (m.onBeforeCompile===p.onBeforeCompile&&m.customProgramCacheKey===p.customProgramCacheKey)||(a&&a[0]===m.onBeforeCompile&&a[1]===m.customProgramCacheKey)};

const identity=m=>{const a=m.elements;return a[0]===1&&a[5]===1&&a[10]===1&&a[15]===1&&[1,2,3,4,6,7,8,9,11,12,13,14].every(i=>a[i]===0)};
const callbacks=['onBeforeRender','onAfterRender','onBeforeShadow','onAfterShadow','intersectsFrustum'];
const validAttr=(a,k,n)=>a&&a.itemSize===k&&!a.normalized&&!a.isInterleavedBufferAttribute&&a.array instanceof Float32Array&&a.count>=n;
function eligible(T,o){
 const g=o.geometry,m=o.material;
 return o.isInstancedMesh&&o.visible&&o.count>0&&o.children.length===0&&m&&!Array.isArray(m)&&m.visible!==false&&!m.transparent&&m.opacity===1&&(!m.alphaTest)&&!m.alphaHash&&sameMaterialHooks(m)&&g&&!g.attributes.survey&&!g.attributes.position?.isInterleavedBufferAttribute&&!Object.values(g.morphAttributes).some(v=>v.length)&&!o.morphTexture&&!o.previousMorphTexture&&!o.customDepthMaterial&&!o.customDistanceMaterial&&Object.keys(o.userData??{}).length===0&&callbacks.every(k=>o[k]===T.Instanced.prototype[k])&&validAttr(o.instanceMatrix,16,o.count)&&(!o.instanceColor||validAttr(o.instanceColor,3,o.count));
}
const hit=(o,f)=>!o.frustumCulled||o.intersectsFrustum(f);
function maskFor(o,frustum,zones){
 const view=hit(o,frustum),bits=[];
 if(o.castShadow&&zones.length){
  if(o.boundingSphere===null)o.computeBoundingSphere();
  const s=o.boundingSphere;if(!s||!Number.isFinite(s.radius))return null;
  for(const z of zones){
   if(z.planes){bits.push(!o.frustumCulled||z.planes.every(p=>p.distanceToPoint(s.center)>=-s.radius));continue;}
   if(z.point&&o.frustumCulled){const [x,y,w]=z.point,c=s.center,r=z.range+s.radius;if((c.x-x)**2+(c.y-y)**2+(c.z-w)**2>r*r){bits.push(false);continue;}}
   // A point-light cube or unknown shadow projection cannot defensibly be
   // reduced to a single camera cull. Keep its potential caster unchanged.
   return null;
  }
 }
 return {view,bits};
}
const same=(old,sources)=>old?.length===sources.length&&sources.every((o,i)=>{const a=old[i];return a[0]===o&&a[1]===o.count&&a[2]===o.instanceMatrix&&a[3]===o.instanceMatrix.version&&a[4]===o.instanceColor&&a[5]===o.instanceColor?.version});
function release(b){b.mesh.removeFromParent();b.mesh.dispose?.();}
export function createRoadInstanceBatchScope(T,scene,frustum,shadowZones,draw,camera){
 let cache=scenes.get(scene);if(!cache)scenes.set(scene,cache={ids:new WeakMap(),serial:0,epoch:0,batches:new Map(),active:null});
 // All three production Cb calls are sequential. A future recursive Cb
 // safely falls back to the original meshes, then restores its outer scope.
 if(cache.active){const a=cache.active;for(const o of a.originals)o.visible=true;for(const b of a.visible)b.mesh.visible=false;
  try{return draw()}finally{for(const o of a.originals)o.visible=false;for(const b of a.visible)b.mesh.visible=true;}}
 const id=o=>{if(!o)return 0;let n=cache.ids.get(o);if(!n){n=++cache.serial;cache.ids.set(o,n)}return n};
 const groups=new Map(),originals=[],visible=[],epoch=++cache.epoch;
 const stats={sourceCalls:0,mergedCalls:0,instances:0,groups:0,viewSourceCalls:0,viewMergedCalls:0,knownShadowSourceCalls:0,knownShadowMergedCalls:0,unknownCastersLeft:0,uploadedInstances:0};
 for(const cell of scene.children){
  if(!cell.visible||!cell.userData?.togeRoadCell||cell.renderOrder!==0||cell.children.length===0)continue;
  cell.updateWorldMatrix(true,false);if(!identity(cell.matrixWorld))continue;
  for(const o of cell.children){
   if(!eligible(T,o)||camera&&!o.layers.test(camera.layers))continue;
   o.updateWorldMatrix(false,false);if(!identity(o.matrixWorld))continue;
   const mask=maskFor(o,frustum,shadowZones);if(!mask){stats.unknownCastersLeft++;continue;}
   if(!mask.view&&!mask.bits.some(Boolean))continue;
   const key=[id(camera),id(o.geometry),id(o.material),o.castShadow,o.receiveShadow,o.layers.mask,o.renderOrder,!!o.instanceColor,Number(mask.view),mask.bits.map(Number).join('')].join(':');
   let l=groups.get(key);if(!l)groups.set(key,l={mask,sources:[]});l.sources.push(o);
  }
 }
 cache.active={originals,visible};
 try{
  for(const [key,{mask,sources}] of groups){
   if(sources.length<2)continue;
   const first=sources[0],need=sources.reduce((n,o)=>n+o.count,0);let b=cache.batches.get(key);
   if(!b||b.mesh.instanceMatrix.count<need){
    if(b)release(b);
    let cap=32;while(cap<need)cap*=2;const m=new T.Instanced(first.geometry,first.material,cap);
    m.name='Toge / grouped road instances '+(first.name||first.material.name||first.geometry.name||'native hardware');
    m.castShadow=first.castShadow;m.receiveShadow=first.receiveShadow;m.layers.mask=first.layers.mask;m.renderOrder=first.renderOrder;
    m.count=0;m.visible=false;m.frustumCulled=true;m.instanceMatrix.setUsage(35048);
    if(first.instanceColor)m.instanceColor=new m.instanceMatrix.constructor(new Float32Array(cap*3),3).setUsage(35048);
    b={mesh:m,current:null,last:null,epoch};
    // Native camera/shadow culling remains the final authority, including
    // any slight rounding in a light's matrices or later renderer projection.
    m.intersectsFrustum=f=>!!b.current?.some(o=>hit(o,f));
    scene.add(m);cache.batches.set(key,b);
   }
   const m=b.mesh;
   // Unchanged source sets do not cause another GPU upload.
   if(!same(b.last,sources)){
    let n=0;
    for(const o of sources){m.instanceMatrix.array.set(o.instanceMatrix.array.subarray(0,o.count*16),n*16);if(m.instanceColor)m.instanceColor.array.set(o.instanceColor.array.subarray(0,o.count*3),n*3);n+=o.count;}
    m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,need*16);m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor){m.instanceColor.clearUpdateRanges();m.instanceColor.addUpdateRange(0,need*3);m.instanceColor.needsUpdate=true;}
    b.last=sources.map(o=>[o,o.count,o.instanceMatrix,o.instanceMatrix.version,o.instanceColor,o.instanceColor?.version]);
    stats.uploadedInstances+=need;
   }
   b.current=sources;b.epoch=epoch;m.count=need;m.visible=true;visible.push(b);
   for(const o of sources){originals.push(o);o.visible=false;}
   const z=mask.bits.filter(Boolean).length;
   stats.sourceCalls+=sources.length;stats.mergedCalls++;stats.instances+=need;stats.groups++;
   if(mask.view){stats.viewSourceCalls+=sources.length;stats.viewMergedCalls++;}
   stats.knownShadowSourceCalls+=sources.length*z;stats.knownShadowMergedCalls+=z;
  }
  if(typeof window!=='undefined'&&globalThis.location?.search.includes('qa=1'))window.qaRoadInstanceBatch=stats;
  return draw()
 }finally{
  for(const o of originals)o.visible=true;
  for(const b of visible){b.mesh.visible=false;b.mesh.count=0;b.current=null;}
  cache.active=null;
  // Source cells are streamed/removed. Retain no stale matrix banks forever.
  for(const [key,b] of cache.batches)if(epoch-b.epoch>180){release(b);cache.batches.delete(key);}
 }
}
