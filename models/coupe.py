"""Early-2000s JDM touge coupe. Run with .venv/Scripts/python models/coupe.py.
World units are metres; glTF local +Z is the front bumper (matches src/traffic.ts).
Materials are kept distinct so traffic.ts can tint paint and toggle headlamps.
"""
from math import cos, sin, pi
import json, struct
from pathlib import Path
import bpy

out = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def mat(name, rgb, rough=0.5, metal=0.0, glow=0.0):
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


paint = mat("Coupe Paint", (140, 155, 173), 0.28, 0.42)
glass = mat("Coupe Glass", (20, 32, 46), 0.12, 0.15)
trim = mat("Coupe Trim", (20, 21, 24), 0.78, 0.04)
alloy = mat("Coupe Alloy", (192, 198, 206), 0.26, 0.78)
plate = mat("Coupe Plate", (236, 238, 224), 0.48, 0.0)
head = mat("Coupe Head", (255, 247, 217), 0.18, 0.05, 1.0)
tail = mat("Coupe Tail", (245, 42, 24), 0.22, 0.05, 1.2)
amber = mat("Coupe Amber", (255, 156, 36), 0.24, 0.05, 0.85)

groups = {}


def part(name, m, vertices, faces):
    vs, fs = groups.setdefault((name, m), ([], []))
    base = len(vs)
    # Author in (X right, Y up, Z forward), convert to Blender (X, -Z, Y) for glTF Y-up export.
    vs.extend((x, -z, y) for x, y, z in vertices)
    fs.extend(tuple(base + idx for idx in f) for f in faces)


def box(name, m, x, y, z, w, h, d, pitch=0.0, roll=0.0):
    cp, sp = cos(pitch), sin(pitch)
    cr, sr = cos(roll), sin(roll)
    verts = []
    for i in range(8):
        dx = (0.5 if i & 1 else -0.5) * w
        dy = (0.5 if i & 2 else -0.5) * h
        dz = (0.5 if i & 4 else -0.5) * d
        rx = dx * cr - dy * sr
        ry = dx * sr + dy * cr
        rz = dz
        ry2 = ry * cp - rz * sp
        rz2 = ry * sp + rz * cp
        verts.append((x + rx, y + ry2, z + rz2))
    part(name, m, verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)])


def cyl(name, m, cx, cy, cz, r, length, segs=20, axis="x"):
    verts = []
    faces = []
    hl = length * 0.5
    for s in (-hl, hl):
        for i in range(segs):
            a = 2 * pi * i / segs
            u, v = r * cos(a), r * sin(a)
            if axis == "x":
                verts.append((cx + s, cy + u, cz + v))
            elif axis == "z":
                verts.append((cx + u, cy + v, cz + s))
            else:
                verts.append((cx + u, cy + s, cz + v))
    for i in range(segs):
        j = (i + 1) % segs
        faces.append((i, j, segs + j, segs + i))
    faces.append(tuple(reversed(range(segs))))
    faces.append(tuple(range(segs, 2 * segs)))
    part(name, m, verts, faces)


def loft(name, m, sections, closed=True):
    """Loft a list of cross-section rings, each a list of (x, y, z) points of equal length."""
    verts = []
    faces = []
    n = len(sections[0])
    for ring in sections:
        verts.extend(ring)
    for k in range(len(sections) - 1):
        a = k * n
        b = (k + 1) * n
        for i in range(n - 1):
            faces.append((a + i, b + i, b + i + 1, a + i + 1))
    if closed:
        faces.append(tuple(range(n)))
        last = (len(sections) - 1) * n
        faces.append(tuple(reversed(range(last, last + n))))
    part(name, m, verts, faces)


def body_ring(z, half_w, bot, shoulder, top, crown, shoulder_in, fender=0.0):
    hw = half_w + fender
    return [
        (-half_w * 0.86, bot, z),
        (-hw, bot + 0.14, z),
        (-hw, shoulder - 0.06, z),
        (-half_w + shoulder_in, shoulder, z),
        (-half_w + shoulder_in - 0.04, top, z),
        (0.0, crown, z),
        (half_w - shoulder_in + 0.04, top, z),
        (half_w - shoulder_in, shoulder, z),
        (hw, shoulder - 0.06, z),
        (hw, bot + 0.14, z),
        (half_w * 0.86, bot, z),
    ]


