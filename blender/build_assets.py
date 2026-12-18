"""
Werewolf Village — Reproducible Blender 4.2 Asset & Texture Generator
Run with:
  ~/workspace/world-history-london1675/tools/blender/blender --background --python blender/build_assets.py

Outputs:
  - assets/textures/*.png  (Cycles-baked procedural albedo, normal, roughness maps)
  - blender/*.blend        (Source .blend files per asset)
  - assets/*.glb           (glTF 2.0 binary assets)
  - assets/asset_manifest.json
"""

import os
import sys
import json
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BLENDER_DIR = os.path.join(ROOT_DIR, "blender")
ASSETS_DIR = os.path.join(ROOT_DIR, "assets")
TEX_DIR = os.path.join(ASSETS_DIR, "textures")

os.makedirs(BLENDER_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)

TEX_KINDS = ["wood", "plaster", "slate", "stone", "cobble", "bark", "foliage", "fur", "grass", "dirt", "fabric"]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)


def link_obj(obj, collection=None):
    if collection is None:
        collection = bpy.context.scene.collection
    if obj.name not in collection.objects:
        collection.objects.link(obj)
    return obj


def make_mesh_obj(name, bm, mat=None, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), smooth=False):
    mesh = bpy.data.meshes.new(name)
    if smooth:
        for f in bm.faces:
            f.smooth = True
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    if mat is not None:
        if isinstance(mat, (list, tuple)):
            for m in mat:
                obj.data.materials.append(m)
        else:
            obj.data.materials.append(mat)
    link_obj(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def set_box_uv(bm, scale=0.5):
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def add_box(bm, center, size, mat_idx=0, bevel=0.0, rot=(0, 0, 0)):
    cx, cy, cz = center
    sx, sy, sz = size
    rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    mat = Matrix.Translation((cx, cy, cz)) @ rot_m @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel,
            segments=1,
            profile=0.5,
            affect='EDGES',
        )
    return verts


def add_cyl(bm, center, r1, r2, depth, segs=12, mat_idx=0, rot=(0, 0, 0), cap_ends=True):
    rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    mat = Matrix.Translation(center) @ rot_m
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
        matrix=mat,
    )
    verts = ret["verts"]
    for f in {f for v in verts for f in v.link_faces}:
        f.material_index = mat_idx
    return verts


def add_sphere(bm, center, radius, u_segs=12, v_segs=8, mat_idx=0, scale=(1, 1, 1), rot=(0, 0, 0)):
    rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    mat = Matrix.Translation(center) @ rot_m @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    ret = bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=radius, matrix=mat)
    verts = ret["verts"]
    for f in {f for v in verts for f in v.link_faces}:
        f.material_index = mat_idx
    return verts


def add_lathe(bm, profile_rz, segs=18, mat_idx=0, center=(0, 0, 0)):
    """Revolve a list of (r, z) points around Z axis."""
    cx, cy, cz = center
    rings = []
    for r, z in profile_rz:
        if r <= 0.0001:
            v = bm.verts.new((cx, cy, cz + z))
            rings.append([v])
        else:
            ring = []
            for i in range(segs):
                a = (i / segs) * math.tau
                ring.append(bm.verts.new((cx + math.cos(a) * r, cy + math.sin(a) * r, cz + z)))
            rings.append(ring)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        if len(r0) == 1 and len(r1) > 1:
            v0 = r0[0]
            for j in range(segs):
                try:
                    f = bm.faces.new((v0, r1[j], r1[(j + 1) % segs]))
                    f.material_index = mat_idx
                except ValueError:
                    pass
        elif len(r1) == 1 and len(r0) > 1:
            v1 = r1[0]
            for j in range(segs):
                try:
                    f = bm.faces.new((r0[(j + 1) % segs], r0[j], v1))
                    f.material_index = mat_idx
                except ValueError:
                    pass
        elif len(r0) > 1 and len(r1) > 1:
            for j in range(segs):
                jn = (j + 1) % segs
                try:
                    f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
                    f.material_index = mat_idx
                except ValueError:
                    pass


def add_prism_roof(bm, center, width, depth, ridge_h, wall_top_z, mat_idx=0, overhang=0.30, slab_t=0.14, ridge_along='Y'):
    cx, cy = center
    hw = width * 0.5 + overhang
    hd = depth * 0.5 + overhang
    z0 = wall_top_z
    z1 = wall_top_z + ridge_h
    t = slab_t

    if ridge_along == 'Y':
        v_fl = bm.verts.new((cx - hw, cy - hd, z0))
        v_fr = bm.verts.new((cx + hw, cy - hd, z0))
        v_bl = bm.verts.new((cx - hw, cy + hd, z0))
        v_br = bm.verts.new((cx + hw, cy + hd, z0))
        v_rf = bm.verts.new((cx, cy - hd, z1))
        v_rb = bm.verts.new((cx, cy + hd, z1))

        v_fl2 = bm.verts.new((cx - hw, cy - hd, z0 - t))
        v_fr2 = bm.verts.new((cx + hw, cy - hd, z0 - t))
        v_bl2 = bm.verts.new((cx - hw, cy + hd, z0 - t))
        v_br2 = bm.verts.new((cx + hw, cy + hd, z0 - t))
        v_rf2 = bm.verts.new((cx, cy - hd, z1 - t))
        v_rb2 = bm.verts.new((cx, cy + hd, z1 - t))
    else:
        v_fl = bm.verts.new((cx - hw, cy + hd, z0))
        v_fr = bm.verts.new((cx - hw, cy - hd, z0))
        v_bl = bm.verts.new((cx + hw, cy + hd, z0))
        v_br = bm.verts.new((cx + hw, cy - hd, z0))
        v_rf = bm.verts.new((cx - hw, cy, z1))
        v_rb = bm.verts.new((cx + hw, cy, z1))

        v_fl2 = bm.verts.new((cx - hw, cy + hd, z0 - t))
        v_fr2 = bm.verts.new((cx - hw, cy - hd, z0 - t))
        v_bl2 = bm.verts.new((cx + hw, cy + hd, z0 - t))
        v_br2 = bm.verts.new((cx + hw, cy - hd, z0 - t))
        v_rf2 = bm.verts.new((cx - hw, cy, z1 - t))
        v_rb2 = bm.verts.new((cx + hw, cy, z1 - t))

    face_defs = [
        (v_fl, v_rf, v_rb, v_bl),
        (v_rf, v_fr, v_br, v_rb),
        (v_bl2, v_rb2, v_rf2, v_fl2),
        (v_rb2, v_br2, v_fr2, v_rf2),
        (v_fl2, v_fl, v_bl, v_bl2),
        (v_fr, v_fr2, v_br2, v_br),
        (v_fl2, v_rf2, v_rf, v_fl),
        (v_rf2, v_fr2, v_fr, v_rf),
        (v_bl, v_rb, v_rb2, v_bl2),
        (v_rb, v_br, v_br2, v_rb2),
    ]
    for fverts in face_defs:
        try:
            f = bm.faces.new(fverts)
            f.material_index = mat_idx
        except ValueError:
            pass


def add_gable_fill(bm, cx, y_pos, width, z0, ridge_h, thickness=0.24, mat_idx=0):
    hw = width * 0.5
    ht = thickness * 0.5
    z1 = z0 + ridge_h
    vf1 = bm.verts.new((cx - hw, y_pos - ht, z0))
    vf2 = bm.verts.new((cx + hw, y_pos - ht, z0))
    vf3 = bm.verts.new((cx, y_pos - ht, z1))
    vb1 = bm.verts.new((cx - hw, y_pos + ht, z0))
    vb2 = bm.verts.new((cx + hw, y_pos + ht, z0))
    vb3 = bm.verts.new((cx, y_pos + ht, z1))
    for fverts in [
        (vf1, vf2, vf3),
        (vb2, vb1, vb3),
        (vf1, vf3, vb3, vb1),
        (vf3, vf2, vb2, vb3),
        (vf2, vf1, vb1, vb2),
    ]:
        try:
            f = bm.faces.new(fverts)
            f.material_index = mat_idx
        except ValueError:
            pass


def count_tris(obj):
    total = 0
    for child in [obj] + list(obj.children_recursive):
        if child.type == 'MESH':
            for poly in child.data.polygons:
                total += max(1, len(poly.vertices) - 2)
    return total


# ---------------------------------------------------------------------------
# 1. CYCLES PROCEDURAL TEXTURE BAKING -> assets/textures/*.png
# ---------------------------------------------------------------------------

