"""欢乐天地：游乐设施外观壳体（过山车、摩天轮、旋转木马、雨林漂流）。

全部为静态外观模型；轨道类设施把轨道样条几何化后导出，
Three.js 端以 POI__* 对象做射线拾取。
"""
import math

from mathutils import Vector

from park_lib import Part, catmull_rom

CANDY = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff"]


# ---------------------------------------------------------------------------
# 过山车
# ---------------------------------------------------------------------------
def build_roller_coaster(cx=120.0, cy=66.0):
    part = Part()
    local = [
        (-26, -20, 3.2), (-10, -24, 6.0), (10, -24, 8.0), (26, -18, 12.0),
        (28, -4, 18.0), (20, 10, 26.0), (10, 20, 22.0), (0, 24, 10.0),
        (-12, 22, 6.0), (-24, 18, 12.0), (-29, 6, 20.0), (-25, -6, 26.0),
        (-21, -14, 14.0), (-19, -18, 6.0),
    ]
    ctrl = [Vector((cx + x, cy + y, z)) for x, y, z in local]
    samples = catmull_rom(ctrl, samples=9, closed=True)
    n = len(samples)
    for i in range(n):
        p = samples[i]
        nxt = samples[(i + 1) % n]
        t = nxt - p
        th = Vector((t.x, t.y, 0.0))
        if th.length < 1e-5:
            continue
        th.normalize()
        perp = Vector((-th.y, th.x, 0.0))
        yaw = math.atan2(t.y, t.x)
        for side, rail_col in ((-0.62, "#ff5fa2"), (0.62, "#2bc9c0")):
            a = p + perp * side
            b = nxt + perp * side
            part.cyl(a, b, 0.14, 0.14, rail_col, seg=5, caps=False)
        if i % 2 == 0:
            part.box((p.x, p.y, p.z), (1.7, 0.26, 0.2), "#fff1d2", rot=(0, 0, yaw), bevel=0.05, seg=1)
        # 支撑立柱
        if i % 5 == 0 and p.z > 2.6:
            part.cyl((p.x, p.y, 0.0), (p.x, p.y, p.z - 0.15), 0.3, 0.2, "#f7f0e0", seg=6)
            part.cyl((p.x, p.y, 0.0), (p.x, p.y, 0.4), 0.75, 0.6, "#2bc9c0", seg=8)
            if p.z > 12:
                # 斜撑
                part.cyl((p.x + 2.2, p.y + 1.2, 0.0), (p.x, p.y, p.z * 0.72), 0.15, 0.12, "#f7f0e0", seg=5)
    # 轨道上的彩色小列车（3 节）
    for k, idx in enumerate((3, 4, 5)):
        p = samples[idx % n]
        nxt = samples[(idx + 1) % n]
        yaw = math.atan2(nxt.y - p.y, nxt.x - p.x)
        col = ["#ff5fa2", "#ffd166", "#2bc9c0"][k]
        part.box((p.x, p.y, p.z + 0.52), (2.7, 1.5, 0.95), col, rot=(0, 0, yaw), bevel=0.34, seg=2)
        part.sphere((p.x - 0.55 * math.cos(yaw), p.y - 0.55 * math.sin(yaw), p.z + 1.15), 0.42, "#fff3dc", seg=10, rings=7)
    # 站台小屋
    sx, sy = cx - 22.0, cy - 28.0
    part.box((sx, sy, 2.4), (14.0, 8.0, 4.8), "#fff3dc", rot=(0, 0, 0.35), bevel=0.5, seg=2)
    part.box((sx, sy, 5.3), (15.4, 9.4, 0.7), "#ff5fa2", rot=(0, 0, 0.35), bevel=0.3, seg=2)
    part.box((sx + 0.5, sy - 3.4, 4.0), (5.0, 0.5, 1.4), "#ffd166", rot=(0, 0, 0.35), bevel=0.15, seg=1)
    # 入口拱门
    part.torus((cx + 2, cy - 32, 5.2), 4.6, 0.42, "#2bc9c0", normal=(0, 1, 0), major=24, minor=6, arc=math.pi, start=0.0)
    part.cyl((cx - 2.6, cy - 32, 0), (cx - 2.6, cy - 32, 5.2), 0.4, 0.4, "#2bc9c0", seg=8)
    part.cyl((cx + 6.6, cy - 32, 0), (cx + 6.6, cy - 32, 5.2), 0.4, 0.4, "#2bc9c0", seg=8)
    return part.to_object("POI__jungle_coaster")


