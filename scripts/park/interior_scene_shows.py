"""欢乐天地：剧场演出内部场景包（海豚剧场 dolphin_theater.glb / 海狮剧场 sea_lion_theater.glb）。"""
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube, person
from interior_actors import beluga, dolphin, sea_lion

tau = math.tau


def _ellipse_water(rx, ry, cx=0.0, cy=4.5, z=0.14):
    p = Part()
    ellipse_disc(p, cx, cy, z, rx, ry, 0.06, "#4fc3e8", top_color="#54c8ee", seg=56)
    return p.to_object("WATER__pool")


def _pool_shell(p, cx, cy, rx, ry):
    ellipse_disc(p, cx, cy, -1.5, rx - 0.1, ry - 0.1, 0.22, "#2a7fa8", top_color="#3591ba", seg=56)
    ellipse_tube(p, cx, cy, 0.06, rx + 0.25, ry + 0.25, 0.42, "#fff6e4", seg=60, minor=8)
    ellipse_tube(p, cx, cy, 0.14, rx - 0.25, ry - 0.25, 0.15, "#7fd6e8", seg=60, minor=6)


def _stands(p, cx, cy, radii, colors, span_deg=138.0, segs=12, row_h=0.5, people=True, seed=1, face_yaw_offset=0.0):
    rng = random.Random(seed)
    span = math.radians(span_deg)
    start = math.radians(270 - span_deg / 2)
    cloths = ["#b63824", "#f1bc38", "#34859d", "#843456", "#244975", "#c15b35", "#fff3dc", "#5b8fd6"]
    skins = ["#ecb081", "#d39862", "#b0734e", "#fbc999"]
    hairs = ["#422821", "#2e2522", "#5a3a2a"]
    for k, r in enumerate(radii):
        top = 0.55 + k * row_h
        for s in range(segs):
            a = start + span * (s + 0.5) / segs
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            yaw = a + math.pi / 2
            p.box((x, y, 0.125 + top / 2), (r * span / segs * 1.02, 2.45, top), colors[k % len(colors)], rot=(0, 0, yaw), bevel=0.12, seg=1)
            p.box((x, y, top + 0.05), (r * span / segs * 0.86, 0.62, 0.14), "#fff8ea" if k % 2 == 0 else "#ffe2ae", rot=(0, 0, yaw), bevel=0.06, seg=1)
            if people and rng.random() < 0.72:
                for side in (-1, 1):
                    if rng.random() < 0.24:
                        continue
                    ta = a + side * 0.045
                    px, py = cx + (r - 0.15) * math.cos(ta), cy + (r - 0.15) * math.sin(ta)
                    fyaw = math.atan2(cy - py, cx - px) - math.pi / 2 + face_yaw_offset
                    person(
                        p, px, py, top + 0.14, fyaw, h=rng.uniform(0.9, 1.06),
                        shirt=rng.choice(cloths), pants=rng.choice(["#26374c", "#4a3a2c", "#57636e"]),
                        skin=rng.choice(skins), hair=rng.choice(hairs), sitting=True,
                    )


def _hoop(p, x, y, z, color="#ffd166"):
    p.torus((x, y, z), 1.15, 0.14, color, normal=(0, 1, 0), major=26, minor=6)
    for k in range(10):
        a = tau * k / 10
        p.sphere((x + 1.25 * math.cos(a), y, z + 1.25 * math.sin(a)), 0.09, "#ff8a7a" if k % 2 else "#fff3dc", seg=6, rings=4, glow=k % 2 == 0)


def _rig_cable(p, y, z=9.2, half=12.5, color="#fff3dc"):
    for side in (-1, 1):
        p.cyl((side * half, y, 0.1), (side * half, y, z + 0.5), 0.18, 0.14, color, seg=7)
        p.sphere((side * half, y, z + 0.62), 0.26, "#ffd166", seg=8, rings=5, glow=True)
    p.cyl((-half, y, z), (half, y, z), 0.075, 0.075, color, seg=6)


