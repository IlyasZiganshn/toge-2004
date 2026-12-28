// One non-drivable lake. Geometry derives from a separately licensed OSM ring.
// Axes here are physical game metres: X east, Y up, Z south.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function dist2(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
 return (x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2;
}
const key=(i,j)=>i+','+j;
const bins=(box,fn)=>{for(let i=Math.floor(box[0]/48);i<=Math.floor(box[1]/48);i++)for(let j=Math.floor(box[2]/48);j<=Math.floor(box[3]/48);j++)fn(key(i,j))};
const inTri=(p,a,b,c)=>{const A=det(a,b,p),B=det(b,c,p),C=det(c,a,p);return Math.min(A,B,C)>=-1e-8||Math.max(A,B,C)<=1e-8};
const overlaps=(a,b,c,d)=>{if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))return false;return det(a,b,c)*det(a,b,d)<=0&&det(c,d,a)*det(c,d,b)<=0};
const box=(p,pad=0)=>[Math.min(...p.map(a=>a[0]))-pad,Math.max(...p.map(a=>a[0]))+pad,Math.min(...p.map(a=>a[1]))-pad,Math.max(...p.map(a=>a[1]))+pad];
const out=(b,x,z,p=0)=>x<b[0]-p||x>b[1]+p||z<b[2]-p||z>b[3]+p;
const disjoint=(a,b,p=0)=>a[1]+p<b[0]||a[0]-p>b[1]||a[3]+p<b[2]||a[2]-p>b[3];
const stencil=8.6, band=76; // accounts for the complete diagonal of the <6 x 6 m terrain lattice
export function createLake(data,origin){
 if(data?.schema!==1||data.relation!==3563406||data.relationVersion!==3||data.cutoffUTC!=='2017-01-01T00:00:00Z'||
    ['lat','lon','elevationM','osmNode'].some(k=>origin?.[k]!==data.origin?.[k])||data.levelMSL!==1084||
    !Array.isArray(data.ring)||data.ring.length!==214||data.ring.some(p=>p.length!==2||!p.every(Number.isFinite)))throw Error('Lake source or projection mismatch');
 const level=data.levelMSL-origin.elevationM,p=data.ring.map(([x,n])=>[x,-n]),boundary=box(p),idx=data.triangles;
 if(!Array.isArray(idx)||idx.length!==3*(p.length-2)||idx.some(n=>!Number.isInteger(n)||n<0||n>=p.length))throw Error('Invalid lake triangulation');
 const lines=p.map((a,i)=>[a,p[(i+1)%p.length]]),rows=new Map(),nearLines=new Map(),roadBins=new Map(),tiles=[];
 let verified=false;const put=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v)};
 for(const edge of lines){const [a,b]=edge;for(let j=Math.floor(Math.min(a[1],b[1])/48);j<=Math.floor(Math.max(a[1],b[1])/48);j++)put(rows,j,edge);
   bins(box(edge,band+1),k=>put(nearLines,k,edge));}
 function inside(x,z){
  if(out(boundary,x,z))return false;let yes=false;
  for(const [a,b] of rows.get(Math.floor(z/48))||[])if((a[1]>z)!==(b[1]>z)&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))yes=!yes;
  return yes;
 }
 // Saturating signed distance is sufficient for the narrow modelled bank. A positive
 // distance is DRY. Large vegetation footprints fall back to all exact polygon edges.
 function signed(x,z){
  if(out(boundary,x,z,band+1))return band+1;let d=(band+1)**2;
  for(const [a,b] of nearLines.get(key(Math.floor(x/48),Math.floor(z/48)))||[])d=Math.min(d,dist2(x,z,a,b));
  return (inside(x,z)?-1:1)*Math.sqrt(d);
 }
 function blocked(x,z,r=0){
  if(!Number.isFinite(r)||r<0)throw Error('Invalid vegetation footprint');
  if(out(boundary,x,z,r+1.1))return false;
  if(r+1.1<band+1)return signed(x,z)<=r+1.1;
  return inside(x,z)||lines.some(([a,b])=>dist2(x,z,a,b)<=(r+1.1)**2);
 }
 function validate(net,grid){
  if(!grid||!Array.isArray(net?.triangles)||!net.triangles.length)throw Error('Lake must be validated against the road and DEM');
  if(['lat','lon','elevationM','osmNode'].some(k=>origin[k]!==grid.origin?.[k]))throw Error('Terrain and shoreline do not share an origin');
  const bounds=[grid.x0,grid.x0+(grid.cols-1)*grid.step,-grid.n0-(grid.rows-1)*grid.step,-grid.n0];
  if(boundary[0]-band<bounds[0]||boundary[1]+band>bounds[1]||boundary[2]-band<bounds[2]||boundary[3]+band>bounds[3])throw Error('Lake/shore lies beyond supported terrain extent');
  let A=0;const edgeCounts=new Map(),countEdge=(a,b)=>{const k=Math.min(a,b)+':'+Math.max(a,b);edgeCounts.set(k,(edgeCounts.get(k)||0)+1)};
  for(let k=0;k<idx.length;k+=3){const f=idx.slice(k,k+3),[a,b,c]=f.map(i=>p[i]),ar=-det(a,b,c)/2;
   if(ar<=0||!inside((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3))throw Error('Lake fill escaped shoreline');A+=ar;
   for(let j=0;j<3;j++)countEdge(f[j],f[(j+1)%3]);}
  for(let i=0;i<p.length;i++){const j=(i+1)%p.length,k=Math.min(i,j)+':'+Math.max(i,j);if(edgeCounts.get(k)!==1)throw Error('Missing mapped shoreline edge');edgeCounts.delete(k)}
  if([...edgeCounts.values()].some(n=>n!==2)||Math.abs(A-data.areaM2)>.002)throw Error('Open or overlapping lake fill');
  roadBins.clear();
  for(const t of net.triangles){
   const tri=[t.A,t.B,t.C].map(q=>[q[0],q[2]]),b=box(tri);if(disjoint(boundary,b,band+65))continue;
   if(tri.some(q=>inside(...q)))throw Error('Water overlaps drivable road');
   for(const [a,c] of lines){if(disjoint(box([a,c]),b))continue;
    if(inTri(a,...tri)||tri.some((q,i)=>overlaps(q,tri[(i+1)%3],a,c)))throw Error('Road/shoreline intersect');}
   bins(box(tri,65),k=>put(roadBins,k,tri));
  }
  verified=true;return {areaM2:A,stageRelativeM:level,shoreVertices:p.length,surfaceTriangles:idx.length/3};
 }
 const roadDistance=(x,z)=>{let d=65*65;for(const t of roadBins.get(key(Math.floor(x/48),Math.floor(z/48)))||[]){if(inTri([x,z],...t))return 0;for(let k=0;k<3;k++)d=Math.min(d,dist2(x,z,t[k],t[(k+1)%3]));}return Math.sqrt(d)};
 const stats={modified:0,roadProtected:0,maxCutM:0,maxFillM:0,shoreFacesReplaced:0,shoreFacesNew:0};
 const shoreY=level-.065;
 function height(x,z,h,d){
  if(d>=band)return h;
  const rd=roadDistance(x,z);if(rd<=stencil)return h;
  if(d<=0)return shoreY-.55*smooth(-d/16);
  // Distance-graded toe grows from the true OSM shore, not a broad, flat
  // artificial platform. Natural ground reappears as soon as it is below
  // the analytic envelope; elsewhere retain it progressively at 48–76 m.
  const target=Math.min(h,shoreY+.52*d+.34*d*d/(d+18));
  const avail=rd-stencil,nearRoad=avail/(avail+.68*d);
  const protect=nearRoad+(1-nearRoad)*smooth((rd-35)/30);
  return h+(target-h)*protect*(1-smooth((d-48)/28));
 }
 const statsY=(h,y)=>{if(Math.abs(y-h)>1e-10){stats.modified++;stats.maxCutM=Math.max(stats.maxCutM,h-y);stats.maxFillM=Math.max(stats.maxFillM,y-h);}};
 function conditionGround(g){
  if(!verified||!g?.pos||typeof g.at!=='function')throw Error('Unvalidated lake terrain');
  let xl=Infinity,xh=-Infinity,zl=Infinity,zh=-Infinity;
  const nv=g.pos.length/3,D=new Float32Array(nv).fill(band+1),raw=new Float64Array(nv);
  for(let i=0;i<nv;i++){
   const k=3*i,x=g.pos[k],h=g.pos[k+1],z=g.pos[k+2];raw[i]=h;xl=Math.min(xl,x);xh=Math.max(xh,x);zl=Math.min(zl,z);zh=Math.max(zh,z);
   if(out(boundary,x,z,band))continue;const d=signed(x,z);D[i]=d;if(d>=band)continue;
   const y=height(x,z,h,d);g.pos[k+1]=y;statsY(h,y);if(y===h&&roadDistance(x,z)<=stencil)stats.roadProtected++;
   if(g.col){const damp=1-smooth(Math.max(0,d-1)/9),grain=.96+.04*Math.sin(x*.39+z*.27);
    for(let j=0;j<3;j++)g.col[k+j]=g.col[k+j]*(1-damp)+[.38,.36,.29][j]*damp*grain;}
  }
  if(disjoint(boundary,[xl,xh,zl,zh],1))return g;
  // Constrain *actual rendered/collision-support triangles* to the shoreline
  // locally. Intersect each small source triangle with the supporting lines
  // of the shore segments that actually touch it. The resulting finite
  // convex cells lie wholly ashore or afloat, including at concave bends.
  // Crossings on grid edges are canonical interpolation anchors on both sides.
  const revised=[],lookup=new Map(),oldAt=g.at,point=i=>[g.pos[3*i],g.pos[3*i+2]],
   solve=(a,b,c,d)=>{const u=det(c,d,a),v=det(c,d,b),den=u-v;if(Math.abs(den)<1e-12)return null;
    const t=u/den;if(t< -1e-8||t>1.00000001)return null;const q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];return dist2(...q,c,d)<1e-12?t:null;};
  const side=(poly,a,b,sign)=>{const result=[];for(let j=0;j<poly.length;j++){const q=poly[j],r=poly[(j+1)%poly.length],v=det(a,b,q)*sign,w=det(a,b,r)*sign;
    if(v>=-1e-9)result.push(q);if((v>1e-9&&w< -1e-9)||(v< -1e-9&&w>1e-9)){const t=v/(v-w);result.push([q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t]);}}return result;};
  for(let k=0;k<g.idx.length;k+=3){
   const I=[g.idx[k],g.idx[k+1],g.idx[k+2]],d=I.map(i=>D[i]);if(Math.min(...d)>9||Math.max(...d)< -9){revised.push(...I);continue;}
   const P=I.map(point),b=box(P),xc=(b[0]+b[1])*.5,zc=(b[2]+b[3])*.5,candidates=nearLines.get(key(Math.floor(xc/48),Math.floor(zc/48)))||[];
   const segments=candidates.filter(([a,c])=>!disjoint(box([a,c]),b)&&(inTri(a,...P)||inTri(c,...P)||P.some((q,i)=>overlaps(q,P[(i+1)%3],a,c))));
   if(!segments.length){revised.push(...I);continue;}
   const den=det(...P),weights=q=>[det(q,P[1],P[2])/den,det(P[0],q,P[2])/den,det(P[0],P[1],q)/den];
   let polys=[P];for(const [a,c] of segments){const next=[];for(const poly of polys){const values=poly.map(q=>det(a,c,q));
    if(Math.min(...values)<-1e-9&&Math.max(...values)>1e-9)next.push(side(poly,a,c,1),side(poly,a,c,-1));else next.push(poly);}polys=next;}
   const anchors=P.map((a,i)=>{const c=P[(i+1)%3],out=[[0,g.pos[I[i]*3+1]],[1,g.pos[I[(i+1)%3]*3+1]]];for(const [u,v] of segments){const t=solve(a,c,u,v);if(t!==null&&t>1e-9&&t<1-1e-9)out.push([t,shoreY]);}return out.sort((u,v)=>u[0]-v[0]);});
   const seen=new Map(P.map((q,i)=>[q[0].toFixed(8)+':'+q[1].toFixed(8),I[i]]));
   function vertex(q){const id=q[0].toFixed(8)+':'+q[1].toFixed(8);if(seen.has(id))return seen.get(id);
    const w=weights(q),h=w.reduce((s,t,j)=>s+t*raw[I[j]],0);let y=null;
    if(segments.some(([a,c])=>dist2(...q,a,c)<1e-12))y=shoreY;
    else for(let i=0;i<3&&y===null;i++){const a=P[i],c=P[(i+1)%3];if(dist2(...q,a,c)>1e-12)continue;
     const t=clamp(((q[0]-a[0])*(c[0]-a[0])+(q[1]-a[1])*(c[1]-a[1]))/((c[0]-a[0])**2+(c[1]-a[1])**2),0,1),anc=anchors[i];
     const j=Math.max(1,anc.findIndex(v=>v[0]>=t-1e-9)),[ta,ya]=anc[j-1],[tb,yb]=anc[j];y=ya+(yb-ya)*clamp((t-ta)/Math.max(1e-12,tb-ta),0,1);}
    if(y===null)y=height(...q,h,signed(...q));const n=g.pos.length/3;g.pos.push(q[0],y,q[1]);g.uv?.push(q[0]/5,-q[1]/5);
    if(g.col)for(let j=0;j<3;j++)g.col.push(w.reduce((s,t,u)=>s+t*g.col[3*I[u]+j],0));
    seen.set(id,n);return n;}
   let pieces=0;for(const poly of polys){const V=poly.map(vertex);for(let j=1;j<poly.length-1;j++){
    const tri=[poly[0],poly[j],poly[j+1]],a=det(...tri);if(Math.abs(a)<1e-8)continue;
    if(a*den<=0)throw Error('Bad shoreline triangle winding');
    const ids=[V[0],V[j],V[j+1]],yy=ids.map(i=>g.pos[i*3+1]);
    revised.push(...ids);bins(box(tri),k=>put(lookup,k,{tri,yy,a}));pieces++;}}
   if(!pieces)throw Error('Empty shore subdivision');stats.shoreFacesReplaced++;stats.shoreFacesNew+=pieces;
  }
  g.idx=revised;g.at=(x,z)=>{for(const {tri,yy,a} of lookup.get(key(Math.floor(x/48),Math.floor(z/48)))||[]){
   const q=[x,z],u=det(q,tri[1],tri[2])/a,v=det(tri[0],q,tri[2])/a,w=1-u-v;
   if(Math.min(u,v,w)>=-1e-8)return yy[0]*u+yy[1]*v+yy[2]*w;}return oldAt(x,z);};
  tiles.push({g,b:[xl,xh,zl,zh]});return g;
 }
 const groundAt=(x,z)=>{const t=tiles.find(t=>!out(t.b,x,z,1e-7));if(!t)throw Error('Water outside assembled ground');return t.g.at(x,z)};
 function parts(){
  if(!verified||!tiles.length)throw Error('Build terrain before lake scene');
  const pos=p.flatMap(([x,z])=>[x,level,z]),banks=[],bi=[];let maxGap=0,minGap=Infinity;
  for(const [a,b] of lines){const steps=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.5)),start=banks.length/3;
   for(let i=0;i<=steps;i++){const u=i/steps,x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u,soil=groundAt(x,z),gap=level-soil;
    if(gap<.057||gap>.074)throw Error('Lake/ground seam exceeds modelled tolerance: '+gap.toFixed(3));
    minGap=Math.min(minGap,gap);maxGap=Math.max(maxGap,gap);banks.push(x,level,z,x,soil-.022,z);
    if(i){const k=start+2*i;bi.push(k-2,k,k+1,k-2,k+1,k-1)}
   }
  }
  return {surface:{pos,idx},shore:{pos:banks,idx:bi},minGap,maxGap};
 }
 function addToScene(T,scene){
  const b=parts(),wet=new T.Material({color:0x416a71,metalness:.16,roughness:.29}),bank=new T.Material({color:0x514d40,metalness:.02,roughness:.86,side:2});
  const time={value:0};
  wet.onBeforeCompile=s=>{
   s.uniforms.uHarunaWindTime=time;
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vHarunaXZ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHarunaXZ=position.xz;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vHarunaXZ;\nuniform float uHarunaWindTime;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec2 pLake=vHarunaXZ; float wTime=uHarunaWindTime;
     float fadeSmall=1.0-smoothstep(60.0,330.0,length(vViewPosition));
     float fadeBroad=1.0-smoothstep(160.0,1150.0,length(vViewPosition));
     float swell=cos(dot(pLake,vec2(.33,.21))+sin(pLake.y*.029)-wTime*.85);
     float capillary=cos(dot(pLake,vec2(1.51,-.72))+wTime*1.6+.5*swell);
     vec2 tilt=.045*fadeBroad*swell*vec2(.84,.55)+.022*fadeSmall*capillary*vec2(.90,-.43);
     normal=normalize(normal+mat3(viewMatrix)*vec3(tilt.x,0.0,tilt.y));`);
  };
  wet.customProgramCacheKey=()=> 'haruna-lake-metric-wind-v1';
  for(const [name,geo,mat] of [['榛名湖 · mapped open water / nominal stage',b.surface,wet],['榛名湖 · wetted shoreline contact',b.shore,bank]]){
   const g=new T.Geometry();g.setAttribute('position',new T.Attr(geo.pos,3));g.setIndex(geo.idx);g.computeVertexNormals();g.computeBoundingSphere();const o=new T.Mesh(g,mat);o.name=name;o.receiveShadow=true;
   if(mat===wet)o.onBeforeRender=()=>{time.value=(performance.now()*.001)%65536};scene.add(o);
  }
  return {surfaceTriangles:idx.length/3,shoreTriangles:b.shore.idx.length/3,minSeamM:b.minGap,maxSeamM:b.maxGap};
 }
 return {level,boundary,contains:inside,blocked,validate,conditionGround,addToScene,parts,signed,stats};
}
