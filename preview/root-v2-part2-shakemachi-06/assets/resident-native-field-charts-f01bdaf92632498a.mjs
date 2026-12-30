// Resident Haruna is mounted under inverse Mikage transform AFTER its native
// terrain is loaded. Geography-owned field charts must remain in the exact
// regional mesh coordinate system. Only the pinned native identity-matrix
// terrain and shoulder materials are eligible; no view/shadow transforms
// or original preview modules are modified.
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const MARKERS={
 V:{key:'|native-verge-weather-v1',from:'vVergeWorld=(modelMatrix*vec4(position,1.)).xyz;',to:'vVergeWorld=position;'},
 F:{key:'|haruna-local-forest-material-v1',from:'vFwWorld=(modelMatrix*vec4(position,1.)).xyz;vFwNormal=normalize(mat3(modelMatrix)*normal);',to:'vFwWorld=position;vFwNormal=normalize(normal);'},
 G:{key:'|haruna-gsi-woodland-physical-v1',from:'vGSWorld=(modelMatrix*vec4(position,1.)).xyz;vGSNormal=normalize(mat3(modelMatrix)*normal);',to:'vGSWorld=position;vGSNormal=normalize(normal);'}
};
const PINS=[[0,'V'],[15,'F'],[16,'F'],[17,'G'],[19,'F'],[20,'F'],[21,'F'],[23,'V'],[25,'VF']];
const done=new WeakSet();
const kindOf=key=>Object.entries(MARKERS).filter(([,r])=>key.includes(r.key)).map(([k])=>k).join('');
function matrixError(o){const m=o?.matrixWorld?.elements;if(!m||m.length!==16||!m.every(Number.isFinite))throw Error('Missing native chart matrix '+o?.name);return Math.max(...m.map((v,i)=>Math.abs(v-I[i])))}
function once(s,from,to){if(s.split(from).length!==2||s.includes(to))throw Error('Unexpected resident native field chart shader anchor '+from);return s.replace(from,to)}
export function restoreResidentFieldCharts({scene,registry,recipes}){
 if(!scene?.isScene||scene.parent||!(recipes instanceof Map)||recipes.size!==29||registry?.materials?.length!==3||registry.materials[0]!==recipes.get(23)||registry.materials[2]!==recipes.get(25)||registry.gravelVerge!==recipes.get(0))throw Error('Native field chart registry identity changed');
 if(matrixError(scene)>1e-12)throw Error('Native chart binding must precede Haruna mount');
 const selected=new Map(PINS.map(([id,kind])=>[recipes.get(id),{kind,id}]));
 if(selected.has(registry.materials[1]))throw Error('Native streamed lake field material changed identity');
 selected.set(registry.materials[1],{kind:'VF',id:'dsm-lake'});
 if(selected.size!==10)throw Error('Native chart recipe material count changed');
 const keys=new Map();
 for(const [m,{kind,id}] of selected){
  if(!m?.isMeshStandardMaterial||typeof m.onBeforeCompile!=='function'||typeof m.customProgramCacheKey!=='function'||done.has(m))throw Error('Invalid native field chart material '+id);
  const key=m.customProgramCacheKey();
  if(kindOf(key)!==kind||[...kind].some(k=>key.split(MARKERS[k].key).length!==2))throw Error('Native field chart recipe marker mismatch '+id+'/'+key);
  keys.set(m,key);
 }
 let users=0,maxNativeIdentityError=0;const userCounts=new Map([...selected.keys()].map(m=>[m,0]));
 // All preloaded mesh users are checked before any mutations. Future DSM
 // streaming uses registry.materials[k] and createGroupedTerrainMesh's
 // immutable default identity matrix (no instancing or node displacement).
 scene.traverse(o=>{
  if(!o.isMesh)return;
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   const kind=kindOf(m?.customProgramCacheKey?.()??'');
   if(!kind)continue;
   if(!selected.has(m)||o.isInstancedMesh||o.isSkinnedMesh||m.displacementMap||!o.geometry?.attributes?.position||!o.geometry?.attributes?.normal)throw Error('Unverified native field chart mesh '+o.name);
   const error=matrixError(o);
   if(error>1e-9)throw Error('Nonidentity regional field chart mesh '+o.name+' '+error);
   maxNativeIdentityError=Math.max(maxNativeIdentityError,error);
   users++;userCounts.set(m,userCounts.get(m)+1);
  }
 });
 if([...userCounts.values()].some(n=>n===0))throw Error('Native field chart recipe without mesh user');
 for(const [m,{kind,id}]of selected){
  const prev=m.onBeforeCompile,key=keys.get(m);
  m.onBeforeCompile=function(shader,renderer){
   prev.call(this,shader,renderer);
   let v=shader.vertexShader;
   for(const k of kind){const r=MARKERS[k];v=once(v,r.from,r.to)}
   // Fragment colour/PBR/atlas/UV derivative/view-space shadow stages are
   // exact prior source. Only three authored chart varying assignments change.
   shader.vertexShader=v;
  };
  m.customProgramCacheKey=()=>key+'|resident-native-chart-identity-v1-'+kind;
  m.needsUpdate=true;done.add(m);
 }
 return Object.freeze({materials:selected.size,users,maxNativeIdentityError,nativeChart:true,shaderOnly:true,extraUniforms:0,extraTextureReads:0,extraDraws:0,settingsChanged:false,recipeIDs:[...selected.values()].map(x=>x.id)});
}
