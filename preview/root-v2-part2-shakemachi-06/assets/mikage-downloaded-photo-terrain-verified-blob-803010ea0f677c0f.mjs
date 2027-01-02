// Source-only PBR photographs on EXISTING legacy Mikage roadside terrain and
// the two existing Ishi retaining concrete material identities. No terrain,
// road, curb, meshes, contact, tree, lighting, settings or new draw changes.
const BASE='/toge-2004/preview/root-v2-part2-shakemachi-06/assets/';
const GROUND={"bcRough":{"file":"native-public-japan-forest-soil-bc-rough-cc3306f2ef4de189.webp","sha256":"cc3306f2ef4de18966071aa4949c33eef55e233d07d6f85660928bb13aff56b9","bytes":3693912,"width":1664,"height":1664,"rgbaSHA256":"717668b9e096210aad4496d1b1bd60dc1c7be3c69ff658d178d7def375216f51","exactDecodedPixels":true,"color":true},"normalAO":{"file":"native-public-japan-forest-soil-normal-ao-583961d454b15923.webp","sha256":"583961d454b15923c883f85d658916515e7b2f3a95fccfda5823add5db6a3f59","bytes":5353674,"width":1664,"height":1664,"rgbaSHA256":"b0d4848dec92e801ea3e6c3522ff0475c18d092d2813d8cf46fbdf8609c7d7c3","exactDecodedPixels":true,"color":false}},WALL={"bcRough":{"file":"ishi-public-slab-damp-bc-rough-c38fd658a37b71f6.webp","bytes":920332,"sha256":"c38fd658a37b71f66eca74230a073b130537f3595dd1ec8815569e5520d21b19","width":1152,"height":576,"decodedRGBA_SHA256":"1091ed975adea1189b299b7b611facb92f84ed75cd90d8645c93c98e500ca8d4","pixelPackingRoundTripExact":true,"color":true},"normalAO":{"file":"ishi-public-slab-damp-normal-ao-83f3bb6e0b028095.webp","bytes":1084030,"sha256":"83f3bb6e0b02809507a47bdcdafbe5fa02b89a304eea5a037f0702feae2c580b","width":1152,"height":576,"decodedRGBA_SHA256":"0a5e3372cd4573184f647c2d5df30bfbbd4bc73d5d33a899547604c74fc33c7e","pixelPackingRoundTripExact":true,"color":false}};
const RECEIPTS={"ground":"source-receipt-japan-forest-soil-2e32b2d847628896.json","groundSHA":"2e32b2d84762889663f40ca7922bffe51ad6c3d507fdfb16ce71ad3566e75bf4","wall":"source-receipt-d1ec61dea6844034.json","wallSHA":"d1ec61dea684403454ff1ff67936a7717480bf01db0bd5a027dea1d29f2b0e42"};
const GROUND_BODY="\nconst float WG_ATLAS=1664.;\nvec2 wgInner(int slot){if(slot==0)return vec2(32.,608.);if(slot==1)return vec2(1120.,1120.);if(slot==2)return vec2(1120.,544.);if(slot==3)return vec2(32.,32.);if(slot==5)return vec2(1120.,32.);return vec2(0.);}\nfloat wgSize(int slot){if(slot==0)return 1024.;if(slot==1)return 512.;if(slot==2)return 512.;if(slot==3)return 512.;if(slot==5)return 448.;return 1024.;}\nvec4 wgMeanBC(int slot){if(slot==0)return vec4(0.15166628,0.10779025,0.06326026,0.90467977);if(slot==1)return vec4(0.09658538,0.06797187,0.04290146,0.95785466);if(slot==2)return vec4(0.15755810,0.11855776,0.04876455,0.93669502);if(slot==3)return vec4(0.17010327,0.12231998,0.02745624,0.80877882);if(slot==5)return vec4(0.09888430,0.05866369,0.02811206,0.96051768);return vec4(0.15166628,0.10779025,0.06326026,0.90467977);}\nvec4 wgMeanNA(int slot){if(slot==0)return vec4(0.49455551,0.49959707,0.92295301,0.86339700);if(slot==1)return vec4(0.50512054,0.50360314,0.95349209,0.94685647);if(slot==2)return vec4(0.49984016,0.50008657,0.87968288,0.79784434);if(slot==3)return vec4(0.49906408,0.50049168,0.96235586,0.53542256);if(slot==5)return vec4(0.50114794,0.50082365,0.99488934,0.85931673);return vec4(0.49455551,0.49959707,0.92295301,0.86339700);}\nvec2 wgSpan(int slot){if(slot==0)return vec2(3.15000010,3.15000010);if(slot==1)return vec2(2.00000000,2.00000000);if(slot==2)return vec2(2.50999999,2.50999999);if(slot==3)return vec2(15.00000000,15.00000000);if(slot==5)return vec2(2.00000000,2.00000000);return vec2(3.15000010,3.15000010);}\nvec2 wgUV(int slot,vec2 uv){return (wgInner(slot)+fract(uv)*wgSize(slot))/WG_ATLAS;}\nvec2 wgGradient(int slot,vec2 g){vec2 q=g*wgSize(slot)/WG_ATLAS;return q*min(1.,.0175/max(1.e-9,length(q)));}\nfloat wgMipMean(int slot,vec2 dx,vec2 dy){return smoothstep(18.,50.,max(length(dx),length(dy))*wgSize(slot));}\nvec4 wgPhotoBC(int slot,vec2 uv,vec2 dx,vec2 dy){\n float f=wgMipMean(slot,dx,dy);vec4 a=wgMeanBC(slot);if(f>.999)return a;\n return mix(textureGrad(map,wgUV(slot,uv),wgGradient(slot,dx),wgGradient(slot,dy)),a,f);\n}\nvec4 wgPhotoNA(int slot,vec2 uv,vec2 dx,vec2 dy){\n float f=wgMipMean(slot,dx,dy);vec4 a=wgMeanNA(slot);if(f>.999)return a;\n return mix(textureGrad(normalMap,wgUV(slot,uv),wgGradient(slot,dx),wgGradient(slot,dy)),a,f);\n}\n// Original stock diffuse RGB/opaque alpha, full RGB normal, original\n// source roughness from BC alpha and AO from normal alpha. Existing shaders\n// and all map transforms continue using original native stock coordinates.\nvec4 wgMap0G(vec2 u,vec2 dx,vec2 dy){return vec4(wgPhotoBC(0,u,dx,dy).rgb,1.);}\nvec4 wgNormal0G(vec2 u,vec2 dx,vec2 dy){return vec4(wgPhotoNA(0,u,dx,dy).rgb,1.);}\nvec4 wgRough0G(vec2 u,vec2 dx,vec2 dy){return vec4(vec3(wgPhotoBC(0,u,dx,dy).a),1.);}\nvec4 wgAO0G(vec2 u,vec2 dx,vec2 dy){return vec4(vec3(wgPhotoNA(0,u,dx,dy).a),1.);}\nvec4 wgMap0(vec2 u){return wgMap0G(u,dFdx(u),dFdy(u));}\nvec4 wgNormal0(vec2 u){return wgNormal0G(u,dFdx(u),dFdy(u));}\nvec4 wgRough0(vec2 u){return wgRough0G(u,dFdx(u),dFdy(u));}\nvec4 wgAO0(vec2 u){return wgAO0G(u,dFdx(u),dFdy(u));}\nvec2 wgProject(vec3 p,int axis){return axis==0?p.zy:axis==1?p.xz:p.xy;}\nvec3 wgChooseAxes(vec3 normal){\n vec3 q=abs(normal);int a=q.x>=q.y&&q.x>=q.z?0:(q.y>=q.z?1:2);\n int b=a==0?(q.y>=q.z?1:2):(a==1?(q.x>=q.z?0:2):(q.x>=q.y?0:1));\n float side=.5*smoothstep(.70,1.,q[b]/max(1.e-5,q[a]));vec3 w=vec3(0.);w[a]=1.-side;w[b]=side;return w;\n}\nstruct WGSurface{vec3 bc;vec3 nx;vec3 ny;vec3 nz;float rough;float ao;};\nWGSurface wgEmpty(){return WGSurface(vec3(0.),vec3(0.,0.,1.),vec3(0.,0.,1.),vec3(0.,0.,1.),0.,0.);}\nWGSurface wgRead(int slot,vec3 p,vec3 dx,vec3 dy,vec3 axes){\n WGSurface a=wgEmpty();vec2 span=wgSpan(slot);\n for(int axis=0;axis<3;axis++)if(axes[axis]>.001){\n  vec2 u=wgProject(p,axis)/span,x=wgProject(dx,axis)/span,y=wgProject(dy,axis)/span;\n  vec4 bc=wgPhotoBC(slot,u,x,y),na=wgPhotoNA(slot,u,x,y);\n  vec3 n=normalize(na.rgb*2.-1.);a.bc+=axes[axis]*bc.rgb;a.rough+=axes[axis]*bc.a;a.ao+=axes[axis]*na.a;\n  if(axis==0)a.nx=n;else if(axis==1)a.ny=n;else a.nz=n;\n }\n return a;\n}\nWGSurface wgBlend(WGSurface a,WGSurface b,float k){\n return WGSurface(mix(a.bc,b.bc,k),normalize(mix(a.nx,b.nx,k)),normalize(mix(a.ny,b.ny,k)),normalize(mix(a.nz,b.nz,k)),mix(a.rough,b.rough,k),mix(a.ao,b.ao,k));\n}\nmat3 wgFrame(vec3 dx,vec3 dy,vec3 n,vec2 u,vec2 v){\n vec3 a=cross(dy,n),b=cross(n,dx),t=a*u.x+b*v.x,k=a*u.y+b*v.y;\n float inv=inversesqrt(max(1.e-20,max(dot(t,t),dot(k,k))));return mat3(t*inv,k*inv,n);\n}\n";
const keyGround='|mikage-downloaded-earth-photo-v2-grazing-'+RECEIPTS.groundSHA.slice(0,12);
const keyWall='|mikage-downloaded-cast-photo-v1-'+RECEIPTS.wallSHA.slice(0,12);
const state={groundReady:false,wallReady:false,groundInstalled:0,wallInstalled:0,groundError:null,wallError:null,sharedAtlasClones:0,sourceOnly:true,settingsChanged:false,geometryChanges:0,drawsAdded:0,addedSamplerDeclarations:0};
export function mikagePhotoDiagnostics(){return Object.freeze({...state,groundReceipt:RECEIPTS.ground,wallReceipt:RECEIPTS.wall,verifiedGroundAssets:Object.values(GROUND).map(v=>({file:v.file,sha256:v.sha256,bytes:v.bytes})),verifiedWallAssets:Object.values(WALL).map(v=>({file:v.file,sha256:v.sha256,bytes:v.bytes}))})}
const sha=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join(''),sleep=()=>new Promise(r=>setTimeout(r,16));
async function loadPhoto({bw,pin,dir,fetcher,signal}){
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,28000);let t=null;
 if(signal?.aborted)ctrl.abort();else signal?.addEventListener('abort',abort,{once:true});
 try{
  const path=BASE+dir+pin.file,r=await fetcher(path,{signal:ctrl.signal,cache:'force-cache'});
  if(!r.ok)throw Error('Public source texture HTTP '+r.status);
  const b=await r.arrayBuffer();if(b.byteLength!==pin.bytes||await sha(b)!==pin.sha256)throw Error('Public source photo checksum '+pin.file);
  // Native bw direct absolute URL, same source cache for both world regions.
  t=bw(path,!!pin.color,1,1,b);if(!t?.isTexture)throw Error('Native source texture factory unavailable');
  t.colorSpace=pin.color?'srgb':'';t.flipY=true;t.premultiplyAlpha=false;
  const start=performance.now();while(!(t.image?.width>0||t.image?.naturalWidth>0)){
   if(ctrl.signal.aborted||performance.now()-start>25000)throw Error('Public source decode timeout '+pin.file);await sleep();
  }
  if((t.image.naturalWidth??t.image.width)!==pin.width||(t.image.naturalHeight??t.image.height)!==pin.height)throw Error('Public source dimensions '+pin.file);
  t.needsUpdate=true;return t;
 }catch(e){t?.dispose?.();throw e}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
