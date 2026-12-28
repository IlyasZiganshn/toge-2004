// The six dated ways form one new continuous edge. Physical joins use the
// already-rendered legacy vertex indices, not two approximately coincident roads.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const off=(a,s,l)=>{const f=a.frame(s);return [f.p[0]+l*Math.cos(f.h),f.p[1]-.014*Math.abs(l),f.p[2]+l*Math.sin(f.h)]};
const dot=(p,q,o)=> (p[0]-o[0])*(q[0]-o[0])+(p[2]-o[2])*(q[2]-o[2]);
const area=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
export function shoreCircuit(data,byId,shore){
 const j=data.world06?.junctions?.find(j=>j.node==='shore-west'),north=byId.r28north,east=byId.r28east;
 if(!j||j.host!==north.id||!Number.isInteger(j.pointIndex)||j.pointIndex<=1||j.pointIndex>=north.p.length-1)throw Error('Missing interior surveyed junction');
 const origin=north.p[j.pointIndex],s0=north.d[j.pointIndex],f=north.frame(s0),end=east.frame(east.length);
 if(shore.from!==j.node||shore.to!==east.to||data.edges.find(e=>e.id===shore.id)?.designWidthM!==6||
    [0,1,2].some(i=>shore.p[0][i]!==origin[i]||shore.p.at(-1)[i]!==end.p[i]))throw Error('Disconnected surveyed circuit');
 const sign=Math.sign((shore.pt(20)[0]-origin[0])*Math.cos(f.h)+(shore.pt(20)[2]-origin[2])*Math.sin(f.h));
 if(!sign||Math.cos(wrap(shore.frame(shore.length).h-end.h))>-.7)throw Error('Unsupported cap/branch geometry');
 const nr=[],er=[],w=shore.half,ec=end.h+Math.PI,half=north.half+.85;
 const armIDs=['inbound','lake','shrine',east.id,north.id,shore.id];
 const topology=[];
 for(const edge of data.edges){
  const len=edge.id===shore.id?shore.length:byId[edge.id].length;
  if(edge.id===north.id){topology.push({arm:edge.id,from:edge.from,to:j.node,s0:0,s1:s0},{arm:edge.id,from:j.node,to:edge.to,s0,s1:len})}
  else topology.push({arm:edge.id,from:edge.from,to:edge.to,s0:edge.to==='junction'?len:0,s1:edge.to==='junction'?0:len});
 }
 if(new Set(data.edges.map(e=>e.id)).size!==armIDs.length)throw Error('Nonunique road IDs');
 const joins=[],stations={},areaCut={},hairpins=[];let cut=0;
 // When two real ways meet at a very acute angle, a raw offset strip folds
 // onto itself. Keep the mapped knot and replace only its 2 local mouths by
 // an indexed graded apron. This is modelled road width, not an OSM survey.
 for(let i=1;i<shore.p.length-1;i++){
  const a=shore.p[i-1],b=shore.p[i],c=shore.p[i+1],h=(p,q)=>Math.atan2(q[0]-p[0],p[2]-q[2]);
  const angle=Math.abs(wrap(h(a,b)-h(b,c)));if(angle<2.0)continue;
  const reserve=Math.max(18,Math.tan(angle/2)*7.8);
  if(reserve>50)throw Error('Unsupported folded road way');
  hairpins.push({knot:i,station:shore.d[i],origin:b,rawAngle:angle,reserve});
 }
 function record(a,s,ids){if(a===north&&Math.abs(s-s0)<85)nr.push({s,ids});if(a===east&&s===east.length)er.push(ids)}
 function sample(s,l){
  const frame=shore.frame(s),c=frame.p,q=smooth((s-(shore.length-24))/24),h=frame.h+q*wrap(ec-frame.h);
  const factor=Math.min(Math.abs(l)/w,1),ls=l+q*Math.sign(l)*factor*(east.half-w),x=c[0]+Math.cos(h)*ls,z=c[2]+Math.sin(h)*ls;
  const wy=origin[1]+f.grade*((x-origin[0])*Math.sin(f.h)-(z-origin[2])*Math.cos(f.h))-.014*half;
  const blend=smooth((s-cut)/34),v=c[1]-.014*Math.abs(ls);
  return[x,blend===1?v:wy+(v-wy)*blend,z];
 }
 function build({row,face,vertex,xyz,marks}){
  if(!nr.length||er.length!==1)throw Error('Unrecorded old indexed banks');
  // Earliest safely separated new row: directly test both new corners against
  // the actual nearby outer rail, retaining the complete old through-road.
  function project(p){
   let best=null;
   for(let i=1;i<nr.length;i++){const a=off(north,nr[i-1].s,0),b=off(north,nr[i].s,0),dx=b[0]-a[0],dz=b[2]-a[2],t=clamp(((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz),0,1),s=nr[i-1].s+t*(nr[i].s-nr[i-1].s),dist2=(p[0]-(a[0]+t*dx))**2+(p[2]-(a[2]+t*dz))**2;
    if(!best||best.dist2>dist2)best={s,dist2}}
   return best;
  }
  let p;
  for(cut=10;cut<=54;cut+=.5){
   p=[-w-.85,w+.85].map(l=>project(off(shore,cut,l)));
   if(Math.min(...p.map(v=>Math.sqrt(v.dist2)))>half+4.25)break;
  }
  if(cut>54)throw Error('Cannot separate the surveyed western approaches');
  const lo=Math.min(s0-10,...p.map(q=>q.s-6)),hi=Math.max(s0+10,...p.map(q=>q.s+6));
  const bank=nr.filter(m=>m.s>=lo-1.5&&m.s<=hi+1.5);
  if(bank.length<5||bank.at(-1).s-bank[0].s>65)throw Error('Bad western join');
  const ts=[cut];for(const stop of shore.d){const start=ts.at(-1);if(stop<=start)continue;const n=Math.ceil((stop-start)/1.5);for(let i=1;i<n;i++)ts.push(start+(stop-start)*i/n);ts.push(stop)}
  for(const hp of hairpins){hp.lo=ts.findLast(s=>s<=hp.station-hp.reserve);hp.hi=ts.find(s=>s>=hp.station+hp.reserve);if(!hp.lo||!hp.hi)throw Error('Missing turning apron mouths')}
  const existing=er[0].slice().reverse();
  let first,last;
  for(let i=0;i<ts.length;i++){const s=ts[i],turn=hairpins.find(k=>s>=k.lo&&s<=k.hi);if(turn&&s>turn.lo&&s<turn.hi)continue;if(turn&&s===turn.hi)last=null;const cur=i<ts.length-1?row(shore,s):existing;
   if(last)for(let k=0;k<4;k++){const material=k===0||k===3?1:0;face(last[k],cur[k],cur[k+1],shore.id,material);face(last[k],cur[k+1],last[k+1],shore.id,material)}
   if(turn){if(s===turn.lo)turn.incoming=cur;if(s===turn.hi)turn.outgoing=cur}
   if(!i)first=cur;last=cur;
  }
  for(const hp of hairpins){
   const o=hp.origin,az=p=>Math.atan2(p[2]-o[2],p[0]-o[0]),m1=hp.incoming.map(i=>({i,p:xyz(i)})),m2=hp.outgoing.map(i=>({i,p:xyz(i)})),rad=w+.85;
   const disk=Array.from({length:48},(_,i)=>{const t=i*Math.PI/24;return{p:[o[0]+rad*Math.cos(t),o[1]-.014*rad,o[2]+rad*Math.sin(t)]}});
   const pts=[m1[0],m1.at(-1),m2[0],m2.at(-1),...disk].sort((a,b)=>a.p[0]-b.p[0]||a.p[2]-b.p[2]);
   const chain=P=>{const a=[];for(const q of P){while(a.length>1&&area(a.at(-2).p,a.at(-1).p,q.p)<=1e-8)a.pop();a.push(q)}return a.slice(0,-1)};
   const hull=[...chain(pts),...chain(pts.slice().reverse())];if(![m1[0],m1.at(-1),m2[0],m2.at(-1)].every(p=>hull.includes(p)))throw Error('Acute mouths do not fit');
   const boundary=[...m1,...m2,...hull.filter(p=>!('i'in p))].sort((a,b)=>az(a.p)-az(b.p));
   const v=vertex(o,[.64,.64,.62]);for(const q of boundary)if(!('i' in q))q.i=vertex(q.p,[.64,.64,.62]);
   for(let i=0;i<boundary.length;i++){const a=boundary[i],b=boundary[(i+1)%boundary.length];if(area(o,a.p,b.p)<=1e-7)throw Error('Invalid turn apex');face(v,a.i,b.i,shore.id,0)}
  }
  const outer=bank.map(r=>r.ids[sign>0?4:0]),a=xyz(outer[0]),b=xyz(outer.at(-1)),P=xyz(first[0]),Q=xyz(first.at(-1));
  const mouth=flat(a,P)+flat(b,Q) < flat(a,Q)+flat(b,P)? first.slice().reverse():first;
  const poly=[...outer,...mouth],center=[0,0,0],blocked=[];
  // Centre of the ruled collar, independent of bank's variable row density.
  for(const p of [a,b,P,Q])for(let k=0;k<3;k++)center[k]+=.25*p[k];
  const orient=Math.sign(area(center,xyz(poly[0]),xyz(poly[1])));
  for(let i=0;i<poly.length;i++)if(area(center,xyz(poly[i]),xyz(poly[(i+1)%poly.length]))*orient<1e-7)blocked.push(i);
  if(!orient||blocked.length)throw Error('Non-star-shaped junction fan: '+blocked.join(','));
  const middle=vertex(center,[.64,.64,.62]);
  for(let i=0;i<poly.length;i++)face(middle,poly[i],poly[(i+1)%poly.length],j.node,0);
  const ring=(node,ids,arm)=>joins.push({node,ids:[...ids],arm});
  ring(j.node,outer,north.id);ring(j.node,first,shore.id);ring(east.to,existing,east.id);
  Object.assign(stations,{westBranch:cut,westHost:s0,east:shore.length});
  Object.assign(areaCut,{hostSide:sign,hostStart:bank[0].s,hostEnd:bank.at(-1).s,branchStart:cut});
  // Remove only the painted outside hardline on the through road at the open
  // turning mouth. Keep its original centre marking and opposite hardline.
  for(let i=marks.length-1;i>=0;i--){
   const m=marks[i],p=m.p[0];
   if(m.color[0]!==.84||flat(p,origin)>75)continue;
   const q=project(p);
   if(q.s<=bank[0].s-1||q.s>=bank.at(-1).s)continue;
   const h=north.frame(q.s),side=(p[0]-h.p[0])*Math.cos(h.h)+(p[2]-h.p[2])*Math.sin(h.h);
   if(sign*side>north.half-.55)marks.splice(i,1);
  }
  function stripe(s,t,l,color){const a=sample(s,l-.055),b=sample(s,l+.055),c=sample(t,l-.055),d=sample(t,l+.055);marks.push({p:[a,c,d,a,d,b],color})}
  for(let s=cut+1;s<shore.length;s+=2){const t=Math.min(s+2,shore.length);if(hairpins.some(h=>s<h.hi+1&&t>h.lo-1))continue;for(const l of [-w+.18,w-.18])stripe(s,t,l,[.84,.82,.72]);
   if(Math.floor((s-cut)/6)%2===0)stripe(s,t,0,[.78,.60,.23])}
 }
 return {origin,stations,areaCut,joins,hairpins,topology,sample,build,record};
}
