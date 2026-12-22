"""Original coupe cabin. Dimensions in metres, authored relative to driver's eyes."""
import bpy as b
from pathlib import Path
from math import pi, sin, cos, copysign
from mathutils import Vector
out=Path(__file__).resolve().parent
b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
def mat(name,rgb,rough=.68,metal=0):
 m=b.data.materials.new(name)
 m.diffuse_color=(*[(i/255)**2.2 for i in rgb],1)
 m.roughness=rough;m.metallic=metal
 m.use_nodes=True
 node=m.node_tree.nodes.get('Principled BSDF')
 node.inputs['Base Color'].default_value=m.diffuse_color
 node.inputs['Roughness'].default_value=rough
 node.inputs['Metallic'].default_value=metal
 return m
hide=mat("Ink leather",(43,41,44),.51)
cloth=mat("Indigo suede",(61,65,76),.93)
cloth2=mat("Charcoal rib",(48,51,60),.9)
rubber=mat("Rubber",(24,23,26),.83)
alloy=mat("Brushed nickel",(179,174,164),.31,.62)
wine=mat("Vermilion",(174,48,32),.56)
ivory=mat("Engraving",(246,222,187))
def xyz(x,y,z):return Vector((x,-z,y))
def obj(name,data,loc):
 o=b.data.objects.new(name,data);b.context.collection.objects.link(o);o.location=xyz(*loc)
 return o
lever=obj('Selector',None,(-.359,-.716,-.31))
brake=obj('Handbrake',None,(-.265,-.711,.065))
def mesh(name,m,verts,faces,parent=None):
 data=b.data.meshes.new(name)
 data.from_pydata([xyz(*p) for p in verts],[],faces);data.update()
 assert not data.validate(),name
 data.materials.append(m)
 for f in data.polygons:f.use_smooth=True
 o=obj(name,data,(0,0,0));o.parent=parent
 return o
def shape(v,e):return copysign(abs(v)**e,v)
def loft(name,m,profiles,parent=None,e=.36,n=20,folds=0):
 # profile tuples: y, x, z, halfwidth, halfdepth
 vs=[];fs=[]
 for j,(y,x,z,w,d) in enumerate(profiles):
  for i in range(n):
   a=2*pi*i/n
   q=1+folds*sin(7*a+j*.32)*sin(j*pi/(len(profiles)-1))
   vs.append((x+w*q*shape(cos(a),e),y,z+d*q*shape(sin(a),e)))
   k=j*n+i;l=j*n+(i+1)%n
   if j:fs.append((k-n,k,l,l-n))
 fs.extend([tuple(range(n)),tuple(reversed(range(len(vs)-n,len(vs))))])
 return mesh(name,m,vs,fs,parent)
def pad(name,m,x,y,z,w,h,d,parent=None,tilt=0,e=.33):
 return loft(name,m,[(y+h*a,x,z+tilt*a,w*r,d*r) for a,r in [(-.5,.395),(-.4,.48),(-.26,.5),(.26,.5),(.4,.48),(.5,.395)]],parent,e,16)
def pipe(name,m,r,pts,parent=None,n=8):
 vs=[];fs=[];pts=[Vector(p) for p in pts]
 last=None
 for j,p in enumerate(pts):
  t=(pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]).normalized()
  a=last or Vector((1,0,0) if abs(t.x)<.9 else (0,1,0))
  u=(a-t*t.dot(a)).normalized();last=u;v=t.cross(u)
  for i in range(n):
   vs.append(p+r*(cos(2*pi*i/n)*u+sin(2*pi*i/n)*v))
   k=j*n+i;l=j*n+(i+1)%n
   if j:fs.append((k-n,l-n,l,k))
 fs.extend([tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))])
 return mesh(name,m,vs,fs,parent)
driverSeat=obj('DriverSeat',None,(0,0,0))
for x in [0,-.735]:
 before=set(b.context.scene.objects)
 pad("Bucket base",hide,x,-.78,-.115,.506,.126,.54)
 pad("Lumbar",hide,x,-.427,.167,.493,.66,.118,tilt=.135)
 for i in range(7):
  pad("Back bolster",cloth if i%2 else cloth2,x,-.675+i*.077,.043+i*.016,.328,.081,.059,tilt=.016)
  pad("Seat rib",cloth2,x,-.709,-.34+i*.052,.321,.058,.054)
 for d in (-1,1):
  loft("Shoulder wing",hide,[(y,x+d*w,z,r,h) for y,w,z,r,h in [(-.77,.18,.055,.042,.055),(-.62,.20,-.015,.054,.123),(-.54,.201,.018,.057,.144),(-.32,.197,.093,.051,.105),(-.23,.208,.123,.066,.096),(-.14,.195,.17,.059,.072),(-.108,.158,.202,.037,.039)]])
  pipe("Piping",wine,.0023,[(x+d*.157,y,z) for y,z in [(-.69,-.079),(-.535,-.105),(-.325,-.009),(-.23,.037),(-.129,.142)]])
  pad("Thigh wing",hide,x+.203*d,-.702,-.172,.103,.15,.455)
  pipe("Headrest rod",alloy,.008,[(x+d*.071,-.15,.211),(x+d*.071,-.025,.211)])
  pad("Buckle",rubber,x+d*.262,-.652,-.022,.035,.082,.063)
  pad("Release",wine,x+d*.262,-.611,-.022,.024,.009,.045)
 pad("Headrest",hide,x,.001,.218,.252,.197,.129,tilt=.028)
 if x==0:
  for o in set(b.context.scene.objects)-before:
   o.parent=driverSeat
