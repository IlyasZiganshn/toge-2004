"""Retro 2000s Japanese roadside convenience store. Run with .venv/Scripts/python models/konbini.py.
World units are metres; glTF local +Z faces the road. Runtime sign plane at (0, 3.04, 2.55), 8.2 x 0.72.
"""
import json, struct
from pathlib import Path
import bpy

out = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def mat(name, rgb, rough=0.6, metal=0.0, glow=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = linear(rgb)
    m.roughness = rough
    m.metallic = metal
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = m.diffuse_color
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if glow:
        bsdf.inputs["Emission Color"].default_value = m.diffuse_color
        bsdf.inputs["Emission Strength"].default_value = glow
    return m


wall = mat("Konbini Wall", (228, 224, 212), 0.74)
concrete = mat("Konbini Concrete", (118, 120, 118), 0.88)
frame = mat("Konbini Frame", (56, 62, 68), 0.42, 0.55)
store_glow = mat("Konbini Interior", (255, 248, 226), 0.30, 0.0, 1.15)
band_top = mat("Konbini StripeA", (28, 134, 88), 0.38, 0.05, 0.55)
band_bot = mat("Konbini StripeB", (224, 112, 34), 0.38, 0.05, 0.55)
sign_box = mat("Konbini Sign", (255, 252, 242), 0.35, 0.0, 0.85)
roof = mat("Konbini Roof", (74, 78, 84), 0.82)

groups = {}


def part(name, m, vertices, faces):
    vs, fs = groups.setdefault((name, m), ([], []))
    base = len(vs)
    vs.extend((x, -z, y) for x, y, z in vertices)
    fs.extend(tuple(base + idx for idx in f) for f in faces)


def box(name, m, x, y, z, w, h, d):
    verts = [
        (x + (0.5 if i & 1 else -0.5) * w, y + (0.5 if i & 2 else -0.5) * h, z + (0.5 if i & 4 else -0.5) * d)
        for i in range(8)
    ]
    part(name, m, verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)])


# Deep plinth and paved curb apron.
box("Plinth", concrete, 0.0, -0.85, 0.15, 9.8, 2.0, 5.8)
box("Apron", concrete, 0.0, 0.06, 2.65, 9.8, 0.14, 1.35)
# Main box shell and flat parapet roof.
box("Body", wall, 0.0, 1.95, -0.15, 9.3, 3.65, 4.8)
box("RoofCap", roof, 0.0, 3.85, -0.1, 9.55, 0.22, 5.05)

# Illuminated fascia band with retro 2-color convenience-store stripes.
box("Canopy", wall, 0.0, 3.08, 2.38, 9.56, 1.15, 0.44)
box("StripeGreen", band_top, 0.0, 3.55, 2.52, 9.58, 0.22, 0.22)
box("StripeOrange", band_bot, 0.0, 2.58, 2.52, 9.58, 0.18, 0.22)
box("LightBox", sign_box, 0.0, 3.06, 2.53, 8.2, 0.72, 0.08)

# Brightly lit glass storefront bays + sliding door mullions.
box("StoreGlow", store_glow, 0.0, 1.32, 2.26, 8.65, 2.28, 0.08)
box("Sill", concrete, 0.0, 0.32, 2.31, 8.9, 0.42, 0.14)
for x in (-4.34, -2.15, -0.92, 0.92, 2.15, 4.34):
    box("Mullion", frame, x, 1.32, 2.33, 0.11, 2.32, 0.12)
box("DoorHeader", frame, 0.0, 2.32, 2.33, 8.85, 0.12, 0.14)
box("DoorCenter", frame, 0.0, 1.24, 2.35, 0.07, 2.12, 0.10)

# Exterior bins, newspaper/ice stand, and rooftop AC condensers.
for i, bx in enumerate((-3.8, -3.28)):
    box("Bin", frame if i else concrete, bx, 0.56, 2.75, 0.42, 0.88, 0.42)
box("Rack", frame, 3.55, 0.62, 2.66, 1.15, 0.98, 0.48)
box("RackTop", sign_box, 3.55, 1.14, 2.66, 1.17, 0.08, 0.50)
for rx in (-2.4, 2.2):
    box("RoofAC", concrete, rx, 4.32, -0.6, 1.55, 0.78, 0.95)
    box("RoofACFan", frame, rx, 4.32, -0.11, 0.62, 0.54, 0.04)

# Side accent stripes so the store reads clearly on approach.
for sx in (-1, 1):
    box("SideGreen", band_top, sx * 4.78, 3.55, 0.25, 0.08, 0.22, 4.7)
    box("SideOrange", band_bot, sx * 4.78, 2.58, 0.25, 0.08, 0.18, 4.7)
    box("SideTrim", frame, sx * 4.75, 1.35, -0.35, 0.08, 2.45, 0.10)

# Entrance canopy overhang, steel support columns, parking wheel-stops & poster frames.
box("EntryAwning", frame, 0.0, 2.48, 2.95, 2.65, 0.11, 0.92)
box("EntryAwningLip", band_top, 0.0, 2.48, 3.41, 2.68, 0.12, 0.06)
for cx in (-1.22, 1.22):
    box("AwningPost", frame, cx, 1.28, 3.32, 0.08, 2.38, 0.08)
for px in (-3.2, -1.6, 1.6, 3.2):
    box("WheelStop", concrete, px, 0.16, 3.25, 0.62, 0.12, 0.16)
for fx in (-3.25, 3.05):
    box("PosterFrame", frame, fx, 1.62, 2.34, 0.62, 0.88, 0.04)
    box("PosterCard", sign_box, fx, 1.62, 2.37, 0.54, 0.80, 0.02)
box("ATMBox", concrete, -2.55, 1.05, 2.15, 0.58, 1.55, 0.44)
box("VentDuct", frame, 0.35, 4.22, -0.85, 0.46, 0.58, 1.25)
box("CornerPost", frame, -4.74, 1.45, 2.44, 0.14, 2.88, 0.14)
box("CornerPostR", frame, 4.74, 1.45, 2.44, 0.14, 2.88, 0.14)

for (name, m), (vs, fs) in groups.items():
    data = bpy.data.meshes.new(name)
    data.from_pydata(vs, [], fs)
    data.update()
    assert not data.validate(), name
    data.materials.append(m)
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)

bpy.ops.wm.save_as_mainfile(filepath=str(out / "Konbini.blend"))

for m in bpy.data.materials:
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.active_material == m]
    if len(objs) < 2:
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()

bpy.ops.export_scene.gltf(
    filepath=str(out / "Konbini.glb"),
    export_format="GLB",
    export_yup=True,
    export_texcoords=False,
    export_animations=False,
)

raw = (out / "Konbini.glb").read_bytes()
doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
print("Konbini.glb:", len(doc["meshes"]), "meshes,", len(doc["materials"]), "materials,", tris, "triangles,", len(raw), "bytes")
