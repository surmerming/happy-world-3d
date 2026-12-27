"""Blender --background --factory-startup --python scripts/build-panda-habitat.py

Builds the static enclosure props for the giant panda 3D habitat:
mossy rockery, pond rim stones, a log climbing frame, and timber fences.
Coordinates below are written in Three.js space (x right, y up, z toward the
viewer) and converted to Blender space on output. Vertex colours and UVs are
baked so the runtime only has to supply its procedural materials.
"""
from pathlib import Path
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = ROOT / "src" / "habitats" / "giant-panda-enclosure.glb"
OUT_BLEND = ROOT / "art" / "giant-panda-habitat.blend"


def three_to_blender(v):
    return Vector((v.x, -v.z, v.y))


def fbm(v, octaves=4, lacunarity=2.05, gain=0.5):
    total, amp, co = 0.0, 0.5, Vector(v)
    for _ in range(octaves):
        total += amp * noise.noise(co)
        co *= lacunarity
        amp *= gain
    return total


class Builder:
    """Accumulates triangles with per-loop colours and UVs."""

    def __init__(self):
        self.verts = []
        self.faces = []
        self.cols = []
        self.uvs = []

    def add(self, vs, fs, cols, uvs=None, uv_scale=0.7):
        base = len(self.verts)
        self.verts.extend(three_to_blender(v) for v in vs)
        for f in fs:
            self.faces.append(tuple(base + i for i in f))
            pts = [vs[i] for i in f]
            normal = face_normal(pts)
            axis = max(range(3), key=lambda k: abs(normal[k]))
            for i in f:
                self.cols.append(cols[i])
            if uvs is not None:
                self.uvs.extend(uvs[i] for i in f)
            else:
                for p in pts:
                    if axis == 0:
                        uv = (p.z, p.y)
                    elif axis == 1:
                        uv = (p.x, p.z)
                    else:
                        uv = (p.x, p.y)
                    self.uvs.append((uv[0] * uv_scale, uv[1] * uv_scale))


def face_normal(pts):
    n = Vector((0, 0, 0))
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        n.x += (a.y - b.y) * (a.z + b.z)
        n.y += (a.z - b.z) * (a.x + b.x)
        n.z += (a.x - b.x) * (a.y + b.y)
    if n.length > 1e-9:
        n.normalize()
    return n


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def scale_col(c, k):
    return tuple(max(0.0, min(1.0, x * k)) for x in c)


# Unit icosphere reused for every rock.
_bm = bmesh.new()
bmesh.ops.create_icosphere(_bm, subdivisions=3, radius=1.0)
_bm.verts.ensure_lookup_table()
ICO_V = [v.co.copy() for v in _bm.verts]
ICO_F = [tuple(v.index for v in f.verts) for f in _bm.faces]
_bm.free()

ROCK_LIGHT = (0.34, 0.315, 0.265)
ROCK_DARK = (0.145, 0.13, 0.11)
MOSS = (0.07, 0.108, 0.028)
MOSS_LIGHT = (0.125, 0.165, 0.048)

WOOD = (0.285, 0.172, 0.082)
WOOD_LIGHT = (0.44, 0.295, 0.15)
WOOD_DARK = (0.13, 0.074, 0.036)


def add_rock(mb, center, scale, yaw, moss, seed, sink=0.38):
    rng = random.Random(seed)
    off = Vector((rng.uniform(-8, 8), rng.uniform(-8, 8), rng.uniform(-8, 8)))
    rot = Matrix.Rotation(yaw, 3, "Y")
    c = Vector(center)
    vs, cols = [], []
    for d in ICO_V:
        p = d * (1.0 + 0.30 * fbm(d * 1.35 + off, 4) + 0.12 * fbm(d * 3.4 + off, 2))
        # Chisel a couple of broad flat faces so the boulder reads as angular.
        for k in range(3):
            lim = 0.58 + 0.15 * noise.noise(d * 1.7 + off + Vector((k * 3.1, k * 1.7, k * 2.3)))
            if p[k] > lim:
                p[k] = lim + (p[k] - lim) * 0.18
        # Flatten the underside so it beds into the terrain.
        if p.y < -0.42:
            p.y = -0.42 + (p.y + 0.42) * 0.25
        local = Vector((p.x * scale[0], p.y * scale[1], p.z * scale[2]))
        local = rot @ local
        v = local + c
        v.y = c.y + (local.y + sink) * (1.0 if local.y < 0 else 1.0)
        vs.append(v)
        up = max(0.0, d.y)
        moss_t = max(0.0, min(1.0, (up - 0.34) / 0.5)) * moss
        grain = 0.5 + 0.5 * noise.noise(d * 3.1 + off)
        base = mix(ROCK_DARK, ROCK_LIGHT, 0.4 + 0.6 * grain)
        col = mix(base, mix(MOSS, MOSS_LIGHT, grain), moss_t)
        cols.append(scale_col(col, 0.9 + 0.2 * (0.5 + 0.5 * fbm(d * 5.0 + off, 2))))
    mb.add(vs, ICO_F, cols, uv_scale=0.55)


