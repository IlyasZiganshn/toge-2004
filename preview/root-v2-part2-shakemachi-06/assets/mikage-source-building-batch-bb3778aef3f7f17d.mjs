// Batching of exact existing native GLTF source shop/timber-house prototypes.
// No new visual source mesh or image; preserves post-b9 original UV/vergeHeight
// attributes, shader/material identity, source positions/normal directions and
// index winding. Original transparent, replacement, physics and light nodes
// are untouched. Runs once before the existing native prototype cloning.
const names=(prefix,n)=>Array.from({length:n},(_,i)=>prefix+i);
const SHOP=[
 ['Cardboard cartons',names('carton_',48),576],
 ['Paper boxes',names('paper_box_',48),576],
 ['Stock shelf',names('stock_shelf_',12),144],
 ['Shop fluorescent tubes',names('fluorescent_',9),108],
 ['Shop anodized aluminum',['transom',...names('facade_mullion_',9)],120]
];
const HOUSE=[
 ['Rounded kawara',names('front_tile_',30),2760],
 ['Rounded kawara',names('rear_tile_',30),2760],
 ['Cedar slat',names('entry_lath_',10),120]
];
const check=(v,n)=>{if(!v)throw Error('Native rigid prototype batch: '+n)};
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function prepare(T,root,spec,kind){
 check(root?.isGroup&&T?.Attr&&T?.Mesh&&T?.Geometry,'actual original prototype '+kind);
 root.updateWorldMatrix(true,true);
 const originals=root.children.slice(),seen=new Set,prepared=[];
 for(const [name,list,expectedTris] of spec){
  const wanted=new Set(list),rows=originals.filter(o=>wanted.has(o.name));
  check(rows.length===list.length&&new Set(rows.map(o=>o.name)).size===list.length,'exact source names '+name+' '+rows.length);
  const f=rows[0],mat=f.material,g0=f.geometry,keys=Object.keys(g0.attributes).sort();
  check(mat?.isMeshStandardMaterial&&!Array.isArray(mat)&&mat.name===name&&!mat.transparent&&mat.opacity===1&&mat.alphaTest===0&&!mat.alphaToCoverage&&mat.depthWrite&&mat.depthTest,'same opaque original material '+name);
  check(same(keys,['normal','position','uv','vergeHeight']),'exact hydrated b9 attribute schema '+name+' '+keys);
  let vertices=0,indices=0,oldBytes=0;
  const transformed=[],ranges=[];
  for(const row of rows){
   const g=row.geometry,p=g.getAttribute('position');row.updateMatrix();
   check(row.parent===root&&row.children.length===0&&row.isMesh&&!row.isSkinnedMesh&&!row.isInstancedMesh&&!seen.has(row)&&row.material===mat&&row.visible===f.visible&&row.castShadow===f.castShadow&&row.receiveShadow===f.receiveShadow&&row.frustumCulled===f.frustumCulled&&row.layers.mask===f.layers.mask&&row.renderOrder===f.renderOrder&&row.onBeforeRender===f.onBeforeRender&&row.onAfterRender===f.onAfterRender&&!row.customDepthMaterial&&!row.customDistanceMaterial&&!row.morphTargetInfluences&&row.matrix.determinant()>0&&row.matrix.elements.every(Number.isFinite),'static source draw state '+row.name);
   check(g.index&&g.index.itemSize===1&&!g.index.normalized&&(g.index.array instanceof Uint16Array||g.index.array instanceof Uint32Array)&&g.index.count%3===0&&g.groups.length===0&&g.drawRange.start===0&&(g.drawRange.count===Infinity||g.drawRange.count===g.index.count)&&Object.keys(g.morphAttributes).length===0&&same(Object.keys(g.attributes).sort(),keys),'single source indexed geometry '+row.name);
   for(const key of keys){const a=g.attributes[key],ref=g0.attributes[key];check(!a.isInterleavedBufferAttribute&&a.array instanceof Float32Array&&a.itemSize===ref.itemSize&&a.normalized===ref.normalized&&a.count===p.count&&a.array.length===a.itemSize*a.count,'native hydrated source attribute '+row.name+' '+key);oldBytes+=a.array.byteLength;}
   for(const i of g.index.array)check(i>=0&&i<p.count,'original index range '+row.name);
   // Native r188 applies the original local matrix to positions and its
   // inverse-transpose normalMatrix to oriented normals. UV/vergeHeight
   // remain literally the exact original source post-b9 attribute bytes.
   const local=g.clone();local.applyMatrix4(row.matrix);
   for(const key of ['uv','vergeHeight'])check(same(local.attributes[key].array,g.attributes[key].array),'b9 shader attribute unchanged '+row.name+' '+key);
   for(const key of ['position','normal'])check(local.attributes[key].array.every(Number.isFinite),'finite source transformed '+row.name+' '+key);
   if(!g.boundingSphere)g.computeBoundingSphere();
   transformed.push({row,local,sphere:g.boundingSphere.clone().applyMatrix4(row.matrix)});
   ranges.push({name:row.name,firstVertex:vertices,vertexCount:p.count,firstIndex:indices,indexCount:g.index.count});
   vertices+=p.count;indices+=g.index.count;oldBytes+=g.index.array.byteLength;seen.add(row);
  }
  check(indices/3===expectedTris&&vertices<=65535,'exact source geometry count '+name+' '+indices/3);
  const geo=new T.Geometry(),index=new Uint16Array(indices);let newBytes=index.byteLength;
  for(const key of keys){const a=g0.attributes[key],array=new Float32Array(vertices*a.itemSize);let off=0;for(const x of transformed){const src=x.local.attributes[key].array;array.set(src,off);off+=src.length;}check(off===array.length,'complete source attribute '+key);geo.setAttribute(key,new T.Attr(array,a.itemSize,a.normalized));newBytes+=array.byteLength;}
  let at=0,base=0;
  for(const {row}of transformed){const g=row.geometry;for(const i of g.index.array)index[at++]=i+base;base+=g.attributes.position.count;}
  check(at===indices&&base===vertices,'complete rebased source indices');
  geo.setIndex(new T.Attr(index,1));geo.computeBoundingBox();
  geo.boundingSphere=transformed[0].sphere.clone();for(const x of transformed.slice(1))geo.boundingSphere.union(x.sphere);
  const mesh=new T.Mesh(geo,mat);mesh.name='MikageNativeSourceBatch_'+kind+'_'+list[0];mesh.userData={nativeSourcePrototypeBatch:true,sourceNames:rows.map(o=>o.name)};
  mesh.visible=f.visible;mesh.castShadow=f.castShadow;mesh.receiveShadow=f.receiveShadow;mesh.frustumCulled=f.frustumCulled;mesh.renderOrder=f.renderOrder;mesh.layers.mask=f.layers.mask;mesh.onBeforeRender=f.onBeforeRender;mesh.onAfterRender=f.onAfterRender;
  prepared.push({mesh,rows,ranges,oldBytes,newBytes,triangles:indices/3,vertices});
 }
 return {root,originals,prepared,kind};
}
export function batchMikageSourceBuildings(T,shop,house){
 try{
  // Both assets fully validated before either source root is changed.
  const a=prepare(T,shop,SHOP,'shop'),b=prepare(T,house,HOUSE,'timber');
  const result={scope:'original static source prototypes only, after native b9 and building replacement',extraSamplers:0,sourceMaterialMapAndVertexShadingUnchanged:true,transparentOriginalMeshesUntouched:true,sourceGeometryShapeIndexWindingPreserved:true};
  for(const q of [a,b]){
   const {root,originals,prepared,kind}=q;
   const before=prepared.reduce((v,b)=>v+b.rows.length,0),tris=prepared.reduce((v,b)=>v+b.triangles,0);
   for(const b of prepared){root.add(b.mesh);for(const row of b.rows)root.remove(row);}
   const metrics={originalSourceRows:before,mergedRows:prepared.length,drawReduction:before-prepared.length,originalSourceTriangles:tris,batchedTriangles:tris,previousGPUBufferBytes:prepared.reduce((v,b)=>v+b.oldBytes,0),newGPUBufferBytes:prepared.reduce((v,b)=>v+b.newBytes,0),sourceChildrenBefore:originals.length,sourceChildrenAfter:root.children.length,groups:prepared.map(b=>({name:b.mesh.name,triangles:b.triangles,vertices:b.vertices,ranges:b.ranges}))};
   root.userData.nativeSourcePrototypeBatch={drawReduction:metrics.drawReduction,originalSourceRows:metrics.originalSourceRows,mergedRows:metrics.mergedRows,originalSourceTriangles:tris};result[kind]=metrics;
  }
  return result;
 }catch(e){console.warn('Optional native source building batches skipped; original village retained:',e.message);return null}
}