def _ball(p):
    import pavilion
    cols=["#f45e4c","#fff3dc","#29bda7","#ffd166","#4490dc","#f37291"]
    for i,col in enumerate(cols):
        def stripe(u,t):
            a=tau*(i+u)/6
            phi=math.pi*(.5-t)*.995
            return .54*math.cos(a)*math.cos(phi),.54*math.sin(a)*math.cos(phi),.54*math.sin(phi)
        pavilion.panel(p,stripe,col,10,22,True)
    for side in (-1,1):
        p.sphere((0,0,side*.526),.121,"#fff8ec",scale=(1,1,.23))


# ---------------------------------------------------------------------------
# 海豚剧场
# ---------------------------------------------------------------------------
def build_dolphin_theater():
    shell = Part()
    shell.box((0, -3.0, 0.02), (37.0, 36.0, 0.3), "#f6ecd6", bevel=0.2, seg=2)
    _pool_shell(shell, 0, 4.5, 10.0, 6.8)
    # 北侧浪花背景墙
    shell.sphere((0, 16.2, 1.6), 1.0, "#4f9fe8", scale=(13.5, 2.3, 7.4), seg=24, rings=12)
    shell.sphere((-9.6, 15.2, 1.0), 1.0, "#6fc3f0", scale=(5.2, 1.9, 4.8), seg=18, rings=10)
    shell.sphere((9.6, 15.2, 1.0), 1.0, "#6fc3f0", scale=(5.2, 1.9, 4.8), seg=18, rings=10)
    shell.torus((0, 13.9, 4.4), 6.2, 0.42, "#fff6e4", normal=(0, 1, 0), major=40, minor=7)
    shell.sphere((0, 13.7, 10.4), 1.35, "#fff3dc", seg=14, rings=9)
    for k in range(9):
        a = math.pi * (0.08 + k * 0.105)
        shell.sphere((13.2 * math.cos(a), 15.0, 1.8 + 5.0 * math.sin(a)), 0.9, "#bfe8ff" if k % 2 else "#fff6e4", scale=(1.2, 0.9, 1.0), seg=10, rings=7)
    for k, x in enumerate((-10, -5, 0, 5, 10)):
        shell.sphere((x, 13.4, 0.5), 0.4, "#ffd166", seg=8, rings=5, glow=True)
    # Curved silver and turquoise wave crests along the backdrop.
    import pavilion
    for side in (-1,1):
        for k in range(4):
            def wave(t):
                return (side*(2.5+10.7*t),13.35-.16*k,1.15+.57*k+1.67*math.sin(6*t-1.1)+1.06*t)
            pavilion.rib(shell,wave,"#ebffff" if k==3 else ["#0f6790","#209baa","#85e2d2"][k],.174 if k==3 else .296,32)
    # 舞台平台
    shell.box((0, 10.4, 0.5), (12.0, 3.2, 1.0), "#fff6e4", bevel=0.26, seg=2)
    shell.box((0, 10.0, 1.04), (11.2, 2.4, 0.12), "#6fd3c7", bevel=0.06, seg=1)
    shell.box((0, 8.4, 0.35), (6.4, 1.2, 0.6), "#fff3dc", bevel=0.18, seg=2)
    for x in (-4.6, -2.3, 0, 2.3, 4.6):
        shell.sphere((x, 9.2, 1.22), 0.2, "#ffd166", seg=8, rings=5, glow=True)
    # 追光灯塔
    for side in (-1, 1):
        px, py = side * 10.6, 11.2
        shell.cyl((px, py, 0.2), (px, py, 8.4), 0.22, 0.16, "#fff3dc", seg=7)
        shell.sphere((px, py, 8.7), 0.45, "#ffe7a8", seg=10, rings=6, glow=True)
        shell.torus((px, py, 8.7), 0.62, 0.1, "#4f9fe8", normal=(0, 0, 1), major=16, minor=5)
    # 看台
    _stands(shell, 0, 4.5, [13.4, 15.9, 18.4, 20.9], ["#5c8fd6", "#6fd3c7", "#fff3dc", "#bfe6f5"], seed=11)
    # 顶棚拱架
    for y in (-7.5, -12.5, -17.5):
        shell.torus((0, y, 0.25), 16.6, 0.42, "#4f9fe8", normal=(0, 1, 0), major=40, minor=7, arc=math.pi)
    for ang in (0.42, 0.86, 1.3, 1.74, 2.18, 2.62):
        x, z = 16.6 * math.cos(ang), 0.25 + 16.6 * math.sin(ang)
        shell.cyl((x, -7.5, z), (x, -17.5, z), 0.18, 0.18, "#bfe6f5", seg=6)
    # 入口门廊
    for side in (-1, 1):
        shell.cyl((side * 3.4, -14.8, 0.15), (side * 3.4, -14.8, 4.6), 0.3, 0.26, "#8fb8ff", seg=9)
        shell.sphere((side * 3.4, -14.8, 4.8), 0.4, "#ffd166", seg=9, rings=6, glow=True)
    shell.torus((0, -14.8, 4.6), 3.4, 0.3, "#8fb8ff", normal=(0, 1, 0), major=28, minor=7, arc=math.pi)
    shell.box((0, -14.85, 5.75), (7.2, 0.5, 1.5), "#fff6e4", bevel=0.34, seg=2)
    shell.sphere((-2.3, -15.14, 5.75), 0.42, "#5b8fd6", scale=(1.3, 0.4, 0.85), seg=10, rings=7)
    shell.sphere((0.2, -15.14, 5.75), 0.36, "#6fd3c7", scale=(1.3, 0.4, 0.85), seg=10, rings=7)
    shell.sphere((2.5, -15.14, 5.75), 0.36, "#ffd166", scale=(1.3, 0.4, 0.85), seg=10, rings=7)
    # 吊环桁架与吊环
    _rig_cable(shell, 4.3)
    for hx, hz in ((-3.2, 3.0), (3.2, 3.3)):
        shell.cyl((hx, 4.3, hz+1.15), (hx, 4.3, 9.2), 0.035, 0.035, "#fff3dc", seg=4)
    # 看台前花坛
    for i in range(14):
        a = math.radians(206 + i * 9.8)
        shell.sphere((11.9 * math.cos(a), 4.5 + 11.9 * math.sin(a), 0.28), 0.48, "#5fae5a" if i % 2 else "#ff9ecb", scale=(1.2, 1.0, 0.7), seg=8, rings=5)
    shell.to_object("ENV__dolphin_theater")

    _ellipse_water(9.86, 6.66, 0, 4.5, 0.14)

    p = Part()
    _hoop(p, -3.2, 4.3, 3.0)
    _hoop(p, 3.2, 4.3, 3.3, "#ff9ecb")
    p.to_object("HOOP__set")
    ball = Part()
    _ball(ball)
    bo = ball.to_object("BALL__0")
    bo.location = (3.2, 4.3, 0.35)

    for i, (x, y) in enumerate([(-6.0, 2.4), (-2.2, 8.6), (3.2, 3.6), (6.8, 7.2)]):
        p = Part()
        dolphin(p, 1.22)
        d = p.to_object(f"ACTOR__dolphin_{i}")
        d.location = (x, y, -0.95)
        d.rotation_euler = (0, 0, 1.2 + i * 0.8)

    add_empty("CAM__dolphin_theater__seat", (0, -9.7, 2.55))
    add_empty("CAM__dolphin_theater__overview", (-9.5, -16.5, 12.5))


