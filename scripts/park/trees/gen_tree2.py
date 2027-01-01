"""精品树木生成器：先设计剪影，再由冠团驱动枝干与三层树冠。

用法：
  Blender --background --factory-startup --python scripts/park/trees/gen_tree2.py -- \
      --species oak --variant 0 --lod 0 --out prototype/park-3d/assets/trees/oak_v0_lod0.glb

与 gen_tree.py（旧管线，四顶点平面叶簇）的区别：
- 树形是「设计」出来的：配置里写死 3~5 个大冠团的位置与大小，主枝朝冠团中心生长，
  二级枝朝冠团表面的随机点生长。先有剪影，再有枝干。
- 树冠分三层：
    L1 立体冠团 —— 不规则椭球实体（不透明），树冠的主体与厚度；
    L2 弧面叶簇 —— 3×3 顶点、中心外凸的曲面片，贴叶团图集，侧面不再是纸；
    L3 独立叶片 —— 成组生长的闭合叶片，叶脊隆起，叶尖略下垂。
- 三个材质：bark（枝干）/ canopy（冠团实体，不透明）/ leaf（叶簇与叶片，alphaTest）。
- 树干有 S 形弯曲、偏心、树结与纵向树皮条纹；根部有放射状树根埋入地面。
"""
import argparse
import math
import os
import random
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tree_lib import (  # noqa: E402
    Builder,
    blob,
    catmull,
    curved_card,
    bud,
    export_glb,
    flower,
    mix,
    lin,
    make_material,
    ramp,
    scale_color,
    sweep,
)

tau = math.tau
SAMPLES = 24
COLS, ROWS = 4, 3

