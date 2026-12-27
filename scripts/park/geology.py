"""Stratified escarpments, recessed glacier cave and distant snow ridges."""
from math import cos, sin, pi, tau, copysign
from random import Random
from park_lib import Part


def bridge(p, low, high, color, smooth=False, flip=False, closed=True):
    for i in range(0 if closed else 1, len(low)):
        vs=[low[i-1],low[i],high[i],high[i-1]]
        face=p.bm.faces.new(vs[::-1] if flip else vs)
        p.paint([face],color(i) if callable(color) else color,smooth=smooth)


def ledge(p,center,radii,seed,palette,cap):
    """Flattened, chipped layers with aligned fracture lines."""
    rng=Random(seed)
    cx,cy,z=center
    w,d,h=radii
    samples=18
    outline=[]
    for i in range(samples):
        a=i*tau/samples
        shape=lambda v:copysign(abs(v)**.59,v)
        outline.append((shape(cos(a))*rng.uniform(.87,1.1),shape(sin(a))*rng.uniform(.86,1.08),
                        rng.uniform(-.035,.035)))
    rows=[]
    for j,(level,scale) in enumerate([(0,.91),(.13,1),(.3,.96),(.34,.9),(.39,.97),(.59,.95),(.62,.89),
                                     (.68,.98),(.86,.91),(.93,.83),(.97,.86),(1,.68)]):
        row=[]
        for x,y,v in outline:
            size=scale*rng.uniform(.981,1.018)
            row.append(p.bm.verts.new((cx+w*(x*size-.18*level),cy+d*y*size,z+h*(level+v+.038*x))))
        if rows:
            color=cap if j>=10 else palette[0 if j in (3,6) else 1 if j in (4,7) else 2]
            bridge(p,rows[-1],row,color)
        rows.append(row)
    p.paint([p.bm.faces.new(rows[-1])],cap)


def cliffs(p):
    for i in range(9):
        x=(i-4)*1.93
        h=2.45+2.97*(1-abs(x)/8)+.47*sin(3.4*i)
        ledge(p,(x,13.1+.56*sin(i),-.28),(1.73,1.45,h),145+i,
              ["#39495b","#6e8794","#57717e"],"#899d99")
    for i in range(13):
        x=(i-6)*1.32
        ledge(p,(x,11.32,.07),(1.14,.74,.88+.81*cos(i*2.64)**2),63+i,
              ["#475c69","#9eada5","#73898d"],"#aec2bb")


def cave(p,cx,cy):
    # Consecutive arch profiles progress from the back of the cavity to the lip
    # and then over the top. Their normals turn naturally at the lip.
    slices=[
        (5.7,.84,1.02,"#0e3557"),(4.51,1.07,1.22,"#124575"),(3.98,1.31,1.45,"#1a6897"),
        (3.56,1.25,1.42,"#115785"),(3.16,1.52,1.58,"#1983ae"),(2.65,1.79,1.82,"#289bc1"),
        (2.19,1.62,1.91,"#207da7"),(1.5,1.97,2.1,"#33a5cb"),(.9,2.13,2.21,"#6bc4e0"),
        (.28,2.18,2.34,"#479bbc"),(-.19,2.39,2.54,"#89d9eb"),(-.42,2.96,2.78,"#b7e4f4"),
        (-.34,3.36,3.1,"#90cde7"),(-.17,3.59,3.31,"#def8ff"),(.44,3.86,3.6,"#f7fcff"),
        (1.9,4.21,3.95,"#f0f9ff"),(4.25,3.94,3.83,"#e5f2ff"),(6.6,3.01,2.86,"#c5e9f6"),
        (7.1,.91,1.4,"#d8eaf7")]
    rows=[]
    for j,(depth,r,h,color) in enumerate(slices):
        row=[]
        for i in range(39):
            a=pi*i/38
            x=r*cos(a)*(1+.037*sin(9*a+.23*j))
            z=h*sin(a)**.78*(1+.035*cos(12*a+.31*j)+.016*cos(7*a+j))
            row.append(p.bm.verts.new((cx+x+.22*sin(j*.46),cy+depth+.108*sin(11*a+j*.27),z-.07)))
        if rows:
            bridge(p,rows[-1],row,color,j>12,flip=True,closed=False)
        else:
            p.paint([p.bm.faces.new(row)],"#0c304b")
        rows.append(row)
    p.sphere((cx+.14,cy+5.94,.24),1,"#0f3a5e",scale=(1.41,.36,1.27),seg=28,rings=16)
    for j in range(10):
        t=j/10
        p.box((cx,cy+.31+j*.57,.045),(4.27-2.18*t,.585,.068),
              ["#acdbe7","#88cce0","#6ab4cf","#4fa5c3","#459db5","#2c89a8","#187897","#146087","#185675","#123c5c"][j])
    for side in (-1,1):
        for j in range(4):
            ledge(p,(cx+side*(3.13+.34*j),cy+1.3*j,-.16),(1.05,1.26,1.32+.74*j),36+j*7+side,
                  ["#549ebf","#87c5e4","#9ad0ea"],"#eff9ff")
        for j in range(9):
            x=side*(1.14+.195*j)
            z=2.92*(1-(x/3.18)**2)**.4
            p.cyl((cx+x,cy-.21,z+.14),(cx+x+.028,cy-.22,z-.31-.63*sin(j*13+side)**2),
                  .116,.008,"#90dfef",seg=7,smooth=False)


def range_wall():
    p=Part()
    rng=Random(432)
    # A continuous perimeter. Heights and snowline vary independently.
    rows=[]
    n=360
    for j,(radius,level) in enumerate([(26,0),(29,.24),(31,.42),(32,.53),(34,.71),(34.5,.78),(36,.9),(38,1),(45,.53),(56,0)]):
        row=[]
        for i in range(n):
            a=tau*i/n
            h=11+3.1*sin(7*a)+1.9*sin(13*a)+2.3*sin(29*a)+.71*sin(56*a)
            d=radius+1.35*sin(23*a)+1.63*sin(8*a)+rng.uniform(-.46,.46)
            z=h*level+.66*sin(41*a+j*.64)+.41*cos(13*a+j*.56)+rng.uniform(-.25,.25)
            row.append(p.bm.verts.new((cos(a)*d,sin(a)*d,z-.84)))
        if rows:
            colors=["#89a9c6","#7daad0","#6a95b8","#a5c5da","#79a4c4","#d6eafa","#f7fcff","#ebf9ff","#bcdbe9"]
            bridge(p,rows[-1],row,colors[j-1],j>=7,True)
        rows.append(row)
    p.to_object("ENV__snow_range")
