// Original procedural angular distribution; estimated halogen road illumination,
// not manufacturer photometry or certification. x<0 is the left roadside.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),sm=(a,b,v)=>{const x=clamp((v-a)/(b-a));return x*x*(3-2*x)},g=(x,s)=>Math.exp(-((x/s)**2));
export const BEAM_HALF=.62;
export function roadBeam(x,y,high=false,fog=false) {
 const radius=Math.hypot(x,y),edge=1-sm(.47,.68,radius);
 // Soft dipped boundary. Rise only towards the left verge. The central
 // oncoming-side cutoff stays below the horizontal optical axis.
 const cut=-.014+Math.min(.067,Math.max(0,-x)*.27),below=1-.977*sm(cut-.012,cut+.012,y);
 // Retain the original donor hotspot and its left-side road support.
 // Add a small broad downward spill for the otherwise empty near field.
 const core=.81*g(x+.025,.26)*g(y+.036,.066)+.19*g(x,.42)*g(y+.072,.105);
 const near=.021*g(x,.43)*g(y+.235,.155);
 const returnLeft=.077*g(x+.17,.17)*g(y-.025,.040);
 const dipped=below*(core+near+returnLeft);
 const main=high?(dipped+2.25*g(x,.22)*g(y-.008,.075)):dipped;
 const fogLobe=fog?.18*g(x,.40)*g(y+.103,.047)*(1-sm(-.060,-.026,y)):0;
 const v=edge*(main+fogLobe);
 return [v,edge*(main+fogLobe*.83),edge*(main+fogLobe*.62)];
}
export function rasterBeam(high,fog,size=256){
 const extent=Math.tan(BEAM_HALF),d=2*extent/size,raw=new Float32Array(size*size*3);
 let peak=0,integral=0;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=(i+.5-size/2)*d,y=(j+.5-size/2)*d,v=roadBeam(x,y,high,fog),k=(j*size+i)*3;raw.set(v,k);peak=Math.max(peak,...v);integral+=.2126*v[0]*d*d/(1+x*x+y*y)**1.5+.7152*v[1]*d*d/(1+x*x+y*y)**1.5+.0722*v[2]*d*d/(1+x*x+y*y)**1.5}
 // A finite luminous flux ceiling limits the hot spot to a realistic
 // project estimate for each era halogen reflector, not a regulatory claim.
 const flux=high?1750:1250,requested=high?45500:22500,peakCd=Math.min(requested,flux*peak/integral);
 const bytes=new Uint8Array(size*size*4);for(let i=0;i<size*size;i++){for(let c=0;c<3;c++)bytes[i*4+c]=Math.round(255*raw[i*3+c]/peak);bytes[i*4+3]=255}
 return {bytes,peakCd,fluxLM:integral*peakCd/peak,peak,extent};
}
export function installRetroPaint(m,shared,chunk){
 // Evaluate the actual incident spotlight irradiance AFTER its native beam
 // map, attenuation and occlusion. No emissive wash, no scene-wide gain.
 const before=m.onBeforeCompile,cache=m.customProgramCacheKey();
 m.userData.harunaRetroPaintV1=true;
 const a=chunk.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )'),last=chunk.indexOf('#pragma unroll_loop_end',a);
 const target='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
 if(a<0||last<a||chunk.slice(a,last).split(target).length!==2)throw Error('Unexpected regional spot lighting shader');
 const injection=`{
  vec3 lamp0=(viewMatrix*vec4(hrPaintHead0,1.)).xyz,lamp1=(viewMatrix*vec4(hrPaintHead1,1.)).xyz;
  float bodyMatch=1.-smoothstep(.015,.045,min(distance(spotLights[ i ].position,lamp0),distance(spotLights[ i ].position,lamp1)));
  float returnAngle=clamp(dot(directLight.direction,geometryViewDir),0.,1.);
  // Finite return cone from embedded bead scatter; finite energy, softened
  // grazing response. A distant painted line remains coloured, never emissive.
  float scatter=pow(returnAngle,680.)*.65+pow(returnAngle,94.)*.35;
  float incidence=max(0.,dot(geometryNormal,directLight.direction));
  reflectedLight.directDiffuse+=hrPaintReturn*bodyMatch*scatter*sqrt(incidence)*directLight.color*diffuseColor.rgb*.31;
  } `;
 const expanded=chunk.slice(0,a)+chunk.slice(a,last).replace(target,target+injection)+chunk.slice(last);
 m.onBeforeCompile=function(sh,r){before.call(this,sh,r);sh.uniforms.hrPaintReturn=shared.active;sh.uniforms.hrPaintHead0=shared.p0;sh.uniforms.hrPaintHead1=shared.p1;
 sh.fragmentShader='uniform float hrPaintReturn; uniform vec3 hrPaintHead0,hrPaintHead1;\n'+sh.fragmentShader.replace('#include <lights_fragment_begin>','// HARUNA_RETRO_PAINT_LIGHTS_V1\n'+expanded)};
 m.customProgramCacheKey=()=>cache+'|haruna-bead-return-v1';m.needsUpdate=true;return m;
}

