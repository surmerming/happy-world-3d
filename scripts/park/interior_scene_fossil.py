"""欢乐天地：恐龙考古沙地内部场景（fossil_dig.glb）。

红色遮阳棚下的沙坑：半埋的白色恐龙骨架、可刷开的沙堆、考古工具桶与告示牌。
"""
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc

tau = math.tau
BONE = "#fff8ea"


def _bone_leg(p, x, y, side, front=True):
    y0 = y + side * 0.7
    if front:
        pts = [(x, y0, 1.5), (x + 0.5, y0 + side * 0.25, 0.95), (x + 1.25, y0 + side * 0.5, 0.52)]
    else:
        pts = [(x - 0.2, y0, 1.7), (x - 0.9, y0 + side * 0.3, 1.15), (x - 0.6, y0 + side * 0.55, 0.52)]
    for i in range(len(pts) - 1):
        p.cyl(pts[i], pts[i + 1], 0.2, 0.16, BONE, seg=8)
        p.sphere(pts[i], 0.24, BONE, seg=9, rings=6)
    p.sphere(pts[-1], 0.22, BONE, scale=(1.2, 1.0, 0.7), seg=9, rings=6)


def _brush(p, x, y, z, yaw, col="#ffd166"):
    c, s = math.cos(yaw), math.sin(yaw)
    p.cyl((x, y, z), (x + 0.7 * c, y + 0.7 * s, z + 0.35), 0.045, 0.04, "#d2a878", seg=5)
    p.box((x + 0.82 * c, y + 0.82 * s, z + 0.4), (0.26, 0.14, 0.16), col, rot=(0, 0, yaw + 0.5), bevel=0.04, seg=1)


