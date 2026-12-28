"""Self-contained regression checks. Pass the exact v2-11 main JS as argv[1]."""
from pathlib import Path
from hashlib import sha1
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import astra_car_art

baseline = Path(sys.argv[1]).read_bytes()
assert sha1(f"blob {len(baseline)}\0".encode()+baseline).hexdigest() == "a682be3d1614050b3d0523bebe0b1dd6ddf503fc"
source = baseline.decode("utf8")
patched = astra_car_art.patch(source)
subprocess.run(["node", "--input-type=module", "--check"],input=patched.encode("utf8"),check=True)
try:
    astra_car_art.patch(patched)
except ValueError:
    pass
else:
    raise AssertionError("Patch should refuse double application")

# Execute the same JS circuit functions shipped in the real bundle. The shader
# test is a registration/source test; it is NOT a real GPU visual signoff.
test_js = r"""
const assert = require('node:assert/strict');
const location={search:'?qa=1'},window={};
""" + astra_car_art.CIRCUITS + r"""
function state(){return window.qaAstraCarArt.candela}
function settle(f){for(let i=0;i<120;i++) __astraWire(1/120,...f)}
function near(a,b,eps=.002){assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`)}
function run(fps){__astraLampCd.value.fill(0); for(let f=0;f<fps/2;f++)__astraWire(1/fps,true,true,true,true,2);return state()}
const a=run(30),b=run(120);a.forEach((v,i)=>near(v,b[i],.0001));
settle([false,false,false,true,0]);state().forEach(x=>near(x,0));
settle([true,false,true,false,0]);near(state()[0],6);
settle([true,true,true,true,-1]);assert.ok(state()[0]>50&&state()[1]>54&&state()[3]>51&&state()[2]<.001);
settle([false,false,true,false,1]);assert.ok(state()[1]<.001&&state()[2]>54);
settle([false,false,false,false,2]);assert.ok(state()[1]>54&&state()[2]>54&&state()[3]<.001);
settle([false,false,true,false,0]);__astraWire(1/120,false,true,true,false,0);assert.ok(state()[0]>0&&state()[0]<54);
assert.equal(__astraVfd(false,1,true),0);assert.equal(__astraVfd(true,.5,false),.5);assert.equal(__astraVfd(true,1,true),.64);
assert.equal(__astraVfd(true,NaN,false),1);
const mat={onBeforeCompile(sh){sh.prior=true},customProgramCacheKey(){return 'authored'}};
const mesh={geometry:{getAttribute(){return {count:5672}}}};
__astraSignalLens(mesh,mat);
const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'gl_FragColor=vec4(totalSpecular*(Rplate/max(Fsch,.0001)),0.0);'};
mat.onBeforeCompile(shader,{});
assert.ok(shader.prior&&shader.vertexShader.includes('vAstraLensP=position;'));
assert.ok(shader.fragmentShader.includes('emission=bulbColor*panel')&&shader.fragmentShader.includes('1.-clearL'));
assert.equal(shader.uniforms.uAstraLampCd,__astraLampCd);assert.ok(mat.customProgramCacheKey().startsWith('authored|'));
assert.equal(window.qaAstraCarArt.registered,true);
assert.throws(()=>__astraSignalLens({geometry:{getAttribute(){return {count:1}}}},mat));
assert.throws(()=>mat.onBeforeCompile({vertexShader:'',fragmentShader:'',uniforms:{}},{}));
console.log('PASS: source pin, JS syntax, double-patch rejection, 30/120 Hz, tail/stop/turn/hazard/reverse, VFD, geometry and shader hooks');
"""
subprocess.run(["node", "-"],input=test_js.encode("utf8"),check=True)
