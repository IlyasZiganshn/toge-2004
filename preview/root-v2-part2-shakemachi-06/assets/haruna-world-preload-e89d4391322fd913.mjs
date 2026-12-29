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
// Haruna geography loaded into the existing continuous world before the first drive.
import {planNorthTurn,attachNorthTurn,composeNorthNet} from './north-turn-45833d23af562344.mjs';
import {planSouthTurn,attachSouthTurn,composeSouthNet,cutSouthTerrain} from './terrain-detail/south-turn-f401ea0241175aa6.mjs';
import {captureShrineSoilBinding,authorizeShrineSoilBinding,attachShrineParking,loadShrineParking,composeShrineParking,verifyNativeRoadPrefix} from './terrain-detail/shrine-parking-d12b92ebb03d3d7f.mjs';
import {continuityMetadata} from './continuity-metadata-81529a539d1a5154.mjs';
import {buildJunction} from './haruna-network-773c954f951bef58.mjs';
import {buildTerrainDetail,bridgeSkirtBurial} from './terrain-detail/terrain-detail.mjs';
import {installBridgeApproach} from './terrain-detail/bridge-approach-apron-5c1ffe927545a76d.mjs';
import {createBridge} from './bridge/bridge.mjs';
import {buildEcology,loadEcologyAssets} from './ecology/ecology-world-connector.mjs';
import {buildExtensionGround} from './world06-ground.mjs';
import {installLakeLot} from './environment/lake-lot.mjs';
import {roadStations,loadRoadScans,scannedRoadMaterial} from './road-scans.mjs';
import {loadCorridorMesh,installCorridorBatters} from './terrain-detail/corridor-resource.mjs';
import {loadPostOffice,installPostOffice} from './terrain-detail/haruna-post-office-55db0cb395dd28fb.mjs';
import {loadHarunaBusStop,installHarunaBusStop} from './terrain-detail/haruna-old-bus-stop-784bdc80ac9360da.mjs';
import {buildDaylight} from './haruna-daylight.mjs';
import {createLake} from './lake/haruna-lake.mjs';
import {installRoadEdge,roadEdgeBlocked} from './route33-edge.mjs';
import {installReflectors} from './road-detail/reflectors-b5ddc401d678f9a0.mjs';
import {prepareConnectorWorld} from './connector-runtime-earthwork.mjs';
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
async function makeScene(T,net,grid,models,assets,lake,pavement,corridorMesh,roadEdgeModel,residenceModel,gsiSurfaceData,gsiHabitatData,museumCueModel,serviceFrontageModel,postOfficeModel,busStopModel,worldOptions={}){
 const hdrJob=T.prepareRegionalHDRI?.();
 const scene=new T.Scene();scene.name='Toge / Haruna geographic geometry';scene.background=new T.Color(0xb5c6ce);scene.fog=new T.Fog(0xb5c6ce,.0018);scene.environment=T.scene.environment;scene.environmentIntensity=.45;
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
 const bridgeApproach=installBridgeApproach(T,scene,net,ground,bridge,(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r)||Math.hypot(x+25.72,z-24.26)<19+r||Math.hypot(x-81.08,z+81.57)<19+r,summerGround);
 let bridgeApproachRoots=0;
 let woodedCutRoots=0;
 let lowerRoots=0;
 // Map supplementary roots to the very same measured/corrected surface.
 // Read-only samples: do not commit the overlays early or alter their counts.
 const woodlandGroundAt=(x,z)=>{const p={x,z,y:ground.at(x,z)};bendBank.fitRoots([p]);lowerBank.fitRoots([p]);woods.fit([p]);bridgeApproach.fitRoots([p]);return p.y};
 const northPlan=planNorthTurn(net,ground),southPlan=planSouthTurn(net,ground),turnPlans=[northPlan,southPlan].filter(Boolean);
 const connectorPrep=await prepareConnectorWorld(T,{scene,net,ground,northPlan,southPlan,legacy:worldOptions.legacy,composeNorthNet,composeSouthNet,loadShrineParking,composeShrineParking,verifyNativeRoadPrefix,cutSouthTerrain});
 const ecology=buildEcology(T,{net,woodlandGroundAt,continuityClear:p=>turnPlans.some(t=>t.clearPlant(p))||!!connectorPrep?.clear(p),continuityGround:(x,z,y)=>{const prior=turnPlans.reduce((v,t)=>t.grade(x,z,v),y);return connectorPrep?connectorPrep.rootY(x,z,prior):prior},modelledConnectorRows:connectorPrep?.modelledRows,southLandscapeActive:southLandscape.active,southWoodlandGroundAt:southLandscape.surfaceAt,fitLakeBendRoots:rows=>{const upperRoots=bendBank.fitRoots(rows);lowerRoots=lowerBank.fitRoots(rows);woodedCutRoots=woods.fit(rows);southLandscape.fit(rows);bridgeApproachRoots=bridgeApproach.fitRoots(rows);return upperRoots}, ground:originalGround,reanchorRoots:gsiSurface.reanchor,reanchorGround:ground,grid,house,assets,exclude:(x,z,r)=>bridge.contains(x,z,r)||lake.blocked(x,z,r)||terrainDetail.blocked(x,z,r)||lakeLot.blocked(x,z,r)||roadEdgeBlocked(x,z,r)});scene.add(ecology.group);bendBank.commit();lowerBank.commit();woods.commit();bridgeApproach.commit();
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
 const connectorWorld=connectorPrep?.commit({scene,ground,regional:continuityNet,ecology,attachRoad:worldOptions.attachConnectorRoad!==false});
 const daylight=buildDaylight(T,scene,sun,hemi,ecology,await hdrJob);
 // The region stays at the origin. The car is attached later. Keep solar
 // targets, camera and all per-instance buffers on their native updates.
 scene.updateMatrixWorld(true);
 scene.matrixAutoUpdate=false;
 const pin=o=>{if(!o.isSkinnedMesh&&!o.isBone&&!o.isLight)o.matrixAutoUpdate=false};
 ecology.group.traverse(pin);
 residences.group.traverse(pin);
 for(const node of scene.children)if(node.isMesh&&!node.isSkinnedMesh)pin(node);
 return {scene,house,models,sun,hemi,ground,ecology,residences,southPlan,continuityNet,connector:connectorWorld?.connector||null,connectorRoad:connectorWorld?.road||null,connectorMaterials:connectorWorld?.materials||null,connectorEarthwork:connectorWorld?.state||null,connectorTerrain:connectorWorld||null,northTurn:northTurn.state,southTurn:southTurn.state,shrineParking:shrineParking.state,museumCue,serviceFrontage,postOffice,busStop,bridgeApproach:{...bridgeApproach.state,roots:bridgeApproachRoots},forestSurface,lakeSurface,southLandscape:southLandscape.state||{active:false,reason:southLandscape.reason},woodedCut:{active:woods.active,stationM:[97,335],roots:woodedCutRoots},surfaceSectors,lakeLot,corridorBatters,roadEdge,delineators,daylight,gsiSurface:gsiSurface.stats,gsiHabitat,lowerBend:{modelled:true,stationM:[644,777],rooted:lowerRoots}};
}
export function frontageLevel(distance,old){
  if(old===undefined)return distance<48?0:distance<100?1:2;
  if(distance<48||(old===0&&distance<55))return 0;
  if(distance<100||(old!==2&&distance<115))return 1;
  return 2;
}
// World geometry can be prepared ahead of a continuous drive without allocating a car or selecting a mode.
export async function prepareHarunaWorld(T,worldOptions={}){
 const [data,grid,assets,water,pavement,corridorMesh,roadEdgeModel,residenceModel,gsiSurfaceData,gsiHabitatData,museumCueModel,serviceFrontageModel,postOfficeModel,busStopModel,...models]=await Promise.all([json('haruna-road.json'),json('terrain-grid.json'),loadEcologyAssets(),json('lake/haruna-lake.json'),loadRoadScans(T),loadCorridorMesh(),T.load(url('Route33-RoadEdge.glb')),T.load(url('Shakemachi-residences-5cb53150a039e706.glb')),loadGsiSurface(),loadGsiHabitat(T),T.load(url('museum-cue-1299fe924195ed59.glb')).catch(e=>{console.warn('Museum wayfinding omitted:',e.message);return null}),T.load(url('shrine-service-frontage-f063acffc053d2ca.glb')).catch(e=>{console.warn('Service frontage optional asset:',e.message);return null}),loadPostOffice(T),loadHarunaBusStop(T),...[0,1,2].map(i=>T.load(url('shakemachi-frontage-lod'+i+'.glb')))]);
 let net=buildJunction(data),loaded=await makeScene(T,net,grid,models,assets,createLake(water,data.origin),pavement,corridorMesh,roadEdgeModel,residenceModel,gsiSurfaceData,gsiHabitatData,museumCueModel,serviceFrontageModel,postOfficeModel,busStopModel,worldOptions);net=continuityMetadata(loaded.continuityNet||net,{'north-turn':loaded.northTurn,'south-turn':loaded.southTurn,'shrine-parking':loaded.shrineParking});loaded.continuityNet=net;
 return {net,loaded};
}

