"""欢乐天地：森林乐园内部场景（forest.glb）。

一棵巨型古树撑起森林乐园：树屋、弯弯的滑梯、蘑菇家族、萤火灯笼与蝴蝶，
原木拱门立在林间小路入口。
"""
import json
import math
import random

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import ellipse_disc, ellipse_tube, leaf_tree
from forest_lodge import oak, cabin, chute
from park_lib import catmull_rom
from interior_actors_fun import butterfly_wing

tau = math.tau


def _mushroom(p, x, y, s=1.0, cap="#ff6b6b", stem="#fff3dc"):
    p.sphere((x,y,.36*s),s,stem,scale=(.22,.21,.42))
    p.sphere((x,y,.57*s),s,"#ffd19c",scale=(.54,.51,.13))
    p.sphere((x,y,.67*s),s,cap,scale=(.57,.54,.38),seg=24,rings=12)
    for j in range(10):
        a=j*2.4
        t=.32+.093*j
        p.sphere((x+.57*s*math.sin(t)*math.cos(a), y+.54*s*math.sin(t)*math.sin(a),
                  (.67+.38*math.cos(t))*s),s*(.067+.018*(j%3)),"#fff2ce",
                 scale=(1,1,.4),rot=(0,math.atan(.69*math.tan(t)),a),seg=9,rings=6)


def _undergrowth(p):
    rng = random.Random(109)
    for x,y,r in [(-9,-2,2.6),(-5,-10,1.7),(5,-10,1.8),(-5,4,2.7),(2,3,2),
                  (10,-2,1.8),(-12,6,4),(12,7,4),(-11,-9,3),(10,-12,3)]:
        for i in range(12):
            a=i*2.4
            d=r*rng.uniform(.56,1.14)
            u,v=x+d*math.cos(a),y+d*math.sin(a)
            size=rng.uniform(.2,.56)
            if i%3==0:
                p.ico((u,v,.13),size,"#898574",scale=(1.35,1,.86),jitter=.16,seed=i)
                p.ico((u,v,.15+.42*size),size,"#769338",scale=(1.25,.96,.53),jitter=.15,seed=i)
            else:
                for k in range(7):
                    angle=a+2.4*k
                    h=size*(.44+.08*k)
                    p.sphere((u+h*math.cos(angle)*.58,v+h*math.sin(angle)*.58,.08+.64*h),
                             h,["#377542","#50943a","#88b538"][k%3],scale=(1,.33,.13),
                             rot=(0,-.35-.13*k,angle),seg=7,rings=4)


