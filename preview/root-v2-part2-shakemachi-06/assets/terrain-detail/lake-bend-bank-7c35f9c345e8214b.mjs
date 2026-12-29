// Period-informed in-game earthwork. The road edge and the old terrain triangles
// constrain it; neither slope, material, nor construction date is a field survey.
// Lake arm 880-992 m only. No changes to road, contact, skirt, DSM or GSI geometry.
const lo=880,hi=992,clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),mix=(a,b,t)=>a+t*(b-a);
const sm=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const det=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
export function designLakeBend(net,at) {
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
  if(R.length<55||R.length>160)throw Error('Incompatible lake bend profile');
  for(const [i,r] of R.entries()){
   if(i&&!edges.has(Math.min(r.i,R[i-1].i)+':'+Math.max(r.i,R[i-1].i)))throw Error('Disconnected original lake road edge');
   const {P,s}=r,fade=sm((s-lo)/20)*sm((hi-s)/21);
   // Chord normal broadens the toe gently round the bend; exact edge never moves.
   const a=arm.pt(s-8),b=arm.pt(s+8),dx=b[0]-a[0],dz=b[2]-a[2],il=sign/Math.hypot(dx,dz),nx=-dz*il,nz=dx*il;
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
export function lakeBendLookup(data,prior){
 const {p,i}=data,lookup=new Map(),step=4,xs=[],zs=[];
 for(let j=0;j<p.length;j+=3){xs.push(p[j]);zs.push(p[j+2])}
 const box=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],inside=(x,z)=>x>=box[0]&&x<=box[1]&&z>=box[2]&&z<=box[3];
 for(let j=0;j<i.length;j+=3){
  const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3,ax=p[a],az=p[a+2],dx=p[b]-ax,dz=p[b+2]-az,ex=p[c]-ax,ez=p[c+2]-az,D=dx*ez-dz*ex;
  if(Math.abs(D)<1e-12)continue;
  const f=[ax,az,dx,dz,ex,ez,1/D,p[a+1],p[b+1]-p[a+1],p[c+1]-p[a+1],.000065*Math.hypot(dx,dz)/Math.abs(D),.000065*Math.hypot(ex,ez)/Math.abs(D),.000065*Math.hypot(dx-ex,dz-ez)/Math.abs(D)];
  for(let x=Math.floor(Math.min(ax,p[b],p[c])/step);x<=Math.floor(Math.max(ax,p[b],p[c])/step);x++)for(let z=Math.floor(Math.min(az,p[b+2],p[c+2])/step);z<=Math.floor(Math.max(az,p[b+2],p[c+2])/step);z++){
   const k=x+','+z;if(!lookup.has(k))lookup.set(k,[]);lookup.get(k).push(f);
  }
 }
 function at(x,z){
  let y=prior(x,z);if(!inside(x,z))return y;
  for(const [ax,az,dx,dz,ex,ez,iv,h,dy,ey,tolC,tolB,tolA] of lookup.get(Math.floor(x/step)+','+Math.floor(z/step))||[]){
   const X=x-ax,Z=z-az,b=(X*ez-Z*ex)*iv,c=(dx*Z-dz*X)*iv;
   const a=1-b-c;if(a>=-tolA&&b>=-tolB&&c>=-tolC){const B=Math.max(0,b),C=Math.max(0,c),w=Math.max(0,a)+B+C;y=Math.max(y,h+(B*dy+C*ey)/w);}
  }
  return y;
 }
 return {at,inside,box};
}
// Compose with the current summer terrain shader so the buried toe matches its
// native scan, UV scale and grass response. The tread and rills stay mineral.
export function bankMaterial(T,summerGround){
 const m=summerGround(new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98,metalness:0}));
 const previous=m.onBeforeCompile,key=m.customProgramCacheKey();m.customProgramCacheKey=()=>key+'|lake-bend-soil-v1';
 m.onBeforeCompile=function(sh,renderer){
  previous.call(this,sh,renderer);
  sh.vertexShader='attribute vec3 lakeSlopeContext;varying vec3 bendGrade;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbendGrade=lakeSlopeContext;');
  sh.fragmentShader='varying vec3 bendGrade;\n'+sh.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\nvec3 cutSoil=diffuseColor.rgb;').replace('#include <alphamap_fragment>',`
   #include <alphamap_fragment>
   #ifdef USE_MAP
   float st=bendGrade.x, d=bendGrade.y, rise=bendGrade.z;
   // Exposed compacted shoulder, patchy drains and re-seeded slopes.
   // A low-frequency rotated sample is the same licensed regional soil scan.
   vec2 secondary=mat2(.66,.75,-.75,.66)*soilPoint.xz*.093;
   float fleck=dot(texture2D(map,secondary).rgb,vec3(.26,.62,.12));
   float grassPattern=.45*sin(.22*st+.18*d)+.25*sin(.13*st-.41*d)+.12*sin(.51*st+.2*d)+1.8*(fleck-.12);
   float channel=smoothstep(.59,1.22,sin(.53*st+.14*d+.9*sin(.105*st))+.55*sin(.22*st-.23*d));
   float vegetation=smoothstep(-.39,.35,grassPattern-.20*channel)*smoothstep(.37,2.1,d);
   float seam=1.-smoothstep(.08,1.38,rise);
   vec3 bare=cutSoil*(.89+.59*fleck)*(1.-.20*channel*smoothstep(.65,2.2,d));
   diffuseColor.rgb=mix(bare,diffuseColor.rgb,max(seam,.78*vegetation));
   #endif`);
 };
 return m;
}
export function installLakeBend(T,scene,net,ground,summerGround){
 const prior=ground.at,data=designLakeBend(net,prior),surface=lakeBendLookup(data,prior),g=new T.Geometry();
 g.setAttribute('position',new T.Attr(data.p,3));g.setAttribute('color',new T.Attr(data.c,3));g.setAttribute('lakeSlopeContext',new T.Attr(data.context,3));g.setAttribute('uv',new T.Attr(data.uv,2));g.setAttribute('uv1',new T.Attr(data.uv,2));g.setIndex(Array.from(data.i));g.computeVertexNormals();g.computeBoundingSphere();
 const m=bankMaterial(T,summerGround),mesh=new T.Mesh(g,m);mesh.name='Lake road / weathered fill above dry hollow (modelled)';mesh.receiveShadow=true;scene.add(mesh);
 const fitRoots=layout=>{let fitted=0;for(const p of layout){if(!surface.inside(p.x,p.z))continue;const dy=surface.at(p.x,p.z)-prior(p.x,p.z);if(dy>.00001){p.y+=dy;fitted++}}return fitted};
 return {fitRoots,commit:()=>{ground.at=surface.at}};
}
