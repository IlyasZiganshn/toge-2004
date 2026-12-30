// E6dd / 97cad, current unified root native renderer. Source-budget guard for
// the actual verified resident material catalog, NOT a graphics-settings knob.
// GLSL branches, zero light intensity, and a zero geographic mask cannot
// remove active sampler uniforms. Count distinct binding slots (array sizes),
// not image sources or texture-fetch operations. No per-frame GPU readback.
//
// Bounded current root light configuration: exactly one visible root sun
// shadow, two original Mikage fixture shadow maps, two player headlamp
// cookies and at most one traffic cookie (four source cars, only one group
// visible at a time), env/PMREM + DFG LUT. Verified e6dd native shader arrays
// spotLightMap[0].size=1 or 3; native max scene reserve=8.
export const NATIVE_SCENE_SAMPLERS=Object.freeze({pmrem:1,dfgLUT:1,directionalShadow:1,fixtureSpotShadows:2,headlampCookies:2,oneTrafficCookie:1});
const SCENE=Object.values(NATIVE_SCENE_SAMPLERS).reduce((a,b)=>a+b,0);
const MAPS=['map','normalMap','roughnessMap','metalnessMap','aoMap','alphaMap','emissiveMap','bumpMap','lightMap','specularMap','clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','iridescenceMap','iridescenceThicknessMap','sheenColorMap','sheenRoughnessMap','specularColorMap','specularIntensityMap','anisotropyMap','transmissionMap','thicknessMap','diffuseRoughnessMap'];
const V='|native-verge-weather-v1',F='|haruna-local-forest-material-v1',G='|haruna-gsi-woodland-physical-v1',C='|native-r33-crown-floor-pigment-v1',S='|region-native-car-directional-depth-v1',E='|Haruna directional shadow edge v1';
const K='|native-sampler-compat-v1',CHART='|resident-native-chart-identity-v1-',VF='vVergeWorld=(modelMatrix*vec4(position,1.)).xyz;',VT='vVergeWorld=position;';
const checked=new WeakSet();
function exactlyOnce(s,t){return s.split(t).length===2}
function queryCapabilities(renderer){
 const gl=renderer?.getContext?.();if(!gl||typeof gl.getParameter!=='function')throw Error('Actual native WebGL context required for material budget');
 const get=(name,min)=>{const v=Number(gl.getParameter(gl[name]));return Number.isFinite(v)&&v>=min?Math.floor(v):min};
 const fragment=get('MAX_TEXTURE_IMAGE_UNITS',16),vertex=get('MAX_VERTEX_TEXTURE_IMAGE_UNITS',16),combined=get('MAX_COMBINED_TEXTURE_IMAGE_UNITS',32);
 // Resident terrain/roads are non-skinned, individual static meshes;
 // this is fragment/combined conservative budget, no vertex sampler used.
 return Object.freeze({fragment,vertex,combined,limit:Math.min(fragment,combined),source:'native WebGL2 MAX_*_TEXTURE_IMAGE_UNITS'});
}
export function residentSamplerBudget(m){
 if(!m?.isMeshStandardMaterial||typeof m.customProgramCacheKey!=='function')throw Error('Unknown resident material type');
 const key=m.customProgramCacheKey(),maps=MAPS.filter(k=>!!m[k]);
 if(m.displacementMap||m.transmission>0||m.isMeshPhysicalMaterial)throw Error('Unexpected resident stock material texture family');
 const flags={verge:key.includes(V)?2:0,forest:key.includes(F)?5:0,habitat:key.includes(G)?4:0,crown:key.includes(C)?1:0,car:key.includes(S)?1:0,road:key.includes('shaka06-metric-asphalt-v1')?3:0};
 if(flags.forest&&flags.habitat||flags.road&&(maps.length||flags.forest||flags.habitat||flags.verge||flags.crown))throw Error('Unexpected combined material family '+key);
 for(const [marker,n] of [[V,flags.verge],[F,flags.forest],[G,flags.habitat],[C,flags.crown],[S,flags.car]])if(n&&!exactlyOnce(key,marker))throw Error('Duplicate shader budget marker '+key);
 if(!!m.userData?.regionCarSun!==!!flags.car||!key.includes(E))throw Error('Native shadow receiver material not fully verified '+key);
 return Object.freeze({maps:maps.length,...flags,scene:SCENE,total:maps.length+SCENE+Object.values(flags).reduce((a,b)=>a+b,0),key});
}
function ensureStock(m,snap){
 if(!snap||typeof snap.compile!=='function'||typeof snap.key!=='string'||snap.key.includes(E)||snap.key.includes(S)||snap.key.includes(F)||snap.key.includes(G)||snap.key.includes(C))throw Error('Original pre-art native terrain callback missing');
 for(const [k,t]of snap.maps)if(m[k]!==t)throw Error('Original stock PBR texture identity changed: '+k);
}
function rebindStock(T,m,snap,prior){
 ensureStock(m,snap);
 // Existing full catalog and native chart proofs ran BEFORE this substitution.
 // Re-use the exact source stock callback; recreate ONLY the old native
 // directional fade / car-depth wrappers and metric regional chart assignment.
 const hadCar=prior.car===1;
 m.onBeforeCompile=snap.compile;m.customProgramCacheKey=()=>snap.key;
 delete m.userData._harunaShadowEdge;delete m.userData.regionCarSun;
 T.regionalShadowFade(m);
 if(hadCar)T.regionalCarShadow(m);
 if(snap.key.includes(V)){
  if(!prior.key.includes(CHART)||!exactlyOnce(snap.key,V))throw Error('Missing verified native verge chart on low-cap stock');
  const old=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
   old.call(this,shader,renderer);
   if(!exactlyOnce(shader.vertexShader,VF)||shader.vertexShader.includes(VT))throw Error('Native compatibility verge chart anchor mismatch');
   shader.vertexShader=shader.vertexShader.replace(VF,VT);
  };m.customProgramCacheKey=()=>key+CHART+'V';
 }
 const key=m.customProgramCacheKey();m.customProgramCacheKey=()=>key+K;m.needsUpdate=true;
}
export function applyResidentSamplerCompatibility({T,registry,recipes,roads,nativeFieldCharts,r33Floor}){
 if(typeof T?.regionalShadowFade!=='function'||typeof T?.regionalCarShadow!=='function'||!(recipes instanceof Map)||recipes.size!==29||registry?.materials?.length!==3||typeof registry?.nativeSamplerFallback!=='function'||nativeFieldCharts?.materials!==10||nativeFieldCharts.nativeChart!==true||r33Floor?.proof?.enabled!==true||r33Floor.proof.materials!==3||!Array.isArray(roads?.connectorMaterials)||roads.connectorMaterials.length!==2)throw Error('Original 29 recipes + field/chart/native daylight compatibility preconditions missing');
 if(registry.materials[0]!==recipes.get(23)||registry.materials[2]!==recipes.get(25)||registry.earthBase!==recipes.get(18)||registry.gravelVerge!==recipes.get(0)||roads.connectorMaterials[1]!==recipes.get(0))throw Error('Original shared native material identity changed');
 const caps=queryCapabilities(T.nativeRenderer);
 const all=new Map([...recipes].map(([id,m])=>[m,id]));if(all.size!==29||all.has(registry.materials[1])||all.has(roads.connectorMaterials[0]))throw Error('Unexpected native material sharing');
 all.set(registry.materials[1],'dsm-lake');all.set(roads.connectorMaterials[0],'road-asphalt');
 const rows=[],before=new Map();
 for(const [m,id]of all){if(checked.has(m))throw Error('Native material budget was already applied');before.set(m,residentSamplerBudget(m))}
 // These are the sole decorated families in the verified source catalog.
 // If source art changes, fail the release gate rather than guess how to
 // strip a new callback. Future art needs its own exact native predecessor.
 const eligible=new Set([15,16,17,19,20,21,25,'dsm-lake']);
 const donor=registry.materials[0],donorBudget=before.get(donor);
 if(donorBudget.forest||!donorBudget.verge||!donorBudget.crown||!donorBudget.car)throw Error('Original crown/verge/car native donor missing');
 for(const [m,id]of all){
  const old=before.get(m);let mode='exact-current';
  if(old.total>caps.limit){
   if(!eligible.has(id))throw Error('Unexpected over-budget immutable native material '+id+' '+old.total+'/'+caps.limit);
   if(id===25){
    // Both DSM variants share the exact same native ground textures and
    // material values. The already-validated DSM0 has native verge, car
    // shadow AND same R33 crown field; all three survive on the low tier.
    const beforeStock=registry.nativeSamplerFallback(m);ensureStock(m,beforeStock);
    if(donorBudget.total>caps.limit||MAPS.some(k=>m[k]!==donor[k])||m.side!==donor.side||m.vertexColors!==donor.vertexColors||m.roughness!==donor.roughness||m.metalness!==donor.metalness||!m.color.equals(donor.color)||!m.userData.regionCarSun||!m.userData._harunaShadowEdge)throw Error('Original DSM0 PBR crown/verge donor no longer exact');
    m.onBeforeCompile=donor.onBeforeCompile;m.customProgramCacheKey=()=>donorBudget.key+K;m.needsUpdate=true;mode='exact-native-DSM0-verge+crown';
   }else{
    rebindStock(T,m,registry.nativeSamplerFallback(m),old);
    mode='exact-native-pre-art-stock';
   }
  }
  const after=residentSamplerBudget(m);
  if(after.total>caps.limit||after.car!==old.car||after.maps!==old.maps||after.verge!==old.verge||after.crown!==old.crown)throw Error('Native compatibility budget/shadow/source invariant failed '+id);
  checked.add(m);rows.push(Object.freeze({id,before:old.total,after:after.total,mode,customBefore:old.total-old.maps-old.scene,customAfter:after.total-after.maps-after.scene}));
 }
 return Object.freeze({caps,sceneReserve:SCENE,rows:Object.freeze(rows),maxBefore:Math.max(...rows.map(r=>r.before)),maxAfter:Math.max(...rows.map(r=>r.after)),fallbacks:rows.filter(r=>r.mode!=='exact-current').length,staticOnly:true,geometryChanges:0,textureObjectsAdded:0,extraDraws:0,settingsChanged:false,exactCatalogVerifiedBeforeFallback:true});
}
