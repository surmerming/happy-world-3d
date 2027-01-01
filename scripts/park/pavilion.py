"""Curved roof panels, structural ribs and architectural trim. Coordinates in Blender metres."""
from math import sin, cos, pi, tau
from park_lib import Part

ivory, gold, ink = "#fff1cf", "#df9b42", "#214455"


def panel(p, point, color, n=8, m=8, reverse=False):
    grid = [[p.bm.verts.new(point(i/n,j/m)) for j in range(m+1)] for i in range(n+1)]
    for i in range(n):
        for j in range(m):
            face = [grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]]
            p.paint([p.bm.faces.new(face[::-1] if reverse else face)],color,smooth=True)


def rib(p, line, color, r=.09, count=12):
    for i in range(count):
        p.cyl(line(i/count),line((i+1)/count),r,r,color,seg=8,caps=False)


def theater(name):
    """Fan canopy with cantilevered spars and a scalloped leading edge."""
    p=Part()
    sea=name=="sea_lion_theater"
    colors={"dolphin_theater":("#128ca3","#44cabc"),"sea_lion_theater":("#ca533e","#f49747"),
            "beluga_theater":("#567fc7","#98d1ef"),"center_lake":("#ad4677","#f28188")}[name]
    lake=name=="center_lake"
    depth=26 if lake else 14.5
    rise=11 if lake or sea else 15 if name=="beluga_theater" else 12
    w=21 if lake else 17
    def roof(s,t):
        u=(s-5)/5
        return (w*u*(.84+.23*t), depth+6.7-10*t+2.5*u*u,
                rise+2.1*t-4*u*u-2.4*sin(pi*t)+(.33+.7*t)*sin(pi*s)**2)
    for k in range(10):
        def skin(s,t):
            return roof(k+s,t)
        panel(p,skin,colors[k%2],reverse=True)
        panel(p,lambda s,t:(*skin(s,t)[:2],skin(s,t)[2]-.09),ivory)
        rib(p,lambda s:skin(s,1),ivory,.16)
        if k%2==0:
            x,y,z=skin(.5,1)
            p.cyl((x,y,z),(x,y,z-.56),.045,.045,gold)
            p.sphere((x,y,z-.7),.24,"#ffe7ac",glow=True)
    for k in range(11):
        rib(p,lambda t:roof(k,t),gold,.115)
        x,y,z=roof(k,0)
        p.cyl((x,y,-.5),(x,y,z),.31,.16,ink)
        p.cyl((x,y,z-4),roof(k,.68),.14,.09,ivory)
        if k in (0,10):
            p.cyl((x*1.16,y-7,-.4),roof(k,1),.33,.2,ivory)
    tide_wall(p,name,roof)
    # A continuous plinth supports the stage and the outer rows.
    if not lake:
        p.cyl((0,-1,-.52),(0,-1,.01),25,24.6,"#b99872",seg=96)
        p.torus((0,-1,.01),24.1,.09,gold,major=96)
        r=19.2 if sea else 22.9
        cy=4 if sea else 4.5
        def edge(t,z):
            a=-1.22+2.44*t
            return r*sin(a),cy-r*cos(a),z
        for i in range(37):
            p.cyl(edge(i/36,0),edge(i/36,2.8),.08,.07,ink)
        for z in (1.85,2.7):
            rib(p,lambda t:edge(t,z),gold,.085,36)
    p.to_object("ENV__fan_roof")


def carousel(p):
    for i in range(16):
        def silk(s,t):
            a=tau*(i+s)/16
            r=9.6-8.87*t
            return r*cos(a),r*sin(a),6.2+3.95*t+(.35*sin(pi*s)-.74)*sin(pi*t)
        panel(p,silk,"#bc3345" if i%2==0 else ivory)
        panel(p,lambda s,t:(*silk(s,t)[:2],silk(s,t)[2]-.07),"#d79857",reverse=True)
        rib(p,lambda t:silk(0,t),gold,.084)
        a=tau*(i+.5)/16
        p.sphere((9.62*cos(a),9.62*sin(a),5.78),1,"#1a6870",scale=(.17,1.29,.64),rot=(0,0,a))
        p.sphere((9.8*cos(a),9.8*sin(a),5.78),.34,gold,scale=(.38,1,1),rot=(0,0,a))
        for j in range(1,6):
            p.sphere(silk(0,j/6),.105,ivory,seg=8,rings=5,glow=True)
    p.cyl((0,0,9.4),(0,0,10.4),1,.65,gold,seg=32)
    p.sphere((0,0,10.37),.71,"#268589",scale=(1,1,.8))


