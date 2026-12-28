"""Surfaceless EGL test of the exact generated 1984 reflector response.
This samples the native lobe itself, not a game scene or a calibrated headlamp.
"""
from astra_part2_signage import SIGNAGE
import ctypes as C
import ctypes.util
import os,re
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('MESA_SHADER_CACHE_DISABLE','true')
I=C.c_int;U=C.c_uint;P=C.c_void_p;S=C.c_char_p;F=C.c_float
def call(lib,key,result,*args):
    f=getattr(lib,key);f.restype=result;f.argtypes=args;return f
E=C.CDLL(ctypes.util.find_library('EGL'));G=C.CDLL(ctypes.util.find_library('GLESv2'))
display=call(E,'eglGetDisplay',P,P)(None)
major=I();minor=I()
assert call(E,'eglInitialize',U,P,C.POINTER(I),C.POINTER(I))(display,C.byref(major),C.byref(minor))
assert call(E,'eglBindAPI',U,U)(0x30A0)
attrib=(I*13)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
cfg=P();n=I()
assert call(E,'eglChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(display,attrib,C.byref(cfg),1,C.byref(n)) and n.value
surface=call(E,'eglCreatePbufferSurface',P,P,P,C.POINTER(I))(display,cfg,(I*5)(0x3057,4,0x3056,4,0x3038))
ctx=call(E,'eglCreateContext',P,P,P,P,C.POINTER(I))(display,cfg,None,(I*3)(0x3098,2,0x3038))
assert surface and ctx and call(E,'eglMakeCurrent',U,P,P,P,P)(display,surface,surface,ctx)
gl=lambda key,result,*args:call(G,key,result,*args)
def compile(kind,code):
    sh=gl('glCreateShader',U,U)(kind)
    src=(S*1)(code.encode())
    gl('glShaderSource',None,U,I,C.POINTER(S),P)(sh,1,src,None)
    gl('glCompileShader',None,U)(sh)
    ok=I();gl('glGetShaderiv',None,U,U,C.POINTER(I))(sh,0x8B81,C.byref(ok))
    if not ok.value:
        err=C.create_string_buffer(8192)
        gl('glGetShaderInfoLog',None,U,I,P,P)(sh,8192,None,err);raise AssertionError(err.value)
    return sh
source=re.search(r'float astraRoadRetro\(.*?\n\}',SIGNAGE,re.S).group(0)
v=compile(0x8B31,'attribute vec2 xy;void main(){gl_Position=vec4(xy,0.,1.);}')
f=compile(0x8B30,'precision highp float;uniform vec2 angles;uniform float uAstraRetroWhite;\n'+source+
          '\nvoid main(){float k=floor(astraRoadRetro(angles.x,angles.y)*65535.);gl_FragColor=vec4(floor(k/256.)/255.,mod(k,256.)/255.,0.,1.);}')
prog=gl('glCreateProgram',U)()
attach=gl('glAttachShader',None,U,U);attach(prog,v);attach(prog,f)
gl('glBindAttribLocation',None,U,U,S)(prog,0,b'xy');gl('glLinkProgram',None,U)(prog)
ok=I();gl('glGetProgramiv',None,U,U,C.POINTER(I))(prog,0x8B82,C.byref(ok))
assert ok.value
gl('glUseProgram',None,U)(prog)
quad=(F*8)(-1,-1,1,-1,-1,1,1,1)
gl('glVertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(0,2,0x1406,0,0,quad)
gl('glEnableVertexAttribArray',None,U)(0)
gl('glViewport',None,I,I,I,I)(0,0,4,4)
loc=lambda s:gl('glGetUniformLocation',I,U,S)(prog,s)
ang=loc(b'angles');wh=loc(b'uAstraRetroWhite')
def measure(alpha,beta,white):
    gl('glUniform2f',None,I,F,F)(ang,alpha,beta)
    gl('glUniform1f',None,I,F)(wh,float(white))
    gl('glDrawArrays',None,U,I,I)(5,0,4)
    pixel=(C.c_ubyte*4)()
    gl('glReadPixels',None,I,I,I,I,U,U,P)(2,2,1,1,0x1908,0x1401,pixel)
    return (pixel[0]*256+pixel[1])/65535
for white,mid,last in [(True,17/35,.55/35),(False,11/22,.34/22)]:
    for a,wanted in [(.2,1),(.5,mid),(1.5,last)]:
        for b,r in [(0,1),(10,.8),(20,.6)]:
            got=measure(a,b,white)
            assert abs(got-wanted*r)<.001,(a,b,white,got,wanted*r)
    assert measure(8,0,white)<.0001
    assert measure(.2,60,white)==0
print('PASS: generated GLSL compiled and sampled with '+gl('glGetString',S,U)(0x1F01).decode()+
      '; both directional colours preserve normalized observation/entrance data, off-axis return disappears.')

