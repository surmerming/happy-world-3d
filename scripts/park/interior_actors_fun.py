"""欢乐天地：入口/中心湖/餐厅/亲子区等内部场景的卡通吉祥物与道具模型。"""
import math

from park_lib import Part

tau = math.tau


def mascot(p, kind="bear"):
    """舞台吉祥物：站立挥手，脚下原点，+Y 为正面。"""
    body, belly, accent = {
        "bear": ("#ffb04f", "#fff3dc", "#ff8a7a"),
        "rabbit": ("#ff9ecb", "#fff3dc", "#ffd166"),
        "duck": ("#6fd3c7", "#fff8ec", "#ffd166"),
    }[kind]
    # 腿与脚
    for side in (-1, 1):
        p.cyl((side * 0.22, 0, 0.08), (side * 0.2, 0, 0.62), 0.17, 0.2, accent, seg=8)
        p.sphere((side * 0.22, 0.08, 0.1), 0.22, accent, scale=(1.0, 1.3, 0.62), seg=10, rings=6)
    # 身体 + 肚皮
    p.sphere((0, 0, 1.06), 0.52, body, scale=(1.0, 0.86, 1.12), seg=14, rings=9)
    p.sphere((0, 0.42, 1.0), 0.36, belly, scale=(0.86, 0.42, 1.0), seg=12, rings=7)
    # 手臂：右手高举挥手
    p.cyl((-0.5, 0.05, 1.25), (-0.74, 0.22, 0.86), 0.15, 0.13, body, seg=8)
    p.sphere((-0.78, 0.24, 0.8), 0.17, belly, seg=9, rings=6)
    p.cyl((0.48, 0.05, 1.28), (0.86, 0.1, 1.78), 0.15, 0.13, body, seg=8)
    p.sphere((0.9, 0.1, 1.86), 0.18, belly, seg=9, rings=6)
    # 头
    p.sphere((0, 0.02, 1.86), 0.46, body, seg=14, rings=9)
    p.sphere((0, 0.42, 1.78), 0.3, belly, scale=(0.95, 0.42, 0.82), seg=12, rings=7)
    # 耳朵 / 头饰
    if kind == "rabbit":
        for side in (-1, 1):
            p.sphere((side * 0.2, 0, 2.42), 0.2, body, scale=(0.62, 0.42, 2.1), rot=(0, 0, side * -0.16), seg=10, rings=7)
            p.sphere((side * 0.2, 0.06, 2.42), 0.12, "#ffd9e6", scale=(0.58, 0.3, 1.8), rot=(0, 0, side * -0.16), seg=8, rings=6)
    elif kind == "bear":
        for side in (-1, 1):
            p.sphere((side * 0.34, 0, 2.2), 0.2, body, seg=10, rings=7)
            p.sphere((side * 0.34, 0.08, 2.2), 0.11, belly, seg=8, rings=6)
    else:
        p.sphere((0, 0.02, 2.3), 0.24, "#fff3dc", scale=(0.5, 0.5, 1.1), seg=10, rings=7)
        p.sphere((0, 0.06, 2.46), 0.12, accent, seg=8, rings=6)
    # 眼睛与鼻子 / 嘴
    for side in (-1, 1):
        p.sphere((side * 0.17, 0.4, 1.96), 0.075, "#2a2a3a", seg=8, rings=6)
        p.sphere((side * 0.22, 0.37, 1.82), 0.06, "#ff9ecb", scale=(1, 0.4, 1), seg=7, rings=5)
    if kind == "duck":
        p.sphere((0, 0.56, 1.76), 0.16, "#ff9f2e", scale=(1.35, 0.9, 0.42), seg=10, rings=6)
    else:
        p.sphere((0, 0.52, 1.8), 0.1, "#3b3b4f", scale=(1.2, 0.8, 0.85), seg=8, rings=6)
        p.sphere((0, 0.5, 1.64), 0.14, "#fff3dc", scale=(1.1, 0.45, 0.92), seg=8, rings=6)
    # 胸前小星星
    p.sphere((0, 0.5, 1.16), 0.13, accent, seg=8, rings=6, glow=True)


