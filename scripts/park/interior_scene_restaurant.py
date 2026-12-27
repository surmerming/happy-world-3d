"""欢乐天地：海底观察餐厅内部场景（underwater_restaurant.glb）。

玻璃气泡餐厅：白色肋架穹顶下是圆桌餐区与海鲜吧台，穹顶外有成群鱼群、蝠鲼与海龟游过，
南侧入口外是珊瑚色遮阳伞餐位。
"""
import math
import dining as d

from park_lib import Part, add_empty, export_glb, reset_scene
from interior_build_lib import person
from interior_actors import fish_school, jelly, manta, turtle
from interior_actors_extras import shark

tau = math.tau
CANDY = ["#ff8a7a", "#ffd166", "#6fd3c7", "#8fb8ff", "#ff9ecb", "#b69cff"]


def build_underwater_restaurant():
    # 地面与环形餐区
    ground = Part()
    d.floor(ground)
    ground.to_object("ENV__restaurant_floor")

    # 玻璃穹顶肋架（南侧留入口缺口）
    dome = Part()
    R, H, base_z = 15.2, 10.9, 0.12
    ribs = 12
    for k in range(ribs):
        th = tau * k / ribs
        gap = abs(((th + math.pi / 2 + math.pi) % tau) - math.pi)
        if gap < 0.3:
            continue
        for s in range(24):
            p0 = 1.36 * s / 24
            p1 = 1.36 * (s + 1) / 24
            a = (R * math.cos(th) * math.cos(p0), R * math.sin(th) * math.cos(p0), base_z + H * math.sin(p0))
            b = (R * math.cos(th) * math.cos(p1), R * math.sin(th) * math.cos(p1), base_z + H * math.sin(p1))
            dome.cyl(a, b, 0.146, 0.146, "#f8fdff", seg=6)
    for phi, tube in ((0.46, 0.097), (0.9, 0.085), (1.21, 0.07)):
        rr = R * math.cos(phi)
        zz = base_z + H * math.sin(phi)
        dome.torus((0, 0, zz), rr, tube, "#f8fdff", normal=(0, 0, 1), major=56, minor=6)
    for z,r,w,c in [(.22,15.1,.26,d.navy),(.49,15.05,.09,d.brass),
                    (10.75,3.2,.16,d.brass),(10.68,3.05,.065,d.amber),(10.59,2.73,.085,d.teal)]:
        dome.torus((0,0,z),r,w,c,major=96,glow=c==d.amber)
    for k in range(12):
        a=tau*k/12
        x,y=15.13*math.cos(a),15.13*math.sin(a)
        if k!=9:
            dome.disc((x,y,.14),.324,1.12,d.navy)
            dome.disc((x,y,1.24),.36,.12,d.brass)
            dome.sphere((x,y,1.5),.232,d.amber,glow=True)
        x,y=2.48*math.cos(a),2.48*math.sin(a)
        h=9.55-.64*math.cos(3*a)
        dome.cyl((x,y,10.8),(x,y,h),.026,.026,d.brass,seg=6)
        dome.sphere((x,y,h),.174,d.amber,glow=True)
    dome.sphere((0,0,10),.86,d.pearl,glow=True)
    dome.cyl((0,0,10),(0,0,11.1),.1,.1,d.brass)
    # 南侧入口拱门
    for side in (-1, 1):
        dome.cyl((side*3,-15,.07),(side*3,-15,2.5),.25,.25,d.navy)
    dome.torus((0,-15,2.5),3,.23,d.brass,normal=(0,1,0),major=33,minor=9,arc=math.pi*33/32)
    dome.to_object("ENV__restaurant_dome")

    # 穹顶内圆桌与吊灯
    tables = Part()
    spots = [(0.0, 4.45, 0), (-4.7, 2.6, 1), (4.7, 2.6, 2), (-4.3, -2.2, 3), (4.3, -2.2, 4)]
    spots += [(-11,1.2,5),(11,1.2,6),(-8,-7,7),(8,-7,8)]
    for x,y,seed in spots:
        d.table(tables,x,y,seed)
    tables.to_object("ENV__restaurant_tables")
    bar=Part()
    d.counter(bar)
    bar.to_object("ENV__restaurant_bar")

    for i,(lx,ly,_) in enumerate(spots[:5]):
        lz=base_z+H*math.sqrt(1-(lx*lx+ly*ly)/R**2)
        lamp=Part()
        d.pendant(lamp,lz-4.4,[d.coral,d.coral,d.teal,d.teal,d.coral][i])
        ob=lamp.to_object(f"LAMP__{i}")
        ob.location=(lx,ly,lz)

    patio=Part()
    patio.box((0,-16.95,-.11),(22.6,6.5,.35),d.wood,bevel=.16)
    for ux in (-7.8,7.8):
        d.shade(patio,ux,-16.7,d.coral)
    for i in range(19):
        x=(i-9)*1.21
        patio.disc((x,-19.84,.05),.052,1.12,d.brass,seg=8)
    patio.cyl((-11,-19.84,1.17),(11,-19.84,1.17),.075,.075,d.wood)
    patio.to_object("ENV__restaurant_patio")

    # 厨师
    p = Part()
    person(p, 0, 0, 0, 0, h=1.04, shirt="#fff8ec", pants="#26374c", skin="#f6c9a0", hair="#3a2a22")
    p.cyl((0, 0, 1.64), (0, 0, 1.98), 0.2, 0.24, "#ffffff", seg=10)
    for k in range(6):
        a=k*tau/6
        p.sphere((.145*math.cos(a),.145*math.sin(a),1.98),.16,d.pearl)
    for side in (-1,1):
        p.sphere((side*.082,.192,1.596),.032,d.navy)
        p.sphere((side*.074,.195,1.4),.087,d.coral,scale=(1,.54,.67))
        p.cyl((side*.19,0,1.31),(side*.32,.03,1.03),.105,.091,d.pearl)
        p.cyl((side*.32,.03,1.03),(side*.285,.278,1.19),.091,.076,d.pearl)
        p.sphere((side*.285,.29,1.19),.088,"#f6c9a0")
        p.sphere((side*.11,.18,1.55),.03,"#ed8861")
    for i in range(7):
        u=(i-3)*.016
        p.sphere((u,.2,1.527+9*u*u),.011,d.navy,seg=7,rings=4)
    ob = p.to_object("STAFF__chef")
    ob.location = (0, 10.85, 0.11)
    ob.rotation_euler = (0, 0, math.pi)

    # 儿童套餐置于托盘局部原点，点单后从吧台内侧送到客人面前
    dish=Part()
    dish.box((0,0,.044),(1.58,.78,.088),d.wood,bevel=.044)
    dish.disc((-.19,0,.09),.356,.043,d.pearl)
    dish.torus((-.19,0,.14),.325,.013,d.brass)
    for z,r,c in [(.16,.242,"#df8b33"),(.204,.25,"#72ad39"),(.246,.241,"#873e21"),(.29,.244,"#ffc433")]:
        dish.disc((-.19,0,z),r,.042,c,seg=24)
    dish.sphere((-.19,0,.321),.25,"#f6a338",scale=(1,1,.59))
    for i in range(11):
        r=.054*math.sqrt(i)
        dish.sphere((-.19+r*math.cos(i*2.4),r*math.sin(i*2.4),.321+.15*math.sqrt(1-(r/.25)**2)),.017,d.pearl,scale=(1,.54,.4),seg=7,rings=4)
    dish.cyl((.47,.06,.088),(.47,.06,.54),.143,.184,d.coral)
    dish.disc((.47,.06,.54),.198,.042,d.pearl)
    dish.cyl((.47,.06,.55),(.56,.06,.82),.018,.018,d.teal)
    for i in range(3):
        dish.sphere((-.59,.16*(i-1),.13),.09,"#f1ab42",scale=(.76,.63,.4))
        dish.cyl((-.54,.16*(i-1),.13),(-.48,.16*(i-1),.13),.014,.052,"#f1ab42",seg=3)
    dish.to_object("MEAL__kids").location=(0,9.35,1.3)

    # 讲解点
    for name, (x, y, z) in {
        "dome": (0.0, 0.2, 7.6),
        "fish": (-13.0, 1.6, 4.2),
        "chef": (0.0, 9.2, 4.85),
        "patio": (-7.8, -15.6, 4.4),
        "lamps": (-4.7, 2.6, 4.85),
    }.items():
        add_empty(f"HOTSPOT__{name}", (x, y, z))

    # 穹顶外的海底朋友：蝠鲼、海龟、礁鲨、鱼群与水母
    for i, (loc, yaw) in enumerate([((-17.5, 2.0, 6.2), 0.4), ((17.0, -5.0, 4.4), 2.1)]):
        p = Part()
        manta(p)
        ob = p.to_object(f"ACTOR__manta_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, yaw) in enumerate([((18.2, 6.0, 3.4), 0.8), ((-18.4, -6.0, 2.6), 2.4)]):
        p = Part()
        turtle(p)
        ob = p.to_object(f"ACTOR__turtle_{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    p = Part()
    shark(p, 0.9, "#5b7c99")
    ob = p.to_object("ACTOR__shark_0")
    ob.location = (-18.0, 7.0, 4.8)
    ob.rotation_euler = (0, 0, 1.4)

    for i, (cols, seed, loc, yaw) in enumerate([
        (["#ffd166", "#ffb347", "#fff0b8"], 3, (17.4, -1.0, 3.2), 0.4),
        (["#6fd3c7", "#8fe0e6", "#bff4ff"], 5, (-17.2, -1.5, 3.6), 2.2),
        (["#ff8a7a", "#ff9ecb", "#ffd166"], 7, (16.6, 4.2, 6.4), 4.0),
        (["#cfdbe4", "#e8eff5"], 9, (-16.8, 5.2, 7.2), 5.2),
    ]):
        p = Part()
        fish_school(p, cols, seed=seed, count=14, span=(1.5, 1.1, 0.8))
        ob = p.to_object(f"SCHOOL__{i}")
        ob.location = loc
        ob.rotation_euler = (0, 0, yaw)

    for i, (loc, col) in enumerate([((18.6, 0.5, 5.4), "#ff9ecb"), ((-18.8, 2.5, 5.2), "#b69cff"), ((6.0, 18.2, 4.4), "#8fe0e6")]):
        p = Part()
        jelly(p, col)
        ob = p.to_object(f"ACTOR__jelly_{i}")
        ob.location = loc

    add_empty("CAM__underwater_restaurant__entry", (0.0, -12.6, 1.62))


def build_all(out_dir):
    import os

    reset_scene()
    build_underwater_restaurant()
    export_glb(os.path.join(out_dir, "underwater_restaurant.glb"), draco=True)