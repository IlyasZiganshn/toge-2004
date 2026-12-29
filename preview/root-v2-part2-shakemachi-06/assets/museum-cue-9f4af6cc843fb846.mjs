// One original 2004-period-informed wayfinding board. No terrain, road,
// house, vegetation or physics change. +Z of the GLB is its painted face.
// The museum existed from October 1985; this is NOT a 2004 sign survey.
const WIDTH=1.54,TOP=2.59,CENTRE=2.22,EDGE=.84;
const residences=[[-25.72,24.26,6.4],[81.08,-81.57,7.1]];
const norm=(x,z)=>{const n=Math.hypot(x,z);return[x/n,z/n]};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function around(x,z,r){const out=[[x,z]];for(let i=0;i<16;i++){let t=i*Math.PI/8;out.push([x+r*Math.cos(t),z+r*Math.sin(t)])}return out}
const nearest=(p,a,b)=>{let dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return {d:Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dz),u}};
export function planMuseumCue(net,ground,ecology={layout:[]},blocked=()=>false,house=null){
 const arm=net.byId.inbound,shrine=net.byId.shrine;
 if(!arm||!shrine||!net.hit||!ground.at)return null;
 const j=net.origin,q=shrine.pt(35),sdir=norm(q[0]-j[0],q[2]-j[2]);
 // Only one board, on the existing left approach before the physical fork.
 // Choose among nearby surveyed-to-game road stations using only scene data;
 // positive inset is the native inbound lane side (see spawnPose).
 const station=[26,24,28,22,30,20,32,18,34,36,40,16];
 const layout=[...(ecology.layout||[]),...(ecology.shadowLayout||[])].filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)&&Number.isFinite(p.h)&&Number.isFinite(p.r)&&Math.hypot(p.x-j[0],p.z-j[2])<110);
 const plants=[...new Map(layout.map(p=>[p.id??`${p.x},${p.y},${p.z}`,p])).values()];
 for(const s of station){
  const f=arm.frame(s),fw=norm(-Math.sin(f.h),Math.cos(f.h)),right=[-fw[1],fw[0]];
  // Our pictogram points up-right. Reject if the actual branch is no longer
  // ahead/right after future route edits. This is not an assumed map turn.
  const turn=Math.atan2(dot(sdir,right),dot(sdir,fw))*180/Math.PI;
  if(turn<26||turn>74)continue;
  for(const inset of [2.1,2.5,2.9,3.3]){
   const p=net.sample(arm,s,arm.half+inset),x=p[0],z=p[2];
   if(blocked(x,z,EDGE+.22)||residences.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+EDGE)||house&&Math.hypot(x-house.x,z-house.z)<8.3+EDGE)continue;
   // Exclude complete board/post extent, not just the root; give the native
   // shoulder a further 20 cm margin. Preserve all flora and civil works.
   if(around(x,z,EDGE+.20).some(([a,b])=>net.hit(a,b)))continue;
   const eye=s0=>{const r=net.sample(arm,s0,1.45);const hit=net.hit(r[0],r[2]);return [r[0],(hit?.y??r[1])+1.18,r[2]]};
   const viewer=eye(s+17),yaw=Math.atan2(viewer[0]-x,viewer[2]-z),c=Math.cos(yaw),si=Math.sin(yaw);
   const foot=[-.62,0,.62].flatMap(u=>[-.08,.08].map(v=>[x+u*c+v*si,z-u*si+v*c]));
   const yv=foot.map(([a,b])=>ground.at(a,b));if(!yv.every(Number.isFinite))continue;
   const low=Math.min(...yv),high=Math.max(...yv),baseY=low-.05,rel=baseY-f.p[1];
   if(high-low>.24||rel< -1.75||rel>-.27||baseY+CENTRE-f.p[1]<.55||baseY+TOP-f.p[1]>2.15)continue;
   // Conservative footprint: even low plants stay clear; tree proxy radii
   // in the inherited layout describe the canopy; use whole radius if its
   // lower canopy could reach board height. No rows removed or reseeded.
   if(plants.some(t=>{const d=Math.hypot(t.x-x,t.z-z),isTree=t.kind<3;const low=t.y+Math.max(.65,t.h*.22);return d<EDGE+.12+(isTree?(low<baseY+TOP?t.r:Math.max(.30,t.r*.27)):t.r)}))continue;
   // Two driver-eye positions. Test native road/ground and proxies along a
   // line to face centre. This is geometric visibility, not render QA.
   const target=[x,baseY+CENTRE,z];let occluded=false;
   for(const v of [viewer,eye(s+9)]){
    for(let u=.04;u<.99;u+=.04){const xx=v[0]+(x-v[0])*u,yy=v[1]+(target[1]-v[1])*u,zz=v[2]+(z-v[2])*u;if(Math.max(ground.at(xx,zz),net.hit(xx,zz)?.y??-Infinity)>.03+yy){occluded=true;break;}}
    if(occluded)break;
    for(const t of plants){const n=nearest([t.x,t.z],[v[0],v[2]],[x,z]);if(n.u<.025||n.u>.98)continue;const hy=v[1]+n.u*(target[1]-v[1]),radius=t.kind<3?(hy-t.y<Math.max(.65,t.h*.22)?Math.max(.18,t.r*.23):t.r):t.r;if(hy>t.y-.05&&hy<t.y+t.h&&n.d<radius){occluded=true;break}}
    if(occluded)break;
   }
   if(occluded)continue;
   return {x,z,y:baseY,yaw,stationM:s,insetM:inset,turnDeg:turn,footHeightRangeM:[low,high],roadHeightM:f.p[1],boardCentreRelativeRoadM:baseY+CENTRE-f.p[1],topRelativeRoadM:baseY+TOP-f.p[1],driverViews:[viewer,eye(s+9)],plantProxiesChecked:plants.length,footXZ:foot,halfWidth:WIDTH/2};
  }
 }
 return null;
}
export function installMuseumCue(T,scene,model,net,ground,ecology,blocked,house){
 if(!model)return {installed:false,reason:'asset unavailable'};
 const pose=planMuseumCue(net,ground,ecology,blocked,house);
 if(!pose)return {installed:false,reason:'no verified clear site'};
 const off=typeof location!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1'&&new URLSearchParams(location.search).get('museumCue')==='off';
 if(off)return {installed:false,qaControl:true,...pose};
 model.name='Haruna folk history museum / fictional period-informed wayfinding';
 model.position.set(pose.x,pose.y,pose.z);model.rotation.y=pose.yaw;
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.layers.enable(29)}});
 scene.add(model);
 return {installed:true,...pose};
}
