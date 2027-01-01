"""风格化树木生成器：骨架 → 扫掠枝干 → 叶簇卡片 → Draco GLB。

用法：
  Blender --background --factory-startup --python scripts/park/trees/gen_tree.py -- \
      --species oak --variant 0 --lod 0 --seed 7 --out prototype/park-3d/assets/trees/oak_v0_lod0.glb

设计要点（对应「皮克斯感 + 真实枝叶结构」）：
- 四种骨架模式：broadleaf（阔叶/花树）、conifer（针叶轮生）、umbrella（伞形冠）、shrub（多干灌木）。
- 阔叶为四级结构：主干 → 一级枝 → 二级枝 → 末梢；分叉处加粗成枝领，主干底部做根盘。
- 枝干中心线用 Catmull-Rom 平滑，末端上扬或平展，避免生硬折线。
- 叶簇卡片沿枝条外段分布并填充树冠内部，UV 指向叶簇图集 4×2 单元；法线改写为球面法线。
- 顶点色承载树种色板（内暗外亮、上暖下冷），TEXCOORD_1 存 (flex, phase)，两者都归一化到 0~1，
  避免 Draco 量化后出现怪值；风动着色器里 phase 再乘 2π。
- 骨架与卡片位置与 LOD 无关：同一 seed 的三级 LOD 轮廓一致，只减面数。
"""
import argparse
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tree_lib import (  # noqa: E402
    Builder,
    card,
    catmull,
    export_glb,
    lin,
    make_material,
    ramp,
    scale_color,
    sweep,
)

tau = math.tau

DEFAULT_ALONG = {1: (0.42, 0.56, 0.7, 0.82, 0.92, 1.0), 2: (0.46, 0.6, 0.74, 0.88, 1.0), 3: (0.5, 0.68, 0.84, 1.0)}
DEFAULT_BIAS = {1: (0.9, 0.36), 2: (0.8, 0.5), 3: (0.8, 0.5)}

