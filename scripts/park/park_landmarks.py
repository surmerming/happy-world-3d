"""欢乐天地：核心地标（鲸鱼馆、5D 影院外观、海底餐厅）。"""
import math

from park_lib import Part


# ---------------------------------------------------------------------------
# 鲸鱼馆（全园地标，北端主轴尽头）
# ---------------------------------------------------------------------------
# ---------------------------------------------------------------------------
def _letter_5(part, x, y, z, color):
    h, w, t = 3.4, 2.5, 0.85
    bars = [
        (0, h / 2 - 0.35, w, 0.7),
        (-w / 2 + 0.35, h * 0.25, 0.7, h * 0.5),
        (0, 0, w, 0.7),
        (w / 2 - 0.35, -h * 0.25, 0.7, h * 0.5),
        (0, -h / 2 + 0.35, w, 0.7),
    ]
    for oy, oz, sy, sz in bars:
        part.box((x, y + oy, z + oz), (t, sy, sz), color, bevel=0.16, seg=1)


def _letter_d(part, x, y, z, color):
    h, w, t = 3.4, 2.5, 0.85
    bars = [
        (-w / 2 + 0.35, 0, 0.7, h),
        (0, h / 2 - 0.35, w, 0.7),
        (0, -h / 2 + 0.35, w, 0.7),
        (w / 2 - 0.35, 0, 0.7, h - 1.1),
        (w / 2 - 0.75, h * 0.25, 1.2, 0.7),
        (w / 2 - 0.75, -h * 0.25, 1.2, 0.7),
    ]
    for oy, oz, sy, sz in bars:
        part.box((x, y + oy, z + oz), (t, sy, sz), color, bevel=0.16, seg=1)


def _glyph_south(part, x, y, z, color, glyph):
    """朝南（-Y）的发光字符：5 / D。与 _letter_5/_letter_d 同形，厚度沿 Y。"""
    h, w, t = 3.4, 2.5, 0.85
    if glyph == "5":
        bars = [
            (0, h / 2 - 0.35, w, 0.7),
            (-w / 2 + 0.35, h * 0.25, 0.7, h * 0.5),
            (0, 0, w, 0.7),
            (w / 2 - 0.35, -h * 0.25, 0.7, h * 0.5),
            (0, -h / 2 + 0.35, w, 0.7),
        ]
    else:
        bars = [
            (-w / 2 + 0.35, 0, 0.7, h),
            (0, h / 2 - 0.35, w, 0.7),
            (0, -h / 2 + 0.35, w, 0.7),
            (w / 2 - 0.35, 0, 0.7, h - 1.1),
            (w / 2 - 0.75, h * 0.25, 1.2, 0.7),
            (w / 2 - 0.75, -h * 0.25, 1.2, 0.7),
        ]
    for ox, oz, sx, sz in bars:
        part.box((x + ox, y, z + oz), (sx, t, sz), color, bevel=0.16, seg=1)


