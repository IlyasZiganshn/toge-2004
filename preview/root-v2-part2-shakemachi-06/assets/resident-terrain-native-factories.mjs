export function summerGround(material){
 const previous=material.onBeforeCompile;
 const key=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+'|haruna-summer-soil-1';
 material.onBeforeCompile=function(sh,renderer){
  previous.call(this,sh,renderer);
  sh.vertexShader='varying vec3 soilPoint;varying float soilUp;\n'+sh.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nsoilPoint=position;soilUp=abs(normal.y);');
  sh.fragmentShader='varying vec3 soilPoint;varying float soilUp;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    #ifdef USE_MAP
    // Rotate the second sample to interrupt aligned seams on the 5 m chart.
    vec2 groundXZ=soilPoint.xz;
    vec2 chart=mat2(.8,.6,-.6,.8)*groundXZ;
    vec3 coarse=texture2D(map,chart*.044).rgb;
    float moisture=smoothstep(.035,.25,dot(coarse,vec3(.28,.57,.15)));
    float coverage=smoothstep(.56,.95,soilUp+.16*(moisture-.5));
    float detail=dot(diffuseColor.rgb,vec3(.25,.62,.13));
    vec3 grass=detail*mix(vec3(.56,.83,.27),vec3(.76,1.22,.46),moisture);
    vec3 mineral=mix(diffuseColor.rgb,coarse*.35,.28);
    diffuseColor.rgb=mix(mineral,grass,coverage*.87);
    #endif
  `);
 };
 return material;
}
export function markingMaterial(T){
 const material=new T.Material({vertexColors:true,roughness:.83,side:2,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 material.customProgramCacheKey=()=> 'haruna-paint-granules-1';
 material.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec2 paintXZ;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaintXZ=position.xz;');
  sh.fragmentShader='varying vec2 paintXZ;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 grainCoord=paintXZ*67.;
    float grainAtten=1.-smoothstep(.38,1.7,length(fwidth(grainCoord)));
    vec3 granule=fract(floor(grainCoord).xyx*vec3(.1031,.1030,.0973));
    granule+=dot(granule,granule.yzx+33.33);
    float grit=fract((granule.x+granule.y)*granule.z);
    float exposed=grainAtten*smoothstep(.79,.99,grit);
    diffuseColor.rgb*=.84-.43*exposed;
  `);
 };
 if(T.regionalRetroPaint)T.regionalRetroPaint(material);
 return material;
}

