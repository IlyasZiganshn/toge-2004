// Existing downloaded Nix_Dektara CC BY 4.0 source mesh batching only.
// Same source material + exact same native local matrix: concatenate original
// indexed attribute bytes (no matrix bake, geometry shape, UV, normal, tangent,
// original material, source textures or actuators modified).
const GROUPS=[
 ['int1',[261,267]],
 ['int1',[315,327]],
 ['int1.001',[319,321,323,325,341,361,363]],
 ['int1.001',[343,387]],
 ['int1.001',[369,371,373,375,377,379]],
 ['int1.001',[391,393]],
 ['int1.001',[329,331,365]],
 ['int1.001',[333,335,367]],
 ['int1',[227,229,233]],
 ['int1',[534,536]]
];
const check=(value,what)=>{if(!value)throw Error('Stock static source batching: '+what)};
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
const count=(meshes)=>meshes.reduce((a,m)=>a+m.geometry.index.count/3,0);
export function batchStockStatic(T,d){
 const root=d.st;
 try{
  check(T?.Attr&&root?.name==='DownloadedCabinStatic'&&root.children.length===(d.compact?11:61),'exact original source scope');
  const all=root.children.slice(),seen=new Set(),batches=[];
  for(const [matName,ids] of (d.compact?GROUPS.filter(([,ids])=>ids[0]===391):GROUPS)){
   const rows=all.filter(o=>ids.includes(o.userData?.sourceNode));
   check(rows.length===ids.length&&rows.every(o=>o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&o.parent===root&&o.children.length===0&&!seen.has(o)),'direct rigid source rows '+ids);
   const first=rows[0],mat=first.material,g0=first.geometry;
   check(!Array.isArray(mat)&&mat.isMeshStandardMaterial&&mat.name===matName&&!mat.transparent&&mat.opacity===1&&mat.alphaTest===0&&!mat.alphaToCoverage&&mat.depthTest&&mat.depthWrite&&!mat.aoMap,'opaque original source material '+matName);
   first.updateMatrix();const matrix=first.matrix.toArray(),names=Object.keys(g0.attributes).sort();
   const sourceAO=mat.userData.sourceLocalAO===true,layout=matName==='int1'?['normal','position','tangent','uv']:['normal','position','uv'];
   if(sourceAO)layout.unshift('aTogeSourceAO');
   check(equal(names,layout),'source attribute names '+ids);
   let verts=0,indices=0,oldBytes=0;
   for(const row of rows){
    row.updateMatrix();const g=row.geometry,p=g.attributes.position;
    check(row.material===mat&&equal(row.matrix.toArray(),matrix)&&row.visible===first.visible&&row.frustumCulled===first.frustumCulled&&row.renderOrder===first.renderOrder&&row.layers.mask===first.layers.mask&&row.castShadow===first.castShadow&&row.receiveShadow===first.receiveShadow&&row.matrixAutoUpdate===first.matrixAutoUpdate&&row.matrixWorldAutoUpdate===first.matrixWorldAutoUpdate&&row.onBeforeRender===first.onBeforeRender&&row.onAfterRender===first.onAfterRender&&!row.customDepthMaterial&&!row.customDistanceMaterial&&!row.morphTargetInfluences,'same original transform/draw state '+row.name);
    check(g.index&&g.index.itemSize===1&&!g.index.normalized&&g.index.array instanceof Uint32Array&&g.index.count%3===0&&g.groups.length===0&&g.drawRange.start===0&&(g.drawRange.count===Infinity||g.drawRange.count===g.index.count)&&Object.keys(g.morphAttributes).length===0&&equal(Object.keys(g.attributes).sort(),names),'original indexed source geometry '+row.name);
    for(const name of names){const a=g.attributes[name],b=g0.attributes[name];check(!a.isInterleavedBufferAttribute&&(name==='aTogeSourceAO'?sourceAO&&a.array instanceof Uint8Array&&a.itemSize===2&&a.normalized===true:a.array instanceof Float32Array)&&a.array.constructor===b.array.constructor&&a.itemSize===b.itemSize&&a.normalized===b.normalized&&a.count===p.count&&a.array.length===a.count*a.itemSize,'exact source attribute layout '+row.name+' '+name);oldBytes+=a.array.byteLength}
    for(const i of g.index.array)check(i>=0&&i<p.count,'source index range '+row.name);
    verts+=p.count;indices+=g.index.count;oldBytes+=g.index.array.byteLength;seen.add(row);
   }
   check(verts<=65535&&indices>0,'bounded Uint16 rebasing '+ids);
   const geo=new g0.constructor(),attrs={};let newBytes=indices*2;
   for(const name of names){const a=g0.attributes[name],value=new a.array.constructor(verts*a.itemSize);let offset=0;for(const row of rows){const bytes=row.geometry.attributes[name].array;value.set(bytes,offset);offset+=bytes.length;}
    check(offset===value.length,'complete source attribute copy');attrs[name]=value;geo.setAttribute(name,new T.Attr(value,a.itemSize,a.normalized));newBytes+=value.byteLength;
   }
   const index=new Uint16Array(indices);let off=0,base=0;const ranges=[];
   for(const row of rows){const g=row.geometry;for(const i of g.index.array)index[off++]=i+base;ranges.push({sourceNode:row.userData.sourceNode,firstVertex:base,vertexCount:g.attributes.position.count,firstIndex:off-g.index.count,indexCount:g.index.count});base+=g.attributes.position.count;}
   check(off===indices&&base===verts,'complete source rebasing');
   geo.setIndex(new T.Attr(index,1));geo.computeBoundingBox();
   // Union the original conservative local culling spheres (same matrix),
   // not merely a new tight vertex sphere. Thus any source mesh accepted
   // by its original frustum test remains represented by the batch.
   for(const row of rows){if(!row.geometry.boundingSphere)row.geometry.computeBoundingSphere();}
   geo.boundingSphere=rows[0].geometry.boundingSphere.clone();for(const row of rows.slice(1))geo.boundingSphere.union(row.geometry.boundingSphere);
   const mesh=new first.constructor(geo,mat);mesh.name='DownloadedCabinStaticBatch_'+matName+'_'+ids.join('_');mesh.userData={downloadedStockStaticSourceBatch:true,sourceNodes:rows.map(o=>o.userData.sourceNode)};
   mesh.position.copy(first.position);mesh.quaternion.copy(first.quaternion);mesh.scale.copy(first.scale);mesh.matrix.copy(first.matrix);mesh.matrixAutoUpdate=first.matrixAutoUpdate;mesh.matrixWorldAutoUpdate=first.matrixWorldAutoUpdate;mesh.visible=first.visible;mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.frustumCulled=first.frustumCulled;mesh.renderOrder=first.renderOrder;mesh.layers.mask=first.layers.mask;mesh.onBeforeRender=first.onBeforeRender;mesh.onAfterRender=first.onAfterRender;
   check(equal(mesh.matrix.toArray(),matrix),'exact native batch matrix');
   batches.push({mesh,rows,ranges,verts,indices,oldBytes,newBytes});
  }
  // No source mutation until every strict group is prepared. Actual native
  // geometry source rows retain the same material, UV, positions and triangles.
  // Original unbatched source clock, chart, radio, needles, guards, wheel,
  // selector and hands remain the same native objects.
  const before=count(all),after=count(all.filter(row=>!seen.has(row)))+batches.reduce((v,b)=>v+b.indices/3,0);
  check(before===after,'exact source static triangle count');
  for(const b of batches){root.add(b.mesh);for(const row of b.rows)root.remove(row);}
  const metrics={scope:'stock static donor only',sourceMeshesBefore:all.length,sourceMeshesAfter:root.children.length,sourceTrianglesBefore:before,sourceTrianglesAfter:after,materialBatches:batches.length,maxDrawReduction:all.length-root.children.length,previousGPUAttributeIndexBytes:batches.reduce((v,b)=>v+b.oldBytes,0),newGPUAttributeIndexBytes:batches.reduce((v,b)=>v+b.newBytes,0),sameMatricesAndOriginalMaterials:true,sourceAttributeBytesExact:true,sourceUVNormalTangentExact:true,sourceIndicesRebasedOnly:true,sourceModelsTexturesUnchanged:true,additionalTextures:0,additionalSamplers:0,sourceLocalAOByteExact:true,sourceLocalAOBatchedVertexBytes:batches.reduce((v,b)=>v+(b.mesh.geometry.getAttribute('aTogeSourceAO')?.array.byteLength??0),0),sourceLocalAOBatches:batches.filter(b=>b.mesh.geometry.hasAttribute('aTogeSourceAO')).length,groups:batches.map(b=>({name:b.mesh.name,triangles:b.indices/3,vertices:b.verts,sourceRanges:b.ranges}))};
  return metrics;
 }catch(e){console.warn('Original stock cockpit preserved; optional exact static batching unavailable:',e.message);return null}
}

