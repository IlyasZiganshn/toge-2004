from botany import *
# 1. Cedar.glb: Tall, slender Japanese Sugi cedar trunk + 40 delicate tiered drooping bough cards.
reset_scene()
rnd = Random(101)
bark_mat = make_mat("Tree Bark", (90, 64, 46), 0.94)
needle_mat = make_mat("Tree Needle", (255, 255, 255), 0.86)
bv, bf, bc = [], [], []
trunk_pts = [
    Vector((0.0, -0.06, 0.0)),
    Vector((0.005, 0.24, -0.003)),
    Vector((0.008, 0.50, 0.003)),
    Vector((0.003, 0.76, -0.002)),
    Vector((0.0, 0.96, 0.0)),
]
tube(bv, bf, bc, trunk_pts, [0.036, 0.026, 0.020, 0.012, 0.005], sides=7, ao_lo=0.42, ao_hi=0.86)
add_mesh("Bark", bark_mat, bv, bf, bc)

fv, ff, fc, fuv = [], [], [], []
# 9 conical tiered bough whorls fanning gently outward (horizontal layered Sugi boughs, not hanging curtains).
whorls = [
    (0.24, 6, 0.36, 0.34, 0.018),
    (0.33, 6, 0.33, 0.32, 0.016),
    (0.42, 6, 0.30, 0.30, 0.014),
    (0.51, 5, 0.27, 0.28, 0.012),
    (0.60, 5, 0.24, 0.26, 0.010),
    (0.69, 4, 0.20, 0.24, 0.008),
    (0.77, 4, 0.17, 0.21, 0.006),
    (0.85, 3, 0.13, 0.18, 0.004),
    (0.92, 3, 0.10, 0.14, 0.002),
]
for wi, (wy, count, length, width, droop) in enumerate(whorls):
    ao_b = 0.44 + wi * 0.06
    ao_t = 0.86 + wi * 0.018
    for k in range(count):
        ang = wi * 0.91 + 2 * pi * k / count + rnd.uniform(-0.22, 0.22)
        radial = Vector((cos(ang), 0.16 + rnd.uniform(-0.08, 0.12), sin(ang))).normalized()
        side = Vector((-sin(ang), 0.0, cos(ang))).normalized()
        add_card(fv, ff, fc, fuv,
                 Vector((cos(ang) * 0.014, wy + rnd.uniform(-0.018, 0.018), sin(ang) * 0.014)),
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