def _build_procedural_shader_base(kind):
    mat = bpy.data.materials.new(name=f"Bake_{kind}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

    bump = nt.nodes.new("ShaderNodeBump")
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    if kind == "wood":
        mapping.inputs["Scale"].default_value = (2.0, 10.0, 1.0)
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = 'BANDS'
        wave.bands_direction = 'X'
        wave.inputs["Scale"].default_value = 4.5
        wave.inputs["Distortion"].default_value = 6.5
        wave.inputs["Detail"].default_value = 6.0

        brick_plank = nt.nodes.new("ShaderNodeTexBrick")
        brick_plank.inputs["Scale"].default_value = 3.0
        brick_plank.inputs["Brick Width"].default_value = 0.95
        brick_plank.inputs["Row Height"].default_value = 0.16
        brick_plank.inputs["Mortar Size"].default_value = 0.015
        brick_plank.inputs["Color1"].default_value = (0.34, 0.21, 0.12, 1.0)
        brick_plank.inputs["Color2"].default_value = (0.26, 0.155, 0.085, 1.0)
        brick_plank.inputs["Mortar"].default_value = (0.08, 0.05, 0.03, 1.0)

        nt.links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
        nt.links.new(tex_coord.outputs["UV"], brick_plank.inputs["Vector"])

        mix_c = nt.nodes.new("ShaderNodeMix")
        mix_c.data_type = 'RGBA'
        mix_c.blend_type = 'OVERLAY'
        mix_c.inputs["Factor"].default_value = 0.35
        nt.links.new(brick_plank.outputs["Color"], mix_c.inputs["A"])
        nt.links.new(wave.outputs["Color"], mix_c.inputs["B"])
        nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])

        ramp_r = nt.nodes.new("ShaderNodeValToRGB")
        ramp_r.color_ramp.elements[0].color = (0.50, 0.50, 0.50, 1.0)
        ramp_r.color_ramp.elements[1].color = (0.82, 0.82, 0.82, 1.0)
        nt.links.new(wave.outputs["Fac"], ramp_r.inputs["Fac"])
        nt.links.new(ramp_r.outputs["Color"], bsdf.inputs["Roughness"])

        math_h = nt.nodes.new("ShaderNodeMath")
        math_h.operation = 'MULTIPLY_ADD'
        nt.links.new(brick_plank.outputs["Fac"], math_h.inputs[0])
        math_h.inputs[1].default_value = 0.7
        nt.links.new(wave.outputs["Fac"], math_h.inputs[2])
        bump.inputs["Strength"].default_value = 0.55
        bump.inputs["Distance"].default_value = 0.02
        nt.links.new(math_h.outputs["Value"], bump.inputs["Height"])

    elif kind == "plaster":
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 7.0
        noise.inputs["Detail"].default_value = 8.0
        noise.inputs["Roughness"].default_value = 0.65
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])

        ramp_c = nt.nodes.new("ShaderNodeValToRGB")
        ramp_c.color_ramp.elements[0].position = 0.22
        ramp_c.color_ramp.elements[0].color = (0.55, 0.47, 0.37, 1.0)
        ramp_c.color_ramp.elements[1].position = 0.80
        ramp_c.color_ramp.elements[1].color = (0.78, 0.70, 0.58, 1.0)
        nt.links.new(noise.outputs["Fac"], ramp_c.inputs["Fac"])
        nt.links.new(ramp_c.outputs["Color"], bsdf.inputs["Base Color"])

        ramp_r = nt.nodes.new("ShaderNodeValToRGB")
        ramp_r.color_ramp.elements[0].color = (0.76, 0.76, 0.76, 1.0)
        ramp_r.color_ramp.elements[1].color = (0.95, 0.95, 0.95, 1.0)
        nt.links.new(noise.outputs["Fac"], ramp_r.inputs["Fac"])
        nt.links.new(ramp_r.outputs["Color"], bsdf.inputs["Roughness"])

        bump.inputs["Strength"].default_value = 0.35
        bump.inputs["Distance"].default_value = 0.02
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])

    elif kind == "slate":
        brick = nt.nodes.new("ShaderNodeTexBrick")
        brick.offset = 0.5
        brick.inputs["Scale"].default_value = 7.5
        brick.inputs["Brick Width"].default_value = 0.38
        brick.inputs["Row Height"].default_value = 0.24
        brick.inputs["Mortar Size"].default_value = 0.025
        brick.inputs["Color1"].default_value = (0.16, 0.16, 0.19, 1.0)
        brick.inputs["Color2"].default_value = (0.26, 0.25, 0.28, 1.0)
        brick.inputs["Mortar"].default_value = (0.06, 0.05, 0.05, 1.0)
        nt.links.new(mapping.outputs["Vector"], brick.inputs["Vector"])
        nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.62
        bump.inputs["Strength"].default_value = 0.65
        bump.inputs["Distance"].default_value = 0.025
        nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])

    elif kind in ("stone", "cobble"):
        scale = 6.5 if kind == "stone" else 10.5
        vor = nt.nodes.new("ShaderNodeTexVoronoi")
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs["Scale"].default_value = scale
        vor.inputs["Randomness"].default_value = 0.75

        vor_col = nt.nodes.new("ShaderNodeTexVoronoi")
        vor_col.feature = 'F1'
        vor_col.inputs["Scale"].default_value = scale
        vor_col.inputs["Randomness"].default_value = 0.75

        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 24.0
        noise.inputs["Detail"].default_value = 8.0

        nt.links.new(mapping.outputs["Vector"], vor.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], vor_col.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])

        edge_ramp = nt.nodes.new("ShaderNodeValToRGB")
        edge_ramp.color_ramp.elements[0].position = 0.04
        edge_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        edge_ramp.color_ramp.elements[1].position = 0.16
        edge_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        nt.links.new(vor.outputs["Distance"], edge_ramp.inputs["Fac"])

        # Per-stone flat hue via Color output -> RGBToBW -> ColorRamp
        bw = nt.nodes.new("ShaderNodeRGBToBW")
        nt.links.new(vor_col.outputs["Color"], bw.inputs["Color"])

        stone_ramp = nt.nodes.new("ShaderNodeValToRGB")
        if kind == "stone":
            stone_ramp.color_ramp.elements[0].color = (0.34, 0.29, 0.23, 1.0)
            stone_ramp.color_ramp.elements[1].color = (0.55, 0.48, 0.39, 1.0)
        else:
            stone_ramp.color_ramp.elements[0].color = (0.26, 0.24, 0.22, 1.0)
            stone_ramp.color_ramp.elements[1].color = (0.45, 0.41, 0.36, 1.0)
        nt.links.new(bw.outputs["Val"], stone_ramp.inputs["Fac"])

        mix_grain = nt.nodes.new("ShaderNodeMix")
        mix_grain.data_type = 'RGBA'
        mix_grain.blend_type = 'MULTIPLY'
        mix_grain.inputs["Factor"].default_value = 0.5
        nt.links.new(stone_ramp.outputs["Color"], mix_grain.inputs["A"])
        nt.links.new(noise.outputs["Color"], mix_grain.inputs["B"])

        mix_c = nt.nodes.new("ShaderNodeMix")
        mix_c.data_type = 'RGBA'
        mix_c.inputs["A"].default_value = (0.16, 0.14, 0.12, 1.0)
        nt.links.new(edge_ramp.outputs["Color"], mix_c.inputs["Factor"])
        nt.links.new(mix_grain.outputs["Result"], mix_c.inputs["B"])
        nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])

        bsdf.inputs["Roughness"].default_value = 0.75 if kind == "stone" else 0.55
        bump_mul = nt.nodes.new("ShaderNodeMath")
        bump_mul.operation = 'MULTIPLY'
        nt.links.new(edge_ramp.outputs["Color"], bump_mul.inputs[0])
        nt.links.new(noise.outputs["Fac"], bump_mul.inputs[1])
        bump.inputs["Strength"].default_value = 0.8
        bump.inputs["Distance"].default_value = 0.03
        nt.links.new(bump_mul.outputs["Value"], bump.inputs["Height"])

    elif kind == "bark":
        mapping.inputs["Scale"].default_value = (6.0, 1.5, 1.0)
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 9.0
        noise.inputs["Detail"].default_value = 9.0
        noise.inputs["Roughness"].default_value = 0.7
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])

        ramp_c = nt.nodes.new("ShaderNodeValToRGB")
        ramp_c.color_ramp.elements[0].color = (0.09, 0.065, 0.045, 1.0)
        ramp_c.color_ramp.elements[1].color = (0.24, 0.18, 0.13, 1.0)
        nt.links.new(noise.outputs["Fac"], ramp_c.inputs["Fac"])
        nt.links.new(ramp_c.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.92
        bump.inputs["Strength"].default_value = 0.75
        bump.inputs["Distance"].default_value = 0.03
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])

    elif kind == "foliage":
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 14.0
        noise.inputs["Detail"].default_value = 8.0
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        ramp_c = nt.nodes.new("ShaderNodeValToRGB")
        ramp_c.color_ramp.elements[0].color = (0.06, 0.13, 0.07, 1.0)
        ramp_c.color_ramp.elements[1].color = (0.16, 0.30, 0.15, 1.0)
        nt.links.new(noise.outputs["Fac"], ramp_c.inputs["Fac"])
        nt.links.new(ramp_c.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.85
        bump.inputs["Strength"].default_value = 0.45
        bump.inputs["Distance"].default_value = 0.02
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])

    elif kind == "fur":
        mapping.inputs["Scale"].default_value = (4.0, 14.0, 1.0)
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 10.0
        noise.inputs["Detail"].default_value = 8.0
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        ramp_c = nt.nodes.new("ShaderNodeValToRGB")
        ramp_c.color_ramp.elements[0].color = (0.05, 0.05, 0.065, 1.0)
        ramp_c.color_ramp.elements[1].color = (0.16, 0.15, 0.18, 1.0)
        nt.links.new(noise.outputs["Fac"], ramp_c.inputs["Fac"])
        nt.links.new(ramp_c.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.88
        bump.inputs["Strength"].default_value = 0.65
        bump.inputs["Distance"].default_value = 0.02
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])

    elif kind == "grass":
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 12.0
        noise.inputs["Detail"].default_value = 8.0
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        ramp_c = nt.nodes.new("ShaderNodeValToRGB")
        ramp_c.color_ramp.elements[0].color = (0.07, 0.13, 0.06, 1.0)
        ramp_c.color_ramp.elements[1].color = (0.18, 0.27, 0.11, 1.0)
        nt.links.new(noise.outputs["Fac"], ramp_c.inputs["Fac"])
        nt.links.new(ramp_c.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.94
        bump.inputs["Strength"].default_value = 0.45
        bump.inputs["Distance"].default_value = 0.02
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])

    elif kind == "dirt":
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 15.0
        noise.inputs["Detail"].default_value = 8.0
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        ramp_c = nt.nodes.new("ShaderNodeValToRGB")
        ramp_c.color_ramp.elements[0].color = (0.17, 0.13, 0.09, 1.0)
        ramp_c.color_ramp.elements[1].color = (0.33, 0.26, 0.19, 1.0)
        nt.links.new(noise.outputs["Fac"], ramp_c.inputs["Fac"])
        nt.links.new(ramp_c.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.95
        bump.inputs["Strength"].default_value = 0.5
        bump.inputs["Distance"].default_value = 0.02
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])

    elif kind == "fabric":
        wave1 = nt.nodes.new("ShaderNodeTexWave")
        wave1.wave_type = 'BANDS'
        wave1.bands_direction = 'X'
        wave1.inputs["Scale"].default_value = 28.0
        wave2 = nt.nodes.new("ShaderNodeTexWave")
        wave2.wave_type = 'BANDS'
        wave2.bands_direction = 'Y'
        wave2.inputs["Scale"].default_value = 28.0
        nt.links.new(mapping.outputs["Vector"], wave1.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], wave2.inputs["Vector"])
        add_w = nt.nodes.new("ShaderNodeMath")
        add_w.operation = 'ADD'
        nt.links.new(wave1.outputs["Fac"], add_w.inputs[0])
        nt.links.new(wave2.outputs["Fac"], add_w.inputs[1])
        ramp_c = nt.nodes.new("ShaderNodeValToRGB")
        ramp_c.color_ramp.elements[0].color = (0.76, 0.75, 0.72, 1.0)
        ramp_c.color_ramp.elements[1].color = (0.96, 0.95, 0.93, 1.0)
        nt.links.new(add_w.outputs["Value"], ramp_c.inputs["Fac"])
        nt.links.new(ramp_c.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.86
        bump.inputs["Strength"].default_value = 0.30
        bump.inputs["Distance"].default_value = 0.01
        nt.links.new(add_w.outputs["Value"], bump.inputs["Height"])

    return mat


def build_procedural_shader_for_bake(kind):
    """素材別シェーダに、細かい粒子（高周波ノイズ）と風化斑点（低周波ノイズ）を重ねる。
    参照投稿の質感（石積みの目地・ざらつき・風化斑点）をテクスチャ側で作る（2026-12-18）。"""
    mat = _build_procedural_shader_base(kind)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bump = next((n for n in nt.nodes if n.type == 'BUMP'), None)
    tex_coord = next(n for n in nt.nodes if n.type == 'TEX_COORD')

    # 細かい粒子
    grain = nt.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 90.0
    grain.inputs["Detail"].default_value = 4.0
    grain.inputs["Roughness"].default_value = 0.8
    nt.links.new(tex_coord.outputs["UV"], grain.inputs["Vector"])
    grain_ramp = nt.nodes.new("ShaderNodeValToRGB")
    grain_ramp.color_ramp.elements[0].color = (0.80, 0.80, 0.80, 1.0)
    grain_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(grain.outputs["Fac"], grain_ramp.inputs["Fac"])

    # 風化斑点（暖色寄りのまだら）
    blotch = nt.nodes.new("ShaderNodeTexNoise")
    blotch.inputs["Scale"].default_value = 3.5
    blotch.inputs["Detail"].default_value = 6.0
    blotch.inputs["Roughness"].default_value = 0.7
    nt.links.new(tex_coord.outputs["UV"], blotch.inputs["Vector"])
    blotch_ramp = nt.nodes.new("ShaderNodeValToRGB")
    blotch_ramp.color_ramp.elements[0].position = 0.25
    blotch_ramp.color_ramp.elements[0].color = (0.76, 0.71, 0.64, 1.0)
    blotch_ramp.color_ramp.elements[1].position = 0.85
    blotch_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(blotch.outputs["Fac"], blotch_ramp.inputs["Fac"])

    # Base Color の手前に multiply を2段挿入
    base_in = bsdf.inputs["Base Color"]
    src_link = base_in.links[0] if base_in.links else None
    src_socket = src_link.from_socket if src_link else None
    if src_link:
        nt.links.remove(src_link)
    mul1 = nt.nodes.new("ShaderNodeMix")
    mul1.data_type = 'RGBA'
    mul1.blend_type = 'MULTIPLY'
    mul1.inputs["Factor"].default_value = 1.0
    if src_socket:
        nt.links.new(src_socket, mul1.inputs["A"])
    else:
        mul1.inputs["A"].default_value = tuple(base_in.default_value)
    nt.links.new(grain_ramp.outputs["Color"], mul1.inputs["B"])
    mul2 = nt.nodes.new("ShaderNodeMix")
    mul2.data_type = 'RGBA'
    mul2.blend_type = 'MULTIPLY'
    mul2.inputs["Factor"].default_value = 1.0
    nt.links.new(mul1.outputs["Result"], mul2.inputs["A"])
    nt.links.new(blotch_ramp.outputs["Color"], mul2.inputs["B"])
    nt.links.new(mul2.outputs["Result"], base_in)

    # バンプにも粒子を足してざらつきを出す
    if bump is not None:
        height_in = bump.inputs["Height"]
        h_link = height_in.links[0] if height_in.links else None
        h_src = h_link.from_socket if h_link else None
        if h_link:
            nt.links.remove(h_link)
        add_h = nt.nodes.new("ShaderNodeMath")
        add_h.operation = 'MULTIPLY_ADD'
        nt.links.new(grain.outputs["Fac"], add_h.inputs[0])
        add_h.inputs[1].default_value = 0.35
        if h_src:
            nt.links.new(h_src, add_h.inputs[2])
        nt.links.new(add_h.outputs["Value"], height_in)
    return mat


def bake_all_textures(size=512, force=False):
    tex_paths = {}
    all_exist = True
    for kind in TEX_KINDS:
        tex_paths[kind] = {}
        for mtype in ("albedo", "normal", "roughness"):
            p_png = os.path.join(TEX_DIR, f"{kind}_{mtype}.png")
            p_webp = os.path.join(TEX_DIR, f"{kind}_{mtype}.webp")
            if os.path.exists(p_png) and not force:
                tex_paths[kind][mtype] = p_png
            elif os.path.exists(p_webp) and not force:
                tex_paths[kind][mtype] = p_webp
            else:
                tex_paths[kind][mtype] = p_png
                all_exist = False
    if all_exist and not force:
        print("[build_assets] Reusing existing baked textures (pass --rebake to regenerate).")
        return tex_paths

    print(f"[build_assets] Baking procedural PBR textures ({size}x{size}) via Cycles...")
    clear_scene()
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 4
    scene.cycles.use_denoising = False

    bm = bmesh.new()
    v1 = bm.verts.new((-1, -1, 0))
    v2 = bm.verts.new((1, -1, 0))
    v3 = bm.verts.new((1, 1, 0))
    v4 = bm.verts.new((-1, 1, 0))
    f = bm.faces.new((v1, v2, v3, v4))
    uv_layer = bm.loops.layers.uv.verify()
    for loop, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv_layer].uv = uv
    plane = make_mesh_obj("BakePlane", bm)

    bpy.ops.object.select_all(action='DESELECT')
    plane.select_set(True)
    bpy.context.view_layer.objects.active = plane

    for kind in TEX_KINDS:
        mat = build_procedural_shader_for_bake(kind)
        plane.data.materials.clear()
        plane.data.materials.append(mat)
        nt = mat.node_tree

        for map_type, bake_type, colorspace in [
            ("albedo", "DIFFUSE", "sRGB"),
            ("normal", "NORMAL", "Non-Color"),
            ("roughness", "ROUGHNESS", "Non-Color"),
        ]:
            out_path = tex_paths[kind][map_type]
            img_name = f"{kind}_{map_type}"
            img = bpy.data.images.new(img_name, width=size, height=size, alpha=False)
            img.colorspace_settings.name = colorspace

            tex_node = nt.nodes.new("ShaderNodeTexImage")
            tex_node.image = img
            for n in nt.nodes:
                n.select = False
            tex_node.select = True
            nt.nodes.active = tex_node

            if bake_type == "DIFFUSE":
                scene.render.bake.use_pass_direct = False
                scene.render.bake.use_pass_indirect = False
                scene.render.bake.use_pass_color = True
                bpy.ops.object.bake(type='DIFFUSE')
            elif bake_type == "NORMAL":
                bpy.ops.object.bake(type='NORMAL')
            elif bake_type == "ROUGHNESS":
                bpy.ops.object.bake(type='ROUGHNESS')

            img.filepath_raw = out_path
            img.file_format = 'PNG'
            img.save()
            nt.nodes.remove(tex_node)

    print("[build_assets] Texture baking complete.")
    return tex_paths