// Optional visual coefficients must never disable the verified source
// draw-batch fallback. This is used only before any original static grouping
// has committed, after a coefficient installation and a failed batch guard.
export function discardStockSourceAOForPerf(d){
 check(d?.st?.children.length===61,'source static fallback before any batch commit');
 const geometries=new Set,materials=new Set;
 for(const root of [d.st,d.wh,d.ge,...Object.values(d.needles??{}),d.radio].filter(Boolean))root.traverse(o=>{if(!o.isMesh)return;
  if(o.geometry?.hasAttribute('aTogeSourceAO'))geometries.add(o.geometry);
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.userData?.sourceLocalAO===true)materials.add(m);
 });
 for(const g of geometries)g.deleteAttribute('aTogeSourceAO');
 for(const m of materials){delete m.userData.sourceLocalAO;m.needsUpdate=true;}
 return {removedAttributes:geometries.size,restoredSourceMaterials:materials.size};
}

// The authorized original Ricy head unit includes repeated authored buttons:
// full original attribute/index byte equality is proven before any instances.
// Distinct original local TRS (already decomposed by the native GLTFLoader)
// are retained as immutable instance matrices, not baked/re-sculpted meshes.
const RADIO=[
 ['bwhlightamericanjapanese__0',[350,352]],
 ['Material_156',[355,358,361,364]],
 ['Material_156',[367,370,373,376,379,382,385]]
];
const exactBytes=(a,b)=>{if(a.constructor!==b.constructor||a.byteLength!==b.byteLength)return false;const x=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),y=new Uint8Array(b.buffer,b.byteOffset,b.byteLength);return x.every((v,i)=>v===y[i]);};
export function instanceStockRadioButtons(T,d){
 try{
  check(T?.InstancedMesh&&d.radio,'native source radio root');
  const source=[];d.radio.traverse(o=>{if(o.isMesh)source.push(o)});
  check(source.length===16,'exact native radio source mesh census');
  const batches=[];
  for(const [matName,ids] of RADIO){
   const rows=source.filter(o=>ids.includes(o.userData?.sourceNode));
   check(rows.length===ids.length,'original repeated buttons '+ids);
   const f=rows[0],parent=f.parent,g=f.geometry,m=f.material,names=Object.keys(g.attributes).sort();
   check(parent&&m.isMeshStandardMaterial&&m.name===matName&&!m.transparent&&m.opacity===1&&m.alphaTest===0&&!m.alphaToCoverage&&m.depthTest&&m.depthWrite,'opaque original button material '+matName);
   check(g.index&&g.groups.length===0&&g.drawRange.start===0&&(g.drawRange.count===Infinity||g.drawRange.count===g.index.count)&&Object.keys(g.morphAttributes).length===0,'native source button topology');
   for(const row of rows){
    const a=row.geometry;row.updateMatrix();const e=row.matrix.elements;
    // Native Three's instance normal correction is exact for orthogonal TRS
    // basis columns. Do not use raw GLB matrix/shear.
    const c=[e[0]*e[4]+e[1]*e[5]+e[2]*e[6],e[0]*e[8]+e[1]*e[9]+e[2]*e[10],e[4]*e[8]+e[5]*e[9]+e[6]*e[10]];
    check(row.parent===parent&&row.children.length===0&&row.isMesh&&!row.isSkinnedMesh&&!row.isInstancedMesh&&row.material===m&&row.matrix.determinant()>0&&c.every(v=>Math.abs(v)<1e-9)&&Array.from(e).every(Number.isFinite)&&row.castShadow===f.castShadow&&row.receiveShadow===f.receiveShadow&&row.frustumCulled===f.frustumCulled&&row.layers.mask===f.layers.mask&&row.visible===f.visible&&row.renderOrder===f.renderOrder&&row.onBeforeRender===f.onBeforeRender&&row.onAfterRender===f.onAfterRender&&!row.customDepthMaterial&&!row.customDistanceMaterial,'original native button TRS/state '+row.name);
    check(a.index&&a.groups.length===0&&a.drawRange.start===0&&(a.drawRange.count===Infinity||a.drawRange.count===a.index.count)&&Object.keys(a.morphAttributes).length===0&&equal(Object.keys(a.attributes).sort(),names)&&exactBytes(a.index.array,g.index.array),'exact repeated source index '+row.name);
    for(const key of names){const p=a.attributes[key],q=g.attributes[key];check(!p.isInterleavedBufferAttribute&&!q.isInterleavedBufferAttribute&&p.itemSize===q.itemSize&&p.normalized===q.normalized&&p.count===q.count&&exactBytes(p.array,q.array),'exact repeated source geometry '+row.name+' '+key)}
   }
   const mesh=new T.InstancedMesh(g,m,rows.length);mesh.name='DownloadedStockRadioSourceButtons_'+ids.join('_');mesh.userData={downloadedStockRadioSourceBatch:true,sourceNodes:rows.map(o=>o.userData.sourceNode)};
   for(let i=0;i<rows.length;i++)mesh.setMatrixAt(i,rows[i].matrix);
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();
   mesh.visible=f.visible;mesh.castShadow=f.castShadow;mesh.receiveShadow=f.receiveShadow;mesh.frustumCulled=f.frustumCulled;mesh.renderOrder=f.renderOrder;mesh.layers.mask=f.layers.mask;mesh.onBeforeRender=f.onBeforeRender;mesh.onAfterRender=f.onAfterRender;
   const bytes=g.index.array.byteLength+Object.values(g.attributes).reduce((a,b)=>a+b.array.byteLength,0);
   batches.push({mesh,rows,parent,matName,bytes});
  }
  const oldTriangles=batches.reduce((a,b)=>a+b.rows.length*b.mesh.geometry.index.count/3,0);
  for(const b of batches){b.parent.add(b.mesh);for(const row of b.rows)b.parent.remove(row);}
  return {radioSourceMeshesBefore:source.length,radioSourceMeshesAfter:source.length-batches.reduce((a,b)=>a+b.rows.length,0)+batches.length,instancedSourceRows:batches.reduce((a,b)=>a+b.rows.length,0),originalRepeatedTriangles:oldTriangles,sourceBatches:batches.length,maxDrawReduction:batches.reduce((a,b)=>a+b.rows.length-1,0),sourceGeometryObjectAndMaterialExact:true,existingScreenUntouched:true,sourceInstanceMatrixBytes:batches.reduce((a,b)=>a+b.mesh.instanceMatrix.array.byteLength,0),repeatedGPUBufferBytesSaved:batches.reduce((a,b)=>a+b.bytes*(b.rows.length-1),0),extraSamplers:0,groups:batches.map(b=>({name:b.mesh.name,nodes:b.mesh.userData.sourceNodes,count:b.mesh.count,trianglesEach:b.mesh.geometry.index.count/3}))};
 }catch(e){console.warn('Original downloaded radio preserved; optional exact source button instancing unavailable:',e.message);return null}
}
