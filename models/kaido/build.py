"""Kaido / real scale independent Blender masters. Input coordinates (frontage,height,front). Baselines in metres."""
import bpy,math,os,sys,random
from mathutils import Vector
from pathlib import Path as P
from math import sin,cos,pi
D=P(__file__).resolve().parent
# Do not import Pillow in Blender: labels in this atlas were authored by paint.py.
REG={'fuel':(12,12,1212,232),'workshop':(12,246,1036,467),'silk':(12,482,1036,728),'lookout':(12,746,1134,996),'gallery':(12,1013,1036,1253),'meter':(12,1267,520,1661),'guide':(12,1681,1020,2020),'pylon':(1240,12,1598,1095),'stop':(1618,12,2030,767),'time':(1440,1115,2030,2020),'map':(1042,1270,1418,2020),'oil':(550,1270,1020,1658)}
bpy.ops.wm.read_factory_settings(use_empty=True)
def linear(x):
 s=x/255;return s/12.92 if s<=.04045 else ((s+.055)/1.055)**2.4
def mat(n,rgb,rough=.7,metal=0):
 m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=tuple(linear(c) for c in rgb)+(1,);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;m.diffuse_color=b.inputs['Base Color'].default_value;return m
conc=mat('Kaido cast and patched concrete',(173,167,150),.91);paint=mat('Kaido cream baked enamel',(207,201,166),.54,.23);red=mat('Miyagawa dark cinnabar enamel',(147,63,48),.44,.34);steel=mat('Kaido oxidised zinc',(131,141,134),.52,.66);dark=mat('Kaido oiled framing',(49,54,50),.77,.24);timber=mat('Kaido sawn scanned timber',(145,130,107),.82);roof=mat('Kaido weathered ceramic tiles',(72,78,81),.59,.14);char=mat('Kaido black rubber and hose',(33,35,33),.94);green=mat('Kaido faded opal green',(72,105,89),.59,.28);glass=mat('Kaido window glass',(96,125,122),.16,.12);b=glass.node_tree.nodes.get('Principled BSDF');b.inputs['Alpha'].default_value=.32;glass.surface_render_method='DITHERED'
light=mat('Kaido diffused fixture',(230,222,188),.44);b=light.node_tree.nodes.get('Principled BSDF');b.inputs['Emission Color'].default_value=(.94,.80,.55,1);b.inputs['Emission Strength'].default_value=.25
labels=mat('Kaido printed original plates',(255,255,255),.53,.13);tex=labels.node_tree.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(D/'enamel.jpg'));labels.node_tree.links.new(tex.outputs['Color'],labels.node_tree.nodes.get('Principled BSDF').inputs['Base Color']);tex.image.pack()
shade=mat('Kuwadai interior washi shades',(139,101,66),.90);n=shade.node_tree.nodes.get('Principled BSDF');n.inputs['Emission Color'].default_value=(.95,.46,.15,1);n.inputs['Emission Strength'].default_value=.20
soil=mat('Kuwadai earth between rows',(115,98,66),.96)
G={};ROOT={};group=''
def begin(n):
 global group;group=n;e=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(e);ROOT[n]=e
def cv(p):return (p[0],-p[2],p[1])
def geo(m,vs,fs,uvs=None):
 key=(group,m.name);rec=G.setdefault(key,[[],[],[]]);base=len(rec[0]);rec[0]+=list(map(cv,vs))
 for i,ids in enumerate(fs):
  rec[1].append(tuple(k+base for k in ids))
  if uvs is not None:rec[2].append(uvs[i]);continue
  pts=[Vector(vs[j]) for j in ids];normal=(pts[1]-pts[0]).cross(pts[2]-pts[0]);axis=max(range(3),key=lambda k:abs(normal[k]))
  # Real world metre UV, with a 1.5 m nominal scanned surface repeat.
  ij=(2,1) if axis==0 else (0,2)if axis==1 else(0,1)
  rec[2].append([(q[ij[0]]/1.5,q[ij[1]]/1.5)for q in pts])