def build_forest():
    # 林间草地与小路
    ground = Part()
    ellipse_disc(ground, 0, 0, -0.34, 23.6, 23.6, 0.36, "#6da65c", top_color="#8cc878", seg=64)
    ellipse_tube(ground, 0, 0, 0.03, 21.2, 21.2, 0.24, "#5d9650", seg=64, minor=6)
    loop = catmull_rom([(-1,-8.5,0),(-3,-7.2,0),(-6.5,-4.2,0),(-4,-3,0),
                        (-1.8,-3.8,0),(5,-4.8,0),(4,-8,0)], 12, True)
    ground.ribbon([*loop,loop[0]],2.36,"#d6ad75",offset=.061,crown=.012)
    ground.ribbon([(0,-22),(0,-15),(-.3,-11),(-1,-8.5)],3.2,"#d6ad75",offset=.048,crown=.008)
    ground.to_object("ENV__forest_ground")

    for name, model in [("tree",oak),("treehouse",cabin),("slide",chute)]:
        part=Part()
        model(part)
        # Turn the lower fork away from the roof and leave the front ladder clear.
        props = {"treePlan": json.dumps([["oak", -.35, -4.6, 2.25, 2.44, math.pi/2, 0]])} if name == "tree" else None
        part.to_object("ENV__forest_"+name, props)

    # 沙地着陆区
    landing = Part()
    ellipse_disc(landing, 8.6, -3.8, 0.02, 2.0, 1.6, 0.1, "#f0d79c", top_color="#f4dfae", seg=28)
    landing.to_object("ENV__forest_landing")

    # 原木入口拱门
    arch = Part()
    for side in (-1, 1):
        arch.cyl((side * 2.9, -13.4, 0.0), (side * 2.9, -13.4, 4.5), 0.44, 0.38, "#8d6c4b", seg=10)
        arch.sphere((side * 2.9, -13.4, 4.6), 0.44, "#d2a878", seg=10, rings=7)
        arch.sphere((side * 2.5, -13.3, 4.9), 0.62, "#5db058", seg=10, rings=7)
    arch.cyl((-3.5, -13.4, 4.42), (3.5, -13.4, 4.42), 0.42, 0.42, "#8d6c4b", seg=10)
    arch.box((0, -13.72, 3.94), (3.4, 0.32, 0.82), "#fff3dc", bevel=0.2, seg=2)
    arch.sphere((-0.75, -13.92, 3.94), 0.24, "#5db058", seg=9, rings=6, glow=True)
    arch.sphere((0.65, -13.92, 3.94), 0.24, "#ffd166", seg=9, rings=6, glow=True)
    arch.to_object("ENV__forest_arch")

    # 蘑菇家族、花草与灌木
    deco = Part()
    _undergrowth(deco)
    for cx, cy, items in [
        (-8.6, -2.4, [(-0.8, 0.3, 1.25), (0.5, 0.5, 0.9), (0.1, -0.7, 0.72)]),
        (8.8, 4.6, [(0, 0, 1.15), (0.9, 0.4, 0.8)]),
        (-10.4, 9.2, [(-0.5, 0, 1.05), (0.7, 0.5, 0.85), (-0.2, -0.8, 0.65)]),
        (4.2, 13.4, [(0, 0, 0.95), (0.8, -0.3, 0.7)]),
        (3.0, -10.2, [(-0.3, 0, 0.85), (0.6, 0.3, 0.62)]),
    ]:
        for ox, oy, s in items:
            _mushroom(deco, cx + ox, cy + oy, s*1.36, "#ff6b6b" if s > 0.75 else "#ff9f43")
    rng = random.Random(41)
    colors = ["#ff9ecb", "#ffd166", "#8fb8ff", "#ffffff", "#ff8a7a", "#b69cff"]
    for _ in range(46):
        a = rng.uniform(0, tau)
        r = rng.uniform(6.2, 20.4)
        fx, fy = r * math.cos(a), r * math.sin(a)
        if abs(fx) < 2.0 + rng.uniform(0, 1.5) and fy < -4:
            continue
        if abs(fx) < 4.8 and abs(fy - 4.0) < 4.6:
            continue
        h = rng.uniform(0.28, 0.5)
        col = colors[rng.randrange(len(colors))]
        deco.cyl((fx, fy, 0.06), (fx, fy, 0.06 + h), 0.03, 0.025, "#4f9a4a", seg=4)
        radius=.114+rng.uniform(0,.047)
        for i in range(7):
            a=tau*i/7
            deco.sphere((fx+radius*math.cos(a),fy+radius*math.sin(a),.072+h),radius,col,
                        scale=(.81,.48,.21),rot=(0,-.25,a),seg=9,rings=5)
        deco.sphere((fx,fy,.094+h),radius*.52,"#ef9d24",scale=(1,1,.61),seg=10,rings=6)
    trees = Part()
    plan = []
    for bx, by, r in [(-13.0, 1.0, 1.7), (13.4, 8.8, 1.5), (12.0, -7.0, 1.4), (-9.0, 14.4, 1.8), (-4.8, -13.6, 1.2)]:
        plan.append(["shrub", bx, -by, .8*r, .75*r, bx, 0])
        trees.sphere((bx, by, 0.75), r, "#5db058", scale=(1.2, 1.05, 0.72), seg=12, rings=7)
        trees.sphere((bx + r * 0.5, by + r * 0.3, 0.95), r * 0.6, "#77c56c", scale=(1.1, 1.0, 0.72), seg=10, rings=6)
    for i in (0,1,2,3,5):
        a = i*1.05 + .4
        x, y = 15.4*math.cos(a), 14.2*math.sin(a) + 1
        plan.append(["pine" if i in (1, 2) else "oak", x, -y, .73, .77 + .1*(i%2), a, i%3])
        leaf_tree(trees, x, y, height=5.6 + (i % 2) * 1.1, crown=2.4, seed=30 + i)
    trees.to_object("ENV__forest_grove", {"treePlan": json.dumps(plan)})
    deco.to_object("ENV__forest_deco")

    # 萤火灯笼：木杆 + 悬挂灯笼（单独节点，Three 端轻摆）
    for i, (lx, ly) in enumerate([(-5.8, -9.2), (5.8, -9.2), (-6.6, 5.0), (7.2, 5.2), (-1.6, 12.4), (10.4, 3.2)]):
        p = Part()
        p.cyl((lx, ly, 0.05), (lx, ly, 4.4), 0.13, 0.1, "#b98d63", seg=7)
        p.cyl((lx, ly, 4.36), (lx + 0.66, ly, 4.08), 0.08, 0.07, "#b98d63", seg=6)
        p.sphere((lx, ly, 4.46), 0.16, "#7d5a3c", seg=8, rings=6)
        ob1 = p.to_object(f"ENV__lantern_post_{i}")
        q = Part()
        q.cyl((0, 0, 0.08), (0, 0, -0.3), 0.03, 0.03, "#fff3dc", seg=4)
        q.cyl((0, 0, -0.3), (0, 0, -0.42), 0.2, 0.16, "#ff8a7a", seg=10)
        q.sphere((0, 0, -0.72), 0.34, "#ffe28a", scale=(1, 1, 1.15), seg=12, rings=8, glow=True)
        q.torus((0, 0, -0.66), 0.3, 0.045, "#ffd166", normal=(0, 0, 1), major=16, minor=5)
        q.cyl((0, 0, -1.04), (0, 0, -1.2), 0.07, 0.05, "#ffd166", seg=6)
        ob2 = q.to_object(f"LANTERN__{i}")
        ob2.location = (lx + 0.62, ly, 4.06)

    # 蝴蝶（翅膀绕本地 Z 轴扇动）
    for i, (bx, by, bz, col) in enumerate([
        (-4.2, -8.4, 1.4, "#ff9ecb"), (4.4, -7.8, 1.5, "#8fb8ff"), (-7.8, 0.4, 1.6, "#ffd166"),
        (7.8, 1.4, 1.7, "#ff8a7a"), (1.4, 9.6, 1.6, "#b69cff"), (-3.4, 11.6, 1.8, "#6fd3c7"),
    ]):
        ob = add_empty(f"BUTTERFLY__{i}", (bx, by, bz))
        for side, name in ((1, f"WL__{i}"), (-1, f"WR__{i}")):
            w = Part()
            butterfly_wing(w, side, col)
            wo = w.to_object(name)
            wo.parent = ob
        body = Part()
        body.cyl((0, -0.16, 0), (0, 0.2, 0), 0.023, 0.031, "#3b3b4f", seg=6)
        body.sphere((0, 0.24, 0.02), 0.041, "#3b3b4f", seg=7, rings=5)
        bo = body.to_object(f"BDY__{i}")
        bo.parent = ob

    # 讲解点
    for name, (x, y, z) in {
        "tree": (0.0, 1.1, 3.4),
        "treehouse": (3.2, 0.1, 9.4),
        "slide": (8.0, -1.4, 4.4),
        "lantern": (6.42, -9.2, 4.1),
        "mushroom": (-8.6, -3.4, 2.0),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    add_empty("CAM__forest__entry", (0.0, -20.6, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_forest()
    export_glb(os.path.join(out_dir, "forest.glb"), draco=True)