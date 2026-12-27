"""欢乐天地：北侧海洋/极地/森林/湿地区设施（海狮剧场、森林乐园、海洋奇遇、白鲸剧场、海豚剧场、海洋馆、河畔湿地）。"""
import math
import random

from park_lib import Part

CANDY = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff"]


def _ellipse_torus(part, center, R, r, color, rx, ry, major=40, minor=7):
    return part.torus(center, R, r, color, normal=(0, 0, 1), major=major, minor=minor, scale=(rx, ry, 1.0))


# ---------------------------------------------------------------------------
# 海狮剧场
# ---------------------------------------------------------------------------
def _sea_lion(part, x, y, z, yaw, scale=1.0):
    c, s = math.cos(yaw), math.sin(yaw)

    def P(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, z + lz)

    col = "#b07a52"
    part.sphere(P(0, 0, 0.9 * scale), 1.0, col, scale=(1.7 * scale, 0.95 * scale, 0.95 * scale), rot=(0, 0, yaw), seg=14, rings=9)
    part.sphere(P(1.25 * scale, 0, 1.55 * scale), 0.6 * scale, col, scale=(1.15, 0.95, 1.0), rot=(0, 0, yaw), seg=12, rings=8)
    part.sphere(P(1.95 * scale, 0, 1.42 * scale), 0.34 * scale, "#f0d2a8", scale=(1.35, 0.9, 0.8), rot=(0, 0, yaw), seg=10, rings=7)
    part.sphere(P(1.48 * scale, -0.52 * scale, 1.82 * scale), 0.12 * scale, "#2c3550", seg=8, rings=6)
    part.sphere(P(1.48 * scale, 0.52 * scale, 1.82 * scale), 0.12 * scale, "#2c3550", seg=8, rings=6)
    for side in (-1, 1):
        part.sphere(P(0.2 * scale, side * 1.05 * scale, 0.55 * scale), 0.45 * scale, "#96643f", scale=(1.2, 0.5, 0.38), rot=(0, 0, yaw + side * 0.5), seg=10, rings=6)
        part.sphere(P(-0.4 * scale, side * 0.5 * scale, 0.3 * scale), 0.36 * scale, "#96643f", scale=(1.3, 0.6, 0.42), rot=(0, 0, yaw), seg=10, rings=6)
    part.cyl(P(-1.5 * scale, 0, 0.8 * scale), P(-2.3 * scale, 0, 0.35 * scale), 0.42 * scale, 0.12 * scale, "#96643f", seg=8)


def build_sea_lion_theater(cx=52.0, cy=42.0):
    part = Part()
    part.box((cx, cy, 0.18), (25.0, 23.0, 0.36), "#f6ecd6", bevel=0.18, seg=2)
    # 表演水池
    pool_y = cy - 4.4
    part.sphere((cx, pool_y, 0.38), 1.0, "#4fc3e8", scale=(7.8, 5.4, 0.24), seg=24, rings=10)
    _ellipse_torus(part, (cx, pool_y, 0.52), 8.0, 0.4, "#fff6e4", 1.0, 0.68)
    # 舞台假山与海狮
    part.ico((cx - 1.4, cy + 3.4, 1.0), 1.0, "#9aa9b6", scale=(4.4, 3.2, 2.3), subdiv=2, jitter=0.07, seed=21)
    part.ico((cx + 3.6, cy + 2.6, 0.7), 1.0, "#8b9aa8", scale=(2.8, 2.4, 1.7), subdiv=2, jitter=0.06, seed=22)
    _sea_lion(part, cx - 2.2, cy + 4.6, 2.6, 0.4, 1.05)
    _sea_lion(part, cx + 3.2, cy + 3.2, 1.7, 2.6, 0.9)
    part.sphere((cx - 2.0, cy + 6.0, 4.55), 0.72, "#ffd166", seg=14, rings=9)
    for k, col in enumerate(["#ff8a7a", "#6fd3c7", "#8fb8ff"]):
        part.sphere((cx - 2.0 + (k - 1) * 1.5, cy + 6.0, 5.7 + 0.3 * (k % 2)), 0.32, col, seg=9, rings=6)
    # 阶梯看台（北侧）
    tiers = [(cy + 6.4, 1.0, 15.0, "#8fb8ff"), (cy + 8.0, 2.0, 16.6, "#6fd3c7"), (cy + 9.6, 3.0, 18.2, "#fff3dc")]
    for ty, th, tw, col in tiers:
        part.box((cx, ty, th * 0.5 + 0.3), (tw, 1.5, th), col, bevel=0.28, seg=2)
    # 顶棚拱架
    part.torus((cx, cy + 2.2, 1.0), 13.2, 0.5, "#ff9ecb", normal=(0, 1, 0), major=32, minor=7, arc=math.pi)
    part.torus((cx, cy + 2.2, 1.0), 11.6, 0.34, "#8fb8ff", normal=(0, 1, 0), major=28, minor=6, arc=math.pi)
    for side in (-1, 1):
        part.cyl((cx + side * 13.2, cy + 2.2, 0.3), (cx + side * 13.2, cy + 2.2, 6.2), 0.5, 0.42, "#fff4e4", seg=8)
        part.sphere((cx + side * 13.2, cy + 2.2, 6.5), 0.6, "#ffd166", seg=10, rings=7, glow=True)
    # 门头牌与小灯
    part.box((cx, cy - 11.0, 3.4), (11.0, 0.7, 2.2), "#fff6e4", bevel=0.38, seg=2)
    part.sphere((cx - 2.6, cy - 11.45, 3.4), 0.62, "#ff8a7a", scale=(1.3, 0.42, 0.85), seg=10, rings=7)
    part.cyl((cx - 1.6, cy - 11.45, 3.4), (cx - 0.9, cy - 11.45, 3.4), 0.42, 0.05, "#ff8a7a", seg=6)
    part.box((cx + 2.2, cy - 11.45, 3.4), (3.6, 0.24, 0.75), "#4f8fe8", bevel=0.14, seg=1)
    return part.to_object("POI__sea_lion_theater")


