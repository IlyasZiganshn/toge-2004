// Source-only visual additions. Meshes and texture images derive entirely from
// actual externally downloaded, credited assets, never procedural visuals.
// Runtime placement, standard source alpha cutout, authored LOD and native
// instancing only. No road, physical contact, terrain, old forest or settings edits.
import {configureDownloadedFoliage} from "../public-forest/world-public-forest-reconstructed-cad30f4c43f6c6c3.mjs";
const DATA='public-placement-regional-crest-north-focus-06f1c7b05322fada.json',PIN='06f1c7b05322fada611dc0cf036849aa681bfd6461655c80131debe6454419a5';
const SOURCE_DIRECTORY='public-north-art/',BOUNDS=[1052.978790,-2510.369710,1199.817911,-2201.958149],PREFETCH=1350,NEAR=620,REGION_BOUNDS={"east":[1528.5232869566862,-1815.7352286209991,1839.7862142235638,-1686.3310669651144],"lake":[315.05690650634637,-1156.0909300469768,491.5200318907473,-919.8337781536275]};
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
const dist=(p,b=BOUNDS)=>Math.hypot(Math.max(b[0]-p.x,0,p.x-b[2]),Math.max(b[1]-p.z,0,p.z-b[3]));
const sourceGate=(p,near=false)=>dist(p)<= (near?NEAR:PREFETCH)||Object.values(REGION_BOUNDS).some(b=>dist(p,b)<=(near?360:900));
const insist=(x,msg)=>{if(!x)throw Error('North downloaded source: '+msg);return x};
async function checked(fetcher,url,expected,signal,size){const r=await fetcher(url,{signal,cache:'force-cache'});insist(r.ok,'HTTP '+r.status+' '+url);const b=await r.arrayBuffer();insist((size===undefined||size===b.byteLength)&&await sha(b)===expected,'checksum '+url);return b}
function meshes(root){const a=[];root.traverse(n=>{if(n.isMesh)a.push(n)});return a}
function sourceMatrix(T,node,anchor,center=null){const m=node.matrixWorld.clone(),a=anchor.matrixWorld.elements;m.elements[12]-=a[12];m.elements[13]-=a[13];m.elements[14]-=a[14];if(center)m.multiply(new T.Matrix().makeTranslation(-center[0],-center[1],-center[2]));insist(m.elements.every(Number.isFinite),'source matrix');return m}
function inspectMaterial(m,registry,seen){insist(m?.isMeshStandardMaterial===true&&!Array.isArray(m)&&m.map?.isTexture,'source PBR color map');if(seen.has(m))return;seen.add(m);
 // The author's ready-made opacity texture is used directly. Standard alpha
 // cutout avoids unsorted transparent instance foliage; no alpha map edit.
 if(m.transparent&&!configureDownloadedFoliage(m)){m.transparent=false;m.alphaTest=.5;m.depthWrite=true;m.needsUpdate=true}
 const samplers=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','specularColorMap','specularIntensityMap','clearcoatMap','clearcoatRoughnessMap','clearcoatNormalMap','transmissionMap','thicknessMap'].filter(k=>m[k]?.isTexture);
 // Existing actual native lights+environment/car shadow are separate. Do not
 // accept an unknown heavy source material that would exceed low-cap budget.
 insist(samplers.length<=5,'source sampler budget '+samplers.length+' '+m.name);registry.registerReceiver(m);
}
function verifyRows(data,models){insist(data.rows.length===295&&data.rows.filter(r=>r.family==='fern').length===78&&data.rows.filter(r=>r.crestSource===true).length===236&&data.rows.filter(r=>r.crestFocus===true).length===30&&data.northFocusedSourceProof?.planSHA256==='7513c8d013c43e7e568ef4366a36bc77c5874c8141a6cfb8251cf60c70bb69f1'&&data.northFocusedSourceProof?.projectionSelectionSHA256==='024044c25f76347334f3c5e92d20e02658051109113643ea7b866c6588a33760'&&data.crestSourceProofSHA256==='02d20ee43c94a17761d29dff4f67c21c6ddf74202675896749d438cd6b9b7b7e','placement census');insist(data.regionalCrestSourceProofs?.east.sha256==='90aeacedce16aa41a1f3b85cd10258404ce2b31a977ddd2955df6a83c3b0ca32'&&data.regionalCrestSourceProofs?.lake.sha256==='dc481029be489cb9b5a71b8a7be70ea6e290aa3df6d8262d7335265ffdab4e2b','regional exact source proofs');insist(data.forestSourceSHA256==='485fb4d4c62ab65593691c37a8966d3fb226d6826c46e8cfee2789fc02416a4a','source forest pin');const ids=new Set();for(const r of data.rows){const bb=r.crestRegion?REGION_BOUNDS[r.crestRegion]:BOUNDS;insist(bb,'source regional boundary');insist(!ids.has(r.id)&&models.has(r.family)&&[r.x,r.y,r.z,r.rot,r.scale,r.r,r.h].every(Number.isFinite)&&(r.scale>.5||r.crestFocus===true&&r.scale>=.4)&&r.scale<=1.2&&r.x>=bb[0]&&r.x<=bb[2]&&r.z>=bb[1]&&r.z<=bb[3],'source placement row');ids.add(r.id);if(r.family!=='fern')insist(r.clearance>=1.45-1e-8&&r.triangles.length===4&&r.parts.length===4,'source tree LOD/road proof');else insist(r.triangles.length===1&&r.localCenter?.length===3,'source fern geometry')}
}
function sourceParts(T,model,row,registry,seen){const n=insist(model.getObjectByName(row.name),'source node '+row.name),result=[];
 if(row.family==='fern'){
  const a=meshes(n);insist(a.length===1,'Fern02 native mesh count');const o=a[0],tri=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;insist(tri===row.triangles[0],'fern triangle pin');inspectMaterial(o.material,registry,seen);return [[{geometry:o.geometry,material:o.material,local:sourceMatrix(T,o,n,row.localCenter),triangles:tri,name:o.name}]];
 }
 for(let l=0;l<4;l++){
  const root=insist(n.children.find(c=>l===3?c.name.includes('Billboard'):c.name.endsWith('_LOD'+l)),'source authored LOD '+row.name+'/'+l),p=meshes(root).map(o=>{const tri=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;inspectMaterial(o.material,registry,seen);return {geometry:o.geometry,material:o.material,local:sourceMatrix(T,o,root),triangles:tri,name:o.name}});
  insist(p.length===row.parts[l]&&p.reduce((s,v)=>s+v.triangles,0)===row.triangles[l],'source native authored LOD face pin '+row.name+'/'+l);result.push(p)
 }
 return result
}
const boundFor=rows=>[Math.min(...rows.map(p=>p.x-p.r)),Math.min(...rows.map(p=>p.y-1)),Math.min(...rows.map(p=>p.z-p.r)),Math.max(...rows.map(p=>p.x+p.r)),Math.max(...rows.map(p=>p.y+p.h+1)),Math.max(...rows.map(p=>p.z+p.r))];
function makeTransform(T,row,source){const c=Math.cos(row.rot)*row.scale,s=Math.sin(row.rot)*row.scale,m=new T.Matrix();m.set(c,0,s,row.x,0,row.scale,0,row.y,-s,0,c,row.z,0,0,0,1);return m.multiply(source)}
function lodFor(d,old){const thresholds=[40,90,180,530],h=5;let l=d<=40?0:d<=90?1:d<=180?2:d<=530?3:-1;if(old===undefined||old<0||l===old||l<0)return l;if(l>old&&d<=thresholds[old]+h)return old;if(l<old&&d>=thresholds[old-1]-h)return old;return l}
export function buildDownloadedNorthBanks({T,scene,ecology,registry,data,models,onShadowChange=()=>{}}){
 verifyRows(data,models);insist(ecology?.group?.name==='Shakemachi / summer forest and graded verge'&&scene?.isScene,'native scene/forest parent');const grouped=new Map(),seen=new Set(),bank=[],shadows=new T.Group;shadows.name='North downloaded source / native sun shadow banks';const oldNodes=new Set(ecology.group.children),oldCount=ecology.group.children.length;
 let disposed=false,attached=false,ready=false,last=null,generation=0,members=[0,0,0,0],formsCount=0,lastStats=null;const historicalLOD=new Map();
 for(const p of data.rows){const key=p.name+'|'+(p.crestRegion??'north');if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(p)}
 function newBank(rows,part,level,partIndex,shadow=false){const mesh=new T.Instanced(part.geometry,part.material,rows.length),bounds=boundFor(rows);mesh.name=(rows[0].crestRegion?'Regional downloaded '+rows[0].crestRegion+' ':'North downloaded ')+rows[0].name+' / authored LOD'+level+' / '+partIndex+(shadow?' / sun only':'');mesh.count=0;mesh.visible=false;mesh.castShadow=shadow;mesh.receiveShadow=!shadow;mesh.frustumCulled=!shadow;mesh.matrixAutoUpdate=false;mesh.userData.harunaStaticCullBox=bounds;mesh.userData.publicNorthSource=true;if(shadow)mesh.layers.set(29);const map=new Map(rows.map(p=>[p.id,makeTransform(T,p,part.local)]));mesh.count=rows.length;rows.forEach((p,i)=>mesh.setMatrixAt(i,map.get(p.id)));mesh.computeBoundingBox();mesh.computeBoundingSphere();insist(Number.isFinite(mesh.boundingSphere.radius),'all-row native source bound');mesh.count=0;bank.push({rows,part,mesh,level,shadow,map,lastIDs:null});return mesh}
 try{for(const rows of grouped.values()){
  const parts=sourceParts(T,models.get(rows[0].family),rows[0],registry,seen);formsCount++;
  for(let l=0;l<parts.length;l++)for(const [i,p]of parts[l].entries())newBank(rows,p,l,i,false);
  if(rows[0].family!=='fern')for(const l of [1,2])for(const [i,p]of parts[l].entries())newBank(rows,p,l,i,true);
 }
 for(const q of bank)if(q.shadow)shadows.add(q.mesh);else ecology.group.add(q.mesh);scene.add(shadows);attached=true;
 }catch(e){for(const q of bank){q.mesh.removeFromParent();q.mesh.dispose?.()}shadows.removeFromParent();throw e}
 function refresh(p,force=false){if(disposed)return;if(!force&&last&&Math.hypot(last.x-p.x,last.z-p.z)<4)return;last={x:p.x,z:p.z};generation++;const state=new Map();members=[0,0,0,0];let fernCount=0;for(const r of data.rows){const d=Math.hypot(r.x-p.x,r.z-p.z);if(r.family==='fern'){const near=r.crestSource?d<=60:d<=95;state.set(r.id,{main:near?0:-1,shadow:-1});if(near)fernCount++;continue}const l=r.crestSource?(d<=18?1:d<=85?2:d<=520?3:-1):lodFor(d,historicalLOD.get(r.id)),s=r.crestSource?(d<=24?2:-1):d<=40?1:d<=110?2:-1;historicalLOD.set(r.id,l);state.set(r.id,{main:l,shadow:s});if(l>=0)members[l]++}
 const crest=data.rows.filter(r=>r.crestSource).map(r=>({r,d:Math.hypot(r.x-p.x,r.z-p.z),st:state.get(r.id)})).sort((a,b)=>a.d-b.d);
 let crestMain=crest.reduce((n,q)=>n+(q.st.main>=0?q.r.triangles[q.st.main]:0),0),crestShadow=0;
 for(const q of crest.slice().reverse()){if(crestMain<=55000)break;if(q.r.family==='fern'){if(q.st.main>=0){crestMain-=q.r.triangles[0];q.st.main=-1;fernCount--}continue}while(q.st.main>=0&&q.st.main<3&&crestMain>55000){const old=q.st.main++;members[old]--;members[q.st.main]++;crestMain+=q.r.triangles[q.st.main]-q.r.triangles[old]}}
 insist(crestMain<=55000,'bounded source crest authored LOD');
 for(const q of crest){if(q.st.shadow<0)continue;const tris=q.r.triangles[q.st.shadow];if(crestShadow+tris>8000)q.st.shadow=-1;else crestShadow+=tris}
 
 let mainTriangles=0,shadowTriangles=0,mainDraws=0,shadowDraws=0,shadowChanged=false;for(const q of bank){const selected=q.rows.filter(r=>state.get(r.id)[q.shadow?'shadow':'main']===q.level),ids=selected.map(r=>r.id).join('|'),count=selected.length;
  if(q.lastIDs!==ids){if(ready&&q.shadow)shadowChanged=true;for(const [i,r]of selected.entries())q.mesh.setMatrixAt(i,q.map.get(r.id));q.mesh.count=count;q.mesh.instanceMatrix.clearUpdateRanges();q.mesh.instanceMatrix.addUpdateRange(0,count*16);q.mesh.instanceMatrix.needsUpdate=true;q.lastIDs=ids}
  q.mesh.visible=ready&&count>0;if(count){if(q.shadow){shadowTriangles+=count*q.part.triangles;shadowDraws++}else{mainTriangles+=count*q.part.triangles;mainDraws++}}
 }lastStats={treeLOD:members.slice(),fernCount,mainTriangles,shadowTriangles,mainDraws,shadowDraws,crestMain,crestShadow,crestLOD:crest.reduce((v,q)=>(q.r.family!=='fern'&&q.st.main>=0&&v[q.st.main]++,v),[0,0,0,0]),crestFernCount:crest.filter(q=>q.r.family==='fern'&&q.st.main>=0).length,northFocusMain:crest.filter(q=>q.r.crestFocus&&q.st.main>=0).reduce((n,q)=>n+q.r.triangles[q.st.main],0),northFocusShadow:crest.filter(q=>q.r.crestFocus&&q.st.shadow>=0).reduce((n,q)=>n+q.r.triangles[q.st.shadow],0),northFocusActive:crest.filter(q=>q.r.crestFocus&&q.st.main>=0).length};if(shadowChanged)onShadowChange();
 }
 function setReady(p){ready=true;refresh(p,true);if(lastStats?.shadowTriangles>0)onShadowChange()}
 function dispose(){if(disposed)return;disposed=true;for(const q of bank){q.mesh.removeFromParent();q.mesh.dispose?.()}shadows.removeFromParent()}
 const assertOld=()=>insist([...oldNodes].every(o=>o.parent===ecology.group)&&ecology.group.children.filter(o=>!o.userData.publicNorthSource).length===oldCount,'old forest replaced');assertOld();
 return {meshes:bank.map(q=>q.mesh),update:refresh,setReady,dispose,snapshot(){return {enabled:ready&&!disposed,trees:217,ferns:78,crestSourceTrees:192,northFocusedSourceTrees:30,regionalCrestFerns:44,regionalCrest:{north:{trees:98,ferns:0},east:{trees:49,ferns:22},lake:{trees:45,ferns:22}},crestSourceMainCap:55000,crestNativeShadowCap:8000,forms:formsCount,modelBanks:bank.length,mainBanks:bank.filter(q=>!q.shadow).length,shadowBanks:bank.filter(q=>q.shadow).length,sourceAlphaCutout:true,sourceMaterials:seen.size,oldForestPreserved:attached&&[...oldNodes].every(o=>o.parent===ecology.group),refreshCount:generation,state:lastStats,photosOrProceduralVisualsInvented:false}}}
}
export function createDownloadedNorthArt({T,scene,ecology,registry,warmMesh,assetBase,signal,fetcher=fetch,onShadowChange=()=>{}}){
 let phase='idle',error=null,job=null,models=new Map,bank=null,disposed=false,latest=null,sourceHashes=[],payloadBytes=0;
 const url=n=>new URL(SOURCE_DIRECTORY+n,assetBase).href;
 const cleanupModels=()=>{const geos=new Set,mats=new Set,tex=new Set;for(const root of models.values())for(const m of meshes(root)){geos.add(m.geometry);mats.add(m.material)}for(const m of mats){for(const v of Object.values(m))if(v?.isTexture)tex.add(v);m.dispose?.()}for(const g of geos)g.dispose();for(const t of tex)t.dispose();models.clear()};
 async function load(){phase='fetching';const b=await checked(fetcher,url(DATA),PIN,signal),data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));insist(data.models.length===3,'model receipt');const loaded=await Promise.allSettled(data.models.map(async d=>{const b=await checked(fetcher,url(d.file),d.sha256,signal,d.size);const v=new DataView(b);insist(v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===b.byteLength,'GLB header');const obj=URL.createObjectURL(new Blob([b],{type:'model/gltf-binary'}));try{const m=await T.load(obj);insist(m?.isObject3D&&!m.parent,'native source GLTFLoader scene');m.updateMatrixWorld(true);models.set(d.family,m);sourceHashes.push({family:d.family,sha256:d.sha256,bytes:b.byteLength});payloadBytes+=b.byteLength;}finally{URL.revokeObjectURL(obj)}}));if(loaded.some(v=>v.status==='rejected'))throw loaded.find(v=>v.status==='rejected').reason;if(disposed)throw Error('disposed');
  phase='warming';bank=buildDownloadedNorthBanks({T,scene,ecology,registry,data,models,onShadowChange});bank.update(latest,true);await Promise.all(bank.meshes.map(m=>warmMesh(m)));if(disposed)throw Error('disposed');phase='ready';bank.setReady(latest);
 }
 function pump(p){if(disposed)return;latest={x:p.x,z:p.z};if(!job&&sourceGate(p)){job=load().catch(e=>{if(!disposed){error=e.message;phase='failed'}bank?.dispose();bank=null;cleanupModels()})}if(phase==='ready')bank.update(latest)}
 return {pump,hasNear(p){return !sourceGate(p,true)||phase==='ready'||phase==='failed'},snapshot(){return {phase,error,sourceHashes,payloadBytes,placementSHA256:PIN,prefetchM:PREFETCH,nearGateM:NEAR,nativeReady:phase==='ready',oldRoadGeometryChanged:false,settingsChanged:false,...(bank?.snapshot()??{enabled:false})}},dispose(){if(disposed)return;disposed=true;bank?.dispose();if(job)job.finally(cleanupModels);else cleanupModels()}}
}
