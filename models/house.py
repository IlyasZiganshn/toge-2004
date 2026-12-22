"""Two-story rural Gunma residence. Run with .venv/Scripts/python models/house.py.
World units are metres; glTF local +Z faces the road. Includes a deep hillside footing.
"""
from math import cos, sin, pi
import json, struct
from pathlib import Path
from random import Random
import bpy

out = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rnd = Random(2004)


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def mat(name, rgb, rough=0.75, metal=0.0, glow=0.0):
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


plaster = mat("House Plaster", (222, 214, 194), 0.88)
wood = mat("House Cedar", (112, 74, 48), 0.78)
dark_wood = mat("House Beam", (58, 42, 32), 0.80)
tile = mat("House Kawara", (52, 58, 70), 0.48, 0.10)
stone = mat("House Stone", (104, 102, 96), 0.90)
steel = mat("House Steel", (180, 184, 188), 0.44, 0.42)
window = mat("House Window", (255, 206, 128), 0.25, 0.0, 0.95)
dark_glass = mat("House Glass", (42, 52, 62), 0.18, 0.12)

groups = {}


def part(name, m, vertices, faces):
    vs, fs = groups.setdefault((name, m), ([], []))
    base = len(vs)
    vs.extend((x, -z, y) for x, y, z in vertices)
    fs.extend(tuple(base + idx for idx in f) for f in faces)


def box(name, m, x, y, z, w, h, d, pitch=0.0):
    cp, sp = cos(pitch), sin(pitch)
    verts = []
    for i in range(8):
        dx = (0.5 if i & 1 else -0.5) * w
        dy = (0.5 if i & 2 else -0.5) * h
        dz = (0.5 if i & 4 else -0.5) * d
        ry = dy * cp - dz * sp
        rz = dy * sp + dz * cp
        verts.append((x + dx, y + ry, z + rz))
    part(name, m, verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)])


# Deep concrete foundation plinth to sit securely on mountain slopes.
box("Plinth", stone, 0.0, -0.85, 0.0, 8.6, 2.1, 5.1)
# Ground floor cedar wainscoting + upper plaster story.
box("FirstFloor", plaster, 0.0, 1.55, 0.0, 8.2, 2.75, 4.7)
box("SecondFloor", plaster, 0.0, 4.30, -0.15, 7.6, 2.65, 4.3)
# Horizontal cedar board siding on lower half of ground floor.
for side in (-1, 1):
    for j in range(6):
        box("LowerSiding", wood, 0.0, 0.36 + j * 0.19, side * 2.38, 8.28, 0.16, 0.08)
    for j in range(6):
        box("SideSiding", wood, side * 4.13, 0.36 + j * 0.19, 0.0, 0.08, 0.16, 4.76)
# Corner posts & floor belt course.
for sx in (-1, 1):
    for sz in (-1, 1):
        box("Post1", dark_wood, sx * 4.10, 1.55, sz * 2.35, 0.18, 2.8, 0.18)
        box("Post2", dark_wood, sx * 3.80, 4.30, sz * 2.15 - 0.15, 0.16, 2.7, 0.16)
box("Belt", dark_wood, 0.0, 2.93, 0.0, 8.46, 0.22, 4.96)

# First-floor eave overhang (hisashi) & tiled second-floor gabled roof.
box("HisashiDeck", dark_wood, 0.0, 2.98, 2.78, 8.8, 0.10, 0.96, pitch=0.22)
for i in range(18):
    box("HisashiRib", tile, -4.15 + i * 0.49, 3.04, 2.78, 0.12, 0.08, 0.98, pitch=0.22)

for side in (-1, 1):
    p = side * 0.37
    box("RoofSlope", tile, 0.0, 6.26, -0.15 + side * 1.48, 8.8, 0.22, 3.45, pitch=p)
    for i in range(21):
        box("RoofRib", tile, -4.1 + i * 0.41, 6.39, -0.15 + side * 1.48, 0.09, 0.10, 3.46, pitch=p)
    for j in range(16):
        box("Rafter", dark_wood, -3.9 + j * 0.52, 6.08, -0.15 + side * 1.48, 0.10, 0.12, 3.25, pitch=p)
box("Ridge", tile, 0.0, 6.97, -0.15, 8.88, 0.20, 0.32)

