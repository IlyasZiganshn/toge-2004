"""Anatomically sculpted late-90s/early-2000s Japanese motorsport driving glove & sleeve.
Authored in metres at the right-hand steering wheel rim grip origin:
- (0, 0, 0) sits at the center of the wheel rim tube (r ~ 0.0184 m, axis along +Y).
- +X faces outward from wheel hub, +Z faces back toward the driver's shoulder.
- Mirrored (-1, 1, 1) at runtime for the left hand.
Run with: .venv/Scripts/python.exe models/driver.py
"""
from math import pi, sin, cos, exp
from pathlib import Path
import json, struct
import bpy
from mathutils import Vector, Euler

out = Path(__file__).resolve().parent
qa_dir = out.parent / "qa"
qa_dir.mkdir(exist_ok=True)


def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for pool in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(pool):
            pool.remove(item)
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
    skin = make_mat("ExposedSkin", (181,126,99),rough=.60)
    nail = make_mat("NaturalNail", (182,139,127),rough=.47)
    suede = make_mat("GloveSuede", (22, 23, 27), rough=0.86, metal=0.0)
    accent = make_mat("GloveAccent", (57, 48, 45), rough=0.68, metal=0.02)
    knuckle = make_mat("GloveKnuckle", (48, 46, 42), rough=0.72, metal=0.0)
    stitch = make_mat("GloveStitch", (102, 92, 79), rough=0.78, metal=0.0)
    jacket = make_mat("DriverJacket", (68, 75, 73), rough=0.94, metal=0.0)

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
    ], [0.0011, 0.0052, 0.0056, 0.0052, 0.0015], sides=14, aspect_y=0.72, parent=glove_grp)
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
        # Summer fingerless driving glove: the proximal leather crown ends before
        # the distal knuckle. Short rolled welt, bare fingertip and a separate nail.
        pts[5]=(pts[5][0],pts[5][1]+.0007*idx,pts[5][2]);stop=tuple((pts[2][q]+pts[3][q])*.5 for q in range(3))
        sweep_tapered(f"FingerLeather_{idx}",leather,pts[:3]+[stop],rads[:3]+[fr*1.02],sides=16,parent=glove_grp)
        sweep_tapered(f"FingerBind_{idx}",suede,[tuple(.66*a+.34*b for a,b in zip(pts[2],stop)),stop], [fr*1.061,fr*1.046],sides=16,parent=glove_grp)
        finger=sweep_tapered(f"FingerSkin_{idx}",skin,[stop]+pts[3:],[fr*.94]+[q*.91 for q in rads[3:]],sides=16,parent=glove_grp)
        # Dorsal face of the distal phalanx is oriented toward the palm's inner X.
        end=Vector(pts[-1]);prev=Vector(pts[-2]);start=end.lerp(prev,.92);topoff=Vector((-.0062,0,0))
        sweep_tapered(f"Nail_{idx}",nail,[tuple(start+topoff),tuple(start.lerp(end,.56)+topoff),tuple(end+topoff*.87)], [fr*.30,fr*.47,fr*.28],sides=12,parent=glove_grp,aspect_y=.36)
        # Blendshape loosens the distal grip by 8–15 mm before a hand leaves the rim.
        for ob in (finger,bpy.data.objects[f"Nail_{idx}"]):
            ob.shape_key_add(name='Basis');rel=ob.shape_key_add(name='Release')
            for v in rel.data:
                iy=v.co.y;ix=v.co.x;t=max(0,min(1,(-ix+.013)/.038))
                v.co.x-=.006*t;v.co.y+=.015*t;v.co.z+=.0012*(idx-1.5)*t
        # Inner suede finger grip pad
        g_pts = [
            (0.024, fy - 0.001, 0.008),
            (0.022, fy, -0.007),
            (0.013, fy, -0.018),
            (-0.003, fy, -0.021),
        ]
        sweep_tapered(f"FingerGrip_{idx}", suede, g_pts[:2], [fr*.57,fr*.51], sides=10,parent=glove_grp)
        # Subtle racing finger rib seam between fingers
        if idx < 3:
            sweep_tapered(f"FingerSeam_{idx}", accent, [
                (0.034, fy - 0.011, 0.018),
                (0.031, fy - 0.011, -0.001),
                (0.024, fy - 0.011, -0.014),
            ], 0.0012, sides=6, parent=glove_grp)

    # 3. Radial thenar eminence, oblique web, bare articulated thumb.
    # Distal pulp and flattened nail have a broad oblique pad, not a parallel fifth finger.
    sweep_tapered("Thumb web and thenar leather",suede,
        [(.022,-.014,.064),(.013,-.006,.051),(.005,.002,.044),(-.006,.011,.031),(-.014,.021,.025)],
        [.008,.018,.020,.016,.012],sides=22,aspect_y=.80,parent=glove_grp)
    sweep_tapered("Rolled thumb binding",leather,[(-.010,.016,.032),(-.013,.020,.027),(-.016,.023,.023)],[.013,.014,.013],sides=20,parent=glove_grp)
    thumb=sweep_tapered("Thumb skin",skin,[(-.014,.020,.027),(-.018,.025,.020),(-.023,.030,.014),(-.0255,.034,.008),(-.025,.037,.001),(-.0235,.038,-.003)],
        [.012,.0124,.0111,.0107,.0088,.0042],sides=20,aspect_y=.78,parent=glove_grp)
    thn=sweep_tapered("Thumbnail crescent",nail,[(-.031,.030,.012),(-.033,.033,.008),(-.0332,.036,.002),(-.031,.037,.000)],
        [.0044,.0062,.0058,.0030],sides=14,aspect_y=.32,parent=glove_grp)
    for ob in (thumb,thn):
        ob.shape_key_add(name="Basis");r=ob.shape_key_add(name="Release")
        for v in r.data:
            t=max(0,min(1,(v.co.z-.020)/.019));v.co.x-=.009*t;v.co.z+=.009*t;v.co.y-=.005*t
    # Shallow separate metacarpal ridges beneath the hide, terminating in the
    # back smaller knuckle valleys. Each has its own proximal orientation.
    for i,fy in enumerate([.030,.009,-.009,-.026]):
        sweep_tapered("Dorsal hide relief",leather,
          [(.037,fy,.028),(.041,fy*.84-.005,.035),(.040,fy*.63-.009,.053),(.040,fy*.39-.016,.068),(.037,fy*.22-.020,.078)],
          [.002,.0053 if i<2 else .0042,.0041,.0029,.0007],sides=13,aspect_y=.60,parent=glove_grp)
    # Punch perforations in a restrained three-row black leather grip panel:
    # recessed very dark mouths, no bright ornamental racing armour.
    for i,j in [(i,j) for i in range(3) for j in range(5)]:
        y=-.019+i*.010-j*.001;z=.041+j*.005
        sweep_tapered("Inset pores",suede,[(.0415,y,z),(.0422,y,z)],[.0011,.00084],sides=7,parent=glove_grp)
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

    loft_sections("Wrist skin",skin,[(.096,.018,-.032,.026,.030),(.106,.018,-.036,.026,.031),(.112,.018,-.037,.025,.029),(.115,.018,-.037,.020,.023),(.118,.018,-.037,.011,.013),(.119,.018,-.037,.001,.001)],sides=24,parent=glove_grp)
    # Woven unbranded cuff and its two radial stitched hems.
    for z in (.084,.087):loft_sections("Cuff stitching",stitch,[(z,.018,-.032,.031,.040),(z+.0007,.018,-.032,.031,.040)],sides=32,parent=glove_grp)
    # 5. Separate Sleeve mesh (unit length 0.34 m along +Z so driver.ts stretches wrist -> elbow cleanly!)
    # Cut-and-sewn lightweight charcoal twill: cuff and compressed diagonals at elbow.
    # Main axis is measured, not a cylinder scaled to whichever wrist position is requested.
    from math import exp
    rn=72;ns=56
    def profile(z,a):
        t=z/.34;wid=.034+.024*sin(min(1,t*1.3)*pi/2);dep=.033+.018*sin(min(1,t*1.35)*pi/2)
        if z<.033:wid=.033+.003*t;dep=.034
        base=1;zz=z
        # Uneven opposing folds from the compressed elbow and rolled cuff, not equal corrugation.
        for pos,am,tilt,arc,phase in [(.056,.0041,.012,1,0),(.079,.003,.018,2,1.2),(.151,.0028,.028,1,-.9),(.227,.0065,.034,1,1.4),(.248,.005,.025,2,1.1),(.273,.0068,.042,1,-.55),(.301,.0051,.026,2,-.9),(.326,.003,.014,1,.3)]:
            k=(z-pos-tilt*cos(arc*a+phase));blend=.25+.75*(.5+.5*cos(a-phase))**1.2
            crest=exp(-(k/.006)**2);trough=exp(-((k+.008)/.007)**2);q=am*blend*(crest-.61*trough);wid+=q;dep+=q*.88;zz+=q*.28
        if z<.038:wid+=.0007*cos(a*38);dep+=.0007*cos(a*38)
        return (.002*sin(3*t)+wid*cos(a),-.002*sin(5*t)+dep*sin(a),zz)
    vs=[];fs=[]
    for i in range(rn):
        z=-.006+.346*i/(rn-1)
        for j in range(ns):
            vs.append(profile(z,2*pi*j/ns))
            if i:
                l=(i-1)*ns+j;m=(i-1)*ns+(j+1)%ns
                fs.append((l,m,m+ns,l+ns))
    fs.append(tuple(reversed(range(ns))));fs.append(tuple(range((rn-1)*ns,rn*ns)))
    sleeve_obj=add_mesh("Sleeve",jacket,vs,fs);surface=make_mat('SleeveCuff',(50,54,52),.97)
    sleeve_obj.data.materials.append(surface)
    for f in list(sleeve_obj.data.polygons)[:(rn-1)*ns]:
        if (f.index//ns)*.34/(rn-1)<.034:f.material_index=1
    # Use proper cylindrical UVs so the diagonal woven grain follows each panel, not tri-planar projections.
    layer=sleeve_obj.data.uv_layers.new(name='UVMap')
    for f in sleeve_obj.data.polygons:
        for li in f.loop_indices:
            vi=sleeve_obj.data.loops[li].vertex_index;i,j=divmod(vi,ns)
            u=j/ns
            if len(f.vertices)==4 and f.index%ns==ns-1 and j==0:u=1
            layer.data[li].uv=(u,i/(rn-1))
    # Coverstitch on the outside and two understated corded cuff hems, following folds.
    trim=make_mat('SleeveSeam',(80,84,78),.94)
    for aa in [1.18,1.22]:
        pts=[profile(.036+i*.298/40,aa+.18*sin(i*.063)) for i in range(41)]
        sweep_tapered('Felled seam',trim,pts,.00076,sides=7,parent=sleeve_obj)
    for z in [.031,.0355]:
        pts=[profile(z,2*pi*i/64) for i in range(65)]
        sweep_tapered('Cuff binding',surface,pts,.0012,sides=7,parent=sleeve_obj)

    import sys, importlib
    sys.path.insert(0,str(out))
    import tenohira
    importlib.reload(tenohira)
    tenohira.sculpt(globals(),glove_grp)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "Driver.blend"))

    # Join Glove children by material & assign clean [0, 1] UVs
    for m in list(bpy.data.materials):
        objs = [o for o in list(bpy.context.scene.objects) if o.type == "MESH" and o.parent == glove_grp and o.active_material == m]
        if not objs:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs)>1 and not any(o.data.shape_keys for o in objs):
            bpy.ops.object.join()
        for obj in [o for o in bpy.context.scene.objects if o.type=="MESH" and o.parent==glove_grp and o.active_material==m]:
            assign_unit_uvs(obj)
    for child in sleeve_obj.children:assign_unit_uvs(child)

    bpy.ops.export_scene.gltf(
        filepath=str(out / "Driver.glb"),
        export_format="GLB",
        export_yup=True,
        export_texcoords=True,
        export_vertex_color="ACTIVE",
        export_animations=False,
    )
    raw = (out / "Driver.glb").read_bytes()
    doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
    tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for mesh in doc["meshes"] for p in mesh["primitives"])
    print(f"Driver.glb: {len(doc['meshes'])} meshes, {tris} triangles, {len(raw)} bytes")


build_driver()
