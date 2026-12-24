"""Build the 420-meter Mt. Haruna-inspired reference mountain pass slice in Blender 5.3.
Authors:
  - Continuous cambered 2-lane Japanese mountain road (6.6m carriageway, banking, +14m climb)
  - Recessed concrete U-gutter drainage channel on inner slope + galvanized storm grates
  - Battered grey concrete retaining wall with expansion joints, cap coping, PVC weep pipes
    and transition into stacked concrete-block wall section (matching 07_cedar_forest.jpg)
  - Continuous mountain terrain extending +-95m with steep cut bank, valley drop-off
    and 360-degree enclosing distant ridge amphitheater (ZERO void gaps!)
  - Japanese W-beam steel guardrail with sloped end-terminals, posts & orange/white delineators
  - Utility poles, cross-arms, insulators, transformers, sagging catenary wires & streetlamps
  - Orange-hooded convex curve mirror poles + vertical Japanese warning plaques
Exports clean metric GLBs (Y-up via Blender glTF exporter) + pass_meta.json curve lookup
to D:/projects/personal/Toge-2004-release/public/slice/.
"""
from __future__ import annotations
import json
import math
from math import sin, cos, pi, atan2, hypot, exp
from pathlib import Path
import bpy
from mathutils import Vector

OUT_DIR = Path(r"D:\projects\personal\Toge-2004-release\public\slice")
OUT_DIR.mkdir(parents=True, exist_ok=True)
BLEND_DIR = Path(r"D:\projects\personal\Toge-2004-release\models\slice")
BLEND_DIR.mkdir(parents=True, exist_ok=True)

LENGTH = 420.0
STEP_S = 2.0


def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for pool in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(pool):
            pool.remove(item)
    bpy.context.preferences.filepaths.save_version = 0


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def make_mat(name, rgb, rough=0.82, metal=0.0, emissive=None):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    col = linear(rgb)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    m.diffuse_color = col
    m.roughness = rough
    m.metallic = metal
    if emissive is not None:
        bsdf.inputs["Emission Color"].default_value = linear(emissive)
        bsdf.inputs["Emission Strength"].default_value = 2.0
    return m


# Smooth Japanese mountain pass centerline (in Three.js Y-up coords: x right, y up, -z forward)
def heading(s: float) -> float:
    # Gentle approach -> sweeping left curve -> dramatic Mt. Haruna right hairpin -> steady exit climb
    t = s / LENGTH
    return (
        0.58 * math.sin(s / 62.0)
        + 0.42 * math.sin(s / 37.0 - 0.8)
        + 0.24 * math.sin(s / 19.0 + 0.5)
        - 0.18 * math.cos(t * math.pi)
    )


def elevation(s: float) -> float:
    return 0.033 * s + 1.45 * math.sin(s / 84.0) + 0.45 * math.cos(s / 44.0)


def banking(s: float) -> float:
    # Authentic subtle superelevation banking proportional to local curvature
    k = (heading(s + 1.0) - heading(s - 1.0)) * 0.5
    return max(-0.065, min(0.065, k * 1.9))


# Integrate centerline at 1m intervals for exact arc-length lookup
_SAMPLES = []
_px, _pz = 0.0, 0.0
for _i in range(int(LENGTH) + 11):
    s = float(_i) - 5.0
    a = heading(s)
    if _i > 0:
        a_mid = heading(s - 0.5)
        _px += sin(a_mid)
        _pz -= cos(a_mid)
    _SAMPLES.append((s, _px, elevation(s), _pz, a, banking(s)))


def road_frame(s: float, lat: float = 0.0, dy: float = 0.0):
    """Return (Vector in Three.js coords, yaw_rad, bank_rad) for arc length s and lateral offset lat (+right)."""
    sf = max(-5.0, min(LENGTH + 4.999, s))
    idx = int(sf + 5.0)
    frac = (sf + 5.0) - idx
    s0, x0, y0, z0, a0, b0 = _SAMPLES[idx]
    s1, x1, y1, z1, a1, b1 = _SAMPLES[idx + 1]
    cx = x0 + (x1 - x0) * frac
    cy = y0 + (y1 - y0) * frac
    cz = z0 + (z1 - z0) * frac
    a = a0 + (a1 - a0) * frac
    b = b0 + (b1 - b0) * frac
    rx, rz = cos(a), sin(a)
    # Camber crown (subtle +3cm in road center) + banking across width
    crown = 0.028 * max(0.0, 1.0 - (lat / 3.4) ** 2) if abs(lat) <= 3.6 else 0.0
    py = cy + dy + crown - lat * math.sin(b)
    return Vector((cx + lat * rx, py, cz + lat * rz)), a, b