# Sculpted lower body shell from rear (-2.16) to front (+2.14).
body_sections = [
    body_ring(-2.16, 0.78, 0.30, 0.78, 0.86, 0.87, 0.08, 0.00),
    body_ring(-1.92, 0.85, 0.24, 0.83, 0.90, 0.92, 0.09, 0.03),
    body_ring(-1.38, 0.87, 0.22, 0.84, 0.90, 0.92, 0.09, 0.05),
    body_ring(-0.78, 0.86, 0.21, 0.81, 0.86, 0.88, 0.08, 0.01),
    body_ring(0.00, 0.85, 0.20, 0.79, 0.83, 0.85, 0.08, 0.00),
    body_ring(0.84, 0.86, 0.20, 0.77, 0.81, 0.83, 0.08, 0.02),
    body_ring(1.37, 0.87, 0.21, 0.74, 0.79, 0.82, 0.09, 0.05),
    body_ring(1.88, 0.83, 0.24, 0.69, 0.74, 0.76, 0.09, 0.02),
    body_ring(2.14, 0.73, 0.28, 0.62, 0.66, 0.68, 0.08, 0.00),
]
loft("Shell", paint, body_sections)

# Underbody floor pan to block light leaks underneath.
box("Underbody", trim, 0.0, 0.20, 0.0, 1.50, 0.06, 4.10)

# Tapered coupe greenhouse (glass volume).
def cab_ring(z, wb, wt, yb, yt, dome):
    return [
        (-wb, yb, z),
        (-wt, yt, z),
        (0.0, yt + dome, z),
        (wt, yt, z),
        (wb, yb, z),
    ]

glass_sections = [
    cab_ring(-1.60, 0.76, 0.72, 0.84, 0.91, 0.01),
    cab_ring(-1.02, 0.73, 0.62, 0.86, 1.29, 0.03),
    cab_ring(-0.56, 0.71, 0.60, 0.84, 1.35, 0.035),
    cab_ring(0.20, 0.70, 0.59, 0.81, 1.32, 0.03),
    cab_ring(0.95, 0.74, 0.69, 0.79, 0.83, 0.01),
]
loft("Greenhouse", glass, glass_sections)

# Roof cap and pillars in body paint.
roof_sections = [
    cab_ring(-1.04, 0.64, 0.61, 1.28, 1.305, 0.035),
    cab_ring(-0.55, 0.62, 0.59, 1.335, 1.365, 0.042),
    cab_ring(0.21, 0.61, 0.58, 1.305, 1.335, 0.038),
    cab_ring(0.32, 0.61, 0.58, 1.25, 1.275, 0.02),
]
loft("Roof", paint, roof_sections)

for side in (-1, 1):
    # A-pillar, B-pillar, C-pillar
    box("Pillar A", paint, side * 0.66, 1.07, 0.58, 0.055, 0.58, 0.065, pitch=-0.92, roll=side * 0.14)
    box("Pillar B", trim, side * 0.66, 1.07, -0.38, 0.045, 0.50, 0.07, roll=side * 0.17)
    box("Pillar C", paint, side * 0.66, 1.08, -1.26, 0.075, 0.55, 0.14, pitch=0.82, roll=side * 0.17)
    # Wing mirror stalk & aerodynamic housing
    box("Mirror arm", trim, side * 0.79, 0.87, 0.58, 0.10, 0.035, 0.06)
    box("Mirror cap", paint, side * 0.88, 0.90, 0.58, 0.16, 0.095, 0.13, roll=side * 0.06)
    # Door handle & side skirt
    box("Handle", trim, side * 0.865, 0.74, -0.44, 0.03, 0.035, 0.17)
    box("Side skirt", trim, side * 0.84, 0.21, 0.0, 0.08, 0.09, 2.02)

# Rear wing lip + twin stanchions (clean JDM street-spec spoiler).
box("Spoiler blade", paint, 0.0, 1.055, -2.01, 1.48, 0.04, 0.24, pitch=-0.10)
for side in (-1, 1):
    box("Spoiler end", paint, side * 0.74, 1.05, -2.01, 0.03, 0.09, 0.26)
    box("Spoiler leg", paint, side * 0.44, 0.96, -1.98, 0.07, 0.17, 0.12)

