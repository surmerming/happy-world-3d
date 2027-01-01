"""欢乐天地：入口广场内部场景（gate.glb）。

糖果色双塔托起彩虹拱门，拱顶太阳徽章发光；广场两侧是售票亭、气球摊与打卡相框。
"""
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube, flat_path

tau = math.tau
CANDY = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff"]


def _tower(p, tx, ty, side):
    """迎宾塔：珊瑚色塔身 + 奶油色环带 + 青色锥顶 + 旗。"""
    p.box((tx, ty, 4.45), (4.2, 4.2, 8.8), "#ff8a7a", bevel=0.78, seg=3)
    for bz, col in ((1.7, "#fff3dc"), (4.8, "#fff3dc"), (7.9, "#ffd166")):
        p.box((tx, ty, bz), (4.6, 4.6, 0.66), col, bevel=0.55, seg=2)
    p.cyl((tx, ty, 8.9), (tx, ty, 11.7), 2.78, 0.26, "#6fd3c7", seg=16)
    p.torus((tx, ty, 9.0), 2.7, 0.26, "#fff3dc", normal=(0, 0, 1), major=26, minor=6)
    p.sphere((tx, ty, 12.08), 0.55, "#ffd166", seg=12, rings=8, glow=True)
    p.cyl((tx, ty, 12.45), (tx, ty, 14.6), 0.075, 0.05, "#fff4e4", seg=6)
    p.box((tx + 0.85, ty, 14.05), (1.7, 0.08, 0.98), "#ffd166" if side < 0 else "#6fd3c7", bevel=0.05, seg=1)
    # 南面圆窗
    p.sphere((tx, ty - 2.18, 6.45), 0.82, "#ffe7a8", scale=(1, 0.3, 1), seg=14, rings=8, glow=True)
    p.torus((tx, ty - 2.26, 6.45), 0.88, 0.14, "#fff3dc", normal=(0, 1, 0), major=20, minor=6)
    # 塔前花箱
    p.box((tx, ty - 2.82, 0.58), (3.5, 0.95, 0.8), "#fff3dc", bevel=0.2, seg=2)
    for k in range(3):
        p.sphere((tx - 1.05 + k * 1.05, ty - 2.88, 1.2), 0.46, "#7fd07c" if k != 1 else "#ff9ecb", seg=10, rings=7)


def _balloon_bunch(p):
    """气球束（本地原点在杆顶，向上飘起）。"""
    for ox, oy, oz, col in [
        (-0.55, 0.1, 1.2, "#ffd166"), (0.15, -0.1, 1.75, "#ff9ecb"),
        (0.65, 0.15, 1.05, "#8fb8ff"), (-0.1, 0.35, 2.35, "#6fd3c7"), (0.4, -0.35, 2.25, "#ff8a7a"),
    ]:
        p.cyl((0, 0, 0.1), (ox, oy, oz), 0.028, 0.028, "#fff4e4", seg=4)
        p.sphere((ox, oy, oz + 0.62), 0.54, col, scale=(1, 1, 1.16), seg=12, rings=8)


