"""An original six-form Gunma montane forest study. In metres, no reference art imported.
Blender native mesh + a single transparent orthographic field-guide bake for middle/far LOD."""
import bpy,math,random
from pathlib import Path as P
from mathutils import Vector
from math import sin,cos,pi
D=P(__file__).resolve().parent; botanical=D.parent/'botany'
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=5;sc.cycles.use_denoising=False;sc.cycles.max_bounces=2;sc.cycles.transparent_max_bounces=15;sc.render.film_transparent=True;sc.view_settings.view_transform='Standard';sc.render.resolution_x=1536;sc.render.resolution_y=1024;sc.render.resolution_percentage=100;sc.render.image_settings.color_mode='RGBA'
V=lambda x,y,z:Vector((x,y,z));r=random.Random(38);mats=[]
def mat(name,c,tex=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;bs=n.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=.92
 if tex:
  t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(botanical/tex),check_existing=True);mix=n.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;mix.inputs[2].default_value=(*c,1);m.node_tree.links.new(t.outputs['Color'],mix.inputs[1]);m.node_tree.links.new(mix.outputs[0],bs.inputs['Base Color']);m.node_tree.links.new(t.outputs['Alpha'],bs.inputs['Alpha'])
 mats.append(m)
mat('coarse conifer bole',(.16,.112,.077));mat('beech and split pale snags',(.35,.35,.29));mat('sunlit sugi sprays',(.85,.98,.67),'sugi-open.webp');mat('pendant hemlock sprays',(.80,.90,.69),'sugi-droop.webp');mat('beech fan in summer',(.88,1.0,.74),'broadleaf.webp');mat('oak understory fans',(.91,.86,.53),'broadleaf.webp')
def twig(a,b,ra,rb,mi=0,n=5):
 start=len(vv);t=(b-a).normalized();u=t.cross(V(1,0,0)if abs(t.x)<.8 else V(0,1,0)).normalized();v=t.cross(u)
 for pt,rad in [(a,ra),(b,rb)]:
  for j in range(n):vv.append(pt+rad*(u*cos(j*2*pi/n)+v*sin(j*2*pi/n)));uv.append((0,0))
 for j in range(n):ff.append((start+j,start+(j+1)%n,start+n+(j+1)%n,start+n+j));mm.append(mi)
def spray(p,q,w,m,roll=0):
 d=q-p;t=d.normalized();u=V(-t.y,t.x,roll).normalized()*w;st=len(vv)
 for j,c in enumerate((0,.5,1)):
  for i,a in enumerate((-1,0,1)):
   vv.append(p+c*d+u*a*(.57,1,.48)[j]+V(0,0,w*(.11*sin(c*pi)-.16*abs(a))));uv.append((i*.5,c))
   if i and j:k=len(vv)-1;ff.append((k-4,k-3,k,k-1));mm.append(m)
def conifer(o,h,rad,droop=False,thin=False):
 lean=r.uniform(-.86,.86);axis=lambda t:o+V(lean*t*t,.27*sin(t*4)*t,h*t)
 for j in range(7):twig(axis(j/7),axis((j+1)/7),h*(1-j/7)*.022+.025,h*(1-(j+1)/7)*.022+.012)
 a=.16 if droop else .23;n=20 if not thin else 14
 for j in range(n):
  f=j/n;t=a+(1-a)*f+.014*sin(j*.91);span=rad*(1-f)**(.73 if not droop else .56)*(1-.16*cos(f*5));arms=8 if f<.72 else 5
  for k in range(arms):
   az=j*2.33+k*2*pi/arms+r.uniform(-.43,.43);d=V(cos(az),sin(az),0);side=V(-d.y,d.x,0);length=span*r.uniform(.67,1.26);p=axis(t+r.uniform(-.008,.008));end=p+d*length+V(0,0,length*(-.34 if droop else -.14)+V(0,0,1).z*r.uniform(-.16,.15));twig(p,end,.041+.044*(1-f),.011)
   for l in range(5 if thin else 7):
    u=.22+.76*l/(4 if thin else 6);b=p+(end-p)*u+V(0,0,.13*length*sin(u*pi));ext=length*(.14+.24*sin(u*pi))
    for sg in [-1,1]:
     tip=b+side*sg*ext+d*(ext*.61)+V(0,0,-ext*(r.uniform(.71,1.55) if droop else r.uniform(.26,1.22)));spray(b,tip,ext*.78,3 if droop else 2,r.uniform(-.8,.8))
     if l%2==0:spray(b.lerp(tip,.30),tip+V(-d.y*.11,d.x*.13,-.55*ext),ext*.59,3,r.uniform(-.90,.90))
