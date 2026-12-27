"""Blender -b --factory-startup --python-exit-code 1 -P scripts/park/build_garden.py"""
import json, os, sys, random
from math import sin, cos, tau, pi, atan2, hypot, exp
from mathutils import Vector
from mathutils.kdtree import KDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from park_lib import Part, catmull_rom, reset_scene, add_empty, export_glb, lin
import garden_detail as detail
import park_site as site
import park_rides as rides
import park_ocean_zone as ocean
import park_buildings as buildings
import park_landmarks as landmarks
import park_play_area as play
from build_park_exterior import ANCHORS, OUT

rng = random.Random(739)
u, pick = rng.uniform, rng.choice
cream, brass, slate = '#ffe2ae', '#d79842', '#25404a'
stone = ['#766451','#91816a','#695949','#ab987a','#766e5c']
import garden_access as access
import rapids
river = rapids.LINE

def index(points):
    tree = KDTree(len(points))
    for i,p in enumerate(points):
        tree.insert((p[0],p[1],0),i)
    tree.balance()
    return lambda x,y: tree.find((x,y,0))[2]

stream = index(river)

def radius(a):
    base = ((abs(cos(a))/204)**2.55+(abs(sin(a))/155)**2.55)**(-1/2.55) * (
        1+.023*sin(7*a)+.014*cos(11*a)+.018*sin(4*a)+.011*cos(17*a))

    # Preserve a wooded verge outside the rail loop, even on the tight bends.
    return max(base,rail_margin[round(a*360/pi)%720])

def edge(x,y):
    return hypot(x,y-5)/radius(atan2(y-5,x))

def marsh(x,y):
    return hypot((x+162)*1.38,y+8)-26+2.1*sin(y*.27+x*.08)

def shore(x,y):
    return min(marsh(x,y), stream(x,y)-6.75)

def relief(x,y):
    # Level platforms at the avenue and stations, rising wooded ridges elsewhere.
    d = shore(x,y)
    n = site.lake_norm(x,y)
    if -62<x<-29 and -98<y<-30:
        slope_mask=site.smoothstep(0,10,max(-53-x,-y-86))
    else:
        slope_mask=1
    if n < 1.03:
        return -3*site.smoothstep(1.03,.94,n)
    if d<0:
        return -2.4*site.smoothstep(0,-3,d)
    slope = min(1,d/4, max(0, (y-116)/18)+max(0,(abs(x)-174)/16)+
                max(0,min(1,(-y-59)/15,(abs(x)-32)/12,(-x+18)/30)))
    return slope_mask * slope * (3.8+2.2*sin(x*.12)*cos(y*.17)+1.5*sin(.22*x+.18*y)+
                    12*exp(-((y-142)/14)**2)) * site.smoothstep(0,6,rail(x,y)-6.5)*site.smoothstep(0,5,walk(x,y)-4.2)

def terrain():
    p=Part()
    prev=None
    for k in range(1,137):
        row=[]
        for i in range(448):
            a=tau*i/448
            r=radius(a)*(k/136)**.76
            x,y=r*cos(a),5+r*sin(a)
            row.append(p.bm.verts.new((x,y,relief(x,y))))
        if prev:
            for i,b in enumerate(row):
                p.bm.faces.new((prev[i-1],row[i-1],b,prev[i]))
        else:
            p.bm.faces.new(row)
        prev=row
    for v in p.bm.verts:
        x,y,z=v.co
        d=shore(x,y)
        t=.47+.17*sin(x*.11+y*.07)+.14*cos(y*.23-x*.14)+.1*cos(.47*x)*sin(.39*y)+u(-.1,.1)
        rgb=lin('#917e58') if d<1.4 else tuple(a+(b-a)*t for a,b in zip(lin('#294728'),lin('#a6ac4d')))
        for loop in v.link_loops:
            loop[ p.col ]=(*rgb,1)
            loop.face.smooth=True
    for scale,z,color in [(1.002,-1,'#5a622b'),(1.001,-3,'#775237'),(.994,-8,'#533527')]:
        row=[p.bm.verts.new((v.co.x*scale,v.co.y*scale,z+u(-.28,.28))) for v in prev]
        for i,v in enumerate(row):
            p.paint([p.bm.faces.new((prev[i-1],row[i-1],v,prev[i]))],color)
        prev=row
    p.to_object('ENV__terrain')

