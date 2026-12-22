"""Original road-edge Cryptomeria studies for TŌGE. Blender -b -P models/sugi_grove.py.
Normalized tree dimensions; physical dimensions are assigned by the road system.
Three crown architectures, cylindrical bark UVs, curved branchlet ribbons and
different deadwood/branch loss. Uses no downloaded mesh or texture.
"""
import bpy, math, random
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
out=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
def V(x,y,z): return Vector((x,y,z))
def mesh(name,verts,faces,uv,shade,material):
    me=bpy.data.meshes.new(name); me.from_pydata([(v.x,-v.z,v.y) for v in verts],[],faces); me.update()
    obj=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(obj)
    me.materials.append(material)
    att=me.color_attributes.new(name="AO",type='FLOAT_COLOR',domain='POINT')
    for i,c in enumerate(shade):att.data[i].color=(c,c,c,1)
    mp=me.uv_layers.new(name='UVMap')
    for pl in me.polygons:
        pl.use_smooth=True
        for li in pl.loop_indices: mp.data[li].uv=uv[me.loops[li].vertex_index]
def data():return [],[],[],[]
def tube(d,ps,radii,n,base):
    ve,fa,uv,sh=d; start=len(ve)
    for j,(p,rad) in enumerate(zip(ps,radii)):
        t=(ps[min(j+1,len(ps)-1)]-ps[max(0,j-1)]).normalized()
        u=t.cross(V(0,0,1) if abs(t.z)<.8 else V(1,0,0)).normalized();v=t.cross(u)
        for i in range(n+1):
            a=2*pi*i/n
            ve.append(p+rad*(cos(a)*u+sin(a)*v));uv.append((i/n,j/(len(ps)-1)));sh.append(base+.15*j/(len(ps)-1))
            if i and j:
                k=len(ve)-1;fa.append((k-n-2,k-n-1,k,k-1))
def fan(d,start,mid,tip,tangent,width,tilt,base):
    ve,fa,uv,sh=d;k=len(ve); span=tangent*width*.5+V(0,tilt*width,0)
    # Fold each bough around the midrib. Off-axis underside cannot collapse into a flat card.
    for j,p in enumerate([start,mid,tip]):
        for col,u in enumerate((-1.,0.,1.)):
            lip=V(0,-abs(u)*width*(.10,.19,.11)[j],0)
            ve.append(p+u*span*(.36,1.,.40)[j]+lip);uv.append(((u+1)*.5,j*.5));sh.append(base+.15*j+.06*(1-abs(u)))
            if j and col:
                q=len(ve)-1;fa.append((q-4,q-3,q,q-1))

wood=bpy.data.materials.new('Scanned bark'); leaf=bpy.data.materials.new('Foliage')
for idx in range(3):
    r=random.Random([183,741,227][idx]); b,f=data(),data()
    lean=(.017,-.055,.045)[idx]
    def core(y): return V(lean*y*y+.008*sin(y*7),y,.011*sin(y*5+idx)*y)
    ys=[-.025,.035,.22,.51,.79,1.0]
    tube(b,[core(y) for y in ys],[.039,.032,.025,.018,.010,.0028],9,.62)
    # Different live-crown ratios: closed stand / sheltered full crown / wind-pruned rim tree.
    start=(.34,.16,.25)[idx]; levels=(7,9,8)[idx]
    for j in range(levels):
        t=j/levels; y=start+(1-start-.05)*t
        whorl=(6 if t<.57 else 4) + (1 if idx==1 and t<.4 else 0)
        for n in range(whorl):
            a=2*pi*n/whorl+j*2.4+r.uniform(-.29,.29)
            side=V(-sin(a),0,cos(a)); axis=V(cos(a),0,sin(a))
            radius=(.35,.44,.40)[idx]*pow(1-t,.72)*r.uniform(.76,1.18)
            if idx==2:radius*=.72+.32*(.5+.5*cos(a))
            root=core(y+r.uniform(-.018,.018))
            mid=root+axis*radius*.48+V(0,.022,0)
            tip=root+axis*radius+V(0,-.045*(1-t)+.02*t,0)+side*r.uniform(-.023,.023)
            if n%3==0 and j<levels-1:tube(b,[root,mid,tip],[.007*(1-t*.5),.0035,.0008],3,.48)
            fan(f,root,mid,tip,side,radius*.81,r.uniform(-.28,.28),.51+.18*t)
            # Down-swept subordinate sprays break up the horizontal terraces of the prior tree.
            sign=(-1 if (j+n)%2 else 1)
            attach=mid.lerp(tip,.14)
            end=attach+axis*radius*.19+side*radius*.36*sign+V(0,-radius*.31,0)
            fan(f,mid,attach.lerp(end,.45)+V(0,.009,0),end,side*.8+axis*.2*sign,radius*.53,r.uniform(-.3,.30),.47+.17*t)
    for n in range(5 if idx!=1 else 2):
        a=r.random()*6.28;h=r.uniform(.11,start+.02);p=core(h);ax=V(cos(a),-.30,sin(a))
        tube(b,[p,p+ax*.045,p+ax*.075+V(0,.007,0)],[.007,.004,.0017],4,.50)
    for n in range(3):
        a=n*2*pi/3
        fan(f,core(.89),core(.96)+V(.014*cos(a),0,.014*sin(a)),core(1.04),V(-sin(a),0,cos(a)),.11,.04,.7)
    mesh('Trunk'+str(idx),*b,wood);mesh('Crown'+str(idx),*f,leaf)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'SugiGrove.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'packed'/'SugiGrove.glb'),export_format='GLB',export_yup=True,export_texcoords=True,export_vertex_color='ACTIVE',export_animations=False)
