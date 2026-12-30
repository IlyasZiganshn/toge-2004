// Mikage-only wet paved material: keep the actual rain film and existing
// reflection capture. Correct grade-independent synthetic broad pool excess
// using the same native drainage slope factor (flat=1/(1+22*grade), excess
// water depth proportional to flat^2), now evaluated on actual triangle slope.
// No new texture reads, captures, draws, geometry, settings or physics.
// Source diagnosis: exact 8ade rainy s600 native 1->0->1 reflection isolation,
// actual 1119 bare road rays. Evidence raw-road-roi.json. Native GPU A/B pending.
const RETENTION='float retention = smoothstep(.22,.89,aggregate.b + .32*(.55-scanR));';
const POOL=`// Wet-only broad pool correction on existing bare paved core.
     // All derivatives evaluated in a uniform weather/material branch.
     float mkWetPavedGate=0.;
     float mkWetPoolB=aggregate.b;
     float mkWetPoolG=aggregate.g;
     if(roadWet>.22 && uUseScan>.5){
      vec3 mkWetPlane=cross(dFdx(vRoadWorld),dFdy(vRoadWorld));
      float mkWetGrade=abs(mkWetPlane.y)>1.e-12?length(mkWetPlane.xz)/abs(mkWetPlane.y):0.;
      float mkWetFlat=1./(1.+22.*mkWetGrade);
      // Same actual course boundaries as dry atlas; no pigment/AA fringe,
      // layby, shoulder, curb or connector changes.
      mkWetPavedGate=aggregate.a>.0001?0.:smoothstep(.22,.65,roadWet)*(1.-smoothstep(3.74,4.10,abs(vSurvey.x)))*smoothstep(0.,5.,vSurvey.y)*(1.-smoothstep(2038.,2048.,vSurvey.y));
      if(mkWetPavedGate>.0001 && mkWetFlat<.999999){
       mkWetPoolB=mix(aggregate.b,aggregate.b*mkWetFlat*mkWetFlat,mkWetPavedGate);
       // Exact source packed G subtracts 48*j (j is broad pool B).
       // Restore only the grade-unsupported portion of that deduction.
       mkWetPoolG=clamp(aggregate.g+(48./255.)*(aggregate.b-mkWetPoolB),0.,1.);
      }
     }
     float retention = smoothstep(.22,.89,mkWetPoolB + .32*(.55-scanR));`;
const ROUGH='float roughnessFactor=mix(dryR,mix(.18+.35*aggregate.g+.12*scanR,.085,retention),retained);';
const NORMAL='mapN.xy *= normalScale * mix(0.92,0.48-0.43*aggregate.b,retained);';
const FRES='float fres=pow(1.0-ndv,2.7)*retained*(0.42+0.58*aggregate.b);';
const MASK='float mask = clamp(fres * (0.72 + 0.64 * aggregate.b) * (1.0 - aggregate.a * 0.55), 0.0, 0.78);';
const GAIN='outgoingLight = mix(outgoingLight,reflCol * (1.04+.52*bright),mask * (.65+.35*bright));';
function replaceOnce(s,a,b){if(s.split(a).length!==2)throw Error('Native Mikage wet-grade shader anchor changed: '+a);return s.replace(a,b);}
export function installMikageWetGradeOptics(stock){
 if(!stock?.isMeshStandardMaterial||typeof stock.onBeforeCompile!=='function')throw Error('Native Mikage paved wet material missing');
 const prior=stock.onBeforeCompile,cache=stock.customProgramCacheKey();
 stock.customProgramCacheKey=()=>cache+'|mikage-native-wet-grade-optics-v1';
 stock.onBeforeCompile=function(sh,renderer){
  prior.call(this,sh,renderer);
  if(sh.uniforms.uUseScan?.value!==1||!sh.uniforms.roadWet||!sh.uniforms.uReflTex||!sh.uniforms.uReflActive||!sh.uniforms.mkDryTarmacBC||!sh.fragmentShader.includes('mkDryTarmacGate'))throw Error('Unexpected native Mikage wet/dry callback chain');
  let f=sh.fragmentShader;
  f=replaceOnce(f,RETENTION,POOL);
  f=replaceOnce(f,ROUGH,ROUGH.replace('aggregate.g','mkWetPoolG'));
  f=replaceOnce(f,NORMAL,NORMAL.replace('aggregate.b','mkWetPoolB'));
  f=replaceOnce(f,FRES,FRES.replace('aggregate.b','mkWetPoolB'));
  f=replaceOnce(f,MASK,MASK.replace('aggregate.b','mkWetPoolB'));
  f=replaceOnce(f,GAIN,`// The existing actual reflected radiance is not an emissive source.
         // Keep its original optical blend; remove artificial bright gain
         // only where the new wet bare-core gate is active.
         float mkWetRadianceGain=1.04+.52*bright;
         if(mkWetPavedGate>.0001)mkWetRadianceGain=mix(mkWetRadianceGain,1.,mkWetPavedGate);
         outgoingLight = mix(outgoingLight,reflCol * mkWetRadianceGain,mask * (.65+.35*bright));`);
  sh.fragmentShader=f;
 };
 return stock;
}
export const MIKAGE_WET_GRADE_SCOPE=Object.freeze({additionalDraws:0,additionalDrawPasses:0,additionalTextureSamples:0,newTextureFiles:0,additionalUniforms:0,wetStart:.22,wetFull:.65,sourceDrainageSlopeFactor:22,coreInnerM:3.74,coreOldOuterM:4.10,gradeZeroPoolUnchanged:true,viewDependentProjectedRadianceGainFullyWetCore:1,paintPreserved:true,physicsChanged:false});