def rock(p,x,y,z,r,h,snow=False):
    if h>6.8 and r>4:
        detail.outcrop(p,x,y,z,r,h,snow)
        return
    # Local material variation must not advance the park placement stream.
    seed=round(x*137+y*303)
    bedrock=lin(['#867b68','#8e816d','#776e61','#948572'][seed%4])
    # Sheared, tapered strata with broken ledges.
    n=9
    shape=[u(.73,1.18) for _ in range(n)]
    dx,dy=u(-.37,.37),u(-.31,.31)
    profile=[(-.17,1.22),(.22,.94),(.38,.76),(.56,.67),(.73,.52),(.88,.34),(1,.14)] if snow else [(-.23,1),(.48,.86),(.78,.71),(.94,.56),(1,.32)]
    for j,(f,w) in enumerate(profile):
        row=[]
        for i,k in enumerate(shape):
            a=tau*i/n+.047*sin(f*7)
            q=w*k*u(.89,1.12)
            row.append(p.bm.verts.new((x+r*(q*cos(a)+dx*f),y+r*(q*sin(a)+dy*f),z+h*(f+u(-.075,.075)))))
        if j:
            for i,v in enumerate(row):
                c=pick(['#eaf6ff','#fcffff','#c2deeb']) if snow and j>=3 else (pick(["#687781","#a8b9c0","#859399"]) if snow else pick(stone))
                face=p.bm.faces.new((prev[i-1],prev[i],v,row[i-1]))
                p.paint([face],c,smooth=j in (1,3))
                if not snow:
                    for loop in face.loops:
                        t=(loop.vert.co.z-z)/max(.1,h)
                        shade=(.55+.62*t)*(.95+.09*sin(seed+i))*(.84 if j==2 else 1)
                        if z<0 and loop.vert.co.z<.34: shade*=.61
                        loop[p.col]=(*(k*shade for k in bedrock),1)
        prev=row
    cap=p.bm.faces.new(row)
    p.paint([cap],'#ffffff' if snow else pick(stone))
    if not snow:
        for loop in cap.loops:
            loop[p.col]=(*((.26,.29,.083) if seed%4==0 else tuple(k*1.15 for k in bedrock)),1)
    if z<0 and r>1.7:
        detail.riverbank(p,x,y,z,r,h,seed)


def path(p,points,r,c):
    for a,b in zip(points,points[1:]):
        p.cyl(a,b,r,r,c,seg=7,caps=False)

def waterways():
    rapids.build(garden=True)
    p=Part()
    p.box((-162,-8,-.65),(45,60,.25),'#437e76')
    for i in range(105):
        a=u(0,tau)
        x,y=-162+18*cos(a),-8+26*sin(a)
        if rail(x,y)<4 or walk(x,y)<5.4: continue
        for j in range(5):
            xx,yy=x+u(-2,2),y+u(-2,2)
            p.cyl((xx,yy,-1),(xx+u(-.6,.6),yy,u(.6,3)),.22,.025,pick(['#69742c','#b1af49','#4e6332']),seg=4)
        if i%4==0:
            p.disc((-162+14*cos(a),-8+21*sin(a),-.47),1.15,.12,'#94ac49',seg=9)
    for i in range(11):
        x,y=u(-173,-156),u(-23,10)
        if walk(x,y)<4: continue
        p.sphere((x,y,.05),.7,'#fff3e0',scale=(1.6,.74,.73),seg=9,rings=6)
        path(p,[(x+.5,y,0),(x+.96,y,1.7),(x+1.43,y,1.84)],.21,cream)
        p.cyl((x+1.4,y,1.84),(x+2,y,1.7),.21,.02,brass)
    p.to_object('POI__wetlands')

def whale():
    p=Part()
    # Curved spine and varying cross sections, pale ventral strip.
    def loft(sections,axis,belly=False):
        rows=[]
        for i,(x,y,z,r,w) in enumerate(sections):
            center=Vector((x,y,z))
            t=Vector(sections[min(i+1,len(sections)-1)][:3])-Vector(sections[max(0,i-1)][:3])
            b=t.cross(Vector(axis)).normalized()
            a=b.cross(t).normalized()
            row=[]
            for j in range(32):
                theta=tau*j/32
                row.append(p.bm.verts.new(center+a*(cos(theta)*r)+b*(sin(theta)*w)))
            if rows:
                for j,v in enumerate(row):
                    col='#add7e1' if belly and 13<=j<=18 else ('#4a99c5' if 9<=j<=22 else '#1e6da6')
                    p.paint([p.bm.faces.new((rows[-1][j-1],rows[-1][j],v,row[j-1]))],col,smooth=True)
            rows.append(row)
        p.paint([p.bm.faces.new(rows[-1])],'#295780')
    loft([(-10,84,26,2,2),(-12,84,33,3,3),(-12,84,40,4.4,4.3),(-10,84,48,6.1,5.5),
          (-6,84,55,7,6),(-2,84,60,6.9,6.2),(2,84,64,6,5.8),(5,84,67,4.6,4.9),
          (7,84,68.6,3.1,3.6),(8,84,69.5,1.8,2.3),(8.6,84,70,.25,.3)],(-1,0,0),True)
    for s in (-1,1):
        loft([(-4,84+s*4,55,2.9,1.2),(-8,84+s*8,52,3,1.3),(-14,84+s*12,49,2,1),
              (-23,84+s*16,48,.3,.25)],(0,0,1))
        p.sphere((1.5,84+s*5.8,63),.5,'#0a1f30')
    loft([(-14,84,47,3,1.2),(-18,84,46,2,1),(-24,84,45,.12,.2)],(0,0,1))
    # Mouth crease follows the taper of the rostrum.
    for s in (-1,1):
        path(p,[(2.6,84+s*5.5,62.6),(5.4,84+s*4.85,64.7),(7.6,84+s*3.8,66.8),(8.8,84+s*2.2,68.45),(8.95,84,69.3)],.115,'#123950')
    p.to_object('ENV__whale',{'poiId':'polar_world'})

