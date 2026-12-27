"""欢乐天地：场地层（地形、中心演艺湖、小火车轨道、道路、站点、散布物、远山）。

布局对照 PRD 鸟瞰参考图：南侧入口广场与中心大街，中央演艺湖，北侧极地世界/
海洋奇遇，西北海洋剧场群，东北过山车与蹦极塔，西侧雨林漂流与湿地，东侧亲子
游乐区。坐标：Blender 中 X 向东、Y 向北、Z 向上；远端数据（轨道点、树木、
路灯等）以 Three.js 坐标 [x, y, z] 写入对象自定义属性。
"""
import json
import math
import random

from mathutils import Vector

from park_lib import Part, add_empty, catmull_rom, lin, to_three

# ---------------------------------------------------------------------------
# 布局常量（Blender 顶视图坐标：X 东 / Y 北）
# ---------------------------------------------------------------------------
LAKE = {"cx": 0.0, "cy": 12.0, "rx": 38.0, "ry": 23.0}
BOUNDS = {"xmin": -195.0, "xmax": 195.0, "ymin": -158.0, "ymax": 190.0}
# 沙盘岛轮廓：参考设计图的圆角椭圆绿岛（超椭圆 p=4），带土坡断面
ISLAND = {"cx": 0.0, "cy": 8.0, "rx": 200.0, "ry": 168.0, "p": 4.0}

# 各设施占位（中心 x, 中心 y, 半宽, 半深），用于植被/路灯避让
FACILITY_FOOTPRINTS = {
    "gate": (0.0, -128.0, 26.0, 13.0),
    "center_lake": (0.0, 12.0, 11.0, 11.0),
    "cinema_5d": (64.0, -58.0, 22.0, 20.0),
    "splash_pad": (100.0, -62.0, 13.0, 11.0),
    "kids_driving_school": (134.0, -52.0, 16.0, 12.0),
    "fossil_dig": (126.0, -88.0, 11.0, 8.0),
    "carousel": (52.0, -24.0, 16.0, 16.0),
    "polar_teacups": (78.0, -16.0, 10.0, 10.0),
    "cheer_playland": (108.0, -22.0, 15.0, 13.0),
    "family_service": (138.0, -18.0, 11.0, 11.0),
    "petting_zoo": (108.0, 20.0, 29.0, 21.0),
    "sea_lion_theater": (52.0, 42.0, 13.0, 12.0),
    "jungle_coaster": (120.0, 66.0, 29.0, 25.0),
    "drop_tower": (158.0, 82.0, 8.0, 8.0),
    "forest": (54.0, 92.0, 15.0, 13.0),
    "polar_world": (-34.0, 86.0, 32.0, 23.0),
    "ocean_wonder": (20.0, 92.0, 16.0, 13.0),
    "beluga_theater": (-90.0, 88.0, 16.0, 13.0),
    "dolphin_theater": (-134.0, 74.0, 16.0, 14.0),
    "aquarium": (-148.0, 42.0, 15.0, 13.0),
    "wetlands": (-174.0, -6.0, 11.0, 20.0),
    "underwater_restaurant": (-64.0, -10.0, 18.0, 16.0),
    "river_rafting": (-108.0, 2.0, 24.0, 24.0),
}

# 穿园小火车环线控制点（大门 → 东南亲子区 → 东侧 → 东北过山车 → 北侧极地/森林 → 西北剧场群 → 西侧漂流 → 回到大门）
TRAIN_CTRL = [
    (0, -110), (36, -112), (72, -106), (104, -104), (134, -102), (156, -90),
    (168, -66), (172, -34), (168, -4), (170, 26), (170, 52), (178, 74),
    (176, 94), (162, 108), (140, 114), (118, 102), (94, 100), (78, 108),
    (60, 118), (34, 124), (6, 126), (-22, 126), (-48, 122), (-72, 116),
    (-96, 108), (-122, 104), (-144, 100), (-164, 90), (-177, 68), (-178, 46),
    (-172, 24), (-152, 16), (-148, -8), (-146, -34), (-124, -54), (-94, -64),
    (-60, -76), (-34, -94), (-22, -110),
]
STATIONS = [
    ("gate", (0, -110)),
    ("cinema_5d", (72, -106)),
    ("family_zone", (134, -102)),
    ("jungle_coaster", (118, 102)),
    ("polar_world", (-72, 116)),
    ("dolphin_theater", (-164, 90)),
    ("river_rafting", (-148, -8)),
]