SPECIES = {
    "oak": dict(
        mode="broadleaf",
        height=2.8,
        trunk_r=(0.58, 0.3),
        primaries=5,
        primary_len=(2.4, 3.2),
        primary_elev=(24, 50),
        primary_r=(0.26, 0.09),
        leader_len=(1.3, 1.8),
        secondaries=3,
        secondary_len=(1.4, 2.0),
        secondary_r=(0.12, 0.05),
        twigs=2,
        twig_len=(0.8, 1.2),
        twig_r=(0.055, 0.02),
        clump_r=1.75,
        clump_levels=(1, 2),
        clump_scale={1: 1.0, 2: 0.62},
        fill=0,
        cells=(0, 1, 2, 3),
        bark=[(0.0, lin("#6b4a36")), (0.55, lin("#8c6648")), (1.0, lin("#a57f5c"))],
        leaf=[(0.0, lin("#4f7d3a")), (0.34, lin("#6c9c40")), (0.66, lin("#94b94a")), (1.0, lin("#c9d766"))],
    ),
    "blossom": dict(
        mode="broadleaf",
        height=2.4,
        trunk_r=(0.5, 0.26),
        primaries=4,
        primary_len=(2.0, 2.7),
        primary_elev=(28, 52),
        primary_r=(0.22, 0.08),
        leader_len=(1.1, 1.5),
        secondaries=3,
        secondary_len=(1.1, 1.6),
        secondary_r=(0.1, 0.045),
        twigs=2,
        twig_len=(0.7, 1.0),
        twig_r=(0.05, 0.02),
        clump_r=1.5,
        clump_levels=(1, 2),
        clump_scale={1: 1.0, 2: 0.62},
        fill=0,
        cells=(0, 1, 2, 3),
        bark=[(0.0, lin("#684938")), (0.55, lin("#87634a")), (1.0, lin("#a07a5c"))],
        leaf=[(0.0, lin("#55803c")), (0.34, lin("#729c42")), (0.66, lin("#98b94c")), (1.0, lin("#c6d568"))],
        alt=[(0.0, lin("#d9567f")), (0.4, lin("#ee7ba3")), (0.75, lin("#ff9dbf")), (1.0, lin("#ffc2d6"))],
        alt_ratio=0.62,
    ),
    "pine": dict(
        mode="conifer",
        height=8.6,
        trunk_r=(0.4, 0.05),
        whorls=[(0.26, 2.05, 6), (0.38, 1.8, 6), (0.5, 1.5, 5), (0.61, 1.22, 5), (0.71, 0.96, 5), (0.8, 0.7, 4), (0.88, 0.46, 4)],
        primary_elev=(-6, 10),
        primary_r=(0.1, 0.03),
        lift=0.16,
        secondaries=2,
        secondary_len=(0.4, 0.65),
        secondary_r=(0.045, 0.02),
        twigs=0,
        clump_r=0.95,
        clump_levels=(1,),
        clump_along=(0.42, 0.7, 1.0),
        squash=0.42,
        fill=0,
        cells=(4, 5),
        bias={1: (0.9, 0.1), 2: (0.85, 0.1)},
        along={1: (0.25, 0.4, 0.55, 0.7, 0.85, 1.0), 2: (0.4, 0.7, 1.0)},
        bark=[(0.0, lin("#6a4a36")), (0.6, lin("#86603f")), (1.0, lin("#9a7250"))],
        leaf=[(0.0, lin("#3a7a54")), (0.36, lin("#4d9360")), (0.68, lin("#6dae68")), (1.0, lin("#a4cb78"))],
        # 针叶树枝条数量多（7 轮 × 5 根 + 二级枝），逐级降低分段数把面数压回与其他树种同量级
        lod={0: dict(primary=(6, 6), secondary=(5, 4)), 1: dict(primary=(5, 4), secondary=(4, 3)), 2: dict(primary=(4, 3), secondary=None)},
    ),
    "acacia": dict(
        mode="umbrella",
        height=2.5,
        trunk_r=(0.5, 0.28),
        lean=0.45,
        primaries=5,
        primary_len=(2.5, 3.2),
        primary_elev=(4, 14),
        primary_r=(0.24, 0.08),
        secondaries=3,
        secondary_len=(1.2, 1.7),
        secondary_r=(0.1, 0.04),
        twigs=2,
        twig_len=(0.6, 0.9),
        twig_r=(0.045, 0.018),
        clump_r=1.55,
        clump_levels=(1, 2),
        clump_scale={1: 1.0, 2: 0.62},
        squash=0.5,
        fill=0,
        cells=(6, 7, 0),
        bias={1: (0.6, 0.65), 2: (0.6, 0.65), 3: (0.6, 0.65)},
        bark=[(0.0, lin("#6c503a")), (0.55, lin("#8e6d4c")), (1.0, lin("#a8855e"))],
        leaf=[(0.0, lin("#5f7630")), (0.36, lin("#7b9138")), (0.68, lin("#9cad4a")), (1.0, lin("#c8c868"))],
    ),
    "shrub": dict(
        mode="shrub",
        stems=6,
        stem_len=(1.0, 1.5),
        stem_elev=(24, 62),
        stem_r=(0.09, 0.03),
        secondaries=2,
        secondary_len=(0.5, 0.8),
        secondary_r=(0.04, 0.018),
        twigs=0,
        clump_r=0.66,
        clump_levels=(1, 2),
        clump_scale={1: 1.0, 2: 0.7},
        squash=0.85,
        fill=0,
        cells=(6, 7, 1),
        bias={1: (0.55, 0.75), 2: (0.55, 0.75)},
        along={1: (0.35, 0.55, 0.75, 1.0), 2: (0.45, 1.0)},
        bark=[(0.0, lin("#6a4e38")), (1.0, lin("#93704f"))],
        leaf=[(0.0, lin("#4c7236")), (0.36, lin("#6d923c")), (0.68, lin("#97ad45")), (1.0, lin("#c2c95e"))],
    ),
}