# ---------------------------------------------------------------------------
# 高空蹦极塔
# ---------------------------------------------------------------------------
def build_drop_tower(cx=158.0, cy=82.0):
    part = Part()
    # 基座
    part.cyl((cx, cy, 0.0), (cx, cy, 1.8), 5.0, 4.6, "#f6ecd6", seg=24)
    part.torus((cx, cy, 1.8), 4.5, 0.42, "#ffd166", normal=(0, 0, 1), major=28, minor=6)
    # 塔身（设计图同款橙黄白糖果条纹）
    z = 1.8
    bands = ["#ff9f43", "#fff3dc", "#ffd166", "#fff3dc", "#ff9f43", "#fff3dc", "#ffd166", "#fff3dc"]
    for i, color in enumerate(bands):
        part.cyl((cx, cy, z), (cx, cy, z + 5.6), 1.55 if i % 2 == 0 else 2.05, 1.5 if i % 2 == 0 else 1.98, color, seg=16)
        z += 5.6
    # 支撑斜腿
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        part.cyl((cx + 4.1 * math.cos(a), cy + 4.1 * math.sin(a), 1.8), (cx + 1.5 * math.cos(a), cy + 1.5 * math.sin(a), 20.0), 0.42, 0.28, "#fff4e4", seg=7)
    # 升降座舱环（停在高处）
    gz = 22.0
    part.torus((cx, cy, gz), 4.3, 1.35, "#ff7a59", normal=(0, 0, 1), major=26, minor=8)
    for k in range(8):
        a = math.tau * k / 8 + 0.2
        px, py = cx + 4.3 * math.cos(a), cy + 4.3 * math.sin(a)
        part.box((px, py, gz - 1.9), (2.0, 1.8, 1.7), CANDY[k % len(CANDY)], rot=(0, 0, a), bevel=0.45, seg=2)
        part.cyl((px, py, gz - 1.1), (px, py, gz - 0.2), 0.14, 0.14, "#fff4e4", seg=5)
    # 塔顶
    part.cyl((cx, cy, z), (cx, cy, z + 1.2), 3.4, 3.8, "#fff3dc", seg=20)
    part.cyl((cx, cy, z + 1.2), (cx, cy, z + 4.6), 3.8, 0.7, "#ffb347", seg=20)
    part.sphere((cx, cy, z + 5.1), 0.9, "#ffd166", seg=12, rings=8)
    part.cyl((cx, cy, z + 5.8), (cx, cy, z + 9.8), 0.13, 0.08, "#fff4e4", seg=6)
    part.box((cx + 1.7, cy, z + 8.8), (3.4, 0.15, 1.9), "#ff9f43", bevel=0.06, seg=1)
    # 入口气闸与小屋
    sx, sy = cx, cy - 8.6
    part.box((sx, sy, 2.1), (8.6, 4.6, 4.2), "#fff3dc", bevel=0.55, seg=2)
    part.box((sx, sy, 4.55), (9.8, 5.8, 0.62), "#8fb8ff", bevel=0.3, seg=2)
    part.box((sx, sy - 2.34, 2.8), (4.2, 0.32, 1.25), "#ffe7a8", bevel=0.15, seg=1, glow=True)
    for side in (-1, 1):
        part.cyl((sx + side * 3.9, sy - 2.6, 0), (sx + side * 3.9, sy - 2.6, 3.4), 0.16, 0.14, "#ffd166", seg=6)
    part.torus((sx, sy - 2.6, 1.2), 3.9, 0.3, "#ffd166", normal=(0, 1, 0), major=20, minor=6, arc=math.pi)
    return part.to_object("POI__drop_tower")