def polar():
    p=Part()
    for i in range(28):
        a=u(0,tau)
        x,y=-38+34*cos(a)*u(.3,1.2),92+20*sin(a)
        height=(u(8,22)+14*exp(-((x+49)/16)**2))*site.smoothstep(64,99,y)
        rock(p,x,y,0,u(8,15),height,True)
    for x,y,h in [(-49,100,44),(-36,97,35),(-60,88,29),(-11,84,32),(3,85,26),(-24,74,25),(-8,71,19),(9,72,16)]:
        rock(p,x,y,0,17 if x<-30 else 12,h,x<-30)
        for k in range(4):
            rock(p,x+u(-10,10),y-u(7,13),0,u(4,10),u(.22,.55)*h,x<-30)
    for i in range(22):
        x,y=u(-17,-6),u(78,89)
        p.ico((x,y,31),u(1,3),'#8cdeef',scale=(1,1,u(1,3)),subdiv=2,jitter=.27,seed=i)
    p.sphere((-30,65,.1),1,'#7ac6d2',scale=(40,13,.76),seg=48)
    for i in range(22):
        x,y=u(-65,-19),u(60,73)
        p.ico((x,y,.9),u(1,4),'#e8fafc',scale=(1,.8,.32),jitter=.23,seed=i)
    # Pull the western cliff back from the access lane and clear the railway bed.
    for v in p.bm.verts:
        if v.co.x<-62: v.co.x=-62+(v.co.x+62)*.24
        if v.co.y>118: v.co.y=118+(v.co.y-118)*.4
    p.to_object('POI__polar_world')
    whale()
    detail.gallery()

def avenue():
    p=Part()
    clay='#b86743'
    p.box((0,-79,.03),(33,129,.27),'#dcb290')
    p.box((0,-128,.09),(60,22,.24),'#c89274')
    for x in (-13,13):
        p.box((x,-68,.21),(.65,104,.1),cream)
    for x,h in [(-23,12),(-10,18),(10,18),(23,12)]:
        p.box((x,-129,h/2),(5.7,6,h),clay,bevel=.4)
        for z in [1,4,h-4,h]:
            p.box((x,-129,z),(6.3,6.5,.82),cream,bevel=.18)
        for side in (-1,1):
            p.cyl((x+side*2,-132,0),(x+side*2,-132,h),.4,.35,cream)
        p.box((x,-132,h-2),(2,.3,2.6),slate)
        p.cyl((x,-129,h),(x,-129,h+5),4.4,.75,'#307674',seg=8)
        p.sphere((x,-129,h+5.4),.8,brass)
        p.cyl((x,-129,h+5),(x,-129,h+9),.1,.09,brass)
        p.box((x+1.2,-129,h+8),(2.5,.15,1.25),'#ad3024')
    for x,r,z in [(0,7.4,6),(-16.5,4,4),(16.5,4,4)]:
        for i in range(24):
            a=pi*(i+.5)/24
            p.box((x+r*cos(a),-129,z+r*sin(a)),(2,5,r*pi/24+.12),cream if i%2 else '#d39460',rot=(0,-a,0))
        p.box((x,-129,z+r+1.6),(r*2+1,5,2.4),clay)
        p.box((x,-129,z+r+3),(r*2+2,5.4,.65),cream)
    p.box((0,-132,15),(12,.6,2.8),slate,bevel=.26)
    for i in (-3,-2,2,3):
        p.sphere((i*1.5,-132.5,15),.45,brass,scale=(1,.3,1))
    detail.entry_details(p)
    p.to_object('POI__gate')
    p=Part()
    for s in (-1,1):
        for j in range(6):
            y=-96+13*j
            x=s*u(21,23)
            h=u(9.4,14)
            col=pick(['#b96148','#daac68','#b7774f','#e4c299','#81a8a2'])
            roof=['#b95e40','#41828a','#98624b','#456579','#ce8355','#9c3f30'][(j+2*s)%6]
            p.box((x,y,h/2),(13,12.6,h),col,bevel=.2)
            for z in (1,5,h):
                p.box((x,y,z),(13.6,13,.55),cream)
            for k in (-4,0,4):
                for z in (2.8,h-2):
                    p.box((x-6.5*s,y+k,z),(.24,2.8,3),slate)
                    p.box((x-6.7*s,y+k,z-1.5),(.6,3,.25),cream)
                p.box((x+k,y-6.33,h-2),(2.4,.27,2.65),slate)
            for k in range(12):
                p.box((x-8*s,y-5.5+k,4.7),(3.5,1,.23),cream if k%2 else roof,rot=(0,-s*.28,0))
            style=(j+s)%4
            for k in (-4,0,4):
                p.box((x+k,y-6.52,h-2),(.16,.19,2.8),cream)
                p.box((x+k,y-6.52,h-1.42),(2.65,.2,.15),cream)
                p.box((x+k,y-6.73,h-3.43),(2.95,.88,.55),clay)
                for m in range(5):
                    p.ico((x+k-1+m*.5,y-6.86,h-3.08),.39,
                          ['#647632','#e76645','#f4b731','#748732','#bb4542'][(m+j)%5],subdiv=1)
                for z in (2.8,h-2):
                    p.box((x-6.7*s,y+k,z),(.18,.15,3),cream)
                    p.box((x-6.7*s,y+k,z+.66),(.18,2.88,.18),cream)
            if style==0:
                p.box((x,y,h+.36),(12.9,12.6,.5),'#987960')
                for k in (-1,1):
                    p.box((x+6.4*k,y,h+.81),(.55,13,1.55),cream)
                    p.box((x,y+6.3*k,h+.81),(13,.55,1.55),cream)
                p.box((x,y,h+.9),(5,7,.72),slate)
                for k in range(5):
                    p.box((x-2+k,y,h+1.3),(.15,7,.14),brass)
                continue
            # Close the gables behind the pitched roof.
            for k in range(9):
                p.box((x,y,h+.16+.3*k),(13-1.47*k,12.6,.32),col)
            if style==2:
                a=x-s*4.5
                p.cyl((a,y-4,h),(a,y-4,h+3.8),2.48,2.48,cream,seg=8)
                p.cyl((a,y-4,h+3.8),(a,y-4,h+7.5),3,.45,'#397474',seg=8)
                p.sphere((a,y-4,h+7.7),.49,brass)
            for k in (-1,1):
                p.box((x+3.48*k,y,h+1.45),(7.8,13.5,.46),roof,rot=(0,k*.36,0))
            for k in (-1,1):
                for m in range(1,9):
                    p.box((x+k*m*.84,y,h+3.02-m*.315),(.1,13.5,.11),roof)
            p.box((x,y,h+2.92),(.5,13.6,.52),cream)
            p.box((x+3,y+3,h+2),(1.7,1.45,3),col)
            p.box((x+3,y+3,h+3.4),(2,1.7,.4),cream)
    p.to_object('ENV__market')

