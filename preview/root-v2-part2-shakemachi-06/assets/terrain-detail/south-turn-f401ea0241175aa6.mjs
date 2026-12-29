// Modelled turning place at the end of the available southern Route33 game data.
// Original six arm geometry never altered. Only a real physical local loop;
// no teleport, reverse, fake kilometre count or 2004 survey claim.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=(x)=>{let v=clamp(x,0,1);return v*v*(3-2*v)},lerp=(a,b,u)=>a+(b-a)*u;
const D2=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),tau=Math.PI*2;
const CELL=6,key=(i,j)=>i+','+j;
const p2=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const dot=(ax,az,bx,bz)=>ax*bx+az*bz;
export function pathSpec(net,ground,cfg={length:14.4,turnRadius:12,theta:.8,ringRadius:11.7,planeGrade:.09,offset:0}){
 const a=net.byId.inbound;if(!a||Math.abs(a.length-1150.1554510480487)>.002)throw Error('Unexpected south terminal');
 const f=a.frame(a.length),P=f.p;
 if(D2(P,[-429.983,-81.972,1022.531])>.002)throw Error('South terminal changed');
 // 2017 OSM Way 214311148 v4, node 922231002 then 2082340965 and 922230991.
 // Point list source separately attributed; heights are author graded.
 const src=[[P[0],0,P[2]],[-434.29489039835863,0,1036.1915841554046],[-444.2365374589285,0,1050.2400596580108]];
 const seg0=D2(src[0],src[1]),seg1=D2(src[1],src[2]),rawLen=seg0+seg1;
 const prefix=clamp(cfg.length,seg0,rawLen-1),Q=p2(src[1],src[2],(prefix-seg0)/seg1),hx=(src[2][0]-src[1][0])/seg1,hz=(src[2][2]-src[1][2])/seg1,turn=cfg.theta,R=cfg.turnRadius,L=prefix+R*turn;
 const sampleXY=s=>{
  if(s<=seg0){const t=clamp(s/seg0,0,1),u=1-t,start=[Math.sin(f.h),-Math.cos(f.h)],end=[hx,hz],h0=2*t*t*t-3*t*t+1,h1=t*t*t-2*t*t+t,h2=-2*t*t*t+3*t*t,h3=t*t*t-t*t;return [h0*P[0]+h1*seg0*start[0]+h2*src[1][0]+h3*seg0*end[0],h0*P[2]+h1*seg0*start[1]+h2*src[1][2]+h3*seg0*end[1]]}
  if(s<=prefix){let t=(s-seg0)/seg1;return [lerp(src[1][0],src[2][0],t),lerp(src[1][2],src[2][2],t)]}
  let u=clamp((s-prefix)/R,0,turn);return [Q[0]+hx*R*Math.sin(u)-hz*R*(1-Math.cos(u)),Q[2]+hz*R*Math.sin(u)+hx*R*(1-Math.cos(u))];
 };
 const frame=s=>{const p=sampleXY(s),u=sampleXY(clamp(s-.05,0,L)),v=sampleXY(clamp(s+.05,0,L)),m=Math.hypot(v[0]-u[0],v[1]-u[1]);if(s<1e-6)return {p,fx:Math.sin(f.h),fz:-Math.cos(f.h),rx:Math.cos(f.h),rz:Math.sin(f.h)};let fx=(v[0]-u[0])/m,fz=(v[1]-u[1])/m;return {p,fx,fz,rx:-fz,rz:fx}};
 const mouth=frame(L),Rout=cfg.ringRadius,W=a.half+.85,cut=Math.sqrt(Rout*Rout-W*W),C=[mouth.p[0]+mouth.fx*cut,mouth.p[1]+mouth.fz*cut];
 const gx=(ground.at(C[0]+4,C[1])-ground.at(C[0]-4,C[1]))/8,gz=(ground.at(C[0],C[1]+4)-ground.at(C[0],C[1]-4))/8,g=Math.hypot(gx,gz),k=Math.min(1,cfg.planeGrade/(g||1));const G=[gx*k,gz*k];
 // Turnaround surface a single bounded plane; tie it to native approach
 // grade without pretending that the underlying slope was a paved terrace.
 let cy=ground.at(...C)+(cfg.offset||0);const rawM=cy-dot(mouth.fx,mouth.fz,G[0],G[1])*cut;let my=clamp(rawM,P[1]-L*.085,P[1]+L*.115);cy+=my-rawM;
 const mGrade=dot(mouth.fx,mouth.fz,G[0],G[1]);const y=(s,l=0)=>{let t=clamp(s/L,0,1),t2=t*t,t3=t2*t;const c=(2*t3-3*t2+1)*P[1]+(t3-2*t2+t)*L*f.grade+(-2*t3+3*t2)*my+(t3-t2)*L*mGrade;let b=smooth((s-L+12)/12);return c+lerp(-.014*Math.abs(l),l*dot(frame(s).rx,frame(s).rz,G[0],G[1]),b)};
 const trans=(s,l)=>{if(s<1e-8)return net.sample(a,a.length,l);let F=frame(s);return [F.p[0]+F.rx*l,y(s,l),F.p[1]+F.rz*l]};
 const ring=(u,r)=>[C[0]+mouth.rx*Math.sin(u)*r+mouth.fx*Math.cos(u)*r,cy+dot(mouth.rx*Math.sin(u)*r+mouth.fx*Math.cos(u)*r,mouth.rz*Math.sin(u)*r+mouth.fz*Math.cos(u)*r,G[0],G[1]),C[1]+mouth.rz*Math.sin(u)*r+mouth.fz*Math.cos(u)*r];
 return {a,P,f,frame,L,prefix,src,mouth,Rout,W,cut,C,G,cy,my,trans,y,ring};
}
function geometry(spec){
 const {L,a,W,Rout,cut,C,ring,trans,mouth}=spec;const positions=[],uv=[],colors=[],roadStation=[],indices=[],slots=[],triangles=[],bins=new Map(),segments=[];const vertex=(p,c=[.62,.62,.60],chart=[0,0,3.2,0])=>{let i=positions.length/3;positions.push(...p);uv.push(p[0]/4,p[2]/4);colors.push(...c);roadStation.push(...chart);return i},xyz=i=>positions.slice(3*i,3*i+3);
 const face=(a,b,c,slot=0)=>{let A=xyz(a),B=xyz(b),C=xyz(c),det=(B[0]-A[0])*(C[2]-A[2])-(C[0]-A[0])*(B[2]-A[2]);if(Math.abs(det)<1e-8)throw Error('Degenerate south face');if(det>0){[b,c]=[c,b];[B,C]=[C,B];det=-det}indices.push(a,b,c);slots.push(slot);let t={A,B,C,det,id:'south-turn',slot};triangles.push(t);for(let i=Math.floor(Math.min(A[0],B[0],C[0])/CELL);i<=Math.floor(Math.max(A[0],B[0],C[0])/CELL);i++)for(let j=Math.floor(Math.min(A[2],B[2],C[2])/CELL);j<=Math.floor(Math.max(A[2],B[2],C[2])/CELL);j++){let k=key(i,j),list=bins.get(k)||[];list.push(t);bins.set(k,list)}};
 const LL=[-W,-a.half,0,a.half,W],n=Math.ceil(L/.85);let last;
 for(let i=0;i<=n;i++){let s=i/n*L,row=LL.map((u,k)=>vertex(trans(s,u),k===0||k===4?[.53,.46,.34]:[.62,.62,.60],[a.length+s+71,u,a.half,1-smooth((s-L+12)/12)]));if(last)for(let j=0;j<4;j++){face(last[j],row[j],row[j+1],j===0||j===3?1:0);face(last[j],row[j+1],last[j+1],j===0||j===3?1:0)}if(i===0)segments.push(...row.slice(0,1));last=row;}
 // All 5 lead-end vertices are reused on the chord.  A circular pavement
 // ring is clipped at this exact chord; unlike overlapping discs it has
 // no coplanar duplicates, and a non-drivable central soil island.
 const insert=LL.map(l=>Math.atan2(l,-cut));const starts=[];const start=-Math.PI;for(let i=0;i<108;i++)starts.push(start+i*tau/108);for(const u of insert)starts.push(u===Math.PI?-Math.PI:u);
 starts.sort((a,b)=>a-b);const angles=starts.filter((u,i)=>i===0||Math.abs(u-starts[i-1])>1e-7);
 // In the mouth sector use only its 5 exact ring chord rays, skipping
 // intermediate angles which would T-junction the existing strip.
 const edge=Math.atan2(W,cut);const A=angles.filter(u=>Math.abs(u)<Math.PI-edge-1e-7||insert.some(v=>Math.abs(v-u)<1e-7||Math.abs(Math.abs(v-u)-tau)<1e-7));
 const rows=[];const Rin=4.0;for(const u of A){const toward=Math.cos(u)<0?cut/(-Math.cos(u)):Infinity,rout=Math.min(Rout,toward),outerP=ring(u,rout);let idx=-1;for(let j=0;j<last.length;j++)if(D2(xyz(last[j]),outerP)<1e-4){idx=last[j];if(Math.abs(xyz(idx)[1]-outerP[1])>2e-5)throw Error('Ring chord elevation seam')}
  const inside=vertex(ring(u,Rin),[.54,.47,.37]),insideRoad=vertex(ring(u,Rin+.6)),outer=idx<0?vertex(outerP,[.62,.62,.60]):idx;rows.push([inside,insideRoad,outer]);}
 for(let i=0;i<rows.length;i++){const a=rows[i],b=rows[(i+1)%rows.length];for(let k=0;k<2;k++){face(a[k],b[k],b[k+1],k===0?1:0);face(a[k],b[k+1],a[k+1],k===0?1:0)}}
 const hit=(x,z)=>{let best=null;for(const t of bins.get(key(Math.floor(x/CELL),Math.floor(z/CELL)))||[]){const {A,B,C,det}=t,v=((x-A[0])*(C[2]-A[2])-(z-A[2])*(C[0]-A[0]))/det,w=((B[0]-A[0])*(z-A[2])-(B[2]-A[2])*(x-A[0]))/det,u=1-v-w;if(Math.min(u,v,w)<-1e-7)continue;let y=u*A[1]+v*B[1]+w*C[1];if(!best||y>best.y)best={y,arm:'south-turn',surface:t.slot?'gravel':'asphalt',normalX:((B[1]-A[1])*(C[2]-A[2])-(C[1]-A[1])*(B[2]-A[2]))/det,normalZ:((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))/det}}return best};
 const edges=new Map();for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){let a=indices[i+j],b=indices[i+(j+1)%3],k=Math.min(a,b)+':'+Math.max(a,b);if(edges.has(k))edges.delete(k);else edges.set(k,[a,b])}const boundary=[...edges.values()].map(([a,b])=>[xyz(a),xyz(b)]);
 // Nearest actual contact boundary for a precise road/trunk/cut-fill mask.
 const near=(x,z)=>{let best=Infinity,q=null,h=0;for(const [a,b] of boundary){let dx=b[0]-a[0],dz=b[2]-a[2],u=clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1),0,1),d=(x-a[0]-u*dx)**2+(z-a[2]-u*dz)**2;if(d<best){best=d;q=[a[0]+u*dx,a[1]+u*(b[1]-a[1]),a[2]+u*dz];}}return {distance:Math.sqrt(best),point:q}};
 const min=[Infinity,Infinity],max=[-Infinity,-Infinity];for(let i=0;i<positions.length;i+=3){min[0]=Math.min(min[0],positions[i]);min[1]=Math.min(min[1],positions[i+2]);max[0]=Math.max(max[0],positions[i]);max[1]=Math.max(max[1],positions[i+2])}
 return {positions,uv,colors,roadStation,indices,slots,triangles,hit,near,boundary,box:[...min,...max],Rin,rows};
}
export function planSouthTurn(net,ground,cfg){
 // Fixed, compact authored turnaround beyond the old mapped terminal.  The
 // radius and local slope constraints were chosen against native DSM terrain.
 const spec=pathSpec(net,ground,cfg),g=geometry(spec);const {P,f,L,C}=spec,bb=g.box;
 const pre=(x,z)=>dot(x-P[0],z-P[2],Math.sin(f.h),-Math.cos(f.h));const within=(x,z,m=0)=>x>=bb[0]-m&&x<=bb[2]+m&&z>=bb[1]-m&&z<=bb[3]+m;
 const grade=(x,z,old)=>{if(!within(x,z,9)||pre(x,z)< -1e-6)return old;const n=g.hit(x,z),b=n?null:g.near(x,z),d=b?b.distance:0;if(d>=8)return old;const roadY=n?n.y:b.point[1];let w=1-smooth(d/8),mouth=smooth(pre(x,z)/2);if(n)return lerp(Math.min(old,roadY-.38),roadY-.38,mouth);return lerp(old,roadY-.38,w*mouth)};
 const clearPlant=p=>{if(!within(p.x,p.z,2)||pre(p.x,p.z)<-0.01)return false;const r=p.kind<3?clamp(p.r*.14,.18,.55):Math.min(.75,p.r||0),q=g.hit(p.x,p.z);return !!q||g.near(p.x,p.z).distance<r+.14+.95*clamp(pre(p.x,p.z)/.6,0,1)};
 const baseAt=ground.at;const groundAt=(x,z)=>grade(x,z,baseAt(x,z));
 let cut=0,fill=0,slope=0,overlap=0;for(let i=0;i<g.positions.length;i+=3){let [x,y,z]=g.positions.slice(i,i+3),t=ground.at(x,z)-y;cut=Math.max(cut,t);fill=Math.max(fill,-t);if(pre(x,z)>.04&&net.hit(x,z))overlap++}
 for(let s=.5;s<L-.5;s+=.5)slope=Math.max(slope,Math.abs(spec.y(s+.5)-spec.y(s-.5)));
 if(overlap>0||cut>4.2||fill>4.2||slope>Math.abs(f.grade)+.004)throw Error('South turnaround not suitable '+JSON.stringify({cut,fill,slope,overlap}));
 return {spec,g,grade,clearPlant,groundAt,state:{arm:'south-turn',mappedStemM:spec.prefix,modelledLeadM:spec.L-spec.prefix,loopInnerRadiusM:g.Rin,loopOuterRadiusM:spec.Rout,maxRoadCutM:cut,maxRoadFillM:fill,maxLeadGrade:slope,maxLoopGrade:Math.hypot(...spec.G),triangles:g.triangles.length,geometryBox:bb,oldTerminal:[...P],loopCenter:[...C]}};
}
function geom(T,pos,idx,uv,col,chart){const g=new T.Geometry();g.setAttribute('position',new T.Attr(pos,3));if(uv){g.setAttribute('uv',new T.Attr(uv,2));g.setAttribute('uv1',new T.Attr(uv,2))}if(col)g.setAttribute('color',new T.Attr(col,3));if(chart)g.setAttribute('roadStation',new T.Attr(chart,4));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g}
// The old DSM is still required for every original route and pinned validation.
// Replace ONLY affected source terrain faces, after all those validations.
// Subdivision gives <=~.8m cells on the original 6m source triangle.
export function cutSouthTerrain(T,scene,plan){
 const edits=[],bb=plan.g.box;let oldFaces=0,newFaces=0,maxCut=0,maxFill=0;
 const candidates=[];const scan=n=>{for(let p=n;p;p=p.parent)if(p.visible===false)return;if(n.isMesh&&n.name?.startsWith('Shakemachi survey DSM / road-adjusted cut and fill'))candidates.push(n)};if(scene.traverse)scene.traverse(scan);else for(const n of scene.children)scan(n);
 for(const node of candidates){const g=node.geometry,P=g?.attributes?.position?.array,I=g?.index?.array,U=g?.attributes?.uv?.array,V=g?.attributes?.color?.array;if(!P||!I||!U||!V)continue;
  // no material/shader edits: same native material object on exact replacement.
  const remain=[],pos=[],uv=[],col=[],ix=[];
  for(let i=0;i<I.length;i+=3){const ids=[I[i],I[i+1],I[i+2]],A=ids.map(k=>[P[k*3],P[k*3+1],P[k*3+2]]);if(Math.max(...A.map(v=>v[0]))<bb[0]-8||Math.min(...A.map(v=>v[0]))>bb[2]+8||Math.max(...A.map(v=>v[2]))<bb[1]-8||Math.min(...A.map(v=>v[2]))>bb[3]+8){remain.push(...ids);continue;}
   const L=8,loc=new Map(),lp=[],lu=[],lc=[],li=[];let change=false;
   const get=(i,j)=>{const k=i+','+j;if(loc.has(k))return loc.get(k);const t=[1-(i+j)/L,i/L,j/L],blend=(a,n,c)=>ids.reduce((s,x,q)=>s+t[q]*a[x*n+c],0),x=blend(P,3,0),y=blend(P,3,1),z=blend(P,3,2),yy=plan.grade(x,z,y);if(Math.abs(yy-y)>.00002){change=true;maxCut=Math.max(maxCut,y-yy);maxFill=Math.max(maxFill,yy-y)}let id=lp.length/3;lp.push(x,yy,z);lu.push(blend(U,2,0),blend(U,2,1));lc.push(blend(V,3,0),blend(V,3,1),blend(V,3,2));loc.set(k,id);return id};
   for(let i=0;i<L;i++)for(let j=0;j<L-i;j++){li.push(get(i,j),get(i+1,j),get(i,j+1));if(i+j<L-1)li.push(get(i+1,j),get(i+1,j+1),get(i,j+1))}
   if(!change){remain.push(...ids);continue}
   oldFaces++;newFaces+=li.length/3;let off=pos.length/3;pos.push(...lp);uv.push(...lu);col.push(...lc);ix.push(...li.map(v=>v+off));
  }
  if(ix.length)edits.push({node,remain,pos,uv,col,ix});
 }
 if(!oldFaces)throw Error('Missing southern native terrain faces for safe road cut');
 // No original positions, UVs, colours or road faces changed by this surgery.
 // If visible render sectors were installed, only their visible index
 // buffers change; the hidden immutable source remains byte-identical.
 // Commit after all replacements computed successfully; old faces outside
 // the local footprint keep their original exact bytes and shared vertices.
 for(const e of edits){e.node.geometry.setIndex(e.remain);const o=new T.Mesh(geom(T,e.pos,e.ix,e.uv,e.col),e.node.material);o.name='South Route33 / modelled cut and fill to preserve through-turn surface';o.receiveShadow=true;scene.add(o)}
 return {sourceFacesReplaced:oldFaces,localFaces:newFaces,sourceMeshes:edits.length,maxTerrainCutM:maxCut,maxTerrainFillM:maxFill,surfaceAt:renderedSouthSurface(scene,plan)};
}
// Local support matches the *drawn* triangulated terrain, not the analytic
// grading curve or hidden source. Check the unchanged corridor overlay too.
// Conservative sector spheres avoid indexing distant terrain.
function renderedSouthSurface(scene,plan){
 const bb=plan.g.box,cell=2,bins=new Map(),margin=3;
 const visit=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return;
  if(!o.isMesh||!o.name?.startsWith('Shakemachi survey DSM / road-adjusted cut and fill')&&!o.name?.startsWith('South Route33 / modelled cut and fill')&&!o.name?.startsWith('Shakemachi Route 33 / modelled metric earth shoulders')&&o.name!=='existing route earthwork')return;
  const geo=o.geometry,P=geo?.attributes?.position?.array,I=geo?.index?.array;if(!P||!I)return;
  const sphere=geo.boundingSphere;if(sphere){const {x,z}=sphere.center,r=sphere.radius;if(x+r<bb[0]-margin||x-r>bb[2]+margin||z+r<bb[1]-margin||z-r>bb[3]+margin)return}
  for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,X=P[a],Z=P[a+2],dx=P[b]-X,dz=P[b+2]-Z,ex=P[c]-X,ez=P[c+2]-Z,D=dx*ez-dz*ex;if(Math.abs(D)<1e-9)continue;
   const x0=Math.min(X,P[b],P[c]),x1=Math.max(X,P[b],P[c]),z0=Math.min(Z,P[b+2],P[c+2]),z1=Math.max(Z,P[b+2],P[c+2]);if(x1<bb[0]-margin||x0>bb[2]+margin||z1<bb[1]-margin||z0>bb[3]+margin)continue;
   const t=[X,Z,dx,dz,ex,ez,1/D,P[a+1],P[b+1]-P[a+1],P[c+1]-P[a+1]];
   for(let x=Math.floor((x0-1e-5)/cell);x<=Math.floor((x1+1e-5)/cell);x++)for(let z=Math.floor((z0-1e-5)/cell);z<=Math.floor((z1+1e-5)/cell);z++){let k=key(x,z),v=bins.get(k)||[];v.push(t);bins.set(k,v)}
  }};
 if(scene.traverse)scene.traverse(visit);else for(const o of scene.children)visit(o);
 return (x,z)=>{let y=-Infinity;for(const [X,Z,dx,dz,ex,ez,inv,Y,dy,ey] of bins.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]){const u=x-X,v=z-Z,b=(u*ez-v*ex)*inv,c=(dx*v-dz*u)*inv;if(Math.min(b,c,1-b-c)>=-1e-6)y=Math.max(y,Y+b*dy+c*ey)}if(!Number.isFinite(y))throw Error('South support has no visible terrain');return y};
}
export function composeSouthNet(net,plan){const g=plan.g,off=net.positions.length/3,append=(a,b)=>Array.from(a).concat(b);return {...net,positions:append(net.positions,g.positions),indices:append(net.indices,g.indices.map(i=>i+off)),uv:append(net.uv,g.uv),colors:append(net.colors,g.colors),slots:append(net.slots,g.slots),triangles:append(net.triangles,g.triangles),hit:(x,z)=>net.hit(x,z)||g.hit(x,z)};}
// Continuous graded shoulder apron with a hidden support curtain.  The
// terrain is ~38cm below the road datum to prevent intersection; both are
// joined at the entire outer/inner boundary (except exact original weld).
export function southSupport(plan,surfaceAt=plan.groundAt){
 const {spec,g}=plan,pre=(x,z)=>dot(x-spec.P[0],z-spec.P[2],Math.sin(spec.f.h),-Math.cos(spec.f.h)),norms=new Map(),K=p=>p.map(v=>v.toFixed(6)).join(',');
 for(const [a,b] of g.boundary){if(Math.abs(pre(a[0],a[2]))<.0001&&Math.abs(pre(b[0],b[2]))<.0001)continue;const dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz);if(L<1e-8)continue;const nx=-dz/L,nz=dx/L;for(const q of [a,b]){const k=K(q),o=norms.get(k)||{x:0,z:0,n:0};o.x+=nx;o.z+=nz;o.n++;norms.set(k,o)}}
 const P=[],U=[],C=[],I=[],aprons=[],curtains=[];const vertex=(p,c)=>{let n=P.length/3;P.push(...p);U.push(p[0]/4,p[2]/4);C.push(...c);return n};const quad=(a,b,c,d,colour)=>{let n=vertex(a,colour);vertex(b,colour);vertex(c,colour);vertex(d,colour);for(const q of [[a,b,c,n,n+1,n+2],[a,c,d,n,n+2,n+3]]){const A=q[0],B=q[1],C=q[2],u=B.map((x,i)=>x-A[i]),v=C.map((x,i)=>x-A[i]),cross=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);if(cross>1e-9)I.push(...q.slice(3))}};
 const edge=p=>{const v=norms.get(K(p)),L=Math.hypot(v?.x||0,v?.z||0)||1,dist=1.15*clamp(pre(p[0],p[2])/.6,0,1),x=p[0]+dist*(v?.x||0)/L,z=p[2]+dist*(v?.z||0)/L;return [x,Math.min(surfaceAt(x,z)-.24,p[1]-.05),z]};let welded=0,skip=0;
 for(const [a,b] of g.boundary){if(Math.abs(pre(a[0],a[2]))<.0001&&Math.abs(pre(b[0],b[2]))<.0001){skip++;continue}const aa=edge(a),bb=edge(b),ad=[a[0],Math.min(surfaceAt(a[0],a[2])-.34,a[1]-.90),a[2]],bd=[b[0],Math.min(surfaceAt(b[0],b[2])-.34,b[1]-.90),b[2]];quad(a,b,bb,aa,[.53,.46,.34]);quad(a,b,bd,ad,[.51,.45,.36]);aprons.push([a,b,bb,aa]);curtains.push([a,b,bd,ad]);welded++;}
 return {positions:P,uv:U,colors:C,indices:I,aprons,curtains,welded,skip};
}
export function attachSouthTurn(T,scene,net,ground,plan){
 if(!plan)return {net,state:{active:false,reason:'no planned south turnout'}};
 const g=plan.g,src=scene.children.find(o=>o.name==='Shakemachi 33/126/28 — connected road contact triangles');if(!src||!Array.isArray(src.material))throw Error('Missing native physical road material');
 const {surfaceAt,...terrain}=cutSouthTerrain(T,scene,plan),idx=[[],[]];for(let i=0;i<g.slots.length;i++)idx[g.slots[i]].push(...g.indices.slice(3*i,3*i+3));const gm=geom(T,g.positions,idx[0].concat(idx[1]),g.uv,g.colors,g.roadStation);gm.addGroup(0,idx[0].length,0);gm.addGroup(idx[0].length,idx[1].length,1);let road=new T.Mesh(gm,src.material);road.name='Route33 southern continuation / modelled turning ring';road.receiveShadow=true;scene.add(road);
 const support=southSupport(plan,surfaceAt),sm=new T.Mesh(geom(T,support.positions,support.indices,support.uv,support.colors),src.material[1]);sm.name='South Route33 / welded gravel batter and buried shoulder support';sm.receiveShadow=true;scene.add(sm);
 // Small raised stone lip identifies the non-driveable central earth island.
 // It is within the inner soil, not a hidden collision object on the lane.
 const rimP=[],rimU=[],rimC=[],rimI=[],N=80;for(let i=0;i<N;i++){let a=i/N*tau;for(const [r,h] of [[g.Rin-.12,.08],[g.Rin+.02,.08],[g.Rin+.02,-.025]]){let q=plan.spec.ring(a,r);rimP.push(q[0],q[1]+h,q[2]);rimU.push(q[0]/4,q[2]/4);rimC.push(.59,.58,.55)}}for(let i=0;i<N;i++){let j=(i+1)%N;for(let k=0;k<2;k++)rimI.push(3*i+k,3*j+k,3*j+k+1,3*i+k,3*j+k+1,3*i+k+1)}const curb=new T.Mesh(geom(T,rimP,rimI,rimU,rimC),new T.Material({color:0x99988c,roughness:.92,side:2}));curb.name='Visible low inner stone lip';curb.receiveShadow=true;scene.add(curb);
 // Original lane material preserved; modest modeled edge lines continue into
 // the turning surface. No official sign or period exact paint claim.
 const marks=scene.children.find(o=>o.name==='Modelled lane markings / widths estimated');if(marks){const mp=[],mc=[],mi=[];for(let s=0;s<plan.spec.L-.7;s+=.8){let t=Math.min(plan.spec.L-.7,s+.8);for(const u of [-plan.spec.a.half+.2,plan.spec.a.half-.2]){const a=plan.spec.trans(s,u-.055),b=plan.spec.trans(s,u+.055),c=plan.spec.trans(t,u+.055),d=plan.spec.trans(t,u-.055);for(let q of [a,d,c,a,c,b]){mi.push(mi.length);mp.push(q[0],q[1]+.014,q[2]);mc.push(.84,.82,.72)}}}const m=new T.Mesh(geom(T,mp,mi,null,mc),marks.material);m.name='Modeled south approach edge paint';m.receiveShadow=true;scene.add(m)}
 // Let subsequent local QA query the new graded terrain but keep original
 // height behavior outside the engineered footprint exactly (no NaN fallback).
 const old=ground.at;ground.at=(x,z)=>plan.grade(x,z,old(x,z));
 return {net:composeSouthNet(net,plan),state:{active:true,...plan.state,terrain,support:{boundaryEdges:support.welded,oldSeamEdgesSkipped:support.skip,triangles:support.indices.length/3}}};
}
