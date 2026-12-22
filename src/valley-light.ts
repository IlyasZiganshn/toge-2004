// Mikage Pass: single scattering between eye and visible opaque exterior SURFACE.
// Metres, linear-light transport, compact finite source regions. No cabin or full-screen exposure change.
import * as T from "three";
export function extinction(length:number,wet:number) {
  return 1-Math.exp(-Math.max(0,length)*(.0034+.0049*Math.max(0,Math.min(1,wet))));
}
export function segmentInSphere(eye:T.Vector3,target:T.Vector3,center:T.Vector3,radius:number){
  const delta=target.clone().sub(eye),range=delta.length(); if(range<.001) return 0;
  delta.multiplyScalar(1/range); const rel=center.clone().sub(eye),along=rel.dot(delta);
  const radius2=radius*radius-(rel.lengthSq()-along*along);if(radius2<=0)return 0;
  const half=Math.sqrt(radius2);return Math.max(0,Math.min(range,along+half)-Math.max(0,along-half));
}
export const valleyGlsl=`
uniform float uValleyNight,uValleyWater;
uniform vec4 uFixture0,uFixture1; uniform vec3 uSpec0,uSpec1;
varying vec3 vMikageWorld;
vec3 valleyMist(vec3 eye,vec3 dir,float range,vec4 light,vec3 spectrum){
  vec3 rel=light.xyz-eye;float centre=dot(rel,dir);vec3 side=rel-dir*centre;
  float rho2=dot(side,side),radius=11.5+4.*uValleyWater;
  float halfBound=sqrt(max(0.,radius*radius-rho2));
  float a=max(0.,centre-halfBound),b=min(range,centre+halfBound);
  if(b<=a||light.w<=.001)return vec3(0.);
  float perp=sqrt(rho2+1.75);
  float integral=(atan((b-centre)/perp)-atan((a-centre)/perp))/perp;
  vec3 nearest=eye+dir*clamp(centre,a,b);
  // Downward luminaire shielding. Small leakage above the hood through cloud droplets.
  float lower=1.-smoothstep(-.25,3.5,nearest.y-light.y);
  float edge=1.-smoothstep(.32,1.,rho2/(radius*radius));
  return spectrum*light.w*integral*edge*(.04+.96*lower)*(.024+.071*uValleyWater);
}
vec3 valleyTransfer(vec3 base,vec3 P){
  if(uValleyNight<.0001)return base;
  vec3 ray=P-cameraPosition; float len=max(.001,length(ray));vec3 D=ray/len;
  float moisture=clamp(uValleyWater,0.,1.);
  float dy=max(0.,ray.y)/19.;
  float column=dy>.02?(1.-exp(-dy))/dy:1.;
  float tau=len*(.0034+.0049*moisture)*column;
  float trans=exp(-tau);
  // Overcast horizon toward the inhabited valley (-X); uphill and zenith see much less.
  float horizon=exp(-3.5*abs(D.y-.07));
  float opening=smoothstep(-.78,.63,dot(D.xz,normalize(vec2(-.85,-.42))));
  vec3 air=mix(vec3(.008,.012,.018),vec3(.040,.052,.063),horizon*(.23+.77*opening));
  air*=.89+.11*moisture;
  return base*trans+air*(1.-trans)+valleyMist(cameraPosition,D,len,uFixture0,uSpec0)+valleyMist(cameraPosition,D,len,uFixture1,uSpec1);
}`;
export function atmosphereUniforms(){return {uValleyNight:{value:0},uValleyWater:{value:0},uFixture0:{value:new T.Vector4()},uFixture1:{value:new T.Vector4()},uSpec0:{value:new T.Color()},uSpec1:{value:new T.Color()}};
  }
export function exteriorTransport(scene:T.Scene,rig:T.Group,state:ReturnType<typeof atmosphereUniforms>){
  const marked=new WeakSet<T.Material>(); let prev=NaN;
  function patch(m:T.Material){
    if(marked.has(m)||m.transparent||!('fog' in m)||!m.fog || m instanceof T.ShaderMaterial)return;
    marked.add(m);const old=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.onBeforeCompile=function(sh,ren){old.call(m,sh,ren);Object.assign(sh.uniforms,state);
      sh.vertexShader='varying vec3 vMikageWorld;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 mikageP=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mikageP=instanceMatrix*mikageP;
        #endif
        vMikageWorld=(modelMatrix*mikageP).xyz;`);
      sh.fragmentShader=valleyGlsl+'\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight=mix(outgoingLight,valleyTransfer(outgoingLight,vMikageWorld),uValleyNight);
       #include <opaque_fragment>`).replace('#include <fog_fragment>',`vec3 mikageNoFog=gl_FragColor.rgb;
       #include <fog_fragment>
       ${m.userData.ridge?`#ifdef USE_FOG
         gl_FragColor.rgb=mix(mikageNoFog,fogColor,1.-exp(-.0041*max(0.,vFogDepth)));
       #endif`:""}
       gl_FragColor.rgb=mix(gl_FragColor.rgb,mikageNoFog,uValleyNight);`);
    };
    m.customProgramCacheKey=()=>key+'|valley-aerial-2'+(m.userData.ridge?'R':'');m.needsUpdate=true;
  }
  function visit(o:T.Object3D){if(o===rig)return;if(o instanceof T.Mesh){const m:T.Material|T.Material[]=o.material;if(Array.isArray(m))m.forEach(patch);else patch(m);}for(const c of o.children)visit(c);}
  const fixtures=scene.children.filter((o):o is T.SpotLight=>o instanceof T.SpotLight&&o.name==="Mikage road fixture");
  return (s:number,light:number,wet:number,tunnel:boolean,force=false)=>{
    state.uValleyNight.value=tunnel?0:1-T.MathUtils.smoothstep(light,.025,.36);state.uValleyWater.value=wet;
    const cell=Math.floor(s/32); if(cell!==prev||force){prev=cell;visit(scene);}
    for(let i=0;i<fixtures.length&&i<2;i++){const l=fixtures[i],u=i?state.uFixture1:state.uFixture0,c=i?state.uSpec1:state.uSpec0;
      u.value.set(l.position.x,l.position.y,l.position.z,l.intensity/250);c.value.copy(l.color);}
  };
}