def plaza():
    p=Part()
    for w,z,col in [(22,.14,'#c79877'),(19,.19,'#e5be9b')]:
        p.ribbon([( (38+w*.5)*cos(tau*i/128),12+(23+w*.5)*sin(tau*i/128)) for i in range(129)],w,col,offset=z,crown=.01)
    for i in range(112):
        a=tau*i/112
        x,y=38.4*cos(a),12+23.5*sin(a)
        yaw=atan2(23.5*cos(a),-38.4*sin(a))
        p.box((x,y,.27),(hypot(38.4*sin(a),23.5*cos(a))*tau/112,1.75,1.5),'#e7ceaa',rot=(0,0,yaw))
        if i%2==0:
            p.cyl((x,y,1),(x,y,2.4),.13,.13,slate)
    p.torus((0,12,2.35),38.4,.12,slate,scale=(1,23.5/38.4,1),major=112)
    for s in (-1,1):
        for i in range(-6,7):
            a=i*.084
            for k in range(4):
                p.box((s*(40+1.4*k)*cos(a),12+(25+k)*sin(a),.6+k*.55),(1.6,2.56,1+k*.57),'#b18361',rot=(0,0,s*1.35*a))
    p.disc((0,12,-1.4),2.1,1.6,'#73b6be')
    p.to_object('POI__center_lake')

