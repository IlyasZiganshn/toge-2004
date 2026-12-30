// Old native material bindings, only construction decoupled from the
// original fully generated DSM geometry. No new shader math or texture art.
// Caller supplies the real native summerGround and already-validated native
// GSI scan objects. Imports remain the existing immutable published modules.
import {applyVergeMaterial} from './verge-wear-e21026d414a974f8.mjs';
import {forestMaterial} from './forest-surface-68d24b6f6355510c.mjs';
import {lakeMaterial} from './lake-surface-81a92652830511be.mjs';
const COMMIT='33b33214d4d9377f4e5ab52b628a49d9550b91f7',DS='Shakemachi survey DSM / road-adjusted cut and fill',KEYS=['','Haruna / supported lake forest litter and weathered mineral','Haruna / native mixed forest floor and mineral cutting'],FIELDS=['vergeAtlas','vergeLookup','forest','lake'];
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
export function validateMaterialSources(manifest,sourceManifest){
 if(manifest?.schema!==1||manifest.commit!==COMMIT||manifest.sourceTerrainMeshCount!==156||sourceManifest?.total?.sources!==156||sourceManifest.total.tiles!==1050||!same(manifest.sourceMaterialNames,KEYS)||!same(manifest.variantCounts,[147,5,4]))throw Error('Wrong immutable native terrain material scope');
 if(Object.keys(manifest.sourceMaterialMap||{}).length!==156)throw Error('Native material source map incomplete');const seen=new Set(),counts=[0,0,0];
 for(const r of sourceManifest.sources){const id=manifest.sourceMaterialMap[r.sourceIndex],p=r.material?.[0];if(!Number.isInteger(id)||id<0||id>2||seen.has(r.sourceIndex)||!r.name.startsWith(DS)||r.material.length!==1||p.name!==KEYS[id]||p.type!=='MeshStandardMaterial'||p.color!==16777215||p.roughness!==.98||p.side!==0||!p.vertexColors||!same(r.localMatrix,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]))throw Error('Native source material identity mismatch '+r.name);seen.add(r.sourceIndex);counts[id]++}
 if(!same(counts,[147,5,4]))throw Error('Native terrain material counts changed');return Object.freeze({...manifest.sourceMaterialMap});
}
export function loadNativeFieldsInWorker(manifest,{baseURL=new URL('./',import.meta.url).href,signal,workerURL=new URL('./native-field-worker-de723d766971df6a.mjs',import.meta.url)}={}){
 if(signal?.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));
 return new Promise((resolve,reject)=>{const w=new Worker(workerURL,{type:'module'});let settled=false;const done=(error,result)=>{if(settled)return;settled=true;signal?.removeEventListener('abort',abort);w.terminate();error?reject(error):resolve(result)},abort=()=>done(new DOMException('Aborted','AbortError'));signal?.addEventListener('abort',abort,{once:true});w.addEventListener('error',e=>done(Error(e.message||'Material Worker failed')));w.addEventListener('message',({data})=>{if(data.id===1)done(data.error?Error(data.error):null,data.result)});w.postMessage({id:1,op:'decodeNativeTerrainFields',manifest,baseURL})});
}
// Same native Texture constructor, Canvas color/alpha behavior, sampling
// filters and wraps. Raw bytes must come from verified Worker decode. With
// lake alpha:true the original Canvas performs the same rounding as before.
function fieldTexture(source,record,raw,{alpha,filter,anisotropy=false,premultiply=false}){
 if(!source?.constructor||record.alpha!==alpha||record.filter!==filter||raw?.byteLength!==record.rawBytes)throw Error('Native field texture binding mismatch');
 const c=document.createElement('canvas');c.width=record.width;c.height=record.height;c.getContext('2d',{alpha}).putImageData(new ImageData(new Uint8ClampedArray(raw),record.width,record.height),0,0);
 const t=new source.constructor(c);t.colorSpace='';t.flipY=false;t.wrapS=t.wrapT=1001;t.magFilter=t.minFilter=filter;t.generateMipmaps=false;if(anisotropy)t.anisotropy=1;if(premultiply)t.premultiplyAlpha=false;t.needsUpdate=true;return t;
}
function nativeClone(m){const next=m.clone();next.onBeforeCompile=m.onBeforeCompile;next.customProgramCacheKey=m.customProgramCacheKey;return next}
export function createNativeTerrainMaterialRegistry(T,{manifest,sourceManifest,fieldBytes,summerGround,habitatTextures,roadGravel=null,bindShadowEdge=true}){
 const sourceMap=validateMaterialSources(manifest,sourceManifest);if(typeof summerGround!=='function'||!FIELDS.every(k=>fieldBytes?.[k] instanceof ArrayBuffer)||!['leafBC','leafPack','mudBC','mudPack'].every(k=>habitatTextures?.[k]?.image?.width>0))throw Error('Missing original terrain material dependencies');
 const created=[],textures=[],clones=new Map(),artClones=new Map(),receivers=new Set(),nativeFallbacks=new WeakMap();let disposed=false,carShadowHook=null;
 try{
  // Exactly the old addTerrainAndRoad constructors (+ same T.pbr calls).
  // Stock remains unmodified for existing GSI/landscape/residual surfaces.
  const earthBase=summerGround(new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98}));created.push(earthBase);
  let gravel=roadGravel;if(!gravel){gravel=new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98,side:2});created.push(gravel)}
  if(!gravel.map||gravel.map.constructor!==earthBase.map?.constructor)throw Error('Original native gravel texture constructor changed');
  const tex=(k,options)=>{const t=fieldTexture(gravel.map,manifest.fields[k],fieldBytes[k],options);textures.push(t);return t};
  const verge={index:tex('vergeLookup',{alpha:false,filter:1003,anisotropy:true}),atlas:tex('vergeAtlas',{alpha:false,filter:1006,anisotropy:true}),bounds:manifest.verge.bounds,extent:manifest.verge.extent,stats:manifest.verge.stats};
  const forestField={texture:tex('forest',{alpha:false,filter:1006}),bounds:manifest.forest.bounds},lakeField={texture:tex('lake',{alpha:true,filter:1006,premultiply:true}),bounds:manifest.lake.bounds};
  // Reproduce old installVergeWear's clone per source material identity,
  // including onBeforeCompile/customProgramCacheKey; do not mutate base.
  const requireUnhooked=old=>{if(!old?.isMeshStandardMaterial||old.userData?._harunaShadowEdge||old.userData?.regionCarSun)throw Error('Terrain stock must precede native shadow callbacks')};
  const variant=old=>{if(clones.has(old))return clones.get(old);requireUnhooked(old);const m=nativeClone(old);applyVergeMaterial(m,verge);clones.set(old,m);created.push(m);return m};
  const receiver=m=>{if(!m?.isMeshStandardMaterial)throw Error('Invalid final terrain receiver');receivers.add(m);if(bindShadowEdge){if(typeof T.regionalShadowFade!=='function')throw Error('Native regional directional shadow callback missing');T.regionalShadowFade(m)}if(carShadowHook)carShadowHook(m);return m};
  const recordNativeFallback=(target,stock)=>{requireUnhooked(stock);nativeFallbacks.set(target,Object.freeze({compile:stock.onBeforeCompile,key:stock.customProgramCacheKey(),maps:Object.freeze(['map','normalMap','roughnessMap','aoMap','metalnessMap','alphaMap'].map(k=>Object.freeze([k,stock[k]])))}));return target};
  const art=(stock,key,make)=>{if(disposed)throw Error('Native material registry disposed');let got=artClones.get(stock);if(got?.has(key))return got.get(key);requireUnhooked(stock);const m=recordNativeFallback(make(stock),stock);created.push(m);if(!got)artClones.set(stock,got=new Map());got.set(key,m);return receiver(m)};
  const dsm=variant(earthBase),gravelVerge=variant(gravel),forest=recordNativeFallback(forestMaterial(dsm,forestField,habitatTextures),dsm),lake=recordNativeFallback(lakeMaterial(dsm,lakeField,habitatTextures,false),dsm);created.push(forest,lake);const materials=[dsm,lake,forest];if(materials.some((m,i)=>m.name!==KEYS[i]))throw Error('Native registry material order changed');
  // Old buildDaylight performs this on receivers after final material
  // constructors. Direct streaming has no original DSM mesh to traverse;
  // explicitly apply the same idempotent actual callback to these variants.
  for(const m of [...materials,gravelVerge])receiver(m);
  return {sourceMap,materials,nativeSamplerFallback:m=>nativeFallbacks.get(m)??null,earthBase,gravelBase:gravel,gravelVerge,verge,forestField,lakeField,materialForKey(k){const m=materials[Number(k)];if(!m)throw Error('Unknown registry material key '+k);return m},
   // For an EXISTING separate shoulder/road base material injected by the
   // resident road builder. Same field shared; no extra baking/texture.
   bindVerge(old){if(disposed)throw Error('Native material registry disposed');return receiver(variant(old))},
   // Critical non-DSM terrain records reuse identical field objects, but
   // their original stock constructors need not be the DSM+verge stock.
   // Caller passes the ACTUAL original pre-shadow summerGround/corridor,
   // bankMaterial or GSI stock; do not infer shading from a mesh name.
   decorateForest(stock){return art(stock,'forest',m=>forestMaterial(m,forestField,habitatTextures))},
   decorateLake(stock,{bank=false}={}){return art(stock,bank?'lake-bank':'lake',m=>lakeMaterial(m,lakeField,habitatTextures,!!bank))},
   decorateHabitat(stock,makeHabitatMaterial){if(typeof makeHabitatMaterial!=='function')throw Error('Native GSI habitat factory required');return art(stock,'gsi-habitat',m=>makeHabitatMaterial(m,habitatTextures))},
   registerReceiver(m){if(disposed)throw Error('Native material registry disposed');return receiver(m)},
   // Must run at same original activation point as __regionCarShadowHook,
   // including before any new streamed material is visible. Native adapter
   // must supply the ACTUAL existing hook, not a replacement shader.
   bindCarShadow(hook){if(typeof hook!=='function')throw Error('Native car solar callback missing');carShadowHook=hook;for(const m of receivers)hook(m)},
   dispose(){if(disposed)return;disposed=true;for(const m of created)m.dispose?.();for(const t of textures)t.dispose?.()},
   snapshot(){return {materials:materials.length,sourceMeshes:0,mapSources:Object.keys(sourceMap).length,fieldBytes:FIELDS.reduce((n,k)=>n+manifest.fields[k].rawBytes,0),fieldTransferBytes:FIELDS.reduce((n,k)=>n+manifest.fields[k].gzipBytes,0),settingsChanged:false,sourceCommit:COMMIT}}};
 }catch(e){for(const m of created)m.dispose?.();for(const t of textures)t.dispose?.();throw e}
}