# Recessed front windows, sliding genkan entrance, balcony with rail, and gutters.
for x in (-2.5, 2.4):
    wmat = window if x < 0 else dark_glass
    box("WinFrame1", dark_wood, x, 1.72, 2.38, 1.85, 1.32, 0.14)
    box("WinGlass1", wmat, x, 1.72, 2.39, 1.66, 1.12, 0.04)
    box("WinBar1", dark_wood, x, 1.72, 2.42, 0.06, 1.18, 0.06)
    box("WinHBar1", dark_wood, x, 1.78, 2.42, 1.70, 0.05, 0.06)

# Entrance door (genkan) at center-left-right.
box("DoorFrame", dark_wood, 0.0, 1.24, 2.38, 1.72, 2.15, 0.14)
box("DoorPanel", wood, 0.0, 1.22, 2.39, 1.54, 2.02, 0.06)
box("DoorGlass", window, 0.0, 1.34, 2.43, 1.22, 1.25, 0.03)
for i in range(7):
    box("DoorSlats", dark_wood, -0.54 + i * 0.18, 1.34, 2.45, 0.035, 1.30, 0.04)
box("DoorStep", stone, 0.0, 0.08, 2.75, 2.15, 0.20, 0.72)

# Upper-floor windows & cantilevered wooden balcony.
for x in (-1.95, 1.95):
    box("WinFrame2", dark_wood, x, 4.35, 2.02, 1.95, 1.38, 0.14)
    box("WinGlass2", window if x > 0 else dark_glass, x, 4.35, 2.03, 1.76, 1.18, 0.04)
    box("WinMull2", dark_wood, x, 4.35, 2.06, 0.06, 1.22, 0.06)

box("BalconyDeck", dark_wood, 0.0, 3.38, 2.55, 5.4, 0.16, 1.12)
box("BalconyRailTop", dark_wood, 0.0, 4.38, 3.06, 5.4, 0.08, 0.09)
for i in range(21):
    box("Baluster", dark_wood, -2.6 + i * 0.26, 3.88, 3.06, 0.05, 0.96, 0.05)
for sx in (-2.6, 2.6):
    box("BalSide", dark_wood, sx, 4.38, 2.55, 0.08, 0.08, 1.06)

# Side windows + gutter downpipe + AC outdoor unit.
for sx in (-1, 1):
    box("Downpipe", steel, sx * 4.18, 3.1, 2.25, 0.08, 5.9, 0.08)
    box("SideWin1", dark_wood, sx * 4.13, 1.85, -0.2, 0.12, 1.05, 1.45)
    box("SideGlass1", window if sx < 0 else dark_glass, sx * 4.15, 1.85, -0.2, 0.04, 0.88, 1.28)
box("ACUnit", steel, 3.35, 0.56, 2.62, 0.86, 0.58, 0.36)
box("ACGrille", dark_wood, 3.22, 0.56, 2.81, 0.44, 0.44, 0.02)

# Japanese rain-shutter boxes (tobukuro), eaves brackets, meter box & low yard fence.
for sx, wx in ((-1, -3.55), (1, 3.45)):
    box("Tobukuro1", dark_wood, wx, 1.72, 2.45, 0.36, 1.32, 0.12)
for bx in (-3.2, -1.8, 1.8, 3.2):
    box("EaveBracket", dark_wood, bx, 2.82, 2.55, 0.09, 0.28, 0.38)
box("MeterBox", steel, -3.88, 1.42, 2.42, 0.28, 0.38, 0.16)
for fx in (-3.8, -2.5, -1.3, 1.3, 2.5, 3.8):
    box("FencePost", dark_wood, fx, 0.52, 3.38, 0.09, 1.04, 0.09)
for side_x in (-2.55, 2.55):
    box("FenceRailTop", wood, side_x, 0.92, 3.38, 2.62, 0.07, 0.06)
    box("FenceRailMid", wood, side_x, 0.52, 3.38, 2.62, 0.07, 0.06)
box("PorchLamp", window, 0.72, 2.18, 2.49, 0.14, 0.22, 0.12)

for (name, m), (vs, fs) in groups.items():
    data = bpy.data.meshes.new(name)
    data.from_pydata(vs, [], fs)
    data.update()
    assert not data.validate(), name
    data.materials.append(m)
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)

bpy.ops.wm.save_as_mainfile(filepath=str(out / "House.blend"))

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
    filepath=str(out / "House.glb"),
    export_format="GLB",
    export_yup=True,
    export_texcoords=False,
    export_animations=False,
)

raw = (out / "House.glb").read_bytes()
doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
print("House.glb:", len(doc["meshes"]), "meshes,", len(doc["materials"]), "materials,", tris, "triangles,", len(raw), "bytes")