def build_cinema_5d(cx=64.0, cy=-58.0):
    part = Part()
    # 广场
    part.box((cx - 2, cy, 0.14), (42.0, 42.0, 0.28), "#f6ecd6", bevel=0.14, seg=2)
    # 主体
    part.box((cx + 2, cy, 6.6), (32.0, 24.0, 12.4), "#5a5fd6", bevel=1.5, seg=3)
    # 前立面（朝西）
    fx = cx - 14.0
    part.box((fx, cy, 7.0), (2.6, 26.0, 13.2), "#ff8a7a", bevel=1.1, seg=3)
    for side in (-1, 1):
        px = fx - 1.4
        py = cy + side * 9.0
        part.cyl((px, py, 0.3), (px, py, 12.4), 1.25, 1.15, "#fff3dc", seg=12)
        part.sphere((px, py, 12.8), 1.25, "#ffd166", seg=12, rings=8)
    # 蓝紫色星球穹顶（坐落在主体屋顶上，压低高度避免抢走立面招牌）
    part.sphere((cx + 2, cy + 1.0, 12.7), 1.0, "#6a6be6", scale=(15.2, 11.0, 4.6), seg=26, rings=14)
    # 穹顶星星灯（贴合穹顶曲面）
    for dx, dy in [(-7.5, -4.6), (-2.0, -6.4), (4.0, -5.8), (9.0, -2.4), (-10.5, 1.6), (1.0, 3.8), (-4.5, 4.6)]:
        k = max(0.0, 1 - (dx / 15.2) ** 2 - (dy / 11.0) ** 2)
        part.sphere((cx + 2 + dx, cy + 1 + dy, 12.7 + 4.6 * math.sqrt(k) + 0.22), 0.46, "#ffe7a8", seg=10, rings=7, glow=True)
    # 竖向霓虹灯条（立面两侧）
    for side in (-1, 1):
        part.box((fx - 1.42, cy + side * 5.2, 7.2), (0.45, 1.05, 8.0), "#ffe066", bevel=0.22, seg=1, glow=True)
    # 大海报屏
    part.box((fx - 1.66, cy, 7.4), (0.7, 7.2, 5.8), "#22245a", bevel=0.4, seg=2)
    for i, col in enumerate(["#6fd3c7", "#ff9ecb", "#ffd166"]):
        part.box((fx - 2.06, cy, 9.4 - i * 2.0), (0.22, 5.6 - i * 0.7, 1.15), col, bevel=0.12, seg=1)
    # 门廊与入口
    part.box((cx - 17.4, cy, 0.72), (10.6, 6.4, 0.34), "#e0524c", bevel=0.1, seg=2)
    for side in (-1, 1):
        gy = cy + side * 3.9
        part.cyl((cx - 21.6, gy, 0), (cx - 21.6, gy, 2.2), 0.2, 0.18, "#ffd166", seg=8)
        part.sphere((cx - 21.6, gy, 2.4), 0.36, "#ffd166", seg=10, rings=7)
    part.torus((fx - 1.9, cy, 1.1), 4.3, 0.48, "#6fd3c7", normal=(1, 0, 0), major=26, minor=7, arc=math.pi)
    part.box((fx - 1.72, cy, 3.6), (0.6, 6.6, 5.2), "#1e2a5c", bevel=0.55, seg=2)
    part.box((fx - 1.95, cy, 3.6), (0.36, 1.1, 4.4), "#8fb8ff", bevel=0.16, seg=1, glow=True)
    # 红白条纹遮阳篷（入口上方）
    for i in range(6):
        ay = cy - 4.75 + i * 1.9
        part.box((fx - 3.0, ay, 8.15), (2.8, 1.86, 0.28), "#ff8a7a" if i % 2 == 0 else "#fff3dc",
                 rot=(0, 0.34, 0), bevel=0.1, seg=1)
    # 门头灯牌 + 5D 发光字（抬高到穹顶上方，远看更醒目）
    part.box((fx - 2.2, cy, 18.0), (3.6, 21.0, 3.9), "#ffd166", bevel=0.7, seg=3)
    part.box((fx - 2.65, cy, 18.0), (2.8, 18.8, 2.7), "#fff3dc", bevel=0.44, seg=2)
    for i in range(8):
        part.sphere((fx - 3.62, cy - 9.4 + i * 2.68, 18.0), 0.34, "#ffe7a8", seg=10, rings=7, glow=True)
    _letter_5(part, fx - 4.15, cy - 4.4, 18.1, "#ff5c7a")
    _letter_d(part, fx - 4.15, cy + 1.4, 18.1, "#5a5fd6")
    for side in (-1, 1):
        part.cyl((fx - 1.9, cy + side * 8.6, 13.2), (fx - 1.9, cy + side * 8.6, 16.1), 0.32, 0.3, "#fff3dc", seg=8)
    # 南立面（朝中心大道与湖面方向）：珊瑚色墙裙 + 三幅霓虹海报 + 胶片灯带
    sy = cy - 12.0
    part.box((cx + 2, sy - 0.12, 2.6), (24.0, 0.55, 4.2), "#ff8a7a", bevel=0.5, seg=2)
    for i, col in enumerate(["#6fd3c7", "#ffd166", "#ff9ecb"]):
        part.box((cx - 6.5 + i * 8.5, sy - 0.3, 7.2), (5.6, 0.42, 3.6), "#22245a", bevel=0.32, seg=2)
        part.box((cx - 6.5 + i * 8.5, sy - 0.5, 7.2), (4.4, 0.24, 2.5), col, bevel=0.22, seg=2)
    part.box((cx + 2, sy - 0.25, 10.6), (26.0, 0.4, 1.15), "#2a2d66", bevel=0.3, seg=2)
    for i in range(9):
        part.sphere((cx - 9.6 + i * 2.4, sy - 0.52, 10.6), 0.3, "#ffe7a8", seg=8, rings=6, glow=True)
    # 南向门头灯牌（鸟瞰总览时也能看到 5D 发光字）
    part.box((cx + 2, sy - 0.55, 15.7), (14.6, 1.3, 3.6), "#ffd166", bevel=0.65, seg=3)
    part.box((cx + 2, sy - 0.85, 15.7), (12.8, 1.0, 2.6), "#fff3dc", bevel=0.42, seg=2)
    _glyph_south(part, cx - 2.2, sy - 1.45, 15.75, "#ff5c7a", "5")
    _glyph_south(part, cx + 3.6, sy - 1.45, 15.75, "#5a5fd6", "D")
    for i in range(6):
        part.sphere((cx - 5.4 + i * 3.0, sy - 1.22, 13.55), 0.3, "#ffe7a8", seg=8, rings=6, glow=True)
    for dx in (-4.2, 8.2):
        part.box((cx + dx, sy - 0.35, 13.5), (0.6, 0.6, 4.4), "#fff3dc", bevel=0.16, seg=1)
    # 屋顶胶片盘（落在穹顶左前方）
    reel_x, reel_y, reel_z = cx - 9.2, cy - 3.8, 16.5
    part.cyl((reel_x, reel_y, 13.8), (reel_x, reel_y, reel_z - 2.2), 0.35, 0.3, "#fff3dc", seg=8)
    part.torus((reel_x, reel_y, reel_z), 2.5, 0.46, "#ffd166", normal=(1, 0, 0), major=24, minor=7)
    part.sphere((reel_x, reel_y, reel_z), 0.72, "#ff8a7a", seg=10, rings=7)
    for i in range(3):
        a = math.tau * i / 3
        part.cyl((reel_x, reel_y, reel_z), (reel_x, reel_y + 2.2 * math.cos(a), reel_z + 2.2 * math.sin(a)), 0.16, 0.16, "#ffd166", seg=6)
    # 侧翼售票处
    part.box((cx - 4.0, cy - 16.0, 3.0), (10.0, 6.4, 6.0), "#fff3dc", bevel=0.8, seg=2)
    part.box((cx - 4.0, cy - 16.0, 6.3), (11.4, 7.8, 0.7), "#6fd3c7", bevel=0.35, seg=2)
    part.box((cx - 4.0, cy - 19.24, 3.1), (4.6, 0.3, 1.8), "#ffe7a8", bevel=0.18, seg=1, glow=True)
    # 屋顶天线
    part.cyl((cx + 12, cy + 8, 13.2), (cx + 12, cy + 8, 19.2), 0.16, 0.1, "#fff4e4", seg=6)
    part.sphere((cx + 12, cy + 8, 19.6), 0.5, "#ff8a7a", seg=10, rings=7, glow=True)
    return part.to_object("POI__cinema_5d")