SPECIES = {
    "oak": dict(
        height=3.0,
        trunk_r=(0.82, 0.44),
        trunk_bend=0.24,
        trunk_lean=(0.2, -0.12),
        knots=((0.34, 0.22), (0.66, 0.15)),
        roots=5,
        root_len=(0.7, 1.15),
        primary_r=(0.32, 0.11),
        secondaries=3,
        secondary_len=(1.1, 1.7),
        secondary_r=(0.11, 0.045),
        twigs=2,
        twig_len=(0.55, 0.9),
        twig_r=(0.05, 0.02),
        # 剪影设计：主冠团居中偏上，四个次级冠团环绕、高低错落，重心略偏
        lobes=[
            dict(pos=(-0.36, 0.15, 6.64), r=(2.75, 2.65, 2.1)),
            dict(pos=(2.5, 0.5, 5.42), r=(2.1, 2.0, 1.55)),
            dict(pos=(-2.4, 0.68, 5.25), r=(2.05, 1.95, 1.5)),
            dict(pos=(1.02, -2.15, 4.8), r=(1.79, 1.72, 1.38)),
            dict(pos=(-0.95, 2.25, 6.2), r=(1.65, 1.65, 1.3)),
        ],
        cluster_cells=(0, 1, 2, 3),
        clusters=360,
        blades=110,
        cluster_scale=0.62,
        blade_size=(0.62, 0.95),
        bark=[(0.0, lin("#7a553d")), (0.55, lin("#9c7250")), (1.0, lin("#b98d66"))],
        leaf=[(0.0, lin("#24654a")), (0.34, lin("#449448")), (0.68, lin("#88c744")), (1.0, lin("#cce965"))],
    ),
    "blossom": dict(
        height=2.5,
        trunk_r=(0.62, 0.34),
        trunk_bend=0.25,
        trunk_lean=(-0.25, 0.15),
        knots=((0.42, 0.18),),
        roots=4,
        root_len=(0.6, 1.0),
        primary_r=(0.26, 0.09),
        secondaries=2,
        secondary_len=(1.0, 1.5),
        secondary_r=(0.1, 0.04),
        twigs=1,
        twig_len=(0.6, 0.95),
        twig_r=(0.045, 0.018),
        # 花树：枝干优雅伸展，冠团横向舒展略扁，花团锦簇
        lobes=[
            dict(pos=(-0.55, 0.1, 5.68), r=(2.4, 2.3, 1.65)),
            dict(pos=(2.3, 0.4, 4.6), r=(1.9, 1.8, 1.3)),
            dict(pos=(-2.2, 0.9, 4.9), r=(1.85, 1.75, 1.25)),
            dict(pos=(0.3, -2.1, 4.3), r=(1.8, 1.7, 1.2)),
            dict(pos=(-0.8, 2.1, 5.4), r=(1.5, 1.5, 1.1)),
        ],
        cluster_cells=(0, 1, 2, 3),
        clusters=225,
        blades=30,
        cluster_scale=0.54,
        blade_size=(0.45, 0.7),
        flowers=210,
        flower_size=(0.19, 0.32),
        flower_petal=[lin("#f47e99"), lin("#ee7ba3"), lin("#ffb7c6"), lin("#ffe0da")],
        flower_core=lin("#ffe08a"),
        buds=20,
        bud_color=lin("#e0628f"),
        bark=[(0.0, lin("#6e4a3a")), (0.55, lin("#8a6450")), (1.0, lin("#a57f66"))],
        leaf=[(0.0, lin("#6fa040")), (0.34, lin("#8fba4c")), (0.68, lin("#b2d25c")), (1.0, lin("#d8e87a"))],
        canopy=[(0.0, lin("#b8496f")), (0.5, lin("#d9708f")), (1.0, lin("#f29bb5"))],
    ),
    "pine": dict(
        height=8.4,
        trunk_r=(0.5, 0.08),
        trunk_bend=0.12,
        trunk_lean=(0.05, 0.0),
        knots=(),
        roots=4,
        root_len=(0.5, 0.9),
        primary_r=(0.11, 0.03),
        secondaries=0,  # 塔形冠内只保留轮生主枝，避免末梢穿出树冠
        secondary_len=(0.5, 0.8),
        secondary_r=(0.045, 0.02),
        twigs=0,
        # 层层舒展：自下而上逐层收窄成塔形，枝梢微微下垂
        lobes=[
            dict(pos=(0.0, 0.0, 3.0), r=(2.56, 2.56, 1.28), branch="rim", branches=5),
            dict(pos=(0.0, 0.0, 4.4), r=(2.14, 2.14, 1.24), branch="rim", branches=5),
            dict(pos=(0.0, 0.0, 5.7), r=(1.74, 1.74, 1.15), branch="rim", branches=5),
            dict(pos=(0.0, 0.0, 6.8), r=(1.35, 1.35, 1.08), branch="rim", branches=4),
            dict(pos=(0.0, 0.0, 8.05), r=(0.86, 0.86, 1.22), branch="rim", branches=3),
        ],
        cluster_cells=(4, 5),
        clusters=260,
        blades=0,
        cluster_scale=0.64,
        blade_size=(0.5, 0.7),
        bark=[(0.0, lin("#6a4a36")), (0.6, lin("#86603f")), (1.0, lin("#9a7250"))],
        leaf=[(0.0, lin("#3a7a54")), (0.36, lin("#4d9360")), (0.68, lin("#6dae68")), (1.0, lin("#a4cb78"))],
    ),
    "acacia": dict(
        height=2.6,
        trunk_r=(0.56, 0.3),
        trunk_bend=0.3,
        trunk_lean=(0.35, 0.1),
        knots=((0.4, 0.16),),
        roots=4,
        root_len=(0.6, 1.0),
        primary_r=(0.24, 0.08),
        secondaries=3,
        secondary_len=(1.1, 1.6),
        secondary_r=(0.09, 0.04),
        twigs=2,
        twig_len=(0.55, 0.85),
        twig_r=(0.04, 0.016),
        # 宽阔伞状、横向舒展
        lobes=[
            dict(pos=(0.3, 0.0, 5.3), r=(3.1, 3.0, 0.85)),
            dict(pos=(2.9, 0.6, 5.0), r=(2.3, 2.2, 0.7)),
            dict(pos=(-2.6, 0.9, 5.1), r=(2.3, 2.2, 0.7)),
            dict(pos=(0.4, -2.7, 4.9), r=(2.2, 2.1, 0.68)),
            dict(pos=(-0.6, 2.8, 5.2), r=(2.1, 2.0, 0.66)),
        ],
        cluster_cells=(6, 7, 0),
        clusters=300,
        blades=80,
        cluster_scale=0.4,
        blade_size=(0.5, 0.75),
        bark=[(0.0, lin("#6c503a")), (0.55, lin("#8e6d4c")), (1.0, lin("#a8855e"))],
        leaf=[(0.0, lin("#5f7630")), (0.36, lin("#7b9138")), (0.68, lin("#9cad4a")), (1.0, lin("#c8c868"))],
    ),
    "shrub": dict(
        height=0.9,
        trunk_r=(0.3, 0.2),
        trunk_bend=0.0,
        trunk_lean=(0.0, 0.0),
        knots=(),
        roots=0,
        root_len=(0.3, 0.5),
        primary_r=(0.1, 0.04),
        secondaries=1,
        secondary_len=(0.4, 0.6),
        secondary_r=(0.04, 0.02),
        twigs=0,
        # 饱满、低矮，嫩叶与小花点缀
        lobes=[
            dict(pos=(0.0, 0.0, 1.18), r=(1.35, 1.3, 1.12)),
            dict(pos=(1.0, 0.3, 0.56), r=(0.95, 0.9, 0.72)),
            dict(pos=(-0.95, 0.4, 0.61), r=(0.95, 0.9, 0.75)),
            dict(pos=(0.1, -0.95, 0.52), r=(0.9, 0.85, 0.7)),
        ],
        cluster_cells=(6, 7),
        clusters=130,
        blades=30,
        cluster_scale=0.55,
        blade_size=(0.4, 0.6),
        flowers=16,
        flower_size=(0.16, 0.24),
        flower_petal=[lin("#fff0f5"), lin("#ffd9e6")],
        flower_core=lin("#ffd66b"),
        buds=0,
        bud_color=lin("#f2a7c0"),
        bark=[(0.0, lin("#6a4e38")), (1.0, lin("#93704f"))],
        leaf=[(0.0, lin("#4c7236")), (0.36, lin("#6d923c")), (0.68, lin("#97ad45")), (1.0, lin("#c2c95e"))],
    ),
}

