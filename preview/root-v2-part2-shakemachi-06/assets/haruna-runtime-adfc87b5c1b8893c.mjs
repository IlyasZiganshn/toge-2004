// All survey sectors share regional coordinates, including the GSI inserts.
// Reuse the existing scanned soil and vertex colours. No new render passes.
export function summerGround(material){
 const previous=material.onBeforeCompile;
 const key=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+'|haruna-summer-soil-1';
 material.onBeforeCompile=function(sh,renderer){
  previous.call(this,sh,renderer);
  sh.vertexShader='varying vec3 soilPoint;varying float soilUp;\n'+sh.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nsoilPoint=position;soilUp=abs(normal.y);');
  sh.fragmentShader='varying vec3 soilPoint;varying float soilUp;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    #ifdef USE_MAP
    // Rotate the second sample to interrupt aligned seams on the 5 m chart.
    vec2 groundXZ=soilPoint.xz;
    vec2 chart=mat2(.8,.6,-.6,.8)*groundXZ;
    vec3 coarse=texture2D(map,chart*.044).rgb;
    float moisture=smoothstep(.035,.25,dot(coarse,vec3(.28,.57,.15)));
    float coverage=smoothstep(.56,.95,soilUp+.16*(moisture-.5));
    float detail=dot(diffuseColor.rgb,vec3(.25,.62,.13));
    vec3 grass=detail*mix(vec3(.56,.83,.27),vec3(.76,1.22,.46),moisture);
    vec3 mineral=mix(diffuseColor.rgb,coarse*.35,.28);
    diffuseColor.rgb=mix(mineral,grass,coverage*.87);
    #endif
  `);
 };
 return material;
}
export function markingMaterial(T){
 const material=new T.Material({vertexColors:true,roughness:.83,side:2,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 material.customProgramCacheKey=()=> 'haruna-paint-granules-1';
 material.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec2 paintXZ;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaintXZ=position.xz;');
  sh.fragmentShader='varying vec2 paintXZ;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 grainCoord=paintXZ*67.;
    float grainAtten=1.-smoothstep(.38,1.7,length(fwidth(grainCoord)));
    vec3 granule=fract(floor(grainCoord).xyx*vec3(.1031,.1030,.0973));
    granule+=dot(granule,granule.yzx+33.33);
    float grit=fract((granule.x+granule.y)*granule.z);
    float exposed=grainAtten*smoothstep(.79,.99,grit);
    diffuseColor.rgb*=.84-.43*exposed;
  `);
 };
 if(T.regionalRetroPaint)T.regionalRetroPaint(material);
 return material;
}

