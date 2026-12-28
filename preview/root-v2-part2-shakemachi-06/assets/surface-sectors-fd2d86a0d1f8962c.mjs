// Immutable render-only sector index cache. The exact native source mesh
// and all sampled/physical geometry remain valid and untouched. Every
// render sector shares the SAME original BufferAttribute objects, not
// copies; only smaller index buffers and conservative spheres are new.
import {sectorPlan} from './surface-sectors-plan.mjs';
const sha=async a=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(x=>x.toString(16).padStart(2,'0')).join('');
const identity=a=>a?.length===16&&a.every((v,i)=>v===(i%5===0?1:0));
function validSource(o,r){
 const g=o.geometry,ix=g?.index?.array,ps=g?.attributes?.position?.array;
 if(!o.parent||!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||o.children.length||!o.visible||!identity(o.matrixWorld.elements)||!g?.boundingSphere||!ix||!ps||g.index.itemSize!==1||ix.length!==r.triangles*3||ps.length!==r.positionCount*3||ix.BYTES_PER_ELEMENT!==r.indexBytes)throw Error('Region surface incompatible: '+r.name);
 if(g.drawRange.start!==0||g.drawRange.count<ix.length)throw Error('Incomplete source draw range: '+r.name);
 const groups=Array.isArray(o.material)?g.groups.map(q=>[q.start/3,q.count/3,q.materialIndex]):[[0,ix.length/3,0]];
 if(JSON.stringify(groups)!==JSON.stringify(r.groups))throw Error('Native draw groups changed: '+r.name);
 if((Array.isArray(o.material)?o.material:[o.material]).some(m=>!m||m.transparent))throw Error('Sector plan only covers opaque terrain/road: '+r.name);
 return g;
}
export async function installSurfaceSectors(T,scene){
 const t=performance.now(),report={enabled:false,version:1,cellM:512,sourceCount:0,chunkCount:0,indexBytes:0,sharedAttributes:0,validationMs:0,constructMs:0,totalMs:0};
 if(!globalThis.crypto?.subtle)return {...report,reason:'No secure SHA verification'};
 const committed=[];
 try{
  if(sectorPlan.schema!==1||sectorPlan.cellM!==512||sectorPlan.sources.length!==22||sectorPlan.totalTriangles!==1262396)throw Error('Unexpected surface index plan');
  scene.updateMatrixWorld(true);
  const byName=new Map();const names=new Set(sectorPlan.sources.map(r=>r.name));
  scene.traverse(o=>{if(o.isMesh&&names.has(o.name)){if(byName.has(o.name))throw Error('Duplicate native surface: '+o.name);byName.set(o.name,o);}});
  const tasks=sectorPlan.sources.map(r=>{const o=byName.get(r.name);if(!o)throw Error('Missing native surface: '+r.name);return {r,o,g:validSource(o,r)}});
  for(let i=0;i<tasks.length;i+=3){
   const out=await Promise.all(tasks.slice(i,i+3).map(async ({r,g})=>{const [p,k]=await Promise.all([sha(g.attributes.position.array),sha(g.index.array)]);if(p!==r.positionSHA||k!==r.indexSHA)throw Error('Original Float32 mesh or index SHA changed: '+r.name)}));
  }
  report.validationMs=performance.now()-t;report.sourceCount=tasks.length;
  const staged=[];
  let triTotal=0;
  for(const {r,o,g} of tasks){
    triTotal+=r.triangles;
    if(r.chunks.length===1){report.chunkCount++;continue;} // no benefit; retain source as actually drawn
    const seen=new Uint8Array(r.triangles),ix=g.index.array,C=ix.constructor,newMeshes=[];
    for(const c of r.chunks){
      if(!Number.isInteger(c.tris)||c.tris<=0||!Array.isArray(c.center)||c.center.length!==3||![...c.center,c.radius].every(Number.isFinite)||!(c.radius>0))throw Error('Invalid sector bound');
      const ng=new T.Geometry(),ind=new C(c.tris*3);
      // NO buffer copies of all vertex attributes. Normal/UV/color/roadStation
      // are held by reference and remain byte-identical, including custom ones.
      for(const [k,a] of Object.entries(g.attributes)){ng.setAttribute(k,a);if(ng.attributes[k]!==a)throw Error('Attribute identity lost');report.sharedAttributes++}
      let ptr=0;
      for(const q of c.groups){
       const groupStart=ptr;
       for(const [start,n] of q.runs){
        if(!Number.isInteger(start)||!Number.isInteger(n)||n<1||start<0||start+n>r.triangles)throw Error('Invalid pinned triangle range');
        if(!r.groups.some(([s,k,mat])=>mat===q.materialIndex&&start>=s&&start+n<=s+k))throw Error('Wrong source material partition');
        for(let x=start;x<start+n;x++){if(seen[x])throw Error('Repeated source triangle');seen[x]=1}
        const len=n*3;ind.set(ix.subarray(start*3,start*3+len),ptr);ptr+=len;
       }
       if(ptr-groupStart!==q.count*3)throw Error('Wrong sector material count');
       if(Array.isArray(o.material))ng.addGroup(groupStart,ptr-groupStart,q.materialIndex);
      }
      if(ptr!==ind.length)throw Error('Wrong sector triangle count');
      // T.Attr aliases Float32BufferAttribute; the source index's native
      // constructor preserves Uint16/Uint32 exactly, never Float32.
      ng.setIndex(new g.index.constructor(ind,1,g.index.normalized));
      if(ng.index.array.constructor!==C)throw Error('Native index type changed');
      ng.boundingSphere=g.boundingSphere.clone();
      ng.boundingSphere.center.set(c.center[0],c.center[1],c.center[2]);ng.boundingSphere.radius=c.radius;
      const m=new T.Mesh(ng,o.material);m.name=o.name+' / render sector '+c.key;
      m.renderOrder=o.renderOrder;m.layers.mask=o.layers.mask;m.frustumCulled=true;
      m.receiveShadow=o.receiveShadow;m.castShadow=o.castShadow;m.customDepthMaterial=o.customDepthMaterial;m.customDistanceMaterial=o.customDistanceMaterial;
      newMeshes.push(m);report.indexBytes+=ng.index.array.byteLength;report.chunkCount++;
    }
    if(!seen.every(v=>v===1))throw Error('Omitted native triangle');
    const wrapper=new T.Group();wrapper.name=o.name+' / visible sectors';wrapper.add(...newMeshes);
    staged.push({o,wrapper});
  }
  if(triTotal!==sectorPlan.totalTriangles||report.chunkCount!==236)throw Error('Total sector contract changed');
  // Only after all names, native hashes, triangle ranges and materials validate,
  // install render siblings. The original geometry/index/attributes/name and
  // physical at()/net.hit() remain available forever to the regional runtime.
  for(const {o,wrapper} of staged){
   const parent=o.parent;committed.push({o,wrapper,parent});
   parent.add(wrapper);
   const siblings=o.parent.children,old=siblings.indexOf(o),last=siblings.indexOf(wrapper);
   siblings.splice(last,1);siblings.splice(old+1,0,wrapper);o.visible=false;
  }
  report.enabled=true;report.sourceTriangles=triTotal;report.hiddenSources=staged.length;
  report.constructMs=performance.now()-t-report.validationMs;report.totalMs=performance.now()-t;
  return report;
 }catch(e){for(const {o,wrapper,parent} of committed.reverse()){parent.remove(wrapper);o.visible=true;}console.warn('Surface sectors omitted; original native surfaces retained:',e?.message);return {...report,enabled:false,reason:e?.message||String(e),totalMs:performance.now()-t};}
}