# ---------------------------------------------------------------------------
# 旋转木马
# ---------------------------------------------------------------------------
def _horse(part, x, y, z, yaw, color):
    c, s = math.cos(yaw), math.sin(yaw)
    def P(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, z + lz)
    # 身体、脖子、头、腿、尾
    part.sphere(P(0, 0, 0), 1.0, color, scale=(1.5, 0.62, 0.78), rot=(0, 0, yaw), seg=14, rings=9)
    part.cyl(P(0.95, 0, 0.2), P(1.55, 0, 1.05), 0.42, 0.3, color, seg=10)
    part.sphere(P(1.82, 0, 1.22), 0.44, color, scale=(1.25, 0.72, 0.85), rot=(0, 0, yaw), seg=12, rings=8)
    part.cyl(P(2.05, 0, 1.56), P(2.12, 0, 1.86), 0.1, 0.04, "#8b6b4c", seg=6)
    part.sphere(P(1.42, 0, 0.06), 0.16, "#3b3b4f", seg=8, rings=6)
    for lx in (-0.85, 0.8):
        for ly in (-0.32, 0.32):
            part.cyl(P(lx, ly, -0.25), P(lx + (0.22 if lx > 0 else -0.18), ly, -1.45), 0.16, 0.11, color, seg=7)
    part.cyl(P(-1.35, 0, 0.15), P(-2.05, 0, -0.35), 0.22, 0.07, "#6d5b8e", seg=7)


def build_carousel(cx=52.0, cy=-24.0):
    part = Part()
    # 台阶与转盘
    part.cyl((cx, cy, 0.0), (cx, cy, 0.45), 14.8, 14.6, "#f4e7cb", seg=32)
    part.cyl((cx, cy, 0.45), (cx, cy, 1.1), 13.6, 13.4, "#ffd9a8", seg=32)
    part.torus((cx, cy, 1.15), 13.3, 0.36, "#ff8a7a", normal=(0, 0, 1), major=40, minor=6)
    # 中柱（彩色分段）
    bands = ["#ff8a7a", "#fff3dc", "#ffd166", "#fff3dc", "#6fd3c7", "#fff3dc"]
    z0 = 1.1
    for i, c in enumerate(bands):
        part.cyl((cx, cy, z0), (cx, cy, z0 + 1.25), 1.6, 1.5, c, seg=16)
        z0 += 1.25
    # 立杆与木马
    n_horses = 10
    for i in range(n_horses):
        a = math.tau * i / n_horses
        px, py = cx + 9.9 * math.cos(a), cy + 9.9 * math.sin(a)
        part.cyl((px, py, 1.1), (px, py, 9.0), 0.13, 0.13, "#ffe9b8", seg=6)
        horse_z = 3.1 if i % 2 == 0 else 4.25
        _horse(part, px, py, horse_z, a + math.pi / 2, CANDY[i % len(CANDY)])
    # 顶棚：16 片条纹锥面
    roof_faces = part.cyl((cx, cy, 8.8), (cx, cy, 13.6), 14.6, 0.9, "#ff8a7a", seg=16, caps=True)
    for f in roof_faces:
        if len(f.verts) != 4:
            continue
        c = f.calc_center_median()
        ang = math.atan2(c.y - cy, c.x - cx) % math.tau
        idx = int(ang / math.tau * 16) % 16
        part.paint([f], "#ff8a7a" if idx % 2 == 0 else "#fff1d6", smooth=True)
    part.torus((cx, cy, 8.8), 14.6, 0.5, "#ffd166", normal=(0, 0, 1), major=40, minor=6)
    part.torus((cx, cy, 9.9), 10.9, 0.32, "#fff3dc", normal=(0, 0, 1), major=36, minor=6)
    # 顶饰
    part.sphere((cx, cy, 13.95), 0.95, "#ffd166", seg=12, rings=8)
    part.cyl((cx, cy, 14.5), (cx, cy, 17.6), 0.12, 0.08, "#fff4e4", seg=6)
    part.box((cx + 1.3, cy, 16.8), (2.8, 0.14, 1.5), "#6fd3c7", bevel=0.05, seg=1)
    # 入口装饰拱
    part.torus((cx, cy - 14.9, 3.2), 2.6, 0.3, "#6fd3c7", normal=(0, 1, 0), major=20, minor=6, arc=math.pi)
    part.sphere((cx, cy - 15.1, 6.1), 0.6, "#ffd166", seg=10, rings=7)
    return part.to_object("POI__carousel")


