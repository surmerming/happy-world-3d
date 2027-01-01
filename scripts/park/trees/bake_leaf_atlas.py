"""烘焙风格化叶团图集：4×2 八格（阔叶团 ×4、针叶垫 ×2、细叶团 ×2），正交相机渲染为带 alpha 的 PNG。

用法：
  Blender --background --factory-startup --python scripts/park/trees/bake_leaf_atlas.py -- \
      --out art/trees/leaf_atlas.png --webp prototype/park-3d/assets/trees/leaf_atlas.webp

PNG 母版放在 art/（不参与部署），运行时只加载 WebP。

每一格画的是「一团叶子」而不是「一根带叶的枝」：
- 外轮廓是圆润团块，边缘由小圆叶参差伸出，形成细碎剪影；
- 内部由上百片小圆叶层叠铺满，后层暗、前层亮；
- 团块自带上亮下暗的天光渐变，贴到树上之后一张卡片就读作一个有体积的叶团。
图集只承载「叶团形状 + 明暗层次」，颜色为中性灰：运行时的顶点色（树种色板）与之相乘，
所以同一张图集可以服务多个树种（含粉色花树）。
"""
import argparse
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tree_lib import Builder, make_material, ramp  # noqa: E402

COLS, ROWS = 4, 3

# 圆头小叶：皮克斯式树冠的叶片是圆润的，不是尖的
ROUND = [
    (0.0, 0.0),
    (0.14, 0.3),
    (0.36, 0.46),
    (0.62, 0.46),
    (0.86, 0.3),
    (1.0, 0.0),
    (0.86, -0.3),
    (0.62, -0.46),
    (0.36, -0.46),
    (0.14, -0.3),
]

INNER = (0.6, 0.6, 0.6)
MID = (0.84, 0.84, 0.84)
TIP = (1.0, 1.0, 1.0)
TWIG = (0.46, 0.46, 0.46)

# 0..3 阔叶团：叶片少而大、形状清晰，读作「一丛叶子」而不是一片鳞片纹理
BROADLEAF = [
    dict(back=5, front=9, fill=3, length=0.31, ratio=0.6, radius=0.4, seed=11),
    dict(back=6, front=10, fill=3, length=0.28, ratio=0.66, radius=0.42, seed=23),
    dict(back=5, front=8, fill=2, length=0.34, ratio=0.56, radius=0.38, seed=37),
    dict(back=6, front=9, fill=3, length=0.3, ratio=0.7, radius=0.41, seed=53),
]
# 4..5 针叶垫
NEEDLE = [
    dict(leaves=380, length=0.14, ratio=0.2, radius=0.44, bias=0.46, spread=26, seed=71),
    dict(leaves=360, length=0.13, ratio=0.22, radius=0.43, bias=0.48, spread=30, seed=89),
]
# 6..7 细叶团（伞形冠、灌木）：叶片略小略多
FINE = [
    dict(back=7, front=13, fill=3, length=0.22, ratio=0.68, radius=0.42, seed=101),
    dict(back=8, front=14, fill=3, length=0.2, ratio=0.74, radius=0.42, seed=113),
]
# 8..11 独立小叶片（树冠外层的单片叶子）
BLADES = [
    dict(length=0.84, width=0.56, veins=3, seed=131),
    dict(length=0.78, width=0.64, veins=3, seed=149),
    dict(length=0.88, width=0.46, veins=4, seed=167),
    dict(length=0.8, width=0.52, veins=3, seed=181),
]


