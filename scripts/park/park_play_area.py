"""欢乐天地：东南亲子游乐区（戏水广场、迷你驾校、恐龙沙地、转转杯、儿童欢乐天地、亲子服务中心）。"""
import math

from park_lib import Part, catmull_rom

CANDY = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff"]


# ---------------------------------------------------------------------------
# 欢乐戏水广场
# ---------------------------------------------------------------------------
def build_splash_pad(cx=100.0, cy=-62.0):
    part = Part()
    part.box((cx, cy, 0.12), (24.0, 18.0, 0.24), "#fff3dc", bevel=0.12, seg=2)
    tiles = [(-8, -5.5, 10.6, 7.4, "#ffd9e6"), (8, -5.5, 10.6, 7.4, "#d6f0ff"),
             (-8, 5.5, 10.6, 7.4, "#d9f7e4"), (8, 5.5, 10.6, 7.4, "#fff0c2")]
    for ox, oy, w, h, col in tiles:
        part.box((cx + ox, cy + oy, 0.2), (w, h, 0.14), col, bevel=0.08, seg=2)
    # 中心喷泉球
    part.cyl((cx, cy, 0.2), (cx, cy, 0.75), 3.0, 2.6, "#8fb8ff", seg=22)
    part.sphere((cx, cy, 1.5), 1.35, "#7fdff5", seg=16, rings=10)
    part.sphere((cx, cy, 2.7), 0.7, "#d9f7ff", seg=12, rings=8)
    for k in range(6):
        a = math.tau * k / 6 + 0.3
        px, py = cx + 2.0 * math.cos(a), cy + 2.0 * math.sin(a)
        part.sphere((px, py, 3.3 + 0.5 * (k % 2)), 0.42, "#e8fbff", seg=10, rings=7)
        part.cyl((px, py, 0.7), (px, py, 3.0 + 0.5 * (k % 2)), 0.09, 0.05, "#c9f2ff", seg=5)
    # 戏水拱环（多色喷水门）
    for ox, col in [(-6.6, "#ff8a7a"), (6.6, "#6fd3c7")]:
        part.torus((cx + ox, cy + 2.0, 0.4), 3.1, 0.3, col, normal=(0, 1, 0), major=20, minor=6, arc=math.pi)
    # 地面小水柱
    for ox, oy, h in [(-3.6, -4.6, 1.5), (3.6, -4.6, 1.9), (-2.4, 4.2, 1.2), (2.4, 4.2, 1.6)]:
        part.cyl((cx + ox, cy + oy, 0.24), (cx + ox, cy + oy, 0.24 + h), 0.3, 0.14, "#9fe8f8", seg=8)
        part.sphere((cx + ox, cy + oy, 0.5 + h), 0.26, "#e8fbff", seg=8, rings=6)
    # 遮阳伞与休息椅
    for sx, sy in [(cx - 9.5, cy - 6.6), (cx + 9.5, cy + 6.6)]:
        part.cyl((sx, sy, 0.24), (sx, sy, 3.6), 0.12, 0.1, "#fff4e4", seg=6)
        part.cyl((sx, sy, 3.4), (sx, sy, 4.5), 2.3, 0.25, "#ff8a7a", seg=12)
        part.sphere((sx, sy, 4.6), 0.26, "#ffd166", seg=8, rings=6)
        part.box((sx + 2.0, sy - 0.8, 0.72), (1.5, 0.7, 0.48), "#ffd166", bevel=0.18, seg=1)
    return part.to_object("POI__splash_pad")


