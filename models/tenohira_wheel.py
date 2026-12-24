"""Sculpted 2002-2004 JDM 3-spoke leather sports steering wheel (S15-inspired proportions).
Built for live Blender 5.3 authoring and exact compatibility with driver.ts IK hand grip anchors.
Includes solid tapered spokes, brushed satin-silver spoke inserts, crimson inner baseball stitch,
round central emblem ring, and smooth contoured airbag pad.
"""
import bpy
import bmesh
from math import sin, cos, pi, exp, atan2


def build(E, wh):
    mat = E["make_mat"]
    mesh = E["add_mesh"]
    loft = E["loft_rings"]
    tube = E["sweep_tube"]
    ring_torus = E["add_ring_torus"]

    for o in list(wh.children_recursive):
        if o.type == "MESH":
            bpy.data.objects.remove(o, do_unlink=True)

    leather = mat("Wheel worn hide", (44, 45, 48), 0.48, 0.03)
    grip = mat("Wheel side hide", (36, 37, 40), 0.56, 0.02)
    urethane = mat("Wheel horn urethane", (40, 42, 46), 0.58, 0.02)
    reveal = mat("Wheel graphite reveal", (16, 17, 19), 0.88, 0.0)
    thread = mat("Wheel crimson stitch", (168, 38, 30), 0.72, 0.0)
    satin = mat("Wheel spoke satin", (156, 162, 168), 0.28, 0.78)
    chrome = mat("Wheel emblem chrome", (212, 218, 224), 0.18, 0.90)
    emblem_bg = mat("Wheel emblem bg", (18, 20, 24), 0.25, 0.15)

    # 356 mm diameter sculpted leather rim with ergonomic thumb swells at 9:30 / 2:30
    N = 160
    M = 22

    def wrap(a):
        return atan2(sin(a), cos(a))

    def sample(a, b):
        c, s = cos(a), sin(a)
        cb, sb = cos(b), sin(b)
        shoulder = sum(exp(-((wrap(a - k) / 0.21) ** 2)) for k in [0.33, pi - 0.33])
        dip = sum(exp(-((wrap(a - k) / 0.024) ** 2)) for k in [0.68, pi - 0.68, pi + 0.46, 2 * pi - 0.46])
        thick = 0.0172 + 0.0014 * abs(c) ** 3 - 0.0007 * dip + 0.0018 * shoulder
        thumb = -0.0052 * shoulder * max(0.0, -cb) ** 2
        r = 0.178 + thick * cb + thumb
        return (
            r * c,
            (r - 0.0015) * s - 0.001,
            -0.004 + 0.002 * s + (0.0188 + 0.0014 * abs(c) ** 4 - 0.0007 * dip) * sb + 0.0022 * shoulder,
        )

    vs = [sample(2 * pi * i / N, 2 * pi * j / M) for i in range(N) for j in range(M)]
    fs = [
        (i * M + j, ((i + 1) % N) * M + j, ((i + 1) % N) * M + (j + 1) % M, i * M + (j + 1) % M)
        for i in range(N)
        for j in range(M)
    ]
    rim = mesh("Wheel continuous wrapped grip", leather, vs, fs, parent=wh)
    rim.data.materials.append(grip)
    for po in rim.data.polygons:
        a = 2 * pi * (po.index // M + 0.5) / N
        if abs(wrap(a)) < (0.68 if sin(a) > 0.0 else 0.46) or abs(wrap(a - pi)) < (0.68 if sin(a) > 0.0 else 0.46):
            po.material_index = 1

    # Subtle leather panel join seams at 4 diagonal stations
    for a in [0.68, pi - 0.68, pi + 0.46, 2 * pi - 0.46]:
        tube(
            "Bound diagonal wheel hide joint",
            reveal,
            [sample(a + 0.022 * sin(b), b) for b in [2 * pi * j / 28 for j in range(29)]],
            0.0007,
            sides=6,
            parent=wh,
        )

    # Iconic S15 crimson baseball stitching along inner visible edge
    for k in range(104):
        a = 2 * pi * k / 104
        d = 0.032
        tube(
            "Inner grip crimson stitch",
            thread,
            [sample(a, 2.58), sample(a + d * 0.5, 2.48), sample(a + d, 2.66)],
            0.00085,
            sides=5,
            parent=wh,
        )

    def smooth(out):
        n = len(out)
        return [
            tuple(
                0.5
                * (
                    2 * p1
                    + (-p0 + p2) * t
                    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                    + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t
                )
                for p0, p1, p2, p3 in zip(*[out[(i + j) % n] for j in (-1, 0, 1, 2)])
            )
            for i in range(n)
            for t in (0, 0.25, 0.5, 0.75)
        ]

    def solid(name, m, out, stack):
        out = smooth(out)
        cx = sum(p[0] for p in out) / len(out)
        cy = sum(p[1] for p in out) / len(out)
        ob = loft(
            name,
            m,
            [[(cx + (x - cx) * sx, cy + (y - cy) * sy, z) for x, y in out] for sx, sy, z in stack],
            wh,
        )
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(ob.data)
        bm.free()
        return ob

    # Solid wide 9-o'clock & 3-o'clock horizontal sculpted spokes with brushed silver trim cuffs
    for sign in (-1, 1):
        out = [
            (sign * x, y)
            for x, y in [
                (0.068, 0.036),
                (0.112, 0.038),
                (0.150, 0.044),
                (0.172, 0.048),
                (0.176, 0.012),
                (0.156, -0.008),
                (0.120, -0.016),
                (0.072, -0.032),
            ]
        ]
        solid(
            f"WheelSideSpoke_{sign}",
            urethane,
            out,
            [(0.92, 0.85, -0.021), (1.0, 1.0, -0.008), (1.0, 0.98, 0.006), (0.94, 0.90, 0.015), (0.80, 0.76, 0.018)],
        )
        # Signature brushed-silver cuff wrap on each side spoke (just like S15 reference!)
        cuff = [
            (sign * x, y)
            for x, y in [
                (0.102, 0.036),
                (0.138, 0.039),
                (0.141, -0.006),
                (0.105, -0.014),
            ]
        ]
        solid(
            f"WheelSilverCuff_{sign}",
            satin,
            cuff,
            [(0.97, 0.96, -0.005), (1.01, 1.01, 0.008), (0.99, 0.99, 0.0185), (0.90, 0.88, 0.0205)],
        )

    # Solid central tapered 6-o'clock bottom spoke (authentic S15 Y-shield center spoke, NO hollow split fork!)
    bottom = [
        (-0.048, -0.044),
        (-0.034, -0.102),
        (-0.036, -0.154),
        (-0.024, -0.171),
        (0.0, -0.173),
        (0.024, -0.171),
        (0.036, -0.154),
        (0.034, -0.102),
        (0.048, -0.044),
        (0.0, -0.030),
    ]
    solid(
        "WheelBottomSpoke",
        urethane,
        bottom,
        [(0.92, 0.95, -0.020), (1.0, 1.0, -0.008), (0.99, 0.99, 0.008), (0.93, 0.94, 0.0155), (0.78, 0.82, 0.018)],
    )
    # Recessed lower seam line accent
    bot_accent = [(-0.016, -0.128), (-0.015, -0.148), (0.015, -0.148), (0.016, -0.128)]
    solid("WheelBottomIndent", reveal, bot_accent, [(1.0, 1.0, 0.0145), (0.92, 0.92, 0.0175)])

    # Contoured shield airbag pad wrapping cleanly into all 3 spokes
    pad = [
        (-0.098, 0.026),
        (-0.086, 0.050),
        (-0.052, 0.062),
        (0.0, 0.066),
        (0.052, 0.062),
        (0.086, 0.050),
        (0.098, 0.026),
        (0.092, -0.008),
        (0.068, -0.036),
        (0.044, -0.066),
        (0.0, -0.078),
        (-0.044, -0.066),
        (-0.068, -0.036),
        (-0.092, -0.008),
    ]
    solid(
        "Isolated airbag module reveal",
        reveal,
        pad,
        [(0.96, 0.96, -0.021), (1.0, 1.0, 0.006), (1.006, 0.996, 0.013), (0.97, 0.96, 0.019)],
    )
    solid(
        "Embossed horn cushion",
        urethane,
        pad,
        [
            (0.955, 0.945, 0.013),
            (0.972, 0.962, 0.019),
            (0.945, 0.925, 0.027),
            (0.87, 0.85, 0.035),
            (0.71, 0.69, 0.040),
            (0.46, 0.44, 0.0435),
            (0.18, 0.17, 0.0445),
        ],
    )

    # Crisp circular horn emblem bezel (dark disc + chrome outer ring + original crimson/silver lightning-pass glyph)
    disc_pts = [(0.024 * cos(2 * pi * i / 36), 0.024 * sin(2 * pi * i / 36) + 0.006) for i in range(36)]
    loft(
        "EmblemDisc",
        emblem_bg,
        [[(x, y, 0.039) for x, y in disc_pts], [(x * 0.96, y, 0.0455) for x, y in disc_pts]],
        wh,
        closed_caps=True,
    )
    ring_torus("EmblemChromeRing", chrome, 0, 0.006, 0.0455, 0.0245, 0.0020, maj_seg=36, min_seg=10, parent=wh)
    # Original stylized "Tōge switchback" S-bolt emblem in brushed chrome + subtle crimson highlight
    tube(
        "EmblemGlyph",
        chrome,
        [
            (0.004, 0.021, 0.0468),
            (-0.006, 0.008, 0.0472),
            (0.005, 0.005, 0.0472),
            (-0.004, -0.009, 0.0468),
        ],
        0.0022,
        sides=8,
        parent=wh,
    )
    tube(
        "EmblemGlyphCore",
        thread,
        [
            (0.002, 0.017, 0.0480),
            (-0.003, 0.008, 0.0483),
            (0.003, 0.005, 0.0483),
            (-0.002, -0.006, 0.0480),
        ],
        0.0009,
        sides=6,
        parent=wh,
    )
    # Subtle parting seams between airbag pad & side spokes
    for s in (-1, 1):
        tube(
            f"HornSeam_{s}",
            reveal,
            [(s * 0.095, 0.020, 0.015), (s * 0.102, 0.032, 0.0185), (s * 0.102, -0.008, 0.017)],
            0.0009,
            sides=5,
            parent=wh,
        )
