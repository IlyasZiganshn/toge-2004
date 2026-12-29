// Existing native Haruna art only. Exact immutable source model/placement
// manifests captured from the current 33b33214 scene. No road/ground generator,
// no duplicate GLB geometry, no replacement storefronts, no full Haruna boot.
import {readPackedSector} from './pack-sector-geometry.mjs';
const ART_SHA='6f3f978d0edb08ad691f348dfdc6eb3de15be138aae1f51fc4f180d015c4ed05',APRON_SHA='772d42dbdf667a6a5cb7af462366e889e7cd2adec6effb456211e7bcb8af1a60';
export const RESIDENT_ART_SOURCE=Object.freeze([
 ['front0','shakemachi-frontage-lod0.glb',335240,'f9a1cd17cf6b80e6728104ee01ecb341e528382b09ef05a7bfe757b1feb1ea22'],
 ['front1','shakemachi-frontage-lod1.glb',217216,'5c41387035405dcd48f3633003f9915aaf32183f1f7c582b0960b62665a42509'],
 ['front2','shakemachi-frontage-lod2.glb',118076,'82af3312eb0c170ea8c308e883b6562f0e46507bb4adb59a1b0f04df84e6c309'],
 ['residences','Shakemachi-residences-5cb53150a039e706.glb',2785620,'5cb53150a039e706499e8876e57d65dd51a8506354ea814c744bcb8c496ed01f'],
 ['service','shrine-service-frontage-f063acffc053d2ca.glb',874316,'f063acffc053d2ca9636827a20b15477026405cda0a7c00d6aae09fbbd2c1438'],
 ['museum','museum-cue-1299fe924195ed59.glb',245312,'1299fe924195ed597f4667fd27710af6b518f8b9e91b0de0e2923fe2332b9c95'],
 ['post','terrain-detail/haruna-post-office-065b4e7cf8dc5684.glb',1737876,'065b4e7cf8dc5684bdc27991e2ffcbf2781b87ef47e8d94de5296f404908a069'],
 ['bus','terrain-detail/haruna-old-bus-stop-6d406c8c5e1611a4.glb',314016,'6d406c8c5e1611a4e963e2f1d5dcf5fa2db8642fe8ccbb666d2f474b5cd01f57'],
 ['edge','Route33-RoadEdge.glb',1495256,'ba5ad1f88492f47869b4a6af4fd640e43d369ee36ec02fc1727ad10933760a69']
]);
const ROOT_NAMES=['Fictional period-informed Shakemachi frontage','Shakemachi / two local period-informed residences','Shakemachi / connected service line and fitted summer facades','Haruna lakeshore | fictional 2004 boat concession','Haruna folk history museum / fictional period-informed wayfinding','Haruna Shakemachi / period-informed historic postal frontage','Haruna Shakemachi / historical Takasaki-bound bus stop flag','Route 33 / original localized period road protection and water channels','Haruna / modeled 1984-style guardrail-attached passive delineators'];
const SITE={arm:'r28north',stationM:252,flat:[-5.02,5.98,-2.62,2.64],outer:[-5.78,6.74,-3.42,3.44]};
const OBJECTS=[{key:'kiosk',x:-1.70,z:-.20,yaw:0},{key:'boat',x:3.65,z:.91,yaw:.115},{key:'oarRack',x:3.61,z:-1.22,yaw:-.12}];
const artVerified=new WeakSet(),modelsVerified=new WeakSet(),packsVerified=new WeakSet();
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join(''),asBuffer=b=>b instanceof ArrayBuffer?b:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x},finite=v=>Number.isFinite(v),same=(a,b,e=1e-8)=>typeof b==='number'?finite(a)&&Math.abs(a-b)<=e*Math.max(1,Math.abs(b)):Array.isArray(b)?Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>same(v,b[i],e)):a===b;
const get=async(url,fetcher,signal)=>{if(signal?.aborted)throw new DOMException('Aborted','AbortError');const r=await fetcher(url,{cache:'force-cache',signal});if(!r.ok)throw Error('Native art HTTP '+r.status+' '+url);return r.arrayBuffer()};
export async function verifyResidentArtManifest({manifestBytes,apronBytes}){
 const m=asBuffer(manifestBytes),a=asBuffer(apronBytes);if(await hex(m)!==ART_SHA||await hex(a)!==APRON_SHA)throw Error('Native art placement capture checksum mismatch');
 const art=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(m)),apron=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(a));
 if(art.schema!==1||art.roots.length!==9||ROOT_NAMES.some((n,i)=>art.roots[i].name!==n||art.roots[i].missing)||art.models.length!==3||art.shadowLayout!==118995||art.residences.length!==2||!art.serviceFrontage.installed||!art.museumCue.installed||!art.postOffice.active||!art.busStop.active||!art.delineators.enabled||art.special.length!==9||apron.name!=='2004 rental concession / mineral'||apron.filename!=='supplemental-art-9.toge'||apron.triangles!==204||apron.sha256!=='525bd09947a0d7ae3919114625327ac81b832c496824833a37cbd8884aa69a55')throw Error('Native complete art placement scope mismatch');
 const verified=Object.freeze({art:freeze(art),apron:freeze(apron),manifestSHA256:ART_SHA,apronManifestSHA256:APRON_SHA});artVerified.add(verified);return verified;
}
export async function loadResidentArtManifest({manifestURL,apronManifestURL,fetcher=fetch,signal}){const [manifestBytes,apronBytes]=await Promise.all([get(manifestURL,fetcher,signal),get(apronManifestURL,fetcher,signal)]);return verifyResidentArtManifest({manifestBytes,apronBytes})}
// All source GLBs are self-contained original licensed assets. Decode only
// these exact bytes through the native root GLTFLoader, never a second Three.
export async function loadResidentArtModels(T,{baseURL,fetcher=fetch,signal}){
 if(typeof T.load!=='function')throw Error('Native original GLB loader absent');
 const results=await Promise.all(RESIDENT_ART_SOURCE.map(async ([id,path,size,digest])=>{
  const b=await get(new URL(path,baseURL),fetcher,signal);if(b.byteLength!==size||await hex(b)!==digest)throw Error('Native original art GLB checksum '+id);
  const v=new DataView(b);if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==b.byteLength)throw Error('Native art GLB header '+id);
  const uri=URL.createObjectURL(new Blob([b],{type:'model/gltf-binary'}));try{const model=await T.load(uri);if(!model?.isObject3D||model.parent)throw Error('Native detached original art scene '+id);return [id,model]}finally{URL.revokeObjectURL(uri)}
 }));
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');const models=Object.freeze(Object.fromEntries(results));modelsVerified.add(models);return models;
}
export async function loadResidentArtPacks({verified,baseURL,fetcher=fetch,signal}){
 if(!artVerified.has(verified))throw Error('Unverified native art manifest');
 // 0..3 are original GLB channels, bound by audit separately. 8 is original
 // shrine track bound by audit separately. Do not duplicate either set here.
 const records=[...verified.art.special.slice(4,8),verified.apron];
 const packs=Object.freeze(Object.fromEntries(await Promise.all(records.map(async r=>{const b=await get(new URL(r.filename,baseURL),fetcher,signal);if(b.byteLength!==r.bytes||await hex(b)!==r.sha256)throw Error('Original native art packed checksum '+r.filename);const d=readPackedSector(b);if(d.header.triangles!==r.triangles||d.index.length!==3*r.triangles||!(d.index instanceof Uint16Array||d.index instanceof Uint32Array))throw Error('Original native art packed geometry '+r.filename);return [r.filename,Object.freeze({record:r,data:d})]}))));packsVerified.add(packs);return packs;
}
function place(o,d){o.name=d.name;o.matrix.fromArray(d.matrix);o.matrix.decompose(o.position,o.quaternion,o.scale);o.updateMatrix();if(!same(o.matrix.toArray(),d.matrix))throw Error('Original art root pose '+d.name);}
function artMaterial(actual,expected,name){
 if(!actual?.isMaterial||actual.type!==expected.type||actual.name!==expected.name)throw Error('Native original art material identity '+name);
 for(const [k,v]of Object.entries(expected.props)){const a=actual[k]?.isColor?actual[k].toArray():actual[k];if(v!==undefined&&!same(a,v,2e-7))throw Error('Native original art material property '+name+'/'+k);}
 for(const [k,v]of Object.entries(expected.mapProperties)){const t=actual[k],i=t?.image;if(!t?.isTexture||i?.width!==v.width||i?.height!==v.height||t.colorSpace!==v.colorSpace||t.flipY!==v.flipY||t.wrapS!==v.wrapS||t.wrapT!==v.wrapT||!same(t.repeat?.toArray(),v.repeat)||!same(t.offset?.toArray(),v.offset))throw Error('Native original art texture contract '+name+'/'+k);}
}
function assertHierarchy(o,d,{restoreFlags=true,root=false}={}){
 if(!o?.isObject3D||o.name!==d.name||o.type!==d.type||o.children.length!==d.children.length)throw Error('Native original art hierarchy '+d.path);
 o.updateMatrix();if(!same(o.matrix.toArray(),d.matrix))throw Error('Native original art transform '+d.path);
 if(!!o.geometry!==!!d.geometry)throw Error('Native original art geometry role '+d.path);
 if(d.geometry){const g=o.geometry,faces=(g.index?.count??g.attributes.position.count)/3,keys=Object.keys(g.attributes).sort();if(faces!==d.geometry.triangles||g.attributes.position.count!==d.geometry.vertices||!same(keys,[...d.geometry.attributes].sort()))throw Error('Native original art geometry signature '+d.path);
  const mat=Array.isArray(o.material)?o.material:[o.material];if(mat.length!==d.material.length)throw Error('Native art source material slots '+d.path);for(let i=0;i<mat.length;i++)artMaterial(mat[i],d.material[i],d.path);
 }
 if(restoreFlags){o.visible=d.visible;o.castShadow=d.castShadow;o.receiveShadow=d.receiveShadow;o.layers.mask=d.layers;o.renderOrder=d.renderOrder;o.frustumCulled=d.frustumCulled}
 for(let i=0;i<o.children.length;i++)assertHierarchy(o.children[i],d.children[i],{restoreFlags});return o;
}
function packedMesh(T,p,material){const {record:r,data:d}=p,Attr=T.BufferAttr??Object.getPrototypeOf(T.Attr),g=new T.Geometry();for(const [k,v]of Object.entries(d.attributes)){const a=new Attr(v.array,v.itemSize,v.normalized);if(!a.isBufferAttribute||a.array!==v.array)throw Error('Native exact art BufferAttribute '+k);g.setAttribute(k,a)}const idx=new Attr(d.index,1,false);if(!idx.isBufferAttribute||idx.array!==d.index)throw Error('Native exact art integer index');g.setIndex(idx);for(const q of d.groups)g.addGroup(q.start,q.count,q.materialIndex);g.computeBoundingBox();g.computeBoundingSphere();const o=new T.Mesh(g,material);o.name=r.name;o.castShadow=r.castShadow;o.receiveShadow=r.receiveShadow;o.layers.mask=r.layers;o.visible=r.visible;o.renderOrder=r.renderOrder;o.frustumCulled=r.frustumCulled;artMaterial(material,r.materials[0],r.filename);return o}
function checkExpandedSource(o,p){const g=o.geometry,d=p.data,idx=g.index?.array,n=idx?.length??g.attributes.position.count;if(n!==d.index.length)throw Error('Native art packed face census '+o.name);
 for(const [k,v]of Object.entries(d.attributes)){const a=g.attributes[k];if(!a||a.itemSize!==v.itemSize||a.normalized!==v.normalized)throw Error('Native art source attribute '+o.name+'/'+k);for(let i=0;i<n;i++)for(let j=0;j<a.itemSize;j++){if(a.array[(idx?idx[i]:i)*a.itemSize+j]!==v.array[d.index[i]*a.itemSize+j])throw Error('Native art source triangle bytes '+o.name+'/'+k)}}
 return true;
}
function serviceRuntime(scene,model,d,snap){
 // Exact original source service-frontage callbacks after its native site,
 // road and canopy guard passed in the immutable source capture. No new poles
 // or placement: original complete GLB and exact original callback state.
 const stats={...snap},lamps=new Set();model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.layers.enable(29);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.name==='opal shade'){m.emissiveIntensity=0;lamps.add(m)}});
 if(!lamps.size||stats.poles!==4||stats.spans!==9||stats.drops!==2||stats.lamps!==1||stats.minimumGroundWireClearanceM<2.6||stats.minimumTreeProxyClearanceM<.12)throw Error('Native service frontage source guard');
 place(model,d);model.visible=false;scene.add(model);let on=false,last=-1;
 const update=(x,z)=>{const d=Math.hypot(x-112,z+85),next=d<(on?238:220);if(next!==on){on=next;model.visible=next;stats.visible=on}};
 const setNight=n=>{n=Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;if(Math.abs(n-last)<.005)return;last=n;stats.night=n;for(const m of lamps)m.emissiveIntensity=1.95*n};
 assertHierarchy(model,d);return {installed:true,group:model,update,setNight,snapshot:()=>({...stats})};
}
function renderMesh(T,groups,mats){
 const group=new T.Group();for(const [key,{positions,colour}] of Object.entries(groups)){
  const g=new T.Geometry(),rgb=[],known=new Map();
  for(const hex of colour){if(!known.has(hex)){const c=new T.Color(hex);known.set(hex,[c.r,c.g,c.b]);}const c=known.get(hex);rgb.push(...c,...c,...c);}
  g.setAttribute('position',new T.Attr(positions,3));g.setAttribute('color',new T.Attr(rgb,3));g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mats[key]);mesh.name='2004 rental concession / '+key;mesh.receiveShadow=true;group.add(mesh);}
 return group;
}

