"""共用树屋，局部坐标原点在树前，正面朝 -Y。"""
from math import cos, sin, tau, pi, atan2, hypot
from random import Random
from mathutils import Vector

wood, honey, dark, ivory = '#94502e', '#da904b', '#60372b', '#ffdfa0'


def sweep(p, rows, colors, up=Vector((0, 0, 1)), sides=10):
    """沿中心线扫出变截面树枝。竖直树干用固定横轴，保留纵向树皮纹理。"""
    centers = [Vector(row[:3]) for row in rows]
    for i, (center, row) in enumerate(zip(centers, rows)):
        tangent = (centers[min(i+1, len(rows)-1)] - centers[max(i-1, 0)]).normalized()
        u = tangent.cross(up).normalized()
        v = tangent.cross(u)
        ring = []
        for j in range(sides):
            a = tau*j/sides
            r = row[3]*(1 + .075*sin(5*a + i*.38))
            ring.append(p.bm.verts.new(center + r*(cos(a)*u + sin(a)*v)))
        if i:
            for j in range(sides):
                face = p.bm.faces.new([prev[j-1], prev[j], ring[j], ring[j-1]])
                p.paint([face], colors[j % len(colors)], smooth=True)
        prev = ring


def oak(p):
    bark = ['#77432e', '#804930', '#915637', '#854c30', '#703e2a']
    sweep(p, [(0,4,-.4,3), (0,4,.7,2.4), (-.35,4,2.4,1.95),
              (-.55,4,5,1.65), (0,4.4,8,1.5), (-.8,5,11,1.1),
              (-.5,5,15,.45)], bark, Vector((0,1,0)), 36)
    rng = Random(95)
    for i in range(11):
        a = tau*i/11
        length = rng.uniform(3.5, 4.9)
        sweep(p, [(r*cos(a+b)-.25, 4+r*sin(a+b), z, w) for r,b,z,w in [
            (.86,0,3.5,.76),(1.56,.06,1.6,.83),(2.54,.12,.55,.64),
            (length-.45,.03,.2,.33),(length,-.05,-.16,.07)]], bark)
    for i, (x,y,z,size) in enumerate([(-6,3,10.3,3.7),(-4,7,13,4.4),
            (0,5,16,5.1),(5,6,13.4,4.2),(-1,.6,13,3.3),(-6,0,8.2,2.3)]):
        sweep(p, [(-.35,4, z-5.9,1.05),(x*.46,4+(y-4)*.36,z-3.4,.79),
                  (x*.87,y+.4,z-2.5,.5),(x,y,z,.18)], bark)
        for j in range(18):
            a = j*2.4
            r = size*(1-j/20)**.6
            col = rng.choice([('#286648','#33784a'),('#458e43','#59983c'),('#80b440','#9cbe45')][j//6])
            p.ico((x+r*cos(a), y+r*.82*sin(a), z+size*(.047*j-.17)), size*rng.uniform(.44,.64),
                  col, scale=(1.2,1,.77), subdiv=2, jitter=.14, seed=100*i+j)


def cabin(p):
    # 台面、斜撑与栏杆，为滑道和爬梯留口
    for x in (1,5.35):
        p.cyl((x,1,0),(x,1,6.65),.25,.22,wood)
        for y in (-1,3):
            p.cyl((x,1,4.25),(x,y,6.63),.17,.14,wood)
            p.box((3.2,y,6.48),(6,.26,.32),dark,bevel=.04)
        p.box((x,1,6.25),(.38,4.6,.3),wood,bevel=.04)
    for j in range(16):
        p.box((.4+j*.375,1,6.75),(.373,4.6,.22),[honey,'#c17842', '#e49f57'][j%3],bevel=.026,seg=1)
    for start,end,n in [((.25,-1.18),(.25,3.18),6),((1.65,-1.18),(6.12,-1.18),7),
                        ((6.12,.9),(6.12,3.18),3),((.25,3.18),(6.12,3.18),8)]:
        for i in range(n+1):
            x,y = [a+(b-a)*i/n for a,b in zip(start,end)]
            p.cyl((x,y,6.85),(x,y,7.82),.071,.066,wood,seg=8)
            p.sphere((x,y,7.82),.103,honey,seg=8,rings=4)
        for z in (7.18,7.79):
            p.cyl((*start,z),(*end,z),.068,.068,honey,seg=8)
    for x in (.43,1.48):
        p.cyl((x,-2.38,0),(x,-1.17,7.62),.1,.1,wood)
    for i in range(16):
        z=.26+i*.43
        y=-2.38+z*1.21/7.62
        p.cyl((.38,y,z),(1.53,y,z),.084,.084,honey,seg=8)

    # 山墙木板、绿门、带十字窗棂的圆窗
    for i in range(15):
        w=min(3.96, (15-i)*.52)
        p.box((3.3,1.63,7+i*.3),(w,2.94,.303),[honey,'#e6a357','#cf8143'][i%3],bevel=.033,seg=1)
    for x in (1.43,5.17):
        p.box((x,1.63,8.03),(.27,3.16,2.46),wood,bevel=.045)
    for i in range(6):
        h=1.88+.19*sin(pi*(i+.5)/6)
        p.box((1.78+i*.17,.09,6.85+h/2),(.17,.19,h),'#28776b',bevel=.025)
    p.sphere((2.49,-.06,7.7),.088,ivory)
    for x,z,r in [(3.99,8.25,.65),(3.3,9.93,.41)]:
        p.sphere((x,.06,z),r,'#ffc055',scale=(1,.13,1),glow=True)
        p.torus((x,0,z),r,.12,wood,normal=(0,1,0))
        p.torus((x,-.065,z),r-.06,.046,ivory,normal=(0,1,0))
        for dx,dz in [(r,0),(0,r)]:
            p.cyl((x-dx,-.045,z-dz),(x+dx,-.045,z+dz),.042,.042,wood)
    # 阳台花箱
    for x in (2.55, 5.24):
        p.box((x,-1.36,7.23),(1.28,.42,.36),'#2a7565',bevel=.055)
        p.box((x,-1.36,7.41),(1.34,.46,.08),ivory,bevel=.025)
        for i in range(13):
            a=i*2.4
            u=x+(i-6)*.09
            p.sphere((u,-1.4,7.5),.19,'#669534' if i%2 else '#90b83c',
                     scale=(.51,.49,1),rot=(.5*cos(a),.9*sin(a),0),seg=8,rings=5)
            if i%2:
                p.sphere((u,-1.5,7.63+.08*cos(a)),.093,'#ff7550' if i%3 else '#ffca35',seg=8,rings=5)
    for side in (-1,1):
        for i in range(7):
            # 逐层压叠陶瓦，檐口挑起
            x=(i+.5)*.37
            z=11.66-1.42*x+.19*x*x
            pitch=atan2(1.42-.38*x,1)
            length=.37/cos(pitch)+.14
            for j in range(9):
                p.box((3.3+side*x,-.44+j*.51,z),(length,.517,.2),
                      ['#bb4027','#e75c2e','#d34b29','#f47936'][(i*3+j*7)%4],
                      rot=(0,side*(pitch-.09),0),bevel=.055,seg=2)
            p.box((3.3+side*x,-.735,z-.07),(length,.21,.24),ivory,
                  rot=(0,side*pitch,0),bevel=.046)
    p.cyl((3.3,-.91,11.66),(3.3,3.9,11.66),.18,.18,'#ad3823')
    p.cyl((3.3,-.46,11.66),(3.3,-.46,13.08),.05,.05,wood)
    p.box((3.84,-.46,12.71),(1.08,.07,.63),'#f5b52e',bevel=.03)


def chute(p):
    # 横截面沿水平法线展开，末端水平减速
    def point(t):
        return (6+4.6*t-2.2*t*t, -.15-3.9*t*t, 6.86-6.45*t*t*(3-2*t))
    profile=[(-.82,.4),(-.72,.4),(-.68,.11),(-.56,0),(.56,0),(.68,.11),
             (.72,.4),(.82,.4),(.82,-.17),(-.82,-.17)]
    for i in range(49):
        t=i/48
        x,y,z=point(t)
        a=atan2(-7.8*t,4.6-4.4*t)
        row=[p.bm.verts.new((x-d*sin(a),y+d*cos(a),z+h)) for d,h in profile]
        if i:
            for j in range(len(row)):
                f=p.bm.faces.new([prev[j-1],row[j-1],row[j],prev[j]])
                p.paint([f],('#ffb21d' if j==4 else '#f27824' if j in (0,8,9) else '#ffda54'),smooth=True)
            for j in (0,7):
                p.cyl(prev[j].co,row[j].co,.088,.088,ivory,seg=8)
        if i in (0,48):
            p.paint([p.bm.faces.new(row if i==0 else row[::-1])],honey)
        if i in (14,26,37):
            slope=6.45*6*t*(1-t)/hypot(4.6-4.4*t,7.8*t)
            # 横梁贴合滑道底面，立柱置于梁下方
            p.box((x,y,z-.32),(.48,1.54,.16),honey,rot=(0,atan2(slope,1),a),bevel=.035)
            p.cyl((x,y,.02),(x,y,z-.34),.16,.105,wood)
        prev=row