def add_log(mb, p0, p1, r0, r1, color=WOOD, seed=0, sides=10, segs=5, bend=0.035):
    rng = random.Random(seed)
    a, b = Vector(p0), Vector(p1)
    axis = b - a
    length = axis.length
    t_dir = axis / length
    ref = Vector((0, 0, 1)) if abs(t_dir.y) > 0.85 else Vector((0, 1, 0))
    u = t_dir.cross(ref).normalized()
    v = t_dir.cross(u).normalized()
    lean = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * bend
    vs, uvs, cols = [], [], []
    for s in range(segs + 1):
        t = s / segs
        center = a + axis * t + lean * math.sin(math.pi * t)
        r = r0 + (r1 - r0) * t
        r *= 1.0 + 0.06 * noise.noise(Vector((seed * 0.31, t * 4.0, 0.5)))
        for i in range(sides):
            ang = i / sides * math.tau
            # Knotty ridges along the bark.
            ridge = 1.0 + 0.055 * math.sin(ang * 3 + t * 5.0 + seed)
            p = center + (u * math.cos(ang) + v * math.sin(ang)) * r * ridge
            vs.append(p)
            uvs.append((t * length * 0.62, i / sides * 1.9))
            streak = 0.5 + 0.5 * math.sin(ang * 3.0 + seed * 1.3 + t * 2.0)
            shade = 0.62 + 0.5 * (0.5 + 0.5 * noise.noise(Vector((t * 6.0 + seed, ang * 1.4, seed))))
            c = mix(scale_col(color, 0.74), color, streak)
            cols.append(scale_col(c, shade))
    fs = []
    for s in range(segs):
        for i in range(sides):
            j = (i + 1) % sides
            a0, a1 = s * sides + i, s * sides + j
            b0, b1 = (s + 1) * sides + i, (s + 1) * sides + j
            fs.append((a0, a1, b1, b0))
    segments = len(mb.verts)
    # End caps with slightly domed centres.
    for end, ring in ((0, 0), (1, segs * sides)):
        center_idx = len(vs)
        cap_center = (a if end == 0 else b) + (t_dir * (-0.015 if end == 0 else 0.015))
        vs.append(cap_center)
        uvs.append((0.0, 0.0))
        cols.append(scale_col(color, 0.72))
        order = list(range(ring, ring + sides))
        if end == 1:
            order.reverse()
        for i in range(sides):
            fs.append((center_idx, order[i], order[(i + 1) % sides]))
    mb.add(vs, fs, cols, uvs=uvs)


def add_box(mb, center, u, v, w, half, color, seed=0, streak_axis=0):
    rng = random.Random(seed)
    c = Vector(center)
    u, v, w = Vector(u).normalized(), Vector(v).normalized(), Vector(w).normalized()
    tints = [(0.86 + 0.28 * rng.random()) for _ in range(6)]
    corners = []
    for sz in (-1, 1):
        for sy in (-1, 1):
            for sx in (-1, 1):
                corners.append(
                    c + u * (half[0] * sx) + v * (half[1] * sy) + w * (half[2] * sz)
                )
    faces = [
        (0, 2, 3, 1),
        (4, 5, 7, 6),
        (0, 1, 5, 4),
        (2, 6, 7, 3),
        (0, 4, 6, 2),
        (1, 3, 7, 5),
    ]
    # Make sure the winding faces outward.
    fixed = []
    for f in faces:
        pts = [corners[i] for i in f]
        n = face_normal(pts)
        mid = sum(pts, Vector((0, 0, 0))) / 4
        if n.dot(mid - c) < 0:
            f = tuple(reversed(f))
        fixed.append(f)
    cols = []
    for i, p in enumerate(corners):
        along = (p - c)
        t = along.dot((u, v, w)[streak_axis]) / max(half[streak_axis], 1e-5)
        grain = 0.55 + 0.45 * noise.noise(Vector((p.x * 5.0 + seed, p.y * 9.0, p.z * 5.0)))
        col = mix(scale_col(color, 0.68), WOOD_LIGHT, 0.22 * grain * (0.5 + 0.5 * t))
        cols.append(scale_col(col, tints[i % len(tints)]))
    mb.add(corners, fixed, cols, uv_scale=0.85)