# ---------------------------------------------------------------------------
# 森林乐园
# ---------------------------------------------------------------------------
def build_forest(cx=54.0, cy=92.0, natural=False):
    part = Part()
    if natural:
        from forest_lodge import oak, cabin, chute
        oak(part)
        cabin(part)
        chute(part)
        ob = part.to_object("POI__forest")
        for v in ob.data.vertices:
            v.co.x += cx - 2
            v.co.y += cy - 2
        return ob
    part.box((cx, cy, 0.12), (28.0, 23.0, 0.24), "#a6e08a", bevel=0.12, seg=2)
    # 巨树与树屋
    tx, ty = cx - 2.0, cy + 2.6
    part.cyl((tx, ty, 0.0), (tx, ty, 9.6), 2.5, 1.7, "#9b7a55", seg=14)
    part.cyl((tx - 1.6, ty - 0.6, 4.2), (tx - 3.6, ty - 1.8, 6.4), 0.62, 0.34, "#9b7a55", seg=8)
    for ox, oy, oz, r, col in [(-3.6, 0.4, 11.4, 4.6, "#5fbf6a"), (3.2, -0.6, 11.0, 4.2, "#7fd07c"),
                               (0.4, 3.2, 12.6, 4.4, "#6fc97a"), (-0.6, -3.4, 10.6, 3.8, "#8fdc8a"), (0.0, 0.2, 14.4, 3.9, "#5fbf6a")]:
        part.sphere((tx + ox, ty + oy, oz), r, col, scale=(1.0, 1.0, 0.85), seg=16, rings=10)
    # 树屋
    part.box((tx + 3.6, ty - 1.4, 8.0), (4.4, 4.0, 3.4), "#fff3dc", bevel=0.45, seg=2)
    part.cyl((tx + 3.6, ty - 1.4, 9.6), (tx + 3.6, ty - 1.4, 11.8), 3.4, 0.5, "#ff8a7a", seg=14)
    part.box((tx + 3.6, ty - 3.46, 8.3), (1.5, 0.3, 1.5), "#ffe7a8", bevel=0.15, seg=1, glow=True)
    part.box((tx + 3.6, ty - 3.2, 6.2), (4.8, 1.4, 0.28), "#b98a5a", bevel=0.08, seg=1)
    for k in range(4):
        part.box((tx + 1.8, ty - 4.2, 5.4 - k * 1.1), (1.6, 0.14, 0.16), "#b98a5a", bevel=0.04, seg=1)
    # 原木入口拱
    ax, ay = cx + 1.0, cy - 9.4
    for side in (-1, 1):
        part.cyl((ax + side * 3.6, ay, 0.0), (ax + side * 3.6, ay, 5.2), 0.62, 0.52, "#9b7a55", seg=10)
    part.cyl((ax - 4.4, ay, 5.2), (ax + 4.4, ay, 5.2), 0.55, 0.55, "#9b7a55", seg=10)
    for k in range(3):
        part.sphere((ax - 2.4 + k * 2.4, ay - 0.2, 5.9 + 0.3 * (k % 2)), 1.25, "#6fc97a" if k != 1 else "#8fdc8a", seg=12, rings=8)
    part.box((ax, ay - 0.5, 3.1), (3.8, 0.3, 1.1), "#ffd166", bevel=0.2, seg=2)
    # 小树、蘑菇、灯笼
    for ox, oy, sc in [(-9.5, -5.4, 1.0), (9.6, -3.0, 0.86), (-8.4, 6.4, 0.9)]:
        part.cyl((cx + ox, cy + oy, 0.0), (cx + ox, cy + oy, 4.0 * sc), 0.62 * sc, 0.44 * sc, "#9b7a55", seg=8)
        part.sphere((cx + ox, cy + oy, 5.4 * sc), 3.0 * sc, "#6fc97a" if sc != 0.86 else "#7fd07c", scale=(1, 1, 0.9), seg=14, rings=9)
    for ox, oy, sc in [(-6.2, -7.6, 1.0), (6.8, 7.4, 1.25), (-10.2, 2.0, 0.8)]:
        part.cyl((cx + ox, cy + oy, 0.0), (cx + ox, cy + oy, 1.1 * sc), 0.34 * sc, 0.3 * sc, "#fff3dc", seg=8)
        part.sphere((cx + ox, cy + oy, 1.35 * sc), 0.95 * sc, "#ff6b6b", scale=(1, 1, 0.62), seg=12, rings=8)
        for k in range(3):
            a = math.tau * k / 3 + 0.4
            part.sphere((cx + ox + 0.5 * sc * math.cos(a), cy + oy + 0.5 * sc * math.sin(a), 1.7 * sc), 0.16 * sc, "#fff8ec", seg=7, rings=5)
    for ox, oy in [(-7.2, 0.6), (7.8, 2.4)]:
        part.cyl((cx + ox - 3.9, cy + oy, 4.2), (cx + ox, cy + oy, 3.6), 0.05, 0.05, "#6d5b4c", seg=4)
        part.sphere((cx + ox, cy + oy, 3.3), 0.44, "#ffe7a8", seg=10, rings=7, glow=True)
    return part.to_object("POI__forest")


