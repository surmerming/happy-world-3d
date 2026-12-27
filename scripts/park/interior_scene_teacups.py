"""欢乐天地：极地转转杯内部场景（polar_teacups.glb）。

转盘 RIDE__teacups_rotor 上挂着戴礼帽的雪人王中轴与 6 只彩色茶杯（CUP__i），
茶杯内挂 SEAT__teacups 机位，Three 端同时驱动公转与茶杯自转。
"""
import math

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube, leaf_tree
from interior_actors_extras import snowman_king

tau = math.tau
CUP_COLS = ["#ff9ecb", "#ffd166", "#6fd3c7", "#8fb8ff", "#b69cff", "#ff8a7a"]


def _snowflake(p, x, y, z, r, color, glow=True):
    for k in range(3):
        a = math.pi * k / 3
        p.box((x, y, z), (2 * r, 0.1, 0.035), color, rot=(0, 0, a), glow=glow)
    for k in range(6):
        a = tau * k / 6 + math.pi / 6
        bx, by = x + r * 0.62 * math.cos(a), y + r * 0.62 * math.sin(a)
        p.box((bx, by, z), (r * 0.42, 0.08, 0.032), color, rot=(0, 0, a), glow=glow)


def _cup_body(p, col, index):
    """本地坐标以杯心为原点：碟子、杯壁、坐垫、杯把与波点。"""
    p.disc((0, 0, 0.0), 1.3, 0.1, "#fff6e4", seg=24)
    p.torus((0, 0, 0.1), 1.17, 0.09, col, normal=(0, 0, 1), major=26, minor=6)
    p.cyl((0, 0, 0.12), (0, 0, 1.0), 0.8, 1.06, col, seg=24, caps=False)
    p.disc((0, 0, 0.36), 0.84, 0.08, "#fff3dc", seg=20)
    p.sphere((0, 0, 0.47), 0.78, "#fff8ea", scale=(1.0, 1.0, 0.2), seg=16, rings=6)
    p.torus((0, 0, 1.0), 1.04, 0.11, "#fff6e4", normal=(0, 0, 1), major=28, minor=7)
    p.torus((0, 0, 0.72), 0.96, 0.05, "#fff6e4", normal=(0, 0, 1), major=28, minor=5)
    for k in range(6):
        b = tau * k / 6 + index * 0.5
        p.sphere((1.01 * math.cos(b), 1.01 * math.sin(b), 0.5), 0.085, "#fff6e4", seg=7, rings=4)
    # 杯把
    p.torus((1.22, 0, 0.62), 0.34, 0.1, col, normal=(0, 1, 0), major=18, minor=6)
    # 杯身上的小雪花
    p.box((0, -0.95, 0.52), (0.34, 0.05, 0.05), "#fff6e4", rot=(0, 0, 0), glow=True)
    p.box((0, -0.95, 0.52), (0.05, 0.05, 0.34), "#fff6e4", glow=True)


