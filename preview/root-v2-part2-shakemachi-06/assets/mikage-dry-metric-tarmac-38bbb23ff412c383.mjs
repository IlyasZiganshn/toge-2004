// Mikage paved carriageway only. Existing CC0 age/fracture chart and the
// 2.10/4.60/1.85m metric asphalt layers already used by native Haruna.
// Original road, procedural paint, rain/depression film, optical reflections,
// contact, materials on untouched surfaces and all geometry remain unchanged.
// Calibrated against 85,075 samples of original 2048m native road chart.
// See adaptive-atlas-audit.json + existing credits/haruna-road-palette.json.
// No claims of an actual surveyed 2004 pavement installation.
const HEADER=`
uniform sampler2D mkDryTarmacBC,mkDryTarmacPack,mkDryTarmacChart;
struct MkDryTarmacSurface{vec3 bc;vec3 slope;float rough;float ao;};
vec2 mkDryTarmacAtlas(vec2 g,int slot,float cell){return vec2(float(slot%2),1.-float(slot/2))*.5+(vec2(16.)+fract(g)*(cell-32.))/(2.*cell);}
vec2 mkDryTarmacBoundGrad(vec2 d){return d*min(1.,.0075/max(1.e-8,length(d)));}
MkDryTarmacSurface mkDryTarmacRead(int slot,vec2 p,vec2 dx,vec2 dy){
 float span=slot==0?2.10:slot==1?4.60:1.85;
 vec2 cs=slot==0?vec2(.8,.6):slot==1?vec2(.38461538,-.92307692):vec2(.96,.28);
 mat2 rot=mat2(cs.x,cs.y,-cs.y,cs.x);
 vec2 g=rot*p/span,X=rot*dx/span,Y=rot*dy/span;
 float fade=smoothstep(.14,.39,max(length(X),length(Y)));
 MkDryTarmacSurface r;
 r.bc=slot==0?vec3(.05870921,.06223526,.06172095):slot==1?vec3(.15547222,.15913499,.14500345):vec3(.11892787,.11997979,.10890629);
 r.slope=vec3(0.,0.,1.);r.rough=slot==0?.66019086:slot==1?.63052128:.68913244;r.ao=slot==0?.89118139:slot==1?.62253749:.87753587;
 if(fade<.999){
  const float B=896.,N=576.;
  vec3 bc=textureGrad(mkDryTarmacBC,mkDryTarmacAtlas(g,slot,B),mkDryTarmacBoundGrad(X*(B-32.)/(2.*B)),mkDryTarmacBoundGrad(Y*(B-32.)/(2.*B))).rgb;
  vec4 pk=textureGrad(mkDryTarmacPack,mkDryTarmacAtlas(g,slot,N),mkDryTarmacBoundGrad(X*(N-32.)/(2.*N)),mkDryTarmacBoundGrad(Y*(N-32.)/(2.*N)));
  vec2 xy=transpose(rot)*(pk.rg*2.-1.);
  r.slope=normalize(mix(vec3(xy,sqrt(max(.00001,1.-dot(xy,xy)))),r.slope,fade));
  r.bc=mix(bc,r.bc,fade);r.rough=mix(pk.b,r.rough,fade);r.ao=mix(pk.a,r.ao,fade);
 }
 // Preserve original mean dry substrate radiometry, keep 35% of measured
 // inter-donor mean contrast and all within-scan spatial variation.
 r.bc*=slot==0?.6855939048:slot==1?.3642257108:.4306901145;
 return r;
}
MkDryTarmacSurface mkDryTarmacMix(MkDryTarmacSurface a,MkDryTarmacSurface b,float f){
 MkDryTarmacSurface r;r.bc=mix(a.bc,b.bc,f);r.slope=normalize(mix(a.slope,b.slope,f));r.rough=mix(a.rough,b.rough,f);r.ao=mix(a.ao,b.ao,f);return r;
}
MkDryTarmacSurface mkDryTarmacSelect(vec2 p,vec2 dx,vec2 dy,vec2 uv,vec2 hdx,vec2 hdy){
 vec2 hist=textureGrad(mkDryTarmacChart,uv,hdx,hdy).rg;
 float age=smoothstep(.52,.60,hist.r),fracture=smoothstep(.16,.57,hist.g);
 // One scan by default, blend only at actual source-field transitions.
 // Packed scan returns normal, rough and AO without 3 separate lookups.
 if(fracture>=.999)return mkDryTarmacRead(2,p,dx,dy);
 MkDryTarmacSurface r;
 if(age>=.999)r=mkDryTarmacRead(1,p,dx,dy);
 else {r=mkDryTarmacRead(0,p,dx,dy);if(age>.001)r=mkDryTarmacMix(r,mkDryTarmacRead(1,p,dx,dy),age);}
 if(fracture>.001)r=mkDryTarmacMix(r,mkDryTarmacRead(2,p,dx,dy),fracture);
 return r;
}
`;
const OLD_MAP=`#include <map_fragment>
     if (uUseScan > 0.5) {
       vec2 scanUvA = vRoadWorld.xz * 0.25;
       vec2 scanUvB = vRoadWorld.xz * 0.068 + vec2(0.31, 0.17);
       vec3 sd = mix(texture2D(uScanDiff, scanUvA).rgb, texture2D(uScanDiff, scanUvB).rgb, 0.42);
       float isPaint = texture2D(roughnessMap, vRoughnessMapUv).a;
       diffuseColor.rgb = mix(sd * 0.46, diffuseColor.rgb, isPaint * 0.88);
     }`;
