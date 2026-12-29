// A coordinate bridge for the original Mikage road and the geographic network.
// No UI switch, no car allocation and no position reset.  This module deliberately
// does not invent collision surfaces: a legacy road contact must come from the
// existing native survey triangles supplied by the renderer/road index.
const finite=(...v)=>v.every(Number.isFinite);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const xyz=p=>Array.isArray(p)?p:[p.x,p.y,p.z];

export function rigidWorldFrame(translation=[0,0,0],yaw=0){
 if(translation.length!==3||!finite(...translation,yaw))throw Error('Invalid world frame');
 const [tx,ty,tz]=translation,c=Math.cos(yaw),s=Math.sin(yaw);
 return Object.freeze({
  position(p){const [x,y,z]=xyz(p);if(!finite(x,y,z))throw Error('Invalid point');return [tx+c*x-s*z,ty+y,tz+s*x+c*z]},
  inverse(p){const [x,y,z]=xyz(p);if(!finite(x,y,z))throw Error('Invalid point');const a=x-tx,b=z-tz;return [c*a+s*b,y-ty,-s*a+c*b]},
  heading(h){return wrap(h+yaw)},inverseHeading(h){return wrap(h-yaw)},
  // The gradient is a covector under a rigid orthogonal rotation.
  gradient(gx,gz){return [c*gx-s*gz,s*gx+c*gz]},
  get translation(){return [...translation]},yaw
 });
}

export function makeLegacyProjection(course,frame,{from=0,to=2048,step=2,cell=16,maxLateral=12}={}){
 if(!course||typeof course.point!=='function'||typeof course.angle!=='function'||!finite(from,to,step,cell,maxLateral)||to<=from||step<=0||cell<=0||maxLateral<=0)throw Error('Invalid Mikage source');
 const point=(s,x=0)=>xyz(course.point(s,x));
 const bins=new Map(),segments=[];
 const key=(x,z)=>x+','+z;
 for(let a=from;a<to;){
  const b=Math.min(to,a+step),A=point(a),B=point(b),dx=B[0]-A[0],dz=B[2]-A[2],den=dx*dx+dz*dz;
  if(!finite(...A,...B)||den<1e-10)throw Error('Degenerate original Mikage centreline');
  const seg={a,b,A,B,dx,dz,den};segments.push(seg);
  for(let i=Math.floor((Math.min(A[0],B[0])-maxLateral)/cell);i<=Math.floor((Math.max(A[0],B[0])+maxLateral)/cell);i++)
   for(let j=Math.floor((Math.min(A[2],B[2])-maxLateral)/cell);j<=Math.floor((Math.max(A[2],B[2])+maxLateral)/cell);j++){
    const k=key(i,j);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(seg);
   }
  a=b;
 }
 function localProject(x,z,{hint,limit=12}={}){
  if(!finite(x,z,limit)||limit<=0||limit>maxLateral)throw Error('Invalid projection');
  const candidates=bins.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[];
  let best=null;
  for(const q of candidates){
   // Real course samples are linearly interpolated at each integral metre;
   // refine using the analytic native lateral frame, not a snapping proxy.
   let s=lerp(q.a,q.b,clamp(((x-q.A[0])*q.dx+(z-q.A[2])*q.dz)/q.den,0,1));
   for(let i=0;i<8;i++){
    const p=point(s),h=course.angle(s),along=(x-p[0])*Math.sin(h)-(z-p[2])*Math.cos(h);
    const next=clamp(s+along,from,to);if(Math.abs(next-s)<1e-9){s=next;break}s=next;
   }
   const p=point(s),h=course.angle(s),dx=x-p[0],dz=z-p[2],lateral=dx*Math.cos(h)+dz*Math.sin(h),along=dx*Math.sin(h)-dz*Math.cos(h);
   const qpos=point(s,lateral),error=Math.hypot(qpos[0]-x,qpos[2]-z);
   if(Math.abs(lateral)>limit+1e-7||error>.03||!finite(s,lateral,h,along,error))continue;
   const metric=Math.abs(lateral)+error*10;
   // At a truly crossed road, the caller's previous station is the only
   // lawful disambiguator. Do not continuously snap to a near parallel road.
   if(best&&Math.abs(metric-best.metric)<.03&&Math.abs(s-best.s)>10){
    if(!Number.isFinite(hint))return null;
    if(Math.abs(s-hint)>=Math.abs(best.s-hint))continue;
   }else if(best&&metric>=best.metric)continue;
   best={s,lateral,heading:h,y:qpos[1],error,metric,along};
  }
  if(!best)return null;
  // Clamp endpoints for roundoff only; reject an open-ended pose outside
  // the original road's covered chainage (connector owns its own surface).
  if((best.s<=from+1e-7&&best.along<-.015)||(best.s>=to-1e-7&&best.along>.015))return null;
  const {metric,...answer}=best;return answer;
 }
 return Object.freeze({
  point(s,x=0){return frame.position(point(s,x))},
  heading(s){return frame.heading(course.angle(s))},
  project(x,z,options){const [lx,,lz]=frame.inverse([x,0,z]);const p=localProject(lx,lz,options);return p?{...p,heading:frame.heading(p.heading),y:p.y+frame.translation[1],localX:lx,localY:p.y,localZ:lz}:null},
  from,to,frame,segments:segments.length
 });
}

