import {verifyMultiBatterShadow} from "./multi-batter-runtime-public-af540ecc144e8fcd.mjs";
import {verifyPublicForestShadow} from "./ecology/public-forest-structural-guard-c9816b0adce3ab87.mjs";
// Decoupled native water shader: exact source b66fc1d0cb0efc850392d9497a8604d5dcdd6008
// (Haruna lake, pinned active 33b33214). Geometry is exclusively the verified
// precomputed critical role mesh, not createLake/conditionGround.
export const LAKE_WATER_NAME='榛名湖 · mapped open water / nominal stage';
export const LAKE_BANK_NAME='榛名湖 · wetted shoreline contact';
const WATER_SHA='b89223075de6d5f1b3cb0b74611448565f424718f987bb6a32f3eb846ffdddb8',BANK_SHA='7d8f008f8b97aa07db1c88699d2e8aa027df6650a2dbc157a6081b8b128c1163';
export function createResidentLakeWater(T){
 const wet=new T.Material({color:0x416a71,metalness:.16,roughness:.29}),bank=new T.Material({color:0x514d40,metalness:.02,roughness:.86,side:2});
  const time={value:0};
  wet.onBeforeCompile=s=>{
   s.uniforms.uHarunaWindTime=time;
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vHarunaXZ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHarunaXZ=position.xz;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vHarunaXZ;\nuniform float uHarunaWindTime;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec2 pLake=vHarunaXZ; float wTime=uHarunaWindTime;
     float fadeSmall=1.0-smoothstep(60.0,330.0,length(vViewPosition));
     float fadeBroad=1.0-smoothstep(160.0,1150.0,length(vViewPosition));
     float swell=cos(dot(pLake,vec2(.33,.21))+sin(pLake.y*.029)-wTime*.85);
     float capillary=cos(dot(pLake,vec2(1.51,-.72))+wTime*1.6+.5*swell);
     vec2 tilt=.045*fadeBroad*swell*vec2(.84,.55)+.022*fadeSmall*capillary*vec2(.90,-.43);
     normal=normalize(normal+mat3(viewMatrix)*vec3(tilt.x,0.0,tilt.y));`);
  };
  wet.customProgramCacheKey=()=> 'haruna-lake-metric-wind-v1';

 const render=()=>{time.value=(performance.now()*.001)%65536};let bound=null,disposed=false;
 return Object.freeze({wet,bank,bind(node){
  if(disposed||!node?.isMesh||node.name!==LAKE_WATER_NAME||node.material!==wet||node.geometry?.index?.count!==212*3||!node.receiveShadow||node.castShadow||bound&&bound!==node)throw Error('Native resident water source identity mismatch');
  if(Object.hasOwn(node,'onBeforeRender')&&node.onBeforeRender!==render)throw Error('Unexpected existing water render callback');
  node.onBeforeRender=render;bound=node;return node;
 },assertBound(){if(!bound||bound.material!==wet||bound.onBeforeRender!==render)throw Error('Lost native lake wind binding');return bound},get windTime(){return time.value},
 dispose(){if(disposed)return;disposed=true;if(bound?.onBeforeRender===render)delete bound.onBeforeRender;wet.dispose();bank.dispose();bound=null}});
}
const bodyContains=(root,node)=>{for(let p=node;p;p=p.parent)if(p===root)return true;return false};
export const NATIVE_CAR_SHADOW_SOURCE=/Shakemachi 33\/126\/28|Shakemachi survey DSM|Shoulder \/ terrain seams|Modelled lane markings|Route 33 \/ modelled metric earth shoulders|GSI.*(?:ground|terrain)|GSI.*surface/i;
const forMaterials=(node,fn)=>{for(const m of Array.isArray(node.material)?node.material:[node.material])if(m)fn(m)};
// Existing root car solar helper has a source-name receiver filter. Streaming
// may give a tile another name, so resolve by source records, never blindly
// enable this hook on every material. Shared source materials remain shared.
export function bindResidentCarShadow(T,{scene,registry,roads,critical=[],sourceCatalog=null}){
 if(typeof T.regionalCarShadow!=='function')throw Error('Actual root native regional car-shadow callback missing');
 const keys=new Set(),materials=new Set(),add=m=>{if(m?.isMeshStandardMaterial)materials.add(m)};
 for(const q of sourceCatalog?.results??[])if(NATIVE_CAR_SHADOW_SOURCE.test(q.name))for(const id of q.materials)keys.add(id);
 if(!registry?.materials||registry.materials.length!==3||!Array.isArray(roads?.connectorMaterials)||roads.connectorMaterials.length!==2)throw Error('Incomplete native shared road/ground refs');
 for(const m of [...registry.materials,...roads.connectorMaterials])add(m);
 scene.traverse(o=>{if(o.isMesh&&NATIVE_CAR_SHADOW_SOURCE.test(o.name))forMaterials(o,add)});
 for(const group of critical)for(const r of group.records??[])if(NATIVE_CAR_SHADOW_SOURCE.test(r.node?.name??r.sourceName??''))forMaterials(r.node,add);
 // Pin the exact set of materials that were eligible in the original
 // source. A critical recipe material may be shared across noneligible meshes.
 for(const m of materials)T.regionalCarShadow(m);
 return Object.freeze({materials,sourceMaterialIDs:keys,register(node,sourceName=node.name){
  if(!node?.isMesh||typeof sourceName!=='string')throw Error('Invalid native late receiver');
  if(NATIVE_CAR_SHADOW_SOURCE.test(sourceName))forMaterials(node,m=>{if(m?.isMeshStandardMaterial){T.regionalCarShadow(m);materials.add(m)}});
 }});
}
// Installation is the same point/order as makeScene: after actual original
// material/chart binding and source scene art; before native warm and mount.
// A private renderer/clock is never created; T.makeRegionalDay is the actual
// root callback which uses the common journey's worldMinute, HDRI/radiometry.
export async function installResidentNativeDaylight({T,scene,rootScene,sun,hemi,roads,registry,critical,sourceCatalog,water,ecology,residences,serviceFrontage,lakeLot,house,models,buildDaylight,preparedHDRI,carShadow=true}){
 if(!scene?.isScene||!rootScene?.isScene||scene===rootScene||scene.parent||sun?.parent!==scene||sun.target?.parent!==scene||hemi?.parent!==scene||!T?.Group||!T?.Instanced||!T?.Matrix||typeof T.makeRegionalDay!=='function'||typeof T.regionalShadowFade!=='function'||typeof T.prepareRegionalHDRI!=='function'||typeof buildDaylight!=='function')throw Error('Incomplete native resident daylight context');
 if(roads?.scene!==scene||!registry?.materials||registry.materials.length!==3||typeof registry.registerReceiver!=='function')throw Error('Native resident material registry missing');
 if(!ecology?.group?.isGroup||!bodyContains(scene,ecology.group)||!Array.isArray(ecology.layout)||ecology.layout.length!==114809||!Array.isArray(ecology.shadowLayout)||ecology.shadowLayout.length!==118995||typeof ecology.shadowForms!=='function'||typeof ecology.update!=='function'||typeof ecology.dispose!=='function')throw Error('Exact captured native ecology/solar layout missing');
 if(ecology.lakeBatterToken)verifyMultiBatterShadow(ecology.lakeBatterToken,ecology.layout,ecology.shadowLayout,ecology.publicForestToken);else verifyPublicForestShadow(ecology.publicForestToken,ecology.layout,ecology.shadowLayout);
 if(!residences?.group||!bodyContains(scene,residences.group)||typeof residences.update!=='function'||typeof residences.snapshot!=='function'||residences.snapshot().length!==2)throw Error('Native residential LOD runtime missing');
 if(!serviceFrontage?.installed||typeof serviceFrontage.update!=='function'||typeof serviceFrontage.setNight!=='function'||typeof serviceFrontage.snapshot!=='function'||serviceFrontage.snapshot().poles!==4)throw Error('Exact native service frontage runtime missing');
 if(!lakeLot?.summary||lakeLot.summary.road!=='r28north'||lakeLot.summary.stationM!==252||typeof lakeLot.update!=='function'||typeof lakeLot.blocked!=='function'||lakeLot.summary.objects?.length!==3)throw Error('Native concession LOD runtime missing');
 if(!house||![house.x,house.y,house.z,house.yaw,house.lo,house.s].every(Number.isFinite)||!Array.isArray(models)||models.length!==3||models.some(m=>!bodyContains(scene,m)))throw Error('Exact native frontage LOD runtime missing');
 const w=critical?.find(r=>r.role==='lake-support-water')?.records??[],find=(name,sha,faces)=>{const a=w.filter(r=>r.node?.name===name);if(a.length!==1||a[0].faces!==faces||a[0].sha256!==sha||a[0].shaChecked!==true||!bodyContains(scene,a[0].node))throw Error('Missing exact native lake role '+name);return a[0].node};
 const wet=find(LAKE_WATER_NAME,WATER_SHA,212),bank=find(LAKE_BANK_NAME,BANK_SHA,6656);
 if(!water||wet.material!==water.wet||bank.material!==water.bank)throw Error('Native lake material recipes not shared');
 if(carShadow&&typeof T.regionalCarShadow!=='function')throw Error('Actual native root car-shadow callback absent');
 if(scene.getObjectByName('Haruna / continuous August sky')||scene.getObjectByName('Haruna native shadow-only forest'))throw Error('Duplicate regional daylight install');
 // Genuine optional HDRI failure is returned by actual prepareRegionalHDRI;
 // do not substitute a fabricated texture/clock. Begin networking earlier by
 // caller-supplied T.prepareRegionalHDRI() promise where desired.
 const hdr=await (preparedHDRI??T.prepareRegionalHDRI());
 if(typeof hdr?.ready!=='boolean'||hdr.ready&&!hdr.texture?.isTexture)throw Error('Invalid native HDRI preparation result');
 // All actual initial receiving materials were finalized by the original
 // constructors. This must occur before warming their current shader keys.
 const beforeRoot=rootScene.children.slice(),originalChildren=scene.children.slice(),beforeEnv=rootScene.environment,beforeFog=rootScene.fog,previousSceneEnv=scene.environment,originalSun=sun.position.clone(),originalHemi=hemi.intensity;
 const waterNode=water.bind(wet);
 let daylight=null,car=null,disposed=false;
 try{
  daylight=buildDaylight(T,scene,sun,hemi,ecology,hdr);
  if(!daylight||typeof daylight.update!=='function'||typeof daylight.restore!=='function'||typeof daylight.select!=='function'||typeof daylight.stats!=='function'||typeof daylight.dispose!=='function')throw Error('Original regional daylight controller not returned');
  const dome=scene.getObjectByName('Haruna / continuous August sky'),shadow=scene.getObjectByName('Haruna native shadow-only forest');
  if(dome?.parent!==scene||!dome.isMesh||shadow?.parent!==scene||sun.shadow.camera.layers.mask!==2**29||!sun.userData.harunaRegionSolar||scene.environment===previousSceneEnv||!scene.environment?.isTexture)throw Error('Missing original regional solar setup');
  if(carShadow)car=bindResidentCarShadow(T,{scene,registry,roads,critical,sourceCatalog});
  // Parent scenes/geometry are not moved by this adapter. Actual mount owns
  // transform and shared light. Reuse static world matrix pinning semantics
  // after all initial scene art; newly streamed objects keep their own state.
  scene.updateMatrixWorld(true);scene.matrixAutoUpdate=false;
  const pin=o=>{if(!o.isSkinnedMesh&&!o.isBone&&!o.isLight)o.matrixAutoUpdate=false};
  ecology.group.traverse(pin);residences.group.traverse(pin);for(const node of scene.children)if(node.isMesh&&!node.isSkinnedMesh)pin(node);
  if(rootScene.children.length!==beforeRoot.length||beforeRoot.some((n,i)=>rootScene.children[i]!==n)||rootScene.environment!==beforeEnv||rootScene.fog!==beforeFog||originalChildren.some(n=>n.parent!==scene))throw Error('Native daylight changed root/source ownership');
  const loaded={scene,sun,hemi,ecology,residences,serviceFrontage,lakeLot,house,models,daylight};
  const result=Object.freeze({loaded,water,carReceivers:car,
   registerLateReceivers(group,{sourceName=node=>node.name}={}){if(disposed||!group?.traverse)throw Error('Native receiver runtime disposed');group.traverse(o=>{if(!o.isMesh)return;if(o.receiveShadow)forMaterials(o,T.regionalShadowFade);car?.register(o,sourceName(o))})},
   diagnostics(){const s=daylight.stats();return {nativeSolar:true,shadowSourceRows:ecology.shadowLayout.length,shadowActiveRows:ecology.shadowActiveLayout?.length??ecology.shadowLayout.length,layoutRows:ecology.layout.length,publicForest:ecology.publicForestToken?.proof??null,hdri:s.hdri,night:s.night,waterNative:water.assertBound()===waterNode,carMaterialCount:car?.materials.size??0,oneRoot:rootScene.children.every((n,i)=>n===beforeRoot[i])||scene.parent===rootScene,settingsChanged:false}},
   dispose(){if(disposed)return;disposed=true;daylight.dispose();shadow.removeFromParent();water.dispose()}
  });return result;
 }catch(e){if(daylight){try{daylight.dispose()}catch{}scene.getObjectByName('Haruna native shadow-only forest')?.removeFromParent()}else hdr.texture?.dispose?.();water.dispose();throw e}
}