# ---------------------------------------------------------------------------
# 儿童迷你驾校
# ---------------------------------------------------------------------------
def _mini_car(part, x, y, yaw, color):
    c, s = math.cos(yaw), math.sin(yaw)
    part.box((x, y, 0.72), (2.6, 1.5, 0.8), color, rot=(0, 0, yaw), bevel=0.35, seg=2)
    part.box((x - 0.15 * c, y - 0.15 * s, 1.34), (1.35, 1.25, 0.66), "#dff3ff", rot=(0, 0, yaw), bevel=0.28, seg=2)
    part.box((x - 0.15 * c, y - 0.15 * s, 1.66), (1.45, 1.35, 0.16), color, rot=(0, 0, yaw), bevel=0.08, seg=1)
    for dx in (-0.82, 0.82):
        for dy in (-0.72, 0.72):
            wx, wy = x + dx * c - dy * s, y + dx * s + dy * c
            part.cyl((wx, wy - 0.12, 0.36), (wx, wy + 0.12, 0.36), 0.36, 0.36, "#3b3b4f", seg=10)


def build_kids_driving_school(cx=134.0, cy=-52.0):
    part = Part()
    # 迷你柏油环路
    ring = []
    for i in range(28):
        a = math.tau * i / 28
        ring.append((cx + 11.5 * math.cos(a), cy + 7.6 * math.sin(a)))
    part.ribbon(ring + [ring[0]], 3.4, "#8a93a6", zfunc=lambda x, y: 0.0, offset=0.1, crown=0.06)
    for i in range(0, 28, 2):
        a = math.tau * (i + 0.5) / 28
        part.box((cx + 11.5 * math.cos(a), cy + 7.6 * math.sin(a), 0.2), (0.9, 0.2, 0.05), "#fff6e4", rot=(0, 0, a + math.pi / 2), bevel=0.02, seg=1)
    # 内场
    part.cyl((cx, cy, 0.08), (cx, cy, 0.3), 6.4, 6.2, "#a6e08a", seg=24)
    part.box((cx, cy, 0.95), (3.4, 2.6, 1.3), "#fff3dc", bevel=0.4, seg=2)  # 内场小站台
    # 小车
    _mini_car(part, cx + 11.5, cy - 1.2, math.pi / 2, "#ff8a7a")
    _mini_car(part, cx - 4.8, cy - 7.3, 0.0, "#ffd166")
    _mini_car(part, cx - 11.4, cy + 1.4, -math.pi / 2, "#6fd3c7")
    _mini_car(part, cx + 4.0, cy + 7.2, math.pi, "#8fb8ff")
    # 管理小屋
    sx, sy = cx + 13.4, cy + 7.4
    part.box((sx, sy, 2.0), (4.6, 3.8, 4.0), "#fff3dc", bevel=0.5, seg=2)
    part.box((sx, sy, 4.35), (5.6, 4.8, 0.6), "#ff8a7a", bevel=0.3, seg=2)
    part.box((sx - 0.2, sy - 1.94, 2.4), (2.2, 0.3, 1.2), "#ffe7a8", bevel=0.15, seg=1, glow=True)
    # 入口拱与红绿灯
    part.torus((cx, cy - 8.6, 0.4), 3.4, 0.32, "#ffd166", normal=(0, 1, 0), major=22, minor=6, arc=math.pi)
    for side in (-1, 1):
        part.cyl((cx + side * 3.4, cy - 8.6, 0.0), (cx + side * 3.4, cy - 8.6, 3.9), 0.3, 0.28, "#fff4e4", seg=8)
    tx, ty = cx - 12.8, cy - 6.4
    part.cyl((tx, ty, 0.0), (tx, ty, 4.0), 0.16, 0.14, "#fff4e4", seg=6)
    part.box((tx, ty, 4.5), (0.9, 0.8, 2.0), "#3b3b4f", bevel=0.2, seg=2)
    for k, col in enumerate(["#ff6b6b", "#ffd166", "#6fd3c7"]):
        part.sphere((tx, ty - 0.42, 5.1 - k * 0.6), 0.22, col, seg=8, rings=6, glow=True)
    return part.to_object("POI__kids_driving_school")


