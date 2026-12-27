"""戏水广场和花园地图共用的海洋主题设施。"""
from math import sin, cos, pi, tau, sqrt

cream, gold, coral, teal, ink = '#fff6db', '#ffb322', '#f45638', '#00b7ab', '#123858'
blue, sky = '#117ec8', '#50d6ed'


def eye(p, x, y, z, r):
    p.sphere((x,y,z),r,ink,scale=(1,.78,1.1))
    p.sphere((x-r*.27,y-r*.68,z+r*.4),r*.31,'#ffffff',seg=10,rings=6,glow=True)
    p.sphere((x+r*.28,y-r*.74,z-r*.2),r*.13,cream,seg=8,rings=5)


def fountain(p):
    # 嵌马赛克的两级圆池
    p.disc((0,0,.09),3.25,.28,'#1874af',seg=64)
    p.disc((0,0,.35),3.04,.49,'#145e9c',seg=64)
    for i in range(48):
        a=tau*i/48
        p.box((3.02*cos(a),3.02*sin(a),.59),(.15,.386,.44),
              [sky,teal,'#278ed7',cream][i%4],rot=(0,0,a),bevel=.042,seg=2)
    for z,r,w,col in [(.36,3.19,.08,gold),(.88,3,.16,cream),(.88,2.82,.06,sky)]:
        p.torus((0,0,z),r,w,col,major=64)
    p.disc((0,0,.84),2.9,.044,'#22cadd',seg=64)
    # 喷泉球的蓝鲸外壳。下腹用同一曲面上的浅色面，避免套球穿插。
    for j in range(25):
        b=pi*(.002+.996*j/24)
        row=[]
        for i in range(48):
            a=tau*i/48
            row.append(p.bm.verts.new((1.61*sin(b)*cos(a),1.49*sin(b)*sin(a),2.05+1.39*cos(b))))
        if j:
            for i in range(48):
                face=p.bm.faces.new([prev[i-1],row[i-1],row[i],prev[i]])
                p.paint([face], '#fff5d9' if j>15 else '#29a9de',smooth=True)
        prev=row
    for s in (-1,1):
        eye(p,s*.79,-1.27,2.26,.2)
        p.sphere((s*1.04,-1.137,1.98),.17,'#ff9383',scale=(1,.28,.54),rot=(0,0,s*.67))
        p.sphere((s*1.67,-.12,1.84),.78,blue,scale=(1.05,.49,.26),rot=(0,s*.55,0))
        p.sphere((s*.51,1.78,3.04),.69,blue,scale=(1,.31,.47),rot=(0,-s*.54,0))
        for k in range(3):
            p.sphere((s*(1.22+.09*k),-.65+.24*k,2.69),.096-.013*k,sky,seg=10,rings=6)
    p.cyl((0,.68,1.6),(0,1.78,2.98),.89,.22,'#168bc7',seg=24)
    for i in range(19):
        x=(i-9)*.056
        z=1.79+.85*x*x
        pos=(x,-1.49*sqrt(1-(x/1.61)**2-((z-2.05)/1.39)**2)-.018,z)
        p.sphere(pos,.043,ink,seg=8,rings=6)
        if i:
            p.cyl(last,pos,.043,.043,ink,seg=8)
        last=pos
    # 六个金色喷头围绕喷水孔
    p.disc((0,0,3.36),.45,.14,blue)
    p.torus((0,0,3.5),.42,.07,gold)
    for k in range(6):
        a=tau*k/6
        x,y=.34*cos(a),.34*sin(a)
        p.cyl((x,y,3.5),(x,y,3.64),.098,.08,gold,seg=12)
        p.disc((x,y,3.64),.062,.015,ink,seg=10)


