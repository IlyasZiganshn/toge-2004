"""Authentic 2004 rural Gunma two-story residence (kawara tile rolls, weathered cedar & plaster,
UVs for PBR scans, baked vertex AO, AC unit with fan grille, LP gas tanks, gutters & balcony).
Run inside Blender 5.3.1 (MCP-safe reset_scene). World units metres; glTF +Z faces the road.
"""
from math import cos, sin, pi, sqrt
import json, struct
from pathlib import Path
from random import Random
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parent
tau = 2 * pi
rnd = Random(2004)


def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for pool in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(pool):
            pool.remove(item)
    bpy.context.preferences.filepaths.save_version = 0


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def make_mat(name, rgb, rough=0.78, metal=0.0, glow=0.0):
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
plaster = make_mat("House Plaster", (158, 152, 138), 0.92)
wood = make_mat("House Cedar", (86, 58, 39), 0.84)
dark_wood = make_mat("House Beam", (44, 32, 24), 0.82)
tile = make_mat("House Kawara", (44, 49, 58), 0.44, 0.14)
stone = make_mat("House Stone", (92, 92, 88), 0.92)
steel = make_mat("House Steel", (142, 148, 154), 0.42, 0.54)
window = make_mat("House Window", (255, 198, 118), 0.22, 0.0, 0.92)
dark_glass = make_mat("House Glass", (28, 38, 46), 0.14, 0.18)
curtain = make_mat("House Curtain", (118, 112, 102), 0.90)
lp_tank = make_mat("House Propane", (166, 170, 174), 0.46, 0.25)

groups = {}


def part(name, m, vertices, faces, tone=1.0, ao_fn=None):
    vs, fs, cols, uvs = groups.setdefault((name, m), ([], [], [], []))
    base = len(vs)
    for x, y, z in vertices:
        vs.append((x, -z, y))
        c = tone if ao_fn is None else tone * ao_fn(x, y, z)
        c = max(0.28, min(1.12, c))
        cols.append((c, c, c, 1.0))
        # Continuous metre-scale box projection UV so PBR concrete/wood maps never stretch.
        uvs.append(((x + z) * 0.45, y * 0.45))
    fs.extend(tuple(base + idx for idx in f) for f in faces)


def wall_ao(x, y, z):
    # Subtle damp plinth darkening at base + eave overhang shadow beneath y=2.95 and y=5.55.
    base_d = 0.72 + 0.28 * min(1.0, max(0.0, (y - 0.1) / 1.1))
    eave1 = 1.0 - 0.24 * max(0.0, 1.0 - abs(y - 2.86) / 0.42)
    eave2 = 1.0 - 0.28 * max(0.0, 1.0 - abs(y - 5.56) / 0.52)
    corner = 0.92 + 0.08 * min(1.0, max(0.0, 4.1 - abs(x)) / 0.8)
    return base_d * eave1 * eave2 * corner


def box(name, m, x, y, z, w, h, d, pitch=0.0, tone=1.0, use_ao=True):
    cp, sp = cos(pitch), sin(pitch)
    verts = []
    for i in range(8):
        dx = (0.5 if i & 1 else -0.5) * w
        dy = (0.5 if i & 2 else -0.5) * h
        dz = (0.5 if i & 4 else -0.5) * d
        ry = dy * cp - dz * sp
        rz = dy * sp + dz * cp
        verts.append((x + dx, y + ry, z + rz))
    part(
        name,
        m,
        verts,
        [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)],
        tone=tone,
        ao_fn=wall_ao if use_ao else None,
    )


def tube(name, m, points, radius, n=8, tone=1.0, caps=True):
    path = [Vector(p) for p in points]
    verts, faces = [], []
    u = None
    for j, p in enumerate(path):
        t = (path[min(j + 1, len(path) - 1)] - path[max(0, j - 1)]).normalized()
        if u is None:
            u = Vector((1, 0, 0) if abs(t.x) < 0.85 else (0, 0, 1))
        u = (u - t * t.dot(u)).normalized()
        v = t.cross(u)
        r = radius[j] if isinstance(radius, (list, tuple)) else radius
        for i in range(n):
            a = i * tau / n
            verts.append(tuple(p + r * (cos(a) * u + sin(a) * v)))
            if j:
                k = j * n + i
                l = j * n + (i + 1) % n
                faces.append((k - n, l - n, l, k))
    if caps:
        faces.append(tuple(reversed(range(n))))
        faces.append(tuple(range(len(verts) - n, len(verts))))
    part(name, m, verts, faces, tone=tone)


