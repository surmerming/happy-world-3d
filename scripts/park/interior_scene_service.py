"""欢乐天地：亲子服务中心内部场景（family_service.glb）。

粉色屋顶小屋前的服务大厅：爱心服务台、童车租借架、母婴室、急救与广播墙，
屋顶的红心十字标识远远就能看到。
"""
import math

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import flat_path, person
from interior_actors_fun import stroller, little_star

tau = math.tau
CANDY = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb"]


def _bench(p, x, y, yaw=0.0):
    c, s = math.cos(yaw), math.sin(yaw)

    def P(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, lz)

    p.box(P(0, 0, 0.68), (2.7, 0.92, 0.42), "#ffd166", rot=(0, 0, yaw), bevel=0.18, seg=2)
    p.box(P(0, 0.38, 1.02), (2.7, 0.22, 0.78), "#ff8a7a", rot=(0, 0, yaw), bevel=0.1, seg=1)
    for lx in (-1.0, 1.0):
        p.cyl(P(lx, 0, 0.1), P(lx, 0, 0.56), 0.09, 0.08, "#fff3dc", seg=6)


def _planter(p, x, y, rng):
    p.cyl((x, y, 0.18), (x, y, 0.7), 1.0, 0.88, "#fff3dc", seg=16)
    p.sphere((x, y, 0.9), 0.86, "#7fd07c", scale=(1.05, 1.05, 0.56), seg=12, rings=7)
    for k in range(4):
        a = tau * k / 4 + rng.uniform(-0.3, 0.3)
        p.sphere((x + 0.5 * math.cos(a), y + 0.5 * math.sin(a), 1.16), 0.26, CANDY[(k + 2) % len(CANDY)], seg=8, rings=6)