# 北侧背景林丘（岛内低矮绿丘，取代原先岛外雪山，更贴近设计图的葱郁沙盘）
MOUNTAINS = [
    (-92.0, 150.0, 34.0, 22.0, 15.0),
    (8.0, 155.0, 40.0, 24.0, 18.0),
    (98.0, 150.0, 32.0, 20.0, 14.0),
]


def island_radius(theta):
    """超椭圆边界在方向 theta 上的半径。"""
    ic = ISLAND
    c = abs(math.cos(theta)) / ic["rx"]
    s = abs(math.sin(theta)) / ic["ry"]
    return (c ** ic["p"] + s ** ic["p"]) ** (-1.0 / ic["p"])


def island_norm(x, y):
    """归一化岛内半径：<1 在岛内，=1 在岛缘。"""
    ic = ISLAND
    return (abs((x - ic["cx"]) / ic["rx"]) ** ic["p"] + abs((y - ic["cy"]) / ic["ry"]) ** ic["p"]) ** (1.0 / ic["p"])


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def terrain_height(x, y):
    # 园区中心平坦，四角与边缘起伏成缓坡
    dx = max(0.0, abs(x) - 165.0)
    dy = max(0.0, abs(y) - 142.0)
    edge = smoothstep(0.0, 46.0, math.hypot(dx, dy))
    roll = 3.2 * math.sin(x * 0.045 + 0.7) * math.cos(y * 0.05 - 0.4) + 1.8 * math.sin((x + y) * 0.035)
    h = edge * (6.5 + roll)
    # 湖盆与湖心舞台小岛
    e = lake_norm(x, y)
    if e < 1.35:
        carve = 1.0 - smoothstep(0.72, 1.12, e)
        h -= 2.8 * carve
        dstage = math.hypot(x - LAKE["cx"], y - LAKE["cy"])
        isl = 1.0 - smoothstep(9.5, 12.0, dstage)
        h = h * (1.0 - isl) + 0.35 * isl
    return h


def lake_norm(x, y):
    return ((x - LAKE["cx"]) / LAKE["rx"]) ** 2 + ((y - LAKE["cy"]) / LAKE["ry"]) ** 2


# ---------------------------------------------------------------------------
# 地形 & 中心湖
# ---------------------------------------------------------------------------
def _terrain_color(cx, cy, cz):
    e = lake_norm(cx, cy)
    if e < 0.98:
        return "#2f9fbe"
    if e < 1.2:
        return "#f2e0b4"
    # 设计图同款葱郁草地：多档绿色斑块 + 边缘草坪更浓
    n = 0.5 + 0.5 * math.sin(cx * 0.075 + cy * 0.06) * math.cos(cx * 0.045 - cy * 0.095)
    n2 = 0.5 + 0.5 * math.sin(cx * 0.19 - cy * 0.13 + 1.7)
    if cz > 3.2:
        return "#6fc06a" if n < 0.55 else "#7ccd72"
    if n2 < 0.22:
        return "#63b65c"
    if n < 0.34:
        return "#72c464"
    if n < 0.7:
        return "#82d072"
    return "#93da7f"


