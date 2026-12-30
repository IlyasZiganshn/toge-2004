// Existing Ishi cast concrete face only. Two native CC0 age scans and the
// already-loaded CC0 concrete moss source, orientation in metres of actual
// authored station/height. No new surface geometry, fake grating/weep holes,
// extra draws, global lighting or collision changes.
const HEAD=`
uniform sampler2D iwAgeBC,iwAgeNormal,iwAgePacked,iwMossBC,iwMossNormal,iwMossRough;
uniform float iwBaseMetres,iwAlternateMetres,iwPour;
varying vec2 vIshiMetres;
float iwHash(float f){return fract(sin(f*12.9898+78.233)*43758.5453);}
`;
const MAP=`
vec3 iwNativeTint=diffuseColor.rgb;
#include <map_fragment>
// Native coordinates: station in world metres, height above actual contact.
float iwS=vIshiMetres.x,iwH=max(0.,vIshiMetres.y);
// Existing native runoff is tied to the authored 8m pour line s=4+8k and
// bottom of the wall. Relative age varies from pour to pour without repainting
// a solid brown patch. The alternate donor supplies actual form/pit structure.
float iwSection=(iwS-4.)/8.,iwID=floor(iwSection),iwLocal=fract(iwSection);
float iwMacro=mix(iwHash(iwID+13.),iwHash(iwID+14.),smoothstep(.06,.94,iwLocal));
float iwWeather=smoothstep(.18,.79,.54*iwMacro+.27*vCutRun+.19*(.5+.5*sin(iwS*.093+iwH*.56)));
// Pour 2 is the native very smooth bright donor, use some true rough age 006.
// Pour 1 remains genuinely older, with only subtle clean/consolidated areas.
float iwBlend=iwPour>.5?.12+.46*iwWeather:.07+.22*(1.-iwWeather);
// Guard finite control course. Ignore negative/endless compatibility cells.
float iwScope=smoothstep(0.,4.,iwS)*(1.-smoothstep(2042.,2048.,iwS));iwBlend*=iwScope;
vec2 iwMetric=vIshiMetres,iwDx=dFdx(iwMetric),iwDy=dFdy(iwMetric);
vec2 iwAgeUV=iwMetric/iwAlternateMetres+vec2(.32*iwHash(iwID+3.),.21*iwHash(iwID+29.));
vec2 iwAgeDX=iwDx/iwAlternateMetres,iwAgeDY=iwDy/iwAlternateMetres;
vec4 iwAlternatePack=vec4(1.);
if(iwBlend>.001){
 vec3 oldScan=textureGrad(iwAgeBC,iwAgeUV,iwAgeDX,iwAgeDY).rgb;
 iwAlternatePack=textureGrad(iwAgePacked,iwAgeUV,iwAgeDX,iwAgeDY);
 diffuseColor.rgb=mix(diffuseColor.rgb,iwNativeTint*oldScan,iwBlend);
}
// Subtle cast-construction line at the actual pre-existing 8m runoff phase.
// The footprint-integrated mm/cm tonal hairline fades away before aliasing.
float iwSignedJoint=mod(iwS,8.)-4.;float iwAA=max(.004,fwidth(iwS));
float iwJoint=(1.-smoothstep(max(0.,.014-iwAA*.5),.029+iwAA*.5,abs(iwSignedJoint)))*min(1.,.026/max(.026,iwAA))*iwScope;
diffuseColor.rgb*=1.-.16*iwJoint;
// Rooted clinging moss confined to the damp lower edge (no simulated floating
// plants or fake holes). Existing Rob Tuytel Concrete Moss scan = 3 metres.
float iwMoss=0.;float iwMossR=.93;vec2 iwMossUV=iwMetric/3.+vec2(.17,.09);
float iwRoot=(1.-smoothstep(.07,.43,iwH))*smoothstep(.23,.72,vCutRun+.12*iwMacro)*iwScope;
if(iwRoot>.003){
 vec3 moss=textureGrad(iwMossBC,iwMossUV,iwDx/3.,iwDy/3.).rgb;
 float green=max(0.,moss.g-max(moss.b*1.1,moss.r*.92));
 float colony=smoothstep(.003,.033,green)*smoothstep(.025,.090,moss.g);
 iwMoss=iwRoot*(.12+.53*colony)*.72;
 if(iwMoss>.001){
  iwMossR=textureGrad(iwMossRough,iwMossUV,iwDx/3.,iwDy/3.).g;
  moss=mix(moss,vec3(dot(moss,vec3(.24,.68,.08))),.22);
  diffuseColor.rgb=mix(diffuseColor.rgb,iwNativeTint*moss,iwMoss);
 }
}
`;
const NORMAL=`
    if(iwBlend>.001){
     vec3 iwAltN=textureGrad(iwAgeNormal,iwAgeUV,iwAgeDX,iwAgeDY).xyz*2.-1.;
     mapN=normalize(mix(mapN,iwAltN,iwBlend));
    }
    if(iwMoss>.001){
     vec3 iwMossN=textureGrad(iwMossNormal,iwMossUV,iwDx/3.,iwDy/3.).xyz*2.-1.;
     mapN=normalize(mix(mapN,iwMossN,iwMoss));
    }
    // Very local seam lip from same physical joint, not displaced geometry.
    float iwLip=exp(-pow((abs(iwSignedJoint)-.022)/.012,2.));
    mapN.x+=sign(iwSignedJoint)*iwLip*.12*(1.-smoothstep(.025,.13,iwAA))*iwScope;
`;
const ROUGH=`
 if(iwBlend>.001)roughnessFactor=mix(roughnessFactor,roughness*iwAlternatePack.g,iwBlend);
 if(iwMoss>.001)roughnessFactor=mix(roughnessFactor,roughness*iwMossR,iwMoss);
`;
const AO=`
 #ifdef USE_ROUGHNESSMAP
 float iwAO=mix(texelRoughness.r,iwAlternatePack.r,iwBlend);
 reflectedLight.indirectDiffuse*=mix(1.,iwAO,.38*iwScope);
 #endif
`;
function once(s,a,b){if(s.split(a).length!==2)throw Error('Native Ishi wall shader anchor changed: '+a);return s.replace(a,b)}
const exactSpan=[2,1.805];
export function installMikageIshiFaceMaterial(stock,own,alternate,moss,nativeNormalChunk,pour){
 if(!stock?.isMeshStandardMaterial||!stock.vertexColors||stock.map!==own?.map||stock.normalMap!==own?.normalMap||stock.roughnessMap!==own?.roughnessMap||exactSpan[pour]!==own.metres||exactSpan[1-pour]!==alternate?.metres||!['map','normalMap','roughnessMap'].every(k=>alternate[k]?.isTexture&&moss?.[k]?.isTexture)||typeof nativeNormalChunk!=='string')throw Error('Exact native Ishi concrete scan dependency changed');
 const prev=stock.onBeforeCompile,cache=stock.customProgramCacheKey();stock.customProgramCacheKey=()=>cache+'|ishi-pour-age-and-runoff-v1';
 stock.onBeforeCompile=function(sh,renderer){
  prev.call(this,sh,renderer);
  if(!sh.uniforms.cutWet||!sh.vertexShader.includes('attribute float runoff; varying float vCutRun;'))throw Error('Native cast cutoff runoff missing');
  Object.assign(sh.uniforms,{iwAgeBC:{value:alternate.map},iwAgeNormal:{value:alternate.normalMap},iwAgePacked:{value:alternate.roughnessMap},iwMossBC:{value:moss.map},iwMossNormal:{value:moss.normalMap},iwMossRough:{value:moss.roughnessMap},iwBaseMetres:{value:own.metres},iwAlternateMetres:{value:alternate.metres},iwPour:{value:pour}});
  sh.vertexShader='uniform float iwBaseMetres; varying vec2 vIshiMetres;\n'+once(sh.vertexShader,'#include <begin_vertex>','#include <begin_vertex>\nvIshiMetres=uv*iwBaseMetres;');
  let f=HEAD+sh.fragmentShader;
  f=once(f,'#include <map_fragment>',MAP);
  f=once(f,'#include <roughnessmap_fragment>','#include <roughnessmap_fragment>'+ROUGH);
  f=once(f,'#include <normal_fragment_maps>',once(nativeNormalChunk,'mapN.xy *= normalScale;',NORMAL+'\nmapN.xy *= normalScale;'));
  f=once(f,'#include <aomap_fragment>','#include <aomap_fragment>'+AO);
  sh.fragmentShader=f;
 };
 return stock;
}
export const ISHI_FACE_SCOPE=Object.freeze({existingWallOnly:true,geometryChanged:false,drawPassesAdded:0,drawCallsAdded:0,newMaterialInstances:0,newTextureFiles:0,additionalTexSamplesMax:6,additionalTexSamplesNonMossMax:3,rootMossHeightMaxM:.43,nativeWetFilmUnchanged:true,sourceSpansM:[2,1.805,3]});
