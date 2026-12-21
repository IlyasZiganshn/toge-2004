"""Late-1990s / 2000s Japanese kei tall-wagon. Run with .venv/Scripts/python models/kei.py.
World units are metres; glTF local +Z is the front bumper (matches src/traffic.ts).
Yellow kei license plates, compact 1.48 m x 3.39 m footprint, distinct runtime materials.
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


paint = mat("Coupe Paint", (212, 210, 198), 0.30, 0.25)
glass = mat("Coupe Glass", (20, 32, 46), 0.14, 0.12)
trim = mat("Coupe Trim", (24, 25, 28), 0.80, 0.04)
alloy = mat("Coupe Alloy", (184, 189, 196), 0.32, 0.65)
plate = mat("Kei Plate", (236, 196, 44), 0.50, 0.0)
head = mat("Coupe Head", (255, 245, 210), 0.20, 0.05, 1.0)
tail = mat("Coupe Tail", (242, 38, 22), 0.22, 0.05, 1.2)
amber = mat("Coupe Amber", (255, 152, 32), 0.24, 0.05, 0.85)

groups = {}


def part(name, m, vertices, faces):
    vs, fs = groups.setdefault((name, m), ([], []))
    base = len(vs)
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
        ry2 = ry * cp - dz * sp
        rz2 = ry * sp + dz * cp
        verts.append((x + rx, y + ry2, z + rz2))
    part(name, m, verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)])


def cyl(name, m, cx, cy, cz, r, length, segs=18, axis="x"):
    verts, faces = [], []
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
    """Outward-facing loft matching right-handed (X right, Y up, Z forward) authoring."""
    verts, faces = [], []
    n = len(sections[0])
    for ring in sections:
        verts.extend(ring)
    for k in range(len(sections) - 1):
        a, b = k * n, (k + 1) * n
        for i in range(n - 1):
            faces.append((a + i, b + i, b + i + 1, a + i + 1))
    if closed:
        faces.append(tuple(range(n)))
        last = (len(sections) - 1) * n
        faces.append(tuple(reversed(range(last, last + n))))
    part(name, m, verts, faces)


def body_ring(z, hw, yb, ym, yt, dome):
    return [
        (-hw * 0.88, yb, z),
        (-hw, yb + 0.14, z),
        (-hw, ym, z),
        (-hw + 0.05, yt, z),
        (0.0, yt + dome, z),
        (hw - 0.05, yt, z),
        (hw, ym, z),
        (hw, yb + 0.14, z),
        (hw * 0.88, yb, z),
    ]


# Boxy tall kei-wagon lower shell (-1.69 .. +1.69).
loft("Shell", paint, [
    body_ring(-1.69, 0.70, 0.25, 0.78, 0.88, 0.01),
    body_ring(-1.35, 0.74, 0.22, 0.82, 0.90, 0.015),
    body_ring(0.00, 0.74, 0.21, 0.82, 0.90, 0.015),
    body_ring(0.95, 0.74, 0.21, 0.81, 0.88, 0.02),
    body_ring(1.48, 0.72, 0.23, 0.75, 0.82, 0.02),
    body_ring(1.69, 0.66, 0.26, 0.68, 0.74, 0.015),
])

box("Underbody", trim, 0.0, 0.21, 0.0, 1.32, 0.06, 3.22)

# Tall upright cabin greenhouse.
def cab(z, wb, wt, yb, yt, dome):
    return [(-wb, yb, z), (-wt, yt, z), (0.0, yt + dome, z), (wt, yt, z), (wb, yb, z)]

loft("Greenhouse", glass, [
    cab(-1.62, 0.68, 0.61, 0.87, 1.59, 0.02),
    cab(-1.10, 0.70, 0.62, 0.87, 1.63, 0.028),
    cab(0.32, 0.70, 0.62, 0.87, 1.62, 0.028),
    cab(0.82, 0.69, 0.61, 0.86, 1.56, 0.02),
    cab(1.08, 0.70, 0.66, 0.84, 0.87, 0.01),
])

loft("Roof", paint, [
    cab(-1.58, 0.63, 0.59, 1.59, 1.63, 0.03),
    cab(-1.10, 0.64, 0.60, 1.62, 1.66, 0.035),
    cab(0.32, 0.64, 0.60, 1.61, 1.65, 0.035),
    cab(0.82, 0.63, 0.59, 1.55, 1.59, 0.025),
])

for side in (-1, 1):
    box("Pillar A", paint, side * 0.64, 1.23, 0.94, 0.055, 0.74, 0.075, pitch=-0.34, roll=side * 0.11)
    box("Pillar B", trim, side * 0.65, 1.24, -0.02, 0.045, 0.72, 0.075, roll=side * 0.10)
    box("Pillar C", paint, side * 0.64, 1.24, -0.96, 0.06, 0.72, 0.09, roll=side * 0.10)
    box("Pillar D", paint, side * 0.63, 1.24, -1.59, 0.075, 0.72, 0.12, pitch=0.14, roll=side * 0.10)
    box("Mirror arm", trim, side * 0.74, 0.94, 0.76, 0.09, 0.035, 0.055)
    box("Mirror cap", paint, side * 0.82, 0.98, 0.75, 0.13, 0.11, 0.10)
    box("Door handle", trim, side * 0.75, 0.77, -0.25, 0.028, 0.035, 0.14)
    box("Side molding", trim, side * 0.745, 0.45, 0.0, 0.022, 0.045, 1.85)
    # Front square headlights + vertical rear lamps
    box("Head bezel", trim, side * 0.48, 0.66, 1.685, 0.30, 0.17, 0.05)
    box("Head lens", head, side * 0.48, 0.66, 1.71, 0.25, 0.135, 0.025)
    box("Front blink", amber, side * 0.645, 0.66, 1.69, 0.07, 0.13, 0.04)
    box("Tail bezel", trim, side * 0.635, 1.15, -1.685, 0.115, 0.42, 0.04)
    box("Tail lens", tail, side * 0.635, 1.07, -1.705, 0.088, 0.22, 0.025)
    box("Tail blink", amber, side * 0.635, 1.28, -1.705, 0.088, 0.11, 0.025)

# Bumpers, grille, yellow kei plates, exhaust.
box("Front bumper", trim, 0.0, 0.31, 1.68, 1.38, 0.19, 0.11)
box("Grille", trim, 0.0, 0.64, 1.695, 0.56, 0.13, 0.04)
box("Front plate", plate, 0.0, 0.40, 1.745, 0.33, 0.165, 0.02)
box("Rear bumper", trim, 0.0, 0.32, -1.685, 1.38, 0.20, 0.10)
box("Rear plate", plate, 0.0, 0.60, -1.71, 0.33, 0.165, 0.02)
box("Rear wiper", trim, 0.12, 1.03, -1.68, 0.36, 0.022, 0.025, roll=0.14)
cyl("Exhaust", alloy, 0.42, 0.23, -1.72, 0.032, 0.14, 12, axis="z")

# Compact 13-inch kei wheels.
for side in (-1, 1):
    for z in (-1.18, 1.16):
        cyl("Well", trim, side * 0.62, 0.29, z, 0.30, 0.20, 14, axis="x")
        cyl("Tyre", trim, side * 0.68, 0.275, z, 0.275, 0.165, 20, axis="x")
        cyl("Wheelcap", alloy, side * 0.76, 0.275, z, 0.185, 0.03, 18, axis="x")
        cyl("Hub", trim, side * 0.778, 0.275, z, 0.05, 0.02, 12, axis="x")

for (name, m), (vs, fs) in groups.items():
    data = bpy.data.meshes.new(name)
    data.from_pydata(vs, [], fs)
    data.update()
    assert not data.validate(), name
    data.materials.append(m)
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)

bpy.ops.wm.save_as_mainfile(filepath=str(out / "Kei.blend"))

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
    filepath=str(out / "Kei.glb"),
    export_format="GLB",
    export_yup=True,
    export_texcoords=False,
    export_animations=False,
)

raw = (out / "Kei.glb").read_bytes()
doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
print("Kei.glb:", len(doc["meshes"]), "meshes,", len(doc["materials"]), "materials,", tris, "triangles,", len(raw), "bytes")