def build_terrain():
    part = Part()
    bm = part.bm
    ic = ISLAND
    segs, rings = 132, 34

    def paint_face(f, color, smooth=True):
        f.material_index = 0
        f.smooth = smooth
        rgb = lin(color)
        rgba = (rgb[0], rgb[1], rgb[2], 1.0)
        for loop in f.loops:
            loop[part.col] = rgba

    center = Vector((ic["cx"], ic["cy"], terrain_height(ic["cx"], ic["cy"])))
    center_v = bm.verts.new(center)
    grid = [[center_v]]
    edge_z = []
    for r in range(1, rings + 1):
        t = (r / rings) ** 0.94
        row = []
        for s in range(segs):
            a = math.tau * s / segs
            R = island_radius(a)
            x = ic["cx"] + R * t * math.cos(a)
            y = ic["cy"] + R * t * math.sin(a)
            v = bm.verts.new((x, y, terrain_height(x, y)))
            row.append(v)
            if r == rings:
                edge_z.append(v.co.z)
        grid.append(row)

    # 顶面草皮
    for s in range(segs):
        s2 = (s + 1) % segs
        f = bm.faces.new((center_v, grid[1][s], grid[1][s2]))
        c = f.calc_center_median()
        paint_face(f, _terrain_color(c.x, c.y, c.z))
    for r in range(1, rings):
        a_row, b_row = grid[r], grid[r + 1]
        for s in range(segs):
            s2 = (s + 1) % segs
            f = bm.faces.new((a_row[s], b_row[s], b_row[s2], a_row[s2]))
            c = f.calc_center_median()
            paint_face(f, _terrain_color(c.x, c.y, c.z))

    # 岛缘断面：草皮唇 → 浅土层 → 深土层，像设计图的沙盘底座
    top_ring = grid[rings]
    layers = [
        (1.004, -1.1, "#57a452"),
        (1.012, -4.6, "#b98a5e"),
        (1.022, -10.5, "#8a6244"),
    ]
    prev = top_ring
    for scale, drop, color in layers:
        ring = []
        for s in range(segs):
            a = math.tau * s / segs
            R = island_radius(a) * scale
            x = ic["cx"] + R * math.cos(a)
            y = ic["cy"] + R * math.sin(a)
            ring.append(bm.verts.new((x, y, edge_z[s] + drop)))
        for s in range(segs):
            s2 = (s + 1) % segs
            f = bm.faces.new((prev[s], prev[s2], ring[s2], ring[s]))
            paint_face(f, color, smooth=True)
        prev = ring
    # 底面封口
    bottom_c = bm.verts.new((ic["cx"], ic["cy"], min(edge_z) - 10.5))
    for s in range(segs):
        s2 = (s + 1) % segs
        f = bm.faces.new((bottom_c, prev[s2], prev[s]))
        paint_face(f, "#7a573e")
    return part.to_object("ENV__terrain")


def build_lake():
    part = Part()
    bm = part.bm
    cx, cy = LAKE["cx"], LAKE["cy"]
    rx, ry = LAKE["rx"] * 0.985, LAKE["ry"] * 0.985
    segs, rings = 48, 7
    z = -0.38
    center_v = bm.verts.new((cx, cy, z))
    ring_verts = []
    for i in range(1, rings + 1):
        t = i / rings
        ring = []
        for s in range(segs):
            a = math.tau * s / segs
            ring.append(bm.verts.new((cx + rx * t * math.cos(a), cy + ry * t * math.sin(a), z)))
        ring_verts.append(ring)
    faces = []
    for s in range(segs):
        s2 = (s + 1) % segs
        faces.append(bm.faces.new((center_v, ring_verts[0][s], ring_verts[0][s2])))
        for i in range(rings - 1):
            faces.append(bm.faces.new((ring_verts[i][s], ring_verts[i + 1][s], ring_verts[i + 1][s2], ring_verts[i][s2])))
    part.paint([f for f in faces if f.is_valid], "#38b4d6", smooth=True)
    data = json.dumps({"cx": cx, "cz": -cy, "rx": LAKE["rx"], "rz": LAKE["ry"]})
    return part.to_object("LAKE__center", {"lake": data})


def build_mountains():
    """北侧低矮林丘：与草地同色系，顶部略浅，作为极地世界与林区的背景层次。"""
    part = Part()
    for idx, (mx, my, rx, ry, h) in enumerate(MOUNTAINS):
        faces = part.ico((mx, my, -h * 0.18), 1.0, "#5fae66", scale=(rx, ry, h * 1.18), subdiv=3, jitter=0.05, seed=11 + idx)
        for f in faces:
            cz = f.calc_center_median().z
            if cz > h * 0.72:
                part.paint([f], "#7ccb7c")
            elif cz > h * 0.42:
                part.paint([f], "#6cbc70")
            elif cz < h * 0.2:
                part.paint([f], "#57a05e")
    return part.to_object("ENV__mountains")