LODS = {
    0: dict(trunk=(16, 14), primary=(8, 9), secondary=(6, 6), twig=None, blob=(18, 11), cluster=1.0, blade=1.0, flower=1.0, root=6),
    1: dict(trunk=(8, 8), primary=(6, 6), secondary=(4, 3), twig=None, blob=(10, 6), cluster=0.32, blade=0.15, flower=0.25, root=5),
    2: dict(trunk=(6, 5), primary=(4, 4), secondary=None, twig=None, blob=(5, 3), cluster=0.06, blade=0.0, flower=0.0, root=0),
}


def at(pts, t):
    return pts[min(SAMPLES - 1, max(0, int(t * (SAMPLES - 1))))]


def atlas_rect(index, inset=0.02):
    """图集 4×3：index 0..11 → (u0, v0, u1, v1)，Blender UV 原点在左下。"""
    col, row = index % COLS, index // COLS
    cx = -1.5 + col
    cy = 1.0 - row
    return (
        (cx - 0.5 + inset) / COLS + 0.5,
        (cy - 0.5 + inset) / ROWS + 0.5,
        (cx + 0.5 - inset) / COLS + 0.5,
        (cy + 0.5 - inset) / ROWS + 0.5,
    )


def fib_dir(i, n, jitter, rng):
    """Fibonacci 球面方向，保证冠团表面的叶簇/叶片分布均匀。"""
    phi = math.acos(1 - 2 * (i + 0.5) / n)
    theta = math.pi * (1 + 5**0.5) * i + rng.uniform(-jitter, jitter)
    return Vector((math.sin(phi) * math.cos(theta), math.sin(phi) * math.sin(theta), math.cos(phi)))


def make_trunk(cfg, rng):
    """S 形主干：先向一侧鼓出、再反向收回，最后落在偏心位置。"""
    H = cfg["height"]
    bend = cfg.get("trunk_bend", 0.0)
    lx, ly = cfg.get("trunk_lean", (0.0, 0.0))
    ctrl = [
        Vector((0.0, 0.0, -0.45)),
        Vector((bend * 0.82 + rng.uniform(-0.05, 0.05), bend * 0.28 + rng.uniform(-0.05, 0.05), H * 0.3)),
        Vector((-bend * 0.16 + rng.uniform(-0.06, 0.06), -bend * 0.2 + rng.uniform(-0.06, 0.06), H * 0.63)),
        Vector((lx, ly, H)),
    ]
    return catmull(ctrl, SAMPLES)


def radius_profile(branch, count, flare=False, knots=()):
    out = []
    for i in range(count):
        t = i / (count - 1)
        r = branch["r0"] + (branch["r1"] - branch["r0"]) * (t**0.85)
        r *= 1.0 + 0.34 * max(0.0, 1.0 - t / 0.12)  # 枝领
        if flare:
            r *= 1.0 + 0.5 * math.exp(-t / 0.07)  # 根盘
            for pos, amp in knots:
                r *= 1.0 + amp * 0.48 * math.exp(-(((t - pos) / 0.12) ** 2))  # 树结
        out.append(r)
    return out


def subsample(pts, count):
    if count >= len(pts):
        return list(pts)
    step = (len(pts) - 1) / (count - 1)
    return [pts[min(len(pts) - 1, round(i * step))] for i in range(count)]


def split_crown(parents, seed):
    """按主枝划分冠团。近中景共用各叶团中心与轮廓，远景只保留主枝包络。"""
    rng = random.Random(seed + 701)
    groups = []
    for index, parent in enumerate(parents):
        c = Vector(parent["pos"])
        r = Vector(parent["r"])
        pine = parent.get("branch") == "rim"
        count = parent.get("branches", 3)
        parent["tips"] = []
        if pine and index == len(parents) - 1:
            # 顶梢与末轮枝连成锥形，小枝交错包住顶梢底部。
            groups.append(dict(pos=c, r=Vector((0.74*r.x, 0.74*r.y, r.z)), core=True, leader=True))
            phase = rng.uniform(0, tau)
            for j in range(count):
                a = phase + tau * j / count
                radial = Vector((math.cos(a), math.sin(a), 0))
                tip = c + radial * (0.55*r.x) - Vector((0, 0, r.z * rng.uniform(0.23, 0.52)))
                groups.append(dict(pos=tip, r=Vector((0.52*r.x, 0.52*r.y, 0.55*r.z)),
                                   core=False, radial=radial))
                parent["tips"].append(tip)
            continue
        # 内部保留一块较小的冠心，外围叶团沿主枝散开。
        core = (0.55, 0.55, 0.9) if pine else (0.71, 0.71, 0.79)
        groups.append(dict(pos=c + Vector((0, 0, 0.15*r.z)),
                           r=Vector(tuple(a*k for a,k in zip(r, core))), core=True))
        phase = rng.uniform(0, tau)
        for j in range(count):
            angle = phase + tau * j / count + rng.uniform(-0.23, 0.23)
            length = rng.uniform(0.60, 0.78)
            z = rng.uniform(-0.48, -0.04) if pine else rng.uniform(-0.45, 0.28)
            mid = c + Vector((r.x*length*math.cos(angle), r.y*length*math.sin(angle), r.z*z))
            scale = rng.uniform(0.38, 0.54)
            height = rng.uniform(0.46, 0.67)
            radial = Vector((math.cos(angle), math.sin(angle), 0))
            groups.append(dict(pos=mid, r=Vector((r.x*scale, r.y*scale, r.z*height)),
                               core=False, radial=radial))
            parent["tips"].append(mid)
    return groups


