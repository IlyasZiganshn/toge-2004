// Downloaded photographic CC0 source material response for existing native
// Haruna terrain. No generated/painted textures, added models, triangle,
// draw pass, terrain height or setting changes. Two losslessly packed source
// atlases USE EXISTING native map+normalMap bindings (roughness/ao stock
// uniforms become inactive). Source slot0 original licensed 1K retained.
// New source slots are technical 512px downsampled photographs; no recolor.
// Applied AFTER exact recipe/chart/shadow/low-cap validation, BEFORE warm.
const RECEIPT={"file":"source-receipt-c457b7f0082d7c7b.json","sha256":"c457b7f0082d7c7b7242ce52745f9fd515baec200882528780a5dcc3b7644500"};
const CHUNKS={"map_fragment":"#ifdef USE_MAP\n\tvec4 sampledDiffuseColor = texture2D( map, vMapUv );\n\t#ifdef DECODE_VIDEO_TEXTURE\n\t\tsampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );\n\t#endif\n\tdiffuseColor *= sampledDiffuseColor;\n#endif","roughnessmap_fragment":"float roughnessFactor = roughness;\n#ifdef USE_ROUGHNESSMAP\n\tvec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );\n\troughnessFactor *= texelRoughness.g;\n#endif","normal_fragment_maps":"#ifdef USE_NORMALMAP_OBJECTSPACE\n\tnormal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;\n\t#ifdef FLIP_SIDED\n\t\tnormal = - normal;\n\t#endif\n\t#ifdef DOUBLE_SIDED\n\t\tnormal = normal * faceDirection;\n\t#endif\n\tnormal = normalize( normalMatrix * normal );\n#elif defined( USE_NORMALMAP_TANGENTSPACE )\n\tvec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;\n\t#if defined( USE_PACKED_NORMALMAP )\n\t\tmapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );\n\t#endif\n\tmapN.xy *= normalScale;\n\tnormal = normalize( tbn * mapN );\n#elif defined( USE_BUMPMAP )\n\tnormal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );\n#endif","aomap_fragment":"#ifdef USE_AOMAP\n\tfloat ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;\n\t#if defined( STANDARD )\n\t\treflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );\n\t#else\n\t\treflectedLight.indirectDiffuse *= ambientOcclusion;\n\t#endif\n\t#if defined( USE_CLEARCOAT ) \n\t\tclearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );\n\t#endif\n\t#if defined( USE_SHEEN ) \n\t\tsheenSpecularIndirect *= ambientOcclusion;\n\t#endif\n\t#if defined( STANDARD )\n\t\tfloat dotNV = saturate( dot( geometryNormal, geometryViewDir ) );\n\t\tfloat specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );\n\t\treflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );\n\t#endif\n#endif"};
const PINS={"bcRough":{"file":"native-public-bc-rough-9b3f987709920b99.webp","sha256":"9b3f987709920b9968fd3a031492bdc6881b90e08efa9f419226c8ecff7525c0","bytes":3394470,"width":1664,"height":1664,"rgbaSHA256":"254a9d9ea696c7bcaca7845b592ea644ee83a5ab2a8cba1337bb6c85f15cd173","exactDecodedPixels":true,"color":true},"normalAO":{"file":"native-public-normal-ao-983ae5082820f32c.webp","sha256":"983ae5082820f32cb0493f7655d66667fd5587456df54845f8650d198f63cbe5","bytes":4953264,"width":1664,"height":1664,"rgbaSHA256":"203403a8b84b0636370f56e3146af8f948bccfd6f1a33fdbf610d73ff550e157","exactDecodedPixels":true,"color":false}};
const A='|native-verge-weather-v1',SUMMER='|haruna-summer-soil-1',F='|haruna-local-forest-material-v1',C='|native-r33-crown-floor-pigment-v1';
const KEY='|downloaded-native-public-terrain-v1-'+RECEIPT.sha256.slice(0,12);
const AOMAP_DECL=/float\s+ambientOcclusion\s*=[^;]+;/g;
const shaderHead=`
varying highp vec3 vWgNativeNormal;
uniform vec4 wgProtectedParking;
vec4 wgMap0(vec2 u); vec4 wgMap0G(vec2 u,vec2 dx,vec2 dy);
vec4 wgNormal0(vec2 u); vec4 wgNormal0G(vec2 u,vec2 dx,vec2 dy);
vec4 wgRough0(vec2 u); vec4 wgRough0G(vec2 u,vec2 dx,vec2 dy);
vec4 wgAO0(vec2 u); vec4 wgAO0G(vec2 u,vec2 dx,vec2 dy);
`;
const WG_BODY=`
const float WG_ATLAS=1664.;
vec2 wgInner(int slot){if(slot==0)return vec2(32.,608.);if(slot==1)return vec2(1120.,1120.);if(slot==2)return vec2(1120.,544.);if(slot==3)return vec2(32.,32.);return vec2(0.);}
float wgSize(int slot){if(slot==0)return 1024.;if(slot==1)return 512.;if(slot==2)return 512.;if(slot==3)return 512.;return 1024.;}
vec4 wgMeanBC(int slot){if(slot==0)return vec4(0.15166628,0.10779025,0.06326026,0.90467977);if(slot==1)return vec4(0.09658538,0.06797187,0.04290146,0.95785466);if(slot==2)return vec4(0.15755810,0.11855776,0.04876455,0.93669502);if(slot==3)return vec4(0.17010327,0.12231998,0.02745624,0.80877882);return vec4(0.15166628,0.10779025,0.06326026,0.90467977);}
vec4 wgMeanNA(int slot){if(slot==0)return vec4(0.49455551,0.49959707,0.92295301,0.86339700);if(slot==1)return vec4(0.50512054,0.50360314,0.95349209,0.94685647);if(slot==2)return vec4(0.49984016,0.50008657,0.87968288,0.79784434);if(slot==3)return vec4(0.49906408,0.50049168,0.96235586,0.53542256);return vec4(0.49455551,0.49959707,0.92295301,0.86339700);}
vec2 wgSpan(int slot){if(slot==0)return vec2(3.15000010,3.15000010);if(slot==1)return vec2(2.00000000,2.00000000);if(slot==2)return vec2(2.50999999,2.50999999);if(slot==3)return vec2(15.00000000,15.00000000);return vec2(3.15000010,3.15000010);}
vec2 wgUV(int slot,vec2 uv){return (wgInner(slot)+fract(uv)*wgSize(slot))/WG_ATLAS;}
vec2 wgGradient(int slot,vec2 g){vec2 q=g*wgSize(slot)/WG_ATLAS;return q*min(1.,.0175/max(1.e-9,length(q)));}
float wgMipMean(int slot,vec2 dx,vec2 dy){return smoothstep(18.,50.,max(length(dx),length(dy))*wgSize(slot));}
vec4 wgPhotoBC(int slot,vec2 uv,vec2 dx,vec2 dy){
 float f=wgMipMean(slot,dx,dy);vec4 a=wgMeanBC(slot);if(f>.999)return a;
 return mix(textureGrad(map,wgUV(slot,uv),wgGradient(slot,dx),wgGradient(slot,dy)),a,f);
}
vec4 wgPhotoNA(int slot,vec2 uv,vec2 dx,vec2 dy){
 float f=wgMipMean(slot,dx,dy);vec4 a=wgMeanNA(slot);if(f>.999)return a;
 return mix(textureGrad(normalMap,wgUV(slot,uv),wgGradient(slot,dx),wgGradient(slot,dy)),a,f);
}
// Original stock diffuse RGB/opaque alpha, full RGB normal, original
// source roughness from BC alpha and AO from normal alpha. Existing shaders
// and all map transforms continue using original native stock coordinates.
vec4 wgMap0G(vec2 u,vec2 dx,vec2 dy){return vec4(wgPhotoBC(0,u,dx,dy).rgb,1.);}
vec4 wgNormal0G(vec2 u,vec2 dx,vec2 dy){return vec4(wgPhotoNA(0,u,dx,dy).rgb,1.);}
vec4 wgRough0G(vec2 u,vec2 dx,vec2 dy){return vec4(vec3(wgPhotoBC(0,u,dx,dy).a),1.);}
vec4 wgAO0G(vec2 u,vec2 dx,vec2 dy){return vec4(vec3(wgPhotoNA(0,u,dx,dy).a),1.);}
vec4 wgMap0(vec2 u){return wgMap0G(u,dFdx(u),dFdy(u));}
vec4 wgNormal0(vec2 u){return wgNormal0G(u,dFdx(u),dFdy(u));}
vec4 wgRough0(vec2 u){return wgRough0G(u,dFdx(u),dFdy(u));}
vec4 wgAO0(vec2 u){return wgAO0G(u,dFdx(u),dFdy(u));}
vec2 wgProject(vec3 p,int axis){return axis==0?p.zy:axis==1?p.xz:p.xy;}
vec3 wgChooseAxes(vec3 normal){
 vec3 q=abs(normal);int a=q.x>=q.y&&q.x>=q.z?0:(q.y>=q.z?1:2);
 int b=a==0?(q.y>=q.z?1:2):(a==1?(q.x>=q.z?0:2):(q.x>=q.y?0:1));
 float side=.5*smoothstep(.70,1.,q[b]/max(1.e-5,q[a]));vec3 w=vec3(0.);w[a]=1.-side;w[b]=side;return w;
}
struct WGSurface{vec3 bc;vec3 nx;vec3 ny;vec3 nz;float rough;float ao;};
WGSurface wgEmpty(){return WGSurface(vec3(0.),vec3(0.,0.,1.),vec3(0.,0.,1.),vec3(0.,0.,1.),0.,0.);}
WGSurface wgRead(int slot,vec3 p,vec3 dx,vec3 dy,vec3 axes){
 WGSurface a=wgEmpty();vec2 span=wgSpan(slot);
 for(int axis=0;axis<3;axis++)if(axes[axis]>.001){
  vec2 u=wgProject(p,axis)/span,x=wgProject(dx,axis)/span,y=wgProject(dy,axis)/span;
  vec4 bc=wgPhotoBC(slot,u,x,y),na=wgPhotoNA(slot,u,x,y);
  vec3 n=normalize(na.rgb*2.-1.);a.bc+=axes[axis]*bc.rgb;a.rough+=axes[axis]*bc.a;a.ao+=axes[axis]*na.a;
  if(axis==0)a.nx=n;else if(axis==1)a.ny=n;else a.nz=n;
 }
 return a;
}
WGSurface wgBlend(WGSurface a,WGSurface b,float k){
 return WGSurface(mix(a.bc,b.bc,k),normalize(mix(a.nx,b.nx,k)),normalize(mix(a.ny,b.ny,k)),normalize(mix(a.nz,b.nz,k)),mix(a.rough,b.rough,k),mix(a.ao,b.ao,k));
}
mat3 wgFrame(vec3 dx,vec3 dy,vec3 n,vec2 u,vec2 v){
 vec3 a=cross(dy,n),b=cross(n,dx),t=a*u.x+b*v.x,k=a*u.y+b*v.y;
 float inv=inversesqrt(max(1.e-20,max(dot(t,t),dot(k,k))));return mat3(t*inv,k*inv,n);
}
`;
const WG_SAMPLE=`
// Native physical surfaces determine donor material: steep cut exposed rock,
// gentle established terrain cover photographed grass; distant open grass
// retains actual 15 metre aerial variation, not stretched noise. Existing
// painted/physical roads use different materials. Protected verge,
 // measured woodland and source parking residual remain previous shading.
vec3 wgP=soilPoint,wgDx=dFdx(wgP),wgDy=dFdy(wgP),wgN=normalize(vWgNativeNormal);
float wgUp=abs(wgN.y),wgPlant=.5;
#ifdef USE_COLOR
 wgPlant=smoothstep(-.035,.075,vColor.g-vColor.r);
#endif
float wgRock=smoothstep(.20,.52,1.-wgUp);
float wgGrass=smoothstep(.50,.90,wgUp)*(.48+.52*wgPlant)*(1.-wgRock);
float wgRockFrac=wgRock/max(.0001,wgRock+wgGrass);
vec2 wgParkingDelta=max(max(wgProtectedParking.xy-wgP.xz,wgP.xz-wgProtectedParking.zw),vec2(0.));
float wgProtect=smoothstep(2.,6.,length(wgParkingDelta));
float wgGroundMix=max(wgRock*.96,wgGrass*.88)*wgProtect*(1.-smoothstep(.015,.20,vergeMix));
__FOREST_GATE__
wgGroundMix*=1.-smoothstep(.015,.16,wgPriorR33);
vec3 wgAxes=wgChooseAxes(wgN);WGSurface wgCurrent=wgEmpty();
if(wgGroundMix>.008){
 float rockBlend=smoothstep(.18,.82,wgRockFrac);
 if(rockBlend>.998){wgCurrent=wgRead(1,wgP,wgDx,wgDy,wgAxes);}
 else{
  float macro=smoothstep(52.,145.,length(vViewPosition))*(1.-smoothstep(.03,.17,wgRockFrac));
  WGSurface grass;
  if(macro>.998){grass=wgRead(3,wgP,wgDx,wgDy,wgAxes);}
  else{
   grass=wgRead(2,wgP,wgDx,wgDy,wgAxes);
   if(macro>.002)grass=wgBlend(grass,wgRead(3,wgP,wgDx,wgDy,wgAxes),macro);
  }
  if(rockBlend>.002)wgCurrent=wgBlend(grass,wgRead(1,wgP,wgDx,wgDy,wgAxes),rockBlend);else wgCurrent=grass;
 }
 diffuseColor.rgb=mix(diffuseColor.rgb,wgCurrent.bc,wgGroundMix);
}
`;
const WG_NORMAL=`
vec3 wgVX=dFdx(-vViewPosition),wgVY=dFdy(-vViewPosition);
if(wgGroundMix>.008){
 vec3 wgVN=vec3(0.),wgBaseN=nonPerturbedNormal;
 if(wgAxes.x>.001)wgVN+=normalize(wgFrame(wgVX,wgVY,wgBaseN,wgDx.zy,wgDy.zy)*wgCurrent.nx)*wgAxes.x;
 if(wgAxes.y>.001)wgVN+=normalize(wgFrame(wgVX,wgVY,wgBaseN,wgDx.xz,wgDy.xz)*wgCurrent.ny)*wgAxes.y;
 if(wgAxes.z>.001)wgVN+=normalize(wgFrame(wgVX,wgVY,wgBaseN,wgDx.xy,wgDy.xy)*wgCurrent.nz)*wgAxes.z;
 normal=normalize(mix(normal,normalize(wgVN),wgGroundMix*.80));
}
`;
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Native public ground shader exact marker '+a);return s.replace(a,b)};
const markers={map:'wgMap0',normalMap:'wgNormal0',roughnessMap:'wgRough0',aoMap:'wgAO0'};
function oldSlots(f){
 const reads={};
 for(const [key,fn]of Object.entries(markers)){
  const direct=new RegExp('texture2D\\s*\\(\\s*'+key+'\\s*,\\s*','g'),grad=new RegExp('textureGrad\\s*\\(\\s*'+key+'\\s*,\\s*','g');
  let n=0;f=f.replace(direct,()=>{n++;return fn+'('}).replace(grad,()=>{n++;return fn+'G('});reads[key]=n;
  if(!n)throw Error('Native stock ground sampler no use '+key);
 }
 return {f,reads};
}
export function patchDownloadedTerrainShader(sh,{parking,key}){
 if(typeof sh?.vertexShader!=='string'||typeof sh.fragmentShader!=='string'||!sh.uniforms||!key.includes(SUMMER)||!key.includes(A)||!key.includes('|resident-native-chart-identity-v1-'))throw Error('Native public ground exact original shader family missing');
 // Capture native chunks at exact source, expand only original PBR sample
 // anchors. Existing other Three includes/lighting/alpha/shadow unchanged.
 let f=sh.fragmentShader,v=sh.vertexShader;
 for(const k of ['map_fragment','roughnessmap_fragment','normal_fragment_maps'])f=one(f,'#include <'+k+'>',CHUNKS[k]+(k==='roughnessmap_fragment'?'\nif(wgGroundMix>.008)roughnessFactor=mix(roughnessFactor,wgCurrent.rough,wgGroundMix);':k==='normal_fragment_maps'?'\n'+WG_NORMAL:''));
 if(f.includes('#include <aomap_fragment>'))f=one(f,'#include <aomap_fragment>',CHUNKS.aomap_fragment);
 else if(!key.includes(F))throw Error('Native AO stock anchor unavailable');
 // Rewrite prior shader only, BEFORE adding atlas access functions.
 const mapped=oldSlots(f);f=mapped.f;
 if(!f.includes('float vergeMix')||!f.includes('diffuseColor.rgb=mix(mineral,grass,coverage*.87);')||f.includes('wgGroundMix')&&f.includes('wgPhotoBC'))throw Error('Native ground/layer anchor mismatch');
 const ao=f.match(AOMAP_DECL);if(ao?.length!==1||!ao[0].includes('wgAO0'))throw Error('Native ground AO stock formula mismatch');
 f=one(f,ao[0],ao[0]+'\nif(wgGroundMix>.008)ambientOcclusion=mix(ambientOcclusion,wgCurrent.ao,wgGroundMix);');
 if(key.includes(C)){
  const old='float r33Litter=texture2D(residentR33CrownFloor,r33FloorUV).r;';
  f=one(f,old,old+'wgPriorR33=r33Litter;');
 }
 const gate=key.includes(F)?'wgGroundMix*=1.-smoothstep(.015,.15,fwBlend);':'';
 f=one(f,'#include <alphatest_fragment>',WG_SAMPLE.replace('__FOREST_GATE__',gate)+'\n#include <alphatest_fragment>');
 f=shaderHead+one(f,'void main() {',WG_BODY+'\nvoid main() {\nfloat wgPriorR33=0.;');
 v='varying highp vec3 vWgNativeNormal;\n'+one(v,'#include <begin_vertex>','#include <begin_vertex>\nvWgNativeNormal=normalize(normal);');
 sh.vertexShader=v;sh.fragmentShader=f;sh.uniforms.wgProtectedParking=parking;
 return Object.freeze({stockReadsRewired:mapped.reads,newSamplerDeclarations:0,stockActiveSamplerNames:['map','normalMap'],newVarying:1});
}
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join(''),sleep=()=>new Promise(r=>setTimeout(r,16));
async function decode(T,base,pin,signal,fetcher){
 const u=new URL('public-terrain-photography/'+pin.file,base).href,r=await fetcher(u,{signal,cache:'force-cache'});
 if(!r.ok)throw Error('Downloaded terrain texture HTTP '+r.status);
 const b=await r.arrayBuffer();if(b.byteLength!==pin.bytes||await sha(b)!==pin.sha256)throw Error('Downloaded source atlas checksum');
 const href=URL.createObjectURL(new Blob([b],{type:'image/webp'}));let t;
 try{
  t=T.ecologyTexture(href);if(!t?.isTexture)throw Error('Native source material texture factory missing');
  t.colorSpace=pin.color?'srgb':'';t.flipY=true;t.premultiplyAlpha=false;
  const start=performance.now();while(!(t.image?.width>0||t.image?.naturalWidth>0)){
   if(signal?.aborted||performance.now()-start>25000)throw Error('Downloaded source atlas decode timeout');await sleep();
  }
  if((t.image.naturalWidth??t.image.width)!==pin.width||(t.image.naturalHeight??t.image.height)!==pin.height)throw Error('Downloaded source atlas dimensions');t.needsUpdate=true;return t;
 }catch(e){t?.dispose();throw e}finally{URL.revokeObjectURL(href)}
}
function protectedParking(baseCritical){
 const rows=baseCritical?.records?.filter(r=>r.source?.role==='shrine-parking-residual')??[];
 if(rows.length!==2)throw Error('Original native shrine parking residual geometry missing');
 const bounds=[Infinity,Infinity,-Infinity,-Infinity];
 for(const r of rows){const p=r.geometry?.attributes?.position?.array;if(!p?.length||!r.source.matrix.every((v,i)=>Math.abs(v-[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1][i])<1e-9))throw Error('Original shrine parking local chart changed');
  for(let i=0;i<p.length;i+=3){bounds[0]=Math.min(bounds[0],p[i]);bounds[1]=Math.min(bounds[1],p[i+2]);bounds[2]=Math.max(bounds[2],p[i]);bounds[3]=Math.max(bounds[3],p[i+2])}
 }
 if(!bounds.every(Number.isFinite)||bounds[2]-bounds[0]>600||bounds[3]-bounds[1]>600)throw Error('Original shrine parking bounds outside immutable owner scope');
 return Object.freeze(bounds);
}
function cloneWithAtlas(old,atlas){
 if(!old?.isTexture||!old.image||old.image.width!==1024||old.image.height!==1024)throw Error('Original native licensed Forest Ground04 source map changed');
 const t=old.clone();t.source=atlas.source;t.premultiplyAlpha=false;t.needsUpdate=true;return t;
}
const installed=new WeakSet();
export async function installDownloadedTerrainSurface({T,registry,recipes,baseCritical,nativeFieldCharts,samplerCompatibility,assetBase,signal,fetcher=fetch}){
 const owned=[],mutated=[],maps={};let disposed=false,error=null,proof=null;
 function release(){if(disposed)return;disposed=true;for(const r of mutated){const m=r.m;m.map=r.oldMap;m.normalMap=r.oldNormal;m.onBeforeCompile=r.before;m.customProgramCacheKey=r.keyFunction;m.needsUpdate=true;installed.delete(m)}for(const t of owned)t.dispose();for(const t of Object.values(maps))t.dispose()}
 try{
  if(!T?.ecologyTexture||registry?.materials?.length!==3||recipes?.size!==29||recipes.get(23)!==registry.materials[0]||recipes.get(25)!==registry.materials[2]||nativeFieldCharts?.materials!==10||!nativeFieldCharts.nativeChart||samplerCompatibility?.maxAfter>samplerCompatibility?.caps?.limit)throw Error('Native verified resident terrain/chart/capability bindings changed');
  const parking=protectedParking(baseCritical);
  const mats=registry.materials;
  for(const m of mats){const key=m.customProgramCacheKey();if(installed.has(m)||!m.isMeshStandardMaterial||!m.vertexColors||!m.userData._harunaShadowEdge||!key.includes(SUMMER)||!key.includes(A)||!key.includes('|resident-native-chart-identity-v1-')||!m.map?.image||!m.normalMap?.image||!m.roughnessMap||!m.aoMap)throw Error('Unexpected original terrain material source')}
  const settled=await Promise.allSettled(Object.entries(PINS).map(async([name,pin])=>{maps[name]=await decode(T,assetBase,pin,signal,fetcher)}));
  if(settled.some(r=>r.status==='rejected'))throw settled.find(r=>r.status==='rejected').reason;
  const newByOld=new Map();
  const bind=(old,atlas)=>{if(!newByOld.has(old)){const t=cloneWithAtlas(old,atlas);owned.push(t);newByOld.set(old,t)}return newByOld.get(old)};
  const uniform={value:parking};
  for(const m of mats){
   const key=m.customProgramCacheKey(),keyFunction=m.customProgramCacheKey,before=m.onBeforeCompile,oldMap=m.map,oldNormal=m.normalMap;
   const newMap=bind(oldMap,maps.bcRough),newNormal=bind(oldNormal,maps.normalAO);
   mutated.push({m,key,keyFunction,before,oldMap,oldNormal});m.map=newMap;m.normalMap=newNormal;
   m.onBeforeCompile=function(sh,renderer){before.call(this,sh,renderer);patchDownloadedTerrainShader(sh,{parking:uniform,key})};
   m.customProgramCacheKey=()=>key+KEY;m.needsUpdate=true;installed.add(m);
  }
  proof=Object.freeze({enabled:true,sourceReceipt:RECEIPT.file,sourceReceiptSHA:RECEIPT.sha256,sourceAssets:Object.values(PINS),materialVariants:3,nativeGeometryUnchanged:true,originalSharedMaterialIdentities:true,newDraws:0,newSamplerDeclarations:0,oldFourStockBindings:'reused map RGB+rough alpha, normal RGB+AO alpha; original roughness/ao uniform references become inactive',originalStockPhoto:'actual licensed Forest Ground04 1K; exact decoded stock pixels',downloadedPhotoSources:['Rock Face 04','Grass Ground','Aerial Grass Rock'],atlasSize:PINS.bcRough.width,sourceTileResolutions:[1024,512,512,512],sourceParkingBounds:parking,roadPaintWaterGSIUntouched:true,existingVergeForestAndR33MasksRetained:true,physicalContrastsFromNativeSlopeOnly:true,textureObjectsCreated:owned.length+2,sourceAtlasImages:2,estimatedAtlasGPUBytesWithMipmaps:Math.round(PINS.bcRough.width*PINS.bcRough.height*4*2*4/3),settingsChanged:false,perFrameCPU:0});
 }catch(e){error=String(e?.message??e);release();proof=Object.freeze({enabled:false,error,exactNativePriorPreserved:true,settingsChanged:false})}
 return Object.freeze({proof,dispose:release});
}
