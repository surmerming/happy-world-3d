"""欢乐天地：5D 影院内部场景包 interiors/cinema_5d.glb。

用法：
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python-exit-code 1 --python scripts/park/build_cinema_interior.py

对象约定（Three.js 端自动识别）：
  SCREEN__main                 弧形银幕网格（含 UV），运行时替换为 VideoTexture 材质
  SEATS__motion                动感座椅区（随 5D 时间轴抖动）
  CAM__cinema_5d__entry        入场机位 Empty
  CAM__cinema_5d__seat         观影座位机位 Empty
  CAM__cinema_5d__overview     全景机位 Empty
  anchor_mist                  水雾粒子发射点 Empty
房间朝向：观众席在南，银幕在北（Blender +Y），导出后银幕在 Three.js -Z 方向。
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from park_lib import Part, add_empty, export_glb, reset_scene

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "prototype", "park-3d", "assets", "interiors", "cinema_5d.glb")


def build_screen():
    """微弧形银幕，法线朝向观众席（-Y）。"""
    part = Part()
    bm = part.bm
    half_w, z0, z1 = 8.8, 1.05, 9.05
    segs = 24
    rows = 6
    grid = []
    for r in range(rows + 1):
        z = z0 + (z1 - z0) * r / rows
        row = []
        for s in range(segs + 1):
            x = -half_w + 2 * half_w * s / segs
            y = 9.35 - 0.016 * x * x
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    faces = []
    for r in range(rows):
        for s in range(segs):
            # 顶点顺序保证法线朝 -Y（面向观众）
            faces.append(bm.faces.new((grid[r][s + 1], grid[r][s], grid[r + 1][s], grid[r + 1][s + 1])))
    part.paint(faces, "#e8f1ff", smooth=True)
    obj = part.to_object("SCREEN__main", {"screen_width": half_w * 2, "screen_height": z1 - z0})
    # 银幕需要 UV 才能贴 VideoTexture：u 从左到右、v 从下到上
    me = obj.data
    uv_layer = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv_layer.data[li].uv = ((co.x + half_w) / (2 * half_w), (co.z - z0) / (z1 - z0))
    return obj


def build_seats():
    part = Part()
    cols = [-5.3, -3.65, -2.0, 2.0, 3.65, 5.3]
    rows_y = [-6.4, -4.1, -1.8]
    red = "#d94f6a"
    deep = "#a83350"
    for ri, y in enumerate(rows_y):
        for x in cols:
            part.cyl((x,y,.14),(x,y,.69),.52,.34,"#302039",seg=18)
            part.box((x,y-.692,1.6),(1.06,.16,1.23),"#4b213b",rot=(-.16,0,0),bevel=.078)
            for dx in (-.36,-.18,0,.18,.36):
                part.box((x+dx,y-.751,1.55),(.136,.091,.85),"#822b46",rot=(-.16,0,0),bevel=.043)
            # 座垫与靠背
            part.box((x, y, 0.82), (1.22, 1.15, 0.42), red, bevel=0.2, seg=2)
            part.box((x, y - 0.48, 1.52), (1.22, 0.34, 1.42), deep, rot=(-0.16, 0, 0), bevel=0.16, seg=2)
            part.box((x, y - 0.38, 2.2), (0.95, 0.28, 0.34), red, bevel=0.14, seg=1)
            for side in (-1, 1):
                part.box((x + side * 0.66, y, 1.05), (0.16, 1.05, 0.62), "#3a2b5c", bevel=0.07, seg=1)
            # 杯托（发光小点）
            part.cyl((x + 0.78, y + 0.1, 1.3), (x + 0.78, y + 0.1, 1.4), 0.11, 0.11, "#ffe7a8", seg=8, glow=True)
        # 每排前沿踏步灯
        for k in range(4):
            lx = -8.4 + k * 5.6
            part.box((lx, y - 1.05, 0.34), (0.5, 0.12, 0.12), "#ffe7a8", bevel=0.04, seg=1, glow=True)
    return part.to_object("SEATS__motion")


def build_room():
    part = Part()
    W, D, H = 26.0, 20.0, 10.2
    # 地面与中央过道
    part.box((0, 0, 0.05), (W, D, 0.24), "#231d3d", bevel=0.05, seg=1)
    part.box((0, 0.4, 0.19), (2.6, 18.4, 0.08), "#3b2f66", bevel=0.03, seg=1)
    for y in [-8.0, -5.2, -2.4, 0.4, 3.2, 6.0]:
        for side in (-1, 1):
            part.box((side * 1.55, y, 0.25), (0.34, 0.86, 0.14), "#ffd88a", bevel=0.05, seg=1, glow=True)
    # 墙体
    part.box((-W / 2 + 0.2, 0, H / 2), (0.4, D, H), "#2d2452", bevel=0.08, seg=1)
    part.box((W / 2 - 0.2, 0, H / 2), (0.4, D, H), "#2d2452", bevel=0.08, seg=1)
    part.box((0, -D / 2 + 0.2, H / 2), (W, 0.4, H), "#261e47", bevel=0.08, seg=1)
    part.box((0, D / 2 - 0.2, H / 2), (W, 0.4, H), "#1d1838", bevel=0.08, seg=1)
    part.box((0, 0, H + 0.1), (W, D, 0.2), "#181430", bevel=0.05, seg=1)
    # 侧墙吸音板 + 氛围灯带
    for side in (-1, 1):
        wx = side * (W / 2 - 0.46)
        for k in range(6):
            y = -7.4 + k * 2.96
            col = "#7a4fd6" if k % 2 == 0 else "#4a6fd6"
            part.box((wx, y, 5.4), (0.18, 2.3, 5.6), col, bevel=0.07, seg=1)
            part.box((wx - side * 0.12, y, 8.6), (0.12, 1.8, 0.18), "#ff9ecb", bevel=0.04, seg=1, glow=True)
        # 踢脚与顶棚灯带
        part.box((side * (W / 2 - 0.5), 0, 0.55), (0.16, D - 1.2, 0.18), "#ffd88a", bevel=0.04, seg=1, glow=True)
        part.box((side * (W / 2 - 1.5), 0, H - 0.42), (0.3, D - 2.0, 0.12), "#8fb8ff", bevel=0.04, seg=1, glow=True)
    # 顶棚星空灯
    rng = random.Random(5)
    for _ in range(34):
        x = rng.uniform(-10.6, 10.6)
        y = rng.uniform(-8.6, 8.2)
        part.sphere((x, y, H - 0.14), rng.uniform(0.07, 0.14), "#e8f1ff", seg=6, rings=4, glow=True)
    for k in range(5):
        part.torus((0, -7.0 + k * 3.4, H - 0.3), 2.4 + k * 0.4, 0.07, "#6c6fd6", normal=(0, 0, 1), major=24, minor=4, glow=True)
    # 银幕边框与舞台
    part.box((0, 9.62, 9.55), (19.4, 0.62, 0.72), "#ffd166", bevel=0.26, seg=2)
    part.box((0, 9.28, 0.55), (19.4, 1.1, 1.1), "#33285c", bevel=0.3, seg=2)
    for side in (-1, 1):
        part.box((side * 9.35, 9.45, 5.05), (0.72, 0.78, 8.6), "#3b2f66", bevel=0.24, seg=2)
        part.box((side * 9.35, 9.02, 5.05), (0.16, 0.14, 7.6), "#ff9ecb", bevel=0.05, seg=1, glow=True)
    part.box((0, 8.35, 0.44), (19.4, 2.4, 0.62), "#33285c", bevel=0.24, seg=2)
    part.box((0, 7.18, 0.4), (17.6, 0.14, 0.14), "#8fb8ff", bevel=0.04, seg=1, glow=True)
    # 南侧入口门洞与幕帘
    part.box((0, -D / 2 + 0.42, 2.05), (4.4, 0.26, 4.1), "#120f22", bevel=0.12, seg=1)
    for side in (-1, 1):
        part.box((side * 2.5, -D / 2 + 0.62, 2.1), (0.34, 0.34, 4.3), "#ffd88a", bevel=0.1, seg=1, glow=True)
        part.box((side * 3.4, -D / 2 + 0.7, 2.6), (1.1, 0.42, 5.2), "#7a2f5a", bevel=0.2, seg=2)
    part.box((0, -D / 2 + 0.62, 4.36), (5.4, 0.34, 0.34), "#ffd88a", bevel=0.1, seg=1, glow=True)
    # 放映窗与光束镜头
    part.box((0, -D / 2 + 0.72, 8.2), (2.2, 0.9, 1.35), "#120f22", bevel=0.22, seg=2)
    part.cyl((0, -D / 2 + 1.2, 8.2), (0, -D / 2 + 1.72, 8.2), 0.28, 0.34, "#8fb8ff", seg=10)
    part.sphere((0, -D / 2 + 1.78, 8.2), 0.26, "#e8f1ff", seg=10, rings=7, glow=True)
    # 两侧立柱壁灯
    for side in (-1, 1):
        for k in range(4):
            y = -7.2 + k * 4.8
            part.cyl((side * 11.2, y, 0.24), (side * 11.2, y, 7.4), 0.34, 0.3, "#3b2f66", seg=10)
            part.sphere((side * 11.2, y, 7.7), 0.44, "#ffe7a8", seg=12, rings=8, glow=True)
    for side in (-1,1):
        for i in range(24):
            y=-8.79+i*.76
            part.box((side*12.28,y,4.95),(.26,.66,8.6),"#35244a" if i%2 else "#532846",bevel=.11)
            part.box((side*12.12,y,4.95),(.092,.052,7.12),"#ce9258",bevel=.024)
        for k in range(14):
            part.cyl((side*(9.46+.176*k),7.72+.2*math.cos(k*2),.23),(side*(9.55+.176*k),7.72+.2*math.cos(k*2),9.83),.233,.18,"#9d2742" if k%2 else "#6a1f38",seg=12)
    return part.to_object("ENV__cinema_room")


def main():
    reset_scene()
    build_room()
    build_screen()
    build_seats()
    add_empty("CAM__cinema_5d__entry", (0, -8.3, 3.3), {"fov": 62})
    add_empty("CAM__cinema_5d__seat", (0, -4.9, 2.3), {"fov": 68})
    add_empty("CAM__cinema_5d__overview", (0, -7.8, 6.4), {"fov": 58})
    add_empty("anchor_mist", (0, 6.5, 1.0))
    export_glb(OUT, draco=True)


if __name__ == "__main__":
    main()