# ---------------------------------------------------------------------------
# 恐龙考古沙地
# ---------------------------------------------------------------------------
def build_fossil_dig(cx=126.0, cy=-88.0, open_pit=False):
    part = Part()
    # 沙坑
    part.box((cx, cy, 0.14), (20.0, 13.0, 0.28), "#f0d79c", bevel=0.5, seg=2)
    part.box((cx - 6.8, cy - 4.4, 0.5), (2.4, 2.2, 1.0), "#e8c382", bevel=0.4, seg=2)
    part.box((cx + 7.2, cy + 4.0, 0.46), (2.0, 2.0, 0.92), "#e8c382", bevel=0.4, seg=2)
    # 恐龙骨架（头朝东，尾巴向西）
    bone = "#fff8ea"
    # 脊柱弧线
    for i in range(9):
        t = i / 8
        px = cx - 7.4 + t * 13.2
        py = cy - 0.6 + 1.4 * math.sin(t * math.pi)
        pz = 1.5 + 1.6 * math.sin(t * math.pi)
        part.sphere((px, py, pz), 0.44, bone, scale=(1.2, 0.9, 0.9), seg=9, rings=6)
    # 肋骨
    for i in range(5):
        px = cx - 4.6 + i * 1.9
        r = 1.35 - abs(i - 2) * 0.12
        for side in (-1, 1):
            part.torus((px, cy - 0.2 + side * 0.25, 1.55), r, 0.16, bone, normal=(1, 0, 0), major=14, minor=5, arc=math.pi * 0.86, start=0.12 if side > 0 else -1.1)
    # 头骨
    part.sphere((cx + 6.9, cy + 0.2, 2.3), 0.95, bone, scale=(1.4, 0.9, 0.9), seg=14, rings=9)
    part.sphere((cx + 8.0, cy + 0.2, 1.95), 0.55, bone, scale=(1.4, 0.85, 0.72), seg=12, rings=8)
    part.sphere((cx + 7.1, cy - 0.5, 2.55), 0.26, "#3b3b4f", seg=8, rings=6)
    part.sphere((cx + 7.1, cy + 0.9, 2.55), 0.26, "#3b3b4f", seg=8, rings=6)
    # 尾椎
    for i in range(4):
        part.sphere((cx - 8.4 - i * 0.85, cy - 0.9 - i * 0.35, 1.4 - i * 0.18), 0.36 - i * 0.06, bone, seg=8, rings=6)
    # 遮阳棚
    if open_pit:
        for x in (-11,11):
            for y in (-7,7):
                part.cyl((cx+x,cy+y,0),(cx+x,cy+y,5.2),.27,.22,"#805027",seg=8)
            for k in range(2):
                part.box((cx+x,cy+3.4+k*2.65,5.8),(6.4,3.3,.22),"#daae71",rot=(.45 if k==0 else -.45,0,0))
            for z in (1,2):
                part.box((cx+x,cy,z),(.12,14,.17),"#754727")
        for j in range(9):
            part.box((cx-11+2.75*j,cy+7,1),(.26,.26,2),"#684228")
        for z in (.8,1.7):
            part.box((cx,cy+7,z),(22,.18,.17),"#74522f")
    else:
        for sx, sy in [(cx - 8.6, cy + 5.2), (cx + 8.6, cy + 5.2), (cx - 8.6, cy - 5.2), (cx + 8.6, cy - 5.2)]:
            part.cyl((sx, sy, 0.0), (sx, sy, 5.4), 0.18, 0.15, "#b98d63", seg=6)
        part.box((cx, cy, 5.75), (20.6, 12.4, 0.5), "#ff8a7a", bevel=0.45, seg=2)
        part.box((cx, cy, 6.02), (18.6, 10.4, 0.2), "#fff3dc", bevel=0.2, seg=1)
    # 告示牌与刷子桶
    part.cyl((cx - 9.8, cy - 6.4, 0.0), (cx - 9.8, cy - 6.4, 2.6), 0.13, 0.11, "#8d6c4b", seg=6)
    part.box((cx - 9.8, cy - 6.55, 2.7), (3.4, 0.3, 1.3), "#ffd166", bevel=0.2, seg=2)
    part.cyl((cx + 9.6, cy - 5.6, 0.3), (cx + 9.6, cy - 5.6, 1.25), 0.62, 0.72, "#6fd3c7", seg=12)
    for i in range(3):
        part.cyl((cx + 9.3 + i * 0.3, cy - 5.8 + i * 0.2, 1.0), (cx + 9.5 + i * 0.3, cy - 5.6 + i * 0.2, 2.0), 0.06, 0.05, "#e8c382", seg=5)
    return part.to_object("POI__fossil_dig")