def gable(p,x,y,z,w,d,rise,color):
    for side in (-1,1):
        def point(s,t):
            return x+side*s*w,y+d*(t*2-1),z+rise*(1-s)
        panel(p,point,color,2,2,side<0)
        for k in range(13):
            rib(p,lambda s:point(s,k/12),"#843734",.052,1)
        for k in (0,1):
            rib(p,lambda s:point(s,k),ivory,.115,1)
        rib(p,lambda t:point(1,t),ivory,.11,1)
        # Close the triangular gable ends, including the underside of the overhang.
        for face in (-1,1):
            vs=[p.bm.verts.new((x+side*s*w,y+face*(d-.42),h))
                for s,h in ((0,z-.3),(1,z-.3),(1,z),(0,z+rise))]
            p.paint([p.bm.faces.new(vs if side*face<0 else vs[::-1])],"#b94a36")
    rib(p,lambda t:point(0,t),gold,.13,1)


def village():
    p=Part()
    for i,(x,y) in enumerate([(-6,3),(0,3),(6,3),(-6,-4),(6,-4)]):
        h=3.8 if i==1 else 2.65
        p.box((x,y,h/2),(4.2,3.6,h),["#e8b968","#dd7963","#67adac"][i%3],bevel=.09)
        gable(p,x,y,h,2.45,2.17,1.23,"#bf5145")
        for side in (-1,1):
            for dx in (-1.35,0,1.35):
                height=1.92 if dx==0 else 1.1
                z=1.02 if dx==0 else 1.51
                for offset,col in ((0,ivory),(.055,ink)):
                    p.box((x+dx,y+side*(1.83+offset),z),(.95-3*offset,.1,height-3*offset),col,bevel=.045)
                if dx:
                    p.box((x+dx,y+side*1.95,z),(.056,.04,.99),ivory)
        p.box((x+1.35,y+.82,h+.78),(.54,.54,1.3),ink,bevel=.06)
    p.to_object("ENV__village")


def tide_wall(p,name,roof):
    """Between the rear trusses: fluted shells, tinted panels and a wave-shaped cornice."""
    pair={"sea_lion_theater":("#164b63","#287f86"),"dolphin_theater":("#11688b","#39b4bd"),
          "beluga_theater":("#78b4d3","#b8e7fa"),"center_lake":("#733b59","#b25363")}[name]
    for i in range(10):
        def flute(s,t):
            x,y,h=roof(i+s,0)
            return x,y-.13-.42*sin(s*pi),t*(h-1.7+.48*cos(s*tau))
        panel(p,flute,pair[i%2])
        rib(p,lambda s:flute(s,1),ivory,.109)
        for f in (.24,.29,.82):
            rib(p,lambda s:flute(s,f),gold if f==.29 else ivory,.042,8)
        x,y,z=flute(.5,.57)
        p.torus((x,y-.09,z),.71,.11,gold,normal=(0,1,0),major=24)
        p.sphere((x,y-.1,z),.64,"#e1faff",scale=(1,.19,1),glow=True)
    for side in (-1,1):
        for i in range(6):
            x,y,z=roof(5+side*(3+i*.36),0)
            h=1.6+1.1*sin(i*4)**2
            p.ico((x,y-2,h*.29),h,pair[i%2],scale=(.82,.91,1.13),subdiv=2,jitter=.16,seed=i)


def shell(p):
    for i in range(11):
        def lobe(s,t):
            a=((i+s)/11-.5)*2.64
            r=.55+t*(8.45+.53*sin(pi*s))
            return r*sin(a),7.85+.14*r-1.21*t*t-.37*sin(pi*s)*t,1.59+r*cos(a)
        panel(p,lobe,["#cf5272","#fe9971","#ec7582"][i%3],10,8)
        panel(p,lambda s,t:(lobe(s,t)[0],lobe(s,t)[1]+.13,lobe(s,t)[2]),ivory,reverse=True)
        rib(p,lambda s:lobe(s,1),ivory,.105)
        rib(p,lambda t:lobe(0,t),gold,.089)
    p.sphere((0,6.5,2.4),1.37,"#fff3ce",seg=28,rings=16)


