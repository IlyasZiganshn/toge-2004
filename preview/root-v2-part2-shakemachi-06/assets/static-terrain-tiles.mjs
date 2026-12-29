import {nativeTypedAttribute,nativeIndexAttribute} from "./native-typed-attribute.mjs";
// Exact render-only spatial banks. Physics and authored geometry are untouched.
// Each source triangle belongs to one tile; all vertex attributes and native
// indices are preserved, so seams, normals, UVs and material shaders are exact.
export function planTiles(g, span=128){
 const p=g.getAttribute('position'), idx=g.index, n=idx?.count;
 if(!p||!idx||!Number.isInteger(n/3)||g.morphAttributes.position?.length||
    g.drawRange.start!==0||g.drawRange.count<n)throw Error('Unsupported static terrain geometry');
 const groups=g.groups.length?[...g.groups].sort((a,b)=>a.start-b.start):[{start:0,count:n,materialIndex:0}];let next=0;for(const g of groups){if(g.start!==next)throw Error('Source groups overlap or leave a gap');next+=g.count}if(next!==n)throw Error('Source groups do not cover all native triangle indices');
 const banks=new Map(); let assigned=0;
 for(const group of groups){
  if(group.start%3||group.count%3||group.start<0||group.start+group.count>n)throw Error('Invalid native triangle material range');
  for(let i=group.start;i<group.start+group.count;i+=3){
   const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
   const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
   const key=Math.floor(x/span)+','+Math.floor(z/span);
   let tile=banks.get(key);if(!tile){tile={key,parts:new Map(),bounds:[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]};banks.set(key,tile)}
   let part=tile.parts.get(group.materialIndex);if(!part){part=[];tile.parts.set(group.materialIndex,part)}
   part.push(a,b,c);assigned+=3;
   for(const k of [a,b,c]){
    const xyz=[p.getX(k),p.getY(k),p.getZ(k)];
    for(let j=0;j<3;j++){tile.bounds[j]=Math.min(tile.bounds[j],xyz[j]);tile.bounds[j+3]=Math.max(tile.bounds[j+3],xyz[j]);}
   }
  }
 }
 if(assigned!==n)throw Error('Source geometry groups overlap or omit triangle faces');
 return [...banks.values()];
}
export function tileStaticTerrain(T,scene,{span=128,minimum=8192,allowed=o=>/^Shakemachi survey DSM \/ road-adjusted cut and fill/.test(o.name)}={}){
 const sources=[];scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.visible&&allowed(o)&&o.geometry?.index?.count>=minimum*3)sources.push(o)});
 const stats={span,meshes:0,tiles:0,triangles:0,sourceNames:[]};
 for(const src of sources){
  const old=src.geometry,bank=planTiles(old,span);
  if(bank.length<2)continue;
  old.computeBoundingBox();old.computeBoundingSphere();
  const parent=src.parent;const clones=[];
  for(const tile of bank){
   const g=new T.Geometry();
   for(const [k,v] of Object.entries(old.attributes))g.setAttribute(k,v);
   const Index=old.index.array.constructor, len=[...tile.parts.values()].reduce((n,a)=>n+a.length,0), ids=new Index(len);
   let offset=0;
   for(const [material,part] of tile.parts){ids.set(part,offset);if(old.groups.length)g.addGroup(offset,part.length,material);offset+=part.length}
   g.setIndex(nativeIndexAttribute(T,ids));
   g.boundingBox=old.boundingBox.clone();g.boundingBox.min.set(...tile.bounds.slice(0,3));g.boundingBox.max.set(...tile.bounds.slice(3));
   g.boundingSphere=old.boundingSphere.clone();g.boundingBox.getBoundingSphere(g.boundingSphere);
   const m=src.clone(false);m.geometry=g;m.name=src.name+' / tile '+tile.key;m.frustumCulled=true;
   m.userData={...src.userData,harunaStaticCullBox:tile.bounds.map((v,i)=>v+(i<3?-.001:.001)),terrainTile:tile.key};
   clones.push(m);
  }
  // Keep source identity, material and full geometry available for all data
  // analyses; original mesh is hidden, not disposed. Render tiles share vertex
  // BufferAttributes and therefore upload one position/normal/UV stream.
  parent.add(...clones);src.visible=false;
  stats.meshes++;stats.tiles+=clones.length;stats.triangles+=old.index.count/3;stats.sourceNames.push(src.name);
 }
 return stats;
}