def build_family_service():
    # 广场地面与迎宾小径
    ground = Part()
    ground.box((0, 0, 0.06), (31.0, 27.0, 0.22), "#f6ecd6", bevel=0.14, seg=2)
    ground.box((0, -7.0, 0.18), (21.0, 13.0, 0.06), "#fbf1de", bevel=0.04, seg=1)
    flat_path(ground, [(0, -13.6), (0, -10.5), (0, -7.0), (0, -3.0), (0, 0.4)], 4.0, "#ffd9e6", z=0.25, thickness=0.06)
    for y in (-11.5, -8.0, -4.5):
        ground.sphere((0, y, 0.31), 0.24, "#ff8fb5", scale=(1.6, 1.6, 0.14), seg=10, rings=5, glow=True)
    ground.to_object("ENV__service_ground")

    # 屋顶凉亭与服务台
    hall = Part()
    hall.box((0, 6.0, 0.2), (25.0, 13.2, 0.3), "#fff3dc", bevel=0.3, seg=2)
    hall.box((0, 6.0, 0.42), (22.0, 10.6, 0.2), "#ffd9e6", bevel=0.16, seg=2)
    # 立柱
    for sx in (-10.8, 10.8):
        for sy in (1.2, 6.0, 11.0):
            hall.cyl((sx, sy, 0.36), (sx, sy, 5.0), 0.3, 0.26, "#fff3dc", seg=10)
            hall.torus((sx, sy, 0.5), 0.42, 0.1, "#ff8a7a", normal=(0, 0, 1), major=16, minor=5)
    # 后墙与货架
    hall.box((0, 11.7, 2.5), (22.6, 0.5, 4.4), "#fff3dc", bevel=0.2, seg=2)
    hall.box((0, 11.42, 0.9), (22.6, 0.16, 1.35), "#ffd9e6", bevel=0.06, seg=1)
    for sz in (1.9, 2.9):
        hall.box((-4.8, 11.36, sz), (7.4, 0.36, 0.16), "#ffd166", bevel=0.06, seg=1)
    for k in range(8):
        bx = -8.0 + k * 0.86
        col = CANDY[k % len(CANDY)]
        hall.cyl((bx, 11.3, 1.98 if k % 2 == 0 else 2.98), (bx, 11.3, 2.36 if k % 2 == 0 else 3.36), 0.16, 0.14, col, seg=8)
        hall.sphere((bx, 11.3, 2.42 if k % 2 == 0 else 3.42), 0.14, "#fff3dc", seg=8, rings=5)
    # 屋顶与蝴蝶结
    hall.box((0, 5.9, 5.2), (26.4, 14.4, 0.32), "#fff6e4", bevel=0.18, seg=2)
    hall.box((0, 5.9, 5.52), (26.0, 14.0, 0.62), "#ff8a7a", bevel=0.4, seg=3)
    hall.sphere((0, 5.9, 6.45), 1.0, "#ffd166", scale=(4.6, 2.1, 1.55), seg=18, rings=10)
    hall.sphere((0, 5.9, 6.95), 1.0, "#ffe7a8", scale=(1.0, 1.0, 0.9), seg=12, rings=8, glow=True)
    # 前檐波浪花边
    for k in range(13):
        x = -12.0 + k * 2.0
        hall.sphere((x, -1.42, 4.86), 0.86, "#fff3dc" if k % 2 == 0 else "#ffd166", scale=(1.12, 0.34, 0.68), seg=12, rings=7)
    # 服务台
    hall.box((0, 6.7, 0.95), (6.4, 1.45, 1.86), "#ff8a7a", bevel=0.36, seg=3)
    hall.box((0, 6.7, 1.96), (7.0, 1.75, 0.22), "#fff6e4", bevel=0.1, seg=2)
    hall.box((0, 5.96, 1.06), (3.4, 0.18, 0.78), "#ffe7a8", bevel=0.14, seg=1, glow=True)
    hall.box((0, 5.94, 0.5), (5.6, 0.2, 0.26), "#fff6e4", bevel=0.1, seg=1)
    # 台铃与广播麦克风
    hall.sphere((-2.0, 6.6, 2.24), 0.24, "#ffd166", seg=10, rings=7, glow=True)
    hall.cyl((1.9, 6.7, 2.08), (1.9, 6.7, 2.62), 0.06, 0.05, "#3b3b4f", seg=6)
    hall.sphere((1.9, 6.7, 2.76), 0.2, "#3b3b4f", scale=(0.9, 0.9, 1.25), seg=10, rings=7)
    hall.torus((1.9, 6.7, 2.62), 0.26, 0.05, "#ffd166", normal=(1, 0, 0), major=16, minor=5, arc=math.pi, start=-math.pi / 2)
    # 急救箱
    hall.box((4.6, 11.18, 2.05), (1.65, 0.4, 1.65), "#ffffff", bevel=0.14, seg=2)
    hall.box((4.6, 10.94, 2.05), (0.42, 0.2, 1.12), "#ff2d55", bevel=0.06, seg=1)
    hall.box((4.6, 10.94, 2.05), (1.12, 0.2, 0.42), "#ff2d55", bevel=0.06, seg=1)
    # 广播喇叭
    hall.box((-1.0, 11.16, 3.72), (1.25, 0.42, 0.84), "#6fd3c7", bevel=0.2, seg=2)
    for k in range(2):
        hall.sphere((-1.32 + k * 0.64, 10.94, 3.72), 0.25, "#fff3dc", scale=(1, 0.3, 1), seg=10, rings=6, glow=True)
    # 母婴室小屋
    hall.box((8.7, 6.3, 1.9), (3.6, 3.0, 3.3), "#fff6e4", bevel=0.3, seg=2)
    hall.box((8.7, 6.3, 3.72), (4.5, 3.9, 0.52), "#ff9ecb", bevel=0.26, seg=2)
    hall.box((8.7, 4.78, 1.55), (1.65, 0.16, 2.5), "#bfe6f5", bevel=0.1, seg=2)
    hall.sphere((8.7, 4.7, 2.15), 0.78, "#ff9ecb", scale=(1.0, 0.24, 1.18), seg=12, rings=7)
    hall.sphere((8.7, 4.76, 3.96), 0.68, "#ffffff", scale=(1, 0.3, 1), seg=12, rings=8, glow=True)
    hall.sphere((8.7, 4.66, 3.96), 0.3, "#ff9ecb", scale=(1, 0.35, 1.0), seg=10, rings=6, glow=True)
    hall.torus((10.4, 4.82, 2.0), 0.16, 0.05, "#ffd166", normal=(0, 1, 0), major=14, minor=5)
    # 童车租借架
    hall.box((-8.6, 5.3, 0.36), (4.6, 3.0, 0.24), "#e8c382", bevel=0.1, seg=2)
    for sx in (-10.7, -6.5):
        for sy in (3.95, 6.65):
            hall.cyl((sx, sy, 0.4), (sx, sy, 1.75), 0.1, 0.08, "#b98d63", seg=6)
            hall.sphere((sx, sy, 1.82), 0.14, "#ffd166", seg=8, rings=6, glow=True)
    for sy in (3.95, 6.65):
        hall.cyl((-10.7, sy, 1.62), (-6.5, sy, 1.62), 0.07, 0.07, "#d2a878", seg=5)
    hall.box((-8.6, 7.0, 2.35), (3.8, 0.26, 1.0), "#fff6e4", bevel=0.2, seg=2)
    hall.sphere((-8.6, 6.84, 2.35), 0.4, "#6fd3c7", seg=10, rings=7, glow=True)
    import pavilion
    pavilion.foyer(hall)
    hall.to_object("ENV__service_hall")

    # 红心十字标识（单独节点：Three 端呼吸发光）
    sign = Part()
    sign.sphere((0, 0, 0), 1.65, "#ffffff", scale=(1, 0.36, 1), seg=18, rings=10)
    sign.torus((0, 0.02, 0), 1.68, 0.16, "#ff8a7a", normal=(0, 1, 0), major=26, minor=6)
    sign.box((0, -0.64, 0), (0.62, 0.24, 2.0), "#ff2d55", bevel=0.08, seg=1)
    sign.box((0, -0.64, 0), (2.0, 0.24, 0.62), "#ff2d55", bevel=0.08, seg=1)
    so = sign.to_object("ENV__heart_sign")
    so.location = (0, 4.2, 8.55)

    # 长椅、花坛与气球
    deco = Part()
    for x in (-10.4, 10.4):
        _bench(deco, x, -5.2)
    deco.box((0, 4.55, 2.1), (1.5, 0.2, 0.62), "#fff3dc", bevel=0.2, seg=2)
    import random

    rng = random.Random(52)
    for x, y in [(-13.2, 0.2), (13.2, 0.2), (-5.0, -10.6), (5.0, -10.6), (-13.4, -7.2), (13.4, -7.2)]:
        _planter(deco, x, y, rng)
    for k in range(5):
        a = tau * k / 5
        little_star(deco, -3.6 + 0.5 * math.cos(a), -11.4, 2.4 + 0.5 * math.sin(a), 0.2, "#ffd166")
    deco.to_object("ENV__service_deco")

    for i, (bx, by) in enumerate([(-4.2, -11.2), (4.2, -11.2)]):
        p = Part()
        p.cyl((0, 0, 0), (0, 0, 0.09), 0.02, 0.02, "#fff4e4", seg=4)
        for k, (ox, oz, col) in enumerate([(-0.3, 2.5, "#ff9ecb"), (0.15, 2.95, "#ffd166"), (0.4, 2.4, "#8fb8ff")]):
            p.cyl((0, 0, 1.4), (ox, 0, oz), 0.025, 0.025, "#fff4e4", seg=4)
            p.sphere((ox, 0, oz + 0.42), 0.4, col, scale=(1, 1, 1.16), seg=12, rings=8)
        ob = p.to_object(f"BALLOON__{i}")
        ob.location = (bx, by, 0.25)

    # 服务台后的工作人员
    for i, (x, y, yaw, shirt) in enumerate([(-1.4, 8.15, math.pi, "#ff8a7a"), (1.3, 8.2, math.pi, "#6fd3c7")]):
        p = Part()
        person(p, 0, 0, 0, 0, h=1.02, shirt=shirt, pants="#fff3dc", skin="#f6c9a0", hair="#4a3228")
        ob = p.to_object(f"STAFF__{i}")
        ob.location = (x, y, 0.56)
        ob.rotation_euler = (0, 0, yaw)

    # 三辆待借童车
    for i, (x, y, yaw, col) in enumerate([(-10.0, 5.2, 0.12, "#ff8a7a"), (-8.6, 4.95, -0.06, "#6fd3c7"), (-7.2, 5.2, -0.16, "#ffd166")]):
        p = Part()
        stroller(p, col)
        ob = p.to_object(f"STROLLER__{i}")
        ob.location = (x, y, 0.48)
        ob.rotation_euler = (0, 0, yaw)

    # 讲解点
    for name, (x, y, z) in {
        "reception": (0.0, 5.9, 2.85),
        "stroller": (-8.6, 4.3, 2.5),
        "nursing": (8.7, 4.2, 4.0),
        "firstaid": (4.6, 10.7, 3.0),
        "heart": (0.0, 3.4, 8.55),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    add_empty("CAM__family_service__entry", (0.0, -13.3, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_family_service()
    export_glb(os.path.join(out_dir, "family_service.glb"), draco=True)