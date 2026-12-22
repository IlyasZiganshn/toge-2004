"""Shared construction tools for Gunma residences."""
from math import cos, sin, pi
import json, struct
from pathlib import Path
from random import Random
import bpy

out = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rnd = Random(2004)


def linear(rgb):
    return tuple(((x / 255 + 0.055) / 1.055) ** 2.4 if x > 10 else x / 3294.6 for x in rgb) + (1.0,)


def mat(name, rgb, rough=0.75, metal=0.0, glow=0.0):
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


plaster = mat("House Plaster", (222, 214, 194), 0.88)
wood = mat("House Cedar", (112, 74, 48), 0.78)
dark_wood = mat("House Beam", (58, 42, 32), 0.80)
tile = mat("House Kawara", (52, 58, 70), 0.48, 0.10)
stone = mat("House Stone", (104, 102, 96), 0.90)
steel = mat("House Steel", (180, 184, 188), 0.44, 0.42)
window = mat("House Window", (255, 206, 128), 0.25, 0.0, 0.95)
dark_glass = mat("House Glass", (42, 52, 62), 0.18, 0.12)

groups = {}


def part(name, m, vertices, faces):
    vs, fs = groups.setdefault((name, m), ([], []))
    base = len(vs)
    vs.extend((x, -z, y) for x, y, z in vertices)
    fs.extend(tuple(base + idx for idx in f) for f in faces)


def box(name, m, x, y, z, w, h, d, pitch=0.0):
    cp, sp = cos(pitch), sin(pitch)
    verts = []
    for i in range(8):
        dx = (0.5 if i & 1 else -0.5) * w
        dy = (0.5 if i & 2 else -0.5) * h
        dz = (0.5 if i & 4 else -0.5) * d
        ry = dy * cp - dz * sp
        rz = dy * sp + dz * cp
        verts.append((x + dx, y + ry, z + rz))
    part(name, m, verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)])