def box(m,x,y,z,w,h,d):
 a=w*.5;b=h*.5;c=d*.5;v=[(x+xx*a,y+yy*b,z+zz*c) for xx,yy,zz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]];geo(m,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(7,6,2,3),(1,2,6,5),(4,7,3,0)])
def beam(m,a,b,w,d=None,steps=4):
 A=Vector(a);B=Vector(b);u=(B-A).normalized();up=Vector((0,1,0));h=u.cross(up)
 if h.length<.01:h=u.cross(Vector((1,0,0)))
 h.normalize();v=u.cross(h).normalized();d=d or w;verts=[]
 for pt in [A,B]:
  for j in range(steps):
   ang=2*pi*j/steps+pi/steps;verts.append(tuple(pt+h*cos(ang)*w*.5/(cos(pi/steps) if steps==4 else 1)+v*sin(ang)*d*.5/(cos(pi/steps) if steps==4 else 1)))
 faces=[tuple(reversed(range(steps))),tuple(range(steps,steps*2))]+[(j,(j+1)%steps,(j+1)%steps+steps,j+steps)for j in range(steps)]
 geo(m,verts,faces)
def pipe(m,pts,w,n=8):
 for a,b in zip(pts,pts[1:]):beam(m,a,b,w,w,n)
def prism(m,poly,y0,y1):
 N=len(poly);vv=[(x,y,z)for y in [y0,y1]for x,z in poly];faces=[tuple(range(N)),tuple(reversed(range(N,2*N)))]+[(i,i+N,(i+1)%N+N,(i+1)%N)for i in range(N)];geo(m,vv,faces)
def roundbox(m,x,y,z,w,h,d,r=.07):
 a=w/2;b=d/2;poly=[]
 for ox,oz,k in [(a-r,b-r,0),(-a+r,b-r,1),(-a+r,-b+r,2),(a-r,-b+r,3)]:
  for j in range(5):t=k*pi/2+j*pi/8;poly.append((x+ox+r*cos(t),z+oz+r*sin(t)))
 prism(m,poly,y-h/2,y+h/2)
def plaque(key,x,y,z,w,h,angle=0):
 a=Vector((cos(angle),0,-sin(angle)));p=Vector((x,y,z));v=Vector((0,1,0));vs=[p-a*w/2-v*h/2,p+a*w/2-v*h/2,p+a*w/2+v*h/2,p-a*w/2+v*h/2];x0,y0,x1,y1=REG[key];l,r=(x0+1)/2048,(x1-1)/2048;lo,hi=1-(y1-1)/2048,1-(y0+1)/2048;geo(labels,[tuple(q)for q in vs],[(0,1,2,3)],[[(l,lo),(r,lo),(r,hi),(l,hi)]])
def gable(x,y,z,w,d,rise,style,mat=roof):
 for side in [-1,1]:
  rz=z+d*.5*side;vs=[(x-w/2,y,rz),(x+w/2,y,rz),(x+w/2,y+rise,z),(x-w/2,y+rise,z)];geo(mat,vs,[(0,1,2,3)if side>0 else(3,2,1,0)])
  for i in range(int(w/.25)+1):
   xx=x-w/2+i*w/max(1,int(w/.25));beam(mat,(xx,y+.015,rz),(xx,y+rise+.015,z),.042 if style=='tile' else .025,steps=6)
  if style=='tile':
   for j in range(1,8):
    t=j/8;beam(mat,(x-w/2,y+t*rise+.012,rz+(z-rz)*t),(x+w/2,y+t*rise+.012,rz+(z-rz)*t),.027,steps=6)
  beam(steel if style!='tile'else timber,(x-w/2,y-.04,rz),(x+w/2,y-.04,rz),.105,.135)
 beam(mat,(x-w*.51,y+rise+.035,z),(x+w*.51,y+rise+.035,z),.135,steps=9)