# ---------------------------------------------------------------------------
# 海洋奇遇之旅
# ---------------------------------------------------------------------------
def build_ocean_wonder(cx=20.0, cy=92.0):
    part = Part()
    part.box((cx, cy, 0.75), (24.0, 18.0, 1.5), "#f6ecd6", bevel=0.75, seg=3)
    part.box((cx, cy, 1.6), (21.0, 15.0, 0.5), "#bfe6f5", bevel=0.5, seg=2)
    # 层叠海浪屋顶
    for ox, oy, oz, sc, col, rz in [(-6.0, 1.0, 4.4, 1.0, "#4f8fe8", 0.25), (0.0, -2.0, 5.6, 1.1, "#6fd3c7", -0.18),
                                    (5.8, 1.6, 4.2, 0.92, "#8fb8ff", 0.32), (-1.6, 3.4, 6.6, 0.9, "#5b98ee", -0.3)]:
        part.sphere((cx + ox, cy + oy, oz), 1.0, col, scale=(8.6 * sc, 3.4 * sc, 5.4 * sc), rot=(0, rz, 0.14 * (1 if ox > 0 else -1)), seg=20, rings=12)
    # 玻璃球与大陆
    part.sphere((cx + 1.0, cy - 3.0, 5.2), 3.3, "#bfe8f8", seg=20, rings=12)
    for ox, oy, oz, sc in [(-1.2, 4.6, 1.2, 0.7), (1.6, 5.0, -0.6, 0.95), (1.4, 4.3, 1.6, 0.5), (3.6, 4.4, 0.2, 0.45)]:
        part.sphere((cx + 1.0 + ox, cy - 3.0 + oy, 5.2 + oz), 0.62, "#7fd07c", scale=(sc * 1.5, 0.9, sc), rot=(0.3, 0.2, 0), seg=9, rings=6)
    # 浪花与珍珠
    for ox in (-8.4, 8.4):
        part.sphere((cx + ox, cy - 8.6, 1.9), 1.0, "#d9f6ff", scale=(2.0, 1.0, 1.1), seg=12, rings=8)
    part.sphere((cx + 8.4, cy + 5.6, 9.4), 1.25, "#fff3dc", seg=14, rings=9)
    # 入口与鱼群装饰
    part.torus((cx, cy - 9.4, 0.6), 4.0, 0.42, "#4f8fe8", normal=(0, 1, 0), major=24, minor=7, arc=math.pi)
    part.box((cx, cy - 9.6, 2.4), (4.6, 0.8, 3.8), "#1f3f70", bevel=0.4, seg=2)
    part.box((cx, cy - 10.6, 7.0), (11.0, 0.7, 2.1), "#fff6e4", bevel=0.38, seg=2)
    for k, col in enumerate(["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff"]):
        fx = cx - 3.9 + k * 2.6
        part.sphere((fx, cy - 11.0, 7.0), 0.56, col, scale=(1.3, 0.4, 0.88), seg=10, rings=7)
        part.cyl((fx + 0.86, cy - 11.0, 7.0), (fx + 1.4, cy - 11.0, 7.0), 0.38, 0.05, col, seg=6)
    # 水母灯柱
    for ox in (-10.6, 10.6):
        part.cyl((cx + ox, cy - 7.2, 0.0), (cx + ox, cy - 7.2, 5.4), 0.16, 0.12, "#fff4e4", seg=6)
        part.sphere((cx + ox, cy - 7.2, 5.9), 0.9, "#a5e4f4", scale=(1, 1, 0.7), seg=12, rings=8, glow=True)
        for k in range(4):
            a = math.tau * k / 4
            part.cyl((cx + ox + 0.5 * math.cos(a), cy - 7.2 + 0.5 * math.sin(a), 5.7), (cx + ox + 0.6 * math.cos(a), cy - 7.2 + 0.6 * math.sin(a), 4.4), 0.07, 0.05, "#bfe8f8", seg=4)
    return part.to_object("POI__ocean_wonder")