async function loadPair({bw,pins,dir,fetcher,signal}){
 const done=await Promise.allSettled(Object.entries(pins).map(async([key,pin])=>[key,await loadPhoto({bw,pin,dir,fetcher,signal})]));
 if(done.some(x=>x.status==='rejected')){for(const x of done)if(x.status==='fulfilled')x.value[1].dispose();throw done.find(x=>x.status==='rejected').reason}
 return Object.freeze(Object.fromEntries(done.map(x=>x.value)));
}
export async function prepareMikagePhotoSources(bw,{fetcher=fetch,signal}={}){
 if(typeof bw!=='function')throw Error('Native source image loader required');
 const [a,b]=await Promise.allSettled([
  loadPair({bw,pins:GROUND,dir:'public-terrain-photography/',fetcher,signal}),
  loadPair({bw,pins:WALL,dir:'public-mikage-walls/',fetcher,signal})
 ]);
 const ground=a.status==='fulfilled'?a.value:null,wall=b.status==='fulfilled'?b.value:null;
 state.groundReady=!!ground;state.wallReady=!!wall;state.groundError=ground?null:String(a.reason?.message??a.reason);state.wallError=wall?null:String(b.reason?.message??b.reason);
 return Object.freeze({ground,wall,shareGround(file,color){
  if(!ground)return null;
  for(const [k,pin]of Object.entries(GROUND))if((pin.file===file||{"bcRough":"native-public-bc-rough-9b3f987709920b99.webp","normalAO":"native-public-normal-ao-983ae5082820f32c.webp"}[k]===file)&&!!pin.color===!!color){
   // Independent Texture object, same actual loaded image Source and sampler
   // state. Native texture allocator deduplicates by Source+GPU parameters.
   const t=ground[k].clone();t.needsUpdate=true;state.sharedAtlasClones++;return t;
  }return null;
 }});
}
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Mikage source shader marker changed '+a);return s.replace(a,b)};
const GROUND_SAMPLE=`
// Actual source geometry normal and its existing local physical context.
// No synthetic grass pigment/class texture. Rock -> original forest soil ->
// downloaded grass photographs; distant established grass uses 15m actual
// aerial photo. Every atlas slot is a licensed real photographic PBR source.
vec3 mkP=vGroundWP,mkDx=dFdx(mkP),mkDy=dFdy(mkP),mkGeom=normalize(vGroundWN),mkAxes=wgChooseAxes(mkGeom);
float mkUp=abs(mkGeom.y),steep=1.-mkUp,moist=clamp(vGroundEcology.y,0.,1.);
float mkCover=clamp((mkUp-.25)*1.36-.27*clamp(vGroundEcology.x,0.,1.)+.11*(moist-.45),0.,1.);
float stone=1.-smoothstep(.035,.49,mkCover),mkGreen=smoothstep(.50,.94,mkCover);
WGSurface mkSurface=wgEmpty();
if(mkCover<.5){
 if(stone>.998)mkSurface=wgRead(1,mkP,mkDx,mkDy,mkAxes);
 else{mkSurface=wgRead(0,mkP,mkDx,mkDy,mkAxes);if(stone>.002)mkSurface=wgBlend(mkSurface,wgRead(1,mkP,mkDx,mkDy,mkAxes),stone);}
}else if(mkGreen>.96){
 // A low driver eye sees this physical 2.51m photograph at grazing incidence.
 // Match the actual texture footprint, not just distance: avoid falling into
 // a constant source mean when a genuine 15m aerial grass/rock photo still
 // resolves. Existing worn grass donor still used in mixed soil/verge branch.
 // Exactly the prior one/two donor and one/two triplanar axis read budget.
 vec2 mkGrassSpan=wgSpan(2);float mkGrassFootprint=0.;
 if(mkAxes.x>.001)mkGrassFootprint=max(mkGrassFootprint,max(length(mkDx.zy/mkGrassSpan),length(mkDy.zy/mkGrassSpan)));
 if(mkAxes.y>.001)mkGrassFootprint=max(mkGrassFootprint,max(length(mkDx.xz/mkGrassSpan),length(mkDy.xz/mkGrassSpan)));
 if(mkAxes.z>.001)mkGrassFootprint=max(mkGrassFootprint,max(length(mkDx.xy/mkGrassSpan),length(mkDy.xy/mkGrassSpan)));
 mkGrassFootprint*=wgSize(2);
 float macro=max(smoothstep(45.,140.,length(vViewPosition)),smoothstep(14.,42.,mkGrassFootprint));
 if(macro>.998)mkSurface=wgRead(3,mkP,mkDx,mkDy,mkAxes);
 else{mkSurface=wgRead(2,mkP,mkDx,mkDy,mkAxes);if(macro>.002)mkSurface=wgBlend(mkSurface,wgRead(3,mkP,mkDx,mkDy,mkAxes),macro);}
}else{
 mkSurface=wgRead(0,mkP,mkDx,mkDy,mkAxes);if(mkGreen>.002)mkSurface=wgBlend(mkSurface,wgRead(2,mkP,mkDx,mkDy,mkAxes),mkGreen);
}
// Preserve the previous root geology's physical rain-film family, using
// the same native rain scalar and actual local moisture/steepness.
float groundWet=clamp(rootSlopeWater*(.55+.45*moist)*(1.-.35*steep),0.,1.);
diffuseColor.rgb=mkSurface.bc*(1.-groundWet*mix(.36,.19,stone));
`;
const GROUND_SAMPLE_HUMID=`
// Actual source geometry normal and its existing local physical context.
// No synthetic grass pigment/class texture. Rock -> original forest soil ->
// downloaded grass photographs; distant established grass uses 15m actual
// aerial photo. Every atlas slot is a licensed real photographic PBR source.
vec3 mkP=vGroundWP,mkDx=dFdx(mkP),mkDy=dFdy(mkP),mkGeom=normalize(vGroundWN),mkAxes=wgChooseAxes(mkGeom);
float mkUp=abs(mkGeom.y),steep=1.-mkUp,moist=clamp(vGroundEcology.y,0.,1.);
float mkCover=clamp((mkUp-.25)*1.36-.27*clamp(vGroundEcology.x,0.,1.)+.11*(moist-.45),0.,1.);
float stone=1.-smoothstep(.035,.49,mkCover),mkGreen=smoothstep(.50,.94,mkCover);
WGSurface mkSurface=wgEmpty();
float humid=smoothstep(18.,65.,vGroundLateral)*smoothstep(.38,.52,moist)*(1.-smoothstep(.12,.50,clamp(vGroundEcology.x,0.,1.)))*smoothstep(.47,.60,mkCover);
if(humid>.998){mkSurface=wgRead(5,mkP,mkDx,mkDy,mkAxes);}
else{
if(mkCover<.5){
 if(stone>.998)mkSurface=wgRead(1,mkP,mkDx,mkDy,mkAxes);
 else{mkSurface=wgRead(0,mkP,mkDx,mkDy,mkAxes);if(stone>.002)mkSurface=wgBlend(mkSurface,wgRead(1,mkP,mkDx,mkDy,mkAxes),stone);}
}else if(mkGreen>.96){
 // A low driver eye sees this physical 2.51m photograph at grazing incidence.
 // Match the actual texture footprint, not just distance: avoid falling into
 // a constant source mean when a genuine 15m aerial grass/rock photo still
 // resolves. Existing worn grass donor still used in mixed soil/verge branch.
 // Exactly the prior one/two donor and one/two triplanar axis read budget.
 vec2 mkGrassSpan=wgSpan(2);float mkGrassFootprint=0.;
 if(mkAxes.x>.001)mkGrassFootprint=max(mkGrassFootprint,max(length(mkDx.zy/mkGrassSpan),length(mkDy.zy/mkGrassSpan)));
 if(mkAxes.y>.001)mkGrassFootprint=max(mkGrassFootprint,max(length(mkDx.xz/mkGrassSpan),length(mkDy.xz/mkGrassSpan)));
 if(mkAxes.z>.001)mkGrassFootprint=max(mkGrassFootprint,max(length(mkDx.xy/mkGrassSpan),length(mkDy.xy/mkGrassSpan)));
 mkGrassFootprint*=wgSize(2);
 float macro=max(smoothstep(45.,140.,length(vViewPosition)),smoothstep(14.,42.,mkGrassFootprint));
 if(macro>.998)mkSurface=wgRead(3,mkP,mkDx,mkDy,mkAxes);
 else{mkSurface=wgRead(2,mkP,mkDx,mkDy,mkAxes);if(macro>.002)mkSurface=wgBlend(mkSurface,wgRead(3,mkP,mkDx,mkDy,mkAxes),macro);}
}else{
 mkSurface=wgRead(0,mkP,mkDx,mkDy,mkAxes);if(mkGreen>.002)mkSurface=wgBlend(mkSurface,wgRead(2,mkP,mkDx,mkDy,mkAxes),mkGreen);
}
if(humid>.002)mkSurface=wgBlend(mkSurface,wgRead(5,mkP,mkDx,mkDy,mkAxes),humid);
}
// Preserve the previous root geology's physical rain-film family, using
// the same native rain scalar and actual local moisture/steepness.
float groundWet=clamp(rootSlopeWater*(.55+.45*moist)*(1.-.35*steep),0.,1.);
diffuseColor.rgb=mkSurface.bc*(1.-groundWet*mix(.36,.19,stone));
`;
const GROUND_NORMAL=`
vec3 mkBaseN=normal,mkVx=dFdx(-vViewPosition),mkVy=dFdy(-vViewPosition),mkNormal=vec3(0.);
float waterSmooth=1.-groundWet*.25;
mkSurface.nx.xy*=waterSmooth;mkSurface.ny.xy*=waterSmooth;mkSurface.nz.xy*=waterSmooth;
if(mkAxes.x>.001)mkNormal+=normalize(wgFrame(mkVx,mkVy,mkBaseN,mkDx.zy,mkDy.zy)*mkSurface.nx)*mkAxes.x;
if(mkAxes.y>.001)mkNormal+=normalize(wgFrame(mkVx,mkVy,mkBaseN,mkDx.xz,mkDy.xz)*mkSurface.ny)*mkAxes.y;
if(mkAxes.z>.001)mkNormal+=normalize(wgFrame(mkVx,mkVy,mkBaseN,mkDx.xy,mkDy.xy)*mkSurface.nz)*mkAxes.z;
normal=normalize(mkNormal);
`;
const GROUND_AO=`
float groundAO=mix(1.,mkSurface.ao,.72);reflectedLight.indirectDiffuse*=computeMultiBounceOcclusion(groundAO,material.diffuseContribution);
reflectedLight.indirectSpecular*=computeMultiBounceOcclusion(computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),groundAO,material.roughness),material.specularColorBlended);
`;
export function installMikageDownloadedGround(stock,rain,photoSources,oldFactory,humidForest=false){
 if(typeof oldFactory!=='function'||!stock?.isMeshStandardMaterial)throw Error('Original legacy ground material factory missing');
 // Execute exact previous native vw constructor FIRST, preserving its global
 // rootSlopeRainRef side effect for untouched gE distant hillside material and
 // actual original fallback. Capture the real native stock callback before vw.
 const prior=stock.onBeforeCompile,baseKey=stock.customProgramCacheKey(),m=oldFactory(stock,rain);
 const photos=photoSources?.ground;if(!photos)return m;
 if(m!==stock||!m.customProgramCacheKey().includes('|haruna-geology-actual-v1')||m.vertexColors!==false||!photos.bcRough?.isTexture||!photos.normalAO?.isTexture||!rain||typeof rain.value!=='number')throw Error('Original Mikage licensed geology material identity changed');
 m.map=photos.bcRough;m.normalMap=photos.normalAO;m.userData.mikageDownloadedGround=true;
 m.onBeforeCompile=function(sh,renderer){
  prior.call(this,sh,renderer);
  sh.uniforms.rootSlopeWater=rain;
  sh.vertexShader='attribute vec2 localGround;varying vec2 vGroundEcology;varying vec3 vGroundWP,vGroundWN;\n'+once(sh.vertexShader,'#include <begin_vertex>','#include <begin_vertex>\nvGroundEcology=localGround;vGroundWP=(modelMatrix*vec4(position,1.)).xyz;vGroundWN=normalize(mat3(modelMatrix)*normal);');
  if(humidForest)sh.vertexShader='attribute float groundLateral;varying float vGroundLateral;\n'+once(sh.vertexShader,'#include <begin_vertex>','#include <begin_vertex>\nvGroundLateral=groundLateral;');
  let f=(humidForest?'varying float vGroundLateral;\n':'')+sh.fragmentShader;
  f=once(f,'#include <map_fragment>',humidForest?GROUND_SAMPLE_HUMID:GROUND_SAMPLE);
  f=once(f,'#include <color_fragment>','');
  f=once(f,'#include <roughnessmap_fragment>','float roughnessFactor=clamp(mix(mkSurface.rough,mix(.43,.32,stone),groundWet),.16,1.);');
  f=once(f,'#include <normal_fragment_maps>',GROUND_NORMAL);
  f=once(f,'#include <aomap_fragment>',GROUND_AO);
  sh.fragmentShader='uniform float rootSlopeWater;varying vec2 vGroundEcology;varying vec3 vGroundWP,vGroundWN;\n'+once(f,'void main() {',GROUND_BODY+'\nvoid main() {');
 };
 m.customProgramCacheKey=()=>baseKey+keyGround+(humidForest?"|world-lateral-japan-soil-source":"");m.needsUpdate=true;state.groundInstalled++;
 m.userData.mikagePhotoSourceReceipt=RECEIPTS.groundSHA;m.userData.humidForestSource=humidForest;
 // Source restoration callback closure is never serialized, and no geometry
 // source is changed. No texture declarations added; actual shader binds map
 // and normalMap only, not old rootSlopeBC/PBR/Class/chart samplers.
 return m;
}
export function mikagePhotoWallRecipes(photoSources){
 const w=photoSources?.wall;if(!w)return null;
 return [2,1.805].map(metres=>({metres,map:w.bcRough,normalMap:w.normalAO,roughnessMap:w.bcRough}));
}
const WALL_HEAD=`
vec4 mkWallMeanBC(int slot){if(slot==0)return vec4(0.20412805,0.18584332,0.16062641,0.86216079);return vec4(0.17298767,0.14034682,0.10937087,0.66360764);}
vec4 mkWallMeanNA(int slot){if(slot==0)return vec4(0.49981793,0.49892119,0.98627213,0.96092004);return vec4(0.50256057,0.50265638,0.96237322,0.94221968);}
vec2 mkWallSpan(int slot){if(slot==0)return vec2(2.10231590,2.10231590);return vec2(2.00000000,2.00000000);}
vec2 mkWallAtlas(int slot,vec2 uv){return (vec2(float(slot)*576.+32.,32.)+fract(uv)*512.)/vec2(1152.,576.);}
vec2 mkWallGrad(vec2 d){vec2 w=d*512.;w*=min(1.,28./max(1.e-9,length(w)));return w/vec2(1152.,576.);}
float mkWallLOD(vec2 dx,vec2 dy){return smoothstep(18.,50.,max(length(dx),length(dy))*512.);}
vec4 mkWallBC(int slot,vec2 u,vec2 dx,vec2 dy){
 float z=mkWallLOD(dx,dy);vec4 a=mkWallMeanBC(slot);if(z>.999)return a;
 return mix(textureGrad(map,mkWallAtlas(slot,u),mkWallGrad(dx),mkWallGrad(dy)),a,z);
}
vec4 mkWallNA(int slot,vec2 u,vec2 dx,vec2 dy){
 float z=mkWallLOD(dx,dy);vec4 a=mkWallMeanNA(slot);if(z>.999)return a;
 return mix(textureGrad(normalMap,mkWallAtlas(slot,u),mkWallGrad(dx),mkWallGrad(dy)),a,z);
}
`;
const WALL_SAMPLE=`
// Original native CT geometry UV still station and actual height / old span;
// only the photographic donor is sampled in its own physical metre scale.
// Cast slab formwork + photographed damp concrete where native runoff
// already supports moisture. No fabricated geometry, stains, holes or seam.
vec2 mkWallP=vMapUv*mkWallOldSpan,mkWallDx=dFdx(mkWallP),mkWallDy=dFdy(mkWallP);
float mkWallDamp=mkWallDampStrength*smoothstep(.23,.75,vCutRun)*(1.-smoothstep(.18,1.30,mkWallP.y));
vec2 mkWallS0=mkWallSpan(0);
vec4 mkWallColor=mkWallBC(0,mkWallP/mkWallS0,mkWallDx/mkWallS0,mkWallDy/mkWallS0),mkWallNormal=mkWallNA(0,mkWallP/mkWallS0,mkWallDx/mkWallS0,mkWallDy/mkWallS0);
if(mkWallDamp>.005){
 vec2 mkWallS1=mkWallSpan(1);
 mkWallColor=mix(mkWallColor,mkWallBC(1,mkWallP/mkWallS1,mkWallDx/mkWallS1,mkWallDy/mkWallS1),mkWallDamp);
 mkWallNormal=mix(mkWallNormal,mkWallNA(1,mkWallP/mkWallS1,mkWallDx/mkWallS1,mkWallDy/mkWallS1),mkWallDamp);
}
diffuseColor.rgb*=mkWallColor.rgb;
`;
const WALL_AO=`
float mkWallOcclusion=mix(1.,mkWallNormal.a,.70);
reflectedLight.indirectDiffuse*=computeMultiBounceOcclusion(mkWallOcclusion,material.diffuseContribution);
reflectedLight.indirectSpecular*=computeMultiBounceOcclusion(computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),mkWallOcclusion,material.roughness),material.specularColorBlended);
`;
export function installMikageDownloadedWall(m,pour,chunks,photoSources){
 if(!photoSources?.wall)return m;
 const w=photoSources.wall;
 if(!m?.isMeshStandardMaterial||m.name!=='Haruna scanned concrete pour '+(pour+1)||m.map!==w.bcRough||m.normalMap!==w.normalAO||m.roughnessMap!==w.bcRough||!m.vertexColors||![0,1].includes(pour)||typeof chunks?.normal_fragment_maps!=='string'||typeof chunks?.aomap_fragment!=='string')throw Error('Original native Ishi wall photo material identity changed');
 const old=m.onBeforeCompile,key=m.customProgramCacheKey();
 // Direct photographed albedo already contains its reflectance; remove the
 // former generic gray material pigment multiplier, retain original actual
 // native per-vertex wall shade and applied physical wet/runoff response.
 m.color.setRGB(1,1,1);
 m.onBeforeCompile=function(sh,renderer){
  old.call(this,sh,renderer);
  if(!sh.uniforms.cutWet||!sh.vertexShader.includes('vCutRun=runoff;')||!sh.fragmentShader.includes('float film = clamp(vCutRun'))throw Error('Original native Ishi wet/shadow source callback changed');
  sh.uniforms.mkWallOldSpan={value:pour===0?2:1.805};
  sh.uniforms.mkWallDampStrength={value:pour===0?.62:.42};
  let f=sh.fragmentShader;
  f=once(f,'#include <map_fragment>',WALL_SAMPLE);
  f=once(f,'#include <roughnessmap_fragment>','float roughnessFactor=roughness*mkWallColor.a;');
  const sampled=/texture2D\s*\(\s*normalMap\s*,\s*vNormalMapUv\s*\)/g;
  const n=chunks.normal_fragment_maps;if([...n.matchAll(sampled)].length<1)throw Error('Original Ishi tangent normal source anchor missing');
  f=once(f,'#include <normal_fragment_maps>',n.replace(sampled,'vec4(mkWallNormal.rgb,1.)'));
  f=once(f,'#include <aomap_fragment>',chunks.aomap_fragment+'\n'+WALL_AO);
  sh.fragmentShader='uniform float mkWallOldSpan,mkWallDampStrength;\n'+once(f,'void main() {',WALL_HEAD+'\nvoid main() {');
 };
 m.customProgramCacheKey=()=>key+keyWall+'/'+pour;m.needsUpdate=true;m.userData.mikageDownloadedWall=true;m.userData.mikagePhotoSourceReceipt=RECEIPTS.wallSHA;state.wallInstalled++;
 return m;
}
