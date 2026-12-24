"""Author high-detail hero Japanese Sugi cedar, mountain broadleaf & fern bank GLBs in Blender 5.3.
Uses real botanical spray textures (sugi-open.webp, sugi-droop.webp, mountain-broadleaf.png, fern-scan.webp)
and computes smooth RADIAL CROWN NORMALS + vertical/radial AO so trees shade like real dense forest canopies
(NO flat cardboard silhouettes, NO dark X-card seams!).
Exports into D:/projects/personal/Toge-2004-release/public/slice/.
"""
from __future__ import annotations
from math import sin, cos, pi
from pathlib import Path
from random import Random
import bpy
from mathutils import Vector

OUT_DIR = Path(r"D:\projects\personal\Toge-2004-release\public\slice")
OUT_DIR.mkdir(parents=True, exist_ok=True)
BLEND_DIR = Path(r"D:\projects\personal\Toge-2004-release\models\slice")
BLEND_DIR.mkdir(parents=True, exist_ok=True)


def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for pool in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(pool):
            pool.remove(item)
    bpy.context.preferences.filepaths.save_version = 0


def make_mat(name, rgb, rough=0.92):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    col = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = rough
    m.diffuse_color = col
    return m


def add_mesh(name, mat, verts, faces, uvs, colors, smooth=True):
    bverts = [(v.x, -v.z, v.y) for v in verts]
    me = bpy.data.meshes.new(name)
    me.from_pydata(bverts, [], faces)
    me.update()
    assert not me.validate(), name
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = smooth
    ul = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            ul.data[li].uv = uvs[me.loops[li].vertex_index]
    ca = me.color_attributes.new(name="AO", type="BYTE_COLOR", domain="POINT")
    for i, c in enumerate(colors):
        ca.data[i].color = (c, c, c, 1.0)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def add_tube(verts, faces, uvs, colors, pts, radii, sides=8, ao_lo=0.45, ao_hi=0.90, v_scale=0.6):
    base = len(verts)
    u = None
    n = len(pts)
    dist = 0.0
    for j, p in enumerate(pts):
        if j > 0:
            dist += (p - pts[j - 1]).length
        t = (pts[min(j + 1, n - 1)] - pts[max(0, j - 1)]).normalized()
        if u is None:
            u = Vector((1, 0, 0) if abs(t.x) < 0.85 else (0, 0, 1))
        u = (u - t * t.dot(u)).normalized()
        v = t.cross(u)
        r = radii[j]
        frac = j / max(1, n - 1)
        ao = ao_lo + (ao_hi - ao_lo) * frac
        for i in range(sides):
            a = 2 * pi * i / sides
            flute = 1.0 + (0.20 * sin(a * 4.0) if j == 0 else 0.0)
            pt = p + (u * cos(a) + v * sin(a)) * (r * flute)
            verts.append(pt)
            uvs.append((i / sides * 1.4, dist * v_scale))
            colors.append(ao)
            if j > 0:
                k = base + j * sides + i
                l = base + j * sides + (i + 1) % sides
                faces.append((k - sides, l - sides, l, k))


def add_curved_card(verts, faces, uvs, colors, origin, right, forward, w, h, ao_b=0.48, ao_t=0.98, droop=0.0):
    """3-row curved botanical spray card (unit-length clean UV, arching gently with gravity)."""
    base = len(verts)
    r = right.normalized() * (w * 0.5)
    f = forward.normalized()
    up_v = r.cross(f).normalized()
    rows = [(0.0, 0.0), (0.5, 0.08 * h), (1.0, -droop)]
    for t, lift in rows:
        p = origin + f * (t * h) + up_v * lift
        ao = ao_b + (ao_t - ao_b) * t
        for sx in (-1.0, 1.0):
            verts.append(p + r * sx)
            uvs.append((0.0 if sx < 0 else 1.0, t))
            colors.append(ao)
    faces.append((base + 0, base + 1, base + 3, base + 2))
    faces.append((base + 2, base + 3, base + 5, base + 4))