# ---------------------------------------------------------------------------
# 2. MATERIAL LIBRARY USING BAKED TEXTURES
# ---------------------------------------------------------------------------

def create_pbr_materials(tex_paths):
    mats = {}

    def make_textured_mat(name, kind, metallic=0.0, rough_scale=1.0, normal_strength=0.85, tint=None):
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Metallic"].default_value = metallic
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        if kind in tex_paths:
            t_alb = nt.nodes.new("ShaderNodeTexImage")
            img_alb = bpy.data.images.load(tex_paths[kind]["albedo"], check_existing=True)
            img_alb.colorspace_settings.name = "sRGB"
            t_alb.image = img_alb
            if tint is not None:
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type = 'RGBA'
                mix.blend_type = 'MULTIPLY'
                mix.inputs["Factor"].default_value = 1.0
                mix.inputs["B"].default_value = (*tint, 1.0)
                nt.links.new(t_alb.outputs["Color"], mix.inputs["A"])
                nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
            else:
                nt.links.new(t_alb.outputs["Color"], bsdf.inputs["Base Color"])

            t_rgh = nt.nodes.new("ShaderNodeTexImage")
            img_rgh = bpy.data.images.load(tex_paths[kind]["roughness"], check_existing=True)
            img_rgh.colorspace_settings.name = "Non-Color"
            t_rgh.image = img_rgh
            if rough_scale != 1.0:
                mul = nt.nodes.new("ShaderNodeMath")
                mul.operation = 'MULTIPLY'
                mul.inputs[1].default_value = rough_scale
                nt.links.new(t_rgh.outputs["Color"], mul.inputs[0])
                nt.links.new(mul.outputs["Value"], bsdf.inputs["Roughness"])
            else:
                nt.links.new(t_rgh.outputs["Color"], bsdf.inputs["Roughness"])

            t_nrm = nt.nodes.new("ShaderNodeTexImage")
            img_nrm = bpy.data.images.load(tex_paths[kind]["normal"], check_existing=True)
            img_nrm.colorspace_settings.name = "Non-Color"
            t_nrm.image = img_nrm
            nrm_map = nt.nodes.new("ShaderNodeNormalMap")
            nrm_map.inputs["Strength"].default_value = normal_strength
            nt.links.new(t_nrm.outputs["Color"], nrm_map.inputs["Color"])
            nt.links.new(nrm_map.outputs["Normal"], bsdf.inputs["Normal"])

        return mat

    def make_solid_mat(name, color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
            mat.blend_method = 'BLEND'
        if emission is not None:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        return mat

    mats["wood"] = make_textured_mat("Mat_Wood", "wood", normal_strength=0.8)
    mats["wood_dark"] = make_textured_mat("Mat_WoodDark", "wood", normal_strength=0.7, tint=(0.45, 0.35, 0.28))
    mats["plaster"] = make_textured_mat("Mat_Plaster", "plaster", normal_strength=0.55)
    mats["slate"] = make_textured_mat("Mat_Slate", "slate", normal_strength=0.75)
    mats["stone"] = make_textured_mat("Mat_Stone", "stone", normal_strength=0.85)
    mats["cobble"] = make_textured_mat("Mat_Cobble", "cobble", normal_strength=0.9)
    mats["bark"] = make_textured_mat("Mat_Bark", "bark", normal_strength=0.85)
    mats["foliage"] = make_textured_mat("Mat_Foliage", "foliage", normal_strength=0.5)
    mats["fur"] = make_textured_mat("Mat_Fur", "fur", normal_strength=0.8)
    mats["grass"] = make_textured_mat("Mat_Grass", "grass", normal_strength=0.5)
    mats["dirt"] = make_textured_mat("Mat_Dirt", "dirt", normal_strength=0.6)
    mats["fabric"] = make_textured_mat("Mat_Fabric", "fabric", normal_strength=0.35)
    mats["fabric_dark"] = make_textured_mat("Mat_FabricDark", "fabric", normal_strength=0.35, tint=(0.55, 0.55, 0.55))

    mats["iron"] = make_solid_mat("Mat_Iron", (0.14, 0.14, 0.16), roughness=0.45, metallic=0.85)
    mats["brass"] = make_solid_mat("Mat_Brass", (0.74, 0.55, 0.22), roughness=0.28, metallic=0.90)
    mats["bronze"] = make_solid_mat("Mat_Bronze", (0.68, 0.50, 0.18), roughness=0.34, metallic=0.85)
    mats["rope"] = make_solid_mat("Mat_Rope", (0.64, 0.53, 0.34), roughness=0.95)
    mats["linen"] = make_solid_mat("Mat_Linen", (0.90, 0.87, 0.80), roughness=0.88)
    mats["blanket"] = make_solid_mat("Mat_Blanket", (0.28, 0.36, 0.52), roughness=0.90)
    mats["purple_cloth"] = make_solid_mat("Mat_SeerCloth", (0.28, 0.15, 0.44), roughness=0.85)
    mats["orb"] = make_solid_mat("Mat_Orb", (0.50, 0.35, 0.90), roughness=0.18, emission=(0.45, 0.25, 0.85), emission_strength=1.2)
    mats["glass_warm"] = make_solid_mat("Mat_GlassWarm", (0.98, 0.78, 0.42), roughness=0.15, emission=(1.0, 0.70, 0.28), emission_strength=1.1, alpha=0.88)
    mats["glass_shard"] = make_solid_mat("Mat_GlassShard", (0.78, 0.88, 0.94), roughness=0.12, alpha=0.80)
    mats["lamp_bulb"] = make_solid_mat("Mat_LampBulb", (1.0, 0.85, 0.48), roughness=0.2, emission=(1.0, 0.82, 0.42), emission_strength=1.5)

    mats["skin"] = make_solid_mat("Mat_Skin", (0.88, 0.72, 0.58), roughness=0.68)
    mats["hair"] = make_solid_mat("Mat_Hair", (0.85, 0.85, 0.85), roughness=0.88)
    mats["leather"] = make_solid_mat("Mat_Leather", (0.16, 0.11, 0.08), roughness=0.78)
    mats["eye"] = make_solid_mat("Mat_Eye", (0.06, 0.05, 0.04), roughness=0.25)
    mats["wolf_eye"] = make_solid_mat("Mat_WolfEye", (1.0, 0.22, 0.12), roughness=0.2, emission=(1.0, 0.24, 0.10), emission_strength=2.2)
    mats["claw"] = make_solid_mat("Mat_Claw", (0.78, 0.76, 0.72), roughness=0.45)
    return mats


# ---------------------------------------------------------------------------
# 3. ASSET BUILDERS
# ---------------------------------------------------------------------------

def build_house(mats):
    """
    Resident house matching exact game collision & interaction coordinates:
    Three local: width=5.4 (x: -2.7..+2.7), depth=4.6 (z: -2.3..+2.3), wall h=3.6
    Blender: x: -2.7..+2.7, y: -2.3..+2.3 (front door at y=-2.3), z: 0..3.6
    Door opening: x: -0.55..+0.55, y=-2.3, z: 0..2.3
    Window opening: x=+2.7, y: -0.55..+0.55, z: 1.2..2.2
    Bed: (-1.9, +1.0, z) in Blender -> (-1.9, y, -1.0) in Three
    Seer Table: (1.5, +1.7, z) in Blender -> (1.5, y, -1.7) in Three
    Switch: (0.85, -2.14, 1.5) in Blender -> (0.85, 1.5, 2.14) in Three
    """
    root = bpy.data.objects.new("House_Root", None)
    link_obj(root)

    # 1. House_Walls (occluder): plaster walls + stone foundation + timber framing + gable
    wall_mats = [mats["plaster"], mats["stone"], mats["wood_dark"], mats["wood"]]
    bm_w = bmesh.new()
    T = 0.24  # wall thickness
    bev = 0.015

    # Back wall (y = +2.3)
    add_box(bm_w, (0, 2.3, 0.22), (5.52, T + 0.05, 0.44), mat_idx=1, bevel=bev)
    add_box(bm_w, (0, 2.3, 2.02), (5.4, T, 3.16), mat_idx=0)
    # Front wall left (y = -2.3, x: -2.7 .. -0.55)
    add_box(bm_w, (-1.65, -2.3, 0.22), (2.22, T + 0.05, 0.44), mat_idx=1, bevel=bev)
    add_box(bm_w, (-1.625, -2.3, 2.02), (2.15, T, 3.16), mat_idx=0)
    # Front wall right (y = -2.3, x: +0.55 .. +2.7)
    add_box(bm_w, (1.65, -2.3, 0.22), (2.22, T + 0.05, 0.44), mat_idx=1, bevel=bev)
    add_box(bm_w, (1.625, -2.3, 2.02), (2.15, T, 3.16), mat_idx=0)
    # Front wall above door (x: -0.55..+0.55, z: 2.3..3.6)
    add_box(bm_w, (0, -2.3, 2.95), (1.1, T, 1.3), mat_idx=0)
    # Left wall (x = -2.7)
    add_box(bm_w, (-2.7, 0, 0.22), (T + 0.05, 4.72, 0.44), mat_idx=1, bevel=bev)
    add_box(bm_w, (-2.7, 0, 2.02), (T, 4.6, 3.16), mat_idx=0)
    # Right wall back (x = +2.7, y: +0.55..+2.3)
    add_box(bm_w, (2.7, 1.45, 0.22), (T + 0.05, 1.82, 0.44), mat_idx=1, bevel=bev)
    add_box(bm_w, (2.7, 1.425, 2.02), (T, 1.75, 3.16), mat_idx=0)
    # Right wall front (x = +2.7, y: -2.3..-0.55)
    add_box(bm_w, (2.7, -1.45, 0.22), (T + 0.05, 1.82, 0.44), mat_idx=1, bevel=bev)
    add_box(bm_w, (2.7, -1.425, 2.02), (T, 1.75, 3.16), mat_idx=0)
    # Under window (x = +2.7, y: -0.55..+0.55, z: 0..1.2)
    add_box(bm_w, (2.7, 0, 0.22), (T + 0.05, 1.12, 0.44), mat_idx=1, bevel=bev)
    add_box(bm_w, (2.7, 0, 0.82), (T, 1.1, 0.76), mat_idx=0)
    # Above window (x = +2.7, y: -0.55..+0.55, z: 2.2..3.6)
    add_box(bm_w, (2.7, 0, 2.9), (T, 1.1, 1.4), mat_idx=0)

    # Gable triangles front & back (z: 3.6..5.25)
    add_gable_fill(bm_w, 0, -2.3, 5.4, 3.55, 1.65, thickness=T, mat_idx=0)
    add_gable_fill(bm_w, 0, 2.3, 5.4, 3.55, 1.65, thickness=T, mat_idx=0)

    # Timber framing (half-timber beams)
    for cx in (-2.72, 2.72):
        for cy in (-2.32, 2.32):
            add_box(bm_w, (cx, cy, 2.0), (0.22, 0.22, 3.25), mat_idx=2, bevel=0.01)
    # Door surround frame & lintel
    add_box(bm_w, (-0.58, -2.32, 1.18), (0.12, 0.30, 2.36), mat_idx=2, bevel=0.01)
    add_box(bm_w, (0.58, -2.32, 1.18), (0.12, 0.30, 2.36), mat_idx=2, bevel=0.01)
    add_box(bm_w, (0, -2.32, 2.36), (1.34, 0.32, 0.14), mat_idx=2, bevel=0.01)
    # Window sill & outer surround frame (keeps 1.0x1.0 center open!)
    add_box(bm_w, (2.75, 0, 1.16), (0.34, 1.28, 0.10), mat_idx=1, bevel=0.015)
    add_box(bm_w, (2.72, -0.57, 1.7), (0.28, 0.08, 1.08), mat_idx=2, bevel=0.01)
    add_box(bm_w, (2.72, 0.57, 1.7), (0.28, 0.08, 1.08), mat_idx=2, bevel=0.01)
    add_box(bm_w, (2.72, 0, 2.24), (0.30, 1.24, 0.10), mat_idx=2, bevel=0.01)
    # Horizontal wall timber stringcourses
    for z in (1.20, 3.55):
        add_box(bm_w, (0, -2.32, z), (5.52, 0.28, 0.12), mat_idx=2)
        add_box(bm_w, (0, 2.32, z), (5.52, 0.28, 0.12), mat_idx=2)
        add_box(bm_w, (-2.72, 0, z), (0.28, 4.72, 0.12), mat_idx=2)
    add_box(bm_w, (-1.65, -2.32, 2.38), (0.12, 0.28, 2.38), mat_idx=2)
    add_box(bm_w, (1.65, -2.32, 2.38), (0.12, 0.28, 2.38), mat_idx=2)
    # Gable vertical king post & collar beam
    add_box(bm_w, (0, -2.32, 4.35), (0.14, 0.28, 1.55), mat_idx=2)
    add_box(bm_w, (0, -2.32, 4.25), (3.1, 0.28, 0.12), mat_idx=2)

    # Interior wood wainscoting (on inner walls) & ceiling rafters
    add_box(bm_w, (0, 2.16, 0.56), (5.16, 0.05, 0.88), mat_idx=3)
    add_box(bm_w, (-2.56, 0, 0.56), (0.05, 4.36, 0.88), mat_idx=3)
    for ry in (-1.5, -0.5, 0.5, 1.5):
        add_box(bm_w, (0, ry, 3.48), (5.2, 0.14, 0.18), mat_idx=2)

    # Stone doorstep outside front door
    add_box(bm_w, (0, -2.55, 0.06), (1.4, 0.45, 0.12), mat_idx=1, bevel=0.02)

    set_box_uv(bm_w, scale=0.45)
    make_mesh_obj("House_Walls", bm_w, wall_mats, parent=root)

    # 2. House_Floor (non-occluder)
    floor_mats = [mats["wood"], mats["blanket"]]
    bm_f = bmesh.new()
    add_box(bm_f, (0, 0, 0.06), (5.4, 4.6, 0.12), mat_idx=0)
    # Cozy woven rug in middle of room
    add_box(bm_f, (-0.15, 0.15, 0.125), (1.6, 1.9, 0.015), mat_idx=1, bevel=0.005)
    set_box_uv(bm_f, scale=0.6)
    make_mesh_obj("House_Floor", bm_f, floor_mats, parent=root)

    # 3. House_Roof (slate roof + bargeboards + chimney)
    roof_mats = [mats["slate"], mats["wood_dark"], mats["stone"]]
    bm_r = bmesh.new()
    add_prism_roof(bm_r, (0, 0), 5.4, 4.6, 1.65, 3.55, mat_idx=0, overhang=0.38, slab_t=0.14, ridge_along='Y')
    # Ridge cap beam
    add_box(bm_r, (0, 0, 5.24), (0.20, 5.45, 0.16), mat_idx=1, bevel=0.02)
    # Stone chimney on left-rear slope
    add_box(bm_r, (-1.8, 1.4, 4.45), (0.78, 0.78, 2.2), mat_idx=2, bevel=0.02)
    add_box(bm_r, (-1.8, 1.4, 5.60), (0.92, 0.92, 0.16), mat_idx=2, bevel=0.02)
    add_cyl(bm_r, (-1.8, 1.4, 5.82), 0.16, 0.13, 0.34, segs=10, mat_idx=2)
    set_box_uv(bm_r, scale=0.45)
    make_mesh_obj("House_Roof", bm_r, roof_mats, parent=root)

    # 4. House_DoorPivot at (-0.55, -2.3, 0) in Blender -> (-0.55, 0, 2.3) in Three
    door_pivot = bpy.data.objects.new("House_DoorPivot", None)
    door_pivot.location = (-0.55, -2.3, 0.0)
    link_obj(door_pivot)
    door_pivot.parent = root

    door_mats = [mats["wood"], mats["wood_dark"], mats["iron"], mats["brass"]]
    bm_d = bmesh.new()
    # Door leaf: x from 0..1.1, centered at x=0.55, z=1.15
    add_box(bm_d, (0.55, 0, 1.15), (1.08, 0.10, 2.28), mat_idx=0, bevel=0.01)
    # Vertical stiles & horizontal rails
    add_box(bm_d, (0.08, 0, 1.15), (0.12, 0.13, 2.28), mat_idx=1, bevel=0.008)
    add_box(bm_d, (1.02, 0, 1.15), (0.12, 0.13, 2.28), mat_idx=1, bevel=0.008)
    for rz in (0.14, 1.15, 2.18):
        add_box(bm_d, (0.55, 0, rz), (1.06, 0.13, 0.14), mat_idx=1, bevel=0.008)
    # Iron strap hinges on left side
    for hz in (0.45, 1.85):
        add_box(bm_d, (0.28, -0.065, hz), (0.50, 0.025, 0.07), mat_idx=2)
        add_box(bm_d, (0.28, 0.065, hz), (0.50, 0.025, 0.07), mat_idx=2)
    # Brass handle & lock plate on right side
    add_box(bm_d, (0.94, -0.07, 1.05), (0.08, 0.02, 0.22), mat_idx=2)
    add_sphere(bm_d, (0.94, -0.11, 1.05), 0.045, u_segs=8, v_segs=6, mat_idx=3)
    add_sphere(bm_d, (0.94, 0.11, 1.05), 0.045, u_segs=8, v_segs=6, mat_idx=3)
    set_box_uv(bm_d, scale=0.8)
    make_mesh_obj("House_Door", bm_d, door_mats, parent=door_pivot)

    # 5. House_WindowGlass (single-material mesh at (2.7, 0, 1.7))
    bm_wg = bmesh.new()
    add_box(bm_wg, (0, 0, 0), (0.06, 1.06, 0.96), mat_idx=0)
    set_box_uv(bm_wg, scale=1.0)
    make_mesh_obj("House_WindowGlass", bm_wg, mats["glass_warm"], parent=root, location=(2.7, 0.0, 1.7))

    # 6. House_WindowShards (hidden initially, shown when window is broken)
    bm_ws = bmesh.new()
    rng = random.Random(42)
    for _ in range(10):
        sx = 2.48 + rng.uniform(0, 0.52)
        sy = rng.uniform(-0.46, 0.46)
        sz = 0.15 + rng.uniform(0, 0.08)
        add_cyl(bm_ws, (sx, sy, sz), 0.08, 0.005, 0.26, segs=3, mat_idx=0,
                rot=(rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 3)))
    set_box_uv(bm_ws, scale=1.0)
    make_mesh_obj("House_WindowShards", bm_ws, mats["glass_shard"], parent=root)

    # 7. House_Interior (non-occluder): Bed (-1.9, +1.0), Seer Table (1.5, +1.7), Switch (0.85, -2.14, 1.5), Ceiling Lantern
    int_mats = [mats["wood"], mats["wood_dark"], mats["linen"], mats["blanket"], mats["purple_cloth"], mats["brass"], mats["orb"], mats["iron"]]
    bm_i = bmesh.new()

    # Bed at (-1.9, +1.0) -> Three (-1.9, y, -1.0)
    bx, by = -1.9, 1.0
    # 4 corner posts & side rails
    for px in (bx - 0.52, bx + 0.52):
        for py in (by - 1.04, by + 1.04):
            add_box(bm_i, (px, py, 0.46), (0.09, 0.09, 0.68), mat_idx=1, bevel=0.01)
    # Tall headboard at y = by + 1.04 (Three z = -2.04)
    add_box(bm_i, (bx, by + 1.04, 0.72), (1.12, 0.08, 0.76), mat_idx=1, bevel=0.015)
    add_box(bm_i, (bx, by, 0.34), (1.10, 2.12, 0.22), mat_idx=0, bevel=0.01)
    # Mattress & folded blanket & pillow at (bx, +1.75) -> Three (-1.9, -1.75)
    add_box(bm_i, (bx, by, 0.54), (1.02, 1.98, 0.20), mat_idx=2, bevel=0.03)
    add_box(bm_i, (bx, by - 0.30, 0.58), (1.06, 1.32, 0.18), mat_idx=3, bevel=0.03)
    add_box(bm_i, (bx, 1.75, 0.68), (0.76, 0.44, 0.14), mat_idx=2, bevel=0.04)

    # Fortune-telling Table at (1.5, +1.7) -> Three (1.5, y, -1.7)
    tx, ty = 1.5, 1.7
    add_box(bm_i, (tx, ty, 0.78), (1.60, 0.90, 0.09), mat_idx=0, bevel=0.015)
    for lx in (tx - 0.66, tx + 0.66):
        for ly in (ty - 0.32, ty + 0.32):
            add_cyl(bm_i, (lx, ly, 0.42), 0.045, 0.055, 0.68, segs=10, mat_idx=1)
    add_box(bm_i, (tx, ty, 0.24), (1.32, 0.06, 0.06), mat_idx=1)
    # Mystical cloth runner + crystal orb stand + crystal orb at (1.5, 1.7, 1.08)
    add_box(bm_i, (tx, ty, 0.83), (0.58, 0.92, 0.02), mat_idx=4, bevel=0.005)
    add_cyl(bm_i, (tx, ty, 0.88), 0.11, 0.06, 0.09, segs=12, mat_idx=5)
    add_sphere(bm_i, (tx, ty, 1.08), 0.21, u_segs=14, v_segs=10, mat_idx=6)
    # Brass candlestick & tarot cards on table
    add_cyl(bm_i, (tx - 0.48, ty + 0.15, 0.89), 0.06, 0.02, 0.12, segs=10, mat_idx=5)
    add_cyl(bm_i, (tx - 0.48, ty + 0.15, 1.01), 0.02, 0.018, 0.14, segs=8, mat_idx=2)
    add_box(bm_i, (tx + 0.42, ty - 0.12, 0.84), (0.18, 0.24, 0.015), mat_idx=2, rot=(0, 0, 0.25))
    # Small wooden stool tucked under table
    add_box(bm_i, (tx, ty - 0.55, 0.45), (0.42, 0.42, 0.05), mat_idx=0, bevel=0.01)
    for sx in (tx - 0.16, tx + 0.16):
        for sy in (ty - 0.70, ty - 0.40):
            add_cyl(bm_i, (sx, sy, 0.27), 0.025, 0.03, 0.34, segs=8, mat_idx=1)

    # Light Switch at (0.85, -2.14, 1.50) -> Three (0.85, 1.50, 2.14)
    add_box(bm_i, (0.85, -2.14, 1.50), (0.20, 0.06, 0.28), mat_idx=1, bevel=0.01)
    add_box(bm_i, (0.85, -2.11, 1.50), (0.10, 0.04, 0.16), mat_idx=5, bevel=0.005)
    add_box(bm_i, (0.85, -2.07, 1.52), (0.03, 0.06, 0.06), mat_idx=5)

    # Hanging iron ceiling lantern fixture (centered at 0, 0, 3.10)
    add_cyl(bm_i, (0, 0, 3.30), 0.02, 0.02, 0.40, segs=6, mat_idx=7)
    add_cyl(bm_i, (0, 0, 3.05), 0.18, 0.10, 0.14, segs=8, mat_idx=7)

    set_box_uv(bm_i, scale=0.8)
    make_mesh_obj("House_Interior", bm_i, int_mats, parent=root, smooth=True)

    return root


