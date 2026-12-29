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
export function regionalCycle(A,scene,sun,hemi){
 const {solar,radiometry,shape,V,Sphere,Mesh,Shader,Scene,PMREM,renderer:R,departure}=A;
 const c=clock24(departure()),u={solar:{value:new V()},sunRGB:{value:new V()},scaleR:{value:0},bounce:{value:new V()},nightSky:{value:new V()},nightHorizon:{value:new V()},star:{value:0},directDisk:{value:0}};
 const body=shape+`
 varying vec3 vD;uniform vec3 solar,sunRGB,bounce,nightSky,nightHorizon;uniform float scaleR,star,directDisk;
 vec3 skySample(vec3 d){float u=max(0.,d.y);float h=exp(-5.*u);float az=max(0.,dot(normalize(vec2(d.x+.00001,d.z)),normalize(vec2(solar.x+.00001,solar.z))));
 return d.y<0.?bounce:rootSkyShape(d,solar,sunRGB,0.)*scaleR+mix(nightSky,nightHorizon,h*(.40+.60*az));}
 float field(vec3 d){vec2 p=vec2(atan(d.x,d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5)*vec2(733.,311.);
 vec2 id=floor(p);float k=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);vec2 ctr=.20+.60*fract(vec2(k*139.,k*291.));
 vec2 delta=fract(p)-ctr;float rad=length(delta);float px=clamp(max(fwidth(p.x),fwidth(p.y)),.07,1.7);
 return step(.985,k)*(1.-smoothstep(.0,.15+px,rad))*.0016/max(1.,px*px)*smoothstep(.04,.30,d.y);}
 `;
 const vert='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 const domeVert='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position.xyz,1.);gl_Position.z=gl_Position.w;}';
 const geo=new Sphere(100,44,22),mat=new Shader({side:1,depthWrite:false,uniforms:u,vertexShader:domeVert,fragmentShader:body+
 'void main(){vec3 d=normalize(vD);float disk=smoothstep(cos(.0054),cos(.00425),dot(d,solar))*directDisk;gl_FragColor=vec4(skySample(d)+sunRGB*disk*12.+vec3(field(d)*star),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}),dome=new Mesh(geo,mat);
 dome.name='Haruna / continuous August sky';dome.frustumCulled=false;dome.renderOrder=-30001;scene.add(dome);
 const dayFog=scene.fog?.color.clone(),nightFog=dayFog?.clone().setHex(0x0a101b),duskFog=dayFog?.clone().setHex(0x815f64);
 let probe=null,lastProbe=-1,lastTick=-1,lastStart=departure(),s,q,air,probeLevel=0;
 function probeAt(){const small=new Scene(),g=new Sphere(20,24,12),m=new Shader({side:1,depthWrite:false,toneMapped:false,uniforms:u,vertexShader:vert,fragmentShader:body+'void main(){gl_FragColor=vec4(skySample(normalize(vD)),1.);}'});small.add(new Mesh(g,m));
 const gen=new PMREM(R),sh=R.shadowMap,snap=[sh.autoUpdate,sh.needsUpdate,R.getRenderTarget(),R.getActiveCubeFace(),R.getActiveMipmapLevel()];let target;
 try{sh.autoUpdate=false;sh.needsUpdate=false;target=gen.fromScene(small,0,.1,100,{size:64})}finally{[sh.autoUpdate,sh.needsUpdate]=snap;R.setRenderTarget(snap[2],snap[3],snap[4]);g.dispose();m.dispose();gen.dispose()}return target;}
 function refresh(force=false){
  const tick=Math.floor(c.minute*6);if(!force&&tick===lastTick)return;lastTick=tick;
  s=solar(c.minute);q=radiometry(s,0);air=atmosphere(s,q);
  u.solar.value.set(s.x,s.y,s.z);u.sunRGB.value.set(...s.sunRGB);u.scaleR.value=q.shapeScale;
  u.bounce.value.set(...q.ground.map((v,k)=>v+air.ground[k]));
  u.nightSky.value.set(...air.sky);u.nightHorizon.value.set(...air.horizon);u.star.value=air.stars;u.directDisk.value=sm(-.35,.3,s.elev);
  const skyI=q.skyIrradiance.map((v,k)=>v+Math.PI*air.sky[k]),norm=Math.max(.00001,...skyI);
  hemi.color.setRGB(...skyI.map(v=>v/norm));hemi.groundColor.setRGB(...q.ground.map((v,k)=>(v+air.ground[k])*Math.PI/norm));hemi.intensity=.14*norm;
  sun.color.setRGB(...s.sunRGB);sun.intensity=q.dniScale;
  const level=.00001+q.shapeScale+air.sky[2],bucket=s.elev< -13?-1:Math.floor(c.minute/(Math.abs(s.elev)<13?2:20));
  if(force||!probe||bucket!==lastProbe){const next=probeAt();scene.environment=next.texture;probe?.dispose();probe=next;lastProbe=bucket;probeLevel=level}
  scene.environmentIntensity=.86*clamp(level/probeLevel,.35,2.4);
  if(dayFog){scene.fog.color.copy(nightFog).lerp(duskFog,sm(-9,-.5,s.elev)).lerp(dayFog,sm(-.5,10,s.elev));}
 }
 refresh(true);
 return {get solar(){return s},get exposure(){return air.exposure},get night(){return air.night},get minute(){return c.minute},get directShadow(){return air.shadow},
  select(v){c.set(v);lastStart=departure();refresh(true)},step(sec){let d=departure();if(d!==lastStart){lastStart=d;c.set(d);refresh()}c.advance(sec);refresh()},
  restore(){probe=null;refresh(true)},dispose(){probe?.dispose();geo.dispose();mat.dispose();scene.remove(dome)}};
}
