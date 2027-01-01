"""欢乐天地：步行游览类内部场景包（鲸鲨馆 whale_shark.glb / 百鸟园 bird_paradise.glb）。"""
import json
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube, leaf_tree, palm, ribs_dome
from interior_actors import (
    bird_wing, duck, egret, fish_school, flamingo, jelly, lorikeet_body, macaw_body, manta, peacock, rabbit, toucan_body, turtle, whale_shark,
)

tau = math.tau


def _arch_tube(p, y, half_w, height, color, z0=0.08, segs=7, rad=0.075):
    pts = []
    for k in range(segs + 1):
        t = math.pi * k / segs
        pts.append((half_w * math.cos(t), y, z0 + height * math.sin(t)))
    for a, b in zip(pts, pts[1:]):
        p.cyl(a, b, rad, rad, color, seg=5, caps=False)


# ---------------------------------------------------------------------------
# 鲸鲨馆
# ---------------------------------------------------------------------------
def build_whale_shark():
    # 水下展缸
    tank = Part()
    ellipse_disc(tank, 0, 0, -3.2, 28.5, 28.5, 0.3, "#5f7a72", top_color="#6d867a", seg=48)
    bands = [(-3.0, 2.5, "#08263c"), (2.5, 8.0, "#0c3554"), (8.0, 13.5, "#11466d"), (13.5, 19.5, "#1a5b87")]
    for z0, z1, col in bands:
        tank.cyl((0, 0, z0), (0, 0, z1), 28.5, 28.5, col, seg=32, caps=False)
    tank.cyl((0, 0, 19.4), (0, 0, 19.6), 28.5, 28.5, "#2f88ad", seg=32)
    for k in range(7):
        tank.sphere((math.cos(k * 0.9) * 14, math.sin(k * 0.9) * 14, 19.3), 3.4, "#7fd6f0", scale=(1.6, 1.6, 0.12), seg=14, rings=6, glow=True)
    tank.to_object("ENV__tank")

    deco = Part()
    rng = random.Random(23)
    for k in range(16):
        a = rng.uniform(0, tau)
        r = rng.uniform(15.5, 25.0)
        x, y = r * math.cos(a), r * math.sin(a)
        col = rng.choice(["#ff8a9a", "#ffb04f", "#b69cff", "#ff9ecb", "#6fd3c7"])
        base = rng.uniform(0.7, 1.4)
        for j in range(rng.randint(3, 5)):
            ox, oy = rng.uniform(-1.2, 1.2), rng.uniform(-1.2, 1.2)
            h = base * rng.uniform(0.7, 1.3)
            deco.cyl((x + ox, y + oy, -2.9), (x + ox + rng.uniform(-0.4, 0.4), y + oy, -2.9 + h), 0.3, 0.1, col, seg=6)
            deco.sphere((x + ox, y + oy, -2.9 + h), rng.uniform(0.3, 0.5), col, seg=8, rings=5)
    for k in range(22):
        a = rng.uniform(0, tau)
        r = rng.uniform(13.0, 26.0)
        x, y = r * math.cos(a), r * math.sin(a)
        h = rng.uniform(2.2, 5.2)
        for j in range(rng.randint(2, 4)):
            ox = rng.uniform(-0.5, 0.5)
            tip = (x + ox + rng.uniform(-0.6, 0.6), y + rng.uniform(-0.6, 0.6), -2.9 + h * rng.uniform(0.7, 1.0))
            deco.cyl((x + ox, y, -2.9), tip, 0.12, 0.03, rng.choice(["#2f8f5a", "#3fa86a", "#4fbf7a"]), seg=5)
    deco.to_object("ENV__reef")

    # 海底观光隧道
    tun = Part()
    tun.box((0, 0, -0.02), (3.5, 33.2, 0.14), "#12384f", bevel=0.04, seg=1)
    tun.box((0, 0, 0.07), (2.5, 32.8, 0.06), "#1d516e", bevel=0.02, seg=1)
    for side in (-1, 1):
        tun.box((side * 1.55, 0, 0.1), (0.12, 32.8, 0.07), "#5fe3ff", glow=True)
        tun.cyl((side * 1.62, -16.4, 1.08), (side * 1.62, 16.4, 1.08), 0.055, 0.055, "#e8b45a", seg=7)
        for k in range(17):
            y = -16.0 + k * 2.0
            tun.cyl((side * 1.62, y, 0.08), (side * 1.62, y, 1.08), 0.05, 0.045, "#cfe8f2", seg=6)
    for k in range(17):
        y = -16.0 + k * 2.0
        _arch_tube(tun, y, 1.74, 3.25, "#bfe9f7", segs=28, rad=0.05)
        if k % 2 == 0:
            tun.sphere((0, y, 3.12), 0.18, "#bff4ff", seg=8, rings=5, glow=True)
            tun.cyl((0, y, 3.2), (0, y, 3.32), 0.035, 0.035, "#bfe9f7", seg=5)
    for side in (-1, 1):
        tun.cyl((side * 1.74, -16.4, 0.1), (side * 1.74, 16.4, 0.1), 0.09, 0.09, "#bfe9f7", seg=6)
    tun.cyl((0, -16.4, 3.3), (0, 16.4, 3.3), 0.09, 0.09, "#bfe9f7", seg=6)
    # 入口门廊
    for side in (-1, 1):
        tun.box((side * 2.3, -17.0, 1.95), (0.56, 0.56, 3.9), "#0f3b57", bevel=0.12, seg=1)
        tun.sphere((side * 2.3, -17.32, 3.45), 0.26, "#bff4ff", seg=9, rings=6, glow=True)
    tun.box((0, -17.0, 4.1), (5.6, 0.7, 1.15), "#15587a", bevel=0.22, seg=2)
    for k, x in enumerate((-1.8, -0.6, 0.6, 1.8)):
        tun.sphere((x, -17.4, 4.1), 0.3, ["#5fe3ff", "#e8f6ff", "#5fe3ff", "#e8f6ff"][k], seg=9, rings=6, glow=True)
    tun.box((0, -18.1, -0.02), (4.4, 1.8, 0.2), "#1a4763", bevel=0.08, seg=1)
    # 出口门廊
    tun.box((0, 16.9, 4.0), (5.2, 0.6, 1.0), "#15587a", bevel=0.2, seg=2)
    import pavilion
    pavilion.aquarium(tun)
    tun.to_object("ENV__tunnel")

    # 讲解点
    for name, (x, y, z) in {
        "whale_shark": (-1.72, 5.2, 2.1),
        "manta": (1.72, 1.2, 1.42),
        "turtle": (-1.72, -3.2, 2.15),
        "coral": (1.72, -8.2, 1.42),
        "school": (1.72, -13.4, 2.05),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    # 海洋生物
    p = Part()
    whale_shark(p)
    ws = p.to_object("ACTOR__whale_shark")
    ws.location = (0, 13.5, 5.2)
    ws.rotation_euler = (0, 0, -1.2)

    for i, (loc, yaw) in enumerate([((-8.0, -5.0, 4.2), 0.7), ((8.5, 6.0, 6.4), 2.4)]):
        p = Part()
        manta(p)
        ob = p.to_object(f"ACTOR__manta_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, yaw) in enumerate([((5.5, -6.0, 2.4), 0.6), ((-6.5, 6.4, 1.7), 2.4)]):
        p = Part()
        turtle(p)
        ob = p.to_object(f"ACTOR__turtle_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    schools = [
        (["#cfdbe4", "#e8eff5"], 3, (-7.5, 2.0, 2.7), 0.4),
        (["#ffd166", "#ffb347", "#fff0b8"], 5, (7.0, 8.0, 3.6), 2.2),
        (["#6fd3c7", "#8fe0e6", "#bff4ff"], 7, (8.5, -7.5, 3.1), 4.0),
        (["#ff8a7a", "#ff9ecb", "#ffd166"], 9, (-9.0, -8.0, 5.4), 5.2),
    ]
    for i, (cols, seed, loc, yaw) in enumerate(schools):
        p = Part()
        fish_school(p, cols, seed=seed, count=18)
        ob = p.to_object(f"SCHOOL__{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, col) in enumerate([
        ((6.5, 4.0, 6.0), "#ff9ecb"), ((-6.0, -2.0, 7.2), "#b69cff"), ((9.5, -3.0, 8.2), "#8fe0e6"),
        ((-9.5, 7.5, 5.8), "#ffd1e8"), ((3.0, 12.0, 9.5), "#c9b6ff"),
    ]):
        p = Part()
        jelly(p, col)
        ob = p.to_object(f"ACTOR__jelly_{i}")
        ob.location = loc

    add_empty("CAM__whale_shark__entry", (0, -16.2, 1.62))


# ---------------------------------------------------------------------------
# 百鸟园
# ---------------------------------------------------------------------------
def _add_flying_bird(root_name, key, body_fn, palette, wing_main, wing_accent, span, loc):
    root = add_empty(root_name, loc)
    bp = Part()
    body_fn(bp, palette)
    body = bp.to_object(f"BODY__{key}")
    body.parent = root
    for side, prefix in ((-1, "WL"), (1, "WR")):
        wp = Part()
        bird_wing(wp, side, wing_main, wing_accent, span)
        w = wp.to_object(f"{prefix}__{key}")
        w.parent = root
        w.location = (side * 0.11, 0.02, 0.06)
    return root


def build_bird_paradise():
    # 地面、步道与水池
    ground = Part()
    ellipse_disc(ground, 0, 0, -0.30, 24.5, 24.5, 0.3, "#5d9a46", top_color="#78b557", seg=64)
    ellipse_tube(ground, 0, 0, 0.06, 21.2, 21.2, 0.32, "#d9bd8f", seg=64, minor=6)
    # 环形木栈道 + 入口引道
    loop = []
    for k in range(23):
        a = -math.pi / 2 + tau * k / 22
        loop.append((11.2 * math.cos(a) * 1.14, 1.5 + 11.2 * math.sin(a) * 0.96))
    ground.ribbon(loop, 2.3, "#c9975b", offset=0.1, crown=0.05)
    ground.ribbon([(0, -23.6), (0, -19.5), (0, -15.0), (0, -11.2)], 2.4, "#c9975b", offset=0.1, crown=0.05)
    # 池塘
    ellipse_disc(ground, 0, 1.5, -0.4, 6.5, 4.7, 0.3, "#2f7f99", top_color="#358aa3", seg=48)
    ellipse_tube(ground, 0, 1.5, 0.1, 6.55, 4.75, 0.22, "#e8dcc0", seg=52, minor=6)
    rng = random.Random(57)
    for k in range(9):
        a = rng.uniform(0, tau)
        r = rng.uniform(0.3, 0.8)
        lx, ly = 5.2 * math.cos(a) * r, 1.5 + 3.5 * math.sin(a) * r
        ground.disc((lx, ly, 0.0), rng.uniform(0.28, 0.44), 0.06, "#4fae6a", seg=12)
    for k in range(10):
        a = -0.4 + k * 0.55
        rx_, ry_ = 6.2 * math.cos(a), 1.5 + 4.4 * math.sin(a)
        for j in range(4):
            ox = rng.uniform(-0.5, 0.5)
            h = rng.uniform(1.2, 2.2)
            ground.cyl((rx_ + ox, ry_ + rng.uniform(-0.3, 0.3), 0), (rx_ + ox + rng.uniform(-0.25, 0.25), ry_, h), 0.06, 0.02, "#5fae5a", seg=4)
    # 树、竹丛与栖架
    tree_spots = [(-13.5, 9.5), (-16.5, 1.5), (-12.5, -7.5), (13.5, 8.5), (16.5, 0.5), (12.8, -8.5), (-8.0, 14.5), (8.5, 14.5)]
    # Separate fallback mesh with the planting plan shared by map and walk.
    trees = Part()
    plan = []
    for i, (x, y) in enumerate(tree_spots):
        species = "acacia" if i in (2, 5, 6) else "oak"
        width = (.64, .61, .69, .67, .63, .71, .62, .66)[i]
        plan.append([species, x, -y, width, .69 + .045*(i%3), i*2.4, i%3])
        leaf_tree(trees, x, y, height=6.0 + (i % 3) * 1.1, crown=2.6 + (i % 2) * 0.5, seed=i + 5,
                  colors=[("#4f9a4a", "#63b45a", "#3f8a44"), ("#3f8f5a", "#58ab6e", "#357f4f"), ("#5aa24a", "#74bf5e", "#4a9140")][i % 3])
    trees.to_object("ENV__aviary_trees", {"treePlan": json.dumps(plan)})
    for cx, cy in [(-11.0, 5.5), (10.8, 6.4), (-10.5, -3.0)]:
        for j in range(6):
            ox, oy = rng.uniform(-0.8, 0.8), rng.uniform(-0.8, 0.8)
            h = rng.uniform(4.5, 7.5)
            ground.cyl((cx + ox, cy + oy, 0), (cx + ox + rng.uniform(-0.4, 0.4), cy + oy, h), 0.075, 0.04, "#6fb85a", seg=5)
    for px, py, h in [(-8.6, 2.0, 2.6), (8.8, -1.4, 3.0), (7.4, -6.4, 2.2), (-7.8, -5.6, 2.4)]:
        ground.cyl((px, py, 0), (px, py, h), 0.13, 0.1, "#8d6c4b", seg=6)
        ground.cyl((px - 1.3, py, h * 0.78), (px + 1.3, py + 0.35, h), 0.09, 0.06, "#8d6c4b", seg=5)
        ground.sphere((px + 1.2, py + 0.3, h + 0.08), 0.28, "#5fae5a", scale=(1.3, 1.0, 0.5), seg=8, rings=5)
    # 长椅
    for bx, by, yaw in [(9.0, -9.0, -0.7), (-9.4, 6.4, 0.5)]:
        ground.box((bx, by, 0.42), (1.9, 0.55, 0.14), "#c9975b", rot=(0, 0, yaw), bevel=0.06, seg=1)
        ground.box((bx - 0.02, by + 0.3, 0.72), (1.9, 0.14, 0.5), "#c9975b", rot=(0, 0, yaw), bevel=0.05, seg=1)
    ground.to_object("ENV__bird_ground")

    water = Part()
    ellipse_disc(water, 0, 1.5, -0.02, 6.3, 4.5, 0.05, "#4fc3e8", top_color="#54c8ee", seg=56)
    water.to_object("WATER__pond")

    # 鸟笼穹顶
    dome = Part()
    ribs_dome(dome, radius=23.2, height=13.6, color="#eef4e8", ribs=14, segs=9, tube=0.11, top_angle=1.3, ring_at=(0.3, 0.56, 0.78), ring_tube=0.075)
    for k in range(14):
        a = tau * k / 14
        x, y = 23.2 * math.cos(a), 23.2 * math.sin(a)
        dome.cyl((x, y, 0), (x, y, 0.7), 0.3, 0.24, "#f6f0e2", seg=8)
        dome.sphere((x, y, 0.78), 0.34, "#ffd166", seg=8, rings=5, glow=True)
    top_z = 13.6 * math.sin(1.3)
    dome.torus((0, 0, top_z), 23.2 * math.cos(1.3), 0.2, "#ffd166", normal=(0, 0, 1), major=32, minor=6)
    dome.cyl((0, 0, top_z), (0, 0, top_z + 2.2), 0.16, 0.1, "#fff4e4", seg=7)
    dome.sphere((0, 0, top_z + 2.5), 0.55, "#ffd166", seg=12, rings=8, glow=True)
    for side in (-1, 1):
        dome.sphere((side * 0.7, 0, top_z + 2.5), 0.36, "#ffb347", scale=(1.6, 0.5, 0.8), rot=(0, 0, side * -0.5), seg=9, rings=6)
    # 入口拱门
    for side in (-1, 1):
        dome.cyl((side * 2.9, -23.2, 0.1), (side * 2.9, -23.2, 4.6), 0.3, 0.26, "#6fd3c7", seg=9)
        dome.sphere((side * 2.9, -23.2, 4.75), 0.38, "#ffd166", seg=9, rings=6, glow=True)
    dome.torus((0, -23.2, 4.6), 2.9, 0.3, "#6fd3c7", normal=(0, 1, 0), major=28, minor=7, arc=math.pi)
    dome.box((0, -23.28, 5.8), (6.4, 0.5, 1.45), "#fff6e4", bevel=0.34, seg=2)
    dome.sphere((-1.7, -23.58, 5.8), 0.42, "#ff9ecb", scale=(1.35, 0.42, 0.85), seg=10, rings=7, glow=True)
    dome.sphere((0.6, -23.58, 5.8), 0.38, "#ffd166", scale=(1.35, 0.42, 0.85), seg=10, rings=7)
    dome.sphere((2.2, -23.58, 5.8), 0.32, "#6fd3c7", scale=(1.35, 0.42, 0.85), seg=10, rings=7)
    dome.to_object("ENV__aviary_dome")

    # 讲解点
    for name, (x, y, z) in {
        "flamingo": (-9.0, 1.5, 1.45),
        "macaw": (8.9, -1.2, 2.5),
        "peacock": (8.4, -6.8, 1.45),
        "toucan": (0.0, -12.4, 2.3),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    # 站立鸟类
    for i, (x, y, yaw) in enumerate([(-3.4, 0.2, 0.5), (-1.6, 2.7, 1.4), (0.9, 3.2, -1.2), (3.0, 1.2, -2.2), (1.2, -0.5, 2.4)]):
        p = Part()
        flamingo(p)
        ob = p.to_object(f"BIRD__flamingo_{i}")
        ob.location = (x, y, -0.02)
        ob.rotation_euler = (0, 0, yaw)

    p = Part()
    peacock(p)
    ob = p.to_object("BIRD__peacock_0")
    ob.location = (7.8, -5.8, 0.06)
    ob.rotation_euler = (0, 0, -0.9)

    for i, (x, y, yaw) in enumerate([(-7.8, 4.4, 0.7), (7.4, 5.2, 2.2)]):
        p = Part()
        egret(p)
        ob = p.to_object(f"BIRD__egret_{i}")
        ob.location = (x, y, 0.0)
        ob.rotation_euler = (0, 0, yaw)

    # 飞行鸟类（根节点带左右翼子对象，Three.js 端驱动轨迹与拍翼）
    macaws = [("#e8452f", "#2f7fd0", "#ffd166"), ("#2f7fd0", "#ffd166", "#e8452f"), ("#ffb347", "#4fbf6a", "#e8452f")]
    for i, pal in enumerate(macaws):
        _add_flying_bird(f"BIRD__macaw_{i}", f"macaw_{i}", macaw_body, pal, pal[0], pal[2], 0.56, ((i - 1) * 3.0, 2.0 + i * 2.0, 6.5 + i))
    for i, pal in enumerate([("#23283a", "#ff9f2e"), ("#23283a", "#ffb347")]):
        _add_flying_bird(f"BIRD__toucan_{i}", f"toucan_{i}", toucan_body, pal, "#2c3244", "#ff9f2e", 0.46, ((-2 + i * 3.0), 1.0, 5.5 + i))
    loris = [("#4fbf6a", "#ff8a3d", "#2f7fd0"), ("#ffd166", "#ff6f8c", "#6fd3c7"), ("#6fd3c7", "#ff8a3d", "#b69cff"), ("#ff9ecb", "#fff3dc", "#4fbf6a")]
    for i, pal in enumerate(loris):
        _add_flying_bird(f"BIRD__lorikeet_{i}", f"lorikeet_{i}", lorikeet_body, pal, pal[0], pal[2], 0.3, ((i - 1.5) * 2.0, 3.5, 4.2 + i * 0.4))

    add_empty("CAM__bird_paradise__entry", (0, -19.2, 1.62))


# ---------------------------------------------------------------------------
# 萌宠互动牧场
# ---------------------------------------------------------------------------
def _fence_line(p, x0, y0, x1, y1, height=1.05, step=2.0, post_col="#a8764c", rail_col="#d9b17a"):
    dx, dy = x1 - x0, y1 - y0
    ln = math.hypot(dx, dy)
    if ln < 1e-4:
        return
    posts = max(1, int(round(ln / step)))
    for k in range(posts + 1):
        t = k / posts
        x, y = x0 + dx * t, y0 + dy * t
        p.cyl((x, y, 0.04), (x, y, 0.06 + height), 0.085, 0.07, post_col, seg=6)
        p.sphere((x, y, 0.1 + height), 0.1, "#f2d88f", seg=7, rings=4)
    yaw = math.atan2(dy, dx)
    for zz in (height * 0.42, height * 0.8):
        p.box(((x0 + x1) / 2, (y0 + y1) / 2, zz), (ln, 0.09, 0.16), rail_col, rot=(0, 0, yaw), bevel=0.03, seg=1)


def _hay_bale(p, x, y, z=0.0, yaw=0.0, scale=1.0):
    c, s = math.cos(yaw), math.sin(yaw)
    half = 0.66 * scale
    r = 0.6 * scale
    p.cyl((x - c * half, y - s * half, z + r), (x + c * half, y + s * half, z + r), r, r, "#e8c46a", seg=14)
    for side in (-1, 1):
        ex, ey = x + c * half * side, y + s * half * side
        p.disc((ex - c * 0.02 * side, ey - s * 0.02 * side, z + r - 0.5 * scale), 0.44 * scale, 0.05 * scale, "#d9b356", seg=12)
        p.torus((ex, ey, z + r), 0.3 * scale, 0.05 * scale, "#c49a48", normal=(c, s, 0), major=14, minor=4)


def build_petting_zoo():
    # 地面与土路
    ground = Part()
    ellipse_disc(ground, 0, 0, -0.3, 24.5, 24.5, 0.3, "#5d9a46", top_color="#7fc05e", seg=64)
    ellipse_disc(ground, 0, -6.0, 0.02, 7.6, 4.7, 0.08, "#e2c391", top_color="#ecd3a4", seg=48)
    ground.ribbon([(0, -23.5), (0, -21.0), (0, -17.5), (0, -12.0), (0, -9.0)], 3.2, "#e2c391", offset=0.1, crown=0.04)
    ground.ribbon([(0, -3.0), (0, 0.5), (0, 4.0), (0, 7.6)], 2.9, "#e2c391", offset=0.1, crown=0.04)
    ground.to_object("ENV__farm_ground")

    # 红谷仓
    barn = Part()
    bx, by = -7.0, 11.0
    barn.box((bx, by, 2.0), (9.2, 6.0, 4.0), "#c9483a", bevel=0.16, seg=2)
    barn.box((bx, by, 4.55), (5.1, 5.8, 1.15), "#c9483a", bevel=0.1, seg=1)
    barn.box((bx, by, 5.4), (2.9, 5.6, 0.95), "#c9483a", bevel=0.1, seg=1)
    # 白色门框、大门与 X 形饰条
    barn.box((bx, by - 3.03, 1.6), (2.9, 0.16, 3.05), "#fff3dc", bevel=0.1, seg=1)
    barn.box((bx, by - 3.1, 1.6), (2.3, 0.1, 2.5), "#b23a2e", bevel=0.08, seg=1)
    for ang in (0.68, -0.68):
        barn.box((bx, by - 3.17, 1.6), (2.9, 0.08, 0.17), "#fff3dc", rot=(0, ang, 0), bevel=0.02, seg=1)
    # 干草阁窗
    barn.box((bx, by - 3.08, 4.35), (1.3, 0.16, 1.25), "#fff3dc", bevel=0.08, seg=1)
    barn.box((bx, by - 3.14, 4.35), (0.85, 0.1, 0.82), "#5a3a2a", bevel=0.05, seg=1)
    # 白边与窗灯
    barn.box((bx, by - 3.04, 3.42), (9.3, 0.12, 0.18), "#fff3dc", bevel=0.03, seg=1)
    for side in (-1, 1):
        barn.box((bx + side * 3.1, by - 3.05, 2.15), (1.15, 0.14, 1.2), "#fff3dc", bevel=0.08, seg=1)
        barn.box((bx + side * 3.1, by - 3.12, 2.15), (0.82, 0.08, 0.86), "#ffe7a8", bevel=0.05, seg=1, glow=True)
    # 两坡屋顶
    import pavilion
    pavilion.gable(barn,bx,by,4.02,5.05,3.5,2.96,"#903838")
    for i in range(-11,12):
        if abs(i) not in (0,1,2,3,7,8,9):
            barn.box((bx+.4*i,by-3.01,1.9),(.055,.08,3.65),"#93342d")
    # 屋顶小阁楼与风向标
    barn.box((bx, by, 7.1), (1.7, 1.7, 1.3), "#fff3dc", bevel=0.1, seg=1)
    barn.sphere((bx, by, 7.78), 1.25, "#8f3a30", scale=(1.0, 1.0, 0.52), seg=10, rings=6)
    barn.cyl((bx, by, 7.95), (bx, by, 9.2), 0.05, 0.035, "#fff3dc", seg=6)
    barn.box((bx + 0.35, by, 8.9), (0.75, 0.06, 0.3), "#ffd166", bevel=0.02, seg=1)
    barn.sphere((bx, by, 9.25), 0.12, "#ffd166", seg=8, rings=5, glow=True)
    barn.to_object("ENV__farm_barn")

    # 奶油色筒仓
    silo = Part()
    sx, sy = 2.6, 12.4
    silo.cyl((sx, sy, 0.08), (sx, sy, 7.3), 1.9, 1.9, "#f3e4c6", seg=24)
    for zz in (2.1, 4.3, 6.5):
        silo.torus((sx, sy, zz), 1.93, 0.09, "#d9c39a", normal=(0, 0, 1), major=28, minor=5)
    silo.sphere((sx, sy, 7.3), 1.86, "#e07a5f", scale=(1.0, 1.0, 0.62), seg=18, rings=9)
    silo.cyl((sx, sy, 8.3), (sx, sy, 9.1), 0.1, 0.06, "#fff3dc", seg=6)
    silo.sphere((sx, sy, 9.15), 0.22, "#ffd166", seg=8, rings=5, glow=True)
    silo.box((sx, sy - 1.86, 1.35), (1.15, 0.16, 2.2), "#b23a2e", bevel=0.08, seg=1)
    silo.box((sx, sy - 1.94, 1.42), (0.82, 0.08, 1.9), "#d9584a", bevel=0.05, seg=1)
    silo.sphere((sx, sy - 1.7, 4.9), 0.5, "#fff3dc", seg=9, rings=6)
    for k in range(40):
        a=tau*k/40
        x,y=sx+1.896*math.cos(a),sy+1.896*math.sin(a)
        silo.cyl((x,y,.14),(x,y,7.28),.028,.028,"#d7bf92",seg=6)
    for side in (-1,1):
        silo.cyl((sx+1.48+side*.29,sy-1.73,.1),(sx+1.48+side*.29,sy-1.73,7.63),.055,.055,"#415961")
    for k in range(23):
        silo.cyl((sx+1.19,sy-1.73,.28+k*.32),(sx+1.77,sy-1.73,.28+k*.32),.041,.041,"#415961")
    for h in (1.5,4.1,6.9):
        silo.cyl((sx+1.48,sy-1.73,h),(sx+1.18,sy-1.18,h),.063,.063,"#415961")
    silo.to_object("ENV__farm_silo")

    p = Part()
    # 两个大围栏（南侧各留出一个 2.8 米宽的门洞）
    _fence_line(p, -12.5, -3.5, -8.2, -3.5)
    _fence_line(p, -5.4, -3.5, -1.5, -3.5)
    _fence_line(p, -1.5, -3.5, -1.5, 5.5)
    _fence_line(p, -1.5, 5.5, -12.5, 5.5)
    _fence_line(p, -12.5, 5.5, -12.5, -3.5)
    _fence_line(p, 1.5, -3.5, 5.4, -3.5)
    _fence_line(p, 8.2, -3.5, 12.5, -3.5)
    _fence_line(p, 12.5, -3.5, 12.5, 5.5)
    _fence_line(p, 12.5, 5.5, 1.5, 5.5)
    _fence_line(p, 1.5, 5.5, 1.5, -3.5)
    # 兔舍小围栏（低矮）
    _fence_line(p, -10.5, -11.5, -8.8, -11.5, height=0.82)
    _fence_line(p, -7.2, -11.5, -5.5, -11.5, height=0.82)
    _fence_line(p, -5.5, -11.5, -5.5, -8.5, height=0.82)
    _fence_line(p, -5.5, -8.5, -7.2, -8.5, height=0.82)
    _fence_line(p, -8.8, -8.5, -10.5, -8.5, height=0.82)
    _fence_line(p, -10.5, -8.5, -10.5, -11.5, height=0.82)
    # 兔舍小屋
    p.box((-9.1, -10.9, 0.72), (1.9, 1.3, 1.44), "#c9975b", bevel=0.1, seg=1)
    p.box((-9.1, -10.9, 1.56), (2.25, 1.7, 0.2), "#c9483a", rot=(0.1, 0, 0), bevel=0.06, seg=1)
    p.box((-9.1, -10.24, 0.62), (0.72, 0.1, 0.98), "#5a3a2a", bevel=0.07, seg=1)
    p.sphere((-9.1, -10.18, 0.74), 0.09, "#fff3dc", seg=7, rings=4)
    # 入口两侧木栅栏
    _fence_line(p, -2.7, -20.5, -2.7, -13.0, height=0.95, step=2.2, post_col="#fff3dc", rail_col="#fff3dc")
    _fence_line(p, 2.7, -20.5, 2.7, -13.0, height=0.95, step=2.2, post_col="#fff3dc", rail_col="#fff3dc")
    # 饮水槽
    p.box((-0.2, 4.0, 0.42), (0.7, 1.6, 0.42), "#a8764c", bevel=0.1, seg=1)
    p.box((-0.2, 4.0, 0.6), (0.5, 1.35, 0.12), "#6fd3c7", bevel=0.04, seg=1)
    p.to_object("ENV__farm_fences")

    # 干草垛（谷仓前与围栏边）
    hay = Part()
    for x, y, yaw, z in [(-2.0, 7.3, 0.35, 0.0), (-0.6, 6.9, -0.25, 0.0), (-1.3, 7.1, 0.75, 0.96), (12.0, 3.6, 0.9, 0.0), (11.6, 1.6, 0.2, 0.0), (-12.0, 6.6, 1.1, 0.0)]:
        _hay_bale(hay, x, y, z, yaw)
    hay.to_object("ENV__farm_hay")

    # 鸭池水面
    water = Part()
    ellipse_disc(water, 8.5, -10.0, -0.28, 3.55, 2.65, 0.4, "#2f7f99", top_color="#358aa3", seg=48)
    ellipse_tube(water, 8.5, -10.0, 0.08, 3.65, 2.75, 0.22, "#c9975b", seg=52, minor=6)
    for k in range(7):
        a = tau * k / 7 + 0.3
        water.sphere((8.5 + 3.65 * math.cos(a), -10.0 + 2.75 * math.sin(a), 0.34), 0.34, ["#8b9aa8", "#9aa9b6", "#a8b3bc"][k % 3], scale=(1.25, 1.0, 0.8), seg=8, rings=5)
    water.to_object("ENV__farm_pond")
    pond = Part()
    ellipse_disc(pond, 8.5, -10.0, 0.02, 3.42, 2.52, 0.06, "#4fc3e8", top_color="#54c8ee", seg=48)
    pond.to_object("WATER__pond")

    # 树与花丛
    scenery = Part()
    tree_spots = [(-18.5, 12.5), (-19.5, 1.0), (-18.0, -10.0), (-13.0, -18.0), (18.0, 11.0), (19.5, -1.0), (17.5, -11.0), (12.5, -18.0), (-6.0, 17.5), (8.5, 17.0), (-15.5, 17.0)]
    for i, (x, y) in enumerate(tree_spots):
        leaf_tree(scenery, x, y, height=5.8 + (i % 3) * 1.0, crown=2.4 + (i % 2) * 0.5, seed=i + 31,
                  colors=[("#4f9a4a", "#63b45a", "#3f8a44"), ("#3f8f5a", "#58ab6e", "#357f4f"), ("#5aa24a", "#74bf5e", "#4a9140")][i % 3])
    rng = random.Random(73)
    for k in range(26):
        a = rng.uniform(0, tau)
        r = rng.uniform(9.0, 22.0)
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x) < 14 and -12.2 < y < 6.5:
            continue
        col = rng.choice(["#ff8a9a", "#ffd166", "#fff3dc", "#b69cff", "#ffb04f"])
        scenery.sphere((x, y, 0.22), 0.2, col, scale=(1.0, 1.0, 0.8), seg=7, rings=4)
        scenery.cyl((x, y, 0.02), (x, y, 0.24), 0.03, 0.025, "#4f9a4a", seg=4)
    # 入口拱门
    for side in (-1, 1):
        scenery.cyl((side * 2.8, -21.0, 0.1), (side * 2.8, -21.0, 4.3), 0.28, 0.24, "#d9b17a", seg=9)
        scenery.sphere((side * 2.8, -21.0, 4.45), 0.36, "#ffd166", seg=9, rings=6, glow=True)
    scenery.torus((0, -21.0, 4.3), 2.8, 0.28, "#d9b17a", normal=(0, 1, 0), major=28, minor=7, arc=math.pi)
    scenery.box((0, -21.05, 5.35), (6.2, 0.5, 1.35), "#fff6e4", bevel=0.32, seg=2)
    scenery.sphere((-1.5, -21.34, 5.35), 0.38, "#c9483a", seg=9, rings=6)
    scenery.sphere((0, -21.34, 5.35), 0.34, "#ffd166", seg=9, rings=6, glow=True)
    scenery.sphere((1.5, -21.34, 5.35), 0.34, "#6fd3c7", seg=9, rings=6)
    scenery.to_object("ENV__farm_scenery")

    # 讲解点（Three 坐标 = (x, z, -y)）
    for name, (x, y, z) in {
        "alpaca": (-7.2, 1.9, 1.78),
        "sheep": (-6.8, -1.6, 1.46),
        "pony": (5.6, 1.8, 1.88),
        "rabbit": (-8.0, -9.7, 1.35),
        "duck": (8.5, -10.0, 1.45),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    import farm_animals
    # 羊驼
    for i, (x, y, yaw) in enumerate([(-9.4, 2.2, 0.5), (-5.4, 3.0, -0.6)]):
        ob = farm_animals.build("alpaca", i)
        ob.location = (x, y, 0.0)
        ob.rotation_euler = (0, 0, yaw)
    # 绵羊
    for i, (x, y, yaw) in enumerate([(-9.0, -1.6, 1.0), (-6.2, -0.9, -0.5), (-4.2, 1.8, 2.3)]):
        ob = farm_animals.build("sheep", i)
        ob.location = (x, y, 0.0)
        ob.rotation_euler = (0, 0, yaw)
    # 小马
    ob = farm_animals.build("pony", 0)
    ob.location = (5.0, 2.3, 0.0)
    ob.rotation_euler = (0, 0, 0.45)
    # 山羊
    for i, (x, y, yaw) in enumerate([(9.2, 2.6, -0.8), (8.8, -1.4, 0.9)]):
        ob = farm_animals.build("goat", i)
        ob.location = (x, y, 0.0)
        ob.rotation_euler = (0, 0, yaw)
    # 兔子
    for i, (x, y, yaw) in enumerate([(-8.4, -9.9, 0.3), (-7.1, -10.2, -0.6)]):
        p = Part()
        rabbit(p, ["#f6f1e6", "#d8b08c"][i])
        ob = p.to_object(f"ANIMAL__rabbit_{i}")
        ob.location = (x, y, 0.02)
        ob.rotation_euler = (0, 0, yaw)
    # 小鸭
    for i, (x, y, yaw) in enumerate([(7.9, -9.5, 0.4), (9.2, -10.4, -0.7), (7.2, -7.8, 0.2)]):
        p = Part()
        duck(p, ["#ffd85e", "#ffe89a", "#ffcf4a"][i])
        ob = p.to_object(f"ANIMAL__duck_{i}")
        ob.location = (x, y, 0.06)
        ob.rotation_euler = (0, 0, yaw)

    add_empty("CAM__petting_zoo__entry", (0, -19.6, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_whale_shark()
    export_glb(os.path.join(out_dir, "whale_shark.glb"), draco=True)

    reset_scene()
    build_bird_paradise()
    export_glb(os.path.join(out_dir, "bird_paradise.glb"), draco=True)

    reset_scene()
    build_petting_zoo()
    export_glb(os.path.join(out_dir, "petting_zoo.glb"), draco=True)