# ---------------------------------------------------------------------------
# 极地转转杯
# ---------------------------------------------------------------------------
def _cup(part, x, y, color, yaw=0.0):
    part.cyl((x, y, 0.4), (x, y, 0.72), 2.15, 2.05, "#fff8ec", seg=18)
    part.cyl((x, y, 0.72), (x, y, 2.45), 1.45, 1.95, color, seg=18)
    part.torus((x, y, 2.45), 1.95, 0.24, "#fff8ec", normal=(0, 0, 1), major=22, minor=6)
    # 杯耳
    hx, hy = x + 2.35 * math.cos(yaw), y + 2.35 * math.sin(yaw)
    part.torus((hx, hy, 1.5), 0.82, 0.22, color, normal=(-math.sin(yaw), math.cos(yaw), 0), major=16, minor=6, arc=math.pi, start=-math.pi / 2 + yaw)
    # 杯中小雪人
    part.sphere((x, y, 2.85), 0.62, "#ffffff", seg=12, rings=8)
    part.sphere((x, y, 3.72), 0.46, "#ffffff", seg=12, rings=8)
    part.sphere((x + 0.18, y - 0.36, 3.82), 0.14, color, seg=8, rings=6)


def build_polar_teacups(cx=78.0, cy=-16.0, moving=False):
    part = Part()
    part.cyl((cx, cy, 0.0), (cx, cy, 0.42), 9.8, 9.6, "#d6f0ff", seg=34)
    part.torus((cx, cy, 0.46), 9.4, 0.34, "#8fb8ff", normal=(0, 0, 1), major=40, minor=6)
    part.cyl((cx, cy, 0.42), (cx, cy, 0.72), 2.4, 2.25, "#fff3dc", seg=20)
    # 中央雪人王
    part.sphere((cx, cy, 2.5), 1.75, "#ffffff", seg=16, rings=10)
    part.sphere((cx, cy, 4.7), 1.25, "#ffffff", seg=16, rings=10)
    part.sphere((cx + 0.45, cy - 1.02, 4.85), 0.24, "#3b3b4f", seg=8, rings=6)
    part.sphere((cx - 0.45, cy - 1.02, 4.85), 0.24, "#3b3b4f", seg=8, rings=6)
    part.cyl((cx, cy - 1.25, 4.65), (cx, cy - 2.05, 4.5), 0.18, 0.04, "#ff8a4c", seg=8)
    part.cyl((cx, cy, 5.7), (cx, cy, 6.3), 1.2, 1.2, "#6fd3c7", seg=16)
    part.cyl((cx, cy, 6.3), (cx, cy, 7.6), 1.2, 0.85, "#6fd3c7", seg=16)
    part.sphere((cx, cy, 7.9), 0.7, "#ffffff", seg=12, rings=8)
    # 环绕杯子
    for k in range(6):
        a = math.tau * k / 6 + 0.35
        if moving:
            cup=Part()
            _cup(cup,0,0,["#b8343a","#346e91","#ecaf3a","#278887","#be6182","#704578"][k],0)
            cup.to_object("CUP__"+str(k), {"poiId":"polar_teacups"})
        else:
            _cup(part, cx + 6.2 * math.cos(a), cy + 6.2 * math.sin(a), CANDY[k % len(CANDY)], a + math.pi / 2)
    # 入口拱与雪花饰
    part.torus((cx, cy - 9.6, 0.5), 3.6, 0.34, "#8fb8ff", normal=(0, 1, 0), major=22, minor=6, arc=math.pi)
    for side in (-1, 1):
        part.cyl((cx + side * 3.6, cy - 9.6, 0.0), (cx + side * 3.6, cy - 9.6, 4.1), 0.3, 0.28, "#fff4e4", seg=8)
        part.sphere((cx + side * 3.6, cy - 9.6, 4.35), 0.45, "#ffd166", seg=10, rings=7, glow=True)
    return part.to_object("POI__polar_teacups")


