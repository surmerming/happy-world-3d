"""欢乐天地：可乘骑设施内部场景包（旋转木马 carousel.glb / 过山车 coaster.glb）。"""
import json
import math
import random

from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

from park_lib import Part, add_empty, catmull_rom, to_three
from interior_build_lib import ellipse_disc, ellipse_tube, leaf_tree, palm
from interior_actors import carousel_horse

CANDY = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff"]
tau = math.tau


def _parent(ob, parent):
    ob.parent = parent
    return ob


# ---------------------------------------------------------------------------
# 旋转木马
# ---------------------------------------------------------------------------
def build_carousel():
    # 固定站台与入口
    station = Part()
    ellipse_disc(station, 0, 0, -0.05, 12.6, 12.6, 0.32, "#f1dfc0", top_color="#f7ecd6", seg=56)
    ellipse_tube(station, 0, 0, 0.3, 12.35, 12.35, 0.26, "#ff9a8a", seg=56, minor=6)
    # 入口台阶与引道
    station.box((0, -14.2, 0.04), (4.6, 4.2, 0.16), "#f6ead2", bevel=0.12, seg=2)
    for k in range(3):
        station.box((0, -12.5 - k * 0.42, 0.16 - k * 0.05), (4.6 + k * 0.3, 0.46, 0.3), "#fff3dc", bevel=0.08, seg=1)
    # 栏杆（入口处留出缺口）
    start = -math.pi / 2 + 0.3
    ellipse_tube(station, 0, 0, 1.05, 12.15, 12.15, 0.065, "#e8b45a", seg=52, minor=5, arc=tau - 0.6, start=start)
    for k in range(20):
        a = start + (tau - 0.6) * k / 19
        x, y = 12.15 * math.cos(a), 12.15 * math.sin(a)
        station.cyl((x, y, 0.26), (x, y, 1.12), 0.085, 0.075, "#fff3dc", seg=6)
        station.sphere((x, y, 1.17), 0.11, "#e8b45a", seg=7, rings=5)
    # 入口拱门
    for side in (-1, 1):
        station.cyl((side * 2.5, -12.9, 0.1), (side * 2.5, -12.9, 4.2), 0.26, 0.22, "#6fd3c7", seg=9)
        station.sphere((side * 2.5, -12.9, 4.32), 0.3, "#ffd166", seg=9, rings=6, glow=True)
    station.torus((0, -12.9, 4.2), 2.5, 0.26, "#6fd3c7", normal=(0, 1, 0), major=26, minor=7, arc=math.pi)
    station.box((0, -12.92, 5.15), (5.6, 0.5, 1.45), "#fff3dc", bevel=0.3, seg=2)
    station.sphere((-1.6, -13.2, 5.15), 0.38, "#ff8a7a", seg=9, rings=6, glow=True)
    station.sphere((0, -13.2, 5.15), 0.42, "#ffd166", seg=9, rings=6, glow=True)
    station.sphere((1.6, -13.2, 5.15), 0.38, "#8fb8ff", seg=9, rings=6, glow=True)
    # 售票亭
    station.box((8.9, -9.4, 1.5), (2.6, 2.4, 3.0), "#fff3dc", bevel=0.35, seg=2)
    station.box((8.9, -9.4, 3.25), (3.2, 3.0, 0.55), "#ff8a7a", bevel=0.25, seg=2)
    station.box((8.9, -10.62, 2.0), (1.5, 0.14, 0.9), "#ffe7a8", bevel=0.1, seg=1, glow=True)
    station.sphere((8.9, -9.4, 3.8), 0.36, "#ffd166", seg=9, rings=6, glow=True)
    station.to_object("ENV__carousel_station")

    # 旋转部分
    rotor = add_empty("RIDE__carousel_rotor", (0, 0, 0))
    body = Part()
    # 转盘
    body.cyl((0, 0, 0.42), (0, 0, 0.82), 8.25, 8.0, "#ffe2b8", seg=48)
    ellipse_tube(body, 0, 0, 0.82, 8.05, 8.05, 0.22, "#ff8a7a", seg=48, minor=6)
    # 侧裙彩板与灯泡
    for i in range(32):
        a = tau * i / 32
        x, y = 8.05 * math.cos(a), 8.05 * math.sin(a)
        col = ["#ff8a7a", "#fff3dc", "#6fd3c7", "#fff3dc", "#ffd166", "#fff3dc"][i % 6]
        body.box((x, y, 0.62), (0.14, 1.42, 0.36), col, rot=(0, 0, a), bevel=0.05, seg=1)
        body.sphere((8.24 * math.cos(a + 0.098), 8.24 * math.sin(a + 0.098), 0.86), 0.1, "#ffe7a8", seg=7, rings=5, glow=True)
    # 中柱
    bands = ["#ff8a7a", "#fff3dc", "#ffd166", "#fff3dc", "#6fd3c7", "#fff3dc", "#ff9ecb", "#fff3dc"]
    z = 0.82
    for i, col in enumerate(bands):
        h = (6.2 - 0.82) / len(bands)
        body.cyl((0, 0, z), (0, 0, z + h), 1.32, 1.26, col, seg=22)
        z += h
    for j in range(8):
        a = tau * j / 8
        body.box((1.34 * math.cos(a), 1.34 * math.sin(a), 3.4), (0.12, 0.62, 3.4), "#bfe6f5", rot=(0, 0, a), bevel=0.05, seg=1)
        body.box((1.4 * math.cos(a), 1.4 * math.sin(a), 3.4), (0.08, 0.78, 3.7), "#e8b45a", rot=(0, 0, a), bevel=0.04, seg=1)
    for zz in (2.2, 4.5, 6.16):
        ellipse_tube(body, 0, 0, zz, 1.48, 1.48, 0.14, "#ffd166", seg=28, minor=6, glow=True)
    # 立杆
    for i in range(8):
        a = tau * i / 8
        body.cyl((5.6 * math.cos(a), 5.6 * math.sin(a), 0.82), (5.6 * math.cos(a), 5.6 * math.sin(a), 6.3), 0.09, 0.09, "#ffe9b8", seg=7)
    # 顶棚：16 片条纹锥面
    sectors = 16
    rim, mid, top_r = 9.6, 7.0, 0.78
    z_rim, z_mid, z_top = 6.2, 8.15, 9.35
    import pavilion
    pavilion.carousel(body)
    ellipse_tube(body, 0, 0, z_rim, rim + 0.06, rim + 0.06, 0.24, "#ffd166", seg=56, minor=7)
    # 檐口垂边与彩灯
    for i in range(32):
        a = tau * i / 32
        x, y = (rim + 0.02) * math.cos(a), (rim + 0.02) * math.sin(a)
        col = "#ff8a7a" if i % 2 == 0 else "#fff3dc"
        body.box((x, y, z_rim - 0.42), (0.16, 1.86, 0.56), col, rot=(0, 0, a), bevel=0.06, seg=1)
        body.sphere(((rim + 0.22) * math.cos(a + 0.098), (rim + 0.22) * math.sin(a + 0.098), z_rim - 0.76), 0.12, "#ffe7a8", seg=8, rings=5, glow=True)
    # 顶饰
    body.sphere((0, 0, z_top + 0.25), 0.55, "#ffd166", seg=12, rings=8)
    body.cyl((0, 0, z_top + 0.7), (0, 0, z_top + 2.5), 0.08, 0.05, "#fff4e4", seg=6)
    body.box((1.25, 0, z_top + 1.9), (2.4, 0.14, 1.35), "#6fd3c7", bevel=0.06, seg=1)
    body.sphere((0, 0, z_top + 2.55), 0.18, "#ffd166", seg=9, rings=6, glow=True)
    _parent(body.to_object("ENV__carousel_body"), rotor)

    # 八匹彩马
    for i in range(8):
        a = tau * i / 8
        p = Part()
        carousel_horse(p, CANDY[i % len(CANDY)], "#fff3dc" if i % 2 else "#ffd166", "#fff3dc" if i % 3 else "#ffe0a8")
        pony = p.to_object(f"PONY__{i}")
        pony.location = (5.6 * math.cos(a), 5.6 * math.sin(a), 0.68)
        pony.rotation_euler = (0, 0, a)
        _parent(pony, rotor)
        if i == 0:
            seat = add_empty("SEAT__carousel", (0, 0, 0))
            _parent(seat, pony)
            seat.location = (0, 0.55, 2.74)

    add_empty("CAM__carousel__entry", (0, -13.8, 3.1))
    add_empty("CAM__carousel__overview", (12.5, -19.0, 10.2))


