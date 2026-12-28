"""OE coupe lighting, applied to the verified v2-11 build by build_preview.

No redistributed model or texture. The existing Martin Trafas (CC BY 4.0)
Zenki body keeps its author attribution, native pigment, UV and optical passes.
The reflector positions below were measured from its existing local-space mesh;
photometric levels and incandescent time constants are engineering estimates.
"""

MODULES = ()

def _one(s, old, new):
    if s.count(old) != 1:
        raise ValueError("AE86 circuit anchor differs: " + old[:80])
    return s.replace(old, new, 1)

CIRCUITS = r"""
// One filtered electrical circuit per colour/function (and per turn side).
// Absolute luminous intensity in cd, NOT a benchmarked OEM goniometry.
const __astraLampCd = {value:new Float32Array(4)};
let __astraLampBound=false, __astraDashPower=0;
function __astraHeat(dt,current,target){
  const tau=target>current?.046:.082;
  const next=current+(target-current)*(-Math.expm1(-dt/tau));
  return target===0&&next<.0001?0:next;
}
function __astraWire(dt,parking,braking,powered,reverse,blinker){
  const cd=__astraLampCd.value;
  dt=Number.isFinite(dt)?Math.min(.25,Math.max(0,dt)):0;
  const rear=braking?54:parking?6:0;
  const left=blinker===-1||blinker===2?55:0;
  const right=blinker===1||blinker===2?55:0;
  // Warm-up and afterglow of incandescent filaments, not LED square pulses.
  cd[0]=__astraHeat(dt,cd[0],rear);cd[1]=__astraHeat(dt,cd[1],left);
  cd[2]=__astraHeat(dt,cd[2],right);cd[3]=__astraHeat(dt,cd[3],powered&&reverse?52:0);
}
function __astraVfd(power,setting,parking){
  const knob=Number.isFinite(setting)?Math.min(1.5,Math.max(0,setting)):1;
  return __astraDashPower=power?knob*(parking?.64:1):0;
}
function __astraSignalLens(mesh,material){
  const pos=mesh.geometry.getAttribute('position');
  if(!pos||pos.count!==5672)throw Error('Unexpected AE86 combination lens geometry');
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(sh,renderer){
    previous.call(this,sh,renderer);
    const slot='gl_FragColor=vec4(totalSpecular*(Rplate/max(Fsch,.0001)),0.0);';
    if(!sh.fragmentShader.includes(slot)||!sh.vertexShader.includes('#include <begin_vertex>'))throw Error('AE86 combination lens shader hooks unavailable');
    sh.uniforms.uAstraLampCd=__astraLampCd;
    sh.vertexShader='varying vec3 vAstraLensP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAstraLensP=position;');
    sh.fragmentShader=`varying vec3 vAstraLensP;
uniform vec4 uAstraLampCd;
float astraBowl(vec2 d){return 1./(1.+dot(d,d)*2.7);}
`+sh.fragmentShader.replace(slot,`
// Retain the original thin-plate reflection and transmitted background.
// Illuminate only the source-model cells: clear reverse, amber turn, red
// stop/tail. Sampling its own albedo avoids cutting through moulded seams.
vec3 emission=vec3(0.);
if(dot(uAstraLampCd,vec4(1.))>.0001){
vec3 pL=vAstraLensP;
float xL=abs(pL.x), rearL=step(0.,pL.z);
vec3 glassL=max(diffuseColor.rgb,vec3(0.));
float redL=max(glassL.r,.00001);
float clearL=smoothstep(.54,.80,min(glassL.g,glassL.b)/redL);
float amberL=(1.-clearL)*smoothstep(.035,.078,glassL.g/redL);
float stopL=rearL*(1.-clearL)*(1.-amberL);
float lampTurn=pL.x<0.?uAstraLampCd.y:uAstraLampCd.z;
// Real native reflector bulb centres (metres). The broad pedestal represents
// the lined reflector; local lobes are the hot centres behind its diffuser.
float stopSpread=.38+.62*max(
    astraBowl((vec2(xL,pL.y)-vec2(.3758,.6817))/vec2(.071,.060)),
    max(astraBowl((vec2(xL,pL.y)-vec2(.4719,.7175))/vec2(.060,.044)),
        astraBowl((vec2(xL,pL.y)-vec2(.5736,.6787))/vec2(.067,.062))));
float turnSpread=rearL>.5?
    .40+.60*astraBowl((vec2(xL,pL.y)-vec2(.6824,.6786))/vec2(.061,.064)):
    (pL.y>.54?.36+.64*astraBowl((pL.zy-vec2(-1.712,.592))/vec2(.089,.026)):
                .36+.64*astraBowl((vec2(xL,pL.y)-vec2(.525,.477))/vec2(.092,.034)));
float reverseSpread=.38+.62*astraBowl((vec2(xL,pL.y)-vec2(.4719,.6544))/vec2(.042,.039));
float panel=stopL*stopSpread*uAstraLampCd.x/.020+
    amberL*turnSpread*lampTurn/(rearL>.5?.010:(pL.y>.54?.009:.014))+
    rearL*clearL*reverseSpread*uAstraLampCd.w/.0068;
vec3 tungsten=glassL*vec3(1.,.72,.49);
vec3 bulbColor=tungsten/max(.001,dot(tungsten,vec3(.2126,.7152,.0722)));
emission=bulbColor*panel*(3.14159265/95000.);
}
gl_FragColor=vec4(totalSpecular*(Rplate/max(Fsch,.0001))+emission,0.);
`);
  };
  material.customProgramCacheKey=()=>key+'|astra-native-combination-lens-v1';
  material.needsUpdate=true;
  __astraLampBound=true;
}
if(new URLSearchParams(location.search).get('qa')==='1')
  Object.defineProperty(window,'qaAstraCarArt',{get:()=>({
    registered:__astraLampBound, candela:Array.from(__astraLampCd.value),
    channels:['tailStop','turnLeft','turnRight','reverse'],vfdDrive:__astraDashPower
  })});
"""

def patch(source):
    source = _one(source, 'async function __donorLoad(){',
                  CIRCUITS+'\nasync function __donorLoad(){')
    source = _one(source, 'if(head)__nativeLampLens(o,reflect);',
                  "if(head)__nativeLampLens(o,reflect);"
                  "else if(o.name==='CarBody_LampCovers_0')__astraSignalLens(o,reflect);")
    # Update before main view AND the live rear-view passes. No new geometry,
    # textures, render passes or allocations per camera/mirror.
    source = _one(source, ';let te=vA(w*3.6,',
                  ";__astraWire(r,!!(cj||mk),$.brakeLine>.035,$.ignition.phase!=='off',"
                  "$.gear===0,dj&&(lj===2||$.ignition.phase!=='off')?lj:0);let te=vA(w*3.6,")
    source = _one(source, 'nativeCluster?.set(e,t,p,m,$.ignition.phase!==`off`)',
                  'nativeCluster?.set(e,t,p,m,__astraVfd($.ignition.phase!==`off`,h,!!(cj||mk)))')
    source = _one(source, 'uniforms.uAE86Power.value=power?1:0;',
                  'uniforms.uAE86Power.value=power;')
    # Previously the active speed digits remained painted into the albedo
    # with the key removed. Non-emitting native glass remains reflective.
    source = _one(source, 'diffuseColor.rgb=vec3(.009,.012,.011)+nativeEmission*mask*.035;',
                  'diffuseColor.rgb=vec3(.009,.012,.011)+nativeEmission*mask*.035*uAE86Power;')
    return source
