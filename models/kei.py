"""Realistic late-1990s / early-2000s Japanese kei tall-wagon (Wagon R / Move / Mira style).
Smooth sculpted body, flared arches, projector headlamps, fog lamps, recessed honeycomb grille,
aero mirrors, wipers, roof rails, 6-spoke alloys + brake rotors/calipers, vertical tail lamps,
baked vertex AO & smooth shading. Run in Blender 5.3.1 (MCP-safe reset_scene).
World units metres; glTF local +Z is the front bumper. Keeps exact material names for src/traffic.ts.
"""
from math import cos, sin, pi
import json, struct
from pathlib import Path
import bpy

out = Path(__file__).resolve().parent


def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for pool in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(pool):
            pool.remove(item)
    bpy.context.preferences.filepaths.save_version = 0


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def make_mat(name, rgb, rough=0.45, metal=0.0, glow=0.0):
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


reset_scene()
paint = make_mat("Coupe Paint", (206, 206, 198), 0.24, 0.36)
glass = make_mat("Coupe Glass", (14, 22, 32), 0.08, 0.18)
trim = make_mat("Coupe Trim", (20, 21, 24), 0.72, 0.06)
alloy = make_mat("Coupe Alloy", (188, 194, 202), 0.24, 0.80)
rotor = make_mat("Coupe Rotor", (118, 122, 128), 0.38, 0.72)
plate = make_mat("Kei Plate", (236, 192, 42), 0.46, 0.02)
head = make_mat("Coupe Head", (255, 242, 204), 0.14, 0.08, 1.0)
tail = make_mat("Coupe Tail", (242, 34, 20), 0.18, 0.05, 1.35)
amber = make_mat("Coupe Amber", (255, 148, 28), 0.20, 0.05, 0.90)

groups = {}


def ao_factor(x, y, z):
    # Ground-contact skirt shadow + wheel-arch recess darkening
    low = 0.62 + 0.38 * min(1.0, max(0.0, (y - 0.18) / 0.45))
    return low


def part(name, m, vertices, faces, smooth=False, tone=1.0):
    vs, fs, cols = groups.setdefault((name, m), ([], [], []))
    if smooth:
        groups.setdefault((name, m), None)
    base = len(vs)
    for x, y, z in vertices:
        vs.append((x, -z, y))
        c = max(0.32, min(1.0, tone * ao_factor(x, y, z)))
        cols.append((c, c, c, 1.0))
    fs.extend(tuple(base + idx for idx in f) for f in faces)


smooth_names = {"Shell", "Greenhouse", "Roof", "Tyre", "Wheelcap", "HeadLens", "FogLens", "MirrorCap", "ArchFlare", "Exhaust"}


def box(name, m, x, y, z, w, h, d, pitch=0.0, roll=0.0, tone=1.0):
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
    part(name, m, verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)], smooth=name in smooth_names, tone=tone)


def cyl(name, m, cx, cy, cz, r, length, segs=22, axis="x", tone=1.0):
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
    part(name, m, verts, faces, smooth=name in smooth_names, tone=tone)


def loft(name, m, sections, closed=True, tone=1.0):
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
    part(name, m, verts, faces, smooth=name in smooth_names, tone=tone)


def body_ring(z, hw, yb, ym, yt, dome, crown_shift=0.0):
    return [
        (-hw * 0.86, yb, z),
        (-hw, yb + 0.11, z),
        (-hw - 0.014, yb + 0.31, z),
        (-hw, ym, z),
        (-hw + 0.045, yt, z),
        (0.0, yt + dome + crown_shift, z),
        (hw - 0.045, yt, z),
        (hw, ym, z),
        (hw + 0.014, yb + 0.31, z),
        (hw, yb + 0.11, z),
        (hw * 0.86, yb, z),
    ]


