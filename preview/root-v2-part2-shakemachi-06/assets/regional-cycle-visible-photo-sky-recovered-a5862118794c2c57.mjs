import {loadTogeHDRI,makeHDRITexture,hdriWeight,HDRI_PROBE_GLSL,HDRI_SOURCE} from '/toge-2004/assets/hdr/toge-hdri-a450f37d329a8db1.mjs';
import {createVisibleSkyBinding,VISIBLE_SKY_GLSL} from './visible-sky-source-runtime-recovered-556c3a90f002192c.mjs';
// Shakemachi only. Real August solar vectors from the native game. All powers are
// model estimates, not measured Gunma luminance or a catalog of actual stars.
export function clock24(start=1427){
 const wrap=v=>(v%1440+1440)%1440;let m=wrap(start);
 return {get minute(){return m},set(v){if(Number.isFinite(v))m=wrap(v)},advance(sec){if(Number.isFinite(sec)&&sec>0)m=wrap(m+sec/60);return m}};
}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sm=(a,b,t)=>{let x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
export function atmosphere(s,q){
 // The daytime model stops at civil twilight. Extend the horizon and upper
 // hemisphere through nautical twilight instead of freezing the sun at noon.
 const n=1-sm(-10,3,s.elev),tw=Math.pow(10,clamp((s.elev+7)*.19,-3,0))*(1-sm(-4,1,s.elev));
 const deep=1-sm(-9,-2,s.elev),meter=Math.pow(2,2.35*deep),dark=1-sm(-4,0,s.elev);
 const sky=[.000038+.0024*tw,.000057+.0043*tw,.000103+.0089*tw].map(x=>x*dark/meter);
 const horizon=[.000076+.011*tw,.000087+.0051*tw,.00013+.0038*tw].map(x=>x*dark/meter);
 const ground=[.000005,.000006,.000009].map((v,k)=>v*dark/meter+sky[k]*.045);
 const ref=q.dni*Math.max(0,s.y)+q.dhi;
 const dayEv=clamp((95000*Math.SQRT2)/Math.max(1200,ref),.7,3.5);
 // Adapt clear-sky exposure smoothly after, not before, sunset. Night is
 // allowed to stay dark; dipped beams reveal nearby material, not distant hills.
 const exposure=meter*dayEv*Math.pow(2,4.55*(1-sm(-8,1,s.elev)));
 return {night:n,tw,sky,horizon,ground,exposure,shadow:s.elev>.65,stars:.62*(1-sm(-12,-6,s.elev))/meter};
}
// Begin network acquisition alongside native region assets. Optional failure
// keeps the previous analytic probe. Every successful texture is owned by
// this scene and rebuilt from retained CPU pixels after context restoration.
export async function prepareRegionalHDRI(DataTexture){
 try{return {ready:true,texture:makeHDRITexture(DataTexture,await loadTogeHDRI())}}
 catch(e){console.warn('Calibrated HDRI unavailable; using native analytic probe:',e.message);return {ready:false,reason:e.message}}
}
// Exact cosine-weighted mean for the existing analytic twilight skySample:
// integral 2*y*exp(-5*y)dy times azimuth mean of (.4+.6*max(0,cos az)).
const TWILIGHT_MEAN=(2*(1-6*Math.exp(-5))/25)*(.4+.6/Math.PI);
export function regionalHDRIEnvelope(s,q,air){
 return {weight:.12+hdriWeight(s.elev,.38),scale:q.skyIrradiance.map((v,k)=>Math.max(0,v/Math.PI+air.sky[k]+(air.horizon[k]-air.sky[k])*TWILIGHT_MEAN))};
}
// Same finite 128-direction angular quadrature as the native cabin worker.
// CPU mirror of the regional probe shader: exact current solar/sky/weather
// calibration, actual normalized CC0 HDRI and upper/lower hemisphere split.
// No renderer readback or second HDRI allocation; 128*3 float values per bake.
export function regionalCabinRadiance(rot,s,q,air,wet,HDRI,shape){
 if(!Array.isArray(rot)||rot.length!==9||!rot.every(Number.isFinite)||typeof shape!=='function')throw Error('Regional cabin transport orientation');
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],axes=[rot.slice(0,3),rot.slice(3,6),rot.slice(6,9)];
 for(let k=0;k<3;k++)for(let j=0;j<3;j++)if(Math.abs(dot(axes[k],axes[j])-Number(k===j))>1e-5)throw Error('Regional cabin transport non-rigid orientation');
 const envelope=regionalHDRIEnvelope(s,q,air),texture=HDRI?.ready?HDRI.texture:null;
 const data=texture?.image?.data,tw=texture?.image?.width,th=texture?.image?.height;
 if(HDRI?.ready&&(!(data instanceof Float32Array)||tw!==1024||th!==512||data.length!==4*tw*th))throw Error('Regional cabin transport HDRI source mismatch');
 const hdrWeight=texture?clamp(envelope.weight):0,skyScale=envelope.scale;
 const hdri=(x,y,z)=>{
  const u=(Math.atan2(z,x)/(2*Math.PI)+.5)*tw-.5,v=(.5-Math.asin(clamp(y,-1,1))/Math.PI)*th-.5;
  const a=Math.floor(u),b=Math.floor(v),fx=u-a,fy=v-b,index=(i,j)=>4*(clamp(j,0,th-1)*tw+((i%tw+tw)%tw));
  const p=index(a,b),r=index(a+1,b),l=index(a,b+1),t=index(a+1,b+1);
  return [0,1,2].map(k=>((data[p+k]*(1-fx)+data[r+k]*fx)*(1-fy)+(data[l+k]*(1-fx)+data[t+k]*fx)*fy)*skyScale[k]);
 };
 const radiance=new Float32Array(128*3),a=Math.hypot(s.x+.00001,s.z);
 for(let i=0;i<128;i++){
  const y=(i+.5)*2/128-1,p=i*Math.PI*(3-Math.sqrt(5)),r=Math.sqrt(1-y*y),local=[r*Math.cos(p),y,r*Math.sin(p)];
  const d=[0,1,2].map(k=>rot[k]*local[0]+rot[k+3]*local[1]+rot[k+6]*local[2]);
  let L;
  if(d[1]<0)L=q.ground.map((v,k)=>v+air.ground[k]);
  else{
   const b=Math.hypot(d[0]+.00001,d[2]);const az=clamp(((d[0]+.00001)*(s.x+.00001)+d[2]*s.z)/Math.max(1e-12,a*b),0,1),f=Math.exp(-5*Math.max(0,d[1]))*(.40+.60*az);
   L=shape(d[0],d[1],d[2],s,wet).map((v,k)=>v*q.shapeScale+air.sky[k]*(1-f)+air.horizon[k]*f);
   if(hdrWeight>0){const h=hdri(...d);L=L.map((v,k)=>v*(1-hdrWeight)+h[k]*hdrWeight);}
  }
  for(let k=0;k<3;k++){if(!Number.isFinite(L[k])||L[k]<0)throw Error('Regional cabin transport nonphysical sky radiance');radiance[3*i+k]=L[k]}
 }
 return {radiance,hdriWeight:hdrWeight,weatherWet:wet};
}