# ---------------------------------------------------------------------------
# 小火车轨道
# ---------------------------------------------------------------------------
def build_track(garden=False):
    part = Part()
    samples = catmull_rom([Vector((x, y, 0.36)) for x, y in TRAIN_CTRL], samples=24 if garden else 10, closed=True)
    n = len(samples)
    # 道砟带
    part.ribbon([(p.x, p.y) for p in (samples+[samples[0]] if garden else samples)], 3.8, "#cdbb9e", zfunc=lambda x, y: 0.02, offset=0.0, crown=0.1)
    for i in range(n):
        p = samples[i]
        prev_p = samples[(i - 1) % n]
        next_p = samples[(i + 1) % n]
        t = (next_p - prev_p)
        t.z = 0.0
        if t.length < 1e-6:
            continue
        t.normalize()
        perp = Vector((-t.y, t.x, 0.0))
        yaw = math.atan2(t.y, t.x)
        if i % (2 if garden else 5) == 0:
            part.box((p.x, p.y, 0.265 if garden else 0.14), (0.46, 2.5 if garden else 2.3, 0.40 if garden else 0.14), "#8d6c4b", rot=(0, 0, yaw), bevel=0.03, seg=1)
        nxt = samples[(i + 1) % n]
        for side in ((-1., 1.) if garden else (-.72, .72)):
            a = p + perp * side + Vector((0, 0, 0.2))
            out = (samples[(i+2)%n]-p).normalized()
            nxt_perp = Vector((-out.y,out.x,0)) if garden else perp
            b = nxt + nxt_perp * side + Vector((0, 0, 0.2))
            part.cyl(a, b, 0.1, 0.1, "#e2604c", seg=5, caps=False)
    pts = [to_three(p) for p in samples]
    return part.to_object("TRACK__train_loop", {"track_points": json.dumps(pts)}), samples


def build_stations(samples):
    part = Part()
    n = len(samples)
    center = Vector((0.0, 12.0, 0.0))
    for sid, rough in STATIONS:
        target = Vector((rough[0], rough[1], 0.0))
        idx = min(range(n), key=lambda i: (Vector((samples[i].x, samples[i].y, 0.0)) - target).length)
        p = samples[idx]
        prev_p = samples[(idx - 1) % n]
        next_p = samples[(idx + 1) % n]
        t = next_p - prev_p
        t.z = 0.0
        t.normalize()
        perp = Vector((-t.y, t.x, 0.0))
        to_center = center - Vector((p.x, p.y, 0.0))
        side = 1.0 if perp.dot(to_center) < 0 else -1.0
        outward = perp * side
        base = Vector((p.x, p.y, 0.0)) + outward * 2.7
        yaw = math.atan2(t.y, t.x)
        part.box((base.x, base.y, 0.24), (8.4, 2.9, 0.48), "#f4e7cb", rot=(0, 0, yaw), bevel=0.14, seg=2)
        for off in (-3.1, 3.1):
            c = base + t * off
            part.cyl((c.x, c.y, 0.48), (c.x, c.y, 3.7), 0.12, 0.1, "#fff6e6", seg=8)
        part.box((base.x, base.y, 3.95), (8.8, 3.4, 0.34), "#ff8a7a", rot=(0, 0, yaw), bevel=0.16, seg=2)
        part.box((base.x, base.y, 4.16), (6.4, 2.2, 0.22), "#fff3dc", rot=(0, 0, yaw), bevel=0.1, seg=1)
        sign = base - outward * 1.35
        part.cyl((sign.x, sign.y, 0.48), (sign.x, sign.y, 3.1), 0.08, 0.08, "#6d5b4c", seg=6)
        part.box((sign.x, sign.y, 3.2), (2.8, 0.22, 0.9), "#ffd166", rot=(0, 0, yaw), bevel=0.12, seg=2)
        part.box((sign.x, sign.y, 3.2), (2.2, 0.3, 0.34), "#c0563f", rot=(0, 0, yaw), bevel=0.08, seg=1)
        add_empty(f"STATION__{sid}", (p.x, p.y, 0.36), {"station_id": sid})
    return part.to_object("ENV__stations")


