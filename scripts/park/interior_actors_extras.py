"""欢乐天地：第二波内部场景角色建模（极地动物 / 深海鱼 / 雪人王）。

全部在本地坐标系内建模：+Y 为前方，+Z 向上，原点在脚底（或身体中心）。
"""
import math

tau = math.tau


def snowman_king(p, z0=0.0):
    """极地转转杯中央的戴礼帽雪人王（面朝 -Y 入口方向）。"""
    white = "#f8fcff"
    # 三层雪球身体
    p.sphere((0, 0, z0 + 1.3), 1.28, white, seg=18, rings=11)
    p.sphere((0, 0, z0 + 2.85), 1.0, white, seg=16, rings=10)
    p.sphere((0, 0, z0 + 4.15), 0.78, white, seg=14, rings=9)
    # 纽扣
    for y, zz in ((-1.22, 0.95), (-1.25, 1.5), (-0.95, 2.6), (-0.94, 3.12)):
        p.sphere((0, y, z0 + zz), 0.11, "#2b3550", seg=8, rings=5)
    # 围巾
    p.torus((0, 0, z0 + 3.56), 0.8, 0.2, "#ff8a7a", normal=(0, 0, 1), major=22, minor=7)
    p.box((-0.62, -0.62, z0 + 2.92), (0.34, 0.14, 0.95), "#ff8a7a", rot=(0.12, 0, 0.18), bevel=0.06, seg=1)
    p.box((-0.66, -0.68, z0 + 2.52), (0.3, 0.1, 0.15), "#fff3dc", rot=(0.12, 0, 0.18), bevel=0.04, seg=1)
    # 礼帽
    p.disc((0, 0, z0 + 4.82), 0.94, 0.12, "#2b3550", seg=24)
    p.cyl((0, 0, z0 + 4.9), (0, 0, z0 + 5.66), 0.58, 0.56, "#2b3550", seg=20)
    p.torus((0, 0, z0 + 5.02), 0.6, 0.085, "#ffd166", normal=(0, 0, 1), major=22, minor=5, glow=True)
    # 胡萝卜鼻子
    p.cyl((0, -0.66, z0 + 4.12), (0, -1.5, z0 + 3.98), 0.16, 0.025, "#ff9f43", seg=8)
    # 眼睛
    for side in (-1, 1):
        p.sphere((side * 0.28, -0.66, z0 + 4.34), 0.09, "#1d2536", seg=8, rings=5)
        p.sphere((side * 0.29, -0.73, z0 + 4.38), 0.03, "#ffffff", seg=5, rings=3)
    # 煤球微笑
    for k in range(5):
        a = -0.5 + k * 0.25
        p.sphere((math.sin(a) * 0.34, -0.72 + abs(a) * 0.05, z0 + 3.9 - math.cos(a) * 0.16), 0.055, "#2b3550", seg=6, rings=4)
    # 树枝手臂
    for side in (-1, 1):
        p.cyl((side * 1.05, 0, z0 + 2.85), (side * 1.95, -0.25, z0 + 3.62), 0.07, 0.045, "#a8764c", seg=6)
        p.cyl((side * 1.62, -0.15, z0 + 3.32), (side * 1.86, -0.12, z0 + 3.0), 0.045, 0.025, "#a8764c", seg=5)


def penguin(p, kind="emperor"):
    """帝企鹅（默认）：圆滚滚直立，高约 1.05m，面朝 +Y。"""
    dark = "#263247"
    deep = "#1f2a3d"
    white = "#f7fbff"
    # 身体与白肚皮
    p.sphere((0, 0, 0.62), 0.42, dark, scale=(0.84, 0.78, 1.26), seg=14, rings=9)
    p.sphere((0, 0.2, 0.58), 0.36, white, scale=(0.74, 0.48, 1.14), seg=12, rings=8)
    # 头
    p.sphere((0, 0.06, 1.14), 0.28, dark, seg=12, rings=8)
    for side in (-1, 1):
        # 脸颊白斑
        p.sphere((side * 0.11, 0.25, 1.14), 0.11, white, scale=(0.8, 0.5, 0.95), seg=8, rings=5)
        # 眼睛
        p.sphere((side * 0.1, 0.32, 1.18), 0.035, "#12161f", seg=6, rings=4)
        p.sphere((side * 0.11, 0.34, 1.2), 0.012, "#ffffff", seg=4, rings=3)
        # 企鹅黄耳斑（帝企鹅特征）
        if kind == "emperor":
            p.sphere((side * 0.21, 0.16, 1.06), 0.09, "#ffd166", scale=(0.55, 0.45, 1.05), seg=7, rings=5)
        # 鳍状翅膀
        p.sphere((side * 0.4, 0.02, 0.72), 0.34, deep, scale=(0.26, 0.48, 1.12), rot=(0.1, side * 0.22, side * 0.2), seg=9, rings=6)
        # 脚掌
        p.sphere((side * 0.15, 0.13, 0.06), 0.16, "#ffb347", scale=(0.9, 1.45, 0.34), seg=8, rings=5)
    # 喙
    p.cyl((0, 0.3, 1.1), (0, 0.62, 1.04), 0.09, 0.02, "#ff9f2e", seg=7)
    # 小尾巴
    p.sphere((0, -0.34, 0.18), 0.14, deep, scale=(0.8, 1.2, 0.6), seg=7, rings=5)