function renderLot(T,scene,manifest,desc,apronData,boathouse){
 // Native source lot pose and originally generated nine LOD meshes. The
 // terrain-conforming apron is actual captured geometry, not terrain sampled
 // or recomputed. Original coordinate and LOD hysteresis are unchanged.
 const p=manifest.lakeLot;if(p.road!==SITE.arm||p.stationM!==SITE.stationM||!same(p.objects,OBJECTS.map(x=>x.key))||p.dryShoreClearanceM<5||p.lotReliefM>1.6||typeof boathouse.geometry!=='function'||!boathouse.SURFACES)throw Error('Native lake concession source guard');
 const {geometry,SURFACES}=boathouse,root=new T.Group(),mats=Object.fromEntries(Object.entries(SURFACES).map(([key,v])=>[key,new T.Material({color:0xffffff,vertexColors:true,roughness:v.roughness,metalness:v.metalness,side:2})]));
 root.name=desc.name;root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw;
 const apron=new T.Group();apron.name='Dry packed maintenance terrace';const top=packedMesh(T,apronData,mats.mineral);apron.add(top);root.add(apron);
 const ad=desc.children[0].children[0];if(ad.geometry.triangles!==204||ad.geometry.vertices!==top.geometry.attributes.position.count||!same(ad.matrix,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]))throw Error('Native apron parent-local identity');root.updateMatrix();if(!same(root.matrix.toArray(),apronData.record.matrix))throw Error('Native lake apron geographic pose');
 const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw),world=(x,z)=>[p.x+cs*x+sn*z,p.z-sn*x+cs*z],local=(x,z)=>[(x-p.x)*cs-(z-p.z)*sn,(x-p.x)*sn+(z-p.z)*cs],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const blocked=(x,z,r=0)=>{const [u,v]=local(x,z),[a,b,c,d]=SITE.outer;return Math.hypot(u-clamp(u,a,b),v-clamp(v,c,d))<=r+1.45};
 const lods=OBJECTS.map(o=>{const pivot=new T.Group();pivot.position.set(o.x,0,o.z);pivot.rotation.y=o.yaw;pivot.name=o.key;root.add(pivot);const levels=[0,1,2].map(l=>{const m=renderMesh(T,geometry(o.key,l),mats);m.name=o.key+' / LOD '+l;m.visible=l===2;pivot.add(m);return m});return {levels,pos:world(o.x,o.z),level:2}});
 scene.add(root);
 function update(x,z){for(const o of lods){const d=Math.hypot(x-o.pos[0],z-o.pos[1]),l=d<(o.level===0?56:50)?0:d<(o.level===1?130:120)?1:2;if(l!==o.level){for(let i=0;i<3;i++)o.levels[i].visible=l===i;o.level=l}}}
 assertHierarchy(root,desc);return {group:root,blocked,update,summary:{...p}};
}
export function installResidentNativeArt({T,scene,verified,models,packs,installResidences,installRoadEdge,reflectorGeometry,attachReflectorGeometry,boathouse}){
 if(!scene?.isScene||scene.parent||!artVerified.has(verified)||!modelsVerified.has(models)||!packsVerified.has(packs)||typeof installResidences!=='function'||typeof installRoadEdge!=='function'||typeof reflectorGeometry!=='function'||typeof attachReflectorGeometry!=='function')throw Error('Unverified native resident art assembly');
 const a=verified.art,d=a.roots;if(ROOT_NAMES.some(n=>scene.getObjectByName(n)))throw Error('Duplicate original resident art');const before=scene.children.slice(),created=[];
 try{
  const front=new T.Group(),house={...a.house},frontModels=[models.front0,models.front1,models.front2];front.name=d[0].name;front.position.set(house.x,house.y,house.z);front.rotation.y=house.yaw;front.add(...frontModels);scene.add(front);assertHierarchy(front,d[0]);
  const pp=packs['supplemental-art-7.toge'],plinth=packedMesh(T,pp,new T.Material({color:0x797467,roughness:.96}));place(plinth,{name:pp.record.name,matrix:pp.record.matrix});scene.add(plinth);created.push(plinth);
  const residences=installResidences(T,scene,models.residences);assertHierarchy(residences.group,d[1]);if(!same(residences.snapshot().map(x=>x.level),a.residences.map(x=>x.level)))throw Error('Native residences initial LOD mismatch');
  const serviceFrontage=serviceRuntime(scene,models.service,d[2],a.serviceFrontage),lakeLot=renderLot(T,scene,a,d[3],packs['supplemental-art-9.toge'],boathouse);
  for(const [m,i]of [[models.museum,4],[models.post,5],[models.bus,6]]){place(m,d[i]);m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.layers.enable(29)}});scene.add(m);assertHierarchy(m,d[i])}
  const roadEdge=installRoadEdge(scene,models.edge);assertHierarchy(models.edge,d[7]);if(roadEdge.meshes!==16||roadEdge.triangles!==20868)throw Error('Native RoadEdge source census');
  const reflect=attachReflectorGeometry(T,scene,reflectorGeometry(),true);if(reflect.triangles!==a.delineators.materialTriangles)throw Error('Native reflector source census');assertHierarchy(reflect.group,d[8]);for(let i=0;i<3;i++)checkExpandedSource(reflect.group.children[i],packs['supplemental-art-'+(i+4)+'.toge']);
  if(before.some(n=>n.parent!==scene)||ROOT_NAMES.some(n=>!scene.getObjectByName(n)))throw Error('Native art changed prior scene ownership');
  const nodes=scene.children.filter(o=>!before.includes(o));return {house,models:frontModels,residences,serviceFrontage,lakeLot,museumCue:{...a.museumCue},postOffice:{...a.postOffice},busStop:{...a.busStop},roadEdge,delineators:{...a.delineators},nodes,proof:{manifestSHA:ART_SHA,apronSHA:APRON_SHA,originalModels:RESIDENT_ART_SOURCE.length,originalRootGroups:9,originalReflectorSourceTriangles:reflect.triangles,originalApronTriangles:204,priorNodesUnchanged:true},dispose(){for(const n of nodes)n.removeFromParent()}};
 }catch(e){for(const n of scene.children.slice())if(!before.includes(n))n.removeFromParent();throw e}
}

