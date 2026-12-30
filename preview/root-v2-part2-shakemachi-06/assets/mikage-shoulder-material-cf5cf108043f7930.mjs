// Mikage only – the original survey/road topology, draw passes and wet optics
// remain unchanged. Use two existing CC0 metric scan atlases already needed by
// Haruna. Original paved lane and curb use their exact previous shader.
// 2009 public-domain Gunma R33 photos: mostly grey paved/fine mineral shoulder;
// patchy dirt/litter is concentrated at the outer verge/drain, not a tan ribbon.
const HEADER=`
uniform sampler2D mkShoulderBC,mkShoulderPacked;
struct MkShoulderSurface{vec3 bc;vec3 slope;float rough;float ao;};
vec2 mkShoulderAtlas(vec2 grid,int slot,float cell){return vec2(float(slot%2),1.-float(slot/2))*.5+(vec2(16.)+fract(grid)*(cell-32.))/(2.*cell);}
vec2 mkShoulderBoundGrad(vec2 d){return d*min(1.,.0075/max(1.e-8,length(d)));}
MkShoulderSurface mkShoulderRead(int slot,vec2 p,vec2 dx,vec2 dy){
 bool gravel=slot==3;float span=gravel?3.:4.6;
 vec2 cs=gravel?vec2(.96,.28):vec2(.38461538,-.92307692);
 mat2 rot=mat2(cs.x,cs.y,-cs.y,cs.x);
 vec2 g=rot*p/span,X=rot*dx/span,Y=rot*dy/span;
 float fade=smoothstep(.14,.39,max(length(X),length(Y)));
 MkShoulderSurface r;r.bc=gravel?vec3(.29708325,.23504619,.14720715):vec3(.15547222,.15913499,.14500345);
 r.slope=vec3(0.,0.,1.);r.rough=gravel?.86891968:.63052128;r.ao=gravel?.83772358:.62253749;
 if(fade<.999){
  const float B=896.,N=576.;
  vec3 bc=textureGrad(mkShoulderBC,mkShoulderAtlas(g,slot,B),mkShoulderBoundGrad(X*(B-32.)/(2.*B)),mkShoulderBoundGrad(Y*(B-32.)/(2.*B))).rgb;
  vec4 pk=textureGrad(mkShoulderPacked,mkShoulderAtlas(g,slot,N),mkShoulderBoundGrad(X*(N-32.)/(2.*N)),mkShoulderBoundGrad(Y*(N-32.)/(2.*N)));
  // Native gravel packed scan has measured mean tangent tilt (+.38836,+.38445),
  // not a real slope of this road. Remove just that scan-frame bias, keep
  // the exact micro-normal variation, rotate back to metric world tangent.
  vec2 xy=transpose(rot)*(pk.rg*2.-1.-(gravel?vec2(.38835768,.38444955):vec2(-.00480859,-.00817819)));
  vec3 slope=normalize(vec3(xy,sqrt(max(.0001,1.-dot(xy,xy)))));
  r.bc=mix(bc,r.bc,fade);r.slope=normalize(mix(slope,r.slope,fade));r.rough=mix(pk.b,r.rough,fade);r.ao=mix(pk.a,r.ao,fade);
 }
 return r;
}
MkShoulderSurface mkShoulderBlend(MkShoulderSurface a,MkShoulderSurface b,float f){MkShoulderSurface r;r.bc=mix(a.bc,b.bc,f);r.slope=normalize(mix(a.slope,b.slope,f));r.rough=mix(a.rough,b.rough,f);r.ao=mix(a.ao,b.ao,f);return r;}
`;
const SAMPLE=`
// Only this existing unpaved/aged shoulder material changes. The original
// rain film, optical reflection, painted carriageway and curb remain exact.
// Fade our dry substrate out completely before heavy wetness, recovering
// the original shoulder shader exactly at roadWet>=.78.
float mkDry=(1.-smoothstep(.18,.78,roadWet))*smoothstep(0.,5.,vSurvey.y)*(1.-smoothstep(2038.,2048.,vSurvey.y));
float mkOffset=max(0.,abs(vSurvey.x)-4.10);
float mkInner=smoothstep(.025,.20,mkOffset);
MkShoulderSurface mkRoad;mkRoad.bc=diffuseColor.rgb;mkRoad.slope=vec3(0.,0.,1.);mkRoad.rough=.75;mkRoad.ao=1.;
if(mkDry>.0001){
 vec2 mkWorld=vRoadWorld.xz;
 // Continuous metre noise phase (<=.12m), independent of 64m cell/8m UV resets.
 vec2 mkXY=mkWorld+.12*vec2(sin(dot(mkWorld,vec2(.083,.059))),sin(dot(mkWorld,vec2(-.071,.041))));
 vec2 mkDX=dFdx(mkXY),mkDY=dFdy(mkXY),mkWX=dFdx(mkWorld),mkWY=dFdy(mkWorld);
 // Mostly aged grey compacted road material, not an orange gravel strip.
 mkRoad=mkShoulderRead(1,mkXY,mkDX,mkDY);mkRoad.bc*=.46;
 // The traffic-free edge receives small intermittent mineral deposits.
 // Left shoulder to 5.4m; right inner/drain-lip and outer strip to 5.4m.
 // No samples are put on the actual carriageway/dedicated U-channel geometry.
 // The exact original E3 widening on the negative shoulder follows
 // two authored paved pull-offs. Deposits remain at that actual outer edge.
 float mkS=vSurvey.y;
 float mkWiden=max(2.52*smoothstep(71.,91.,mkS)*(1.-smoothstep(140.,162.,mkS)),3.15*smoothstep(1390.,1414.,mkS)*(1.-smoothstep(1471.,1498.,mkS)));
 float mkOuter=vSurvey.x<0.?smoothstep(.24+mkWiden,1.22+mkWiden,mkOffset):smoothstep(.22,.43,mkOffset);
 float mkPocket=smoothstep(.27,.79,.5+.24*sin(vSurvey.y*.103+sign(vSurvey.x)*1.7)+.18*sin(vSurvey.y*.039-1.3*sign(vSurvey.x))+.08*sin(vSurvey.y*.281+.41*vSurvey.x));
 float mkDust=mkOuter*(.055+.49*mkPocket);
 // Near join, match exact old paved scan UV and albedo; no additional gravel
 // reads within this seam. Else only aged+gravel max two sources (4 lookups).
 if(mkInner<.999){
  vec3 seam=mix(textureGrad(uScanDiff,mkWorld*.25,mkWX*.25,mkWY*.25).rgb,textureGrad(uScanDiff,mkWorld*.068+vec2(.31,.17),mkWX*.068,mkWY*.068).rgb,.42)*.46;
  mkRoad.bc=mix(seam,mkRoad.bc,mkInner);
 }else if(mkDust>.001){
  MkShoulderSurface grit=mkShoulderRead(3,mkXY,mkDX,mkDY);
  float L=dot(grit.bc,vec3(.22,.70,.08));
  // Real source grains/luminance preserved, moderate grey volcanic aggregate
  // rather than importing the donor sand's warm hue across Gunma pavement.
  grit.bc=mix(grit.bc,vec3(L),.71)*.35;
  mkRoad=mkShoulderBlend(mkRoad,grit,mkDust);
 }
 diffuseColor.rgb=mix(diffuseColor.rgb,mkRoad.bc,mkDry);
}
`;
const ROUGH=`float dryR = mix(aggregate.r, scanR * 0.96 + 0.08, uUseScan * 0.65);`;
const NORMAL='normal = normalize( tbn * mapN );';
function replaceOnce(s,a,b){if(s.split(a).length!==2)throw Error('Native Mikage shoulder shader anchor changed: '+a);return s.replace(a,b)}
export function installMikageShoulderMaterial(stock,palette){
 if(!stock?.isMeshStandardMaterial||!stock.map||!stock.roughnessMap||!stock.normalMap||typeof stock.onBeforeCompile!=='function'||!palette?.bc?.isTexture||!palette?.pack?.isTexture)throw Error('Native Mikage shoulder dependencies missing');
 const prior=stock.onBeforeCompile,cache=stock.customProgramCacheKey();const curb=stock.clone();curb.onBeforeCompile=prior;curb.customProgramCacheKey=stock.customProgramCacheKey;
 stock.name='Mikage / aged metric shoulder and localized mineral deposits';stock.customProgramCacheKey=()=>cache+'|mikage-authentic-shoulder-v1';
 stock.onBeforeCompile=function(sh,renderer){
  prior.call(this,sh,renderer);
  // Defensive anchors are from the exact active original root shader, not a
  // generic substitute. This function applies only to the original shoulder.
  if(sh.uniforms.uUseScan?.value!==0||!sh.uniforms.uScanDiff?.value||!sh.uniforms.roadWet)throw Error('Unexpected original Mikage shoulder shader state');
  sh.uniforms.mkShoulderBC={value:palette.bc};sh.uniforms.mkShoulderPacked={value:palette.pack};
  let f=HEADER+sh.fragmentShader;
  f=replaceOnce(f,'#include <map_fragment>','#include <map_fragment>\n'+SAMPLE);
  f=replaceOnce(f,ROUGH,ROUGH+'\n     if(mkDry>.0001)dryR=mix(dryR,mkRoad.rough,mkDry*mkInner);');
  f=replaceOnce(f,NORMAL,NORMAL+`
    if(mkDry>.0001 && mkInner>.001){
     mat3 mkFrame=getTangentFrame(-vViewPosition,nonPerturbedNormal,vRoadWorld.xz);
     #ifdef DOUBLE_SIDED
     mkFrame[0]*=faceDirection;mkFrame[1]*=faceDirection;
     #endif
     vec3 metricSlope=normalize(vec3(mkRoad.slope.xy*.78,mkRoad.slope.z));
     normal=normalize(mix(normal,normalize(mkFrame*metricSlope),mkDry*mkInner));
    }`);
  f=replaceOnce(f,'#include <aomap_fragment>','#include <aomap_fragment>\n if(mkDry>.0001)reflectedLight.indirectDiffuse*=mix(1.,mkRoad.ao,.36*mkDry*mkInner);');
  sh.fragmentShader=f;
 };
 return curb; // same old map objects/shader, on pre-existing curb draws only
}
export const MIKAGE_SHOULDER_SCOPE=Object.freeze({additionalDrawPasses:0,additionalDraws:0,maxAdditionalTextureSamplesPerShoulderFragment:4,addedAssetBytes:0,wetBaseAt:.78,sourceSpansM:[4.6,3],terrainGeometryChanged:false,physicsChanged:false});