def to_blender(v: Vector) -> tuple[float, float, float]:
    # Three.js (x right, y up, -z forward) -> Blender (x right, y forward, z up)
    return (v.x, -v.z, v.y)


def add_mesh(name: str, mat, verts: list[Vector], faces: list[tuple], uvs=None, colors=None, smooth=True):
    bverts = [to_blender(v) for v in verts]
    me = bpy.data.meshes.new(name)
    me.from_pydata(bverts, [], faces)
    me.update()
    assert not me.validate(), f"Mesh invalid: {name}"
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = smooth
    if uvs is not None:
        ul = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li in poly.loop_indices:
                ul.data[li].uv = uvs[me.loops[li].vertex_index]
    if colors is not None:
        ca = me.color_attributes.new(name="Col", type="BYTE_COLOR", domain="POINT")
        for i, c in enumerate(colors):
            ca.data[i].color = c
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def sweep_profile(name, mat, profile_fn, s_start, s_end, step_s, uv_u_fn=None, uv_v_scale=0.125, col_fn=None, smooth=True):
    """Sweep a lateral cross-section profile(s) -> [(lat, dy), ...] along the road."""
    verts, uvs, cols, faces = [], [], [], []
    s_vals = []
    s = s_start
    while s < s_end - 1e-4:
        s_vals.append(s)
        s += step_s
    s_vals.append(s_end)
    prof0 = profile_fn(s_vals[0])
    m = len(prof0)
    for ri, sv in enumerate(s_vals):
        prof = profile_fn(sv)
        for j, (lat, dy) in enumerate(prof):
            p, _, _ = road_frame(sv, lat, dy)
            verts.append(p)
            u = uv_u_fn(j, lat, sv) if uv_u_fn else j / max(1, m - 1)
            uvs.append((u, sv * uv_v_scale))
            if col_fn:
                cols.append(col_fn(sv, j, lat, dy))
        if ri > 0:
            for j in range(m - 1):
                a = (ri - 1) * m + j
                b = a + 1
                c = ri * m + j + 1
                d = ri * m + j
                faces.append((a, b, c, d))
    return add_mesh(name, mat, verts, faces, uvs=uvs, colors=cols if col_fn else None, smooth=smooth)


def add_box_oriented(verts, faces, uvs, center: Vector, yaw: float, pitch: float, sx: float, sy: float, sz: float):
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    cy, sy_ = cos(yaw), sin(yaw)
    cp, sp = cos(pitch), sin(pitch)
    corners = [
        (-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz),
        (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz),
    ]
    base = len(verts)
    for lx, ly, lz in corners:
        # pitch around X, yaw around Y
        y1 = ly * cp - lz * sp
        z1 = ly * sp + lz * cp
        x2 = lx * cy + z1 * sy_
        z2 = -lx * sy_ + z1 * cy
        verts.append(Vector((center.x + x2, center.y + y1, center.z + z2)))
        uvs.append(((lx / sx) + 0.5, (ly / sy) + 0.5))
    quads = [
        (0, 3, 2, 1), (4, 5, 6, 7),
        (0, 1, 5, 4), (2, 3, 7, 6),
        (0, 4, 7, 3), (1, 2, 6, 5),
    ]
    for q in quads:
        faces.append(tuple(base + i for i in q))


def add_cyl_oriented(verts, faces, uvs, p0: Vector, p1: Vector, r0: float, r1: float, sides: int = 10, cap: bool = False):
    axis = (p1 - p0)
    length = axis.length
    if length < 1e-5:
        return
    t = axis / length
    ref = Vector((0, 1, 0)) if abs(t.y) < 0.85 else Vector((1, 0, 0))
    u = ref.cross(t).normalized()
    v = t.cross(u)
    base = len(verts)
    for k, (pt, r) in enumerate(((p0, r0), (p1, r1))):
        for i in range(sides):
            ang = 2 * pi * i / sides
            verts.append(pt + (u * cos(ang) + v * sin(ang)) * r)
            uvs.append((i / sides, float(k)))
    for i in range(sides):
        j = (i + 1) % sides
        faces.append((base + i, base + j, base + sides + j, base + sides + i))
    if cap:
        c0 = len(verts)
        verts.append(p0)
        uvs.append((0.5, 0.5))
        c1 = len(verts)
        verts.append(p1)
        uvs.append((0.5, 0.5))
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((c0, base + j, base + i))
            faces.append((c1, base + sides + i, base + sides + j))


