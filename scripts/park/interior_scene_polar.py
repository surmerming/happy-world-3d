"""欢乐天地：极地世界内部场景（polar_world.glb）。

冰雪展厅：左侧企鹅冰池（浮冰上的企鹅 + 游泳企鹅）、右侧白鲸池与海豹浮冰、
北侧北极熊雪丘、东侧冰屋、西北侧发光冰洞，四周雪松环绕。
"""
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube
from interior_actors import beluga
from interior_actors_extras import penguin, polar_bear, seal

tau = math.tau


def _pine(p, x, y, h=5.0):
    """雪松：棕色树干 + 三层深绿锥形树冠，顶部盖雪。"""
    p.cyl((x, y, 0.02), (x, y, h * 0.36), 0.24, 0.18, "#8a6444", seg=7)
    p.cyl((x,y,h*.3),(x,y,h),.137,.025,"#5a4436",seg=8)
    for j in range(6):
        z=h*(.32+j*.118)
        r=h*(.2-j*.026)
        for k in range(7):
            a=k*tau/7+1.81*j
            cx=x+.57*r*math.cos(a)
            cy=y+.57*r*math.sin(a)
            p.ico((cx,cy,z),r,"#245955" if j%2 else "#276864",scale=(.66,.28,.25),rot=(0,.34,a),jitter=.075,seed=j+k)
            p.ico((cx,cy,z+.17*r),r,"#e5f5ff",scale=(.64,.26,.18),rot=(0,.34,a),jitter=.08,seed=k+j)
    p.cyl((x,y,.86*h),(x,y,1.08*h),.075*h,.01,"#e6f8ff",seg=10)


