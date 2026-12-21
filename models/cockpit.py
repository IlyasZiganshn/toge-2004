"""Sculpted 1995-2004 Japanese RHD sports coupe dashboard, console, pillars & wheel.
Inspired by Silvia S15 / Mazda RX-7 FD / Chaser JZX100 / Lancer Evo VI.
Dimensions in metres, authored in Three.js eye coords (x right, y up, -z forward),
converted via xyz(x, y, z) = (x, -z, y) for Blender export with export_yup=True.
Run with: .venv/Scripts/python.exe models/cockpit.py
"""
from math import pi, sin, cos, copysign, exp, atan2, sqrt
from pathlib import Path
import json, struct
import bpy
from mathutils import Vector, Euler, Matrix

out = Path(__file__).resolve().parent
qa_dir = out.parent / "qa"
qa_dir.mkdir(exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def make_mat(name, rgb, rough=0.72, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = linear(rgb)
    m.roughness = rough
    m.metallic = metal
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = m.diffuse_color
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m


def xyz(x, y, z):
    return Vector((x, -z, y))


def add_obj(name, data=None, loc=(0, 0, 0), rot_xyz=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)
    o.location = xyz(*loc)
    # Match Three.js Euler(rx, ry, rz) converted into Blender Z-up space:
    # Three X -> Blender X, Three Y -> Blender Z, Three Z -> Blender -Y
    o.rotation_euler = Euler((rot_xyz[0], -rot_xyz[2], rot_xyz[1]), "XYZ")
    if parent is not None:
        o.parent = parent
    return o


def add_mesh(name, mat, verts, faces, parent=None, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata([xyz(*p) for p in verts], [], faces)
    data.update()
    assert not data.validate(), f"Mesh validation failed: {name}"
    data.materials.append(mat)
    for poly in data.polygons:
        poly.use_smooth = smooth
    return add_obj(name, data, parent=parent)


def sq(v, e):
    return copysign(abs(v) ** e, v)


def loft_rings(name, mat, rings, parent=None, closed_caps=True, smooth=True):
    """Loft a list of equal-length 3D point rings in Three.js coords."""
    vs, fs = [], []
    n = len(rings[0])
    for j, ring in enumerate(rings):
        assert len(ring) == n
        vs.extend(ring)
        if j:
            for i in range(n):
                k = j * n + i
                l = j * n + (i + 1) % n
                fs.append((k - n, l - n, l, k))
    if closed_caps:
        fs.append(tuple(reversed(range(n))))
        fs.append(tuple(range(len(vs) - n, len(vs))))
    return add_mesh(name, mat, vs, fs, parent=parent, smooth=smooth)


def sweep_tube(name, mat, pts, radii, sides=14, e=1.0, aspect_y=1.0, parent=None, closed_loop=False):
    vs, fs = [], []
    pvecs = [Vector(p) for p in pts]
    count = len(pvecs)
    last_u = None
    for j in range(count):
        if closed_loop:
            t = (pvecs[(j + 1) % count] - pvecs[(j - 1) % count]).normalized()
        else:
            t = (pvecs[min(j + 1, count - 1)] - pvecs[max(0, j - 1)]).normalized()
        if last_u is None:
            ref = Vector((0, 1, 0)) if abs(t.y) < 0.85 else Vector((1, 0, 0))
            u = (ref - t * t.dot(ref)).normalized()
        else:
            u = (last_u - t * t.dot(last_u)).normalized()
        last_u = u
        v = t.cross(u)
        r = radii[j] if isinstance(radii, (list, tuple)) else radii
        for i in range(sides):
            a = 2 * pi * i / sides
            pt = pvecs[j] + r * (u * sq(cos(a), e) * aspect_y + v * sq(sin(a), e))
            vs.append((pt.x, pt.y, pt.z))
    seg_count = count if closed_loop else count - 1
    for j in range(seg_count):
        jn = (j + 1) % count
        for i in range(sides):
            inext = (i + 1) % sides
            fs.append((j * sides + i, j * sides + inext, jn * sides + inext, jn * sides + i))
    if not closed_loop:
        fs.append(tuple(reversed(range(sides))))
        fs.append(tuple(range((count - 1) * sides, count * sides)))
    return add_mesh(name, mat, vs, fs, parent=parent, smooth=True)


def bevel_box(name, mat, cx, cy, cz, w, h, d, r=0.008, seg=2, rot=(0, 0, 0), parent=None):
    """Crisp chamfered automotive box in local/parent Three.js space (no pillow shading)."""
    hw, hh, hd = w * 0.5, h * 0.5, d * 0.5
    e = max(0.05, min(0.45, r / max(0.004, min(hw, hh, hd)) * 0.52))
    n = 16 + seg * 4
    t_r = min(0.18, r / max(0.004, hd) * 0.45)
    stations = [
        (-hd, 1.0 - t_r * 0.65),
        (-hd * (1.0 - t_r * 0.55), 0.992),
        (-hd * (1.0 - t_r), 1.00),
        (hd * (1.0 - t_r), 1.00),
        (hd * (1.0 - t_r * 0.55), 0.992),
        (hd, 1.0 - t_r * 0.65),
    ]
    mat_rot = Matrix.Identity(3)
    if any(rot):
        # Build rotation matrix in Three.js YXZ/XYZ order
        rx, ry, rz = rot
        cx0, sx0 = cos(rx), sin(rx)
        cy0, sy0 = cos(ry), sin(ry)
        cz0, sz0 = cos(rz), sin(rz)
        mx = Matrix(((1, 0, 0), (0, cx0, -sx0), (0, sx0, cx0)))
        my = Matrix(((cy0, 0, sy0), (0, 1, 0), (-sy0, 0, cy0)))
        mz = Matrix(((cz0, -sz0, 0), (sz0, cz0, 0), (0, 0, 1)))
        mat_rot = my @ mx @ mz
    rings = []
    for dz, sc in stations:
        ring = []
        for i in range(n):
            a = 2 * pi * i / n
            lx = hw * sc * sq(cos(a), e)
            ly = hh * sc * sq(sin(a), e)
            p = mat_rot @ Vector((lx, ly, dz)) + Vector((cx, cy, cz))
            ring.append((p.x, p.y, p.z))
        rings.append(ring)
    return loft_rings(name, mat, rings, parent=parent, closed_caps=True, smooth=True)


def add_ring_torus(name, mat, cx, cy, cz, major_r, minor_r, maj_seg=48, min_seg=12, rot=(0, 0, 0), parent=None, aspect_z=1.0):
    pts = []
    for i in range(maj_seg):
        a = 2 * pi * i / maj_seg
        pts.append((cx + major_r * cos(a), cy + major_r * sin(a), cz))
    return sweep_tube(name, mat, pts, minor_r, sides=min_seg, aspect_y=aspect_z, parent=parent, closed_loop=True)


def build_cockpit():
    reset_scene()
    vinyl = make_mat("DashVinyl", (40, 42, 48), rough=0.78, metal=0.02)
    upper = make_mat("DashUpper", (28, 30, 35), rough=0.88, metal=0.0)
    rubber = make_mat("SoftRubber", (18, 20, 23), rough=0.86, metal=0.0)
    leather = make_mat("SportLeather", (30, 31, 36), rough=0.52, metal=0.04)
    perf = make_mat("PerfLeather", (23, 24, 29), rough=0.68, metal=0.02)
    trim = make_mat("SatinTrim", (84, 88, 96), rough=0.30, metal=0.72)
    alloy = make_mat("BrushedAlloy", (176, 180, 188), rough=0.26, metal=0.86)
    stitch = make_mat("RedStitch", (178, 42, 30), rough=0.60, metal=0.0)
    chrome = make_mat("ChromeAccent", (212, 215, 222), rough=0.18, metal=0.94)

    # 1. Flowing sculpted double-arch dashboard shell (x = -1.16 .. +0.42)
    # Profile parameterized at each X station so it sweeps cleanly around the binnacle (x=0),
    # dips across center stack, adds subtle passenger shelf, and wraps into both A-pillars.
    dash_stations = 34
    dash_rings = []
    upper_rings = []
    for si in range(dash_stations):
        t = si / (dash_stations - 1)
        x = -1.16 + t * 1.58  # -1.16 (left passenger door) .. +0.42 (right driver door)
        # Binnacle brow bump centered smoothly at x = 0.0 (driver instruments)
        brow = exp(-((x / 0.24) ** 2))
        # Subtle passenger curve / wrap toward door ends
        end_wrap = (abs(x + 0.37) / 0.79) ** 2.6
        # Rearward front-edge contour sweeping slightly back at center stack & driver
        front_z = -0.68 + 0.045 * end_wrap - 0.032 * exp(-(((x + 0.42) / 0.25) ** 2))
        # Back-edge meeting the windshield cowl (deeper at center)
        cowl_z = -1.16 + 0.06 * end_wrap
        top_y = -0.312 + 0.012 * (1 - end_wrap) - 0.015 * brow
        lip_y = -0.326 + 0.030 * brow - 0.008 * end_wrap
        mid_y = -0.465 - 0.012 * end_wrap
        bot_y = -0.618 + 0.025 * end_wrap
        # Cross-section (16 points forming a rounded, crisp automotive dash silhouette)
        ring = [
            (x, bot_y + 0.03, cowl_z + 0.14),
            (x, bot_y, front_z - 0.24),
            (x, bot_y + 0.02, front_z - 0.11),
            (x, mid_y - 0.04, front_z - 0.03),
            (x, mid_y + 0.03, front_z + 0.015),
            (x, lip_y - 0.055, front_z + 0.020),
            (x, lip_y - 0.012, front_z + 0.006),
            (x, lip_y, front_z - 0.035),
            (x, top_y + 0.010, front_z - 0.105),
            (x, top_y + 0.016, (front_z + cowl_z) * 0.52),
            (x, top_y - 0.006, cowl_z + 0.11),
            (x, top_y - 0.026, cowl_z + 0.02),
            (x, top_y - 0.075, cowl_z - 0.01),
            (x, mid_y - 0.02, cowl_z + 0.04),
        ]
        dash_rings.append(ring)
        # Thin matte anti-glare upper cowl pad inset across the windshield-facing top deck
        upper_rings.append([
            (x, lip_y - 0.003, front_z - 0.050),
            (x, top_y + 0.012, front_z - 0.112),
            (x, top_y + 0.019, (front_z + cowl_z) * 0.52),
            (x, top_y - 0.003, cowl_z + 0.105),
            (x, top_y - 0.018, cowl_z + 0.035),
            (x, top_y - 0.024, (front_z + cowl_z) * 0.52),
            (x, top_y - 0.012, front_z - 0.090),
        ])
    loft_rings("DashBody", vinyl, dash_rings)
    loft_rings("DashUpperPad", upper, upper_rings)

    # Recessed passenger airbag seam pad & defroster vent strip at windshield base
    bevel_box("AirbagLid", upper, -0.78, -0.320, -0.82, 0.34, 0.018, 0.17, r=0.006, rot=(-0.06, 0, 0))
    for i in range(9):
        dx = -0.96 + i * 0.145
        bevel_box(f"DefrostSlot_{i}", rubber, dx, -0.322, -1.03, 0.105, 0.010, 0.026, r=0.003, rot=(-0.10, 0, 0))
    # Subtle rubber cowl weatherstrip along base of windshield
    sweep_tube("CowlTrim", rubber, [
        (-1.14, -0.322, -1.09),
        (-0.74, -0.312, -1.13),
        (-0.37, -0.308, -1.145),
        (0.0, -0.312, -1.13),
        (0.39, -0.322, -1.09),
    ], 0.016, sides=10)

    # Lower glovebox door seam and recessed handle on passenger side
    bevel_box("GloveboxPanel", vinyl, -0.86, -0.515, -0.692, 0.42, 0.148, 0.036, r=0.008, rot=(-0.22, 0, 0))
    bevel_box("GloveboxSeam", rubber, -0.86, -0.448, -0.678, 0.43, 0.006, 0.016, r=0.002, rot=(-0.22, 0, 0))
    bevel_box("GloveboxHandle", trim, -0.84, -0.472, -0.672, 0.068, 0.016, 0.012, r=0.003, rot=(-0.22, 0, 0))

    # Crisp accent molding strip sweeping across passenger dash into door
    sweep_tube("DashAccentTrim", trim, [
        (-1.10, -0.415, -0.665),
        (-0.82, -0.415, -0.672),
        (-0.56, -0.415, -0.670),
    ], 0.0065, sides=8, aspect_y=0.6)

    # 2. Driver-focused sculpted instrument binnacle hood (matches panel anchor (0, -0.343, -0.699), rx=-0.417)
    # Keep inner dial backing recessed behind local z=0.075 so zero faces clip runtime dial planes at z=0.079!
    binnacle_grp = add_obj("BinnacleMount", None, (0, -0.343, -0.699), (-0.417, 0, 0))
    bevel_box("ClusterBackplate", rubber, 0, 0, 0.024, 0.442, 0.194, 0.088, r=0.032, parent=binnacle_grp)
    # Sculpted overhanging arched hood brow around the dials (tighter silhouette, zero vent overlap)
    hood_pts = []
    for i in range(37):
        a = pi * (1.04 - i * 1.08 / 36.0)  # left arch -> top -> right arch
        hx = 0.228 * cos(a)
        hy = -0.022 + 0.134 * sin(a) - 0.014 * (cos(a) ** 2)
        hz = 0.088 + 0.024 * sin(a)
        hood_pts.append((hx, hy, hz))
    sweep_tube("BinnacleHood", vinyl, hood_pts, 0.029, sides=18, aspect_y=1.14, parent=binnacle_grp)
    inner_pts = [(p[0] * 0.94, p[1] - 0.010, p[2] - 0.014) for p in hood_pts]
    sweep_tube("BinnacleInnerLiner", rubber, inner_pts, 0.020, sides=12, aspect_y=1.30, parent=binnacle_grp)
    bevel_box("ClusterLip", trim, 0, -0.095, 0.082, 0.420, 0.008, 0.020, r=0.002, parent=binnacle_grp)

    # 3. Sculpted driver-angled center stack console ((-0.418, -0.405, -0.61), rx=-0.341, ry=0.175)
    stack = add_obj("CenterStack", None, (-0.418, -0.405, -0.61), (-0.341, 0.175, 0))
    # Contoured outer leatherette console body descending cleanly to the cabin tunnel
    bevel_box("StackShell", leather, 0, -0.105, -0.048, 0.296, 0.452, 0.174, r=0.020, seg=3, parent=stack)
    bevel_box("StackTrimFrame", trim, 0, -0.098, 0.030, 0.260, 0.408, 0.022, r=0.006, parent=stack)
    bevel_box("StackFaceplate", rubber, 0, -0.097, 0.040, 0.248, 0.394, 0.016, r=0.003, parent=stack)
    # Side knee bolster flares connecting console seamlessly into cabin floor tunnel
    for s in (-1, 1):
        sweep_tube(f"StackSideFlare_{s}", vinyl, [
            (s * 0.145, 0.06, -0.02),
            (s * 0.148, -0.12, -0.04),
            (s * 0.142, -0.32, -0.06),
        ], [0.022, 0.026, 0.024], sides=10, parent=stack)
    # Center dual air vent pod (top bay above radio LCD)
    bevel_box("CenterVentBezel", trim, 0, 0.056, 0.050, 0.236, 0.072, 0.016, r=0.005, parent=stack)
    bevel_box("CenterVentWell", rubber, 0, 0.056, 0.048, 0.222, 0.060, 0.014, r=0.002, parent=stack)
    for s in (-1, 1):
        for j in range(5):
            bevel_box(f"CenterLouver_{s}_{j}", vinyl, s * 0.058, 0.032 + j * 0.012, 0.056, 0.104, 0.0045, 0.018, r=0.001, parent=stack)
        bevel_box(f"CenterVentTab_{s}", alloy, s * 0.058, 0.056, 0.065, 0.020, 0.007, 0.010, r=0.002, parent=stack)
    # Hazard button tucked cleanly right between top vent & stereo bezel
    bevel_box("HazardSurround", rubber, 0.0, 0.010, 0.053, 0.026, 0.014, 0.010, r=0.002, parent=stack)
    bevel_box("HazardBtn", stitch, 0.0, 0.010, 0.058, 0.020, 0.010, 0.008, r=0.002, parent=stack)
    # Radio headunit bezel (frames runtime amber LCD at local (0, -0.016, 0.063), 0.136 x 0.032)
    bevel_box("RadioBezel", vinyl, 0, -0.016, 0.051, 0.222, 0.044, 0.018, r=0.002, parent=stack)
    bevel_box("RadioAccentBar", trim, 0, -0.036, 0.059, 0.214, 0.004, 0.008, r=0.001, parent=stack)
    # Preset button strip & lower HVAC rotary backing bay
    for j in range(-3, 4):
        bevel_box(f"RadioBtn_{j}", vinyl, j * 0.029, -0.054, 0.058, 0.024, 0.014, 0.012, r=0.0015, parent=stack)
    bevel_box("HvacRecess", rubber, 0, -0.110, 0.047, 0.224, 0.072, 0.014, r=0.003, parent=stack)
    bevel_box("HvacDivider", trim, 0, -0.158, 0.051, 0.224, 0.005, 0.012, r=0.001, parent=stack)
    # Small lower DIN pocket cubby (authentic 2004 JDM cassette/CD slot feel)
    bevel_box("PocketFrame", vinyl, 0, -0.218, 0.048, 0.216, 0.062, 0.018, r=0.003, parent=stack)
    bevel_box("PocketWell", rubber, 0, -0.218, 0.041, 0.194, 0.046, 0.016, r=0.002, parent=stack)

    # 4. Sculpted left & right turbine air vents with deep rings & chrome thumb tabs
    for vx, vy, vz, vry in [(-0.642, -0.370, -0.661, 0.16), (0.302, -0.370, -0.661, -0.14)]:
        vgrp = add_obj(f"SideVent_{vx:.2f}", None, (vx, vy, vz), (-0.37, vry, 0))
        add_ring_torus(f"VentOuter_{vx:.2f}", trim, 0, 0, 0.041, 0.053, 0.0055, maj_seg=36, min_seg=10, parent=vgrp)
        add_ring_torus(f"VentInner_{vx:.2f}", rubber, 0, 0, 0.039, 0.046, 0.005, maj_seg=36, min_seg=10, parent=vgrp)
        sweep_tube(f"VentBack_{vx:.2f}", rubber, [(0, 0, 0.012), (0, 0, 0.036)], 0.045, sides=28, parent=vgrp)
        for j in range(-3, 4):
            lw = sqrt(max(0.0001, 0.044 ** 2 - (j * 0.011) ** 2)) * 1.96
            bevel_box(f"VentBlade_{vx:.2f}_{j}", vinyl, 0, j * 0.011, 0.042, lw, 0.0038, 0.014, r=0.001, parent=vgrp)
        bevel_box(f"VentTab_{vx:.2f}", chrome, 0, 0, 0.050, 0.018, 0.007, 0.008, r=0.002, parent=vgrp)

    # 5. Sleek swept A-pillars (automotive trapezoidal section, NOT round pipes!), weatherstrips,
    #    upper door sill trim, roof header bar & overhead map-light console.
    for s in (1, -1):
        px = -0.37 + s * 0.773
        # Interior trimmed A-pillar with flat facing contour
        sweep_tube(f"APillarTrim_{s}", vinyl, [
            (px - s * 0.01, -0.405, -1.032),
            (px - s * 0.026, -0.205, -0.822),
            (px - s * 0.080, 0.122, -0.412),
            (px - s * 0.126, 0.218, -0.266),
        ], [0.048, 0.043, 0.039, 0.042], sides=10, e=0.62, aspect_y=0.72)
        # Outer black rubber glass seal tucked cleanly behind the interior A-pillar trim
        sweep_tube(f"APillarSeal_{s}", rubber, [
            (px + s * 0.012, -0.405, -1.078),
            (px - s * 0.008, -0.205, -0.870),
            (px - s * 0.064, 0.122, -0.460),
            (px - s * 0.112, 0.218, -0.312),
        ], [0.036, 0.033, 0.031, 0.034], sides=10, e=0.70, aspect_y=0.65)
        # Sculpted upper door sill rail meeting Cabin.glb door inserts cleanly
        sweep_tube(f"DoorRail_{s}", leather, [
            (px, -0.246, -0.985),
            (px, -0.222, -0.534),
            (px, -0.188, 0.65),
        ], [0.040, 0.042, 0.040], sides=10, e=0.55, aspect_y=1.18)
        bevel_box(f"DoorCard_{s}", vinyl, px, -0.492, -0.06, 0.094, 0.548, 1.45, r=0.032)
        bevel_box(f"DoorBolster_{s}", leather, px - s * 0.030, -0.335, -0.11, 0.092, 0.162, 1.13, r=0.034)
        bevel_box(f"DoorSillTrim_{s}", trim, px - s * 0.049, -0.258, -0.229, 0.028, 0.010, 0.88, r=0.003)

    # Headliner roof header bar & subtle overhead map-light pod
    bevel_box("Headliner", leather, -0.37, 0.259, 0.28, 1.42, 0.122, 1.37, r=0.05)
    bevel_box("HeaderSeal", rubber, -0.37, 0.186, -0.395, 1.24, 0.036, 0.086, r=0.014)
    bevel_box("MapLightPod", vinyl, -0.37, 0.194, -0.295, 0.16, 0.026, 0.11, r=0.008)
    for s in (-1, 1):
        bevel_box(f"MapSwitch_{s}", rubber, -0.37 + s * 0.042, 0.180, -0.295, 0.032, 0.008, 0.028, r=0.002)

    # 6. Sculpted steering column clamshell shroud & authentic RHD stalks (turn=right, wiper=left)
    sweep_tube("ColumnShroud", rubber, [
        (0, -0.460, -0.692),
        (0, -0.408, -0.585),
        (0, -0.372, -0.495),
    ], [0.056, 0.048, 0.043], sides=14, e=0.65, aspect_y=1.18)
    sweep_tube("ColumnNeck", vinyl, [
        (0, -0.376, -0.515),
        (0, -0.365, -0.492),
    ], 0.038, sides=16)
    # Right turn-signal & light stalk + Left wiper stalk (curved ergonomic handles)
    for s in (-1, 1):
        sweep_tube(f"StalkArm_{s}", leather, [
            (0, -0.372, -0.555),
            (s * 0.095, -0.358, -0.546),
            (s * 0.145, -0.348, -0.530),
        ], [0.008, 0.0085, 0.011], sides=10)
        sweep_tube(f"StalkGrip_{s}", rubber, [
            (s * 0.140, -0.349, -0.532),
            (s * 0.178, -0.341, -0.514),
            (s * 0.214, -0.334, -0.488),
        ], [0.0125, 0.0145, 0.0155], sides=12)
        add_ring_torus(f"StalkRing_{s}", alloy, s * 0.185, -0.340, -0.510, 0.0145, 0.0014, maj_seg=18, min_seg=6, rot=(0, -s * 0.5, 0))
    # Ignition barrel bezel on right side of shroud
    add_ring_torus("IgnitionRing", alloy, 0.047, -0.402, -0.556, 0.015, 0.0028, maj_seg=22, min_seg=8, rot=(0, pi / 2 - 0.35, 0))

    # 7. Sculpted 3-spoke sports steering wheel (pivot node `Wheel` at EXACT driver.ts anchor!)
    wheel_grp = add_obj("Wheel", None, (0, -0.362, -0.493), (-0.386, 0, 0))
    rim_r = 0.178
    rim_seg = 64
    pts, rads_perf, rads_smooth = [], [], []
    # Build main continuous contoured leather rim with ergonomic thumb rests at ~9:30 & 2:30
    rim_radii = []
    for i in range(rim_seg):
        a = 2 * pi * i / rim_seg
        # Mirror symmetry around vertical axis (0 = 3 o'clock, pi = 9 o'clock)
        dist_right = min(abs(a - 0.32), abs(a - 2 * pi - 0.32))
        dist_left = abs(a - (pi - 0.32))
        thumb_bump = exp(-((dist_right / 0.18) ** 2)) + exp(-((dist_left / 0.18) ** 2))
        side_grip = exp(-(((cos(a)) ** 2 - 1.0) / 0.12) ** 2)
        r = 0.0168 + 0.0026 * thumb_bump + 0.0010 * side_grip
        pts.append((rim_r * cos(a), rim_r * sin(a), 0.0))
        rim_radii.append(r)
    sweep_tube("WheelRim", leather, pts, rim_radii, sides=16, aspect_y=1.08, parent=wheel_grp, closed_loop=True)
    # Recessed perforated leather side grip sleeves (classic JDM sport wheel contrast)
    for side_center in (0.0, pi):
        grip_pts = []
        grip_r = []
        for k in range(17):
            a = side_center - 0.48 + k * 0.96 / 16.0
            grip_pts.append((rim_r * cos(a), rim_r * sin(a), 0.0))
            grip_r.append(0.0184 if 1 < k < 15 else 0.0170)
        sweep_tube(f"WheelGrip_{side_center:.1f}", perf, grip_pts, grip_r, sides=14, aspect_y=1.08, parent=wheel_grp)
    # Crimson inner stitching ring
    add_ring_torus("WheelStitch", stitch, 0, 0, 0.009, 0.1635, 0.0010, maj_seg=64, min_seg=6, parent=wheel_grp)
    # Subtle 12-o'clock top centering marker band (muted worn crimson)
    top_pts = [(rim_r * cos(pi / 2 - 0.036 + k * 0.072 / 6), rim_r * sin(pi / 2 - 0.036 + k * 0.072 / 6), 0.0) for k in range(7)]
    sweep_tube("TopMarker", stitch, top_pts, 0.0176, sides=14, aspect_y=1.08, parent=wheel_grp)

    # 3 sculpted tapered slightly dished spokes (3-o'clock, 9-o'clock, 6-o'clock)
    for idx, sang in enumerate([-0.14, pi + 0.14, -pi / 2]):
        sp_grp = add_obj(f"WheelSpoke_{idx}", None, (0, 0, 0), (0, 0, sang), parent=wheel_grp)
        # Outer leather-wrapped spoke core connecting hub smoothly to rim
        bevel_box(f"SpokeCore_{idx}", leather, 0.098, 0, -0.010, 0.148, 0.044 if idx < 2 else 0.048, 0.024, r=0.010, parent=sp_grp)
        # Sculpted brushed-alloy front face plate
        bevel_box(f"SpokeAlloy_{idx}", alloy, 0.112, 0, 0.004, 0.088, 0.028 if idx < 2 else 0.032, 0.008, r=0.004, parent=sp_grp)
        # Dark recessed lightening dimples on alloy face
        for j in range(2):
            sweep_tube(f"SpokeHole_{idx}_{j}", rubber,
                       [(0.104 + 0.023 * j, 0, 0.007), (0.104 + 0.023 * j, 0, 0.0095)],
                       0.0052 + 0.0008 * j, sides=14, parent=sp_grp)
        # Ergonomic leather rim flare transition pad where spoke meets rim
        bevel_box(f"SpokeFlare_{idx}", leather, 0.168, 0, -0.001, 0.038, 0.068, 0.036, r=0.016, parent=sp_grp)

    # Sculpted contoured airbag horn pad (slightly compact so gauges stay super readable!)
    bevel_box("AirbagBase", rubber, 0, -0.002, 0.001, 0.150, 0.118, 0.052, r=0.024, seg=3, parent=wheel_grp)
    bevel_box("AirbagCap", leather, 0, -0.001, 0.024, 0.132, 0.102, 0.024, r=0.013, seg=3, parent=wheel_grp)
    # Brushed aluminum horn emblem ring & original A-chevron logo
    add_ring_torus("EmblemRing", chrome, 0, 0.008, 0.0385, 0.021, 0.0018, maj_seg=32, min_seg=8, parent=wheel_grp)
    for s in (-1, 1):
        bevel_box(f"EmblemBar_{s}", chrome, s * 0.0068, 0.008, 0.0395, 0.0046, 0.026, 0.0032, r=0.001, rot=(0, 0, s * 0.50), parent=wheel_grp)

    # Save blend source for inspection/editing
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "Cockpit.blend"))

    # Render an EEVEE preview from the exact driver eye camera for visual QA before Three.js import!
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.world = bpy.data.worlds.new("QAWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.38, 0.44, 0.52, 1.0)
    bg.inputs["Strength"].default_value = 0.8
    # Soft studio key light simulating overcast daylight through windshield
    sun_data = bpy.data.lights.new("Sun", type="SUN")
    sun_data.energy = 2.6
    sun_obj = bpy.data.objects.new("Sun", sun_data)
    scene.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = Euler((0.9, -0.35, -0.5), "XYZ")
    # Fill light from rear-left cabin window
    fill_data = bpy.data.lights.new("Fill", type="AREA")
    fill_data.energy = 18.0
    fill_data.size = 1.6
    fill_obj = bpy.data.objects.new("Fill", fill_data)
    scene.collection.objects.link(fill_obj)
    fill_obj.location = xyz(-0.9, 0.25, 0.45)
    fill_obj.rotation_euler = Euler((1.2, 0.0, -0.9), "XYZ")
    # Camera matching Three.js PerspectiveCamera(fov=64 deg VERTICAL, 16:9) pitched down slightly
    cam_data = bpy.data.cameras.new("DriverEye")
    cam_data.sensor_fit = "VERTICAL"
    cam_data.lens_unit = "FOV"
    cam_data.angle = 64 * pi / 180
    cam_data.clip_start = 0.015
    cam_obj = bpy.data.objects.new("DriverEye", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = xyz(0.0, 0.0, 0.0)
    cam_obj.rotation_euler = Euler((pi / 2 - 0.42, 0.0, 0.0), "XYZ")
    scene.camera = cam_obj
    scene.render.filepath = str(qa_dir / "blender-cockpit-ref.png")
    bpy.ops.render.render(write_still=True)

    # Remove QA lights/cam before exporting GLB
    for tmp in (sun_obj, fill_obj, cam_obj):
        bpy.data.objects.remove(tmp, do_unlink=True)

    # Merge static meshes by material for low draw calls (keeping Wheel pivot intact!)
    def join_children_by_mat(root_obj, target_parent):
        for m in list(bpy.data.materials):
            objs = [o for o in list(bpy.context.scene.objects) if o.type == "MESH" and o.active_material == m and o.parent == root_obj]
            if not objs:
                continue
            bpy.ops.object.select_all(action="DESELECT")
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            if len(objs) > 1:
                bpy.ops.object.join()
            joined = bpy.context.view_layer.objects.active
            if joined.parent != target_parent:
                mw = joined.matrix_world.copy()
                joined.parent = target_parent
                joined.matrix_world = mw

    # Collapse intermediate mount empties into static root or Wheel pivot before exporting.
    bpy.ops.object.select_all(action="DESELECT")
    for o in list(bpy.context.scene.objects):
        if o.type == "MESH":
            # Reparent everything under Wheel directly to Wheel, everything else to scene root
            cur = o.parent
            under_wheel = False
            while cur is not None:
                if cur == wheel_grp:
                    under_wheel = True
                    break
                cur = cur.parent
            mw = o.matrix_world.copy()
            o.parent = wheel_grp if under_wheel else None
            o.matrix_world = mw
    join_children_by_mat(None, None)
    join_children_by_mat(wheel_grp, wheel_grp)

    # Assign clean metric box-projected UVs strictly inside [0, 1] so Meshopt quantizes TEXCOORD_0 cleanly.
    # Physical tile density is multiplied in Three.js via texture.repeat (8x), giving identical crisp micro-grain.
    uv_scale = 0.5
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        me = o.data
        uv_layer = me.uv_layers.new(name="UVMap")
        verts = me.vertices
        # Shift each object's UV bounds cleanly into [0, 1] range while preserving uniform metric scale
        raw_uvs = {}
        for poly in me.polygons:
            n = poly.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for li in poly.loop_indices:
                v = verts[me.loops[li].vertex_index].co
                if az >= ax and az >= ay:
                    raw_uvs[li] = (v.x * uv_scale, v.y * uv_scale)
                elif ax >= ay:
                    raw_uvs[li] = (v.y * uv_scale, v.z * uv_scale)
                else:
                    raw_uvs[li] = (v.x * uv_scale, v.z * uv_scale)
        us = [p[0] for p in raw_uvs.values()]
        vs = [p[1] for p in raw_uvs.values()]
        min_u, max_u = min(us), max(us)
        min_v, max_v = min(vs), max(vs)
        span_u = max(1e-5, max_u - min_u)
        span_v = max(1e-5, max_v - min_v)
        scale_u = 1.0 / max(1.0, span_u)
        scale_v = 1.0 / max(1.0, span_v)
        # Keep uniform isotropic scaling when clamping big objects into [0, 1]
        s_iso = min(scale_u, scale_v)
        for li, (u, v) in raw_uvs.items():
            uv_layer.data[li].uv = (
                max(0.0, min(1.0, (u - min_u) * s_iso)),
                max(0.0, min(1.0, (v - min_v) * s_iso)),
            )

    # Export Cockpit.glb preserving the `Wheel` pivot node and TEXCOORD_0 cleanly!
    bpy.ops.export_scene.gltf(
        filepath=str(out / "Cockpit.glb"),
        export_format="GLB",
        export_yup=True,
        export_texcoords=True,
        export_animations=False,
    )
    raw = (out / "Cockpit.glb").read_bytes()
    doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
    tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
    print(f"Cockpit.glb: {len(doc['meshes'])} meshes, {tris} triangles, {len(raw)} bytes")


build_cockpit()
