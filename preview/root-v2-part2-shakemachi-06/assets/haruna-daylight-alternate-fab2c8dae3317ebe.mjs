// Regional fixed-day shadow pass. Native visible forest forms/positions and
// alpha coverage reused; main route renderer flags are not owned here.
const UNIT=([x,y,z])=>{const n=Math.hypot(x,y,z);return [x/n,y/n,z/n]},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const CELL=24,SHADOW_LAYER=29;
export const QUALITY=Object.freeze({medium:{size:1024,half:33,block:32,radius:1.85},high:{size:1536,half:38,block:40,radius:2.4},ultra:{size:2048,half:40,block:48,radius:3.0}});
const DIST=76,NEAR=3,FAR=156,LEAD=11,PERIOD=140;
export function profile(q){return q>=1.25?QUALITY.ultra:q>=1?QUALITY.high:q>=.85?QUALITY.medium:null}
export function lightBasis(s){const d=UNIT([s.x,s.y,s.z]),u=UNIT(cross([0,1,0],d)),v=cross(d,u);return {d,u,v}}
export function shadowAnchor(pose,y,basis,quality){
 const {d,u,v}=basis,P=[pose.x+LEAD*Math.sin(pose.heading),y,pose.z-LEAD*Math.cos(pose.heading)],step=2*quality.half/quality.size*quality.block;
 const coords=[Math.round(dot(P,u)/step),Math.round(dot(P,v)/step),Math.round(dot(P,d)/4)],center=add(add(u.map(x=>x*step*coords[0]),v,step*coords[1]),d,4*coords[2]);
 return {center,coords,step,texel:step/quality.block,view:quality,signature:quality.size+':'+coords.join(':')}
}
// A tree's shadow representative is fixed for its entire life, never
// switched as the player moves. Full source is used around the roadway;
// distant crowns use their own existing L1 mesh.
export function shadowLOD(p){return p.road<=(p.kind===2?19:p.kind===1?29:34)?0:1}
const formKey=p=>p.kind+':'+p.variant+':'+shadowLOD(p);
function boundOf(forms){let radial=0,min=Infinity,max=-Infinity,tris=0;
 for(const {geometry:g} of forms){const a=g.attributes.position.array;for(let i=0;i<a.length;i+=3){radial=Math.max(radial,Math.hypot(a[i],a[i+2]));min=Math.min(min,a[i+1]);max=Math.max(max,a[i+1])}tris+=g.index.count/3}
 return {radial,min,max,tris}
}
const key=(x,z)=>x+','+z,bin=(x,z)=>key(Math.floor(x/CELL),Math.floor(z/CELL));
export function makeShadowSelector(layout,sourceForms){
 const cells=new Map(),forms=new Map(),byModel=new Map();let maxRadius=0;
 for(const p of layout){if(p.kind>=3)continue;
  const k=formKey(p);if(!forms.has(k)){const parts=sourceForms(p.kind,p.variant,shadowLOD(p)),bound=boundOf(parts);forms.set(k,{parts,bound,prototype:p})}
  const {bound}=forms.get(k),r=bound.radial*p.r,lo=bound.min*p.h,hi=bound.max*p.h;
  maxRadius=Math.max(maxRadius,r);
  const q={p,k,r,mid:(lo+hi)*.5,dy:(hi-lo)*.5};
  const n=bin(p.x,p.z);let b=cells.get(n);if(!b){b=[];cells.set(n,b)}b.push(q);
  byModel.set(k,(byModel.get(k)||0)+1)
 }
 const maxInCell=new Map();for(const b of cells.values()){const counts=new Map();for(const q of b)counts.set(q.k,(counts.get(q.k)||0)+1);for(const [k,n] of counts)maxInCell.set(k,Math.max(n,maxInCell.get(k)||0))}
 const bounds=(basis,quality)=>{
  const {d,u,v}=basis,h=quality.half,pad=maxRadius+.03,lower=DIST-FAR,upper=DIST-NEAR;
  let X=Math.abs(u[0])*h+Math.abs(v[0])*h+pad,Z=Math.abs(u[2])*h+Math.abs(v[2])*h+pad;
  return [Math.min(d[0]*lower,d[0]*upper)-X,Math.max(d[0]*lower,d[0]*upper)+X,Math.min(d[2]*lower,d[2]*upper)-Z,Math.max(d[2]*lower,d[2]*upper)+Z]
 };
 const capacity=(k,basis)=>{const diameter=2*(Math.hypot(QUALITY.ultra.half,QUALITY.ultra.half,Math.max(DIST-NEAR,FAR-DIST))+maxRadius+.03),n=(Math.ceil(diameter/CELL)+2)**2;return Math.min(byModel.get(k)||0,(maxInCell.get(k)||0)*n)};
 function select(anchor,basis){
  const {u,v,d}=basis,h=anchor.view.half,A=anchor.center,B=bounds(basis,anchor.view),out=new Map();let n=0,tris=0,visited=0;
  for(let i=Math.floor((A[0]+B[0])/CELL);i<=Math.floor((A[0]+B[1])/CELL);i++)
  for(let j=Math.floor((A[2]+B[2])/CELL);j<=Math.floor((A[2]+B[3])/CELL);j++)for(const q of cells.get(key(i,j))||[]){
   visited++;const p=q.p,C=[p.x-A[0],p.y+q.mid-A[1],p.z-A[2]],range=b=>q.r*Math.hypot(b[0],b[2])+q.dy*Math.abs(b[1])+.025;
   if(Math.abs(dot(C,u))>h+range(u)||Math.abs(dot(C,v))>h+range(v))continue;
   const D=dot(C,d),R=range(d);if(D+R<DIST-FAR||D-R>DIST-NEAR)continue;
   let a=out.get(q.k);if(!a){a=[];out.set(q.k,a)}a.push(q.p);n++;tris+=forms.get(q.k).bound.tris
  }
  return {out,n,tris,visited}
 }
 return {forms,bounds,select,capacity,cells,byModel,treeCount:[...byModel.values()].reduce((a,b)=>a+b,0)}
}
export function buildDaylight(T,scene,sun,hemi,ecology,preparedHDRI){
 // Both sky and light come from the exact game solar and radiometry routines.
 // Existing region was always 11:30; do not turn this into a dusk filter.
 const day=T.makeRegionalDay(scene,sun,hemi,preparedHDRI);let basis=lightBasis(day.solar),skyStep=-1;
 const pool=makeShadowSelector(ecology.shadowActiveLayout??ecology.shadowLayout??ecology.layout,ecology.shadowForms),group=new T.Group();group.name='Haruna native shadow-only forest';scene.add(group);
 sun.userData.harunaRegionSolar=true;sun.castShadow=false;sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=false;sun.shadow.camera.layers.set(SHADOW_LAYER);
 sun.shadow.camera.near=NEAR;sun.shadow.camera.far=FAR;sun.shadow.normalBias=.025;sun.shadow.bias=-.00015;
 const caster=new Map(),M=new T.Matrix(),versions=new Map();let last=null,refreshTime=-Infinity,enabled=false,counts={};
 // Allocate each stable form once, from a proven capacity bound across the
 // maximum camera footprint. No new mesh/texture when entering a new forest.
 for(const [k,{parts}] of pool.forms){
  const cap=pool.capacity(k,basis);
  const meshes=parts.map(({geometry,material})=>{
   const m=new T.Instanced(geometry,material,cap);m.count=0;m.name='Haruna sun casters / '+k;m.layers.set(SHADOW_LAYER);m.castShadow=true;m.receiveShadow=false;m.frustumCulled=false;m.visible=false;group.add(m);return m;
  });caster.set(k,{cap,meshes});
 }
 // Edge transitions belong to the finite visibility of this shadow map, not
 // the atmosphere. Ordinary Three materials elsewhere are untouched.
 scene.traverse(o=>{if(o.isMesh&&o.receiveShadow){for(const m of Array.isArray(o.material)?o.material:[o.material])T.regionalShadowFade(m)}});
 for(const {parts} of pool.forms.values())for(const {material} of parts)T.regionalShadowFade(material);
 const watch=()=>{
  let changed=false;for(const {meshes} of caster.values())for(const m of meshes){
   if(!m.count||!m.material.alphaTest||!m.material.map)continue;
   const tex=m.material.map,v=tex.version;const key=tex.uuid;
   if(versions.get(key)!==v){changed=true;versions.set(key,v)}
  }return changed
 };
 const update=(pose,y,now,q,dt=0)=>{
  day.step(dt);const step=Math.floor(day.minute*2),sunMoved=step!==skyStep;
  if(sunMoved){skyStep=step;basis=lightBasis(day.solar)}
  const info={exposure:day.exposure,light:sun,night:day.night,clock:day.solar.clock,solarElev:day.solar.elev};
  const config=day.directShadow?profile(q):null,wanted=shadowAnchor(pose,y,basis,config||QUALITY.high);
  // Changing quality invalidates the depth map. At ordinary Low only the
  // actual directional and indirect daylight remain: zero shadow draw.
  if(!config){if(enabled){for(const b of caster.values())for(const m of b.meshes)m.visible=false;sun.castShadow=false;sun.shadow.needsUpdate=false;enabled=false;last=null}
   sun.position.set(...add(wanted.center,basis.d,DIST));sun.target.position.set(...wanted.center);counts={enabled:false,tris:0,instances:0,refresh:false};return {enabled:false,refresh:false,...info}}
  const first=!enabled||last?.view!==config;
  const alphaChanged=watch();
  const refresh=first||sunMoved||alphaChanged||(last?.signature!==wanted.signature&&now-refreshTime>=PERIOD);
  if(refresh){
   sun.castShadow=true;enabled=true;const cam=sun.shadow.camera,h=config.half;
   if(first){sun.shadow.mapSize.set(config.size,config.size);cam.left=cam.bottom=-h;cam.right=cam.top=h;cam.updateProjectionMatrix();sun.shadow.radius=config.radius}
   sun.position.set(...add(wanted.center,basis.d,DIST));sun.target.position.set(...wanted.center);
   const selected=pool.select(wanted,basis);
   for(const [k,{cap,meshes}] of caster){
    const p=selected.out.get(k)||[];if(p.length>cap)throw Error('Invalid bounded shadow caster capacity');
    for(let i=0;i<p.length;i++){const a=p[i],c=Math.cos(a.rot)*a.r,s=Math.sin(a.rot)*a.r;M.set(c,0,s,a.x,0,a.h,0,a.y,-s,0,c,a.z,0,0,0,1);for(const m of meshes)m.setMatrixAt(i,M)}
    for(const m of meshes){m.visible=p.length>0;m.count=p.length;if(p.length)m.instanceMatrix.needsUpdate=true}
   }
   watch();last=wanted;refreshTime=now;sun.shadow.needsUpdate=true;
   // Diagnostic actual selected native layer29 proxy forms. Rendering,
   // selection thresholds, sun radiometry and quality are unchanged.
   let rightWoodlandCasters=0,rightWoodlandTriangles=0,rightWoodlandDraws=0;
   for(const [k,p]of selected.out){if(+k.split(':')[1]<100)continue;rightWoodlandCasters+=p.length;const f=pool.forms.get(k);rightWoodlandTriangles+=f.bound.tris*p.length;rightWoodlandDraws+=f.parts.length}
   counts={enabled:true,tris:selected.tris,instances:selected.n,refresh:true,candidates:selected.visited,size:config.size,anchor:wanted.center,texelM:wanted.texel,filterRadiusTexels:config.radius,filterHalfWidthM:config.radius*wanted.texel,rightWoodlandCasters,rightWoodlandTriangles,rightWoodlandDraws};
  }else counts.refresh=false;
  return {enabled:true,refresh,...info}
 };
 function restore(){
  // Native Three re-created its GL internals. GPU-only light content has no
  // surviving pixels: regenerate the PMREM and discard the old shadow RT.
  day.restore();
  const sh=sun.shadow;sh.map=null;sh.mapPass=null; // old-context handles are already invalid; do not call old dispose handlers
  sun.castShadow=false;sh.needsUpdate=false;last=null;enabled=false;refreshTime=-Infinity;versions.clear();counts={};
 }
 return {update,restore,select:(min)=>{day.select(min);skyStep=-1},get solar(){return day.solar},stats:()=>({...counts,day:day.solar.clock,solarElevation:day.solar.elev,exposure:day.exposure,night:day.night,hdri:day.hdri||null,basis}),capacity:pool,dispose(){for(const {meshes} of caster.values())for(const m of meshes)m.dispose?.();day.dispose?.();group.clear()}}
}
