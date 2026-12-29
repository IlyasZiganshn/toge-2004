// Exact non-DSM material catalogue from published33b3 native capture.
// A declarative list of known original constructors, never eval the exported
// callback strings or create new material families from unknown catalog data.
// Every constructor dependency is the real pinned native factory. The caller
// verifies immutable native catalog/geometry bytes before calling this module.
const N=29,BASE='onBeforeCompile(){}',SHADOW='|Haruna directional shadow edge v1',SUMMER='|haruna-summer-soil-1',VERGE='|native-verge-weather-v1',FOREST='|haruna-local-forest-material-v1',LAKE='|haruna-lake-moe-forest-pockets-v1-',BANK='|lake-bend-soil-v1',HABITAT='|haruna-gsi-woodland-physical-v1';
export const CRITICAL_CATALOG_SHA256='aebf2fe85050d5348891a107782b5aec6f3f46391e770858e7f40102312c5d24';
const names={forest:'Haruna / native mixed forest floor and mineral cutting',lake:'Haruna / supported lake forest litter and weathered mineral',habitat:'Haruna / CC0 mixed woodland floor substrate'};
const keys=[BASE+VERGE,'haruna-paint-granules-1|haruna-bead-return-v1',BASE+SUMMER,BASE,BASE,BASE,BASE,BASE,BASE,BASE,BASE,BASE,'haruna-lake-metric-wind-v1',BASE,BASE+SUMMER,BASE+SUMMER+FOREST+LAKE+'dsm',BASE+SUMMER+FOREST,BASE+SUMMER+HABITAT,BASE+SUMMER,BASE+SUMMER+BANK+FOREST+LAKE+'bank',BASE+SUMMER+BANK+FOREST+LAKE+'bank',BASE+SUMMER+FOREST,BASE+SUMMER,BASE+SUMMER+VERGE,BASE,BASE+SUMMER+VERGE+FOREST,BASE,BASE,BASE].map(k=>k+SHADOW);
const expectedNames=Array.from({length:N},(_,i)=>[15,19,20].includes(i)?names.lake:[16,21,25].includes(i)?names.forest:i===17?names.habitat:'');
const mapsExpected=new Set([0,2,3,14,15,16,17,18,19,20,21,22,23,25,27]);
const mapKeys=['map','normalMap','roughnessMap','metalnessMap','aoMap','alphaMap','emissiveMap','bumpMap','envMap','lightMap','displacementMap'];
const expectedMapKeys=['aoMap','map','normalMap','roughnessMap'];
const equal=(a,b)=>Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&a.every((v,i)=>equal(v,b[i])):a===b||(typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<1e-13);
const fixedReceiver='function(shader,renderer){prev.call(this,shader,renderer);shader.fragmentShader=shader.fragmentShader.replace(\'#include <shadowmap_pars_fragment>\',region)}';
const mapField=(t,k)=>{if(k==='source')return t.image?.currentSrc||t.image?.src||null;if(k==='width'||k==='height')return t.image?.[k];if(k==='dataBytes')return t.image?.data?.byteLength??null;if(k==='repeat'||k==='offset')return t[k]?.toArray();if(k==='isDataTexture')return !!t.isDataTexture;return t[k]};
const valueField=(m,k)=>m[k]?.isColor?m[k].toArray():m[k];
function acceptCatalog(catalog){if(!Array.isArray(catalog)||catalog.length!==N)throw Error('Expected exact 29 actual critical native material identities');
 const seen=new Set();for(const c of catalog){if(!c||!Number.isInteger(c.id)||c.id<0||c.id>=N||seen.has(c.id)||c.type!=='MeshStandardMaterial'||c.name!==expectedNames[c.id]||c.shaderKey!==keys[c.id]||c.onBeforeCompile!==fixedReceiver||Object.keys(c.uniforms||{}).length||Object.keys(c.maps||{}).sort().join()!==(mapsExpected.has(c.id)?expectedMapKeys.join():''))throw Error('Unexpected pinned critical native material recipe '+c?.id);seen.add(c.id)}return new Map(catalog.map(c=>[c.id,c]));}
