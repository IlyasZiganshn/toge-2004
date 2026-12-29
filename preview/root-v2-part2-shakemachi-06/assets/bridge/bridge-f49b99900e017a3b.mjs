// Structure/terrain synthesis is original game geometry, not an engineering record.
// Mapped inputs are ODbL: the versioned road and river extracts, see BRIDGE-LICENCES.md.
import {riverLatLon} from './river-data.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+t*(b-a);
const smooth=(a,b,v)=>{let t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const between=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const drop=(v,d)=>[v[0],v[1]-d,v[2]];
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const polygon=(points,scalar)=>{
 const out=[];for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],va=scalar(a),vb=scalar(b);
  if(va>=0)out.push(a);
  if((va>1e-9&&vb< -1e-9)||(va< -1e-9&&vb>1e-9))out.push(between(a,b,va/(va-vb)));
 }return out;
};
function batch(name,color,metalness=0,roughness=.9){
 const pos=[],idx=[];return{name,color,pos,idx,metalness,roughness,face(v){
  if(v.length<3)return;const off=pos.length/3;
  for(let p of v)pos.push(...p);
  for(let i=1;i<v.length-1;i++)idx.push(off,off+i,off+i+1);
 }};
}
function qbox(b,v){for(const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])b.face(f.map(i=>v[i]))}
function projector(path){
 let seg=[],len=0;for(let i=0;i<path.length-1;i++){const a=path[i],b=path[i+1],d=dist(a,b);seg.push({a,b,s:len,d,ux:(b[0]-a[0])/d,uz:(b[1]-a[1])/d});len+=d}
 return {path,seg,len,near(x,z){let r;for(let e of seg){const dx=x-e.a[0],dz=z-e.a[1],t=clamp(dx*e.ux+dz*e.uz,0,e.d),cx=e.a[0]+t*e.ux,cz=e.a[1]+t*e.uz,dd=Math.hypot(x-cx,z-cz);if(!r||dd<r.dist)r={s:e.s+t,dist:dd,x:cx,z:cz}}return r}};
}
export function createBridge(net){
 const a=net.byId.lake;
 // Quantised EN coordinates of way 198364672 v4 endpoints (1750951879, 922090685).
 const anchors=[[36.432,-116.860],[37.741,-135.746]];
 const ii=anchors.map(q=>{const i=a.p.findIndex(p=>Math.hypot(p[0]-q[0],p[2]-q[1])<.003);if(i<0)throw Error('Bridge: incompatible 2017 road anchors');return i});
 const s0=a.d[ii[0]],s1=a.d[ii[1]],span=s1-s0,p0=anchors[0],ux=(anchors[1][0]-p0[0])/span,uz=(anchors[1][1]-p0[1])/span,
  station=(x,z)=>(x-p0[0])*ux+(z-p0[1])*uz, lateral=(x,z)=>-(x-p0[0])*uz+(z-p0[1])*ux;
 // Same WGS84 tangent-plane convention as haruna-geodata/derive.py.
 const origin=[36.4530577,138.8479745],rad=Math.PI/180,e2=.0066943799901413165,k=1-e2*Math.sin(origin[0]*rad)**2;
 const east=6378137*rad*Math.cos(origin[0]*rad)/Math.sqrt(k),north=6378137*rad*(1-e2)/k**1.5;
 const river=projector(riverLatLon.map(([lat,lon])=>[(lon-origin[1])*east,-(lat-origin[0])*north]));
 const v=river.seg.find(e=>lateral(...e.a)*lateral(...e.b)<=0);
 if(!v)throw Error('Mapped channel does not cross road');
 const t=lateral(...v.a)/(lateral(...v.a)-lateral(...v.b)),cx=mix(v.a[0],v.b[0],t),cz=mix(v.a[1],v.b[1],t);
 const c=net.hit(cx,cz),crossS=station(cx,cz),riverAtCross=v.s+v.d*t;
 if(c?.arm!=='lake'||crossS<2||crossS>span-2)throw Error('Wrong bridge/river alignment');
 // Datum, slope, width and depth below are scenic estimates. Flow follows mapped way order.
 const waterAt=s=>c.y-7.35-(s-riverAtCross)*.028;
 const tol=8, bounds={x0:Math.min(...river.path.map(p=>p[0]))-tol,x1:Math.max(...river.path.map(p=>p[0]))+tol,z0:Math.min(...river.path.map(p=>p[1]),...anchors.map(p=>p[1]))-16,z1:Math.max(...river.path.map(p=>p[1]),...anchors.map(p=>p[1]))+16};
 function cutTerrain(x,z,inputY){
  if(x<bounds.x0||x>bounds.x1||z<bounds.z0||z>bounds.z1)return inputY;
  const r=river.near(x,z),d=r.dist,blend=(1-smooth(4.9,7.3,d))*smooth(0,5,r.s)*smooth(0,7,river.len-r.s);
  const shelf=waterAt(r.s)-.28+.10*Math.min(d,2.1)**1.65+Math.max(0,d-2.1)*.62+.025*Math.sin(r.s*.71+d*2.4);
  let y=mix(inputY,Math.min(inputY,shelf),blend);
  // Earth approach behind each abutment, not across the opening. Taper toes are
  // below the carriageway, banked into the existing or cut ground at both sides.
  const st=station(x,z),lat=Math.abs(lateral(x,z)),back=Math.max(-st,st-span);
  if(back>.22&&back<11&&lat<hw+5.5){
   const w=smooth(.22,2.7,back)*(1-smooth(3,11,back))*(1-smooth(hw-.30,hw+5.5,lat));
   const crest=a.pt(s0+st)[1]-.53-.65*Math.max(0,lat-hw+.12);
   y=mix(y,Math.max(y,crest),w);
  }return y;
 }
 function solidEdgeIntervals(ax,az,bx,bz){
  if(Math.min(Math.abs(lateral(ax,az)),Math.abs(lateral(bx,bz)))>5.8)return [[0,1]];
  const A=station(ax,az),B=station(bx,bz),d=B-A;if(Math.abs(d)<1e-9)return A>0&&A<span?[]:[[0,1]];
  let lo=Math.max(0,Math.min(-A/d,(span-A)/d)),hi=Math.min(1,Math.max(-A/d,(span-A)/d));
  if(hi<=lo)return [[0,1]];let r=[];if(lo>1e-8)r.push([0,lo]);if(hi<1-1e-8)r.push([hi,1]);return r;
 }
 function reshapeGround(base,grid){
  // Replace only whole native cells. Outside vertices/indices/diagonal and the at()
  // interpolation are unchanged. Boundary microvertices lie on the old triangle edges.
  const dx=(grid.cols-1)*grid.step,dn=(grid.rows-1)*grid.step,step=Math.min(6,grid.step),
   nx=Math.ceil(dx/step)+1,ny=Math.ceil(dn/step)+1,sx=dx/(nx-1),sz=dn/(ny-1),gx=grid.x0,gz=-grid.n0;
  if(base.pos.length<3*nx*ny||base.idx.length!==6*(nx-1)*(ny-1))throw Error('Bridge: unexpected native ground layout');
  const i0=clamp(Math.floor((bounds.x0-gx)/sx)-1,0,nx-2),i1=clamp(Math.ceil((bounds.x1-gx)/sx)+1,i0+1,nx-1),
   j0=clamp(Math.floor((gz-bounds.z1)/sz)-1,0,ny-2),j1=clamp(Math.ceil((gz-bounds.z0)/sz)+1,j0+1,ny-1);
  const R=8,W=(i1-i0)*R+1,H=(j1-j0)*R+1,off=base.pos.length/3,idx=[],pos=base.pos.slice(),uv=base.uv.slice(),col=base.col.slice();
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){if(i>=i0&&i<i1&&j>=j0&&j<j1)continue;const k=6*(j*(nx-1)+i);for(let n=k;n<k+6;n++)idx.push(base.idx[n])}
  const fineIndex=idx.length;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const x=gx+(i0+i/R)*sx,z=gz-(j0+j/R)*sz,y=cutTerrain(x,z,base.at(x,z));pos.push(x,y,z);uv.push(x/5,-z/5);
   const r=river.near(x,z), tint=.85+.055*Math.sin(x*.15+z*.11)+.045*Math.sin(x*.037-z*.093),bank=(1-smooth(2.7,5.9,r.dist))*smooth(1,8,r.s)*smooth(1,8,river.len-r.s),
    moss=.025*Math.sin(x*3.2-z*1.7)*Math.sin(z*1.6+x*.89);
   col.push(tint*mix(.49,.42+moss,bank),tint*mix(.61,.40+moss,bank),tint*mix(.43,.33+moss,bank));
   if(i+1<W&&j+1<H){const k=off+j*W+i;idx.push(k,k+1,k+W+1,k,k+W+1,k+W)}
  }
  const at=(x,z)=>{const X=((x-gx)/sx-i0)*R,Z=((gz-z)/sz-j0)*R;
   if(X<0||Z<0||X>W-1||Z>H-1)return base.at(x,z);
   const i=Math.min(W-2,Math.floor(X)),j=Math.min(H-2,Math.floor(Z)),u=X-i,v=Z-j,o=off+j*W+i,h=n=>pos[3*n+1];
   return u>=v?h(o)*(1-u)+h(o+1)*(u-v)+h(o+W+1)*v:h(o)*(1-v)+h(o+W)*(v-u)+h(o+W+1)*u};
  return {pos,idx,col,uv,at,bridgePatch:{fineIndex,off,W,H,sx:sx/R,sz:sz/R}};
 }
 const hw=a.half+.85;
 // Sectional profiles are evaluated on local station; at ends road normals vary slightly.
 const pp=(s,l,h)=>{const p=net.sample(a,s,l);return [p[0],p[1]+h,p[2]]};
 function buildParts(ground){
  if(!ground.bridgePatch)throw Error('Bridge: render refined terrain before bridge');
  const slab=batch('Deck underside and fascia',0x8a8984),beams=batch('Plate girders and end diaphragms',0x484c49,.55,.72),
   foot=batch('Concrete abutments and splayed wings',0x89877c), pads=batch('Bearing pads',0x30332f,.08,.82),
   curb=batch('Outside kerbs and terminal newels',0xa19d8e),posts=batch('Painted steel posts',0x646e68,.35,.65),
   rails=batch('Double rail with terminal returns',0x999b87,.48,.62),water=batch('Haruna River · modelled water stage',0x476761,.16,.44);
  const proof={abutments:[],deckSource:0};
  // Clip the *same native triangulation* as net.hit(). No duplicate upper surface.
  const edges=new Map(),key=p=>p.map(v=>Math.round(v*1e5)).join(',');
  for(const tri of net.triangles){if(tri.id!=='lake')continue;
   const P=[tri.A,tri.B,tri.C];if(P.every(p=>Math.abs(lateral(p[0],p[2]))>8)||Math.max(...P.map(p=>station(p[0],p[2])))<0||Math.min(...P.map(p=>station(p[0],p[2])))>span)continue;
   const Q=polygon(polygon(P,p=>station(p[0],p[2])),p=>span-station(p[0],p[2]));if(Q.length<3)continue;
   proof.deckSource++;slab.face(Q.map(p=>drop(p,.42)).reverse());
   for(let i=0;i<Q.length;i++){const p=Q[i],q=Q[(i+1)%Q.length],k=[key(p),key(q)].sort().join('/');if(edges.has(k))edges.delete(k);else edges.set(k,[p,q])}
  }
  for(const [p,q] of edges.values())slab.face([p,q,drop(q,.42),drop(p,.42)]);
  function box(b,sa,sb,l0,l1,d0,d1){
   const v=[];for(const d of [d0,d1])v.push(pp(sa,l0,d),pp(sb,l0,d),pp(sb,l1,d),pp(sa,l1,d));qbox(b,v);
  }
  function beamRun(b,l1,l2,h1,h2,S=s0,E=s1){const n=Math.ceil((E-S)/1.1);
   const section=s=>[pp(s,l1,h1),pp(s,l2,h1),pp(s,l2,h2),pp(s,l1,h2)];let prev=section(S);b.face([...prev].reverse());
   for(let i=1;i<=n;i++){let cur=section(mix(S,E,i/n));for(let j=0;j<4;j++)b.face([prev[j],prev[(j+1)%4],cur[(j+1)%4],cur[j]]);prev=cur}b.face(prev);
  }
  for(let l of [-2.76,0,2.76]){
   beamRun(beams,l-.145,l+.145,-.46,-.415);
   beamRun(beams,l-.052,l+.052,-1.05,-.46);
   beamRun(beams,l-.17,l+.17,-1.10,-1.05);
  }
  for(let [s,k] of [[s0,1],[s1,-1]]){
   const bearing=s+k*.50;box(beams,bearing-.12,bearing+.12,-2.8,2.8,-.93,-.49);
   for(let l of [-2.76,0,2.76])box(pads,bearing-.25,bearing+.25,l-.23,l+.23,-1.30,-1.095);
   const sa=Math.min(s-k*.55,s+k*.85),sb=Math.max(s-k*.55,s+k*.85),ls=hw+.29;
   function wall(quad,top,role){
    const u=quad.map(([S,L],i)=>pp(S,L,top[i]));let sill=Infinity;
    // Conservative founding level across the entire wall, not just its corners.
    for(let i=0;i<=24;i++)for(let j=0;j<=32;j++){let p=between(between(u[0],u[1],i/24),between(u[3],u[2],i/24),j/32);sill=Math.min(sill,ground.at(p[0],p[2]))}
    const v=u.map(p=>[p[0],sill-.35,p[2]]);
    if(u.some((p,i)=>p[1]<=v[i][1]+.10))throw Error('Bridge support buried/exposed incompatibly');
    qbox(foot,v.concat(u));proof.abutments.push({role,bottom:v,top:u});
   }
   wall([[sa,-ls],[sb,-ls],[sb,ls],[sa,ls]],[-1.295,-1.295,-1.295,-1.295],'seat');
   for(let sign of [-1,1]){
    const far=s-k*3.8,near=s-k*.4;
    wall([[near,sign*(ls-.38)],[far,sign*(ls+.72)],[far,sign*(ls+1.05)],[near,sign*ls]],[-.05,-.28,-.28,-.05],'wing');
   }
  }
  for(let sign of [-1,1]){
   const L=sign*(hw+.15),sl=(d)=>L+d;
   // Kerb inner face only meets original outer edge; doesn't intrude on the lane.
   beamRun(curb,Math.min(sign*hw,sign*(hw+.34)),Math.max(sign*hw,sign*(hw+.34)),-.37,.17);
   for(let [s,k] of [[s0,1],[s1,-1]])box(curb,s+k*.02,s+k*.48,sl(-.20),sl(.20),.13,.98);
   for(let i=0;i<7;i++){let s=mix(s0+.70,s1-.70,i/6);box(posts,s-.065,s+.065,sl(-.055),sl(.055),.16,1.10);box(posts,s-.098,s+.098,sl(-.083),sl(.083),.168,.202)}
   for(let h of [.61,1.035])beamRun(rails,sl(-.052),sl(.052),h,h+.073,s0+.29,s1-.29);
  }
  // Clip the water to the *actual refined terrain triangles*. A fixed-width ribbon
  // can float across banks and a ground-at-centre ribbon can pierce its banks.
  const fine=ground.bridgePatch.fineIndex;
  for(let i=fine;i<ground.idx.length;i+=3){
   const poly=ground.idx.slice(i,i+3).map(n=>{const x=ground.pos[n*3],y=ground.pos[n*3+1],z=ground.pos[n*3+2],r=river.near(x,z);return [x,waterAt(r.s),z,waterAt(r.s)-y,r.s,r.dist]});
   if(poly.some(p=>p[5]>4.7||p[4]<.01||p[4]>river.len-.01))continue;
   const wet=polygon(poly,p=>p[3]-.003);water.face(wet.map(p=>p.slice(0,3)));
  }
  return {batches:[slab,beams,foot,pads,curb,posts,rails,water],proof};
 }
 // Only the existing opaque, physical bridge structure casts directional
 // shadows. The mapped river remains receiver-only. Keep camera layer 0;
 // native Haruna sun uses layer 29 and its original filtered shadow schedule.
 const solidShadowBatches=new Set(['Deck underside and fascia','Plate girders and end diaphragms','Concrete abutments and splayed wings','Bearing pads','Outside kerbs and terminal newels','Painted steel posts','Double rail with terminal returns']);
 function addToScene(T,scene,ground){
  const parts=buildParts(ground);
  for(const b of parts.batches){if(!b.idx.length)throw Error('Bridge: empty '+b.name);
   const g=new T.Geometry();g.setAttribute('position',new T.Attr(b.pos,3));g.setIndex(b.idx);g.computeVertexNormals();g.computeBoundingSphere();
   const m=new T.Material({color:b.color,metalness:b.metalness,roughness:b.roughness,side:2});
   const mesh=new T.Mesh(g,m);mesh.name='Shakemachi bridge / '+b.name;mesh.receiveShadow=true;
   if(solidShadowBatches.has(b.name)){mesh.castShadow=true;mesh.layers.enable(29)}
   scene.add(mesh);
  }return {span,s0,s1,crossing:[cx,c.y,cz],waterway:60716302,triangles:parts.batches.map(b=>[b.name,b.idx.length/3])};
 }
 const contains=(x,z,margin=0)=>(station(x,z)>-4-margin&&station(x,z)<span+4+margin&&Math.abs(lateral(x,z))<hw+1.35+margin)||river.near(x,z).dist<5.5+margin;
 return {s0,s1,span,anchors,crossing:[cx,c.y,cz],river,riverAtCross,waterAt,cutTerrain,reshapeGround,solidEdgeIntervals,isOpenEdge:(...args)=>solidEdgeIntervals(...args).length===0,addToScene,buildParts,contains,station,lateral,bounds};
}
