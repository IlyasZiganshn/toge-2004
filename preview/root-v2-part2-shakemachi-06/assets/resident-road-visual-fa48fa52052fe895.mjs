// Permanent exact prepacked road VISIBLE layer; no survey/terrain generation.
// Original contact asset remains separately resident in unified physics.
import {readPackedSector} from './pack-sector-geometry.mjs';
const PINS=Object.freeze([
 ['native-road',72376,3511496,'0f76626f263451f7bccad86ca29ba21a5acd7e51e229450fd22c317f613d0f06','Shakemachi 33/126/28 — connected road contact triangles',true],
 ['connector-road',8812,365692,'f9a9982f3379173e09630175544de53494f0e3679add1865566fed573ff7cdfc','Unified Mikage–Haruna / continuous physical connector',true],
 ['north-turn',664,36612,'291f44b174d4fc2ccbd84a5118b0f660f18af505808b50cc7511397e6d04b82b','Route28 northern continuation / modelled turning ring',true],
 ['south-turn',640,35524,'fab2be78cbb905e9c80c00abe09b727131e550ecb71496f4c4ceb9cf72894d8f','Route33 southern continuation / modelled turning ring',true,'south-turn-repave-fab2be78cbb905e9.toge'],
 ['south-turn-apron',1758,83392,'a319b2e2055bfc9e57c369da65fa9c599652ddb0a0d76d7f9118413bd7baefa6','Shakemachi 33/126/28 / modeled welded turn apron and earthwork',true,'south-turn-apron-a319b2e2055bfc9e.toge'],
 ['shrine-parking',2746,102456,'2ead19f0f9047644ade8a8a38a3c174b742b267ebdfab11cc78bccea4f9a8fe8','Shrine visitor parking / physically drivable',false]
]);
export const RESIDENT_ROAD_NAMES=Object.freeze(PINS.map(p=>p[0]));
export const RESIDENT_ROAD_FACES=86996;
export const RESIDENT_ROAD_BYTES=4135172;
export const RESIDENT_CONTACT_SHA='63246256efa70a4d9e2c208c7ed24c371bf9c948e500a0cdffd2fd589e5d4bdf';
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join('');
export async function makeResidentRoadMaterials(T,{loadRoadScans,scannedRoadMaterial}){
 if(!T?.pbr||!T?.Material||typeof loadRoadScans!=='function'||typeof scannedRoadMaterial!=='function')throw Error('Native resident road material adapter absent');
 const pavement=await loadRoadScans(T),asphalt=scannedRoadMaterial(T,pavement),verge=new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98,side:2}),parking=new T.Material({...T.pbr('asphalt',1,1),vertexColors:true,roughness:.93,metalness:0});
 return {standard:[asphalt,verge],parking};
}
function meshFrom(T,d,material,name){
 // Native root Attr:q is Float32BufferAttribute, including when passed
 // a Uint32 input. WebGL ELEMENT_ARRAY_BUFFER requires the original integer
 // bytes. Prefer explicitly exposed native io; q's exact superclass is io.
 const BufferAttr=T.BufferAttr??Object.getPrototypeOf(T.Attr);
 const attr=(array,size,normalized=false)=>{const q=new BufferAttr(array,size,normalized);if(!q.isBufferAttribute||q.array!==array||q.itemSize!==size||q.normalized!==normalized)throw Error('Resident native raw BufferAttribute identity mismatch '+name);return q};
 if(!(d.index instanceof Uint16Array||d.index instanceof Uint32Array))throw Error('Resident native integer index required '+name);
 const g=new T.Geometry();for(const [k,v]of Object.entries(d.attributes))g.setAttribute(k,attr(v.array,v.itemSize,v.normalized));g.setIndex(attr(d.index,1));for(const q of d.groups)g.addGroup(q.start,q.count,q.materialIndex);g.computeBoundingBox();g.computeBoundingSphere();
 const m=new T.Mesh(g,material);m.name=name;m.receiveShadow=true;m.frustumCulled=true;m.matrixAutoUpdate=false;m.userData.togeResidentRoad=true;return m;
}
export async function loadResidentRoadVisual({T,scene,materials,baseURL=new URL('./resident-road-visual-early/',import.meta.url).href,fetcher=fetch,signal}){
 if(!scene?.isScene||scene.parent||!T?.Geometry||!T?.Attr||!T?.Mesh||!Array.isArray(materials?.standard)||materials.standard.length!==2||materials.standard.some(m=>!m?.isMaterial)||!materials.parking?.isMaterial)throw Error('Incomplete resident road scene/material binding');
 const records=await Promise.all(PINS.map(async ([id,faces,bytes,sha,name,chart,asset])=>{
  const response=await fetcher(new URL(asset??id+'.toge',baseURL),{cache:'force-cache',signal});if(!response.ok)throw Error('Resident road HTTP '+response.status+' '+id);const raw=await response.arrayBuffer();if(raw.byteLength!==bytes||await hex(raw)!==sha)throw Error('Resident road checksum '+id);
  const d=readPackedSector(raw);if(d.header.key!==id||d.header.triangles!==faces||d.index.length!==faces*3)throw Error('Resident visual native face count '+id);
  const required={position:3,normal:3,color:3,uv:2,uv1:2,...(chart?{roadStation:4}:{})};for(const [k,n]of Object.entries(required)){const a=d.attributes[k];if(!(a?.array instanceof Float32Array)||a.itemSize!==n||a.array.length!==d.header.vertices*n)throw Error('Resident road attribute '+id+'/'+k);}
  if(chart){if(d.groups.length!==2||d.groups[0].start!==0||d.groups[0].materialIndex!==0||d.groups[1].materialIndex!==1||d.groups[1].start!==d.groups[0].count||d.groups[0].count+d.groups[1].count!==d.index.length)throw Error('Resident road material ownership '+id)}else if(d.groups.length)throw Error('Parking native material ownership '+id);
  return {id,faces,bytes,sha,decoded:d,mesh:meshFrom(T,d,chart?materials.standard:materials.parking,name)};
 }));
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 // Attach all verified roads atomically; no incomplete geometric world visible.
 for(const r of records){r.geometry=r.mesh.geometry;r.index=r.geometry.index;r.attributes=Object.fromEntries(Object.entries(r.geometry.attributes));Object.freeze(r.attributes);Object.freeze(r)}
 const byId=new Map(records.map(r=>[r.id,r])),connector=byId.get('connector-road'),state=Object.freeze({sourceRegionalFaces:76426,seamErrorM:0,overlappingInterior:0,faces:8812,legacyStation:2048,source:'Exact immutable resident native connector visual / separate resident physics'});
 scene.add(...records.map(r=>r.mesh));
 const contract=Object.freeze({positions:Array.from(connector.decoded.attributes.position.array),indices:connector.decoded.index,state});
 return Object.freeze({scene,records:Object.freeze(records),byId,connector:contract,connectorRoad:connector.mesh,connectorMaterials:materials.standard,totalFaces:RESIDENT_ROAD_FACES,totalBytes:RESIDENT_ROAD_BYTES,assertAttached(){for(const r of records){if(r.mesh.parent!==scene||r.mesh.visible!==true||r.mesh.geometry!==r.geometry||r.geometry.index!==r.index||r.index.array!==r.decoded.index||!(r.index.array instanceof Uint16Array||r.index.array instanceof Uint32Array)||r.index.count!==r.faces*3||Object.entries(r.attributes).some(([k,a])=>r.geometry.attributes[k]!==a)||r.mesh.userData.togeResidentRoad!==true)throw Error('Resident road no longer visible/owned '+r.id)}return true}});
}