# (环向分段, 轴向采样)；None 表示该级不生成几何（卡片位置不变）
LODS = {
    0: dict(trunk=(12, 12), primary=(8, 9), secondary=(6, 6), twig=(5, 4), shell=10, inner=2, card_scale=1.0),
    1: dict(trunk=(8, 8), primary=(6, 6), secondary=(5, 4), twig=None, shell=5, inner=1, card_scale=1.28),
    2: dict(trunk=(6, 5), primary=(4, 4), secondary=None, twig=None, shell=3, inner=0, card_scale=1.7),
}

SAMPLES = 24  # 骨架采样数（LOD 无关）


def direction(azimuth, elevation):
    return Vector(
        (
            math.cos(azimuth) * math.cos(elevation),
            math.sin(azimuth) * math.cos(elevation),
            math.sin(elevation),
        )
    )


def branch_ctrl(start, dirv, length, lift):
    """末端上扬的枝条控制点。"""
    up = Vector((0.0, 0.0, 1.0))
    return [
        start,
        start + dirv * (length * 0.4) + up * (length * 0.04),
        start + dirv * (length * 0.75) + up * (length * lift * 0.5),
        start + dirv * length + up * (length * lift),
    ]


def branch_ctrl_flat(start, dirv, length):
    """先上扬再平展的枝条控制点（伞形冠）。"""
    up = Vector((0.0, 0.0, 1.0))
    return [
        start,
        start + dirv * (length * 0.35) + up * (length * 0.3),
        start + dirv * (length * 0.75) + up * (length * 0.46),
        start + dirv * length + up * (length * 0.5),
    ]


def at(pts, t):
    return pts[min(SAMPLES - 1, max(0, int(t * (SAMPLES - 1))))]


def make_trunk(cfg, rng, lean=0.0):
    H = cfg["height"]
    ctrl = [
        Vector((0.0, 0.0, -0.45)),
        Vector((lean * 0.3 + rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), H * 0.4)),
        Vector((lean * 0.7 + rng.uniform(-0.14, 0.14), rng.uniform(-0.14, 0.14), H * 0.75)),
        Vector((lean, 0.0, H)),
    ]
    return catmull(ctrl, SAMPLES)


def add_secondaries(cfg, rng, branches, pts, az, elev, ctrl_fn, lift):
    ns = cfg["secondaries"]
    for k in range(ns):
        t = 0.42 + 0.5 * (k / (ns - 1) if ns > 1 else 0.5)
        p = at(pts, t)
        side = 1.0 if k % 2 else -1.0
        az2 = az + side * math.radians(rng.uniform(34, 64))
        elev2 = elev + math.radians(rng.uniform(6, 24))
        len2 = rng.uniform(*cfg["secondary_len"])
        pts2 = catmull(ctrl_fn(p, direction(az2, elev2), len2, lift), SAMPLES)
        branches.append(dict(level=2, pts=pts2, r0=cfg["secondary_r"][0], r1=cfg["secondary_r"][1]))
        for m in range(cfg.get("twigs", 0)):
            t2 = 0.5 + 0.36 * (m / max(1, cfg["twigs"] - 1))
            p2 = at(pts2, t2)
            side2 = 1.0 if m % 2 else -1.0
            az3 = az2 + side2 * math.radians(rng.uniform(32, 60))
            elev3 = elev2 + math.radians(rng.uniform(2, 20))
            len3 = rng.uniform(*cfg["twig_len"])
            pts3 = catmull(ctrl_fn(p2, direction(az3, elev3), len3, lift * 0.7), SAMPLES)
            branches.append(dict(level=3, pts=pts3, r0=cfg["twig_r"][0], r1=cfg["twig_r"][1]))


