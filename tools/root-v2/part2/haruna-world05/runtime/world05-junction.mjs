// The second physical junction is an asymmetric, graded three-mouth apron.
// Metric source origin and directions come from the two dated OSM ways,
// not from a branch selector. The incoming link keeps its original cap
// frame and surveyed knots; only complete rows in the shared mouth are removed.
const tau=2*Math.PI,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const offs=a=>[-a.half-.85,-a.half,0,a.half,a.half+.85];
const dot=(a,b)=>a[0]*b[0]+a[2]*b[2];
const turn=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
function hull(q){
 q.sort((a,b)=>a[0]-b[0]||a[2]-b[2]);const half=arr=>{const h=[];for(const p of arr){while(h.length>1&&turn(h.at(-2),h.at(-1),p)<=1e-9)h.pop();h.push(p)}return h.slice(0,-1)};
 return [...half(q),...half([...q].reverse())];
}
export function prepareSecondary(incoming,outgoing,stationSeries){
 const o=incoming.pt(incoming.length),az=p=>Math.atan2(p[2]-o[2],p[0]-o[0]),polar=(a,s,l)=>{const f=a.frame(s);return[f.p[0]+Math.cos(f.h)*l,f.p[1],f.p[2]+Math.sin(f.h)*l]};
 if(outgoing.length!==2||outgoing.some(a=>Math.hypot(...a.p[0].map((v,k)=>v-o[k]))>.01))throw Error('Disconnected R28 way');
 const arms=[incoming,...outgoing],realRows=stationSeries(incoming);let mouths;
 // The inherited/north approaches point into a very acute Y. Test the actual
 // projected width (including gravel) at each candidate, not a nominal box.
 for(let clip=8;clip<=85;clip+=.5){
  mouths=arms.map(a=>{let s=a===incoming?realRows.findLast(s=>s<=a.length-clip):a.id==='r28east'?9:clip;
   let p=polar(a,s,0),h=az(p),bounds=offs(a).map(l=>wrap(az(polar(a,s,l))-h)),f=a.frame(s),sign=a===incoming?-1:1;
   return {a,s,p,h,lo:Math.min(...bounds),hi:Math.max(...bounds),out:[sign*Math.sin(f.h),0,-sign*Math.cos(f.h)]}});
  let ok=true;for(let i=0;i<3;i++)for(let j=0;j<i;j++){const m=mouths[i],n=mouths[j],d=wrap(n.h-m.h);
   if(d>=0?m.hi+.032>=d+n.lo:n.hi+.032>=-d+m.lo)ok=false}
  if(ok)break;mouths=null;
 }
 if(!mouths)throw Error('Cannot separate the measured R28 approaches');
 const m=mouths[0],dx=m.p[0]-o[0],dz=m.p[2]-o[2],dh=m.p[1]-o[1],project=dx*m.out[0]+dz*m.out[2];
 const gx=dh*m.out[0]/project,gz=dh*m.out[2]/project;
 if(!Number.isFinite(gx+gz)||Math.hypot(gx,gz)>.16)throw Error('Unexpected old formation grade');
 const cuts=Object.fromEntries(mouths.map(m=>[m.a.id,m.a===incoming?m.a.length-m.s:m.s]));
 const plane=(x,z)=>o[1]+gx*(x-o[0])+gz*(z-o[2]);
 const height=(a,s,x,z,natural)=>{const u=clamp((s-cuts[a.id])/40,0,1),w=u*u*(3-2*u);return (1-w)*plane(x,z)+w*natural};
 const rings=new Map(),joins=[];
 function addRing(a,s,cur){rings.set(a.id,cur);joins.push({a:a.id,s,ring:[...cur]})}
 function deck(vertex,face,xyz){
  const members=mouths.flatMap(m=>{const ids=rings.get(m.a.id);if(ids?.length!==5)throw Error('Missing shared R28 ring '+m.a.id);return ids.map(i=>({i,p:xyz(i),m}))}).sort((a,b)=>az(a.p)-az(b.p));
  const center=vertex(o,[.64,.64,.62]),fill=[.64,.64,.62],controls=[];
  // Retain the formerly driveable XY envelope through the old terminal, and
  // ensure a natural rounded shoulder outside the slight 33-to-28 bend. Only
  // the angular gaps BETWEEN mouths may receive extra boundary vertices.
  for(let s=m.s+1;s<incoming.length+.999;s+=1)for(const l of [-incoming.half-.85,incoming.half+.85])controls.push(polar(incoming,Math.min(s,incoming.length),l));
  for(let i=0;i<32;i++){const a=tau*i/32;controls.push([o[0]+6.5*Math.cos(a),0,o[2]+6.5*Math.sin(a)])}
  for(let i=0;i<members.length;i++){
   const a=members[i],b=members[(i+1)%members.length],lo=az(a.p),span=(az(b.p)-lo+tau)%tau,angular=p=>(az(p)-lo+tau)%tau;
   const candidates=a.m===b.m?[]:controls.filter(p=>{const u=angular(p);return u>1e-5&&u<span-1e-5&&mouths.every(m=>(p[0]-m.p[0])*m.out[0]+(p[2]-m.p[2])*m.out[2]<-.35)});
   const border=candidates.length?hull([o,a.p,b.p,...candidates]).filter(p=>p!==o&&p!==a.p&&p!==b.p).sort((p,q)=>angular(p)-angular(q)):[];
   let prev=a.i;for(const p of border){const v=vertex([p[0],plane(p[0],p[2]),p[2]],fill);face(center,prev,v,'junction28',0);prev=v}
   face(center,prev,b.i,'junction28',0);
  }
 }
 return {node:'lake-limit',origin:o,cuts,joins,plane:{gx,gz},incomingStation:m.s,height,addRing,deck};
}
