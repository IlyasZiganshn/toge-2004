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
    bpy.ops.wm.read_factory_settings(use_empty=True)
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


