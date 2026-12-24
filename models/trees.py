"""AAA-style 3D Japanese vegetation for Toge 2004 (Gunma).
Real 3D curving/forking bark trunks paired with multi-angled radiating 3D
alpha-cutout foliage card clusters (TEXCOORD_0 UVs + COLOR_0 AO shading).
Run with .venv/Scripts/python models/trees.py.
"""
from math import cos, sin, pi
from random import Random
import json, struct
from pathlib import Path
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parent


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def make_mat(name, rgb, rough=0.88):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = linear(rgb)
    m.roughness = rough
    m.metallic = 0.0
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = m.diffuse_color
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = 0.0
    return m


def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for pool in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(pool):
            pool.remove(item)
    bpy.context.preferences.filepaths.save_version = 0


def add_mesh(name, mat, verts, faces, colors, uvs=None):
    bverts = [(x, -z, y) for x, y, z in verts]
    data = bpy.data.meshes.new(name)
    data.from_pydata(bverts, [], faces)
    data.update()
    assert not data.validate(), name
    data.materials.append(mat)
    attr = data.color_attributes.new(name="AO", type="BYTE_COLOR", domain="POINT")
    for v, c in zip(attr.data, colors):
        v.color = (c, c, c, 1.0)
    if uvs is not None:
        uv_layer = data.uv_layers.new(name="UVMap")
        for poly in data.polygons:
            for li in poly.loop_indices:
                vi = data.loops[li].vertex_index
                uv_layer.data[li].uv = uvs[vi]
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return obj


def tube(verts, faces, colors, path, radii, sides=7, ao_lo=0.42, ao_hi=0.90):
    base = len(verts)
    u = None
    n = len(path)
    for j, p in enumerate(path):
        t = (path[min(j + 1, n - 1)] - path[max(0, j - 1)]).normalized()
        if u is None:
            u = Vector((1, 0, 0) if abs(t.x) < 0.85 else (0, 0, 1))
        u = (u - t * t.dot(u)).normalized()
        v = t.cross(u)
        r = radii[j]
        frac = j / max(1, n - 1)
        ao = ao_lo + (ao_hi - ao_lo) * frac
        for i in range(sides):
            a = 2 * pi * i / sides
            flute = 1.0 + (0.16 * sin(a * 3.0) if j == 0 else 0.0)
            pt = p + r * flute * (cos(a) * u + sin(a) * v)
            verts.append((pt.x, pt.y, pt.z))
            colors.append(ao)
            if j:
                k = base + j * sides + i
                l = base + j * sides + (i + 1) % sides
                faces.append((k - sides, l - sides, l, k))


def add_card(verts, faces, colors, uvs, center, right, up, w, h, ao_base=0.58, ao_tip=1.0, droop=0.0):
    """Curved 2-segment alpha-cutout foliage card with clean [0..1] UVs and AO gradient."""
    base = len(verts)
    r = right.normalized() * (w * 0.5)
    u = up.normalized()
    fwd = r.cross(u).normalized()
    # 3 rows (base, mid arched slightly upward, tip drooping gently)
    for row, (t, bend) in enumerate([(0.0, 0.0), (0.5, 0.06 * h), (1.0, -droop)]):
        p = center + u * (t * h) + fwd * bend
        ao = ao_base + (ao_tip - ao_base) * t
        for side_idx, sx in enumerate((-1.0, 1.0)):
            pt = p + r * sx
            verts.append((pt.x, pt.y, pt.z))
            colors.append(ao)
            uvs.append((float(side_idx), t))
    faces.append((base + 0, base + 1, base + 3, base + 2))
    faces.append((base + 2, base + 3, base + 5, base + 4))


def export_model(name):
    bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{name}.blend"))
    bpy.ops.export_scene.gltf(
        filepath=str(out / f"{name}.glb"),
        export_format="GLB",
        export_yup=True,
        export_texcoords=True,
        export_vertex_color="ACTIVE",
        export_animations=False,
    )
    raw = (out / f"{name}.glb").read_bytes()
    doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
    tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
    print(f"{name}.glb: {len(doc['meshes'])} meshes, {tris} triangles, {len(raw)} bytes")


# 1. Cedar.glb: Tall, straight Japanese Sugi cedar (bare lower trunk 0..0.40 like real plantation forests in 06/07 refs!)
#    + 10 dense layered slightly drooping conical bough whorls from 0.40 to 0.96.
reset_scene()
rnd = Random(101)
bark_mat = make_mat("Tree Bark", (78, 56, 42), 0.94)
needle_mat = make_mat("Tree Needle", (255, 255, 255), 0.86)
bv, bf, bc = [], [], []
trunk_pts = [
    Vector((0.0, -0.06, 0.0)),
    Vector((0.004, 0.22, -0.002)),
    Vector((0.006, 0.48, 0.002)),
    Vector((0.003, 0.74, -0.002)),
    Vector((0.0, 0.97, 0.0)),
]
tube(bv, bf, bc, trunk_pts, [0.032, 0.024, 0.019, 0.012, 0.0045], sides=7, ao_lo=0.38, ao_hi=0.84)
add_mesh("Bark", bark_mat, bv, bf, bc)

