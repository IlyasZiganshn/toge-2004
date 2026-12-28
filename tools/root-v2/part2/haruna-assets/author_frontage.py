"""Author an original fictional Shakemachi lodging/shop frontage, glTF metres/Y-up.
Run: python author_frontage.py [output-directory]. Python 3 stdlib only.
No downloaded assets, glyphs, fonts, imagery, geometry, or runtime dependencies.
"""
import hashlib, json, math, random, struct, sys, zlib
from pathlib import Path
from collections import defaultdict
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent
OUT.mkdir(exist_ok=True,parents=True)
# name, base sRGB, roughness, metallic, texture kind. Textured swatches are
# generated, not scans: timber fibres/knots, lime surface, metal patina.
MATS=[('sugi weathered boards',(150,112,77),.83,0,'wood'),('smoke brown joinery',(97,70,49),.86,0,'wood'),('cut timber faces',(179,140,99),.78,0,'wood'),('warm lime plaster',(208,197,171),.92,0,'plaster'),('blued sheet-steel roof',(97,108,107),.59,.38,'zinc'),('old roof seam and gutter',(107,111,105),.60,.45,'zinc'),('cast stone footing',(139,139,125),.93,0,'plaster'),('translucent paper appearance',(208,195,159),.93,0,''),('dark inset glazing',(71,89,85),.28,.16,''),('indigo woven cotton',(56,75,83),.98,0,'linen'),('unbleached textile border',(192,180,151),.97,0,'linen'),('blackened iron',(58,60,53),.67,.37,''),('unglazed brown stoneware',(137,97,73),.85,0,'plaster'),('aged junction box',(165,160,135),.73,.16,'zinc')]
WOOD,JOIN,CUT,PLASTER,ROOF,METAL,STONE,PAPER,GLASS,INDIGO,CREAM,IRON,CLAY,BOX=range(len(MATS))
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def mul(a,s):return tuple(x*s for x in a)
def norm(a):return math.sqrt(sum(x*x for x in a))
def unit(a):return mul(a,1/norm(a))
def cross(a,b):return(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def face_uv(p,n):
 a=max(range(3),key=lambda i:abs(n[i])); return (p[(2,0,0)[a]]/1.3,p[(1,2,1)[a]]/1.3)
def png(data,w,h):
 def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b)&0xffffffff)
 raw=b''.join(b'\0'+data[y*w*3:(y+1)*w*3] for y in range(h)); return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')
def texture(kind):
 size=96;r=random.Random({'wood':21,'plaster':83,'zinc':643,'linen':7}[kind]);a=bytearray()
 for j in range(size):
  for i in range(size):
   x,z=2*math.pi*i/size,2*math.pi*j/size; n=r.random()-.5
   if kind=='wood':
    bend=1.6*math.sin(z)+.5*math.cos(z+2*x); grain=.5+.5*math.sin(26*x+bend+1.4*math.sin(3*x+z));v=234-20*grain**4+6*math.sin(5*x+.3*math.sin(z))+7*n
   elif kind=='plaster': v=240+6*math.sin(x+2*z)*math.cos(3*z)+14*n
   elif kind=='zinc':v=237+5*math.sin(2*x-z)+5*math.sin(8*z)*math.cos(x)+8*n
   else:v=235+5*math.sin(24*x)+5*math.cos(24*z)+8*n
   a.extend([max(0,min(255,round(v)))]*3)
 return png(bytes(a),size,size)