def skeleton_broadleaf(cfg, rng):
    H = cfg["height"]
    branches = []
    trunk = make_trunk(cfg, rng)
    branches.append(dict(level=0, pts=trunk, r0=cfg["trunk_r"][0], r1=cfg["trunk_r"][1], flare=True))
    n = cfg["primaries"]
    specs = []
    for i in range(n):
        az = tau * i / n + rng.uniform(-0.26, 0.26)
        elev = math.radians(rng.uniform(*cfg["primary_elev"]))
        specs.append((az, elev, rng.uniform(*cfg["primary_len"]), 0.5 + 0.45 * (i / (n - 1) if n > 1 else 0.0)))
    # leader：主干顶端继续向上的一根主枝，避免主干顶部露出断口
    specs.append((rng.uniform(0.0, tau), math.radians(rng.uniform(66, 80)), rng.uniform(*cfg["leader_len"]), 0.96))
    for az, elev, length, f in specs:
        pts = catmull(branch_ctrl(at(trunk, f), direction(az, elev), length, 0.42), SAMPLES)
        branches.append(dict(level=1, pts=pts, r0=cfg["primary_r"][0], r1=cfg["primary_r"][1]))
        add_secondaries(cfg, rng, branches, pts, az, elev, branch_ctrl, 0.28)
    return branches


def skeleton_conifer(cfg, rng):
    H = cfg["height"]
    branches = []
    trunk = make_trunk(cfg, rng)
    branches.append(dict(level=0, pts=trunk, r0=cfg["trunk_r"][0], r1=cfg["trunk_r"][1], flare=True))
    for wi, (zf, length, n) in enumerate(cfg["whorls"]):
        start = at(trunk, zf)
        for i in range(n):
            az = tau * i / n + rng.uniform(-0.28, 0.28) + wi * 0.7
            elev = math.radians(rng.uniform(*cfg["primary_elev"]))
            ln = length * rng.uniform(0.85, 1.1)
            pts = catmull(branch_ctrl(start, direction(az, elev), ln, cfg.get("lift", 0.1)), SAMPLES)
            branches.append(
                dict(
                    level=1,
                    pts=pts,
                    r0=cfg["primary_r"][0] * (1 - 0.12 * wi),
                    r1=cfg["primary_r"][1],
                    clump=max(0.42, ln / 2.05),
                )
            )
            ns = cfg["secondaries"]
            for k in range(ns):
                t = 0.45 + 0.4 * (k / (ns - 1) if ns > 1 else 0.5)
                p = at(pts, t)
                side = 1.0 if k % 2 else -1.0
                az2 = az + side * math.radians(rng.uniform(32, 58))
                elev2 = elev + math.radians(rng.uniform(-8, 10))
                len2 = rng.uniform(*cfg["secondary_len"]) * (1 - 0.1 * wi)
                pts2 = catmull(branch_ctrl(p, direction(az2, elev2), len2, 0.1), SAMPLES)
                branches.append(dict(level=2, pts=pts2, r0=cfg["secondary_r"][0], r1=cfg["secondary_r"][1]))
    # 树尖
    top = trunk[-1]
    tip = catmull([top, top + Vector((0.0, 0.0, 0.5)), top + Vector((0.0, 0.0, 1.05))], SAMPLES)
    branches.append(dict(level=1, pts=tip, r0=0.05, r1=0.02))
    return branches