def frame(x,y,z,w,h,m=dark):
 box(m,x,y-h*.5,z,w,.07,.075);box(m,x,y+h*.5,z,w,.07,.075);box(m,x-w*.5,y,z,.065,h,.075);box(m,x+w*.5,y,z,.065,h,.075)
def glazing(x,y,z,w,h,m=dark,j=3):
 frame(x,y,z,w,h,m);box(glass,x,y,z-.023,w-.06,h-.06,.014)
 for i in range(1,j):box(m,x+w*(i/j-.5),y,z+.006,.045,h,.065)
def drum(x,y,z,m):
 beam(m,(x,y,z),(x,y+.86,z),.59,.59,20)
 for o in [.07,.31,.60,.80]:beam(steel,(x,y+o,z),(x,y+o+.025,z),.605,.605,20)
def tyre(x,y,z,R):
 vv=[];ff=[]
 for i in range(32):
  a=i*2*pi/32
  for dis,rr in [(-.096,R*.60),(-.126,R*.75),(-.115,R*.94),(-.07,R),(.07,R),(.115,R*.94),(.126,R*.75),(.096,R*.60)]:vv.append((x+cos(a)*rr,y+sin(a)*rr,z+dis))
 for i in range(32):
  for j in range(8):ff.append((8*i+j,8*((i+1)%32)+j,8*((i+1)%32)+(j+1)%8,8*i+(j+1)%8))
 geo(char,vv,ff)
begin('Miyagawa Service House')
box(conc,0,-.23,0,14.1,.72,6.9);box(conc,0,.075,.3,14,.1,7)
for x in [-6.75,1.5,6.75]:box(steel,x,1.89,0,.18,3.74,6.5)
box(paint,0,1.9,-3.17,13.6,3.8,.17);box(paint,-6.7,1.9,0,.19,3.8,6.55);box(paint,6.7,1.9,0,.19,3.8,6.55)
# Actual open inspection bay. One half-raised rolling shutter leaves a real aperture.
for x in [-6.64,-.22,2.1,6.65]:box(timber,x,1.9,3.05,.24,3.8,.21)
box(steel,-3.46,3.39,3.04,5.99,.63,.13)
for i in range(7):box(steel,-3.46,3.09+i*.1,3.122,5.96,.027,.032)
for x in [-6.48,-.4]:box(dark,x,1.66,3.108,.084,2.9,.10)
# Black-and-yellow bumpers, service bench, shelf of cans and lift runners inside.
for u in [-1.78,-5.16]:
 box(red,u,.16,-.12,.46,.21,4.55);box(steel,u,.31,-.56,.34,.09,3.15)
box(green,-3.58,.69,-2.46,5.1,1.13,.75);box(steel,-3.58,1.31,-2.46,5.4,.11,.91)
for x in [-5.9,-3.6,-1.35]:
 box(dark,x,2.02,-2.75,.08,1.32,.10)
