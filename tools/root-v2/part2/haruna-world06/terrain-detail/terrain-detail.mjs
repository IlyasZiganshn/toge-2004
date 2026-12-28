// TŌGE 2004 — original modeled road-earthwork detail. No surveyed civil works
// implied. Contact, OSM geometry, DSM and the water surface are never mutated.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x));
const cross=(a,b,x,z)=>(b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);
const lerp=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f));
const hash=(a,i)=>{let h=Math.imul(a^Math.imul(i,0x9e3779b9),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return ((h^(h>>>16))>>>0)/4294967296};
const seg2=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[2]-a[2],t=clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1),0,1);return (x-a[0]-t*dx)**2+(z-a[2]-t*dz)**2};
const makeBatch=name=>({name,pos:[],idx:[],uv:[],col:[]});
function point(b,p,c){const i=b.pos.length/3;b.pos.push(...p);b.uv.push(p[0]/3.4,-p[2]/3.4);b.col.push(...c);return i}
function up(b,a,c,d){const v=b.pos,j=3*a,k=3*c,l=3*d,det=(v[k]-v[j])*(v[l+2]-v[j+2])-(v[k+2]-v[j+2])*(v[l]-v[j]);
 if(Math.abs(det)<1e-10)return;if(det<0)b.idx.push(a,c,d);else b.idx.push(a,d,c)}
function boundary(net){
 const keys=new Map(),v=net.indices;for(let i=0;i<v.length;i+=3)for(let j=0;j<3;j++){const a=v[i+j],b=v[i+(j+1)%3],k=a<b?a+':'+b:b+':'+a;if(keys.has(k))keys.delete(k);else keys.set(k,[a,b,net.triangles[i/3].id])}return Array.from(keys.values());
}
function nearest(a,p){let best=Infinity,q;for(let i=1;i<a.p.length;i++){
 const v=a.p[i-1],w=a.p[i],dx=w[0]-v[0],dz=w[2]-v[2],d2=dx*dx+dz*dz,t=clamp(((p[0]-v[0])*dx+(p[2]-v[2])*dz)/d2,0,1),x=v[0]+dx*t,z=v[2]+dz*t,dd=(x-p[0])**2+(z-p[2])**2;
 if(dd<best){best=dd;q={s:mix(a.d[i-1],a.d[i],t),x,z}}}return q}