def polar_bear(p, cub=False):
    """北极熊：成年肩高约 1.75m，幼崽缩小版；面朝 +Y，原点在脚底。"""
    s = 0.62 if cub else 1.0
    # 偏奶油色的毛发，在蓝白雪地里更容易分辨
    fur = "#f2ece0"
    shade = "#ddd4c4"

    def S(x, y, z):
        return (x * s, y * s, z * s)

    # 四条粗壮腿
    for side in (-1, 1):
        for fy in (0.46, -0.44):
            p.cyl(S(side * 0.34, fy, 0.0), S(side * 0.31, fy + 0.02, 0.66), 0.18 * s, 0.16 * s, fur, seg=8)
            p.sphere(S(side * 0.34, fy + 0.06, 0.08), 0.2 * s, shade, scale=(1.0, 1.3, 0.55), seg=8, rings=5)
    # 躯干与肩峰
    p.sphere(S(0, 0, 1.0), 0.72 * s, fur, scale=(0.82, 1.36, 0.86), seg=16, rings=10)
    p.sphere(S(0, 0.44, 1.2), 0.5 * s, fur, scale=(0.8, 0.95, 0.86), seg=12, rings=8)
    # 脖子与头
    p.cyl(S(0, 0.62, 1.24), S(0, 0.92, 1.52), 0.33 * s, 0.28 * s, fur, seg=10)
    p.sphere(S(0, 1.08, 1.62), 0.34 * s, fur, scale=(0.88, 1.06, 0.92), seg=14, rings=9)
    p.sphere(S(0, 1.36, 1.54), 0.19 * s, "#ffffff", scale=(0.95, 1.0, 0.78), seg=10, rings=6)
    p.sphere(S(0, 1.54, 1.58), 0.075 * s, "#2b2f36", scale=(1.1, 0.8, 0.85), seg=8, rings=5)
    for side in (-1, 1):
        # 圆耳朵
        p.sphere(S(side * 0.25, 0.98, 1.86), 0.11 * s, shade, seg=8, rings=5)
        p.sphere(S(side * 0.25, 1.02, 1.86), 0.055 * s, "#d9b8b0", scale=(1, 0.5, 1), seg=6, rings=4)
        # 眼睛
        p.sphere(S(side * 0.18, 1.3, 1.7), 0.042 * s, "#16181d", seg=7, rings=5)
        p.sphere(S(side * 0.19, 1.33, 1.72), 0.015 * s, "#ffffff", seg=4, rings=3)
        # 前掌
        p.sphere(S(side * 0.32, 0.56, 0.07), 0.21 * s, shade, scale=(1.0, 1.25, 0.55), seg=8, rings=5)
    # 尾巴
    p.sphere(S(0, -0.92, 0.92), 0.15 * s, shade, seg=8, rings=5)
    if not cub:
        # 成年熊的红色小围巾
        p.torus(S(0, 0.74, 1.36), 0.36 * s, 0.085 * s, "#e8574a", normal=(0, 1, 0.35), major=20, minor=6)
        p.box(S(-0.34, 0.86, 1.12), (0.18 * s, 0.08 * s, 0.42 * s), "#e8574a", rot=(0.2, 0, 0.2), bevel=0.03, seg=1)


