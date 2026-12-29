// Period-informed in-game earthwork. The road edge and the old terrain triangles
// constrain it; neither slope, material, nor construction date is a field survey.
// Extend only the entrance to the published upper fill. All cross-sections
// after its full-strength entry are preserved, including the original outlet.
// No added road, contact, skirt, DSM or GSI geometry.
import {lakeBendLookup,bankMaterial} from './lake-bend-bank-7c35f9c345e8214b.mjs';
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),mix=(a,b,t)=>a+t*(b-a);
const sm=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const det=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
export function designUpperEntrance(net,at,lo=843,entranceChord=32) {
 const hi=992;
 const arm=net.byId.lake,p=net.positions,rows=[[],[]],verts=new Set(),edges=new Map(),center=arm.pt(938);
 for(let j=0;j<net.indices.length;j+=3){
  if(net.triangles[j/3].id!=='lake')continue;
  const a=net.indices[j];if(Math.hypot(p[3*a]-center[0],p[3*a+2]-center[2])>130)continue;
  for(let k=0;k<3;k++){const u=net.indices[j+k],v=net.indices[j+(k+1)%3],key=Math.min(u,v)+':'+Math.max(u,v);if(edges.has(key))edges.delete(key);else edges.set(key,[u,v])}
 }
 for(const [u,v] of edges.values()){verts.add(u);verts.add(v)}
 for(const i of verts){
  const P=p.slice(3*i,3*i+3);let best=81,s;
  for(let j=1;j<arm.d.length;j++){
   if(arm.d[j]<lo-25||arm.d[j-1]>hi+25)continue;
   const a=arm.p[j-1],b=arm.p[j],dx=b[0]-a[0],dz=b[2]-a[2],t=clamp(((P[0]-a[0])*dx+(P[2]-a[2])*dz)/(dx*dx+dz*dz),0,1);
   const d=(P[0]-a[0]-t*dx)**2+(P[2]-a[2]-t*dz)**2;
   if(d<best){best=d;s=mix(arm.d[j-1],arm.d[j],t)}
  }
  if(s===undefined||s<lo-3||s>hi+3)continue;
  const f=arm.frame(s),lat=(P[0]-f.p[0])*Math.cos(f.h)+(P[2]-f.p[2])*Math.sin(f.h);
  if(Math.abs(lat)<arm.half+.55)continue;
  rows[lat<0?0:1].push({P,i,s});
 }
 const xyz=[],rgb=[],idx=[],sections=[],context=[],uv=[];
 const add=(P,c,a)=>{const i=xyz.length/3;xyz.push(...P);rgb.push(...c);uv.push(P[0]/5,-P[2]/5);context.push(...a);return i};
 for(let k=0;k<2;k++){
  const sign=k?1:-1,R=rows[k].sort((a,b)=>a.s-b.s);let last;let sideRows=[];
  if(R.length<75||R.length>220)throw Error('Incompatible lake bend profile');
  for(const [i,r] of R.entries()){
   if(i&&!edges.has(Math.min(r.i,R[i-1].i)+':'+Math.max(r.i,R[i-1].i)))throw Error('Disconnected original lake road edge');
   const {P,s}=r,fade=sm((s-lo)/20)*sm((hi-s)/21);
   // Chord normal broadens the toe gently round the bend; exact edge never moves.
   // The inside edge at the lower hairpin has concave normals. Broaden only
   // this fan to prevent real intersections in its newly extended toe, then
   // return exactly to the original +/-8 m chart before the existing centre.
   const w=sm((s-842)/12)*sm((897-s)/14),chord=8+(entranceChord-8)*w;
   const a=arm.pt(s-chord),b=arm.pt(s+chord),dx=b[0]-a[0],dz=b[2]-a[2],il=sign/Math.hypot(dx,dz),nx=-dz*il,nz=dx*il;
   const nativeY=at(P[0],P[2]),H=mix(nativeY-.35,P[1]-.035,fade);
   const shoulder=.27+.25*sm(.5+.5*Math.sin(.095*s+sign*.7)),grade=.585+.052*Math.sin((s-880)*.037+sign)+.018*Math.sin(.18*s+sign*.9);
   const yAt=d=>{const t=Math.max(0,d-shoulder),round=t-.55*(1-Math.exp(-t/.55));
    // Small converging runoff channels, not a regular corrugation; zero at crest.
    const channel=sm((Math.sin(.53*s+.14*d+.9*Math.sin(.105*s))+.55*Math.sin(.22*s-.23*d)-.66)/.60);
    return H-.052*Math.min(d,shoulder)-grade*round-.105*channel*sm(t/2.3)};
   const pt=d=>[P[0]+nx*d,yAt(d),P[2]+nz*d];
   // Round the crest; key the toe below the native triangles. Extra knots
   // at every 0.9 m limit faceting over tall faces. Neither shoulder is symmetric.
   const gap=d=>{const q=pt(d);return q[1]-at(q[0],q[2])};
   let finish=shoulder+.08;
   for(;gap(finish)>-.42&&finish<38;finish+=.2){}
   if(finish>=38)throw Error('Lake fill has no buried toe');
   const ds=[0,shoulder*.5,shoulder,...Array.from({length:20},(_,j)=>shoulder+(finish-shoulder)*(j+1)/20)];
   const points=ds.map(pt),ids=points.map((q,j)=>{
    const d=ds[j],crest=1-sm((d-.25)/1.6),toe=sm((d/finish-.57)/.36);
    const veins=.5+.5*Math.sin(.16*q[0]+.10*q[2]+.82*Math.sin(.57*q[1]+.06*q[0])),runoff=sm((veins-.65)/.29)*sm(d/1.4)*(1-toe);
    const tint=.88+.07*Math.sin(.11*q[0]-.13*q[2])+.05*Math.sin(.39*q[1]+.16*q[0]);
    const middle=[.49-.035*runoff,.50-.072*runoff,.37-.054*runoff],top=[.53,.49,.408],foot=[.44,.54,.37];
    const lift=q[1]-at(q[0],q[2]),merge=1-sm((lift-.06)/1.25),native=.85+.055*Math.sin(q[0]*.15+q[2]*.11)+.045*Math.sin(q[0]*.037-q[2]*.093);
    return add(q,middle.map((v,n)=>mix(tint*mix(mix(v,foot[n],toe),top[n],crest),native*[.49,.61,.43][n],merge)),[s,d,lift])});
   if(last){
    for(let j=0;j+1<ids.length;j++){
     let tris=[[last.ids[j],ids[j],ids[j+1]],[last.ids[j],ids[j+1],last.ids[j+1]]];
     for(const q of tris){let d=det(...q.map(i=>xyz.slice(3*i,3*i+3)));if(Math.abs(d)<1e-10)throw Error('Degenerate lake fill');if(d<0)idx.push(...q);else idx.push(q[0],q[2],q[1]);}
    }
   }
   last={s,i:r.i,points,ids};sideRows.push(last);
  }
  sections.push(sideRows)
 }
 return {p:new Float32Array(xyz),c:new Float32Array(rgb),i:new Uint16Array(idx),uv:new Float32Array(uv),context:new Float32Array(context),sections};
}
export function installUpperEntrance(T,scene,net,ground,summerGround){
 const prior=ground.at,data=designUpperEntrance(net,prior),surface=lakeBendLookup(data,prior),g=new T.Geometry();
 g.setAttribute('position',new T.Attr(data.p,3));g.setAttribute('color',new T.Attr(data.c,3));g.setAttribute('lakeSlopeContext',new T.Attr(data.context,3));g.setAttribute('uv',new T.Attr(data.uv,2));g.setAttribute('uv1',new T.Attr(data.uv,2));g.setIndex(Array.from(data.i));g.computeVertexNormals();g.computeBoundingSphere();
 const m=bankMaterial(T,summerGround),mesh=new T.Mesh(g,m);mesh.name='Lake road / weathered fill above dry hollow (modelled)';mesh.receiveShadow=true;scene.add(mesh);
 const fitRoots=layout=>{let fitted=0;for(const p of layout){if(!surface.inside(p.x,p.z))continue;const dy=surface.at(p.x,p.z)-prior(p.x,p.z);if(dy>.00001){p.y+=dy;fitted++}}return fitted};
 return {fitRoots,commit:()=>{ground.at=surface.at}};
}
