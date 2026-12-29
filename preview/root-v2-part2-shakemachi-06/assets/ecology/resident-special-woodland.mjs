// Original licensed rightwood+willow rendering, isolated from repeated full
// terrain/road validation after exact 33b33214 native source capture. Source
// placement proofs: unchanged compiled forest 485fb4d4... and immutable
// original 49/33 source data. All model/instance/LOD/shadow functions below
// are extracted from pinned original rightwood 9dbf200c... and willow 3a3959...
// No original plant placement generated or modified.
const CANON=Object.freeze({right:'0fff36d669e8d0127c18d8b84fc2383b6c89c9a03957da193812387b1afcc2c3',willow:'fdfde1f82d848654bf06dbd2ce1ca7b5cb237f81c8461a2285f58623f540e758',near:'1ff7348f8484d1ed18729d9d67204cf4847c54786543d14b6a9dc57667807092',proxy:'7563e2b8930119306b23e54c223e14800846de2ca33b45c5c49f98ea9699d090'});
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const str=x=>JSON.stringify(canon(x)),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str(x))))).map(n=>n.toString(16).padStart(2,'0')).join(''),freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const equal=(a,b)=>str(a)===str(b),families=['oak','larch','cedar'];
const R={enabled:true,count:49,triangles:89456,draws:19,shadowProxyRows:49,fixedLOD:[17,27,5],families:{oak:27,larch:16,cedar:6}},W={count:33,triangles:40372,draws:8,fixedLOD:[2,22,9],layer:29};
const rightStats=x=>Object.fromEntries(Object.keys(R).map(k=>[k,x?.[k]]));
const approved=new WeakSet();
// Caller must supply the direct verified compiled layout worker result; the
// exact native near-field rows and source datasets are independently SHA pinned
// here. Unlike stock guard, no source geometry/collision mesh is regenerated.
export async function prepareResidentSpecialWoodland({baked,rightData,willowData}){
 if(baked?.version!==1||baked.layout?.length!==114809||baked.renderLayout?.length!==118946||baked.shadowExtra?.length!==49||!equal(rightStats(baked.stats?.rightWoodland),R)||!equal(baked.stats?.willow,W))throw Error('Exact special woodland native capture missing');
 const nearby=baked.layout.filter(p=>p.x>=-350&&p.x<=-120&&p.z>=440&&p.z<=680);if(nearby.length!==844)throw Error('Native special woodland neighbouring roots changed');
 const got=await Promise.all([sha(rightData),sha(willowData),sha(nearby),sha(baked.shadowExtra)]);
 if(!equal(got,[CANON.right,CANON.willow,CANON.near,CANON.proxy]))throw Error('Native special woodland source/near/proxy checksum');
 // Reconstruct original private variant identities and compare every field to
 // the exact actual native shadow-layout capture, not a synthetic proxy.
 const proxy=rightData.rows.map(p=>({...p,variant:100+families.indexOf(p.family)*6+p.variant*3+p.lod}));
 if(!equal(proxy,baked.shadowExtra))throw Error('Original native special shadow proxy mismatch');
 for(const p of nearby)freeze(p);freeze(rightData);freeze(willowData);freeze(baked.shadowExtra);const token=Object.freeze({layout:baked.layout,rightData,willowData,proxy:baked.shadowExtra});approved.add(token);return token;
}
function assertToken(token,layout,data,key){if(!approved.has(token)||token.layout!==layout||token[key]!==data)throw Error('No verified native special woodland capture');}
function stage(group,fn,validate){const children=group.children.slice();let got;try{got=fn();if(!validate(got))throw Error('Baked native special art face/LOD/caster mismatch');return got}catch(e){try{got?.dispose?.()}catch{}for(const m of group.children.slice())if(!children.includes(m))m.removeFromParent();throw e}}
export function installResidentRightWoodland(T,{token,layout,models,data:a,group,sharedForms,larchNear,larchFar}){
 assertToken(token,layout,a,'rightData');if(!group?.isGroup||typeof sharedForms!=='function'||!larchNear?.isMaterial||!larchFar?.isMaterial)throw Error('Native rightwood render context missing');
 return stage(group,()=>buildRight(T,{layout,models,a,group,sharedForms,larchNear,larchFar}),got=>equal(rightStats(got.stats),R)&&equal(got.proxy,token.proxy));
}
function buildRight(T,{layout,models,a,group,sharedForms,larchNear,larchFar}){
 const nearby=layout.filter(p=>p.x>=-350&&p.x<=-120&&p.z>=440&&p.z<=680),trees=nearby.filter(p=>p.kind<3),low=nearby.filter(p=>p.kind>=3),accepted=[],groups=new Map(),proxy=[],forms=new Map(),owned=[],materialReps=new Map();
 for(const p of a.rows){const f=families.indexOf(p.family),under=p.layer==='edge-under';
  // Exact source and native near-root pins above prove geometry/terrain
  // ancestry; retain original physical stem/crown exclusion check at mount.
  if(trees.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<Math.max(under?3.05:3.8,.92*(t.r+p.r)))||low.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<.53+.28*t.r)||accepted.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<Math.max(under||t.layer==='edge-under'?3.1:3.8,.92*(t.r+p.r))))throw Error('Right woodland prior or new crown/stem conflict '+p.id);
  accepted.push(p);const key=f+':'+p.variant+':'+p.lod;let b=groups.get(key);if(!b){b={family:p.family,variant:p.variant,lod:p.lod,rows:[],proxyVariant:100+f*6+p.variant*3+p.lod};groups.set(key,b)}b.rows.push(p);proxy.push({...p,variant:b.proxyVariant});
 }
 const stats={enabled:true,count:accepted.length,triangles:0,draws:0,shadowProxyRows:proxy.length,fixedLOD:[0,0,0],families:{oak:0,larch:0,cedar:0},warmCoveredFrames:0,warmRestored:true,warmSubmittedTriangles:0},M=new T.Matrix(),C=new T.Color();
 function model(b){if(b.family!=='larch')return sharedForms(b.family==='oak'?2:0,6+b.variant,b.lod);
  const f=models?.['Larch'+b.variant+'L'+b.lod];if(!f||f.p.length!==f.n?.length||f.p.length/3*2!==f.uv.length||!f.idx.length)throw Error('Missing normalized author Larix model');const g=new T.Geometry();g.setAttribute('position',new T.Attr(f.p,3));g.setAttribute('normal',new T.Attr(f.n,3));g.setAttribute('uv',new T.Attr(f.uv,2));g.setAttribute('color',new T.Attr(new Array(f.p.length).fill(1),3));g.setIndex(f.idx);g.computeBoundingSphere();owned.push(g);return [{geometry:g,material:b.lod===0?larchNear:larchFar}]
 }
 const meshes=[];for(const b of groups.values()){
  const parts=model(b);forms.set(b.proxyVariant,parts);const rows=b.rows;
  // Only split a widely spanning highly occupied form. This keeps a 95m
  // author patch's frustum tight without proliferating low-count draws.
  const range=Math.max(...rows.map(p=>p.s))-Math.min(...rows.map(p=>p.s));const buckets=rows.length>=8&&range>48?[rows.filter(p=>p.s<590),rows.filter(p=>p.s>=590)].filter(a=>a.length):[rows];
  for(const p of rows){stats.families[p.family]++;stats.fixedLOD[p.lod]++}
  for(const [partIndex,{geometry:g,material}]of parts.entries())for(const [bucketIndex,list]of buckets.entries()){
   let radial=0,y0=0,y1=0;const xyz=g.attributes.position.array;for(let i=0;i<xyz.length;i+=3){radial=Math.max(radial,Math.hypot(xyz[i],xyz[i+2]));y0=Math.min(y0,xyz[i+1]);y1=Math.max(y1,xyz[i+1])}if(radial>1.00001||y1>1.00001||y0<-.20)throw Error('Unnormalized right woodland source');
   const mesh=new T.Instanced(g,material,list.length);mesh.name='Haruna GSI woodland / '+b.family+' '+b.variant+' L'+b.lod+' part'+partIndex+' batch'+bucketIndex;mesh.receiveShadow=true;mesh.castShadow=false;mesh.frustumCulled=true;mesh.count=list.length;
   let lx=Infinity,lz=Infinity,ly=Infinity,hx=-Infinity,hz=-Infinity,hy=-Infinity;for(let i=0;i<list.length;i++){let p=list[i],c=Math.cos(p.rot)*p.r,s=Math.sin(p.rot)*p.r;M.set(c,0,s,p.x,0,p.h,0,p.y,-s,0,c,p.z,0,0,0,1);C.setRGB(p.tone,p.tone*(p.family==='oak'?1.015:1),p.tone);mesh.setMatrixAt(i,M);mesh.setColorAt(i,C);lx=Math.min(lx,p.x-p.r*radial);hx=Math.max(hx,p.x+p.r*radial);lz=Math.min(lz,p.z-p.r*radial);hz=Math.max(hz,p.z+p.r*radial);ly=Math.min(ly,p.y+p.h*y0);hy=Math.max(hy,p.y+p.h*y1)}
   // True root-inclusive instance bounding sphere and old performance cull
   // box. A country-wide frustumCulled=false buffer is never reintroduced.
   const ball=g.boundingSphere.clone();ball.center.set((lx+hx)*.5,(ly+hy)*.5,(lz+hz)*.5);ball.radius=Math.hypot(hx-lx,hy-ly,hz-lz)*.5+.02;mesh.boundingSphere=ball;mesh.userData.harunaStaticCullBox=[lx-.02,ly-.02,lz-.02,hx+.02,hy+.02,hz+.02];mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;group.add(mesh);meshes.push(mesh);stats.draws++;stats.triangles+=g.index.count/3*mesh.count;
   if(b.family==='larch'){const v=materialReps.get(material);if(!v||g.index.count<v.geometry.index.count)materialReps.set(material,mesh)}
  }
 }
 // Warm only one existing mesh from each *new* material graph while the
 // game is covered. Temporary uncull + count1 avoids work on an entire
 // new stand. Actual regular scene still uses exactly original cull/static
 // count. Briefly allow that same real geometry onto shadow layer29 for
 // the covered first depth compilation: no permanent duplicate caster.
 let warm=0;const reps=[...materialReps.values()];const resetWarm=()=>{warm=3;stats.warmCoveredFrames=0;stats.warmRestored=true};
 function aroundRender(covered,fn){if(!covered){warm=0;return fn()}if(!warm)return fn();warm--;const saved=reps.map(m=>({m,cull:m.frustumCulled,count:m.count,cast:m.castShadow,layer:m.layers.mask}));for(const {m}of saved){m.frustumCulled=false;m.count=1;m.castShadow=true;m.layers.enable(29);stats.warmSubmittedTriangles+=m.geometry.index.count/3}stats.warmRestored=false;try{return fn()}finally{for(const {m,cull,count,cast,layer}of saved){m.frustumCulled=cull;m.count=count;m.castShadow=cast;m.layers.mask=layer}stats.warmCoveredFrames++;stats.warmRestored=saved.every(({m,cull,count,cast,layer})=>m.frustumCulled===cull&&m.count===count&&m.castShadow===cast&&m.layers.mask===layer)}}
 return {stats,proxy,shadowForms:(kind,variant)=>forms.get(variant),resetWarm,aroundRender,dispose(){for(const m of meshes)m.dispose?.();for(const g of owned)g.dispose();owned.length=meshes.length=0}}
}
export function installResidentWillowShrubs(T,{token,layout,models,data:a,material,group}){
 assertToken(token,layout,a,'willowData');if(!group?.isGroup||!material?.isMaterial)throw Error('Native willow render context missing');
 return stage(group,()=>buildWillow(T,{layout,models,a,material,group}),got=>equal(got.stats,W));
}
function buildWillow(T,{layout,models,a,material,group}){
 const zones=new Map(a.zones.map(z=>[z.id,z])),accepted=[],nearby=layout.filter(p=>p.x>=-307&&p.x<=-240&&p.z>=480&&p.z<=590),counts=new Map(),buckets=new Map();
 for(const p of a.rows){const zone=zones.get(p.zone);
  if(nearby.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<(q.kind<3?Math.max(1.55,.41*q.r+.36*p.r):.32+.30*q.r))||accepted.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<Math.max(.87,.68*(p.r+q.r))))throw Error('Willow conflicts with an existing basal stem: '+p.id);
  accepted.push(p);counts.set(p.zone,(counts.get(p.zone)||0)+1);if(counts.get(p.zone)>zone.cap)throw Error('Willow zone cap exceeded');
  const key='Willow'+p.variant+'L'+p.lod;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p)
 }
 const M=new T.Matrix(),C=new T.Color(),owned=[],stats={count:a.rows.length,triangles:0,draws:0,fixedLOD:[0,0,0],layer:29};
 for(const [name,rows]of buckets){const f=models?.[name];if(!f||f.p.length!==f.n?.length||f.p.length/3*2!==f.uv.length||!f.idx.length)throw Error('Missing normalized author willow mesh '+name);const g=new T.Geometry();g.setAttribute('position',new T.Attr(f.p,3));g.setAttribute('normal',new T.Attr(f.n,3));g.setAttribute('uv',new T.Attr(f.uv,2));g.setAttribute('color',new T.Attr(new Array(f.p.length).fill(1),3));g.setIndex(f.idx);g.computeBoundingSphere();
  let r=0,y0=0,y1=0;for(let i=0;i<f.p.length;i+=3){r=Math.max(r,Math.hypot(f.p[i],f.p[i+2]));y0=Math.min(y0,f.p[i+1]);y1=Math.max(y1,f.p[i+1])}if(r>1.000001||y1>1.000001||y0>-.04||y0<-.20)throw Error('Invalid willow authored normalization '+name);
  const mesh=new T.Instanced(g,material,rows.length);mesh.name='Haruna low willow / '+name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.layers.enable(29);
  let lx=Infinity,lz=Infinity,ly=Infinity,hx=-Infinity,hz=-Infinity,hy=-Infinity;for(let i=0;i<rows.length;i++){const p=rows[i],c=Math.cos(p.rot)*p.r,s=Math.sin(p.rot)*p.r;M.set(c,0,s,p.x,0,p.h,0,p.y,-s,0,c,p.z,0,0,0,1);C.setRGB(p.tone,p.tone,p.tone);mesh.setMatrixAt(i,M);mesh.setColorAt(i,C);lx=Math.min(lx,p.x-p.r*r);hx=Math.max(hx,p.x+p.r*r);lz=Math.min(lz,p.z-p.r*r);hz=Math.max(hz,p.z+p.r*r);ly=Math.min(ly,p.y+p.h*y0);hy=Math.max(hy,p.y+p.h*y1);stats.fixedLOD[p.lod]++}
  const b=g.boundingSphere.clone();b.center.set((lx+hx)*.5,(ly+hy)*.5,(lz+hz)*.5);b.radius=Math.hypot(hx-lx,hy-ly,hz-lz)*.5+.01;mesh.boundingSphere=b;mesh.userData.harunaStaticCullBox=[lx-.01,ly-.01,lz-.01,hx+.01,hy+.01,hz+.01];mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.count=rows.length;group.add(mesh);owned.push({mesh,g});stats.draws++;stats.triangles+=f.idx.length/3*rows.length;
 }
 return {stats,dispose(){for(const {mesh,g}of owned){mesh.dispose?.();g.dispose()}owned.length=0}}
}