def parade_boat(p, hull="#ff8a7a", accent="#ffd166", head="swan"):
    """湖面巡游花船：本地 +Y 为船头，水面原点在 z=0.3。"""
    # 船体
    p.sphere((0, 0, 0.3), 1.0, hull, scale=(1.05, 2.25, 0.42), seg=18, rings=10)
    p.sphere((0, 0.05, 0.46), 1.0, "#fff6e4", scale=(0.86, 1.9, 0.3), seg=16, rings=8)
    p.torus((0, 0, 0.56), 0.92, 0.12, accent, normal=(0, 0, 1), major=26, minor=6, scale=(1.0, 2.05, 1.0))
    # 甲板与围栏
    p.disc((0, 0, 0.5), 0.8, 0.1, "#ffe4b8", seg=24)
    for sy in (-1, 0, 1):
        for side in (-1, 1):
            px = side * 0.78 * (1.0 - abs(sy) * 0.16)
            p.cyl((px, sy * 1.1, 0.6), (px, sy * 1.1, 1.2), 0.045, 0.04, "#fff3dc", seg=6)
    for side in (-1, 1):
        p.cyl((side * 0.78, -1.05, 1.18), (side * 0.72, 1.0, 1.18), 0.04, 0.04, "#fff3dc", seg=5)
    # 顶棚立柱与条纹棚
    for sx in (-0.68, 0.68):
        for sy in (-0.72, 0.72):
            p.cyl((sx, sy, 0.6), (sx, sy, 2.06), 0.055, 0.05, "#fff3dc", seg=6)
    p.box((0, 0, 2.12), (1.84, 1.94, 0.16), "#fff6e4", bevel=0.08, seg=2)
    for k in range(4):
        p.box((-0.72 + k * 0.48, 0, 2.24), (0.24, 1.86, 0.14), hull if k % 2 == 0 else accent, bevel=0.04, seg=1)
    p.cyl((0, 0, 2.3), (0, 0, 2.62), 0.04, 0.035, "#fff3dc", seg=5)
    p.sphere((0, 0, 2.72), 0.16, accent, seg=8, rings=6, glow=True)
    # 四角灯笼
    for sx in (-0.76, 0.76):
        for sy in (-0.84, 0.84):
            p.sphere((sx, sy, 1.96), 0.15, "#ffe7a8", seg=9, rings=6, glow=True)
    # 船头天鹅 / 火烈鸟装饰
    if head == "swan":
        p.cyl((0, 1.55, 0.5), (0, 1.95, 1.36), 0.2, 0.13, "#fff8ec", seg=10)
        p.sphere((0, 2.06, 1.52), 0.26, "#fff8ec", seg=12, rings=8)
        p.cyl((0, 2.28, 1.56), (0, 2.62, 1.48), 0.14, 0.03, "#ff9f2e", seg=8)
        p.sphere((0, 2.06, 1.66), 0.28, hull, scale=(1.05, 0.9, 0.5), seg=10, rings=6)
        for side in (-1, 1):
            p.sphere((side * 1.0, -0.25, 0.62), 0.5, "#fff8ec", scale=(0.72, 1.05, 0.36), rot=(0, 0, side * 0.35), seg=12, rings=7)
    else:
        for side in (-1, 1):
            p.sphere((side * 0.6, 1.35, 0.98), 0.72, "#ff9ecb", scale=(0.62, 1.15, 0.42), seg=12, rings=7)
            p.cyl((side * 0.36, 1.72, 0.56), (side * 0.28, 2.05, 1.72), 0.11, 0.08, "#ff9ecb", seg=8)
            p.sphere((side * 0.28, 2.08, 1.82), 0.19, "#ff9ecb", seg=10, rings=7)
            p.cyl((side * 0.28, 2.22, 1.84), (side * 0.26, 2.48, 1.66), 0.1, 0.025, "#3b3b4f", seg=7)
    # 船尾小旗
    p.cyl((0, -1.72, 0.6), (0, -1.72, 1.9), 0.04, 0.03, "#fff3dc", seg=5)
    p.box((0, -1.86, 1.72), (0.04, 0.42, 0.34), accent, bevel=0.03, seg=1, glow=True)


def float_lily(p, color="#ff9ecb", glow="#ffe7a8"):
    """湖面发光花灯浮台：本地原点在水面。"""
    p.disc((0, 0, 0.0), 1.05, 0.12, "#fff3dc", seg=20)
    p.torus((0, 0, 0.12), 1.0, 0.1, color, normal=(0, 0, 1), major=22, minor=6)
    for k in range(6):
        a = tau * k / 6
        p.sphere((0.62 * math.cos(a), 0.62 * math.sin(a), 0.28), 0.36, color, scale=(1.15, 0.62, 0.48), rot=(0, 0, a), seg=10, rings=6)
    p.sphere((0, 0, 0.52), 0.38, glow, seg=12, rings=8, glow=True)