# ---------------------------------------------------------------------------
# 白鲸剧场
# ---------------------------------------------------------------------------
def _beluga(part, x, y, z, yaw, scale=1.0, leap=True):
    c, s = math.cos(yaw), math.sin(yaw)

    def P(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, z + lz)

    white = "#f8fdff"
    if leap:
        # 弧线跃起的白鲸
        pts = [(-2.8, -1.8), (-1.8, 0.2), (-0.8, 1.8), (0.2, 3.0), (1.2, 3.7)]
        for i, (px, pz) in enumerate(pts):
            r = (1.55 - abs(i - 2) * 0.12) * scale
            part.sphere(P(px * scale, 0, pz * scale), r, white, scale=(1.15, 0.95, 0.95), rot=(0, 0, yaw), seg=14, rings=9)
        part.sphere(P(2.15 * scale, 0, 3.85 * scale), 0.95 * scale, white, scale=(1.05, 0.95, 0.9), rot=(0, 0, yaw), seg=14, rings=9)
        part.sphere(P(1.8 * scale, -0.62 * scale, 4.15 * scale), 0.14 * scale, "#2c3550", seg=8, rings=6)
        # 尾鳍
        for side in (-1, 1):
            part.sphere(P(-3.6 * scale, side * 0.7 * scale, -2.4 * scale), 0.7 * scale, white, scale=(1.2, 0.45, 0.85), rot=(0, 0, yaw + side * 0.4), seg=10, rings=6)
    else:
        part.sphere(P(0, 0, 0), 1.0, white, scale=(2.4 * scale, 1.5 * scale, 1.35 * scale), rot=(0, 0, yaw), seg=18, rings=11)
        part.sphere(P(1.75 * scale, 0, 0.35 * scale), 0.9 * scale, white, scale=(1.0, 0.92, 0.9), rot=(0, 0, yaw), seg=14, rings=9)
        part.sphere(P(2.35 * scale, 0, 0.1 * scale), 0.55 * scale, "#e8f4fb", scale=(1.1, 0.85, 0.75), rot=(0, 0, yaw), seg=12, rings=8)
        part.sphere(P(1.95 * scale, -0.72 * scale, 0.62 * scale), 0.13 * scale, "#2c3550", seg=8, rings=6)
        for side in (-1, 1):
            part.sphere(P(-2.5 * scale, side * 0.62 * scale, -0.15 * scale), 0.62 * scale, white, scale=(1.1, 0.42, 0.8), rot=(0, 0, yaw + side * 0.42), seg=10, rings=6)