# Sculpted rounded kei tall-wagon body shell (-1.70 .. +1.70)
loft("Shell", paint, [
    body_ring(-1.70, 0.68, 0.25, 0.78, 0.88, 0.012),
    body_ring(-1.54, 0.73, 0.22, 0.82, 0.90, 0.018),
    body_ring(-1.18, 0.75, 0.20, 0.83, 0.91, 0.020),
    body_ring(0.00, 0.745, 0.20, 0.83, 0.91, 0.020),
    body_ring(1.06, 0.748, 0.20, 0.82, 0.89, 0.024),
    body_ring(1.36, 0.735, 0.21, 0.76, 0.83, 0.026, 0.008),
    body_ring(1.58, 0.705, 0.22, 0.69, 0.75, 0.022, 0.006),
    body_ring(1.70, 0.640, 0.25, 0.63, 0.68, 0.016),
])

box("Underbody", trim, 0.0, 0.20, 0.0, 1.34, 0.06, 3.24, tone=0.55)


def cab(z, wb, wt, yb, yt, dome):
    return [(-wb, yb, z), (-wt, yt, z), (-wt * 0.45, yt + dome * 0.82, z), (0.0, yt + dome, z), (wt * 0.45, yt + dome * 0.82, z), (wt, yt, z), (wb, yb, z)]


# Curved upright tall-wagon greenhouse + roof cap with rain drip rails
loft("Greenhouse", glass, [
    cab(-1.63, 0.68, 0.60, 0.87, 1.59, 0.025),
    cab(-1.22, 0.70, 0.62, 0.88, 1.64, 0.036),
    cab(0.32, 0.70, 0.62, 0.87, 1.63, 0.036),
    cab(0.84, 0.69, 0.60, 0.86, 1.57, 0.028),
    cab(1.10, 0.70, 0.65, 0.84, 0.87, 0.014),
])

loft("Roof", paint, [
    cab(-1.58, 0.63, 0.59, 1.59, 1.635, 0.032),
    cab(-1.12, 0.645, 0.605, 1.63, 1.675, 0.042),
    cab(0.32, 0.645, 0.605, 1.62, 1.665, 0.042),
    cab(0.84, 0.63, 0.59, 1.56, 1.605, 0.030),
])

for side in (-1, 1):
    # Roof rails & rain trim
    box("RoofRail", trim, side * 0.56, 1.665, -0.36, 0.036, 0.035, 1.72, tone=0.72)
    box("PillarA", paint, side * 0.645, 1.24, 0.96, 0.056, 0.75, 0.075, pitch=-0.34, roll=side * 0.11)
    box("PillarB", trim, side * 0.655, 1.25, -0.02, 0.046, 0.72, 0.080, roll=side * 0.10)
    box("PillarC", paint, side * 0.645, 1.25, -0.96, 0.062, 0.72, 0.095, roll=side * 0.10)
    box("PillarD", paint, side * 0.635, 1.24, -1.60, 0.078, 0.72, 0.125, pitch=0.14, roll=side * 0.10)
    # Sculpted aerodynamic wing mirror + stalk
    box("MirrorArm", trim, side * 0.745, 0.94, 0.78, 0.095, 0.032, 0.058, tone=0.75)
    box("MirrorCap", paint, side * 0.835, 0.985, 0.76, 0.145, 0.108, 0.105, roll=side * 0.06)
    box("DoorHandleF", trim, side * 0.755, 0.77, 0.22, 0.026, 0.034, 0.13)
    box("DoorHandleR", trim, side * 0.755, 0.77, -0.62, 0.026, 0.034, 0.13)
    box("SideMolding", trim, side * 0.756, 0.44, -0.02, 0.024, 0.044, 1.88, tone=0.72)
    # Recessed dual-projector headlamps + chrome bezels + amber corner signals
    box("HeadHousing", trim, side * 0.48, 0.66, 1.675, 0.34, 0.185, 0.08, tone=0.55)
    cyl("HeadLens", head, side * 0.43, 0.66, 1.715, 0.064, 0.035, 18, axis="z")
    cyl("HeadLens", head, side * 0.55, 0.66, 1.712, 0.050, 0.035, 16, axis="z")
    box("FrontBlink", amber, side * 0.652, 0.66, 1.685, 0.072, 0.145, 0.055)
    # Lower bumper fog-lamp pocket + bright fog bezel
    box("FogRecess", trim, side * 0.48, 0.33, 1.71, 0.18, 0.11, 0.05, tone=0.45)
    cyl("FogLens", head, side * 0.48, 0.33, 1.735, 0.038, 0.02, 14, axis="z")
    # Tall multi-element vertical rear tail lamps
    box("TailHousing", trim, side * 0.635, 1.15, -1.685, 0.125, 0.46, 0.055, tone=0.55)
    box("TailLens", tail, side * 0.635, 1.07, -1.712, 0.092, 0.24, 0.025)
    box("TailBlink", amber, side * 0.635, 1.29, -1.712, 0.092, 0.12, 0.025)
    # Flared wheel arch eyebrows
    for z in (-1.18, 1.16):
        cyl("ArchFlare", paint, side * 0.725, 0.31, z, 0.335, 0.055, 18, axis="x")