def snow_house(p,x,y):
    # Stagger joints and taper the upper courses towards the keystone.
    p.sphere((x,y,.06),2.51,"#9bc4da",scale=(1,1,.87),seg=52,rings=26)
    for row,count in enumerate([19,18,17,15,12,9,5]):
        for i in range(count):
            def block(s,t):
                a=tau*(i+.5*(row%2)+.014+.972*s)/count
                lat=(row+.028+.944*t)*.206
                r=2.61+.042*sin(pi*s)*sin(pi*t)
                return x+r*cos(lat)*cos(a),y+r*cos(lat)*sin(a),.06+.87*r*sin(lat)
            panel(p,block,["#effaff","#ddf2ff","#fcffff"][(row+i)%3],6,4)
    p.sphere((x,y,2.3),.44,"#f6ffff",scale=(1,1,.26))
    for i in range(11):
        a=pi*(i+.5)/11
        p.box((x+.87*cos(a),y-2.98,.62+.87*sin(a)),(.225,1.76,.27),ivory if i==5 else "#d8effa",rot=(0,-a,0),bevel=.035)
    for side in (-1,1):
        p.box((x+.87*side,y-2.98,.31),(.225,1.76,.64),"#e1f4ff",bevel=.04)
    p.sphere((x,y-2.84,.47),.82,"#244560",scale=(1,.12,1.15))
    p.box((x,y-3.23,.026),(1.52,1.4,.056),"#77a8bc")
    for i in range(3):
        p.box((x,y-2.94-.35*i,.06),(1.51,.34,.024),["#46718b","#709eb2","#8dbcca"][i])


def coaster_crags(p):
    # The nearest rail is 18 m from the origin. Keep the entire cascade inside 13 m.
    from interior_build_lib import ellipse_disc
    ellipse_disc(p,0,-1,.13,11,8,.12,"#407782","#309da7")
    for i in range(27):
        a=i*2.4
        x=9*cos(a)
        h=(1-abs(x)/14)*(6+5*sin(i*24)**2)
        y=6+2*sin(a)
        p.ico((x,y,h*.27),1,["#625f55","#857b61","#655e51"][i%3],scale=(2.5,2,h*.76),
              jitter=.14,subdiv=2,seed=i,smooth=False)
        p.ico((x,y,h*.96),1,"#598746",scale=(2,1.69,.79),jitter=.15,subdiv=2,seed=i)
    for i in range(12):
        x=-2.1+.38*i
        def fall(t):
            return x+.11*sin(7*t+i),6.1-6*t,8.6-8.29*t*t
        rib(p,fall,["#60d9df","#a9eff0","#6bc7d0"][i%3],.237)
        p.sphere((x,0,.35),.52,"#f1ffff",scale=(1,1.43,.48+.3*sin(i)))
    for i in range(37):
        a=i*tau/37
        p.ico((11*cos(a),-1+8*sin(a),.24),1,"#746e5d",scale=(1.2,1,.49),jitter=.14,subdiv=2,seed=i)


def foyer(p):
    for side in (-1,1):
        x=side*7.65
        for i in range(9):
            p.box((x+side*(i-4)*.88,-1.49,5.48),(.86,2.25,.15),ivory if i%2 else "#197779",
                  rot=(.26,0,0),bevel=.047)
            p.sphere((x+side*(i-4)*.88,-2.55,5.17),.435,ivory if i%2 else "#197779",scale=(1,.27,.78))
        for px in (x-3.5,x+3.5):
            p.cyl((px,-1.78,0),(px,-1.78,5.39),.134,.096,ink)
            p.cyl((px,-1.78,.1),(px,-1.78,.75),.27,.21,gold)
    for i in range(19):
        p.box(((i-9)*.316,5.94,1),(.26,.12,1.62),"#c65c43",bevel=.05)
    for x in (-3,0,3):
        p.cyl((x,2.6,5.11),(x,2.6,3.99),.031,.031,ink)
        p.cyl((x,2.6,3.73),(x,2.6,4.04),.41,.1,"#e6954d")
        p.sphere((x,2.6,3.69),.245,ivory,glow=True)


