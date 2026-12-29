import {nativeTypedAttribute,nativeIndexAttribute} from "./native-typed-attribute.mjs";
import {createSectorStream} from './sector-stream-scheduler.mjs';
// Worker provides merged exact native arrays. Detail groups are 384m in the
// same world coordinates, no geometry fetch or merge on the game thread.
export function groupWorkerClient(worker,materialMap){
 let serial=0;const jobs=new Map();
 worker.addEventListener('message',({data})=>{const j=jobs.get(data.id);if(!j)return;jobs.delete(data.id);j.cleanup();if(data.error)j.reject(Error(data.error));else j.resolve(data.merged)});
 return {load(url,rec,signal){return new Promise((resolve,reject)=>{if(signal?.aborted){reject(new DOMException('Aborted','AbortError'));return}const id=++serial,abort=()=>{jobs.delete(id);worker.postMessage({op:'cancel',id});reject(new DOMException('Aborted','AbortError'))},cleanup=()=>signal?.removeEventListener('abort',abort);
  signal?.addEventListener('abort',abort,{once:true});jobs.set(id,{resolve,reject,cleanup});worker.postMessage({id,op:'loadGroup',url,rec,materialMap})})},
  clearCache(){worker.postMessage({op:'clearCache'})},
  dispose(){for(const j of jobs.values()){j.cleanup();j.reject(Error('Terrain worker disposed'))}jobs.clear();worker.terminate()}
 };
}
export function createGroupedTerrainMesh(T,d,material,boundsTemplate=null){
 const g=new T.Geometry();
 for(const [name,v] of Object.entries(d.attributes))g.setAttribute(name,nativeTypedAttribute(T,v.array,v.itemSize,v.normalized));g.setIndex(nativeIndexAttribute(T,d.index));if(boundsTemplate){g.boundingBox=boundsTemplate.box.clone();g.boundingBox.min.set(...d.bounds.slice(0,3));g.boundingBox.max.set(...d.bounds.slice(3));g.boundingSphere=boundsTemplate.sphere.clone();g.boundingBox.getBoundingSphere(g.boundingSphere)}else{g.computeBoundingBox();g.computeBoundingSphere()}
 const m=new T.Mesh(g,material);m.receiveShadow=true;m.frustumCulled=true;m.matrixAutoUpdate=false;return m
}
export function createGroupedTerrainRuntime({T,region,manifest,coarseGroups,client,baseURL,materialForKey,warm,streamOptions={},initiallyCommitted=true,boundsTemplate=null}){
 if(!region?.isObject3D||!Array.isArray(manifest.groups)||typeof warm!=='function')throw Error('Grouped terrain stream missing bindings');
 if(manifest.groups.some(g=>!coarseGroups.has(g.key)))throw Error('Every terrain detail group must have a coarse fallback');
 const active=new Map();let committed=initiallyCommitted;const prepare=(rec,signal)=>client.load(new URL(rec.volume,baseURL).href,rec,signal).then(parts=>({parts,group:null,warmPending:false,warmDone:false,warmError:null}));
 function* activate(r,rec){
  const group=new T.Group();group.name='Toge / exact streamed terrain 384m '+rec.key;group.visible=false;region.add(group);r.group=group;
  for(const d of r.parts){const material=materialForKey(d.material);if(!material)throw Error('Missing native shared terrain material');const m=createGroupedTerrainMesh(T,d,material,boundsTemplate);group.add(m);yield}
  // Native renderer warmup must actually confirm every geometry GPU resource.
  Promise.resolve().then(()=>warm(group,rec)).then(()=>r.warmDone=true,e=>r.warmError=e);
  while(!r.warmDone&&!r.warmError)yield;
  if(r.warmError)throw r.warmError;
  group.visible=committed;coarseGroups.get(rec.key).visible=false;active.set(rec.key,group);
 }
 function release(r,rec){coarseGroups.get(rec.key).visible=committed;
  if(r?.group){warm.cancel?.(r.group);r.group.traverse(o=>{if(o.isMesh)o.geometry.dispose()});r.group.removeFromParent();r.group=null}active.delete(rec.key)}
 const stream=createSectorStream({manifest:manifest.groups,prepare,activate,release,...streamOptions});
 return {update:stream.update,processFrame:stream.processFrame,snapshot:stream.snapshot,commit(){committed=true;for(const [k,g] of coarseGroups)g.visible=!active.has(k);for(const g of active.values())g.visible=true},dispose(){stream.dispose();client.dispose()},active,get committed(){return committed}}
}
