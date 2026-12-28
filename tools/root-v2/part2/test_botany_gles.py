"""Tiny GLES fixture exercising blade geometry and both exact wind hooks.
This does not boot Three or the full game. Tests syntax and deformation of
the standalone generated vertex programs through Mesa/llvmpipe on Linux.
"""
import ctypes as C
import ctypes.util
import subprocess,json,os
from pathlib import Path
os.environ.setdefault("EGL_PLATFORM","surfaceless")
os.environ.setdefault("MESA_SHADER_CACHE_DISABLE","true")
js=Path(__file__).with_name("astra-part2-botany.mjs").resolve().as_uri()
script='''import {buildVergeGrass,installGrassWind} from %s;
const geometry=buildVergeGrass(0), clock={value:0};
function create(visible){
 const mat={onBeforeCompile(){},customProgramCacheKey(){return "mock";}};
 const sh={uniforms:{},vertexShader:
   "precision highp float;attribute vec3 position,normal;attribute vec2 uv;void main(){\\n#include <beginnormal_vertex>\\n#include <begin_vertex>\\ngl_Position=vec4(transformed.x*1.42,(transformed.y-.55)*1.45,transformed.z*.3,1.);}",fragmentShader:
   "precision highp float;void main(){vec4 diffuseColor=vec4(.15,.24,.05,1.);\\n#include <map_fragment>\\ngl_FragColor=diffuseColor;}"};
 installGrassWind(mat,clock,visible).onBeforeCompile(sh);
 sh.vertexShader=sh.vertexShader.replace("#include <beginnormal_vertex>","vec3 objectNormal=normal;").replace("#include <begin_vertex>","vec3 transformed=position;");
 // GLES requires explicit float precision before the exact hook preamble.
 sh.vertexShader="precision highp float;uniform mat4 instanceMatrix;\\n"+sh.vertexShader;
 sh.fragmentShader="precision highp float;\\n"+sh.fragmentShader.replace("#include <map_fragment>","");
 return sh;
}
console.log(JSON.stringify({geometry,visible:create(true),depth:create(false)}));'''%json.dumps(js)
data=json.loads(subprocess.check_output(["node","--input-type=module","-e",script],text=True))
E=C.CDLL(ctypes.util.find_library("EGL"));G=C.CDLL(ctypes.util.find_library("GLESv2"))
I=C.c_int;U=C.c_uint;F=C.c_float;P=C.c_void_p;S=C.c_char_p
def fn(lib,name,ret,*args):
    x=getattr(lib,name);x.restype=ret;x.argtypes=args;return x
gl=lambda name,ret,*args:fn(G,name,ret,*args)
display=fn(E,"eglGetDisplay",P,P)(None)
major=I();minor=I()
assert fn(E,"eglInitialize",U,P,P,P)(display,C.byref(major),C.byref(minor))
assert fn(E,"eglBindAPI",U,U)(0x30A0)
attrs=(I*13)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
cfg=P();count=I();assert fn(E,"eglChooseConfig",U,P,P,P,I,P)(display,attrs,C.byref(cfg),1,C.byref(count)) and count.value
W=H=256
surf=fn(E,"eglCreatePbufferSurface",P,P,P,P)(display,cfg,(I*5)(0x3057,W,0x3056,H,0x3038))
ctx=fn(E,"eglCreateContext",P,P,P,P,P)(display,cfg,None,(I*3)(0x3098,2,0x3038))
assert surf and ctx and fn(E,"eglMakeCurrent",U,P,P,P,P)(display,surf,surf,ctx)
def compile_shader(kind,code):
    sh=gl("glCreateShader",U,U)(kind);src=(S*1)(code.encode())
    gl("glShaderSource",None,U,I,P,P)(sh,1,src,None)
    gl("glCompileShader",None,U)(sh);ok=I()
    gl("glGetShaderiv",None,U,U,P)(sh,0x8B81,C.byref(ok))
    if not ok.value:
        out=C.create_string_buffer(4096);gl("glGetShaderInfoLog",None,U,I,P,P)(sh,4096,None,out);raise RuntimeError(out.value)
    return sh
def program(part):
    a=compile_shader(0x8B31,part["vertexShader"]);b=compile_shader(0x8B30,part["fragmentShader"])
    p=gl("glCreateProgram",U)()
    for s in [a,b]:gl("glAttachShader",None,U,U)(p,s)
    for i,key in enumerate(["position","normal","uv"]):gl("glBindAttribLocation",None,U,U,S)(p,i,key.encode())
    gl("glLinkProgram",None,U)(p);ok=I();gl("glGetProgramiv",None,U,U,P)(p,0x8B82,C.byref(ok))
    if not ok.value:
        out=C.create_string_buffer(4096);gl("glGetProgramInfoLog",None,U,I,P,P)(p,4096,None,out);raise RuntimeError(out.value)
    return p
visible=program(data["visible"]);depth=program(data["depth"])
m=data["geometry"];coords=(F*len(m["position"]))(*m["position"])
nv=len(m["position"])//3;normals=(F*(nv*3))(*([0,1,0]*nv));uv=(F*len(m["uv"]))(*m["uv"])
idx=(C.c_ushort*len(m["indices"]))(*m["indices"])
idmat=(F*16)(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)
for k,n,ptr in [(0,3,coords),(1,3,normals),(2,2,uv)]:
    gl("glEnableVertexAttribArray",None,U)(k);gl("glVertexAttribPointer",None,U,I,U,C.c_ubyte,I,P)(k,n,0x1406,0,0,ptr)
gl("glViewport",None,I,I,I,I)(0,0,W,H);gl("glClearColor",None,F,F,F,F)(0,0,0,0)
def image(p,time):
    gl("glUseProgram",None,U)(p)
    loc=lambda name:gl("glGetUniformLocation",I,U,S)(p,name.encode())
    gl("glUniformMatrix4fv",None,I,I,C.c_ubyte,P)(loc("instanceMatrix"),1,0,idmat)
    gl("glUniform1f",None,I,F)(loc("uVergeWindTime"),time)
    gl("glClear",None,U)(0x4000)
    gl("glDrawElements",None,U,I,U,P)(4,len(idx),0x1403,idx)
    px=(C.c_ubyte*(W*H*4))();gl("glReadPixels",None,I,I,I,I,U,U,P)(0,0,W,H,0x1908,0x1401,px)
    return bytes(px)[3::4]
a=image(visible,0.1);b=image(visible,1.5);c=image(depth,1.5)
assert sum(x>0 for x in a)>1000
assert sum(x!=y for x,y in zip(a,b))>80
assert b==c,"Visible and depth geometry diverged"
assert gl("glGetError",U)()==0
print(json.dumps({"renderer":gl("glGetString",S,U)(0x1F01).decode(),"bladeCount":m["bladeCount"],
    "pixels":sum(x>0 for x in a),"windChangedPixels":sum(x!=y for x,y in zip(a,b)),
    "depthMaskMatches":b==c}))

