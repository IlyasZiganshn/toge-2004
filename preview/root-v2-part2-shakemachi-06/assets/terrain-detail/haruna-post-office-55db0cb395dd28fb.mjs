// Actual longstanding postal facility in Haruna/Shakemachi. OSM v1 public
// facility geolocation (2011 import of MLIT 2006), GSI modern vector footprint;
// source evidence supports pre-1986 predecessor building. Original 2004-era
// exterior adaptation inset in the mapped parcel, not a measured period survey.
// No source imagery, current post-2007 logos, new contacts or plant mutations.
const PIN={"asset":"haruna-post-office-065b4e7cf8dc5684.glb","assetSHA":"065b4e7cf8dc5684bdc27991e2ffcbf2781b87ef47e8d94de5296f404908a069","triangles":11914,"primitives":25,"bounds":[[-31.880000000000003,-4.899121953141633,87.2445932173062],[-22.659999999999997,2.0175,93.24]],"floor":-1.96,"platform":-2.11,"polygon":[[-21.369590613987615,87.10818438633953],[-21.369590613987615,93.21302919099318],[-31.82903631675245,93.57213784249025],[-31.949259830577333,93.21302919099318],[-31.949259830577333,87.22788718449138],[-21.369590613987615,87.10818438633953]],"anchors":[[-31.68,87.37,-4.241086],[-31.68,87.781429,-4.27462],[-31.68,88.192857,-4.308154],[-31.68,88.604286,-4.341689],[-31.68,89.015714,-4.375223],[-31.68,89.427143,-4.408757],[-31.68,89.838571,-4.442259],[-31.68,90.25,-4.475365],[-31.68,90.661429,-4.508086],[-31.68,91.072857,-4.541451],[-31.68,91.484286,-4.574985],[-31.68,91.895714,-4.608519],[-31.68,92.307143,-4.642054],[-31.68,92.718571,-4.675588],[-31.68,93.13,-4.709122],[-31.68,93.13,-4.709122],[-31.263158,93.13,-4.636184],[-30.846316,93.13,-4.563246],[-30.429474,93.13,-4.490308],[-30.012632,93.13,-4.41737],[-29.595789,93.13,-4.344433],[-29.178947,93.13,-4.271495],[-28.762105,93.13,-4.198382],[-28.345263,93.13,-4.124687],[-27.928421,93.13,-4.050902],[-27.511579,93.13,-3.977117],[-27.094737,93.13,-3.903332],[-26.677895,93.13,-3.829547],[-26.261053,93.13,-3.772069],[-25.844211,93.13,-3.740973],[-25.427368,93.13,-3.710265],[-25.010526,93.13,-3.679556],[-24.593684,93.13,-3.648848],[-24.176842,93.13,-3.604253],[-23.76,93.13,-3.404897],[-23.76,93.13,-3.404897],[-23.76,92.718571,-3.379447],[-23.76,92.307143,-3.353615],[-23.76,91.895714,-3.327441],[-23.76,91.484286,-3.301285],[-23.76,91.072857,-3.274822],[-23.76,90.661429,-3.247831],[-23.76,90.25,-3.220839],[-23.76,89.838571,-3.194001],[-23.76,89.427143,-3.167472],[-23.76,89.015714,-3.140924],[-23.76,88.604286,-3.114324],[-23.76,88.192857,-3.087629],[-23.76,87.781429,-3.060932],[-23.76,87.37,-3.033955],[-23.76,87.37,-3.033955],[-24.176842,87.37,-3.224586],[-24.593684,87.37,-3.253829],[-25.010526,87.37,-3.270168],[-25.427368,87.37,-3.286508],[-25.844211,87.37,-3.302847],[-26.261053,87.37,-3.319696],[-26.677895,87.37,-3.371208],[-27.094737,87.37,-3.444146],[-27.511579,87.37,-3.517084],[-27.928421,87.37,-3.590022],[-28.345263,87.37,-3.66296],[-28.762105,87.37,-3.735893],[-29.178947,87.37,-3.808495],[-29.595789,87.37,-3.880632],[-30.012632,87.37,-3.952723],[-30.429474,87.37,-4.024813],[-30.846316,87.37,-4.096904],[-31.263158,87.37,-4.168995],[-31.68,87.37,-4.241086],[-23.12,93.13,-2.998196],[-23.12,92.718571,-2.972594],[-23.12,92.307143,-2.946555],[-23.12,91.895714,-2.920327],[-23.12,91.484286,-2.895178],[-23.12,91.072857,-2.868999],[-23.12,90.661429,-2.841807],[-23.12,90.25,-2.819046],[-23.12,89.838571,-2.793367],[-23.12,89.427143,-2.762672],[-23.12,89.015714,-2.742692],[-23.12,88.604286,-2.719002],[-23.12,88.192857,-2.684255],[-23.12,87.781429,-2.666143],[-23.12,87.37,-2.644339],[-23.76,87.37,-3.033955],[-23.44,87.37,-2.836724],[-23.12,87.37,-2.644339],[-23.12,93.13,-2.998196],[-23.44,93.13,-3.201588],[-23.76,93.13,-3.404897]]};
const dist=(x,z,B)=>Math.hypot(Math.max(B[0][0]-x,x-B[1][0],0),Math.max(B[0][2]-z,z-B[1][2],0));
function inside(x,z){let yes=false;for(let i=0,j=PIN.polygon.length-1;i<PIN.polygon.length;j=i++){const A=PIN.polygon[i],B=PIN.polygon[j];if((A[1]>z)!==(B[1]>z)&&x<(B[0]-A[0])*(z-A[1])/(B[1]-A[1])+A[0])yes=!yes}return yes}
export const postOfficeAsset=PIN.asset;
export async function loadPostOffice(T){
 try{return await T.load(new URL(PIN.asset,import.meta.url).href)}catch(e){console.warn('Historical post office optional asset:',e.message);return null}
}
export function checkPostOfficeSite(net,ground,ecology,blocked=()=>false){
 const B=PIN.bounds;if(!net?.byId?.inbound||net.triangles.length<72376||Math.abs(net.byId.inbound.length-1150.1554510480487)>1e-6)throw Error('Original north-south Haruna route missing');
 const native=net.byId.inbound.frame(90).p;if(Math.hypot(native[0]+18.1395,native[2]-86.6337)>.035)throw Error('Local original station alignment changed');
 let maxFooting=0,anchorN=0;for(const [x,z,y] of PIN.anchors){const actual=ground.at(x,z),dy=Math.abs(actual-y);if(!Number.isFinite(actual)||dy>.09)throw Error('Native post office footing height changed');maxFooting=Math.max(maxFooting,dy);anchorN++}
 let siteSamples=0;for(let x=B[0][0];x<=B[1][0]+.01;x+=.25)for(let z=B[0][2];z<=B[1][2]+.01;z+=.25){siteSamples++;if(net.hit(x,z)||blocked(x,z,.075))throw Error('Original post office footprint overlaps native road/utility')}
 for(const x of [B[0][0],B[1][0]])for(const z of [B[0][2],B[1][2]])if(net.hit(x,z))throw Error('Native road at post office edge');
 let minCanopy=Infinity,underFloor=0;const rows=ecology.shadowLayout||ecology.layout||[];
 if(!rows.length)throw Error('Missing native vegetation placement');
 for(const p of rows){const d=dist(p.x,p.z,B);if(d>20)continue;if(p.kind<3){const gap=d-1.25*p.r;minCanopy=Math.min(gap,minCanopy);if(gap<.20)throw Error('Native tree/canopy conflicts with postal footprint')}
  else if(d<1e-8){underFloor++;if(p.y+p.h>PIN.platform-.08)throw Error('Existing understory projects through postal floor')}
 }
 return {siteSamples,foundationAnchors:anchorN,maximumFootingDeltaM:maxFooting,conservativeTreeGapM:Number.isFinite(minCanopy)?minCanopy:null,lowPlantsPreservedUnderFloor:underFloor};
}
export function installPostOffice(T,scene,net,ground,ecology,blocked,model){
 if(!model?.traverse)return {active:false,reason:'Optional post office model absent'};
 try{const site=checkPostOfficeSite(net,ground,ecology,blocked);let faces=0,primitives=0;const nodes=[];model.updateMatrixWorld(true);model.traverse(o=>{
   if(!o.isMesh)return;const geometry=o.geometry,p=geometry?.attributes?.position?.array,i=geometry?.index?.array,normal=geometry?.attributes?.normal?.array,m=o.matrixWorld.elements;
   if(!p||!i||!normal||i.length%3||p.length%3||normal.length!==p.length||!m.every((v,k)=>Math.abs(v-(k%5===0?1:0))<1e-6))throw Error('Invalid original postal mesh attributes');
   // Every authored vertex within the exact source-confirmed building area,
   // even eaves, access steps and letterbox. No blind relocation at runtime.
   for(let j=0;j<p.length;j+=3){if(![p[j],p[j+1],p[j+2]].every(Number.isFinite)||!inside(p[j],p[j+2])||p[j+1]<PIN.bounds[0][1]-.001||p[j+1]>PIN.bounds[1][1]+.001)throw Error('Postal model outside the source footprint')}
   if(i.some(k=>k>=p.length/3))throw Error('Postal model index invalid');faces+=i.length/3;primitives++;nodes.push(o);
 });if(faces!==PIN.triangles||primitives!==PIN.primitives)throw Error('Postal model native triangle count changed');
 for(const o of nodes){o.receiveShadow=true;o.castShadow=true;o.layers.enable(29);o.frustumCulled=true}model.name='Haruna Shakemachi / period-informed historic postal frontage';scene.add(model);
 return {active:true,id:'haruna-post-office',sourceOSM:'1420711858v1 / MLIT2006',GsiVector:'2026-10-01',sourceInspired2004:true,modelTriangles:faces,materialPrimitives:primitives,asset:PIN.asset,physicsContactFacesAdded:0,oldTerrainUnchanged:true,oldEcologyUnchanged:true,...site};
 }catch(e){model.removeFromParent?.();console.warn('Historical postal frontage omitted:',e.message);return {active:false,reason:e.message}}
}
