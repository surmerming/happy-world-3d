"""欢乐天地：海洋奇遇之旅内部场景（ocean_wonder.glb）。

深海圆形展厅：中央是悬挂的玻璃地球（ENV__globe 环绕发光经纬环 + 大陆斑块），
蝠鲼、海龟、礁鲨、鱼群与水母在球内巡游；西侧是浅海珊瑚礁展区。
"""
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube
from interior_actors import fish_school, jelly, manta, turtle
from interior_actors_extras import shark

tau = math.tau


def build_ocean_wonder():
    # 大厅地基、海蓝地面与环形灯带
    hall = Part()
    ellipse_disc(hall, 0, 0, -0.32, 25.6, 25.6, 0.3, "#0a2238", top_color="#0a2238", seg=64)
    ellipse_disc(hall, 0, 0, -0.3, 22.0, 22.0, 0.36, "#0a2238", top_color="#11405f", seg=64)
    ellipse_tube(hall, 0, 0, 0.1, 19.8, 19.8, 0.1, "#5fe3ff", seg=64, minor=5, glow=True)
    ellipse_tube(hall, 0, 0, 0.1, 8.6, 8.6, 0.09, "#2f8fb8", seg=56, minor=5, glow=True)
    for k in range(12):
        a = tau * k / 12
        hall.box((14.2 * math.cos(a), 14.2 * math.sin(a), 0.075), (11.0, 0.16, 0.03), "#1f6f96", rot=(0, 0, a))
    # 圆形外墙（南侧留出入口缺口）与竖向发光棱
    panel_count = 48
    panel_w = tau * 21.4 / panel_count * 1.04
    for k in range(panel_count):
        a = tau * k / panel_count
        da = (a + math.pi / 2) % tau
        if da < 0.2 or da > tau - 0.2:
            continue
        col = "#0d3252" if k % 2 == 0 else "#0a2a46"
        hall.box((21.4 * math.cos(a), 21.4 * math.sin(a), 5.6), (panel_w, 0.42, 11.1), col, rot=(0, 0, a + math.pi / 2))
    hall.torus((0, 0, 11.2), 21.5, 0.34, "#15587a", normal=(0, 0, 1), major=56, minor=7)
    hall.torus((0, 0, 0.2), 21.4, 0.26, "#15587a", normal=(0, 0, 1), major=56, minor=7)
    for k in range(16):
        a = tau * k / 16 + 0.1
        da = (a + math.pi / 2) % tau
        if da < 0.3 or da > tau - 0.3:
            continue
        col = "#5fe3ff" if k % 2 == 0 else "#2f8fb8"
        hall.box((20.95 * math.cos(a), 20.95 * math.sin(a), 5.2), (0.16, 0.5, 4.8), col, rot=(0, 0, a - math.pi / 2), glow=True)
    # 层叠海浪穹顶：三道同心浪环 + 天窗光环
    for zz, rr, col in ((9.6, 17.6, "#1f6fa8"), (10.5, 14.6, "#2f8fb8"), (11.4, 11.2, "#5fe3ff")):
        hall.torus((0, 0, zz), rr, 0.34, col, normal=(0, 0, 1), major=56, minor=7, glow=(col == "#5fe3ff"))
    hall.torus((0, 0, 11.9), 7.4, 0.3, "#8fe6ff", normal=(0, 0, 1), major=44, minor=6, glow=True)
    # 南侧入口门廊与引道
    for side in (-1, 1):
        hall.cyl((side * 2.9, -21.2, 0.12), (side * 2.9, -21.2, 4.8), 0.32, 0.26, "#15587a", seg=9)
        hall.sphere((side * 2.9, -21.2, 4.96), 0.4, "#5fe3ff", seg=9, rings=6, glow=True)
    hall.torus((0, -21.2, 4.8), 2.9, 0.3, "#15587a", normal=(0, 1, 0), major=28, minor=7, arc=math.pi)
    hall.box((0, -21.26, 5.9), (6.6, 0.5, 1.45), "#fff6e4", bevel=0.34, seg=2)
    for k, xx in enumerate((-1.9, 0, 1.9)):
        hall.sphere((xx, -21.56, 5.9), 0.34 + (k == 1) * 0.06, ["#6fd3c7", "#5fe3ff", "#ffd166"][k], seg=9, rings=6, glow=True)
    hall.ribbon([(0, -24.2), (0, -23.0), (0, -21.4), (0, -19.2)], 4.6, "#1a4a6e", offset=0.08, crown=0.03)
    import pavilion
    pavilion.observatory(hall)
    hall.to_object("ENV__ocean_hall")

    # 中央浪花基座与环形水面
    base = Part()
    ellipse_disc(base, 0, -0.5, 0.04, 5.6, 5.6, 0.12, "#15486b", top_color="#1b5a80", seg=56)
    ellipse_tube(base, 0, -0.5, 0.22, 5.55, 5.55, 0.24, "#15486b", seg=56, minor=7)
    ellipse_tube(base, 0, -0.5, 0.48, 5.5, 5.5, 0.11, "#5fe3ff", seg=56, minor=5, glow=True)
    for k in range(10):
        a = tau * k / 10
        base.sphere((5.2 * math.cos(a), -0.5 + 5.2 * math.sin(a), 0.52), 0.32, "#2f8fb8", scale=(1.2, 1.0, 0.55), seg=8, rings=5, glow=True)
    base.to_object("ENV__ocean_base")
    water = Part()
    ellipse_disc(water, 0, -0.5, 0.08, 5.05, 5.05, 0.06, "#4fc3e8", top_color="#54c8ee", seg=56)
    water.to_object("WATER__pond")

    # 悬挂的玻璃地球（本地原点在球心，便于 Three 端缓慢旋转与浮动）
    g = Part()
    R = 4.3
    for k in range(3):
        phi = math.pi * k / 3
        g.torus((0, 0, 0), R, 0.075, "#8fe6ff", normal=(math.cos(phi), math.sin(phi), 0), major=48, minor=5, glow=True)
    for zz in (-2.1, 0.0, 2.1):
        rr = math.sqrt(max(0.1, R * R - zz * zz))
        g.torus((0, 0, zz), rr, 0.06, "#5fe3ff", normal=(0, 0, 1), major=44, minor=5, glow=True)
    rng = random.Random(77)
    for k in range(14):
        th = rng.uniform(0, tau)
        ph = rng.uniform(-1.0, 1.15)
        rr = R * 1.01
        x = rr * math.cos(ph) * math.cos(th)
        y = rr * math.cos(ph) * math.sin(th)
        z = rr * math.sin(ph)
        col = ["#3fae7a", "#57c48f", "#2f9a6b"][k % 3]
        g.ico((x, y, z), rng.uniform(0.42, 0.78), col, scale=(1.0, 1.0, 0.55), subdiv=1, jitter=0.15, seed=k)
    g.sphere((0, 0, R + 0.2), 0.36, "#ffe7a8", seg=10, rings=6, glow=True)
    globe = g.to_object("ENV__globe")
    globe.location = (0, -0.5, 5.1)

    # 西侧浅海珊瑚礁展区
    reef = Part()
    ellipse_disc(reef, -13.2, -5.6, 0.04, 4.2, 2.8, 0.14, "#c9b283", top_color="#d9c79a", seg=40)
    ellipse_tube(reef, -13.2, -5.6, 0.16, 4.25, 2.85, 0.16, "#5fe3ff", seg=44, minor=5, glow=True)
    rng = random.Random(88)
    cols = ["#ff8a9a", "#ffb04f", "#b69cff", "#ff9ecb", "#6fd3c7", "#ffd166"]
    for k in range(16):
        a = rng.uniform(0, tau)
        r = rng.uniform(0.2, 0.86)
        x, y = -13.2 + 3.7 * r * math.cos(a), -5.6 + 2.4 * r * math.sin(a)
        col = cols[k % len(cols)]
        h = rng.uniform(0.8, 1.7)
        for j in range(rng.randint(3, 5)):
            ox, oy = rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3)
            hh = h * rng.uniform(0.7, 1.25)
            reef.cyl((x + ox, y + oy, 0.16), (x + ox + rng.uniform(-0.2, 0.2), y + oy, 0.16 + hh), 0.14, 0.05, col, seg=6)
            reef.sphere((x + ox, y + oy, 0.16 + hh), 0.2, col, seg=8, rings=5, glow=True)
    for k in range(5):
        a = tau * k / 5 + 0.5
        reef.ico((-13.2 + 3.1 * math.cos(a), -5.6 + 2.0 * math.sin(a), 0.3), 0.62, "#2f6f8f", scale=(1.2, 1.0, 0.7), subdiv=1, jitter=0.15, seed=k + 2)
    for k in range(14):
        a = rng.uniform(0, tau)
        r = rng.uniform(0.3, 0.95)
        x, y = -13.2 + 3.9 * r * math.cos(a), -5.6 + 2.5 * r * math.sin(a)
        h = rng.uniform(1.0, 2.4)
        reef.cyl((x, y, 0.16), (x + rng.uniform(-0.3, 0.3), y, 0.16 + h), 0.06, 0.015, rng.choice(["#2f8f5a", "#3fa86a", "#4fbf7a"]), seg=4)
    reef.to_object("ENV__ocean_reef")

    # 讲解点（Blender 坐标：x 东、y 北、z 高）
    for name, (x, y, z) in {
        "earth": (0.0, -5.9, 2.3),
        "manta": (-4.9, -0.5, 4.3),
        "jelly": (4.9, -1.2, 3.6),
        "shark": (0.0, 5.9, 2.5),
        "coral": (-12.4, -5.4, 1.8),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    # 玻璃地球里的海洋生物
    for i, (loc, yaw) in enumerate([((-3.0, -0.8, 5.2), 0.4), ((2.6, -0.2, 6.2), 2.2)]):
        p = Part()
        manta(p)
        ob = p.to_object(f"ACTOR__manta_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, yaw) in enumerate([((2.2, -1.2, 3.9), 0.5), ((-2.4, -0.4, 4.0), 2.4)]):
        p = Part()
        turtle(p)
        ob = p.to_object(f"ACTOR__turtle_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, sc, col, yaw) in enumerate([((-2.6, -1.0, 4.3), 0.85, "#5b7c99", 0.8), ((2.4, -0.2, 5.6), 0.7, "#4a6a86", 2.6)]):
        p = Part()
        shark(p, sc, col)
        ob = p.to_object(f"ACTOR__shark_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    schools = [
        (["#cfdbe4", "#e8eff5"], 3, (-1.5, -0.5, 3.6), 0.4),
        (["#ffd166", "#ffb347", "#fff0b8"], 5, (1.8, -0.6, 4.2), 2.2),
        (["#6fd3c7", "#8fe0e6", "#bff4ff"], 7, (-0.5, -1.2, 6.4), 4.0),
        (["#ff8a7a", "#ff9ecb", "#ffd166"], 9, (1.2, 0.2, 7.2), 5.2),
    ]
    for i, (cols, seed, loc, yaw) in enumerate(schools):
        p = Part()
        fish_school(p, cols, seed=seed, count=16, span=(1.2, 0.9, 0.7))
        ob = p.to_object(f"SCHOOL__{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, col) in enumerate([
        ((-2.0, -0.5, 6.6), "#ff9ecb"), ((2.2, -1.0, 6.2), "#b69cff"), ((1.5, -1.8, 4.1), "#8fe0e6"),
        ((-1.6, -1.8, 3.9), "#ffd1e8"), ((0.4, -0.4, 7.4), "#c9b6ff"),
    ]):
        p = Part()
        jelly(p, col)
        ob = p.to_object(f"ACTOR__jelly_{i}")
        ob.location = loc

    add_empty("CAM__ocean_wonder__entry", (0, -19.0, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_ocean_wonder()
    export_glb(os.path.join(out_dir, "ocean_wonder.glb"), draco=True)