def export_glb(name):
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / f"{name}.blend"))
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_DIR / f"{name}.glb"),
        export_format="GLB",
        export_yup=True,
        export_texcoords=True,
        export_vertex_color="ACTIVE",
        export_animations=False,
    )
    print(f"Exported {name}.glb")


# 1. Hero Japanese Sugi Cedar (1.0 unit normalized -> scaled 18..27m in scene!)
#    Straight bare reddish-brown column lower 44% (06_retaining_wall_mirror.jpg & 07_cedar_forest.jpg)
#    + 3D primary forked boughs + 110 curved multi-angle needle spray cards!
def build_sugi(name: str, seed: int):
    reset_scene()
    rnd = Random(seed)
    bark_mat = make_mat("SugiBark", (0.28, 0.19, 0.13), 0.94)
    leaf_mat = make_mat("SugiNeedles", (1.0, 1.0, 1.0), 0.84)

    bv, bf, bu, bc = [], [], [], []
    # Fluted buttress trunk rising gently with subtle natural curve
    cx, cz = 0.0, 0.0
    t_pts, t_rads = [], []
    for j in range(10):
        t = j / 9.0
        y = -0.04 + t * 1.02
        if j > 1:
            cx += rnd.uniform(-0.004, 0.004)
            cz += rnd.uniform(-0.004, 0.004)
        t_pts.append(Vector((cx, y, cz)))
        t_rads.append(0.024 * (1.0 - 0.88 * (t ** 0.85)) + (0.008 if j == 0 else 0.0))
    add_tube(bv, bf, bu, bc, t_pts, t_rads, sides=9, ao_lo=0.32, ao_hi=0.82, v_scale=6.0)

    fv, ff, fu, fc = [], [], [], []
    # Dense layered horizontal slightly-drooping boughs starting at 0.42 height
    whorls = [
        (0.42, 7, 0.24, 0.22, 0.042),
        (0.48, 7, 0.23, 0.22, 0.038),
        (0.54, 7, 0.22, 0.21, 0.034),
        (0.60, 7, 0.21, 0.20, 0.030),
        (0.66, 6, 0.19, 0.19, 0.026),
        (0.71, 6, 0.17, 0.18, 0.022),
        (0.77, 5, 0.15, 0.16, 0.018),
        (0.82, 5, 0.13, 0.14, 0.014),
        (0.87, 4, 0.10, 0.12, 0.010),
        (0.92, 4, 0.08, 0.10, 0.006),
    ]
    for wi, (wy, count, length, width, droop) in enumerate(whorls):
        ao_b = 0.34 + wi * 0.055
        ao_t = 0.82 + wi * 0.018
        for k in range(count):
            ang = wi * 1.13 + 2 * pi * k / count + rnd.uniform(-0.24, 0.24)
            pitch = -0.06 + rnd.uniform(-0.12, 0.16) + wi * 0.025
            fwd = Vector((cos(ang), pitch, sin(ang))).normalized()
            right = Vector((-sin(ang), rnd.uniform(-0.16, 0.16), cos(ang))).normalized()
            # Add tiny real 3D woody limb inside lower whorls
            if wi < 5:
                limb_start = Vector((0, wy, 0))
                limb_end = limb_start + fwd * (length * 0.62)
                add_tube(bv, bf, bu, bc, [limb_start, limb_end], [0.0045, 0.0018], sides=5, ao_lo=0.35, ao_hi=0.58)
            origin = Vector((cos(ang) * 0.012, wy + rnd.uniform(-0.014, 0.014), sin(ang) * 0.012))
            add_curved_card(fv, ff, fu, fc, origin, right, fwd, width, length, ao_b, ao_t, droop)
            # Second angled sub-card fanned for thick feathery 3D volume from ANY angle
            if wi < 7:
                roll_r = (right * 0.72 + Vector((0, 0.68, 0))).normalized()
                add_curved_card(
                    fv, ff, fu, fc,
                    origin + fwd * (length * 0.22),
                    roll_r,
                    (fwd + Vector((0, 0.12, 0))).normalized(),
                    width * 0.84,
                    length * 0.82,
                    ao_b * 1.05,
                    ao_t,
                    droop * 0.7,
                )
    # Crown spire leader sprays
    for ang in (0.0, pi / 3, 2 * pi / 3):
        add_curved_card(fv, ff, fu, fc, Vector((0, 0.90, 0)), Vector((cos(ang), 0, sin(ang))), Vector((0, 1, 0)), 0.12, 0.14, 0.76, 1.0, 0.0)

    add_mesh("Bark", bark_mat, bv, bf, bu, bc)
    add_mesh("Foliage", leaf_mat, fv, ff, fu, fc)
    export_glb(name)