def aquarium(p):
    for side in (-1,1):
        for k in range(16):
            y=-15+k*2
            x=side*1.57
            p.box((x,y,.29),(.18,1.94,.46),"#123b4f",bevel=.04)
            p.box((x-side*.1,y,.34),(.032,1.5,.038),"#a8f8ff",glow=True)
            p.cyl((x,y+1,.11),(x,y+1,1.14),.09,.065,gold,seg=10)
        for i in range(31):
            y=i-15
            p.box((side*.63,y,.11),(1.2,.967,.022),["#3a7683","#225162"][i%2],bevel=.01,seg=1)
    for i in range(9):
        y=i*4-16
        for side in (-1,1):
            p.cyl((side*1.74,y,.07),(side*1.5,y,1.72),.21,.105,ink)
        rib(p,lambda t:(1.8*cos(t*pi),y,3.32*sin(t*pi)+.08),ink,.104,30)
        rib(p,lambda t:(1.695*cos(t*pi),y,3.19*sin(t*pi)+.08),gold,.035,30)


def gate(p):
    for side in (-1,1):
        x=side*8.3
        for h in (1.26,4.36,8.29):
            p.box((x,3,h),(4.65,4.65,.14),gold,bevel=.067)
        for i in range(12):
            a=tau*i/12
            rib(p,lambda t:(x+(2.76-2.5*t)*cos(a),3+(2.76-2.5*t)*sin(a),8.91+2.8*t),ivory,.059,1)
        for offset in (-1.4,1.4):
            p.cyl((x+offset,.83,1.6),(x+offset,.83,8.08),.133,.106,ivory)
        for i in range(3):
            p.box((x+(i-1)*.78,.795,3.27),(.61,.17,1.85),ivory,bevel=.08)
            p.box((x+(i-1)*.78,.69,3.27),(.45,.084,1.65),ink,bevel=.041)
            p.box((x+(i-1)*.78,.63,3.61),(.48,.06,.069),gold)
    for j in range(29):
        a=pi*j/28
        p.sphere((8.3*cos(a),2.27,8+8.3*sin(a)),.164,"#fff0ca",glow=True,seg=9,rings=6)


def gate_booths(p):
    for side in (-1,1):
        # Curved ticket booth glazing and a scalloped striped awning.
        bx=side*7.8
        for i in range(16):
            a=tau*i/16
            p.box((bx+1.49*cos(a),-12+1.49*sin(a),1.8),(.075,.54,1.17),ink,rot=(0,0,a),bevel=.033)
            def awning(u,t):
                b=tau*(i+u)/16
                r=2.19-.81*t
                return bx+r*cos(b),-12+r*sin(b),2.42+.56*t-.088*sin(pi*u)
            panel(p,awning,ivory if i%2 else "#19797a",5,2)
            rib(p,lambda t:awning(t,0),gold,.037,5)
        for i in range(3):
            p.torus((bx,-12,.25+i*.38),1.51,.044,"#c35b3a",major=40)


def winter_arcade(p):
    for i in range(8):
        start=pi*i/8
        def arc(u):
            a=start+pi*u/8
            return (14.1*cos(a),14.1*sin(a),3.2+2.05*sin(pi*u))
        rib(p,arc,"#88c9dd",.227,22)
        rib(p,lambda u:(*arc(u)[:2],arc(u)[2]+.14),ivory,.12,20)
        for j in range(1,8):
            x,y,z=arc(j/8)
            p.cyl((x,y,z-.12),(x,y,z-.42-(j%2)*.4),.124,.01,"#86c9e4",seg=6)
    for i in range(9):
        a=pi*i/8
        x,y=14.1*cos(a),14.1*sin(a)
        p.cyl((x,y,-.45),(x,y,3.42),.38,.25,"#2b7097",seg=12)
        for z in (.23,2.96,3.37):
            p.torus((x,y,z),.344,.078,gold,major=18)
        p.sphere((x,y,3.65),.39,ivory,glow=True)


def observatory(p):
    for i in range(18):
        a=tau*i/18
        def vault(t):
            r=20.8-13.5*(1-cos(pi*t/2))
            return r*cos(a),r*sin(a),6+5.9*sin(t*pi/2)
        rib(p,vault,"#327693",.18,18)
        for v in (.37,.68):
            p.sphere(vault(v),.217,"#d9fcff",glow=True)
        p.cyl((20.8*cos(a),20.8*sin(a),.15),vault(0),.29,.19,"#17475d")
        for h in (.5,5.85):
            p.torus((20.8*cos(a),20.8*sin(a),h),.31,.081,gold,major=16)
        # Inlaid ring around the exhibit pool.
        for j in range(4):
            b=a+j*tau/72
            p.box((5.84*cos(b),5.84*sin(b)-.5,.156),(.78,.45,.12),
                  "#28849b" if j else gold,rot=(0,0,b),bevel=.053)
