"""Anatomically sculpted late-90s/early-2000s Japanese motorsport driving glove & sleeve.
Authored in metres at the right-hand steering wheel rim grip origin:
- (0, 0, 0) sits at the center of the wheel rim tube (r ~ 0.0184 m, axis along +Y).
- +X faces outward from wheel hub, +Z faces back toward the driver's shoulder.
- Mirrored (-1, 1, 1) at runtime for the left hand.
Run with: .venv/Scripts/python.exe models/driver.py
"""
from math import pi, sin, cos
from pathlib import Path
import json, struct
import bpy
from mathutils import Vector, Euler

out = Path(__file__).resolve().parent
qa_dir = out.parent / "qa"
qa_dir.mkdir(exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def make_mat(name, rgb, rough=0.62, metal=0.0):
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


def add_mesh(name, mat, verts, faces, parent=None, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata([xyz(*p) for p in verts], [], faces)
    data.update()
    assert not data.validate(), f"Mesh validation failed: {name}"
    data.materials.append(mat)
    for p in data.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)
    if parent is not None:
        o.parent = parent
    return o


def loft_sections(name, mat, rows, sides=24, folds=0.0, parent=None, closed_caps=True):
    """rows: list of (z, cx, cy, rx, ry) in metres."""
    vs, fs = [], []
    nrows = len(rows)
    for i, (z, cx, cy, rx, ry) in enumerate(rows):
        env = sin(i * pi / max(1, nrows - 1))
        for j in range(sides):
            a = 2 * pi * j / sides
            f = 1.0 + folds * env * (0.55 * sin(6 * a + i * 0.45) + 0.45 * sin(3 * a - i * 0.7))
            crinkle = folds * env * 0.002 * sin(3 * a + i * 0.35)
            vs.append((cx + rx * cos(a) * f, cy + ry * sin(a) * f, z + crinkle))
            if i:
                p = (i - 1) * sides + j
                q = (i - 1) * sides + (j + 1) % sides
                fs.append((p, q, p + sides, p + sides)) if False else fs.append((p, q, q + sides, p + sides))
    if closed_caps:
        fs.append(tuple(reversed(range(sides))))
        fs.append(tuple(range((nrows - 1) * sides, nrows * sides)))
    return add_mesh(name, mat, vs, fs, parent=parent, smooth=True)


def sweep_tapered(name, mat, pts, radii, sides=14, parent=None, closed_caps=True, aspect_y=1.0):
    vs, fs = [], []
    pvecs = [Vector(p) for p in pts]
    n = len(pvecs)
    last_u = None
    for j in range(n):
        t = (pvecs[min(j + 1, n - 1)] - pvecs[max(0, j - 1)]).normalized()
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
            pt = pvecs[j] + r * (u * cos(a) * aspect_y + v * sin(a))
            vs.append((pt.x, pt.y, pt.z))
    for j in range(n - 1):
        for i in range(sides):
            inext = (i + 1) % sides
            fs.append((j * sides + i, j * sides + inext, (j + 1) * sides + inext, (j + 1) * sides + i))
    if closed_caps:
        fs.append(tuple(reversed(range(sides))))
        fs.append(tuple(range((n - 1) * sides, n * sides)))
    return add_mesh(name, mat, vs, fs, parent=parent, smooth=True)


def assign_unit_uvs(obj):
    me = obj.data
    uv_layer = me.uv_layers.new(name="UVMap")
    verts = me.vertices
    raw = {}
    for poly in me.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = verts[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                raw[li] = (v.x, v.y)
            elif ax >= ay:
                raw[li] = (v.y, v.z)
            else:
                raw[li] = (v.x, v.z)
    us = [p[0] for p in raw.values()]
    vs = [p[1] for p in raw.values()]
    mu, mv = min(us), min(vs)
    span = max(1e-5, max(max(us) - mu, max(vs) - mv))
    for li, (u, v) in raw.items():
        uv_layer.data[li].uv = (max(0.0, min(1.0, (u - mu) / span)), max(0.0, min(1.0, (v - mv) / span)))


def build_driver():
    reset_scene()
    leather = make_mat("GloveLeather", (36, 37, 43), rough=0.58, metal=0.04)
    suede = make_mat("GloveSuede", (22, 23, 27), rough=0.86, metal=0.0)
    accent = make_mat("GloveAccent", (138, 34, 26), rough=0.56, metal=0.02)
    knuckle = make_mat("GloveKnuckle", (48, 50, 56), rough=0.34, metal=0.22)
    stitch = make_mat("GloveStitch", (166, 148, 118), rough=0.78, metal=0.0)
    jacket = make_mat("DriverJacket", (30, 34, 42), rough=0.90, metal=0.0)

    glove_grp = bpy.data.objects.new("Glove", None)
    bpy.context.collection.objects.link(glove_grp)

    # 1. Anatomically contoured palm & back-of-hand (metacarpals curving softly around rim side)
    loft_sections("PalmBody", leather, [
        (0.000, 0.026, -0.002, 0.008, 0.032),
        (0.012, 0.030, -0.003, 0.012, 0.044),
        (0.026, 0.026, -0.005, 0.018, 0.046),
        (0.042, 0.020, -0.009, 0.022, 0.043),
        (0.058, 0.017, -0.015, 0.023, 0.040),
        (0.074, 0.017, -0.022, 0.023, 0.038),
        (0.088, 0.017, -0.028, 0.024, 0.036),
        (0.100, 0.018, -0.033, 0.024, 0.034),
    ], sides=24, parent=glove_grp)

    # Suede palm contact pad seated cleanly against outer rim face
    loft_sections("PalmPad", suede, [
        (0.016, 0.016, -0.003, 0.008, 0.038),
        (0.032, 0.013, -0.006, 0.009, 0.036),
        (0.050, 0.010, -0.012, 0.009, 0.032),
        (0.068, 0.009, -0.019, 0.008, 0.028),
    ], sides=18, parent=glove_grp)

    # 2. Four articulated curled fingers hugging the 18.4mm steering wheel rim snugly
    finger_specs = [
        # (y, base_z, radius, bend_in, knuckle_r)
        (0.033, 0.026, 0.0110, 0.000, 0.0115),  # index
        (0.011, 0.028, 0.0114, 0.000, 0.0120),  # middle
        (-0.011, 0.026, 0.0105, 0.002, 0.0110), # ring
        (-0.031, 0.022, 0.0094, 0.005, 0.0098), # pinky
    ]
    # Molded continuous knuckle armor guard arching smoothly over MCP joints (rounded ends, tucked flush)
    sweep_tapered("KnuckleGuard", knuckle, [
        (0.031, 0.035, 0.028),
        (0.035, 0.018, 0.029),
        (0.036, 0.000, 0.028),
        (0.034, -0.018, 0.026),
        (0.029, -0.032, 0.023),
    ], [0.0028, 0.0084, 0.0088, 0.0080, 0.0028], sides=14, aspect_y=0.72, parent=glove_grp)
    for idx, (fy, fz, fr, bi, kr) in enumerate(finger_specs):
        pts = [
            (0.029, fy - 0.004, fz + 0.006),
            (0.030, fy - 0.001, 0.012),
            (0.026, fy, -0.006),
            (0.016, fy, -0.020),
            (-0.003, fy, -0.0255),
            (-0.020 + bi, fy, -0.019),
            (-0.026 + bi, fy, -0.006),
            (-0.024 + bi, fy, 0.002),
        ]
        rads = [fr * 0.90, fr * 1.04, fr * 0.98, fr * 0.94, fr * 0.95, fr * 0.88, fr * 0.82, fr * 0.56]
        sweep_tapered(f"Finger_{idx}", leather, pts, rads, sides=16, parent=glove_grp)
        # Inner suede finger grip pad
        g_pts = [
            (0.024, fy - 0.001, 0.008),
            (0.022, fy, -0.007),
            (0.013, fy, -0.018),
            (-0.003, fy, -0.021),
        ]
        sweep_tapered(f"FingerGrip_{idx}", suede, g_pts, [fr * 0.62, fr * 0.72, fr * 0.70, fr * 0.55], sides=10, parent=glove_grp)
        # Subtle racing finger rib seam between fingers
        if idx < 3:
            sweep_tapered(f"FingerSeam_{idx}", accent, [
                (0.034, fy - 0.011, 0.018),
                (0.031, fy - 0.011, -0.001),
                (0.024, fy - 0.011, -0.014),
            ], 0.0012, sides=6, parent=glove_grp)

    # 3. Reinforced thumb & thenar pad wrapping cleanly around the inner wheel thumb rest
    sweep_tapered("ThenarPad", suede, [
        (0.018, -0.016, 0.062),
        (0.005, -0.006, 0.045),
        (-0.009, 0.008, 0.030),
        (-0.017, 0.019, 0.022),
        (-0.022, 0.030, 0.014),
        (-0.024, 0.037, 0.003),
    ], [0.012, 0.019, 0.018, 0.0155, 0.013, 0.010], sides=14, parent=glove_grp)
    sweep_tapered("ThumbBack", leather, [
        (0.008, 0.007, 0.050),
        (-0.009, 0.021, 0.035),
        (-0.019, 0.027, 0.025),
        (-0.023, 0.035, 0.013),
        (-0.026, 0.039, 0.002),
    ], [0.007, 0.0105, 0.0115, 0.010, 0.0075], sides=12, parent=glove_grp)
    sweep_tapered("ThumbStitch", stitch, [
        (-0.016, 0.008, 0.042),
        (-0.023, 0.018, 0.034),
        (-0.030, 0.027, 0.022),
        (-0.031, 0.034, 0.012),
    ], 0.0008, sides=6, parent=glove_grp)

    # Dorsal racing accent stripe & contrast double stitching hugging leather back flush
    sweep_tapered("HandStripe", accent, [
        (0.032, 0.033, 0.024),
        (0.029, 0.030, 0.039),
        (0.026, 0.022, 0.056),
        (0.025, 0.012, 0.072),
        (0.025, 0.004, 0.086),
    ], 0.0022, sides=8, parent=glove_grp)
    sweep_tapered("HandStitch", stitch, [
        (0.035, 0.029, 0.024),
        (0.032, 0.026, 0.039),
        (0.029, 0.018, 0.056),
        (0.028, 0.008, 0.072),
        (0.028, 0.001, 0.086),
    ], 0.0008, sides=6, parent=glove_grp)

    # 4. Sculpted racing glove cuff, wrist strap & velcro tab (clean snug fit)
    loft_sections("GloveCuff", suede, [
        (0.074, 0.017, -0.023, 0.025, 0.037),
        (0.078, 0.017, -0.025, 0.029, 0.042),
        (0.090, 0.018, -0.030, 0.030, 0.042),
        (0.102, 0.018, -0.035, 0.031, 0.042),
        (0.109, 0.018, -0.039, 0.030, 0.040),
    ], sides=24, parent=glove_grp)
    loft_sections("WristStrap", accent, [
        (0.080, 0.017, -0.026, 0.0312, 0.0434),
        (0.086, 0.017, -0.028, 0.0312, 0.0434),
    ], sides=24, parent=glove_grp)
    loft_sections("CuffPiping", stitch, [
        (0.088, 0.017, -0.029, 0.0315, 0.0436),
        (0.090, 0.017, -0.030, 0.0315, 0.0436),
    ], sides=24, parent=glove_grp)

    # 5. Separate Sleeve mesh (unit length 0.34 m along +Z so driver.ts stretches wrist -> elbow cleanly!)
    sleeve_obj = loft_sections("Sleeve", jacket, [
        (0.000, 0, 0, 0.028, 0.030),
        (0.018, 0, 0, 0.038, 0.042),
        (0.040, 0, 0, 0.044, 0.047),
        (0.080, 0, 0, 0.048, 0.052),
        (0.130, 0, 0, 0.052, 0.056),
        (0.190, 0, 0, 0.055, 0.058),
        (0.255, 0, 0, 0.057, 0.060),
        (0.310, 0, 0, 0.056, 0.057),
        (0.340, 0, 0, 0.054, 0.055),
    ], sides=24, folds=0.045, parent=None)

    bpy.ops.wm.save_as_mainfile(filepath=str(out / "Driver.blend"))

    # Render an EEVEE QA close-up of the glove gripping a mockup rim tube before exporting!
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 720
    scene.world = bpy.data.worlds.new("QAWorld")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.35, 0.40, 0.46, 1.0)
    # Temporary mockup wheel rim segment along Y axis so we inspect exact grip fit!
    rim_mock = sweep_tapered("MockRim", knuckle, [(0, -0.10, 0), (0, 0.10, 0)], 0.0184, sides=16)
    sleeve_obj.location = xyz(0.017, -0.028, 0.075)
    sun = bpy.data.lights.new("Sun", type="SUN")
    sun.energy = 3.0
    sun_o = bpy.data.objects.new("Sun", sun)
    scene.collection.objects.link(sun_o)
    sun_o.rotation_euler = Euler((0.7, 0.3, -0.8), "XYZ")
    cam = bpy.data.cameras.new("Cam")
    cam.lens = 48
    cam_o = bpy.data.objects.new("Cam", cam)
    scene.collection.objects.link(cam_o)
    cam_o.location = xyz(0.16, 0.11, 0.16)
    direction = (xyz(0.01, 0.0, 0.02) - cam_o.location).normalized()
    cam_o.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_o
    scene.render.filepath = str(qa_dir / "blender-driver-ref.png")
    bpy.ops.render.render(write_still=True)

    # Remove mockup rim + QA lights/cam, restore sleeve origin
    for tmp in (rim_mock, sun_o, cam_o):
        bpy.data.objects.remove(tmp, do_unlink=True)
    sleeve_obj.location = (0, 0, 0)

    # Join Glove children by material & assign clean [0, 1] UVs
    for m in list(bpy.data.materials):
        objs = [o for o in list(bpy.context.scene.objects) if o.type == "MESH" and o.parent == glove_grp and o.active_material == m]
        if not objs:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        assign_unit_uvs(bpy.context.view_layer.objects.active)
    assign_unit_uvs(sleeve_obj)

    bpy.ops.export_scene.gltf(
        filepath=str(out / "Driver.glb"),
        export_format="GLB",
        export_yup=True,
        export_texcoords=True,
        export_animations=False,
    )
    raw = (out / "Driver.glb").read_bytes()
    doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
    tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
    print(f"Driver.glb: {len(doc['meshes'])} meshes, {tris} triangles, {len(raw)} bytes")


build_driver()
