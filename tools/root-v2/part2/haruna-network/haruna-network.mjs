// Shakemachi pilot. Input is the separately attributed haruna-road database;
// exported API uses Three coordinates (X east, Y up, Z south). No route snapping.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=2*Math.PI;
const H=(a,b)=>Math.hypot(b[0]-a[0],b[2]-a[2]);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const key=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12);
const same=(a,b)=>Math.hypot(...a.map((e,i)=>e-b[i]))<.02;
const dims={inbound:3.12,lake:3.12,shrine:2.65}; // half-width, model estimates, not surveyed
function interpolate(p,d,q){
 q=clamp(q,0,d.at(-1));let lo=0,hi=d.length-1;
 while(hi-lo>1){const m=(lo+hi)>>1;if(d[m]>q)hi=m;else lo=m}
 const t=(q-d[lo])/(d[hi]-d[lo]);return p[lo].map((v,i)=>lerp(v,p[hi][i],t));
}
function arm(e,node){
 if(!Object.hasOwn(dims,e.id)||!Array.isArray(e.points)||e.points.length<2)throw Error('Invalid road arm '+e.id);
 const p=e.points.map(p=>{if(p.length!==3||!p.every(Number.isFinite))throw Error('Invalid ENU');return [p[0],p[1],-p[2]]});
 if(e.to===node)p.reverse();else if(e.from!==node)throw Error('Disconnected arm');
 const d=[0];for(let i=1;i<p.length;i++){const m=H(p[i-1],p[i]);if(m<.01)throw Error('Zero horizontal segment');d.push(d.at(-1)+m)}
 const length=d.at(-1),pt=s=>interpolate(p,d,s);
 const frame=s=>{const o=pt(s),a=pt(s-8),b=pt(s+8),m=H(a,b);
 return {p:o,h:Math.atan2(b[0]-a[0],a[2]-b[2]),grade:(b[1]-a[1])/m}};
 return {id:e.id,from:e.from,to:e.to,half:dims[e.id],length,d,p,pt,frame};
}
export function buildJunction(data){
 if(data.schema!==1||!Array.isArray(data.edges)||data.edges.length!==3)throw Error('Expected 3-arm schema 1');
 const incident=new Map();for(const e of data.edges)for(const id of [e.from,e.to])incident.set(id,(incident.get(id)||0)+1);
 const central=[...incident].filter(([,n])=>n===3);if(central.length!==1||incident.size!==4)throw Error('Graph must be connected three-arm star');
 const node=central[0][0],arms=data.edges.map(e=>arm(e,node)),byId=Object.fromEntries(arms.map(a=>[a.id,a]));
 if(new Set(arms.map(a=>a.id)).size!==3)throw Error('Arm ID collision');
 const origin=arms[0].p[0];if(!arms.every(a=>same(a.p[0],origin)))throw Error('Surveyed endpoints disagree');
 const positions=[],uv=[],colors=[],indices=[],slots=[],triangles=[],spatial=new Map();
 const vertex=(p,color=[.41,.42,.43])=>{const k=positions.length/3;positions.push(...p);uv.push(p[0]/4,p[2]/4);colors.push(...color);return k};
 const xyz=i=>positions.slice(i*3,i*3+3);
 const face=(a,b,c,id,slot=0)=>{let A=xyz(a),B=xyz(b),C=xyz(c);
 let det=(B[0]-A[0])*(C[2]-A[2])-(C[0]-A[0])*(B[2]-A[2]);if(Math.abs(det)<1e-7)throw Error('Degenerate face');
 if(det>0){[b,c]=[c,b];[B,C]=[C,B];det=-det}indices.push(a,b,c);slots.push(slot);
 const t={A,B,C,id,det,slot};triangles.push(t);
 for(let i=Math.floor(Math.min(A[0],B[0],C[0])/12);i<=Math.floor(Math.max(A[0],B[0],C[0])/12);i++)
 for(let j=Math.floor(Math.min(A[2],B[2],C[2])/12);j<=Math.floor(Math.max(A[2],B[2],C[2])/12);j++){
 const k=i+','+j;if(!spatial.has(k))spatial.set(k,[]);spatial.get(k).push(t)}
 };

 // Clip collars far enough apart that acute arms do not overlap at the mouth.
 let cut=7;
 for(;cut<=30;cut+=.5){
 const bearings=arms.map(a=>{const p=a.pt(cut);return {a,h:Math.atan2(p[0]-origin[0],origin[2]-p[2])}});
 let ok=true;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const a=bearings[i],b=bearings[j];if(Math.abs(wrap(a.h-b.h)) < Math.atan2(a.a.half+1.1,cut)+Math.atan2(b.a.half+1.1,cut)+.08)ok=false}
 if(ok)break;
 }
 if(cut>30||arms.some(a=>a.length<cut+6))throw Error('Unsupported intersection geometry');
 // One graded intersection deck, fitted against three source arm heights.
 // An unsurveyed transverse plaza built by independent fans at raw DSM
 // heights can create false 40% wedge slopes. Use a common bounded plane
 // through the shared junction. Transition back to the road formation on
 // each arm over 42 m; no change to source XY or unique road lengths.
 let xx=0,xz=0,zz=0,xy=0,zy=0;
 for(const a of arms){const r=a.pt(Math.min(a.length,cut+23)),x=r[0]-origin[0],z=r[2]-origin[2],y=r[1]-origin[1];xx+=x*x;xz+=x*z;zz+=z*z;xy+=x*y;zy+=z*y}
 const den=xx*zz-xz*xz;let gx=den>1e-5?(xy*zz-zy*xz)/den:0,gz=den>1e-5?(zy*xx-xy*xz)/den:0;
 const magnitude=Math.hypot(gx,gz),limit=.09;if(magnitude>limit){gx*=limit/magnitude;gz*=limit/magnitude}
 const sample=(a,s,l)=>{const f=a.frame(s),x=f.p[0]+Math.cos(f.h)*l,z=f.p[2]+Math.sin(f.h)*l,
   blend=clamp((s-cut)/42,0,1),w=blend*blend*(3-2*blend),plane=origin[1]+gx*(x-origin[0])+gz*(z-origin[2]);
   return[x,lerp(plane,f.p[1]-.014*Math.abs(l),w),z]};

 const rings=[],marks=[];
 const row=(a,s)=>[-a.half-.85,-a.half,0,a.half,a.half+.85].map((x,i)=>vertex(sample(a,s,x),i===0||i===4?[.53,.46,.34]:[.64,.64,.62]));
 for(const a of arms){
 let ds=[cut];for(let s=cut+2;s<a.length-.02;s+=2)ds.push(s);ds.push(a.length);
 let last;for(let j=0;j<ds.length;j++){
 const cur=row(a,ds[j]);if(!last)rings.push({a,cur});
 if(last){for(let i=0;i<4;i++){const sl=(i===0||i===3)?1:0;face(last[i],cur[i],cur[i+1],a.id,sl);face(last[i],cur[i+1],last[i+1],a.id,sl)}}
 last=cur;
 }
 // Original period-informed lane delineation, not a survey of paint in 2004.
 const addMark=(s0,s1,l,w,color)=>{if(s1<=s0)return;const a0=sample(a,s0,l-w),a1=sample(a,s0,l+w),b0=sample(a,s1,l-w),b1=sample(a,s1,l+w);marks.push({p:[a0,b0,b1,a0,b1,a1],color})};
 for(let s=cut+1;s<a.length-1;s+=2){const t=Math.min(a.length-1,s+2);for(const l of [-a.half+.18,a.half-.18])addMark(s,t,l,.055,[.84,.82,.72]);if(a.id!=='shrine'&&(Math.floor((s-cut)/6)%2===0))addMark(s,t,0,.055,[.78,.60,.23])}
 }
 // Shared fan attaches all cross-section vertices (including shoulders) by index.
 const center=vertex(origin,[.64,.64,.62]);
 const border=rings.flatMap(({cur})=>cur).sort((i,j)=>{
 const a=xyz(i),b=xyz(j);return Math.atan2(a[2]-origin[2],a[0]-origin[0])-Math.atan2(b[2]-origin[2],b[0]-origin[0])});
 for(let i=0;i<border.length;i++)face(center,border[i],border[(i+1)%border.length],'junction',0);
 const hit=(x,z)=>{
 const bucket=spatial.get(key(x,z));if(!bucket)return null;let best=null;
 for(const t of bucket){const {A,B,C,det}=t,v=((x-A[0])*(C[2]-A[2])-(C[0]-A[0])*(z-A[2]))/det,w=((B[0]-A[0])*(z-A[2])-(x-A[0])*(B[2]-A[2]))/det,u=1-v-w;
 if(u< -1e-7||v< -1e-7||w< -1e-7)continue;
 const y=u*A[1]+v*B[1]+w*C[1];
 if(!best||y>best.y)best={y,arm:t.id,surface:t.slot===1?'gravel':'asphalt',normalX:((B[1]-A[1])*(C[2]-A[2])-(C[1]-A[1])*(B[2]-A[2]))/det,normalZ:((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))/det}}
 return best;
 };
 return {node,origin,arms,byId,cut,junctionPlane:{gx,gz,transitionM:42},sample,hit,positions,indices,slots,uv,colors,marks,triangles};
}
export function spawnPose(net,id='inbound',distance=55){
 const a=net.byId[id],s=clamp(distance,net.cut+4,a.length-5),f=a.frame(s),p=net.sample(a,s,Math.min(1.45,a.half*.49));
 return {x:p[0],z:p[2],heading:wrap(f.h+Math.PI),travel:0};
}
const corners=[[-.82,-1.9],[.82,-1.9],[-.82,1.96],[.82,1.96],[0,0]];
export function worldPoint(p,s,x){const h=p.heading;return[p.x+Math.sin(h)*s+Math.cos(h)*x,p.z-Math.cos(h)*s+Math.sin(h)*x]}
export function footprint(net,p){return corners.every(([x,s])=>net.hit(...worldPoint(p,s,x)))}
export function driveStep(net,p,car,dt,gas,brake,steer,hand,wet=0){
 // Existing AE86 computes tyre forces and rack at 120 Hz. Each step uses a
 // flat (world tangent) chart anchored to the current pose instead of a
 // baked road chainage. Rebase after stepping; no edge selection teleport.
 const ground=net.hit(p.x,p.z);if(!ground||dt<=0||dt>1/30)throw Error('Invalid world drive state');
 const h=p.heading,grade=ground.normalX*Math.sin(h)-ground.normalZ*Math.cos(h);
 car.s=0;car.x=0;car.yaw=0;car.clearance=()=>1e5;
 car.roadSurface=(s,x)=>net.hit(...worldPoint(p,s,x))?.surface||'gravel';
 car.roadDisplacement=(s,x)=>{const q=worldPoint(p,s,x),g=net.hit(...q);return g?clamp(g.y-ground.y-s*grade,-.095,.095):-.095};
 car.step(dt,gas,brake,steer,hand,wet,0,grade);
 const [x,z]=worldPoint(p,car.s,car.x),yaw=car.yaw,end={x,z,heading:wrap(h+yaw)};
 if(!footprint(net,end)){
 let lo=0,hi=1;for(let k=0;k<10;k++){const t=(lo+hi)/2;if(footprint(net,{x:lerp(p.x,x,t),z:lerp(p.z,z,t),heading:h+yaw*t}))lo=t;else hi=t}
 const ox=p.x,oz=p.z;p.x=lerp(p.x,x,lo);p.z=lerp(p.z,z,lo);p.heading=wrap(h+yaw*lo);p.travel+=Math.hypot(p.x-ox,p.z-oz);
 if(!p.atLimit&&Math.abs(car.v)>.3){car.hits++;car.impact=clamp(Math.abs(car.v)/12,.05,1)}p.atLimit=true;
 car.v=car.lateral=car.yawRate=0;
 }else{p.travel+=Math.hypot(x-p.x,z-p.z);Object.assign(p,end);p.atLimit=false}
 car.s=0;car.x=0;car.yaw=0;return net.hit(p.x,p.z);
}
