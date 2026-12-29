// Existing source ownership only. Four pre-existing GLB concrete channel
// meshes are verified against their separately exported exact indexed bytes;
// never recreate them. Only the separately modeled shrine track is loaded
// from packed native source. Neither operation changes resident collision.
import {verifyCriticalRoleGeometry,createCriticalRoleNode} from './critical-role-runtime.mjs';
const PIN='6f3f978d0edb08ad691f348dfdc6eb3de15be138aae1f51fc4f180d015c4ed05';
export const CRITICAL_ART_MANIFEST_SHA256=PIN;
const names=new Map([['inbound_precast_water_channel_26',336],['inbound_precast_water_channel_66',744],['inbound_precast_water_channel_142',564],['inbound_precast_water_channel_193',876]]);
const track='Shrine narrow approach / visual-only historical track',roleFor=n=>names.has(n)?'corridor-batters':n===track?'shrine-parking-residual':null;
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join('');
const buf=v=>v instanceof ArrayBuffer?v:ArrayBuffer.isView(v)?v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength):null;
const bad=m=>{throw Error('Critical art supplement '+m)};
const abort=s=>{if(s?.aborted)throw new DOMException('Aborted','AbortError')};
async function get(url,fetcher,signal){abort(signal);const r=await fetcher(url,{cache:'force-cache',signal});if(!r?.ok)bad('HTTP '+r?.status+' '+url);return r.arrayBuffer();}
function exactVal(a,b){if(Array.isArray(b)){const c=a?.toArray?.()??a;return Array.isArray(c)&&c.length===b.length&&c.every((v,i)=>exactVal(v,b[i]));}return typeof b==='number'?typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<1e-12:a===b}
function auditMaterial(m,c){
 if(!m?.isMaterial||m.name!==c.name||m.type!==c.type||String(m.onBeforeCompile)!==c.onBeforeCompile||m.customProgramCacheKey?.()!==c.shaderKey)bad('native source material '+c.name);
 for(const [k,v] of Object.entries(c.props))if(!exactVal(m[k]?.isColor?m[k].toArray():m[k],v))bad('native material property '+c.name+'/'+k);
 for(const k of ['map','normalMap','roughnessMap','aoMap','emissiveMap','alphaMap','metalnessMap']){const q=c.mapProperties[k],t=m[k];if(!q){if(t)bad('unexpected native map '+c.name+'/'+k);continue;}if(!t?.isTexture||!t.image)bad('native texture missing '+c.name+'/'+k);
  for(const [p,v] of Object.entries(q)){const got=p==='source'?(t.image?.currentSrc||t.image?.src||null):p==='width'||p==='height'?t.image?.[p]:t[p];if(!exactVal(got,v))bad('native texture property '+c.name+'/'+k+'/'+p);}
 }
}
const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
function assertNodeGeometry(mesh,d,s){
 const g=mesh.geometry;if(!g?.index?.isBufferAttribute||!['Uint16Array','Uint32Array'].includes(g.index.array.constructor.name)||g.index.itemSize!==1||g.index.normalized||Object.keys(g.attributes).sort().join('\0')!==Object.keys(d.attributes).sort().join('\0'))bad('native integer index/attribute layout '+s.name);
 const originalCount=g.index.count,first=g.drawRange.start||0,last=Math.min(originalCount,first+g.drawRange.count),ranges=Array.isArray(mesh.material)?g.groups:[{start:first,count:last-first,materialIndex:0}],ix=[],groups=[];
 for(const q of ranges){const a=Math.max(first,q.start),b=Math.min(last,q.start+q.count);if(a>=b)continue;if(a%3||b%3)bad('native triangle alignment '+s.name);const off=ix.length;for(let i=a;i<b;i++)ix.push(g.index.getX(i));if(Array.isArray(mesh.material))groups.push({start:off,count:ix.length-off,materialIndex:q.materialIndex});}
 if(ix.length!==d.index.length||JSON.stringify(groups)!==JSON.stringify(d.groups))bad('native indexed triangle/material groups '+s.name);
 let compared=0;
 for(const [k,a] of Object.entries(d.attributes)){
  const n=g.attributes[k],aNative=n.isInterleavedBufferAttribute?n.data.array:n.array,stride=n.isInterleavedBufferAttribute?n.data.stride:n.itemSize,off=n.isInterleavedBufferAttribute?n.offset:0;
  if(n.itemSize!==a.itemSize||n.normalized!==a.normalized||aNative.constructor!==a.array.constructor)bad('native attribute type/normalization '+s.name+'/'+k);
  const raw=bytes(aNative),packed=bytes(a.array),el=aNative.BYTES_PER_ELEMENT,span=n.itemSize*el;
  for(let i=0;i<ix.length;i++){const x=(ix[i]*stride+off)*el,y=d.index[i]*span;for(let j=0;j<span;j++)if(raw[x+j]!==packed[y+j])bad('native indexed attribute bytes '+s.name+'/'+k);compared+=span;}
 }
 return compared;
}
function auditNode(T,scene,node,d,s){
 if(!node?.isMesh||node.isInstancedMesh||node.name!==s.name||node.visible!==true||node.castShadow!==s.castShadow||node.receiveShadow!==s.receiveShadow||node.layers.mask!==s.layers||node.renderOrder!==s.renderOrder||node.frustumCulled!==s.frustumCulled)bad('native source flags '+s.name);
 let p=node;for(;p&&p!==scene;p=p.parent)if(!p.visible)bad('source invisible through ancestor '+s.name);if(p!==scene)bad('source outside permanent geography '+s.name);
 node.updateWorldMatrix(true,false);const m=new T.Matrix().multiplyMatrices(new T.Matrix().copy(scene.matrixWorld).invert(),node.matrixWorld).elements,maxTransformError=Math.max(...m.map((v,i)=>Math.abs(v-s.matrix[i])));
 if(maxTransformError>1e-9)bad('region-relative source matrix '+s.name);
 const mats=Array.isArray(node.material)?node.material:[node.material];if(mats.length!==s.materials.length)bad('native material slot count '+s.name);mats.forEach((m,i)=>auditMaterial(m,s.materials[i]));
 const comparedBytes=assertNodeGeometry(node,d,s);return {comparedBytes,maxTransformError};
}
export function createCriticalShrineTrackMaterial(T,registerReceiver){
 if(typeof T?.pbr!=='function'||!T?.Material||typeof registerReceiver!=='function')bad('exact shrine source factory missing');
 return registerReceiver(new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98,side:2}));
}
export async function bindCriticalArtSupplement({T,scene,baseCritical,manifestURL,manifestBytes,manifestSha256=PIN,baseURL=new URL('./actual-native-art-supplemental/',import.meta.url).href,fetcher=fetch,signal,resolveTrackMaterial}){
 if(!scene?.isScene||baseCritical?.scene!==scene||!baseCritical.assertAttached()||!baseCritical.criticalComplete||manifestSha256!==PIN||(!manifestURL&&manifestBytes===undefined)||(manifestURL&&manifestBytes!==undefined))bad('native source binding/manifest pin');
 const raw=manifestBytes===undefined?await get(manifestURL,fetcher,signal):buf(manifestBytes);if(!raw||await hex(raw)!==manifestSha256)bad('manifest checksum');
 let m;try{m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}catch{bad('manifest JSON')}
 if(m.schema!==1||!Array.isArray(m.special))bad('native special manifest schema');
 const selected=m.special.filter(s=>roleFor(s.name));if(selected.length!==5||new Set(selected.map(s=>s.name)).size!==5||!selected.some(s=>s.name===track)||[...names].some(([n,f])=>!selected.some(s=>s.name===n&&s.triangles===f)))bad('five exact supplemental source meshes absent');
 // The unknown census from the original critical capture is now exhaustively
 // resolved; an unexpected new unknown remains a hard gate.
 if(baseCritical.unresolvedSourceNames.some(n=>!selected.some(s=>s.name===n)))bad('unresolved required native source '+baseCritical.unresolvedSourceNames.join(','));
 const records=[];let ownedTrack=null,sharedConcrete=null;
 try{for(const s of selected){
  abort(signal);if(s.visible!==true||!Array.isArray(s.materials)||s.materials.length!==1||!Number.isSafeInteger(s.triangles)||s.triangles<=0||!Array.isArray(s.matrix)||s.matrix.length!==16||!s.matrix.every(Number.isFinite)||!/^supplemental-art-[0-9]+\.toge$/.test(s.filename)||!/^[0-9a-f]{64}$/.test(s.sha256))bad('native source record '+s.name);
  const rec={...s,role:roleFor(s.name),packedKey:s.filename,materials:[0],instanced:false,instanceCount:1};
  const d=await verifyCriticalRoleGeometry(await get(new URL(s.filename,baseURL),fetcher,signal),rec);
  const hits=[];scene.traverse(o=>{if(o.name===s.name&&o.isMesh)hits.push(o)});
  if(hits.length>1||names.has(s.name)&&hits.length!==1)bad('missing/duplicated original source node '+s.name);
  let node=hits[0];if(!node){
   if(s.name!==track||typeof resolveTrackMaterial!=='function')bad('packed shrine source unavailable');
   const material=await resolveTrackMaterial(T,s);auditMaterial(material,s.materials[0]);const q=createCriticalRoleNode(T,d,rec,new Map([[0,material]]));ownedTrack=q;node=q.mesh;scene.add(q.node);scene.updateMatrixWorld(true);
  }
  const check=auditNode(T,scene,node,d,s);
  if(names.has(s.name)){if(sharedConcrete&&sharedConcrete!==node.material)bad('original four channels no longer share concrete material');sharedConcrete=node.material;}
  records.push({key:s.filename.slice(0,-5),role:rec.role,node,faces:s.triangles,sha256:s.sha256,shaChecked:true,warmed:false,source:s,geometry:node.geometry,index:node.geometry.index,attributes:Object.freeze({...node.geometry.attributes}),material:node.material,proof:check});
 }
 const critical=baseCritical.critical.map(r=>({role:r.role,records:[...r.records,...records.filter(q=>q.role===r.role)]}));
 const sourceNodes=new Set();for(const p of critical)for(const r of p.records){if(sourceNodes.has(r.node))bad('duplicate critical source owner '+r.key);sourceNodes.add(r.node);}
 function assertAttached(){baseCritical.assertAttached();for(const r of records){const n=r.node,s=r.source;let p=n;for(;p&&p!==scene;p=p.parent)if(!p.visible)bad('supplement source hidden '+r.key);n.updateWorldMatrix(true,false);const rel=new T.Matrix().multiplyMatrices(new T.Matrix().copy(scene.matrixWorld).invert(),n.matrixWorld).elements;if(rel.some((v,i)=>Math.abs(v-s.matrix[i])>1e-9))bad('supplement native transform changed '+r.key);if(p!==scene||n.geometry!==r.geometry||n.geometry.index!==r.index||n.material!==r.material||Object.entries(r.attributes).some(([k,a])=>n.geometry.attributes[k]!==a)||n.castShadow!==s.castShadow||n.receiveShadow!==s.receiveShadow||n.layers.mask!==s.layers||n.renderOrder!==s.renderOrder||n.frustumCulled!==s.frustumCulled)bad('supplement source ownership changed '+r.key);}return true;}
 assertAttached();return {scene,critical,records,criticalComplete:true,sourceCoverageComplete:true,unresolvedSourceNames:Object.freeze([]),totalFaces:baseCritical.totalFaces+records.reduce((n,r)=>n+r.faces,0),manifestSha256,assertAttached,dispose(){if(ownedTrack){ownedTrack.node.removeFromParent();ownedTrack.geometry.dispose();ownedTrack=null;}}};
 }catch(e){if(ownedTrack){ownedTrack.node.removeFromParent();ownedTrack.geometry.dispose();}throw e;}
}
