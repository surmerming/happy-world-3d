"""欢乐天地：极地世界（全园地标）。对照设计图重建：
冰山雪峰 + 破冰而出的巨型鲸鱼 + 冰瀑水潭 + 浮冰/企鹅 + 玻璃穹顶入口。
"""
import math

from park_lib import Part


def _ice_peak(part, x, y, rx, ry, h, seed, base_z=2.0):
    """低多边形冰峰：顶部雪白，中部冰蓝，背光面偏青。"""
    faces = part.ico((x, y, base_z + h * 0.32), 1.0, "#d7eef9", scale=(rx, ry, h * 0.72),
                     subdiv=2, jitter=0.16, seed=seed, smooth=False)
    for f in faces:
        c = f.calc_center_median()
        k = (c.z - base_z) / h
        if k > 0.72:
            part.paint([f], "#ffffff", smooth=False)
        elif k > 0.4:
            part.paint([f], "#d9f1fc", smooth=False)
        elif c.x > x + rx * 0.12:
            part.paint([f], "#a6daf0", smooth=False)
        else:
            part.paint([f], "#bfe6f7", smooth=False)


def _floe(part, x, y, z, r, seed, ry=None, color=None):
    faces = part.ico((x, y, z), 1.0, color or "#f2fbff", scale=(r, ry or r * 0.78, r * 0.17),
                     subdiv=1, jitter=0.22, seed=seed, smooth=False)
    for i, f in enumerate(faces):
        part.paint([f], ("#e2f5fc" if i % 3 == 0 else "#f7fdff"), smooth=False)


def _penguin(part, x, y, z, scale=1.0, yaw=0.0):
    """Q 版小企鹅，面朝 -Y（南，面向镜头）。"""
    c, s = math.cos(yaw), math.sin(yaw)

    def P(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, z + lz)

    # 身体、白肚皮、头
    part.sphere(P(0, 0, 0.95 * scale), 0.62 * scale, "#2c3550", scale=(0.95, 0.82, 1.35), seg=12, rings=8)
    part.sphere(P(0, -0.3 * scale, 0.88 * scale), 0.5 * scale, "#fffaf0", scale=(0.76, 0.5, 1.12), seg=12, rings=8)
    part.sphere(P(0, -0.04 * scale, 1.82 * scale), 0.46 * scale, "#2c3550", scale=(1, 0.94, 0.96), seg=12, rings=8)
    # 眼睛
    for side in (-1, 1):
        part.sphere(P(side * 0.2 * scale, -0.36 * scale, 1.92 * scale), 0.085 * scale, "#ffffff", seg=8, rings=6)
        part.sphere(P(side * 0.2 * scale, -0.42 * scale, 1.92 * scale), 0.045 * scale, "#1f2438", seg=8, rings=6)
    # 橙嘴、脚
    part.cyl(P(0, -0.36 * scale, 1.76 * scale), P(0, -0.78 * scale, 1.7 * scale), 0.14 * scale, 0.03 * scale, "#ffa63d", seg=7)
    for side in (-1, 1):
        part.sphere(P(side * 0.26 * scale, -0.12 * scale, 0.08 * scale), 0.24 * scale, "#ffa63d",
                    scale=(1.0, 1.25, 0.35), seg=8, rings=6)
        # 小翅膀
        part.sphere(P(side * 0.56 * scale, 0.02, 1.0 * scale), 0.5 * scale, "#2c3550",
                    scale=(0.24, 0.5, 0.9), rot=(0, side * 0.35, 0), seg=8, rings=6)