# ---------------------------------------------------------------------------
# 海狮剧场
# ---------------------------------------------------------------------------
def build_sea_lion_theater():
    shell = Part()
    shell.box((0, -3.0, 0.02), (35.0, 34.0, 0.3), "#f6ecd6", bevel=0.2, seg=2)
    _pool_shell(shell, 0, 4.0, 9.2, 6.3)
    # 假山舞台与台顶
    shell.ico((-2.6, 7.4, 0.55), 1.0, "#9aa9b6", scale=(2.8, 2.3, 1.7), subdiv=2, jitter=0.07, seed=21)
    shell.ico((2.4, 7.6, 0.45), 1.0, "#8b9aa8", scale=(2.7, 2.1, 1.4), subdiv=2, jitter=0.06, seed=22)
    shell.ico((0, 7.6, 1.0), 1.0, "#a8b3bc", scale=(2.1, 2.0, 2.0), subdiv=2, jitter=0.05, seed=23)
    shell.disc((0, 7.3, 1.95), 1.3, 0.24, "#c3ccd2", seg=24)
    ellipse_tube(shell, 0, 7.3, 2.2, 1.3, 1.3, 0.12, "#ffd166", seg=24, minor=6)
    # 后方岩壁与滑道
    import geology
    geology.cliffs(shell)
    shell.cyl((-4.6, 10.8, 2.4), (-3.4, 8.4, 0.6), 0.62, 0.5, "#6fd3c7", seg=10)
    shell.box((0, 13.4, 5.5), (6.6, 0.5, 1.5), "#fff6e4", bevel=0.34, seg=2)
    for k, x in enumerate((-2.2, 0, 2.2)):
        shell.sphere((x, 13.1, 5.5), 0.38, ["#ff9ecb", "#ffd166", "#6fd3c7"][k], seg=9, rings=6, glow=True)
    # 彩色拱架
    shell.torus((0, 1.6, 0.1), 11.6, 0.38, "#ff9ecb", normal=(0, 1, 0), major=40, minor=7, arc=math.pi)
    shell.torus((0, 9.6, 0.1), 11.2, 0.34, "#6fd3c7", normal=(0, 1, 0), major=40, minor=7, arc=math.pi)
    for side in (-1, 1):
        shell.cyl((side * 11.6, 1.6, 0.1), (side * 11.6, 1.6, 1.0), 0.5, 0.42, "#fff4e4", seg=8)
        shell.sphere((side * 11.6, 1.6, 1.1), 0.46, "#ffd166", seg=9, rings=6, glow=True)
        shell.cyl((side * 11.2, 9.6, 0.1), (side * 11.2, 9.6, 1.0), 0.5, 0.42, "#fff4e4", seg=8)
        shell.sphere((side * 11.2, 9.6, 1.1), 0.46, "#ffd166", seg=9, rings=6, glow=True)
    # 看台
    _stands(shell, 0, 4.0, [12.4, 14.8, 17.2], ["#8fb8ff", "#6fd3c7", "#fff3dc"], seed=41)
    # 入口门廊
    for side in (-1, 1):
        shell.cyl((side * 3.1, -13.6, 0.15), (side * 3.1, -13.6, 4.3), 0.28, 0.24, "#ff9ecb", seg=9)
        shell.sphere((side * 3.1, -13.6, 4.45), 0.36, "#ffd166", seg=9, rings=6, glow=True)
    shell.torus((0, -13.6, 4.3), 3.1, 0.28, "#ff9ecb", normal=(0, 1, 0), major=26, minor=7, arc=math.pi)
    shell.box((0, -13.65, 5.4), (6.6, 0.5, 1.4), "#fff6e4", bevel=0.32, seg=2)
    shell.sphere((-1.9, -13.94, 5.4), 0.4, "#b07a52", seg=9, rings=6)
    shell.sphere((-1.45, -13.94, 5.46), 0.2, "#f0d2a8", scale=(1.3, 0.4, 0.85), seg=8, rings=5)
    shell.sphere((1.7, -13.94, 5.4), 0.34, "#ffd166", seg=9, rings=6, glow=True)
    # 吊环桁架
    _rig_cable(shell, 3.84, 8.4, 11.6)
    shell.cyl((-5.9, 3.84, 3.86), (-5.9, 3.84, 8.4), 0.035, 0.035, "#fff3dc", seg=4)
    shell.to_object("ENV__sea_lion_theater")

    _ellipse_water(9.06, 6.16, 0, 4.0, 0.14)

    p = Part()
    _hoop(p, -5.9, 3.84, 2.7, "#ffd166")
    p.to_object("HOOP__set")
    ball = Part()
    _ball(ball)
    bo = ball.to_object("BALL__0")
    bo.location = (0, 7.3, 3.15)

    for i, (x, y, z) in enumerate([(0, 7.3, 2.82), (-4.4, 2.6, 0.0), (4.6, 3.4, 0.0)]):
        p = Part()
        sea_lion(p, 1.25)
        s = p.to_object(f"ACTOR__sealion_{i}")
        s.location = (x, y, z)
        s.rotation_euler = (0, 0, math.pi if i == 0 else 1.0 - i)

    add_empty("CAM__sea_lion_theater__seat", (0, -8.8, 2.45))
    add_empty("CAM__sea_lion_theater__overview", (-14.6, -19.4, 13.2))