function verifyActual(id,m,c,tex,reverseTex){
 if(!m?.isMeshStandardMaterial||m.type!==c.type||m.name!==c.name||m.customProgramCacheKey()!==c.shaderKey||String(m.onBeforeCompile)!==c.onBeforeCompile||!m.userData._harunaShadowEdge||m.userData.regionCarSun)throw Error('Critical native callback mismatch '+id+' '+m?.customProgramCacheKey?.());
 for(const [k,v]of Object.entries(c.values)){const got=valueField(m,k);if(!equal(got,v))throw Error('Critical material native value mismatch '+id+'/'+k+': '+JSON.stringify(got)+' != '+JSON.stringify(v))}
 for(const k of mapKeys){const expected=c.maps[k],t=m[k];if(!expected){if(t)throw Error('Unexpected critical texture '+id+'/'+k);continue}if(!t?.image||typeof expected.uuid!=='string')throw Error('Missing actual native map '+id+'/'+k);
  for(const [p,v]of Object.entries(expected)){if(p==='uuid')continue;const got=mapField(t,p);if(!equal(got,v))throw Error('Native critical map signature differs '+id+'/'+k+'/'+p+': '+JSON.stringify(got)+' != '+JSON.stringify(v))}
  if(tex.has(expected.uuid)&&tex.get(expected.uuid)!==t||reverseTex.has(t)&&reverseTex.get(t)!==expected.uuid)throw Error('Native critical map-sharing identity changed '+id+'/'+k);tex.set(expected.uuid,t);reverseTex.set(t,expected.uuid);
 }
}
// Exact bridge.mjs batch constants; stone lips from immutable north/south
// turn modules; arrows from shrine-parking. No geometry or color heuristics.
const plainSpecs={4:[0x8a8984,.9,0],5:[0x484c49,.72,.55],6:[0x89877c,.9,0],7:[0x30332f,.82,.08],8:[0xa19d8e,.9,0],9:[0x646e68,.65,.35],10:[0x999b87,.62,.48],11:[0x476761,.44,.16],24:[0x99988c,.92,0],26:[0x99988c,.92,0],28:[0xc7c5b8,.93,0]};
export function resolveCriticalMaterials(T,catalog,{registry,summerGround,markingMaterial,makeHabitatMaterial,bankMaterial,lakeWater}={}){
 const records=acceptCatalog(catalog);if(!registry||typeof summerGround!=='function'||typeof markingMaterial!=='function'||typeof makeHabitatMaterial!=='function'||typeof bankMaterial!=='function'||!lakeWater?.wet||!lakeWater?.bank||typeof T?.regionalRetroPaint!=='function')throw Error('Missing exact native critical factory/texture dependency');
 const resolved=new Map(),owned=new Set(),tex=new Map(),rev=new Map();
 const stock=(roughness=.98,side=0)=>{const m=new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness,side});owned.add(m);return m};
 const earth=(roughness=.98)=>summerGround(stock(roughness));const own=m=>(owned.add(m),m),recv=m=>registry.registerReceiver(m),put=(id,m)=>{if(resolved.has(id)||[...resolved.values()].includes(m))throw Error('Duplicate critical native material identity '+id);verifyActual(id,m,records.get(id),tex,rev);resolved.set(id,m);return m};
 try{
  put(0,registry.gravelVerge);put(1,recv(own(markingMaterial(T))));put(2,recv(earth(.97)));put(3,recv(stock(.97)));
  for(const id of [4,5,6,7,8,9,10,11]){const [color,roughness,metalness]=plainSpecs[id];put(id,recv(own(new T.Material({color,roughness,metalness,side:2}))))}
  // Water object belongs to environment owner and must retain one shared
  // original time/wind uniform closure; never clone/serialize it here.
  put(12,recv(lakeWater.wet));put(13,recv(lakeWater.bank));
  // Corridor variants are separate material identities sharing exactly the
  // same original native PBR texture objects. Art constructors precede edge.
  const corridor=earth(),lake=registry.decorateLake(corridor),forest=registry.decorateForest(corridor);put(14,recv(corridor));put(15,lake);put(16,forest);
  // Native measured replacement 18 is the original un-verged Earth base;
  // DSM and continuity 23/25 share its PBR clones. Build GSI art before edge.
  put(17,registry.decorateHabitat(registry.earthBase,makeHabitatMaterial));put(18,recv(registry.earthBase));
  for(const id of [19,20]){const nativeBank=own(bankMaterial(T,summerGround));put(id,registry.decorateLake(nativeBank,{bank:true}))}
  put(21,registry.decorateForest(earth()));put(22,recv(earth()));
  put(23,registry.materials[0]);const lip=id=>{const [color,roughness,metalness]=plainSpecs[id];return recv(own(new T.Material({color,roughness,metalness,side:2})))};put(24,lip(24));put(25,registry.materials[2]);put(26,lip(26));put(27,recv(stock(.95,2)));put(28,lip(28));
  if(resolved.size!==N)throw Error('Native critical material resolver incomplete');
  // Caller disposes only when whole world retires, not mesh/chunk eviction.
  Object.defineProperty(resolved,'disposeOwned',{value:()=>{for(const m of owned)m.dispose?.();owned.clear()}});
  Object.defineProperty(resolved,'proof',{value:Object.freeze({identities:N,sourceMapObjects:tex.size,textureReferences:[...records.values()].reduce((n,c)=>n+Object.keys(c.maps).length,0),nativeCallbacksVerified:true,catalogSHA256:CRITICAL_CATALOG_SHA256,carShadowStage:'before native regional car hook'})});
  return resolved;
 }catch(e){for(const m of owned)m.dispose?.();throw e}
}
