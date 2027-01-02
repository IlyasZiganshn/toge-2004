// Original TŌGE far ravine: optional cached depth map from exact downloaded
// native BOKU source trees. No new light, no generated texture/art, no new
// visible geometry. QA-only pending native A/B and traversal cost checks.
const N=512;
const GLSL=`
uniform highp sampler2DShadow uFarCanopyDepth;
uniform mat4 uFarCanopyMatrix;
uniform vec3 uFarCanopyDirection;
uniform vec3 uFarCanopyParams;
uniform float uFarCanopyValid;
float togeFarCanopyVisibility(vec3 worldP,vec3 worldD,float lateral){
 if(uFarCanopyValid<.5||dot(normalize(worldD),uFarCanopyDirection)<.999)return 1.;
 float fade=smoothstep(18.,56.,lateral);
 if(fade<.001)return 1.;
 vec4 h=uFarCanopyMatrix*vec4(worldP,1.);
 vec3 q=h.xyz/h.w*.5+.5;
 float border=uFarCanopyParams.z;
 if(any(lessThan(q,vec3(border,border,0.)))||any(greaterThan(q,vec3(1.-border,1.-border,1.))))return 1.;
 // Bound receiver bias to .35 world shadow texel. Only tree casters,
 // no self-shadow of the terrain in this pass. Built-in 2x2 PCF.
 float v=texture(uFarCanopyDepth,vec3(q.xy,q.z-.35*uFarCanopyParams.x*uFarCanopyParams.y));
 // Source LOD3 crown cards overcover exact LOD2 source in high sun.
 // Measured alpha ray ratios ~0.48–0.69 (day), ~0.74–.90 (low sun).
 // Conservative energy fade; validation needed against true source LOD2.
 float sourceCoverage=mix(.76,.56,smoothstep(.18,.85,uFarCanopyDirection.y));
 return 1.-(1.-v)*sourceCoverage*fade;
}
`;
export function createFarCanopySourceShadow(T,renderer,world,getLightsChunk,configureSourceAlpha){
 const U={uFarCanopyDepth:{value:null},uFarCanopyMatrix:{value:new T.Matrix4()},uFarCanopyDirection:{value:new T.Vector3()},uFarCanopyParams:{value:new T.Vector3(1,1,.5/N)},uFarCanopyValid:{value:0}};
 const stats={sourceOnly:true,enabled:false,updates:0,reuses:0,skips:0,resolution:N,additionalSamplers:1,additionalLights:0,lastCalls:0,lastTriangles:0,bytes:N*N*8,error:null};
 let terrain=null,scene=null,camera=null,target=null,banks=[],depthMaterials=new Map(),lastVersion=-1,lastSun=new T.Vector3(),lastTerrain=null,qaOverride=null,qaLODOverride=null,lastLOD=null;
 const sunDir=new T.Vector3(),tmp=new T.Vector3(),axis=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),center=new T.Vector3();
 function material(src){
  if(depthMaterials.has(src))return depthMaterials.get(src);
  const alpha=!!src.map&&src.alphaTest>0;
  const m=new T.DepthMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:true,depthTest:true,map:alpha?src.map:null,alphaTest:alpha?src.alphaTest:0});
  m.toneMapped=false;m.name='Native far source canopy depth';
  if(alpha){m.userData.sourceName=src.userData?.sourceName??src.name;configureSourceAlpha?.(m);}
  depthMaterials.set(src,m);return m;
 }
 function installReceiver(m){
  const prior=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(sh,r){
   prior.call(this,sh,r);
   Object.assign(sh.uniforms,U);
   let f=sh.fragmentShader;
   if(!f.includes('vGroundWP')||!f.includes('vGroundLateral'))throw Error('Far canopy receiver must be exact source ravine with lateral field');
   const chunk=getLightsChunk(),begin=chunk.indexOf('directionalLight = directionalLights[ i ];'),end=chunk.indexOf('#pragma unroll_loop_end',begin);
   if(begin<0||end<0)throw Error('Native directional light chunk changed');
   let block=chunk.slice(begin,end);const anchor='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
   if(block.split(anchor).length!==2)throw Error('Far canopy directional marker changed');
   block=block.replace(anchor,'directLight.color *= togeFarCanopyVisibility(vGroundWP, normalize((vec4(directionalLight.direction,0.)*viewMatrix).xyz), vGroundLateral);\n'+anchor);
   f=f.replace('#include <lights_fragment_begin>',chunk.slice(0,begin)+block+chunk.slice(end));
   sh.fragmentShader=GLSL+'\n'+f;
  };
  m.customProgramCacheKey=()=>key+'|actual-source-far-canopy-cached-shadow-v1';m.needsUpdate=true;
 }
 function rebuild(obj){
  terrain=obj;scene=new T.Scene();camera=new T.OrthographicCamera(-1,1,1,-1,.1,1000);camera.name='Native far source canopy depth camera';
  const depth=new T.DepthTexture(N,N,T.UnsignedIntType);depth.compareFunction=T.LessEqualCompare;depth.minFilter=depth.magFilter=T.LinearFilter;depth.generateMipmaps=false;
  target=new T.RenderTarget(N,N,{type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,depthBuffer:true,stencilBuffer:false,depthTexture:depth});target.texture.name='Native far source canopy depth color attachment';
  const parent=terrain.parent;
  const slotOf=src=>src.name==='Ridgeline interlocking crown groups'?6:/^Tanigawa forest community (\d+)$/.test(src.name)?Number(src.name.match(/\d+$/)[0]):-1;
  const sourceBySlot=new Map(parent.children.filter(src=>src.isInstancedMesh&&src.userData.downloadedForest&&slotOf(src)>=0).map(src=>[slotOf(src),src]));
  for(const src of parent.children){
   if(!src.isInstancedMesh||!src.userData.downloadedForest||!(/^(Tanigawa forest community |Ridgeline interlocking crown groups)/.test(src.name)))continue;
   const slot=slotOf(src),peer=slot<6?sourceBySlot.get(slot+6):slot===12||slot===13?sourceBySlot.get(slot+2):src;
   if(!peer?.geometry)throw Error('Native source paired LOD3 shadow geometry missing '+slot);
   const mats=o=>Array.isArray(o.material)?o.material.map(material):material(o.material);
   const dm=mats(src),lm=mats(peer),proxy=new T.InstancedMesh(src.geometry,dm,src.instanceMatrix.count);
   proxy.instanceMatrix=src.instanceMatrix;proxy.frustumCulled=false;proxy.matrixAutoUpdate=false;proxy.name=src.name;scene.add(proxy);banks.push({src,proxy,peer,dm,lm});
  }
  if(!banks.length)throw Error('No exact actual source tree banks');
  installReceiver(terrain.material);stats.enabled=true;stats.sourceBanks=banks.length;
 }
 function fit(){
  const a=terrain.geometry.attributes.position,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<a.count;i++){tmp.fromBufferAttribute(a,i).applyMatrix4(terrain.matrixWorld);lo[0]=Math.min(lo[0],tmp.x);lo[1]=Math.min(lo[1],tmp.y);lo[2]=Math.min(lo[2],tmp.z);hi[0]=Math.max(hi[0],tmp.x);hi[1]=Math.max(hi[1],tmp.y);hi[2]=Math.max(hi[2],tmp.z);}
  axis.set(1,0,0);if(Math.abs(axis.dot(sunDir))>.985)axis.set(0,0,1);
  right.crossVectors(axis,sunDir).normalize();up.crossVectors(sunDir,right).normalize();
  let aU=Infinity,bU=-Infinity,aV=Infinity,bV=-Infinity,aD=Infinity,bD=-Infinity;
  // Include crown height: 60m vertical and 25m horizontal outside roots.
  for(const x of [lo[0]-25,hi[0]+25])for(const y of [lo[1]-4,hi[1]+60])for(const z of [lo[2]-25,hi[2]+25]){
   tmp.set(x,y,z);let u=tmp.dot(right),v=tmp.dot(up),d=tmp.dot(sunDir);aU=Math.min(aU,u);bU=Math.max(bU,u);aV=Math.min(aV,v);bV=Math.max(bV,v);aD=Math.min(aD,d);bD=Math.max(bD,d);
  }
  const su=bU-aU,sv=bV-aV;center.copy(right).multiplyScalar((aU+bU)*.5).addScaledVector(up,(aV+bV)*.5);
  camera.position.copy(center).addScaledVector(sunDir,bD+4);camera.up.copy(up);camera.lookAt(tmp.copy(camera.position).sub(sunDir));camera.left=-su*.5;camera.right=su*.5;camera.top=sv*.5;camera.bottom=-sv*.5;camera.near=.1;camera.far=bD-aD+8;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  U.uFarCanopyMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);U.uFarCanopyDirection.value.copy(sunDir);U.uFarCanopyParams.value.set(Math.max(su,sv)/N,1/(camera.far-camera.near),.5/N);
 }
 function render(){
  const oldTarget=renderer.getRenderTarget(),oldFace=renderer.getActiveCubeFace?.()??0,oldLevel=renderer.getActiveMipmapLevel?.()??0;
  const auto=renderer.autoClear,ac=renderer.autoClearColor,ad=renderer.autoClearDepth,as=renderer.autoClearStencil,shadow=renderer.shadowMap.enabled,shadowAuto=renderer.shadowMap.autoUpdate,shadowDirty=renderer.shadowMap.needsUpdate;
  const beforeC=renderer.info.render.calls,beforeT=renderer.info.render.triangles,started=performance.now();
  try{renderer.shadowMap.enabled=false;renderer.autoClear=true;renderer.autoClearColor=false;renderer.autoClearDepth=true;renderer.autoClearStencil=false;renderer.setRenderTarget(target);renderer.render(scene,camera);}
  finally{renderer.setRenderTarget(oldTarget,oldFace,oldLevel);renderer.shadowMap.enabled=shadow;renderer.shadowMap.autoUpdate=shadowAuto;renderer.shadowMap.needsUpdate=shadowDirty;renderer.autoClear=auto;renderer.autoClearColor=ac;renderer.autoClearDepth=ad;renderer.autoClearStencil=as;}
  stats.lastCalls=renderer.info.render.calls-beforeC;stats.lastTriangles=renderer.info.render.triangles-beforeT;stats.lastSubmitWallMs=performance.now()-started;stats.maxSubmitWallMs=Math.max(stats.maxSubmitWallMs??0,stats.lastSubmitWallMs);stats.updates++;
 }
 function update(sun){
  if(stats.error)return;
  U.uFarCanopyValid.value=0;
  try{
   if(!sun||!(sun.intensity>0)){stats.skips++;return;}
   sun.getWorldPosition(sunDir).sub(sun.target.getWorldPosition(tmp)).normalize();
   if(sunDir.y<.12){stats.skips++;return;}
   const obj=world.getObjectByName('Mikage folded ravine sides');if(!obj?.visible||!obj.material?.userData?.mikageDownloadedGround)return;
   if(!terrain)rebuild(obj);else if(terrain!==obj)throw Error('Unexpected replacement of native far terrain');
   const version=terrain.geometry.attributes.position.version;
   // High sun: use the exact paired native L3 donor for depth only. Both
   // source variants share the fitted original envelope and actual matrices.
   // Native low sun fallback uses the original mixed L2/L3 source geometry.
   const useLOD=qaLODOverride??(lastLOD===true?sunDir.y>=.42:sunDir.y>=.5);
   if(version!==lastVersion||sunDir.dot(lastSun)<.99992||useLOD!==lastLOD){
    let tri=0;
    for(const {src,proxy,peer,dm,lm} of banks){
     proxy.geometry=useLOD?peer.geometry:src.geometry;proxy.material=useLOD?lm:dm;src.updateWorldMatrix(true,false);proxy.count=src.count;proxy.visible=src.visible&&src.count>0;proxy.matrix.copy(src.matrixWorld);proxy.matrixWorldNeedsUpdate=true;if(proxy.visible)tri+=(proxy.geometry.index?.count??proxy.geometry.attributes.position.count)/3*proxy.count;}
    stats.depthLOD3=useLOD;stats.exactSourceCastTriangles=tri;lastLOD=useLOD;fit();render();U.uFarCanopyDepth.value=target.depthTexture;lastVersion=version;lastSun.copy(sunDir);
   }else stats.reuses++;
   U.uFarCanopyValid.value=qaOverride===false?0:1;
  }catch(e){stats.error=String(e?.message??e);U.uFarCanopyValid.value=0;U.uFarCanopyDepth.value=null;console.warn('Native source far canopy shadow unavailable',stats.error);}
 }
 return {update,snapshot:()=>({...stats,valid:U.uFarCanopyValid.value,sourceDirection:U.uFarCanopyDirection.value.toArray(),params:U.uFarCanopyParams.value.toArray()}),qaDepthLOD(v,sun){if(new URLSearchParams(location.search).get('qa')!=='1')throw Error('QA only');qaLODOverride=v===null?null:!!v;update(sun);return stats.depthLOD3;},qaVisible(v){if(new URLSearchParams(location.search).get('qa')!=='1')throw Error('QA only');qaOverride=v===null?null:!!v;U.uFarCanopyValid.value=v===false?0:target&&lastVersion>=0?1:0;}};
}
