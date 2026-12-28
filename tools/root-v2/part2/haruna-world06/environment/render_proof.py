"""Offline CPU-Cycles geometric proof. No browser/GPU, no claim of a native game frame.
Usage: blender -b -t 3 -P render_proof.py -- /tmp/haruna-lot
Produces *-road.png and *-workbench.png; both use real LOD0 game triangles and colors.
"""
import bpy,json,math,subprocess,sys
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent; dst=sys.argv[sys.argv.index('--')+1]
data=json.loads(subprocess.check_output(['node',str(root/'export_proof.mjs')]))
def linear(v):
    f=v/255
    return f/12.92 if f<=.04045 else ((f+.055)/1.055)**2.4
def rgb(hex):
    return tuple(linear((hex>>s)&255) for s in [16,8,0])+(1,)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.world=bpy.data.worlds.new('Sky / diffuse');scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.66,.76,.84,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.64
mats={}
def mat(name,hex):
    key=(name,hex)
    if key not in mats:
        m=bpy.data.materials.new('%s | %06x'%(name,hex));m.use_nodes=True
        b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=rgb(hex)
        info=data['surfaces'].get(name,{'metalness':0,'roughness':.95})
        b.inputs['Metallic'].default_value=info['metalness'];b.inputs['Roughness'].default_value=info['roughness'];mats[key]=m
    return mats[key]
for spec in data['objects']:
    xy=spec['x'],spec['z'];cs,sn=math.cos(spec['yaw']),math.sin(spec['yaw'])
    for k,raw in spec['mesh'].items():
        p=raw['positions'];verts=[]
        for x,y,z in zip(p[::3],p[1::3],p[2::3]):verts.append((xy[0]+cs*x+sn*z,-(xy[1]-sn*x+cs*z),y))
        polys=[(i,i+1,i+2) for i in range(0,len(verts),3)];me=bpy.data.meshes.new(k);me.from_pydata(verts,[],polys);me.update()
        obj=bpy.data.objects.new(spec['key']+':'+k,me);scene.collection.objects.link(obj);cols={}
        for poly,hex in zip(me.polygons,raw['colour']):
            if hex not in cols:cols[hex]=len(cols);me.materials.append(mat(k,hex))
            poly.material_index=cols[hex]
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006));o=bpy.context.object;o.name='Neutral studio ground, not game terrain';o.data.materials.append(mat('proof',0xada68f))
sun=bpy.data.lights.new('Late morning / soft','SUN');sun.energy=3.6;sun.angle=.14;obj=bpy.data.objects.new('Sun',sun);scene.collection.objects.link(obj);obj.rotation_euler=Vector((.8,1.6,-2.1)).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.cameras.new('Proof camera');o=bpy.data.objects.new('Proof camera',cam);scene.collection.objects.link(o);scene.camera=o
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=16;scene.cycles.use_denoising=False;scene.render.resolution_percentage=100
scene.render.resolution_x=1016;scene.render.resolution_y=516;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB';scene.view_settings.view_transform='AgX'
for suffix,position,target,lens in [('road',(5.9,-13.7,3.5),(.15,0,1.24),39),('workbench',(5.30,-6.15,3.26),(2.5,0,1.15),44)]:
    o.location=position;o.rotation_euler=(Vector(target)-Vector(position)).to_track_quat('-Z','Y').to_euler();cam.lens=lens;scene.render.filepath=dst+'-'+suffix+'.png';bpy.ops.render.render(write_still=True)
