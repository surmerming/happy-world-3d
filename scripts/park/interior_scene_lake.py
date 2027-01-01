"""欢乐天地：中心湖演艺内部场景（center_lake.glb）。

环形湖岸步道围抱演艺湖：湖心贝壳水舞台、彩虹拱与星饰、双色巡游花船、
发光花灯浮台与舞台吉祥物；音乐喷泉由 Three 端粒子系统驱动。
"""
import math

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube
from interior_actors_fun import mascot, parade_boat, float_lily, little_star

tau = math.tau


def build_center_lake():
    cx, cy = 0.0, 2.0
    # 湖岸广场与步道
    ground = Part()
    ellipse_disc(ground, cx, cy, -0.32, 46, 31, 0.7, "#f6ecd6", top_color="#fbf1de", seg=72)
    ellipse_tube(ground, cx, cy, 0.42, 43, 28, 0.14, "#ffd166", seg=72, minor=5)
    ellipse_tube(ground, cx, cy, 0.42, 40, 25, 0.1, "#ff9ecb", seg=72, minor=5)
    # 湖面岸沿
    ellipse_disc(ground, cx, cy, 0.36, 38.8, 23.8, 0.14, "#2f8fb8", top_color="#3598c2", seg=64)
    ellipse_tube(ground, cx, cy, 0.5, 38.5, 23.5, 0.34, "#fff6e4", seg=68, minor=8)
    ellipse_tube(ground, cx, cy, 0.56, 38.1, 23.1, 0.12, "#ff8a7a", seg=68, minor=5)
    # 步道放射砖纹
    for k in range(24):
        a = tau * k / 24
        px, py = 41.5 * math.cos(a), 2.0 + 26.5 * math.sin(a)
        ground.box((px, py, 0.4), (2.2, 0.3, 0.04), "#ffd9cc" if k % 2 == 0 else "#ffe7a8", rot=(0, 0, a + math.pi / 2))
    ground.to_object("ENV__lake_ground")

    # 湖水
    water = Part()
    ellipse_disc(water, cx, cy, 0.4, 38, 23, 0.1, "#4fc3e8", top_color="#54c8ee", seg=72)
    water.to_object("WATER__pool")

    # 湖心舞台与贝壳背景
    stage = Part()
    stage.cyl((cx, cy, 0.46), (cx, cy, 0.9), 10.5, 10.3, "#f6ecd4", seg=44)
    stage.torus((cx, cy, 0.92), 10.2, 0.3, "#ff8a7a", normal=(0, 0, 1), major=48, minor=7)
    stage.cyl((cx, cy, 0.9), (cx, cy, 1.56), 6.3, 6.05, "#ffe4b8", seg=40)
    stage.torus((cx, cy, 1.58), 6.05, 0.25, "#ffd166", normal=(0, 0, 1), major=40, minor=6)
    # 舞台边缘一圈小灯
    for k in range(16):
        a = tau * k / 16
        stage.sphere((cx + 9.1 * math.cos(a), cy + 9.1 * math.sin(a), 1.0), 0.22, "#ffe7a8", seg=8, rings=5, glow=True)
    # 扇形贝壳
    import pavilion
    pavilion.shell(stage)
    # 彩虹拱
    stage.torus((cx, cy + 1.2, 1.95), 8.8, 0.32, "#ffd166", normal=(0, 1, 0), major=36, minor=7, arc=math.pi)
    stage.torus((cx, cy + 1.2, 1.95), 7.8, 0.24, "#6fd3c7", normal=(0, 1, 0), major=32, minor=6, arc=math.pi)
    stage.cyl((cx, cy + 1.2, 10.7), (cx, cy + 1.2, 11.5), 0.12, 0.09, "#fff4e4", seg=6)
    # 音响塔
    for side in (-1, 1):
        sx, sy = cx + side * 8.4, cy
        stage.box((sx, sy, 2.8), (1.45, 1.45, 3.9), "#6c6fa8", bevel=0.28, seg=2)
        stage.sphere((sx, sy - 0.76, 3.55), 0.46, "#ffe7a8", scale=(1, 0.35, 1), seg=10, rings=7, glow=True)
        stage.sphere((sx, sy - 0.76, 2.2), 0.62, "#ffe7a8", scale=(1, 0.35, 1), seg=10, rings=7, glow=True)
        stage.cyl((sx, sy, 4.7), (sx, sy, 5.9), 0.1, 0.08, "#fff4e4", seg=6)
        stage.sphere((sx, sy, 6.2), 0.42, "#ffd166", seg=10, rings=7, glow=True)
    stage.to_object("ENV__lake_stage")

    # 舞台顶星饰（单独节点：Three 端呼吸发光）
    star = Part()
    star.sphere((0, 0, 0), 0.98, "#ffe28a", seg=16, rings=10, glow=True)
    star.sphere((0, -0.3, 0), 0.62, "#fff6d8", seg=12, rings=8, glow=True)
    star.to_object("ENV__lake_star").location = (cx, cy + 1.2, 11.72)

    # 湖岸彩灯柱（发光灯球单独节点，Three 端闪烁）
    poles = Part()
    orb_pos = []
    for k in range(12):
        a = tau * k / 12 + math.pi / 12
        if abs(((a + math.pi / 2 + math.pi) % tau) - math.pi) < 0.2:
            continue
        px, py = 42 * math.cos(a), 2.0 + 27 * math.sin(a)
        poles.cyl((px, py, 0.4), (px, py, 4.6), 0.15, 0.11, "#fff3dc", seg=7)
        poles.sphere((px, py, 4.72), 0.32, "#ff8a7a", scale=(1, 1, 0.6), seg=9, rings=6)
        poles.torus((px, py, 4.0), 0.34, 0.07, "#ffd166", normal=(0, 0, 1), major=16, minor=5)
        orb_pos.append((px, py, 5.12))
    poles.to_object("ENV__lake_poles")
    for i, (ox, oy, oz) in enumerate(orb_pos):
        p = Part()
        p.sphere((0, 0, 0), 0.36, "#ffe7a8", seg=12, rings=8, glow=True)
        p.torus((0, 0, 0), 0.46, 0.07, ["#ff8a7a", "#6fd3c7", "#ffd166", "#ff9ecb"][i % 4], normal=(0, 1, 0), major=18, minor=5)
        p.to_object(f"LIGHT__{i}").location = (ox, oy, oz)

    # 花灯浮台（单独节点，Three 端旋转漂浮）
    for i, (fx, fy, col) in enumerate([
        (20, 10, "#ff9ecb"), (-20, 10, "#8fb8ff"), (20, -6, "#ffd166"), (-20, -6, "#b69cff"),
    ]):
        p = Part()
        float_lily(p, col)
        p.to_object(f"FLOAT__{i}").location = (fx, fy, 0.45)

    # 喷泉喷头标记（与 Three 端粒子喷泉位置对应）
    jets = Part()
    for rx, rz, count in [(15.96, 12.6, 16), (28.5, 17.25, 28)]:
        for k in range(count):
            a = tau * (k + 0.5) / count
            jx, jy = cx + rx * math.cos(a), cy + rz * math.sin(a)
            jets.disc((jx, jy, 0.44), 0.3, 0.07, "#eefcff", seg=12, glow=True)
            jets.sphere((jx, jy, 0.56), 0.14, "#c9f2ff", seg=8, rings=5, glow=True)
    jets.to_object("ENV__lake_jets")

    # 湖畔花坛与长椅
    deco = Part()
    for k in range(9):
        a = math.radians(160 + k * 27.5)
        px, py = 44 * math.cos(a), 2.0 + 29 * math.sin(a)
        if abs(px) < 5.2 and py < 0:
            continue
        deco.cyl((px, py, 0.4), (px, py, 0.86), 1.1, 0.96, "#fff3dc", seg=14)
        deco.sphere((px, py, 1.08), 0.98, "#7fd07c", scale=(1.05, 1.05, 0.56), seg=12, rings=7)
        for j in range(4):
            b = tau * j / 4 + 0.4
            deco.sphere((px + 0.56 * math.cos(b), py + 0.56 * math.sin(b), 1.34), 0.26, ["#ff8a7a", "#ffd166", "#ff9ecb", "#8fb8ff"][(j + k) % 4], seg=8, rings=6)
    for bx in (-7.2, 7.2):
        by = -24.2
        deco.box((bx, by, 1.0), (3.0, 1.0, 0.5), "#ffd166", bevel=0.2, seg=2)
        deco.box((bx, by - 0.42, 1.38), (3.0, 0.24, 0.8), "#ff8a7a", bevel=0.1, seg=1)
        for lx in (-1.1, 1.1):
            deco.cyl((bx + lx, by, 0.42), (bx + lx, by, 0.92), 0.09, 0.08, "#fff3dc", seg=6)
    deco.to_object("ENV__lake_deco")

    # 巡游花船（Three 端绕湖心航行）
    for i, (bx, by, hull, accent, head) in enumerate([
        (33.5, 2.0, "#ff8a7a", "#ffd166", "swan"),
        (-33.5, 2.0, "#6fd3c7", "#ff9ecb", "flamingo"),
    ]):
        p = Part()
        parade_boat(p, hull, accent, head)
        ob = p.to_object(f"ACTOR__boat_{i}")
        ob.location = (bx, by, 0.3)

    # 舞台吉祥物
    for i, (mx, my, kind) in enumerate([(-1.75, 2.1, "bear"), (0.0, 2.55, "rabbit"), (1.75, 2.1, "duck")]):
        p = Part()
        mascot(p, kind)
        ob = p.to_object(f"ACTOR__mascot_{i}")
        ob.location = (mx, my, 1.58)
        ob.rotation_euler = (0, 0, math.pi)

    # 镜头
    add_empty("CAM__center_lake__seat", (0.0, -25.5, 4.2))
    add_empty("CAM__center_lake__overview", (6, -42, 23))


def build_all(out_dir):
    import os

    reset_scene()
    build_center_lake()
    export_glb(os.path.join(out_dir, "center_lake.glb"), draco=True)