# 1. Stepped concrete foundation plinth with expansion joints & ventilation grilles
box("Plinth", stone, 0.0, -0.82, 0.0, 8.64, 2.08, 5.14, tone=0.88)
box("PlinthCap", stone, 0.0, 0.24, 0.0, 8.70, 0.08, 5.20, tone=0.78, use_ao=False)
for vx in (-3.2, -1.6, 1.6, 3.2):
    box("SubVent", dark_wood, vx, 0.08, 2.58, 0.42, 0.16, 0.04, tone=0.55, use_ao=False)

# 2. Ground & second floor shells with weathered cedar lower board siding
box("FirstFloor", plaster, 0.0, 1.62, 0.0, 8.2, 2.72, 4.7, tone=0.96)
box("SecondFloor", plaster, 0.0, 4.32, -0.15, 7.6, 2.66, 4.3, tone=0.98)

for side in (-1, 1):
    for j in range(7):
        box("LowerSiding", wood, 0.0, 0.36 + j * 0.185, side * 2.38, 8.28, 0.165, 0.075, tone=rnd.uniform(0.76, 1.04))
    for j in range(7):
        box("SideSiding", wood, side * 4.13, 0.36 + j * 0.185, 0.0, 0.075, 0.165, 4.76, tone=rnd.uniform(0.74, 1.02))

# Corner timber posts, belt beam & diagonal knee braces
for sx in (-1, 1):
    for sz in (-1, 1):
        box("Post1", dark_wood, sx * 4.10, 1.62, sz * 2.35, 0.19, 2.76, 0.19, tone=0.86)
        box("Post2", dark_wood, sx * 3.80, 4.32, sz * 2.15 - 0.15, 0.17, 2.70, 0.17, tone=0.86)
box("Belt", dark_wood, 0.0, 2.98, 0.0, 8.48, 0.22, 4.98, tone=0.80)

# 3. Front lower eave (hisashi) with scalloped kawara tile rolls, rafters & metal gutter
box("HisashiDeck", dark_wood, 0.0, 2.94, 2.84, 8.9, 0.09, 1.12, pitch=0.23, tone=0.72)
for i in range(26):
    tx = -4.25 + i * 0.34
    tube("HisashiRoll", tile, [(tx, 3.12, 2.32), (tx, 2.88, 3.38)], 0.055, n=6, tone=rnd.uniform(0.80, 1.06))
for j in range(18):
    box("HisashiRafter", dark_wood, -4.1 + j * 0.48, 2.85, 2.82, 0.08, 0.11, 1.06, pitch=0.23, tone=0.68)
tube("LowerGutter", steel, [(-4.48, 2.82, 3.40), (4.48, 2.82, 3.40)], 0.050, n=8, tone=0.66)

# 4. Main gabled kawara ceramic roof with overlapping tile courses, rolls, rafters & ridge coping
for side in (-1, 1):
    p = side * 0.40
    run = 3.22
    fall = run * 0.42
    cz = -0.15 + side * (run * 0.5)
    cy = 6.96 - fall * 0.5
    box("RoofDeck", dark_wood, 0.0, cy - 0.10, cz, 8.96, 0.16, 3.56, pitch=p, tone=0.68)
    for j in range(7):
        zoff = (j + 0.5) * run / 7
        box("RoofCourse", tile, 0.0, 6.99 - zoff * 0.42, -0.15 + side * zoff, 9.02, 0.075, 0.54, pitch=p + side * 0.05, tone=rnd.uniform(0.82, 1.06))
    for i in range(27):
        rx = -4.29 + i * 0.33
        tube("RoofRoll", tile, [(rx, 7.03, -0.15), (rx, 7.03 - fall, -0.15 + side * run)], 0.064, n=6, tone=rnd.uniform(0.76, 1.08))
    for j in range(18):
        box("Rafter", dark_wood, -4.15 + j * 0.49, cy - 0.21, cz, 0.09, 0.12, 3.48, pitch=p, tone=0.65)
    for sx in (-1, 1):
        box("Barge", dark_wood, sx * 4.50, cy - 0.10, cz, 0.09, 0.22, 3.60, pitch=p, tone=0.72)
    tube("UpperGutter", steel, [(-4.52, 5.58, -0.15 + side * run), (4.52, 5.58, -0.15 + side * run)], 0.055, n=8, tone=0.62)