def build_whale_pavilion(cx=-34.0, cy=86.0):
    part = Part()

    # ---- 冰台基座 ----
    part.box((cx, cy, 0.8), (64.0, 40.0, 1.6), "#f1e3c8", bevel=2.2, seg=3)
    part.box((cx, cy, 2.4), (60.0, 36.0, 2.2), "#d9eff8", bevel=2.0, seg=3)
    deck_z = 3.5

    # ---- 南侧冰湖水面（椭圆，抬高到冰台之上，南侧清晰可见）----
    pool_y = cy - 10.0
    part.sphere((cx, pool_y, 3.38), 1.0, "#3fb6e2", scale=(27.0, 11.0, 0.72), seg=36, rings=12)
    part.sphere((cx, pool_y - 0.6, 3.56), 1.0, "#63d2ec", scale=(19.0, 7.0, 0.56), seg=32, rings=10)
    for rr, col in ((27.2, "#f4fdff"), (20.0, "#e3f8fd")):
        part.torus((cx, pool_y, 4.08), 1.0, 0.04, col, normal=(0, 0, 1), major=64, minor=6, scale=(rr, rr * 11.0 / 27.0, 1))

    # ---- 冰山雪峰群（主峰在后托起鲸鱼；前侧冰脊收在北半部，给冰湖/冰瀑让出视野）----
    _ice_peak(part, cx + 2, cy + 15, 12, 7, 10, 36, base_z=2.0)
    _ice_peak(part, cx + 27, cy + 3, 7.5, 8.0, 17, 33, base_z=2.0)
    _ice_peak(part, cx - 27, cy + 3, 7.5, 8.0, 18, 32, base_z=2.0)
    _ice_peak(part, cx + 18, cy - 0.5, 8.2, 6.0, 11, 35, base_z=2.0)
    _ice_peak(part, cx - 18, cy - 0.5, 8.2, 6.0, 12, 34, base_z=2.0)
    _ice_peak(part, cx + 8.6, cy - 2.2, 6.0, 4.8, 10.5, 37, base_z=2.0)
    _ice_peak(part, cx - 8.6, cy - 2.2, 6.0, 4.8, 11.5, 38, base_z=2.0)
    _ice_peak(part, cx, cy + 9, 22, 14, 28, 31, base_z=2.0)

    # ---- 鲸鱼（破冰而出，面向南侧湖面）----
    WZ = 10.0
    body_y = cy - 2.0
    part.sphere((cx, body_y, 18.0 + WZ), 1.0, "#4f8fe8", scale=(27.0, 16.0, 13.8), seg=28, rings=18)
    part.sphere((cx, body_y - 5.2, 12.6 + WZ), 1.0, "#d8edff", scale=(21.5, 10.6, 8.8), seg=24, rings=14)
    part.sphere((cx, body_y - 11.0, 16.2 + WZ), 1.0, "#5b98ee", scale=(16.5, 12.2, 11.6), seg=24, rings=14)
    for k in range(4):
        part.box((cx, body_y - 20.6 + k * 0.2, 9.4 + WZ + k * 1.5), (20.0 - k * 2.2, 1.6, 0.42), "#bcdcf7",
                 rot=(0.24, 0, 0), bevel=0.2, seg=1)
    for side in (-1, 1):
        ex = cx + side * 11.2
        part.sphere((ex, body_y - 20.4, 18.4 + WZ), 2.05, "#fffdf8", scale=(1, 0.62, 1), seg=14, rings=9)
        part.sphere((ex + side * 0.25, body_y - 21.1, 18.2 + WZ), 1.15, "#2c3550", scale=(1, 0.6, 1), seg=12, rings=8)
        part.sphere((ex + side * 0.55, body_y - 21.6, 18.65 + WZ), 0.38, "#ffffff", seg=8, rings=6)
        part.sphere((cx + side * 15.6, body_y - 18.6, 14.5 + WZ), 1.25, "#ffb3c1", scale=(1, 0.5, 0.72), seg=10, rings=7)
    # 微笑嘴角（中间平缓、两侧微微上扬的弧线）
    part.sphere((cx, body_y - 22.8, 12.5 + WZ), 1.0, "#3f7fdc", scale=(5.4, 0.52, 0.46), seg=14, rings=7)
    for side in (-1, 1):
        part.sphere((cx + side * 4.5, body_y - 22.55, 12.82 + WZ), 1.0, "#3f7fdc", scale=(2.6, 0.48, 0.42),
                    rot=(0, 0, side * 0.24), seg=12, rings=7)
    # 侧鳍
    for side in (-1, 1):
        part.sphere((cx + side * 24.5, body_y - 3.0, 12.6 + WZ), 1.0, "#3f7fdc", scale=(8.2, 4.6, 1.9),
                    rot=(0, 0, side * -0.42), seg=16, rings=9)
    # 尾柄与尾鳍
    part.cyl((cx, cy + 13.0, 18.0 + WZ), (cx, cy + 24.0, 29.5 + WZ), 8.0, 3.0, "#4f8fe8", seg=18)
    for side in (-1, 1):
        part.sphere((cx + side * 7.2, cy + 25.6, 31.4 + WZ), 1.0, "#5b98ee", scale=(9.6, 4.4, 1.8),
                    rot=(0, side * 0.36, side * -0.3), seg=16, rings=9)
    # 喷水柱与水滴
    jet_y = body_y - 4.0
    part.cyl((cx, jet_y, 30.0 + WZ), (cx, jet_y, 34.0 + WZ), 1.05, 0.8, "#c9f2ff", seg=10)
    part.sphere((cx, jet_y, 35.4 + WZ), 1.75, "#d9f6ff", scale=(1.2, 1.0, 1.1), seg=14, rings=9)
    for dx, dz, r in [(-2.9, 34.4, 0.85), (2.9, 34.8, 0.9), (-1.8, 37.0, 0.7), (1.9, 37.3, 0.72), (0.0, 38.3, 0.62)]:
        part.sphere((cx + dx, jet_y, dz + WZ), r, "#e6f9ff", seg=10, rings=7)

    # ---- 冰瀑（从鲸腹/山体跌入冰湖）----
    part.box((cx, cy - 5.8, 23.0), (8.4, 2.4, 7.0), "#e8fbff", rot=(0.24, 0, 0), bevel=1.0, seg=2)
    part.box((cx, cy - 8.6, 14.2), (11.0, 3.0, 9.4), "#cdf2fd", rot=(0.3, 0, 0), bevel=1.2, seg=2)
    part.box((cx, cy - 11.8, 7.6), (13.4, 4.0, 5.6), "#b2e9f9", rot=(0.26, 0, 0), bevel=1.2, seg=2)
    for ox, w, z0, z1 in [(-2.6, 1.0, 15.0, 23.5), (0.4, 1.3, 10.5, 25.5), (2.9, 0.9, 13.0, 22.5)]:
        part.box((cx + ox, cy - 10.2 - (1.4 if ox == 0.4 else 0), (z0 + z1) * 0.5), (w, 0.6, z1 - z0), "#f8feff",
                 rot=(0.28, 0, 0), bevel=0.28, seg=1)
    # 落水水花
    for ox, oy, r in [(-4.6, -13.4, 1.9), (0.8, -14.2, 2.5), (5.2, -13.2, 1.8), (-1.8, -15.6, 1.3), (3.2, -15.4, 1.2)]:
        part.sphere((cx + ox, cy + oy, 4.25), r, "#f4fdff", scale=(1.25, 0.9, 0.62), seg=12, rings=8)

    # ---- 浮冰与企鹅（冰湖南侧水面上）----
    _floe(part, cx - 19.5, cy - 12.6, 4.22, 3.3, 41)
    _floe(part, cx - 13.0, cy - 17.0, 4.22, 2.2, 42)
    _floe(part, cx + 18.6, cy - 11.8, 4.22, 3.4, 43)
    _floe(part, cx + 12.4, cy - 16.8, 4.22, 2.0, 44)
    _floe(part, cx + 23.2, cy - 8.2, 4.22, 1.8, 45)
    _floe(part, cx - 23.4, cy - 7.6, 4.22, 1.9, 46)
    _penguin(part, cx + 18.0, cy - 11.4, 4.78, scale=0.95, yaw=0.2)
    _penguin(part, cx + 20.3, cy - 10.6, 4.75, scale=0.72, yaw=-0.35)
    _penguin(part, cx - 19.3, cy - 12.2, 4.78, scale=0.82, yaw=0.3)

    # ---- 玻璃穹顶入口（西南侧水岸，对应设计图冰屋）----
    gx, gy, gz = cx - 24.6, cy - 14.2, deck_z - 0.2
    part.sphere((gx, gy, gz), 5.0, "#9fe6f5", scale=(1.12, 1.15, 0.98), seg=20, rings=12)
    part.torus((gx, gy, gz), 5.0, 0.26, "#f8fdff", normal=(1, 0, 0), major=28, minor=6, arc=math.pi, scale=(1.16, 1.0, 1.0))
    part.torus((gx, gy, gz), 5.0, 0.26, "#f8fdff", normal=(0, 1, 0), major=28, minor=6, arc=math.pi, scale=(1.12, 1.0, 1.0))
    part.torus((gx, gy, gz + 2.3), 4.45, 0.22, "#f8fdff", normal=(0, 0, 1), major=28, minor=6)
    part.box((gx, gy - 5.15, gz + 1.9), (3.4, 1.4, 3.8), "#1f3f70", bevel=0.55, seg=2)
    part.torus((gx, gy - 5.25, gz + 0.4), 2.3, 0.42, "#fff6e4", normal=(0, 1, 0), major=20, minor=6, arc=math.pi)

    # ---- 入口牌与角旗 ----
    part.cyl((cx + 2.8, cy - 19.4, deck_z), (cx + 2.8, cy - 19.4, 7.2), 0.16, 0.14, "#fff4e4", seg=6)
    part.box((cx + 2.8, cy - 19.55, 6.6), (13.2, 0.55, 2.3), "#fff6e4", bevel=0.36, seg=2)
    for i in range(5):
        part.sphere((cx - 1.8 + i * 2.3, cy - 19.9, 6.6), 0.56, ["#4f8fe8", "#6fd3c7", "#ffd166", "#ff9ecb", "#4f8fe8"][i], seg=10, rings=7)
    for side in (-1, 1):
        fx, fy = cx + side * 28.2, cy - 16.2
        part.cyl((fx, fy, deck_z), (fx, fy, 11.6), 0.14, 0.1, "#fff4e4", seg=6)
        part.box((fx + side * 1.5, fy, 10.6), (3.0, 0.16, 1.6), "#ffd166" if side < 0 else "#ff9ecb", bevel=0.06, seg=1)

    return part.to_object("POI__polar_world")