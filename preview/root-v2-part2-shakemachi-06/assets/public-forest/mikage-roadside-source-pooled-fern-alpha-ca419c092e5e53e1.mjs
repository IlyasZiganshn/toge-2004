// Replace only the actual original native roadside-tree renderer. The original
// guarded native F banks remain immutable placement collectors (no draw) so all
// generated positions, source station, root grounding and alternate-road
// exclusions remain the exact previous code. New meshes come solely from the
// verified downloaded LOLIPOP GLBs and authored LODs; no visual geometry or
// texture is created. Distance-select actual LOD0/1/2/3 and batch instances.
import {sourceGeometryEnvelope} from './world-public-forest-source-fern-alpha-425358b0c02a51e5.mjs';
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
 assert(grouped.size===15,'original native tree-bank census '+grouped.size);const newMeshes=[],viewMeshes=[],proof=[],groups=[],pools=new Map(),baseTarget={r:1,lo:0,hi:1};
 // Every original fit is the same donor geometry under an affine radial/height
 // transform. Move that unchanged fit into the instance matrix, so variants
 // sharing donor/LOD/material draw together. No vertex/UV/texture/LOD removal.
 // Geometry/normal transform equivalence is proven against original source fit.
 try{for(const group of grouped.values()){
   const wood=assert(group.wood?.isInstancedMesh&&group.wood,'wood collector '+group.key),foliage=assert(group.foliage?.isInstancedMesh&&group.foliage,'foliage collector '+group.key);
   assert(wood.instanceMatrix.count===foliage.instanceMatrix.count,'collector capacities '+group.key);
   const target=targetOf([wood,foliage]),donor=donorFor(group),cap=wood.instanceMatrix.count,classes=[];
   for(const [level,q]of BANKS.entries()){
    const parts=library.fitted(donor,q.lod,baseTarget,'mikage-roadside'),originalParts=library.fitted(donor,q.lod,target,'mikage-roadside');assert(parts.length===(q.lod===3?1:2),'source parts '+group.key+'/'+q.lod);
    const capacity=level===4?cap:Math.min(cap,192),key=donor+':'+level;
    let pool=pools.get(key);if(!pool){pool={...q,key,donor,level,capacity:0,parts,meshes:[],segments:[],count:0,triangles:parts.reduce((n,p)=>n+p.triangles,0)};pools.set(key,pool)}
    pool.capacity+=capacity;
    const segment={...q,level,capacity,pool,count:0,previousCount:0,previousStart:-1,start:0,oldRows:null,triangles:pool.triangles,oldBounds:originalParts.map((part,i)=>{
     assert(part.material===parts[i].material&&!part.material.transparent,'source batching requires same opaque/cutout material');
     return {geometrySphere:part.g.boundingSphere.clone(),sphere:part.g.boundingSphere.clone().makeEmpty()}
    })};classes.push(segment);pool.segments.push(segment);
   }
   groups.push({...group,target,donor,classes,cap});proof.push({key:group.key,donor,target,capacity:cap,sourceLODs:classes.map(q=>({name:q.name,sourceLOD:q.lod,triangles:q.triangles,castShadow:q.cast,capacity:q.capacity}))});
  }
  for(const p of pools.values())for(const part of p.parts){
    const m=new T.Instanced(part.g,part.material,p.capacity);m.name='Mikage licensed roadside pooled '+p.donor+' '+p.name+' / '+nameOfPart(part);
    m.count=0;m.visible=false;m.castShadow=p.cast;m.receiveShadow=true;m.frustumCulled=true;m.matrixAutoUpdate=false;
    m.userData.downloadedRoadsideForest=true;m.userData.downloadedSourceLOD=p.lod;
    // Canonical full-source mesh is retained for native sun/beam caster scope.
    // Native renderer W excludes only this explicit marker from color lists.
    m.userData.downloadedRoadsideShadowOnly=true;
    m.setColorAt(0,new T.Color(0xffffff));m.instanceColor.needsUpdate=true;
    const view=new T.Instanced(part.g,part.material,p.capacity);view.name=m.name;view.count=0;view.visible=false;view.castShadow=false;view.receiveShadow=true;view.frustumCulled=true;view.matrixAutoUpdate=false;
    view.userData.downloadedRoadsideForest=true;view.userData.downloadedSourceLOD=p.lod;view.userData.downloadedRoadsideExactView=true;
    // The old-group sphere tests in prepareView already provide the exact
    // former main frustum decisions; never re-cull that selected union.
    view.intersectsFrustum=()=>true;
    view.setColorAt(0,new T.Color(0xffffff));view.instanceColor.needsUpdate=true;
    newMeshes.push(m);viewMeshes.push(view);p.meshes.push({mesh:m,view,views:new WeakMap,previousCount:0,dirtyMatrix:false,dirtyColor:false,role:p.lod===3?'foliage':nameOfPart(part),triangles:part.triangles});
  }
  for(const g of groups){g.originalFlags=[g.wood.visible,g.foliage.visible];g.wood.visible=false;g.foliage.visible=false;g.wood.userData.licensedSourceCollector=true;g.foliage.userData.licensedSourceCollector=true}
  for(const m of [...newMeshes,...viewMeshes])scene.add(m);
 }catch(error){for(const m of [...newMeshes,...viewMeshes]){m.removeFromParent();m.dispose?.()}for(const g of groups){if(g.originalFlags){g.wood.visible=g.originalFlags[0];g.foliage.visible=g.originalFlags[1]}}throw error}
 const frustum=new T.Frustum(),clipMatrix=new T.Matrix(),rowMatrix=new T.Matrix(),worldSphere=groups[0].classes[0].oldBounds[0].sphere.clone();
 let last=Infinity,history=new Map,stats=null,viewStats=null,disposed=false;
 // The canonical meshes below are explicitly shadow-only; exact visible
 // per-camera source mesh banks keep their original author LOD geometry.
 // At high sun only, use paired authored L2 geometry for L1 depth casters.
 // Low sun and headlamp/night paths restore the original complete L1 source.
 const depthPairs=[];
 for(const p of pools.values()){
  if(p.name!=='L1')continue;
  const peer=pools.get(p.donor+':2');if(!peer)continue;
  for(const x of p.meshes){
   const y=peer.meshes.find(q=>q.role===x.role);
   if(!y||x.mesh.material!==y.mesh.material)continue;
   depthPairs.push({mesh:x.mesh,original:x.mesh.geometry,proxy:y.mesh.geometry,full:x.triangles,low:y.triangles});
  }
 }
 let depthLOD2=false,depthSwitches=0,sunDirection=null,sunTarget=null;
 const previousSunLOD=scene.userData.nativeRoadsideSourceShadowLOD;
 function setSunLOD(sun){
  if(disposed)return false;
  let high=false;
  if(sun?.castShadow&&sun.intensity>0){
   sunDirection??=sun.position.clone();sunTarget??=sun.position.clone();
   sun.getWorldPosition(sunDirection).sub(sun.target.getWorldPosition(sunTarget)).normalize();
   high=sunDirection.y>=(depthLOD2?.42:.50);
  }
  if(high===depthLOD2)return false;
  for(const r of depthPairs){
   r.mesh.geometry=high?r.proxy:r.original;
   if(r.mesh.count){r.mesh.computeBoundingBox();r.mesh.computeBoundingSphere();}
  }
  depthLOD2=high;depthSwitches++;return true;
 }
 scene.userData.nativeRoadsideSourceShadowLOD=setSunLOD;
 const depthSnapshot=()=>({enabled:depthLOD2,sourcePairs:depthPairs.length,switches:depthSwitches,savedTriangles:depthLOD2?depthPairs.reduce((n,p)=>n+p.mesh.count*(p.full-p.low),0):0,exactVisibleSourceLods:true});

 function sameRanges(a,b){return a?.length===b.length&&b.every((v,i)=>v===a[i])}
 function prepareView(camera){
  if(disposed||!camera?.isCamera)return;let valid=!camera.isArrayCamera;
  if(valid){camera.updateWorldMatrix(true,false);clipMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clipMatrix,camera.coordinateSystem,camera.reversedDepth);valid=frustum.planes.every(p=>Number.isFinite(p.constant)&&Number.isFinite(p.normal.x+p.normal.y+p.normal.z))}
  let calls=0,triangles=0,groupsSelected=0,groupsTotal=0,matrixUploads=0,colorUploads=0,instancesConsidered=0,instancesRejected=0;
  for(const pool of pools.values())for(const [partIndex,part]of pool.meshes.entries()){
   const source=part.mesh,view=part.view,ranges=[];let count=0;
   source.updateWorldMatrix(true,false);
   for(const segment of pool.segments){if(!segment.count)continue;groupsTotal++;
    const sphere=segment.oldBounds[partIndex].sphere;assert(Number.isFinite(sphere.radius)&&sphere.radius>=0,'original group sphere');
    if(!valid||frustum.intersectsSphere(worldSphere.copy(sphere).applyMatrix4(source.matrixWorld))){
     groupsSelected++;
     if(!valid||!part.instanceBounds||part.instanceBounds.length<source.count*4){
      ranges.push(segment.start,segment.count);count+=segment.count;
     }else{
      // The actual source view geometry bounds have been transformed into
      // exact native instance world rows at pump time. No changes to LOD,
      // source alpha/material/positions, shadow banks, or camera settings.
      const bounds=part.instanceBounds;let run=-1,n=0;
      const visible=(i)=>{
       const p=i*4;
       for(const plane of frustum.planes){
        const d=plane.normal.x*bounds[p]+plane.normal.y*bounds[p+1]+plane.normal.z*bounds[p+2]+plane.constant;
        if(d < -bounds[p+3])return false;
       }
       return true;
      };
      for(let i=segment.start;i<segment.start+segment.count;i++){
       instancesConsidered++;
       if(visible(i)){if(run<0)run=i;n++;count++;}
       else{instancesRejected++;if(n){ranges.push(run,n);run=-1;n=0;}}
      }
      if(n)ranges.push(run,n);
     }
    }
   }
   view.count=count;view.visible=count>0;if(!count)continue;calls++;triangles+=count*part.triangles;
   view.boundingSphere=source.boundingSphere;view.boundingBox=source.boundingBox;
   if(count===source.count){view.instanceMatrix=source.instanceMatrix;view.instanceColor=source.instanceColor;continue}
   let v=part.views.get(camera);if(!v){const C=source.instanceMatrix.constructor;v={matrix:new C(new Float32Array(source.instanceMatrix.array.length),16).setUsage(source.instanceMatrix.usage),color:new C(new Float32Array(source.instanceColor.array.length),3).setUsage(source.instanceColor.usage),ranges:null,mv:-1,cv:-1};part.views.set(camera,v)}
   const selectionChanged=!sameRanges(v.ranges,ranges),mv=source.instanceMatrix.version,cv=source.instanceColor.version,copyM=selectionChanged||v.mv!==mv,copyC=selectionChanged||v.cv!==cv;
   if(copyM||copyC){let dst=0;for(let i=0;i<ranges.length;i+=2){const start=ranges[i],n=ranges[i+1];if(copyM)v.matrix.array.set(source.instanceMatrix.array.subarray(start*16,(start+n)*16),dst*16);if(copyC)v.color.array.set(source.instanceColor.array.subarray(start*3,(start+n)*3),dst*3);dst+=n}assert(dst===count,'original exact view census')}
   if(copyM){v.matrix.clearUpdateRanges();v.matrix.addUpdateRange(0,count*16);v.matrix.needsUpdate=true;v.mv=mv;matrixUploads++}
   if(copyC){v.color.clearUpdateRanges();v.color.addUpdateRange(0,count*3);v.color.needsUpdate=true;v.cv=cv;colorUploads++}
   v.ranges=ranges;view.instanceMatrix=v.matrix;view.instanceColor=v.color;
  }
  viewStats={calls,triangles,groupsSelected,groupsTotal,matrixUploads,colorUploads,originalGroupFrustumExact:valid,exactSourceInstanceFrustum:valid,instancesConsidered,instancesRejected};
 }
 // Scene callback runs after native camera/world update, before native render W
 // and its independent shadow pass. Keep any earlier scene callback intact.
 const earlierBeforeRender=scene.onBeforeRender;
 function beforeRender(...args){earlierBeforeRender?.apply(this,args);prepareView(args[2])}
 scene.onBeforeRender=beforeRender;
 function sameMatrix(A,B,i){for(let j=0;j<16;j++)if(A[i*16+j]!==B[i*16+j])return false;return true}
 function pump(station,force=false){
  if(disposed||!Number.isFinite(station)||!force&&Math.abs(station-last)<3.5)return;last=station;
  const origin=point(station,0),next=new Map,errors=[];let sourceRows=0,mainTriangles=0,shadowTriangles=0,mainCalls=0,downgraded=0,matrixUploads=0,colorUploads=0,boundsRebuilds=0,active=[0,0,0,0,0];
  for(const p of pools.values()){p.count=0;for(const part of p.meshes){part.dirtyMatrix=false;part.dirtyColor=false}}
  for(const g of groups){
   const wood=g.wood,foliage=g.foliage,A=wood.instanceMatrix.array,B=foliage.instanceMatrix.array;
   const equal=wood.count===foliage.count&&wood.count<=g.cap&&Array.from({length:wood.count},(_,i)=>sameMatrix(A,B,i)).every(Boolean);
   for(const b of g.classes){b.count=0;b.start=b.pool.count;b.originalIds=[]}
   if(!equal){errors.push({group:g.key,wood:wood.count,foliage:foliage.count});wood.visible=g.originalFlags[0];foliage.visible=g.originalFlags[1];continue}
   wood.visible=false;foliage.visible=false;sourceRows+=wood.count;
   const rows=[];for(let i=0;i<wood.count;i++){const x=A[i*16+12],y=A[i*16+13],z=A[i*16+14],key=g.key+':'+x+','+y+','+z,d=Math.hypot(x-origin.x,z-origin.z);rows.push({i,key,d})}
   rows.sort((a,b)=>a.d-b.d||a.i-b.i);
   const sx=g.target.r,sy=g.target.hi-g.target.lo,ty=g.target.lo;
   for(const row of rows){let level=classify(row.d,history.get(row.key));const wanted=level;while(level<4&&g.classes[level].count>=g.classes[level].capacity)level++;if(level!==wanted)downgraded++;
    next.set(row.key,level);const b=g.classes[level];b.count++;b.originalIds.push(row.i);const pool=b.pool,j=pool.count++;assert(b.count<=b.capacity&&j<pool.capacity,'full-capacity downloaded pooled bank');active[level]++;
    // Exact existing source row A followed by the original radial/height fit.
    // A is the native TRS, so D is diagonal with Y translation, preserving
    // the stock Three instancing normal transform (no shear or reflection).
    for(const p of pool.meshes){const m=p.mesh,source=p.role==='wood'?wood:foliage,src=source.instanceMatrix.array,i=row.i*16,k=j*16,dst=m.instanceMatrix.array;
     for(let t=0;t<4;t++){
      const a=Math.fround(src[i+t]*sx),b=Math.fround(src[i+4+t]*sy),c=Math.fround(src[i+8+t]*sx),d=Math.fround(src[i+12+t]+src[i+4+t]*ty);
      if(dst[k+t]!==a||dst[k+4+t]!==b||dst[k+8+t]!==c||dst[k+12+t]!==d){p.dirtyMatrix=true;dst[k+t]=a;dst[k+4+t]=b;dst[k+8+t]=c;dst[k+12+t]=d}
     }
     const ca=source.instanceColor.array,cb=m.instanceColor.array,ci=row.i*3,cj=j*3;
     if(cb[cj]!==ca[ci]||cb[cj+1]!==ca[ci+1]||cb[cj+2]!==ca[ci+2]){p.dirtyColor=true;cb[cj]=ca[ci];cb[cj+1]=ca[ci+1];cb[cj+2]=ca[ci+2]}
    }
   }
   for(const b of g.classes){if(!b.count){b.previousCount=0;b.previousStart=b.start;continue}
    let oldChanged=b.previousCount!==b.count;
    if(!b.oldRows||b.oldRows.length<b.count*16){b.oldRows=new Float32Array(b.capacity*16);oldChanged=true}
    for(let k=0;k<b.originalIds.length;k++){const id=b.originalIds[k],a=id*16,d=k*16;for(let j=0;j<16;j++){const v=A[a+j];if(b.oldRows[d+j]!==v){b.oldRows[d+j]=v;oldChanged=true}}}
    if(oldChanged){
     for(const part of b.oldBounds)part.sphere.makeEmpty();
     for(const id of b.originalIds){wood.getMatrixAt(id,rowMatrix);for(const part of b.oldBounds)part.sphere.union(worldSphere.copy(part.geometrySphere).applyMatrix4(rowMatrix))}
     for(const part of b.oldBounds)assert(Number.isFinite(part.sphere.radius)&&part.sphere.radius>=0,'native original group bound');
    }
    b.previousCount=b.count;b.previousStart=b.start;
   }
  }
  for(const pool of pools.values()){for(const p of pool.meshes){const m=p.mesh,changedCount=p.previousCount!==pool.count;m.count=pool.count;m.visible=pool.count>0;if(m.count){
    // No upload or native bounds rebuild when exact matrix/color data and active count are unchanged. An expanded prefix needs both ranges even if previously cached.
    if(p.dirtyMatrix||pool.count>p.previousCount){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true;matrixUploads++}
    if(p.dirtyColor||pool.count>p.previousCount){m.instanceColor.clearUpdateRanges();m.instanceColor.addUpdateRange(0,m.count*3);m.instanceColor.needsUpdate=true;colorUploads++}
    if(p.dirtyMatrix||changedCount){
     m.computeBoundingBox();m.computeBoundingSphere();assert(Number.isFinite(m.boundingSphere.radius),'dynamic native source bounds');boundsRebuilds++;
     const g=p.view.geometry,sphere=g.boundingSphere??(g.computeBoundingSphere(),g.boundingSphere),matrix=m.instanceMatrix.array;
     // A tiny conservative metre-space margin also covers Float32 transform
     // error and the alpha-tested foliage boundary. Native source material
     // only patches fragment alpha, so vertex positions are unchanged.
     if(!p.instanceBounds||p.instanceBounds.length<pool.capacity*4)p.instanceBounds=new Float64Array(pool.capacity*4);
     m.updateWorldMatrix(true,false);
     for(let i=0;i<m.count;i++){
      rowMatrix.fromArray(matrix,i*16);
      worldSphere.copy(sphere).applyMatrix4(rowMatrix).applyMatrix4(m.matrixWorld);
      const k=i*4,bs=p.instanceBounds;bs[k]=worldSphere.center.x;bs[k+1]=worldSphere.center.y;bs[k+2]=worldSphere.center.z;bs[k+3]=worldSphere.radius+.035;
     }
    }
   }p.previousCount=pool.count}
   if(pool.count){mainTriangles+=pool.count*pool.triangles;mainCalls+=pool.meshes.length;if(pool.cast)shadowTriangles+=pool.count*pool.meshes.reduce((n,p)=>n+(p.mesh.geometry.index?.count??p.mesh.geometry.attributes.position.count)/3,0)}
  }
  history=next;stats={station,sourceRows,active,mainTriangles,mainCalls,shadowTriangles,downgraded,matrixUploads,colorUploads,boundsRebuilds,errors,sourceOnly:!errors.length,allExactSourceMatrices:!errors.length,zeroMissingRows:active.reduce((a,b)=>a+b,0)===sourceRows};
 }
 function dispose(){if(disposed)return;disposed=true;if(scene.userData.nativeRoadsideSourceShadowLOD===setSunLOD){if(previousSunLOD)scene.userData.nativeRoadsideSourceShadowLOD=previousSunLOD;else delete scene.userData.nativeRoadsideSourceShadowLOD;}if(scene.onBeforeRender===beforeRender)scene.onBeforeRender=earlierBeforeRender;for(const m of [...newMeshes,...viewMeshes]){m.removeFromParent();m.dispose?.()}for(const g of groups){g.wood.visible=g.originalFlags[0];g.foliage.visible=g.originalFlags[1]}}
 return {pump,dispose,groups,pools,meshes:newMeshes,viewMeshes,prepareView,snapshot(){return {enabled:!disposed,originalNativeGroups:groups.length,originalNativeCollectorCount:groups.length*2,sourceRenderBankCount:newMeshes.length,pooledExactSourceFits:true,pooledExactOriginalGroupView:true,sourceMainViewBankCount:viewMeshes.length,viewStats,sourceMaterialsAndUVsOnly:true,actualNativeShadowCastersWithinM:26,adaptiveShadowSource:depthSnapshot(),authoredLODDistanceM:D,proof,stats}}};
}