box("RidgeBed", tile, 0.0, 7.08, -0.15, 9.08, 0.16, 0.32, tone=0.86, use_ao=False)
tube("RidgeCoping", tile, [(-4.58, 7.20, -0.15), (4.58, 7.20, -0.15)], 0.12, n=10, tone=0.94)
for sx in (-1, 1):
    box("GableTriangle", plaster, sx * 3.80, 6.18, -0.15, 0.12, 1.28, 3.92, tone=0.84)

# 5. Deep recessed ground & upper windows with interior curtain/backing & storm shutter boxes (tobukuro)
for x in (-2.48, 2.42):
    wmat = window if x < 0 else dark_glass
    box("WinRecess1", dark_wood, x, 1.76, 2.34, 1.98, 1.44, 0.18, tone=0.58, use_ao=False)
    box("WinCurtain1", curtain, x, 1.76, 2.37, 1.72, 1.18, 0.03, tone=0.82, use_ao=False)
    box("WinGlass1", wmat, x, 1.76, 2.39, 1.70, 1.16, 0.03, use_ao=False)
    box("WinSill1", stone, x, 1.04, 2.46, 2.06, 0.09, 0.24, tone=0.86, use_ao=False)
    box("WinBarV1", dark_wood, x, 1.76, 2.42, 0.06, 1.22, 0.06, tone=0.72, use_ao=False)
    box("WinBarH1", dark_wood, x, 1.82, 2.42, 1.74, 0.045, 0.06, tone=0.72, use_ao=False)
for wx in (-3.62, 3.56):
    box("Tobukuro1", dark_wood, wx, 1.76, 2.46, 0.36, 1.38, 0.14, tone=0.78, use_ao=False)
    for k in range(8):
        box("TobuRib", dark_wood, wx, 1.18 + k * 0.16, 2.535, 0.32, 0.03, 0.02, tone=0.60, use_ao=False)

# Sliding genkan entrance door with lattice slats & stone threshold step
box("DoorFrame", dark_wood, 0.0, 1.30, 2.35, 1.76, 2.22, 0.20, tone=0.62, use_ao=False)
box("DoorPanel", wood, 0.0, 1.26, 2.39, 1.56, 2.04, 0.06, tone=0.88, use_ao=False)
box("DoorGlass", window, 0.0, 1.38, 2.43, 1.24, 1.28, 0.03, use_ao=False)
for i in range(7):
    box("DoorSlats", dark_wood, -0.54 + i * 0.18, 1.38, 2.455, 0.035, 1.32, 0.04, tone=0.68, use_ao=False)
box("DoorStep", stone, 0.0, 0.14, 2.78, 2.26, 0.26, 0.80, tone=0.84, use_ao=False)
box("DoorStepTop", stone, 0.0, 0.29, 2.78, 2.30, 0.06, 0.84, tone=0.92, use_ao=False)

# Upper-floor windows & cantilevered wooden balcony
for x in (-1.95, 1.95):
    box("WinRecess2", dark_wood, x, 4.38, 1.99, 2.02, 1.44, 0.18, tone=0.60, use_ao=False)
    box("WinGlass2", window if x > 0 else dark_glass, x, 4.38, 2.03, 1.78, 1.20, 0.035, use_ao=False)
    box("WinSill2", stone, x, 3.66, 2.10, 2.08, 0.08, 0.22, tone=0.88, use_ao=False)
    box("WinMull2", dark_wood, x, 4.38, 2.06, 0.06, 1.26, 0.06, tone=0.72, use_ao=False)

box("BalconyDeck", dark_wood, 0.0, 3.38, 2.58, 5.46, 0.16, 1.16, tone=0.76, use_ao=False)
box("BalconyRailTop", dark_wood, 0.0, 4.38, 3.11, 5.46, 0.08, 0.09, tone=0.82, use_ao=False)
for i in range(21):
    box("Baluster", dark_wood, -2.6 + i * 0.26, 3.88, 3.11, 0.045, 0.96, 0.045, tone=0.74, use_ao=False)
for sx in (-2.68, 2.68):
    box("BalSide", dark_wood, sx, 4.38, 2.58, 0.08, 0.08, 1.10, tone=0.82, use_ao=False)
for bx in (-2.2, -0.8, 0.8, 2.2):
    box("BalBracket", dark_wood, bx, 3.14, 2.56, 0.10, 0.34, 0.72, tone=0.62, use_ao=False)

