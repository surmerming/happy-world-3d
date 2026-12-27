"""海底观察餐厅的珍珠、贝壳和黄铜装饰。"""
from math import cos, sin, pi, tau, sqrt
from park_lib import Part
from splash_models import shade

navy, teal, brass, pearl = '#12334c', '#117d80', '#e4aa52', '#fff0cf'
coral, wood, amber = '#ea6242', '#914626', '#ffd183'


def shell(p,x,y,z,r):
    for j in range(-5,6):
        a=j*.244
        p.sphere((x+.47*r*sin(a),y,z+.47*r*cos(a)),r,brass if j%2 else coral,
                 scale=(.14,.17,.59),rot=(0,a,0),seg=12,rings=8)
    p.sphere((x,y-.18*r,z+.17*r),.32*r,pearl,glow=True)


def exterior():
    p=Part()
    p.disc((0,0,0),13.1,1.26,navy,seg=72)
    p.torus((0,0,1.26),12.96,.24,brass,major=72)
    p.disc((0,0,1.25),12.86,.38,pearl,seg=72)
    # 双曲面色带和经线，肋架在表面略微凸起。
    for j in range(19):
        b=1.48*j/18
        row=[]
        for k in range(96):
            a=tau*k/96
            row.append(p.bm.verts.new((12.4*cos(b)*cos(a),12.4*cos(b)*sin(a),1.6+9.3*sin(b))))
        if j:
            for k in range(96):
                face=p.bm.faces.new([prev[k-1],prev[k],row[k],row[k-1]])
                col=['#104466','#146587','#1c92ae','#43bed0','#89e1e5','#b3f0f0'][(j-1)//3]
                p.paint([face],col,smooth=True)
        prev=row
    for k in range(16):
        a=tau*k/16
        last=(12.4*cos(a),12.4*sin(a),1.6)
        for j in range(1,19):
            b=1.48*j/18
            end=(12.4*cos(b)*cos(a),12.4*cos(b)*sin(a),1.6+9.3*sin(b))
            p.cyl(last,end,.147,.147,pearl,seg=8)
            last=end
        x,y=12.31*cos(a+.196),12.31*sin(a+.196)
        p.sphere((x,y,2.82),.47,amber,glow=True)
    for b in (.493,.987,1.398):
        p.torus((0,0,1.6+9.3*sin(b)),12.4*cos(b),.135,brass,major=72)
    p.sphere((0,0,11.62),1.72,pearl)
    for j in range(14):
        a=j*tau/14
        p.sphere((1.93*cos(a),1.93*sin(a),10.83),1.36,coral if j%2 else brass,
                 scale=(1,.36,.24),rot=(0,-.47,a))
    p.box((0,-12.25,.47),(11.2,5.2,.94),wood,bevel=.3)
    p.box((0,-12.36,3.33),(8,2.2,5.5),navy,bevel=.63,seg=4)
    for s in (-1,1):
        p.box((s*1.22,-13.5,2.9),(2.3,.18,3.86),'#177794',bevel=.08)
        p.box((s*.3,-13.69,2.9),(.1,.12,1.14),brass,bevel=.04)
        p.cyl((s*3.45,-13.56,.88),(s*3.45,-13.56,5.4),.27,.24,brass)
        shade(p,s*8.6,-13.9,coral)
    p.box((0,-13.46,5.47),(9.24,2.2,.48),brass,bevel=.23)
    shell(p,0,-14.07,5.86,3.15)
    for j in range(-6,7):
        p.sphere((j*.64,-14.33,5.13),.22,amber,glow=True,seg=10,rings=6)
    obj=p.to_object("POI__underwater_restaurant")
    for v in obj.data.vertices:
        v.co.x-=66
        v.co.y-=9
    return obj


def floor(p):
    p.disc((0,0,-.24),15.28,.31,navy,seg=96)
    # 不同色阶的木地板按圆形墙脚裁切
    for j in range(-30,30):
        y=(j+.5)*.5
        half=sqrt(15.18**2-y*y)
        x=-half
        while x<half-.01:
            length=min(half-x,3.8 if x>-half else 1.3+j%3)
            p.box((x+length/2,y,.078),(length-.007,.492,.052),
                  ['#a6603e','#b4724d','#ae6943','#ba7546'][(j+int(x))%4],bevel=.009,seg=1)
            x+=length
    for r,col,z in [(7.5,brass,.11),(7.42,navy,.12),(7.18,teal,.13),(7.1,'#15505c',.14)]:
        p.disc((0,0,z),r,.01,col,seg=96)
    for k in range(48):
        a=k*tau/48
        p.box((7.29*cos(a),7.29*sin(a),.138),(.13,.13,.018),brass,rot=(0,0,a+pi/4))
    for i in range(12):
        a=i*tau/12
        p.sphere((1.05*cos(a),1.05*sin(a),.15),1,brass,scale=(1.03,.125,.014),rot=(0,0,a),seg=14,rings=4)
    for r in (2.18,2.28,13.58,13.74):
        p.torus((0,0,.15 if r<3 else .101),r,.025,brass,major=96,minor=6)


def table(p,x,y,seed):
    z=.15 if x*x+y*y<50 else .105
    p.disc((x,y,z),.46,.068,brass)
    p.cyl((x,y,z+.06),(x,y,.91),.18,.105,navy)
    p.disc((x,y,.88),1.08,.1,wood,seg=36)
    p.torus((x,y,.95),1.08,.036,brass)
    p.disc((x,y,.975),1.02,.026,pearl,seg=36)
    p.disc((x,y,1.01),.148,.052,brass)
    p.disc((x,y,1.06),.036,.25,brass)
    p.cyl((x,y,1.28),(x,y,1.48),.195,.096,amber,seg=16,glow=True)
    p.torus((x,y,1.28),.193,.015,brass,major=16,minor=5)
    for j in range(3):
        a=tau*j/3+.27+seed*.47
        def at(r,h,d=0):
            return (x+r*cos(a)-d*sin(a),y+r*sin(a)+d*cos(a),h)
        for d in (-.235,.235):
            for r in (1.13,1.6):
                p.cyl(at(r,z,d),at(r,.6,d),.038,.052,wood,seg=7)
        p.disc(at(1.36,.56),.415,.065,brass,seg=20)
        p.disc(at(1.36,.62),.414,.135,teal,seg=20)
        # 弧形软包靠背
        for k in range(7):
            b=(k-3)*.36
            p.box(at(1.36+.37*cos(b),1.023-.09*b*b,.37*sin(b)),(.143,.156,.75-.18*b*b),
                  teal,rot=(0,.09,a+b),bevel=.057,seg=2)
            p.sphere(at(1.4+.37*cos(b),1.377-.18*b*b,.37*sin(b)),.078,brass,
                     scale=(.92,1.2,.44),rot=(0,0,a+b),seg=8,rings=5)
        p.disc(at(.63,1.006),.327,.009,teal,seg=24)
        p.disc(at(.63,1.018),.267,.029,'#fff9ed',seg=24)
        p.torus(at(.63,1.05),.246,.013,brass,major=22,minor=5)
        # 小鱼饼干、配菜和果汁
        p.sphere(at(.63,1.074),.13,'#ea852b',scale=(.68,1,.3),rot=(0,0,a),seg=12,rings=6)
        p.cyl(at(.63,1.074,-.18),at(.63,1.074,-.075),.073,.019,'#e58828',seg=3)
        p.sphere(at(.63,1.11,.056),.015,navy,seg=6,rings=4)
        for k,c in enumerate([coral,'#75a931','#edbb41']):
            p.sphere(at(.486,1.088,(k-1)*.075),.047,c,seg=8,rings=5)
        p.cyl(at(.48,1.01,.37),at(.48,1.26,.37),.083,.102,coral if j%2 else '#ffac23',seg=12)
        p.torus(at(.48,1.26,.37),.1,.012,pearl,major=12,minor=4)
        p.cyl(at(.48,1.22,.37),at(.5,1.38,.43),.012,.012,teal,seg=6)
        for d in (-.357,.36):
            p.cyl(at(.62,1.03,d),at(.94,1.03,d),.016,.022,brass,seg=6)
            p.sphere(at(.59,1.033,d),.052,brass,scale=(1.32,.71,.27),rot=(0,0,a),seg=8,rings=5)


def pendant(p,length,color):
    p.cyl((0,0,.1),(0,0,-length),.033,.033,brass,seg=8)
    h=-length
    p.disc((0,0,h-.22),.16,.31,brass)
    p.sphere((0,0,h-.59),.405,amber,glow=True)
    for j in range(14):
        a=tau*j/14
        p.sphere((.36*cos(a),.36*sin(a),h-.34),.46,color,
                 scale=(1,.37,.28),rot=(0,.64,a),seg=12,rings=7)
        p.sphere((.716*cos(a),.716*sin(a),h-.64),.053,amber,seg=8,rings=5,glow=True)
    p.torus((0,0,h-.62),.699,.035,brass)
    for j in range(7):
        a=j*tau/7
        x,y=.55*cos(a),.55*sin(a)
        end=h-1.04-.17*cos(a*3)
        p.cyl((x,y,h-.57),(x,y,end),.016,.016,brass,seg=5)
        p.sphere((x,y,end),.069,pearl,glow=True,seg=8,rings=6)


def counter(p):
    p.box((0,9.6,.61),(7.6,1.45,1.05),navy,bevel=.23)
    for j in range(37):
        p.box(((j-18)*.194,8.87,.68),(.18,.15,.9),teal,bevel=.056)
    for h,col in [(.24,brass),(1.13,brass),(1.24,pearl)]:
        p.box((0,9.6,h),(7.96,1.83,.115),col,bevel=.055)
    p.box((0,11.97,2.04),(8.6,.42,4.02),navy,bevel=.21)
    for x in (-4,-1.32,1.32,4):
        p.disc((x,11.52,.14),.088,4.15,brass)
    for z in (1.5,2.48,3.46,4.12):
        p.box((0,11.52,z),(8.47,.73,.107),wood,bevel=.045)
        p.box((0,11.16,z),(8.36,.06,.063),amber,glow=True)
    for side in (-1,1):
        for j in range(7):
            x=side*(1.61+j*.35)
            for z in (1.55,2.53):
                h=.31+.108*(j%3)
                p.disc((x,11.47,z),.129,h,[coral,teal,brass,'#83ae48'][j%4],seg=12)
                p.disc((x,11.47,z+.1),.131,.11,pearl,seg=12)
                p.disc((x,11.47,z+h),.062,.17,brass,seg=10)
            p.sphere((side*2.7+.54*cos(j*tau/7),9.4+.4*sin(j*tau/7),1.62),.174,
                     [coral,'#89ae32','#ffb32e'][j%3],seg=10,rings=7)
        p.cyl((side*2.7,9.4,1.31),(side*2.7,9.4,1.57),.43,.75,teal,seg=20)
    # 舷窗招牌上的弧形鲨鱼鳍
    p.sphere((0,11.05,3.57),1.19,teal,scale=(1,.17,1))
    p.torus((0,10.86,3.57),1.16,.088,brass,normal=(0,1,0))
    for j in range(21):
        t=j/20
        mid=.45*t*t
        w=.65*(1-t)**1.43+.016
        row=[p.bm.verts.new((mid+s*w,10.81,3.07+1.17*t)) for s in (-1,1)]
        if j:
            p.paint([p.bm.faces.new([prev[0],prev[1],row[1],row[0]])],pearl)
        prev=row
    for j in range(-3,4):
        p.sphere((j*.233,10.78,3.06),.147,amber,scale=(1,.48,.64),glow=True)