def visitors(lines):
    p=Part()
    for i in range(360):
        if i<112:
            x,y=u(-11,11),u(-123,-27)
            z=.18
        elif i<228:
            a=u(0,tau)
            r=u(8,18)
            x,y=(38+r)*cos(a),12+(23+r)*sin(a)
            z=.21
        else:
            pts,w=pick(lines[2:])
            x,y=pick(pts)
            x+=u(-1.55,1.55)
            z=.13
        if shore(x,y)<1 or rail(x,y)<3: continue
        if abs(x)<4 and -105<y<-25: continue
        if abs(x)<30 and 40<y<62: continue
        if any(hypot(x-a,y-b)<r for a,b,r in [(52,-24,15),(78,-16,11),(138,-53,22),(99,-60,14)]): continue
        if 42<x<78 and -86<y<-42: continue
        h=u(.76,1.24)
        col=pick(['#19435a','#b63824','#f1bc38','#faf1d6','#34859d','#843456','#244975','#c15b35'])
        hair=pick(['#422821','#402923',col])
        yaw=i*2.4 if i>=110 else pi*(i%2)+.44*sin(i)
        def at(a,b,c):
            return x+h*(a*cos(yaw)-b*sin(yaw)),y+h*(a*sin(yaw)+b*cos(yaw)),z+c*h
        skin=['#ecb081','#d39862','#b0734e','#fbc999'][i%4]
        stride=.21*sin(i*1.91)
        for s in (-1,1):
            p.cyl(at(s*.17,s*stride,.12),at(s*.15,0,1),.094*h,.148*h,slate,seg=5)
            p.sphere(at(s*.17,s*stride-.04,.1),.128*h,cream if i%2 else detail.timber,
                     scale=(1,1.47,.74),rot=(0,0,yaw),seg=6,rings=4)
            p.cyl(at(s*.39,-s*stride,1),at(s*.31,0,1.62),.082*h,.14*h,col,seg=5)
            p.ico(at(s*.39,-s*stride,.96),.115*h,skin,subdiv=1)
        p.cyl(at(0,0,.87),at(0,0,1.74),.33*h,.38*h,col,seg=8)
        p.sphere(at(0,0,2.02),.33*h,skin,seg=8,rings=5)
        p.sphere(at(0,.03,2.2),.35*h,hair,scale=(1,1,.7),seg=8,rings=5)
        if i%4==0:
            p.sphere(at(0,0,2.28),.49*h,cream,scale=(1,1,.16),seg=9,rings=4)
            p.ico(at(0,0,2.36),.28*h,cream,scale=(1,1,.6),subdiv=1)
        if i%3==0:
            p.ico(at(0,.33,1.32),.31*h,brass if i%2 else '#446da1',
                  scale=(1,.56,1.15),rot=(0,0,yaw),subdiv=1)
        if i<110 and i%9==0:
            for k in range(3):
                top=(x+.95*k,y+.5,z+u(4.5,6))
                path(p,[(x+.4,y,z+1),top],.028,cream)
                p.sphere(top,.75,pick(['#dd6940','#e3ad31','#6eb5d3','#ae76bd']),scale=(1,1,1.25),seg=10,rings=7)
    p.to_object('ENV__guests')

def landscape(samples,lines):
    trees=[]
    p=Part()
    trail=index([v for pts,w in lines for v in pts])
    for i in range(5250):
        x,y=u(-208,208),u(-151,161)
        if edge(x,y)>.978 or shore(x,y)<.8 or rail(x,y)<7.5 or trail(x,y)<5.8: continue
        if site.lake_norm(x,y)<1.53 or (abs(x)<31 and y<64): continue
        if any(abs(x-a)<w+1 and abs(y-b)<h+1 for key,(a,b,w,h) in site.FACILITY_FOOTPRINTS.items()
               if key not in ('river_rafting','wetlands','polar_world','ocean_wonder','jungle_coaster')): continue
        if 34<x<75 and 70<y<103: continue
        if -68<x<15 and 65<y<115: continue
        if any(hypot(x-a,y-b)<r for a,b,r in [(-134,74,24),(-94,90,18),(56,42,17)]): continue
        if -53<x<-30 and -92<y<-31: continue
        if 91<x<128 and -40<y<-24: continue
        if -69<x<15 and 50<y<72: continue
        if any(hypot(x-a,y-b)<r for a,b,r in [(138,-53,23),(99,-60,17),(52,-24,17),(78,-16,11)]): continue
        z=relief(x,y)
        if i%7==0:
            r,h=u(1,4.2),u(1,4)
            if (30<x<82 and -104<y<-54) or (24<x<74 and 66<y<78): continue
            if rail(x,y)>r*1.55+3 and trail(x,y)>r*1.55+2.6:
                base=min(relief(x+cos(a)*r*.64,y+sin(a)*r*.64) for a in range(7))
                rock(p,x,y,base,r,h)
            continue
        kind=3 if i%3==0 else (1 if y>77 and x<0 else pick([0,0,2]))
        size=u(.52,1.27)*(1.14 if y>90 else 1)
        if y<-55 or x<-76 or rail(x,y)<9 or shore(x,y)<6:
            size*=.74
            if i%4==0: continue
        if x<-70 and -50<y<20 and i%2: continue
        if 87<x<151 and 40<y<90: size*=.53
        trees.append([kind,round(x,2),round(z,2),round(-y,2),round(size,2),round(u(0,tau),2)])
    for i in range(45):
        x,y=u(85,155),u(76,94)
        if rail(x,y)>16 and trail(x,y)>16:
            rock(p,x,y,0,u(5,11),u(6,18))
    p.to_object('ENV__crags')
    props=[]
    for s in (-1,1):
        for y in range(-100,-24,10):
            props.append([0,11*s,.16,-y,0,1.3])
            trees.append([0,10*s,.16,-y+3,.7,2])
    # Keep the rotated cinema forecourt, its path and the food stalls clear.
    trees=[t for t in trees if not (-59<t[1]<-16 and -153<t[3]<-112) and not (31<t[1]<83 and 56<t[3]<104) and not (24<t[1]<74 and -78<t[3]<-66)]
    for name,items in [('trees',trees),('props',props)]:
        add_empty('SCATTER__'+name,(0,0,0),{'items':json.dumps(items)})
    print('Trees',len(trees))