# 6. Downpipes, side windows, AC outdoor compressor with fan guard, copper pipe & LP gas cylinders
for sx in (-1, 1):
    tube("Downpipe", steel, [(sx * 4.18, 5.56, 2.86), (sx * 4.18, 5.20, 2.26), (sx * 4.18, 0.22, 2.26)], 0.044, n=8, tone=0.68)
    for cy in (1.4, 3.0, 4.6):
        tube("Clamp", dark_wood, [(sx * 4.18, cy, 2.26), (sx * 4.18, cy + 0.05, 2.26)], 0.056, n=8, tone=0.55)
    box("SideWin1", dark_wood, sx * 4.12, 1.86, -0.2, 0.14, 1.10, 1.48, tone=0.66)
    box("SideGlass1", window if sx < 0 else dark_glass, sx * 4.16, 1.86, -0.2, 0.035, 0.90, 1.30, use_ao=False)

# Detailed outdoor AC compressor unit + fan grille + insulated pipe
box("ACFootL", stone, 3.06, 0.28, 2.64, 0.12, 0.14, 0.38, tone=0.72, use_ao=False)
box("ACFootR", stone, 3.64, 0.28, 2.64, 0.12, 0.14, 0.38, tone=0.72, use_ao=False)
box("ACUnit", steel, 3.35, 0.62, 2.64, 0.88, 0.56, 0.34, tone=0.86, use_ao=False)
tube("ACFan", dark_wood, [(3.20, 0.62, 2.80), (3.20, 0.62, 2.825)], 0.21, n=16, tone=0.42)
for j in range(-4, 5):
    gw = 2 * sqrt(max(0.0, 0.215 ** 2 - (j * 0.045) ** 2))
    box("ACGrille", steel, 3.20, 0.62 + j * 0.045, 2.832, gw, 0.012, 0.012, tone=0.78, use_ao=False)
tube("ACPipe", stone, [(3.79, 0.52, 2.58), (3.89, 0.52, 2.58), (3.89, 1.42, 2.40)], 0.026, n=6, tone=0.82)

# Twin rural Gunma LP-gas propane bottles on concrete side pad!
for tx in (-3.28, -2.92):
    tube("PropaneBody", lp_tank, [(tx, 0.24, 2.62), (tx, 1.12, 2.62)], 0.145, n=14, tone=0.92)
    tube("PropaneDome", lp_tank, [(tx, 1.12, 2.62), (tx, 1.24, 2.62), (tx, 1.32, 2.62)], [0.145, 0.11, 0.045], n=14, tone=0.96)
    tube("PropaneValve", steel, [(tx, 1.32, 2.62), (tx, 1.41, 2.62)], 0.028, n=8, tone=0.65)
tube("PropaneManifold", steel, [(-3.28, 1.40, 2.58), (-2.92, 1.40, 2.58)], 0.015, n=6, tone=0.60)

# Meter box, porch lantern bracket & low cedar front fence
box("MeterBox", steel, -3.90, 1.48, 2.42, 0.28, 0.40, 0.16, tone=0.80, use_ao=False)
box("PorchBracket", dark_wood, 0.96, 2.22, 2.44, 0.08, 0.08, 0.14, tone=0.65, use_ao=False)
box("PorchLamp", window, 0.96, 2.16, 2.52, 0.15, 0.24, 0.12, use_ao=False)
for fx in (-3.85, -2.55, -1.35, 1.35, 2.55, 3.85):
    box("FencePost", dark_wood, fx, 0.56, 3.44, 0.09, 1.08, 0.09, tone=0.76, use_ao=False)
for sx in (-2.60, 2.60):
    box("FenceRailTop", wood, sx, 0.96, 3.44, 2.66, 0.075, 0.06, tone=0.88, use_ao=False)
    box("FenceRailMid", wood, sx, 0.56, 3.44, 2.66, 0.075, 0.06, tone=0.82, use_ao=False)

for (name, m), (vs, fs, cols, uvs) in groups.items():
    data = bpy.data.meshes.new(name)
    data.from_pydata(vs, [], fs)
    data.update()
    assert not data.validate(), name
    data.materials.append(m)
    attr = data.color_attributes.new(name="Tint", type="BYTE_COLOR", domain="POINT")
    for vc, col in zip(attr.data, cols):
        vc.color = col
    uv_layer = data.uv_layers.new(name="UVMap")
    for poly in data.polygons:
        for li in poly.loop_indices:
            uv_layer.data[li].uv = uvs[data.loops[li].vertex_index]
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
    export_texcoords=True,
    export_vertex_color="ACTIVE",
    export_animations=False,
)

raw = (out / "House.glb").read_bytes()
doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
print("House.glb:", len(doc["meshes"]), "meshes,", len(doc["materials"]), "materials,", tris, "triangles,", len(raw), "bytes")
