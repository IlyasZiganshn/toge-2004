// Original normalized summer plant studies plus two exact project glTF sources.
import {rng} from './layout.mjs';
const TAU=2*Math.PI,A=(p,q,k=1)=>p.map((e,i)=>e+k*q[i]),mix=(p,q,t)=>p.map((e,i)=>e+(q[i]-e)*t),unit=p=>p.map(e=>e/(Math.hypot(...p)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],tint=(c,q)=>c.map(x=>x*q);
const wood=[.145,.088,.051],redbark=[.22,.12,.061],pine=[.077,.146,.075],broad=[.14,.235,.082],fir=[.066,.13,.083];
function shape(mat){return {mat,p:[],c:[],uv:[],idx:[]}}
function vert(o,p,c,uv=[0,0]){let n=o.p.length/3;o.p.push(...p);o.c.push(...c);o.uv.push(...uv);return n}
function tube(o,ps,rs,n,c){
 let off=o.p.length/3;
 for(let j=0;j<ps.length;j++){let t=unit(A(ps[Math.min(j+1,ps.length-1)],ps[Math.max(0,j-1)],-1)),u=unit(cross(t,Math.abs(t[1])>.85?[0,0,1]:[0,1,0])),v=cross(t,u);
 for(let k=0;k<n;k++){let a=TAU*k/n;vert(o,A(A(ps[j],u,rs[j]*Math.cos(a)),v,rs[j]*Math.sin(a)),tint(c,.83+.18*j/(ps.length-1)+.08*Math.cos(3*a)),[k/n,j*.5]);
 if(j){let k1=(k+1)%n,b=off+(j-1)*n;o.idx.push(b+k,b+k1,b+n+k1,b+k,b+n+k1,b+n+k)}}}
}
function mass(o,p,rx,ry,rz,c,ro,n=8){
 // Tapered, independently perturbed continuous crown lobes; never a viewing plane.
 const base=vert(o,A(p,[0,-ry,0]),tint(c,.63));let ring=[];
 for(let j=0;j<2;j++){let next=[];for(let k=0;k<n;k++){let a=TAU*k/n+ro+j*.16,w=(.87+.13*Math.sin(3*a+ro))*(j?.76:1);next.push(vert(o,[p[0]+rx*w*Math.cos(a),p[1]+ry*(j?.50:-.23)+ry*.16*Math.sin(2*a+ro),p[2]+rz*w*Math.sin(a)],tint(c,.72+j*.27+.12*Math.sin(2*a))))}
 for(let k=0;k<n;k++){let l=(k+1)%n;if(!j)o.idx.push(base,next[k],next[l]);else o.idx.push(ring[k],next[k],next[l],ring[k],next[l],ring[l])}ring=next}
 let top=vert(o,A(p,[0,ry,0]),tint(c,1.14));for(let k=0;k<n;k++)o.idx.push(ring[k],top,ring[(k+1)%n]);
}
function leaf(o,stem,a,len,w,amp,c,lobed){
 const d=[Math.cos(a),0,Math.sin(a)],s=[-d[2],0,d[0]],p=(t,k,y)=>A(A(A(stem,d,t*len),s,k*w),[0,y,0]);
 if(lobed){// Palmately lobed asymmetric blade, central rib lifted above the margin.
 const ring=[[0,0],[.17,-.56],[.32,-.33],[.44,-1.06],[.56,-.48],[.81,-.72],[.70,-.20],[1,0],[.67,.19],[.84,.72],[.51,.45],[.44,1],[.28,.37],[.16,.51]];
 const mid=vert(o,p(.47,0,amp+.004),tint(c,1.12)),base=o.p.length/3;
 for(const [t,k] of ring)vert(o,p(t,k,amp*Math.sin(Math.PI*t)-.007*Math.abs(k)-.008*t*t),tint(c,.90+.12*t));
 for(let i=0;i<ring.length;i++)o.idx.push(mid,base+(i+1)%ring.length,base+i);
 }else{
 let i=o.p.length/3;for(const [t,k,y] of [[0,0,0],[.44,-1,amp],[.49,0,amp+w*.28],[.47,1,amp],[1,0,amp*.38]])vert(o,p(t,k,y),tint(c,.78+.30*t));o.idx.push(i,i+2,i+1,i,i+3,i+2,i+1,i+2,i+4,i+2,i+3,i+4);
 }
}
function normalize(parts){let r=0,h=-Infinity;for(const a of parts)for(let k=0;k<a.p.length;k+=3){r=Math.max(r,Math.hypot(a.p[k],a.p[k+2]));h=Math.max(h,a.p[k+1])}if(!(r>0&&h>0))throw Error('empty specimen');
 for(const a of parts)for(let k=0;k<a.p.length;k+=3){a.p[k]/=r;a.p[k+1]/=h;a.p[k+2]/=r}return parts}
function broadPine(kind,variant,lod){
 const rnd=rng(9571+kind*777+variant*109),out=shape('opaque'),isMaple=kind===2,c=isMaple?broad:pine,b=isMaple?wood:redbark;
 const lean=(rnd()-.5)*(isMaple?.35:.50),bend=(rnd()-.5)*.19,axis=y=>[lean*y*y+.035*Math.sin(6*y+variant)*y,y,bend*y*y],root=axis(-.052);
 tube(out,[root,axis(.05),axis(.32),axis(.58),axis(.88)],[.053,.039,.027,.019,.006],lod===0?9:lod===1?6:4,b);
 const branches=isMaple?10:9;
 for(let j=0;j<branches;j++){
  const t=j/(branches-1),a=j*2.39996+rnd()*.55+variant,dx=Math.cos(a),dz=Math.sin(a),d=[dx,0,dz],side=[-dz,0,dx];
  const ht=(isMaple?.24:.29)+t*.52+.045*rnd(),reach=(.38+.18*Math.sin(Math.PI*t))*(1-.48*t)*(.8+.30*rnd()),start=axis(ht);
  const mid=A(A(start,d,reach*.55),[0,.05+.05*rnd(),0]),tip=A(A(A(start,d,reach),side,(rnd()-.5)*.17),[0,(isMaple?.19:.13)+.04*rnd(),0]);
  if(lod<2||j%2===0)tube(out,[start,mid,tip],[.021*(1-t*.54),.012,.003],lod===0?6:4,b);
  const q=.91+rnd()*.18;mass(out,tip,(isMaple?.21:.26)*(1-.22*t),isMaple?.116:.068,(isMaple?.20:.23)*(1-.11*t),tint(c,q),a,lod===0?9:lod===1?7:5);
  if(lod>0)continue;
  for(let k=0;k<3;k++){
   const start2=mix(mid,tip,.12+.68*rnd()),angle=a+(k-1)*.91+rnd()*.25,dir=[Math.cos(angle),0,Math.sin(angle)],end=A(A(start2,dir,.23+.085*rnd()),[0,.085*(isMaple?1:.58),0]);
   tube(out,[start2,end],[.0075,.0018],4,b);
   const count=isMaple?26:32;
   for(let i=0;i<count;i++){let f=(i+rnd())/count,theta=angle+(i%2?1:-1)*(.27+1.41*rnd());
    let pos=A(A(mix(start2,end,f),dir,(rnd()-.2)*.07),side,(rnd()-.5)*.09);
    leaf(out,pos,theta,isMaple?.060+.045*rnd():.065+.055*rnd(),isMaple?.023+.019*rnd():.004+.004*rnd(),.010+.020*rnd(),tint(c,.8+.5*rnd()),isMaple)}
  }
 }
 return normalize([out]);
}
function sugiLod(variant,lod){
 const rnd=rng(701+variant*712),o=shape('opaque'),lean=(variant-1)*.056,core=y=>[lean*y*y,y,.018*Math.sin(y*5+variant)*y];
 tube(o,[core(-.045),core(.04),core(.48),core(.91)],[.048,.034,.022,.004],lod===1?7:4,wood);
 const n=lod===1?7:4;
 for(let j=0;j<n;j++){let t=j/n,h=(variant===1?.27:.38)+t*(variant===1?.65:.54),r=.42*(1-.81*t),p=core(h);mass(o,p,r,.095+.038*(1-t),r*.94,tint(fir,.90+.22*t),rnd()*TAU,lod===1?8:6);
  if(lod===1)for(let k=0;k<4;k++){const a=k*TAU/4+2.2*j+.4*rnd();mass(o,A(p,[Math.cos(a),-.13,Math.sin(a)],r*.71),r*.55,.054+r*.12,r*.54,tint(fir,.84+.29*t),a,5)}
 }
 mass(o,core(.939),.087,.081,.091,tint(fir,1.13),rnd(),5);return normalize([o]);
}
function groundCover(variant,lod){
 const o=shape('opaque'),rnd=rng(3229+variant*121);for(let i=0,n=lod===0?38:15;i<n;i++){
 let a=i*2.399+.7*rnd(),root=[(rnd()-.5)*.10,-.018,(rnd()-.5)*.09],reach=.13+.28*rnd(),h=.23+.31*rnd(),wd=.006+.011*rnd(),c=tint([.17,.25,.073],.71+.56*rnd()),off=o.p.length/3;
 for(let j=0;j<=4;j++){let t=j/4,wide=wd*(.06+.94*Math.sin(Math.PI*(.15+.85*t))),bend=reach*t*t,p=[root[0]+Math.cos(a)*bend,root[1]+h*(t-.36*t**3),root[2]+Math.sin(a)*bend],s=[-Math.sin(a),0,Math.cos(a)];
  for(const k of [-1,0,1])vert(o,A(A(p,s,k*wide),[0,Math.abs(k)*(-wide*.32),0]),tint(c,.7+.3*t+.08*(1-Math.abs(k))));
  if(j){let b=off+(j-1)*3;for(let k=0;k<2;k++)o.idx.push(b+k,b+k+3,b+k+4,b+k,b+k+4,b+k+1)}
 }}return normalize([o])
}
export function decodeGlb(buffer){
 let d=new DataView(buffer),read=o=>d.getUint32(o,true);
 if(read(0)!==0x46546c67||read(4)!==2||read(8)!==buffer.byteLength||read(16)!==0x4e4f534a)throw Error('Invalid ecology GLB');
 let j=JSON.parse(new TextDecoder().decode(buffer.slice(20,20+read(12)))),off=28+read(12);
 if(read(off-4)!==0x004e4942)throw Error('Missing binary chunk');
 const get=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],n={VEC2:2,VEC3:3,VEC4:4,SCALAR:1}[a.type],ct=a.componentType;
  if(!n||![5126,5123,5125,5121].includes(ct)||a.sparse)throw Error('Unsupported accessor');
  const w=ct===5121?1:ct===5123?2:4,arr=[],s=v.byteStride||n*w;
  for(let k=0;k<a.count;k++)for(let c=0;c<n;c++){let p=off+(v.byteOffset||0)+(a.byteOffset||0)+k*s+c*w;let x=ct===5126?d.getFloat32(p,true):ct===5123?d.getUint16(p,true):ct===5125?d.getUint32(p,true):d.getUint8(p);arr.push(a.normalized?x/(2**(w*8)-1):x)}return arr};
 const obj={};for(const node of j.nodes){if(node.matrix||node.translation||node.scale||node.rotation)throw Error('Unexpected transformed botanical node');
 const q=j.meshes[node.mesh].primitives[0],p=get(q.attributes.POSITION),uv=get(q.attributes.TEXCOORD_0),n='NORMAL' in q.attributes?get(q.attributes.NORMAL):null,c='COLOR_0' in q.attributes?get(q.attributes.COLOR_0):null;
 for(let i=1;i<uv.length;i+=2)uv[i]=1-uv[i]; // Native TextureLoader flips Y; GLTFLoader normally disables that.
 obj[node.name]={p,uv,n,c,idx:get(q.indices),name:node.name};}return obj;
}
// The pine's three native Blender LOD geometries share common height and
// radius normalization and corresponding branch sockets. No normalized
// sphere or synthetic opaque crown remains in the actual pine path.
function authorPine(variant,lod,assets){
 const prefix=lod===0?['PineWood'+variant+'L0','PineNeedles'+variant+'L0']:['PineAll'+variant+'L'+lod],nodes=prefix.map(n=>assets?.pine?.[n]);if(nodes.some(n=>!n))throw Error('Missing authored Pinus grove LOD');
 return nodes.map((a,i)=>{const micro=lod===0&&i===1,mat=lod===0&&i===0?'bark':micro?'pineMicro':'pine',c=new Array(a.p.length).fill(1);if(micro&&a.n?.length!==a.p.length)throw Error('Missing authored Pinus terminal crown normals');return {p:a.p.slice(),uv:a.uv.slice(),idx:a.idx.slice(),c,mat,n:micro?a.n.slice():null}})
}
// Stand variants 3..5 are local. Old 0..2 elsewhere retain the prior art.
function approachSugi(variant,lod,assets){
 const v=variant-3,names=lod===0?['StandWood'+v+'L0','StandNeedles'+v+'L0']:['StandAll'+v+'L'+lod],nodes=names.map(n=>assets?.standModels?.[n]);
 if(nodes.some(n=>!n||n.n?.length!==n.p.length))throw Error('Missing authored approach Sugi LOD or volume normals');
 return nodes.map((a,i)=>({p:a.p.slice(),uv:a.uv.slice(),idx:a.idx.slice(),c:new Array(a.p.length).fill(1),mat:lod===0&&i===0?'bark':lod===0?'sugiStandNear':'sugiStand',n:a.n.slice()}))
}
// Local original Acer models. No old sphere lobes in the selected route sector.
function approachAcer(variant,lod,assets){
 const v=variant-3,names=lod===0?['AcerWood'+v+'L0','AcerLeaves'+v+'L0']:['AcerAll'+v+'L'+lod],nodes=names.map(n=>assets?.acerModels?.[n]);
 if(nodes.some(n=>!n||n.n?.length!==n.p.length))throw Error('Missing authored Acer LOD or wood/canopy normals');
 return nodes.map((a,i)=>({p:a.p.slice(),uv:a.uv.slice(),idx:a.idx.slice(),c:new Array(a.p.length).fill(1),mat:lod===0&&i===0?'acerBark':lod===0?'acerNear':'acerFar',n:a.n.slice()}));
}
// Mature canopy models are separate from local Acer and original Sugi near
// studies. Existing vegetation kind buckets keep exact physical semantics.
function matureTree(kind,variant,lod,assets){
 const v=variant-6,base=kind===0?'Conifer':'Broad',data=kind===0?assets.matureConifer:assets.matureBroad,names=lod===0?[base+'Wood'+v+'L0',base+'Leaves'+v+'L0']:[base+'All'+v+'L'+lod],nodes=names.map(n=>data?.[n]);
 if(nodes.some(n=>!n||n.n?.length!==n.p.length))throw Error('Missing authored mature tree geometry or volume normals');
 return nodes.map((a,i)=>({p:a.p.slice(),uv:a.uv.slice(),idx:a.idx.slice(),n:a.n.slice(),c:new Array(a.p.length).fill(1),mat:lod===0&&i===0?'bark':kind===0?(lod===0?'matureNeedleNear':'matureNeedle'):(lod===0?'matureBroadNear':'matureBroad')}));
}
export function form(kind,variant,lod,assets){
 if((kind===0||kind===2)&&variant>=6)return matureTree(kind,variant,lod,assets);
 if(kind===2&&variant>=3)return approachAcer(variant,lod,assets);
 if(kind===0&&variant>=3)return approachSugi(variant,lod,assets);
 if(kind<=2&&lod!==0&&kind===0)return sugiLod(variant,lod);
 if(kind===1)return authorPine(variant,lod,assets);
 if(kind===2)return broadPine(kind,variant,lod);
 if(kind===4)return groundCover(variant,lod);
 if(kind===3&&lod!==0)return groundCover(variant,1); // never used: fern is omitted beyond the mid bank band
 const arr=kind===0?[assets.cedar['Trunk'+variant],assets.cedar['Crown'+variant]]:[assets.fern[['FernA','FernB','FernC','FernD'][variant]]];
 if(arr.some(x=>!x))throw Error('Missing botanical source mesh');
 return normalize(arr.map((a,i)=>{let mat=kind===3?'fern':i?'sugi':'bark',rgb=mat==='bark'?[.56,.41,.28]:mat==='sugi'?[.82,.9,.76]:[.82,.89,.70],c=[];
 for(let j=0;j<a.p.length/3;j++)c.push(...tint(rgb,a.c?.[4*j]??1));return {p:[...a.p],c,uv:[...a.uv],idx:[...a.idx],mat}}));
}