# ---------------------------------------------------------------------------
# 海底餐厅（玻璃穹顶 + 遮阳伞餐位）
# ---------------------------------------------------------------------------
def build_underwater_restaurant(cx=-64.0, cy=-10.0):
    part = Part()
    # 基座
    part.cyl((cx, cy, 0.0), (cx, cy, 1.9), 17.8, 17.4, "#f6ecd6", seg=34)
    part.torus((cx, cy, 1.95), 17.4, 0.46, "#ff8a7a", normal=(0, 0, 1), major=48, minor=7)
    # 玻璃穹顶
    part.sphere((cx, cy, 1.8), 16.8, "#7fdcf0", scale=(1, 1, 0.74), seg=28, rings=16)
    # 纬向肋环
    for z, r in [(6.2, 15.4), (9.8, 12.2), (12.5, 7.4)]:
        part.torus((cx, cy, z), r, 0.24, "#f8fdff", normal=(0, 0, 1), major=44, minor=6)
    # 顶部珍珠
    part.sphere((cx, cy, 14.9), 2.3, "#fff3dc", seg=16, rings=10)
    part.torus((cx, cy, 13.9), 2.4, 0.34, "#ffd166", normal=(0, 0, 1), major=22, minor=6)
    # 入口（南侧）
    part.box((cx, cy - 16.4, 2.9), (10.6, 2.4, 5.4), "#16406a", bevel=1.0, seg=3)
    part.torus((cx, cy - 16.6, 1.95), 5.5, 0.52, "#fff6e4", normal=(0, 1, 0), major=26, minor=7, arc=math.pi)
    part.box((cx, cy - 18.0, 0.6), (13.0, 3.4, 1.2), "#f6ecd6", bevel=0.4, seg=2)
    # 门头招牌与鲨鱼鳍
    part.box((cx, cy - 18.6, 7.2), (14.0, 0.8, 2.7), "#fff6e4", bevel=0.42, seg=2)
    for i in range(4):
        fx = cx - 4.5 + i * 3.0
        part.sphere((fx, cy - 19.15, 7.2), 0.62, ["#ff8a7a", "#4f8fe8", "#ffd166", "#6fd3c7"][i], scale=(1.3, 0.4, 0.9), seg=10, rings=7)
        part.cyl((fx + 0.95, cy - 19.15, 7.2), (fx + 1.55, cy - 19.15, 7.2), 0.42, 0.05, ["#ff8a7a", "#4f8fe8", "#ffd166", "#6fd3c7"][i], seg=6)
    part.sphere((cx, cy - 17.2, 10.4), 1.0, "#5b8fd6", scale=(0.5, 2.1, 1.8), rot=(-0.25, 0, 0), seg=14, rings=9)
    # 珊瑚与海草
    for bx, by, col in [(cx - 11.6, cy - 11.6, "#ff8a9a"), (cx + 12.4, cy - 10.8, "#ffb04f"), (cx - 15.0, cy + 3.4, "#ff9ecb"), (cx + 15.0, cy + 4.6, "#ff8a7a")]:
        for k, (ang, ln) in enumerate([(-0.5, 4.6), (-0.15, 6.2), (0.2, 5.2), (0.55, 4.0)]):
            tip = (bx + math.sin(ang) * ln * 0.8, by + math.cos(ang) * ln * 0.35, 1.9 + ln)
            part.cyl((bx, by, 1.9), tip, 0.5, 0.16, col, seg=7)
            part.sphere(tip, 0.42, col, seg=9, rings=6)
    for gx, gy in [(cx - 14.4, cy - 6.0), (cx + 14.6, cy - 3.0), (cx - 6.0, cy - 15.6)]:
        part.sphere((gx, gy, 2.6), 1.0, "#5fc98a", scale=(0.8, 0.8, 2.3), seg=10, rings=7)
        part.sphere((gx + 0.8, gy + 0.4, 2.2), 1.0, "#7fd99a", scale=(0.7, 0.7, 1.6), seg=10, rings=7)
    # 穹顶舷窗灯
    for i in range(9):
        a = math.pi * (0.08 + i * 0.105)
        px, py = cx + 16.1 * math.cos(a), cy + 16.1 * math.sin(a)
        if py < cy - 13.0:
            continue
        part.sphere((px, py, 3.1), 0.72, "#ffe7a8", scale=(1, 1, 1), seg=10, rings=7, glow=True)
    # 遮阳伞餐位
    for ux, uy in [(cx - 12.0, cy - 19.6), (cx + 12.0, cy - 19.6)]:
        part.cyl((ux, uy, 0.0), (ux, uy, 5.2), 0.16, 0.14, "#fff4e4", seg=6)
        part.cyl((ux, uy, 5.0), (ux, uy, 6.5), 3.0, 0.3, "#ff8a7a", seg=12)
        part.sphere((ux, uy, 6.6), 0.32, "#ffd166", seg=8, rings=6)
        part.cyl((ux, uy, 0.0), (ux, uy, 1.2), 1.5, 1.35, "#fff3dc", seg=14)
        part.sphere((ux, uy, 1.55), 1.32, "#ffd9a8", scale=(1, 1, 0.22), seg=14, rings=8)
    return part.to_object("POI__underwater_restaurant")