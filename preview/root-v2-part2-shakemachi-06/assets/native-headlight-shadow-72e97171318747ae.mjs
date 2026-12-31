// TŌGE 2004: bounded zero-emission paired Levin headlamp shadow projection.
// One existing scene sampler slot is borrowed only when native sun casting is disabled.
// The two actual beam cookies, light intensities, meshes, textures and all user settings remain original.
const RANGE=40.125,ANGLE=.74,LAYER=28,MAP=512,MAX_TRIS=180000,MAX_DRAWS=72,CAP=512,CACHE=96;
const MID_HALF=.520148633073716;
export function installHeadlightShadowLighting(chunks){
 const token='#undef SPOT_LIGHT_MAP_INDEX',old=chunks?.lights_fragment_begin;
 if(typeof old!=='string'||old.split(token).length!==2||old.includes('levinPairedOcclusion'))throw Error('Native spot shader anchor changed');
 const insert=`
#if defined( USE_SHADOWMAP ) && ( NUM_SPOT_LIGHT_SHADOWS == 3 ) && ( NUM_DIR_LIGHT_SHADOWS == 0 )
 // levinPairedOcclusion: the zero-power, non-cookie first shadow slot is our bounded map.
 if(abs(spotLights[0].distance-40.125)<.0001){
  #if ( UNROLLED_LOOP_INDEX == 0 )
   directLight.visible=false;
  #elif ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
   vec3 beamDelta=spotLight.position-spotLights[0].position;
   if(directLight.visible&&receiveShadow&&(spotLight.distance==102.||spotLight.distance==148.)&&abs(length(beamDelta)-.520148633)<.01&&dot(spotLight.direction,spotLights[0].direction)>.9995){
    float beamDepth=dot(geometryPosition-spotLights[0].position,-spotLights[0].direction);
    float beamFade=smoothstep(3.,8.,beamDepth)*(1.-smoothstep(32.,40.125,beamDepth));
    if(beamFade>0.){
     vec3 beamRight=normalize(cross(mat3(viewMatrix)*vec3(0.,1.,0.),spotLights[0].direction));
     vec4 beamCoord=vSpotLightCoord[0];
     // One midpoint depth map; approximate the two 1.04m-separated rays at a
     // mid-depth blocker. Near/far fade and softened strength avoid hard ghosts.
     beamCoord.x+=dot(beamDelta,beamRight)*beamCoord.w/(2.*tan(.74)*max(1.,beamDepth));
     SpotLightShadow beamShadow=spotLightShadows[0];
     float beamVisibility=getShadow(spotShadowMap[0],beamShadow.shadowMapSize,beamShadow.shadowIntensity,beamShadow.shadowBias,beamShadow.shadowRadius,beamCoord);
     directLight.color*=mix(1.,beamVisibility,beamFade);
    }
   }
  #endif
 }
#endif
`;
 chunks.lights_fragment_begin=old.replace(token,insert+'\n'+token);
 return true;
}
const solid=m=>!!m&&!m.transparent&&(m.opacity??1)>=.99&&!m.displacementMap&&!m.wireframe;
const forms=o=>o.isInstancedMesh&&((o.userData.harunaStaticViewCull===true&&/^(?:sugi|pine|maple) \d+ L[01] /.test(o.name))||/^Haruna GSI woodland \/ /.test(o.name)||/^Haruna (?:cedar (?:trunk|crown) \d+ tier [01]|connected broadleaf (?:woody scaffold|twig crown) \d+ tier [01])$/.test(o.name));
const terrain=o=>!o.isInstancedMesh&&o.receiveShadow&&((o.parent?.userData.togeRoadCell===true&&!!o.geometry?.attributes?.localGround)||/^Shakemachi survey DSM \/ native coarse bank /.test(o.name)||/^Toge \/ exact streamed terrain 384m /.test(o.parent?.name??''));
const tri=o=>Math.max(0,Math.floor(Math.min(o.geometry.index?.count??o.geometry.attributes.position.count,o.geometry.drawRange?.count??Infinity)/3));
const draws=o=>Array.isArray(o.material)?o.geometry.groups.filter(g=>o.material[g.materialIndex]?.visible!==false).length:1;
const has=(o,p)=>{for(;o;o=o.parent)if(o===p)return true;return false};
export function createHeadlightShadowScope(T,{scene,rig,bounds,qa=()=>{}}){
 if(!scene?.isScene||rig?.parent!==scene||typeof bounds!=='function'||!T.Spot||!T.Vec||!T.Matrix||!T.Instanced||!T.Group||!T.Sphere)throw Error('Native paired beam scope prerequisites');
 const proxy=new T.Spot(0xffffff,0,RANGE,ANGLE,0,2);proxy.name='Levin paired headlamp shadow / zero emission';proxy.visible=false;proxy.castShadow=false;proxy.userData.levinDepthOnly=true;proxy.shadow.autoUpdate=false;proxy.shadow.mapSize.set(MAP,MAP);proxy.shadow.radius=1.75;proxy.shadow.bias=-.000035;proxy.shadow.normalBias=.018;proxy.shadow.intensity=.85;proxy.shadow.camera.near=.25;proxy.shadow.camera.far=RANGE;proxy.shadow.camera.layers.set(LAYER);proxy.shadow.camera.updateProjectionMatrix();rig.add(proxy,proxy.target);
 const group=new T.Group();group.name='Levin local shadow-only instances';group.visible=false;scene.add(group);
 const loc=new T.Matrix(),inv=new T.Matrix(),v=new T.Vec(),sphere=new T.Sphere(),boundCache=new WeakMap(),cache=new Map();
 let epoch=0,lastStamp=null,canvas=null;const invalidate=()=>{lastStamp=null};
 function purge(force=false){
  for(const [o,r] of cache)if(force||!has(o,scene)||o.geometry!==r.node.geometry||o.material!==r.node.material){r.node.removeFromParent();r.node.dispose();cache.delete(o)}
 }
 function getBounds(o){
  const a=o.instanceMatrix;let r=boundCache.get(o);
  if(!r||r.m!==a||r.version!==a.version||r.n!==o.count||!r.world.equals(o.matrixWorld)||r.g!==o.geometry||r.p!==o.geometry.attributes.position||r.pv!==(o.geometry.attributes.position.version??o.geometry.attributes.position.data?.version)){
   r={m:a,version:a.version,n:o.count,world:o.matrixWorld.clone(),g:o.geometry,p:o.geometry.attributes.position,pv:o.geometry.attributes.position.version??o.geometry.attributes.position.data?.version,b:bounds(o)};boundCache.set(o,r);
  }return r.b;
 }
 function getProxy(o,ids){
  let r=cache.get(o),cap=Math.min(CAP,o.instanceMatrix.count);const c=o.instanceColor;
  if(r&&(r.cap!==cap||r.c!==c||r.node.geometry!==o.geometry||r.node.material!==o.material)){r.node.removeFromParent();r.node.dispose();cache.delete(o);r=null}
  if(!r){
   while(cache.size>=CACHE){const oldest=[...cache].filter(([,q])=>q.used!==epoch).sort((a,b)=>a[1].used-b[1].used)[0];if(!oldest)throw Error('Paired beam cache capacity');oldest[1].node.removeFromParent();oldest[1].node.dispose();cache.delete(oldest[0])}
   const n=new T.Instanced(o.geometry,o.material,cap);n.name='Levin near caster / '+o.name;n.layers.set(LAYER);n.matrixAutoUpdate=false;n.frustumCulled=false;n.castShadow=true;n.receiveShadow=false;n.visible=false;n.count=0;
   n.customDepthMaterial=o.customDepthMaterial;n.customDistanceMaterial=o.customDistanceMaterial;n.instanceMatrix.setUsage(T.Dynamic);
   if(c){n.instanceColor=new c.constructor(new c.array.constructor(cap*3),3,c.normalized,c.meshPerAttribute).setUsage(T.Dynamic)}
   r={node:n,cap,c,ids:[],m:null,version:-1,colorVersion:-1,used:0};cache.set(o,r);group.add(n)
  }
  if(r.m!==o.instanceMatrix||r.version!==o.instanceMatrix.version||r.colorVersion!==(c?.version??-1)||r.ids.length!==ids.length||ids.some((v,i)=>v!==r.ids[i])){
   const src=o.instanceMatrix.array,dst=r.node.instanceMatrix.array;
   for(let j=0;j<ids.length;j++){const k=ids[j];for(let i=0;i<16;i++)dst[16*j+i]=src[16*k+i];if(c)for(let i=0;i<3;i++)r.node.instanceColor.array[3*j+i]=c.array[3*k+i]}
   r.node.instanceMatrix.clearUpdateRanges();r.node.instanceMatrix.addUpdateRange(0,ids.length*16);r.node.instanceMatrix.needsUpdate=true;if(c){r.node.instanceColor.clearUpdateRanges();r.node.instanceColor.addUpdateRange(0,ids.length*3);r.node.instanceColor.needsUpdate=true}
   r.ids=ids;r.m=o.instanceMatrix;r.version=o.instanceMatrix.version;r.colorVersion=c?.version??-1;
  }
  r.used=epoch;r.node.count=ids.length;r.node.matrix.copy(loc.multiplyMatrices(inv,o.matrixWorld));r.node.matrixWorldNeedsUpdate=true;r.node.visible=true;return r.node;
 }
 function stamp(plans,gpuEpoch){
  const a=[gpuEpoch,...proxy.shadow.matrix.elements];
  for(const {o,ids} of plans){
   if(o.customDepthMaterial||o.customDistanceMaterial||o.morphTexture||o.morphTargetInfluences?.some(v=>v!==0))return null;
   const g=o.geometry,m=Array.isArray(o.material)?o.material:[o.material];
   a.push(o.id,g.id,g.index?.id??null,g.index?.version??-1,g.drawRange.start,g.drawRange.count,...o.matrixWorld.elements);
   for(const [k,v] of Object.entries(g.attributes))a.push(k,v.id??v.data?.id??v.uuid??null,v.version??v.data?.version??0,v.count);
   for(const q of g.groups)a.push(q.start,q.count,q.materialIndex);
   if(ids)a.push(o.instanceMatrix.id??o.instanceMatrix.uuid,o.instanceMatrix.version,ids.length,...ids);
   for(const v of m){
    if(v.clipShadows||v.displacementMap)return null;
    a.push(v.id,v.version,v.visible,v.alphaTest,v.alphaToCoverage,v.side,v.shadowSide);
    for(const t of [v.map,v.alphaMap])if(t){if((v.alphaTest>0||v.alphaToCoverage||v.alphaHash)&&(t.isVideoTexture||t.isCanvasTexture))return null;a.push(t.id,t.version,t.rotation,...t.offset.toArray(),...t.repeat.toArray(),...t.center.toArray(),...t.matrix.elements)}else a.push(null);
   }
  }return a;
 }
 function scope({renderer,camera,quality,sun,lights,excluded=[],outside=false,elevation,allowReuse=false,gpuEpoch=0},draw){
  const dom=renderer?.domElement??null;if(dom!==canvas){canvas?.removeEventListener?.('webglcontextrestored',invalidate);canvas=dom;canvas?.addEventListener?.('webglcontextrestored',invalidate);invalidate()}
  const sm=renderer?.shadowMap,f=Number.isFinite(elevation)?Math.max(0,Math.min(1,(.65-elevation)/1.15)):1,strength=.85*f*f*(3-2*f);
  if(outside||!camera?.isPerspectiveCamera||!(strength>0)||quality<.85||!sm?.enabled||sm.type!==1||renderer.state?.buffers?.depth?.getReversed?.()===true||sun?.castShadow||!Array.isArray(lights)||lights.length!==2||lights.some(o=>!o?.isSpotLight||o.parent!==rig||!o.map||!(o.intensity>0)||o.castShadow||(o.distance!==102&&o.distance!==148))||Math.abs(lights[0].position.distanceTo(lights[1].position)-MID_HALF*2)>.01){qa({active:false,reason:'lamp/day/quality guard'});return draw()}
  purge();proxy.shadow.intensity=strength;proxy.position.copy(lights[0].position).add(lights[1].position).multiplyScalar(.5);proxy.target.position.copy(lights[0].target.position).add(lights[1].target.position).multiplyScalar(.5);proxy.updateWorldMatrix(true,false);proxy.target.updateWorldMatrix(true,false);proxy.shadow.updateMatrices(proxy);
  const fr=proxy.shadow.getFrustum(),plans=[],seen=new Set(),off=excluded.filter(Boolean);let total=0,calls=0,inst=0,fixtureShadows=0,otherShadows=0,spotMaps=0,refuse='';
  function offer(o){
   const m=Array.isArray(o.material)?o.material:[o.material];if(!m.every(solid)||o.morphTexture||o.isBatchedMesh||o.isSkinnedMesh||Object.hasOwn(o,'onBeforeShadow')||Object.hasOwn(o,'onAfterShadow'))return;
   if(!o.geometry?.attributes?.position||o.layers.mask&(1<<LAYER)){refuse='unexpected depth source';return}
   o.updateWorldMatrix(true,false);const cost=tri(o),dc=draws(o);if(!(cost>0&&dc>0))return;
   if(o.isInstancedMesh){
    if(!o.count)return;if(o.instanceMatrix.itemSize!==16||o.instanceColor&&o.instanceColor.itemSize!==3){refuse='unsupported instance attributes';return}
    const b=getBounds(o),ids=[];for(let i=0;i<o.count;i++){const p=i*4;v.set(b[p],b[p+1],b[p+2]);const radius=b[p+3];if(!Number.isFinite(v.x+v.y+v.z+radius)||radius<0){refuse='invalid native instance bound';return}sphere.set(v,radius);if(fr.intersectsSphere(sphere))ids.push(i)}
    if(!ids.length)return;if(ids.length>CAP){refuse='local caster instance capacity';return}
    total+=cost*ids.length;calls+=dc;inst+=ids.length;plans.push({o,ids})
   }else{
    const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);if(!fr.intersectsSphere(sphere))return;
    total+=cost;calls+=dc;plans.push({o})
   }
   if(total>MAX_TRIS||calls>MAX_DRAWS||plans.length>CACHE)refuse='local shadow draw budget';
  }
  function walk(o,skipGeometry=false){if(refuse||!o.visible||o===group)return;skipGeometry=skipGeometry||o===rig||off.includes(o);if(o.isLight&&o.layers.test(camera.layers)){if(o.isSpotLight&&o.map)spotMaps++;if(o.castShadow){if(o.isSpotLight&&!o.map&&o.name==='Mikage road fixture')fixtureShadows++;else otherShadows++}}if(!skipGeometry&&o.isMesh&&o.layers.isEnabled(0)&&(o.castShadow||forms(o)||terrain(o))&&!seen.has(o)){seen.add(o);offer(o)}for(const c of o.children)walk(c,skipGeometry)}
  try{walk(scene)}catch(err){qa({active:false,reason:'native caster preparation rejected'});return draw()}
  if(!refuse&&(fixtureShadows!==2||otherShadows!==0||spotMaps<2||spotMaps>3))refuse='native scene sampler reserve changed';
  if(refuse||!plans.length){qa({active:false,reason:refuse||'no nearby casters',triangles:total,draws:calls,instances:inst});return draw()}
  const candidateStamp=allowReuse?stamp(plans,gpuEpoch):null,refresh=!candidateStamp||!lastStamp||candidateStamp.length!==lastStamp.length||candidateStamp.some((v,i)=>!Object.is(v,lastStamp[i]))||proxy.shadow.map?.width!==MAP||proxy.shadow.map?.height!==MAP;
  const oldNeeds=sm.needsUpdate,changed=[],pushed=[];scene.updateWorldMatrix(true,false);inv.copy(scene.matrixWorld).invert();epoch++;let ok=false;
  const restore=()=>{for(const [o,m,c] of changed){o.layers.mask=m;o.castShadow=c}for(const o of pushed)o.visible=false;proxy.visible=false;proxy.castShadow=false;proxy.shadow.needsUpdate=false;group.visible=false;if(!ok){sm.needsUpdate=oldNeeds;lastStamp=null}};
  try{
   for(const p of plans)if(p.ids)pushed.push(getProxy(p.o,p.ids));else{changed.push([p.o,p.o.layers.mask,p.o.castShadow]);p.o.layers.enable(LAYER);p.o.castShadow=true}
  }catch(err){restore();qa({active:false,reason:'native caster allocation rejected'});return draw()}
  try{
   group.visible=true;proxy.visible=true;proxy.castShadow=true;proxy.shadow.needsUpdate=refresh;if(refresh)sm.needsUpdate=true;
   const result=draw();ok=true;lastStamp=!proxy.shadow.needsUpdate&&proxy.shadow.map?.width===MAP&&proxy.shadow.map?.height===MAP?candidateStamp:null;qa({active:true,zeroIntensity:proxy.intensity,strength,reused:!refresh,sceneSamplerReserve:2+fixtureShadows+1+spotMaps,shadowMap:[proxy.shadow.map?.width,proxy.shadow.map?.height],nativeShadowConsumed:!proxy.shadow.needsUpdate,triangles:total,draws:calls,instances:inst,static:changed.length,casterMeshes:pushed.length,range:RANGE,capacity:{triangles:MAX_TRIS,draws:MAX_DRAWS},samplersAdded:0});return result;
  }finally{restore()}
 }
 return {scope,proxy,group,dispose(){canvas?.removeEventListener?.('webglcontextrestored',invalidate);purge(true);proxy.removeFromParent();proxy.target.removeFromParent();proxy.shadow.dispose();group.removeFromParent()}};
}
