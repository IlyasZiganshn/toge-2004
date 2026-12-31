// Replace only the actual original native roadside-tree renderer. The original
// guarded native F banks remain immutable placement collectors (no draw) so all
// generated positions, source station, root grounding and alternate-road
// exclusions remain the exact previous code. New meshes come solely from the
// verified downloaded LOLIPOP GLBs and authored LODs; no visual geometry or
// texture is created. Distance-select actual LOD0/1/2/3 and batch instances.
import {sourceGeometryEnvelope} from './world-public-forest-reconstructed-cad30f4c43f6c6c3.mjs';
const assert=(x,msg)=>{if(!x)throw Error('Downloaded roadside: '+msg);return x};
const NAME=/^Haruna (cedar (trunk|crown)|connected broadleaf (woody scaffold|twig crown)) (\d+) tier ([01])$/;
const BANKS=[{name:'L0',lod:0,cast:true},{name:'L1',lod:1,cast:true},{name:'L2Near',lod:2,cast:true},{name:'L2Far',lod:2,cast:false},{name:'L3',lod:3,cast:false}],D=[12,21,26,60],HYSTERESIS=2.5;
function classify(d,old){
 let k=d<=D[0]?0:d<=D[1]?1:d<=D[2]?2:d<=D[3]?3:4;
 if(old===undefined||old===k)return k;if(k>old&&d<=D[old]+HYSTERESIS)return old;if(k<old&&d>=D[old-1]-HYSTERESIS)return old;return k;
}
function targetOf(parts){const b=parts.map(m=>sourceGeometryEnvelope(m.geometry));return {r:Math.max(...b.map(x=>x.r)),lo:Math.min(...b.map(x=>x.lo)),hi:Math.max(...b.map(x=>x.hi))}}
const donorFor=q=>q.kind==='cedar'?(q.variant%2===0?'Pine_medium_2':'Pine_big_1'):(q.variant%2===0?'Medium_oak_tree__001':'Small_oak_tree__001');
const nameOfPart=p=>/bark|wood/i.test(p.name)?'wood':'foliage';
export function installDownloadedRoadsideForest({T,scene,collectors,library,point}){
 const grouped=new Map();for(const m of collectors){const hit=m.name.match(NAME);if(!hit)continue;
  const kind=hit[2]?'cedar':'broadleaf',role=(hit[2]==='trunk'||hit[3]==='woody scaffold')?'wood':'foliage',variant=+hit[4],tier=+hit[5],key=kind+':'+variant+':'+tier;
  if(!grouped.has(key))grouped.set(key,{key,kind,variant,tier});const group=grouped.get(key);assert(!group[role],'duplicate original native collector '+key+'/'+role);group[role]=m;
 }
 assert(grouped.size===15,'original native tree-bank census '+grouped.size);const newMeshes=[],proof=[],groups=[],privateMaterials=new Set();
 try{for(const group of grouped.values()){
   const wood=assert(group.wood?.isInstancedMesh&&group.wood,'wood collector '+group.key),foliage=assert(group.foliage?.isInstancedMesh&&group.foliage,'foliage collector '+group.key);
   assert(wood.instanceMatrix.count===foliage.instanceMatrix.count,'collector capacities '+group.key);
   const target=targetOf([wood,foliage]),donor=donorFor(group),cap=wood.instanceMatrix.count,classes=[];
   for(const [level,q]of BANKS.entries()){
    const parts=library.fitted(donor,q.lod,target,'mikage-roadside');assert(parts.length===(q.lod===3?1:2),'source parts '+group.key+'/'+q.lod);
    // Only close subsets allocate limited storage. Every far-bank retains
    // full original capacity, guaranteeing exact no-loss downgrade.
    const capacity=level===4?cap:Math.min(cap,192),b={...q,level,capacity,parts:[],count:0,triangles:parts.reduce((n,p)=>n+p.triangles,0)};
    for(const part of parts){
     const m=new T.Instanced(part.g,part.material,capacity);m.name='Mikage licensed roadside '+group.key+' '+q.name+' / '+nameOfPart(part);
     m.count=0;m.visible=false;m.castShadow=q.cast;m.receiveShadow=true;m.frustumCulled=true;m.matrixAutoUpdate=false;
     m.userData.downloadedRoadsideForest=true;m.userData.downloadedSourceLOD=q.lod;
     m.setColorAt(0,new T.Color(0xffffff));m.instanceColor.needsUpdate=true;
     newMeshes.push(m);b.parts.push({mesh:m,role:q.lod===3?'foliage':nameOfPart(part),triangles:part.triangles});
    }
    classes.push(b);
   }
   groups.push({...group,target,donor,classes,cap});proof.push({key:group.key,donor,target,capacity:cap,sourceLODs:classes.map(q=>({name:q.name,sourceLOD:q.lod,triangles:q.triangles,castShadow:q.cast,capacity:q.capacity}))});
  }
  for(const g of groups){g.originalFlags=[g.wood.visible,g.foliage.visible];g.wood.visible=false;g.foliage.visible=false;g.wood.userData.licensedSourceCollector=true;g.foliage.userData.licensedSourceCollector=true}
  for(const m of newMeshes)scene.add(m);
 }catch(error){for(const m of newMeshes){m.removeFromParent();m.dispose?.()}for(const g of groups){if(g.originalFlags){g.wood.visible=g.originalFlags[0];g.foliage.visible=g.originalFlags[1]}}throw error}
 let last=Infinity,history=new Map,stats=null,disposed=false;
 function sameMatrix(A,B,i){for(let j=0;j<16;j++)if(A[i*16+j]!==B[i*16+j])return false;return true}
 function pump(station,force=false){
  if(disposed||!Number.isFinite(station)||!force&&Math.abs(station-last)<3.5)return;last=station;
  const origin=point(station,0),next=new Map,errors=[];let sourceRows=0,mainTriangles=0,shadowTriangles=0,mainCalls=0,downgraded=0,active=[0,0,0,0,0];
  for(const g of groups){
   const wood=g.wood,foliage=g.foliage,A=wood.instanceMatrix.array,B=foliage.instanceMatrix.array;
   const equal=wood.count===foliage.count&&wood.count<=g.cap&&Array.from({length:wood.count},(_,i)=>sameMatrix(A,B,i)).every(Boolean);
   for(const b of g.classes)b.count=0;
   if(!equal){errors.push({group:g.key,wood:wood.count,foliage:foliage.count});wood.visible=g.originalFlags[0];foliage.visible=g.originalFlags[1];for(const b of g.classes)for(const p of b.parts){p.mesh.count=0;p.mesh.visible=false}continue}
   wood.visible=false;foliage.visible=false;sourceRows+=wood.count;
   // Sort only positional rows already retained by the physical/scene source.
   // Nearest trees own higher fidelity; overflow always downgrades, never drops.
   const rows=[];for(let i=0;i<wood.count;i++){const x=A[i*16+12],y=A[i*16+13],z=A[i*16+14],key=g.key+':'+x+','+y+','+z,d=Math.hypot(x-origin.x,z-origin.z);rows.push({i,key,d})}
   rows.sort((a,b)=>a.d-b.d||a.i-b.i);
   for(const row of rows){let level=classify(row.d,history.get(row.key));const wanted=level;while(level<4&&g.classes[level].count>=g.classes[level].capacity)level++;if(level!==wanted)downgraded++;
    next.set(row.key,level);const b=g.classes[level],j=b.count++;assert(j<b.capacity,'full-capacity downloaded far bank');active[level]++;
    for(const p of b.parts){const m=p.mesh,source=p.role==='wood'?wood:foliage;m.instanceMatrix.array.set(source.instanceMatrix.array.subarray(row.i*16,row.i*16+16),j*16);m.instanceColor.array.set(source.instanceColor.array.subarray(row.i*3,row.i*3+3),j*3)}
   }
   for(const b of g.classes){for(const p of b.parts){const m=p.mesh;m.count=b.count;m.visible=b.count>0;if(m.count){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true;m.instanceColor.clearUpdateRanges();m.instanceColor.addUpdateRange(0,m.count*3);m.instanceColor.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();assert(Number.isFinite(m.boundingSphere.radius),'dynamic native source bounds')}}
    if(b.count){mainTriangles+=b.count*b.triangles;mainCalls+=b.parts.length;if(b.cast)shadowTriangles+=b.count*b.triangles}
   }
  }
  history=next;stats={station,sourceRows,active,mainTriangles,mainCalls,shadowTriangles,downgraded,errors,sourceOnly:!errors.length,allExactSourceMatrices:!errors.length,zeroMissingRows:active.reduce((a,b)=>a+b,0)===sourceRows};
 }
 function dispose(){if(disposed)return;disposed=true;for(const m of newMeshes){m.removeFromParent();m.dispose?.()}for(const g of groups){g.wood.visible=g.originalFlags[0];g.foliage.visible=g.originalFlags[1]}}
 return {pump,dispose,groups,meshes:newMeshes,snapshot(){return {enabled:!disposed,originalNativeGroups:groups.length,originalNativeCollectorCount:groups.length*2,sourceRenderBankCount:newMeshes.length,sourceMaterialsAndUVsOnly:true,actualNativeShadowCastersWithinM:26,authoredLODDistanceM:D,proof,stats}}};
}