def main():
    global rail,rail_margin,walk
    reset_scene()
    site.TRAIN_CTRL[30:36]=[(-186,24),(-188,5),(-187,-19),(-173,-46),(-148,-66),(-104,-96)]
    site.TRAIN_CTRL[36:]=[(-65,-108),(-43,-111),(-21,-113)]
    site.TRAIN_CTRL[22:26]=[(-48,125),(-72,120),(-96,115),(-122,110)]
    site.TRAIN_CTRL[1:6]=[(36,-110),(72,-112),(104,-111),(134,-110),(158,-96)]
    site.TRAIN_CTRL[11:26]=[(180,74),(177,96),(163,111),(139,116),(118,114),(94,111),(78,113),(60,118),(34,124),(6,132),(-19,132),(-56,132),(-80,126),(-99,117),(-122,110)]
    site.STATIONS[2:5]=[('family_zone',(144,-107)),('jungle_coaster',(100,111)),('polar_world',(-81,126))]
    site.STATIONS[0]=('gate',(-56,-110))
    site.STATIONS[-1]=('river_rafting',(-188,-8))
    site.STATIONS.insert(3, ('petting_zoo', (170, 21)))
    _,samples=site.build_track(garden=True)
    rail=index(samples)
    # Leave clearance for the cab and the camera near the corner shops.
    assert all(abs(v.x)>34 or v.y < -107 or v.y>100 for v in samples)
    assert all(rail(x,y)>6 for x,y in [(-28,-102),(28,-102),(-134,96)])
    rail_margin=[max(hypot(v.x,v.y-5)+10-1150*(1-cos(atan2(v.y-5,v.x)-i*pi/360)) for v in samples) for i in range(720)]
    exits=access.platforms(samples,site.STATIONS)
    lines=access.roads(exits)
    walk=index([pt for pts,w in lines for pt in pts])
    access.tunnel()
    access.polar_gate()
    terrain()
    site.build_lake()
    bridges(lines)
    waterways()
    polar()
    falls()
    garden_details()
    plaza()
    avenue()
    visitors(lines)
    landscape(samples,lines)
    buildings.build_petting_zoo(garden=True)
    detail.picture_house()
    detail.bamboo_garden()
    ocean.build_forest(natural=True)
    ANCHORS.update(cinema_5d=(59,-65,19),forest=(53,83,19))
    import dining
    dining.exterior()
    rides.build_drop_tower()
    detail.carousel()
    detail.play_fort()
    play.build_fossil_dig(open_pit=True)
    detail.palms()
    detail.driving_school()
    detail.lagoon()
    detail.walkway_furniture()
    play.build_polar_teacups(moving=True)
    for fn in (play.build_family_service,
               lambda: ocean.build_aquarium(cy=37)):
        fn()
    theater('dolphin',-134,74,21,'#236096')
    theater('beluga',-94,90,15,'#d9edf6')
    theater('sea_lion',56,42,14,'#b1c7c5')
    spray()
    coaster()
    ANCHORS.update(aquarium=(-148,37,17),kids_driving_school=(138,-53,10),splash_pad=(99,-60,10),polar_world=(-34,91,56),ocean_wonder=(0,51,18),gate=(0,-149,0),drop_tower=(158,81,32),jungle_coaster=(110,57,16),dolphin_theater=(-134,84,26),
                   center_lake=(9,12,2),river_rafting=(-102,-3,8),wetlands=(-166,-3,7))
    for fid,pos in ANCHORS.items():
        add_empty('anchor_'+fid,pos,{'facility_id':fid})
    print("Baking contact shadows",flush=True)
    detail.bake_contacts()
    print("Writing garden",flush=True)
    export_glb(OUT.replace('park_exterior','garden'),draco=True)

def coaster():
    p=Part()
    pts=catmull_rom([(89,52,13),(96,70,44),(104,78,52),(119,83,43),(133,85,23),
        (152,73,13),(147,51,8),(120,42,7),(113,45,17),(125,51,37),(140,53,23),
        (138,47,9),(119,39,4),(101,38,8)],12)
    for i,a in enumerate(pts):
        b=pts[(i+1)%len(pts)]
        n=Vector((a.y-b.y,b.x-a.x,0)).normalized()
        for s,c in [(1,'#a82937'),(-1,'#e17432')]:
            p.cyl(a+n*s,b+n*s,.48,.48,c,seg=7)
        if i%2==0: p.cyl(a-n,a+n,.21,.21,slate,seg=5)
        if i%7==0:
            p.cyl((a.x,a.y,0),a,.67,.45,'#1f5960',seg=7)
            if a.z>20:
                p.cyl((a.x+5,a.y,0),a,.33,.28,slate,seg=6)
    line=[[round(v.x,3),round(v.z,3),round(-v.y,3)] for v in pts]
    p.to_object('POI__jungle_coaster',{'route':json.dumps(line)})
    p=Part()
    p.box((0,0,.95),(2.55,2.75,1.05),'#ad3024',bevel=.23)
    p.box((0,0,.83),(2.6,2.77,.21),brass)
    p.box((0,.95,1.74),(2.25,.44,1.42),slate,bevel=.18)
    for side in (-1,1):
        p.box((side*1.12,0,1.37),(.26,2.5,.57),'#c94020',bevel=.11)
        p.cyl((side*.55,0,1.3),(side*.55,0,2.1),.34,.41,cream if side<0 else '#487384',seg=8)
        p.sphere((side*.55,0,2.35),.36,'#e2af7d',seg=10,rings=7)
        p.sphere((side*.55,.08,2.54),.37,'#442d21',scale=(1,1,.7),seg=10,rings=6)
        p.cyl((side*1.03,-.38,1.52),(side*1.03,-.38,2.06),.09,.09,brass,seg=6)
    p.cyl((-1.1,-.38,2.05),(1.1,-.38,2.05),.09,.09,brass,seg=6)
    p.to_object('RIDE__car',{'poiId':'jungle_coaster'})