def build_fossil_dig():
    # 沙地与沙坑起伏
    ground = Part()
    ground.box((0, 0, 0.04), (32.0, 34.0, 0.2), "#f0d79c", bevel=0.2, seg=2)
    ellipse_disc(ground, 0, 0.5, 0.13, 13.6, 9.6, 0.06, "#e5c184", top_color="#e8c68c", seg=48)
    rng = random.Random(21)
    for _ in range(14):
        a = rng.uniform(0, tau)
        r = rng.uniform(8.6, 14.6)
        ground.sphere((r * math.cos(a), r * math.sin(a) * 0.82, 0.14), rng.uniform(0.5, 1.05), "#e8c382", scale=(1.4, 1.0, 0.3), seg=10, rings=6)
    ground.to_object("ENV__fossil_ground")

    # 红色遮阳棚
    canopy = Part()
    for sx, sy in [(-12.2, -6.7), (12.2, -6.7), (-12.2, 8.1), (12.2, 8.1)]:
        canopy.cyl((sx, sy, 0.12), (sx, sy, 5.75), 0.32, 0.26, "#8d6c4b", seg=9)
        canopy.sphere((sx, sy, 0.5), 0.42, "#c9a27a", seg=9, rings=6)
    import pavilion
    # Double-sided roof with a raised ridge and timber trusses.
    for i in range(12):
        def roof(s,t):
            return (-13.2+2.2*(i+s),.7+16.4*(t-.5),5.71+2.52*(1-abs(2*t-1))-.22*math.sin(math.pi*s))
        col="#ac5036" if i%2 else "#eeb464"
        pavilion.panel(canopy,roof,col)
        pavilion.panel(canopy,lambda s,t:(*roof(s,t)[:2],roof(s,t)[2]-.09),"#e1b47f",reverse=True)
        pavilion.rib(canopy,lambda t:roof(0,t),"#634432",.096)
    for y in (-6.7,8.1):
        canopy.box((0,y,5.62),(26.5,.35,.38),"#634432",bevel=.055)
        for side in (-1,1):
            canopy.cyl((side*12.2,y,3.44),(side*10,y,5.6),.15,.15,"#82512f")
    canopy.box((0,.7,8.15),(26.6,.41,.36),"#643c27",bevel=.086)
    for side in (-1, 1):
        canopy.cyl((side * 2.6, -7.7, 4.9), (side * 2.6, -7.7, 5.7), 0.05, 0.05, "#fff3dc", seg=4)
    canopy.box((0, -7.76, 4.5), (6.0, 0.34, 1.4), "#fff6e4", bevel=0.26, seg=2)
    canopy.sphere((-1.7, -7.98, 4.5), 0.38, "#f0c98a", scale=(1.4, 0.4, 0.5), seg=10, rings=6)
    canopy.sphere((0.0, -7.98, 4.5), 0.38, "#ffd166", scale=(1.4, 0.4, 0.5), seg=10, rings=6, glow=True)
    canopy.sphere((1.7, -7.98, 4.5), 0.38, "#6fd3c7", scale=(1.4, 0.4, 0.5), seg=10, rings=6)
    canopy.to_object("ENV__fossil_canopy")

    # 恐龙骨架（身体）
    dino = Part()
    cy = 1.0
    def spine(t):
        return (-6.4+t*12.6,cy+.42*math.sin(t*math.pi),1.13+1.59*math.sin(t*math.pi)+1.33*t**5)
    for i in range(25):
        t=i/24
        pos=spine(t)
        dino.sphere(pos,.248,BONE,scale=(1.22,.9,.87),seg=10,rings=7)
        if i:
            dino.cyl(spine((i-1)/24),pos,.136,.136,BONE,seg=8)
        if 4<i<20:
            dino.cyl(pos,(pos[0]-.13,pos[1],pos[2]+.44),.1,.044,BONE,seg=6)
    for i in range(11):
        x,y,z=spine(.244+i*.052)
        r=.76+.45*math.sin(math.pi*i/10)
        for side in (-1,1):
            def rib(t):
                return x-.36*t,y+side*r*math.sin(2.64*t),z-r*(1-math.cos(2.64*t))*.81
            pavilion.rib(dino,rib,BONE,.093,12)
    for side in (-1,1):
        for t in (.27,.76):
            x,y,z=spine(t)
            dino.cyl((x,y,z),(x,cy+side*.72,1.56),.22,.27,BONE)
    for side in (-1, 1):
        _bone_leg(dino, 3.2, cy, side, True)
        _bone_leg(dino, -2.8, cy, side, False)
    for k, (nx, nz) in enumerate([(6.25, 2.75), (6.75, 3.25), (7.2, 3.7)]):
        dino.sphere((nx, cy + 0.1, nz), 0.5 - k * 0.03, BONE, seg=10, rings=7)
    # 半埋的沙堆
    for x, y, r in [(-4.8, cy - 1.3, 1.2), (-2.2, cy + 1.35, 1.15), (2.0, cy - 1.35, 1.1), (4.4, cy + 1.3, 1.0)]:
        dino.ico((x, y, 0.48), r, "#e8c382", scale=(1.5, 0.9, 0.45), subdiv=1, jitter=0.1, seed=int(x * 3 + 9))
    dino.to_object("ENV__fossil_dino")

    # 头骨（独立节点，Three 端轻轻点头）
    skull = Part()
    skull.sphere((0, 0, 0), 0.88, BONE, scale=(1.15, 0.86, 0.82), seg=16, rings=10)
    skull.sphere((0.85, 0, -0.18), 0.6, BONE, scale=(1.65, 0.78, 0.66), seg=14, rings=9)
    skull.sphere((0.95, 0, -0.52), 0.52, BONE, scale=(1.5, 0.72, 0.32), seg=12, rings=7)
    for side in (-1, 1):
        skull.sphere((0.2, side * 0.7, 0.14), 0.26, "#3b3b4f", seg=9, rings=6)
        skull.sphere((0.18, side * 0.5, 0.54), 0.2, BONE, seg=8, rings=6)
        skull.sphere((1.42, side * 0.26, -0.08), 0.09, "#3b3b4f", scale=(1, 0.7, 0.8), seg=7, rings=5)
        for k in range(4):
            skull.cyl((0.82 + k * 0.26, side * 0.3, -0.4), (0.84 + k * 0.26, side * 0.3, -0.66), 0.07, 0.02, "#ffffff", seg=5)
    skull.to_object("ENV__fossil_skull").location = (7.45, cy + 0.12, 4.0)

    # 尾椎（独立节点，Three 端轻轻摆动）
    tail = Part()
    pts = [(-0.3, 0, 0), (-1.1, 0.15, -0.16), (-1.9, 0.4, -0.34), (-2.7, 0.72, -0.5), (-3.5, 1.05, -0.66), (-4.2, 1.4, -0.8)]
    for i, (lx, ly, lz) in enumerate(pts):
        if i: tail.cyl(pts[i-1],pts[i],.23-i*.029,.2-i*.028,BONE,seg=8)
        tail.sphere((lx, ly, lz), 0.42 - i * 0.052, BONE, scale=(1.25, 0.95, 0.9), seg=9, rings=6)
    tail.to_object("ENV__fossil_tail").location = (-6.25, cy, 1.15)

    # 考古工具：刷子桶、铲子与告示牌
    tools = Part()
    bx, by = 9.9, -5.8
    tools.cyl((bx, by, 0.2), (bx, by, 1.22), 0.66, 0.76, "#6fd3c7", seg=16)
    tools.torus((bx, by, 1.22), 0.74, 0.1, "#fff6e4", normal=(0, 0, 1), major=20, minor=6)
    tools.torus((bx, by, 1.32), 0.62, 0.06, "#fff6e4", normal=(0, 1, 0), major=18, minor=5, arc=math.pi)
    for k, yaw in enumerate([0.3, 1.1, 2.0, 2.8]):
        _brush(tools, bx - 0.2 + k * 0.14, by - 0.12 + (k % 2) * 0.16, 1.0, yaw, "#ffd166" if k % 2 else "#ff9ecb")
    sx, sy = bx - 1.7, by - 0.3
    tools.cyl((sx, sy, 0.3), (sx + 0.75, sy + 0.25, 2.0), 0.075, 0.06, "#d2a878", seg=6)
    tools.box((sx - 0.1, sy - 0.04, 0.34), (0.66, 0.5, 0.12), "#8fb8ff", rot=(0, 0.3, 0.26), bevel=0.05, seg=1)
    bx2, by2 = -10.6, -5.6
    tools.cyl((bx2, by2, 0.2), (bx2, by2, 1.16), 0.6, 0.7, "#ff8a7a", seg=16)
    tools.torus((bx2, by2, 1.16), 0.68, 0.09, "#fff6e4", normal=(0, 0, 1), major=20, minor=6)
    for k, yaw in enumerate([0.5, 1.5, 2.5]):
        _brush(tools, bx2 - 0.25 + k * 0.2, by2 - 0.05, 0.95, yaw, "#6fd3c7" if k % 2 else "#ffd166")
    # 告示牌
    px, py = -10.4, 5.8
    tools.cyl((px, py, 0.12), (px, py, 3.0), 0.15, 0.12, "#8d6c4b", seg=7)
    tools.box((px, py - 0.14, 3.1), (4.0, 0.36, 1.55), "#ffd166", bevel=0.26, seg=2)
    tools.sphere((px - 0.7, py - 0.36, 3.1), 0.34, "#fff8ea", scale=(1.5, 0.4, 0.62), seg=10, rings=6)
    tools.sphere((px + 0.55, py - 0.36, 3.1), 0.34, "#e8604c", scale=(1.2, 0.4, 1.2), seg=10, rings=6)
    # 沙坑小旗
    for k, (fx, fy) in enumerate([(-7.4, -3.6), (7.2, -3.4), (-7.4, 5.4), (7.2, 5.2)]):
        tools.cyl((fx, fy, 0.2), (fx, fy, 1.9), 0.06, 0.05, "#fff4e4", seg=5)
        tools.box((fx + 0.38, fy, 1.76), (0.72, 0.07, 0.46), ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff"][k], bevel=0.04, seg=1)
    tools.to_object("ENV__fossil_tools")

    # 沙坑寻宝小化石
    find = Part()
    fx, fy = -8.8, -4.4
    find.ico((fx, fy, 0.28), 1.55, "#e8c382", scale=(1.35, 1.0, 0.42), subdiv=2, jitter=0.09, seed=77)
    for k, (ox, oy, oz, yaw) in enumerate([(-0.45, 0.15, 0.56, 0.5), (0.15, -0.22, 0.58, -0.4), (0.5, 0.25, 0.54, 1.2)]):
        find.cyl((fx + ox, fy + oy, oz), (fx + ox + 0.72 * math.cos(yaw), fy + oy + 0.52 * math.sin(yaw), oz + 0.05), 0.12, 0.09, BONE, seg=7)
        find.sphere((fx + ox, fy + oy, oz), 0.15, BONE, seg=8, rings=6)
        find.sphere((fx + ox + 0.72 * math.cos(yaw), fy + oy + 0.52 * math.sin(yaw), oz + 0.05), 0.13, BONE, seg=8, rings=6)
    find.sphere((fx - 0.1, fy - 0.5, 0.66), 0.28, "#ffd166", seg=10, rings=7, glow=True)
    find.to_object("ENV__fossil_find")

    # 灌木、石块与灯笼串
    deco = Part()
    for mx, my, mr, sd in [(-5.6, -9.8, 0.95, 21), (5.9, -9.4, 0.85, 22), (-2.0, -11.2, 0.62, 23), (3.4, -11.6, 0.7, 24)]:
        deco.ico((mx, my, 0.2), mr, "#e8c382", scale=(1.5, 1.0, 0.34), subdiv=1, jitter=0.1, seed=sd)
    for x, y, r, sd in [(-14.2, -7.2, 1.4, 3), (14.0, 6.6, 1.5, 4), (-14.4, 7.2, 1.3, 5), (14.2, -7.4, 1.2, 6), (4.6, 10.6, 1.1, 7), (-4.8, 10.8, 1.15, 8)]:
        deco.ico((x, y, 0.6), r, "#7fb86a", scale=(1.25, 1.0, 0.72), subdiv=2, jitter=0.12, seed=sd)
    for k in range(8):
        lx = -10.5 + k * 3.0
        lx = max(-11.4, min(11.4, lx))
        deco.sphere((lx, -5.2, 5.1), 0.26, "#ffe7a8", seg=9, rings=6, glow=True)
        deco.cyl((lx, -5.2, 5.35), (lx, -5.2, 5.7), 0.03, 0.03, "#fff3dc", seg=4)
    deco.to_object("ENV__fossil_deco")

    # 讲解点
    for name, (x, y, z) in {
        "skeleton": (0.0, 0.1, 3.8),
        "skull": (7.5, 0.7, 5.1),
        "tools": (9.9, -6.2, 2.3),
        "treasure": (-8.8, -4.8, 1.8),
        "canopy": (0.0, -1.0, 6.7),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    add_empty("CAM__fossil_dig__entry", (0.0, -15.2, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_fossil_dig()
    export_glb(os.path.join(out_dir, "fossil_dig.glb"), draco=True)