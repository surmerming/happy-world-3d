"""欢乐天地：剧场演出内部场景包（海豚剧场 dolphin_theater.glb / 海狮剧场 sea_lion_theater.glb / 白鲸剧场 beluga_theater.glb）。"""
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


def _pool_shell(p, cx, cy, rx, ry, dome=False):
    # A continuous deck with an open well. The former solid apron crossed
    # every dive. Keep the inner edge underneath the rounded coping.
    ice = dome
    top = .01 if ice else .17
    rings = [[], [], []]
    for i in range(96):
        a = tau*i/96
        u, v = math.cos(a), math.sin(a)
        if ice:
            x, y = 24.2*u, 24.2*v
        else:
            # Sample each side separately so all four corners are present.
            r = (18.5 if rx == 10 else 17.5)
            x, y = r*u/max(abs(u),abs(v)), -3+(r-.5)*v/max(abs(u),abs(v))
        for ring, pt in zip(rings, [(x,y,top), (cx+rx*u,cy+ry*v,top), (cx+rx*u,cy+ry*v,-5.3)]):
            ring.append(p.bm.verts.new(pt))
    for k, color in enumerate(("#447caa" if ice else "#f6ecd6", "#2a7fa8")):
        outer, inner = rings[k:k+2]
        for i in range(96):
            p.paint([p.bm.faces.new((outer[i-1],outer[i],inner[i],inner[i-1]))],color)
    p.paint([p.bm.faces.new(rings[2])],"#3591ba")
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


def _hoop(p, x, y, z, color="#ffd166", radius=1.15):
    p.torus((x, y, z), radius, 0.14, color, normal=(0, 1, 0), major=26, minor=6)
    for k in range(10):
        a = tau * k / 10
        p.sphere((x + (radius+.1) * math.cos(a), y, z + (radius+.1) * math.sin(a)), 0.09, "#ff8a7a" if k % 2 else "#fff3dc", seg=6, rings=4, glow=k % 2 == 0)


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
    shell.box((0, 13.65, 0.5), (12.0, 3.2, 1.0), "#fff6e4", bevel=0.26, seg=2)
    shell.box((0, 13.25, 1.04), (11.2, 2.4, 0.12), "#6fd3c7", bevel=0.06, seg=1)
    shell.box((0, 11.65, 0.35), (6.4, 1.2, 0.6), "#fff3dc", bevel=0.18, seg=2)
    for x in (-4.6, -2.3, 0, 2.3, 4.6):
        shell.sphere((x, 12.45, 1.22), 0.2, "#ffd166", seg=8, rings=5, glow=True)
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
    _pool_shell(shell, 0, 4.0, 9.2, 6.3)
    # 假山舞台与台顶
    shell.ico((-2.6, 7.4, 0.55), 1.0, "#9aa9b6", scale=(2.45, 1.64, 1.7), subdiv=2, jitter=0.07, seed=21)
    shell.ico((2.4, 7.6, 0.45), 1.0, "#8b9aa8", scale=(2.45, 1.68, 1.4), subdiv=2, jitter=0.06, seed=22)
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
    _hoop(p, -5.1, 3.0, 2.7, "#ffd166", radius=1.46)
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
def _ice_cliff(p, x, y, width, height, seed):
    """Split the cliff into slanted blue faces and a broken snow cap."""
    rng = random.Random(seed)
    rings = []
    lean = rng.uniform(-.42, .42)
    for z, radius in ((0, 1), (.79, .82), (.9, .8), (1, .54)):
        row = []
        for i in range(7):
            a = tau * i / 7
            r = width * radius * rng.uniform(.85, 1.12)
            row.append(p.bm.verts.new((x + lean*width*z + r*math.cos(a),
                                       y + .78*r*math.sin(a),
                                       height*z*(1 + .12*math.cos(a) + rng.uniform(-.04,.04)))))
        rings.append(row)
    for k, (lower, upper) in enumerate(zip(rings, rings[1:])):
        for i in range(7):
            a,b,c,d = lower[i-1], lower[i], upper[i], upper[i-1]
            palette = (("#4169ad","#539ed3","#84d9ef","#658bd0"),
                       ("#97e6ff","#b9f6ff"), ("#ddfbff","#f4fcff"))[k]
            for tri in ((a,b,c),(a,c,d)):
                p.paint([p.bm.faces.new(tri)], rng.choice(palette))
    p.paint([p.bm.faces.new(rings[-1])], "#f6ffff")