# ---------------------------------------------------------------------------
# 道路
# ---------------------------------------------------------------------------
def build_roads(canyon=False):
    part = Part()
    lines = []  # (pts, half_width)
    ring_pts = []
    for i in range(48):
        a = math.tau * i / 48
        ring_pts.append((LAKE["cx"] + 45.0 * math.cos(a), LAKE["cy"] + 29.0 * math.sin(a)))
    part.ribbon(ring_pts + [ring_pts[0]], 5.2, "#f1e4c8", zfunc=terrain_height, offset=0.07, crown=0.08)
    lines.append((ring_pts + [ring_pts[0]], 2.6))

    paths = [
        # (控制点, 宽度, 抬升)
        ([(0, -119), (0, -88), (0, -56), (0, -20)], 7.6, 0.1),                                  # 中心大街
        ([(0, 42), (0, 52), (-18, 58), (-34, 62)], 6.0, 0.095),                                  # 极地世界
        ([(30, -8), (46, -34), (52, -50), (48, -58)], 4.8, 0.09),                                # 5D 影院
        ([(22, -14), (36, -26), (44, -36), (52, -44)], 4.6, 0.085),                              # 旋转木马
        ([(42, 0), (58, -2), (72, -8)], 4.6, 0.085),                                             # 极地转转杯
        ([(44, 4), (64, 2), (86, -2), (102, -8)], 4.6, 0.085),                                   # 儿童欢乐天地
        ([(102, -8), (116, -6), (130, -8), (138, -10)], 4.4, 0.085),                             # 亲子服务中心
        ([(92, 4), (108, 6)], 4.4, 0.085),                                                       # 萌宠牧场
        ([(34, 22), (40, 28), (48, 30)], 4.4, 0.085),                                            # 海狮剧场
        ([(45, 18), (64, 24), (82, 34), (92, 42)], 5.2, 0.085),                                  # 过山车
        ([(82, 34), (76, 52), (70, 74)], 4.4, 0.085),                                            # 森林乐园
        ([(82, 34), (106, 28), (132, 28), (148, 44), (154, 66)], 4.4, 0.08),                     # 蹦极塔
        ([(30, 34), (30, 56), (26, 72), (24, 78)], 4.6, 0.085),                                  # 海洋奇遇之旅
        ([(-24, 38), (-52, 52), (-76, 64), (-88, 72)], 4.8, 0.085),                              # 白鲸剧场
        ([(-76, 64), (-98, 56), (-116, 54), (-128, 58), (-134, 60)], 4.6, 0.085),                # 海豚剧场
        ([(-116, 54), (-126, 42), (-128, 32), (-140, 27), (-146, 28)], 4.0, 0.08),               # 海洋馆
        ([(-28, -8), (-32, -14), (-44, -24), (-58, -28)], 4.6, 0.085),                           # 海底观察餐厅
        ([(-58, -28), (-74, -36), (-84, -18), (-85, -2)], 4.4, 0.085),                           # 雨林漂流
        ([(-84, -18), (-102, -30), (-130, -34), (-152, -28), (-168, -22)], 4.2, 0.08),           # 河畔湿地
        ([(48, -58), (64, -68), (86, -74), (106, -70), (120, -60)], 4.6, 0.085),                 # 5D 影院 → 驾校
        ([(112, -72), (120, -80)], 4.0, 0.08),                                                   # 恐龙考古沙地
        ([(120, -60), (132, -44)], 4.0, 0.08),                                                   # 儿童迷你驾校
    ]
    if canyon:
        # 低位园路从南岸绕过，避免沿旧线横穿水面。
        paths = [path for path in paths if path[0][0] not in ((-58,-28),(-84,-18))]
        paths.append(([(-58,-28),(-67,-43),(-86,-59),(-115,-57),(-142,-43),(-168,-22)],4.2,.08))
    for pts, width, offset in paths:
        curve = catmull_rom([Vector((x, y, 0.0)) for x, y in pts], samples=8, closed=False)
        pts2 = [(p.x, p.y) for p in curve]
        part.ribbon(pts2, width, "#f4e8cf", zfunc=terrain_height, offset=offset, crown=0.08)
        lines.append((pts2, width * 0.5))
    return part.to_object("ENV__roads"), lines


# ---------------------------------------------------------------------------
# 散布物：植被 + 路灯座椅（位置在 Blender 内避让，几何在 Three.js 实例化）
# ---------------------------------------------------------------------------
def _near_polyline(x, y, lines, margin):
    for pts, half_w in lines:
        for i in range(len(pts) - 1):
            ax, ay = pts[i]
            bx, by = pts[i + 1]
            vx, vy = bx - ax, by - ay
            l2 = vx * vx + vy * vy
            if l2 < 1e-6:
                continue
            t = max(0.0, min(1.0, ((x - ax) * vx + (y - ay) * vy) / l2))
            px, py = ax + vx * t, ay + vy * t
            if (x - px) ** 2 + (y - py) ** 2 < (half_w + margin) ** 2:
                return True
    return False