def build_town_hall(mats):
    """
    Central Town Hall (公民館) at (0, 0, -16)
    Matches collider: halfX=7.6, halfZ=5.2 -> building 14m wide x 9m deep.
    Front faces +Z in Three (-Y in Blender).
    """
    root = bpy.data.objects.new("TownHall_Root", None)
    link_obj(root)

    mat_list = [mats["stone"], mats["plaster"], mats["wood"], mats["wood_dark"], mats["slate"], mats["glass_warm"], mats["iron"], mats["brass"]]
    bm = bmesh.new()
    W, D = 14.0, 9.0
    bev = 0.02

    # Ground floor stone masonry (z: 0..3.1)
    add_box(bm, (0, 0, 1.55), (W, D, 3.1), mat_idx=0, bevel=bev)
    # Stone portico steps at front entrance (y = -4.5..-5.3)
    add_box(bm, (0, -4.85, 0.14), (3.4, 0.9, 0.28), mat_idx=0, bevel=bev)
    add_box(bm, (0, -4.65, 0.34), (2.8, 0.5, 0.16), mat_idx=0, bevel=bev)

    # Upper half-timbered story slightly jettied (z: 3.1..5.6)
    add_box(bm, (0, -0.1, 4.35), (W + 0.3, D + 0.3, 2.5), mat_idx=1, bevel=bev)
    # Timber beams
    for z in (3.15, 5.55):
        add_box(bm, (0, -D * 0.5 - 0.26, z), (W + 0.4, 0.18, 0.22), mat_idx=3)
        add_box(bm, (0, D * 0.5 + 0.06, z), (W + 0.4, 0.18, 0.22), mat_idx=3)
    for bx in (-7.0, -3.5, 0, 3.5, 7.0):
        add_box(bm, (bx, -D * 0.5 - 0.26, 4.35), (0.22, 0.16, 2.5), mat_idx=3)
        add_box(bm, (bx, D * 0.5 + 0.06, 4.35), (0.22, 0.16, 2.5), mat_idx=3)
    for by in (-4.5, -1.5, 1.5, 4.5):
        add_box(bm, (-W * 0.5 - 0.16, by - 0.1, 4.35), (0.16, 0.22, 2.5), mat_idx=3)
        add_box(bm, (W * 0.5 + 0.16, by - 0.1, 4.35), (0.16, 0.22, 2.5), mat_idx=3)

    # Grand double oak doors at front center
    add_box(bm, (0, -D * 0.5 - 0.08, 1.85), (2.3, 0.24, 3.3), mat_idx=3, bevel=0.015)
    add_box(bm, (-0.54, -D * 0.5 - 0.12, 1.80), (0.98, 0.14, 3.1), mat_idx=2, bevel=0.01)
    add_box(bm, (0.54, -D * 0.5 - 0.12, 1.80), (0.98, 0.14, 3.1), mat_idx=2, bevel=0.01)
    add_sphere(bm, (-0.15, -D * 0.5 - 0.22, 1.55), 0.06, mat_idx=7)
    add_sphere(bm, (0.15, -D * 0.5 - 0.22, 1.55), 0.06, mat_idx=7)

    # Warm glowing leaded windows (front ground & upper floor + sides)
    for wx in (-4.5, 4.5):
        add_box(bm, (wx, -D * 0.5 - 0.06, 1.9), (2.2, 0.14, 1.8), mat_idx=3)
        add_box(bm, (wx, -D * 0.5 - 0.09, 1.9), (1.95, 0.08, 1.55), mat_idx=5)
        add_box(bm, (wx, -D * 0.5 - 0.12, 1.9), (0.07, 0.10, 1.6), mat_idx=3)
        add_box(bm, (wx, -D * 0.5 - 0.12, 1.9), (2.0, 0.10, 0.07), mat_idx=3)
    for wx in (-4.8, -1.6, 1.6, 4.8):
        add_box(bm, (wx, -D * 0.5 - 0.26, 4.35), (1.4, 0.12, 1.35), mat_idx=3)
        add_box(bm, (wx, -D * 0.5 - 0.29, 4.35), (1.2, 0.08, 1.15), mat_idx=5)
        add_box(bm, (wx, -D * 0.5 - 0.31, 4.35), (0.06, 0.10, 1.2), mat_idx=3)
    for wy in (-2.0, 2.0):
        for side_x in (-W * 0.5 - 0.06, W * 0.5 + 0.06):
            add_box(bm, (side_x, wy, 1.9), (0.14, 1.6, 1.5), mat_idx=3)
            add_box(bm, (side_x + (0.04 if side_x > 0 else -0.04), wy, 1.9), (0.06, 1.4, 1.3), mat_idx=5)

    # Steep pitched slate roof (ridge along X) + gable walls + bell-cote turret
    add_prism_roof(bm, (0, -0.1), W + 0.4, D + 0.4, 2.8, 5.6, mat_idx=4, overhang=0.45, slab_t=0.16, ridge_along='X')
    # Central roof dormer / cupola
    add_box(bm, (0, -0.1, 8.6), (1.8, 1.8, 1.6), mat_idx=3, bevel=0.02)
    add_box(bm, (0, -1.02, 8.8), (0.9, 0.12, 0.9), mat_idx=5)  # clock / lantern face
    add_cyl(bm, (0, -0.1, 10.1), 1.35, 0.04, 1.6, segs=4, mat_idx=4, rot=(0, 0, math.pi / 4))
    # Twin stone chimneys
    for cx in (-4.8, 4.8):
        add_box(bm, (cx, 2.2, 7.6), (0.95, 0.95, 2.8), mat_idx=0, bevel=0.02)
        add_box(bm, (cx, 2.2, 9.05), (1.12, 1.12, 0.18), mat_idx=0, bevel=0.02)

    # Entrance iron wall lanterns
    for lx in (-1.65, 1.65):
        add_box(bm, (lx, -D * 0.5 - 0.25, 2.65), (0.08, 0.45, 0.08), mat_idx=6)
        add_cyl(bm, (lx, -D * 0.5 - 0.42, 2.48), 0.12, 0.15, 0.28, segs=6, mat_idx=5)
        add_cyl(bm, (lx, -D * 0.5 - 0.42, 2.68), 0.18, 0.02, 0.16, segs=6, mat_idx=6)

    set_box_uv(bm, scale=0.35)
    make_mesh_obj("TownHall", bm, mat_list, parent=root)
    return root