def cell_origin(index):
    return Vector((-1.5 + (index % COLS), 1.0 - (index // COLS), 0.0))


def clamp_cell(v, origin, limit=0.488):
    return Vector(
        (
            min(max(v.x, origin.x - limit), origin.x + limit),
            min(max(v.y, origin.y - limit), origin.y + limit),
            v.z,
        )
    )


def leaf(b, base, direction, length, width, z, tint, origin):
    d = direction.normalized()
    s = Vector((-d.y, d.x, 0.0))
    stops = [(0.0, INNER), (0.5, MID), (1.0, TIP)]
    items = []
    for fx, fy in ROUND:
        co = clamp_cell(base + d * (fx * length) + s * (fy * width) + Vector((0, 0, z)), origin)
        color = ramp(stops, fx)
        items.append((b.vert(co, (0, 0, 1)), tuple(c * tint for c in color), (0.5, 0.5), (0.0, 0.0)))
    b.face(items, 0)


def half_width(fx):
    """ROUND 轮廓在 fx 处的半宽比例（0~0.5），线性插值。"""
    pts = [(fx_, abs(fy_)) for fx_, fy_ in ROUND if fy_ >= 0]
    pts.sort()
    for (x0, w0), (x1, w1) in zip(pts, pts[1:]):
        if fx <= x1:
            return w0 + (w1 - w0) * ((fx - x0) / (x1 - x0) if x1 > x0 else 0.0)
    return 0.0


def strip(b, origin, p0, p1, half, shade, z):
    """一条细带（叶脉用）。"""
    d = (p1 - p0)
    if d.length < 1e-5:
        return
    s = Vector((-d.y, d.x, 0.0)).normalized() * half
    pts = [p0 - s, p0 + s, p1 + s * 0.35, p1 - s * 0.35]
    items = []
    for co in pts:
        items.append((b.vert(clamp_cell(co + Vector((0, 0, z)), origin), (0, 0, 1)), (shade, shade, shade), (0.5, 0.5), (0.0, 0.0)))
    b.face(items, 0)


def blade(b, origin, spec):
    """单片小叶：基部略暗、叶尖明亮，中脉与侧脉提亮，读作一片有厚薄的叶子。"""
    base = origin + Vector((0.0, -0.42, 0.0))
    L, W = spec["length"], spec["width"]
    d = Vector((0.0, 1.0, 0.0))
    s = Vector((-1.0, 0.0, 0.0))
    items = []
    for fx, fy in ROUND:
        co = clamp_cell(base + d * (fx * L) + s * (fy * W), origin)
        shade = 0.6 + 0.4 * fx
        items.append((b.vert(co, (0, 0, 1)), (shade, shade, shade), (0.5, 0.5), (0.0, 0.0)))
    b.face(items, 0)
    strip(b, origin, base, base + d * (L * 0.94), 0.016, 1.0, 0.001)
    for k in range(spec["veins"]):
        t = 0.18 + 0.56 * (k / max(1, spec["veins"] - 1))
        for sign in (-1.0, 1.0):
            p0 = base + d * (L * t)
            # 侧脉终点收在叶片轮廓之内，避免戳出剪影
            reach = half_width(t + 0.13) * 0.82
            p1 = p0 + d * (L * 0.13) + s * (sign * W * reach)
            strip(b, origin, p0, p1, 0.008, 0.94, 0.001)


def backing(b, origin, radius, seed, shade=0.62):
    """团块底衬：两层边缘不规则的深色圆盘把内部填实，避免叶片之间透出背景。
    外圈略浅、内圈更暗，读作「叶片缝隙里的阴影」而不是一块灰盘。"""
    rng = random.Random(seed)
    for scale, tone, z in ((1.0, shade, -0.002), (0.6, shade * 0.86, -0.001)):
        c = origin + Vector((0.0, 0.0, z))
        items = []
        for i in range(22):
            a = math.tau * i / 22
            r = radius * scale * rng.uniform(0.84, 1.06)
            co = clamp_cell(c + Vector((math.cos(a) * r, math.sin(a) * r, 0.0)), origin)
            items.append((b.vert(co, (0, 0, 1)), (tone, tone, tone), (0.5, 0.5), (0.0, 0.0)))
        b.face(items, 0)


def clump(b, origin, spec):
    """一丛叶子：十几片形状清晰的大叶呈放射状叠成团，后层暗、前层亮。
    叶片数量少而大，所以近看能认出叶形，远看是一团蓬松的叶簇。"""
    rng = random.Random(spec["seed"])
    c = origin
    R = spec["radius"]
    backing(b, origin, R * 0.46, spec["seed"] + 5, shade=0.52)
    layers = (
        (spec["back"], 0.66, 0.0, 0.55, 0.12),
        (spec["front"], 1.0, 0.01, 0.95, 0.08),
        (spec["fill"], 0.92, 0.02, 0.5, 0.03),
    )
    for count, tint, z, reach, start_r in layers:
        offset = rng.uniform(0.0, math.tau)
        for i in range(count):
            theta = offset + math.tau * i / count + rng.uniform(-0.28, 0.28)
            d = Vector((math.sin(theta), math.cos(theta), 0.0))
            length = spec["length"] * rng.uniform(0.86, 1.14)
            base = c + d * rng.uniform(0.0, start_r)
            # 叶尖略微偏向水平展开，避免所有叶子都像花瓣一样规整
            ang = theta + rng.uniform(-0.3, 0.3)
            dd = Vector((math.sin(ang), math.cos(ang), 0.0))
            leaf(b, base, dd, length * reach, length * spec["ratio"], z + 0.0006 * i, tint * rng.uniform(0.94, 1.05), origin)


def needle_pad(b, origin, spec):
    """针叶垫：细长针叶密铺成团，中心偏暗、边缘偏亮，保留几根小枝做骨架。"""
    rng = random.Random(spec["seed"])
    c = origin
    R = spec["radius"]
    count = spec["leaves"]
    backing(b, origin, R * 0.8, spec["seed"] + 5, shade=0.56)
    for i in range(count):
        u = rng.random()
        r = R * (u ** spec["bias"])
        theta = rng.uniform(0.0, math.tau)
        radial = Vector((math.sin(theta), math.cos(theta), 0.0))
        base = c + radial * r
        spread = math.radians(spec["spread"])
        ang = theta + rng.uniform(-spread, spread)
        d = Vector((math.sin(ang), math.cos(ang), 0.0))
        length = spec["length"] * rng.uniform(0.8, 1.2)
        width = length * spec["ratio"]
        layer = 0.76 + 0.24 * (i / (count - 1))
        sky = 0.82 + 0.18 * (0.5 + 0.5 * (base.y - c.y) / R)
        leaf(b, base, d, length, width, 0.0003 * i, layer * sky * rng.uniform(0.94, 1.06), origin)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--size", type=int, default=2048)
    ap.add_argument("--samples", type=int, default=24)
    ap.add_argument("--webp", help="同时用 cwebp 导出运行时用的 WebP")
    args = ap.parse_args(argv)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    b = Builder()
    cells = [(i, clump, spec) for i, spec in enumerate(BROADLEAF)]
    cells += [(4 + i, needle_pad, spec) for i, spec in enumerate(NEEDLE)]
    cells += [(6 + i, clump, spec) for i, spec in enumerate(FINE)]
    cells += [(8 + i, blade, spec) for i, spec in enumerate(BLADES)]
    for index, fn, spec in cells:
        fn(b, cell_origin(index), spec)
    b.to_object("leaf_atlas", [make_material("atlas", emission=True)])

    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = float(COLS)
    cam = bpy.data.objects.new("cam", cam_data)
    cam.location = (0.0, 0.0, 10.0)
    scene.collection.objects.link(cam)
    scene.camera = cam

    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    scene.world = world

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = args.size
    scene.render.resolution_y = args.size * ROWS // COLS
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.filepath = os.path.abspath(args.out)
    bpy.ops.render.render(write_still=True)
    print("ATLAS", args.out, "tris", b.triangles(), "bytes", os.path.getsize(args.out))
    if args.webp:
        import subprocess

        subprocess.run(
            ["cwebp", "-quiet", "-q", "82", "-m", "6", os.path.abspath(args.out), "-o", os.path.abspath(args.webp)],
            check=True,
        )
        print("WEBP", args.webp, "bytes", os.path.getsize(args.webp))


main()
