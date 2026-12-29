import {nativeTypedAttribute,nativeIndexAttribute} from "./native-typed-attribute.mjs";
// Quality-neutral batch of only owned static opaque native cell meshes.
// Original survey/contact meshes and special materials are never merged.
// Same native transform/material/attributes/layers/shadow flags; exact triangles.
export function* batchStaticCell(T,cell){
 const groups=new Map(),stats={sources:0,batches:0,drawsSaved:0,triangles:0};
 function eligible(o){const g=o.geometry,m=o.material;
  return o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.visible&&o.children.length===0&&m&&!Array.isArray(m)&&!m.transparent&&m.opacity===1&&g&&!g.userData.keepAcrossRoadCells&&!g.attributes.survey&&!g.morphAttributes.position?.length&&!g.groups.length&&g.drawRange.start===0&&g.drawRange.count>=(g.index?.count??g.attributes.position?.count??0)&&!o.customDepthMaterial&&!o.customDistanceMaterial&&Object.keys(o.userData??{}).length===0&&Object.keys(g.userData??{}).length===0&&Object.values(g.attributes).every(a=>a.array&&!a.isInterleavedBufferAttribute&&!a.isInstancedBufferAttribute);
 }
 const IDs=new WeakMap();let id=0;
 const ident=o=>{if(!IDs.has(o))IDs.set(o,++id);return IDs.get(o)};
 for(const o of cell.children.slice()){
  if(!eligible(o))continue;const g=o.geometry;
  if(o.matrixAutoUpdate)o.updateMatrix();
  const attrs=Object.keys(g.attributes).sort().map(k=>{const a=g.attributes[k];return [k,a.array.constructor.name,a.itemSize,a.normalized].join(':')}).join('|');
  // Native default callbacks only: preserve special per-object shader/update behaviour.
  const callbacks=[o.onBeforeRender,o.onAfterRender,o.onBeforeShadow,o.onAfterShadow].map(ident).join(',');
  const key=[ident(o.material),attrs,o.matrix.elements.join(','),o.castShadow,o.receiveShadow,o.layers.mask,o.renderOrder,o.frustumCulled,callbacks,Object.keys(g.userData).join(','),Object.keys(o.userData).join(',')].join('/');
  let list=groups.get(key);if(!list)groups.set(key,list=[]);list.push(o)
 }
 for(const list of groups.values()){
  if(list.length<2)continue;
  const first=list[0],g0=first.geometry,keys=Object.keys(g0.attributes),n=list.reduce((a,o)=>a+o.geometry.attributes.position.count,0),ni=list.reduce((a,o)=>a+(o.geometry.index?.count??o.geometry.attributes.position.count),0);
  if(ni%3||n>250000)continue; // bound worst work and keep native small sector identity
  const g=new T.Geometry(),index=new (n<=65536?Uint16Array:Uint32Array)(ni);
  for(const key of keys){const a=g0.attributes[key],v=new a.array.constructor(n*a.itemSize);let off=0;
   for(const o of list){const x=o.geometry.attributes[key];v.set(x.array,off);off+=x.array.length}
   g.setAttribute(key,nativeTypedAttribute(T,v,a.itemSize,a.normalized));yield
  }
  let offset=0,base=0;for(const o of list){const g=o.geometry,ix=g.index,n=g.attributes.position.count;for(let i=0;i<(ix?.count??n);i++)index[offset++]=base+(ix?ix.getX(i):i);base+=n;yield}
  g.setIndex(nativeIndexAttribute(T,index));g.computeBoundingBox();g.computeBoundingSphere();
  const m=first.clone(false);m.geometry=g;m.name=first.name||first.material.name||'native static cell batch';m.userData={...first.userData,togeStaticCellBatch:list.length};
  for(const o of list){cell.remove(o);o.geometry.dispose()}cell.add(m);
  stats.sources+=list.length;stats.batches++;stats.drawsSaved+=list.length-1;stats.triangles+=ni/3;
  yield;
 }
 return stats
}
