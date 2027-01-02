// TŌGE original Mikage, source-only actual interior local sun occlusion.
// Source visible assets are unchanged. This is a one-pass depth-only view
// of actual opaque Nix/Ricy cabin geometry and live native hands, not an
// additional light, baked artificial texture, or copied reference engine.
export const STOCK_CABIN_LOCAL_SHADOW_GLSL = `
#ifdef TOGE_CABIN_LOCAL_SUN_SHADOW
uniform highp sampler2DShadow uCabinLocalSunDepth;
uniform mat4 uCabinLocalSunMatrix;
uniform vec3 uCabinLocalSunDirection;
uniform vec3 uCabinLocalSunParams; // metres/texel, depth per metre, half texel
uniform float uCabinLocalSunValid;
float togeCabinLocalSunVisibility(vec3 p,vec3 D,vec3 N){
 if(uCabinLocalSunValid<.5||dot(D,uCabinLocalSunDirection)<.9999)return 1.;
 // Bounded normal offset for highly oblique receiving panels. V4 used
 // only light-ray depth bias and produced visible texel-row self-occlusion
 // (native passenger fascia). Preserve one actual hardware compare read.
 // Move the comparison point by at most .35 source shadow texel along
 // the geometric, non-normal-mapped receiver normal toward the sun;
 // this does not move any visible source geometry or alter its shading.
 float signedMu=dot(N,D),mu=clamp(abs(signedMu),0.,1.);
 float tangent=sqrt(max(0.,1.-mu*mu));
 vec3 biasP=p+(signedMu<0.?-N:N)*(.35*uCabinLocalSunParams.x*tangent);
 vec4 h=uCabinLocalSunMatrix*vec4(biasP,1.);
 vec3 q=h.xyz/h.w*.5+.5;
 float e=uCabinLocalSunParams.z;
 if(any(lessThan(q,vec3(e,e,0.)))||any(greaterThan(q,vec3(1.-e,1.-e,1.))))return 1.;
 // 2mm analytic ray separation and reduced bounded residual slope bias.
 float bias=.002+min(.004,uCabinLocalSunParams.x*.35*tangent/max(.20,mu));
 // Native WebGL2 depth compare with LINEAR filter gives weighted 2x2 PCF
 // from one depth sampler/read. No world shadow/IBL is reallocated.
 return texture(uCabinLocalSunDepth,vec3(q.xy,q.z-bias*uCabinLocalSunParams.y));
}
#endif
`;
const SOURCE_ROOTS=new WeakMap();
export function registerStockCabinLocalShadowSources(root,staticGroups,rigidGroups,depthProxy=null){if(root)SOURCE_ROOTS.set(root,{static:staticGroups.slice(),rigid:rigidGroups.slice(),depthProxy});}
const N=768, MAX_CAST_TRIS=180000, MAX_DRAW_ROWS=35;
const check=(x,m)=>{if(!x)throw Error('Stock cabin local sun shadow guard '+m)};
const finiteArray=a=>Array.from(a).every(Number.isFinite);
const originalOpaque=m=>!!m&&m.visible!==false&&!m.transparent&&m.opacity===1&&m.alphaTest===0&&!(m.transmission>0)&&!m.displacementMap;
const meshOpaque=o=>o.isMesh&&o.geometry?.getAttribute('position')&&
 (Array.isArray(o.material)?o.material.every(originalOpaque):originalOpaque(o.material));