def theater(name,x,y,r,color):
    p=Part()
    p.disc((x,y,0),r+1,.65,'#dec59e',seg=64)
    p.disc((x,y,.65),r*.59,.24,'#479eb6',seg=48)
    p.torus((x,y,.92),r*.59,.32,cream,major=48)
    # Raked amphitheatre, open at the plaza.
    for i in range(32):
        a=(i+.5)*pi/26-3*pi/26
        for k in range(5):
            dist=r*(.65+k*.08)
            z=1.55+k*.94
            p.box((x+dist*cos(a),y+dist*sin(a),z/2),(r*.09,dist*.122,z),
                  '#804938' if i%7 else cream,rot=(0,0,a))
            if i%7:
                p.box((x+dist*cos(a),y+dist*sin(a),z),(r*.08,dist*.11,.22),
                      '#bb8560',rot=(0,0,a))
        if i%4==0:
            p.cyl((x+r*cos(a),y+r*sin(a),0),(x+r*cos(a),y+r*sin(a),10),.38,.25,cream)
    for j in range(33):
        a=(j-3)*pi/26
        row=[]
        for k in range(9):
            t=k/8
            dist=r*(1.08-.48*t)
            z=9+4*sin(t*2.3)+4*sin(a)+.65*sin(j*pi/4)
            row.append(p.bm.verts.new((x+dist*cos(a),y+dist*sin(a),z)))
        if j:
            for k in range(8):
                p.paint([p.bm.faces.new((prev[k],row[k],row[k+1],prev[k+1]))],color,smooth=True)
            for k in (0,8):
                path(p,[prev[k].co,row[k].co],.26,cream)
        if j%4==0:
            path(p,[v.co for v in row],.22,cream)
        prev=row
    if name=='dolphin':
        for s in (-1,1):
            marine_animal(p,'indo-pacific-bottlenose-dolphin',(x+4*s,y-1,4),10,.65,pi if s<0 else 0)
    elif name=='beluga':
        marine_animal(p,"beluga-whale",(x,y,4),14,.74,.2)
    else:
        for s in (-1,1): ocean._sea_lion(p,x+s*3,y,1,s*.3,1)
    p.to_object('POI__'+name+'_theater')

def bridges(lines):
    p=Part()
    for pts,w in lines:
        for a,b in zip(pts,pts[1:]):
            x,y=(a[0]+b[0])/2,(a[1]+b[1])/2
            if shore(x,y)>2: continue
            t=atan2(b[1]-a[1],b[0]-a[0])
            length=hypot(b[1]-a[1],b[0]-a[0])
            if length<.01: continue
            count=max(1,round(length/.58))
            for j in range(count):
                f=(j+.5)/count
                p.box((a[0]*(1-f)+b[0]*f,a[1]*(1-f)+b[1]*f,.26),(length/count-.02,w*2.32,.26),pick(['#a67042','#9e623e','#be8650']),rot=(0,0,t))
            for side in (-w,w):
                dx,dy=-sin(t)*side,cos(t)*side
                path(p,[(a[0]+dx,a[1]+dy,1.62),(b[0]+dx,b[1]+dy,1.62)],.13,'#623d29')
                p.cyl((a[0]+dx,a[1]+dy,-2),(a[0]+dx,a[1]+dy,1.82),.17,.17,'#7d563b',seg=6)
    p.to_object('ENV__bridges')


