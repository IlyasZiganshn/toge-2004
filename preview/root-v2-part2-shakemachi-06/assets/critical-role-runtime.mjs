// Exact, precomputed non-DSM critical geography. No generator, substitute art,
// second sky, unverified URL or implicit material. The detached early-resident
// adapter supplies source-pinned native material recipes and actual GPU warm.
import {readPackedSector} from './pack-sector-geometry.mjs';
import {CRITICAL_FALLBACK_ROLES} from './resident-visual-lifecycle.mjs';
export const CRITICAL_ROLE_NAMES=Object.freeze(CRITICAL_FALLBACK_ROLES.filter(r=>r!=='coarse-dsm'));
const ROLES=new Set(CRITICAL_ROLE_NAMES),SHA=/^[0-9a-f]{64}$/,int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const bool=v=>typeof v==='boolean';
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join('');
const bad=m=>{throw Error('Critical role '+m)};
const abort=signal=>{if(signal?.aborted)throw new DOMException('Aborted','AbortError')};
const types=Object.freeze({Float32Array:4,Float64Array:8,Uint8Array:1,Uint16Array:2,Uint32Array:4,Int8Array:1,Int16Array:2,Int32Array:4});
const verified=new WeakSet(),attributeConstructors=new WeakMap();
// Production historical T.Attr=q is Float32BufferAttribute, NOT the generic
// native io. For indexed/integer/normalized streams we need the actual typed
// BufferAttribute, without converting an element array to float. Prefer the
// explicitly injected native BufferAttr; safely discover the base of q if an
// older adapter has not yet exposed it.
export function nativeCriticalBufferAttribute(T){
 if(attributeConstructors.has(T))return attributeConstructors.get(T);
 let chain=[T.BufferAttr,T.Attr],p=T.Attr?.prototype;
 while(p&&(p=Object.getPrototypeOf(p)))chain.push(p.constructor);
 for(const A of new Set(chain))if(typeof A==='function')try{
  const a=new Uint16Array([0,2,1]),b=new Int16Array([-2,5,7]),x=new A(a,1,false),y=new A(b,3,true);
  if(x.isBufferAttribute&&y.isBufferAttribute&&x.array===a&&y.array===b&&x.itemSize===1&&y.itemSize===3&&y.normalized===true){attributeConstructors.set(T,A);return A;}
 }catch{}
 bad('native integer BufferAttribute binding absent');
}