export function regionalCycle(A,scene,sun,hemi){
 const {solar,radiometry,shape,sampleShape,V,Sphere,Mesh,Shader,Scene,PMREM,renderer:R,departure,HDRI}=A;
 const photoSky=createVisibleSkyBinding(A.DataTexture,V,R);scene.userData.togeVisibleSky=photoSky.diagnostics;
 const c=clock24(departure()),u={...photoSky.uniforms,solar:{value:new V()},sunRGB:{value:new V()},scaleR:{value:0},bounce:{value:new V()},nightSky:{value:new V()},nightHorizon:{value:new V()},star:{value:0},directDisk:{value:0},weatherWet:{value:0},togeHDRI:{value:HDRI?.texture||null},togeSkyScale:{value:new V()},togeHDRIWeight:{value:0}};
 const body=shape+`
 varying vec3 vD;uniform vec3 solar,sunRGB,bounce,nightSky,nightHorizon;uniform float scaleR,star,directDisk,weatherWet;
 vec3 skySample(vec3 d){float u=max(0.,d.y);float h=exp(-5.*u);float az=max(0.,dot(normalize(vec2(d.x+.00001,d.z)),normalize(vec2(solar.x+.00001,solar.z))));
 return d.y<0.?bounce:rootSkyShape(d,solar,sunRGB,weatherWet)*scaleR+mix(nightSky,nightHorizon,h*(.40+.60*az));}
 float field(vec3 d){vec2 p=vec2(atan(d.x,d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5)*vec2(733.,311.);
 vec2 id=floor(p);float k=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);vec2 ctr=.20+.60*fract(vec2(k*139.,k*291.));
 vec2 delta=fract(p)-ctr;float rad=length(delta);float px=clamp(max(fwidth(p.x),fwidth(p.y)),.07,1.7);
 return step(.985,k)*(1.-smoothstep(.0,.15+px,rad))*.0016/max(1.,px*px)*smoothstep(.04,.30,d.y);}
 `;
 const vert='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 const domeVert='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*mat3(modelMatrix)*position.xyz,1.);gl_Position.z=gl_Position.w;}';
 const geo=new Sphere(100,44,22),mat=new Shader({side:1,depthWrite:false,uniforms:u,vertexShader:domeVert,fragmentShader:body+VISIBLE_SKY_GLSL+
 'void main(){vec3 d=normalize(vD);float disk=smoothstep(cos(.0054),cos(.00425),dot(d,solar))*directDisk;gl_FragColor=vec4(togeVisibleSky(d,skySample(d))+sunRGB*disk*12.+vec3(field(d)*star),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}),dome=new Mesh(geo,mat);
 dome.name='Haruna / continuous August sky';dome.frustumCulled=false;dome.renderOrder=-30001;scene.add(dome);
 const dryFogDensity=scene.fog?.density??0,dayFog=scene.fog?.color.clone(),nightFog=dayFog?.clone().setHex(0x0a101b),duskFog=dayFog?.clone().setHex(0x815f64);
 let probe=null,lastProbe=-1,lastTick=-1,lastWet=-1,lastProbeWet=-1,lastStart=departure(),s,q,air,probeLevel=0,probeHDRI={active:false,weight:0},photoMean=null;
 function probeAt(){const small=new Scene(),g=new Sphere(20,24,12),m=new Shader({side:1,depthWrite:false,toneMapped:false,uniforms:u,vertexShader:vert,fragmentShader:HDRI?.ready?body+HDRI_PROBE_GLSL+'void main(){vec3 d=normalize(vD);gl_FragColor=vec4(togeIndirectSky(d,skySample(d)),1.);}':body+'void main(){gl_FragColor=vec4(skySample(normalize(vD)),1.);}'});small.add(new Mesh(g,m));
 const gen=new PMREM(R),sh=R.shadowMap,snap=[sh.autoUpdate,sh.needsUpdate,R.getRenderTarget(),R.getActiveCubeFace(),R.getActiveMipmapLevel()];let target;
 try{sh.autoUpdate=false;sh.needsUpdate=false;target=gen.fromScene(small,0,.1,100,{size:64})}finally{[sh.autoUpdate,sh.needsUpdate]=snap;R.setRenderTarget(snap[2],snap[3],snap[4]);g.dispose();m.dispose();gen.dispose()}return target;}
 function refresh(force=false){
  const tick=Math.floor(c.minute*6),wet=Number(A.weather?.()??0)>=.5?1:0;if(!force&&tick===lastTick&&wet===lastWet){photoSky.update(s,wet,photoMean);return}lastTick=tick;lastWet=wet;
  s=solar(c.minute);q=radiometry(s,wet);air=atmosphere(s,q);u.weatherWet.value=wet;
  u.solar.value.set(s.x,s.y,s.z);u.sunRGB.value.set(...s.sunRGB);u.scaleR.value=q.shapeScale;
  u.bounce.value.set(...q.ground.map((v,k)=>v+air.ground[k]));
  u.nightSky.value.set(...air.sky);u.nightHorizon.value.set(...air.horizon);u.star.value=air.stars*(1-wet);u.directDisk.value=sm(-.35,.3,s.elev)*(1-wet);
  const envelope=regionalHDRIEnvelope(s,q,air);
  photoMean=envelope.scale;photoSky.update(s,wet,photoMean);
  u.togeSkyScale.value.set(...envelope.scale);u.togeHDRIWeight.value=HDRI?.ready?envelope.weight:0;
  const skyI=q.skyIrradiance.map((v,k)=>v+Math.PI*air.sky[k]),norm=Math.max(.00001,...skyI);
  hemi.color.setRGB(...skyI.map(v=>v/norm));hemi.groundColor.setRGB(...q.ground.map((v,k)=>(v+air.ground[k])*Math.PI/norm));hemi.intensity=.14*norm;
  sun.color.setRGB(...s.sunRGB);sun.intensity=q.dniScale;
  const level=.00001+q.shapeScale+air.sky[2],bucket=s.elev< -13?-1:Math.floor(c.minute/(Math.abs(s.elev)<13?2:20));
  if(force||!probe||bucket!==lastProbe||wet!==lastProbeWet){const next=probeAt();scene.environment=next.texture;probe?.dispose();probe=next;lastProbe=bucket;lastProbeWet=wet;probeLevel=level;probeHDRI={weatherWet:wet,active:!!HDRI?.ready,weight:u.togeHDRIWeight.value,upperRadianceScale:u.togeSkyScale.value.toArray(),source:HDRI?.ready?HDRI_SOURCE.url:null,reason:HDRI?.ready?null:HDRI?.reason||'analytic fallback'}}
  scene.environmentIntensity=.86*clamp(level/probeLevel,.35,2.4);
  if(dayFog){scene.fog.density=dryFogDensity+.002*wet;scene.fog.color.copy(nightFog).lerp(duskFog,sm(-9,-.5,s.elev)).lerp(dayFog,sm(-.5,10,s.elev));}
 }
 refresh(true);
 return {get solar(){return s},get exposure(){return air.exposure},get night(){return air.night},get minute(){return c.minute},get directShadow(){return air.shadow},get hdri(){return probeHDRI},get cabinWeather(){return lastWet},
  sampleCabinRadiance(rot){return regionalCabinRadiance(rot,s,q,air,lastWet,HDRI,sampleShape)},
  select(v){c.set(v);lastStart=departure();refresh(true)},step(sec){if(typeof A.worldMinute==='function'){const m=A.worldMinute();if(Number.isFinite(m)){c.set(m);refresh();return}}let d=departure();if(d!==lastStart){lastStart=d;c.set(d);refresh()}c.advance(sec);refresh()},
  restore(){probe=null;if(HDRI?.texture)HDRI.texture.needsUpdate=true;refresh(true)},dispose(){probe?.dispose();HDRI?.texture?.dispose();geo.dispose();mat.dispose();scene.remove(dome)}};
}