def seal(p, color="#8a99a8"):
    """海豹：趴卧姿态，长约 1.6m，面朝 +Y，原点在腹部下方地面。"""
    light = "#cdd8e0"
    # 圆滚滚的躯干
    p.sphere((0, 0, 0.28), 0.45, color, scale=(0.86, 1.9, 0.68), seg=14, rings=9)
    p.sphere((0, 0.12, 0.2), 0.38, light, scale=(0.78, 1.72, 0.46), seg=12, rings=7)
    # 头与吻部
    p.sphere((0, 0.88, 0.46), 0.28, color, scale=(0.9, 1.0, 0.93), seg=12, rings=8)
    p.sphere((0, 1.1, 0.4), 0.15, light, scale=(0.95, 1.0, 0.8), seg=9, rings=6)
    p.sphere((0, 1.23, 0.43), 0.06, "#2b2f36", seg=7, rings=4)
    for side in (-1, 1):
        p.sphere((side * 0.16, 1.03, 0.56), 0.045, "#14181f", seg=7, rings=5)
        p.sphere((side * 0.17, 1.05, 0.58), 0.016, "#ffffff", seg=4, rings=3)
        # 胡须
        for k in range(3):
            zz = 0.36 + k * 0.03
            p.cyl((side * 0.09, 1.2, zz), (side * 0.3, 1.26, zz + 0.02 + k * 0.02), 0.012, 0.005, "#f2ede2", seg=4)
        # 前鳍
        p.sphere((side * 0.42, 0.5, 0.12), 0.28, color, scale=(0.85, 0.9, 0.22), rot=(0, 0, side * 0.45), seg=9, rings=5)
        # 后鳍
        p.sphere((side * 0.18, -0.92, 0.1), 0.22, color, scale=(0.7, 1.5, 0.25), rot=(0, 0, side * 0.32), seg=8, rings=5)


SHARK_PROFILE = [
    (-1.35, 0.02, 0.05, 0.16),
    (-1.1, 0.0, 0.12, 0.22),
    (-0.6, 0.0, 0.26, 0.32),
    (-0.1, 0.02, 0.34, 0.38),
    (0.35, 0.04, 0.32, 0.35),
    (0.8, 0.02, 0.24, 0.27),
    (1.15, 0.0, 0.14, 0.16),
    (1.45, -0.02, 0.05, 0.07),
]


def shark(p, scale=1.0, color="#5b7c99", belly="#eef3f6", dark="#4a6a86"):
    """礁鲨：流线体型，长约 2.9m，面朝 +Y。"""
    from interior_actors import loft_body

    def S(x, y, z):
        return (x * scale, y * scale, z * scale)

    prof = [(y * scale, zc * scale, rx * scale, rz * scale) for (y, zc, rx, rz) in SHARK_PROFILE]
    loft_body(p, prof, color, belly, mid="#7d99b0", seg=18)
    # 背鳍
    p.sphere(S(0, 0.05, 0.56), 0.34 * scale, dark, scale=(0.16, 1.0, 1.35), rot=(0.32, 0, 0), seg=10, rings=7)
    # 尾鳍（上大下小）
    p.sphere(S(0, -1.42, 0.3), 0.26 * scale, dark, scale=(0.14, 0.75, 1.55), rot=(-0.42, 0, 0), seg=10, rings=6)
    p.sphere(S(0, -1.34, -0.16), 0.18 * scale, dark, scale=(0.14, 0.62, 0.95), rot=(-0.28, 0, 0), seg=8, rings=5)
    for side in (-1, 1):
        # 胸鳍
        p.sphere(S(side * 0.42, 0.3, -0.2), 0.3 * scale, dark, scale=(1.1, 0.6, 0.14), rot=(0.1, side * 0.42, side * -0.42), seg=10, rings=6)
        # 眼睛
        p.sphere(S(side * 0.2, 1.0, 0.12), 0.045 * scale, "#10161f", seg=7, rings=5)
        p.sphere(S(side * 0.21, 1.02, 0.14), 0.015 * scale, "#ffffff", seg=4, rings=3)
        # 鳃裂
        for k in range(3):
            yy = 0.42 + k * 0.11
            p.cyl(S(side * 0.33, yy, -0.05), S(side * 0.33, yy + 0.03, 0.17), 0.02 * scale, 0.02 * scale, "#3a5870", seg=4)
        # 嘴线
        p.cyl(S(side * 0.14, 1.28, -0.12), S(side * 0.02, 1.45, -0.14), 0.025 * scale, 0.018 * scale, "#33495e", seg=5)