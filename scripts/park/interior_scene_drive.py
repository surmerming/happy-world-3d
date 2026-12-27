"""欢乐天地：儿童迷你驾校内部场景（kids_driving_school.glb）。

迷你柏油环道（TRACK__drive 携带控制点）、四辆电动小车 CAR__drive_*、
红绿灯、金色拱门与管理小屋；Three 端让小车沿曲线巡游并支持第一视角驾驶。
"""
import json
import math
import random

from mathutils import Vector

from park_lib import Part, add_empty, catmull_rom, to_three
from interior_build_lib import ellipse_disc, leaf_tree

tau = math.tau
CARS = ["#e8452f", "#ffd166", "#2fbfb0", "#5b8fd6"]

# 闭合迷你环道控制点（Blender XY，z 为路面高度）
DRIVE_PTS = [
    (0, -13.0, 0.12), (7.5, -13.0, 0.12), (12.4, -10.0, 0.12), (13.6, -4.0, 0.12),
    (12.2, 2.0, 0.12), (13.2, 7.6, 0.12), (9.4, 12.0, 0.12), (3.0, 13.2, 0.12),
    (-4.6, 12.4, 0.12), (-10.6, 11.4, 0.12), (-13.6, 6.2, 0.12), (-12.6, 0.2, 0.12),
    (-13.2, -6.6, 0.12), (-10.2, -11.6, 0.12), (-4.6, -13.2, 0.12),
]


def _car_body(p, color, index):
    """敞篷迷你小车（原点在轮底，面朝 +Y）。"""
    p.box((0, 0, 0.44), (1.02, 1.86, 0.4), color, bevel=0.22, seg=2)
    p.box((0, 0.1, 0.66), (0.92, 1.15, 0.12), color, bevel=0.1, seg=2)
    p.box((0, 0.62, 0.535), (0.72, 0.5, 0.06), "#fff6e4", bevel=0.04, seg=1)
    # 挡风框（低矮细框，不挡第一视角视线）
    for side in (-1, 1):
        p.cyl((side * 0.44, 0.58, 0.68), (side * 0.4, 0.42, 0.98), 0.028, 0.028, "#fff3dc", seg=5)
    p.cyl((-0.4, 0.42, 0.98), (0.4, 0.42, 0.98), 0.028, 0.028, "#fff3dc", seg=5)
    # 座椅靠背
    p.box((0, -0.5, 0.82), (0.7, 0.14, 0.48), "#fff3dc", bevel=0.07, seg=1)
    p.sphere((0, -0.5, 1.08), 0.2, "#fff3dc", scale=(1.5, 0.6, 0.7), seg=9, rings=5)
    # 方向盘
    p.torus((0, 0.18, 0.84), 0.18, 0.045, "#2b3440", normal=(0, 1, 0.45), major=16, minor=5)
    # 四只轮子
    for side in (-1, 1):
        for wy in (-0.58, 0.58):
            p.cyl((side * 0.48, wy, 0.24), (side * 0.62, wy, 0.24), 0.24, 0.24, "#2b2b3a", seg=12)
            p.cyl((side * 0.62, wy, 0.24), (side * 0.65, wy, 0.24), 0.12, 0.12, "#ffd166", seg=8)
    # 车灯
    for side in (-1, 1):
        p.sphere((side * 0.3, 0.93, 0.48), 0.09, "#ffe7a8", seg=7, rings=5, glow=True)
        p.sphere((side * 0.32, -0.94, 0.48), 0.07, "#ff6b6b", seg=7, rings=5, glow=True)
    # 小旗子
    p.cyl((0, -0.86, 0.64), (0, -0.86, 1.46), 0.025, 0.02, "#fff3dc", seg=5)
    p.box((0.16, -0.86, 1.34), (0.3, 0.04, 0.2), "#fff3dc" if index % 2 == 0 else "#ffd166", bevel=0.015, seg=1)