def build_emergency_bell(mats):
    """
    Emergency Bell (緊急の鐘) at bellPos=(0,0,1).
    Must expose Bell_Rope (visible when intact) and Bell_RopeCut (visible when cut).
    """
    root = bpy.data.objects.new("EmergencyBell_Root", None)
    link_obj(root)

    frame_mats = [mats["stone"], mats["wood_dark"], mats["slate"], mats["bronze"], mats["iron"]]
    bm = bmesh.new()
    # Stone plinth pedestals
    add_box(bm, (-1.1, 0, 0.25), (0.65, 0.65, 0.50), mat_idx=0, bevel=0.02)
    add_box(bm, (1.1, 0, 0.25), (0.65, 0.65, 0.50), mat_idx=0, bevel=0.02)
    # Sturdy oak timber posts + knee braces + crossbeam
    add_box(bm, (-1.1, 0, 2.55), (0.30, 0.30, 4.10), mat_idx=1, bevel=0.015)
    add_box(bm, (1.1, 0, 2.55), (0.30, 0.30, 4.10), mat_idx=1, bevel=0.015)
    add_box(bm, (0, 0, 4.65), (3.10, 0.36, 0.34), mat_idx=1, bevel=0.015)
    add_box(bm, (-0.75, 0, 4.10), (0.14, 0.16, 1.15), mat_idx=1, rot=(0, 0.72, 0))
    add_box(bm, (0.75, 0, 4.10), (0.14, 0.16, 1.15), mat_idx=1, rot=(0, -0.72, 0))
    # Canopy roof
    add_prism_roof(bm, (0, 0), 3.3, 1.5, 1.15, 4.82, mat_idx=2, overhang=0.22, slab_t=0.12, ridge_along='X')
    # Iron yoke & clapper
    add_box(bm, (0, 0, 4.42), (0.65, 0.24, 0.22), mat_idx=4)
    add_cyl(bm, (0, 0, 3.55), 0.04, 0.04, 0.75, segs=8, mat_idx=4)
    add_sphere(bm, (0, 0, 3.16), 0.12, u_segs=10, v_segs=8, mat_idx=4)
    # Sculpted Bronze Bell (revolved profile)
    bell_profile = [
        (0.01, 4.35), (0.36, 4.32), (0.42, 4.10), (0.48, 3.72),
        (0.62, 3.38), (0.86, 3.14), (0.90, 3.06), (0.80, 3.06),
        (0.56, 3.34), (0.40, 3.75), (0.32, 4.12), (0.01, 4.18),
    ]
    add_lathe(bm, bell_profile, segs=22, mat_idx=3)
    # Ringing lever arm to right (+0.55)
    add_box(bm, (0.32, 0, 4.25), (0.58, 0.08, 0.08), mat_idx=4, rot=(0, 0.2, 0))

    set_box_uv(bm, scale=0.7)
    make_mesh_obj("Bell_Structure", bm, frame_mats, parent=root, smooth=True)

    # Bell_Rope (hanging braided rope at x=+0.55)
    bm_rope = bmesh.new()
    for seg_i in range(12):
        rz = 1.05 + seg_i * 0.26
        ox = math.sin(seg_i * 0.9) * 0.015
        add_cyl(bm_rope, (0.55 + ox, 0, rz), 0.045, 0.045, 0.28, segs=8, mat_idx=0)
    add_sphere(bm_rope, (0.55, 0, 1.0), 0.08, u_segs=8, v_segs=6, mat_idx=0)
    set_box_uv(bm_rope, scale=1.0)
    make_mesh_obj("Bell_Rope", bm_rope, mats["rope"], parent=root)

    # Bell_RopeCut (coiled cut rope on ground)
    bm_cut = bmesh.new()
    for i in range(18):
        a0 = (i / 18) * math.tau * 1.8
        r = 0.28 + i * 0.012
        cx = 0.65 + math.cos(a0) * r
        cy = -0.35 + math.sin(a0) * r
        add_cyl(bm_cut, (cx, cy, 0.055), 0.045, 0.045, 0.14, segs=7, mat_idx=0, rot=(math.pi / 2, 0, a0 + math.pi / 2))
    set_box_uv(bm_cut, scale=1.0)
    make_mesh_obj("Bell_RopeCut", bm_cut, mats["rope"], parent=root)

    return root