fv, ff, fc, fuv = [], [], [], []
whorls = [
    (0.40, 6, 0.31, 0.30, 0.024),
    (0.47, 6, 0.30, 0.30, 0.022),
    (0.54, 6, 0.28, 0.28, 0.020),
    (0.61, 6, 0.26, 0.27, 0.018),
    (0.67, 5, 0.24, 0.25, 0.016),
    (0.73, 5, 0.21, 0.23, 0.013),
    (0.79, 5, 0.18, 0.21, 0.010),
    (0.84, 4, 0.15, 0.18, 0.008),
    (0.89, 4, 0.12, 0.15, 0.005),
    (0.94, 3, 0.09, 0.12, 0.003),
]
for wi, (wy, count, length, width, droop) in enumerate(whorls):
    ao_b = 0.40 + wi * 0.055
    ao_t = 0.84 + wi * 0.018
    for k in range(count):
        ang = wi * 0.91 + 2 * pi * k / count + rnd.uniform(-0.22, 0.22)
        radial = Vector((cos(ang), 0.12 + rnd.uniform(-0.08, 0.10), sin(ang))).normalized()
        side = Vector((-sin(ang), 0.0, cos(ang))).normalized()
        add_card(fv, ff, fc, fuv,
                 Vector((cos(ang) * 0.012, wy + rnd.uniform(-0.016, 0.016), sin(ang) * 0.012)),
                 side, radial, width, length, ao_b, ao_t, droop)
# Top leader crown pair
for ang in (0.0, pi / 2):
    add_card(fv, ff, fc, fuv, Vector((0, 0.89, 0)), Vector((cos(ang), 0, sin(ang))), Vector((0, 1, 0)), 0.16, 0.18, 0.80, 1.0, 0.0)
add_mesh("Foliage", needle_mat, fv, ff, fc, fuv)
export_model("Cedar")


# 2. Broadleaf.glb: Japanese mountain broadleaf with curving forked trunk + dense airy leaf-spray crown.
reset_scene()
rnd = Random(202)
bark_mat = make_mat("Tree Bark", (88, 70, 54), 0.94)
leaf_mat = make_mat("Tree Leaf", (255, 255, 255), 0.85)
bv, bf, bc = [], [], []
trunk = [Vector((0, -0.06, 0)), Vector((0.010, 0.18, 0.005)), Vector((-0.008, 0.38, -0.005)), Vector((0.004, 0.56, 0.0))]
tube(bv, bf, bc, trunk, [0.036, 0.026, 0.020, 0.012], sides=7, ao_lo=0.44, ao_hi=0.82)
tips = [Vector((0.0, 0.76, 0.0))]
for i in range(4):
    ang = i * (pi / 2) + rnd.uniform(-0.28, 0.28)
    reach = 0.20 + rnd.uniform(-0.03, 0.04)
    top_y = 0.62 + rnd.uniform(-0.04, 0.09)
    dx, dz = cos(ang), sin(ang)
    tip = Vector((dx * reach, top_y, dz * reach))
    mid = Vector((dx * reach * 0.5, 0.49 + rnd.uniform(-0.02, 0.03), dz * reach * 0.5))
    tube(bv, bf, bc, [Vector((0, 0.34 + rnd.uniform(0, 0.06), 0)), mid, tip], [0.014, 0.009, 0.0045], sides=5, ao_lo=0.46, ao_hi=0.80)
    tips.append(tip)
add_mesh("Bark", bark_mat, bv, bf, bc)

fv, ff, fc, fuv = [], [], [], []
for ti, tip in enumerate(tips):
    for j in range(5):
        ang = ti * 1.15 + j * (2 * pi / 5) + rnd.uniform(-0.32, 0.32)
        tilt = rnd.uniform(0.30, 0.78)
        up = Vector((cos(ang) * tilt, 1.0, sin(ang) * tilt)).normalized()
        right = Vector((-sin(ang), rnd.uniform(-0.22, 0.22), cos(ang))).normalized()
        sz = 0.38 + rnd.uniform(-0.05, 0.06)
        offset = Vector((cos(ang) * 0.05, rnd.uniform(-0.14, 0.0), sin(ang) * 0.05))
        add_card(fv, ff, fc, fuv, tip + offset, right, up, sz, sz * 0.96, 0.50 + ti * 0.04, 0.98, 0.03)
add_mesh("Foliage", leaf_mat, fv, ff, fc, fuv)
export_model("Broadleaf")


# 3. Shrub3D.glb: Compact multi-angle roadside fern/azalea clump (~0.8m wide x 0.65m tall at scale 1).
reset_scene()
rnd = Random(303)
shrub_mat = make_mat("Tree Shrub", (255, 255, 255), 0.88)
sv, sf, sc, suv = [], [], [], []
for i in range(6):
    ang = 2 * pi * i / 6 + rnd.uniform(-0.22, 0.22)
    tilt = rnd.uniform(0.35, 0.72)
    up = Vector((cos(ang) * tilt, 0.92, sin(ang) * tilt)).normalized()
    right = Vector((-sin(ang), 0.0, cos(ang))).normalized()
    base_p = Vector((cos(ang) * 0.08, -0.04, sin(ang) * 0.08))
    w = 0.54 + rnd.uniform(-0.07, 0.09)
    h = 0.50 + rnd.uniform(-0.06, 0.08)
    add_card(sv, sf, sc, suv, base_p, right, up, w, h, 0.42, 0.96, 0.06)
add_mesh("Foliage", shrub_mat, sv, sf, sc, suv)
export_model("Shrub3D")