// Metric station window includes the natural lead-in and run-out of the
// approximately 9m valley on the East link, not its full 1km length.
export const TREATMENT=Object.freeze({firstStation:716,lastStation:946,transition:17,crestLip:.035,grade:1/1.62,toeBurial:.25});
// Return maximum old skirt-bottom elevation above its actual terrain, at every
// break of the native regular mesh along the edge (axes and cell diagonals).
// The river tile additionally has a refined eighth-cell lattice. Including its
// crossings inside the fine patch preserves the same piecewise-linear test.
function regularEdgeGap(A,B,ground,base){
 const x=(A[0]+B[0])*.5,n=-(A[2]+B[2])*.5,t=ground.tiles.find(v=>x>=v.x0&&x<=v.x1&&n>=v.n0&&n<=v.n1);
 if(!t)throw Error('Missing soil below legacy edge');
 const sx=(t.x1-t.x0)/Math.ceil((t.x1-t.x0)/6),sn=(t.n1-t.n0)/Math.ceil((t.n1-t.n0)/6);
 const u=(A[0]-t.x0)/sx,v=(-A[2]-t.n0)/sn,du=(B[0]-A[0])/sx,dv=-(B[2]-A[2])/sn;
 const ay=Math.min(A[1],ground.at(A[0],A[2]))-base,by=Math.min(B[1],ground.at(B[0],B[2]))-base;
 let peak=-base;
 const lattice=[[u,du],[v,dv],[u-v,du-dv]],bp=t.ground.bridgePatch;
 if(bp){const fp=bp.off*3,px=t.ground.pos[fp],pz=t.ground.pos[fp+2],x0=Math.min(A[0],B[0]),x1=Math.max(A[0],B[0]),z0=Math.min(A[2],B[2]),z1=Math.max(A[2],B[2]);
  if(x1>=px&&x0<=px+(bp.W-1)*bp.sx&&z0<=pz&&z1>=pz-(bp.H-1)*bp.sz)lattice.push([8*u,8*du],[8*v,8*dv],[8*(u-v),8*(du-dv)]);
 }
 for(const [val,delta] of lattice){
  if(Math.abs(delta)<1e-12)continue;
  const low=Math.min(val,val+delta),hi=Math.max(val,val+delta);
  for(let k=Math.ceil(low);k<=Math.floor(hi);k++){const f=(k-val)/delta;if(f<=0||f>=1)continue;
   peak=Math.max(peak,mix(ay,by,f)-ground.at(mix(A[0],B[0],f),mix(A[2],B[2],f)))}
 }return peak;
}
export function bridgeSkirtBurial(id,A,B,bridge,baseBury,ground){
 if(id==='inbound'||id==='junction'){
  const gap=regularEdgeGap(A,B,ground,baseBury);
  return gap>=-.0001?baseBury+gap+.012:baseBury;
 }
 if(id!=='lake')return baseBury;
 // Only the existing deck-edge closure behind either abutment. The native
 // solidEdgeIntervals still clips every triangle out of the open span.
 const x=(A[0]+B[0])*.5,z=(A[2]+B[2])*.5,s=bridge.station(x,z);
 if(Math.abs(bridge.lateral(x,z))<5.35&&Math.min(Math.abs(s),Math.abs(bridge.span-s))<7.2)return Math.max(baseBury,.78);
 // Intact pre-W05 lake deck, e.g. (1315.59,-1892.34), had additional small
 // leaks outside the bridge. Close only edges whose interpolated bottom leaks.
 const gap=regularEdgeGap(A,B,ground,baseBury);
 return gap>=-.0001?baseBury+gap+.012:baseBury;
}
function row(d,side,ground){
 const {p,n,s}=d,H=p[1],g=ground.at(p[0],p[2]),w=smooth((s-TREATMENT.firstStation)/TREATMENT.transition)*smooth((TREATMENT.lastStation-s)/TREATMENT.transition);
 // A narrowing embankment dies into the old ground at both ends, rather than
 // abruptly ending behind perpendicular end panels. At full width its crest
 // catches the original skirt 35 mm beneath the surveyed road-edge vertex.
 const top=mix(g-.035,H-TREATMENT.crestLip,w),bench=.48*w+.015,grade=TREATMENT.grade;
 const at=t=>[p[0]+n[0]*t,top-.065*Math.min(bench,t)-grade*Math.max(0,t-bench),p[2]+n[1]*t];
 const delta=t=>{const v=at(t);return v[1]-ground.at(v[0],v[2])};
 let hi=bench+.06;const target=-TREATMENT.toeBurial;
 while(delta(hi)>target&&hi<38)hi+=.32;
 if(delta(hi)>target)throw Error('East embankment cannot daylight; unexpected DSM');
 let lo=0;for(let i=0;i<16;i++){const m=(lo+hi)/2;if(delta(m)>target)lo=m;else hi=m}
 const toe=Math.max(hi,bench+.01),ds=[0,bench,mix(bench,toe,.19),mix(bench,toe,.42),mix(bench,toe,.66),mix(bench,toe,.83),toe];
 return {s,side,edge:p,ground:g,height:H-g,bench,toe,w,n,top,ds,profile:ds.map(at),at};
}
function maskFrom(polys){
 const b=polys.map(p=>[Math.min(...p.map(q=>q[0])),Math.max(...p.map(q=>q[0])),Math.min(...p.map(q=>q[2])),Math.max(...p.map(q=>q[2]))]);
 const bounds=[Math.min(...b.map(p=>p[0])),Math.max(...b.map(p=>p[1])),Math.min(...b.map(p=>p[2])),Math.max(...b.map(p=>p[3]))];
 return (x,z,r=0)=>{r=Math.max(0,r)+.20;if(x+r<bounds[0]||x-r>bounds[1]||z+r<bounds[2]||z-r>bounds[3])return false;
   for(let i=0;i<b.length;i++){const v=b[i];if(x+r<v[0]||x-r>v[1]||z+r<v[2]||z-r>v[3])continue;const p=polys[i],u=cross(p[0],p[1],x,z),w=cross(p[1],p[2],x,z),t=cross(p[2],p[0],x,z);
    if((u>=0&&w>=0&&t>=0)||(u<=0&&w<=0&&t<=0)||seg2(x,z,p[0],p[1])<=r*r||seg2(x,z,p[1],p[2])<=r*r||seg2(x,z,p[2],p[0])<=r*r)return true}return false};
}
export function buildTerrainDetail(net,ground){
 const a=net.byId.r28east,lim=TREATMENT,pos=i=>net.positions.slice(i*3,i*3+3),owned=boundary(net).filter(t=>t[2]==='r28east'),ids=new Set(owned.flatMap(x=>x.slice(0,2))),sides=[[],[]];
 for(const i of ids){const p=pos(i),q=nearest(a,p);if(q.s<lim.firstStation-3||q.s>lim.lastStation+3)continue;
   const f=a.frame(q.s),l=(p[0]-q.x)*Math.cos(f.h)+(p[2]-q.z)*Math.sin(f.h);if(Math.abs(l)<a.half+.65)continue;
   const d={p,s:q.s,i,side:Math.sign(l)};sides[d.side===1?1:0].push(d)}
 const links=new Set(owned.map(([x,y])=>Math.min(x,y)+':'+Math.max(x,y)));
 const batch=makeBatch('Haruna / R28 modeled earthwork: gravel crest and seeded batters'),rock=makeBatch('Haruna / R28 original rough-stone toe dressing'),batches=[batch,rock],sections=[],polys=[];
 for(const side of sides){
  side.sort((v,w)=>v.s-w.s);if(side.length<130)throw Error('Missing original east shoulder');
  for(let i=0;i<side.length;i++){// Broaden the normal fan over a 30 m chord. The exact outer road edge
   // remains the crest; raw 1.5 m segment normals cross on concave corners.
   const d=side[i],pr=a.pt(d.s-15),nx=a.pt(d.s+15),dx=nx[0]-pr[0],dz=nx[2]-pr[2],len=Math.hypot(dx,dz);
   d.n=[-dz/len*d.side,dx/len*d.side]}
  const rows=side.map(d=>row(d,d.side,ground)),flags=[ [.55,.51,.424],[.535,.495,.413],[.467,.451,.333],[.408,.464,.324],[.421,.453,.316],[.447,.411,.331],[.419,.457,.331] ];
  sections.push(rows);let last=null;
  for(let i=0;i<rows.length;i++){const r=rows[i],indices=r.profile.map((p,j)=>{const d=.93+.052*Math.sin(p[0]*.104+p[2]*.127)+.038*Math.sin(p[0]*.30-p[2]*.17);return point(batch,p,flags[j].map(c=>c*d))});
   if(i){const prev=rows[i-1],connected=links.has(Math.min(side[i].i,side[i-1].i)+':'+Math.max(side[i].i,side[i-1].i));
    // Do not bridge across a grafted W06 road. The acceptance test rejects
    // crossing another road even when it is not part of this boundary chain.
    if(!connected){last=indices;continue}
    for(let j=0;j+1<indices.length;j++){up(batch,last[j],indices[j],indices[j+1]);up(batch,last[j],indices[j+1],last[j+1])}
    const a=prev.profile[0],b=r.profile[0],c=r.profile.at(-1),d=prev.profile.at(-1);polys.push([a,b,c],[a,c,d]);
    if(prev.height>2.2&&r.height>2.2&&r.w>.94){
     // Partially embedded, individually varied stone heads at the outer
     // weathered band; no rock is spawned in pavement or the gravel crest.
     for(let k=0;k<2;k++){const seed=side[i].i*17+k,rand=j=>hash(seed,j);if(rand(0)<.31)continue;
      const f=.20+.60*rand(1),u=.62+.21*rand(2),y0=lerp(prev.at(mix(prev.bench,prev.toe,u)),r.at(mix(r.bench,r.toe,u)),f);
      if(y0[1]-ground.at(y0[0],y0[2])<.28)continue;
      const rx=.13+.22*rand(3),rz=rx*(.63+.42*rand(4)),h=rx*(.20+.34*rand(5)),rot=rand(6)*Math.PI*2,ang=rand(7)*Math.PI*2,col=.28+.126*rand(8),ring=[];
      for(let j=0;j<6;j++){const th=ang+j*Math.PI/3,rr=.72+.28*rand(9+j),px=rr*Math.cos(th)*rx,pz=rr*Math.sin(th)*rz,dx=px*Math.cos(rot)-pz*Math.sin(rot),dz=px*Math.sin(rot)+pz*Math.cos(rot);
       const sy=y0[1]-lim.grade*(dx*r.n[0]+dz*r.n[1]);ring.push(point(rock,[y0[0]+dx,sy-.035,y0[2]+dz],[col*.92,col*.945,col*.90]))}
      const apex=point(rock,[y0[0]+rx*.11,y0[1]+h,y0[2]-rz*.08],[col*1.17,col*1.14,col*1.01]);for(let j=0;j<6;j++)up(rock,ring[j],ring[(j+1)%6],apex)
     }
    }
   }last=indices;
  }
 }
 function addToScene(T,scene){for(const b of batches){const g=new T.Geometry();g.setAttribute('position',new T.Attr(b.pos,3));g.setAttribute('color',new T.Attr(b.col,3));g.setAttribute('uv',new T.Attr(b.uv,2));g.setAttribute('uv1',new T.Attr(b.uv,2));g.setIndex(b.idx);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.97,metalness:0}),o=new T.Mesh(g,m);o.name=b.name;o.receiveShadow=true;scene.add(o)}}
 return {batches,sections,polys,blocked:maskFrom(polys),addToScene};
}