def skeleton_umbrella(cfg, rng):
    H = cfg["height"]
    branches = []
    trunk = make_trunk(cfg, rng, lean=cfg.get("lean", 0.0))
    branches.append(dict(level=0, pts=trunk, r0=cfg["trunk_r"][0], r1=cfg["trunk_r"][1], flare=True))
    n = cfg["primaries"]
    for i in range(n):
        az = tau * i / n + rng.uniform(-0.3, 0.3)
        elev = math.radians(rng.uniform(*cfg["primary_elev"]))
        length = rng.uniform(*cfg["primary_len"])
        f = 0.62 + 0.38 * (i / (n - 1) if n > 1 else 0.0)
        pts = catmull(branch_ctrl_flat(at(trunk, f), direction(az, elev), length), SAMPLES)
        branches.append(dict(level=1, pts=pts, r0=cfg["primary_r"][0], r1=cfg["primary_r"][1]))
        ns = cfg["secondaries"]
        for k in range(ns):
            t = 0.5 + 0.45 * (k / (ns - 1) if ns > 1 else 0.5)
            p = at(pts, t)
            side = 1.0 if k % 2 else -1.0
            az2 = az + side * math.radians(rng.uniform(30, 55))
            elev2 = math.radians(rng.uniform(-5, 15))
            len2 = rng.uniform(*cfg["secondary_len"])
            pts2 = catmull(branch_ctrl_flat(p, direction(az2, elev2), len2), SAMPLES)
            branches.append(dict(level=2, pts=pts2, r0=cfg["secondary_r"][0], r1=cfg["secondary_r"][1]))
            for m in range(cfg.get("twigs", 0)):
                t2 = 0.5 + 0.36 * (m / max(1, cfg["twigs"] - 1))
                p2 = at(pts2, t2)
                side2 = 1.0 if m % 2 else -1.0
                az3 = az2 + side2 * math.radians(rng.uniform(30, 55))
                elev3 = math.radians(rng.uniform(-5, 15))
                len3 = rng.uniform(*cfg["twig_len"])
                pts3 = catmull(branch_ctrl_flat(p2, direction(az3, elev3), len3), SAMPLES)
                branches.append(dict(level=3, pts=pts3, r0=cfg["twig_r"][0], r1=cfg["twig_r"][1]))
    return branches


def skeleton_shrub(cfg, rng):
    branches = []
    n = cfg["stems"]
    for i in range(n):
        az = tau * i / n + rng.uniform(-0.3, 0.3)
        elev = math.radians(rng.uniform(*cfg["stem_elev"]))
        length = rng.uniform(*cfg["stem_len"])
        start = Vector((rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12), -0.25))
        pts = catmull(branch_ctrl(start, direction(az, elev), length, 0.15), SAMPLES)
        branches.append(dict(level=1, pts=pts, r0=cfg["stem_r"][0], r1=cfg["stem_r"][1]))
        ns = cfg["secondaries"]
        for k in range(ns):
            t = 0.45 + 0.4 * (k / (ns - 1) if ns > 1 else 0.5)
            p = at(pts, t)
            side = 1.0 if k % 2 else -1.0
            az2 = az + side * math.radians(rng.uniform(30, 60))
            elev2 = elev + math.radians(rng.uniform(-10, 18))
            len2 = rng.uniform(*cfg["secondary_len"])
            pts2 = catmull(branch_ctrl(p, direction(az2, elev2), len2, 0.12), SAMPLES)
            branches.append(dict(level=2, pts=pts2, r0=cfg["secondary_r"][0], r1=cfg["secondary_r"][1]))
    return branches


BUILDERS = {
    "broadleaf": skeleton_broadleaf,
    "conifer": skeleton_conifer,
    "umbrella": skeleton_umbrella,
    "shrub": skeleton_shrub,
}


def subsample(pts, count):
    if count >= len(pts):
        return list(pts)
    step = (len(pts) - 1) / (count - 1)
    return [pts[min(len(pts) - 1, round(i * step))] for i in range(count)]


def radius_profile(branch, count, flare=False):
    out = []
    for i in range(count):
        t = i / (count - 1)
        r = branch["r0"] + (branch["r1"] - branch["r0"]) * (t**0.85)
        r *= 1.0 + 0.34 * max(0.0, 1.0 - t / 0.12)  # 枝领
        if flare:
            r *= 1.0 + 0.5 * math.exp(-t / 0.07)  # 根盘
        out.append(r)
    return out


