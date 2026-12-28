"""Actual imported GLB daylight turntable plate, Cycles CPU (no display)."""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
here=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(here/'shakemachi-frontage-lod0.glb'))
# Blender imports glTF +Z as -Y, glTF +Y as +Z.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.008));ground=bpy.context.object;ground.name='QA shadow ground';m=bpy.data.materials.new('QA neutral stone');m.diffuse_color=(.22,.218,.197,1);ground.data.materials.append(m)
sc.world=bpy.data.worlds.new('QA sky');sc.world.use_nodes=True;bg=sc.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.56,.64,.76,1);bg.inputs[1].default_value=.48
bpy.ops.object.light_add(type='SUN',location=(-8,-12,14));light=bpy.context.object;light.data.energy=3.1;light.data.angle=.09;light.rotation_euler=(Vector((0,0,0))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(12.7,-18,8.8));cam=bpy.context.object;sc.camera=cam;target=Vector((0,-.15,3.00));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=14.8;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=12;sc.cycles.use_denoising=False;sc.render.resolution_x=880;sc.render.resolution_y=595;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=88;sc.render.filepath=str(here/'frontage-daylight.jpg');bpy.ops.render.render(write_still=True)