def distribute(groups, total):
    """按近似表面积分配固定数量的细节，取整误差留给下一组。"""
    weights = [x*y + y*z + z*x for x,y,z in (g["r"] for g in groups)]
    area = sum(weights)
    cumulative = 0
    used = 0
    for g, weight in zip(groups, weights):
        cumulative += weight
        end = round(total * cumulative / area)
        yield g, end - used
        used = end


def skeleton(cfg, rng):
    """由冠团位置反推枝干：主枝通向冠团中心，二级枝通向冠团表面，末梢继续向外。"""
    branches = []
    trunk = make_trunk(cfg, rng)
    branches.append(dict(level=0, pts=trunk, r0=cfg["trunk_r"][0], r1=cfg["trunk_r"][1], flare=True))
    up = Vector((0.0, 0.0, 1.0))
    lobes = cfg["lobes"]
    H = cfg["height"]
    for i, lobe in enumerate(lobes):
        radii = Vector(lobe["r"])
        rim = lobe.get("branch") == "rim"
        count = lobe.get("branches", 1)
        if rim:
            f = max(0.05, min(0.98, (lobe["pos"][2] - 0.3) / max(1e-6, H + 0.45)))
        else:
            f = 0.5 + 0.42 * (i / max(1, len(lobes) - 1))
        start = at(trunk, f)
        for k in range(count):
            if rim:
                az = tau * k / count + rng.uniform(-0.3, 0.3) + i * 0.7
                target = Vector(lobe["pos"]) + Vector((math.cos(az) * radii.x, math.sin(az) * radii.y, -radii.z * 0.25)) * 0.78
            else:
                target = Vector(lobe["pos"])
            if rim and lobe["tips"]:
                target = lobe["tips"][k]
            d = target - start
            length = d.length
            if length < 0.3:
                continue
            dirv = d.normalized()
            sag = -0.1 if rim else 0.035
            # 枝条在分叉处贴着主干向上长，再横向舒展，末段重新抬头。
            bend = Vector((-d.y, d.x, 0)) * (0.1 * math.sin(i * 2.4))
            lift = Vector((0, 0, d.z)) - d * 0.48
            if rim or cfg["height"] < 1:
                lift = bend = Vector((0, 0, 0))
            ctrl = [
                start,
                start + d * 0.31 + lift * 0.19 + bend + up * (length * sag),
                start + d * 0.68 - lift * 0.17 + bend + up * (length * sag * 1.6),
                target - dirv * (length * 0.06),
            ]
            pts = catmull(ctrl, SAMPLES)
            branches.append(dict(level=1, pts=pts, r0=cfg["primary_r"][0], r1=cfg["primary_r"][1]))
            ns = cfg["secondaries"]
            for m in range(ns):
                t = 0.4 + 0.46 * (m / max(1, ns - 1))
                p = at(pts, t)
                u = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.25, 1)))
                if u.length < 1e-3:
                    continue
                u.normalize()
                surf = target + Vector((u.x * radii.x, u.y * radii.y, u.z * radii.z)) * 0.82
                if m < len(lobe["tips"]):
                    surf = lobe["tips"][m]
                d2 = surf - p
                len2 = min(d2.length, rng.uniform(*cfg["secondary_len"]) * 1.7)
                if len2 < 0.35:
                    continue
                dir2 = d2.normalized()
                pts2 = catmull(
                    [p, p + dir2 * (len2 * 0.4) + up * 0.08, p + dir2 * (len2 * 0.75) + up * 0.1, p + dir2 * len2],
                    SAMPLES,
                )
                branches.append(dict(level=2, pts=pts2, r0=cfg["secondary_r"][0], r1=cfg["secondary_r"][1]))
                for n in range(cfg.get("twigs", 0)):
                    t2 = 0.5 + 0.36 * (n / max(1, cfg["twigs"] - 1))
                    p2 = at(pts2, t2)
                    u2 = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.1, 1)))
                    if u2.length < 1e-3:
                        continue
                    u2.normalize()
                    dir3 = (dir2 * 0.5 + u2 * 0.7).normalized()
                    len3 = rng.uniform(*cfg["twig_len"])
                    pts3 = catmull(
                        [p2, p2 + dir3 * (len3 * 0.45) + up * 0.05, p2 + dir3 * (len3 * 0.8) + up * 0.07, p2 + dir3 * len3],
                        SAMPLES,
                    )
                    branches.append(dict(level=3, pts=pts3, r0=cfg["twig_r"][0], r1=cfg["twig_r"][1]))
    return branches