def build_beluga_theater(cx=-90.0, cy=88.0):
    part = Part()
    part.box((cx, cy, 0.16), (30.0, 24.0, 0.32), "#f6ecd6", bevel=0.16, seg=2)
    pool_y = cy - 5.4
    part.sphere((cx, pool_y, 0.34), 1.0, "#58c6e8", scale=(10.0, 6.6, 0.24), seg=26, rings=10)
    _ellipse_torus(part, (cx, pool_y, 0.48), 10.0, 0.42, "#fff8ec", 1.02, 0.67)
    # 白鲸演员
    _beluga(part, cx - 3.0, pool_y + 1.2, 1.0, 0.55, 0.85, leap=True)
    _beluga(part, cx + 4.4, pool_y - 0.6, 0.9, 2.55, 0.95, leap=False)
    _beluga(part, cx - 4.6, pool_y - 2.4, 0.85, 0.9, 0.78, leap=False)
    for k, (ox, oz, r) in enumerate([(-4.2, 5.4, 0.34), (-2.8, 6.2, 0.26), (-5.4, 4.6, 0.22), (3.2, 3.6, 0.3)]):
        part.sphere((cx + ox, pool_y + 1.0, oz), r, "#e8fbff", seg=9, rings=6)
    # 新月形背景墙（池北侧）
    part.torus((cx, pool_y, 2.2), 11.2, 1.5, "#eaf7ff", normal=(0, 0, 1), major=44, minor=9, arc=math.pi, start=math.pi / 2)
    part.torus((cx, pool_y, 4.2), 10.6, 0.7, "#8fd3f0", normal=(0, 0, 1), major=40, minor=7, arc=math.pi, start=math.pi / 2)
    part.torus((cx, pool_y, 6.0), 10.2, 0.55, "#bfe6f5", normal=(0, 0, 1), major=40, minor=7, arc=math.pi, start=math.pi / 2)
    # 看台弧形顶棚
    part.torus((cx, cy + 2.4, 0.8), 12.6, 0.5, "#ff9ecb", normal=(0, 1, 0), major=32, minor=7, arc=math.pi)
    part.torus((cx, cy + 2.4, 0.8), 11.0, 0.34, "#8fb8ff", normal=(0, 1, 0), major=28, minor=6, arc=math.pi)
    for side in (-1, 1):
        part.cyl((cx + side * 12.6, cy + 2.4, 0.3), (cx + side * 12.6, cy + 2.4, 5.8), 0.48, 0.4, "#fff4e4", seg=8)
        part.sphere((cx + side * 12.6, cy + 2.4, 6.1), 0.56, "#ffd166", seg=10, rings=7, glow=True)
    # 入口牌
    part.box((cx, cy - 11.4, 3.4), (11.0, 0.7, 2.2), "#fff6e4", bevel=0.38, seg=2)
    part.sphere((cx - 2.8, cy - 11.86, 3.4), 0.66, "#eaf7ff", scale=(1.5, 0.42, 0.85), seg=12, rings=8)
    part.box((cx + 2.2, cy - 11.86, 3.4), (3.8, 0.24, 0.72), "#6fd3c7", bevel=0.14, seg=1)
    return part.to_object("POI__beluga_theater")


# ---------------------------------------------------------------------------
# 海豚剧场
# ---------------------------------------------------------------------------
def _dolphin(part, x, y, z, yaw, pitch, scale=1.0):
    c, s = math.cos(yaw), math.sin(yaw)
    cp, sp = math.cos(pitch), math.sin(pitch)

    def P(lx, lift=0.0):
        # 沿 yaw 方向按 pitch 抬升的弧线坐标，lift 为额外法向偏移
        return (x + lx * c * cp, y + lx * s * cp, z + lx * sp + lift)

    col = "#5b8fd6"
    # 弧线身体
    for i, t in enumerate([-1.6, -0.8, 0.0, 0.8, 1.6]):
        r = (1.25 - abs(t) * 0.24) * scale
        lift = abs(t) * 0.35 * scale
        px, py, pz = P(t * scale, lift)
        part.sphere((px, py, pz), r, col, scale=(1.05, 0.95, 0.95), seg=12, rings=8)
    hx, hy, hz = P(2.05 * scale, 0.7 * scale)
    part.sphere((hx, hy, hz), 0.78 * scale, col, scale=(1.05, 0.9, 0.85), seg=12, rings=8)
    sx, sy, sz = P(2.85 * scale, 0.7 * scale)
    part.cyl((hx, hy, hz), (sx, sy, sz), 0.36 * scale, 0.1 * scale, "#dfeafc", seg=8)
    ex, ey, ez = P(1.75 * scale, 1.05 * scale)
    part.sphere((ex, ey - 0.55 * scale, ez), 0.12 * scale, "#2c3550", seg=8, rings=6)
    # 背鳍
    fx, fy, fz = P(0.1 * scale, 1.45 * scale)
    part.sphere((fx, fy, fz), 0.55 * scale, "#4a7cc4", scale=(1.2, 0.32, 1.1), rot=(0, pitch, yaw), seg=9, rings=6)
    # 尾鳍
    bx, by, bz = P(-1.9 * scale, 0.2)
    for side in (-1, 1):
        part.sphere((bx - 0.5 * s * side, by + 0.5 * c * side, bz), 0.55 * scale, col, scale=(0.95, 0.4, 0.82), rot=(0, pitch, yaw + side * 0.5), seg=9, rings=6)


