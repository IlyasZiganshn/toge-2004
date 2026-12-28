"""Native c003 signage regression. Does not claim a calibrated game frame."""
from pathlib import Path
import re, sys, subprocess, json
from hashlib import sha1
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from build_preview import once
from astra_part2_signage import patch,SIGNAGE
base=Path(sys.argv[1]).read_bytes()
assert sha1(f'blob {len(base)}\0'.encode()+base).hexdigest()=='c003c01f750f6ebb3630f9193b2a3dfa85002690'
s=base.decode()
patched=patch(s,once)
subprocess.run(['node','--input-type=module','--check'],input=patched.encode(),check=True)
assert patched.count('__astraSignage.delineator(m(r,n*4.55,0),n,yaw)')==1
assert patched.count('__astraSignage.speedPost(m(s+10,-4.66,1.35)')==1
assert 'let e=m(r,n*4.55,.51);L(e,.083' not in patched
match=re.search(r'lights_physical_pars_fragment:`(.+?)`',s,re.S)
assert match,'native Three chunk missing'
chunk=match.group(1)
assert chunk.count('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;')==1
test=r"""
const assert=require('node:assert/strict');
const location={search:'?qa=1'},window={};
class Geom{
  constructor(...a){this.arg=a;this.transform=[]}
  rotateX(x){this.transform.push(['r',x]);return this}
  translate(...x){this.transform.push(['t',...x]);return this}
}
class wu extends Geom{}
class Su extends Geom{}
class Y{
  constructor(p){Object.assign(this,p);this.emissive={r:0,g:0,b:0};this.emissiveIntensity=1;}
  onBeforeCompile(shader){shader.prior=true;}
  customProgramCacheKey(){return 'native';}
}
class em extends Y{}
const scene={children:[]};
const instance=(geo,mat,capacity,shadow=false)=>{
  const mesh={geo,material:mat,capacity,shadow,count:0,args:[],instanceMatrix:{array:new Float32Array(16)}};
  scene.children.push(mesh);
  return (...a)=>{mesh.count++;mesh.args.push(a);};
};
const i_={lights_physical_pars_fragment:"""+json.dumps(chunk)+r"""};
"""+SIGNAGE+r"""
const sign=createAstraSignage(scene,instance,{type:'plane'});
const [post,frame,white,amber,speedPole]=scene.children;
assert.equal(post.geo.arg[2],1.02);
assert.equal(frame.geo.arg[0],.054);assert.equal(white.geo.arg[0],.045);
assert.equal(white.geo.transform[1][2],.93);
const p={x:20,y:0,z:30};
sign.delineator(p,-1,.4);sign.delineator(p,1,.4);
assert.equal(post.count,2);assert.equal(frame.count,2);
assert.equal(white.count,2);assert.equal(amber.count,2);
assert.equal(white.args[0][4],.4);assert.equal(amber.args[0][4],.4+Math.PI);
assert.equal(white.args[1][4],.4+Math.PI);assert.equal(amber.args[1][4],.4);
assert.ok(scene.children.slice(0,4).every(m=>m.receiveShadow===true));
const sh={uniforms:{},fragmentShader:'#include <lights_physical_pars_fragment>'};
white.material.onBeforeCompile(sh,{});
assert.equal(sh.prior,true);assert.ok(sh.fragmentShader.includes('astraRoadRetro(observation,entrance)'));
assert.ok(sh.fragmentShader.includes('getPointLightInfo')===false); // only native material lighting-pars chunk
assert.ok(sh.uniforms.uAstraRetroGain.value>800&&sh.uniforms.uAstraRetroGain.value<900);
assert.equal(sh.uniforms.uAstraRetroWhite.value,1);
const ar={uniforms:{},fragmentShader:'#include <lights_physical_pars_fragment>'};
amber.material.onBeforeCompile(ar,{});
assert.ok(ar.uniforms.uAstraRetroGain.value>500&&ar.uniforms.uAstraRetroGain.value<560);
assert.equal(ar.uniforms.uAstraRetroWhite.value,0);
assert.equal(white.material.emissive.r,0);
const texture={test:true},round=sign.board(texture,'round');
round(p,.78,.78,1,.4);
const [face,back,...rails]=scene.children.slice(5);
assert.equal(face.material.retroreflectivity,.92);
assert.equal(face.material.emissive.r,0);
assert.equal(back.geo.arg[0],.5);assert.equal(back.geo.arg[2],.014);assert.equal(rails.length,2);
assert.equal(face.count,1);assert.equal(back.count,1);
assert.ok(rails.every(x=>x.count===1));
assert.equal(window.qaPart2Signs.geometry.spacing,32/3);
assert.equal(window.qaPart2Signs.geometry.lensHeight,.93);
assert.equal(window.qaPart2Signs.geometry.lensDiameter,.09);
console.log('PASS: source pin, full JS syntax, native lighting-pars hook, 1984 physical assembly, paired directional colors, passive sign plate and rails');
"""
subprocess.run(['node','-'],input=test.encode(),check=True)