# Front fascia: recessed lower intake, upper grille, splitter, number plate.
box("Front splitter", trim, 0.0, 0.22, 2.13, 1.46, 0.055, 0.15)
box("Lower intake", trim, 0.0, 0.36, 2.15, 1.06, 0.15, 0.04)
box("Upper grille", trim, 0.0, 0.57, 2.155, 0.62, 0.09, 0.04)
box("Front plate", plate, 0.0, 0.44, 2.175, 0.33, 0.165, 0.02)
box("Plate green", trim, 0.0, 0.46, 2.187, 0.24, 0.03, 0.01)

# Rear fascia: diffuser, plate, twin exhaust tips.
box("Rear diffuser", trim, 0.0, 0.26, -2.165, 1.32, 0.12, 0.07)
box("Rear plate", plate, 0.0, 0.54, -2.172, 0.33, 0.165, 0.02)
for side in (-1, 1):
    cyl("Exhaust pipe", alloy, side * 0.46, 0.255, -2.21, 0.048, 0.16, 14, axis="z")
    cyl("Exhaust bore", trim, side * 0.46, 0.255, -2.285, 0.038, 0.02, 14, axis="z")

# Headlamps, corner indicators, and quad rear tail lamps.
for side in (-1, 1):
    box("Head bezel", trim, side * 0.52, 0.59, 2.14, 0.40, 0.135, 0.06, roll=side * 0.05)
    box("Head lens", head, side * 0.52, 0.59, 2.165, 0.36, 0.105, 0.03, roll=side * 0.05)
    box("Corner blink", amber, side * 0.725, 0.60, 2.145, 0.075, 0.10, 0.05)
    box("Tail bezel", trim, side * 0.51, 0.68, -2.162, 0.46, 0.175, 0.04)
    cyl("Tail outer", tail, side * 0.61, 0.68, -2.182, 0.068, 0.025, 16, axis="z")
    cyl("Tail inner", tail, side * 0.43, 0.68, -2.182, 0.056, 0.025, 16, axis="z")
    box("Tail blink", amber, side * 0.69, 0.68, -2.175, 0.05, 0.10, 0.025)

# Recessed dark wheel-well arches and 4 wheels with 5-spoke alloys & brake rotors.
for side in (-1, 1):
    for z in (-1.295, 1.255):
        cyl("Wheel well", trim, side * 0.74, 0.33, z, 0.36, 0.24, 16, axis="x")
        cyl("Tyre", trim, side * 0.805, 0.324, z, 0.324, 0.205, 22, axis="x")
        cyl("Rim lip", alloy, side * 0.89, 0.324, z, 0.228, 0.035, 20, axis="x")
        cyl("Brake drum", trim, side * 0.875, 0.324, z, 0.18, 0.03, 18, axis="x")
        cyl("Rotor", alloy, side * 0.885, 0.324, z, 0.14, 0.025, 16, axis="x")
        cyl("Hub", alloy, side * 0.915, 0.324, z, 0.055, 0.035, 12, axis="x")
        for i in range(5):
            a = 2 * pi * i / 5
            box("Spoke", alloy, side * 0.907, 0.324 + 0.105 * sin(a), z + 0.105 * cos(a), 0.024, 0.042, 0.20, pitch=-a)

import sys
sys.path.insert(0,str(out))
from dynamics_coupe import details
details(globals())
from coachwork import finish_body
finish_body(globals())
for (name, m), (vs, fs) in groups.items():
    data = bpy.data.meshes.new(name)
    data.from_pydata(vs, [], fs)
    data.update()
    assert not data.validate(), name
    data.materials.append(m)
    if name in ["Folded outer skin","Wing shut lip","Tyre housing","Stamped coupe roof","Rear window glass","Raked front glass","Door curved glazing","Roof drip channel","Painted window flange","Aero mirror cap","Crowned tread","Sidewall recessed bead","Forged annular rim lip","Stamped arch return"]:
        for f in data.polygons:f.use_smooth=True
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)

bpy.ops.wm.save_as_mainfile(filepath=str(out / "Coupe.blend"))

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
    filepath=str(out / "Coupe.glb"),
    export_format="GLB",
    export_yup=True,
    export_texcoords=False,
    export_animations=False,
)

raw = (out / "Coupe.glb").read_bytes()
doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
print("Coupe.glb:", len(doc["meshes"]), "meshes,", len(doc["materials"]), "materials,", tris, "triangles,", len(raw), "bytes")
