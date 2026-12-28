"""Standalone inspection of the exact six original grass meshes.
Uses the game module's exported arrays. Neutral set, not a game screenshot.
Usage: node -e '...' > /tmp/verge.json; blender -b -t 3 -P ... -- /tmp/verge.json /tmp/haruna-verge
"""
import bpy, math, sys, json
from mathutils import Vector
from pathlib import Path
src,prefix=sys.argv[sys.argv.index("--")+1:]
data=json.loads(Path(src).read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=32
scene.cycles.use_denoising=False
scene.render.resolution_x=800;scene.render.resolution_y=500
scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG"
scene.view_settings.view_transform="AgX"
scene.world=bpy.data.worlds.new("Neutral sky")
scene.world.use_nodes=True
background=scene.world.node_tree.nodes.get("Background")
background.inputs["Color"].default_value=(.43,.56,.69,1)
background.inputs["Strength"].default_value=.45
grass=bpy.data.materials.new("Original folded grass / vertex tissue")
grass.use_nodes=True
nt=grass.node_tree
pbr=nt.nodes.get("Principled BSDF")
vc=nt.nodes.new("ShaderNodeVertexColor");vc.layer_name="LeafColor"
nt.links.new(vc.outputs["Color"],pbr.inputs["Base Color"])
pbr.inputs["Roughness"].default_value=.87
pbr.inputs["Metallic"].default_value=0
for i,g in enumerate(data):
    mesh=bpy.data.meshes.new("Blade geometry %s"%i)
    ps=list(zip(g["position"][::3],g["position"][1::3],g["position"][2::3]))
    # Three Y up, Blender Z up; match extents and preserve orientation.
    coords=[(x,-z,y) for x,y,z in ps]
    idx=g["indices"];faces=[idx[j:j+3] for j in range(0,len(idx),3)]
    mesh.from_pydata(coords,[],faces);mesh.update()
    attr=mesh.color_attributes.new(name="LeafColor",type="FLOAT_COLOR",domain="POINT")
    for j,d in enumerate(attr.data):d.color=(*g["color"][j*3:j*3+3],1)
    uv=mesh.uv_layers.new(name="BladeMetric")
    for loop in mesh.loops:
        k=loop.vertex_index;uv.data[loop.index].uv=g["uv"][k*2:k*2+2]
    for poly in mesh.polygons:poly.use_smooth=True
    ob=bpy.data.objects.new("Grass bank %d"%i,mesh);scene.collection.objects.link(ob)
    ob.location=((i%3-1)*1.55+(0.11 if i>=3 else 0), (i//3)*1.15-.35,0)
    ob.scale=(1.55,.95,.78 if i<3 else .59)
    ob.rotation_euler.z=.4+i*.87
    ob.data.materials.append(grass)
# Neutral brown gravel/soil stage, material noise rather than outside assets.
bpy.ops.mesh.primitive_plane_add(size=200)
floor=bpy.context.object
soil=bpy.data.materials.new("Reference terrain / original procedural soil");soil.use_nodes=True
n=soil.node_tree.nodes;links=soil.node_tree.links
bs=n.get("Principled BSDF")
noise=n.new("ShaderNodeTexNoise");noise.inputs["Scale"].default_value=34
noise.inputs["Detail"].default_value=3
ramp=n.new("ShaderNodeValToRGB");ramp.color_ramp.elements[0].color=(.045,.032,.024,1)
ramp.color_ramp.elements[1].color=(.15,.117,.078,1)
links.new(noise.outputs["Fac"],ramp.inputs["Fac"]);links.new(ramp.outputs["Color"],bs.inputs["Base Color"])
bump=n.new("ShaderNodeBump");bump.inputs["Strength"].default_value=.30;bump.inputs["Distance"].default_value=.035
links.new(noise.outputs["Fac"],bump.inputs["Height"]);links.new(bump.outputs["Normal"],bs.inputs["Normal"])
bs.inputs["Roughness"].default_value=.95;floor.data.materials.append(soil)
def point(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat("-Z","Y").to_euler()
def lamp(name,kind,loc,energy,color,target):
    d=bpy.data.lights.new(name,kind);d.energy=energy;d.color=color
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=loc;point(o,target);return o
sun=lamp("Summer sun","SUN",(-4,-3,6),2.4,(1,.93,.79),(0,.5,0));sun.data.angle=.12
moon=lamp("Clouded night","SUN",(1,2,5),.035,(.58,.69,1),(0,.5,0));moon.hide_render=True
low=lamp("Halogen headlight","SPOT",(-1.15,-4.9,.7),420,(1,.78,.49),(0,.8,.25));low.data.spot_size=math.radians(69);low.data.spot_blend=.52;low.hide_render=True
bpy.ops.object.camera_add(location=(4.7,-6.5,2.65))
cam=bpy.context.object;point(cam,(0,.35,.42));cam.data.lens=59;scene.camera=cam
scene.render.filepath=prefix+"-day.png";bpy.ops.render.render(write_still=True)
sun.hide_render=True;moon.hide_render=False;low.hide_render=False
background.inputs["Strength"].default_value=.025
pbr.inputs["Roughness"].default_value=.32
bs.inputs["Roughness"].default_value=.58
scene.render.filepath=prefix+"-wet-night.png";bpy.ops.render.render(write_still=True)
print("INSPECTION_FIXTURE",prefix)

