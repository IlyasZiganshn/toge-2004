// Static World06 earthwork mesh. Offline generator corridor-batters.mjs;
// only this small parser runs in the game. No change to the road/physics.
const H=1.25,EPS=.000035,key=(x,z)=>x+','+z;
function register(map,k,i){let v=map.get(k);if(!v){v=[];map.set(k,v)}v.push(i)}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export async function loadCorridorMesh(read=async url=>{
 const res=await fetch(url);if(!res.ok)throw Error('Откосы маршрута: HTTP '+res.status);return res.arrayBuffer()
}){
 const file=name=>new URL('./corridor-batters.'+name,import.meta.url).href;
 if(typeof DecompressionStream==='function'){
  try{const compressed=await read(file('bin.gz'));const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));return decodeCorridorMesh(await new Response(stream).arrayBuffer())}catch(err){console.warn('Shakemachi earthworks gzip fallback:',err.message)}
 }return decodeCorridorMesh(await read(file('bin')))
}
export function decodeCorridorMesh(data){
 const d=new DataView(data);if(data.byteLength<16||d.getUint32(0,true)!==0x36544142||d.getUint32(4,true)!==1)throw Error('Invalid World06 earthwork mesh');
 const nv=d.getUint32(8,true),ni=d.getUint32(12,true);if(nv<10||nv>65535||ni%3!==0||ni<30||ni>600000||data.byteLength!==16+nv*24+ni*2)throw Error('Invalid World06 earthwork mesh bounds');
 const p=new Float32Array(data,16,3*nv),c=new Float32Array(data,16+12*nv,3*nv),i=new Uint16Array(data,16+24*nv,ni);
 if(!p.every(Number.isFinite)||!c.every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!i.every(n=>n<nv))throw Error('Invalid World06 earthwork mesh content');
 const uv=new Float32Array(2*nv);for(let n=0;n<nv;n++){uv[2*n]=p[3*n]/5;uv[2*n+1]=-p[3*n+2]/5}
 return {p,c,i,uv};
}
export function corridorSurface(data,prior){
 const {p,i}=data,lookup=new Map(),coord=n=>[p[n*3],p[n*3+2]],y=n=>p[3*n+1];
 for(let n=0;n<i.length;n+=3){
  const a=i[n]*3,b=i[n+1]*3,c=i[n+2]*3,x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c]),z0=Math.min(p[a+2],p[b+2],p[c+2]),z1=Math.max(p[a+2],p[b+2],p[c+2]); // Float32 mesh, not its original higher-precision design.
  for(let x=Math.floor((x0-EPS)/H);x<=Math.floor((x1+EPS)/H);x++)for(let z=Math.floor((z0-EPS)/H);z<=Math.floor((z1+EPS)/H);z++)register(lookup,key(x,z),n)
 }
 function at(x,z){
  let height=prior(x,z);
  for(const t of lookup.get(key(Math.floor(x/H),Math.floor(z/H)))||[]){
   const ia=i[t],ib=i[t+1],ic=i[t+2],A=coord(ia),B=coord(ib),C=coord(ic),Q=[x,z],D=cross(A,B,C),v=cross(Q,B,C),w=cross(A,Q,C),r=D-v-w;
   if(Math.abs(D)<1e-12)continue;
   if(Math.min(v/D,w/D,r/D)<-1.e-9)continue;
   const a=Math.max(0,v/D),b=Math.max(0,w/D),c=Math.max(0,r/D);height=Math.max(height,(a*y(ia)+b*y(ib)+c*y(ic))/(a+b+c));
  }return height
 }
 return {at,cells:lookup.size};
}
export function installCorridorBatters(T,scene,ground,data){
 const {p,c,i,uv}=data,g=new T.Geometry();g.setAttribute('position',new T.Attr(p,3));g.setAttribute('uv',new T.Attr(uv,2));g.setAttribute('uv1',new T.Attr(uv,2));g.setAttribute('color',new T.Attr(c,3));g.setIndex(Array.from(i));g.computeVertexNormals();g.computeBoundingSphere();
 const mat=new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98,metalness:0}),mesh=new T.Mesh(g,mat);mesh.name='Shakemachi Route 33 / modelled metric earth shoulders';mesh.receiveShadow=true;scene.add(mesh);
 const a=corridorSurface(data,ground.at);ground.at=a.at;return {triangles:i.length/3,vertices:p.length/3,cells:a.cells}
}