def build_dolphin_theater(cx=-134.0, cy=74.0):
    part = Part()
    part.box((cx, cy, 0.16), (31.0, 27.0, 0.32), "#f6ecd6", bevel=0.16, seg=2)
    # 蓝色大穹顶
    d_y = cy + 4.6
    part.cyl((cx, d_y, 0.32), (cx, d_y, 1.6), 13.2, 12.6, "#fff6e4", seg=30)
    part.sphere((cx, d_y, 1.4), 1.0, "#4f9fe8", scale=(12.8, 9.8, 9.2), seg=28, rings=16)
    for z, r in [(7.0, 9.4), (10.2, 6.2), (12.4, 3.4)]:
        _ellipse_torus(part, (cx, d_y, z), r, 0.3, "#bfe6f5", 1.2, 0.92, major=36, minor=6)
    part.sphere((cx, d_y, 13.4), 1.4, "#fff3dc", seg=14, rings=9)
    part.cyl((cx, d_y, 14.6), (cx, d_y, 17.4), 0.13, 0.08, "#fff4e4", seg=6)
    part.box((cx + 1.6, d_y, 16.5), (3.2, 0.15, 1.7), "#ffd166", bevel=0.06, seg=1)
    # 表演水池
    pool_y = cy - 5.2
    part.sphere((cx, pool_y, 0.36), 1.0, "#58c6e8", scale=(9.6, 6.2, 0.24), seg=26, rings=10)
    _ellipse_torus(part, (cx, pool_y, 0.5), 9.6, 0.42, "#fff8ec", 1.0, 0.66)
    _dolphin(part, cx - 2.6, pool_y + 0.8, 1.4, 0.5, 0.95, 0.92)
    _dolphin(part, cx + 3.6, pool_y - 0.6, 1.9, 2.5, 0.85, 0.82)
    for ox, oz, r in [(-4.6, 4.6, 0.34), (-3.2, 5.4, 0.26), (4.8, 3.8, 0.3), (0.6, 6.0, 0.22)]:
        part.sphere((cx + ox, pool_y, oz), r, "#e8fbff", seg=9, rings=6)
    # 穹顶前门廊
    part.torus((cx, pool_y - 4.8, 0.6), 5.4, 0.5, "#8fb8ff", normal=(0, 1, 0), major=26, minor=7, arc=math.pi)
    part.box((cx, pool_y - 5.4, 2.4), (6.4, 1.4, 4.2), "#1f3f70", bevel=0.5, seg=2)
    part.box((cx, pool_y - 6.2, 4.9), (12.0, 0.7, 2.1), "#fff6e4", bevel=0.38, seg=2)
    part.sphere((cx - 3.4, pool_y - 6.6, 4.9), 0.62, "#5b8fd6", scale=(1.45, 0.4, 0.85), seg=12, rings=8)
    part.box((cx + 2.2, pool_y - 6.6, 4.9), (4.0, 0.24, 0.74), "#4f8fe8", bevel=0.14, seg=1)
    # 两侧旗杆
    for side in (-1, 1):
        fx, fy = cx + side * 13.6, pool_y - 3.4
        part.cyl((fx, fy, 0.3), (fx, fy, 7.4), 0.16, 0.11, "#fff4e4", seg=6)
        part.box((fx + side * 1.5, fy, 6.5), (3.0, 0.15, 1.6), "#6fd3c7" if side < 0 else "#ff9ecb", bevel=0.06, seg=1)
    return part.to_object("POI__dolphin_theater")


