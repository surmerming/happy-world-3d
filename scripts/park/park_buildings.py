"""欢乐天地：入口大门、中心演艺湖舞台、萌宠牧场（外景壳体）。"""
import math

from park_lib import Part


# ---------------------------------------------------------------------------
# 欢乐大门（南侧入口）
# ---------------------------------------------------------------------------
def build_gate(cx=0.0, cy=-131.0):
    part = Part()
    # 入口广场
    part.box((cx, cy, 0.12), (48.0, 20.0, 0.24), "#f6ecd6", bevel=0.12, seg=2)
    part.box((cx, cy - 13.5, 0.08), (30.0, 5.0, 0.16), "#ffe4b8", bevel=0.1, seg=2)
    # 双塔
    for side in (-1, 1):
        tx = cx + side * 17.0
        part.box((tx, cy, 7.6), (8.6, 8.6, 15.2), "#ff8a7a", bevel=1.3, seg=3)
        for band_z, col in ((3.0, "#fff3dc"), (9.2, "#fff3dc"), (13.6, "#ffd166")):
            part.box((tx, cy, band_z), (9.0, 9.0, 1.05), col, bevel=1.15, seg=2)
        # 塔顶锥形屋顶 + 球饰 + 旗
        part.cyl((tx, cy, 15.2), (tx, cy, 20.4), 5.4, 0.5, "#6fd3c7", seg=14)
        part.torus((tx, cy, 15.3), 5.2, 0.42, "#fff3dc", normal=(0, 0, 1), major=28, minor=6)
        part.sphere((tx, cy, 20.9), 0.9, "#ffd166", seg=12, rings=8)
        part.cyl((tx, cy, 21.6), (tx, cy, 25.6), 0.12, 0.08, "#fff4e4", seg=6)
        part.box((tx + 1.5, cy, 24.6), (3.0, 0.14, 1.7), "#ffd166" if side < 0 else "#6fd3c7", bevel=0.06, seg=1)
        # 圆窗（发光）
        part.sphere((tx, cy - 4.45, 10.8), 1.5, "#ffe7a8", scale=(1, 0.3, 1), seg=14, rings=8, glow=True)
        part.torus((tx, cy - 4.55, 10.8), 1.55, 0.22, "#fff3dc", normal=(0, 1, 0), major=20, minor=6)
        # 塔前花箱
        part.box((tx, cy - 5.6, 1.0), (6.4, 1.5, 1.4), "#fff3dc", bevel=0.3, seg=2)
        for k in range(3):
            part.sphere((tx - 1.9 + k * 1.9, cy - 5.7, 2.1), 0.85, "#7fd07c" if k != 1 else "#ff9ecb", seg=10, rings=7)
        # 气球束
        for k, (bx, bz, col) in enumerate([(-1.4, 19.6, "#ffd166"), (0.2, 21.2, "#ff9ecb"), (1.5, 19.9, "#8fb8ff")]):
            px = tx + side * (3.0 + k * 0.4) + bx * 0.6
            part.cyl((px + 0.4, cy + 0.6, 14.6), (px, cy + 0.2, bz), 0.035, 0.035, "#fff4e4", seg=4)
            part.sphere((px, cy + 0.2, bz + 1.0), 1.25, col, scale=(1, 1, 1.2), seg=12, rings=8)
    # 彩虹拱门（双层拱）
    part.torus((cx, cy, 15.6), 12.8, 1.3, "#ffd166", normal=(0, 1, 0), major=36, minor=8, arc=math.pi)
    part.torus((cx, cy, 15.6), 10.4, 0.72, "#ff9ecb", normal=(0, 1, 0), major=32, minor=7, arc=math.pi)
    # 拱顶太阳徽章
    part.sphere((cx, cy - 1.1, 29.3), 2.3, "#ffb347", seg=16, rings=10, glow=True)
    part.sphere((cx, cy - 1.8, 29.3), 1.55, "#ffe28a", seg=14, rings=9, glow=True)
    for i in range(10):
        a = math.tau * i / 10
        part.box((cx + 3.05 * math.cos(a), cy - 1.0, 29.3 + 3.05 * math.sin(a)), (0.75, 0.35, 1.05), "#ffcf5c",
                 rot=(0, math.pi / 2 - a, 0), bevel=0.12, seg=1, glow=True)
    # 欢迎牌
    part.box((cx, cy - 4.6, 21.2), (13.5, 0.55, 2.5), "#fff6e4", bevel=0.35, seg=2)
    for i in range(5):
        part.sphere((cx - 4.8 + i * 2.4, cy - 4.95, 21.2), 0.62, ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb"][i], seg=10, rings=7)
    # 售票亭
    for side in (-1, 1):
        kx = cx + side * 10.2
        ky = cy - 8.4
        part.cyl((kx, ky, 0.3), (kx, ky, 3.0), 1.7, 1.7, "#fff3dc", seg=14)
        part.torus((kx, ky, 3.05), 1.8, 0.62, "#ff8a7a", normal=(0, 0, 1), major=20, minor=8)
        part.sphere((kx, ky, 3.7), 1.35, "#ffd166", seg=12, rings=8)
        part.box((kx, ky - 1.66, 1.9), (1.7, 0.2, 0.9), "#ffe7a8", bevel=0.1, seg=1, glow=True)
    # 中心大街两侧花箱（对照设计图的花街氛围）
    for side in (-1, 1):
        for i in range(5):
            py = -116.0 + i * 11.5
            px = side * 9.4
            part.box((px, py, 0.62), (3.0, 1.25, 1.0), "#fff3dc", bevel=0.28, seg=2)
            part.box((px, py, 1.16), (2.5, 0.9, 0.28), "#7fd07c", bevel=0.1, seg=1)
            for k, col in enumerate(["#ff8a7a", "#ffd166", "#ff9ecb", "#8fb8ff"]):
                part.sphere((px - 0.84 + k * 0.56, py, 1.42), 0.34, col, seg=8, rings=6)
    return part.to_object("POI__gate")


# ---------------------------------------------------------------------------
# 中心演艺湖 · 湖心舞台
# ---------------------------------------------------------------------------
def build_center_lake(cx=0.0, cy=12.0):
    part = Part()
    base_z = 0.35
    # 湖心圆台
    part.cyl((cx, cy, base_z - 0.2), (cx, cy, base_z + 0.5), 10.8, 10.5, "#f6ecd4", seg=36)
    part.torus((cx, cy, base_z + 0.5), 10.35, 0.3, "#ff8a7a", normal=(0, 0, 1), major=40, minor=6)
    # 舞台
    stage_z = base_z + 0.5
    part.cyl((cx, cy, stage_z), (cx, cy, stage_z + 0.8), 6.4, 6.1, "#ffe4b8", seg=32)
    part.torus((cx, cy, stage_z + 0.8), 6.1, 0.24, "#ffd166", normal=(0, 0, 1), major=32, minor=6)
    # 扇形贝壳背景（舞台北侧）
    shell_cols = ["#ff9ecb", "#ffd166", "#ff8a7a", "#ffd166", "#ff9ecb"]
    for i in range(-2, 3):
        part.sphere((cx + i * 2.3, cy + 7.0 - abs(i) * 0.4, 4.9 - abs(i) * 0.28), 1.0, shell_cols[i + 2],
                    scale=(2.3, 0.8, 6.3), rot=(0, -i * 0.34, 0), seg=16, rings=10)
    part.sphere((cx, cy + 7.9, 5.3), 1.0, "#fff3dc", scale=(1.7, 0.72, 5.2), seg=14, rings=9)
    # 彩虹拱
    part.torus((cx, cy + 1.2, stage_z + 0.3), 9.3, 0.34, "#ffd166", normal=(0, 1, 0), major=32, minor=6, arc=math.pi)
    part.torus((cx, cy + 1.2, stage_z + 0.3), 8.25, 0.26, "#6fd3c7", normal=(0, 1, 0), major=28, minor=6, arc=math.pi)
    # 顶部星饰
    part.sphere((cx, cy + 8.7, 11.8), 1.15, "#ffe28a", seg=14, rings=9, glow=True)
    part.cyl((cx, cy + 8.7, 9.8), (cx, cy + 8.7, 10.9), 0.18, 0.13, "#fff4e4", seg=6)
    # 音响塔
    for side in (-1, 1):
        sx, sy = cx + side * 8.9, cy - 2.2
        part.box((sx, sy, 2.7), (1.55, 1.55, 4.0), "#6c6fa8", bevel=0.3, seg=2)
        part.sphere((sx, sy - 0.8, 3.5), 0.5, "#ffe7a8", scale=(1, 0.35, 1), seg=10, rings=7, glow=True)
        part.sphere((sx, sy - 0.8, 2.1), 0.66, "#ffe7a8", scale=(1, 0.35, 1), seg=10, rings=7, glow=True)
        part.cyl((sx, sy, 4.8), (sx, sy, 6.3), 0.11, 0.09, "#fff4e4", seg=6)
        part.sphere((sx, sy, 6.65), 0.45, "#ffd166", seg=10, rings=7, glow=True)
    # 舞台灯柱
    for i in range(6):
        a = math.pi * (0.12 + i * 0.152)
        px, py = cx + 9.8 * math.cos(a), cy + 9.8 * math.sin(a) + 0.9
        part.cyl((px, py, stage_z + 0.2), (px, py, stage_z + 3.0), 0.12, 0.1, "#fff4e4", seg=6)
        part.sphere((px, py, stage_z + 3.25), 0.34, "#ffe7a8", seg=10, rings=7, glow=True)
    # 湖面喷泉底座水环（外环 + 内环，与 Three.js 粒子喷泉位置对应）
    for rr in (14.2, 7.2, 1.0):
        part.torus((cx, cy, -0.28), rr, 0.16 if rr > 2 else 0.34, "#eefcff", normal=(0, 0, 1), major=56, minor=6)
    return part.to_object("POI__center_lake")


# ---------------------------------------------------------------------------
# 萌宠牧场
# ---------------------------------------------------------------------------
def _sheep(part, x, y, yaw, wool="#fff7ea", face="#5b4b45", scale=1.0):
    c, s = math.cos(yaw), math.sin(yaw)
    def P(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, lz)

    part.sphere(P(0, 0, 1.35 * scale), 1.0, wool, scale=(1.45 * scale, 0.85 * scale, 0.82 * scale), rot=(0, 0, yaw), seg=14, rings=9)
    part.sphere(P(1.32 * scale, 0, 1.62 * scale), 0.44 * scale, face, scale=(1.15, 0.8, 0.95), rot=(0, 0, yaw), seg=12, rings=8)
    part.sphere(P(1.72 * scale, 0, 1.44 * scale), 0.3 * scale, wool, scale=(0.7, 1.2, 0.85), rot=(0, 0, yaw), seg=10, rings=7)
    for sx in (-0.72, 0.72):
        for sy in (-0.34, 0.34):
            part.cyl(P(sx * scale, sy * scale, 0.0), P(sx * scale, sy * scale, 0.95 * scale), 0.13 * scale, 0.11 * scale, face, seg=6)
    part.sphere(P(-1.5 * scale, 0, 1.55 * scale), 0.3 * scale, wool, seg=8, rings=6)


def _alpaca(part, x, y, yaw, color="#f0d2a8"):
    c, s = math.cos(yaw), math.sin(yaw)
    def P(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, lz)

    part.sphere(P(0, 0, 1.85), 1.0, color, scale=(1.3, 0.72, 0.78), rot=(0, 0, yaw), seg=14, rings=9)
    part.cyl(P(0.95, 0, 2.2), P(1.3, 0, 3.75), 0.4, 0.3, color, seg=10)
    part.sphere(P(1.42, 0, 3.95), 0.44, color, scale=(1.25, 0.78, 0.9), rot=(0, 0, yaw), seg=12, rings=8)
    for ear in (-0.22, 0.22):
        part.cyl(P(1.3, ear, 4.25), P(1.25, ear * 1.2, 4.85), 0.09, 0.03, color, seg=6)
    part.sphere(P(1.78, 0, 3.85), 0.18, "#5b4b45", seg=8, rings=6)
    for lx in (-0.8, 0.8):
        for ly in (-0.3, 0.3):
            part.cyl(P(lx, ly, 0.0), P(lx, ly, 1.45), 0.16, 0.12, color, seg=7)
    part.sphere(P(-1.32, 0, 2.05), 0.3, color, seg=8, rings=6)


def _tri_prism(part, cx, cy, z_base, width, depth, height, color):
    """屋脊沿 Y（南北）方向的三角棱柱：用于谷仓人字屋顶与山墙。"""
    bm = part.bm
    hw, hd = width * 0.5, depth * 0.5
    profiles = []
    for y in (cy - hd, cy + hd):
        a = bm.verts.new((cx - hw, y, z_base))
        b = bm.verts.new((cx + hw, y, z_base))
        c = bm.verts.new((cx, y, z_base + height))
        profiles.append((a, b, c))
    faces = [
        bm.faces.new((profiles[0][0], profiles[0][2], profiles[1][2], profiles[1][0])),
        bm.faces.new((profiles[0][2], profiles[0][1], profiles[1][1], profiles[1][2])),
        bm.faces.new((profiles[0][0], profiles[0][1], profiles[0][2])),
        bm.faces.new((profiles[1][0], profiles[1][2], profiles[1][1])),
    ]
    return part.paint(faces, color, smooth=False)


def build_petting_zoo(cx=108.0, cy=20.0, garden=False):
    part = Part()
    # 牧场草地（浅色圆角围场）
    # In the garden layout the eastern paddock is shared with the savanna.
    width = 38 if garden else 62
    part.box((cx - 29 + width/2, cy - (7 if garden else 12), 0.09), (width, 20.0 if garden else 30.0, 0.18), "#a6e08a", bevel=0.09, seg=2)
    # 谷仓主体（南山墙正对牧场入口）
    bx, by = cx - 6.0, cy + 8.0
    part.box((bx, by, 5.4), (23.0, 16.0, 10.4), "#e8604c", bevel=0.8, seg=3)
    # 人字屋顶（奶白色屋面 + 红色山墙）
    _tri_prism(part, bx, by, 10.55, 27.0, 18.6, 7.4, "#fff3dc")
    # 南山墙：红墙 + 白色檐口，正对牧场入口
    _tri_prism(part, bx, by - 9.36, 10.55, 25.0, 0.3, 6.9, "#e8604c")
    part.box((bx, by - 9.34, 10.76), (27.2, 0.36, 0.72), "#fff6e6", bevel=0.16, seg=1)
    part.cyl((bx, by - 9.3, 17.9), (bx, by + 9.3, 17.9), 0.42, 0.42, "#ff8a7a", seg=8)
    # 白色饰带与大门
    for dx in (-10.6, 10.6):
        part.box((bx + dx, by - 8.14, 5.4), (1.1, 0.45, 10.0), "#fff6e6", bevel=0.2, seg=1)
    for dz in (1.6, 9.6):
        part.box((bx, by - 8.14, dz), (21.6, 0.45, 0.95), "#fff6e6", bevel=0.2, seg=1)
    part.box((bx, by - 8.32, 3.5), (6.8, 0.5, 6.9), "#fff6e6", bevel=0.5, seg=2)
    part.box((bx, by - 8.6, 3.2), (5.2, 0.4, 5.6), "#b8453a", bevel=0.35, seg=2)
    part.box((bx, by - 8.82, 6.6), (5.2, 0.25, 0.5), "#fff6e6", rot=(0, 0.78, 0), bevel=0.1, seg=1)
    part.box((bx, by - 8.82, 6.6), (5.2, 0.25, 0.5), "#fff6e6", rot=(0, -0.78, 0), bevel=0.1, seg=1)
    # 谷仓圆形阁楼窗（贴在红色山墙上）
    part.sphere((bx, by - 9.58, 13.1), 1.15, "#ffe7a8", scale=(1, 0.3, 1), seg=12, rings=8, glow=True)
    part.torus((bx, by - 9.62, 13.1), 1.2, 0.22, "#fff6e6", normal=(0, 1, 0), major=18, minor=6)
    # 筒仓
    sx, sy = cx - 25.0, cy + 13.0
    part.cyl((sx, sy, 0.0), (sx, sy, 12.6), 3.3, 3.1, "#f4e7cb", seg=18)
    for bz, col in ((3.4, "#ff8a7a"), (8.8, "#ffd166")):
        part.cyl((sx, sy, bz), (sx, sy, bz + 0.9), 3.36, 3.33, col, seg=18)
    part.sphere((sx, sy, 12.6), 3.2, "#ff8a7a", scale=(1, 1, 0.78), seg=16, rings=9)
    part.sphere((sx, sy, 15.6), 0.55, "#ffd166", seg=10, rings=7)
    # 围栏（南侧牧场）
    fx0, fx1 = cx - 29.0, cx + (8.5 if garden else 29.0)
    fy0, fy1 = cy - (16 if garden else 25), cy - 1.0
    posts = []
    spans = 8 if garden else 12
    for i in range(spans + 1):
        posts.append((fx0 + (fx1 - fx0) * i / spans, fy0))
    for i in range(1, 6):
        posts.append((fx0, fy0 + (fy1 - fy0) * i / 5))
        posts.append((fx1, fy0 + (fy1 - fy0) * i / 5))
    for px, py in posts:
        if abs(px - (cx + 4.0)) < (3 if garden else 2.4) and abs(py - fy0) < 0.1:
            continue  # 入口缺口
        part.cyl((px, py, 0.0), (px, py, 1.45), 0.16, 0.14, "#b98d63", seg=6)
        part.sphere((px, py, 1.5), 0.2, "#f4e2b8", seg=8, rings=6)
    # 横栏
    for z_rail in (0.55, 1.1):
        if garden:
            for lo,hi in ((fx0,cx+1),(cx+7,fx1)):
                part.box(((lo+hi)/2,fy0,z_rail),(hi-lo,.14,.16),"#d2a878")
        else:
            part.box(((fx0 + fx1) * 0.5 - 13.0, fy0, z_rail), ((fx1 - fx0) * 0.5 - 0.4, 0.14, 0.16), "#d2a878", bevel=0.05, seg=1)
            part.box(((fx0 + fx1) * 0.5 + 13.0, fy0, z_rail), ((fx1 - fx0) * 0.5 - 0.4, 0.14, 0.16), "#d2a878", bevel=0.05, seg=1)
        for fx in (fx0, fx1):
            part.box((fx, (fy0 + fy1) * 0.5, z_rail), (0.14, fy1 - fy0, 0.16), "#d2a878", bevel=0.05, seg=1)
    # 入口木牌
    if garden:
        part.cyl((cx+7.5,fy0-1.2,0),(cx+7.5,fy0-1.2,3.6),.15,.13,"#8d6c4b",seg=6)
    post_x = cx+.5 if garden else cx+4
    part.cyl((post_x, fy0 - 1.2, 0.0), (post_x, fy0 - 1.2, 3.6), 0.15, 0.13, "#8d6c4b", seg=6)
    part.box((cx + 4.0, fy0 - 1.35, 3.4), (7.4, 0.35, 1.8), "#ffd166", bevel=0.25, seg=2)
    part.box((cx + 4.0, fy0 - 1.56, 3.4), (5.6, 0.22, 0.75), "#c0563f", bevel=0.12, seg=1)
    # 动物：绵羊 / 羊驼
    for x, y, yaw, sc in [(cx - 22, cy - 15, 0.4, 1.0), (cx - 12, cy - 19, 2.4, 0.92), (cx - 17, cy - 10, 1.3, 0.85),
                          (cx + (0 if garden else 15), cy - (6 if garden else 13), 0.2, 1.05), (cx - 2, cy - 20, 3.0, 0.9)]:
        _sheep(part, x, max(y,cy-12) if garden else y, yaw, scale=sc)
    _alpaca(part, cx + 6, cy - 10, 1.9)
    _alpaca(part, cx + (-8 if garden else 20), cy - (5 if garden else 20), 2.8, color="#f6e2c4")
    # 草垛
    hay = [(cx - 25, cy - 5, .3), (cx - 21, cy - 5, 1.1)] if garden else [(cx + 24, cy + 8, .3), (cx + 26, cy + 10.5, 1.1)]
    for hx, hy, yaw in hay:
        part.cyl((hx, hy, 0.25), (hx + 1.8 * math.cos(yaw), hy + 1.8 * math.sin(yaw), 0.25), 1.2, 1.2, "#e9c46a", seg=14)
        part.torus((hx + 0.9 * math.cos(yaw), hy + 0.9 * math.sin(yaw), 0.25), 1.22, 0.1, "#d4a94f",
                   normal=(math.cos(yaw), math.sin(yaw), 0), major=16, minor=5)
    # 门前灌木
    for gx, gy, gs in [(bx - 15.5, by - 8.2, 1.3), (bx + (13 if garden else 15.5), by - 8.2, 1.3), (bx - 21, by - 8.0, 1.0)]:
        part.sphere((gx, gy, gs * 0.75), gs, "#7fd07c", scale=(1.1, 0.9, 0.9), seg=12, rings=8)
    return part.to_object("POI__petting_zoo")