def broad(o,h,span,style):
 pale=style=='beech';stems=2 if pale else 4
 for k in range(stems):
  az=2*pi*k/stems+.54;rdir=V(cos(az),sin(az),0);root=o+rdir*(.29*k);join=root+rdir*(.52+.33*k)+V(0,0,h*(.23 if pale else .15));fork=join+rdir*(.51+.43*k)+V(0,0,h*.36);twig(root,join,.026*h,.018*h,int(pale));twig(join,fork,.018*h,.095,int(pale))
  for j in range(10 if pale else 7):
   a=j*2.4+k+.2*r.random();d=V(cos(a),sin(a),0);p=join.lerp(fork,.08+.095*j);mid=p+d*span*r.uniform(.19,.43)+V(0,0,h*r.uniform(.12,.25));cap=mid+d*span*.25+V(0,0,h*r.uniform(.05,.32));twig(p,mid,.11,.055,int(pale));twig(mid,cap,.061,.027,int(pale))
   for z in range(11):
    b=r.random()*6.283;bd=V(cos(b),sin(b),r.uniform(-.46,.62));end=cap+bd*r.uniform(.8,2.00)+V(0,0,r.uniform(-.82,1.20));twig(cap,end,.032,.008,int(pale),4)
    for l in range(9):
     th=r.random()*6.283;aim=V(cos(th),sin(th),r.uniform(-.49,.28));base=end+V(r.uniform(-.29,.29),r.uniform(-.32,.32),r.uniform(-.19,.26));spray(base,base+aim*r.uniform(.90,1.65),r.uniform(.60,1.26),4 if pale else 5,r.uniform(-.7,.7))
def pine(o,h,wind,bare=False):
 axis=[o,o+V(wind*.55,-.15,h*.25),o+V(wind*1.17,.07,h*.43),o+V(wind*.93,.21,h*.61),o+V(wind*1.6,.16,h*.77),o+V(wind*2.0,-.24,h*.92)]
 for j in range(5):twig(axis[j],axis[j+1],.30-j*.048,.255-j*.048,1 if bare else 0,7)
 for j in range(11):
  a=j*2.4;idx=2+j%3;d=V(cos(a),sin(a),0);length=(3.9-.18*j)*r.uniform(.72,1.27);b=axis[idx];q=b+d*(length*.58)+V(.36*wind,0,-.41);tip=q+d*(length*.45)+V(.52*wind,0,.65+r.random()*.75);twig(b,q,.17-j*.009,.086,int(bare));twig(q,tip,.084,.043,int(bare))
  for l in range(6):
   az=.99*l+a;dd=V(cos(az),sin(az),0);top=tip+dd*r.uniform(.6,1.47)+V(0,0,.38+r.random()*.51);twig(tip,top,.05,.014,int(bare))
   if bare and j%3:continue
   for o1 in range(11):
    th=o1*.78+r.random();spray(top+V(0,0,-.15+r.uniform(-.23,.23)),top+V(cos(th)*r.uniform(.92,1.52),sin(th)*r.uniform(.92,1.52),.19+r.uniform(-.78,.76)),.77,2,r.uniform(-.41,.38))
for i,name in enumerate(('Three tapering sugi spires','Asymmetrical fir and shade sapling','Forked beech','Oak coppice','Wind swept red pine','Snag and pioneer pine')):
 vv=[];ff=[];uv=[];mm=[];r.seed(234+i*473)
 if i==0:conifer(V(-2.8,.24,0),14.5,3);conifer(V(.65,-.51,0),18.9,3.8);conifer(V(4.3,.6,0),10,2.2,False,True)
 if i==1:conifer(V(-.75,0,0),16.4,5.1,True);conifer(V(3.45,.38,0),10.4,2.62,True,True)
 if i==2:broad(V(0,0,0),15.7,5.05,'beech')
 if i==3:broad(V(0,0,0),11.8,4.85,'coppice');conifer(V(-4.1,.83,0),9.1,1.65,True,True)
 if i==4:pine(V(-2.1,0,0),15.8,1.44);pine(V(2.8,.62,0),11.6,-.65)
 if i==5:pine(V(-2.40,0,0),14.8,-.67,True);conifer(V(2.0,-.33,0),10.6,2.4,False,True)
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(vv,[],ff);mesh.update();o=bpy.data.objects.new(name,mesh);sc.collection.objects.link(o);o.location=(i%3*21,0,21*(1-i//3));layer=mesh.uv_layers.new(name='camera study')
 for m in mats:mesh.materials.append(m)
 for face,j in zip(mesh.polygons,mm):
  face.material_index=j;face.use_smooth=j<2
  if j>=2:
   for li in face.loop_indices:layer.data[li].uv=uv[mesh.loops[li].vertex_index]
 print(name,len(ff),flush=True)
sc.world=bpy.data.worlds.new('soft hill sky');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.76,.81,.86,1);sc.world.node_tree.nodes['Background'].inputs[1].default_value=.91
l=bpy.data.lights.new('cloud opening','SUN');l.energy=1.8;l.angle=.33;ob=bpy.data.objects.new('diffuse sun',l);sc.collection.objects.link(ob);ob.rotation_euler=(.42,-.65,-.35)
cam=bpy.data.cameras.new('six architecture specimens');cam.type='ORTHO';cam.ortho_scale=63;ob=bpy.data.objects.new('plate camera',cam);sc.collection.objects.link(ob);aim=V(21,0,20.6);ob.location=aim+V(0,-55,0);ob.rotation_euler=(aim-ob.location).to_track_quat('-Z','Y').to_euler();sc.camera=ob;sc.render.filepath=str(D/'forest-plate.png')
# The modelling script regenerates the high-resolution mesh; the mesh is rendered only for atlas production.
bpy.ops.render.render(write_still=True)