// One native contact resolver. The legacy chart is a lookup only; the
// triangle geometry determines height/grade, including physical cambers.
// Connector and regional providers must return native triangle hits as well.
export function createJoinedContact({legacy,lookupLegacyTriangle,legacySurface,legacyClearance=()=>Infinity,connector,regional,overlapTolerance=.04}){
 if(!legacy||typeof lookupLegacyTriangle!=='function'||typeof legacySurface!=='function'||typeof connector?.hit!=='function'||typeof regional?.hit!=='function')throw Error('Missing physical contact provider');
 let hint=null;
 function accept(q,source){if(!q)return null;if(!finite(q.y,q.normalX,q.normalZ)||typeof q.surface!=='string')throw Error('Incomplete contact '+source);return {...q,source}}
 function legacyHit(x,z){
  const p=legacy.project(x,z,{hint,limit:12});if(!p)return null;const allowed=legacyClearance(p.s,p.lateral);if(!(allowed>0)||Math.abs(p.lateral)>allowed+.001)return null;
  const m=lookupLegacyTriangle(p);if(!m)return null;
  const g=legacy.frame.gradient(m.normalX,m.normalZ),h=accept({y:m.y+legacy.frame.translation[1],normalX:g[0],normalZ:g[1],surface:legacySurface(p.s,p.lateral),arm:'mikage',chainage:p.s,lateral:p.lateral},'mikage');
  return h;
 }
 function hit(x,z){
  if(!finite(x,z))return null;
  const all=[legacyHit(x,z),accept(connector.hit(x,z),'connector'),accept(regional.hit(x,z),'haruna')].filter(Boolean);
  if(!all.length)return null;
  // A physical seam is shared on a boundary, never two stacked roads in the
  // same XZ position. Regional existing bridges remain internally resolved.
  if(all.length>1&&Math.max(...all.map(x=>x.y))-Math.min(...all.map(x=>x.y))>overlapTolerance)throw Error('Ambiguous overlapping world surfaces');
  all.sort((a,b)=>b.y-a.y);
  const a=all[0];if(a.source==='mikage')hint=a.chainage;
  return a;
 }
 return Object.freeze({hit,resetHint:()=>{hint=null}});
}

export function poseFromLegacy(car,projection,{travel=0}={}){
 if(!car||!finite(car.s,car.x,car.yaw,travel))throw Error('Invalid legacy car pose');
 const [x,y,z]=projection.point(car.s,car.x);
 return {x,y,z,heading:wrap(projection.heading(car.s)+car.yaw),travel};
}
export function legacyChartFromPose(pose,projection,hint){
 if(!pose||!finite(pose.x,pose.z,pose.heading))throw Error('Invalid world pose');
 const q=projection.project(pose.x,pose.z,{hint,limit:12});if(!q)return null;
 return {s:q.s,x:q.lateral,yaw:wrap(pose.heading-q.heading),projectionError:q.error};
}
// Reuse the SAME existing car object. Only the three chart coordinates change;
// wheel speeds, engine/fuel, gear, velocity, lateral/yaw rate, chassis/spring
// state, telemetry/time and controls remain untouched. No second car.
export function enterLegacyChart(car,pose,projection,hint){
 const q=legacyChartFromPose(pose,projection,hint);if(!q)return false;
 const {s,x,yaw}=q;Object.assign(car,{s,x,yaw});return true;
}