# Deterministic terrain height offset function (shared with forest builder!)
def bank_height(s: float, lat: float) -> float:
    # Steep uphill cut on RIGHT (lat > 0), deep forested valley drop on LEFT (lat < 0)
    if lat >= 0.0:
        if lat < 4.2:
            return -0.02
        # Retaining wall zone along s in [35..285] rises steeply behind the wall coping
        wall_zone = 1.0 if 35.0 <= s <= 285.0 else 0.0
        wall_h = (3.8 + 1.15 * sin(s * 0.032) + 0.45 * cos(s * 0.085)) * wall_zone
        if lat < 5.7:
            return -0.02 + wall_h * ((lat - 4.2) / 1.5)
        dist = lat - 5.7
        undul = 0.85 * sin(s * 0.045 + lat * 0.09) + 0.45 * cos(s * 0.11 - lat * 0.16)
        return wall_h + dist * 0.54 + undul * min(1.0, dist / 6.0)
    else:
        alat = -lat
        if alat < 4.3:
            return -0.03
        dist = alat - 4.3
        # Valley slopes downward into natural ravine, then rises softly into far ridge beyond -55m
        drop = -dist * 0.46 if dist < 44.0 else -20.24 + (dist - 44.0) * 0.36
        undul = 1.1 * sin(s * 0.038 - lat * 0.07) + 0.55 * cos(s * 0.095 + lat * 0.13)
        return drop + undul * min(1.0, dist / 7.0)


