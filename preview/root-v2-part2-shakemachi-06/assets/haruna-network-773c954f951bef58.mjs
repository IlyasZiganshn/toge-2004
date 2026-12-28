import {shoreCircuit} from './world06-network.mjs';
import {prepareSecondary} from './world05-junction.mjs';
// Shakemachi pilot. Input is the separately attributed haruna-road database;
// exported API uses Three coordinates (X east, Y up, Z south). No route snapping.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=2*Math.PI;
const H=(a,b)=>Math.hypot(b[0]-a[0],b[2]-a[2]);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const key=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12);
const same=(a,b)=>Math.hypot(...a.map((e,i)=>e-b[i]))<.02;
const dims={inbound:3.12,lake:3.12,shrine:2.65,r28east:3.2,r28north:3.2,'shore-circuit':3.0}; // half-width, model estimates, not surveyed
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
 const seamIndex=e.id==='lake'?p.findIndex(v=>v[0]===-29.422&&v[1]===67.725&&v[2]===-530.935):-1;
 if(e.id==='lake'&&(seamIndex!==134||p.length<=seamIndex+1))throw Error('Missing immutable World 03 endpoint / continuation');
 const seam=seamIndex>=0?d[seamIndex]:null;
 const frame=s=>{let ahead=s+8;
 if(seam!==null){if(s<=seam)ahead=Math.min(ahead,seam);else if(s<seam+8){const u=(s-seam)/8;ahead=s+8*u*u*(3-2*u)}}
 const o=pt(s),a=pt(s-8),b=pt(ahead),m=H(a,b);
 return {p:o,h:Math.atan2(b[0]-a[0],a[2]-b[2]),grade:(b[1]-a[1])/m}};
 return {id:e.id,from:e.from,to:e.to,half:dims[e.id],length,d,p,pt,frame,seam};
}
export function buildJunction(data){
 if(data.schema!==1||data.edges?.length!==6)throw Error('Expected two linked 3-way junctions');
 const node='junction',secondNode='lake-limit',ids=['inbound','lake','shrine','r28east','r28north'];
 const ed=Object.fromEntries(data.edges.map(e=>[e.id,e]));
 if(ids.some(id=>!ed[id])||ed.lake.from!==node||ed.lake.to!==secondNode)throw Error('Missing connector');
 const incidence=new Map();for(const id of ids)for(const n of [ed[id].from,ed[id].to])incidence.set(n,1+(incidence.get(n)||0));
 if(incidence.size!==6||incidence.get(node)!==3||incidence.get(secondNode)!==3)throw Error('Wrong road topology');
 const arms=ids.slice(0,3).map(id=>arm(ed[id],node)),outgoing=ids.slice(3).map(id=>arm(ed[id],secondNode));
 const shore=arm(ed['shore-circuit'],'shore-west');
 const allArms=[...arms,...outgoing],byId=Object.fromEntries(allArms.map(a=>[a.id,a]));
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
 const series=a=>{ let ds=[cut];const end=a.seam===null?a.length:a.seam;
 for(let s=cut+2;s<end-.02;s+=2)ds.push(s);ds.push(end);
 if(a.seam!==null)for(const finish of a.d){const start=ds.at(-1);if(finish<=start)continue;
 // A 2m mesh can diagonally clip a mapped corner, shedding up to 0.4m
 // of gravel. Retain each surveyed XY knot in the new side of the weld.
 const steps=Math.ceil((finish-start)/1.5);for(let k=1;k<steps;k++)ds.push(start+(finish-start)*k/steps);ds.push(finish)}
return ds};
 const secondary=prepareSecondary(byId.lake,outgoing,series);
 const circuit=shoreCircuit(data,byId,shore);
 const sample=(a,s,l)=>{if(a===shore)return circuit.sample(s,l);const f=a.frame(s),x=f.p[0]+Math.cos(f.h)*l,z=f.p[2]+Math.sin(f.h)*l,
   blend=clamp((s-cut)/42,0,1),w=blend*blend*(3-2*blend),plane=origin[1]+gx*(x-origin[0])+gz*(z-origin[2]);
   return[x,outgoing.includes(a)?secondary.height(a,s,x,z,f.p[1]-.014*Math.abs(l)):lerp(plane,f.p[1]-.014*Math.abs(l),w),z]};

 const rings=[],marks=[];
 const row=(a,s)=>[-a.half-.85,-a.half,0,a.half,a.half+.85].map((x,i)=>vertex(sample(a,s,x),i===0||i===4?[.53,.46,.34]:[.64,.64,.62]));
 for(const a of allArms){
 const extra=outgoing.includes(a);
 let ds=extra?[secondary.cuts[a.id]]:series(a);
 if(extra)for(const finish of a.d){const begin=ds.at(-1);if(finish<=begin)continue;const n=Math.ceil((finish-begin)/1.5);for(let j=1;j<n;j++)ds.push(begin+(finish-begin)*j/n);ds.push(finish)}
 if(a===byId.lake)ds=ds.filter(v=>v<=secondary.incomingStation);
 let last;for(let j=0;j<ds.length;j++){
 const cur=row(a,ds[j]);circuit.record(a,ds[j],cur);if(!last){if(extra)secondary.addRing(a,ds[j],cur);else rings.push({a,cur})}
 if(a===byId.lake&&j===ds.length-1)secondary.addRing(a,ds[j],cur);
 if(last){for(let i=0;i<4;i++){const sl=(i===0||i===3)?1:0;face(last[i],cur[i],cur[i+1],a.id,sl);face(last[i],cur[i+1],last[i+1],a.id,sl)}}
 last=cur;
 }
 // Original period-informed lane delineation, not a survey of paint in 2004.
 const addMark=(s0,s1,l,w,color)=>{if(s1<=s0)return;const a0=sample(a,s0,l-w),a1=sample(a,s0,l+w),b0=sample(a,s1,l-w),b1=sample(a,s1,l+w);marks.push({p:[a0,b0,b1,a0,b1,a1],color})};
 const paint=(lo,hi)=>{for(let s=lo;s<hi;s+=2){const t=Math.min(hi,s+2);for(const l of [-a.half+.18,a.half-.18])addMark(s,t,l,.055,[.84,.82,.72]);if(a.id!=='shrine'&&((a.id==='inbound'&&[[130,178],[320,356],[1038,1090]].some(([lo,hi])=>s>=lo&&s<hi))||(Math.floor((s-cut)/6)%2===0)))addMark(s,t,0,.055,[.78,.60,.23])}};
 if(extra)paint(ds[0]+1,a.length-1);else if(a.seam===null)paint(cut+1,a.length-1);else{paint(cut+1,a.seam-1);paint(a.seam-1,ds.at(-1)-1)}
 }
 // Shared fan attaches all cross-section vertices (including shoulders) by index.
 const center=vertex(origin,[.64,.64,.62]);
 const border=rings.flatMap(({cur})=>cur).sort((i,j)=>{
 const a=xyz(i),b=xyz(j);return Math.atan2(a[2]-origin[2],a[0]-origin[0])-Math.atan2(b[2]-origin[2],b[0]-origin[0])});
 for(let i=0;i<border.length;i++)face(center,border[i],border[(i+1)%border.length],'junction',0);
 secondary.deck(vertex,face,xyz);
 circuit.build({row,face,vertex,xyz,marks,sample});allArms.push(shore);byId[shore.id]=shore;
 const hit=(x,z)=>{
 const bucket=spatial.get(key(x,z));if(!bucket)return null;let best=null;
 for(const t of bucket){const {A,B,C,det}=t,v=((x-A[0])*(C[2]-A[2])-(C[0]-A[0])*(z-A[2]))/det,w=((B[0]-A[0])*(z-A[2])-(x-A[0])*(B[2]-A[2]))/det,u=1-v-w;
 if(u< -1e-7||v< -1e-7||w< -1e-7)continue;
 const y=u*A[1]+v*B[1]+w*C[1];
 if(!best||y>best.y)best={y,arm:t.id,surface:t.slot===1?'gravel':'asphalt',normalX:((B[1]-A[1])*(C[2]-A[2])-(C[1]-A[1])*(B[2]-A[2]))/det,normalZ:((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))/det}}
 return best;
 };
 return {node,origin,arms:allArms,byId,cut,secondary,circuit,topology:circuit.topology,junctions:[{node,origin}, {node:secondary.node,origin:secondary.origin},{node:'shore-west',origin:circuit.origin}],junctionPlane:{gx,gz,transitionM:42},sample,hit,positions,indices,slots,uv,colors,marks,triangles};
}
export function spawnPose(net,id='inbound',distance=55){
 const a=net.byId[id],s=clamp(distance,net.cut+4,a.length-5),f=a.frame(s),p=net.sample(a,s,Math.min(1.45,a.half*.49));
 return {x:p[0],z:p[2],heading:wrap(f.h+Math.PI),travel:0};
}
const corners=[[-.82,-1.9],[.82,-1.9],[-.82,1.96],[.82,1.96],[0,0]];
export function worldPoint(p,s,x){const h=p.heading;return[p.x+Math.sin(h)*s+Math.cos(h)*x,p.z-Math.cos(h)*s+Math.sin(h)*x]}
export function footprint(net,p){return corners.every(([x,s])=>net.hit(...worldPoint(p,s,x)))}
// Regional suspension pitch is expressed in the current linear road-tangent
// chart, not the absolute world slope. Preserve the body axle plane when
// triangle/heading selection changes that chart. This does not change spring,
// damper, road triangles, gravity grade, physical pitch rate or wheel loads.
const regionalSuspensionPitchBasis=new WeakMap();
function rebaseRegionalSuspensionPitch(car,grade){
 const previous=regionalSuspensionPitchBasis.get(car);
 if(previous!==undefined&&Number.isFinite(car.pitch))car.pitch+=previous-grade;
 regionalSuspensionPitchBasis.set(car,grade);
}
export function driveStep(net,p,car,dt,gas,brake,steer,hand,wet=0){
 // Existing AE86 computes tyre forces and rack at 120 Hz. Each step uses a
 // flat (world tangent) chart anchored to the current pose instead of a
 // baked road chainage. Rebase after stepping; no edge selection teleport.
 const ground=net.hit(p.x,p.z);if(!ground||dt<=0||dt>1/30)throw Error('Invalid world drive state');
 const h=p.heading,grade=ground.normalX*Math.sin(h)-ground.normalZ*Math.cos(h);
 rebaseRegionalSuspensionPitch(car,grade);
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
