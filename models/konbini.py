"""Authentic 2004 Japanese roadside convenience store (recessed storefront, underside fluorescent
bays, ribbed AC condensers with fan grilles, exhaust ductwork, hooded bins, bike rail, wheel stops,
UVs for PBR scans & baked vertex AO). Run inside Blender 5.3.1 (MCP-safe reset_scene).
Runtime sign plane at (0, 3.06, 2.608), 8.2 x 0.72. Interior plane at (0, 1.32, 2.305), 8.62 x 2.24.
"""
from math import cos, sin, pi, sqrt
import json, struct
from pathlib import Path
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parent
tau = 2 * pi


def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for pool in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(pool):
            pool.remove(item)
    bpy.context.preferences.filepaths.save_version = 0


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def make_mat(name, rgb, rough=0.68, metal=0.0, glow=0.0):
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
wall = make_mat("Konbini Wall", (174, 170, 160), 0.84)
concrete = make_mat("Konbini Concrete", (96, 98, 96), 0.90)
frame = make_mat("Konbini Frame", (48, 54, 60), 0.42, 0.58)
steel = make_mat("Konbini Steel", (134, 140, 146), 0.38, 0.62)
store_glow = make_mat("Konbini Interior", (255, 248, 224), 0.30, 0.0, 0.85)
band_top = make_mat("Konbini StripeA", (26, 118, 76), 0.42, 0.06, 0.34)
band_bot = make_mat("Konbini StripeB", (196, 96, 28), 0.42, 0.06, 0.34)
sign_box = make_mat("Konbini Sign", (236, 232, 220), 0.38, 0.0, 0.65)
roof = make_mat("Konbini Roof", (58, 62, 68), 0.86)
bin_blue = make_mat("Konbini BinBlue", (38, 78, 128), 0.52, 0.08)

groups = {}


def wall_ao(x, y, z):
    base_d = 0.72 + 0.28 * min(1.0, max(0.0, (y - 0.05) / 0.85))
    canopy_sh = 1.0 - 0.22 * max(0.0, 1.0 - abs(y - 2.38) / 0.38)
    return base_d * canopy_sh


def part(name, m, vertices, faces, tone=1.0, use_ao=True):
    vs, fs, cols, uvs = groups.setdefault((name, m), ([], [], [], []))
    base = len(vs)
    for x, y, z in vertices:
        vs.append((x, -z, y))
        c = tone * (wall_ao(x, y, z) if use_ao else 1.0)
        c = max(0.30, min(1.1, c))
        cols.append((c, c, c, 1.0))
        uvs.append(((x + z) * 0.38, y * 0.38))
    fs.extend(tuple(base + idx for idx in f) for f in faces)


def box(name, m, x, y, z, w, h, d, tone=1.0, use_ao=True):
    verts = [
        (x + (0.5 if i & 1 else -0.5) * w, y + (0.5 if i & 2 else -0.5) * h, z + (0.5 if i & 4 else -0.5) * d)
        for i in range(8)
    ]
    part(name, m, verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)], tone=tone, use_ao=use_ao)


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
    part(name, m, verts, faces, tone=tone, use_ao=False)


# Foundation plinth, paved curb apron & expansion joints
box("Plinth", concrete, 0.0, -0.84, 0.15, 9.9, 2.0, 5.9, tone=0.86)
box("Apron", concrete, 0.0, 0.06, 2.72, 9.9, 0.14, 1.50, tone=0.92, use_ao=False)
for px in (-3.2, -1.6, 1.6, 3.2):
    box("WheelStop", concrete, px, 0.17, 3.30, 0.64, 0.13, 0.17, tone=0.76, use_ao=False)
for bx in (-4.4, 4.4):
    tube("Bollard", steel, [(bx, 0.12, 3.28), (bx, 0.82, 3.28)], 0.055, n=10, tone=0.84)

# Main architectural shell with recessed storefront reveal & parapet coping
box("Body", wall, 0.0, 1.98, -0.18, 9.3, 3.70, 4.82, tone=0.96)
box("Parapet", roof, 0.0, 3.88, -0.14, 9.62, 0.24, 5.14, tone=0.78, use_ao=False)
box("ParapetLip", frame, 0.0, 4.02, -0.14, 9.68, 0.07, 5.20, tone=0.68, use_ao=False)

# Overhanging retro illuminated fascia canopy + underside recessed fluorescent tubes
box("Canopy", wall, 0.0, 3.08, 2.40, 9.62, 1.16, 0.56, tone=0.98)
box("StripeGreen", band_top, 0.0, 3.55, 2.58, 9.64, 0.22, 0.22, use_ao=False)
box("StripeOrange", band_bot, 0.0, 2.58, 2.58, 9.64, 0.18, 0.22, use_ao=False)
box("LightBox", sign_box, 0.0, 3.06, 2.58, 8.22, 0.72, 0.06, use_ao=False)
for fx in (-3.2, -1.0, 1.0, 3.2):
    box("SoffitTube", store_glow, fx, 2.49, 2.52, 1.35, 0.04, 0.12, use_ao=False)