const MAP=`#include <map_fragment>
     // Dry-only scope. Preserve AA pigment, actual outer joints and endpoints.
     float mkDryTarmacGlobal=1.-smoothstep(.04,.22,roadWet);
     float mkDryTarmacGate=0.;
     vec2 mkDryTarmacWorld=vRoadWorld.xz;
     vec2 mkDryTarmacWX=vec2(0.),mkDryTarmacWY=vec2(0.),mkDryTarmacP=vec2(0.),mkDryTarmacDX=vec2(0.),mkDryTarmacDY=vec2(0.),mkDryTarmacUV=vec2(0.),mkDryTarmacHDX=vec2(0.),mkDryTarmacHDY=vec2(0.);
     // Uniform weather branch: skip all new chart/phase/derivative work in
     // steady wet weather; compute gradients before per-fragment gates.
     if(mkDryTarmacGlobal>.0001){
      mkDryTarmacWX=dFdx(mkDryTarmacWorld);mkDryTarmacWY=dFdy(mkDryTarmacWorld);
      mkDryTarmacP=mkDryTarmacWorld+.17*vec2(sin(dot(mkDryTarmacWorld,vec2(.051,.079))),sin(dot(mkDryTarmacWorld,vec2(-.069,.042))));
      mkDryTarmacDX=dFdx(mkDryTarmacP);mkDryTarmacDY=dFdy(mkDryTarmacP);
      mkDryTarmacUV=vec2(clamp((vSurvey.x+9.)/18.,.001,.999),-vSurvey.y/2048.);
      mkDryTarmacHDX=dFdx(mkDryTarmacUV);mkDryTarmacHDY=dFdy(mkDryTarmacUV);
     }
     MkDryTarmacSurface mkDryTarmac;
     mkDryTarmac.bc=vec3(0.);mkDryTarmac.slope=vec3(0.,0.,1.);mkDryTarmac.rough=.75;mkDryTarmac.ao=1.;
     if(uUseScan>.5){
       vec2 scanUvA=vRoadWorld.xz*.25,scanUvB=vRoadWorld.xz*.068+vec2(.31,.17);
       float isPaint=texture2D(roughnessMap,vRoughnessMapUv).a;
       mkDryTarmacGate=isPaint>.0001?0.:mkDryTarmacGlobal*(1.-smoothstep(3.74,4.10,abs(vSurvey.x)))*smoothstep(0.,5.,vSurvey.y)*(1.-smoothstep(2038.,2048.,vSurvey.y));
       if(mkDryTarmacGate>.0001)mkDryTarmac=mkDryTarmacSelect(mkDryTarmacP,mkDryTarmacDX,mkDryTarmacDY,mkDryTarmacUV,mkDryTarmacHDX,mkDryTarmacHDY);
       vec3 bc;
       if(mkDryTarmacGlobal<=.0001){
        // Byte-identical fully wet source reads, uniform control flow.
        vec3 sd=mix(texture2D(uScanDiff,scanUvA).rgb,texture2D(uScanDiff,scanUvB).rgb,0.42);bc=sd*.46;
       }else if(mkDryTarmacGate>=.9999)bc=mkDryTarmac.bc;
       else{
        // Explicit gradients equal original implicit gradients; safe on
        // divergent painted/edge pixels and transition bands.
        vec3 sd=mix(textureGrad(uScanDiff,scanUvA,mkDryTarmacWX*.25,mkDryTarmacWY*.25).rgb,textureGrad(uScanDiff,scanUvB,mkDryTarmacWX*.068,mkDryTarmacWY*.068).rgb,0.42);
        bc=sd*.46;if(mkDryTarmacGate>.0001)bc=mix(bc,mkDryTarmac.bc,mkDryTarmacGate);
       }
       diffuseColor.rgb=mix(bc,diffuseColor.rgb,isPaint*.88);
     }`;