def atlas_rect(index, inset=0.02):
    """图集 4×3：index 0..11 → (u0, v0, u1, v1)，Blender UV 原点在左下。"""
    col, row = index % 4, index // 4
    cx = -1.5 + col
    cy = 1.0 - row
    return (
        (cx - 0.5 + inset) / 4 + 0.5,
        (cy - 0.5 + inset) / 3 + 0.5,
        (cx + 0.5 - inset) / 4 + 0.5,
        (cy + 0.5 - inset) / 3 + 0.5,
    )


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
    lod = {**LODS[args.lod], **cfg.get("lod", {}).get(args.lod, {})}
    seed = args.seed * 1000 + args.variant * 131
    rng = random.Random(seed + 17)
    branches = BUILDERS[cfg["mode"]](cfg, rng)

    tips = [b["pts"][-1] for b in branches if b["level"] >= 1]
    center = sum(tips, Vector((0.0, 0.0, 0.0))) / len(tips)
    radius = max((t - center).length for t in tips) * 1.08
    zmin = min(t.z for t in tips)
    zmax = max(t.z for t in tips)
    total_h = zmax + 0.6

    def height_norm(co):
        return max(0.0, min(1.0, (co.z - zmin) / max(1e-6, zmax - zmin)))

    def bark_color(co):
        c = ramp(cfg["bark"], max(0.0, min(1.0, co.z / total_h)))
        d = (co - center).length / radius
        if d < 0.85:
            c = scale_color(c, 0.82 + 0.18 * (d / 0.85))
        return c

    def bark_flex(co):
        return 0.5 * max(0.0, min(1.0, co.z / total_h)) ** 1.3

    b = Builder()
    levels = {0: "trunk", 1: "primary", 2: "secondary", 3: "twig"}
    for br in branches:
        spec = lod[levels[br["level"]]]
        if not spec:
            continue
        sides, rings = spec
        pts = subsample(br["pts"], rings)
        radii = radius_profile(br, rings, flare=br.get("flare", False))
        sweep(b, pts, radii, sides, bark_color, bark_flex, rng.uniform(0.0, 1.0), mat=0)

    # 叶团：指定层级枝条的末端各挂一个叶团，再在树冠内部补几个；团块之间留出缺口，
    # 缺口里能看到下层枝干。每个叶团由若干张「面向外」的外壳卡 + 内部十字卡组成，
    # 卡片贴的是叶团图集（圆润团块 + 细碎叶缘），所以一张卡就读作一个有体积的叶团。
    crng = random.Random(seed + 91)
    alt = cfg.get("alt")
    alt_ratio = cfg.get("alt_ratio", 0.0)
    clump_levels = cfg.get("clump_levels", (1, 2))
    squash = cfg.get("squash", 1.0)
    base_r = cfg["clump_r"]
    clumps = []

    clump_scale = cfg.get("clump_scale", {})

    def add_clump(pos, scale=1.0, level=1):
        clumps.append(
            dict(
                center=pos,
                r=base_r * scale * clump_scale.get(level, 1.0) * crng.uniform(0.86, 1.16),
                cell=crng.choice(cfg["cells"]),
                pal=1 if alt and crng.random() < alt_ratio else 0,
                tint=crng.uniform(0.94, 1.06),
                phase=crng.uniform(0.0, 1.0),
            )
        )

    along = cfg.get("clump_along", (1.0,))
    for br in branches:
        if br["level"] not in clump_levels:
            continue
        for t in along:
            # 越靠近枝根叶团越小，枝梢最大
            add_clump(at(br["pts"], t), br.get("clump", 1.0) * (0.55 + 0.45 * t), br["level"])
    r0, r1 = cfg.get("fill_radius", (0.2, 0.6))
    for _ in range(cfg.get("fill", 0)):
        d = Vector((crng.uniform(-1, 1), crng.uniform(-1, 1), crng.uniform(-0.4, 0.8) * squash))
        if d.length < 1e-3:
            continue
        pos = center + d.normalized() * (radius * crng.uniform(r0, r1))
        # 填充叶团不能飘到枝梢包络之外（否则伞形冠顶上会出现游离叶团）
        pos.z = max(zmin + 0.3, min(zmax - 0.3, pos.z))
        add_clump(pos, 0.92, 1)

    def leaf_color(co, tint, pal, shade):
        # 三段明暗：树冠外缘亮 / 高处亮 / 叶团朝上的面亮 —— 团块因此有顶亮底暗的体积感
        t = 0.42 * min(1.0, (co - center).length / radius) + 0.28 * height_norm(co) + 0.30 * shade
        return scale_color(ramp(alt if (pal and alt) else cfg["leaf"], min(1.0, t)), tint)

    def leaf_normal(co):
        return ((co - center) / radius + Vector((0.0, 0.0, 0.45))).normalized()

    shell = lod["shell"]
    inner = lod["inner"]
    cscale = lod["card_scale"]
    golden = math.pi * (1 + 5**0.5)
    used = 0
    for cl in clumps:
        r = cl["r"]
        rect = atlas_rect(cl["cell"])
        for i in range(shell):
            # Fibonacci 球面分布，保证外壳卡朝向均匀
            phi = math.acos(1 - 2 * (i + 0.5) / shell)
            theta = golden * i + crng.uniform(-0.35, 0.35)
            d = Vector((math.sin(phi) * math.cos(theta), math.sin(phi) * math.sin(theta), math.cos(phi) * squash))
            if d.length < 1e-3:
                continue
            d.normalize()
            axis = Vector((0.0, 0.0, 1.0)) if abs(d.z) < 0.9 else Vector((1.0, 0.0, 0.0))
            up = d.cross(axis).normalized()
            side = d.cross(up)
            ang = crng.uniform(0.0, tau)
            up = (up * math.cos(ang) + side * math.sin(ang)).normalized()
            right = up.cross(d).normalized()  # right × up = d，卡片正对外面
            pos = cl["center"] + d * (r * crng.uniform(0.45, 0.8))
            w = r * cscale * crng.uniform(1.3, 1.62)
            h = w * crng.uniform(0.95, 1.08)
            shade = 0.5 + 0.5 * d.z
            card(
                b,
                pos - up * (h * 0.5),
                right,
                up,
                w,
                h,
                rect,
                lambda co, tint=cl["tint"], pal=cl["pal"], shade=shade: leaf_color(co, tint, pal, shade),
                leaf_normal,
                min(1.0, 0.35 + 0.65 * height_norm(pos)),
                crng.uniform(0.0, 1.0),
                mat=1,
            )
            used += 1
        for _ in range(inner):
            # 内部十字卡：挡住穿过叶团的视线
            up = Vector((crng.uniform(-1, 1), crng.uniform(-1, 1), crng.uniform(-1, 1)))
            if up.length < 1e-3:
                continue
            up.normalize()
            axis = Vector((0.0, 0.0, 1.0)) if abs(up.z) < 0.9 else Vector((1.0, 0.0, 0.0))
            right = up.cross(axis).normalized()
            w = r * cscale * 1.75
            card(
                b,
                cl["center"] - up * (w * 0.5),
                right,
                up,
                w,
                w,
                rect,
                lambda co, tint=cl["tint"], pal=cl["pal"]: leaf_color(co, tint * 0.82, pal, 0.25),
                leaf_normal,
                min(1.0, 0.35 + 0.65 * height_norm(cl["center"])),
                crng.uniform(0.0, 1.0),
                mat=1,
            )
            used += 1

    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = b.to_object(f"{args.species}_v{args.variant}_lod{args.lod}", [make_material("bark"), make_material("leaf")])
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
        used,
        "clumps",
        len(clumps),
        "branches",
        counts,
        "crown_r",
        round(radius, 2),
        "height",
        round(total_h, 2),
        "bytes",
        os.path.getsize(out),
    )


main()
