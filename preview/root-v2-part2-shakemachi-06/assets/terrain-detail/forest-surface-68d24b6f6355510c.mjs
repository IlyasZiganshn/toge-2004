// Native non-GSI wooded southern cutting: physically measured PBR analogs
// already licensed, transferred and verified by the existing GSI habitat
// loader. This module changes no terrain vertices, ecological records,
// physics, saved state, road material, or surveyed GSI substrate.
import {pavementEdges} from './verge-wear-e21026d414a974f8.mjs';
const STEP=.75,FROM=72,TO=376,REACH=70,ROAD_MARGIN=5.25;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const key=(x,z)=>x+','+z;
const DS='Shakemachi survey DSM / road-adjusted cut and fill',COR='Shakemachi Route 33 / modelled metric earth shoulders',CUT='Shakemachi / wooded uphill backslope and shallow drain';
function addBins(lines,pad,step,box){
 const bins=new Map();
 for(const e of lines){const xa=Math.max(box[0],Math.min(e.x,e.x+e.dx)-pad),xb=Math.min(box[2],Math.max(e.x,e.x+e.dx)+pad),za=Math.max(box[1],Math.min(e.z,e.z+e.dz)-pad),zb=Math.min(box[3],Math.max(e.z,e.z+e.dz)+pad);
  if(xa>xb||za>zb)continue;
  for(let i=Math.floor(xa/step);i<=Math.floor(xb/step);i++)for(let j=Math.floor(za/step);j<=Math.floor(zb/step);j++){const k=key(i,j);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(e)}
 }return bins;
}
function nearest(bins,cell,x,z){
 let best=Infinity,station=-Infinity;
 for(const e of bins.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]){
  const px=x-e.x,pz=z-e.z,t=clamp((px*e.dx+pz*e.dz)/e.len2),a=px-t*e.dx,b=pz-t*e.dz,d=a*a+b*b;
  if(d<best){best=d;station=e.s+t*e.length}
 }return {distance:Math.sqrt(best),station};
}
export function bakeForestField(net,layout,groundAt){
 const a=net.byId.inbound;if(!a||!Array.isArray(layout)||typeof groundAt!=='function')throw Error('Missing native woodland inputs');
 const pts=a.p.filter((p,i)=>a.d[i]>=FROM-8&&a.d[i]<=TO+8).concat([a.pt(FROM),a.pt(TO)]);
 const x0=Math.floor((Math.min(...pts.map(p=>p[0]))-REACH-4)/STEP)*STEP,z0=Math.floor((Math.min(...pts.map(p=>p[2]))-REACH-4)/STEP)*STEP;
 const w=Math.ceil((Math.max(...pts.map(p=>p[0]))+REACH+4-x0)/STEP),h=Math.ceil((Math.max(...pts.map(p=>p[2]))+REACH+4-z0)/STEP);
 if(w*h>350000||w<64||h<64)throw Error('Unexpected forest field extent');
 const box=[x0,z0,x0+w*STEP,z0+h*STEP],segments=[];
 for(let i=1;i<a.p.length;i++){
  const p=a.p[i-1],q=a.p[i],dx=q[0]-p[0],dz=q[2]-p[2],len2=dx*dx+dz*dz;
  if(a.d[i]<FROM-REACH||a.d[i-1]>TO+REACH)continue;
  segments.push({x:p[0],z:p[2],dx,dz,len2,s:a.d[i-1],length:a.d[i]-a.d[i-1]});
 }
 const near=addBins(segments,REACH+7,16,box);
 // Exact paved boundaries, independent of any bend approximation to the road
 // axis; 5.25m zero mask guarantees the old <=3.45m verge and true road
 // remain visually untouched even with the .75m bilinear sample footprint.
 const borders=addBins(pavementEdges(net).map(e=>({x:e.X,z:e.Z,dx:e.dx,dz:e.dz,len2:e.len,s:0,length:0})),9,12,box);
 const canopy=new Float32Array(w*h),height=new Float32Array(w*h),mask=new Float32Array(w*h),out=new Uint8ClampedArray(w*h*4);let trees=0;
 for(const p of layout){
  if(!p||p.kind>=3||!(p.r>0)||!Number.isFinite(p.x+p.z+p.h))continue;
  const reach=Math.min(13,Math.max(3.6,p.r*2.3+1.6));
  if(p.x+reach<box[0]||p.x-reach>box[2]||p.z+reach<box[1]||p.z-reach>box[3])continue;
  trees++;
  // Foliage litter likelihood / accumulated humus, not a second baked tree
  // shadow. The actual renderer still supplies all moving illumination.
  const crown=Math.max(1.0,p.r),i0=clamp(Math.floor((p.x-reach-x0)/STEP),0,w-1),i1=clamp(Math.ceil((p.x+reach-x0)/STEP),0,w-1),j0=clamp(Math.floor((p.z-reach-z0)/STEP),0,h-1),j1=clamp(Math.ceil((p.z+reach-z0)/STEP),0,h-1);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const dx=x0+(i+.5)*STEP-p.x,dz=z0+(j+.5)*STEP-p.z,r=Math.hypot(dx,dz);if(r>reach)continue;
   const v=(1-sm(crown*.70,reach,r))*(p.kind===2?1.14:1.0);
   canopy[j*w+i]+=v;
  }
 }
 let active=0,under=0,open=0,occupiedM2=0,maxCanopy=0,minRoad=Infinity,maxZ=-Infinity;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=x0+(i+.5)*STEP,z=z0+(j+.5)*STEP,k=j*w+i,axis=nearest(near,16,x,z),d=axis.distance,s=axis.station;
  height[k]=groundAt(x,z);
  if(!Number.isFinite(height[k]))throw Error('Nonfinite local native ground');
  if(!Number.isFinite(s)||d<=a.half+ROAD_MARGIN)continue;
  const edge=nearest(borders,12,x,z).distance;
  const road=sm(ROAD_MARGIN,8.1,edge),along=sm(FROM,FROM+24,s)*(1-sm(TO-28,TO,s)),side=1-sm(48,REACH,d);
  // This local control area ends safely before the measured GSI right slope,
  // and is completely disjoint from the new far-south GSI landscape.
  const strength=along*side*road*(1-sm(406,420,z));
  if(strength<=0)continue;
  if(net.hit(x,z))throw Error('Forest field touches a native road contact');
  mask[k]=strength;minRoad=Math.min(minRoad,Math.min(edge,d-a.half));maxZ=Math.max(maxZ,z);
 }
 const H=(x,z)=>height[clamp(z,0,h-1)*w+clamp(x,0,w-1)];
 const D=6;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i,b=k*4,y=height[k],m=mask[k];
  const cover=1-Math.exp(-canopy[k]*1.0),d=(H(i-D,j)+H(i+D,j)+H(i,j-D)+H(i,j+D))*.25-y;
  const sx=(H(i+2,j)-H(i-2,j))/(4*STEP),sz=(H(i,j+2)-H(i,j-2))/(4*STEP),steep=Math.hypot(sx,sz);
  // Brief damp hollows and permeable litter, without claiming hydrological
  // survey data, standing water or invented puddles.
  const moisture=clamp(.20+.33*cover+.28*sm(-.10,.55,d)-.15*sm(.25,1.3,steep));
  out[b]=Math.round(m*255);out[b+1]=Math.round(cover*255);out[b+2]=Math.round(moisture*255);out[b+3]=255;
  if(out[b]){active++;occupiedM2+=m*STEP*STEP;if(cover>.55)under++;if(cover<.15)open++;maxCanopy=Math.max(maxCanopy,cover)}
 }
 if(!active||!trees||!under||!open)throw Error('No diverse native canopy/open surface support');
 return {width:w,height:h,bounds:[x0,z0,w*STEP,h*STEP],data:out,stats:{stations:[FROM,TO],stepM:STEP,trees,activeCells:active,underCanopyCells:under,openGroundCells:open,weightedAreaM2:occupiedM2,maxCanopy,minPavementClearanceM:minRoad,maxSupportZ:maxZ}};
}
function makeFieldTexture(source,field){
 const c=document.createElement('canvas');c.width=field.width;c.height=field.height;
 c.getContext('2d',{alpha:false}).putImageData(new ImageData(field.data,field.width,field.height),0,0);
 const t=new source.constructor(c);t.colorSpace='';t.flipY=false;t.wrapS=t.wrapT=1001;t.magFilter=t.minFilter=1006;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
const HEAD=`
uniform sampler2D fwField,fwLeafBC,fwLeafPack,fwMudBC,fwMudPack;
uniform vec4 fwBounds;
varying highp vec3 vFwWorld,vFwNormal;
float fwHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float fwNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(fwHash(i),fwHash(i+vec2(1,0)),f.x),mix(fwHash(i+vec2(0,1)),fwHash(i+1.),f.x),f.y);
}
vec3 fwFieldAt(vec2 p){
 vec2 uv=(p-fwBounds.xy)/fwBounds.zw;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec3(0.);
 return texture2D(fwField,uv).rgb;
}
// Real world metres, not horizontal UV stretch on a cutting. Each projection
// is rotated orthonormally. Separate scales preserve leaf and stone sizes.
vec2 fwUV(vec3 p,int axis,int layerType){
 vec2 u=axis==0?p.zy:axis==1?vec2(p.x,-p.z):p.xy;
 if(layerType==0){mat2 r=axis==0?mat2(.96,-.28,.28,.96):axis==1?mat2(.8,.6,-.6,.8):mat2(.8,-.6,.6,.8);return r*u/3.6;}
 if(layerType==1){mat2 r=axis==0?mat2(.93969262,-.34202014,.34202014,.93969262):axis==1?mat2(.90630779,.42261826,-.42261826,.90630779):mat2(.64278761,-.76604444,.76604444,.64278761);return r*u/2.3;}
 mat2 r=axis==0?mat2(.81915204,.57357644,-.57357644,.81915204):axis==1?mat2(.96592583,-.25881905,.25881905,.96592583):mat2(.39073113,.92050485,-.92050485,.39073113);return r*u/1.3;
}
struct FWLayer{vec3 bc;vec2 nx;vec2 ny;vec2 nz;float r2;float ao;};
FWLayer fwEmpty(){return FWLayer(vec3(0.),vec2(.5),vec2(.5),vec2(.5),0.,0.);}
#ifdef USE_MAP
FWLayer fwLayer(vec3 p,vec3 dx,vec3 dy,vec3 w,int layerType){
 FWLayer r=fwEmpty();
 for(int a=0;a<3;a++)if(w[a]>.0001){
  vec2 uv=fwUV(p,a,layerType),u=fwUV(dx,a,layerType),v=fwUV(dy,a,layerType);vec3 col=vec3(0.);vec4 q=vec4(.5,.5,.9,.85);
  if(layerType==0){
   col=textureGrad(map,uv,u,v).rgb;
   #ifdef USE_NORMALMAP
   q.rg=textureGrad(normalMap,uv,u,v).rg;
   #endif
   #ifdef USE_ROUGHNESSMAP
   q.b=textureGrad(roughnessMap,uv,u,v).g;
   #endif
   #ifdef USE_AOMAP
   q.a=textureGrad(aoMap,uv,u,v).r;
   #endif
  }else if(layerType==1){col=textureGrad(fwLeafBC,uv,u,v).rgb;q=textureGrad(fwLeafPack,uv,u,v);}
  else{col=textureGrad(fwMudBC,uv,u,v).rgb;q=textureGrad(fwMudPack,uv,u,v);}
  r.bc+=col*w[a];if(a==0)r.nx=q.rg;else if(a==1)r.ny=q.rg;else r.nz=q.rg;
  r.r2+=q.b*q.b*w[a];r.ao+=q.a*w[a];
 }return r;
}
#endif
mat3 fwFrame(vec3 dx,vec3 dy,vec3 n,vec2 u,vec2 v){
 vec3 a=cross(dy,n),b=cross(n,dx),t=a*u.x+b*v.x,k=a*u.y+b*v.y;
 float inv=inversesqrt(max(1.e-20,max(dot(t,t),dot(k,k))));return mat3(t*inv,k*inv,n);
}
vec3 fwNormal(FWLayer a,vec3 dx,vec3 dy,vec3 vx,vec3 vy,vec3 n,vec3 w,int layerType,float gain){
 vec3 sum=vec3(0.);
 for(int ax=0;ax<3;ax++)if(w[ax]>.0001){
  vec2 enc=ax==0?a.nx:ax==1?a.ny:a.nz;vec2 q=(enc*2.-1.)*gain;
  vec3 nn=normalize(vec3(q,sqrt(max(.0001,1.-dot(q,q)))));
  sum+=normalize(fwFrame(vx,vy,n,fwUV(dx,ax,layerType),fwUV(dy,ax,layerType))*nn)*w[ax];
 }return normalize(sum);
}
`;
const SAMPLE=`
float fwBlend=0.,fwR2=0.,fwAO=1.;vec3 fwW=vec3(1.,0.,0.),fwAxes=vec3(0.,1.,0.);
FWLayer fwRock=fwEmpty(),fwLeaf=fwEmpty(),fwMud=fwEmpty();
vec3 fwDx=vec3(0.),fwDy=vec3(0.);float fwMoss=0.;
#ifdef USE_MAP
 vec2 fw_world=vFwWorld.xz;vec3 fw_field=fwFieldAt(fw_world);fwBlend=fw_field.x;
 // Continuous non-periodic phase drift gently breaks recognisable repeat
 // patterns without changing metre-scale fw_leaf size or projecting stretched UVs.
 vec2 fw_chart=mat2(.8,.6,-.6,.8)*fw_world;
 float fw_mottle=fwNoise(fw_chart*.17+vec2(4.1,12.)),fw_grainVar=fwNoise(fw_chart*.74+vec2(17.,29.)),fw_regional=fwNoise(fw_chart*.052-8.);
 vec3 fw_warped=vFwWorld+.52*vec3(fwNoise(fw_chart*.19+17.3)-.5,fwNoise(fw_chart*.21-14.6)-.5,fwNoise(fw_chart*.16+38.4)-.5);
 fwDx=dFdx(fw_warped);fwDy=dFdy(fw_warped);
 if(fwBlend>.0001){
  float fw_crown=fw_field.y,fw_damp=fw_field.z,fw_up=abs(normalize(vFwNormal).y),fw_steep=1.-smoothstep(.40,.83,fw_up);
  // Broad openings stay grassy; under established crowns the same substrate
  // is dominated by fw_humus and fw_leaf decomposition. Steep cuts expose real
  // fw_mineral aggregate and scattered soil/fw_leaf-filled troughs.
  float fw_carpet=smoothstep(.13,.82,fw_crown*.78+.26*fw_mottle+.14*fw_grainVar);
  float fw_pocket=smoothstep(.30,.80,.53*fw_damp+.28*fw_regional+.31*fw_grainVar);
  float fw_exposed=smoothstep(.24,.79,.62*fw_steep+.29*fw_mottle+.16*(1.-fw_crown));
  float fw_leaf=fw_carpet*(1.-.86*fw_exposed)*mix(.52,.88,fw_mottle);
  float fw_mud=(.10+.46*fw_pocket+.10*fw_crown)*(1.-.63*fw_exposed)*(1.-fw_leaf);
  fw_leaf=min(.86,fw_leaf);fw_mud=min(1.-fw_leaf,fw_mud);fwW=vec3(1.-fw_leaf-fw_mud,fw_leaf,fw_mud);
  fwMoss=(1.-smoothstep(.25,.76,fw_exposed))*smoothstep(.12,.80,.53*(1.-fw_crown)+.24*fw_damp+.28*fw_mottle);
  // Moss/grass pigment only blends the native fw_mineral scan on irregular
  // suitable patches, not the fw_leaf or fw_mud photographs. No universal green.
  fwAxes=pow(abs(normalize(vFwNormal)),vec3(5.));fwAxes/=max(.0001,dot(fwAxes,vec3(1.)));fwAxes=max(vec3(0.),fwAxes-vec3(.035));fwAxes/=max(.0001,dot(fwAxes,vec3(1.)));
  fwRock=fwLayer(fw_warped,fwDx,fwDy,fwAxes,0);
  fwLeaf=fwLayer(fw_warped,fwDx,fwDy,fwAxes,1);
  fwMud=fwLayer(fw_warped,fwDx,fwDy,fwAxes,2);
  // Native scanned stone texture provides fw_mineral and scatter; retain its
  // fine albedo contrast. Actual fw_leaf/fw_mud albedo already preserves bark
  // litter, fragments, decomposed species and embedded grains from scans.
  vec3 fw_mineral=fwRock.bc*mix(vec3(.62,.66,.62),vec3(.48,.72,.39),fwMoss);
  float fw_dry=1.-fw_damp;
  fw_mineral*=mix(.78,1.22,.48*fw_regional+.52*fw_mottle)*mix(.83,1.08,fw_dry);
  vec3 fw_organic=fwLeaf.bc*mix(.79,1.12,fw_grainVar)*vec3(.94,.99,1.03);
  vec3 fw_humus=fwMud.bc*mix(.70,.97,fw_dry);
  vec3 fw_composed=fwW.x*fw_mineral+fwW.y*fw_organic+fwW.z*fw_humus;
  diffuseColor.rgb=mix(diffuseColor.rgb,fw_composed,fwBlend);
  fwR2=dot(fwW,vec3(fwRock.r2,fwLeaf.r2,fwMud.r2));
  fwAO=dot(fwW,vec3(fwRock.ao,fwLeaf.ao,fwMud.ao));
 }
#endif
`;
const AO=`#ifdef USE_AOMAP
 float ambientOcclusion=(texture2D(aoMap,vAoMapUv).r-1.)*aoMapIntensity+1.;
 if(fwBlend>.0001)ambientOcclusion=mix(ambientOcclusion,fwAO,fwBlend);
 #if defined(STANDARD)
 reflectedLight.indirectDiffuse*=computeMultiBounceOcclusion(ambientOcclusion,material.diffuseContribution);
 #else
 reflectedLight.indirectDiffuse*=ambientOcclusion;
 #endif
 #if defined(USE_CLEARCOAT)
 clearcoatSpecularIndirect*=computeSpecularOcclusion(saturate(dot(geometryClearcoatNormal,geometryViewDir)),ambientOcclusion,material.clearcoatRoughness);
 #endif
 #if defined(USE_SHEEN)
 sheenSpecularIndirect*=ambientOcclusion;
 #endif
 #if defined(STANDARD)
 float dotNV=saturate(dot(geometryNormal,geometryViewDir));
 float specularOcclusion=computeSpecularOcclusion(dotNV,ambientOcclusion,material.roughness);
 reflectedLight.indirectSpecular*=computeMultiBounceOcclusion(specularOcclusion,material.specularColorBlended);
 #endif
#endif`;
export function forestMaterial(stock,field,tex){
 if(!stock?.isMeshStandardMaterial||!stock.vertexColors||!stock.map||!stock.normalMap||!stock.roughnessMap||!stock.aoMap)throw Error('Unexpected native terrain PBR');
 const m=stock.clone(),previous=stock.onBeforeCompile,cache=stock.customProgramCacheKey();m.name='Haruna / native mixed forest floor and mineral cutting';
 m.onBeforeCompile=function(sh,renderer){
  previous.call(this,sh,renderer);
  const once=(f,k,s)=>{if(sh[f].split(k).length!==2)throw Error('Native forest PBR marker changed '+k);sh[f]=sh[f].replace(k,s)};
  Object.assign(sh.uniforms,{fwField:{value:field.texture},fwBounds:{value:field.bounds},fwLeafBC:{value:tex.leafBC},fwLeafPack:{value:tex.leafPack},fwMudBC:{value:tex.mudBC},fwMudPack:{value:tex.mudPack}});
  once('vertexShader','#include <common>','#include <common>\nvarying highp vec3 vFwWorld,vFwNormal;');
  once('vertexShader','#include <begin_vertex>','#include <begin_vertex>\nvFwWorld=(modelMatrix*vec4(position,1.)).xyz;vFwNormal=normalize(mat3(modelMatrix)*normal);');
  // Append helper functions immediately before main, after all Three sampler
  // declarations. All previous soil/verge shader stages stay installed.
  once('fragmentShader','void main() {',HEAD+'\nvoid main() {');
  once('fragmentShader','#include <alphatest_fragment>',SAMPLE+'\n#include <alphatest_fragment>');
  once('fragmentShader','#include <metalnessmap_fragment>',`if(fwBlend>.0001)roughnessFactor=sqrt(max(.001,mix(roughnessFactor*roughnessFactor,fwR2,fwBlend)));\n#include <metalnessmap_fragment>`);
  once('fragmentShader','#include <emissivemap_fragment>',`
  vec3 fwVX=dFdx(-vViewPosition),fwVY=dFdy(-vViewPosition);
  if(fwBlend>.0001){
   vec3 n0=fwNormal(fwRock,fwDx,fwDy,fwVX,fwVY,nonPerturbedNormal,fwAxes,0,mix(.98,.58,fwMoss));
   vec3 n1=fwNormal(fwLeaf,fwDx,fwDy,fwVX,fwVY,nonPerturbedNormal,fwAxes,1,.88);
   vec3 n2=fwNormal(fwMud,fwDx,fwDy,fwVX,fwVY,nonPerturbedNormal,fwAxes,2,.92);
   normal=normalize(mix(normal,normalize(n0*fwW.x+n1*fwW.y+n2*fwW.z),fwBlend));
  }
  #include <emissivemap_fragment>`);
  once('fragmentShader','#include <aomap_fragment>',AO);
 };
 m.customProgramCacheKey=()=>cache+'|haruna-local-forest-material-v1';m.needsUpdate=true;return m;
}
function named(n){return n===CUT||n===COR||n.startsWith(COR+' / render sector ')||n===DS||n.startsWith(DS+' / render sector ')||n.startsWith(DS+' ')&&!n.includes('visible sectors')}
export function installForestSurface(T,scene,net,ground,ecology,gsiHabitat,data){
 if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1'&&new URLSearchParams(location.search).get('forestSurface')==='off')return {enabled:false,reason:'QA native ground control'};
 if(!gsiHabitat?.stats?.enabled||!data?.textures||!['leafBC','leafPack','mudBC','mudPack'].every(k=>data.textures[k]?.image?.width>0))return {enabled:false,reason:'Existing verified GSI scan materials unavailable'};
 const originals=[],clones=new Map();let fieldTexture;
 try{
  const f=bakeForestField(net,ecology.layout,ground.at),candidates=[],bound=f.bounds;
  scene.traverse(o=>{
   if(!o.isMesh||!o.visible||!named(o.name)||o.material?.userData?.gsiHabitat||Array.isArray(o.material))return;
   const b=o.geometry.boundingSphere;if(!b)return;
   if(b.center.x+b.radius<bound[0]||b.center.x-b.radius>bound[0]+bound[2]||b.center.z+b.radius<bound[1]||b.center.z-b.radius>bound[1]+bound[3])return;
   candidates.push(o);
  });
  if(!candidates.some(o=>o.name===CUT)||!candidates.some(o=>o.name.startsWith(DS)))throw Error('Missing native local cutting / DSM');
  fieldTexture=makeFieldTexture(candidates[0].material.map,f);const field={texture:fieldTexture,bounds:f.bounds};
  for(const o of candidates){
   const m=o.material;if(!clones.has(m))clones.set(m,forestMaterial(m,field,data.textures));
   originals.push({o,m});
  }
  for(const {o,m} of originals)o.material=clones.get(m);
  return {enabled:true,...f.stats,bounds:f.bounds,bindings:originals.length,materialVariants:clones.size,source:'Existing verified CC0 GSI habitat scans + original native mineral scan; native canopy/terrain field; GSI and road unchanged'};
 }catch(e){for(const {o,m} of originals)o.material=m;for(const m of clones.values())m.dispose?.();fieldTexture?.dispose?.();console.warn('Local forest substrate retained native material:',e.message);return {enabled:false,reason:e.message}}
}