const OLD_ROUGH=`float scanR = uUseScan > 0.5 ? texture2D(uScanRough, vRoadWorld.xz * 0.28).g : 0.75;`;
const ROUGH=`float scanR=.75;
     if(uUseScan>.5){
      float mkDryR=clamp(mkDryTarmac.rough+.1245065826,0.,1.);
      if(mkDryTarmacGlobal<=.0001)scanR=texture2D(uScanRough,vRoadWorld.xz*.28).g;
      else if(mkDryTarmacGate>=.9999)scanR=mkDryR;
      else{scanR=textureGrad(uScanRough,vRoadWorld.xz*.28,mkDryTarmacWX*.28,mkDryTarmacWY*.28).g;if(mkDryTarmacGate>.0001)scanR=mix(scanR,mkDryR,mkDryTarmacGate);}
     }`;
const OLD_NORMAL=`if (uUseScan > 0.5) {
        vec2 sn = texture2D(uScanNor, vRoadWorld.xz * 0.28).xy * 2.0 - 1.0;
        mapN.xy = mix(mapN.xy, sn, 0.58);
      }`;
const NORMAL=`if(uUseScan>.5 && mkDryTarmacGate<.9999){
        vec2 sn;
        if(mkDryTarmacGlobal<=.0001)sn=texture2D(uScanNor,vRoadWorld.xz*.28).xy*2.-1.;
        else sn=textureGrad(uScanNor,vRoadWorld.xz*.28,mkDryTarmacWX*.28,mkDryTarmacWY*.28).xy*2.-1.;
        mapN.xy=mix(mapN.xy,sn,.58);
      }`;
const NORMAL_TAIL=`normal = normalize( tbn * mapN );`;
const AO=`float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;`;
const AO_REPLACEMENT=`float ambientOcclusion;
 if(mkDryTarmacGlobal<=.0001)ambientOcclusion=(texture2D(aoMap,vAoMapUv).r-1.)*aoMapIntensity+1.;
 else {
  vec2 mkDryAODX=dFdx(vAoMapUv),mkDryAODY=dFdy(vAoMapUv);
  if(mkDryTarmacGate>=.9999)ambientOcclusion=(mkDryTarmac.ao-1.)*aoMapIntensity+1.;
  else {ambientOcclusion=(textureGrad(aoMap,vAoMapUv,mkDryAODX,mkDryAODY).r-1.)*aoMapIntensity+1.; if(mkDryTarmacGate>.0001)ambientOcclusion=mix(ambientOcclusion,(mkDryTarmac.ao-1.)*aoMapIntensity+1.,mkDryTarmacGate);}
 }`;