def arch(p,x,y,color):
    # 分色环管和内侧喷水嘴
    # 半环用连续网格，61 个截面跨 60 段。Part.torus 的终点不包含在 arc 内。
    faces=p.torus((x,y,.48),3,.28,color,normal=(0,1,0),major=61,minor=12,arc=pi*61/60)
    for j in range(1,12,3):
        p.paint(faces[j*60:(j+1)*60],cream)
    for s in (-1,1):
        p.disc((x+s*3,y,.1),.51,.31,blue)
        p.torus((x+s*3,y,.48),.35,.094,gold)
    for k in range(9):
        a=pi*(.14+.09*k)
        u=x+2.68*cos(a)
        z=.48+2.68*sin(a)
        p.sphere((u,y,z),.13,gold,seg=10,rings=6)
        p.disc((u,y,z-.155),.073,.1,ink,seg=8)
    # 拱顶的小蟹
    p.sphere((x,y,3.93),.65,coral,scale=(1.2,.62,.82))
    for s in (-1,1):
        p.sphere((x+s*.31,y-.19,4.36),.235,cream)
        eye(p,x+s*.31,y-.373,4.38,.113)
        p.cyl((x+s*.56,y,3.9),(x+s*1.04,y,4.13),.1,.078,coral)
        for a in (-1,1):
            p.sphere((x+s*1.05+a*.119,y,4.23),.29,coral,scale=(.55,.7,1),rot=(0,a*.45,0))
        p.sphere((x+s*.41,y-.33,3.96),.092,'#ffbaa0',scale=(1,.55,.61))
    p.sphere((x,y-.4,3.89),.12,ink,scale=(1,.4,.74))


def shade(p,x,y,color):
    p.disc((x,y,.09),.56,.25,teal)
    p.cyl((x,y,.25),(x,y,4.66),.09,.084,cream)
    # 伞骨之间略微隆起的布面，波浪形垂边
    for i in range(12):
        col=color if i%2 else cream
        for j,(r,h) in enumerate([(.04,4.66),(.9,4.54),(1.84,4.24),(2.53,3.78),(2.53,3.68)]):
            row=[]
            for k in range(7):
                a=tau*(i+k/6)/12
                z=h+sin(pi*k/6)*(-.17 if j==4 else .042*r)
                row.append(p.bm.verts.new((x+r*cos(a),y+r*sin(a),z)))
            if j:
                for k in range(1,7):
                    p.paint([p.bm.faces.new([prev[k-1],row[k-1],row[k],prev[k]])],col,smooth=True)
            prev=row
        a=i*tau/12
        p.cyl((x,y,4.53),(x+2.5*cos(a),y+2.5*sin(a),3.75),.034,.025,cream,seg=6)
    p.sphere((x,y,4.7),.16,gold)
    p.disc((x,y,1.08),.99,.12,'#d8954f',seg=32)
    p.torus((x,y,1.17),.97,.045,cream)
    for s in (-1,1):
        for a in (-.25,.25):
            for b in (-.25,.25):
                p.cyl((x+s*1.57+a,y+b,.19),(x+s*1.56+a,y+b,.68),.052,.052,cream,seg=7)
        p.box((x+s*1.56,y,.73),(.84,.91,.2),teal,bevel=.09)
        for k in range(3):
            p.box((x+s*2,y+.28*(k-1),1.08),(.14,.26,.91),teal,rot=(0,.15*s,0),bevel=.055)
        p.cyl((x+s*.53,y,1.2),(x+s*.53,y,1.54),.113,.15,color)
        p.disc((x+s*.53,y,1.54),.157,.037,cream)
        p.cyl((x+s*.53,y,1.57),(x+s*.61,y,1.77),.022,.022,coral)


def palm(p,x,y,h,lean):
    for j in range(12):
        t=j/12
        p.cyl((x+lean*t*t,y,h*t),(x+lean*((j+1)/12)**2,y,h*(j+1)/12),
              .29-.1*t,.24-.1*t,'#a4673e' if j%2 else '#bf8351',seg=10)
    x+=lean
    for j in range(12):
        a=j*2.4
        d=3.3 if j%2 else 2.38
        for k in range(11):
            t=k/10
            r=d*t
            z=h+t*(3.2-(4.45 if j%2 else 3.1)*t)
            width=(.06+.53*sin(pi*t)**.65)*(.78 if k%2 else 1)
            row=[p.bm.verts.new((x+r*cos(a)-s*width*sin(a),y+r*sin(a)+s*width*cos(a),z-abs(s)*width*.49))
                 for s in (-1,0,1)]
            if k:
                for m in (0,1):
                    p.paint([p.bm.faces.new([prev[m],row[m],row[m+1],prev[m+1]])],
                            ['#42a455','#81bf3e','#218957','#66b432'][j%4],smooth=True)
            prev=row
    for i in range(3):
        p.sphere((x+.28*cos(i*2.1),y+.28*sin(i*2.1),h-.24),.28,'#b67725',seg=10,rings=6)
