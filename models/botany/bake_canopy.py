"""Original Cryptomeria foliage source: editable branchlets/awl needles and two Cycles views.
blender -b -P models/botany/bake_canopy.py ; alpha textures use local light at runtime.
Y axis is root to tip. Millimetre-scale primary needles are three-sided, not blobs."""
import bpy, math, random
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=False;scene.cycles.max_bounces=2
scene.render.resolution_x=scene.render.resolution_y=768;scene.render.resolution_percentage=100;scene.render.film_transparent=True
scene.view_settings.view_transform='Standard';scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
world=bpy.data.worlds.new('Overcast bake');scene.world=world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs['Color'].default_value=(.85,.9,.94,1);world.node_tree.nodes['Background'].inputs['Strength'].default_value=.68
def v(x,y,z):return Vector((x,y,z))
def material(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;s=m.node_tree.nodes.get('Principled BSDF');s.inputs['Base Color'].default_value=(*c,1);s.inputs['Roughness'].default_value=.78;return m
mats=[material('Twig russet',(.076,.053,.030)),material('Mature foliage',(.040,.083,.039)),material('Midsummer green',(.072,.133,.054)),material('New awl tips',(.107,.164,.069)),material('Bronze base',(.081,.079,.044))]
verts=[];faces=[];inds=[]
def face(vs,m):faces.append(vs);inds.append(m)
def stem(path,radii,mi=0):
 start=len(verts);n=4
 for j,(a,rad) in enumerate(zip(path,radii)):
  d=(path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized();u=d.cross(v(0,0,1)).normalized();z=d.cross(u)
  for k in range(n):verts.append(a+rad*(u*cos(k*pi/2)+z*sin(k*pi/2)))
  if j:
   for k in range(n):a0=start+(j-1)*n+k;a1=start+(j-1)*n+(k+1)%n;face((a0,a1,a1+n,a0+n),mi)
def needle(root,direction,r,mi):
 d=direction.normalized();u=d.cross(v(0,0,1) if abs(d.z)<.85 else v(1,0,0)).normalized();w=u.cross(d)
 k=len(verts);mid=root+direction*.39
 verts.extend([root,mid+u*r,mid+w*r*.72,mid-u*r,root+direction])
 for a,b in ((1,2),(2,3),(3,1)):
  face((k,k+a,k+b),mi);face((k+a,k+4,k+b),mi)
r=random.Random(66072)
def twig(a,b,bend,count,rad,age):
 def at(t):return a.lerp(b,t)+bend*math.sin(pi*t)
 ps=[at(i/4) for i in range(5)];stem(ps,[rad*(1-.83*i/4) for i in range(5)],1 if age<.65 else 0)
 for j in range(count):
  t=j/max(1,count-1);root=at(t);tang=(at(min(1,t+.015))-at(max(0,t-.015))).normalized();cross=tang.cross(v(0,0,1)).normalized();normal=cross.cross(tang)
  phi=j*2.399+r.uniform(-.25,.25);reach=(.027+.010*(1-age))*(.55+.45*sin(pi*(.07+.85*t)))*r.uniform(.78,1.19)
  vec=(tang*(.68+.29*t)+cross*cos(phi)*.92+normal*sin(phi)*.80).normalized()*reach
  idx=3 if t>.80 and r.random()<.64 else 4 if t<.2 and age>.6 and r.random()<.35 else 1+(r.random()>.42)
  needle(root,vec,.0019*(.83+.34*(1-t)),int(idx))
def axis(y):return v(.036*sin(y*4-.3)+.039*y*y,y,.038*sin(3.2*y))
stem([axis(t/12) for t in range(13)],[.011*(1-.93*t/12) for t in range(13)])
for j in range(27):
 y=.07+j*.032
 for side in (-1,1):
  t=y+r.uniform(-.011,.012);root=axis(t)
  length=(.36*(1-t)**.68+.014)*(.67+.36*sin(pi*(t*.9+.06)))*r.uniform(.77,1.19);x=side*length
  end=root+v(x,.044+.13*(1-t),r.uniform(-.033,.041));bend=v(-side*length*.055,-.030,.019)
  twig(root,end,bend,39,.0033,1-t)
  for i in range(5):
   z=.21+i*.145;attach=root.lerp(end,z)+bend*sin(pi*z);sign=1 if (i+j)%2 else -1
   vec=v(side*(.043+.032*(1-z)),(.07+.045*(1-z))*sign+.025,r.uniform(-.055,.055))
   twig(attach,attach+vec,v(0,.008,.008),24,.0017,.5*(1-z))
obj=bpy.data.meshes.new('Individually modelled twigs & needles');obj.from_pydata(verts,[],faces);obj.update();spray=bpy.data.objects.new('Sugi branchlet master',obj);bpy.context.collection.objects.link(spray)
for m in mats:obj.materials.append(m)
for f,n in zip(obj.polygons,inds):f.material_index=n;f.use_smooth=True
cam=bpy.data.cameras.new('Orthographic foliage bake');ob=bpy.data.objects.new('Camera',cam);scene.collection.objects.link(ob);ob.location=(0,.51,2.7);cam.type='ORTHO';cam.ortho_scale=1.15;scene.camera=ob
sun=bpy.data.lights.new('Large softbox','AREA');s=bpy.data.objects.new('Large softbox',sun);scene.collection.objects.link(s);s.location=(-.48,.88,1.42);s.rotation_euler=(v(0,.5,0)-s.location).to_track_quat('-Z','Y').to_euler();sun.energy=19;sun.shape='DISK';sun.size=1.3
for name,tilt in [('sugi-open',.42),('sugi-droop',-.66)]:
 spray.rotation_euler.y=tilt;scene.render.filepath=str(p/(name+'.png'));bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(p/'SugiNeedleStudy.blend'),compress=True)
print('SOURCE',len(verts),'vertices',len(faces),'faces')