# ---------------------------------------------------------------------------
# 丛林飞龙过山车
# ---------------------------------------------------------------------------
COASTER_PTS = [
    (0, -26, 1.2),
    (12, -26, 1.4),
    (24, -19, 3.6),
    (30, -6, 8.2),
    (26, 8, 12.6),
    (15, 16, 7.0),
    (3, 18, 2.8),
    (-8, 22, 5.0),
    (-20, 22, 11.4),
    (-28, 12, 13.4),
    (-29, -2, 8.6),
    (-24, -14, 4.2),
    (-16, -22, 6.4),
    (-7, -27, 2.2),
]


def _coaster_curve():
    ctrl = [Vector(p) for p in COASTER_PTS]
    samples = catmull_rom(ctrl, samples=8, closed=True)
    return samples


def build_coaster():
    samples = _coaster_curve()
    n = len(samples)
    total = sum((samples[(i + 1) % n] - samples[i]).length for i in range(n))

    # 地面
    ground = Part()
    ellipse_disc(ground, 0, -2, -0.32, 45, 43, 0.32, "#5d9a46", top_color="#78b557", seg=56)
    ellipse_disc(ground, 0, -2, -0.05, 44, 42, 0.18, "#6fae4e", top_color="#6fae4e", seg=56)
    # 入口广场与步道
    ground.ribbon([(2, -34), (2, -29), (3, -26)], 4.2, "#e2c9a0", offset=0.2, crown=0.05)
    ellipse_disc(ground, 2, -36, 0.02, 8, 5, 0.22, "#d9b98a", top_color="#e6cda6", seg=36)
    ground.to_object("ENV__coaster_ground")

    # 轨道
    track = Part()
    for i in range(n):
        a, b = samples[i], samples[(i + 1) % n]
        t = b - a
        th = Vector((t.x, t.y, 0.0))
        if th.length < 1e-5:
            continue
        th.normalize()
        perp = Vector((-th.y, th.x, 0.0))
        yaw = math.atan2(t.y, t.x)
        for side, rail_col in ((-0.58, "#ff5fa2"), (0.58, "#2bc9c0")):
            track.cyl(a + perp * side + Vector((0, 0, -0.08)), b + perp * side + Vector((0, 0, -0.08)), 0.14, 0.14, rail_col, seg=5, caps=False)
        spine=Vector((0,0,-.85))
        track.cyl(a+spine,b+spine,.24,.24,"#145858",seg=10,caps=False)
        if i % 2 == 0:
            for sign in (-1,1):
                track.cyl(a+spine,a+perp*.58*sign+Vector((0,0,-.14)),.074,.066,"#dfac57",seg=6)
            track.box((a.x, a.y, a.z - 0.14), (0.34, 1.5, 0.16), "#fff1d2", rot=(0, 0, yaw), bevel=0.04, seg=1)
        if i % 8 == 0 and a.z > 2.4:
            track.cyl((a.x, a.y, 0.0), (a.x, a.y, a.z - 0.3), 0.3, 0.2, "#f7f0e0", seg=6)
            track.cyl((a.x, a.y, 0.0), (a.x, a.y, 0.4), 0.72, 0.58, "#2bc9c0", seg=8)
            if a.z > 8.0:
                track.cyl((a.x + 2.4, a.y + 1.3, 0.0), (a.x, a.y, a.z * 0.68), 0.15, 0.12, "#f7f0e0", seg=5)
    track_ob = track.to_object("TRACK__coaster", {"path": json.dumps([to_three(Vector(p)) for p in COASTER_PTS])})

    # 站台与入口
    st = Part()
    st.box((2.0, -28.7, 0.55), (19.0, 3.6, 1.1), "#f4e7cb", bevel=0.16, seg=2)
    st.box((2.0, -30.4, 0.62), (19.0, 0.3, 0.22), "#ffd166", bevel=0.08, seg=1)
    for x in (-6.5, -1.5, 3.5, 9.5):
        st.cyl((x, -30.2, 1.1), (x, -30.2, 5.3), 0.22, 0.19, "#fff3dc", seg=8)
        st.box((x, -27.3, 5.3), (0.9, 3.4, 0.3), "#e8b45a", bevel=0.08, seg=1)
    st.box((2.0, -28.8, 5.6), (19.8, 4.6, 0.55), "#2fbfb0", bevel=0.26, seg=2)
    st.box((2.0, -28.8, 6.0), (15.0, 3.0, 0.3), "#fff3dc", bevel=0.14, seg=1)
    st.box((2.0, -30.3, 5.4), (7.0, 0.35, 1.2), "#fff3dc", bevel=0.22, seg=2)
    st.box((-3.5, -30.55, 5.4), (3.6, 0.18, 0.72), "#e8452f", bevel=0.12, seg=1)
    st.box((5.0, -30.55, 5.4), (2.4, 0.18, 0.72), "#ffd166", bevel=0.12, seg=1)
    # 入口拱门
    st.torus((2.0, -33.6, 4.4), 3.6, 0.32, "#6fd3c7", normal=(0, 1, 0), major=26, minor=7, arc=math.pi)
    for side in (-1, 1):
        st.cyl((2.0 + side * 3.6, -33.6, 0.2), (2.0 + side * 3.6, -33.6, 4.4), 0.3, 0.26, "#6fd3c7", seg=8)
        st.sphere((2.0 + side * 3.6, -33.6, 4.5), 0.34, "#ffd166", seg=9, rings=6, glow=True)
        st.sphere((2.0 + side * 4.4, -34.2, 5.5), 0.4, "#ff8a7a" if side < 0 else "#8fb8ff", seg=9, rings=6)
    st.to_object("ENV__coaster_station")

    # 植被与山石（避开轨道）
    kd = KDTree(n)
    for i, s in enumerate(samples):
        kd.insert((s.x, s.y, 0.0), i)
    kd.balance()

    def track_dist(x, y):
        return kd.find((x, y, 0.0))[2]

    rng = random.Random(44)
    scenery = Part()
    placed = []
    tries = 0
    while len(placed) < 26 and tries < 400:
        tries += 1
        a = rng.uniform(0, tau)
        r = rng.uniform(6, 41)
        x, y = r * math.cos(a), -2 + r * math.sin(a)
        if math.hypot(x,y)<12.5 or track_dist(x, y) < 6.6 or any(math.hypot(x - px, y - py) < 4.6 for px, py in placed):
            continue
        placed.append((x, y))
        if len(placed) % 3 == 0:
            palm(scenery, x, y, rng.uniform(4.6, 6.8), rng.uniform(-0.5, 0.5), seed=len(placed), leaf=rng.choice(["#5fb86a", "#4fa860", "#6cc070"]))
        else:
            leaf_tree(scenery, x, y, rng.uniform(4.4, 7.2), rng.uniform(2.2, 3.4), seed=len(placed) + 3,
                      colors=rng.choice([("#4f9a4a", "#63b45a", "#3f8a44"), ("#3f8f5a", "#58ab6e", "#357f4f")]))
    for k in range(14):
        a = rng.uniform(0, tau)
        r = rng.uniform(8, 42)
        x, y = r * math.cos(a), -2 + r * math.sin(a)
        if track_dist(x, y) < 4.0:
            continue
        scenery.ico((x, y, 0.2), rng.uniform(0.5, 1.3), rng.choice(["#9aa9b6", "#8b9aa8", "#a8b3bc"]), scale=(1.2, 1.0, 0.8), subdiv=1, jitter=0.2, seed=k)
    import pavilion
    pavilion.coaster_crags(scenery)
    scenery.to_object("ENV__coaster_scenery")

    # 三节飞龙列车（本地原点在轨道中心，面朝 +Y）
    def car_body(i, color):
        p = Part()
        p.box((0, 0, 0.42), (1.34, 2.3, 0.42), color, bevel=0.2, seg=2)
        p.box((0, 0, 0.72), (1.5, 2.1, 0.18), "#fff3dc", bevel=0.12, seg=2)
        for row, ry in enumerate((-0.48, 0.48)):
            p.box((0, ry, 0.86), (0.62, 0.56, 0.2), "#7a3a2c", bevel=0.12, seg=2)
            p.box((0, ry - 0.32, 1.16), (0.62, 0.2, 0.62), "#7a3a2c", bevel=0.1, seg=2)
            p.box((0, ry + 0.14, 1.04), (0.78, 0.14, 0.12), "#ffd166", bevel=0.05, seg=1)
        for side in (-1, 1):
            for wy in (-0.72, 0.72):
                p.cyl((side * 0.62, wy, 0.12), (side * 0.86, wy, 0.12), 0.26, 0.26, "#2b2b3a", seg=10)
                p.cyl((side * 0.86, wy, 0.12), (side * 0.9, wy, 0.12), 0.12, 0.12, "#ffd166", seg=8)
        if i == 0:
            # 龙头车头
            p.sphere((0, 1.34, 0.72), 0.44, "#2fa36b", scale=(0.95, 1.15, 0.85), seg=12, rings=8)
            p.sphere((0, 1.68, 0.62), 0.32, "#2fa36b", scale=(0.95, 1.1, 0.72), seg=11, rings=7)
            for side in (-1, 1):
                p.cyl((side * 0.2, 1.36, 0.98), (side * 0.34, 1.2, 1.34), 0.07, 0.02, "#ffe9b8", seg=6)
                p.sphere((side * 0.24, 1.62, 0.82), 0.07, "#151c26", seg=7, rings=5)
                p.sphere((side * 0.24, 1.63, 0.84), 0.025, "#ffffff", seg=5, rings=3)
            p.sphere((0, 1.9, 0.72), 0.16, "#ff8a7a", scale=(1.2, 0.6, 0.4), seg=8, rings=5)
        else:
            p.sphere((0, 1.18, 0.74), 0.28, color, scale=(1.0, 1.0, 0.7), seg=10, rings=6)
        if i == 2:
            p.sphere((0, -1.28, 0.9), 0.4, "#2fa36b", scale=(0.28, 1.15, 0.9), rot=(0.5, 0, 0), seg=9, rings=6)
        return p

    car_obs = []
    for i, color in enumerate(["#e8452f", "#ffd166", "#2fbfb0"]):
        ob = car_body(i, color).to_object(f"CAR__coaster_{i}")
        ob.location = (COASTER_PTS[0][0], COASTER_PTS[0][1] - i * 3.2, COASTER_PTS[0][2])
        car_obs.append(ob)
        if i == 0:
            seat = add_empty("SEAT__coaster", (0, 0, 0))
            _parent(seat, ob)
            seat.location = (0, 0.55, 1.74)

    add_empty("CAM__coaster__overview", (2, -50, 30))
    add_empty("CAM__coaster__entry", (2, -36, 3.0))
    return total


# ---------------------------------------------------------------------------
# 雨林峡谷漂流
# ---------------------------------------------------------------------------
def build_river_rafting():
    import rapids
    rapids.build()


def build_all(out_dir):
    from park_lib import export_glb, reset_scene
    import os

    reset_scene()
    build_carousel()
    export_glb(os.path.join(out_dir, "carousel.glb"), draco=True)

    reset_scene()
    build_coaster()
    export_glb(os.path.join(out_dir, "coaster.glb"), draco=True)

    reset_scene()
    build_river_rafting()
    export_glb(os.path.join(out_dir, "river_rafting.glb"), draco=True)