const effectiveVisible=(o,stop)=>{for(let p=o;p&&p!==stop;p=p.parent)if(p.visible===false)return false;return true;};
function meshTriangles(o){const g=o.geometry;return (g.index?.count??g.getAttribute('position').count)/3*(o.isInstancedMesh?o.count:1)}
// Depth geometry only: exact source vertex position/index transforms, no
// visual geometry or materials modified. Source static groups and rigid
// mover groups are batched separately in their ACTUAL local coordinates.
export function makeRigidCaster(T,base,groups,depthMaterial,name,depthProxy=null){
 base.updateWorldMatrix(true,false);
 const inv=new T.Matrix4().copy(base.matrixWorld).invert(),local=new T.Matrix4(),im=new T.Matrix4(),tr=new T.Matrix4(),p=new T.Vector3();
 const rows=[];let v=0,k=0;
 for(const group of groups){
  group.updateWorldMatrix(true,true);
  group.traverse(o=>{
   if(depthProxy&&o.userData.trafasDepthSource===true||!meshOpaque(o)||!effectiveVisible(o,base))return;
   check(!o.isSkinnedMesh&&!o.morphTargetInfluences?.length,'unexpected rigid skin or morph '+o.name);
   const g=o.geometry,attr=g.getAttribute('position'),ni=g.index?.count??attr.count;
   check(attr.itemSize===3&&ni%3===0&&g.drawRange.start===0&&(g.drawRange.count===Infinity||g.drawRange.count===ni),'complete source geometry '+o.name);
   if(g.groups.length)check(g.groups.reduce((t,x)=>t+x.count,0)===ni,'complete opaque source groups');
   const count=o.isInstancedMesh?o.count:1;
   check(Number.isInteger(count)&&count>=0&&count<=4096,'bounded actual instance count');
   if(!count)return;
   local.multiplyMatrices(inv,o.matrixWorld);check(finiteArray(local.elements),'finite source transform');
   for(let i=0;i<count;i++){
    if(o.isInstancedMesh){o.getMatrixAt(i,im);tr.multiplyMatrices(local,im);}else tr.copy(local);
    check(finiteArray(tr.elements),'finite source instance matrix');
    rows.push({o,attr,ni,matrix:tr.clone(),vertices:attr.count});v+=attr.count;k+=ni;
   }
  });
 }
 if(depthProxy){
  const attr=new T.Attr(depthProxy.positions,3),ix=new T.Attr(depthProxy.indices,1),ni=ix.count;
  check(attr.count===38250&&ni===65376*3&&finiteArray(attr.array),'source depth proxy input');
  rows.push({o:{geometry:{index:ix}},attr,ni,matrix:new T.Matrix4(),vertices:attr.count});v+=attr.count;k+=ni;
 }
 if(!rows.length)return null;
 check(v>0&&k>0&&k%3===0&&k/3<=MAX_CAST_TRIS,'bounded source caster triangles '+name);
 const vertices=new Float32Array(v*3),Index=v>65535?Uint32Array:Uint16Array,indices=new Index(k);let vo=0,io=0;
 for(const row of rows){const {o,attr,ni,matrix}=row;
  for(let i=0;i<attr.count;i++){p.fromBufferAttribute(attr,i).applyMatrix4(matrix);check(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z),'finite source position');vertices.set([p.x,p.y,p.z],3*(vo+i));}
  for(let i=0;i<ni;i++){const src=o.geometry.index?o.geometry.index.getX(i):i;check(src>=0&&src<attr.count,'exact source index');indices[io++]=vo+src}vo+=attr.count;
 }
 check(vo===v&&io===k,'complete rigid position/index copy');
 const g=new T.Geometry();g.setAttribute('position',new T.Attr(vertices,3));g.setIndex(new T.Attr(indices,1));
 g.computeBoundingBox();g.computeBoundingSphere();const mesh=new T.Mesh(g,depthMaterial);mesh.name=name;mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.matrix.identity();
 return {mesh,triangles:k/3,vertices:v,sourceRows:rows.length,bytes:vertices.byteLength+indices.byteLength};
}
// Share existing actual rig geometry/skeleton. The original bind matrices
// already map through ORIGINAL world-coordinate bones. The proxy model
// matrix premultiplies cabin-world inverse, so the rendered source skin is
// exactly in local shadow space. Do not let SkinnedMesh.updateMatrixWorld
// replace the copied original bindMatrixInverse with a proxy-local inverse.
export function makeDynamicCaster(T,source,depthMaterial){
 check(meshOpaque(source)&&!source.isInstancedMesh,'native dynamic caster mesh');
 const proxy=source.isSkinnedMesh?new T.SkinnedMesh(source.geometry,depthMaterial):new T.Mesh(source.geometry,depthMaterial);
 if(source.isSkinnedMesh){
  check(source.skeleton&&source.bindMatrix&&source.bindMatrixInverse,'actual native source skeleton');
  proxy.skeleton=source.skeleton;proxy.bindMatrix.copy(source.bindMatrix);proxy.bindMatrixInverse.copy(source.bindMatrixInverse);
  proxy.updateMatrixWorld=function(force){T.Mesh.prototype.updateMatrixWorld.call(this,force)};
 }
 proxy.name='Native source cabin dynamic shadow / '+source.name;proxy.frustumCulled=false;proxy.matrixAutoUpdate=false;
 return {source,mesh:proxy,triangles:meshTriangles(source),skinned:!!source.isSkinnedMesh};
}
export function copyDynamicCaster(T,row,rootInv){
 const src=row.source,proxy=row.mesh;proxy.matrix.multiplyMatrices(rootInv,src.matrixWorld);
 proxy.matrixWorldNeedsUpdate=true;
 if(row.skinned){check(proxy.skeleton===src.skeleton,'preserve actual source skeleton');proxy.bindMatrix.copy(src.bindMatrix);proxy.bindMatrixInverse.copy(src.bindMatrixInverse);}
}
// Existing native cockpit root and source-only installed groups. No world
// scene mutation, extra scene light, extra map on exterior/world or camera.
export function createStockCabinLocalSunShadow(T,renderer,root){
 const uniforms={uCabinLocalSunDepth:{value:null},uCabinLocalSunMatrix:{value:new T.Matrix4()},uCabinLocalSunDirection:{value:new T.Vector3()},uCabinLocalSunParams:{value:new T.Vector3(1/N,1,.5/N)},uCabinLocalSunValid:{value:0}};
 const stats={sourceOnly:true,resolution:N,hardwareComparePCF:true,enabled:false,updates:0,reuses:0,skips:0,draws:0,triangles:0,lastDraws:0,lastTriangles:0,staticTriangles:0,rigidTriangles:0,skinnedTriangles:0,driverRigidTriangles:0,sourceRows:0,additionalTextureSamplers:1,additionalLights:0,staticDepthGeometryBytes:0,error:null};
 let enabled=false,scene=null,camera=null,target=null,depthMaterial=null,staticRow=null,alternateRow=null,qaDepthOverride=null,rigid=[],dynamic=[],lastKey=null;const receiverMaterials=new Set();
 const sources=SOURCE_ROOTS.get(root);
 const inverse=new T.Matrix4(),mTmp=new T.Matrix4(),worldSun=new T.Vector3(),D=new T.Vector3(),U=new T.Vector3(),V=new T.Vector3(),center=new T.Vector3(),vTmp=new T.Vector3(),axis=new T.Vector3();
 const boundMin=new T.Vector3(-1.21,-.91,-1.065),boundMax=new T.Vector3(.54,.37,1.735);
 function disposeOwn(){
  target?.dispose();depthMaterial?.dispose();staticRow?.mesh.geometry.dispose();alternateRow?.mesh.geometry.dispose();
  for(const r of rigid)r.mesh.geometry.dispose(); uniforms.uCabinLocalSunDepth.value=null;
  target=null;scene=null;enabled=false;stats.enabled=false;uniforms.uCabinLocalSunValid.value=0;
 }
 function build(){
  if(!sources||!T.Scene||!T.OrthographicCamera||!T.DepthMaterial||!T.RenderTarget||!T.DepthTexture||!T.SkinnedMesh)return;
  check(sources.static?.length===2&&sources.rigid?.length===6,'verified installed stock source group list');
  check(sources.static[0].name==='DownloadedCabinStatic'&&sources.rigid[0].name==='DownloadedCabinWheel'&&sources.rigid[1].name==='DownloadedCabinSelector','actual stock source identifiers');
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  scene=new T.Scene();scene.name='Native stock cabin local sun depth only';
  camera=new T.OrthographicCamera(-1,1,1,-1,.01,5);camera.name='Native stock cabin local sun depth camera';
  // Pure depth pass. Normal map, albedo, emitter, world lights absent on
  // proxy. Two-sided opaque source geometry is physically a blocker.
  depthMaterial=new T.DepthMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:true,depthTest:true});
  depthMaterial.name='Native stock cabin depth only';depthMaterial.toneMapped=false;
  staticRow=makeRigidCaster(T,root,sources.static,depthMaterial,'Native stock cabin static shadow caster',sources.depthProxy);
  check(staticRow,'non-empty verified stock static caster');scene.add(staticRow.mesh);stats.staticTriangles=staticRow.triangles;stats.sourceDepthProxy=!!sources.depthProxy;stats.sourceRows=staticRow.sourceRows;stats.staticDepthGeometryBytes=staticRow.bytes;
  // Derived actual static bounds may exceed original hull, e.g. source rear
  // seats. Expand the projection only, never clip or move source geometry.
  boundMin.min(staticRow.mesh.geometry.boundingBox.min);boundMax.max(staticRow.mesh.geometry.boundingBox.max);
  const brake=root.getObjectByName('DownloadedCabinHandbrake');
  const groups=[...sources.rigid,...(brake?[brake]:[])];
  for(const group of [...sources.static,...groups])group.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])receiverMaterials.add(m)});
  for(const group of groups){
    const row=makeRigidCaster(T,group,[group],depthMaterial,'Native stock cabin rigid shadow / '+group.name);
    if(!row)continue;row.source=group;rigid.push(row);scene.add(row.mesh);stats.rigidTriangles+=row.triangles;stats.staticDepthGeometryBytes+=row.bytes;
    group.updateWorldMatrix(true,false);mTmp.multiplyMatrices(inverse,group.matrixWorld);
    const box=row.mesh.geometry.boundingBox;
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      vTmp.set(x,y,z).applyMatrix4(mTmp);boundMin.min(vTmp);boundMax.max(vTmp);
    }
  }
  const body=root.getObjectByName('Driver articulated body');
  if(body)body.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])receiverMaterials.add(m);if(meshOpaque(o)&&!o.isInstancedMesh){const r=makeDynamicCaster(T,o,depthMaterial);dynamic.push(r);scene.add(r.mesh);if(r.skinned)stats.skinnedTriangles+=r.triangles;else stats.driverRigidTriangles+=r.triangles;}});
  const total=stats.staticTriangles+stats.rigidTriangles+stats.skinnedTriangles+stats.driverRigidTriangles;
  check(total<=MAX_CAST_TRIS&&1+rigid.length+dynamic.length<=MAX_DRAW_ROWS,'bounded actual cabin depth pass '+total+'/'+(1+rigid.length+dynamic.length));
  stats.casterTriangles=total;stats.casterDrawBound=1+rigid.length+dynamic.length;stats.skinnedRows=dynamic.filter(r=>r.skinned).length;stats.rigidRows=rigid.length+dynamic.filter(r=>!r.skinned).length;
  // Native WebGL2 shadow depth sampler; no explicit extra PCF reads.
  const depth=new T.DepthTexture(N,N,T.UnsignedIntType);
  depth.compareFunction=T.LessEqualCompare;depth.minFilter=depth.magFilter=T.LinearFilter;depth.generateMipmaps=false;
  target=new T.RenderTarget(N,N,{type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,depthBuffer:true,stencilBuffer:false,depthTexture:depth});
  target.texture.name='Native stock cabin local depth-only color attachment';target.depthTexture.name='Native stock cabin local solar visibility';
  // r188 WebGLUniforms chooses the typed 1x1 compare-depth fallback only for
  // null. A non-null unallocated DepthTexture has version0 and would bind
  // the renderer's ordinary RGBA placeholder during menu/mirror draws.
  // Keep null until the first successful real target render/restore.
  stats.targetBytes=N*N*8;stats.enabled=true;enabled=true;
 }
 try{build();}catch(e){stats.error=String(e?.message||e);disposeOwn();console.warn('Native stock cabin local sun shadow unavailable:',stats.error);}
 function fit(){
   axis.set(1,0,0);if(Math.abs(D.dot(axis))>.985)axis.set(0,0,1);
   U.crossVectors(axis,D).normalize();V.crossVectors(D,U).normalize();
   let loU=Infinity,hiU=-Infinity,loV=Infinity,hiV=-Infinity,loD=Infinity,hiD=-Infinity;
   for(const x of [boundMin.x,boundMax.x])for(const y of[boundMin.y,boundMax.y])for(const z of[boundMin.z,boundMax.z]){
    vTmp.set(x,y,z);const u=vTmp.dot(U),v=vTmp.dot(V),d=vTmp.dot(D);
    loU=Math.min(loU,u);hiU=Math.max(hiU,u);loV=Math.min(loV,v);hiV=Math.max(hiV,v);loD=Math.min(loD,d);hiD=Math.max(hiD,d);
   }
   const spanU=hiU-loU+.06,spanV=hiV-loV+.06;
   center.copy(U).multiplyScalar((loU+hiU)*.5).addScaledVector(V,(loV+hiV)*.5);
   camera.position.copy(center).addScaledVector(D,hiD+.08);
   camera.up.copy(V);camera.lookAt(vTmp.copy(camera.position).sub(D));camera.left=-spanU*.5;camera.right=spanU*.5;camera.top=spanV*.5;camera.bottom=-spanV*.5;camera.near=.01;camera.far=hiD-loD+.16;
   camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   uniforms.uCabinLocalSunMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   uniforms.uCabinLocalSunDirection.value.copy(D);
   uniforms.uCabinLocalSunParams.value.set(Math.max(spanU,spanV)/N,1/(camera.far-camera.near),.5/N);
 }
 // Exact source-local transform/bone cache. Round-off only (10^-10) on
 // world-to-cabin cancellation; no temporal quantization of sun or hand pose.
 function keyAndSync(){
   // Match native render update in attached-binding mode before copying skin.
   root.updateWorldMatrix(true,false);root.updateMatrixWorld(true);inverse.copy(root.matrixWorld).invert();
   const key=[D.x,D.y,D.z];
   for(const row of rigid){
    const vis=effectiveVisible(row.source,root);row.mesh.visible=vis;key.push(+vis);
    if(vis){row.mesh.matrix.multiplyMatrices(inverse,row.source.matrixWorld);row.mesh.matrixWorldNeedsUpdate=true;key.push(...row.mesh.matrix.elements);}
   }
   for(const row of dynamic){
    const vis=effectiveVisible(row.source,root);row.mesh.visible=vis;key.push(+vis);
    if(!vis)continue;copyDynamicCaster(T,row,inverse);key.push(...row.mesh.matrix.elements);
    key.push(row.source.geometry.getAttribute("position").version??0,row.source.geometry.index?.version??0);
    if(row.skinned){key.push(...row.source.bindMatrix.elements);for(const bone of row.source.skeleton.bones){mTmp.multiplyMatrices(inverse,bone.matrixWorld);key.push(...mTmp.elements)}}
   }
   return key;
 }
 function render(){
   const oldTarget=renderer.getRenderTarget(),oldFace=renderer.getActiveCubeFace?.()??0,oldLevel=renderer.getActiveMipmapLevel?.()??0;
   const auto=renderer.autoClear,ac=renderer.autoClearColor,ad=renderer.autoClearDepth,as=renderer.autoClearStencil;
   const shadow=renderer.shadowMap.enabled,shadowAuto=renderer.shadowMap.autoUpdate,shadowDirty=renderer.shadowMap.needsUpdate;
   const prevCalls=renderer.info.render.calls,prevTriangles=renderer.info.render.triangles;
   try{
    renderer.shadowMap.enabled=false;renderer.autoClear=true;renderer.autoClearColor=false;renderer.autoClearDepth=true;renderer.autoClearStencil=false;
    renderer.setRenderTarget(target);renderer.render(scene,camera);
   }finally{
    renderer.setRenderTarget(oldTarget,oldFace,oldLevel);renderer.shadowMap.enabled=shadow;renderer.shadowMap.autoUpdate=shadowAuto;renderer.shadowMap.needsUpdate=shadowDirty;
    renderer.autoClear=auto;renderer.autoClearColor=ac;renderer.autoClearDepth=ad;renderer.autoClearStencil=as;
   }
   stats.lastDraws=renderer.info.render.calls-prevCalls;stats.lastTriangles=renderer.info.render.triangles-prevTriangles;stats.draws+=stats.lastDraws;stats.triangles+=stats.lastTriangles;stats.updates++;
 }
 function scope(sun,outside,draw){
   uniforms.uCabinLocalSunValid.value=0;
   const day=root?.userData?.cabinDaylight?.value??0,mode=root?.userData?.cabinPhysicalAperture?.value??0;
   if(!enabled||outside||day<=.045||mode<=1.5||!(sun?.intensity>0)){stats.skips++;return draw();}
   try{
    root.updateWorldMatrix(true,false);inverse.copy(root.matrixWorld).invert();
    sun.getWorldPosition(worldSun).sub(sun.target.getWorldPosition(vTmp));D.copy(worldSun).transformDirection(inverse);
    check(finiteArray(D.toArray())&&D.lengthSq()>.99,'actual native world sun vector');if(sources?.depthProxy){const use=qaDepthOverride??(stats.sourceDepthProxy?D.y>=.4226182617:D.y>=.5);switchDepthProxy(use);}
    const key=keyAndSync(),same=lastKey&&key.length===lastKey.length&&key.every((v,i)=>Math.abs(v-lastKey[i])<=1e-10);
    check(finiteArray(key),'finite actual source pose cache');
    if(same)stats.reuses++;else{fit();render();uniforms.uCabinLocalSunDepth.value=target.depthTexture;lastKey=key;}
    uniforms.uCabinLocalSunValid.value=1;
   }catch(e){stats.error=String(e?.message||e);uniforms.uCabinLocalSunValid.value=0;uniforms.uCabinLocalSunDepth.value=null;stats.enabled=false;enabled=false;console.warn('Native stock cabin local sun disabled:',stats.error);}
   try{return draw();}finally{uniforms.uCabinLocalSunValid.value=0;}
 }
 function switchDepthProxy(use){
  if(stats.sourceDepthProxy===!!use||!sources?.depthProxy)return;
  const next=alternateRow??makeRigidCaster(T,root,sources.static,depthMaterial,'Native stock cabin static shadow caster',use?sources.depthProxy:null);
  check(next,'alternate actual source static caster');
  scene.remove(staticRow.mesh);stats.staticDepthGeometryBytes+=next.bytes-staticRow.bytes;stats.casterTriangles+=next.triangles-staticRow.triangles;alternateRow=staticRow;staticRow=next;scene.add(staticRow.mesh);stats.staticTriangles=next.triangles;stats.sourceRows=next.sourceRows;stats.sourceDepthProxy=!!use;stats.cachedAlternateBytes=alternateRow.bytes;lastKey=null;
 }
 function qaDepthProxyUse(use){
  if(new URLSearchParams(location.search).get('qa')!=='1'||!enabled||!sources?.depthProxy)throw Error('QA source depth proxy not available');
  qaDepthOverride=use===null?null:!!use;if(qaDepthOverride!==null)switchDepthProxy(qaDepthOverride);
 }
 return {uniforms,stats,enabled,qaDepthProxyUse,receives:m=>enabled&&receiverMaterials.has(m),scope,snapshot:()=>({...stats,valid:uniforms.uCabinLocalSunValid.value,localSun:uniforms.uCabinLocalSunDirection.value.toArray(),params:uniforms.uCabinLocalSunParams.value.toArray()}),dispose:disposeOwn};
}