def falls():
    p=Part()
    for x,y,z,ey,ez in [(-10,82,33,65,17),(-9,65,18,60,3),(-26,78,21,61,1),(-57,85,18,66,1)]:
        for j in range(7):
            rock(p,x+pick([-1,1])*u(3.3,6.8),ey+u(2,5),0,u(2.2,5),u(.47,.98)*z)
        for j in range(35):
            xx=x+u(-4.8,4.8)
            p.ico((xx,ey+u(-1.7,2.4),ez),u(.4,2),'#e4fbff',jitter=.31,seed=j)
    p.to_object('ENV__ledge')
    p=Part()
    for x,y,z,ey,ez in [(-10,82,33,65,17),(-9,65,18,60,3),(-26,78,21,61,1),(-57,85,18,66,1)]:
        for j in range(25):
            dx=j/3-4
            dy=u(-.48,.48)
            row=[]
            for k in range(15):
                t=k/14
                row.append(p.bm.verts.new((x+dx*(.8+.34*t)+.13*sin(t*7),ey+dy+(y-ey)*(1-t)**5,ez+(z-ez)*(1-t*t)+u(-.22,.22))))
            if j:
                for k in range(14):
                    p.paint([p.bm.faces.new((prev[k],row[k],row[k+1],prev[k+1]))],pick(['#a8dfea','#68b8d0','#94d8e7','#c9eef0']),smooth=True)
            prev=row
    p.to_object('ENV__falls')

def garden_details():
    p=Part()
    # Terrace kiosks, parasols and garden beds along the front of the park.
    for x,y in [(-38,-43),(-46,-67),(-44,-84),(35,-94),(79,-90),(-139,15)]:
        p.box((x,y,2.1),(8,6,4.2),'#c18e5a')
        p.box((x,y-3,2.6),(6.4,.2,2.4),slate)
        p.box((x,y-3.5,1.45),(7.8,1,.38),cream)
        for s in [-1,1]:
            p.box((x,y+s*1.85,5.2),(9.6,4.45,.53),'#924b32',rot=(-s*.43,0,0))
        for j in range(8):
            p.box((x+j-3.5,y-3.65,3.8),(1,1.7,.24),cream if j%2 else '#b14428',rot=(.34,0,0))
    for x,y in [(-30,-33),(-39,-31),(-33,-57),(34,-30),(28,-24),(44,-9),(70,-37),(77,-40),(36,-94)]:
        p.disc((x,y,0),1.7,1.2,'#714a30')
        p.cyl((x,y,0),(x,y,4.4),.13,.13,slate)
        for i in range(12):
            a=tau*i/12
            v=[p.bm.verts.new(pt) for pt in [(x,y,4.9),(x+3.5*cos(a),y+3.5*sin(a),3.4),(x+3.5*cos(a+pi/6),y+3.5*sin(a+pi/6),3.4)]]
            p.paint([p.bm.faces.new(v)],cream if i%2 else '#c9462e')
    for s in [-1,1]:
        for x,y in [(26,-136),(33,-128),(37,-120),(31,-79),(32,-49)]:
            x*=s
            p.disc((x,y,.1),3.4,.6,cream)
            for i in range(13):
                a=i*tau/13
                p.ico((x+2.25*cos(a),y+2.25*sin(a),.87),.86,pick(['#b03526','#ee8f33','#6e772d']),subdiv=1)
            p.cyl((x,y,.7),(x,y,5.3),1.9,.25,'#365830',seg=10)
    for i in range(13):
        x,y=u(87,133),u(5,15)
        if walk(x,y)<4:continue
        if i%3==0: buildings._alpaca(p,x,y,u(0,tau))
        else: buildings._sheep(p,x,y,u(0,tau),scale=1.46)
    p.to_object('ENV__promenade')


def marine_animal(p, species, origin, size, pitch, yaw):
    """Import the project's vertex-painted models, preserving the theatre pick mesh."""
    from mathutils import Euler
    import bpy
    file = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
                        'src', 'models', species+'.glb')
    bpy.ops.import_scene.gltf(filepath=file)
    objects = list(bpy.context.selected_objects)
    rot = Euler((0, pitch, yaw)).to_matrix()
    for obj in objects:
        if obj.type != 'MESH':
            continue
        mesh=obj.data
        colors=mesh.color_attributes.active_color
        verts=[p.bm.verts.new(Vector(origin) + rot @ (obj.matrix_world @ v.co * size)) for v in mesh.vertices]
        for face in mesh.polygons:
            f=p.bm.faces.new([verts[n] for n in face.vertices])
            f.smooth=True
            for l,idx in zip(f.loops,face.loop_indices):
                c=colors.data[mesh.loops[idx].vertex_index if colors.domain=='POINT' else idx].color
                l[p.col]=c
    for obj in objects:
        bpy.data.objects.remove(obj,do_unlink=True)

def spray():
    p=Part()
    for x,y,z,r in [(-11,83,31,6),(-10,65,17,4),(-57,66,1,4),(-134,74,1,3),(-94,90,1,2)]:
        for j in range(48):
            a=u(0,tau)
            h=u(1,r*1.45)
            d=r*u(.6,1.3)
            p.ico((x+cos(a)*d,y+sin(a)*d,z+h),u(.11,.43),'#e9ffff',scale=(1,1,1.8),subdiv=1)
        for i in range(14):
            a=tau*i/14
            pts=[]
            for k in range(7):
                t=k/6
                q=r*(.45+t)
                pts.append((x+q*cos(a),y+q*sin(a),z+4*r*t*(1-t)))
            path(p,pts,.105,'#a7e4f4')
    p.to_object('ENV__spray')

main()
