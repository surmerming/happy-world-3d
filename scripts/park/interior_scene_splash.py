"""欢乐天地：欢乐戏水广场内部场景（splash_pad.glb）。

四色软垫拼成的戏水区：中央喷泉球、双色喷水拱环、地面小水柱与遮阳休息位。
"""
import math

from park_lib import Part, add_empty, export_glb, reset_scene
import splash_models as play

tau = math.tau


def _beach_ball(p, x, y, r):
    faces=p.sphere((x,y,.24+r),r,play.cream,seg=36,rings=18)
    for face in faces:
        v=face.calc_center_median()
        k=int((math.atan2(v.y-y,v.x-x)+math.pi)*6/tau)%6
        p.paint([face],[play.coral,play.cream,play.teal,play.cream,play.gold,play.cream][k])
    p.disc((x,y,.23+2*r),.12,.032,play.cream)


def _starfish(p,x,y,r,color):
    for j in range(5):
        a=j*tau/5
        p.sphere((x+r*.41*math.cos(a),y+r*.41*math.sin(a),.262),r,color,
                 scale=(.61,.23,.053),rot=(0,0,a),seg=12,rings=6)
        for k in (.48,.7):
            p.sphere((x+r*k*math.cos(a),y+r*k*math.sin(a),.302),.047,play.cream,seg=7,rings=4)


def build_splash_pad():
    # 广场底板与四色软垫
    ground = Part()
    ground.box((0, 0, 0.04), (30.0, 26.0, 0.18), "#fff3dc", bevel=0.16, seg=2)
    tiles = [(-6.8, -5.2, "#ffc6db"), (6.8, -5.2, "#bfe6ff"), (-6.8, 5.2, "#c4f0d8"), (6.8, 5.2, "#ffe49a")]
    for ox, oy, col in tiles:
        ground.box((ox, oy, 0.17), (12.4, 9.6, 0.14), col, bevel=0.1, seg=2)
    for x in (-13.0, 13.0):
        ground.box((x, 0, 0.16), (0.6, 20.4, 0.12), "#ffffff", bevel=0.05, seg=1)
    for y in (-10.0, 10.0):
        ground.box((0, y, 0.16), (26.4, 0.6, 0.12), "#ffffff", bevel=0.05, seg=1)
    for x,y,h,lean in [(-12,7,6.2,1.3),(-5,11,5.6,.9),(3,11.5,6.5,.8),
                       (13,1,6.6,-1),(12,-8,5.8,-.7),(-13,-1.6,5.2,.8)]:
        play.palm(ground,x,y,h,lean)
        ground.disc((x,y,.18),1.18,.4,play.teal)
        ground.torus((x,y,.58),1.15,.08,play.cream)
        for k in range(13):
            a=k*2.4
            ground.sphere((x+.62*math.cos(a),y+.62*math.sin(a),.85),.56,
                          ['#248b56','#75b43c','#abc933'][k%3],scale=(1,.33,.16),
                          rot=(0,-.5-.27*(k%3),a),seg=9,rings=5)
    # 软垫上的海星和泡泡图案
    for i, (sx, sy) in enumerate([(-10.4, -7.8), (10.6, -7.6), (-10.2, 7.8), (10.4, 8.0), (-6.2, -1.6), (6.4, -1.2)]):
        _starfish(ground,sx,sy,.74,[play.coral,play.gold,play.teal,play.blue][i%4])
        for k in range(3):
            ground.torus((sx+.9+.31*k,sy+.45*math.sin(k*2),.25),.11+.045*k,.025,play.cream,major=16,minor=5)
    ground.to_object("ENV__splash_ground")

    # 中央喷泉球
    fount = Part()
    play.fountain(fount)
    fount.to_object("ENV__splash_fountain")
    arch = Part()
    for cx,col in [(-6.8,play.coral),(6.8,play.teal)]:
        play.arch(arch,cx,2.4,col)
    arch.to_object("ENV__splash_arches")

    # 地面小水柱喷头
    jets = Part()
    for jx, jy in [(-3.9, -5.4), (3.9, -5.4), (-2.6, 4.9), (2.6, 4.9)]:
        jets.disc((jx,jy,.23),.56,.056,play.blue,seg=24)
        jets.torus((jx,jy,.29),.48,.063,play.gold)
        jets.torus((jx,jy,.32),.24,.078,play.cream)
        jets.disc((jx,jy,.29),.16,.067,play.ink)
        for i in range(12):
            a=tau*i/12
            jets.disc((jx+.37*math.cos(a),jy+.37*math.sin(a),.286),.042,.008,play.sky,seg=7)
    jets.to_object("ENV__splash_jets")

    # 遮阳休息位与沙滩球
    deco = Part()
    _beach_ball(deco, 9.4, -8.4, .58)
    _beach_ball(deco, -7.4, 8.4, .46)
    play.shade(deco,-11,-6.6,play.coral)
    play.shade(deco,11,6.6,play.teal)
    for x,y,c in [(-8.8,1.2,play.gold),(9.2,1,play.coral),(-9,-8.2,play.coral)]:
        faces=deco.torus((x,y,.45),.6,.208,c,major=56,minor=12)
        for k in range(1,8,2):
            deco.paint(faces[k*84:(k+1)*84],play.cream)
    deco.to_object("ENV__splash_deco")

    # 入口小水花拱门
    gate = Part()
    for side in (-1, 1):
        gate.cyl((side * 2.5, -11.6, 0.16), (side * 2.5, -11.6, 3.8), 0.26, 0.22, "#6fd3c7", seg=9)
        gate.sphere((side * 2.5, -11.6, 3.94), 0.34, "#ffd166", seg=9, rings=6, glow=True)
    gate.torus((0, -11.6, 3.8), 2.5, 0.26, "#6fd3c7", normal=(0, 1, 0), major=27, minor=8, arc=math.pi*27/26)
    gate.box((0, -11.64, 4.78), (5.6, 0.48, 1.42), "#fff6e4", bevel=0.3, seg=2)
    for k, xx in enumerate((-1.7, 0, 1.7)):
        gate.sphere((xx, -11.94, 4.78), 0.36 + (k == 1) * 0.06, ["#ff8a7a", "#8fb8ff", "#ffd166"][k], seg=9, rings=6, glow=k == 1)
    gate.to_object("ENV__splash_gate")

    # 讲解点
    for name, (x, y, z) in {
        "ball": (0.0, -0.6, 5.45),
        "arch": (6.8, 2.2, 4.95),
        "jets": (-3.9, -5.9, 2.2),
        "shade": (-11.0, -6.4, 5.05),
        "pads": (-9.4, 6.2, 1.4),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    add_empty("CAM__splash_pad__entry", (0.0, -12.2, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_splash_pad()
    export_glb(os.path.join(out_dir, "splash_pad.glb"), draco=True)