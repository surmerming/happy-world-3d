"""欢乐天地：海洋奇遇之旅内部场景（ocean_wonder.glb）。

湖畔拱顶长廊、中央深海观景缸与西侧浅海珊瑚礁。
"""
import math


from park_lib import Part, add_empty, export_glb, reset_scene
from interior_actors import fish_school, whale_shark, manta, turtle
from interior_actors_extras import shark

tau = math.tau


def build_ocean_wonder():
    hall = Part()
    ivory, gold, blue = "#c2d7d4", "#e2a546", "#15587a"
    hall.box((0,0,-.2),(54,30,.4),"#103854")
    hall.box((0,-19,-.2),(11,9,.4),"#226883")
    # 横向长廊，南面中央留九米宽的门洞。
    for side in (-1,1):
        hall.box((side*27,0,8),(.4,30,16),"#123552")
        hall.box((side*15.75,-15,2.3),(22.5,.4,4.6),blue)
        hall.box((side*4.5,-15,2.3),(.3,.6,4.6),ivory)
        leaf=Part()
        leaf.box((side*2.25,-15.38,2.25),(4.48,.14,4.48),"#22728a")
        for h in (.26,2,4.3):
            leaf.box((side*2.25,-15.38,h),(4.5,.21,.1),gold)
        leaf.box((side*.1,-15.38,2.25),(.16,.22,4.5),ivory)
        leaf.box((side*.42,-15.56,2.3),(.1,.15,1.3),gold)
        leaf.to_object("ENV__door_left" if side<0 else "ENV__door_right")
        hall.box((side*4.86,-14.5,2.3),(.1,.12,1.3),gold)
        hall.box((side*4.8,-17,2.3),(.24,4,4.6),blue)
        hall.box((side*4.3,-14,.025),(.085,10,.04),"#6cdffc",glow=True)
        hall.box((0,side*10,.02),(51,.09,.03),"#2f8fb8")
        hall.box((side*24,0,.02),(.09,20,.03),"#2f8fb8")
    hall.box((0,15,2.3),(54,.4,4.6),blue)
    hall.box((0,-17,4.65),(10,4,.25),ivory)
    hall.box((0,-15,4.6),(54,.45,.25),ivory)
    # 玻璃顶沿东西方向延伸，浅色拱梁和金色柱脚呼应湖岸立面。
    for j in range(24):
        a=(j+.5)*math.pi/24
        y,z=15*math.cos(a),4.6+11*math.sin(a)
        length=math.hypot(15*math.sin(a),11*math.cos(a))*math.pi/24
        hall.box((0,y,z),(54,length+.04,.18),"#246183" if j%2 else "#245a7a",
                 rot=(-math.atan2(11*math.cos(a),15*math.sin(a)),0,0))
        if j%4==0:
            hall.box((0,y*.98,z-.22),(54,.08,.08),"#68c7dc",glow=True)
    for i in range(-6,7):
        x=i*4.45
        for side in (-1,1):
            if side==-1 and i==0: continue
            hall.box((x,side*14.6,2.32),(.26,.36,4.64),ivory)
            hall.box((x,side*14.6,.35),(.42,.52,.62),gold)
        for j in range(25):
            a=j*math.pi/24
            point=(x,14.62*math.cos(a),4.6+10.63*math.sin(a))
            if j: hall.cyl(prev,point,.115,.115,ivory,seg=7)
            if j in (3,9,15,21):
                hall.sphere(point,.19,"#bbfaff",glow=True)
            prev=point
    hall.to_object("ENV__ocean_hall")

    base=Part()
    for h,w,d,t,col in ((.32,23.8,11.8,.64,blue),(.66,23.6,11.6,.09,"#66e8ff"),
                         (.76,23.4,11.4,.12,gold),(11.32,23.4,11.4,.15,"#66e8ff"),
                         (11.55,23.7,11.7,.5,blue)):
        base.box((0,-.5,h),(w,d,t),col,bevel=min(.14,t*.36),seg=3,glow=col=="#66e8ff")
    for x in (-11.5,11.5):
        for y in (-6,5):
            base.box((x,y,6),(.22,.22,10.5),ivory)
    base.to_object("ENV__ocean_base")
    add_empty("ENV__tank",(0,-.5,4.8))

    # 西侧球形展窗嵌入金属套环，东侧水母柱分开照明。
    wall = Part()
    # The socket meets the globe at its actual cross-section, behind the equator.
    lip = -25.15
    radius = math.sqrt(3.55**2 - (lip + 23.7)**2)
    wall.cyl((-26.86,0,4.25),(-26.35,0,4.25),4.18,4.02,blue,seg=96)
    wall.cyl((-26.36,0,4.25),(lip,0,4.25),3.78,radius,"#72b6c6",seg=96,caps=False)
    for x,r,t,col in [(-26.6,4.15,.18,blue),(-26.3,4.02,.09,"#75ebff"),
                      (-26.15,3.8,.06,gold),(lip,radius+.11,.115,ivory)]:
        wall.torus((x,0,4.25),r,t,col,normal=(1,0,0),major=80,minor=8,glow=t==.09)
    for i in range(36):
        a=tau*i/36
        if i%3==0:
            wall.cyl((-26.32,3.78*math.cos(a),4.25+3.78*math.sin(a)),
                     (lip,radius*math.cos(a),4.25+radius*math.sin(a)),.05,.04,ivory,seg=8)
        wall.cyl((-26.15,3.8*math.cos(a),4.25+3.8*math.sin(a)),
                 (-26.15,4*math.cos(a),4.25+4*math.sin(a)),.035,.035,ivory,seg=6)
    for y,col in [(6.6,"#61eaff"),(0,"#ff8852"),(-6.6,"#c985ff")]:
        for z in (.36,8.24):
            wall.cyl((24,y,z-.36),(24,y,z+.36),2.55,2.55,blue,seg=56)
            wall.torus((24,y,z),2.54,.055,gold,major=64)
            wall.torus((24,y,z+(.32 if z<1 else -.32)),2.49,.074,col,major=64,glow=True)
    wall.to_object("ENV__ocean_wall")

    # 讲解点（Blender 坐标：x 东、y 北、z 高）
    for name, (x, y, z) in {
        "tank": (0.0, -5.9, 2.3),
        "manta": (-10.9, -4, 4.3),
        "giant": (3, -4.8, 7.5),
        "moon": (21.5, 6.6, 2),
        "nettle": (21.5, 0, 2),
        "egg": (21.5, -6.6, 2),
        "shark": (0.0, 5.1, 2.5),
        "coral": (-20.65, 0, 1.65),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    # 观景缸里的海洋生物
    for i, (loc, yaw) in enumerate([((-3.0, -0.8, 5.2), 0.4), ((2.6, -0.2, 6.2), 2.2)]):
        p = Part()
        manta(p)
        ob = p.to_object(f"ACTOR__manta_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, yaw) in enumerate([((2.2, -1.2, 3.9), 0.5), ((-2.4, -0.4, 4.0), 2.4)]):
        p = Part()
        turtle(p)
        ob = p.to_object(f"ACTOR__turtle_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, sc, col, yaw) in enumerate([((-2.6, -1.0, 4.3), 0.85, "#5b7c99", 0.8), ((2.4, -0.2, 5.6), 0.7, "#4a6a86", 2.6)]):
        p = Part()
        shark(p, sc, col)
        ob = p.to_object(f"ACTOR__shark_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    schools = [
        (["#cfdbe4", "#e8eff5"], 3, (-1.5, -0.5, 3.6), 0.4),
        (["#ffd166", "#ffb347", "#fff0b8"], 5, (1.8, -0.6, 4.2), 2.2),
        (["#6fd3c7", "#8fe0e6", "#bff4ff"], 7, (-0.5, -1.2, 6.4), 4.0),
        (["#ff8a7a", "#ff9ecb", "#ffd166"], 9, (1.2, 0.2, 7.2), 5.2),
    ]
    for i, (cols, seed, loc, yaw) in enumerate(schools):
        p = Part()
        fish_school(p, cols, seed=seed, count=16, span=(1.2, 0.9, 0.7))
        ob = p.to_object(f"SCHOOL__{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    p = Part()
    whale_shark(p)
    whale = p.to_object("ACTOR__whale_shark")
    whale.scale = (.58,)*3
    whale.location = (0,0,8)

    add_empty("CAM__ocean_wonder__entry", (0, -23, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_ocean_wonder()
    export_glb(os.path.join(out_dir, "ocean_wonder.glb"), draco=True)