def _blocked(x, y, road_lines, track_samples, margin_tree=2.4):
    if lake_norm(x, y) < 1.2:
        return True
    for cx, cy, hw, hh in FACILITY_FOOTPRINTS.values():
        if abs(x - cx) < hw + margin_tree and abs(y - cy) < hh + margin_tree:
            return True
    if _near_polyline(x, y, road_lines, margin_tree):
        return True
    for i in range(0, len(track_samples), 2):
        p = track_samples[i]
        if (x - p.x) ** 2 + (y - p.y) ** 2 < (4.8 + margin_tree) ** 2:
            return True
    return False


def build_scatter(track_samples, road_lines):
    rng = random.Random(20261226)
    trees = []
    attempts = 0
    while len(trees) < 430 and attempts < 26000:
        attempts += 1
        x = rng.uniform(-192.0, 192.0)
        y = rng.uniform(-152.0, 164.0)
        rn = island_norm(x, y)
        if rn > 0.93:
            continue
        if _blocked(x, y, road_lines, track_samples):
            continue
        inner = rn < 0.74
        # 岛内草地成片点缀，边缘林带更密（设计图的环岛绿林）
        density = 0.34 if inner else 0.88
        if rng.random() > density:
            continue
        if any((x - t[1]) ** 2 + (y - t[2]) ** 2 < (6.2 if inner else 5.2) ** 2 for t in trees):
            continue
        z = terrain_height(x, y)
        roll = rng.random()
        kind = 0 if roll < 0.6 else (1 if roll < 0.9 else 2)
        scale = rng.uniform(0.84, 1.28) * (1.24 if not inner else 1.0)
        trees.append([kind, round(x, 2), round(y, 2), round(z, 2), round(scale, 2), round(rng.uniform(0, math.tau), 2)])
    bushes = []
    attempts = 0
    while len(bushes) < 110 and attempts < 6000:
        attempts += 1
        x = rng.uniform(-168.0, 168.0)
        y = rng.uniform(-136.0, 146.0)
        if island_norm(x, y) > 0.9:
            continue
        e = lake_norm(x, y)
        if e < 1.14 or e > 1.5:
            if rng.random() < 0.7:
                continue
        if _blocked(x, y, road_lines, track_samples, margin_tree=0.3):
            continue
        if any((x - t[1]) ** 2 + (y - t[2]) ** 2 < 3.6 ** 2 for t in trees):
            continue
        z = terrain_height(x, y)
        bushes.append([3, round(x, 2), round(y, 2), round(z, 2), round(rng.uniform(0.7, 1.3), 2), round(rng.uniform(0, math.tau), 2)])
    items = [[t[0], t[1], t[3], round(-t[2], 2), t[4], t[5]] for t in trees + bushes]

    props = []
    lamp_line = []
    for i in range(0, 48, 2):
        a = math.tau * (i + 0.5) / 48
        x = LAKE["cx"] + 48.2 * math.cos(a)
        y = LAKE["cy"] + 32.2 * math.sin(a)
        if _near_polyline(x, y, road_lines[1:], 1.2):
            continue
        z = terrain_height(x, y)
        props.append([0, round(x, 2), round(z, 2), round(-y, 2), 0.0, 1.0])
        lamp_line.append((x, y))
    for i in range(0, len(lamp_line), 2):
        ax, ay = lamp_line[i]
        bx, by = lamp_line[(i + 1) % len(lamp_line)]
        mx, my = (ax + bx) * 0.5, (ay + by) * 0.5
        z = terrain_height(mx, my)
        props.append([1, round(mx, 2), round(z, 2), round(-my, 2), round(math.atan2(by - ay, bx - ax) + math.pi / 2, 2), 1.0])
    # 中心大街两侧路灯
    for y in (-108, -90, -72, -54, -36):
        z = terrain_height(-6.4, y)
        props.append([0, -6.4, round(z, 2), round(-y, 2), 0.0, 1.0])
        props.append([0, 6.4, round(z, 2), round(-y, 2), 0.0, 1.0])
    for _ in range(24):
        x = rng.uniform(-160.0, 160.0)
        y = rng.uniform(-130.0, 130.0)
        if _blocked(x, y, road_lines, track_samples, margin_tree=0.6):
            continue
        z = terrain_height(x, y)
        props.append([2, round(x, 2), round(z, 2), round(-y, 2), round(rng.uniform(0, math.tau), 2), round(rng.uniform(0.6, 1.5), 2)])

    add_empty("SCATTER__trees", (0, 0, 0), {"items": json.dumps(items)})
    add_empty("SCATTER__props", (0, 0, 0), {"items": json.dumps(props)})
    return trees, bushes, props