# ---------------------------------------------------------------------------
# 海洋馆
# ---------------------------------------------------------------------------
def build_aquarium(cx=-148.0, cy=42.0):
    part = Part()
    part.cyl((cx, cy, 0.0), (cx, cy, 1.5), 11.8, 11.4, "#f6ecd6", seg=32)
    part.torus((cx, cy, 1.55), 11.4, 0.42, "#6fd3c7", normal=(0, 0, 1), major=40, minor=7)
    part.sphere((cx, cy, 1.4), 1.0, "#6fd3f0", scale=(11.4, 11.4, 9.6), seg=28, rings=16)
    for z, r in [(5.6, 9.6), (8.8, 6.8), (11.2, 3.8)]:
        part.torus((cx, cy, z), r, 0.26, "#e8fbff", normal=(0, 0, 1), major=40, minor=6)
    part.sphere((cx, cy, 11.5), 1.2, "#fff3dc", seg=14, rings=9)
    # 鲨鱼鳍屋顶饰
    part.sphere((cx + 4.6, cy + 2.4, 10.4), 1.0, "#4f8fe8", scale=(0.6, 1.8, 2.2), rot=(-0.3, 0.5, 0), seg=14, rings=9)
    # 入口拱门（南侧）
    part.torus((cx, cy - 11.4, 1.0), 5.0, 0.48, "#fff6e4", normal=(0, 1, 0), major=26, minor=7, arc=math.pi)
    part.box((cx, cy - 11.9, 2.6), (5.8, 1.2, 4.2), "#16406a", bevel=0.5, seg=2)
    part.box((cx - 11.2, cy - 8.6, 1.9), (2.0, 2.0, 3.4), "#fff3dc", bevel=0.4, seg=2)
    part.box((cx + 11.2, cy - 8.6, 1.9), (2.0, 2.0, 3.4), "#fff3dc", bevel=0.4, seg=2)
    # 门头牌
    part.box((cx, cy - 13.6, 5.6), (13.6, 0.72, 2.2), "#fff6e4", bevel=0.4, seg=2)
    for k, col in enumerate(["#4f8fe8", "#6fd3c7", "#ffd166", "#ff9ecb"]):
        fx = cx - 4.4 + k * 2.9
        part.sphere((fx, cy - 14.02, 5.6), 0.62, col, scale=(1.3, 0.4, 0.88), seg=10, rings=7)
        part.cyl((fx + 0.92, cy - 14.02, 5.6), (fx + 1.5, cy - 14.02, 5.6), 0.42, 0.05, col, seg=6)
    # 舷窗灯与泡泡
    for i in range(7):
        a = math.pi * (0.12 + i * 0.126)
        px, py = cx + 11.5 * math.cos(a), cy + 11.5 * math.sin(a)
        if py < cy - 8.0:
            continue
        part.sphere((px, py, 2.9), 0.62, "#ffe7a8", seg=10, rings=7, glow=True)
    for ox, oz, r in [(-7.4, 8.0, 0.62), (-5.6, 9.6, 0.42), (7.6, 7.6, 0.55), (6.0, 9.2, 0.36), (0.6, 11.0, 0.44)]:
        part.sphere((cx + ox, cy - 7.2, oz), r, "#e8fbff", seg=10, rings=7)
    # 两侧珊瑚
    for bx, by, col in [(cx - 11.8, cy - 5.6, "#ff8a9a"), (cx + 11.8, cy - 4.4, "#ffb04f")]:
        for ang, ln in [(-0.45, 3.2), (-0.12, 4.2), (0.22, 3.6), (0.5, 2.8)]:
            tip = (bx + math.sin(ang) * ln * 0.8, by + math.cos(ang) * ln * 0.35, 0.3 + ln)
            part.cyl((bx, by, 0.2), tip, 0.38, 0.12, col, seg=7)
            part.sphere(tip, 0.32, col, seg=9, rings=6)
    return part.to_object("POI__aquarium")


# ---------------------------------------------------------------------------
# 河畔湿地
# ---------------------------------------------------------------------------
def _egret(part, x, y, yaw, scale=1.0):
    c, s = math.cos(yaw), math.sin(yaw)
    part.sphere((x, y, 1.35 * scale), 1.0, "#fffdf6", scale=(1.15 * scale, 0.62 * scale, 0.68 * scale), rot=(0, 0, yaw), seg=13, rings=8)
    nx, ny = x + 0.62 * scale * c, y + 0.62 * scale * s
    part.cyl((nx, ny, 1.5 * scale), (nx + 0.32 * scale * c, ny + 0.32 * scale * s, 2.55 * scale), 0.17 * scale, 0.11 * scale, "#fffdf6", seg=7)
    hx, hy = nx + 0.36 * scale * c, ny + 0.36 * scale * s
    part.sphere((hx, hy, 2.72 * scale), 0.3 * scale, "#fffdf6", seg=10, rings=7)
    part.cyl((hx, hy, 2.7 * scale), (hx + 0.72 * scale * c, hy + 0.72 * scale * s, 2.54 * scale), 0.12 * scale, 0.03 * scale, "#ffb347", seg=6)
    part.sphere((hx + 0.1 * scale * c, hy + 0.1 * scale * s - 0.16 * scale, 2.82 * scale), 0.06 * scale, "#2c3550", seg=6, rings=4)
    for side in (-1, 1):
        lx = x + side * 0.3 * scale * s
        ly = y - side * 0.3 * scale * c
        part.cyl((lx, ly, 0.0), (lx, ly, 1.0 * scale), 0.06 * scale, 0.05 * scale, "#ffb347", seg=5)
    part.sphere((x - 1.0 * scale * c, y - 1.0 * scale * s, 1.42 * scale), 0.52 * scale, "#efe9dc", scale=(1.1, 0.5, 0.5), rot=(0, 0, yaw), seg=9, rings=6)


