// Original regional verge-material layer. Painted/contact and GSI meshes stay
// exactly as authored. The metric field below is built only from the paved
// boundary of the existing welded triangle strip (no new geometry/UVs).
const TILE=16,STEP=.25,N=TILE/STEP+2,RANGE=3.65;
const sat=(x,a,b)=>Math.max(a,Math.min(b,x));
const key=(x,z)=>x+','+z;
export function pavementEdges(net){
 const pending=new Map(),i=net.indices,p=net.positions;
 for(let j=0;j<i.length;j+=3)if(net.slots[j/3]===0){
  for(let k=0;k<3;k++){const a=i[j+k],b=i[j+(k+1)%3],id=Math.min(a,b)+':'+Math.max(a,b);
   if(pending.has(id))pending.delete(id);else pending.set(id,[a,b])}
 }
 return [...pending.values()].map(([a,b])=>{
  const X=p[3*a],Y=p[3*a+1],Z=p[3*a+2],dx=p[3*b]-X,dy=p[3*b+1]-Y,dz=p[3*b+2]-Z;
  return {X,Y,Z,dx,dy,dz,len:dx*dx+dz*dz};
 }).filter(v=>v.len>1e-10);
}
export function bakeVergeField(net){
 const edges=pavementEdges(net),bins=new Map();let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity,y0=Infinity,y1=-Infinity;
 for(const e of edges){
  const {X,Y,Z,dx,dy,dz}=e,r=RANGE+STEP;
  y0=Math.min(y0,Y,Y+dy);y1=Math.max(y1,Y,Y+dy);
  for(let z=Math.floor((Math.min(Z,Z+dz)-r)/TILE);z<=Math.floor((Math.max(Z,Z+dz)+r)/TILE);z++)
  for(let x=Math.floor((Math.min(X,X+dx)-r)/TILE);x<=Math.floor((Math.max(X,X+dx)+r)/TILE);x++){
   const id=key(x,z);let b=bins.get(id);if(!b){b={x,z,edges:[]};bins.set(id,b)}b.edges.push(e);
   x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);
  }
 }
 const count=bins.size,cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols),w=cols*N,h=rows*N;
 if(w>4096||h>4096)throw Error('Unsupported verge metric field size');
 // Exact support plus 1 pixel halo on each tile so linear filtering never
 // reads a neighbouring packed tile at a spatial cell boundary.
 const atlas=new Uint8ClampedArray(w*h*4),gridW=x1-x0+1,gridH=z1-z0+1,lookup=new Uint8ClampedArray(gridW*gridH*4);
 for(let i=3;i<atlas.length;i+=4)atlas[i]=255;
 for(let i=3;i<lookup.length;i+=4)lookup[i]=255;
 const dist=new Float32Array(N*N),height=new Float32Array(N*N),span=y1-y0;
 let index=0;
 for(const b of bins.values()){
  const cx=index%cols,cz=Math.floor(index/cols);index++;
  const li=4*((b.z-z0)*gridW+b.x-x0);lookup[li]=cx+1;lookup[li+1]=cz+1;
  dist.fill(RANGE*RANGE);height.fill(y0);
  const U=b.x*TILE-STEP*.5,V=b.z*TILE-STEP*.5;
  for(const {X,Y,Z,dx,dy,dz,len} of b.edges){
   const xa=sat(Math.floor((Math.min(X,X+dx)-RANGE-U)/STEP),0,N-1),xb=sat(Math.ceil((Math.max(X,X+dx)+RANGE-U)/STEP),0,N-1);
   const za=sat(Math.floor((Math.min(Z,Z+dz)-RANGE-V)/STEP),0,N-1),zb=sat(Math.ceil((Math.max(Z,Z+dz)+RANGE-V)/STEP),0,N-1);
   for(let z=za;z<=zb;z++)for(let x=xa;x<=xb;x++){
    const ax=U+x*STEP-X,az=V+z*STEP-Z,t=sat((ax*dx+az*dz)/len,0,1),qx=ax-t*dx,qz=az-t*dz,d=qx*qx+qz*qz,i=z*N+x;
    if(d<dist[i]){dist[i]=d;height[i]=Y+t*dy}
   }
  }
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){const i=z*N+x,a=4*((cz*N+z)*w+cx*N+x),q=Math.round((height[i]-y0)/span*65535);atlas[a]=Math.round(Math.sqrt(dist[i])/RANGE*255);atlas[a+1]=q>>>8;atlas[a+2]=q&255}
 }
 return {w,h,gridW,gridH,x0,z0,y0,span,count,edges:edges.length,atlas,lookup};
}
function fieldTexture(source,data,width,height,filter){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d',{alpha:false});ctx.putImageData(new ImageData(data,width,height),0,0);
 const tex=new source.constructor(canvas);tex.colorSpace='';tex.flipY=false;
 tex.wrapS=tex.wrapT=1001;tex.magFilter=tex.minFilter=filter;tex.generateMipmaps=false;tex.anisotropy=1;tex.needsUpdate=true;return tex;
}
export function makeVergeField(source,net){
 const f=bakeVergeField(net);
 return {index:fieldTexture(source,f.lookup,f.gridW,f.gridH,1003),atlas:fieldTexture(source,f.atlas,f.w,f.h,1006),bounds:[f.x0,f.z0,f.gridW,f.gridH],extent:[f.w,f.h,f.y0,f.span],stats:{tiles:f.count,pavedBoundarySegments:f.edges,resolutionM:STEP,atlas:[f.w,f.h]}};
}
const fragment=`
varying highp vec3 vVergeWorld;
uniform sampler2D vFieldIndex,vFieldAtlas;
uniform vec4 vFieldBounds,vFieldExtent;
float vHash(vec2 p){vec3 t=fract(p.xyx*vec3(.1031,.1030,.0973));t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
float vNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(vHash(i),vHash(i+vec2(1,0)),f.x),mix(vHash(i+vec2(0,1)),vHash(i+1.),f.x),f.y);
}
float vLOD(vec2 p){vec2 d=fwidth(p);return 1.-smoothstep(.32,1.1,max(d.x,d.y));}
vec2 vDistance(vec2 p){
 vec2 tile=floor(p/16.),uv=(tile-vFieldBounds.xy+.5)/vFieldBounds.zw;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return vec2(9.,0.);
 vec2 idx=floor(texture2D(vFieldIndex,uv).rg*255.+.5)-1.;
 if(idx.x<0.)return vec2(9.,0.);
 // Each pixel centres on world half-grid. Atlas padded with one ghost texel.
 vec2 at=(idx*66.+fract(p/16.)*64.+1.)/vFieldExtent.xy;
 vec3 d=texture2D(vFieldAtlas,at).rgb;
 return vec2(d.r*3.65,vFieldExtent.z+dot(d.gb,vec2(65280.,255.))*(vFieldExtent.w/65535.));
}
// Proper cotangent frame for the common metric chart, independent of the
// divergent native road, seam and ground UVs. Normal maps keep their scale.
mat3 vFrame(vec3 eye,vec3 N,vec2 uv){
 vec3 q0=dFdx(eye),q1=dFdy(eye),A=cross(q1,N),B=cross(N,q0);
 vec2 u=dFdx(uv),v=dFdy(uv);vec3 U=A*u.x+B*v.x,V=A*u.y+B*v.y;
 return mat3(U*inversesqrt(max(1e-20,max(dot(U,U),dot(V,V)))),
             V*inversesqrt(max(1e-20,max(dot(U,U),dot(V,V)))),N);
}
float vLeaf(vec2 p,float aa){
 vec2 cell=floor(p),f=fract(p)-.5;
 float angle=6.2831853*vHash(cell+19.8),c=cos(angle),s=sin(angle);
 vec2 q=mat2(c,s,-s,c)*f;
 float d=length(q/vec2(.15,.34))-.96;
 return (1.-smoothstep(-aa,aa,d))*step(.43,vHash(cell-9.7));
}
vec3 vRelief(vec3 n,vec3 eye,vec2 gradient){
 vec3 dx=dFdx(eye),dy=dFdy(eye),r1=cross(dy,n),r2=cross(n,dx);
 float det=dot(dx,r1),a=abs(det);
 return a<1e-12?n:normalize(n-sign(det)*(r1*gradient.x+r2*gradient.y)/a);
}
`;
const sample=`
float vergeMix=0.,vergeRough=.91,vergeScanNormal=.75;vec2 vergeBump=vec2(0.);vec3 vergeBase=vec3(0.);
vec2 vergeCoord=vec2(vVergeWorld.x,-vVergeWorld.z)*.30+vec2(.19,-.31);
#ifdef USE_MAP
vec2 edgeXZ=vVergeWorld.xz,field=vDistance(edgeXZ);float d=field.x;
// Preserve the actual GSI surface AND the adjoining verge in its existing
// surveyed support rectangle. Eight metre eased fade outside that footprint.
vec2 gs=max(max(vec2(-319.1824,462.14056)-edgeXZ,edgeXZ-vec2(-139.9371,749.68048)),vec2(0.));
float protectedGSI=smoothstep(0.,8.,max(gs.x,gs.y));
// Low shoulders can be beneath a bridge or a high road fill. A distant
// vertical edge is not ecological evidence for roadside grading.
float nearHeight=1.-smoothstep(.72,1.8+0.32*d,abs(vVergeWorld.y-field.y));
vergeMix=(1.-smoothstep(1.35,3.45,d))*nearHeight*protectedGSI;
if(vergeMix>.0001){
 vec2 metric=mat2(.8,.6,-.6,.8)*edgeXZ;
 // 3–12 m maintenance differences, ~30 cm invaded lobes, fine mineral
 // fragments. No periodic sine stripe and no per-frame random flicker.
 float weather=vNoise(metric*.17+vec2(31.4,17.)),mottle=vNoise(metric*.73+9.7);
 float pockets=.62*weather+.38*mottle,moist=vNoise(metric*.29+vec2(85.,17.));
 float edgeBreak=vNoise(metric*2.1+16.3);
 float reach=mix(.41,.88,pockets)+.13*(edgeBreak-.5);
 float loose=smoothstep(.13,.47+.11*mottle,d);
 float plant=smoothstep(.12,.57,d-.18*(edgeBreak-.5)-.30*(weather-.5))*
             smoothstep(.22,.84,pockets+.34*edgeBreak);
 // Near the grass tail the old scanned ground takes over continuously.
 plant=max(plant,smoothstep(reach,1.85,d)*.86);
 float mulch=loose*smoothstep(.33,.73,mottle*.66+.34*moist)*(1.-plant);
 vec2 grain=metric*36.;float fine=vLOD(grain),chip=vNoise(grain);
 vec2 foliage=metric*15.;float leaves=vNoise(foliage+vec2(29.9,2.9)),fol=vLOD(foliage);
 float leafShape=vLeaf(foliage+vec2(41.2,-17.7),.18)*fol;
 // Both native materials sample the very same licensed original ground scan
 // in one chart, not their divergent skirt/road UVs. Reuse scanned variation.
 vec3 scan=texture2D(map,vergeCoord).rgb;
 float variation=clamp(dot(scan,vec3(.28,.58,.14))/.12,.49,1.68);
 vec3 firm=vec3(.100,.083,.062)*mix(.76,1.19,weather);
 vec3 crumbled=vec3(.130,.097,.061)*mix(.67,1.29,mottle);
 vec3 mineral=mix(firm,crumbled,loose)*(variation*.87+.13)*(1.+.22*(chip-.5)*fine);
 vec3 leaf=mix(vec3(.108,.077,.045),vec3(.154,.121,.060),smoothstep(.10,.94,leaves));
 mineral=mix(mineral,leaf*variation,mulch*(.44+.38*leafShape));
 vec3 colonized=mix(vec3(.064,.085,.037),vec3(.082,.112,.049),moist);
 colonized*=mix(.77,1.24,mottle)*(variation*.57+.43)*(1.+.22*(leaves-.5)*fol);
 vergeBase=mix(mineral,colonized,plant*.87);
 // Match existing deep woodland substrate, but retain the irregular
 // leaf/soil mix. No dark artificial "outline" hugging the asphalt.
 vergeBase*=mix(.86,1.10,pockets);
 vergeRough=mix(mix(.80,.98,loose),.93,plant);
 vergeScanNormal=mix(.73,1.00,loose)*(1.-.27*plant);
 float relief=(chip-.5)*.0012*loose+((leaves-.5)*.0018+leafShape*.0014)*(mulch+plant*.42);
 float fac=mix(fine,fol,max(mulch,plant*.42));
 vergeBump=vec2(dFdx(relief),dFdy(relief))*fac;
 diffuseColor.rgb=mix(diffuseColor.rgb,vergeBase,vergeMix);
}
#endif
`;
const applied=new WeakSet();
export function applyVergeMaterial(material,field){
 if(applied.has(material))return material;
 const previous=material.onBeforeCompile,cache=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>cache+'|native-verge-weather-v1';
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  shader.uniforms.vFieldIndex={value:field.index};shader.uniforms.vFieldAtlas={value:field.atlas};
  shader.uniforms.vFieldBounds={value:field.bounds};shader.uniforms.vFieldExtent={value:field.extent};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying highp vec3 vVergeWorld;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvVergeWorld=(modelMatrix*vec4(position,1.)).xyz;');
  // Run after the existing summerGround/scan response, not in place of it.
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+fragment)
   .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'+sample)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    #ifdef USE_ROUGHNESSMAP
    float scanR=texture2D(roughnessMap,vergeCoord).g;
    vergeRough*=mix(.82,1.,scanR);
    #endif
    roughnessFactor=mix(roughnessFactor,vergeRough,vergeMix);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    #ifdef USE_NORMALMAP_TANGENTSPACE
    mat3 vergeFrame=vFrame(-vViewPosition,nonPerturbedNormal,vergeCoord);
    vec3 metricNormal=texture2D(normalMap,vergeCoord).xyz*2.-1.;
    metricNormal.xy*=normalScale*vergeScanNormal;
    normal=normalize(mix(normal,normalize(vergeFrame*metricNormal),vergeMix));
    #endif
    normal=vRelief(normal,-vViewPosition,vergeBump*vergeMix);`);
 };
 material.needsUpdate=true;applied.add(material);return material;
}
const ROAD='Shakemachi 33/126/28 — connected road contact triangles';
const DSM='Shakemachi survey DSM / road-adjusted cut and fill';
export function installVergeWear(T,scene,net){
 const road=scene.getObjectByName(ROAD);
 if(!road||!Array.isArray(road.material)||!road.material[1]?.map)throw Error('Missing native gravel material for regional verge');
 const field=makeVergeField(road.material[1].map,net),replacements=new Map();
 // Clone only the selected material binding. GSI meshes share the source
 // DSM material object; never mutate that object or any existing bank mesh.
 const variant=source=>{
  if(!replacements.has(source)){const clone=source.clone();clone.onBeforeCompile=source.onBeforeCompile;clone.customProgramCacheKey=source.customProgramCacheKey;applyVergeMaterial(clone,field);replacements.set(source,clone)}
  return replacements.get(source);
 };
 let roadMeshes=0,earthMeshes=0;
 scene.traverse(o=>{
  if(!o.isMesh)return;const name=o.name;
  if(name===ROAD||name.startsWith(ROAD+' / render sector ')){
   const m=o.material; if(!Array.isArray(m)||m.length!==2)throw Error('Incompatible native road slots');
   o.material=[m[0],variant(m[1])];roadMeshes++;
  }else if(name==='Shoulder / terrain seams'||name.startsWith('Shoulder / terrain seams / render sector ')||name===DSM||name.startsWith(DSM+' ')&& !name.includes('visible sectors')){
   if(Array.isArray(o.material))throw Error('Unexpected terrain material slots');
   o.material=variant(o.material);earthMeshes++;
  }
 });
 return {...field.stats,roadMeshes,earthMeshes,materialVariants:replacements.size};
}
