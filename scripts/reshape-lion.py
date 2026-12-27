"""Medium hand-reshape for the African lion rest mesh.

Run headless on the rigged blend:
  Blender --background --factory-startup art/african-lion.blend \
      --python scripts/reshape-lion.py

Edits rest-mesh vertex coordinates (body + tail), nudges leg armature bones
laterally to match, saves the blend and re-exports src/models/african-lion-web.glb.
"""
from pathlib import Path

import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
scene = bpy.context.scene

body = next(o for o in scene.objects if o.type == "MESH" and o.data.name != "Tail")
tail = next(o for o in scene.objects if o.type == "MESH" and o.data.name == "Tail")
arm = next(o for o in scene.objects if o.type == "ARMATURE")

me = body.data
p = np.empty(len(me.vertices) * 3, np.float32)
me.vertices.foreach_get("co", p.ravel())
p = p.reshape(-1, 3)

# Per-vertex group weights.
groups = {g.name: np.zeros(len(p)) for g in body.vertex_groups}
for v in me.vertices:
    for vg in v.groups:
        groups[body.vertex_groups[vg.group].name][v.index] = vg.weight

# Body frame: forward (chest -> muzzle), lateral, up.
f = np.array([0.730, -0.684, 0.0])
f /= np.linalg.norm(f)
s = np.cross(np.array([0.0, 0.0, 1.0]), f)
C = np.array([0.0, -0.05, 0.05])


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


x, y, z = p.T

# Combined leg weights.
legs = {
    "FL": groups["Upper.Fore.L"] + groups["Lower.Fore.L"] + groups["Paw.Fore.L"],
    "FR": groups["Upper.Fore.R"] + groups["Lower.Fore.R"] + groups["Paw.Fore.R"],
    "HL": groups["Upper.Hind.L"] + groups["Lower.Hind.L"] + groups["Paw.Hind.L"],
    "HR": groups["Upper.Hind.R"] + groups["Lower.Hind.R"] + groups["Paw.Hind.R"],
}

headW = ramp(0.15, 0.35, groups["Head"] + groups["Neck"])
torso = 1.0 - headW

# 1. Lengthen torso along the body axis (front forward, rear backward).
t = (p - C) @ f
w_len = torso * ramp(-0.34, -0.20, z)
p += np.outer(t * 0.105 * w_len, f)

# 2. Narrow the barrel chest laterally.
d = (p - C) @ s
w_nar = torso * ramp(-0.16, 0.0, z) * ramp(0.22, 0.12, z)
p -= np.outer(d * 0.15 * w_nar, s)

# 3. Tuck the belly: raise the underside and pull it inward.
w_bel = torso * ramp(-0.02, -0.12, z)
p[:, 2] += (0.02 - p[:, 2]) * 0.32 * w_bel
p -= np.outer(d * 0.22 * w_bel, s)

# 4. Hindquarter / thigh volume: bulge the upper hind legs laterally, round croup.
w_th = torso * ramp(-0.10, -0.22, x) * ramp(-0.27, -0.08, z)
side = np.sign(d)
side[side == 0] = 1.0
p += np.outer(side * 0.065 * w_th, s)
# Round the rump: pull the rear face inward/up so it is not a flat blob.
w_cr = torso * ramp(-0.30, -0.38, x) * ramp(-0.05, 0.12, z)
p -= np.outer(w_cr * 0.03, f)
p[:, 2] += 0.015 * w_cr

# 5. Separate the four legs laterally (L +s, R -s); paws spread a touch more.
sep = {"FL": 0.035, "FR": -0.035, "HL": 0.030, "HR": -0.030}
for k, w in legs.items():
    p += np.outer(sep[k] * w, s)
pawW = (groups["Paw.Fore.L"] + groups["Paw.Fore.R"] +
        groups["Paw.Hind.L"] + groups["Paw.Hind.R"])
for k, w in legs.items():
    p += np.outer(np.sign(sep[k]) * 0.020 * pawW * (w > 0.5), s)

# 6. Push the two head-side ear bumps outward and slightly up.
w_ear = headW * ramp(0.34, 0.40, z)
p += np.outer(side * 0.035 * w_ear, s)
p[:, 2] += 0.018 * w_ear

# 6b. Gentle Laplacian smoothing on the back to soften subdivision ridge bumps.
from collections import defaultdict

adj = defaultdict(set)
for poly in me.polygons:
    vs = poly.vertices[:]
    for i in range(len(vs)):
        a, b = vs[i], vs[(i + 1) % len(vs)]
        adj[a].add(b)
        adj[b].add(a)
lap = np.zeros_like(p)
for i, ns in adj.items():
    lap[i] = p[list(ns)].mean(axis=0)
w_sm = torso * ramp(0.08, 0.18, z)
p = p + (lap - p) * (0.35 * w_sm)[:, None]

# Write body coordinates back.
me.vertices.foreach_set("co", p.ravel())
me.update()

# 7. Tail root onto the rear midline (pull base Y toward 0).
tp = np.empty(len(tail.data.vertices) * 3, np.float32)
tail.data.vertices.foreach_get("co", tp.ravel())
tp = tp.reshape(-1, 3)
base = ramp(-0.40, -0.46, tp[:, 0])
tp[:, 1] += (0.0 - tp[:, 1]) * 0.55 * base
tail.data.vertices.foreach_set("co", tp.ravel())
tail.data.update()

# 8. Nudge leg bones laterally (edit bones) so rest pose matches reshaped legs.
from mathutils import Vector

bone_side = {
    "Fore.L": ("Upper.Fore.L", "Lower.Fore.L", "Paw.Fore.L", 0.035),
    "Fore.R": ("Upper.Fore.R", "Lower.Fore.R", "Paw.Fore.R", -0.035),
    "Hind.L": ("Upper.Hind.L", "Lower.Hind.L", "Paw.Hind.L", 0.030),
    "Hind.R": ("Upper.Hind.R", "Lower.Hind.R", "Paw.Hind.R", -0.030),
}
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
edit_bones = arm.data.edit_bones
for _, (up, low, paw_b, off) in bone_side.items():
    for bname, k in ((up, 0.5), (low, 1.0), (paw_b, 1.0)):
        eb = edit_bones.get(bname)
        if eb is None:
            continue
        delta = Vector((s[0] * off * k, s[1] * off * k, s[2] * off * k))
        eb.head += delta
        eb.tail += delta
bpy.ops.object.mode_set(mode="OBJECT")

# Save blend and re-export the web GLB (keep skins + animations).
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art/african-lion.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(root / "src/models/african-lion-web.glb"),
    export_animation_mode="ACTIONS",
    export_skins=True,
    export_animations=True,
    export_frame_range=False,
    export_image_format="AUTO",
)
print("RESHAPE_DONE")