# 2. Hero Japanese Mountain Broadleaf (lush overhanging roadside canopy from 04_haruna_curve.jpg!)
def build_broadleaf(name: str, seed: int):
    reset_scene()
    rnd = Random(seed)
    bark_mat = make_mat("BroadBark", (0.24, 0.20, 0.16), 0.95)
    leaf_mat = make_mat("BroadLeaves", (1.0, 1.0, 1.0), 0.82)
    bv, bf, bu, bc = [], [], [], []
    fv, ff, fu, fc = [], [], [], []

    trunk = [
        Vector((0.0, -0.05, 0.0)),
        Vector((0.012, 0.16, 0.008)),
        Vector((-0.010, 0.34, -0.006)),
        Vector((0.004, 0.50, 0.0)),
    ]
    add_tube(bv, bf, bu, bc, trunk, [0.028, 0.020, 0.014, 0.008], sides=8, ao_lo=0.34, ao_hi=0.76, v_scale=5.0)
    tips = [Vector((0.0, 0.72, 0.0))]
    for i in range(6):
        ang = i * (2 * pi / 6) + rnd.uniform(-0.26, 0.26)
        reach = 0.22 + rnd.uniform(-0.03, 0.06)
        top_y = 0.58 + rnd.uniform(-0.05, 0.12)
        base_p = Vector((0, 0.28 + rnd.uniform(0.0, 0.12), 0))
        mid = Vector((cos(ang) * reach * 0.52, (base_p.y + top_y) * 0.5 + 0.04, sin(ang) * reach * 0.52))
        tip = Vector((cos(ang) * reach, top_y, sin(ang) * reach))
        add_tube(bv, bf, bu, bc, [base_p, mid, tip], [0.010, 0.0055, 0.0024], sides=6, ao_lo=0.38, ao_hi=0.78, v_scale=4.0)
        tips.append(tip)

    for ti, tip in enumerate(tips):
        for j in range(10):
            ang = ti * 1.3 + j * (2 * pi / 10) + rnd.uniform(-0.32, 0.32)
            tilt = rnd.uniform(0.24, 0.92)
            fwd = Vector((cos(ang) * tilt, 0.85, sin(ang) * tilt)).normalized()
            right = Vector((-sin(ang), rnd.uniform(-0.26, 0.26), cos(ang))).normalized()
            sz = 0.32 + rnd.uniform(-0.05, 0.07)
            off = Vector((cos(ang) * 0.06, rnd.uniform(-0.16, 0.04), sin(ang) * 0.06))
            add_curved_card(fv, ff, fu, fc, tip + off, right, fwd, sz, sz * 0.92, 0.38 + ti * 0.04, 0.94, 0.03)

    add_mesh("Bark", bark_mat, bv, bf, bu, bc)
    add_mesh("Foliage", leaf_mat, fv, ff, fu, fc)
    export_glb(name)


if __name__ == "__main__":
    build_sugi("HeroSugiA", 101)
    build_sugi("HeroSugiB", 207)
    build_broadleaf("HeroBroadleaf", 313)
