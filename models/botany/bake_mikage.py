"""Own far-stand LOD study in metres: mature Cryptomeria and a forked small-leaved
broadleaf. Bake an actual 3-D branch structure, not mineral-poly ellipsoids.
Run blender -b -t 4 -P models/botany/bake_mikage.py; optional cwebp lossless conversion.
"""
import bpy,math,random
from pathlib import Path
from mathutils import Vector
from math import cos,sin,pi
D=Path(__file__).resolve().parent
def V(x,y,z):return Vector((x,y,z))
for kind in ('cedar','mixed'):
 bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=5;sc.cycles.use_denoising=False;sc.cycles.max_bounces=3;sc.cycles.transparent_max_bounces=12;sc.render.film_transparent=True;sc.view_settings.view_transform='Standard';sc.render.resolution_x=sc.render.resolution_y=576;sc.render.resolution_percentage=100;sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='8';sc.render.image_settings.file_format='PNG'
 r=random.Random(402 if kind=='cedar' else 793);vs=[];fs=[];uv=[];mi=[];mat=[]
 def material(name,col,texture=None):
  m=bpy.data.materials.new(name);m.use_nodes=True;tree=m.node_tree;p=tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=.83
  if texture:
   t=tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(D/texture));tree.links.new(t.outputs['Alpha'],p.inputs['Alpha']);tree.links.new(t.outputs['Color'],p.inputs['Base Color'])
  mat.append(m)
 material('Sugi bark',(.108,.085,.064));material('Needle fan',(.25,.38,.15),'sugi-open.webp');material('Bent shade bough',(.17,.28,.13),'sugi-droop.webp');material('Broadleaf blade fans',(.21,.28,.1),'broadleaf.webp')
 def tube(a,b,ra,rb,n=6):
  start=len(vs);t=(b-a).normalized();u=t.cross(V(1,0,0) if abs(t.x)<.8 else V(0,1,0)).normalized();v=t.cross(u)
  for p,rad in ((a,ra),(b,rb)):
   for j in range(n):vs.append(p+rad*(u*cos(j*2*pi/n)+v*sin(j*2*pi/n)));uv.append((0,0))
  for j in range(n):fs.append((start+j,start+(j+1)%n,start+n+(j+1)%n,start+n+j));mi.append(0)
 def spray(p,q,w,slant,m):
  n=len(vs);a=q-p;t=a.normalized();side=V(-t.y,t.x,slant).normalized()*w
  for j,c in enumerate((0,.49,1)):
   mid=p+a*c+V(0,0,.12*w*sin(c*pi))
   for i,h in enumerate((-1,0,1)):
    vs.append(mid+side*h*(.47,1.,.47)[j]-V(0,0,abs(h)*.12*w));uv.append((i*.5,c))
    if j and i:z=len(vs)-1;fs.append((z-4,z-3,z,z-1));mi.append(m)
 def sugi(x,y,h,wide,lean):
  base=V(x,y,0);root=lambda z:base+V(lean*(z/h)**2,.24*sin(z*.23)*(z/h),z)
  for j in range(7):tube(root(h*j/7),root(h*(j+1)/7),.028*h*(1-j/7)+.015,.028*h*(1-(j+1)/7)+.015)
  start=h*r.uniform(.17,.30)
  for level in range(15):
   f=level/15;z=start+(h-start)*f;rad=wide*(1-f)**.75*(.79+.21*sin(f*pi));num=9 if f<.72 else 6
   for j in range(num):
    a=level*2.41+2*pi*j/num+r.uniform(-.21,.21);ax=V(cos(a),sin(a),0);side=V(-sin(a),cos(a),0);length=rad*r.uniform(.72,1.19);p=root(z+r.uniform(-.20,.20));end=p+ax*length+V(0,0,-.16*length);mid=p+ax*length*.52+V(0,0,.08*length)
    tube(p,mid,.035+.052*(1-f),.028,4);tube(mid,end,.028,.008,4)
    for k in range(8):
     t=.25+.70*k/7;b=p+ax*length*t+V(0,0,length*(.15*sin(t*pi)-.17*t));spread=length*(.09+.24*sin(t*pi))*(.9+r.random()*.25)
     for d in (-1,1):
      q=b+side*d*spread+ax*spread*.46+V(0,0,-spread*(.13+r.random()*.45))
      spray(b,q,.63*spread,r.uniform(-.44,.44),1 if r.random()<.59 else 2)
    spray(mid,end,.13*length,.28,2)
 def broad(x,y,h,rad):
  root=V(x,y,0);c=root+V(.15,-.24,.38*h);tube(root,c,.025*h,.018*h)
  for j in range(10):
   a=j*2.41;ax=V(cos(a),sin(a),0);sd=V(-sin(a),cos(a),0);c1=c+ax*(rad*(.18+.24*r.random()))+V(0,0,.18*h);end=c1+ax*rad*r.uniform(.16,.72)+V(0,0,h*r.uniform(.11,.32));tube(c,c1,.12,.061);tube(c1,end,.057,.031)
   for k in range(12):
    a2=r.random()*2*pi;v=V(cos(a2),sin(a2),0);reach=r.uniform(.85,2.05);q=end+v*reach+V(0,0,r.uniform(-.73,1.3));tube(end,q,.029,.011,3)
    for l in range(12):
     th=r.random()*2*pi;leaf=V(cos(th),sin(th),r.uniform(-.65,.3));base=q+V(r.uniform(-.44,.44),r.uniform(-.44,.44),r.uniform(-.32,.48));leaf*=r.uniform(.91,1.55);spray(base,base+leaf,r.uniform(.61,1.14),r.uniform(-.85,.85),3)
 if kind=='cedar':sugi(-2.2,.42,15.4,3.25,.38);sugi(1.3,-.86,18.2,3.8,-.52);sugi(4.1,1.2,11.5,2.3,.42)
 else:broad(-1.45,.35,12.2,4.2);broad(2.22,-.2,10.3,3.5);sugi(3.05,2.2,15,2.4,-.2)
 me=bpy.data.meshes.new('Forks, terminal sprays and tiered boughs');me.from_pydata(vs,[],fs);me.update();obj=bpy.data.objects.new('Mikage '+kind,me);sc.collection.objects.link(obj);la=me.uv_layers.new(name='UVMap')
 for m in mat:me.materials.append(m)
 for p,idx in zip(me.polygons,mi):
  p.material_index=idx;p.use_smooth=idx==0
  if idx:
   for k in p.loop_indices:la.data[k].uv=uv[me.loops[k].vertex_index]
 sc.world=bpy.data.worlds.new('Diffuse sky');sc.world.use_nodes=True;bg=sc.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.74,.82,.87,1);bg.inputs[1].default_value=1.0
 l=bpy.data.lights.new('High softbox','AREA');l.energy=32000;l.shape='DISK';l.size=19;lamp=bpy.data.objects.new('Sky aperture',l);sc.collection.objects.link(lamp);lamp.location=V(-11,-12,30);lamp.rotation_euler=(V(0,0,8)-lamp.location).to_track_quat('-Z','Y').to_euler()
 ca=bpy.data.cameras.new('Orthographic');ca.type='ORTHO';ca.ortho_scale=19.5 if kind=='cedar' else 16.2;camera=bpy.data.objects.new('Card',ca);sc.collection.objects.link(camera);aim=V(.35,0,9.0 if kind=='cedar' else 7.35);camera.location=aim+V(4,-30,1.5);camera.rotation_euler=(aim-camera.location).to_track_quat('-Z','Y').to_euler();sc.camera=camera
 sc.render.filepath=str(D/('mikage-'+kind+'.png'));bpy.ops.render.render(write_still=True);print(kind,len(vs),'vertices',len(fs),'faces',flush=True)