for y in [1.65,2.35]:box(steel,-3.65,y,-2.68,4.8,.07,.48)
for i in range(11):box(red if i%3 else green,-5.68+i*.4,1.92,-2.53,.24,.46,.22)
for x in [2.95,4.55,6.03]:tyre(x,.48,2.15,.44)
box(paint,4.40,.53,3.04,4.42,.86,.17);glazing(4.42,2.08,3.04,4.40,2.20,steel,4);glazing(1.04,1.62,3.05,1.62,3.02,steel,1);box(paint,.98,.43,3.12,1.41,.53,.045);box(steel,1.69,1.3,3.17,.035,.32,.055)
box(steel,0,3.81,3.18,13.81,.47,.25);plaque('workshop',.15,3.84,3.32,10.8,.46)
gable(0,3.86,-.22,14.45,7.15,1.10,'standing',steel);pipe(steel,[(-7.05,3.88,3.44),(-6.9,3.71,3.44),(-6.9,.26,3.44),(-6.8,.06,3.55)],.095)
for x in [2.94,4.95,6.02]:drum(x,.1,-2.16,red if x<3.1 else green)
# Weather side faces the arriving driver, not just the cash-desk front. Original
# service plate, high steel sash, corrugated drip apron and the enclosed attic.
for side in [-1,1]:
 x=side*6.81
 geo(paint,[(x,3.80,-3.22),(x,3.80,2.97),(x,4.83,-.21)],[(0,1,2) if side<0 else (2,1,0)])
 for j in range(23):box(steel,x+side*.015,.54,-3.02+j*.267,.035,.81,.033)
 for dz in [-1.45,.04,1.53]:
  box(dark,x+side*.022,2.18,dz,.062,.91,1.31);box(glass,x+side*.062,2.2,dz,.030,.75,1.15);box(steel,x+side*.083,2.2,dz,.038,.76,.052)
 beam(steel,(x+side*.07,1.66,-2.50),(x+side*.07,1.66,2.42),.10)
 plaque('workshop',x+side*.104,3.32,0,4.92,.58,side*pi/2)
for j in range(6):box(dark,-5.9+j*2.29,2.27,-3.04,.065,2.78,.06)
begin('Miyagawa Butterfly Canopy')
# Offset single service island, characteristic slim folded fascia, underside ribs and tubes.
roundbox(conc,0,.08,0,7.8,.34,1.58,.34)
for x in [-2.85,2.85]:
 roundbox(green,x,2.08,-.14,.29,4.05,.36,.04);roundbox(conc,x,.34,-.14,.48,.54,.50,.07)
 beam(steel,(x,3.35,-.16),(x,4.11,-2.42),.12,.22);beam(steel,(x,3.35,-.16),(x,4.11,2.13),.12,.22)
roundbox(paint,0,4.14,0,11.9,.30,5.54,.26);roundbox(red,0,4.35,0,12.14,.20,5.68,.28)
for x in [-4.6,-2.3,0,2.3,4.6]:box(steel,x,3.95,0,.07,.1,5.26);box(light,x,3.91,.25,1.33,.038,.14)
box(paint,0,4.28,2.84,11.21,.43,.08);plaque('fuel',0,4.28,2.889,10.36,.41)
# Meter housings are relieved: metal face, recessed register, side holster and looped hoses.
for x,z,col in [(-1.46,.12,red),(1.42,.12,green)]:
 roundbox(col,x,.74,z,.81,.98,.56,.086);roundbox(paint,x,1.52,z,1.04,.76,.59,.095);box(dark,x,1.56,z+.30,.794,.454,.065);plaque('meter',x,1.56,z+.338,.733,.389)
 roundbox(steel,x,.32,z,.89,.15,.64,.06)
 for side in [-1,1]:
  xx=x+side*.53;box(dark,xx,1.26,z,.11,.29,.13);pts=[(xx,1.53,z),(xx+side*.13,1.21,z+.04),(xx+side*.19,.61,z+.08),(xx+side*.13,.39,z+.12),(xx+side*.019,.39,z+.17),(xx-side*.025,.66,z+.17),(xx,1.10,z+.13)];pipe(char,pts,.044,7);beam(col,(xx,1.07,z+.13),(xx,1.34,z+.12),.074,.094);beam(steel,(xx,1.34,z+.12),(xx-side*.09,1.40,z+.10),.035,steps=7)