import {installMeasuredSlope} from './terrain-detail/gsi-south-slope-94e59f715ff8060d.mjs';
import {installForestCut} from './terrain-detail/forest-cut-a80bff1c1e9233a3.mjs';
import {installLowerBend} from './terrain-detail/lake-lower-bend-72ea0428fba78327.mjs';
import {installVergeWear} from './terrain-detail/verge-wear-e21026d414a974f8.mjs';
import {installForestSurface} from './terrain-detail/forest-surface-68d24b6f6355510c.mjs';
import {installLakeSurface} from './terrain-detail/lake-surface-81a92652830511be.mjs';
import {installForkEdge} from './terrain-detail/fork-edge-123070958aa0bdd0.mjs';
import {installUpperEntrance as installLakeBend} from './terrain-detail/lake-upper-entrance-a5aa0e3ab2284cba.mjs';
import {installResidences} from './residences.mjs';
import {installServiceFrontage} from './shrine-service-frontage-a94e52752bebed20.mjs';
import {installMuseumCue} from './museum-cue-9f4af6cc843fb846.mjs';
import {installSurfaceSectors} from './surface-sectors.mjs';
import {loadGsiSurface,installGsiSurface} from './gsi-right-surface.mjs';
import {loadGsiHabitat,installGsiHabitat} from './gsi-woodland-substrate.mjs';
// Alternate region in the existing game's renderer, cockpit and native AE86
// dynamics. Inactive until selected; original course, save and assets untouched.
import {planNorthTurn,attachNorthTurn} from './north-turn-45833d23af562344.mjs';
import {planSouthTurn,attachSouthTurn} from './terrain-detail/south-turn-f401ea0241175aa6.mjs';
import {captureShrineSoilBinding,authorizeShrineSoilBinding,attachShrineParking} from './terrain-detail/shrine-parking-d12b92ebb03d3d7f.mjs';
import {continuityMetadata,continuityLabels,shrineReturnCue} from './continuity-metadata-81529a539d1a5154.mjs';
import {buildJunction,spawnPose,driveStep,footprint} from './haruna-network-773c954f951bef58.mjs';
import {makeHarunaRing,REGION_KEY,RING_KEY} from './haruna-ring-0822d145bc3f66e2.mjs';
import {buildTerrainDetail,bridgeSkirtBurial} from './terrain-detail/terrain-detail.mjs';
import {createBridge} from './bridge/bridge.mjs';
import {buildEcology,loadEcologyAssets} from './ecology/ecology.mjs';
import {buildExtensionGround} from './world06-ground.mjs';
import {installLakeLot} from './environment/lake-lot.mjs';
import {roadStations,loadRoadScans,scannedRoadMaterial} from './road-scans.mjs';
import {loadCorridorMesh,installCorridorBatters} from './terrain-detail/corridor-resource.mjs';
import {loadPostOffice,installPostOffice} from './terrain-detail/haruna-post-office-55db0cb395dd28fb.mjs';
import {loadHarunaBusStop,installHarunaBusStop} from './terrain-detail/haruna-old-bus-stop-784bdc80ac9360da.mjs';
import {buildDaylight} from './haruna-daylight.mjs';
import {createLake} from './lake/haruna-lake.mjs';
import {makeRegionalRecovery,makeRecoveryOverlay} from './region-recovery.mjs';
import {installRoadEdge,roadEdgeBlocked} from './route33-edge.mjs';
import {installReflectors} from './road-detail/reflectors-b5ddc401d678f9a0.mjs';
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const url=k=>new URL('./'+k,import.meta.url).href;
const json=async k=>{const res=await fetch(url(k));if(!res.ok)throw Error(k+' HTTP '+res.status);return res.json()};
function triGeo(T,pos,idx,uv,col){const g=new T.Geometry();g.setAttribute('position',new T.Attr(pos,3));if(uv){g.setAttribute('uv',new T.Attr(uv,2));g.setAttribute('uv1',new T.Attr(uv,2))}if(col)g.setAttribute('color',new T.Attr(col,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g}
export function terrainSample(g,x,z){
 const ix=clip((x-g.x0)/g.step,0,g.cols-1.0000001),iy=clip((-z-g.n0)/g.step,0,g.rows-1.0000001),i=Math.floor(ix),j=Math.floor(iy),sx=ix-i,sy=iy-j;
 const a=g.heights,off=j*g.cols+i;return (1-sy)*((1-sx)*a[off]+sx*a[off+1])+sy*((1-sx)*a[off+g.cols]+sx*a[off+g.cols+1]);
}
export function buildGround(net,grid){
 if(!(grid.cols>=2&&grid.rows>=2&&grid.step>0&&grid.heights?.length===grid.rows*grid.cols&&grid.heights.every(Number.isFinite)))throw Error('Incomplete measured terrain');
 // Continuous interpolant for the bounded DSM. Near-road grading is an
 // explicit mesh adaptation, not extra DEM precision. Flatten conservatively
 // below nearby pavement, then join using a vertical cut/fill face at shoulder.
 const pos=[],idx=[],uv=[],col=[],step=Math.min(6,grid.step),dx=(grid.cols-1)*grid.step,dn=(grid.rows-1)*grid.step,nx=Math.ceil(dx/step)+1,ny=Math.ceil(dn/step)+1;
 if(nx*ny>600000)throw Error('Region exceeds pilot geometry bound');
 const near=new Set();for(const t of net.triangles){for(let i=Math.floor((Math.min(t.A[0],t.B[0],t.C[0])-10)/12);i<=Math.floor((Math.max(t.A[0],t.B[0],t.C[0])+10)/12);i++)for(let j=Math.floor((Math.min(t.A[2],t.B[2],t.C[2])-10)/12);j<=Math.floor((Math.max(t.A[2],t.B[2],t.C[2])+10)/12);j++)near.add(i+','+j)}
 const surface=(x,z)=>{const h=grid.sourceAt?grid.sourceAt(x,z):terrainSample(grid,x,z);if(!near.has(Math.floor(x/12)+','+Math.floor(z/12)))return h;let upper=Infinity;
 for(let oz=-9;oz<=9;oz+=3)for(let ox=-9;ox<=9;ox+=3){let t=net.hit(x+ox,z+oz);if(t)upper=Math.min(upper,t.y-.32)}
 return Math.min(h,upper)};
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
 const x=grid.x0+dx*i/(nx-1),z=-grid.n0-dn*j/(ny-1),y=surface(x,z);
 pos.push(x,y,z);uv.push(x/5,-z/5);
 const tint=.85+.055*Math.sin(x*.15+z*.11)+.045*Math.sin(x*.037-z*.093);col.push(.49*tint,.61*tint,.43*tint);
 if(i+1<nx&&j+1<ny){const a=j*nx+i;idx.push(a,a+1,a+nx+1,a,a+nx+1,a+nx)}
 }
 const at=(x,z)=>{const ix=clip((x-grid.x0)*(nx-1)/dx,0,nx-1.0000001),iy=clip((-z-grid.n0)*(ny-1)/dn,0,ny-1.0000001),i=Math.floor(ix),j=Math.floor(iy),u=ix-i,v=iy-j,o=j*nx+i;
 const h=n=>pos[3*n+1];return u>=v?h(o)*(1-u)+h(o+1)*(u-v)+h(o+nx+1)*v:h(o)*(1-v)+h(o+nx)*(v-u)+h(o+nx+1)*u};
 return {pos,idx,uv,col,at};
}
function addTerrainAndRoad(T,scene,net,grid,bridge,lake,pavement){
 const mesh=(g,m,name)=>{const o=new T.Mesh(g,m);o.name=name;o.receiveShadow=true;scene.add(o);return o};
 const asphalt=scannedRoadMaterial(T,pavement);
 const earth=summerGround(new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98}));
 const verge=new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98,side:2});
 const batches=[[],[]];for(let i=0;i<net.slots.length;i++)batches[net.slots[i]].push(...net.indices.slice(3*i,3*i+3));
 const road=triGeo(T,net.positions,batches[0].concat(batches[1]),net.uv,net.colors);road.setAttribute('roadStation',new T.Attr(roadStations(net),4));road.addGroup(0,batches[0].length,0);road.addGroup(batches[0].length,batches[1].length,1)
 mesh(road,[asphalt,verge],'Shakemachi 33/126/28 — connected road contact triangles');
 const ground=buildExtensionGround(net,grid,bridge,buildGround,terrainSample);
 for(const tile of ground.tiles){const g=tile.ground;lake.conditionGround(g);mesh(triGeo(T,g.pos,g.idx,g.uv,g.col),earth,'Shakemachi survey DSM / road-adjusted cut and fill'+(tile.id==='legacy'?'':' '+tile.id))}
 // Join exposed edges of rendered pavement to the exact ground-mesh surface,
 // not to a different sampling resolution; internal edges have two owners.
 const boundaries=new Map(),idx=net.indices;
 for(let t=0;t<idx.length;t+=3)for(let e=0;e<3;e++){const a=idx[t+e],b=idx[t+(e+1)%3],k=Math.min(a,b)+':'+Math.max(a,b);if(boundaries.has(k))boundaries.delete(k);else boundaries.set(k,[a,b,net.triangles[t/3].id])}
 const sp=[],si=[],su=[],sc=[];
 for(const [i,j,roadId] of boundaries.values()){const baseBury=roadId==='r28east'||roadId==='shore-circuit'||roadId==='shore-west'?.20:.05;const A=net.positions.slice(i*3,i*3+3),B=net.positions.slice(j*3,j*3+3);const bury=bridgeSkirtBurial(roadId,A,B,bridge,baseBury,ground);const lerp=t=>A.map((v,k)=>v+(B[k]-v)*t);for(const [t0,t1] of bridge.solidEdgeIntervals(A[0],A[2],B[0],B[2])){const a=lerp(t0),b=lerp(t1),aa=[a[0],Math.min(a[1]-bury,ground.at(a[0],a[2])-bury),a[2]],bb=[b[0],Math.min(b[1]-bury,ground.at(b[0],b[2])-bury),b[2]],off=sp.length/3;
 for(let p of[a,b,bb,aa]){sp.push(...p);su.push((p[0]+p[2])/3,p[1]/3);sc.push(.64,.58,.50)}si.push(off,off+1,off+2,off,off+2,off+3)}}
 mesh(triGeo(T,sp,si,su,sc),verge,'Shoulder / terrain seams');
 const mp=[],mi=[],mc=[];for(const m of net.marks){for(const v of m.p){mi.push(mi.length);mp.push(v[0],v[1]+.014,v[2]);mc.push(...m.color)}}
 mesh(triGeo(T,mp,mi,null,mc),markingMaterial(T),'Modelled lane markings / widths estimated');
 return ground;
}
export function planHouse(net,ground){
 // Asset is a fictional period-informed frontage, not a mapped real inn.
 const a=net.byId.shrine;let best;
 for(let s=Math.min(a.length-20,net.cut+25);s<Math.min(a.length-10,net.cut+180);s+=4)for(let sign of [-1,1]){
 const f=a.frame(s),p=net.sample(a,s,sign*(a.half+10.8)),toX=f.p[0]-p[0],toZ=f.p[2]-p[2],yaw=Math.atan2(toX,toZ),cs=Math.cos(yaw),sn=Math.sin(yaw);
 let yy=[],clear=true;
 for(let x=-4.9;x<=4.91;x+=2.45)for(let z=-3.9;z<=3.91;z+=1.95){let X=p[0]+x*cs+z*sn,Z=p[2]-x*sn+z*cs;yy.push(ground.at(X,Z));if(net.hit(X,Z))clear=false}
 if(!clear)continue;const hi=Math.max(...yy),lo=Math.min(...yy),diff=hi-lo;
 if(!best||diff<best.diff)best={x:p[0],z:p[2],y:hi+.025,yaw,diff,lo,s}
 }
 return best&&best.diff<2.6?best:null;
}
const el=(tag,parent,txt)=>{const x=document.createElement(tag);if(txt)x.textContent=txt;if(parent)parent.append(x);return x};
async function makeScene(T,net,grid,models,assets,lake,pavement,corridorMesh,roadEdgeModel,residenceModel,gsiSurfaceData,gsiHabitatData,museumCueModel,serviceFrontageModel,postOfficeModel,busStopModel){
 const hdrJob=T.prepareRegionalHDRI?.();
 const scene=new T.Scene();scene.name='Shakemachi separate network pilot';scene.background=new T.Color(0xb5c6ce);scene.fog=new T.Fog(0xb5c6ce,.0018);scene.environment=T.scene.environment;scene.environmentIntensity=.45;
 const hemi=T.hemi.clone();hemi.color.set(0xdbe5f9);hemi.groundColor?.set(0x77755c);hemi.intensity=1.15;scene.add(hemi);
 const sun=T.sun.clone();sun.color.set(0xffeed4);sun.intensity=2.25;sun.castShadow=false;scene.add(sun,sun.target);
 lake.validate(net,grid);const bridge=createBridge(net),ground=addTerrainAndRoad(T,scene,net,grid,bridge,lake,pavement),house=planHouse(net,ground);
 const terrainDetail=buildTerrainDetail(net,ground);terrainDetail.addToScene(T,scene);
 bridge.addToScene(T,scene,ground.bridgeGround);lake.addToScene(T,scene);
 const lakeLot=installLakeLot(T,scene,net,ground,lake);
 // The original skirts, water, bridge and houses have already been authored.
 // This immutable surface augments only Route 33 earth; flora now queries its actual triangles.
 const baseGroundAt=ground.at;
 const corridorBatters=installCorridorBatters(T,scene,ground,corridorMesh);
 for(const m of scene.children)if(m.name==='Shakemachi Route 33 / modelled metric earth shoulders'||m.name==='Haruna / R28 modeled earthwork: gravel crest and seeded batters')summerGround(m.material);
 const roadEdge=installRoadEdge(scene,roadEdgeModel);
 const delineators=installReflectors(T,scene,net,roadEdgeModel);
 // Ecological generators and pinned mature/Willow selections still see
 // the exact original grade. Correct existing plant Y only after selection.
 const originalGround={...ground};
 const surfaceSectors=await installSurfaceSectors(T,scene);
 installForkEdge(T,scene,net); // After native source/sector SHA validation; visual marking indices only.
 const gsiSurface=await installGsiSurface(T,scene,surfaceSectors,ground,baseGroundAt,gsiSurfaceData);
 const southLandscape=await installMeasuredSlope(T,scene,ground,corridorMesh,surfaceSectors);
 // Modelled lake-road fill beside the existing upper bend: never adjust the
 // surveyed geometry, contact triangles, precomputed forest selection or GSI.
 const bendBank=installLakeBend(T,scene,net,ground,summerGround);
 const lowerBank=installLowerBend(T,scene,net,ground,summerGround);
 const woods=installForestCut(T,scene,net,ground,(x,z)=>terrainSample(grid,x,z),(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r)||Math.hypot(x+25.72,z-24.26)<19+r||Math.hypot(x-81.08,z+81.57)<19+r,summerGround);
 let woodedCutRoots=0;
 let lowerRoots=0;
 // Map supplementary roots to the very same measured/corrected surface.
 // Read-only samples: do not commit the overlays early or alter their counts.
 const woodlandGroundAt=(x,z)=>{const p={x,z,y:ground.at(x,z)};bendBank.fitRoots([p]);lowerBank.fitRoots([p]);woods.fit([p]);return p.y};
 const northPlan=planNorthTurn(net,ground),southPlan=planSouthTurn(net,ground),turnPlans=[northPlan,southPlan].filter(Boolean);
 const ecology=buildEcology(T,{net,woodlandGroundAt,continuityClear:p=>turnPlans.some(t=>t.clearPlant(p)),continuityGround:(x,z,y)=>turnPlans.reduce((v,t)=>t.grade(x,z,v),y),southLandscapeActive:southLandscape.active,southWoodlandGroundAt:southLandscape.surfaceAt,fitLakeBendRoots:rows=>{const upperRoots=bendBank.fitRoots(rows);lowerRoots=lowerBank.fitRoots(rows);woodedCutRoots=woods.fit(rows);southLandscape.fit(rows);return upperRoots}, ground:originalGround,reanchorRoots:gsiSurface.reanchor,reanchorGround:ground,grid,house,assets,exclude:(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r)});scene.add(ecology.group);bendBank.commit();lowerBank.commit();woods.commit();
 if(house){
 const group=new T.Group();group.name='Fictional period-informed Shakemachi frontage';group.rotation.y=house.yaw;group.position.set(house.x,house.y,house.z);group.add(...models);scene.add(group);
 const depth=house.y-house.lo+.22,plinth=new T.Mesh(triGeo(T,[-4.75,-depth/2,-3.825,4.75,-depth/2,-3.825,4.75,-depth/2,3.825,-4.75,-depth/2,3.825,-4.75,depth/2,-3.825,4.75,depth/2,-3.825,4.75,depth/2,3.825,-4.75,depth/2,3.825],[4,7,6,4,6,5,0,1,2,0,2,3,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]),new T.Material({color:0x797467,roughness:.96}));plinth.position.set(house.x,house.y-depth/2,house.z+.20);plinth.rotation.y=house.yaw;scene.add(plinth);
 }
 const residences=installResidences(T,scene,residenceModel);
 const gsiHabitat=await installGsiHabitat(T,scene,gsiSurface.stats,ecology,gsiHabitatData);
 installVergeWear(T,scene,net); // Material binding only; all native terrain/contact state retained.
 const shrineSoilBefore=captureShrineSoilBinding(scene);
 const forestSurface=installForestSurface(T,scene,net,ground,ecology,gsiHabitat,gsiHabitatData);
 const shrineSoilBinding=authorizeShrineSoilBinding(scene,shrineSoilBefore,forestSurface);
 const museumCue=installMuseumCue(T,scene,museumCueModel,net,ground,ecology,(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r),house);
 const serviceFrontage=installServiceFrontage(scene,serviceFrontageModel,net,ground,ecology,(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r),house,residenceModel);
 const northTurn=attachNorthTurn(T,scene,net,ground,northPlan);
 const southTurn=attachSouthTurn(T,scene,northTurn.net,ground,southPlan);
 const shrineParking=await attachShrineParking(T,scene,southTurn.net,ground,ecology,surfaceSectors,undefined,net,shrineSoilBinding);
 const continuityNet=shrineParking.net;
 const lakeSurface=installLakeSurface(T,scene,net,ground,ecology,gsiHabitat,gsiHabitatData,forestSurface,(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r));
 const postOffice=installPostOffice(T,scene,continuityNet,ground,ecology,(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r),postOfficeModel);
 const busStop=installHarunaBusStop(T,scene,continuityNet,ground,ecology,(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r),busStopModel);
 const daylight=buildDaylight(T,scene,sun,hemi,ecology,await hdrJob);
 // The region stays at the origin. The car is attached later. Keep solar
 // targets, camera and all per-instance buffers on their native updates.
 scene.updateMatrixWorld(true);
 scene.matrixAutoUpdate=false;
 const pin=o=>{if(!o.isSkinnedMesh&&!o.isBone&&!o.isLight)o.matrixAutoUpdate=false};
 ecology.group.traverse(pin);
 residences.group.traverse(pin);
 for(const node of scene.children)if(node.isMesh&&!node.isSkinnedMesh)pin(node);
 return {scene,house,models,sun,ground,ecology,residences,continuityNet,northTurn:northTurn.state,southTurn:southTurn.state,shrineParking:shrineParking.state,museumCue,serviceFrontage,postOffice,busStop,forestSurface,lakeSurface,southLandscape:southLandscape.state||{active:false,reason:southLandscape.reason},woodedCut:{active:woods.active,stationM:[97,335],roots:woodedCutRoots},surfaceSectors,lakeLot,corridorBatters,roadEdge,delineators,daylight,gsiSurface:gsiSurface.stats,gsiHabitat,lowerBend:{modelled:true,stationM:[644,777],rooted:lowerRoots}};
}
export function frontageLevel(distance,old){
  if(old===undefined)return distance<48?0:distance<100?1:2;
  if(distance<48||(old===0&&distance<55))return 0;
  if(distance<100||(old!==2&&distance<115))return 1;
  return 2;
}
function frozenForBoot(){return document.body.dataset.routeState!=="region-ready"}
export function regionFrames(){
  const n=16384,interval=new Float64Array(n),submit=new Float64Array(n);
  let prev=null,count=0;
  function reset(){prev=null;count=0}
  function summary(data){
    const sorted=data.slice(0,Math.min(n,count)).sort();
    const size=sorted.length;
    if(!size)return null;
    const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
    const low=q=>size>=q?1000/mean(sorted.slice(-Math.ceil(size/q))):null;
    return {size,meanMs:mean(sorted),p50:sorted[Math.ceil(size*.5)-1],p95:sorted[Math.ceil(size*.95)-1],max:sorted.at(-1),
      ...(data===interval?{fps:1000/mean(sorted),low1:low(100),low01:low(1000)}:{})};
  }
  Object.defineProperty(window,"qaRegionFrames",{get:()=>({interval:summary(interval),submit:summary(submit)})});
  window.qaResetRegionFrames=reset;
  return {reset,frame(now,cpu,skip){
    if(skip||document.hidden){prev=null;return}
    if(prev!==null&&now>prev){interval[count%n]=now-prev;submit[count%n]=cpu;count++}
    prev=now;
  }};
}