def build_street_lamp(mats):
    """Street lamp with separate Lamp_Bulb so setStreetLamps(on/off) works."""
    root = bpy.data.objects.new("StreetLamp_Root", None)
    link_obj(root)

    bm = bmesh.new()
    # Stone/iron pedestal + fluted post
    add_cyl(bm, (0, 0, 0.25), 0.22, 0.16, 0.50, segs=8, mat_idx=0)
    add_cyl(bm, (0, 0, 0.65), 0.15, 0.11, 0.30, segs=8, mat_idx=1)
    add_cyl(bm, (0, 0, 1.90), 0.075, 0.055, 2.25, segs=10, mat_idx=1)
    add_box(bm, (0, 0, 2.90), (0.52, 0.05, 0.05), mat_idx=1)
    # Lantern cage base, 4 corner struts, pyramidal cap, finial
    add_cyl(bm, (0, 0, 3.06), 0.12, 0.20, 0.12, segs=6, mat_idx=1)
    for ang in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
        add_box(bm, (0.18 * math.cos(ang), 0.18 * math.sin(ang), 3.35), (0.03, 0.03, 0.46), mat_idx=1)
    add_cyl(bm, (0, 0, 3.68), 0.26, 0.03, 0.24, segs=6, mat_idx=1)
    add_sphere(bm, (0, 0, 3.83), 0.04, u_segs=8, v_segs=6, mat_idx=1)
    set_box_uv(bm, scale=1.0)
    make_mesh_obj("Lamp_Post", bm, [mats["stone"], mats["iron"]], parent=root, smooth=True)

    bm_b = bmesh.new()
    add_cyl(bm_b, (0, 0, 3.35), 0.13, 0.16, 0.38, segs=6, mat_idx=0)
    set_box_uv(bm_b, scale=1.0)
    make_mesh_obj("Lamp_Bulb", bm_b, mats["lamp_bulb"], parent=root, smooth=True)
    return root


def build_tree_pine(mats):
    bm = bmesh.new()
    # Gnarled trunk + roots
    add_cyl(bm, (0, 0, 1.25), 0.24, 0.14, 2.5, segs=8, mat_idx=0)
    for ang in (0.2, 2.3, 4.4):
        add_cyl(bm, (math.cos(ang) * 0.2, math.sin(ang) * 0.2, 0.25), 0.12, 0.04, 0.65, segs=6, mat_idx=0,
                rot=(math.sin(ang) * 0.6, -math.cos(ang) * 0.6, 0))
    # 4 layered pine tiers
    tiers = [(2.6, 1.95, 1.9), (3.7, 1.58, 1.7), (4.7, 1.22, 1.5), (5.6, 0.82, 1.3)]
    for tz, tr, th in tiers:
        add_cyl(bm, (0, 0, tz), tr, 0.05, th, segs=9, mat_idx=1)
    set_box_uv(bm, scale=0.45)
    return make_mesh_obj("Tree_Pine", bm, [mats["bark"], mats["foliage"]])


def build_tree_oak(mats):
    bm = bmesh.new()
    # Main trunk + 3 boughs
    add_cyl(bm, (0, 0, 1.35), 0.30, 0.18, 2.7, segs=8, mat_idx=0)
    boughs = [(-0.55, 0.2, 2.6, (0.3, 0.5, 0)), (0.5, -0.3, 2.7, (-0.4, -0.5, 0)), (0.1, 0.55, 2.8, (-0.5, 0.2, 0))]
    for bx, by, bz, rot in boughs:
        add_cyl(bm, (bx, by, bz), 0.13, 0.07, 1.3, segs=6, mat_idx=0, rot=rot)
    # 5 organic canopy clusters
    canopies = [
        ((0, 0, 4.4), 1.65, (1.2, 1.15, 0.85)),
        ((-1.15, 0.45, 3.7), 1.15, (1.05, 1.0, 0.85)),
        ((1.10, -0.55, 3.8), 1.20, (1.05, 1.05, 0.88)),
        ((0.25, 1.05, 3.9), 1.10, (1.0, 1.05, 0.82)),
        ((-0.2, -0.85, 3.95), 1.05, (1.0, 0.95, 0.85)),
    ]
    for cpos, cr, cscl in canopies:
        add_sphere(bm, cpos, cr, u_segs=9, v_segs=6, mat_idx=1, scale=cscl)
    set_box_uv(bm, scale=0.45)
    return make_mesh_obj("Tree_Oak", bm, [mats["bark"], mats["foliage"]], smooth=True)