def folded_leaf(b, base, axis, face, size, width, color, phase, flex):
    """两面有厚度的叶片。中脊高光、深色叶基和亮叶尖由顶点色表现。"""
    side = face.cross(axis).normalized()
    normal = axis.cross(side).normalized()

    def point(t, lateral, lift, brightness, n):
        co = base + size * (axis * t + side * (lateral * width) + normal * lift)
        return (b.vert(co, n), scale_color(color, brightness), (0, 0), (flex, phase))

    edge = [
        point(0, 0, 0, 0.53, -axis),
        point(0.40, -0.5, 0.025, 0.86, normal * 0.24 - side),
        point(0.76, -0.36, 0.01, 1.06, normal * 0.24 - side),
        point(1, 0, -0.10, 1.28, axis + normal * 0.2),
        point(0.76, 0.36, 0.01, 1.07, normal * 0.24 + side),
        point(0.40, 0.5, 0.025, 0.87, normal * 0.24 + side),
    ]
    top = point(0.51, 0, 0.16, 1.18, normal)
    bottom = point(0.51, 0, -0.055, 0.68, -normal)
    for i, v in enumerate(edge):
        b.face([edge[i - 1], v, top], 1)
        b.face([v, edge[i - 1], bottom], 1)


def ground_plants(b, cfg, seed, lod):
    """小片林下植物贴着根盘长，保留根间空隙。中景只保留主要叶片。"""
    if lod == 2 or not cfg["roots"]:
        return
    flower_rng = random.Random(seed + 857)  # 近景花瓣的随机数不影响中景草丛位置
    rng = random.Random(seed + 856 + int(cfg["height"] * 100))
    up = Vector((0, 0, 1))
    start = rng.uniform(0, tau)
    radius = cfg["trunk_r"][0]
    for i in range(5):
        a = start + i * 2.4
        radial = Vector((math.cos(a), math.sin(a), 0))
        base = radial * (radius * 1.12 + rng.uniform(0.13, 0.38)) - up * 0.06
        height = rng.uniform(0.40, 0.72)
        for j in range(7):
            angle = a + j * 2.4
            axis = Vector((math.cos(angle), math.sin(angle), rng.uniform(0.55, 2.2))).normalized()
            size = height * rng.uniform(0.73, 1.2)
            color = mix(lin("#439044"), lin("#c3dc55"), rng.random())
            if not lod or j < 2:
                folded_leaf(b, base, axis, up, size, 0.44, color, 0, 0.02)
        if i % 2 == 0:
            for j in range(2):
                pos = base + up * (height * (0.85 + j * 0.19)) + radial * (j * 0.21)
                if not lod:
                    sweep(b, [base, pos], [0.024, 0.014], 4, lambda co: lin("#71973c"), lambda co: 0, 0, cap=False)
                    normal = (up + radial * 0.85).normalized()
                    flower(b, pos, normal, 0.14, flower_rng, lin("#fff2cb"), lin("#ffab26"),
                           lambda co: normal, 0, 0, mat=1)