def build_kids_driving_school():
    samples = catmull_rom([Vector(p) for p in DRIVE_PTS], samples=6, closed=True)
    n = len(samples)

    # 草地、入口广场与迷你柏油环道
    ground = Part()
    ellipse_disc(ground, 0, 0, -0.34, 25.0, 25.0, 0.34, "#cfe6c4", top_color="#e0f1d2", seg=64)
    ellipse_disc(ground, 0, -18.0, 0.02, 5.2, 3.0, 0.15, "#e6dcc6", top_color="#f0e8d6", seg=40)
    ground.ribbon([(0, -23.4), (0, -21.5), (0, -19.6)], 4.2, "#e6dcc6", offset=0.08, crown=0.04)
    road_xy = [(s.x, s.y) for s in samples] + [(samples[0].x, samples[0].y)]
    ground.ribbon(road_xy, 3.9, "#5e6773", offset=0.12, crown=0.02)
    ground.to_object("ENV__drive_ground")

    # 车道中线、红白路沿与起终点格子旗
    marks = Part()
    for i in range(0, n, 5):
        a, b = samples[i], samples[(i + 1) % n]
        t = b - a
        marks.box((a.x, a.y, 0.155), (0.85, 0.14, 0.025), "#fff8e8", rot=(0, 0, math.atan2(t.y, t.x)))
    for i in range(0, n, 2):
        a, b = samples[i], samples[(i + 1) % n]
        t = b - a
        ln = math.hypot(t.x, t.y) or 1.0
        nx, ny = -t.y / ln, t.x / ln
        yaw = math.atan2(t.y, t.x)
        col = "#ff8a7a" if (i // 2) % 2 == 0 else "#fff3dc"
        for side in (-1, 1):
            marks.box((a.x + nx * 2.02 * side, a.y + ny * 2.02 * side, 0.17), (0.56, 0.26, 0.1), col, rot=(0, 0, yaw), bevel=0.03, seg=1)
    p0 = samples[0]
    t0 = samples[1] - samples[0]
    ln0 = math.hypot(t0.x, t0.y) or 1.0
    nx, ny = -t0.y / ln0, t0.x / ln0
    yaw0 = math.atan2(t0.y, t0.x)
    for j in range(6):
        off = -1.6 + j * 0.64
        for r in range(2):
            col = "#fff8e8" if (j + r) % 2 == 0 else "#2b3440"
            ax = p0.x + nx * off + t0.x / ln0 * (r * 0.55 - 0.27)
            ay = p0.y + ny * off + t0.y / ln0 * (r * 0.55 - 0.27)
            marks.box((ax, ay, 0.16), (0.56, 0.62, 0.03), col, rot=(0, 0, yaw0))
    marks.to_object("ENV__drive_marks")

    # 金色起点拱门（横跨在起点上）
    arch = Part()
    for side, yy in ((-1, -15.3), (1, -10.7)):
        arch.cyl((0, yy, 0.12), (0, yy, 4.5), 0.24, 0.2, "#ffd166", seg=9)
        arch.sphere((0, yy, 4.66), 0.32, "#ffe7a8", seg=9, rings=6, glow=True)
    arch.box((0, -13.0, 4.6), (0.4, 5.3, 0.42), "#ffd166", bevel=0.12, seg=2)
    arch.box((0, -13.0, 5.2), (0.34, 4.2, 0.9), "#fff6e4", bevel=0.14, seg=2)
    for k, yy in enumerate((-14.3, -13.5, -12.7, -11.9, -11.1)):
        arch.sphere((0, yy, 5.2), 0.14 + (k % 2) * 0.03, ["#ff8a7a", "#6fd3c7", "#ffd166"][k % 3], seg=7, rings=5, glow=True)
    arch.to_object("ENV__drive_arch")

    # 管理小屋
    hut = Part()
    hx, hy = 11.2, -18.4
    hut.box((hx, hy, 1.5), (3.2, 2.8, 3.0), "#fff6e4", bevel=0.22, seg=2)
    hut.box((hx, hy, 3.25), (3.8, 3.4, 0.55), "#ff8a7a", bevel=0.22, seg=2)
    hut.box((hx, hy + 1.42, 1.9), (1.5, 0.12, 0.9), "#ffe7a8", bevel=0.08, seg=1, glow=True)
    hut.box((hx, hy + 1.48, 1.1), (0.9, 0.1, 1.9), "#2fbfb0", bevel=0.08, seg=1)
    hut.cyl((hx - 1.2, hy, 3.6), (hx - 1.2, hy, 5.3), 0.045, 0.035, "#fff3dc", seg=6)
    hut.box((hx - 0.85, hy, 5.05), (0.72, 0.05, 0.46), "#ffd166", bevel=0.03, seg=1)
    hut.sphere((hx, hy, 3.72), 0.32, "#ffd166", seg=9, rings=6, glow=True)
    hut.to_object("ENV__drive_hut")

    # 红绿灯与路锥
    props = Part()
    for px, py in [(-2.5, -15.9), (-15.4, 5.4)]:
        props.cyl((px, py, 0.1), (px, py, 3.7), 0.11, 0.09, "#fff3dc", seg=7)
        props.box((px, py, 3.3), (0.42, 0.34, 1.0), "#2b3440", bevel=0.1, seg=1)
        props.sphere((px, py - 0.2, 3.62), 0.12, "#ff6b6b", seg=8, rings=5, glow=True)
        props.sphere((px, py - 0.2, 3.3), 0.12, "#ffd166", seg=8, rings=5)
        props.sphere((px, py - 0.2, 2.98), 0.12, "#4fd67a", seg=8, rings=5, glow=True)
    for cx, cy in [(8.6, -13.8), (14.6, -2.0), (9.8, 13.4), (-8.0, 12.8), (-14.4, 2.0), (-8.4, -13.4)]:
        props.cyl((cx, cy, 0.1), (cx, cy, 0.62), 0.16, 0.03, "#ff9f43", seg=8)
        props.cyl((cx, cy, 0.36), (cx, cy, 0.46), 0.115, 0.09, "#fff6e4", seg=8)
    props.to_object("ENV__drive_props")

    # 四辆电动小车与驾驶位机位
    for i, col in enumerate(CARS):
        p = Part()
        _car_body(p, col, i)
        ob = p.to_object(f"CAR__drive_{i}")
        ob.location = (DRIVE_PTS[0][0], DRIVE_PTS[0][1] - i * 4.2, DRIVE_PTS[0][2])
        if i == 0:
            seat = add_empty("SEAT__drive", (0, 0, 0))
            seat.parent = ob
            seat.location = (0, -0.25, 1.22)

    add_empty("TRACK__drive", (0, 0, 0), {"path": json.dumps([to_three(Vector(p)) for p in DRIVE_PTS])})

    # 入口拱门
    gate = Part()
    for side in (-1, 1):
        gate.cyl((side * 3.0, -22.6, 0.1), (side * 3.0, -22.6, 4.3), 0.28, 0.24, "#6fd3c7", seg=9)
        gate.sphere((side * 3.0, -22.6, 4.45), 0.36, "#ffd166", seg=9, rings=6, glow=True)
    gate.torus((0, -22.6, 4.3), 3.0, 0.28, "#6fd3c7", normal=(0, 1, 0), major=28, minor=7, arc=math.pi)
    gate.box((0, -22.66, 5.38), (6.8, 0.5, 1.4), "#fff6e4", bevel=0.32, seg=2)
    gate.sphere((-2.0, -22.94, 5.38), 0.4, "#ff8a7a", seg=9, rings=6)
    gate.sphere((0, -22.94, 5.38), 0.36, "#ffd166", seg=9, rings=6, glow=True)
    gate.sphere((2.0, -22.94, 5.38), 0.36, "#6fd3c7", seg=9, rings=6)
    gate.to_object("ENV__drive_gate")

    # 四周树木与花丛（避开环道与入口）
    scenery = Part()
    rng = random.Random(52)
    placed = []
    tries = 0
    while len(placed) < 20 and tries < 400:
        tries += 1
        a = rng.uniform(0, tau)
        r = rng.uniform(17.2, 23.6)
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x) < 6.2 and y < -15.5:
            continue
        if math.hypot(x - hx, y - hy) < 4.4:
            continue
        if any(math.hypot(x - px, y - py) < 3.6 for px, py in placed):
            continue
        placed.append((x, y))
        leaf_tree(scenery, x, y, rng.uniform(4.6, 6.6), rng.uniform(2.0, 2.8), seed=len(placed) + 4,
                  colors=rng.choice([("#4f9a4a", "#63b45a", "#3f8a44"), ("#3f8f5a", "#58ab6e", "#357f4f")]))
    for k in range(28):
        a = rng.uniform(0, tau)
        r = rng.uniform(16.4, 23.8)
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x) < 5.4 and y < -15.5:
            continue
        col = rng.choice(["#ff8a9a", "#ffd166", "#fff3dc", "#b69cff", "#ffb04f"])
        scenery.sphere((x, y, 0.18), 0.2, col, scale=(1.0, 1.0, 0.8), seg=7, rings=4)
        scenery.cyl((x, y, 0.02), (x, y, 0.2), 0.03, 0.025, "#4f9a4a", seg=4)
    scenery.to_object("ENV__drive_scenery")

    add_empty("CAM__kids_driving_school__entry", (0, -20.8, 3.0))
    add_empty("CAM__kids_driving_school__overview", (17.8, -28.0, 15.8))


def build_all(out_dir):
    import os

    reset_scene()
    build_kids_driving_school()
    export_glb(os.path.join(out_dir, "kids_driving_school.glb"), draco=True)