# ---------------------------------------------------------------------------
# 雨林漂流
# ---------------------------------------------------------------------------
def _palm(part, x, y, height, lean, color="#5fb86a", trunk="#9b7a55"):
    top = (x + lean, y + lean * 0.4, height)
    part.cyl((x, y, 0.0), top, 0.42, 0.24, trunk, seg=7)
    for i in range(6):
        a = math.tau * i / 6
        tip = (top[0] + 3.6 * math.cos(a), top[1] + 3.6 * math.sin(a), height - 0.9 + 0.5 * (i % 2))
        mid = (top[0] + 1.5 * math.cos(a), top[1] + 1.5 * math.sin(a), height + 0.55)
        part.cyl(top, mid, 0.12, 0.75, color, seg=5, caps=False)
        part.cyl(mid, tip, 0.75, 0.06, color, seg=5, caps=False)


def build_rainforest_rafting(cx=-108.0, cy=2.0):
    part = Part()
    # 主岩山
    rock_faces = part.ico((cx - 2, cy + 2, 8.0), 1.0, "#97a7b4", scale=(12.5, 11.0, 13.0), subdiv=2, jitter=0.08, seed=5)
    for f in rock_faces:
        c = f.calc_center_median()
        if c.z > 15.5:
            part.paint([f], "#6fc47d")
        elif c.z > 11.0:
            part.paint([f], "#84c98c")
    part.ico((cx + 10, cy - 6, 4.0), 1.0, "#8b9aa8", scale=(7.0, 8.0, 7.5), subdiv=2, jitter=0.08, seed=9)
    part.ico((cx - 12, cy - 8, 3.0), 1.0, "#a2b1bd", scale=(6.5, 6.0, 6.0), subdiv=2, jitter=0.08, seed=13)
    part.ico((cx - 9, cy + 12, 2.5), 1.0, "#92a3b0", scale=(5.5, 5.5, 4.8), subdiv=2, jitter=0.07, seed=17)
    # 山顶瀑布（朝向湖面，即 +X 侧）
    part.box((cx + 7.4, cy - 2.2, 7.6), (1.5, 4.4, 14.4), "#a9e8f5", rot=(0, 0.16, 0), bevel=0.45, seg=2)
    part.box((cx + 7.9, cy - 2.2, 5.0), (0.6, 2.6, 9.6), "#e8fbff", rot=(0, 0.16, 0), bevel=0.2, seg=1)
    # 水潭与水花
    part.cyl((cx + 12.5, cy - 2.2, 0.05), (cx + 12.5, cy - 2.2, 0.42), 7.6, 7.2, "#5fd3ee", seg=22)
    for i, (ox, oy, r) in enumerate([(9.6, -2.2, 1.1), (10.4, -0.8, 0.8), (10.2, -3.6, 0.85), (8.8, -1.6, 0.6)]):
        part.sphere((cx + ox, cy + oy, 0.75), r, "#f4fdff", seg=10, rings=7)
    # 漂流槽（绕岩山的闭合高架水道）
    flume_pts = []
    for i in range(12):
        a = math.tau * i / 12
        r = 19.0 + 2.6 * math.sin(a * 2 + 0.6)
        z = 5.2 + 2.6 * math.sin(a + 1.2) + 1.6 * math.cos(a * 2)
        flume_pts.append(Vector((cx + r * math.cos(a), cy + r * math.sin(a), max(3.6, z))))
    samples = catmull_rom(flume_pts, samples=4, closed=True)
    for i in range(len(samples)):
        p = samples[i]
        nxt = samples[(i + 1) % len(samples)]
        t = nxt - p
        th = Vector((t.x, t.y, 0.0))
        if th.length < 1e-5:
            continue
        th.normalize()
        perp = Vector((-th.y, th.x, 0.0))
        yaw = math.atan2(t.y, t.x)
        seg_len = t.length
        part.box((p.x, p.y, p.z), (seg_len * 1.15, 3.0, 0.55), "#c58f5a", rot=(0, 0, yaw), bevel=0.12, seg=1)
        for side in (-1.45, 1.45):
            q = p + perp * side
            part.box((q.x, q.y, p.z + 0.55), (seg_len * 1.15, 0.3, 1.0), "#a8713f", rot=(0, 0, yaw), bevel=0.08, seg=1)
        if i % 5 == 0:
            part.cyl((p.x, p.y, 0.0), (p.x, p.y, p.z - 0.25), 0.4, 0.32, "#8d6c4b", seg=6)
            part.cyl((p.x, p.y, 0.0), (p.x, p.y, 0.45), 0.8, 0.65, "#7c8b99", seg=8)
    # 槽内水面（沿槽中心线的浅蓝水带与白色水纹）
    water_rings = []
    for i, p in enumerate(samples):
        nxt = samples[(i + 1) % len(samples)]
        t = nxt - p
        th = Vector((t.x, t.y, 0.0))
        if th.length < 1e-5:
            th = Vector((1, 0, 0))
        th.normalize()
        perp = Vector((-th.y, th.x, 0.0))
        l = part.bm.verts.new((p.x + perp.x * 1.24, p.y + perp.y * 1.24, p.z + 0.43))
        r = part.bm.verts.new((p.x - perp.x * 1.24, p.y - perp.y * 1.24, p.z + 0.43))
        water_rings.append((l, r))
    for i in range(len(water_rings)):
        a = water_rings[i]
        b = water_rings[(i + 1) % len(water_rings)]
        try:
            f = part.bm.faces.new((a[0], b[0], b[1], a[1]))
        except ValueError:
            continue
        part.paint([f], "#8fe8fa" if i % 4 == 0 else "#5fd3ee", smooth=True)
    # 原木船
    for k, idx in enumerate((6, 19, 33)):
        p = samples[idx % len(samples)]
        nxt = samples[(idx + 1) % len(samples)]
        yaw = math.atan2(nxt.y - p.y, nxt.x - p.x)
        part.cyl((p.x - 1.9 * math.cos(yaw), p.y - 1.9 * math.sin(yaw), p.z + 0.7),
                 (p.x + 1.9 * math.cos(yaw), p.y + 1.9 * math.sin(yaw), p.z + 0.7), 0.78, 0.78, "#8b5a3a", seg=10)
        part.sphere((p.x, p.y, p.z + 1.05), 0.62, "#f2c27a", scale=(1.3, 0.7, 0.75), rot=(0, 0, yaw), seg=10, rings=7)
    # 热带植物
    for px, py, h, lean in [(cx - 22, cy - 16, 10, 1.6), (cx + 20, cy + 16, 11, -1.4), (cx - 20, cy + 17, 9.5, -1.2),
                            (cx + 17, cy - 20, 9, 1.2), (cx - 4, cy - 23, 8.4, 0.8), (cx + 23, cy - 2, 8.0, 1.0)]:
        _palm(part, px, py, h, lean)
    # 入口木牌
    part.cyl((cx + 26.5, cy + 6, 0), (cx + 26.5, cy + 6, 4.4), 0.3, 0.28, "#8d6c4b", seg=8)
    part.box((cx + 24.6, cy + 6, 4.2), (0.4, 7.4, 1.9), "#f4e2b8", bevel=0.2, seg=2)
    part.box((cx + 24.35, cy + 6, 4.2), (0.2, 5.6, 0.7), "#4f9c66", bevel=0.1, seg=1)
    return part.to_object("POI__river_rafting")