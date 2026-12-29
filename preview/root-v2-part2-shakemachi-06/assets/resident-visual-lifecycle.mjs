// Visual-only streaming lifecycle. Root/rig, resident contact and road nodes
// are never swapped. Exact coarse/critical coverage is mandatory at boot;
// detached refined groups may replace a same-key coarse group only after warm.
export const CRITICAL_FALLBACK_ROLES=Object.freeze(['coarse-dsm','connector-transition','connector-earthworks','connector-welded-shoulder','native-shoulder-seams','corridor-batters','terrain-overlays','bridge-support','continuity-turn-support','shrine-parking-residual','lake-support-water','lane-markings']);
const ID='Toge resident visual fallback v1';
const finitePose=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.heading);
const samePose=(a,b)=>finitePose(a)&&finitePose(b)&&a.x===b.x&&a.z===b.z&&a.heading===b.heading;
const descendant=(o,scene)=>{for(let p=o;p;p=p.parent){if(p===scene)return true}return false};
function visible(o,scene){for(let p=o;p&&p!==scene;p=p.parent){if(!p.visible)return false}return true}
function verifyNode(o,scene){if(!o?.isObject3D||!descendant(o,scene)||!visible(o,scene))throw Error('Fallback source node not attached/visible');let n=0;o.traverse(v=>{if(v.isMesh){if(!v.geometry?.index?.isBufferAttribute||!v.geometry.attributes?.position?.count||v.geometry.index.count%3)throw Error('Fallback source mesh invalid');n+=v.geometry.index.count/3}});if(n<=0)throw Error('Empty critical fallback geometry');return n}
// Required adapter contract: source manifest should be offline exact pinned
// independently verified; no caller can relabel a missing coarse group as ready.
// The pre-exported DSM coverage comprises 154 groups. All remaining roles
// need exact source-bound meshes recorded by the native export owner.
export function verifyEarlyFallback({scene,roads,adapter}){
 if(!scene?.isScene||roads?.scene!==scene||!roads.assertAttached()||adapter?.contract!==ID||adapter.scene!==scene||!Array.isArray(adapter.critical)||typeof adapter.pump!=='function'||typeof adapter.prepareNear!=='function'||typeof adapter.hasNear!=='function'||!adapter.loaded||adapter.loaded.scene!==scene||typeof adapter.loaded.daylight?.update!=='function')throw Error('Resident early art fallback contract incomplete');
 const nodes=new Set(),meshes=new Set(),roles=new Map();for(const r of adapter.critical){if(!CRITICAL_FALLBACK_ROLES.includes(r.role)||roles.has(r.role)||!Array.isArray(r.records)||!r.records.length)throw Error('Critical fallback source role missing/duplicated');
  const keys=new Set();for(const q of r.records){if(typeof q.key!=='string'||!q.key||keys.has(q.key)||typeof q.sha256!=='string'||!/^[0-9a-f]{64}$/.test(q.sha256)||q.shaChecked!==true||q.warmed!==true||nodes.has(q.node)||q.node.userData?.togeResidentRoad)throw Error('Critical fallback binding incomplete '+r.role);const faces=verifyNode(q.node,scene);if(q.faces!==faces)throw Error('Critical fallback face census '+r.role+'/'+q.key);keys.add(q.key);nodes.add(q.node);q.node.traverse(v=>{if(v.isMesh){if(meshes.has(v))throw Error('Critical fallback geometry counted twice');meshes.add(v)}})}roles.set(r.role,r.records)}
 for(const role of CRITICAL_FALLBACK_ROLES)if(!roles.has(role))throw Error('Critical resident fallback absent: '+role);
 if(roles.get('coarse-dsm').length!==154)throw Error('Complete 154-group native coarse DSM fallback required');
 if(!Array.isArray(adapter.roadWarm)||adapter.roadWarm.length!==roads.records.length||roads.records.some(r=>!adapter.roadWarm.some(p=>p.id===r.id&&p.node===r.mesh&&p.sha256===r.sha&&p.warmed===true)))throw Error('Resident visible road warm proof incomplete');
 const keys=new Map();for(const [role,records] of roles)for(const r of records)keys.set(role+':'+r.key,r);
 return Object.freeze({roles,keys,faces:[...roles.entries()].map(([role,records])=>[role,records.reduce((n,r)=>n+r.faces,0)]),totalNodes:nodes.size,ready:true});
}
export function createResidentVisualLifecycle({scene,roads,adapter}){
 const coverage=verifyEarlyFallback({scene,roads,adapter}),pending=[],detail=new Map();let resumePin=null,failed=null,frameN=0;
 function checkNear(pose,proof){if(!finitePose(pose)||!proof||proof.ready!==true||!samePose(proof.pose,pose)||!Array.isArray(proof.keys)||!proof.keys.length||new Set(proof.keys).size!==proof.keys.length||!adapter.hasNear(pose,proof.keys))throw Error('Saved Haruna near visual sectors not prepared');return proof}
 async function prepareResume(pose){if(!finitePose(pose))throw Error('Invalid saved visual position');const p={x:pose.x,z:pose.z,heading:pose.heading};let proof;try{proof=await adapter.prepareNear(p,{pin:true});checkNear(p,proof);if(typeof proof.release!=='function')throw Error('Saved near sector retention token missing')}catch(e){try{proof?.release?.()}catch{}throw e}const old=resumePin;resumePin={pose:p,proof};try{old?.proof.release()}catch(e){failed=String(e?.message??e)}return {pose:p,keys:proof.keys.slice(),ready:true}}
 function assertResume(pose){if(!resumePin||!samePose(pose,resumePin.pose))throw Error('Saved Haruna visual neighborhood not prepared for this pose');checkNear(pose,resumePin.proof);return true}
 function releaseResume(){const p=resumePin;resumePin=null;try{p?.proof.release()}catch(e){failed=String(e?.message??e)}}
 // Root's detail agents may already manage per-sector activation themselves; this
 // optional promotion API makes same-key replacement atomic on a frame boundary.
 // Caller must supply a detached warmed exact-source group and declared old key.
 function stageDetail({key,group,sourceSha,shaChecked,warmed,dispose}){const rec=coverage.keys.get(key);if(!rec||!group?.isObject3D||group.parent||group===scene||typeof sourceSha!=='string'||!/^[0-9a-f]{64}$/.test(sourceSha)||shaChecked!==true||warmed!==true||pending.some(q=>q.key===key)||detail.has(key))throw Error('Invalid same-key visual promotion');let faces=0;group.traverse(o=>{if(o.isLight||o.userData?.togeResidentRoad)throw Error('Detail cannot replace lights or resident road');if(o.isMesh){if(!o.geometry?.index?.isBufferAttribute||!o.geometry.attributes?.position?.count)throw Error('Detail source geometry incomplete');faces+=o.geometry.index.count/3}});if(!faces)throw Error('Empty staged visual detail');pending.push({key,group,sourceSha,dispose,rec,faces});return true}
 function commitNext(){const q=pending.shift();if(!q)return false;const {rec,group,key}=q;if(!descendant(rec.node,scene)||!rec.node.visible)throw Error('Coarse fallback not visible before exact detail promotion');try{group.visible=false;scene.add(group);group.updateMatrixWorld(true);group.visible=true;rec.node.visible=false;detail.set(key,q);return true}catch(e){rec.node.visible=true;group.removeFromParent();throw e}}
 function evictDetail(key){const q=detail.get(key);if(!q)return false;q.rec.node.visible=true;q.group.removeFromParent();detail.delete(key);q.dispose?.(q.group);return true}
 function pump(pose,now){if(!finitePose(pose))return snapshot();const p=resumePin?.pose??pose;try{roads.assertAttached();adapter.pump(p,now);roads.assertAttached();if(pending.length)commitNext();frameN++}catch(e){failed=String(e?.message??e)}return snapshot()}
 function snapshot(){return {ready:coverage.ready,criticalRoles:[...coverage.roles.keys()],coarseGroups:coverage.roles.get('coarse-dsm').length,roadFaces:roads.totalFaces,pendingDetail:pending.length,promotedDetail:detail.size,resumeReady:!!resumePin,resumeKeys:resumePin?.proof.keys.length??0,frames:frameN,error:failed,settingsChanged:false}}
 return Object.freeze({scene,roads,adapter,coverage,prepareResume,assertResume,releaseResume,stageDetail,evictDetail,pump,snapshot});
}
export const EARLY_FALLBACK_CONTRACT=ID;
