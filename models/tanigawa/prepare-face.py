from pathlib import Path as P
import bpy,math
from mathutils import Vector
D=P(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath='/tmp/tani-scan/source.gltf')
mesh=[o for o in bpy.context.scene.objects if o.type=='MESH'][0];bpy.context.view_layer.objects.active=mesh;bpy.ops.object.select_all(action='DESELECT');mesh.select_set(True);mw=mesh.matrix_world.copy();mesh.parent=None;mesh.matrix_world=mw;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
lo=Vector(tuple(min(v.co[i] for v in mesh.data.vertices) for i in range(3)));hi=Vector(tuple(max(v.co[i] for v in mesh.data.vertices) for i in range(3)));center=(lo+hi)*.5
for v in mesh.data.vertices:v.co.x-=center.x;v.co.y-=center.y;v.co.z-=lo.z
print('native bounds',list(lo),list(hi),'extent',list(hi-lo),flush=True)
for n,ratio in [('Weathered face near',.086),('Weathered face far',.022)]:
 o=mesh.copy();o.data=mesh.data.copy();bpy.context.collection.objects.link(o);o.name=n;bpy.context.view_layer.objects.active=o;mod=o.modifiers.new('Silhouette and UV preserving decimation','DECIMATE');mod.ratio=ratio;mod.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=mod.name);print(n,len(o.data.polygons),flush=True)
bpy.data.objects.remove(mesh,do_unlink=True)
bpy.ops.export_scene.gltf(filepath='/tmp/tani-scan/Crag.glb',export_format='GLB',export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