def build_character(name, style, mats):
    """
    Articulated villager character (~2.25m tall) matching animatePerson pivots:
    - Torso (origin at hip 0, 0, 0.94)
    - Shoulders (origin at 0, 0, 1.80)
    - Head (origin at neck 0, 0, 2.02)
    - ArmL (origin at -0.44, 0, 1.76), ArmR (origin at +0.44, 0, 1.76)
    - LegL (origin at -0.18, 0, 0.94), LegR (origin at +0.18, 0, 0.94)
    Materials: fabric (clothes), fabric_dark (trousers/trim), hair, skin, leather, eye
    """
    root = bpy.data.objects.new(f"{name}_Root", None)
    link_obj(root)
    mat_list = [mats["fabric"], mats["fabric_dark"], mats["hair"], mats["skin"], mats["leather"], mats["eye"]]

    is_female = style.startswith("female")
    sturdy = style == "male_sturdy"
    slim = style in ("male_slim", "female_slim")

    w_mul = 1.12 if sturdy else (0.90 if slim else 0.98)

    # 1. Torso (origin 0, 0, 0.94)
    bm_t = bmesh.new()
    top_r = (0.31 if not is_female else 0.27) * w_mul
    waist_r = (0.28 if not is_female else 0.23) * w_mul
    add_cyl(bm_t, (0, 0, 0.44), waist_r, top_r, 0.84, segs=14, mat_idx=0)
    # Leather belt + buckle
    add_cyl(bm_t, (0, 0, 0.06), waist_r + 0.04, waist_r + 0.04, 0.13, segs=14, mat_idx=4)
    if is_female:
        # Flared skirt / apron over hips
        add_cyl(bm_t, (0, 0, -0.22), 0.44 * w_mul, waist_r + 0.02, 0.56, segs=16, mat_idx=1)
        add_box(bm_t, (0, -0.26 * w_mul, -0.18), (0.32, 0.06, 0.48), mat_idx=0, bevel=0.01)
    else:
        # Tunic hem / vest lapels
        add_cyl(bm_t, (0, 0, -0.08), waist_r + 0.06, waist_r + 0.02, 0.22, segs=14, mat_idx=0)
        add_box(bm_t, (-0.12, -0.24 * w_mul, 0.46), (0.12, 0.08, 0.62), mat_idx=1, bevel=0.01)
        add_box(bm_t, (0.12, -0.24 * w_mul, 0.46), (0.12, 0.08, 0.62), mat_idx=1, bevel=0.01)
    # Neck collar
    add_cyl(bm_t, (0, 0, 0.92), 0.13, 0.11, 0.18, segs=10, mat_idx=3)
    set_box_uv(bm_t, scale=1.0)
    make_mesh_obj(f"{name}_Torso", bm_t, mat_list, parent=root, location=(0, 0, 0.94), smooth=True)

    # 2. Shoulders (origin 0, 0, 1.80)
    bm_s = bmesh.new()
    add_sphere(bm_s, (0, 0, 0), 0.36, u_segs=14, v_segs=10, mat_idx=0, scale=(1.22 * w_mul, 0.72, 0.48))
    if is_female:
        # Shawl / collar fold
        add_cyl(bm_s, (0, 0, 0.06), 0.38 * w_mul, 0.20, 0.16, segs=14, mat_idx=1)
    set_box_uv(bm_s, scale=1.0)
    make_mesh_obj(f"{name}_Shoulders", bm_s, mat_list, parent=root, location=(0, 0, 1.80), smooth=True)

    # 3. Head (origin 0, 0, 2.02)
    bm_h = bmesh.new()
    # Smooth cranium + jaw
    add_sphere(bm_h, (0, 0, 0.14), 0.28, u_segs=18, v_segs=14, mat_idx=3, scale=(0.94, 1.0, 1.08))
    add_sphere(bm_h, (0, -0.265, 0.11), 0.042, u_segs=10, v_segs=8, mat_idx=3, scale=(0.8, 1.15, 1.1))  # nose
    # Eyes (facing -Y in Blender -> +Z in Three)
    for ex in (-0.10, 0.10):
        add_sphere(bm_h, (ex, -0.255, 0.165), 0.036, u_segs=10, v_segs=8, mat_idx=5)
    # Ears
    for ex in (-0.26, 0.26):
        add_sphere(bm_h, (ex, 0.0, 0.13), 0.055, u_segs=8, v_segs=6, mat_idx=3, scale=(0.5, 0.8, 1.1))
    # Hair per style
    add_sphere(bm_h, (0, 0.035, 0.20), 0.30, u_segs=16, v_segs=12, mat_idx=2, scale=(0.98, 1.03, 0.94))
    if style == "male_sturdy":
        add_sphere(bm_h, (0, 0.10, 0.14), 0.27, u_segs=14, v_segs=10, mat_idx=2, scale=(1.02, 0.95, 0.92))
        add_sphere(bm_h, (0, -0.18, 0.34), 0.18, u_segs=12, v_segs=8, mat_idx=2, scale=(1.2, 0.7, 0.5))
    elif style == "male_slim":
        add_sphere(bm_h, (0, 0.08, 0.18), 0.28, u_segs=14, v_segs=10, mat_idx=2, scale=(1.02, 0.98, 0.92))
        add_sphere(bm_h, (-0.06, -0.18, 0.33), 0.16, u_segs=12, v_segs=8, mat_idx=2, scale=(1.3, 0.75, 0.55), rot=(0.2, 0.25, 0))
    elif style == "female_dress":
        # Chignon bun at back + side locks
        add_sphere(bm_h, (0, 0.30, 0.15), 0.145, u_segs=12, v_segs=10, mat_idx=2)
        add_sphere(bm_h, (-0.22, 0.02, 0.06), 0.12, u_segs=10, v_segs=8, mat_idx=2, scale=(0.55, 0.95, 1.45))
        add_sphere(bm_h, (0.22, 0.02, 0.06), 0.12, u_segs=10, v_segs=8, mat_idx=2, scale=(0.55, 0.95, 1.45))
    else:
        # Longer side hair locks & back hair
        add_sphere(bm_h, (-0.21, 0.06, -0.02), 0.13, u_segs=10, v_segs=8, mat_idx=2, scale=(0.55, 1.0, 1.75))
        add_sphere(bm_h, (0.21, 0.06, -0.02), 0.13, u_segs=10, v_segs=8, mat_idx=2, scale=(0.55, 1.0, 1.75))
        add_sphere(bm_h, (0, 0.19, -0.03), 0.24, u_segs=12, v_segs=10, mat_idx=2, scale=(1.0, 0.55, 1.45))

    set_box_uv(bm_h, scale=1.0)
    make_mesh_obj(f"{name}_Head", bm_h, mat_list, parent=root, location=(0, 0, 2.02), smooth=True)

    # 4. Arms (pivots at ±0.44 * w_mul, 0, 1.76)
    arm_x = 0.43 * w_mul
    for side, sx in (("ArmL", -arm_x), ("ArmR", arm_x)):
        bm_a = bmesh.new()
        add_cyl(bm_a, (0, 0, -0.26), 0.10, 0.12, 0.50, segs=12, mat_idx=0)
        add_cyl(bm_a, (0, 0, -0.52), 0.12, 0.11, 0.08, segs=12, mat_idx=1)  # cuff
        add_sphere(bm_a, (0, 0, -0.66), 0.105, u_segs=10, v_segs=8, mat_idx=3)  # hand
        set_box_uv(bm_a, scale=1.0)
        make_mesh_obj(f"{name}_{side}", bm_a, mat_list, parent=root, location=(sx, 0, 1.76), smooth=True)

    # 5. Legs (pivots at ±0.18, 0, 0.94 -> sole at z=-0.94 -> world z=0)
    for side, lx in (("LegL", -0.18), ("LegR", 0.18)):
        bm_l = bmesh.new()
        add_cyl(bm_l, (0, 0, -0.34), 0.11, 0.145, 0.62, segs=12, mat_idx=1)
        add_cyl(bm_l, (0, 0, -0.72), 0.10, 0.115, 0.26, segs=12, mat_idx=4)  # boot shaft
        add_box(bm_l, (0, -0.06, -0.87), (0.18, 0.34, 0.13), mat_idx=4, bevel=0.025)  # boot foot (-Y is +Z forward)
        set_box_uv(bm_l, scale=1.0)
        make_mesh_obj(f"{name}_{side}", bm_l, mat_list, parent=root, location=(lx, 0, 0.94), smooth=True)

    return root


def build_werewolf(mats):
    """
    Articulated Werewolf (~2.3m hunched height) with matching pivot names:
    Werewolf_Torso, Werewolf_Shoulders, Werewolf_Head, Werewolf_ArmL/R, Werewolf_LegL/R.
    """
    root = bpy.data.objects.new("Werewolf_Root", None)
    link_obj(root)
    mat_list = [mats["fur"], mats["wood_dark"], mats["wolf_eye"], mats["claw"], mats["leather"]]

    # 1. Torso + muscular chest + furred tail (origin 0, 0, 0.98)
    bm_t = bmesh.new()
    add_cyl(bm_t, (0, -0.04, 0.44), 0.26, 0.42, 0.86, segs=12, mat_idx=0)
    # Dorsal spine tufts
    for sz in (0.20, 0.42, 0.64, 0.82):
        add_cyl(bm_t, (0, 0.32, sz), 0.12, 0.01, 0.30, segs=6, mat_idx=0, rot=(-0.9, 0, 0))
    # Torn dark breeches
    add_cyl(bm_t, (0, 0, -0.04), 0.30, 0.27, 0.24, segs=12, mat_idx=4)
    # Bushy wolf tail curving back (+Y in Blender = -Z in Three)
    add_cyl(bm_t, (0, 0.36, 0.08), 0.14, 0.09, 0.55, segs=8, mat_idx=0, rot=(-1.9, 0, 0))
    add_cyl(bm_t, (0, 0.72, 0.26), 0.11, 0.02, 0.50, segs=8, mat_idx=0, rot=(-1.2, 0, 0))
    set_box_uv(bm_t, scale=0.8)
    make_mesh_obj("Werewolf_Torso", bm_t, mat_list, parent=root, location=(0, 0, 0.98), smooth=True)

    # 2. Shoulders (origin 0, 0, 1.82)
    bm_s = bmesh.new()
    add_sphere(bm_s, (0, -0.04, 0.02), 0.44, u_segs=12, v_segs=10, mat_idx=0, scale=(1.35, 0.88, 0.62))
    set_box_uv(bm_s, scale=0.8)
    make_mesh_obj("Werewolf_Shoulders", bm_s, mat_list, parent=root, location=(0, 0, 1.82), smooth=True)

    # 3. Head: wolf skull, snout, fangs, ears, glowing eyes (origin 0, -0.08, 2.02)
    bm_h = bmesh.new()
    add_sphere(bm_h, (0, 0, 0.10), 0.29, u_segs=12, v_segs=10, mat_idx=0, scale=(0.95, 1.15, 0.96))
    # Elongated wolf snout facing -Y (+Z in Three)
    add_cyl(bm_h, (0, -0.36, 0.06), 0.19, 0.11, 0.42, segs=10, mat_idx=0, rot=(math.pi / 2 + 0.1, 0, 0))
    add_sphere(bm_h, (0, -0.56, 0.05), 0.075, u_segs=8, v_segs=6, mat_idx=1)  # nose tip
    # Lower jaw + fangs
    add_box(bm_h, (0, -0.32, -0.05), (0.18, 0.34, 0.07), mat_idx=0, bevel=0.01)
    for fx in (-0.07, 0.07):
        add_cyl(bm_h, (fx, -0.44, 0.0), 0.022, 0.003, 0.08, segs=6, mat_idx=3, rot=(math.pi, 0, 0))
    # Tall pointed ears
    for ex in (-0.21, 0.21):
        add_cyl(bm_h, (ex, 0.05, 0.38), 0.12, 0.01, 0.44, segs=6, mat_idx=0, rot=(-0.15, ex * 0.6, 0))
    # Glowing eyes
    for ex in (-0.12, 0.12):
        add_sphere(bm_h, (ex, -0.26, 0.16), 0.042, u_segs=8, v_segs=6, mat_idx=2)
    set_box_uv(bm_h, scale=0.8)
    make_mesh_obj("Werewolf_Head", bm_h, mat_list, parent=root, location=(0, -0.08, 2.02), smooth=True)

    # 4. Clawed Arms (pivots at ±0.52, -0.04, 1.78)
    for side, sx in (("ArmL", -0.52), ("ArmR", 0.52)):
        bm_a = bmesh.new()
        add_cyl(bm_a, (0, 0, -0.28), 0.12, 0.15, 0.52, segs=10, mat_idx=0)
        add_cyl(bm_a, (0, -0.04, -0.60), 0.10, 0.12, 0.36, segs=10, mat_idx=0, rot=(0.25, 0, 0))
        add_sphere(bm_a, (0, -0.08, -0.78), 0.11, u_segs=8, v_segs=6, mat_idx=0)
        # 3 curved claws
        for cx in (-0.06, 0, 0.06):
            add_cyl(bm_a, (cx, -0.14, -0.94), 0.024, 0.003, 0.24, segs=6, mat_idx=3, rot=(math.pi - 0.35, 0, 0))
        set_box_uv(bm_a, scale=0.8)
        make_mesh_obj(f"Werewolf_{side}", bm_a, mat_list, parent=root, location=(sx, -0.04, 1.78), smooth=True)

    # 5. Digitigrade Hind Legs (pivots at ±0.22, 0, 0.98)
    for side, lx in (("LegL", -0.22), ("LegR", 0.22)):
        bm_l = bmesh.new()
        add_cyl(bm_l, (0, -0.04, -0.24), 0.14, 0.17, 0.46, segs=10, mat_idx=0, rot=(-0.22, 0, 0))
        add_cyl(bm_l, (0, 0.04, -0.62), 0.10, 0.13, 0.42, segs=10, mat_idx=0, rot=(0.25, 0, 0))
        add_box(bm_l, (0, -0.08, -0.90), (0.20, 0.34, 0.14), mat_idx=0, bevel=0.02)
        for cx in (-0.06, 0, 0.06):
            add_cyl(bm_l, (cx, -0.28, -0.92), 0.02, 0.003, 0.12, segs=5, mat_idx=3, rot=(math.pi / 2, 0, 0))
        set_box_uv(bm_l, scale=0.8)
        make_mesh_obj(f"Werewolf_{side}", bm_l, mat_list, parent=root, location=(lx, 0, 0.98), smooth=True)

    return root