# ---------------------------------------------------------------------------
# 白鲸剧场
# ---------------------------------------------------------------------------
def _crescent(p, cy=16.0, cz=4.6, radius=8.2, tube=1.15, sx=1.55, arc_deg=306.0, start_deg=-63.0, color="#f7fbff", glow=False):
    """白色新月形背景墙：从西侧地面升起、拱过北面、再落到东侧地面，环抱表演池。"""
    p.torus(
        (0, cy, cz), radius, tube, color, normal=(0, 1, 0), major=56, minor=9,
        arc=math.radians(arc_deg), start=math.radians(start_deg), scale=(sx, 1.0, 1.0), glow=glow,
    )


def _bunting(p, y, radius=14.9, z0=0.25, count=26):
    """沿弧形看台上空悬挂的彩旗串。"""
    cols = ["#ff8a7a", "#ffd166", "#6fd3c7", "#ff9ecb", "#8fb8ff", "#fff3dc"]
    p.torus((0, y, z0), radius, 0.045, "#fff3dc", normal=(0, 1, 0), major=44, minor=4, arc=math.pi)
    for k in range(count):
        a = math.pi * (k + 0.5) / count
        x = radius * math.cos(a)
        z = z0 + radius * math.sin(a) - 0.34
        p.box((x, y, z), (0.46, 0.1, 0.56), cols[k % len(cols)], rot=(0, 0, 0), bevel=0.03, seg=1)