def srgb(c): c=c/255;return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
class Model:
 def __init__(self,lod):self.lod=lod;self.faces=defaultdict(list)
 def poly(self,m,points):
  n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));uvs=[face_uv(p,n) for p in points]; self.faces[m].append((points,n,uvs))
 def box(self,m,x0,y0,z0,x1,y1,z1):
  assert x1>x0 and y1>y0 and z1>z0
  v=[(x,y,z) for x,y,z in [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]]
  for q in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(7,6,2,3),(1,2,6,5),(4,7,3,0)]:self.poly(m,[v[k] for k in q])
 def beam(self,m,a,b,w,d=None,sides=4):
  d=d or w;t=unit(sub(b,a));seed=(0,1,0) if abs(t[1])<.95 else (1,0,0);u=unit(cross(t,seed));v=cross(t,u);scl=1/math.cos(math.pi/sides) if sides==4 else 1
  vs=[add(c,add(mul(u,scl*w*.5*math.cos((k+.5)*math.tau/sides)),mul(v,scl*d*.5*math.sin((k+.5)*math.tau/sides)))) for c in [a,b] for k in range(sides)]
  self.poly(m,list(reversed(vs[:sides])));self.poly(m,vs[sides:]);
  for k in range(sides):j=(k+1)%sides;self.poly(m,[vs[k],vs[j],vs[j+sides],vs[k+sides]])
 def profile_x(self,m,x0,x1,yz):
  # Convex section swept along X; positive winding viewed from +X.
  if sum(a*d-b*c for (a,b),(c,d) in zip(yz,yz[1:]+yz[:1]))<0:yz=list(reversed(yz))
  a=[(x0,y,z) for y,z in yz];b=[(x1,y,z) for y,z in yz];self.poly(m,list(reversed(a)));self.poly(m,b)
  for k in range(len(yz)):j=(k+1)%len(yz);self.poly(m,[a[k],a[j],b[j],b[k]])
 def window(self,x0,x1,y0,y1,z,glass=True,verticals=5):
  b=self.box;th=.057; b(GLASS if glass else PAPER,x0+.027,y0+.028,z-.085,x1-.027,y1-.022,z-.044)
  for x in [x0,x1-th]:b(JOIN,x,y0,z-.07,x+th,y1,z+.018)
  for y in [y0,y1-th]:b(JOIN,x0+th,y,z-.07,x1-th,y+th,z+.018)
  if self.lod<2:
   for j in range(1,verticals):
    x=x0+(x1-x0)*j/verticals; ww=.034 if j%2==0 else .023;b(CUT if not glass else JOIN,x-ww*.5,y0+th,z-.027,x+ww*.5,y1-th,z+.012)
   for f in ([.36,.71] if not glass else [.37]):
    y=y0+(y1-y0)*f;b(JOIN,x0+th,y-.013,z-.038,x1-th,y+.013,z+.008)
 def make(self):
  l=self.lod;b=self.box;t=self.beam
  # Foundation and street-facing stone entry stair: street -> +Z.
  b(STONE,-4.15,0,-2.71,4.15,.37,2.7); b(STONE,-4.25,.04,2.63,4.25,.28,3.27)
  b(STONE,-1.07,.025,3.23,1.03,.16,3.74)
  # Sides/rear are full three-dimensional façades; front centres are recessed.
  b(PLASTER,-4.08,.37,-2.64,-3.96,5.33,2.63);b(PLASTER,3.96,.37,-2.64,4.08,5.33,2.63);b(PLASTER,-3.96,.37,-2.64,3.96,5.33,-2.49)
  b(PLASTER,-4.01,2.76,2.45,4.01,5.31,2.57)
  b(JOIN,-3.98,.37,1.88,3.98,2.77,2.00) # Back of the genkan behind front glazing/shadows.
  b(WOOD,-4.05,.37,2.42,-1.05,.94,2.65); b(WOOD,1.07,.37,2.42,4.05,.94,2.65)
  # Shop bay: display and entrance frame, low opaque sill below lattice.
  for x0,x1 in [(-3.96,-2.55),(-2.53,-1.12),(1.13,2.53),(2.55,3.96)]:
   self.window(x0,x1,.94,2.45,2.58,True,5 if l==0 else 3)
  for x0,x1 in [(-.97,-.006),(.006,.97)]:
   self.window(x0,x1,.38,2.40,2.19,False,4 if l!=2 else 1);b(JOIN,x0+.045,.4,2.20,x1-.045,.72,2.24)
  for x in [-4.025,-1.035,1.035,4.025]:b(JOIN,x-.081,.36,2.49,x+.081,5.34,2.70)
  b(JOIN,-4.10,2.44,2.47,4.10,2.77,2.69); b(JOIN,-4.13,3.18,2.50,4.13,3.32,2.73)
  # Upper floor windows with latticed paper and working roller shutters.
  for x0,x1 in [(-3.61,-1.24),(-1.18,1.18),(1.24,3.61)]:
   self.window(x0,x1,3.62,4.93,2.70,False,8 if l==0 else 4)
  b(WOOD,-3.88,3.51,2.52,3.88,3.63,2.79);b(JOIN,-4.1,5.15,2.49,4.1,5.32,2.74)
  # Side gables (true triangles) under overhanging long gable roof.
  self.profile_x(PLASTER,-4.073,4.073,[(5.31,-2.64),(5.31,2.64),(6.65,0)])
  for x in [-4.09,4.09]:
   t(JOIN,(x,5.30,-2.64),(x,6.63,0),.102);t(JOIN,(x,6.63,0),(x,5.30,2.64),.102)
   b(JOIN,x-.045,5.30,-.055,x+.045,6.60,.055)
  # Folded standing-seam roof: not modern brilliant siding. Solid fascia, ridge cap.
  def sheet(z0,y0,z1,y1,x0,x1,th=.089):self.profile_x(ROOF,x0,x1,[(y0,z0),(y1,z1),(y1-th,z1),(y0-th,z0)])
  for sg in [-1,1]:
   sheet(0,6.75,sg*3.23,5.14,-4.63,4.63)
   t(JOIN,(-4.61,5.09,sg*3.20),(4.61,5.09,sg*3.20),.112,.09)
   if l!=2:
    for j in range(1, (20 if l==0 else 12)):
     xx=-4.59+j*9.18/(20 if l==0 else 12);t(METAL,(xx,6.765,sg*.03),(xx,5.169,sg*3.21),.026,.035)
  t(METAL,(-4.68,6.76,0),(4.68,6.76,0),.20,.15,8)
  # Shallow awning casts shadow into shopfront, supported by short brackets.
  sheet(2.55,3.32,3.68,2.86,-4.43,4.43,.085)
  t(JOIN,(-4.45,2.78,3.62),(4.45,2.78,3.62),.093)
  for xx in ([-3.74,-2.56,-1.39,-.22,.95,2.12,3.29] if l<2 else [-3.55,0,3.55]):
   t(CUT,(xx,3.14,2.56),(xx,2.72,3.61),.077,.113)
  for xx in [-3.74,-1.04,1.04,3.74]:t(CUT,(xx,2.32,2.65),(xx,2.80,3.39),.068)
  # Projected first-storey rail, timber stiles; light/shadow rhythm visible at speed.
  b(JOIN,-3.79,3.40,2.92,3.79,3.47,3.00);b(CUT,-3.83,4.05,2.90,3.83,4.125,3.035)
  for x in [-3.74,0,3.74]:b(JOIN,x-.048,3.38,2.91,x+.048,4.09,3.005)
  if l<2:
   k=43 if l==0 else 23
   for i in range(1,k):
    x=-3.74+7.48*i/k
    if abs(x)>.060:b(WOOD,x-.019,3.47,2.93,x+.019,4.05,2.99)
   # Board-and-batten lower side wall cladding and real cheek/shutter detailing.
   for x in [-4.09,4.09]:
    b(WOOD,x-.025,.36,-2.63,x+.025,1.47,2.59)
    for j in range(1,16 if l==0 else 8):
     z=-2.6+j*5.15/(16 if l==0 else 8); b(JOIN,x-.04,.37,z-.011,x+.04,1.47,z+.011)
    # side window, reveals and mullions, beyond street eave
    xx=x+(.027 if x>0 else -.027); b(GLASS,xx-.019,1.83,-1.35,xx+.019,2.52,.25)
    for z in [-1.36,-.56,.26]:b(JOIN,xx-.031,1.80,z-.026,xx+.031,2.55,z+.026)
    for y in [1.81,2.52]:b(JOIN,xx-.030,y,-1.38,xx+.030,y+.05,.28)
  # Five split cotton noren drops. Sculpted hems, dye variation and seam stripe.
  t(CUT,(-1.18,2.49,2.90),(1.18,2.49,2.90),.045,sides=8)
  panels=4
  for j in range(panels):
   x0=-.96+j*.48; w=.461; h=.57+.021*math.sin(j*3.3); cols=5 if l==0 else 3 if l==1 else 2
   def cloth(xp,yp,offset=0):
    return(x0+w*xp,2.47-h*yp+.023*yp*(.5+.5*math.sin(math.tau*xp+j)),2.916+.045*yp+.032*math.sin(math.tau*xp+j*.64)*(.25+.75*yp)+offset)
   for i in range(cols):
    u,v=i/cols,(i+1)/cols
    for ya,yb,m in [(0,.76,INDIGO),(.76,.80,CREAM),(.80,1,INDIGO)]:
     self.poly(m,[cloth(u,ya),cloth(u,yb),cloth(v,yb),cloth(v,ya)])
  if l==0:
   # Fascia battens and visible rafter ends under the main eave.
   for j in range(17):
    xx=-4.32+.54*j
    for sg in [-1,1]: t(CUT,(xx,5.38,sg*2.59),(xx,5.09,sg*3.17),.082,.093)
   # Copper downpipe, offset swan neck and mounting clips on rear service side.
   for xx,sg in [(-4.16,1),(4.16,-1)]:
    t(METAL,(xx,4.99,sg*3.15),(xx,4.78,sg*2.71),.082,sides=8); t(METAL,(xx,4.78,sg*2.71),(xx,.24,sg*2.71),.080,sides=8)
    for yy in [.68,2.03,4.03]:t(IRON,(xx,yy-.016,sg*2.71),(xx,yy+.016,sg*2.71),.098,sides=8)
   # Wooden slatted waiting bench with actual gaps and four legs.
   for zz in [2.87,3.00,3.13]:b(WOOD,-3.65,.68,zz,-1.65,.745,zz+.10)
   for xx in [-3.43,-1.86]:
    for zz in [2.90,3.17]:b(JOIN,xx-.052,.285,zz-.05,xx+.052,.685,zz+.05)
   # Recessed old surface-mounted electrical box, analogue disc window and conduit.
   b(BOX,4.10,1.66,1.02,4.24,2.10,1.37);b(GLASS,4.235,1.86,1.07,4.247,2.03,1.31);t(METAL,(4.16,2.10,1.20),(4.16,4.91,1.20),.032,sides=8)
  if l==1:
   b(WOOD,-3.65,.68,2.87,-1.65,.745,3.23)
   for xx in [-3.43,-1.86]:b(JOIN,xx-.052,.28,2.95,xx+.052,.68,3.16)
  return self
 def export(self,path):
  gl={'asset':{'version':'2.0','generator':'Shakemachi original metric mesh author 1.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':f'Shakemachi lodging shop LOD{self.lod}','mesh':0}],'meshes':[{'primitives':[]}],'materials':[],'buffers':[],'bufferViews':[],'accessors':[],'textures':[],'images':[],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}]};bin=bytearray()
  def view(raw,target=None):
   while len(bin)%4:bin.append(0)
   pos=len(bin);bin.extend(raw);v={'buffer':0,'byteOffset':pos,'byteLength':len(raw)}
   if target:v['target']=target
   gl['bufferViews'].append(v);return len(gl['bufferViews'])-1
  def acc(data,fmt,typ,dims,component,target,bounds=False):
   a={'bufferView':view(b''.join(struct.pack('<'+fmt,*row) for row in data),target),'count':len(data),'componentType':component,'type':typ}
   if bounds:a.update(min=[min(x[k] for x in data) for k in range(dims)],max=[max(x[k] for x in data) for k in range(dims)])
   gl['accessors'].append(a);return len(gl['accessors'])-1
  tex={};indices={}
  for m in sorted(self.faces):
   name,c,r,mt,kind=MATS[m];p={'baseColorFactor':[*map(srgb,c),1],'roughnessFactor':r,'metallicFactor':mt}
   if kind:
    if kind not in tex:
     im=len(gl['images']);gl['images'].append({'name':'Original '+kind,'mimeType':'image/png','bufferView':view(texture(kind))});tex[kind]=len(gl['textures']);gl['textures'].append({'source':im,'sampler':0})
    p['baseColorTexture']={'index':tex[kind]}
   indices[m]=len(gl['materials']);gl['materials'].append({'name':name,'pbrMetallicRoughness':p,'doubleSided':m in [INDIGO,CREAM]})
  for m,faces in sorted(self.faces.items()):
   pos=[];ns=[];uv=[];ind=[];mem={}
   for pp,n,uu in faces:
    corners=[]
    for p,u in zip(pp,uu):
     key=p+n+u
     if key not in mem:mem[key]=len(pos);pos.append(p);ns.append(n);uv.append(u)
     corners.append(mem[key])
    for j in range(1,len(pp)-1):ind.extend([(corners[0],),(corners[j],),(corners[j+1],)])
   assert len(pos)<65536
   gl['meshes'][0]['primitives'].append({'attributes':{'POSITION':acc(pos,'3f','VEC3',3,5126,34962,True),'NORMAL':acc(ns,'3f','VEC3',3,5126,34962),'TEXCOORD_0':acc(uv,'2f','VEC2',2,5126,34962)},'indices':acc(ind,'H','SCALAR',1,5123,34963),'material':indices[m]})
  while len(bin)%4:bin.append(0)
  gl['buffers']=[{'byteLength':len(bin)}];js=json.dumps(gl,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
  buf=struct.pack('<4sII',b'glTF',2,28+len(js)+len(bin))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(bin),b'BIN\x00')+bin;path.write_bytes(buf)
if __name__=='__main__':
 for l in range(3): Model(l).make().export(OUT/f'shakemachi-frontage-lod{l}.glb')