function replaceOnce(s,a,b){if(s.split(a).length!==2)throw Error('Native Mikage dry tarmac shader anchor changed: '+a);return s.replace(a,b);}
export function installMikageDryMetricTarmac(stock,palette,nativeAO){
 if(!stock?.isMeshStandardMaterial||!stock.map||!stock.roughnessMap||!stock.normalMap||!stock.aoMap||typeof stock.onBeforeCompile!=='function'||!palette?.bc?.isTexture||!palette?.pack?.isTexture||!palette?.chart?.isTexture||typeof nativeAO!=='string')throw Error('Native Mikage tarmac dependencies missing');
 const prior=stock.onBeforeCompile,cache=stock.customProgramCacheKey();
 stock.customProgramCacheKey=()=>cache+'|mikage-native-dry-road-atlas-v1';
 stock.onBeforeCompile=function(sh,renderer){
  prior.call(this,sh,renderer);
  if(sh.uniforms.uUseScan?.value!==1||!sh.uniforms.uScanDiff?.value||!sh.uniforms.uScanNor?.value||!sh.uniforms.uScanRough?.value||!sh.uniforms.roadWet)throw Error('Unexpected original Mikage tarmac shader state');
  Object.assign(sh.uniforms,{mkDryTarmacBC:{value:palette.bc},mkDryTarmacPack:{value:palette.pack},mkDryTarmacChart:{value:palette.chart}});
  let f=HEADER+sh.fragmentShader;
  f=replaceOnce(f,OLD_MAP,MAP);
  f=replaceOnce(f,OLD_ROUGH,ROUGH);
  f=replaceOnce(f,OLD_NORMAL,NORMAL);
  f=replaceOnce(f,NORMAL_TAIL,NORMAL_TAIL+`
    // Compute physical XZ tangent frame outside varying dry/paint branch.
    // Existing procedural normal remains blended in, especially at joints.
    if(mkDryTarmacGlobal>.0001){
     mat3 mkDryTarmacFrame=getTangentFrame(-vViewPosition,nonPerturbedNormal,vRoadWorld.xz);
     #ifdef DOUBLE_SIDED
     mkDryTarmacFrame[0]*=faceDirection;mkDryTarmacFrame[1]*=faceDirection;
     #endif
     if(mkDryTarmacGate>.0001){
      vec3 slope=normalize(vec3(mkDryTarmac.slope.xy*normalScale*mix(.92,.48-.43*aggregate.b,retained),mkDryTarmac.slope.z));
      normal=normalize(mix(normal,normalize(mkDryTarmacFrame*slope),mkDryTarmacGate*.86));
     }
    }
   `);
  f=replaceOnce(f,'#include <aomap_fragment>',replaceOnce(nativeAO,AO,AO_REPLACEMENT));
  sh.fragmentShader=f;
 };
 return stock;
}
export const MIKAGE_DRY_TARMAC_SCOPE=Object.freeze({additionalDrawPasses:0,additionalDraws:0,newTextureFiles:0,sourceSpansM:[2.1,4.6,1.85],baseWetAt:.22,paintGateThreshold:.0001,innerFullToM:3.74,oldOuterAtM:4.1,oldSourceScanReads:5,dryDominantSourceScanReads:3,dryTwoSourceScanReads:5,dryThreeSourceScanReads:7,dryAreaWeightedEstimatedSourceReads:3.9911724948574787,partialMaximumSourceReads:12,terrainGeometryChanged:false,physicsChanged:false});