begin('Miyagawa Totem')
roundbox(conc,0,.08,0,1.45,.36,.86,.14);beam(steel,(-.36,.1,0),(-.36,4.85,0),.102,steps=9);beam(steel,(.36,.1,0),(.36,4.85,0),.102,steps=9);roundbox(paint,0,3.14,0,1.40,3.94,.28,.11);plaque('pylon',0,3.14,.145,1.31,3.82);plaque('pylon',0,3.14,-.145,1.31,3.82,pi)
begin('Kuwadai Silk Hall')
box(conc,0,-.13,0,12.3,.88,6.6)
for x in [-5.9,5.9]:box(timber,x,2.51,0,.18,4.77,6.40)
box(timber,0,2.51,-3.13,12.0,4.77,.19)
# Shinkabe infill divided by exposed boards. Open lower work table; upper drying windows.
for i in range(6):
 x=-4.98+i*1.99
 box(paint,x,3.35,3.08,1.85,2.81,.13);glazing(x,3.68,3.20,1.61,1.19,timber,3)
 box(timber,x,1.16,3.05,1.86,1.83,.15)
 if i<4:glazing(x,1.32,3.17,1.46,.93,timber,3)
 for j in range(4):box(timber,x-.69+j*.46,2.73,3.17,.055,.69,.052)
for i in range(7):box(dark,-5.97+i*1.99,2.57,3.22,.13,4.83,.16)
for y in [.29,2.33,4.92]:box(dark,0,y,3.18,12.28,.17,.25)
gable(0,4.96,0,13.0,7.34,2.24,'tile')
# Yakura ridge ventilator rising above the main roof with louvers, its own cap and finials.
box(timber,0,7.04,-.04,6.82,.90,1.2)
for z in [-.67,.62]:
 for j in range(4):box(dark,0,6.80+j*.15,z,6.52,.055,.09)
 for x in [-3.32,-1.18,1.18,3.32]:box(timber,x,7.00,z,.09,.82,.11)
gable(0,7.49,-.03,7.52,1.9,.58,'tile')
box(timber,0,2.815,3.43,3.50,.73,.1);plaque('silk',0,2.815,3.49,3.37,.62)
for x in [-5.7,-3.05,-.40,2.25,5.75]:beam(timber,(x,.15,4.26),(x,2.49,4.26),.10)
for x in [-4.6,-2.5]:box(timber,x,.16,4.02,1.65,.29,.72);box(timber,x-.45,.36,3.95,.51,.2,.48)
# Actual plaster / beam gable ends below the glazed ridge rather than open sky.
for sg in [-1,1]:
 xx=sg*5.98
 geo(paint,[(xx,4.9,-3.16),(xx,4.9,3.16),(xx,7.04,0)],[(0,1,2)if sg<0 else(2,1,0)])
 for j in range(-3,4):
  z=.76*j;h=2.05*(1-abs(z)/3.15);box(timber,xx+sg*.048,4.91+h*.5,z,.068,h,.080)
# Three rooms, not a uniform lit facade. Thin baffles break each translucent source into separate panes.
for x,y,w,h in [(-4.98,3.69,1.49,1.05),(-2.99,3.69,1.48,1.05),(1.0,1.32,1.33,.79)]:
 box(shade,x,y,3.135,w,h,.024)
 for j in [-1,1]:box(dark,x+j*w*.29,y,3.154,.033,h,.025)
 box(timber,x,y-.07,3.155,w,.034,.025)
begin('Kuwadai Bus Shelter')
box(conc,0,-.09,0,5.05,.44,2.40)
for x in [-2.14,2.14]:
 for z in [-.89,.84]:beam(green,(x,.05,z),(x,2.26,z),.098)
box(timber,0,.80,-.86,4.33,1.47,.10);glazing(0,1.65,-.85,4.25,1.07,green,3)
for i in range(3):box(timber,-.56,.56,-.56+i*.15,2.92,.09,.145)
for x in [-1.79,.65]:beam(green,(x,.11,-.38),(x,.50,-.38),.10)
gable(0,2.25,-.02,5.1,2.62,.34,'standing',green);box(paint,1.51,1.35,-.75,.77,1.22,.08);plaque('time',1.51,1.35,-.701,.716,1.13)
roundbox(conc,2.84,.09,.58,.56,.22,.54,.15);beam(green,(2.84,.15,.58),(2.84,2.89,.58),.072,steps=9);roundbox(paint,2.84,2.26,.58,.56,1.12,.135,.05);plaque('stop',2.84,2.26,.651,.51,1.02);plaque('stop',2.84,2.26,.505,.51,1.02,pi)
box(green,1.45,2.14,-.56,.58,.13,.24);box(light,1.45,2.06,-.55,.47,.027,.14)
begin('Hoshimi Azumaya')
box(conc,0,-.13,0,7.05,.60,5.20)
for x in [-2.68,2.68]:
 for z in [-1.88,1.88]:
  box(conc,x,.25,z,.42,.3,.42);beam(timber,(x,.35,z),(x,2.8,z),.22);beam(timber,(x,2.05,z),(x-(.70 if x>0 else -.70),2.75,z),.115);beam(timber,(x,2.09,z),(x,2.75,z-(.57 if z>0 else -.57)),.105)
