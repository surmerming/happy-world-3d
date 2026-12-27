"""欢乐天地：高空蹦极塔内部场景（drop_tower.glb）。

彩色环带细高塔 + 可垂直升降的环形座舱 RIDE__tower_carriage，
座舱上挂 8 个朝外座椅与 SEAT__tower 第一视角机位，Three 端驱动升降与自由下落。
"""
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube, leaf_tree, palm

tau = math.tau
BANDS = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff"]
SEAT_COLS = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff", "#ff9f43", "#4fbf8a"]

# 座舱上升的最大高度（与 facilities.json 的 ride.topHeight 保持一致）
TOP_HEIGHT = 22.5


def _cloud(p, x, y, z, s=1.0):
    p.sphere((x, y, z), s, "#ffffff", scale=(2.2, 1.4, 0.8), seg=10, rings=6)
    p.sphere((x + 1.4 * s, y + 0.2 * s, z - 0.1 * s), 0.95 * s, "#f4fbff", scale=(1.5, 1.2, 0.65), seg=10, rings=6)
    p.sphere((x - 1.3 * s, y - 0.2 * s, z - 0.15 * s), 0.85 * s, "#f4fbff", scale=(1.4, 1.1, 0.6), seg=10, rings=6)


def build_drop_tower():
    # 园区草地 + 广场 + 入口大道
    ground = Part()
    ellipse_disc(ground, 0, 0, -0.34, 48, 48, 0.34, "#6fb56a", top_color="#7fc273", seg=56)
    ellipse_disc(ground, 0, 0, -0.04, 13.2, 13.2, 0.18, "#f2e7d5", top_color="#f8efe0", seg=56)
    ellipse_tube(ground, 0, 0, 0.15, 13.15, 13.15, 0.2, "#ffd166", seg=56, minor=6)
    ellipse_tube(ground, 0, 0, 0.15, 9.2, 9.2, 0.14, "#ff9f6b", seg=48, minor=5)
    ground.ribbon([(0, -48), (0, -40), (0, -30), (0, -22), (0, -13.4)], 5.0, "#e2c9a0", offset=0.07, crown=0.04)
    ground.to_object("ENV__tower_ground")

    # 塔身：16 节彩色环带 + 塔顶帽、尖顶、旗子与四条斜撑
    tower = Part()
    z = 0.14
    band_h = 1.6
    for i in range(16):
        col = BANDS[i % len(BANDS)]
        r = 1.6 if i % 2 == 0 else 1.42
        tower.cyl((0, 0, z), (0, 0, z + band_h), r, r, col, seg=20)
        if i % 2 == 1:
            tower.torus((0, 0, z + band_h * 0.5), r + 0.16, 0.09, "#fff3dc", normal=(0, 0, 1), major=24, minor=5, glow=True)
        z += band_h
    for k in range(8):
        a=tau*k/8
        x,y=1.645*math.cos(a),1.645*math.sin(a)
        tower.cyl((x,y,.16),(x,y,z+.19),.095,.095,"#174755",seg=10)
        for i in range(8):
            tower.box((x,y,1.58+3.2*i),(.19,.36,.32),"#e2a13f",rot=(0,0,a),bevel=.072)
    for k in range(16):
        a=tau*k/16
        b=a+tau/16
        tower.cyl((1.6*math.cos(a),1.6*math.sin(a),z),(2.92*math.cos(a),2.92*math.sin(a),z+.83),.122,.093,"#184056")
        tower.cyl((2.92*math.cos(a),2.92*math.sin(a),z+.83),(2.92*math.cos(b),2.92*math.sin(b),z+.83),.14,.14,"#e7a33a")
        tower.sphere((2.92*math.cos(a),2.92*math.sin(a),z+.99),.18,"#ffffcc",glow=True)
    top_z = z
    tower.cyl((0, 0, top_z), (0, 0, top_z + 1.1), 1.9, 0.9, "#ff8a7a", seg=20)
    tower.torus((0, 0, top_z + 0.1), 1.92, 0.16, "#ffd166", normal=(0, 0, 1), major=26, minor=6)
    tower.sphere((0, 0, top_z + 1.35), 0.55, "#ffd166", seg=12, rings=8, glow=True)
    tower.cyl((0, 0, top_z + 1.7), (0, 0, top_z + 4.4), 0.14, 0.06, "#fff3dc", seg=7)
    tower.box((0.62, 0, top_z + 3.9), (1.3, 0.08, 0.72), "#ff8a7a", bevel=0.04, seg=1)
    tower.sphere((0, 0, top_z + 4.55), 0.24, "#ffe7a8", seg=9, rings=6, glow=True)
    for k in range(4):
        a = tau * k / 4 + math.pi / 4
        x, y = 4.4 * math.cos(a), 4.4 * math.sin(a)
        tower.cyl((x, y, 0.14), (1.7 * math.cos(a), 1.7 * math.sin(a), 8.6), 0.26, 0.2, "#e8eef5", seg=8)
        tower.cyl((x, y, 0.14), (x, y, 0.7), 0.46, 0.4, "#b8c4d0", seg=8)
        tower.sphere((x, y, 0.86), 0.2, "#ffd166", seg=8, rings=5, glow=True)
    tower.to_object("ENV__tower_shaft")

    # 环形座舱（RIDE__tower_carriage 原点与世界原点重合，Three 端修改 position.y 升降）
    car = Part()
    car.cyl((0, 0, 0.62), (0, 0, 1.48), 2.08, 2.0, "#f2b23a", seg=24)
    car.torus((0, 0, 0.72), 2.06, 0.18, "#fff3dc", normal=(0, 0, 1), major=28, minor=6)
    car.torus((0, 0, 1.42), 2.02, 0.14, "#fff3dc", normal=(0, 0, 1), major=28, minor=6)
    car.torus((0, 0, 0.78), 2.75, 0.36, "#fff3dc", normal=(0, 0, 1), major=40, minor=8)
    # 低矮的护栏圈：保持在第一视角视野下方，避免挡住高空风景
    car.torus((0, 0, 0.84), 3.2, 0.045, "#ff8a7a", normal=(0, 0, 1), major=44, minor=5)
    for k in range(16):
        a = tau * k / 16
        car.cyl((3.2 * math.cos(a), 3.2 * math.sin(a), 0.84), (3.2 * math.cos(a), 3.2 * math.sin(a), 0.95), 0.04, 0.04, "#ffd166", seg=5)
    for i in range(8):
        th = -math.pi / 2 + tau * i / 8
        dx, dy = math.cos(th), math.sin(th)
        yaw = th - math.pi / 2
        col = SEAT_COLS[i]
        car.box((dx * 2.62, dy * 2.62, 1.06), (0.82, 0.64, 0.16), col, rot=(0, 0, yaw), bevel=0.08, seg=2)
        car.box((dx * 2.34, dy * 2.34, 1.54), (0.82, 0.16, 0.86), col, rot=(0, 0, yaw), bevel=0.08, seg=2)
        car.box((dx * 2.34, dy * 2.34, 1.99), (0.62, 0.16, 0.16), "#fff3dc", rot=(0, 0, yaw), bevel=0.06, seg=1)
        car.cyl((dx * 2.96, dy * 2.96, 0.86), (dx * 2.96, dy * 2.96, 1.06), 0.06, 0.06, "#fff3dc", seg=5)
    carriage = car.to_object("RIDE__tower_carriage")
    seat = add_empty("SEAT__tower", (0, 0, 0))
    seat.parent = carriage
    seat.location = (0, -2.72, 1.34)
    seat.rotation_euler = (0, 0, math.pi)

    # 广场周围：树环、云朵、花坛
    scenery = Part()
    rng = random.Random(31)
    placed = []
    tries = 0
    while len(placed) < 26 and tries < 300:
        tries += 1
        a = rng.uniform(0, tau)
        r = rng.uniform(16.5, 42)
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x) < 6.8 and y < 0:
            continue
        if any(math.hypot(x - px, y - py) < 4.2 for px, py in placed):
            continue
        placed.append((x, y))
        if len(placed) % 4 == 0:
            palm(scenery, x, y, rng.uniform(5.0, 7.0), rng.uniform(-0.4, 0.4), seed=len(placed))
        else:
            leaf_tree(scenery, x, y, rng.uniform(5.2, 8.0), rng.uniform(2.4, 3.4), seed=len(placed) + 3,
                      colors=rng.choice([("#4f9a4a", "#63b45a", "#3f8a44"), ("#3f8f5a", "#58ab6e", "#357f4f")]))
    for cx, cy, cz, s in [(-26, 20, 26, 1.8), (28, 10, 28, 2.2), (22, -24, 20, 1.6), (-28, -16, 18, 1.5), (4, 34, 30, 2.4)]:
        _cloud(scenery, cx, cy, cz, s)
    for k in range(18):
        a = tau * k / 18
        col = ["#ff8a7a", "#ffd166", "#fff3dc", "#ff9ecb"][k % 4]
        scenery.sphere((11.9 * math.cos(a), 11.9 * math.sin(a), 0.34), 0.42, col, scale=(1.2, 1.2, 0.75), seg=8, rings=5)
    scenery.to_object("ENV__tower_scenery")

    # 入口拱门与排队栏杆
    st = Part()
    for side in (-1, 1):
        st.cyl((side * 3.4, -16.2, 0.08), (side * 3.4, -16.2, 4.4), 0.3, 0.26, "#ff9f6b", seg=9)
        st.sphere((side * 3.4, -16.2, 4.56), 0.38, "#ffd166", seg=9, rings=6, glow=True)
    st.torus((0, -16.2, 4.4), 3.4, 0.3, "#ff9f6b", normal=(0, 1, 0), major=28, minor=7, arc=math.pi)
    st.box((0, -16.26, 5.5), (7.6, 0.5, 1.45), "#fff6e4", bevel=0.34, seg=2)
    st.sphere((-2.2, -16.56, 5.5), 0.4, "#ff8a7a", seg=9, rings=6)
    st.sphere((0, -16.56, 5.5), 0.36, "#ffd166", seg=9, rings=6, glow=True)
    st.sphere((2.2, -16.56, 5.5), 0.34, "#6fd3c7", seg=9, rings=6)
    for side in (-1, 1):
        st.cyl((side * 2.6, -18.8, 0.1), (side * 2.6, -18.8, 1.05), 0.07, 0.07, "#fff3dc", seg=6)
        st.cyl((side * 2.6, -18.8, 1.0), (side * 2.6, -14.8, 1.0), 0.05, 0.05, "#fff3dc", seg=5)
    st.to_object("ENV__tower_station")

    add_empty("CAM__drop_tower__entry", (0, -18.6, 3.4))
    add_empty("CAM__drop_tower__overview", (16.2, -29.5, 18.0))


def build_all(out_dir):
    import os

    reset_scene()
    build_drop_tower()
    export_glb(os.path.join(out_dir, "drop_tower.glb"), draco=True)