def build_gate():
    # 广场地面与彩虹迎宾大道
    ground = Part()
    ellipse_disc(ground, 0, 0, -0.32, 24.0, 22.0, 0.34, "#f6ecd6", top_color="#fbf1de", seg=64)
    ellipse_tube(ground, 0, 0, 0.04, 21.4, 19.4, 0.28, "#ffd166", seg=64, minor=6)
    ellipse_tube(ground, 0, 0, 0.03, 17.8, 15.8, 0.14, "#ff9ecb", seg=64, minor=5)
    flat_path(ground, [(0, -21.8), (0, -14.0), (0, -6.0), (0, 2.0), (0, 10.0), (0, 19.0)], 7.2, "#fff3dc", z=0.055, thickness=0.05)
    for k in range(10):
        y = -17.5 + k * 4.0
        col = CANDY[k % len(CANDY)]
        ground.box((0, y, 0.1), (0.62, 1.5, 0.05), col, bevel=0.04, seg=1)
        for side in (-1, 1):
            ground.sphere((side * 2.1, y, 0.14), 0.24, col, scale=(1, 1, 0.4), seg=8, rings=5, glow=True)
    ground.to_object("ENV__gate_plaza")

    # 双塔与彩虹拱门
    arch = Part()
    for side in (-1, 1):
        _tower(arch, side * 8.3, 3.0, side)
    arch.torus((0, 3.0, 8.0), 8.3, 0.72, "#ffd166", normal=(0, 1, 0), major=40, minor=9, arc=math.pi)
    arch.torus((0, 3.0, 8.0), 6.8, 0.42, "#ff9ecb", normal=(0, 1, 0), major=36, minor=8, arc=math.pi)
    arch.torus((0, 3.0, 8.0), 5.3, 0.26, "#6fd3c7", normal=(0, 1, 0), major=32, minor=7, arc=math.pi)
    # 欢迎牌
    arch.box((0, 2.45, 8.65), (7.4, 0.46, 1.55), "#fff6e4", bevel=0.26, seg=2)
    for i in range(5):
        arch.sphere((-2.55 + i * 1.28, 2.14, 8.65), 0.33, CANDY[i], seg=10, rings=7, glow=i % 2 == 0)
    import pavilion
    pavilion.gate(arch)
    arch.to_object("ENV__gate_arch")

    # 拱顶太阳徽章（单独节点，Three 端呼吸发光）
    sun = Part()
    sun.sphere((0, 0, 0), 0.86, "#ffb347", seg=16, rings=10, glow=True)
    sun.sphere((0, -0.3, 0), 0.57, "#ffe28a", seg=14, rings=9, glow=True)
    for i in range(10):
        a = tau * i / 10
        sun.box((1.18 * math.cos(a), -0.22, 1.18 * math.sin(a)), (0.34, 0.18, 0.44), "#ffcf5c",
                rot=(0, math.pi / 2 - a, 0), bevel=0.05, seg=1, glow=True)
    so = sun.to_object("ENV__sun_badge")
    so.location = (0, 2.0, 16.8)

    # 售票亭
    booth = Part()
    for side in (-1, 1):
        kx, ky = side * 7.8, -12.0
        booth.cyl((kx, ky, 0.16), (kx, ky, 2.8), 1.5, 1.45, "#fff3dc", seg=16)
        booth.torus((kx, ky, 2.85), 1.58, 0.48, "#ff8a7a", normal=(0, 0, 1), major=22, minor=8)
        booth.sphere((kx, ky, 3.4), 1.16, "#ffd166", seg=14, rings=9)
        booth.sphere((kx, ky, 4.55), 0.4, "#6fd3c7" if side < 0 else "#ff9ecb", seg=10, rings=7)
        booth.cyl((kx, ky, 4.55), (kx, ky, 5.4), 0.05, 0.04, "#fff4e4", seg=5)
        booth.box((kx, ky - 1.43, 1.8), (1.5, 0.22, 0.82), "#ffe7a8", bevel=0.1, seg=1, glow=True)
        booth.box((kx, ky - 1.5, 1.16), (1.8, 0.3, 0.16), "#ff8a7a", bevel=0.05, seg=1)
    pavilion.gate_booths(booth)
    booth.to_object("ENV__gate_booths")

    # 气球摊 + 三束气球节点
    cart = Part()
    cart.box((8.8, 8.2, 0.85), (2.2, 1.6, 1.25), "#8fb8ff", bevel=0.3, seg=2)
    cart.box((8.8, 8.2, 1.54), (2.4, 1.8, 0.16), "#fff6e4", bevel=0.08, seg=1)
    for wx in (-0.8, 0.8):
        cart.cyl((8.8 + wx, 8.2 - 0.84, 0.34), (8.8 + wx, 8.2 - 0.84, 0.34), 0.32, 0.32, "#3b3b4f", seg=12)
    cart.cyl((8.8, 8.2, 1.6), (8.8, 8.2, 3.5), 0.08, 0.06, "#fff4e4", seg=6)
    cart.torus((8.8, 8.2, 3.4), 1.25, 0.1, "#ffd166", normal=(0, 1, 0), major=20, minor=5, arc=math.pi)
    cart.to_object("ENV__gate_cart")
    for i, (bx, by, bz) in enumerate([(8.8, 8.2, 3.5), (-15.4, -6.4, 3.4), (15.4, -6.4, 3.4)]):
        p = Part()
        _balloon_bunch(p)
        ob = p.to_object(f"BALLOON__{i}")
        ob.location = (bx, by, bz)
        if i == 0:
            pole = Part()
            pole.cyl((bx, by, 1.6), (bx, by, bz), 0.06, 0.05, "#fff4e4", seg=6)
            pole.to_object("ENV__gate_balloon_pole")

    # 打卡相框、长椅与花坛
    deco = Part()
    fx, fy = 5.4, -4.2
    for side in (-1, 1):
        deco.box((fx + side * 1.2, fy, 1.2), (0.26, 0.26, 2.1), "#fff3dc", bevel=0.1, seg=1)
    deco.box((fx, fy, 2.34), (2.8, 0.32, 0.32), "#ffd166", bevel=0.12, seg=1)
    deco.box((fx, fy, 0.26), (2.8, 0.32, 0.32), "#ffd166", bevel=0.12, seg=1)
    deco.box((fx - 1.38, fy, 1.3), (0.32, 0.32, 1.95), "#ff9ecb", bevel=0.12, seg=1)
    deco.box((fx + 1.38, fy, 1.3), (0.32, 0.32, 1.95), "#6fd3c7", bevel=0.12, seg=1)
    deco.sphere((fx, fy, 2.78), 0.4, "#ffd166", seg=10, rings=7, glow=True)
    deco.to_object("ENV__gate_frame")
    deco = Part()
    for bx in (-13.6, 13.6):
        for by in (-2.6, 2.6):
            deco.box((bx, by, 0.7), (2.8, 0.95, 0.5), "#ffd166", bevel=0.2, seg=2)
            deco.box((bx, by + 0.4, 1.05), (2.8, 0.24, 0.8), "#ff8a7a", bevel=0.1, seg=1)
            for lx in (-1.05, 1.05):
                deco.cyl((bx + lx, by, 0.12), (bx + lx, by, 0.62), 0.09, 0.08, "#fff3dc", seg=6)
    rng = random.Random(31)
    for side in (-1, 1):
        for gy in (-16.0, -8.6, 9.6, 16.0):
            gx = side * (15.8 if abs(gy) > 10 else 14.2)
            deco.cyl((gx, gy, 0.15), (gx, gy, 0.62), 1.12, 0.98, "#fff3dc", seg=14)
            deco.sphere((gx, gy, 0.84), 0.98, "#7fd07c", scale=(1.05, 1.05, 0.55), seg=12, rings=7)
            for k in range(4):
                a = tau * k / 4 + rng.uniform(-0.3, 0.3)
                deco.sphere((gx + 0.6 * math.cos(a), gy + 0.6 * math.sin(a), 1.1), 0.27, CANDY[(k + side + 3) % len(CANDY)], seg=8, rings=6)
    deco.to_object("ENV__gate_deco")

    # 迎宾旗帜（Three 端飘动）
    for i, (x, y) in enumerate([(-5.9, 3.9), (5.9, 3.9), (-18.4, 5.4), (18.4, 5.4)]):
        p = Part()
        p.cyl((0, 0, 0), (0, 0, 3.8), 0.075, 0.055, "#fff4e4", seg=6)
        p.box((0.8, 0, 3.4), (1.5, 0.08, 0.9), CANDY[i % len(CANDY)], bevel=0.06, seg=1)
        ob = p.to_object(f"FLAG__{i}")
        ob.location = (x, y, 0.05)

    # 讲解点
    for name, (x, y, z) in {
        "rainbow": (-5.8, 1.6, 13.8),
        "sun": (0.0, 1.5, 17.1),
        "welcome": (0.0, 2.2, 8.65),
        "ticket": (-7.8, -13.4, 2.9),
        "balloon": (8.8, 7.4, 6.2),
        "photo": (5.4, -5.4, 2.9),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    add_empty("CAM__gate__entry", (0.0, -21.7, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_gate()
    export_glb(os.path.join(out_dir, "gate.glb"), draco=True)