for z in [-1.9,1.9]:box(timber,0,2.79,z,6.6,.255,.26)
for x in [-2.68,0,2.68]:box(timber,x,2.76,0,.18,.21,4.5)
gable(0,2.96,0,7.74,5.87,1.48,'tile')
for x in [-2.0,2.0]:
 for z in [-1.0,1.0]:box(conc,x,.36,z,.50,.43,.51)
 for j in range(4):box(timber,x-.255+j*.17,.64,0,.147,.095,2.86)
box(timber,0,2.53,2.05,3.12,.50,.12);plaque('lookout',0,2.53,2.12,3.02,.43)
begin('Hoshimi Relief Map')
for x in [-.98,.98]:box(timber,x,1.19,0,.16,2.69,.2);box(conc,x,.05,0,.31,.25,.33)
box(green,0,1.61,0,2.05,1.57,.16);plaque('map',-.48,1.61,.088,.69,1.38);plaque('lookout',.45,1.98,.088,.95,.34);plaque('guide',.44,1.35,.088,1.,.65);gable(0,2.45,.01,2.51,.70,.22,'standing',green)
box(green,0,2.35,.20,.78,.11,.19);box(light,0,2.28,.21,.62,.027,.11)
begin('Kurose Gallery Bay')
# Single 8 m pitched concrete bay. Open downhill side with splayed knees,
# distinct from the bored tunnel; dirt, columns and structure continue to the foot.
for x in [-5.15,5.32]:
 box(conc,x,.04,0,1.1,.36,.88);box(conc,x,2.27,0,.52,4.52,.60);beam(conc,(x,3.75,0),(x*.84,4.90,0),.46,.53)
box(conc,.08,4.92,0,11.24,.54,.76);box(conc,.08,5.22,-3.50,11.38,.39,8.12)
for x in [-4.66,4.78]:box(dark,x,4.93,-3.55,.18,.13,7.9);pipe(steel,[(x,4.85,-7.5),(x,4.85,.25)],.075,7)
box(light,2.9,4.85,-3.5,1.34,.065,.14)
begin('Kurose Portal Plate')
box(conc,0,0,0,6.9,.55,.34);plaque('gallery',0,0,.178,4.72,.42)
def finish():
 for (n,mn),(vs,fs,uv) in G.items():
  me=bpy.data.meshes.new(n+' / '+mn);me.from_pydata(vs,[],fs);me.update()
  o=bpy.data.objects.new(n+' · '+mn,me);bpy.context.collection.objects.link(o);o.parent=ROOT[n];me.materials.append(bpy.data.materials[mn]);layer=me.uv_layers.new(name='TilingAndEnamel')
  for face,coords in zip(me.polygons,uv):
   for li,coord in zip(face.loop_indices,coords):layer.data[li].uv=coord
 bpy.context.scene.render.engine='CYCLES';bpy.context.scene.unit_settings.system='METRIC'
 bpy.ops.wm.save_as_mainfile(filepath=str(D/'Kaido.blend'),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(D/'Kaido.glb'),export_format='GLB',export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
 print('Original precinct components',len(ROOT),'material batches',len(G),'faces',sum(len(v[1])for v in G.values()))
finish()