function buffer(v){if(v instanceof ArrayBuffer)return v;if(ArrayBuffer.isView(v))return v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength);return bad('source is not byte buffer');}
function deepFreeze(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);for(const q of Object.values(v))deepFreeze(q)}return v;}
function namePattern(role,filename,ext){return typeof filename==='string'&&new RegExp('^'+role+'-[0-9]+\\.'+ext+'$').test(filename)}
function validateRecord(r,catalog){
 if(!object(r)||!ROLES.has(r.role)||typeof r.name!=='string'||!r.name||!namePattern(r.role,r.filename,'toge')||!SHA.test(r.sha256)||!int(r.bytes,16)||!int(r.triangles,1)||!Array.isArray(r.materials)||!r.materials.length||!r.materials.every(id=>int(id,0,catalog.length-1))||!vec(r.matrix,16)||!bool(r.castShadow)||!bool(r.receiveShadow)||!bool(r.frustumCulled)||!Number.isFinite(r.renderOrder)||!int(r.layers,-2147483648,4294967295)||!bool(r.instanced)||!int(r.instanceCount,1))bad('invalid native record '+(r?.filename??''));
 // Native region-relative Matrix4 must be affine, finite and non-projective.
 if(Math.abs(r.matrix[3])>1e-12||Math.abs(r.matrix[7])>1e-12||Math.abs(r.matrix[11])>1e-12||Math.abs(r.matrix[15]-1)>1e-12)bad('nonaffine transform '+r.filename);
 if(r.instanced){const p=r.instances;if(!object(p)||!namePattern(r.role,p.filename,'instances')||p.filename!==r.filename.replace(/\.toge$/,'.instances')||!SHA.test(p.sha256)||!int(p.bytes,64)||p.matrixBytes!==r.instanceCount*64||![0,r.instanceCount*12].includes(p.colorBytes)||p.bytes!==p.matrixBytes+p.colorBytes)bad('invalid native instances '+r.filename);}
 else if(r.instanceCount!==1||r.instances!==undefined)bad('unexpected instance data '+r.filename);
 if(r.visible!==undefined&&r.visible!==true)bad('source not visible '+r.filename);
 if(r.groupRenderOrder!==undefined&&!Number.isFinite(r.groupRenderOrder))bad('invalid parent order '+r.filename);
 if(r.staticCullBox!==undefined&&!vec(r.staticCullBox,6))bad('invalid source cull box '+r.filename);
}
export function validateCriticalRoleManifest(m){
 if(!object(m)||m.schema!==1||m.criticalComplete!==true||!object(m.counts)||!Array.isArray(m.results)||!Array.isArray(m.catalog)||!m.catalog.length||!Array.isArray(m.unknown)||typeof m.scope!=='string'||Object.keys(m.counts).length!==ROLES.size)bad('manifest incomplete/schema');
 for(let i=0;i<m.catalog.length;i++){const c=m.catalog[i];if(!object(c)||c.id!==i||typeof c.name!=='string'||typeof c.type!=='string'||!object(c.values)||!object(c.maps)||!object(c.uniforms)||typeof c.onBeforeCompile!=='string')bad('invalid material catalog id '+i);}
 const files=new Set(),used=new Set(),counts=Object.fromEntries(CRITICAL_ROLE_NAMES.map(r=>[r,0]));
 for(const r of m.results){validateRecord(r,m.catalog);
  if(files.has(r.filename)||r.instances&&files.has(r.instances.filename))bad('duplicate source file '+r.filename);
  files.add(r.filename);if(r.instances)files.add(r.instances.filename);
  counts[r.role]++;for(const id of r.materials)used.add(id);
  if(m.representation==='lossless-indexed-vertex-compaction-v1'){
   if(!SHA.test(r.sourceSha256)||!int(r.sourceBytes,16)||!int(r.sourceVertices,1)||!int(r.compactVertices,1,r.sourceVertices)||typeof r.sourceFilename!=='string'||!namePattern(r.role,r.sourceFilename,'toge'))bad('compact source proof absent '+r.filename);
  }
 }
 if(m.representation!==undefined&&(m.representation!=='lossless-indexed-vertex-compaction-v1'||!SHA.test(m.sourceManifestSha256)))bad('unknown representation');
 if(used.size!==m.catalog.length)bad('unbound material catalog id');
 for(const role of ROLES)if(!int(m.counts[role],1)||m.counts[role]!==counts[role])bad('role census mismatch '+role);
 return m;
}
async function fetchBytes(url,fetcher,signal){
 abort(signal);const r=await fetcher(url,{cache:'force-cache',signal});if(!r?.ok)bad('HTTP '+r?.status+' '+url);
 return r.arrayBuffer();
}
export async function verifyCriticalRoleManifest({manifestURL,manifestBytes,manifestSha256,fetcher=fetch,signal}){
 if(!SHA.test(manifestSha256)||(!manifestURL&&manifestBytes===undefined)||(manifestURL&&manifestBytes!==undefined))bad('manifest needs independent immutable SHA and one source');
 const b=manifestBytes===undefined?await fetchBytes(manifestURL,fetcher,signal):buffer(manifestBytes);
 abort(signal);if(await hex(b)!==manifestSha256)bad('manifest checksum');
 let data;try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b))}catch{bad('manifest malformed JSON')}
 validateCriticalRoleManifest(data);deepFreeze(data);const result=Object.freeze({manifest:data,sha256:manifestSha256,bytes:b.byteLength});verified.add(result);return result;
}
function headerFrom(b){
 if(b.byteLength<16)bad('asset incomplete');
 const v=new DataView(b);if(v.getUint32(0)!==0x544f4745)bad('asset magic');
 const n=v.getUint32(4),start=Math.ceil((8+n)/8)*8;if(!int(n,2,1048576)||start>b.byteLength)bad('asset header size');
 let h;try{h=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(b,8,n)))}catch{bad('asset JSON header')}
 return {h,start};
}
export function decodeCriticalPackedGeometry(raw,rec){
 const b=buffer(raw),{h,start}=headerFrom(b),n=b.byteLength-start;
 if(!object(h)||h.version!==1||h.key!==(rec.packedKey??rec.filename.slice(0,-5))||!int(h.vertices,1)||h.triangles!==rec.triangles||!object(h.attributes)||!object(h.index)||!vec(h.bounds,6)||!Array.isArray(h.groups)||h.bounds.some((v,i)=>i<3&&v>h.bounds[i+3]))bad('asset header identity '+rec.filename);
 if(rec.compactVertices!==undefined&&h.vertices!==rec.compactVertices)bad('compact vertex census '+rec.filename);
 const ranges=[];
 const spec=(a,k,count)=>{
  if(!object(a)||!own(types,a.type)||!int(a.offset,0,n)||!int(a.count,1)||a.count!==count||!int(a.bytes,1,n)||a.bytes!==a.count*types[a.type]||a.offset%types[a.type]||a.offset+a.bytes>n)bad('stream metadata '+rec.filename+'/'+k);
  ranges.push([a.offset,a.offset+a.bytes,k]);
 };
 if(!['Uint16Array','Uint32Array'].includes(h.index.type))bad('native index type '+rec.filename);
 spec(h.index,'index',rec.triangles*3);
 for(const [k,a] of Object.entries(h.attributes)){
  if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)||['constructor','prototype','__proto__'].includes(k)||!int(a.itemSize,1,16)||!bool(a.normalized))bad('attribute metadata '+rec.filename+'/'+k);
  spec(a,k,h.vertices*a.itemSize);
 }
 if(!own(h.attributes,'position')||h.attributes.position.itemSize!==3||!['Float32Array','Float64Array'].includes(h.attributes.position.type)||h.attributes.position.normalized)bad('native position stream '+rec.filename);
 ranges.sort((a,b)=>a[0]-b[0]);let end=0;for(const q of ranges){if(q[0]<end||q[0]-end>7||q[0]%8)bad('overlap/alignment '+rec.filename+'/'+q[2]);end=q[1]}if(end!==n)bad('unused source payload '+rec.filename);
 if(h.groups.length){let off=0;for(const g of h.groups){if(!object(g)||g.start!==off||!int(g.count,3)||g.count%3||!int(g.materialIndex,0,rec.materials.length-1))bad('material group '+rec.filename);off+=g.count}if(off!==rec.triangles*3)bad('incomplete material groups '+rec.filename);}
 else if(rec.materials.length!==1)bad('lost material slots '+rec.filename);
 const d=readPackedSector(b),bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],p=d.attributes.position.array;
 for(const [k,a]of Object.entries(d.attributes))if((a.array instanceof Float32Array||a.array instanceof Float64Array)&&a.array.some(x=>!Number.isFinite(x)))bad('nonfinite attribute '+rec.filename+'/'+k);
 for(const i of d.index){if(i>=h.vertices)bad('index outside native vertices '+rec.filename);for(let k=0;k<3;k++){const v=p[i*3+k];bounds[k]=Math.min(bounds[k],v);bounds[k+3]=Math.max(bounds[k+3],v)}}
 if(bounds.some((v,i)=>v!==h.bounds[i]))bad('native indexed bounds '+rec.filename);
 return d;
}
export async function verifyCriticalRoleGeometry(raw,rec){
 const b=buffer(raw);if(b.byteLength!==rec.bytes||await hex(b)!==rec.sha256)bad('geometry checksum '+rec.filename);
 return decodeCriticalPackedGeometry(b,rec);
}
export async function verifyCriticalRoleInstances(raw,rec){
 if(!rec.instanced)bad('unexpected native instance stream '+rec.filename);
 const b=buffer(raw),p=rec.instances;if(!p||b.byteLength!==p.bytes||await hex(b)!==p.sha256)bad('instance checksum '+rec.filename);
 const matrices=new Float32Array(b,0,p.matrixBytes/4),colors=p.colorBytes?new Float32Array(b,p.matrixBytes,p.colorBytes/4):null;
 if(matrices.some(v=>!Number.isFinite(v))||colors?.some(v=>!Number.isFinite(v)))bad('nonfinite native instance values '+rec.filename);
 return {matrices,colors};
}
const numericEq=(a,b)=>typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(b));
function sameVal(a,b){if(Array.isArray(b)){const c=a?.toArray?.()??a;return Array.isArray(c)&&c.length===b.length&&c.every((v,i)=>numericEq(v,b[i]));}return typeof b==='number'?numericEq(a,b):a===b;}
export function auditCriticalMaterialRecipes(catalog,recipes){
 if(!(recipes instanceof Map)||recipes.size!==catalog.length)bad('native material recipes map incomplete');
 const instances=new Set(),nativeTextures=new Map(),reverseTextures=new Map();
 for(const c of catalog){
  const m=recipes.get(c.id);if(!m?.isMaterial||m.type!==c.type||m.name!==c.name||instances.has(m))bad('material identity/type/name '+c.id+'/'+c.name);instances.add(m);
  for(const [k,v]of Object.entries(c.values))if(!sameVal(m[k],v))bad('material source property '+c.id+'/'+k);
  for(const [k,v]of Object.entries(c.maps)){const t=m[k];if(!t?.isTexture||typeof v.uuid!=='string')bad('missing native texture '+c.id+'/'+k);if(nativeTextures.has(v.uuid)&&nativeTextures.get(v.uuid)!==t||reverseTextures.has(t)&&reverseTextures.get(t)!==v.uuid)bad('native source texture identity '+c.id+'/'+k);nativeTextures.set(v.uuid,t);reverseTextures.set(t,v.uuid);for(const prop of ['colorSpace','flipY','wrapS','wrapT','repeat','offset','rotation','minFilter','magFilter'])if(v[prop]!==undefined&&!sameVal(t[prop],v[prop]))bad('native texture property '+c.id+'/'+k+'/'+prop);}
  if(c.vertexShader!=null&&m.vertexShader!==c.vertexShader||c.fragmentShader!=null&&m.fragmentShader!==c.fragmentShader)bad('native ShaderMaterial program '+c.id);
  for(const [k,v]of Object.entries(c.uniforms)){const u=m.uniforms?.[k];if(!u||object(v)&&('source'in v||own(v,'isDataTexture'))&&!u.value?.isTexture)bad('native shader uniform '+c.id+'/'+k);}
  if(String(m.onBeforeCompile)!==c.onBeforeCompile||c.shaderKey!==undefined&&m.customProgramCacheKey?.()!==c.shaderKey)bad('native shader recipe hook/cache key '+c.id+'/'+c.name);
 }
 return true;
}
export function createCriticalRoleNode(T,d,rec,recipes,instances=null){
 if(!T?.Geometry||!T?.Mesh||!T?.Attr||!T?.Matrix)bad('native Three binding absent');
 const materials=rec.materials.map(id=>recipes.get(id));if(materials.some(m=>!m?.isMaterial))bad('unbound native material '+rec.filename);
 const Attr=nativeCriticalBufferAttribute(T),g=new T.Geometry();try{
  for(const [k,a]of Object.entries(d.attributes)){const attr=new Attr(a.array,a.itemSize,a.normalized);if(attr.array!==a.array)bad('native attribute type/buffer changed '+rec.filename+'/'+k);g.setAttribute(k,attr);}
  const index=new Attr(d.index,1,false);if(index.array!==d.index||!['Uint16Array','Uint32Array'].includes(index.array.constructor.name))bad('native integer element buffer '+rec.filename);g.setIndex(index);for(const q of d.groups)g.addGroup(q.start,q.count,q.materialIndex);g.computeBoundingBox();g.computeBoundingSphere();
  const material=d.groups.length?materials:materials[0];let node;
  if(rec.instanced){if(!T.Instanced||!instances)bad('native instance binding '+rec.filename);node=new T.Instanced(g,material,rec.instanceCount);node.instanceMatrix.array.set(instances.matrices);node.instanceMatrix.needsUpdate=true;if(instances.colors){node.instanceColor=new node.instanceMatrix.constructor(instances.colors,3);node.instanceColor.needsUpdate=true;}node.computeBoundingBox();node.computeBoundingSphere();}
  else node=new T.Mesh(g,material);
  node.name=rec.name;node.visible=true;node.castShadow=rec.castShadow;node.receiveShadow=rec.receiveShadow;node.renderOrder=rec.renderOrder;node.layers.mask=rec.layers;node.frustumCulled=rec.frustumCulled;node.matrixAutoUpdate=false;node.matrix.fromArray(rec.matrix);node.matrixWorldNeedsUpdate=true;
  if(rec.staticCullBox)node.userData.harunaStaticCullBox=rec.staticCullBox.slice();
  node.userData.togeCriticalRole={role:rec.role,key:rec.filename.slice(0,-5),sha256:rec.sha256};
  // Only a source-authenticated nonzero native parent order warrants a wrapper.
  // v1 export has direct region-relative transforms; all ordinary native roles
  // attach directly under the detached geographic scene.
  let owner=node;if(rec.groupRenderOrder){if(!T.Group)bad('native group order binding '+rec.filename);owner=new T.Group();owner.name='Critical source group / '+rec.filename;owner.renderOrder=rec.groupRenderOrder;owner.add(node);}
  return {node:owner,mesh:node,geometry:g,index:g.index,attributes:Object.freeze({...g.attributes}),material,instanceMatrix:node.instanceMatrix,instanceColor:node.instanceColor};
 }catch(e){g.dispose();throw e;}
}
export async function loadCriticalRoleVisual({T,scene,verifiedManifest,manifestURL,manifestBytes,manifestSha256,baseURL=new URL('./actual-native-critical-roles/',import.meta.url).href,fetcher=fetch,signal,materialRecipes,resolveMaterials,concurrency=4,progress}){
 if(!scene?.isScene||scene.parent||!int(concurrency,1,8))bad('detached native scene/loading binding');
 const manifestProof=verifiedManifest??await verifyCriticalRoleManifest({manifestURL,manifestBytes,manifestSha256,fetcher,signal});
 if(!verified.has(manifestProof))bad('unverified manifest token');
 const manifest=manifestProof.manifest,recipes=materialRecipes??await resolveMaterials?.(T,manifest.catalog,{signal,manifestProof});
 auditCriticalMaterialRecipes(manifest.catalog,recipes);
 const slots=new Array(manifest.results.length),done={records:0,bytes:0};let next=0,failure=null;
 const worker=async()=>{while(!failure&&next<slots.length){const i=next++,r=manifest.results[i];try{
   abort(signal);const raw=await fetchBytes(new URL(r.filename,baseURL),fetcher,signal),d=await verifyCriticalRoleGeometry(raw,r);let inst=null;if(r.instanced)inst=await verifyCriticalRoleInstances(await fetchBytes(new URL(r.instances.filename,baseURL),fetcher,signal),r);
   abort(signal);const q=createCriticalRoleNode(T,d,r,recipes,inst);slots[i]={source:r,key:r.filename.slice(0,-5),faces:r.triangles,sha256:r.sha256,shaChecked:true,warmed:false,...q};
   done.records++;done.bytes+=r.bytes+(r.instances?.bytes??0);progress?.({...done,total:slots.length});
  }catch(e){failure??=e;break;}
 }};
 const cleanup=()=>{for(const r of slots)if(r){r.node.removeFromParent();if(r.mesh.isInstancedMesh)r.mesh.dispose?.();r.geometry.dispose();}};
 await Promise.all(Array.from({length:Math.min(concurrency,slots.length)},worker));
 if(failure){cleanup();throw failure;}
 try{abort(signal);for(const r of slots)scene.add(r.node);scene.updateMatrixWorld(true);}catch(e){cleanup();throw e;}
 const critical=CRITICAL_ROLE_NAMES.map(role=>({role,records:slots.filter(r=>r.source.role===role)})),byKey=new Map(slots.map(r=>[r.key,r]));
 const totalFaces=slots.reduce((n,q)=>n+q.faces,0),totalBytes=done.bytes;
 let disposed=false;
 function assertAttached(){
  if(disposed)bad('disposed actual source roles');
  for(const r of slots){let o=r.mesh,s=r.source;const mat=r.material;
   if(r.node.parent!==scene||r.node.visible!==true||o.visible!==true||o.geometry!==r.geometry||r.geometry.index!==r.index||r.index.count!==r.faces*3||Object.keys(r.attributes).length!==Object.keys(r.geometry.attributes).length||Object.entries(r.attributes).some(([k,a])=>r.geometry.attributes[k]!==a)||o.material!==mat||Array.isArray(mat)&&mat.some((m,i)=>m!==recipes.get(s.materials[i]))||(!Array.isArray(mat)&&mat!==recipes.get(s.materials[0]))||o.matrixAutoUpdate!==false||o.matrix.elements.some((v,i)=>v!==s.matrix[i])||o.castShadow!==s.castShadow||o.receiveShadow!==s.receiveShadow||o.renderOrder!==s.renderOrder||o.layers.mask!==s.layers||o.frustumCulled!==s.frustumCulled||s.instanced&&(o.count!==s.instanceCount||o.instanceMatrix!==r.instanceMatrix||o.instanceColor!==r.instanceColor))bad('source geometry/flag ownership changed '+r.key);
  }
  return true;
 }
 const result={scene,manifestProof,materialRecipes:recipes,critical,records:slots,byKey,totalFaces,totalBytes,criticalComplete:true,sourceCoverageComplete:manifest.unknown.length===0,unresolvedSourceNames:Object.freeze(manifest.unknown.map(o=>o.name)),assertAttached,dispose(){if(!disposed){disposed=true;cleanup();}}};
 assertAttached();return result;
}