def bake_tree_shade(b):
    """只让实心枝干和冠团遮挡环境光，避免透明叶片产生方形的黑斑。"""
    b.bm.verts.index_update()
    solids = [[v.index for v in f.verts] for f in b.bm.faces if f.material_index != 2]
    tree = BVHTree.FromPolygons([v.co for v in b.bm.verts], solids)
    rays = []
    for i in range(16):
        z = (i + 0.5) / 16
        r = math.sqrt(1 - z*z)
        rays.append(Vector((r*math.cos(i*2.4), r*math.sin(i*2.4), z)))
    for v in b.bm.verts:
        normal = v[b.vn]
        start = v.co + normal * 0.055
        shade = 0.0
        for ray in rays:
            distance = tree.ray_cast(start, ray, 2.8)[3]
            if distance is not None:
                shade += (1 - distance / 2.8) / len(rays)
        ground = max(0, 1 - max(v.co.z, 0) / 0.5)
        # 量化环境遮蔽，减少邻近花瓣的颜色重复开销。
        shade = round(shade * 24) / 24
        for loop in v.link_loops:
            c = loop[b.col]
            k = shade * (0.38 if loop.face.material_index == 0 else 0.54)
            # 冠下有天空散射光，保留蓝绿。根部随接近地面压暗。
            for j, weight in enumerate((1.0, 0.87, 0.55)):
                c[j] *= (1 - k * weight) * (1 - 0.36 * ground)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--species", default="oak")
    ap.add_argument("--variant", type=int, default=0)
    ap.add_argument("--lod", type=int, default=0)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--out", required=True)
    ap.add_argument("--no-draco", action="store_true")
    args = ap.parse_args(argv)

    cfg = SPECIES[args.species]
    lod = LODS[args.lod]
    seed = args.seed * 1000 + args.variant * 131
    rng = random.Random(seed + 17)
    crng = random.Random(seed + 91)
    # 变体改变冠团重心和宽高，跨 LOD 保持同一轮廓。
    shape = random.Random(seed + 412)
    lobes = []
    for l in cfg["lobes"]:
        delta = 0.12 if args.variant else 0
        pos = tuple(x + r * shape.uniform(-delta, delta) for x, r in zip(l["pos"], l["r"]))
        radii = tuple(r * shape.uniform(1 - delta, 1 + delta) for r in l["r"])
        lobes.append(dict(l, pos=pos, r=radii))
    cfg = dict(cfg, lobes=lobes)
    groups = split_crown(lobes, seed)
    branches = skeleton(cfg, rng)

    lobes = cfg["lobes"]
    weights = [l["r"][0] * l["r"][1] * l["r"][2] for l in lobes]
    total_w = sum(weights)
    center = sum((Vector(l["pos"]) * w for l, w in zip(lobes, weights)), Vector((0.0, 0.0, 0.0))) / total_w
    radius = max((Vector(l["pos"]) - center).length + max(l["r"]) for l in lobes) * 1.05
    zmin = min(Vector(l["pos"]).z - l["r"][2] for l in lobes)
    zmax = max(Vector(l["pos"]).z + l["r"][2] for l in lobes)
    total_h = zmax + 0.4

    def height_norm(co):
        return max(0.0, min(1.0, (co.z - zmin) / max(1e-6, zmax - zmin)))

    def bark_color(co):
        c = ramp(cfg["bark"], max(0.0, min(1.0, co.z / total_h)))
        d = (co - center).length / radius
        if d < 0.85:
            c = scale_color(c, 0.84 + 0.16 * (d / 0.85))
        return scale_color(c, 1.78)

    def bark_flex(co):
        return 0.5 * max(0.0, min(1.0, co.z / total_h)) ** 1.3

    def bark_shade(j, i):
        # 顺着生长方向的纵向树皮条纹
        return 1.0 + 0.075 * math.sin(j * 2.1 + i * 0.32) + 0.045 * math.sin(j * 3.7 - i * 0.21)

    b = Builder()
    levels = {0: "trunk", 1: "primary", 2: "secondary", 3: "twig"}
    for br in branches:
        spec = lod[levels[br["level"]]]
        if not spec:
            continue
        sides, rings = spec
        pts = subsample(br["pts"], rings)
        radii = radius_profile(br, rings, flare=br.get("flare", False), knots=cfg.get("knots", ()) if br["level"] == 0 else ())
        sweep(b, pts, radii, sides, bark_color, bark_flex, rng.uniform(0.0, 1.0), mat=0, shade=bark_shade)
        if br["level"] == 0:
            b.bm.verts.index_update()
            trunk_count = len(b.bm.verts)
            trunk_surface = BVHTree.FromPolygons([v.co for v in b.bm.verts],
                                                 [[v.index for v in f.verts] for f in b.bm.faces])

    # 放射状树根：从主干底部向外、向下扎进地面
    root_rng = random.Random(seed + 33)
    for i in range(cfg.get("roots", 0) if lod["root"] else 0):
        az = tau * i / cfg["roots"] + root_rng.uniform(-0.28, 0.28)
        length = root_rng.uniform(*cfg["root_len"])
        r0 = cfg["trunk_r"][0] * root_rng.uniform(0.39, 0.51)
        d = Vector((math.cos(az), math.sin(az), 0.0))
        start = Vector((0.0, 0.0, 0.65)) + d * (cfg["trunk_r"][0] * 0.24)
        ctrl = [
            start,
            start + d * (length * 0.4) + Vector((0.0, 0.0, -0.29)),
            start + d * (length * 0.76) + Vector((0.0, 0.0, -0.51)),
            start + d * length + Vector((0.0, 0.0, -0.79)),
        ]
        pts = catmull(ctrl, 10)
        radii = [r0 * (1.0 - 0.72 * (k / 9)) for k in range(10)]
        sweep(b, pts, radii, lod["root"], bark_color, bark_flex, root_rng.uniform(0.0, 1.0), mat=0, shade=bark_shade)

    # 在根和枝与主干交界处混合法线，淡化两段扫掠网格的硬接缝。
    b.bm.verts.index_update()
    width = cfg["trunk_r"][0] * 0.46
    for v in b.bm.verts:
        if v.index < trunk_count:
            continue
        _, normal, _, distance = trunk_surface.find_nearest(v.co, width)
        if normal is not None and normal.dot(v[b.vn]) > -0.4:
            weight = 0.86 * (1 - distance / width) ** 2
            blended = v[b.vn].lerp(normal, weight).normalized()
            v[b.vn] = blended
            b.normals[v.index] = blended

    # ---- 树冠三层 ----
    def leaf_color(co, tint, shade):
        t = 0.24 * min(1.0, (co - center).length / radius) + 0.34 * height_norm(co) + 0.42 * shade
        return scale_color(ramp(cfg["leaf"], min(1.0, t)), tint)

    def lobe_normal_of(lc, lr):
        """冠团自身的球面法线 + 整个树冠的球面法线混合：每个冠团有自己的体积，整体仍然连贯。"""
        def fn(co):
            local = Vector(((co.x - lc.x) / lr.x, (co.y - lc.y) / lr.y, (co.z - lc.z) / lr.z))
            if local.length < 1e-4:
                local = Vector((0.0, 0.0, 1.0))
            local.normalize()
            crown = (co - center) / radius if (co - center).length > 1e-4 else Vector((0.0, 0.0, 1.0))
            return (local * 0.58 + crown * 0.42 + Vector((0.0, 0.0, 0.28))).normalized()

        return fn

    # 用一张连续网格表现大小不同的次级叶团。每条射线取与子球最远的交点。
    def crown_profile():
        puffs = []
        rotation = shape.uniform(0, tau)
        for count, z, size in ((8, -0.26, 0.39), (6, 0.43, 0.44), (3, 0.86, 0.34)):
            rotation += 1.1
            for j in range(count):
                a = rotation + tau * j / count + shape.uniform(-0.16, 0.16)
                h = z + shape.uniform(-0.16, 0.12)
                r = math.sqrt(1 - h*h)
                axis = Vector((r*math.cos(a), r*math.sin(a), h))
                radius = size * shape.uniform(0.83, 1.2)
                offset = shape.uniform(1.01, 1.25) - radius
                puffs.append((axis * offset, offset**2 - radius**2))

        def profile(d):
            boundary = 0.82
            for c, delta in puffs:
                proj = d.dot(c)
                if proj > 0 and proj * proj > delta:
                    boundary = max(boundary, proj + math.sqrt(proj * proj - delta))
            if args.species == "pine":
                # 枝裙各自错开，外缘呈向下伸展的扇形。
                az = math.atan2(d.y, d.x) + rotation
                fan = 0.095 * math.cos(6 * az) + 0.045 * math.sin(3 * az)
                boundary *= 1 + (fan - 0.43 * d.z) * (1 - d.z**2)
            return boundary
        return profile

    cards = 0
    if args.lod < 2:
        lobes = groups
    for lobe in lobes:
        if args.lod == 2:
            segs, rings = lod["blob"]
        elif lobe["core"]:
            segs, rings = ((12, 7), (7, 4))[args.lod]
        else:
            segs, rings = ((9, 5), (5, 3))[args.lod]
        lc = Vector(lobe["pos"])
        lr = Vector(lobe["r"])

        lobe_normal = lobe_normal_of(lc, lr)
        profile = crown_profile()
        def tuft_normal(co):
            d = Vector(tuple(x / r for x, r in zip(co - lc, lr))).normalized()
            slope = Vector(tuple((profile((d + axis).normalized()) - profile((d - axis).normalized())) / 0.34
                                 for axis in (Vector((0.17,0,0)), Vector((0,0.17,0)), Vector((0,0,0.17)))))
            return (lobe_normal(co) - slope * 0.36).normalized()


        def lobe_shade(co, lc=lc, lr=lr):
            return 0.5 + 0.5 * max(-1.0, min(1.0, (co.z - lc.z) / lr.z))

        def branch_shape(offset, d):
            # 松梢向上收尖，侧枝沿生长方向拉长并下垂。
            if lobe.get("leader"):
                taper = 1 - 0.75 * d.z
                return Vector((offset.x * taper, offset.y * taper, offset.z * 1.17))
            if "radial" in lobe:
                radial = lobe["radial"]
                along = offset.dot(radial)
                offset += radial * (0.21 * along)
                offset.z = offset.z * 0.82 - 0.36 * along
            return offset

        # 简化网格会内缩，在中远景补偿轮廓。
        lobe["surface"] = blob(
            b,
            lc,
            lr * (0.94, 1.01, 1.07)[args.lod],
            segs,
            rings,
            crng,
            lambda co, lc=lc, lr=lr: scale_color(ramp(cfg.get("canopy", cfg["leaf"]), min(1.0, 0.44 * min(1.0, (co - center).length / radius) + 0.26 * height_norm(co) + 0.30 * lobe_shade(co))), 0.76),
            tuft_normal,
            lambda co: min(1.0, 0.35 + 0.65 * height_norm(co)),
            crng.uniform(0.0, 1.0),
            mat=1,
            noise=0.085, profile=profile,
            deform=branch_shape if args.species == "pine" else None,
        )

    def anchor(lobe, direction):
        lc, lr = Vector(lobe["pos"]), Vector(lobe["r"])
        ray = Vector(tuple(r * x for r, x in zip(lr, direction))).normalized()
        hit, normal, _, _ = lobe["surface"].ray_cast(lc, ray)
        if hit is None:  # 恰好穿过极点或共边时，轻微偏移后重试
            hit, normal, _, _ = lobe["surface"].ray_cast(lc, ray + Vector((0.0001, 0.0002, 0)))
        if hit is None:
            raise ValueError(f"冠团未闭合 {lc} {ray}")
        return hit, normal

    def exposed_sites(lobe, count, jitter):
        # 沿整个冠团采样，优先保留露在外面的点，跳过相邻叶团内部。
        sites = []
        for i in range(2 * count):
            d = fib_dir(i, 2 * count, jitter, crng)
            surf, outward = anchor(lobe, d)
            clearance = min(
                sum(((x - c) / r) ** 2 for x, c, r in zip(surf, other["pos"], other["r"]))
                for other in lobes if other is not lobe
            )
            if clearance > 0.92 and d.z > -0.8:
                sites.append((d, surf, outward))
        if len(sites) > count:
            sites = [sites[int((i + 0.5) * len(sites) / count)] for i in range(count)]
        return sites

    # L2 弧面叶簇：贴在冠团表面、朝外隆起，打破冠团的球面轮廓
    n_clusters = int(round(cfg["clusters"] * lod["cluster"]))
    if n_clusters:
        for lobe, per in distribute(lobes, n_clusters):
            lc = Vector(lobe["pos"])
            lr = Vector(lobe["r"])
            for d, surf, outward in exposed_sites(lobe, per, 0.4):
                d = (outward + d).normalized()
                axis = Vector((0.0, 0.0, 1.0)) if abs(d.z) < 0.9 else Vector((1.0, 0.0, 0.0))
                up = d.cross(axis).normalized()
                side = d.cross(up)
                ang = crng.uniform(0.0, tau)
                up = (up * math.cos(ang) + side * math.sin(ang)).normalized()
                right = up.cross(d).normalized()
                spread = 1.0 if args.lod == 2 else 1.55 if lobe["core"] else 1.82
                w = min(lr.x, 2.1 * lr.z) * cfg["cluster_scale"] * spread
                w *= crng.uniform(0.85, 1.15) * (1 + 0.3 * (1 - lod["cluster"]))
                shade = 0.5 + 0.5 * d.z
                curved_card(
                    b,
                    surf - d * (w * 0.028),
                    right,
                    up,
                    w,
                    w,
                    w * crng.uniform(0.17, 0.29),
                    atlas_rect(crng.choice(cfg["cluster_cells"])),
                    lambda co, shade=shade, tint=crng.uniform(0.85, 1.12): scale_color(
                        ramp(cfg["canopy"], 0.45 * height_norm(co) + 0.55 * shade), tint
                    ) if "canopy" in cfg else leaf_color(co, tint, shade),
                    lobe_normal_of(lc, lr),
                    min(1.0, 0.35 + 0.65 * height_norm(surf)),
                    crng.uniform(0.0, 1.0),
                    mat=2,
                )
                cards += 1

    # L3 从同一叶腋向三个方向展开，避免单片叶子均匀散布。
    sprigs = random.Random(seed + 608)
    for lobe, count in distribute(lobes, round(cfg["blades"] * lod["blade"] / 3)):
        for i in range(count):
            d = fib_dir(i, count, 0.72, sprigs)
            surf, outward = anchor(lobe, d)
            tangent = Vector((-d.y, d.x, 0)).normalized()
            up = outward.cross(tangent).normalized()
            # 倾向朝外的叶腋，避免新梢埋入相邻冠团。
            if any(
                other is not lobe
                and sum(((x - c) / r) ** 2 for x, c, r in zip(surf, other["pos"], other["r"])) < 0.98
                for other in lobes
            ):
                continue
            size = sprigs.uniform(*cfg["blade_size"]) * 0.92
            base = surf - outward * size * 0.04
            phase = sprigs.random()
            shade = 0.55 + 0.4 * d.z
            for j in (-1, 0, 1):
                axis = (tangent * j + up * (0.47 if j else 1) + outward * 0.87).normalized()
                color = leaf_color(surf, sprigs.uniform(1.08, 1.36), shade)
                folded_leaf(b, base, axis, outward, size * (0.8 if j else 1), 0.58,
                            color, phase, 0.35 + 0.65 * height_norm(surf))

    # L4 立体花朵与花苞：真几何（碗状五瓣 + 花蕊），不是把叶子染成粉色
    n_flowers = int(round(cfg.get("flowers", 0) * lod["flower"]))
    if n_flowers:
        for lobe, per in distribute(lobes, n_flowers):
            lc = Vector(lobe["pos"])
            lr = Vector(lobe["r"])
            normal_fn = lobe_normal_of(lc, lr)
            for d, surf, outward in exposed_sites(lobe, per, 0.7):
                normal = (outward * 0.9 + Vector((0.0, 0.0, 0.32))).normalized()
                size = crng.uniform(*cfg["flower_size"])
                flower(
                    b,
                    surf + outward * (size * 0.13),
                    normal,
                    size,
                    crng,
                    crng.choice(cfg["flower_petal"]),
                    cfg["flower_core"],
                    normal_fn,
                    min(1.0, 0.35 + 0.65 * height_norm(surf)),
                    crng.uniform(0.0, 1.0),
                    mat=1,
                )
                cards += 1
    n_buds = int(round(cfg.get("buds", 0) * lod["flower"]))
    if n_buds:
        for lobe, per in distribute(lobes, n_buds):
            lc = Vector(lobe["pos"])
            lr = Vector(lobe["r"])
            normal_fn = lobe_normal_of(lc, lr)
            for i in range(per):
                d = fib_dir(i, per, 0.9, crng)
                d.normalize()
                surf, outward = anchor(lobe, d)
                bud(
                    b,
                    surf,
                    (d * 0.9 + Vector((0.0, 0.0, 0.3))).normalized(),
                    crng.uniform(0.09, 0.14),
                    cfg["bud_color"],
                    normal_fn,
                    min(1.0, 0.35 + 0.65 * height_norm(surf)),
                    crng.uniform(0.0, 1.0),
                    mat=1,
                )
                cards += 1

    ground_plants(b, cfg, seed, args.lod)
    bake_tree_shade(b)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = b.to_object(
        f"{args.species}_v{args.variant}_lod{args.lod}",
        [make_material("bark"), make_material("canopy"), make_material("leaf")],
    )
    out = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    export_glb(out, obj, draco=not args.no_draco)

    counts = {}
    for br in branches:
        counts[br["level"]] = counts.get(br["level"], 0) + 1
    print(
        "TREE",
        args.species,
        "v",
        args.variant,
        "lod",
        args.lod,
        "tris",
        b.triangles(),
        "cards",
        cards,
        "clumps",
        len(lobes),
        "branches",
        counts,
        "crown_r",
        round(radius, 2),
        "height",
        round(total_h, 2),
        "bytes",
        os.path.getsize(out),
    )


if __name__ == "__main__":
    main()
