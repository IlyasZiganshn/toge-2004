"""Original Japanese mountain broadleaf spray study. Render from physical folded serrated blades."""
import bpy,math,random
from pathlib import Path
from mathutils import Vector
from math import pi,sin,cos
p=Path(__file__).resolve().parent;bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
r=random.Random(478); V=lambda *a:Vector(a);ve=[];fa=[];ci=[]
def face(t,i):fa.append(t);ci.append(i)
def stick(a,b,rad,material):
 d=(b-a).normalized();x=d.cross(V(0,0,1)).normalized();z=x.cross(d);k=len(ve)
 for pt,ra in [(a,rad),(b,rad*.6)]:
  for j in range(4):ve.append(pt+(x*cos(j*pi/2)+z*sin(j*pi/2))*ra)
 for j in range(4):face((k+j,k+(j+1)%4,k+(j+1)%4+4,k+j+4),material)
def blade(a,d,length,w,col):
 end=a+d*length;across=d.cross(V(0,0,1)).normalized(); tilt=r.uniform(-.5,.5);across=(across+V(0,0,tilt)).normalized();k=len(ve)
 for j in range(13):
  t=j/12;wid=w*(sin(pi*t)**.73)*(.83 if j%2 else 1)
  pt=a.lerp(end,t)+V(0,0,.013*sin(pi*t)-.021*t*t)
  ve.extend((pt+across*wid-V(0,0,.006*sin(pi*t)),pt,pt-across*wid-V(0,0,.008*sin(pi*t))))
  if j:
   q=k+3*j
   face((q-3,q-2,q+1,q),col);face((q-2,q-1,q+2,q+1),col)
 stick(a,end-V(0,0,.011),.0011,4)
def trunk(t):return V(.032*sin(t*4),t,.025*sin(t*3))
for i in range(13):stick(trunk(i/14),trunk((i+1)/14),.008*(1-.80*i/14),0)
for j in range(16):
 y=.08+j*.052;side=1 if j%2 else -1
 a=trunk(y);s=(.27*(1-y)**.65+.04)*r.uniform(.81,1.18);b=a+V(s*side,.12*(1-y)+.07,r.uniform(-.04,.04));stick(a,b,.004*(1-.66*y),0)
 for i in range(1,9):
  h=(i+.3)/9.;x=a.lerp(b,h);sign=(-1 if i%2 else 1);d=V(side*r.uniform(.28,.82),sign*r.uniform(.5,1)+.25,r.uniform(-.64,.60)).normalized();q=x+d*.018;stick(x,q,.0019,0)
  blade(q,d,r.uniform(.103,.162)*(1-.23*y),r.uniform(.025,.045),1+r.randrange(3))
 blade(b,(b-a).normalized(),.10,.032,2)
me=bpy.data.meshes.new('Summer folded blades');me.from_pydata(ve,[],fa);me.update();obj=bpy.data.objects.new('Mountain broadleaf spray',me);bpy.context.collection.objects.link(obj)
for n,c in [('Twig',(.075,.049,.022)),('Mature green',(.035,.070,.023)),('Mid leaf',(.055,.104,.033)),('Tip green',(.082,.134,.040)),('Midrib',(.088,.103,.039))]:
 m=bpy.data.materials.new(n);m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*c,1);m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.61;me.materials.append(m)
for f,i in zip(me.polygons,ci):f.material_index=i;f.use_smooth=True
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.use_denoising=False;sc.cycles.samples=12;sc.cycles.max_bounces=2;sc.render.resolution_x=sc.render.resolution_y=640;sc.render.resolution_percentage=100;sc.render.film_transparent=True;sc.view_settings.view_transform='Standard';sc.render.image_settings.color_mode='RGBA'
sc.world=bpy.data.worlds.new('Sky dome');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.80,.88,.94,1);sc.world.node_tree.nodes['Background'].inputs[1].default_value=.75
ca=bpy.data.cameras.new('Broadleaf bake');ca.type='ORTHO';ca.ortho_scale=1.18;camera=bpy.data.objects.new('Camera',ca);sc.collection.objects.link(camera);camera.location=(0,.5,2.3);sc.camera=camera
light=bpy.data.lights.new('Overcast side','AREA');ob=bpy.data.objects.new('Skylight',light);sc.collection.objects.link(ob);ob.location=(-.6,.8,1.3);ob.rotation_euler=(V(0,.45,0)-ob.location).to_track_quat('-Z','Y').to_euler();light.energy=17;light.size=1.0
sc.render.filepath=str(p/'mountain-broadleaf.png');bpy.ops.render.render(write_still=True);bpy.ops.wm.save_as_mainfile(filepath=str(p/'BroadleafStudy.blend'),compress=True)