# Recessed deep storefront glass bay & double automatic sliding door mullions
box("StoreGlow", store_glow, 0.0, 1.32, 2.26, 8.65, 2.28, 0.06, use_ao=False)
box("Sill", concrete, 0.0, 0.30, 2.34, 8.95, 0.42, 0.18, tone=0.82, use_ao=False)
for x in (-4.34, -2.15, -0.92, 0.92, 2.15, 4.34):
    box("Mullion", frame, x, 1.32, 2.35, 0.11, 2.34, 0.14, tone=0.72, use_ao=False)
box("DoorHeader", frame, 0.0, 2.34, 2.35, 8.88, 0.13, 0.16, tone=0.70, use_ao=False)
box("DoorCenter", frame, 0.0, 1.24, 2.37, 0.075, 2.14, 0.11, tone=0.68, use_ao=False)
box("DoorSensor", frame, 0.0, 2.24, 2.42, 0.36, 0.08, 0.08, tone=0.45, use_ao=False)

# Entrance canopy overhang + slim steel posts
box("EntryAwning", frame, 0.0, 2.48, 3.00, 2.70, 0.10, 0.96, tone=0.76, use_ao=False)
box("EntryAwningLip", band_top, 0.0, 2.48, 3.48, 2.74, 0.12, 0.06, use_ao=False)
for cx in (-1.24, 1.24):
    tube("AwningPost", frame, [(cx, 0.12, 3.36), (cx, 2.48, 3.36)], 0.042, n=10, tone=0.72)

# Detailed exterior hooded trash/recycling bins, ice/magazine chest & stainless bike rail
for i, bx in enumerate((-3.88, -3.38)):
    bm = bin_blue if i else steel
    box("BinBody", bm, bx, 0.54, 2.76, 0.42, 0.80, 0.42, tone=0.88, use_ao=False)
    box("BinHood", frame, bx, 0.98, 2.76, 0.44, 0.12, 0.44, tone=0.62, use_ao=False)
    box("BinSlot", roof, bx, 0.78, 2.97, 0.28, 0.14, 0.03, tone=0.32, use_ao=False)
box("Rack", frame, 3.55, 0.62, 2.68, 1.18, 0.98, 0.48, tone=0.76, use_ao=False)
box("RackTop", sign_box, 3.55, 1.14, 2.68, 1.20, 0.08, 0.50, tone=0.92, use_ao=False)
# Tubular stainless bike rack
for rx in (2.25, 2.95):
    tube("BikeLoop", steel, [(rx, 0.12, 3.05), (rx, 0.62, 3.05), (rx, 0.62, 3.22), (rx, 0.12, 3.22)], 0.022, n=8, tone=0.86)
tube("BikeRail", steel, [(2.15, 0.48, 3.05), (3.05, 0.48, 3.05)], 0.022, n=8, tone=0.86)

# Rooftop twin AC condensers with fan grilles + exhaust ductwork
for rx in (-2.45, 2.25):
    box("RoofAC", steel, rx, 4.38, -0.58, 1.62, 0.80, 0.98, tone=0.84, use_ao=False)
    box("RoofACCap", frame, rx, 4.80, -0.58, 1.66, 0.06, 1.02, tone=0.62, use_ao=False)
    for dx in (-0.36, 0.36):
        tube("ACFan", roof, [(rx + dx, 4.38, -0.09), (rx + dx, 4.38, -0.06)], 0.25, n=14, tone=0.36)
        for j in range(-3, 4):
            gw = 2 * sqrt(max(0.0, 0.255 ** 2 - (j * 0.07) ** 2))
            box("ACBar", steel, rx + dx, 4.38 + j * 0.07, -0.055, gw, 0.015, 0.015, tone=0.72, use_ao=False)
box("VentDuct", steel, 0.35, 4.32, -0.92, 0.50, 0.68, 1.38, tone=0.78, use_ao=False)
tube("VentCap", frame, [(0.35, 4.66, -1.25), (0.35, 4.92, -1.25)], 0.24, n=12, tone=0.64)

# Side stripes, corner posts, downpipes & poster frames
for sx in (-1, 1):
    box("SideGreen", band_top, sx * 4.78, 3.55, 0.22, 0.08, 0.22, 4.82, use_ao=False)
    box("SideOrange", band_bot, sx * 4.78, 2.58, 0.22, 0.08, 0.18, 4.82, use_ao=False)
    box("CornerPost", frame, sx * 4.74, 1.50, 2.48, 0.14, 2.96, 0.14, tone=0.66, use_ao=False)
    tube("Downpipe", steel, [(sx * 4.74, 3.86, -2.36), (sx * 4.74, 0.12, -2.36)], 0.048, n=8, tone=0.66)
for fx in (-3.25, 3.05):
    box("PosterFrame", frame, fx, 1.62, 2.38, 0.64, 0.90, 0.04, tone=0.62, use_ao=False)
    box("PosterCard", sign_box, fx, 1.62, 2.41, 0.56, 0.82, 0.02, tone=0.92, use_ao=False)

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
    export_texcoords=True,
    export_vertex_color="ACTIVE",
    export_animations=False,
)

raw = (out / "Konbini.glb").read_bytes()
doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
print("Konbini.glb:", len(doc["meshes"]), "meshes,", len(doc["materials"]), "materials,", tris, "triangles,", len(raw), "bytes")