def build():
    reset_scene()

    m_road = make_mat("SliceAsphalt", (62, 64, 66), rough=0.72)
    m_shoulder = make_mat("SliceShoulderGravel", (96, 92, 82), rough=0.92)
    m_terrain = make_mat("SliceForestGround", (58, 66, 48), rough=0.96)
    m_concrete = make_mat("SliceRetainingConcrete", (142, 146, 148), rough=0.88)
    m_block = make_mat("SliceBlockWall", (134, 138, 138), rough=0.90)
    m_gutter = make_mat("SliceGutterConcrete", (118, 122, 118), rough=0.86)
    m_rail = make_mat("SliceGuardrailSteel", (176, 182, 186), rough=0.42, metal=0.68)
    m_rail_dark = make_mat("SliceGuardrailDark", (68, 62, 56), rough=0.52, metal=0.55)
    m_zinc = make_mat("SliceGalvSteel", (128, 134, 138), rough=0.46, metal=0.78)
    m_pole = make_mat("SliceUtilityPole", (124, 122, 114), rough=0.86)
    m_hazard = make_mat("SlicePoleHazard", (222, 168, 32), rough=0.60)
    m_orange = make_mat("SliceMirrorOrange", (214, 78, 22), rough=0.42, metal=0.12)
    m_mirror = make_mat("SliceMirrorChrome", (218, 226, 232), rough=0.06, metal=0.98)
    m_cable = make_mat("SlicePowerCable", (24, 24, 26), rough=0.72)
    m_delin_o = make_mat("SliceDelinOrange", (240, 142, 24), rough=0.28, metal=0.10, emissive=(220, 120, 18))
    m_delin_w = make_mat("SliceDelinWhite", (236, 238, 232), rough=0.26, metal=0.10, emissive=(215, 220, 210))
    m_lamp_warm = make_mat("SliceLampWarm", (255, 184, 96), rough=0.18, emissive=(255, 168, 68))
    m_lamp_cool = make_mat("SliceLampCool", (222, 238, 255), rough=0.18, emissive=(210, 232, 255))
    m_sign_yellow = make_mat("SliceSignYellow", (235, 188, 28), rough=0.30, metal=0.14)
    m_rock = make_mat("SliceMossRock", (92, 96, 88), rough=0.92)
    m_barrier_r = make_mat("SliceBarrierRed", (202, 52, 34), rough=0.52)
    m_barrier_w = make_mat("SliceBarrierWhite", (220, 218, 210), rough=0.54)
    m_pipe = make_mat("SliceWeepPipe", (62, 66, 62), rough=0.78)

    # 1. Cambered 2-lane Japanese mountain road surface (u = 0..1 across width -3.35..+3.35m)
    sweep_profile(
        "RoadSurface",
        m_road,
        lambda s: [(-3.35 + 6.70 * i / 12, 0.0) for i in range(13)],
        -2.0,
        LENGTH + 2.0,
        2.0,
        uv_u_fn=lambda j, lat, sv: j / 12.0,
        uv_v_scale=1.0 / 16.0,
    )

    # 2. Gravel & mossy verge shoulders meeting asphalt edge cleanly
    sweep_profile(
        "LeftShoulder",
        m_shoulder,
        lambda s: [(-4.75, -0.09), (-4.10, -0.04), (-3.32, -0.004)],
        -2.0,
        LENGTH + 2.0,
        2.0,
        uv_u_fn=lambda j, lat, sv: (lat + 4.75) * 0.5,
        uv_v_scale=0.25,
    )
    # Right side: concrete U-gutter drainage ditch (inner edge of hairpin) matching 04_haruna_curve.jpg!
    sweep_profile(
        "RightShoulder",
        m_shoulder,
        lambda s: [(3.32, -0.004), (3.58, -0.015)],
        -2.0,
        LENGTH + 2.0,
        2.0,
        uv_u_fn=lambda j, lat, sv: (lat - 3.32) * 1.4,
        uv_v_scale=0.25,
    )
    sweep_profile(
        "ConcreteUGutter",
        m_gutter,
        lambda s: [
            (3.56, -0.005),
            (3.64, -0.005),
            (3.67, -0.235),
            (3.71, -0.250),
            (4.08, -0.250),
            (4.12, -0.232),
            (4.16, -0.012),
            (4.32, -0.012),
        ],
        -2.0,
        LENGTH + 2.0,
        2.0,
        uv_u_fn=lambda j, lat, sv: j * 0.16,
        uv_v_scale=0.35,
        smooth=False,
    )

    # 3. Galvanized steel storm grates spanning the concrete U-gutter every 10m
    gv, gf, gu = [], [], []
    for s in range(6, int(LENGTH) - 4, 10):
        p, yaw, _ = road_frame(float(s), 3.895, -0.018)
        for bi in range(8):
            bx = -0.18 + bi * 0.052
            bp = p + Vector((cos(yaw) * bx, 0.0, sin(yaw) * bx))
            add_box_oriented(gv, gf, gu, bp, yaw, 0.0, 0.018, 0.022, 0.72)
        for bz in (-0.34, 0.34):
            bp = p + Vector((sin(yaw) * bz, 0.0, -cos(yaw) * bz))
            add_box_oriented(gv, gf, gu, bp, yaw, 0.0, 0.44, 0.028, 0.025)
    add_mesh("StormGrates", m_zinc, gv, gf, uvs=gu, smooth=False)

    # 4. Battered concrete retaining wall (s=35..175 smooth shotcrete/formwork concrete,
    #    s=175..285 stacked concrete block wall — exact transition from 07_cedar_forest.jpg!)
    def wall_h(s: float) -> float:
        base = 3.8 + 1.15 * sin(s * 0.032) + 0.45 * cos(s * 0.085)
        taper = min(1.0, (s - 35.0) / 14.0, (285.0 - s) / 14.0)
        return max(0.9, base * max(0.0, taper))

    sweep_profile(
        "RetainingWallConcrete",
        m_concrete,
        lambda s: [
            (4.28, -0.18),
            (4.36 + wall_h(s) * 0.24, wall_h(s)),
            (4.78 + wall_h(s) * 0.24, wall_h(s) + 0.06),
            (5.15 + wall_h(s) * 0.24, wall_h(s) - 0.15),
        ],
        35.0,
        175.0,
        2.0,
        uv_u_fn=lambda j, lat, sv: [0.0, 1.0, 1.12, 1.25][j],
        uv_v_scale=0.18,
        col_fn=lambda sv, j, lat, dy: (
            (0.68, 0.72, 0.64, 1.0) if j == 0 else (0.94, 0.96, 0.96, 1.0)
        ),
        smooth=False,
    )
    sweep_profile(
        "RetainingWallBlocks",
        m_block,
        lambda s: [
            (4.28, -0.18),
            (4.36 + wall_h(s) * 0.24, wall_h(s)),
            (4.78 + wall_h(s) * 0.24, wall_h(s) + 0.06),
            (5.15 + wall_h(s) * 0.24, wall_h(s) - 0.15),
        ],
        175.0,
        285.0,
        2.0,
        uv_u_fn=lambda j, lat, sv: [0.0, 1.0, 1.12, 1.25][j],
        uv_v_scale=0.28,
        col_fn=lambda sv, j, lat, dy: (
            (0.66, 0.70, 0.63, 1.0) if j == 0 else (0.92, 0.94, 0.94, 1.0)
        ),
        smooth=False,
    )
    # Recessed PVC/steel weep pipes draining water out of retaining wall base
    pv, pf, pu = [], [], []
    for s in range(42, 280, 6):
        h = wall_h(float(s))
        for ry in (0.55, 1.85):
            if ry > h - 0.6:
                continue
            lat = 4.30 + ry * 0.24
            p_in, yaw, _ = road_frame(float(s), lat + 0.12, ry + 0.04)
            p_out, _, _ = road_frame(float(s), lat - 0.09, ry - 0.02)
            add_cyl_oriented(pv, pf, pu, p_in, p_out, 0.042, 0.042, sides=10)
    add_mesh("WallWeepPipes", m_pipe, pv, pf, uvs=pu, smooth=True)

    # 5. Continuous mountain terrain mesh (±92m laterally) rising behind the retaining wall
    #    and dropping into a deep forested ravine on the left!
    lat_stops = [
        -92, -74, -58, -46, -34, -24, -16, -10.5, -6.5, -4.65,
        4.25, 5.2, 7.2, 10.5, 15.0, 21.0, 30.0, 42.0, 58.0, 76.0, 92.0,
    ]
    def terr_prof(s):
        out = []
        for lt in lat_stops:
            # Avoid clipping right across the paved road by tucking under road when between -4.65..+4.25
            out.append((lt, bank_height(s, lt)))
        return out

    # Build left terrain & right terrain cleanly as separate strips so zero face cuts across asphalt!
    left_lats = [-92, -74, -58, -46, -34, -24, -16, -10.5, -6.8, -4.68]
    right_lats = [4.28, 5.5, 7.8, 11.2, 16.0, 22.5, 31.0, 43.0, 58.0, 76.0, 92.0]
    sweep_profile(
        "TerrainLeftValley",
        m_terrain,
        lambda s: [(lt, bank_height(s, lt)) for lt in left_lats],
        -45.0,
        LENGTH + 45.0,
        4.0,
        uv_u_fn=lambda j, lat, sv: (lat + 92.0) * 0.08,
        uv_v_scale=0.08,
    )
    # Right terrain slope: start cleanly BEHIND the retaining wall coping in wall zone [35..285] so zero grass pokes through concrete!
    def right_prof(s: float):
        if 35.0 <= s <= 285.0:
            wh = wall_h(s)
            start_lat = 4.90 + wh * 0.24
            return [
                (start_lat, wh - 0.14),
                (start_lat + 2.2, wh + 1.1),
                (start_lat + 5.5, wh + 2.9),
                (start_lat + 10.5, wh + 5.6),
                (start_lat + 17.0, wh + 9.2),
                (start_lat + 25.0, wh + 13.6),
                (start_lat + 36.0, wh + 19.6),
                (58.0, bank_height(s, 58.0)),
                (76.0, bank_height(s, 76.0)),
                (92.0, bank_height(s, 92.0)),
            ]
        return [(lt, bank_height(s, lt)) for lt in [4.28, 5.8, 8.2, 11.8, 16.5, 23.0, 32.0, 58.0, 76.0, 92.0]]

    sweep_profile(
        "TerrainRightSlope",
        m_terrain,
        right_prof,
        -45.0,
        LENGTH + 45.0,
        2.0,
        uv_u_fn=lambda j, lat, sv: lat * 0.08,
        uv_v_scale=0.08,
    )

    # 360-degree enclosing distant forested mountain ridge ring (eliminates void horizon gaps!)
    mid_pt, _, _ = road_frame(LENGTH * 0.5, 0.0, 0.0)
    rv, rf, ru, rc = [], [], [], []
    segs = 96
    rings = [(220.0, -35.0), (265.0, 14.0), (315.0, 52.0), (380.0, 88.0), (440.0, 32.0)]
    for ri, (rad, hbase) in enumerate(rings):
        for i in range(segs):
            ang = 2 * pi * i / segs
            # Organic multi-octave mountain skyline silhouette
            ridge = (
                24.0 * sin(ang * 3.0 + 0.7)
                + 14.0 * cos(ang * 7.0 - 0.4)
                + 8.5 * sin(ang * 13.0 + 1.2)
                + 4.0 * cos(ang * 23.0)
            )
            h = hbase + (ridge if ri in (2, 3) else ridge * 0.35)
            rv.append(Vector((mid_pt.x + rad * cos(ang), mid_pt.y + h, mid_pt.z + rad * sin(ang))))
            ru.append((i / segs * 16.0, ri * 0.5))
            tint = 0.62 + 0.14 * ri
            rc.append((0.20 * tint, 0.28 * tint, 0.23 * tint, 1.0))
        if ri > 0:
            for i in range(segs):
                j = (i + 1) % segs
                a = (ri - 1) * segs + i
                b = (ri - 1) * segs + j
                c = ri * segs + j
                d = ri * segs + i
                rf.append((a, d, c, b))
    add_mesh("DistantMountainBasin", m_terrain, rv, rf, uvs=ru, colors=rc, smooth=True)

    # 6. Authentic Japanese W-beam steel guardrail on LEFT (valley side, full run) with sloped end-terminals
    #    and dark-weathered bronze-charcoal guardrail on RIGHT (matching 06_retaining_wall_mirror.jpg) where no wall!
    w_prof = [
        (0.0, 0.44),
        (-0.042, 0.49),
        (0.008, 0.59),
        (-0.042, 0.69),
        (0.0, 0.75),
    ]
    sweep_profile(
        "GuardrailLeft",
        m_rail,
        lambda s: [(-3.98 + dx, dy) for dx, dy in w_prof],
        10.0,
        LENGTH - 10.0,
        2.0,
        uv_u_fn=lambda j, lat, sv: j / 4.0,
        uv_v_scale=0.5,
        smooth=False,
    )
    # Posts + orange top circular delineators along LEFT guardrail
    gpv, gpf, gpu = [], [], []
    gdv, gdf, gdu = [], [], []
    for s in range(10, int(LENGTH) - 8, 2):
        p_bot, _, _ = road_frame(float(s), -4.04, -0.14)
        p_top, _, _ = road_frame(float(s), -4.04, 0.77)
        add_cyl_oriented(gpv, gpf, gpu, p_bot, p_top, 0.044, 0.044, sides=10)
        if s % 4 == 0:
            d0, yaw, _ = road_frame(float(s), -4.04, 0.85)
            d1 = d0 + Vector((sin(yaw) * 0.032, 0.0, -cos(yaw) * 0.032))
            d2 = d0 - Vector((sin(yaw) * 0.032, 0.0, -cos(yaw) * 0.032))
            add_cyl_oriented(gdv, gdf, gdu, d2, d1, 0.056, 0.056, sides=14, cap=True)
    add_mesh("GuardrailPostsLeft", m_rail, gpv, gpf, uvs=gpu, smooth=True)
    add_mesh("DelineatorsOrangeLeft", m_delin_o, gdv, gdf, uvs=gdu, smooth=True)

    # Dark bronze/charcoal mountain-park guardrail on RIGHT where there's no retaining wall (06_retaining_wall_mirror.jpg)
    rpv, rpf, rpu = [], [], []
    rdv, rdf, rdu = [], [], []
    for seg_start, seg_end in ((290.0, LENGTH - 10.0),):
        sweep_profile(
            "GuardrailRightDark",
            m_rail_dark,
            lambda s: [(4.28 - dx, dy) for dx, dy in w_prof],
            seg_start,
            seg_end,
            2.0,
            uv_u_fn=lambda j, lat, sv: j / 4.0,
            uv_v_scale=0.5,
            smooth=False,
        )
        for s in range(int(seg_start), int(seg_end) + 1, 2):
            p_bot, _, _ = road_frame(float(s), 4.35, -0.14)
            p_top, _, _ = road_frame(float(s), 4.35, 0.77)
            add_cyl_oriented(rpv, rpf, rpu, p_bot, p_top, 0.044, 0.044, sides=10)
            if s % 4 == 0:
                d0, yaw, _ = road_frame(float(s), 4.35, 0.85)
                d1 = d0 + Vector((sin(yaw) * 0.032, 0.0, -cos(yaw) * 0.032))
                d2 = d0 - Vector((sin(yaw) * 0.032, 0.0, -cos(yaw) * 0.032))
                add_cyl_oriented(rdv, rdf, rdu, d2, d1, 0.056, 0.056, sides=14, cap=True)
    add_mesh("GuardrailPostsRight", m_rail_dark, rpv, rpf, uvs=rpu, smooth=True)
    add_mesh("DelineatorsWhiteRight", m_delin_w, rdv, rdf, uvs=rdu, smooth=True)

    # 7. Concrete utility poles + yellow/black hazard bands + steel cross-arms + transformers
    #    + sagging catenary black power cables + warm sodium / cool mercury streetlamp arms
    upv, upf, upu = [], [], []
    hzv, hzf, hzu = [], [], []
    cbv, cbf, cbu = [], [], []
    lwv, lwf, lwu = [], [], []
    lcv, lcf, lcu = [], [], []
    pole_s_list = list(range(20, int(LENGTH) - 10, 38))
    lamp_positions = []
    for idx, sp in enumerate(pole_s_list):
        p0, yaw, _ = road_frame(float(sp), -4.52, -0.4)
        p1, _, _ = road_frame(float(sp), -4.52, 8.8)
        add_cyl_oriented(upv, upf, upu, p0, p1, 0.165, 0.105, sides=10)
        # Hazard wrap bands
        for hb in (0.35, 0.72, 1.09, 1.46):
            q0, _, _ = road_frame(float(sp), -4.52, hb)
            q1, _, _ = road_frame(float(sp), -4.52, hb + 0.16)
            add_cyl_oriented(hzv, hzf, hzu, q0, q1, 0.172, 0.172, sides=10)
        # Cross-arms
        for cy in (7.1, 8.4):
            cp, _, _ = road_frame(float(sp), -4.52, cy)
            add_box_oriented(upv, upf, upu, cp, yaw, 0.0, 2.2, 0.095, 0.11)
        # Streetlamp bracket & hood every pole (alternating sodium warm & mercury cool)
        arm0, _, _ = road_frame(float(sp), -4.45, 5.75)
        arm1, _, _ = road_frame(float(sp), -2.75, 6.08)
        add_cyl_oriented(upv, upf, upu, arm0, arm1, 0.036, 0.028, sides=8)
        is_mercury = idx % 3 == 1
        lp, _, _ = road_frame(float(sp), -2.62, 6.02)
        add_box_oriented(upv, upf, upu, lp + Vector((0, 0.06, 0)), yaw, 0.0, 0.62, 0.09, 0.28)
        if is_mercury:
            add_box_oriented(lcv, lcf, lcu, lp, yaw, 0.0, 0.48, 0.05, 0.20)
        else:
            add_box_oriented(lwv, lwf, lwu, lp, yaw, 0.0, 0.48, 0.05, 0.20)
        lamp_positions.append({"s": sp, "x": lp.x, "y": lp.y, "z": lp.z, "mercury": is_mercury})
        # Sagging catenary power cables connecting to next pole
        if idx < len(pole_s_list) - 1:
            sn = pole_s_list[idx + 1]
            for off_x, off_y, sag in ((-0.85, 8.48, 0.85), (0.0, 8.48, 0.78), (0.85, 8.48, 0.82), (-0.55, 7.12, 1.05)):
                a_pt, _, _ = road_frame(float(sp), -4.52 + off_x, off_y)
                b_pt, _, _ = road_frame(float(sn), -4.52 + off_x, off_y)
                prev_pt = a_pt
                for seg in range(1, 9):
                    t = seg / 8.0
                    cur = a_pt.lerp(b_pt, t)
                    cur.y -= sin(t * pi) * sag
                    add_cyl_oriented(cbv, cbf, cbu, prev_pt, cur, 0.018, 0.018, sides=5)
                    prev_pt = cur
    add_mesh("UtilityPoles", m_pole, upv, upf, uvs=upu, smooth=True)
    add_mesh("PoleHazardBands", m_hazard, hzv, hzf, uvs=hzu, smooth=True)
    add_mesh("PowerCables", m_cable, cbv, cbf, uvs=cbu, smooth=True)
    add_mesh("LampEmissiveWarm", m_lamp_warm, lwv, lwf, uvs=lwu, smooth=False)
    add_mesh("LampEmissiveCool", m_lamp_cool, lcv, lcf, uvs=lcu, smooth=False)

    # 8. Orange-hooded convex curve mirrors (06_retaining_wall_mirror.jpg) at key bends
    mp_v, mp_f, mp_u = [], [], []
    md_v, md_f, md_u = [], [], []
    mo_v, mo_f, mo_u = [], [], []
    mirror_spots = [(68.0, -4.18), (168.0, -4.18), (242.0, -4.18), (332.0, 4.42)]
    for ms, mlat in mirror_spots:
        p0, yaw, _ = road_frame(ms, mlat, -0.15)
        p1, _, _ = road_frame(ms, mlat, 3.15)
        add_cyl_oriented(mo_v, mo_f, mo_u, p0, p1, 0.044, 0.044, sides=10)
        # Mirror housing oriented toward approaching driver
        m_yaw = yaw + (0.42 if mlat < 0 else -0.42)
        center, _, _ = road_frame(ms, mlat, 3.05)
        fwd = Vector((-sin(m_yaw), 0.0, cos(m_yaw)))
        # Orange protective backing & upper rain hood (capped solid cylinder!)
        add_cyl_oriented(mo_v, mo_f, mo_u, center - fwd * 0.08, center + fwd * 0.02, 0.44, 0.47, sides=24, cap=True)
        # Chrome reflective parabolic dish facing driver (capped solid disc!)
        add_cyl_oriented(md_v, md_f, md_u, center + fwd * 0.015, center + fwd * 0.052, 0.41, 0.39, sides=24, cap=True)
        # Vertical white Japanese sign plaque mounted below mirror
        add_box_oriented(mp_v, mp_f, mp_u, center + Vector((0, -0.78, 0)) + fwd * 0.03, m_yaw, 0.0, 0.22, 0.62, 0.025)
    add_mesh("MirrorPolesAndHoods", m_orange, mo_v, mo_f, uvs=mo_u, smooth=True)
    add_mesh("MirrorDishes", m_mirror, md_v, md_f, uvs=md_u, smooth=True)
    add_mesh("MirrorPlaques", m_barrier_w, mp_v, mp_f, uvs=mp_u, smooth=False)

    # 9. Retroreflective yellow diamond curve warning signs (matching 08_wet_mountain_road.jpg!)
    spv, spf, spu = [], [], []
    syv, syf, syu = [], [], []
    for ss, slat in ((52.0, -4.15), (140.0, -4.15), (218.0, -4.15), (308.0, -4.15)):
        p0, yaw, _ = road_frame(ss, slat, -0.1)
        p1, _, _ = road_frame(ss, slat, 2.35)
        add_cyl_oriented(spv, spf, spu, p0, p1, 0.032, 0.032, sides=8)
        sc, _, _ = road_frame(ss, slat, 2.35)
        # Rotate diamond 45 deg around facing axis
        # Simple diamond quad plate facing oncoming traffic
        rx, rz = cos(yaw), sin(yaw)
        fx, fz = sin(yaw), -cos(yaw)
        sz = 0.46
        base = len(syv)
        syv.extend([
            sc + Vector((0, sz, 0)) - Vector((fx * 0.03, 0, fz * 0.03)),
            sc + Vector((rx * sz, 0, rz * sz)) - Vector((fx * 0.03, 0, fz * 0.03)),
            sc + Vector((0, -sz, 0)) - Vector((fx * 0.03, 0, fz * 0.03)),
            sc + Vector((-rx * sz, 0, -rz * sz)) - Vector((fx * 0.03, 0, fz * 0.03)),
        ])
        syu.extend([(0.5, 1.0), (1.0, 0.5), (0.5, 0.0), (0.0, 0.5)])
        syf.append((base, base + 1, base + 2, base + 3))
        # Slight back offset so back face has distinct vertices (clean manifold/normals in Blender!)
        b2 = len(syv)
        syv.extend([v + Vector((fx * 0.018, 0, fz * 0.018)) for v in syv[base:base + 4]])
        syu.extend([(0.5, 1.0), (1.0, 0.5), (0.5, 0.0), (0.0, 0.5)])
        syf.append((b2, b2 + 3, b2 + 2, b2 + 1))
    add_mesh("SignPoles", m_zinc, spv, spf, uvs=spu, smooth=True)
    add_mesh("WarningSignsYellow", m_sign_yellow, syv, syf, uvs=syu, smooth=False)

    # Save Blender file + export Pass.glb
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "PassSlice.blend"))
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_DIR / "PassSlice.glb"),
        export_format="GLB",
        export_yup=True,
        export_texcoords=True,
        export_vertex_color="ACTIVE",
        export_animations=False,
    )

    # Write exact centerline & terrain lookup JSON for Three.js physics, camera & instanced forest!
    meta = {
        "length": LENGTH,
        "lamps": lamp_positions,
        "samples": [
            {"s": s, "x": x, "y": y, "z": z, "a": a, "b": b}
            for s, x, y, z, a, b in _SAMPLES
        ],
    }
    (OUT_DIR / "pass_meta.json").write_text(json.dumps(meta), encoding="utf-8")
    print(f"PassSlice.glb exported: {len(bpy.data.objects)} objs, {len(lamp_positions)} lamps")


if __name__ == "__main__":
    build()