# Front & rear sculpted bumpers, recessed grille slats, wipers & yellow kei plates
box("FrontBumper", paint, 0.0, 0.31, 1.675, 1.41, 0.22, 0.14)
box("LowerIntake", trim, 0.0, 0.27, 1.735, 0.78, 0.10, 0.03, tone=0.42)
box("UpperGrille", trim, 0.0, 0.64, 1.70, 0.56, 0.14, 0.05, tone=0.48)
box("GrilleBar", alloy, 0.0, 0.64, 1.725, 0.52, 0.026, 0.02)
box("FrontPlate", plate, 0.0, 0.41, 1.752, 0.33, 0.165, 0.022)
box("FrontWiperL", trim, -0.22, 0.90, 1.08, 0.42, 0.020, 0.024, roll=0.10)
box("FrontWiperR", trim, 0.26, 0.90, 1.08, 0.42, 0.020, 0.024, roll=0.10)
box("RearBumper", paint, 0.0, 0.32, -1.685, 1.40, 0.22, 0.12)
box("RearPlate", plate, 0.0, 0.60, -1.715, 0.33, 0.165, 0.022)
box("RearWiper", trim, 0.12, 1.04, -1.685, 0.38, 0.022, 0.025, roll=0.14)
box("HighStop", tail, 0.0, 1.59, -1.64, 0.28, 0.042, 0.03)
cyl("Exhaust", alloy, 0.42, 0.23, -1.74, 0.034, 0.16, 14, axis="z")

# 14-inch 6-spoke alloy wheels + recessed brake rotors
for side in (-1, 1):
    for z in (-1.18, 1.16):
        cyl("Well", trim, side * 0.62, 0.295, z, 0.308, 0.21, 16, axis="x", tone=0.45)
        cyl("Tyre", trim, side * 0.68, 0.280, z, 0.280, 0.172, 24, axis="x", tone=0.65)
        cyl("Wheelcap", alloy, side * 0.76, 0.280, z, 0.195, 0.036, 20, axis="x")
        cyl("Rotor", rotor, side * 0.742, 0.280, z, 0.142, 0.024, 16, axis="x")
        cyl("Hub", alloy, side * 0.782, 0.280, z, 0.052, 0.024, 14, axis="x")
        for i in range(6):
            a = 2 * pi * i / 6
            box("Spoke", alloy, side * 0.774, 0.280 + 0.095 * sin(a), z + 0.095 * cos(a), 0.022, 0.036, 0.165, pitch=-a)

for (name, m), (vs, fs, cols) in groups.items():
    data = bpy.data.meshes.new(name)
    data.from_pydata(vs, [], fs)
    data.update()
    assert not data.validate(), name
    data.materials.append(m)
    if name in smooth_names:
        for poly in data.polygons:
            poly.use_smooth = True
    attr = data.color_attributes.new(name="Tint", type="BYTE_COLOR", domain="POINT")
    for vc, col in zip(attr.data, cols):
        vc.color = col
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
    export_vertex_color="ACTIVE",
    export_animations=False,
)

raw = (out / "Kei.glb").read_bytes()
doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
print("Kei.glb:", len(doc["meshes"]), "meshes,", len(doc["materials"]), "materials,", tris, "triangles,", len(raw), "bytes")