pad("Carpet",rubber,-.366,-.958,-.03,1.538,.104,1.97)
pad("Tunnel",hide,-.37,-.825,-.104,.263,.225,.953)
pad("Armrest",cloth2,-.398,-.686,.175,.189,.145,.354)
pad("Selector surround",alloy,-.359,-.716,-.31,.207,.024,.241)
pad("Gaiter edge",rubber,-.359,-.702,-.31,.196,.017,.228)
loft("Pleated gaiter",hide,[(h,0,0,w,w*1.06) for h,w in [(.017,.09),(.032,.082),(.049,.058),(.056,.066),(.068,.061),(.075,.045),(.085,.051),(.11,.03),(.136,.016)]],lever,.69,48,.13)
for i in range(4):
 a=i*pi/2+.75
 pipe("Gaiter seam",wine,.001,[(cos(a)*w,h,sin(a)*w) for h,w in [(.02,.113),(.04,.09),(.066,.078),(.078,.062),(.11,.042),(.136,.018)]],lever)
pipe("Shaft",alloy,.011,[(0,.125,0),(0,.201,0)],lever,20)
loft("Shift knob",hide,[(y,0,0,r,r) for y,r in [(.165,.014),(.18,.023),(.201,.032),(.216,.033),(.226,.03),(.234,.023),(.236,.019)]],lever,1,32)
pipe("Top insert",alloy,.019,[(0,.235,0),(0,.237,0)],lever,32)
for i in (-1,0,1):
 pipe("H gate",rubber,.00085,[(i*.01,.2377,-.01),(i*.01,.2377,.01)],lever)
pipe("Neutral",rubber,.00085,[(-.01,.2377,0),(.01,.2377,0)],lever)
pipe("Brake stalk",rubber,.014,[(0,0,0),(0,.062,-.102),(0,.081,-.242)],brake)
pipe("Grip",hide,.021,[(0,.064,-.111),(0,.082,-.248)],brake,16)
pipe("Button",alloy,.009,[(0,.082,-.246),(0,.084,-.26)],brake)
for i in range(8):
 pipe("Grip rib",rubber,.0216,[(0,.066+i*.0019,-.126-i*.014),(0,.066+i*.0019,-.129-i*.014)],brake,16)
for x in [-.143,-.034,.073]:
 pad("Pedal",alloy,x,-.795,-.762,.075,.115,.025,tilt=-.04)
 for j in range(5):pad("Tread",rubber,x,-.834+j*.019,-.733-j*.007,.058,.008,.008)
for side in (-1,1):
 x=-.37+side*.704
 pad("Door insert",cloth2,x,-.446,-.01,.042,.239,.827)
 pad("Pull cup",rubber,x-side*.025,-.367,-.273,.038,.068,.169)
 pipe("Latch",alloy,.01,[(x-side*.034,-.37,-.324),(x-side*.056,-.365,-.3),(x-side*.061,-.369,-.223)])
 pad("Arm pad",hide,x-side*.028,-.512,-.082,.099,.087,.513)
 for j in range(2):pad("Window rocker",rubber,x-side*.053,-.468,-.249+j*.055,.027,.012,.039)
 pad("Sun visor",cloth2,-.37+side*.335,.175,-.249,.443,.034,.181)
pad("Toe board",rubber,-.37,-.781,-.906,1.61,.52,.15)
pad("Under carpet",rubber,-.37,-.981,-.16,1.61,.079,2.34)
pad("Rear bulkhead",cloth2,-.37,-.493,.744,1.622,.93,.213)
pad("Rear parcel shelf",hide,-.37,-.098,.867,1.622,.087,.43)
for side in [-1,1]:
 x=-.37+side*.746
 pad("Sill trim",rubber,x,-.833,-.074,.195,.39,1.876)
 pad("Knee bolster",rubber,x,-.66,-.693,.2,.5,.45)
 pad("B pillar",hide,x,-.117,.234,.099,.745,.154,tilt=.066)
 pad("Belt rail",rubber,x-side*.047,-.056,.221,.042,.215,.056)
 pad("Upper anchor",alloy,x-side*.074,-.025,.214,.023,.051,.068)
 pad("Seat belt",rubber,x-side*.083,-.403,.17,.012,.771,.049,tilt=.086)
 pad("Belt clasp",alloy,x-side*.089,-.287,.164,.014,.061,.056)
 for j in range(13):
  y=-.649+j*.009
  pad("Speaker grille",rubber,x-side*.078,y,-.469,.012,.006,.149*(1-((j-6)/7)**2)**.5)
 pad("Rear quarter",cloth2,x,-.387,.501,.117,.66,.5)
b.ops.wm.save_as_mainfile(filepath=str(out/'Cabin.blend'))
# Merge by material under each pivot only in the runtime copy.
for parent in [None,lever,brake,driverSeat]:
 for m in b.data.materials:
  objects=[o for o in b.context.scene.objects if o.type=='MESH' and o.parent==parent and o.active_material==m]
  if len(objects)<2:continue
  b.ops.object.select_all(action='DESELECT')
  for o in objects:o.select_set(True)
  b.context.view_layer.objects.active=objects[0]
  b.ops.object.join()
b.ops.export_scene.gltf(filepath=str(out/'Cabin.glb'),export_format='GLB',export_texcoords=False,export_animations=False,export_yup=True)
import json,struct
raw=(out/'Cabin.glb').read_bytes()
doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
for m in doc['materials']:
 source=b.data.materials[m['name']]
 assert all(abs(a-b)<.001 for a,b in zip(source.diffuse_color,m['pbrMetallicRoughness']['baseColorFactor']))
print('Runtime triangles' ,sum(len(f.vertices)-2 for o in b.context.scene.objects if o.type=='MESH' for f in o.data.polygons))

