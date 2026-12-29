// Native runtime integration adapter (one continuous world only).
// The prepared proof lives on a detached unrendered Three scene. Do not edit
// the active native scene before all pinned terrain/ecology/parking guards run.
// The later commit reproduces exact local post-south arrays on the real scene.
import {planMikageSouthConnector} from './mikage-south-connector.mjs';
import {makeModelledConnectorRows} from './connector-modelled-woodland.mjs';
import {makeConnectorEarthwork,planConnectorTerrainEdits,trimSouthPortSupport,sampleRenderedTerrain,buildConnectorTransition,connectorApron} from './mikage-connector-earthwork.mjs';
const nativeName=n=>n?.startsWith('Shakemachi survey DSM / road-adjusted cut and fill')||n?.startsWith('South Route33 / modelled cut and fill');
const oldSupportName='South Route33 / welded gravel batter and buried shoulder support';
const soilName='Unified Mikage–Haruna / graded native earthwork',modelName='Unified Mikage–Haruna / modeled terrain transition',roadName='Unified Mikage–Haruna / continuous physical connector',apronName='Unified Mikage–Haruna / welded shoulder support';
const finite=(...v)=>v.every(Number.isFinite),close=(a,b,t=1e-8)=>Math.abs(a-b)<=t;
const same=(a,b)=>a?.length===b?.length&&a.every((v,i)=>Object.is(v,b[i]));
const overlap=(b,c)=>b[0]<=c[2]&&b[2]>=c[0]&&b[1]<=c[3]&&b[3]>=c[1];
const nativeCore=[-600,-700,350,1175];
function visible(o){for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;}
function boxOf(P,I){const b=[Infinity,Infinity,-Infinity,-Infinity];for(const i of I){const x=P[i*3],z=P[i*3+2];b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],z);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],z);}return b;}
function descriptor(o){if(!o.geometry?.attributes?.position||!o.geometry?.attributes?.uv||!o.geometry?.attributes?.color||!o.geometry?.index)throw Error('Missing native terrain geometry descriptor: '+o.name);o.updateWorldMatrix?.(true,false);const m=o.matrixWorld?.elements;if(m&&m.some((x,i)=>Math.abs(x-([0,5,10,15].includes(i)?1:0))>1e-9))throw Error('Native connector terrain must remain in original ENU until mounted');const {position,uv,color}=o.geometry.attributes;const P=position.array,I=o.geometry.index.array;return {name:o.name,mesh:o,positions:P,indices:I,uv:uv.array,colors:color.array,visible:true,box:boxOf(P,I)};}
function nativeDescriptors(scene){const out=[];scene.traverse(o=>{if(o.isMesh&&visible(o)&&nativeName(o.name)){const d=descriptor(o);if(overlap(d.box,nativeCore))out.push(d);}});if(!out.length)throw Error('Connector source terrain absent');return out;}
function cloneNativeTerrain(T,desc){const s=new T.Scene();for(const d of desc){let m=new T.Mesh(d.mesh.geometry.clone(),d.mesh.material);m.name=d.name;s.add(m);}s.updateMatrixWorld(true);return s;}
function quantized(p){return {...p,positions:new Float32Array(p.positions),uv:new Float32Array(p.uv),colors:new Float32Array(p.colors),indices:new Uint32Array(p.indices)};}
function plannedMeshDescriptors(native,edits){const byNode=new Map(edits.edits.map(e=>[e.node,e]));const kept=native.map(d=>({...d,indices:byNode.get(d)?.remain??d.indices}));const patches=edits.edits.map(e=>quantized(e));return {kept,patches,all:kept.concat(patches)};}
function localPlansEqual(x,y){if(x.length!==y.length)return false;const used=new Set();for(const p of x){let i=y.findIndex((q,j)=>!used.has(j)&&p.node.name===q.node.name&&same(p.positions,q.positions)&&same(p.indices,q.indices)&&same(p.uv,q.uv)&&same(p.colors,q.colors));if(i<0)return false;used.add(i);}return true;}
// BufferGeometry.setIndex accepts an ordinary array or a BufferAttribute,
// but a bare typed array remains an invalid WebGL index object.
function attachIndex(T,g,indices){g.setIndex(ArrayBuffer.isView(indices)?new T.Attr(indices,1):indices);if(!g.index?.isBufferAttribute||!ArrayBuffer.isView(g.index.array))throw Error('Connector native index is not a GPU BufferAttribute');}
function geom(T,data){const g=new T.Geometry();g.setAttribute('position',new T.Attr(new Float32Array(data.positions),3));g.setAttribute('uv',new T.Attr(new Float32Array(data.uv),2));g.setAttribute('uv1',new T.Attr(new Float32Array(data.uv),2));g.setAttribute('color',new T.Attr(new Float32Array(data.colors),3));attachIndex(T,g,data.indices);if(data.roadStation)g.setAttribute('roadStation',new T.Attr(new Float32Array(data.roadStation),4));g.computeVertexNormals();g.computeBoundingSphere();return g;}
function roadMesh(T,connector,materials){const idx=[[],[]];for(let i=0;i<connector.slots.length;i++)idx[connector.slots[i]].push(...connector.indices.slice(i*3,i*3+3));const g=geom(T,{...connector,indices:idx[0].concat(idx[1])});g.addGroup(0,idx[0].length,0);g.addGroup(idx[0].length,idx[1].length,1);const m=new T.Mesh(g,materials);m.name=roadName;m.receiveShadow=true;return m;}
function oldRoadIdentity(a,b){return a.triangles.length===76426&&b.triangles.length===76426&&same(a.positions,b.positions)&&same(a.indices,b.indices)&&same(a.slots,b.slots)&&a.triangles.every((v,i)=>v.id===b.triangles[i].id&&v.slot===b.triangles[i].slot&&same(v.A,b.triangles[i].A)&&same(v.B,b.triangles[i].B)&&same(v.C,b.triangles[i].C));}
function proofSubstrate(connector,rendered){let min=Infinity,max=-Infinity;for(let i=0;i<connector.positions.length;i+=3){const [x,y,z]=new Float32Array(connector.positions.slice(i,i+3)),q=rendered(x,z);if(!Number.isFinite(q))throw Error('Connector road lacks actual terrain support '+JSON.stringify({x,y,z}));const d=y-q;min=Math.min(min,d);max=Math.max(max,d);}if(min<-.02||max>.55)throw Error('Connector substrate protrusion/unsupported edge '+JSON.stringify({min,max}));return {samples:connector.positions.length/3,minGroundClearanceM:min,maxGroundClearanceM:max};}
export async function prepareConnectorWorld(T,{scene,net,ground,northPlan,southPlan,legacy,composeNorthNet,composeSouthNet,loadShrineParking,composeShrineParking,verifyNativeRoadPrefix,cutSouthTerrain}){
 if(!legacy)return null;if(!northPlan||!southPlan||!legacy.course||!legacy.profile||!legacy.legacyEdgeRow)throw Error('Unified world missing native legacy seam geometry');
 const parking=await loadShrineParking(),plannedRegional=composeShrineParking(composeSouthNet(composeNorthNet(net,northPlan),southPlan),parking).net;await verifyNativeRoadPrefix(plannedRegional,net);
 const connector=planMikageSouthConnector({course:legacy.course,profile:legacy.profile,frame:legacy.frame,southPlan,regional:plannedRegional});
 const original=nativeDescriptors(scene),shadow=cloneNativeTerrain(T,original);cutSouthTerrain(T,shadow,southPlan);
 const predictedNative=nativeDescriptors(shadow),predictedOld=sampleRenderedTerrain(predictedNative,{cell:5});
 const earth=makeConnectorEarthwork(connector,plannedRegional,{baseGroundAt:predictedOld}),predictedEdits=planConnectorTerrainEdits(earth,predictedNative),predicted=plannedMeshDescriptors(predictedNative,predictedEdits),predictedPatched=sampleRenderedTerrain(predicted.all,{cell:3});
 // End exactly on actual welded native patch boundary, not a clamp/analytic
 // proxy. Construct the independent labelled external surface before ecology.
 const exterior=quantized(buildConnectorTransition(earth,connector,legacy.legacyEdgeRow,{boundaryAt:predictedPatched}));const bareExterior=exterior;const exteriorSampler=sampleRenderedTerrain([bareExterior],{cell:5});let woodland=null;const predictedFull=sampleRenderedTerrain(predicted.all.concat([bareExterior]),{cell:3,box:earth.box});proofSubstrate(connector,predictedFull);
 const removed={trees:0,understory:0},shifted={roots:0,maxShiftM:0},rootDeltas=new Map();
 function clear(p){if(!earth.clearPlant(p))return false;if(p.kind<3)removed.trees++;else removed.understory++;return true;}
 function rootY(x,z,y){if(!earth.containsMeasured(x,z)||!finite(x,z,y)||!overlap([x,z,x,z],earth.box))return y;const before=predictedOld(x,z),after=predictedPatched(x,z);if(!finite(before,after))throw Error('Connector foliage root not on visible native surface');const d=after-before;if(Math.abs(d)>1e-6){shifted.roots++;shifted.maxShiftM=Math.max(shifted.maxShiftM,Math.abs(d));rootDeltas.set(x+','+z,{x,z,before,after,delta:d});return y+d;}return y;}
 function modelledRows(sourceLayout){if(woodland)throw Error('Connector woodland generated twice');woodland=makeModelledConnectorRows({sourceLayout,connector,earth,renderedAt:exteriorSampler});return woodland;}
 function releaseShadow(){for(const o of shadow.children)o.geometry?.dispose?.();shadow.clear();}
 const state={active:false,planned:true,connector:connector.state,plannedTerrain:predictedEdits.state,rootsRemoved:removed,rootsShifted:shifted};
 return {connector,earth,parking,plannedRegional,rootY,clear,modelledRows,state,commit({scene,ground,regional,ecology,attachRoad=true}){
  if(state.active)throw Error('Connector terrain already committed');if(!oldRoadIdentity(plannedRegional,regional))throw Error('Actual native road network changed after connector plan');
  const actualNative=nativeDescriptors(scene),actualOld=sampleRenderedTerrain(actualNative,{cell:5}),actualEarth=makeConnectorEarthwork(connector,regional,{baseGroundAt:actualOld}),actualEdits=planConnectorTerrainEdits(actualEarth,actualNative),actual=plannedMeshDescriptors(actualNative,actualEdits);
  if(!localPlansEqual(predicted.patches,actual.patches))throw Error('Actual visible source terrain no longer matches pre-ecology connector patch');
  const actualPatched=sampleRenderedTerrain(actual.all,{cell:3});for(const p of rootDeltas.values())if(!close(actualOld(p.x,p.z),p.before)||!close(actualPatched(p.x,p.z),p.after))throw Error('Actual terrain foliage binding differs from precompute');
  for(const p of ecology.shadowLayout||[])if(actualEarth.clearPlant(p))throw Error('Existing vegetation remains inside connector clearance');
  // All source road, terrain index, material and foliage checks above occur
  // before any source index mutation. Rebuild external surface from actual
  // measured edge and confirm all quantized attributes byte-identical.
  const external=quantized(buildConnectorTransition(actualEarth,connector,legacy.legacyEdgeRow,{boundaryAt:actualPatched}));if(!same(exterior.positions,external.positions)||!same(exterior.indices,external.indices))throw Error('Actual external terrain weld changed');
  if(woodland){const sampler=sampleRenderedTerrain([external],{cell:5});for(const p of woodland.rows){const y=sampler(p.x,p.z);if(!finite(y)||!close(y-.015,p.y)||actualEarth.containsMeasured(p.x,p.z)||actualEarth.clearPlant(p))throw Error('Modeled woodland root differs from native transition');}}
  const support=scene.children.find(o=>o.name===oldSupportName&&o.isMesh);if(!support?.geometry?.attributes?.position?.array||!support.geometry.index?.array)throw Error('Missing existing native south ring shoulder support');const trim=trimSouthPortSupport({positions:support.geometry.attributes.position.array,indices:support.geometry.index.array},connector.sourceOuter);
  if(trim.edgeRows!==14||trim.removedFaces!==56)throw Error('Unexpected native shoulder trim');
  const rendered=sampleRenderedTerrain(actual.all.concat([external]),{cell:3,box:actualEarth.box}),substrate=proofSubstrate(connector,rendered),apron=quantized(connectorApron(actualEarth,rendered));
  const sourceRoad=scene.children.find(o=>o.name==='Shakemachi 33/126/28 — connected road contact triangles');if(!Array.isArray(sourceRoad?.material)||sourceRoad.material.length!==2)throw Error('Missing existing native road and verge material');
  const soil=actualNative.find(d=>d.name.startsWith('Shakemachi survey DSM / road-adjusted cut and fill'))?.mesh?.material;if(!soil)throw Error('Missing real native terrain material');
  const newSoil=actual.patches.map(p=>{const m=new T.Mesh(geom(T,p),p.node.mesh.material);m.name=soilName;m.receiveShadow=true;return m;});
  const modeled=new T.Mesh(geom(T,external),soil);modeled.name=modelName;modeled.receiveShadow=true;
  const shoulder=new T.Mesh(geom(T,apron),sourceRoad.material[1]);shoulder.name=apronName;shoulder.receiveShadow=true;
  const road=attachRoad?roadMesh(T,connector,sourceRoad.material):null;
  for(const e of actualEdits.edits)attachIndex(T,e.node.mesh.geometry,e.remain);attachIndex(T,support.geometry,trim.indices);scene.add(...newSoil,modeled,shoulder);if(road)scene.add(road);
  const oldAt=ground.at;ground.at=(x,z)=>{if(overlap([x,z,x,z],actualEarth.box)&&!regional.hit(x,z)){const y=rendered(x,z);if(Number.isFinite(y))return y;}return oldAt(x,z)};
  releaseShadow();Object.assign(state,{active:true,plannedTerrain:predictedEdits.state,nativeTerrain:actualEdits.state,external:external.state,apron:apron.state,substrate,sharedSupportEdges:trim.edgeRows,sharedSupportFacesRemoved:trim.removedFaces,oldRegionalFaces:regional.triangles.length,sourceRoadIdentity:true,foliageBindingExact:true,rootsRemoved:{...removed},rootsShifted:{...shifted},modelledWoodland:woodland?.state||null,attachedRoad:!!road});
  return {connector,road,materials:sourceRoad.material,modeled,shoulder,state,earth:actualEarth,groundAt:rendered};
 },dispose:releaseShadow};
}