def rot_u(yaw, tilt=0.0, roll=0.0):
    m = Matrix.Rotation(yaw, 3, "Y") @ Matrix.Rotation(tilt, 3, "X") @ Matrix.Rotation(roll, 3, "Z")
    return (m @ Vector((1, 0, 0)), m @ Vector((0, 1, 0)), m @ Vector((0, 0, 1)))


def build_rocks():
    mb = Builder()
    rng = random.Random(7)
    # Rockery clusters framing the panda and the back of the enclosure.
    clusters = [
        # (x, ground y offset, z, sx, sy, sz, yaw, moss, seed)
        ((-2.95, 0.28, -2.15), (0.92, 0.66, 0.78), 0.4, 1.0, 11),
        ((-3.85, 0.12, -1.45), (0.74, 0.48, 0.60), -0.5, 0.9, 12),
        ((-1.58, 0.05, -1.35), (0.44, 0.30, 0.36), 1.1, 0.75, 13),
        ((-3.25, 0.30, -3.00), (0.82, 0.68, 0.68), 2.2, 1.0, 14),
        ((-0.55, 0.15, -2.55), (0.64, 0.48, 0.54), 0.8, 0.9, 15),
        ((0.95, 0.09, -3.05), (0.52, 0.40, 0.44), -0.7, 0.85, 16),
        ((4.60, 0.24, -2.70), (0.92, 0.68, 0.78), 1.6, 1.0, 17),
        ((5.35, 0.10, -1.55), (0.66, 0.46, 0.54), 0.2, 0.88, 18),
        ((3.85, 0.18, -3.25), (0.68, 0.52, 0.58), 2.6, 0.95, 19),
        ((1.62, 0.05, 2.05), (0.22, 0.13, 0.18), 0.5, 0.6, 20),
        ((-1.88, 0.04, 2.05), (0.2, 0.12, 0.22), 1.2, 0.65, 21),
        ((-1.1, 0.03, 2.72), (0.15, 0.09, 0.14), 2.0, 0.55, 22),
        ((-4.30, 0.14, 0.55), (0.50, 0.36, 0.42), 1.9, 0.9, 23),
        ((4.35, 0.08, 2.75), (0.34, 0.24, 0.30), -1.2, 0.75, 24),
    ]
    for (x, y, z), s, yaw, moss, seed in clusters:
        add_rock(mb, (x, y + s[1] * 0.42, z), s, yaw, moss, seed)

    # Pond rim stones.
    px, pz, rx, rz = 2.4, 1.0, 1.3, 0.86
    for i in range(11):
        ang = i / 11 * math.tau + rng.uniform(-0.12, 0.12)
        k = 0.95 + rng.uniform(-0.04, 0.07)
        x = px + math.cos(ang) * rx * k
        z = pz + math.sin(ang) * rz * k
        s = (rng.uniform(0.17, 0.3), rng.uniform(0.07, 0.125), rng.uniform(0.15, 0.26))
        add_rock(mb, (x, 0.02 + s[1] * 0.3, z), s, rng.uniform(0, 3.1), 0.35, 100 + i)
    # A pair of larger boulders anchoring the pond.
    add_rock(mb, (3.56, 0.08, 0.5), (0.44, 0.32, 0.4), 0.8, 0.9, 131)
    add_rock(mb, (1.62, 0.02, 0.78), (0.30, 0.18, 0.3), -0.6, 0.7, 132)
    return mb