def build_plaza(mats):
    """Cobblestone central plaza (r=13m) with stone curb border & central bell medallion."""
    bm = bmesh.new()
    # Flat cobble disc at z=0.02
    add_cyl(bm, (0, 0, 0.01), 13.0, 13.0, 0.025, segs=40, mat_idx=0)
    # Stone curb ring segments around perimeter
    segs = 32
    for i in range(segs):
        a = (i / segs) * math.tau
        r = 13.05
        add_box(bm, (math.cos(a) * r, math.sin(a) * r, 0.05), (0.45, 2.55, 0.10), mat_idx=1, bevel=0.02, rot=(0, 0, a))
    # Central stone dais ring around emergency bell (Three (0,0,1) -> Blender (0,-1,0))
    add_cyl(bm, (0, -1.0, 0.03), 2.3, 2.2, 0.05, segs=16, mat_idx=1)
    set_box_uv(bm, scale=0.32)
    return make_mesh_obj("Village_Plaza", bm, [mats["cobble"], mats["stone"]])


def build_well(mats):
    """Village stone well with timber roof & bucket."""
    bm = bmesh.new()
    # Stone circular base & wall (built from 14 curved stone blocks)
    add_cyl(bm, (0, 0, 0.06), 1.05, 1.02, 0.12, segs=14, mat_idx=0)
    for i in range(14):
        a = (i / 14) * math.tau
        add_box(bm, (math.cos(a) * 0.80, math.sin(a) * 0.80, 0.48), (0.28, 0.39, 0.78), mat_idx=0, bevel=0.015, rot=(0, 0, a))
    add_cyl(bm, (0, 0, 0.90), 0.98, 0.98, 0.08, segs=14, mat_idx=0)
    # Posts & roof
    add_box(bm, (-0.82, 0, 1.55), (0.14, 0.14, 1.35), mat_idx=1, bevel=0.01)
    add_box(bm, (0.82, 0, 1.55), (0.14, 0.14, 1.35), mat_idx=1, bevel=0.01)
    add_prism_roof(bm, (0, 0), 2.0, 1.4, 0.75, 2.20, mat_idx=2, overhang=0.18, slab_t=0.10, ridge_along='X')
    # Windlass roller, crank, rope & wooden bucket
    add_cyl(bm, (0, 0, 1.72), 0.09, 0.09, 1.65, segs=10, mat_idx=1, rot=(0, math.pi / 2, 0))
    add_box(bm, (0.94, 0.10, 1.72), (0.06, 0.25, 0.06), mat_idx=3)
    add_cyl(bm, (0, 0, 1.40), 0.025, 0.025, 0.65, segs=6, mat_idx=4)
    add_cyl(bm, (0, 0, 1.05), 0.16, 0.20, 0.28, segs=10, mat_idx=1)
    set_box_uv(bm, scale=0.6)
    return make_mesh_obj("Prop_Well", bm, [mats["stone"], mats["wood_dark"], mats["slate"], mats["iron"], mats["rope"]])


def build_barrel(mats):
    bm = bmesh.new()
    add_cyl(bm, (0, 0, 0.17), 0.28, 0.35, 0.34, segs=14, mat_idx=0)
    add_cyl(bm, (0, 0, 0.50), 0.35, 0.35, 0.32, segs=14, mat_idx=0)
    add_cyl(bm, (0, 0, 0.83), 0.35, 0.28, 0.34, segs=14, mat_idx=0)
    for hz, hr in ((0.12, 0.305), (0.34, 0.358), (0.66, 0.358), (0.88, 0.305)):
        add_cyl(bm, (0, 0, hz), hr, hr, 0.045, segs=14, mat_idx=1)
    set_box_uv(bm, scale=1.0)
    return make_mesh_obj("Prop_Barrel", bm, [mats["wood"], mats["iron"]], smooth=True)


def build_crate(mats):
    bm = bmesh.new()
    add_box(bm, (0, 0, 0.42), (0.78, 0.78, 0.78), mat_idx=0, bevel=0.01)
    for sx in (-0.38, 0.38):
        for sy in (-0.38, 0.38):
            add_box(bm, (sx, sy, 0.42), (0.09, 0.09, 0.84), mat_idx=1, bevel=0.008)
    for sz in (0.045, 0.795):
        add_box(bm, (0, -0.39, sz), (0.84, 0.07, 0.09), mat_idx=1)
        add_box(bm, (0, 0.39, sz), (0.84, 0.07, 0.09), mat_idx=1)
        add_box(bm, (-0.39, 0, sz), (0.07, 0.84, 0.09), mat_idx=1)
        add_box(bm, (0.39, 0, sz), (0.07, 0.84, 0.09), mat_idx=1)
    set_box_uv(bm, scale=1.0)
    return make_mesh_obj("Prop_Crate", bm, [mats["wood"], mats["wood_dark"]])


def build_firewood(mats):
    bm = bmesh.new()
    # Timber rack base
    add_box(bm, (-0.55, 0, 0.45), (0.09, 0.55, 0.90), mat_idx=1, bevel=0.01)
    add_box(bm, (0.55, 0, 0.45), (0.09, 0.55, 0.90), mat_idx=1, bevel=0.01)
    add_box(bm, (0, -0.20, 0.06), (1.20, 0.09, 0.12), mat_idx=1)
    add_box(bm, (0, 0.20, 0.06), (1.20, 0.09, 0.12), mat_idx=1)
    # Stacked split logs
    for row in range(4):
        z = 0.20 + row * 0.16
        cols = 5 - (row % 2)
        for c in range(cols):
            x = (c - (cols - 1) * 0.5) * 0.20
            add_cyl(bm, (x, 0, z), 0.085, 0.085, 0.62, segs=7, mat_idx=0, rot=(math.pi / 2, 0, 0))
    # Chopping stump + embedded axe beside rack
    add_cyl(bm, (0.95, -0.1, 0.25), 0.24, 0.22, 0.50, segs=10, mat_idx=0)
    add_box(bm, (0.95, -0.1, 0.58), (0.04, 0.18, 0.18), mat_idx=2, rot=(0.2, 0.3, 0))
    add_cyl(bm, (0.95, -0.1, 0.85), 0.025, 0.025, 0.62, segs=6, mat_idx=1, rot=(0.35, 0.2, 0))
    set_box_uv(bm, scale=0.8)
    return make_mesh_obj("Prop_Firewood", bm, [mats["bark"], mats["wood_dark"], mats["iron"]])


def build_fence(mats):
    bm = bmesh.new()
    for px in (-1.5, 0.0, 1.5):
        add_box(bm, (px, 0, 0.55), (0.14, 0.14, 1.10), mat_idx=1, bevel=0.01)
    for rz in (0.40, 0.82):
        add_box(bm, (0, -0.07, rz), (3.15, 0.05, 0.12), mat_idx=0, bevel=0.008)
    set_box_uv(bm, scale=0.7)
    return make_mesh_obj("Prop_Fence", bm, [mats["wood"], mats["wood_dark"]])


def build_bench(mats):
    bm = bmesh.new()
    add_box(bm, (0, 0, 0.45), (1.80, 0.48, 0.06), mat_idx=0, bevel=0.01)
    add_box(bm, (0, 0.22, 0.82), (1.80, 0.05, 0.28), mat_idx=0, bevel=0.01)
    for lx in (-0.72, 0.72):
        add_box(bm, (lx, 0, 0.22), (0.10, 0.44, 0.44), mat_idx=1, bevel=0.01)
        add_box(bm, (lx, 0.22, 0.65), (0.09, 0.07, 0.52), mat_idx=1, bevel=0.01)
    set_box_uv(bm, scale=0.8)
    return make_mesh_obj("Prop_Bench", bm, [mats["wood"], mats["wood_dark"]])


# ---------------------------------------------------------------------------
# 4. BUILD & EXPORT ALL
# ---------------------------------------------------------------------------

def select_hierarchy(obj):
    obj.select_set(True)
    for c in obj.children_recursive:
        c.select_set(True)


def build_and_export_all(tex_paths):
    manifest = {"assets": {}}
    builders = [
        ("house", lambda m: build_house(m)),
        ("town_hall", lambda m: build_town_hall(m)),
        ("emergency_bell", lambda m: build_emergency_bell(m)),
        ("street_lamp", lambda m: build_street_lamp(m)),
        ("tree_pine", lambda m: build_tree_pine(m)),
        ("tree_oak", lambda m: build_tree_oak(m)),
        ("char_male_sturdy", lambda m: build_character("CharMaleSturdy", "male_sturdy", m)),
        ("char_male_slim", lambda m: build_character("CharMaleSlim", "male_slim", m)),
        ("char_female_dress", lambda m: build_character("CharFemaleDress", "female_dress", m)),
        ("char_female_slim", lambda m: build_character("CharFemaleSlim", "female_slim", m)),
        ("werewolf", lambda m: build_werewolf(m)),
        ("plaza", lambda m: build_plaza(m)),
        ("well", lambda m: build_well(m)),
        ("barrel", lambda m: build_barrel(m)),
        ("crate", lambda m: build_crate(m)),
        ("firewood", lambda m: build_firewood(m)),
        ("fence", lambda m: build_fence(m)),
        ("bench", lambda m: build_bench(m)),
    ]

    for asset_name, builder_fn in builders:
        clear_scene()
        mats = create_pbr_materials(tex_paths)
        root = builder_fn(mats)
        tris = count_tris(root)

        blend_path = os.path.join(BLENDER_DIR, f"{asset_name}.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)

        bpy.ops.object.select_all(action='DESELECT')
        select_hierarchy(root)

        glb_path = os.path.join(ASSETS_DIR, f"{asset_name}.glb")
        bpy.ops.export_scene.gltf(
            filepath=glb_path,
            use_selection=True,
            export_format='GLB',
            export_yup=True,
            export_apply=True,
            export_materials='EXPORT',
            export_texcoords=True,
            export_normals=True,
        )

        glb_bytes = os.path.getsize(glb_path)
        manifest["assets"][asset_name] = {
            "blend": os.path.relpath(blend_path, ROOT_DIR),
            "glb": os.path.relpath(glb_path, ROOT_DIR),
            "tris": tris,
            "glb_bytes": glb_bytes,
        }
        print(f"[build_assets] {asset_name:20s} | tris={tris:5d} | GLB={glb_bytes / 1024:6.1f} KB")

    manifest_path = os.path.join(ASSETS_DIR, "asset_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"[build_assets] Wrote manifest: {manifest_path}")


if __name__ == "__main__":
    force_bake = "--rebake" in sys.argv
    tex_paths = bake_all_textures(size=512, force=force_bake)
    build_and_export_all(tex_paths)