# ---------------------------------------------------------------------------
# 儿童欢乐天地
# ---------------------------------------------------------------------------
def build_cheer_playland(cx=108.0, cy=-22.0):
    part = Part()
    # 软垫场地（拼色）
    pads = [(-6.6, -4.8, 13.0, 9.2, "#ffd9e6"), (6.6, -4.8, 13.0, 9.2, "#d6f0ff"),
            (-6.6, 4.8, 13.0, 9.2, "#d9f7e4"), (6.6, 4.8, 13.0, 9.2, "#fff0c2")]
    part.box((cx, cy, 0.1), (27.6, 20.6, 0.2), "#fff8ec", bevel=0.12, seg=2)
    for ox, oy, w, h, col in pads:
        part.box((cx + ox, cy + oy, 0.18), (w, h, 0.14), col, bevel=0.1, seg=2)
    # 主攀爬塔
    tx, ty = cx - 5.2, cy + 2.6
    for ox in (-2.4, 2.4):
        for oy in (-2.4, 2.4):
            part.cyl((tx + ox, ty + oy, 0.25), (tx + ox, ty + oy, 6.0), 0.34, 0.3, CANDY[(int(ox + oy) + 6) % 6], seg=8)
    part.box((tx, ty, 4.2), (5.8, 5.8, 0.5), "#fff3dc", bevel=0.2, seg=2)
    part.box((tx, ty, 5.9), (5.2, 1.9, 2.8), "#ffd166", bevel=0.4, seg=2)
    part.cyl((tx, ty, 7.3), (tx, ty, 9.6), 4.6, 0.7, "#ff8a7a", seg=16)
    part.torus((tx, ty, 7.3), 4.6, 0.36, "#fff3dc", normal=(0, 0, 1), major=28, minor=6)
    part.sphere((tx, ty, 10.0), 0.7, "#6fd3c7", seg=12, rings=8)
    # 滑梯（从塔台向东南弯下）
    slide_x, slide_y = tx + 5.8, ty - 1.5
    for k in range(7):
        t = k / 6
        px = tx + 2.9 + t * (slide_x - tx - 2.9)
        py = ty - 0.2 - t * 2.6
        pz = 4.25 - t * 3.55
        part.box((px, py, pz), (1.7, 2.3, 0.26), "#ffd166", rot=(0, 0.42, 0), bevel=0.1, seg=1)
    # 球池
    bx, by = cx + 6.4, cy - 4.6
    part.cyl((bx, by, 0.25), (bx, by, 0.95), 4.6, 4.4, "#8fb8ff", seg=24)
    part.torus((bx, by, 0.95), 4.3, 0.3, "#fff8ec", normal=(0, 0, 1), major=30, minor=6)
    import random
    rng = random.Random(8)
    for _ in range(26):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(0, 3.5)
        part.sphere((bx + r * math.cos(a), by + r * math.sin(a), 1.0 + rng.uniform(0, 0.35)), 0.42, CANDY[rng.randrange(6)], seg=9, rings=6)
    # 小秋千 / 摇摇马
    for ox in (5.0, 8.6):
        part.cyl((cx + ox, cy + 6.6, 0.2), (cx + ox, cy + 6.6, 3.4), 0.16, 0.14, "#ffd166", seg=6)
    part.cyl((cx + 5.0, cy + 6.6, 3.4), (cx + 8.6, cy + 6.6, 3.4), 0.14, 0.14, "#ffd166", seg=6)
    part.box((cx + 6.8, cy + 6.6, 1.9), (1.5, 0.6, 0.5), "#ff8a7a", bevel=0.18, seg=1)
    for dx in (-0.65, 0.65):
        part.cyl((cx + 6.8 + dx, cy + 6.6, 2.15), (cx + 6.8 + dx, cy + 6.6, 3.4), 0.05, 0.05, "#fff4e4", seg=4)
    # 入口星星拱
    part.torus((cx, cy - 10.9, 0.4), 4.2, 0.36, "#ff9ecb", normal=(0, 1, 0), major=24, minor=6, arc=math.pi)
    for side in (-1, 1):
        part.cyl((cx + side * 4.2, cy - 10.9, 0.0), (cx + side * 4.2, cy - 10.9, 4.6), 0.3, 0.28, "#fff4e4", seg=8)
    part.sphere((cx, cy - 10.9, 4.95), 0.62, "#ffd166", seg=12, rings=8, glow=True)
    return part.to_object("POI__cheer_playland")