def build_polar_teacups():
    # 冰蓝站台与入口
    station = Part()
    ellipse_disc(station, 0, 0, -0.05, 11.9, 11.9, 0.34, "#cfe6f7", top_color="#e8f4fd", seg=56)
    ellipse_tube(station, 0, 0, 0.3, 11.65, 11.65, 0.26, "#8fd8ff", seg=56, minor=6)
    for k in range(6):
        a = tau * k / 6 + 0.26
        _snowflake(station, 9.3 * math.cos(a), 9.3 * math.sin(a), 0.315, 0.85, "#bfe8ff")
    # 入口台阶
    station.box((0, -13.0, 0.04), (4.8, 3.2, 0.16), "#eaf6ff", bevel=0.12, seg=2)
    for k in range(3):
        station.box((0, -12.2 - k * 0.44, 0.16 - k * 0.05), (4.8 + k * 0.3, 0.48, 0.3), "#f7fcff", bevel=0.08, seg=1)
    # 栏杆（入口留缺口）
    start = -math.pi / 2 + 0.32
    ellipse_tube(station, 0, 0, 1.02, 11.45, 11.45, 0.065, "#8fd8ff", seg=52, minor=5, arc=tau - 0.64, start=start)
    for k in range(20):
        a = start + (tau - 0.64) * k / 19
        x, y = 11.45 * math.cos(a), 11.45 * math.sin(a)
        station.cyl((x, y, 0.28), (x, y, 1.08), 0.085, 0.075, "#f7fcff", seg=6)
        station.sphere((x, y, 1.13), 0.11, "#8fd8ff", seg=7, rings=5, glow=True)
    # 入口拱门
    for side in (-1, 1):
        station.cyl((side * 2.6, -12.6, 0.1), (side * 2.6, -12.6, 4.2), 0.26, 0.22, "#8fd8ff", seg=9)
        station.sphere((side * 2.6, -12.6, 4.34), 0.32, "#ffd166", seg=9, rings=6, glow=True)
    station.torus((0, -12.6, 4.2), 2.6, 0.26, "#8fd8ff", normal=(0, 1, 0), major=26, minor=7, arc=math.pi)
    station.box((0, -12.64, 5.15), (5.8, 0.5, 1.45), "#fff6e4", bevel=0.3, seg=2)
    station.sphere((-1.7, -12.94, 5.15), 0.38, "#6fd3c7", seg=9, rings=6)
    station.sphere((0, -12.94, 5.15), 0.42, "#ffffff", seg=9, rings=6, glow=True)
    station.sphere((1.7, -12.94, 5.15), 0.38, "#ff9ecb", seg=9, rings=6)
    station.to_object("ENV__teacups_station")

    # 周围雪堆与冰晶
    deco = Part()
    for k in range(12):
        a = tau * k / 12 + 0.4
        r = 15.4 + (k % 3) * 1.5
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x) < 4.8 and y < -12:
            continue
        deco.sphere((x, y, 0.12), 1.1 + (k % 2) * 0.45, "#f2fbff", scale=(1.25, 1.0, 0.5), seg=10, rings=6)
        if k % 2 == 0:
            deco.cyl((x, y, 0.3), (x, y, 2.4 + (k % 3) * 0.5), 0.34, 0.03, "#7fd6f0", seg=6, glow=True)
            deco.sphere((x, y, 2.52 + (k % 3) * 0.5), 0.24, "#e8fbff", seg=8, rings=5, glow=True)
    for i, (x, y) in enumerate([(-17.0, -6.0), (17.2, -5.0), (-16.4, 6.8), (16.8, 7.4)]):
        leaf_tree(deco, x, y, height=5.0 + i * 0.5, crown=2.2, trunk="#b8a48a", seed=i + 9, colors=("#8fd8f0", "#bfe8ff", "#6fc3e0"))
    import pavilion
    pavilion.winter_arcade(deco)
    deco.to_object("ENV__teacups_deco")

    # 旋转体：雪人王中轴
    rotor = add_empty("RIDE__teacups_rotor", (0, 0, 0))
    center = Part()
    center.cyl((0, 0, 0.3), (0, 0, 0.95), 2.0, 1.82, "#bfe8ff", seg=28)
    ellipse_tube(center, 0, 0, 0.98, 1.84, 1.84, 0.16, "#ffd166", seg=28, minor=6, glow=True)
    snowman_king(center, z0=0.92)
    center_ob = center.to_object("ENV__teacups_center")
    center_ob.parent = rotor

    # 六只彩色茶杯（CUP__i 原点在杯心，自转即绕本地竖轴旋转）
    for i, col in enumerate(CUP_COLS):
        a = -math.pi / 2 + tau * i / 6
        cup = add_empty(f"CUP__{i}", (5.85 * math.cos(a), 5.85 * math.sin(a), 0.35))
        cup.parent = rotor
        p = Part()
        _cup_body(p, col, i)
        ob = p.to_object(f"CUPBODY__{i}")
        ob.parent = cup
        if i == 0:
            seat = add_empty("SEAT__teacups", (0, 0, 0))
            seat.parent = cup
            seat.location = (0, 0, 1.72)

    add_empty("CAM__polar_teacups__entry", (0, -14.8, 3.2))
    add_empty("CAM__polar_teacups__overview", (11.4, -17.0, 9.4))


def build_all(out_dir):
    import os

    reset_scene()
    build_polar_teacups()
    export_glb(os.path.join(out_dir, "polar_teacups.glb"), draco=True)