def stroller(p, color="#ff8a7a"):
    """童车：本地 +Y 为推行方向，四轮着地。"""
    # 车轮
    for sx in (-0.32, 0.32):
        p.cyl((sx - 0.07, -0.38, 0.23), (sx + 0.07, -0.38, 0.23), 0.23, 0.23, "#3b3b4f", seg=14)
        p.cyl((sx - 0.08, -0.38, 0.23), (sx + 0.08, -0.38, 0.23), 0.1, 0.1, "#e8e8ef", seg=10)
    for sx in (-0.26, 0.26):
        p.cyl((sx - 0.06, 0.46, 0.17), (sx + 0.06, 0.46, 0.17), 0.17, 0.17, "#3b3b4f", seg=12)
        p.cyl((sx - 0.07, 0.46, 0.17), (sx + 0.07, 0.46, 0.17), 0.07, 0.07, "#e8e8ef", seg=8)
    # 车架
    for side in (-1, 1):
        p.cyl((side * 0.34, -0.38, 0.28), (side * 0.34, 0.46, 0.28), 0.035, 0.035, "#d8dbe6", seg=6)
        p.cyl((side * 0.3, 0.44, 0.3), (side * 0.3, 0.02, 0.9), 0.04, 0.04, "#d8dbe6", seg=6)
        p.cyl((side * 0.34, -0.36, 0.32), (side * 0.3, -0.6, 1.08), 0.04, 0.04, "#d8dbe6", seg=6)
    p.cyl((-0.32, -0.6, 1.08), (0.32, -0.6, 1.08), 0.055, 0.055, "#3b3b4f", seg=8)
    # 座椅、靠背与遮阳篷
    p.box((0, 0.08, 0.68), (0.56, 0.56, 0.24), color, bevel=0.12, seg=2)
    p.box((0, -0.2, 0.88), (0.56, 0.16, 0.56), color, rot=(-0.22, 0, 0), bevel=0.1, seg=2)
    p.sphere((0, -0.16, 1.14), 0.36, color, scale=(1.0, 1.05, 0.72), seg=12, rings=8)
    p.sphere((0, 0.06, 1.24), 0.3, "#fff8ec", scale=(0.88, 0.9, 0.36), seg=10, rings=6)
    # 前扶手与置物篮
    p.cyl((-0.28, 0.38, 0.86), (0.28, 0.38, 0.86), 0.04, 0.04, "#fff3dc", seg=6)
    p.box((0, -0.08, 0.36), (0.48, 0.52, 0.16), "#ffd166", bevel=0.06, seg=1)
    p.sphere((0, 0.6, 0.36), 0.12, "#ffd166", seg=8, rings=6, glow=True)


def butterfly_wing(p, side, color):
    """蝴蝶单侧翅膀：几何沿 X 伸出，铰链在原点（用于绕本地 Z 轴扇动）。"""
    s = 1 if side > 0 else -1
    # Fan veins, curved leading edge and paired scalloped hindwings.
    import pavilion
    for fore in (True,False):
        def edge(t):
            a=-1.24+t*3.13
            r=1+.056*math.sin(19*t)**2
            if fore:
                return .14+.246*r*math.cos(a)+.057*math.sin(a),.121+.193*math.sin(a)
            return .114+.16*r*math.cos(a),-.124-.143*math.sin(a)
        def wing(t,u):
            x,y=edge(t)
            return s*x*u, y*u, (.011 if fore else 0)+.024*u*math.sin(t*math.pi)
        for i in range(9):
            def tile(t,u):
                return wing((i+t)/9,.018+.982*u)
            reverse=fore==(s>0)
            pavilion.panel(p,tile,"#37253c",6,3,reverse)
            pavilion.panel(p,lambda t,u:(*tile(t,u)[:2],tile(t,u)[2]-.004),"#603851",6,3,not reverse)
            def inset(t,u):
                X,Y,Z=tile(.054+.892*t,.038+u*(.65+.158*math.sin(i*.42)))
                return X,Y,Z+.002
            pavilion.panel(p,inset,color,6,3,reverse)
            dot=tile(.5,.91)
            p.sphere((dot[0],dot[1],dot[2]+.002),.009,"#ffefd0",scale=(1,1,.19),seg=8,rings=4)


def little_star(p, x, y, z, r, color, glow=True):
    """立体五角星装饰（用扁球近似）。"""
    p.sphere((x, y, z), r, color, scale=(1, 1, 0.42), seg=10, rings=6, glow=glow)