def build_beluga_theater():
    shell = Part()
    shell.box((0, -3.0, 0.02), (37.0, 36.0, 0.3), "#f2eadf", bevel=0.2, seg=2)
    _pool_shell(shell, 0, 4.5, 10.0, 6.8)
    # 白色新月形背景墙 + 冰蓝发光内弧
    _crescent(shell, cy=16.0, cz=4.6, radius=8.2, tube=1.15, sx=1.55)
    _crescent(shell, cy=15.1, cz=4.6, radius=7.0, tube=0.24, sx=1.55, arc_deg=290.0, start_deg=-55.0, color="#8fdcff", glow=True)
    # 月尖雪花底座与顶饰珍珠
    for x, r in ((-9.2, 2.2), (0, 2.8), (9.2, 2.2)):
        shell.ico((x, 15.2, 0.3), r, "#f8fcff", scale=(1.4, 0.9, 0.62), subdiv=2, jitter=0.05, seed=71 + int(x))
    shell.sphere((0, 15.0, 13.5), 0.85, "#ffe7a8", seg=12, rings=8, glow=True)
    shell.torus((0, 15.0, 13.5), 1.25, 0.12, "#bfe8ff", normal=(0, 1, 0), major=28, minor=5)
    for k in range(7):
        a = math.pi * (0.14 + k * 0.12)
        shell.sphere((12.4 * math.cos(a), 14.8, 1.2 + 3.6 * math.sin(a)), 0.55, "#bfe8ff" if k % 2 else "#ffffff", scale=(1.2, 0.85, 1.0), seg=10, rings=6)
    # 舞台平台
    shell.box((0, 11.3, 0.5), (11.0, 3.0, 1.0), "#f7fbff", bevel=0.26, seg=2)
    shell.box((0, 10.9, 1.04), (10.0, 2.2, 0.12), "#8fd8ff", bevel=0.06, seg=1)
    shell.box((0, 9.3, 0.35), (5.8, 1.1, 0.6), "#eaf6ff", bevel=0.18, seg=2)
    for x in (-4.2, -2.1, 0, 2.1, 4.2):
        shell.sphere((x, 10.0, 1.24), 0.2, "#ffd166", seg=8, rings=5, glow=True)
    # 追光灯塔
    for side in (-1, 1):
        px, py = side * 10.8, 11.2
        shell.cyl((px, py, 0.2), (px, py, 8.6), 0.22, 0.16, "#f7fbff", seg=7)
        shell.sphere((px, py, 8.9), 0.45, "#dff4ff", seg=10, rings=6, glow=True)
        shell.torus((px, py, 8.9), 0.62, 0.1, "#8fd8ff", normal=(0, 0, 1), major=16, minor=5)
    # 看台（冰蓝 + 奶白四层）
    _stands(shell, 0, 4.5, [13.4, 15.9, 18.4, 20.9], ["#8fd8ff", "#dff4ff", "#fff3dc", "#bfe8ff"], seed=61)
    # 弧形顶棚拱架与彩旗
    for y in (-7.5, -12.5, -17.5):
        shell.torus((0, y, 0.25), 16.6, 0.42, "#8fd8ff", normal=(0, 1, 0), major=40, minor=7, arc=math.pi)
    for ang in (0.42, 0.86, 1.3, 1.74, 2.18, 2.62):
        x, z = 16.6 * math.cos(ang), 0.25 + 16.6 * math.sin(ang)
        shell.cyl((x, -7.5, z), (x, -17.5, z), 0.18, 0.18, "#dff4ff", seg=6)
    _bunting(shell, -10.0, 14.9)
    _bunting(shell, -15.0, 14.9)
    # 入口门廊
    for side in (-1, 1):
        shell.cyl((side * 3.4, -14.8, 0.15), (side * 3.4, -14.8, 4.6), 0.3, 0.26, "#8fd8ff", seg=9)
        shell.sphere((side * 3.4, -14.8, 4.8), 0.4, "#ffd166", seg=9, rings=6, glow=True)
    shell.torus((0, -14.8, 4.6), 3.4, 0.3, "#8fd8ff", normal=(0, 1, 0), major=28, minor=7, arc=math.pi)
    shell.box((0, -14.85, 5.75), (7.2, 0.5, 1.5), "#f7fbff", bevel=0.34, seg=2)
    # 招牌上的小白鲸剪影
    shell.sphere((-1.6, -15.14, 5.78), 0.5, "#8fd8ff", scale=(1.5, 0.35, 0.72), seg=12, rings=7)
    shell.sphere((-0.72, -15.16, 5.9), 0.3, "#8fd8ff", scale=(0.95, 0.35, 0.85), seg=10, rings=6)
    shell.sphere((1.7, -15.14, 5.75), 0.32, "#ffd166", scale=(1.3, 0.4, 0.85), seg=10, rings=7, glow=True)
    shell.sphere((2.6, -15.14, 5.75), 0.26, "#6fd3c7", scale=(1.3, 0.4, 0.85), seg=10, rings=7)
    # 吊环桁架与吊环
    _rig_cable(shell, 4.3)
    for hx, hz in ((-3.2, 3.1), (3.2, 3.4)):
        shell.cyl((hx, 4.3, hz+1.15), (hx, 4.3, 9.2), 0.035, 0.035, "#fff3dc", seg=4)
    # 看台前花坛（白 / 冰蓝 / 粉）
    for i in range(14):
        a = math.radians(206 + i * 9.8)
        col = ["#ffffff", "#8fd8ff", "#ff9ecb"][i % 3]
        shell.sphere((11.9 * math.cos(a), 4.5 + 11.9 * math.sin(a), 0.28), 0.48, col, scale=(1.2, 1.0, 0.7), seg=8, rings=5)
    shell.to_object("ENV__beluga_theater")

    _ellipse_water(9.86, 6.66, 0, 4.5, 0.14)

    p = Part()
    _hoop(p, -3.2, 4.3, 3.1, "#8fd8ff")
    _hoop(p, 3.2, 4.3, 3.4, "#ffd166")
    p.to_object("HOOP__set")

    for i, (x, y) in enumerate([(-5.8, 2.2), (-2.0, 8.4), (3.0, 3.4), (6.6, 7.0)]):
        p = Part()
        beluga(p, 1.05)
        d = p.to_object(f"ACTOR__beluga_{i}")
        d.location = (x, y, -0.95)
        d.rotation_euler = (0, 0, 1.1 + i * 0.8)

    add_empty("CAM__beluga_theater__seat", (0, -9.7, 2.55))
    add_empty("CAM__beluga_theater__overview", (0, -24.0, 15.5))


def build_all(out_dir):
    import os

    reset_scene()
    build_dolphin_theater()
    export_glb(os.path.join(out_dir, "dolphin_theater.glb"), draco=True)

    reset_scene()
    build_sea_lion_theater()
    export_glb(os.path.join(out_dir, "sea_lion_theater.glb"), draco=True)

    reset_scene()
    build_beluga_theater()
    export_glb(os.path.join(out_dir, "beluga_theater.glb"), draco=True)