# ---------------------------------------------------------------------------
# 亲子服务中心
# ---------------------------------------------------------------------------
def build_family_service(cx=138.0, cy=-18.0):
    part = Part()
    part.box((cx, cy, 0.14), (20.0, 18.0, 0.28), "#f6ecd6", bevel=0.14, seg=2)
    # 主体与蝴蝶结屋顶
    part.box((cx, cy + 0.4, 3.6), (13.0, 11.0, 6.8), "#fff3dc", bevel=1.0, seg=3)
    part.box((cx, cy + 0.4, 7.3), (14.6, 12.6, 1.2), "#ff8a7a", bevel=0.55, seg=2)
    part.sphere((cx, cy + 0.4, 7.9), 1.0, "#ffd166", scale=(4.2, 1.9, 1.8), seg=16, rings=9)
    # 红心十字标识牌（发光）
    part.cyl((cx, cy + 0.2, 9.0), (cx, cy + 0.2, 10.4), 0.28, 0.24, "#fff4e4", seg=8)
    part.sphere((cx, cy + 0.2, 11.5), 1.9, "#ffffff", scale=(1, 0.38, 1), seg=16, rings=9)
    part.box((cx, cy - 0.45, 11.5), (0.72, 0.24, 2.35), "#ff5c7a", bevel=0.12, seg=1, glow=True)
    part.box((cx, cy - 0.45, 11.5), (2.35, 0.24, 0.72), "#ff5c7a", bevel=0.12, seg=1, glow=True)
    # 门廊
    part.torus((cx, cy - 5.2, 0.5), 2.7, 0.32, "#6fd3c7", normal=(0, 1, 0), major=20, minor=6, arc=math.pi)
    part.box((cx, cy - 5.25, 2.3), (3.4, 0.4, 3.8), "#bfe6f5", bevel=0.3, seg=2)
    for side in (-1, 1):
        part.box((cx + side * 4.6, cy - 5.3, 2.2), (2.4, 0.32, 1.7), "#ffe7a8", bevel=0.2, seg=1, glow=True)
    # 母婴室指示牌与小旗
    for side in (-1, 1):
        fx, fy = cx + side * 8.4, cy - 7.6
        part.cyl((fx, fy, 0.0), (fx, fy, 5.2), 0.14, 0.11, "#fff4e4", seg=6)
        part.box((fx + side * 1.2, fy, 4.6), (2.4, 0.14, 1.4), "#6fd3c7" if side < 0 else "#ffd166", bevel=0.06, seg=1)
    # 长椅与花箱
    for side in (-1, 1):
        part.box((cx + side * 5.2, cy - 7.4, 0.72), (3.2, 1.0, 0.55), "#ffd166", bevel=0.22, seg=2)
        part.sphere((cx + side * 8.2, cy + 6.8, 1.0), 1.15, "#7fd07c", scale=(1.1, 1.0, 0.95), seg=12, rings=8)
        part.sphere((cx + side * 8.2, cy + 6.8, 1.9), 0.5, "#ff9ecb", seg=9, rings=6)
    return part.to_object("POI__family_service")