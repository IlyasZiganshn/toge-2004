// Source-backed persistent 0.3348ha right forest. This bank is not an
// additional procedural vegetation layout, nor a texture painted on terrain.
// Make exact static instances and exact native daylight shadow-proxy rows.
import {makeMask} from './layout.mjs';
const TREE='fba985214c4e5c1855b7af9f87527150f2c26d42e71d33833f5c183323775675',GSI='6bf7a7d253eb32c2ee5258c1c151c12fa52ddd8beb7e0ae6947b58d516b36b9b',HIST='284f639ff8bf5d6673beaf3ca30e03c34e0319455323c9aa4d9d99c1b93247cc',MOD='ce89660e3f59609ddef27df67feb2624745ab3cc09fc0489f78578312b4b4281',LOW='bf4d4cf614e790d40d730b1631863c3f5e64f5bad676b82384b93c815f31ae32',families=['oak','larch','cedar'];
function inside(x,z,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let a=poly[i],b=poly[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
function right(a,x,z){let best=1e99,out;for(let i=1;i<a.p.length;i++){let p=a.p[i-1],q=a.p[i],dx=q[0]-p[0],dz=q[2]-p[2],L=Math.hypot(dx,dz),t=Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[2])*dz)/(L*L||1))),vx=x-p[0]-t*dx,vz=z-p[2]-t*dz,v=vx*vx+vz*vz;if(v<best){best=v;out={s:a.d[i-1]+(a.d[i]-a.d[i-1])*t,l:(vx*dz-vz*dx)/L,roadY:p[1]+t*(q[1]-p[1])}}}return out}
export function installRightWoodland(T,{net,grid,ground,house,exclude,layout,models,data:a,group,sharedForms,larchNear,larchFar}){
 if(!a||a.schema!==1||a.source!=='R15-GSI-MoE-right-woodland-pilot'||a.treeSHA256!==TREE||a.treeCount!==93651||a.layoutCount!==114809||layout.length!==a.layoutCount||a.groundSHA256!==GSI||a.sourceSHA256?.historical!==HIST||a.sourceSHA256?.modern!==MOD||a.sourceSHA256?.clumps!==LOW||a.areaM2!==3348||a.rows?.length!==49||a.photoPolygonWorld?.length!==19)throw Error('Right woodland requires exact GSI R15 and prior native ecology');
 const rmask=makeMask(net,grid,house,exclude),road=net.arms.find(a=>a.id==='inbound'),nearby=layout.filter(p=>p.x>=-350&&p.x<=-120&&p.z>=440&&p.z<=680),trees=nearby.filter(p=>p.kind<3),low=nearby.filter(p=>p.kind>=3),accepted=[],ids=new Set(),groups=new Map(),proxy=[],forms=new Map(),owned=[],materialReps=new Map();
 for(const p of a.rows){const q=right(road,p.x,p.z),r=rmask.dist(p.x,p.z),y=ground.at(p.x,p.z),slope=Math.atan(Math.hypot(ground.at(p.x+.5,p.z)-ground.at(p.x-.5,p.z),ground.at(p.x,p.z+.5)-ground.at(p.x,p.z-.5)))*180/Math.PI,under=p.layer==='edge-under',f=families.indexOf(p.family);
  if(f<0||p.kind!==(f===0?2:0)||![0,1].includes(p.variant)||!['edge-upper','edge-under','middle','back'].includes(p.layer)||p.stage!==(under?1:2)||ids.has(p.id)||!p.id.startsWith('rightwood:')||![p.x,p.y,p.z,p.h,p.r,p.rot,p.tone,p.road,p.s,p.l,p.aerialPX?.[0],p.aerialPX?.[1]].every(Number.isFinite)||p.h<4.9||p.h>23.1||p.r<1.6||p.r>4.1||p.tone<.87||p.tone>1.10||p.sourceHistorical!==25997||![2155997,2157289].includes(p.sourceModern)||q.s<540||q.s>666||q.l<11||q.l>55||Math.abs(q.s-p.s)>1e-5||Math.abs(q.l-p.l)>1e-5||!inside(p.x,p.z,a.photoPolygonWorld)||slope>51||y-q.roadY< -5||Math.abs(y-p.y)>1e-5||Math.abs(r-p.road)>1e-5||r-p.r<5||rmask.blocked(p.x,p.z,p.r)||p.lod!==(r<=15.5?0:r<=36?1:2))throw Error('Right woodland native root/road/source guard '+p.id);
  if(trees.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<Math.max(under?3.05:3.8,.92*(t.r+p.r)))||low.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<.53+.28*t.r)||accepted.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<Math.max(under||t.layer==='edge-under'?3.1:3.8,.92*(t.r+p.r))))throw Error('Right woodland prior or new crown/stem conflict '+p.id);
  ids.add(p.id);accepted.push(p);const key=f+':'+p.variant+':'+p.lod;let b=groups.get(key);if(!b){b={family:p.family,variant:p.variant,lod:p.lod,rows:[],proxyVariant:100+f*6+p.variant*3+p.lod};groups.set(key,b)}b.rows.push(p);
  // Existing daylight shadow selector owns the only normal layer29 caster
  // render. New private proxy variants dispatch to these identical physical
  // fixed model forms, not substitute cone/pyramid aesthetics or extra pass.
  proxy.push({...p,variant:b.proxyVariant});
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
