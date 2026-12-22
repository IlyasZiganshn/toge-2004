"""Retopologise four CC0 Poly Haven Fern 02 clumps. Originals: Rico Cilliers and Rob Tuytel.
Source: https://polyhaven.com/a/fern_02. Invoke: blender -b -P this_file -- /path/to/fern.gltf
Use arm/diffuse/alpha maps from the same 1K distribution."""
import bpy,sys
from pathlib import Path
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
bpy.ops.import_scene.gltf(filepath=str(Path(sys.argv[-1]).resolve()))
for o in list(bpy.context.scene.objects):
 if o.type!='MESH':continue
 o.location=(0,0,0)
 tag=o.name.rsplit('_',1)[-1];o.name='Fern'+tag.upper()
 me=o.data;me.materials.clear()
 m=bpy.data.materials.new('Neutral leaf');me.materials.append(m)
 mod=o.modifiers.new('Realtime silhouette-preserving simplification','DECIMATE')
 mod.ratio=min(1,180/len(me.polygons));mod.use_collapse_triangulate=True
 bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
 print('FERN',o.name,len(o.data.polygons))
for im in list(bpy.data.images):bpy.data.images.remove(im)
bpy.ops.wm.save_as_mainfile(filepath=str(p/'FernBank.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(p.parent/'packed'/'FernBank.glb'),export_format='GLB',export_yup=True,export_texcoords=True,export_animations=False)
