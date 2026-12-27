"""欢乐天地：儿童欢乐天地内部场景（cheer_playland.glb）。

四色软垫上的无动力乐园：条纹尖顶攀爬塔、彩虹滑梯、会蹦跳的彩球池、
小秋千与粉色星星拱门。
"""
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_actors_fun import little_star

tau = math.tau
CANDY = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff"]


def _slide(p, start, end, width=1.7):
    sx, sy, sz = start
    ex, ey, ez = end
    cx, cy, cz = (sx + ex) * 0.5 + 0.8, (sy + ey) * 0.5 + 1.4, (sz + ez) * 0.5 + 0.9

    def pt(t):
        return (
            (1 - t) ** 2 * sx + 2 * (1 - t) * t * cx + t * t * ex,
            (1 - t) ** 2 * sy + 2 * (1 - t) * t * cy + t * t * ey,
            (1 - t) ** 2 * sz + 2 * (1 - t) * t * cz + t * t * ez,
        )

    for k in range(8):
        a, b = pt(k / 8), pt((k + 1) / 8)
        mx, my, mz = (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5
        dx, dy, dz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
        hl = math.hypot(dx, dy)
        length = math.hypot(hl, dz) * 1.08
        yaw = math.atan2(-dx, dy)
        pitch = math.atan2(dz, hl)
        p.box((mx, my, mz), (width, length, 0.22), "#ffd166" if k % 2 == 0 else "#ffb347", rot=(pitch, 0, yaw), bevel=0.08, seg=1)
        for side in (-1, 1):
            ox, oy = math.cos(yaw) * side * width * 0.5, math.sin(yaw) * side * width * 0.5
            p.box((mx + ox, my + oy, mz + 0.26), (0.15, length, 0.4), "#fff3dc", rot=(pitch, 0, yaw), bevel=0.05, seg=1)
    for px, py, h in [(sx + 0.8, sy - 1.2, 3.5), (cx + 0.4, cy - 1.2, 2.4)]:
        p.cyl((px, py, 0.25), (px, py, h), 0.17, 0.13, "#ff8a7a", seg=7)


def build_cheer_playland():
    # 四色软垫场地
    ground = Part()
    ground.box((0, 0, 0.04), (30.0, 27.0, 0.18), "#fff8ec", bevel=0.16, seg=2)
    for ox, oy, col in [(-7.4, -6.0, "#ffd9e6"), (7.4, -6.0, "#d6f0ff"), (-7.4, 6.0, "#d9f7e4"), (7.4, 6.0, "#fff0c2")]:
        ground.box((ox, oy, 0.18), (14.2, 11.4, 0.14), col, bevel=0.12, seg=2)
    ground.to_object("ENV__playland_ground")

    # 攀爬塔
    tower = Part()
    tx, ty = -6.0, 3.0
    for k, (ox, oy) in enumerate([(-2.4, -2.4), (2.4, -2.4), (-2.4, 2.4), (2.4, 2.4)]):
        tower.cyl((tx + ox, ty + oy, 0.25), (tx + ox, ty + oy, 6.1), 0.34, 0.3, CANDY[(k * 2 + 1) % len(CANDY)], seg=9)
    tower.box((tx, ty, 4.32), (5.85, 5.85, 0.5), "#fff3dc", bevel=0.2, seg=2)
    tower.torus((tx, ty, 4.6), 3.75, 0.13, "#ff8a7a", normal=(0, 0, 1), major=24, minor=6)
    tower.box((tx, ty, 5.56), (4.75, 4.0, 2.1), "#ffd166", bevel=0.36, seg=3)
    tower.sphere((tx, ty - 1.96, 5.74), 0.56, "#ffe7a8", scale=(1.0, 0.32, 1.0), seg=12, rings=7, glow=True)
    tower.torus((tx, ty - 2.04, 5.74), 0.62, 0.11, "#fff3dc", normal=(0, 1, 0), major=18, minor=5)
    tower.cyl((tx, ty, 6.7), (tx, ty, 9.7), 4.35, 0.5, "#ff8a7a", seg=18)
    tower.torus((tx, ty, 6.78), 4.3, 0.26, "#fff3dc", normal=(0, 0, 1), major=30, minor=6)
    tower.torus((tx, ty, 8.15), 2.52, 0.2, "#fff3dc", normal=(0, 0, 1), major=24, minor=6)
    tower.sphere((tx, ty, 10.02), 0.62, "#6fd3c7", seg=12, rings=8, glow=True)
    for k in range(6):
        a = tau * k / 6 + 0.4
        tower.box((tx + 3.6 * math.cos(a), ty + 3.6 * math.sin(a), 7.32), (0.5, 0.08, 0.66), "#ffe7a8",
                  rot=(0.36, 0, -a + math.pi / 2), bevel=0.05, seg=1, glow=True)
    # 侧面小梯子
    for side in (-0.42, 0.42):
        tower.cyl((tx + side, ty - 2.95, 0.25), (tx + side, ty - 2.55, 4.32), 0.075, 0.07, "#ff9ecb", seg=6)
    for k in range(6):
        t = (k + 0.7) / 6.4
        tower.cyl((tx - 0.42, ty - 2.95 + 0.4 * t + 0.0, 0.25 + (4.32 - 0.25) * t), (tx + 0.42, ty - 2.95 + 0.4 * t, 0.25 + (4.32 - 0.25) * t), 0.055, 0.055, "#fff3dc", seg=5)
    # Rope net between the posts, with a clear opening for the ladder.
    for side in (-1,1):
        for j in range(9):
            x=tx+side*(.6+j*.219)
            tower.cyl((x,ty-2.43,.25),(x,ty-2.43,4.21),.032,.032,"#985938")
        for j in range(10):
            z=.48+.37*j
            tower.cyl((tx+side*.6,ty-2.43,z),(tx+side*2.4,ty-2.43,z),.04,.04,"#f4bc69")
        for k in range(7):
            tower.box((tx+side*2.38,ty-1.62+k*.54,5.57),(.15,.44,1.91),"#e6a034",bevel=.058)
    for i in range(16):
        a=i*tau/16
        tower.cyl((tx+4.3*math.cos(a),ty+4.3*math.sin(a),6.8),(tx+.49*math.cos(a),ty+.49*math.sin(a),9.72),.074,.042,"#ffeebf")
    tower.to_object("ENV__playland_tower")

    # 彩虹滑梯
    slide = Part()
    _slide(slide, (tx + 2.95, ty - 0.1, 4.32), (2.6, -2.2, 1.12))
    slide.to_object("ENV__playland_slide")

    # 彩球池（内场 + 每个小球单独节点，Three 端蹦跳）
    pit = Part()
    bx, by = 6.4, -4.6
    pit.cyl((bx, by, 0.22), (bx, by, 0.96), 4.55, 4.32, "#8fb8ff", seg=28)
    pit.torus((bx, by, 0.98), 4.42, 0.3, "#fff8ec", normal=(0, 0, 1), major=34, minor=7)
    pit.cyl((bx, by, 0.86), (bx, by, 1.0), 4.16, 4.16, "#bfe6f5", seg=28)
    pit.cyl((bx - 3.9, by + 0.2, 0.25), (bx - 3.9, by + 0.2, 1.4), 0.18, 0.16, "#ff8a7a", seg=8)
    pit.sphere((bx - 3.9, by + 0.2, 1.5), 0.3, "#ffd166", seg=9, rings=6, glow=True)
    pit.to_object("ENV__playland_pit")
    rng = random.Random(8)
    for i in range(28):
        a = rng.uniform(0, tau)
        r = math.sqrt(rng.uniform(0.02, 0.86)) * 3.45
        x, y = bx + r * math.cos(a), by + r * math.sin(a)
        z = 1.24 + rng.uniform(0, 0.3) - (r / 3.45) * 0.16
        p = Part()
        p.sphere((0, 0, 0), 0.42, CANDY[i % len(CANDY)], seg=12, rings=8)
        p.sphere((-0.12, 0.12, 0.26), 0.1, "#ffffff", scale=(1, 1, 0.5), seg=7, rings=5, glow=True)
        ob = p.to_object(f"BALL__{i}")
        ob.location = (x, y, z)

    # 小秋千（秋千座板单独节点，Three 端前后摆动）
    swing = Part()
    sx, sy = 7.0, 6.4
    for side in (-2.4, 2.4):
        for sy2 in (-1.2, 1.2):
            swing.cyl((sx + side, sy + sy2, 0.25), (sx + side, sy, 3.68), 0.16, 0.13, "#ffd166", seg=8)
        swing.sphere((sx + side, sy, 3.74), 0.24, "#ff8a7a", seg=9, rings=6, glow=True)
    swing.cyl((sx - 2.5, sy, 3.68), (sx + 2.5, sy, 3.68), 0.15, 0.15, "#ffd166", seg=10)
    swing.to_object("ENV__playland_swing")
    for i, (ax, col) in enumerate([(5.7, "#ff8a7a"), (8.3, "#6fd3c7")]):
        p = Part()
        for side in (-1, 1):
            p.cyl((side * 0.34, 0, 0.05), (side * 0.34, 0, -1.6), 0.045, 0.045, "#fff3dc", seg=5)
        p.box((0, 0, -1.66), (1.05, 0.46, 0.15), col, bevel=0.07, seg=2)
        p.box((0, 0, -1.56), (0.86, 0.34, 0.06), "#ffe7a8", bevel=0.03, seg=1, glow=True)
        ob = p.to_object(f"SWING__{i}")
        ob.location = (ax, sy, 3.6)

    # 星星拱门
    arch = Part()
    for side in (-1, 1):
        arch.cyl((side * 4.0, -11.4, 0.15), (side * 4.0, -11.4, 4.5), 0.32, 0.28, "#fff3dc", seg=10)
        arch.sphere((side * 4.0, -11.4, 4.72), 0.42, "#ffd166", seg=10, rings=7, glow=True)
    arch.torus((0, -11.4, 4.5), 4.0, 0.34, "#ff9ecb", normal=(0, 1, 0), major=28, minor=8, arc=math.pi)
    arch.sphere((0, -11.4, 8.86), 0.72, "#ffd166", seg=12, rings=8, glow=True)
    for k, t in enumerate([0.3, 0.62, 0.9, 1.18, 1.5, 1.8, 2.1, 2.42, 2.7]):
        px, pz = 4.5 * math.cos(t), 4.5 + 4.5 * math.sin(t)
        little_star(arch, px, -11.4, pz, 0.24, ["#ffd166", "#8fb8ff", "#6fd3c7"][k % 3])
    arch.box((0, -11.72, 5.6), (5.0, 0.42, 1.35), "#fff6e4", bevel=0.28, seg=2)
    arch.sphere((-1.3, -11.98, 5.6), 0.36, "#ff8a7a", seg=9, rings=6, glow=True)
    arch.sphere((0.0, -11.98, 5.6), 0.4, "#ffd166", seg=9, rings=6, glow=True)
    arch.sphere((1.3, -11.98, 5.6), 0.36, "#6fd3c7", seg=9, rings=6, glow=True)
    arch.to_object("ENV__playland_arch")

    # 积木、气球与摇摇乐
    deco = Part()
    for i, (x, y, z, col, s) in enumerate([
        (-9.6, -6.6, 0.66, "#ff8a7a", 0.62), (-8.7, -6.9, 0.62, "#8fb8ff", 0.56), (-9.2, -6.8, 1.2, "#ffd166", 0.5),
        (10.6, 8.4, 0.62, "#6fd3c7", 0.56), (11.2, 7.7, 0.58, "#ff9ecb", 0.5),
    ]):
        deco.box((x, y, z), (s * 1.5, s * 1.5, s * 1.5), col, rot=(0, 0, i * 0.3), bevel=0.1, seg=2)
        deco.sphere((x, y, z), s * 0.36, "#fff6e4", scale=(1, 1, 1.05), seg=8, rings=5)
    for rx, ry, col in [(-10.8, 8.6, "#ff8a7a"), (11.4, 1.4, "#8fb8ff")]:
        deco.cyl((rx, ry, 0.26), (rx, ry, 0.72), 0.26, 0.22, "#d8dbe6", seg=10)
        deco.sphere((rx, ry, 1.0), 0.56, col, scale=(1.3, 0.9, 0.68), seg=14, rings=8)
        deco.sphere((rx + 0.62, ry, 1.26), 0.32, col, seg=12, rings=8)
        deco.cyl((rx + 0.48, ry + 0.2, 1.42), (rx + 0.42, ry + 0.22, 1.82), 0.12, 0.07, col, seg=7)
        deco.cyl((rx - 0.88, ry, 1.08), (rx - 1.3, ry + 0.1, 0.86), 0.12, 0.06, col, seg=7)
    for k in range(5):
        a = tau * k / 5 + 0.5
        little_star(deco, 12.2 * math.cos(a), 10.4 * math.sin(a), 0.34, 0.3, CANDY[k])
    deco.to_object("ENV__playland_deco")

    for i, (bx, by, bz) in enumerate([(-9.8, 0.4, 4.4), (4.4, -11.0, 4.2)]):
        p = Part()
        p.cyl((0, 0, 0.0), (0, 0, 1.6), 0.06, 0.05, "#fff4e4", seg=6)
        for ox, oz, col in [(-0.35, 1.0, "#ff8a7a"), (0.15, 1.5, "#ffd166"), (0.45, 0.9, "#8fb8ff")]:
            p.cyl((0, 0, 1.0), (ox, 0, oz), 0.025, 0.025, "#fff4e4", seg=4)
            p.sphere((ox, 0, oz + 0.42), 0.4, col, scale=(1, 1, 1.16), seg=12, rings=8)
        ob = p.to_object(f"BALLOON__{i}")
        ob.location = (bx, by, bz)

    # 讲解点
    for name, (x, y, z) in {
        "tower": (-6.0, 0.6, 6.6),
        "slide": (-0.4, 1.2, 3.2),
        "ballpit": (6.4, -4.6, 2.3),
        "swing": (7.0, 5.4, 3.4),
        "star": (0.0, -11.6, 7.2),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    add_empty("CAM__cheer_playland__entry", (0.0, -12.6, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_cheer_playland()
    export_glb(os.path.join(out_dir, "cheer_playland.glb"), draco=True)