export function installHaruna(T){
 const stats=new URLSearchParams(location.search).get("qa")==="1"?regionFrames():null;
 const regionLabel='Харуна · Сякамати (отдельный участок)',ringLabel='Кольцо Харуна · свободная поездка (6,9 км)';
 const button=el('button',T.menu,regionLabel);button.id='astraShakemachi';button.type='button';
 const ringButton=el('button',T.menu,ringLabel);ringButton.id='astraHarunaRing';ringButton.type='button';
 ringButton.title='Непрерывное кольцо без финиша. Отдельное сохранение поездки.';
 const root=el('section',document.body);root.id='astraRegionPanel';root.style.cssText='position:fixed;z-index:99;left:12px;top:12px;max-width:min(87vw,480px);box-sizing:border-box;padding:10px 12px;background:#172321e8;color:#f2eddb;border-radius:4px;font:13px/1.45 system-ui;';
 const title=el('strong',root,'榛名町 · 社家町 / Сякамати'),state=el('div',root),navigation=el('div',root),hint=el('div',root,'33: Такасаки ↔ озеро Харуна · 126: святилище · 28: дорога вдоль озера · у северо-западной развилки можно объехать озеро по кругу'),notice=el('div',root);
 navigation.hidden=true;navigation.style.cssText='color:#cce8ca;font-size:12px;margin-top:2px';navigation.setAttribute('role','status');
 notice.style.cssText='font-size:10px;opacity:.88';notice.append('Сеть до реконструкции, не съёмка 2004 г. · ');
 const link=(parent,text,href)=>{let l=el('a',parent,text);l.href=href;l.target='_blank';l.rel='noopener';l.style.color='#d7eace';return l};
 link(notice,'© OpenStreetMap contributors (ODbL)','https://www.openstreetmap.org/copyright');notice.append(' · ');link(notice,'Данные маршрута',url('haruna-road.json'));notice.append(' · ');link(notice,'Лицензии',url('DATA-LICENCES.md'));notice.append(' · ');link(notice,'Разворот 28',url('NORTH-TURN-SOURCES.md'));notice.append(' · ');link(notice,'Разворот 33',url('terrain-detail/SOUTH-TURN-SOURCES.md'));notice.append(' · ');link(notice,'Разворот у святилища',url('terrain-detail/SHRINE-PARKING-SOURCES.md'));notice.append(' · ');link(notice,'Рельеф',url('COPERNICUS-NOTICE.txt'));notice.append(' · ');link(notice,'Уточнённый рельеф: 国土地理院',url('gsi-surface/GSI-TERRAIN-SOURCES.md'));notice.append(' · ');link(notice,'Южный склон: 国土地理院',url('terrain-detail/GSI-SOUTH-LANDSCAPE-SOURCES.md'));notice.append(' · ');link(notice,'Лесная подстилка: источники',url('gsi-habitat/RIGHT-SUBSTRATE-SOURCES.md'));notice.append(' · ');link(notice,'Данные реки и моста',url('bridge/BRIDGE-LICENCES.md'));notice.append(' · ');link(notice,'Модели леса',url('ecology/ECOLOGY-SOURCES.md'));notice.append(' · ');link(notice,'Лес озёрной дороги',url('ecology/LAKE-WOODLAND-SOURCES.md'));notice.append(' · ');link(notice,'Лес южного склона',url('ecology/SOUTH-WOODLAND-SOURCES.md'));notice.append(' · ');link(notice,'Жилые дома: источники',url('RESIDENCES-SOURCES.md'));notice.append(' · ');link(notice,'Прокат лодок: источники и реконструкция',url('environment/CONCESSION-SOURCES.md'));notice.append(' · ');link(notice,'Озеро Харуна',url('lake/LAKE-LICENCES.md'));notice.append(' · ');link(notice,'Береговая линия',url('lake/lake-osm-snapshot.json'));notice.append(' · ');link(notice,'Источники дорог вокруг озера',url('world06-geodata/DATA-LICENCES.md'));
 const pause=el('button',root,'Пауза'),refill=el('button',root,'Заправить бак'),exit=el('button',root,'В меню');for(const b of [pause,refill,exit]){b.type='button';b.style.cssText='margin:5px 5px 0 0;padding:4px 8px;font:inherit'}
 const timeBox=el('label',root,'Время в Японии ');timeBox.style.cssText='display:block;margin:6px 0';
 const timeInput=el('input',timeBox);timeInput.type='time';timeInput.step=60;timeInput.setAttribute('aria-label','Местное время в Сякамати');
 timeInput.onchange=()=>{if(!ride||!paused||recovery.blocking)return;const m=/^(\d{2}):(\d{2})$/.exec(timeInput.value);if(m&&+m[1]<24&&+m[2]<60){ride.daylight.select(+m[1]*60+(+m[2]));drawStatus()}};
 const brief=el('div',root);brief.style.cssText='font-size:10px;opacity:.8;line-height:1.3';
 link(brief,'© OpenStreetMap contributors','https://www.openstreetmap.org/copyright');brief.append(' · ');link(brief,'GSI','https://maps.gsi.go.jp/development/ichiran.html');
 brief.append(' · ');const more=el('button',brief,'Маршрут и источники');more.type='button';more.style.cssText='padding:0;border:0;background:transparent;color:inherit;text-decoration:underline;font:inherit;cursor:pointer';more.onclick=()=>{if(ride&&!paused)toggle()};
 root.style.display='none';let loaded=null,ride=null,net=null,paused=false,busy=false,car=null,pose=null,prev=null,acc=0,last=null,arm=null,trace=[];
 let key=REGION_KEY,rideKind='region',ring=null,lastSaveVerified=false;
 function save(){if(!ride)return false;try{const data=JSON.stringify({version:1,pose,fuel:T.saveFuel(car)});localStorage.setItem(key,data);return lastSaveVerified=localStorage.getItem(key)===data}catch{return lastSaveVerified=false}}
 function handoffReady(){if(!pose||!car)return true;try{return lastSaveVerified&&localStorage.getItem(key)===JSON.stringify({version:1,pose,fuel:T.saveFuel(car)})}catch{return false}}
 const overlay=makeRecoveryOverlay(document,()=>location.reload());let recoveryShadow=null;
 const recovery=makeRegionalRecovery({active:()=>!!ride,usable:T.contextUsable,
  freeze:()=>{const wasPaused=paused;paused=true;last=null;acc=0;T.setPaused(true);T.clearKeys();pause.textContent='Продолжить';document.body.dataset.routeState='region-recovering';const saved=save();drawStatus();return {wasPaused,saved}},
  prepare:()=>{if(!T.contextUsable())return false;T.resetRegionalGPU();ride.daylight.restore();ride.ecology.rightWoodland?.resetWarm?.();ride.gsiHabitat?.resetWarm?.();return T.contextUsable()},
  warm:now=>{T.clearKeys();recoveryShadow=renderFrame(now,true)},
  proof:()=>T.regionalRecoveryProof(recoveryShadow),show:overlay.show,hide:overlay.hide,
  ready:()=>{paused=true;last=null;acc=0;T.setPaused(true);T.clearKeys();pause.textContent='Продолжить';drawStatus();document.body.dataset.routeState='region-ready'}
 });
 T.contextCanvas.addEventListener('webglcontextlost',e=>recovery.onLost(e));
 T.contextCanvas.addEventListener('webglcontextrestored',()=>recovery.onRestored());
 for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{if(recovery.blocking){T.clearKeys();if(e.code!=='Tab'&&!(e.target?.tagName==='BUTTON'&&(e.code==='Enter'||e.code==='Space'))){e.preventDefault();e.stopImmediatePropagation()}}},true);
 function toggle(){if(!ride||recovery.blocking)return;paused=!paused;T.setPaused(paused);last=null;acc=0;T.clearKeys();if(paused)save();pause.textContent=paused?'Продолжить':'Пауза';drawStatus()}
 pause.onclick=toggle;
 function stop(){if(!ride)return;save();T.clearKeys();T.normalCar(prev);T.scene.add(T.rig);T.setPaused(true);ride=null;paused=false;last=null;T.menuLayer.hidden=false;root.style.display='none';T.restoreMenu();T.resetTime()}
 exit.onclick=()=>{if(!recovery.blocking)stop()};refill.onclick=()=>{if(!recovery.blocking&&ride&&paused&&T.refuel(car,55)>0){save();drawStatus()}};
 let lastPanel=null;function drawStatus(contact){if(!ride)return;
 const h=contact??net.hit(pose.x,pose.z),id=h?.arm??'edge';if(id!==arm){arm=id;trace.push(id);if(trace.length>18)trace.shift()}
 const labels={...continuityLabels,inbound:'33 · Такасаки',lake:'33 · озеро Харуна',shrine:'126 · Харуна-дзиндзя',junction:'перекрёсток 33/126',junction28:'развилка 33/28',r28east:'28/33 · восточное направление',r28north:'28 · северное направление','shore-west':'поворот на северный берег','shore-circuit':'дорога вокруг озера Харуна'};
 const localClock=ride.daylight.solar.clock;const line=(paused?'Пауза · ':'')+localClock+' JST · '+(labels[id]??'обочина')+' · '+Math.round(Math.abs(car.v)*3.6)+' км/ч · '+(car.fuel*55).toFixed(1)+' л'+(pose.atLimit?' · граница участка':'');
 // The original AE86's rear-view mirror sits above the passenger's side. Keep the compact on-road controls clear of its physical aperture.
 if(state.textContent!==line)state.textContent=line;
 const cue=(!paused?shrineReturnCue(net,pose,id,ride.shrineParking?.active):'')||(rideKind==='ring'&&!paused?ring.cue(pose,id):'');
 if(navigation.textContent!==cue)navigation.textContent=cue;
 if(navigation.hidden===!!cue)navigation.hidden=!cue;
 const disabled=!!(car.engine||car.ignition.phase!=='off'||car.fuel>=1||Math.abs(car.v)>.25);
 if(refill.disabled!==disabled)refill.disabled=disabled;
 if(lastPanel===paused)return;
 lastPanel=paused;timeBox.style.display=paused?'block':'none';if(paused)timeInput.value=localClock;
 root.style.left=paused?'12px':'auto';root.style.right=paused?'auto':'12px';
 refill.hidden=!paused;refill.disabled=!!(car.engine||car.ignition.phase!=='off'||car.fuel>=1||Math.abs(car.v)>.25);exit.hidden=!paused;hint.hidden=!paused;notice.hidden=!paused;brief.hidden=paused;hint.style.display=paused?'':'none';notice.style.display=paused?'':'none';brief.style.display=paused?'none':'';
 }
 async function begin(kind='region'){
 if(ride||busy)return;busy=true;button.disabled=ringButton.disabled=true;
 const selected=kind==='ring'?ringButton:button,selectedLabel=kind==='ring'?ringLabel:regionLabel;
 selected.textContent='Подготовка дорожной сети…';
 try{if(!loaded){const [data,grid,assets,water,pavement,corridorMesh,roadEdgeModel,residenceModel,gsiSurfaceData,gsiHabitatData,museumCueModel,serviceFrontageModel,postOfficeModel,busStopModel,...models]=await Promise.all([json('haruna-road.json'),json('terrain-grid.json'),loadEcologyAssets(),json('lake/haruna-lake.json'),loadRoadScans(T),loadCorridorMesh(),T.load(url('Route33-RoadEdge.glb')),T.load(url('Shakemachi-residences-5cb53150a039e706.glb')),loadGsiSurface(),loadGsiHabitat(T),T.load(url('museum-cue-1299fe924195ed59.glb')).catch(e=>{console.warn('Museum wayfinding omitted:',e.message);return null}),T.load(url('shrine-service-frontage-f063acffc053d2ca.glb')).catch(e=>{console.warn('Service frontage optional asset:',e.message);return null}),loadPostOffice(T),loadHarunaBusStop(T),...[0,1,2].map(i=>T.load(url('shakemachi-frontage-lod'+i+'.glb')))]);
 net=buildJunction(data);loaded=await makeScene(T,net,grid,models,assets,createLake(water,data.origin),pavement,corridorMesh,roadEdgeModel,residenceModel,gsiSurfaceData,gsiHabitatData,museumCueModel,serviceFrontageModel,postOfficeModel,busStopModel);net=continuityMetadata(loaded.continuityNet||net,{'north-turn':loaded.northTurn,'south-turn':loaded.southTurn,'shrine-parking':loaded.shrineParking});loaded.continuityNet=net}
 if(T.menuLayer.hidden||T.menu.hidden){selected.textContent=selectedLabel;return}
 const nextRing=kind==='ring'?makeHarunaRing(net):null,nextKey=kind==='ring'?RING_KEY:REGION_KEY;
 const nextCar=T.makeCar();let nextPose=nextRing?nextRing.spawn():spawnPose(net);
 try{const v=JSON.parse(localStorage.getItem(nextKey)||'null');if(v?.version===1&&[v.pose?.x,v.pose?.z,v.pose?.heading,v.pose?.travel].every(Number.isFinite)&&v.pose.travel>=0&&footprint(net,v.pose)){nextPose={...v.pose};T.loadFuel(nextCar,v.fuel)}}catch{}
 car=nextCar;pose=nextPose;key=nextKey;rideKind=kind;ring=nextRing;lastSaveVerified=false;lastPanel=null;
 title.textContent=kind==='ring'?'榛名湖 · Кольцо Харуна':'榛名町 · 社家町 / Сякамати';
 hint.textContent=kind==='ring'?'Свободная поездка: 6,9 км по кольцу в обе стороны, без финиша. Подсказки на развилках; съезды остаются открыты.':'33: Такасаки ↔ озеро Харуна · 126: святилище · 28: дорога вдоль озера · у северо-западной развилки можно объехать озеро по кругу';
 prev=T.oldCar();ride=loaded;stats?.reset();ride.ecology.rightWoodland?.resetWarm?.();ride.gsiHabitat?.resetWarm?.();T.normalCar(car);ride.scene.add(T.rig);paused=false;acc=0;last=null;arm=null;trace=[];T.clearKeys();T.setPaused(false);T.menuLayer.hidden=true;root.style.display='';pause.textContent='Пауза';T.audioInit();drawStatus();selected.textContent=selectedLabel;
 }catch(e){selected.textContent=selectedLabel+' · повторить';console.error('Shakemachi candidate:',e)}
 finally{busy=false;button.disabled=ringButton.disabled=false}
 }
 button.onclick=()=>begin('region');ringButton.onclick=()=>begin('ring');
 window.addEventListener('pagehide',save);
 window.addEventListener('keydown',e=>{if(ride&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)toggle()}},true);
 function renderFrame(now,frozen=false){
 const dt=frozen||last===null?0:clip((now-last)*.001,0,.1);if(!frozen)last=now;const c=frozen?{gas:0,brake:0,steer:0,hand:false,clutch:false,autoClutch:true}:T.controls();if(!frozen&&!paused){acc+=dt;car.autoClutch=car.auto||c.autoClutch;car.clutchPedal=+c.clutch;
 while(acc>=1/120){driveStep(net,pose,car,1/120,c.gas,c.brake,c.steer,c.hand,false);acc-=1/120}}
 const contact=net.hit(pose.x,pose.z);if(!contact)throw Error('Lost road surface');
 const grade=contact.normalX*Math.sin(pose.heading)-contact.normalZ*Math.cos(pose.heading);
 T.setView(pose,contact.y,grade,car,dt,paused);
 ride.residences.update(pose.x,pose.z);ride.serviceFrontage.update(pose.x,pose.z);
 ride.ecology.update(pose.x,pose.z,pose.heading,car.v);ride.lakeLot.update(pose.x,pose.z);
 if(ride.house){const range=Math.hypot(pose.x-ride.house.x,pose.z-ride.house.z),lod=frontageLevel(range,ride.frontageLevel);if(lod!==ride.frontageLevel){ride.frontageLevel=lod;ride.models.forEach((m,i)=>m.visible=i===lod)}}
 const shadow=ride.daylight.update(pose,contact.y,now,T.regionalShadowQuality(),!paused&&!frozen?dt:0);ride.serviceFrontage.setNight(shadow?.night??0);
 const draw=()=>T.render(ride.scene,car,dt,c,paused,shadow,net.hit);
 // Only under native covered preparation/recovery frames, one actual
 // local patch material representative. No extra frames or dwell.
 const cover=document.getElementById('passBoot'),covered=frozen||!!(cover&&!cover.hidden&&document.body.dataset.routeState!=='region-ready');
 const inner=()=>ride.gsiHabitat?.aroundRender?ride.gsiHabitat.aroundRender(covered,draw):draw();
 if(ride.ecology.rightWoodland?.aroundRender)ride.ecology.rightWoodland.aroundRender(covered,inner);else inner();
 drawStatus(contact);return shadow;
 }
 return {failure:e=>{if(recovery.blocking||!T.contextUsable()){if(!recovery.blocking)recovery.onLost();return}console.error('Shakemachi: returning to control course',e);if(ride)stop();(rideKind==='ring'?ringButton:button).textContent=(rideKind==='ring'?ringLabel:regionLabel)+' · повторить'},get active(){return !!ride},get paused(){return paused},get recovering(){return recovery.blocking},inspectionGroundAt(x,z){if(!ride)return NaN;return net.hit(x,z)?.y??ride.ground.at(x,z)},handoffReady,pause:()=>{if(!paused)toggle()},resume:()=>{if(paused)toggle()},
 snapshot:()=>({busStop:loaded?.busStop||null,postOffice:loaded?.postOffice||null,northTurn:loaded?.northTurn||null,southTurn:loaded?.southTurn||null,shrineParking:loaded?.shrineParking||null,continuityCleared:loaded?.ecology?.stats?.continuityCleared||null,controlLegacyForms:loaded?.ecology?.stats?.controlLegacyForms||null,forestSurface:loaded?.forestSurface||null,lakeSurface:loaded?.lakeSurface||null,delineators:loaded?.delineators||null,southLandscape:loaded?.southLandscape||null,woodedCut:loaded?.woodedCut||null,lakeLowerBend:loaded?.lowerBend||null,lakeBend:ride?{modelled:true,stationM:[843,992],rooted:ride.ecology.stats.lakeBendRoots}:null,banks:ride?.ecology.stats.bankCount,lakeWoodland:loaded?.ecology?.stats?.lakeWoodland||null,southWoodland:loaded?.ecology?.stats?.southWoodland||null,streaming:ride?.ecology.stats.streaming,ringRide:rideKind==='ring'?{metres:ring?.metres,checkpoint:RING_KEY,guide:navigation.textContent}:null,frontageLevel:ride?.frontageLevel,active:!!ride,paused,recovery:recovery.snapshot(),arm,trace:[...trace],pose:pose&&{...pose},geometry:net&&{junction:net.node,junctions:net.junctions.map(j=>j.node),arms:net.arms.map(a=>[a.id,a.length]),physicalGraph:net.topology,continuityArms:net.continuityArms||[],facilities:net.facilities||[],triangles:net.triangles.length},lakeConcession:loaded?.lakeLot?.summary||null,roadEdge:loaded?.roadEdge||null,residences:loaded?.residences?.snapshot()||null,surfaceSectors:loaded?.surfaceSectors||null,gsiSurface:loaded?.gsiSurface||null,rightWoodland:loaded?.ecology?.stats?.rightWoodland||null,gsiHabitat:loaded?.gsiHabitat?.stats||null,frontage:loaded?.house||null,museumCue:loaded?.museumCue||null,serviceFrontage:loaded?.serviceFrontage?.snapshot()||null,light:loaded?.daylight?.stats()||null}),
 frame(now){
 if(!ride)return false;
 if(!T.contextUsable()&&!recovery.blocking)recovery.onLost();
 if(recovery.tick(now))return true;
 const started=stats&&performance.now();
 renderFrame(now);
 if(stats)stats.frame(started,performance.now()-started,paused||frozenForBoot());
 return true;
 }};
}