def _ice_dome():
    from pavilion import rib
    p = Part()
    # Outside and inside have separate colours and opposite normals.
    profile = [(24,0),(24,7),(21,13),(15,17),(8,19),(0,20)]
    def point(i,k,inset=0):
        r,h = profile[k]
        a = tau*(i+.5*(k%2))/32
        return max(0,r-inset)*math.sin(a), -max(0,r-inset)*math.cos(a), h-inset
    for i in range(32):
        for k in range(5):
            for inset in (0,.24):
                a,b,c,d = [point(j,l,inset) for j,l in ((i,k),(i+1,k),(i+1,k+1),(i,k+1))]
                faces = [(a,b,c)] if k==4 else [(a,b,c),(a,c,d)]
                for j,face in enumerate(faces):
                    palette = ("#122458","#1a3266","#222e67") if inset else (
                        ("#23689d","#369aca","#66bcdc") if k==0 else ("#c7eeff","#f9ffff","#93ceee"))
                    verts = [p.bm.verts.new(v) for v in face]
                    p.paint([p.bm.faces.new(verts[::-1] if inset else verts)], palette[(i+k+j)%3])
            if i%2==0:
                p.cyl(point(i,k,.36),point(i,k+1,.36),.12,.12,"#5473ab",seg=6)
        for k in (1,2,3,4):
            p.cyl(point(i,k,.4),point(i+1,k,.4),.068,.068,"#91eaff",seg=6,glow=True)
            if k==2:
                p.sphere(point(i,k,.55),.19,"#c2ffff",glow=True,seg=8,rings=5)
    for r,h in ((24,7),(15,17),(8,19)):
        p.torus((0,0,h),r,.21,"#efffff",major=64,minor=6)
    # Glacier entrance with a breaching beluga above the doors.
    p.box((0,-24,2.6),(10,1.2,5.2),"#16396a",bevel=.4)
    for i in range(-3,4):
        p.box((i*1.28,-24.66,2.32),(1.16,.12,4.45),"#60c6de",bevel=.04)
    for side in (-1,1):
        for j,h in enumerate((8,11,6,4)):
            _ice_cliff(p,side*(6+2.6*j),-23+j*1.12,2.2,h,52+j+side)
    rib(p,lambda t: (5.8*math.cos(t*math.pi),-24.9,4.6+3.4*math.sin(t*math.pi)),"#e0ffff",.44,24)
    p.to_object("ENV__ice_dome")
    mascot = Part()
    beluga(mascot, 3.1)
    whale = mascot.to_object("ENV__beluga_sculpture")
    whale.location = (0,-24,9.4)
    whale.rotation_euler = (.48,0,1.35)


def build_beluga_theater():
    _ice_dome()
    shell = Part()
    _pool_shell(shell, 0, 4.5, 10.0, 6.8, dome=True)
    for side in (-1,1):
        for j,(x,y,w,h) in enumerate(((16,8,4,10),(13,12,3.6,12),(10,14,3,7),
                                      (8,14,2.4,4),(14,6,3,5),(11,9,2,3),
                                      (18,1,3,7),(15,2,2.7,3),(6,15,2,2.6))):
            _ice_cliff(shell,side*x,y,w,h*(1+.12*side*math.cos(j)),73+j+side*17)
    for i in range(-4,5):
        _ice_cliff(shell,i*1.6,15,1.6,1.5+.6*math.sin(i*4),91+i)
    ellipse_disc(shell,0,13.7,0,6.85,2.38,.37,"#25518b",seg=48)
    for z,w,d,col in ((.35,7,2.45,"#3973bf"),(.68,6.9,2.4,"#7feaff"),(.85,6.8,2.35,"#daf6ff")):
        ellipse_disc(shell,0,13.7,z,w,d,.32,col,top_color=col,seg=48)
    _stands(shell,0,4.5,[13.4,15.9,18.4,20.9,23.4,25.9],
            ["#2862a6","#428dc2","#75c5e6"],span_deg=126,seed=61)
    shell.to_object("ENV__beluga_theater")
    _ellipse_water(9.86, 6.66, 0, 4.5, 0.14)
    p = Part()
    for x,z,color in ((-3.2,3.1,"#8fd8ff"),(3.2,3.4,"#ffd166")):
        _hoop(p,x,4.3,z,color)
        p.cyl((x,4.3,z+1.15),(x,4.3,19),.026,.026,"#91b6d7",seg=5)
    p.to_object("HOOP__set")

    for i, (x, y) in enumerate([(-5.8, 2.2), (-2.0, 8.4), (3.0, 3.4), (6.6, 7.0)]):
        p = Part()
        beluga(p, 1.05)
        d = p.to_object(f"ACTOR__beluga_{i}")
        d.location = (x, y, -0.95)
        d.rotation_euler = (0, 0, 1.1 + i * 0.8)

    add_empty("CAM__beluga_theater__seat", (0, -9.7, 2.55))
    add_empty("CAM__beluga_theater__overview", (0, -16.0, 11.5))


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