def _reeds(part, x, y, seed):
    rng = random.Random(seed)
    for k in range(5):
        ox, oy = rng.uniform(-0.9, 0.9), rng.uniform(-0.9, 0.9)
        h = rng.uniform(2.0, 3.4)
        part.cyl((x + ox, y + oy, 0.0), (x + ox + rng.uniform(-0.3, 0.3), y + oy + rng.uniform(-0.3, 0.3), h), 0.07, 0.04, "#5fae5a", seg=5)
        part.cyl((x + ox, y + oy, h - 0.1), (x + ox, y + oy, h + 0.55), 0.13, 0.1, "#a9773f", seg=6)


def build_wetlands(cx=-174.0, cy=-6.0):
    part = Part()
    # 三片浅塘
    for ox, oy, sx, sy in [(3.0, 7.6, 8.4, 10.6), (3.6, -3.6, 8.8, 9.6), (0.6, -15.0, 6.6, 6.4)]:
        part.sphere((cx + ox, cy + oy, 0.1), 1.0, "#6fd0d8", scale=(sx, sy, 0.2), seg=24, rings=9)
        part.sphere((cx + ox, cy + oy, 0.16), 1.0, "#8fe0e6", scale=(sx * 0.62, sy * 0.62, 0.17), seg=22, rings=8)
    # 木栈道
    board = [(cx + 0.6, cy + 19.0), (cx + 1.4, cy + 10.0), (cx - 1.4, cy + 2.0), (cx + 1.2, cy - 6.0), (cx - 0.6, cy - 14.0), (cx + 0.8, cy - 21.6)]
    part.ribbon(board, 2.6, "#b98a5a", zfunc=lambda x, y: 0.0, offset=0.5, crown=0.08)
    for i, (bx, by) in enumerate(board):
        if i % 2 == 0:
            part.cyl((bx - 1.5, by, 0.0), (bx - 1.5, by, 1.0), 0.16, 0.14, "#8d6c4b", seg=6)
            part.cyl((bx + 1.5, by, 0.0), (bx + 1.5, by, 1.0), 0.16, 0.14, "#8d6c4b", seg=6)
    # 凉亭
    px, py = cx - 6.6, cy + 10.4
    for ox in (-1.9, 1.9):
        for oy in (-1.9, 1.9):
            part.cyl((px + ox, py + oy, 0.0), (px + ox, py + oy, 3.4), 0.18, 0.15, "#8d6c4b", seg=7)
    part.box((px, py, 0.6), (5.2, 5.2, 0.4), "#c9a97a", bevel=0.15, seg=2)
    part.cyl((px, py, 3.4), (px, py, 5.6), 4.0, 0.4, "#ff8a7a", seg=14)
    part.torus((px, py, 3.45), 4.0, 0.3, "#fff3dc", normal=(0, 0, 1), major=24, minor=6)
    part.sphere((px, py, 5.85), 0.45, "#ffd166", seg=10, rings=7)
    # 芦苇与睡莲
    for rx, ry, seed in [(cx + 8.6, cy + 10.4, 1), (cx + 8.8, cy - 4.4, 2), (cx + 5.2, cy - 17.4, 3), (cx - 2.6, cy + 14.0, 4), (cx + 7.4, cy + 1.6, 5)]:
        _reeds(part, rx, ry, seed)
    for ox, oy in [(cx + 2.4, cy + 8.6), (cx + 4.2, cy + 6.2), (cx + 3.0, cy - 2.4), (cx + 5.0, cy - 5.0), (cx + 0.6, cy - 15.2)]:
        part.cyl((ox, oy, 0.24), (ox, oy, 0.34), 0.86, 0.82, "#5fbf6a", seg=12)
        part.sphere((ox + 0.2, oy - 0.1, 0.5), 0.34, "#ff9ecb", scale=(1, 1, 0.7), seg=9, rings=6)
    # 白鹭
    _egret(part, cx + 1.6, cy + 4.6, 0.5, 1.0)
    _egret(part, cx + 1.2, cy - 12.4, 2.2, 0.9)
    _egret(part, cx - 3.8, cy - 0.6, 1.4, 0.8)
    # 入口木牌
    sx, sy = cx + 9.6, cy - 4.0
    part.cyl((sx, sy, 0.0), (sx, sy, 3.4), 0.16, 0.13, "#8d6c4b", seg=6)
    part.box((sx - 0.2, sy, 3.3), (0.4, 5.4, 1.7), "#f4e2b8", bevel=0.22, seg=2)
    part.box((sx - 0.45, sy, 3.3), (0.22, 4.0, 0.62), "#4f9c66", bevel=0.12, seg=1)
    return part.to_object("POI__wetlands")