def build_wood():
    mb = Builder()
    posts = [
        (1.50, -3.07, 1.30),
        (3.34, -3.07, 1.56),
        (1.50, -1.83, 1.24),
        (3.34, -1.83, 1.18),
    ]
    rng = random.Random(21)
    for i, (x, z, h) in enumerate(posts):
        lean = Vector((rng.uniform(-0.05, 0.05), 0, rng.uniform(-0.04, 0.04)))
        add_log(
            mb,
            (x, -0.22, z),
            (x + lean.x, h, z + lean.z),
            0.115,
            0.088,
            WOOD,
            seed=30 + i,
            bend=0.02,
        )
    # Deck planks.
    for i in range(6):
        z = -3.02 + i * 0.226
        y = 1.175 + rng.uniform(-0.008, 0.008)
        yaw = rng.uniform(-0.018, 0.018)
        u, v, w = rot_u(yaw)
        add_box(
            mb,
            (2.42 + rng.uniform(-0.03, 0.03), y, z),
            u,
            v,
            w,
            (1.09, 0.032, 0.101),
            mix(WOOD, WOOD_LIGHT, 0.35 + 0.25 * rng.random()),
            seed=50 + i,
            streak_axis=0,
        )
    # Support beams under the deck.
    for z in (-2.96, -1.94):
        add_log(mb, (1.40, 1.055, z), (3.44, 1.055, z), 0.075, 0.07, WOOD, seed=60 + int(z * -10), bend=0.015)
    # X-bracing on the rear face.
    add_log(mb, (1.54, 0.16, -3.06), (3.28, 1.24, -3.06), 0.05, 0.045, WOOD, seed=71, bend=0.01)
    add_log(mb, (3.30, 0.16, -3.06), (1.56, 1.22, -3.06), 0.05, 0.045, WOOD, seed=72, bend=0.01)
    # Ramp from the lawn up to the deck.
    a = Vector((1.02, 0.05, -1.05))
    b = Vector((1.72, 1.16, -2.05))
    d = (b - a).normalized()
    side = Vector((d.z, 0, -d.x)).normalized()
    if side.x < 0:
        side = -side
    for off in (-0.36, 0.36):
        add_log(
            mb,
            a + side * off,
            b + side * off,
            0.058,
            0.052,
            WOOD,
            seed=80 + int(off * 10),
            bend=0.012,
        )
    for i in range(6):
        t = 0.12 + i * 0.145
        c = a + (b - a) * t + Vector((0, 0.055, 0))
        across = side
        along = Vector((-d.z, 0, d.x)).normalized()
        normal = along.cross(across).normalized()
        if normal.y < 0:
            normal = -normal
        add_box(
            mb,
            c,
            across,
            normal,
            along,
            (0.40, 0.034, 0.075),
            mix(WOOD, WOOD_LIGHT, 0.3 + 0.2 * rng.random()),
            seed=90 + i,
            streak_axis=0,
        )
    # Balance log extending from the frame towards the pond.
    add_log(mb, (3.30, 0.66, -1.78), (4.22, 0.44, -0.58), 0.10, 0.085, WOOD, seed=111, bend=0.03)
    add_log(mb, (3.75, -0.18, -1.18), (3.77, 0.52, -1.16), 0.085, 0.075, WOOD, seed=112, bend=0.012)

    # Perimeter fences: left run, right run and a low front rail.
    def fence(pts, heights, rail_heights, seed):
        last = None
        for i, (x, z) in enumerate(pts):
            h = heights[i % len(heights)]
            top = Vector((x + rng.uniform(-0.04, 0.04), h, z + rng.uniform(-0.04, 0.04)))
            add_log(mb, (x, -0.2, z), top, 0.085, 0.068, WOOD, seed=seed + i, bend=0.02)
            if last is not None:
                for j, ry in enumerate(rail_heights):
                    lx, ly, lz = last
                    p0 = Vector((lx, ry + rng.uniform(-0.03, 0.03), lz))
                    p1 = Vector((top.x, ry + rng.uniform(-0.03, 0.03), top.z))
                    add_log(mb, p0, p1, 0.05, 0.048, WOOD, seed=seed + 20 + i * 3 + j, bend=0.02)
            last = (top.x, top.y, top.z)

    left_pts = [(-4.95, -4.2), (-5.02, -2.5), (-4.96, -0.8), (-5.04, 0.9), (-4.98, 2.6)]
    fence(left_pts, [1.04, 0.98, 1.05, 0.97, 1.02], (0.5, 0.84), 200)
    right_pts = [(5.42, -4.2), (5.48, -2.6), (5.44, -1.0), (5.5, 0.6), (5.45, 2.2)]
    fence(right_pts, [1.0, 1.04, 0.98, 1.02, 0.99], (0.48, 0.82), 240)
    front_pts = [(2.12, 3.35), (3.76, 3.44), (5.36, 3.18)]
    fence(front_pts, [0.92, 0.88, 0.9], (0.44, 0.74), 280)
    return mb


def make_object(name, mb):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in mb.verts], [], mb.faces)
    mesh.validate()
    mesh.update()
    col = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="CORNER")
    for i, c in enumerate(mb.cols):
        col.data[i].color = (c[0], c[1], c[2], 1.0)
    uv = mesh.uv_layers.new(name="UVMap")
    for i, t in enumerate(mb.uvs):
        uv.data[i].uv = t
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def main():
    if not bpy.app.background:
        raise RuntimeError("Run this script with Blender --background")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rocks = make_object("rocks", build_rocks())
    wood = make_object("wood", build_wood())
    print("rocks", len(rocks.data.vertices), "verts", len(rocks.data.polygons), "faces")
    print("wood", len(wood.data.vertices), "verts", len(wood.data.polygons), "faces")
    OUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    OUT_BLEND.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_texcoords=True,
        export_normals=True,
    )
    print("exported", OUT_GLB, OUT_GLB.stat().st_size, "bytes")


main()