def build_polar_world():
    # 雪地、环形步道与中央冰雪大道
    ground = Part()
    ellipse_disc(ground, 0, 0, -0.32, 24.6, 24.6, 0.32, "#c2dcec", top_color="#d8eaf6", seg=64)
    ellipse_tube(ground, 0, 0, 0.05, 21.8, 21.8, 0.3, "#a9cee6", seg=64, minor=6)
    ground.ribbon([(0, -23.4), (0, -20.0), (0, -14.0), (0, -8.0), (0, -3.0), (0, 2.5)], 3.4, "#c4def2", offset=0.06, crown=0.04)
    ground.to_object("ENV__polar_ground")

    # 左侧企鹅冰池
    peng = Part()
    ellipse_disc(peng, -7.5, 0.0, -0.36, 6.7, 4.9, 0.42, "#8fcbe8", top_color="#a6d8f0", seg=56)
    ellipse_tube(peng, -7.5, 0.0, 0.14, 6.72, 4.92, 0.3, "#f7fcff", seg=60, minor=7)
    for cx, cy, rx, ry in [(-9.6, 1.9, 2.0, 1.4), (-6.4, 2.7, 1.5, 1.1), (-5.2, -1.9, 1.8, 1.2), (-11.0, -1.6, 1.4, 1.0)]:
        ellipse_disc(peng, cx, cy, 0.1, rx, ry, 0.16, "#dff2fc", top_color="#ffffff", seg=28)
    peng.to_object("ENV__polar_penguin_pool")
    pw = Part()
    ellipse_disc(pw, -7.5, 0.0, 0.05, 6.24, 4.44, 0.06, "#4fc3e8", top_color="#54c8ee", seg=56)
    pw.to_object("WATER__pond")

    # 右侧白鲸池
    bel = Part()
    ellipse_disc(bel, 8.0, 1.0, -0.36, 6.1, 4.7, 0.42, "#8fcbe8", top_color="#a6d8f0", seg=56)
    ellipse_tube(bel, 8.0, 1.0, 0.14, 6.12, 4.72, 0.3, "#f7fcff", seg=60, minor=7)
    for cx, cy, rx, ry in [(11.8, 3.4, 1.9, 1.4), (5.4, -1.6, 1.3, 0.95)]:
        ellipse_disc(bel, cx, cy, 0.1, rx, ry, 0.16, "#dff2fc", top_color="#ffffff", seg=28)
    bel.to_object("ENV__polar_beluga_pool")
    bw = Part()
    ellipse_disc(bw, 8.0, 1.0, 0.05, 5.66, 4.26, 0.06, "#4fc3e8", top_color="#54c8ee", seg=56)
    bw.to_object("WATER__pool")

    # 北侧北极熊雪丘与岩石
    mound = Part()
    mound.ico((0.0, 14.2, 0.25), 4.2, "#f4fbff", scale=(1.35, 1.05, 0.56), subdiv=2, jitter=0.06, seed=12)
    mound.ico((3.0, 12.2, 0.2), 2.0, "#f4fbff", scale=(1.2, 1.0, 0.5), subdiv=2, jitter=0.05, seed=13)
    import geology
    for k in range(4):
        geology.ledge(mound,(-3.6-.84*k,13.2+.62*k,.08),(1.39,1.74,3.36-.53*k),14+k,["#6a879a","#acc4cf","#91a4b1"],"#f9fdff")
    mound.ico((-2.7, 13.8, 2.6), 1.1, "#f4fbff", scale=(1.2, 1.0, 0.42), subdiv=1, jitter=0.08, seed=15)
    mound.ico((1.8, 16.2, 0.3), 2.4, "#eaf5fd", scale=(1.3, 1.0, 0.5), subdiv=2, jitter=0.06, seed=16)
    mound.to_object("ENV__polar_mound")

    # 东侧冰屋
    igloo = Part()
    ix, iy = 14.8, 10.2
    import pavilion
    pavilion.snow_house(igloo,ix,iy)
    igloo.to_object("ENV__polar_igloo")

    # 西北侧发光冰洞
    cave = Part()
    cx, cy = -15.5, 10.6
    geology.range_wall()
    geology.cave(cave,cx,cy)
    cave.to_object("ENV__polar_cave")

    # 入口拱门（南侧）
    gate = Part()
    for side in (-1, 1):
        gate.cyl((side * 3.0, -22.8, 0.08), (side * 3.0, -22.8, 4.4), 0.28, 0.24, "#8fd8ff", seg=9)
        gate.sphere((side * 3.0, -22.8, 4.56), 0.38, "#ffd166", seg=9, rings=6, glow=True)
    gate.torus((0, -22.8, 4.4), 3.0, 0.28, "#8fd8ff", normal=(0, 1, 0), major=28, minor=7, arc=math.pi)
    gate.box((0, -22.86, 5.5), (7.0, 0.5, 1.45), "#f7fbff", bevel=0.34, seg=2)
    gate.sphere((-2.0, -23.16, 5.5), 0.4, "#263247", seg=10, rings=7)
    gate.sphere((-2.0, -23.2, 5.22), 0.26, "#f7fbff", scale=(0.8, 0.4, 0.8), seg=8, rings=5)
    gate.sphere((0, -23.16, 5.5), 0.36, "#ffd166", seg=9, rings=6, glow=True)
    gate.sphere((2.0, -23.16, 5.5), 0.36, "#6fd3c7", seg=9, rings=6)
    gate.to_object("ENV__polar_gate")

    # 雪松、雪堆与发光冰晶
    scenery = Part()
    rng = random.Random(64)
    placed = []
    tries = 0
    while len(placed) < 18 and tries < 500:
        tries += 1
        a = rng.uniform(0, tau)
        r = rng.uniform(16.8, 22.6)
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x) < 5.2 and y < -13.0:
            continue
        if ((x + 7.5) / 8.6) ** 2 + (y / 6.8) ** 2 < 1:
            continue
        if ((x - 8.0) / 8.0) ** 2 + ((y - 1.0) / 6.6) ** 2 < 1:
            continue
        if ((x - 0.4) / 7.6) ** 2 + ((y - 14.0) / 6.4) ** 2 < 1:
            continue
        if math.hypot(x - 14.8, y - 10.2) < 4.6 or math.hypot(x + 15.5, y - 10.6) < 5.4:
            continue
        if any(math.hypot(x - px, y - py) < 3.8 for px, py in placed):
            continue
        placed.append((x, y))
        _pine(scenery, x, y, rng.uniform(4.6, 6.8))
    for k in range(12):
        a = rng.uniform(0, tau)
        r = rng.uniform(12.0, 21.5)
        x, y = r * math.cos(a), r * math.sin(a)
        if ((x + 7.5) / 8.4) ** 2 + (y / 6.6) ** 2 < 1 or ((x - 8.0) / 7.8) ** 2 + ((y - 1.0) / 6.4) ** 2 < 1:
            continue
        if abs(x) < 3.2 and y < 0:
            continue
        scenery.sphere((x, y, 0.1), 0.8 + (k % 3) * 0.35, "#f4fbff", scale=(1.25, 1.0, 0.5), seg=9, rings=5)
        if k % 3 == 0:
            scenery.cyl((x + 0.6, y, 0.1), (x + 0.6, y, 1.5), 0.26, 0.03, "#8fe6ff", seg=6, glow=True)
    scenery.to_object("ENV__polar_scenery")

    # 讲解点
    for name, (x, y, z) in {
        "penguin": (-7.5, -5.6, 1.95),
        "beluga": (8.0, -4.2, 1.95),
        "bear": (0.2, 10.6, 2.55),
        "igloo": (14.8, 8.0, 2.4),
        "ice_cave": (-15.5, 10.4, 2.6),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    # 浮冰上与雪地上的企鹅
    land_penguins = [
        (-10.2, 2.1, 0.26, 0.5), (-8.8, 1.6, 0.26, 2.4), (-6.4, 2.8, 0.26, -0.4),
        (-5.2, -1.8, 0.26, 1.9), (-11.0, -1.5, 0.26, 0.9), (-15.8, 3.2, 0.0, 0.3), (-14.6, -5.2, 0.0, 2.2),
    ]
    for i, (x, y, z, yaw) in enumerate(land_penguins):
        p = Part()
        penguin(p)
        ob = p.to_object(f"ANIMAL__penguin_{i}")
        ob.location = (x, y, z)
        ob.rotation_euler = (0, 0, yaw)

    # 池中游泳的企鹅（Three 端按名称含 swim 分组绕池游动）
    for i, (x, y, yaw) in enumerate([(-7.5, -1.5, 0.3), (-7.0, 1.8, 2.4)]):
        p = Part()
        penguin(p)
        ob = p.to_object(f"ANIMAL__penguin_swim_{i}")
        ob.location = (x, y, 0.0)
        ob.rotation_euler = (0, 0, yaw)

    # 白鲸
    for i, (x, y, yaw) in enumerate([(6.5, 2.0, 1.2), (9.5, 0.2, -0.8)]):
        p = Part()
        beluga(p, 1.2)
        ob = p.to_object(f"ACTOR__beluga_{i}")
        ob.location = (x, y, 0.12)
        ob.rotation_euler = (0, 0, yaw)

    # 北极熊母子
    p = Part()
    polar_bear(p)
    ob = p.to_object("ANIMAL__bear_0")
    ob.location = (-0.4, 14.4, 2.45)
    ob.rotation_euler = (0, 0, math.pi)
    p = Part()
    polar_bear(p, cub=True)
    ob = p.to_object("ANIMAL__bear_1")
    ob.location = (3.0, 12.2, 1.12)
    ob.rotation_euler = (0, 0, -0.6)

    # 海豹（白鲸池浮冰上晒太阳）
    for i, (x, y, yaw) in enumerate([(11.8, 3.5, 2.7), (11.1, 2.9, 2.3)]):
        p = Part()
        seal(p, "#8a99a8" if i == 0 else "#7f90a0")
        ob = p.to_object(f"ANIMAL__seal_{i}")
        ob.location = (x, y, 0.26)
        ob.rotation_euler = (0, 0, yaw)

    add_empty("CAM__polar_world__entry", (0, -20.8, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_polar_world()
    export_glb(os.path.join(out_dir, "polar_world.glb"), draco=True)