"""Station platforms, pedestrian network and snow gallery for the garden model."""
from math import atan2, cos, sin, pi, hypot, ceil
from mathutils import Vector
from park_lib import Part, catmull_rom, add_empty
import json

# Local coordinates in the Blender XY plane. Rail runs counterclockwise.
def platforms(samples, stops):
    p=Part()
    exits={}
    n=len(samples)
    for sid,(x,y) in stops:
        i=min(range(n),key=lambda k:hypot(samples[k].x-x,samples[k].y-y))
        def frame(d):
            j=i
            sign=1 if d>=0 else -1
            left=abs(d)
            while True:
                k=(j+sign)%n
                v=samples[k]-samples[j]
                if left<=v.length: break
                left-=v.length
                j=k
            pt=samples[j]+v.normalized()*left
            pt.z=0
            t=(samples[(j+1)%n]-samples[(j-1)%n]).normalized()
            return pt,Vector((-t.y,t.x,0)),t
        # A full train fits on the curved platform. The marker locates the engine.
        end,_,_=frame(11.4)
        add_empty("STATION__"+sid,(*end.xy,.36),{"station_id":sid})
        for d in range(-14,14):
            a,l,_=frame(d)
            b,m,_=frame(d+1)
            for r,w,z,h,c in [(3.61,3.9,.19,.45,'#e6c9a4'),(1.9,.38,.432,.06,'#f6b547')]:
                u,v=a+l*r,b+m*r
                p.box((*(.5*(u+v)).xy,z),((v-u).length+.08,w,h),c,rot=(0,0,atan2(v.y-u.y,v.x-u.x)))
        a,l,t=frame(0)
        mid=a+l*4.38
        exits[sid]=tuple((a+l*5.12).xy)
        yaw=atan2(t.y,t.x)
        for s in (-1,1):
            b=mid+t*4.1-l*1.35
            p.cyl((*b.xy,.4),(*b.xy,3.96),.16,.13,'#1e625d',seg=10)
            p.box((*b.xy,.58),(.55,.55,.4),'#fff4d4',rot=(0,0,yaw))
        for z,w,h,c in [(3.94,3.95,.28,'#fff0cc'),(4.2,4.1,.34,'#c84c35'),(4.4,3.46,.16,'#f79961')]:
            p.box((*mid.xy,z),(10.2,w,h),c,rot=(0,0,yaw),bevel=.10)
        for s in (-1,1):
            b=mid+l*s*1.45
            p.box((*b.xy,3.36),(3.1,.2,.93),'#17554c',rot=(0,0,yaw),bevel=.07)
            p.box((*b.xy,3.36),(2.45,.24,.24),'#ffdf85',rot=(0,0,yaw))
    p.to_object("ENV__stations")
    return exits

def roads(exits):
    p=Part()
    lines=[]
    # All station branches terminate on a continuous promenade, path or forecourt.
    def trail(*points,width=4.4):
        curve=catmull_rom([(x,y,0) for x,y in points],samples=18,closed=False)
        xy=[tuple(v.xy) for v in curve]
        p.ribbon(xy,width,'#f3e5c9',offset=.118,crown=.038)
        lines.append((xy,width/2))
    trail(exits['gate'],(-50,-103),(-33,-106),(-12,-106))
    trail(exits['cinema_5d'],(68,-95),(56,-88),(52,-81),(53,-79))
    trail((-12,-106),(13,-106),(36,-105),(52,-100),(68,-95),(82,-99),(94,-99),(115,-98),(142,-99))
    trail(exits['family_zone'],(142,-99),(145,-83),(139,-73),(126,-72),(114,-68))
    trail((126,-72),(126,-79))
    trail((145,-83),(161,-62),(161,-34),(153,-7),(145,12),(145,31),(159,50),(160,70))
    trail((114,-68),(109,-74),(94,-77),(84,-74),(77,-70))
    trail((90,0),(91,-15),(90,-28),(85,-39),(79,-48),(83,-62),(84,-74))
    trail((85,-39),(100,-39),(120,-38),(140,-35),(161,-34))
    trail((51,0),(66,1),(76,2),(76,18),(76,40),(76,60),(69,69),(53,67),(31,69),(30,57),(29,38))
    trail((76,18),(68,20),(56,27))
    trail((66,1),(56,-4),(54,-8.8))
    trail((76,40),(84,44),(92,43))
    trail((145,31),(140,34),(131,35))
    trail((76,2),(90,0),(112,0),(137,0),(149,2))
    trail((112,0),(112,6))
    trail((140,-35),(138,-26))
    trail((90,-28),(96,-29))
    trail(exits['jungle_coaster'],(91,99),(80,93),(79,79),(76,70),(76,60))
    trail((80,93),(87,84),(89,72))
    trail((31,69),(29,89),(34,103),(55,106),(80,93))
    trail((-30,39),(-49.8,46.4),(-61.8,53.6),(-74,61),(-91,69),(-94,75),width=5)
    trail(exits['polar_world'],(-76,111),(-74,93),(-74,78),(-74,61),width=5)
    trail((-74,78),(-67,78),width=5)
    trail((-74,61),(-96,61),(-114,57),(-130,51),(-146,52),(-158,63),(-160,78),exits['dolphin_theater'])
    trail((-130,51),(-134,53.5))
    trail((-158,63),(-165,46),(-164,28),(-155,21),(-148,21),(-148,23))
    trail((-164,28),(-177,19),(-181,4),exits['river_rafting'])
    trail((-48,-6),(-49,-21),(-55,-30),(-64,-43),(-73,-60),(-99,-67),(-124,-59),(-149,-43),(-169,-37))
    trail((-99,-67),(-99,-61))
    trail(exits['river_rafting'],(-182,-17),(-178,-31),(-169,-37),(-155,-34),(-153,-28),(-155,-23))
    trail((-55,-30),(-66,-28),(-66,-24.9))
    trail((-73,-60),(-67,-81),(-50,-103))
    # Meet the existing pasture path between its two bends.
    trail(exits['petting_zoo'], (158, 21), (151, 19), (144, 19), width=4.8)
    # Plaza joints cover the square ends of connecting lanes.
    for pt in exits.values():
        p.disc((*pt,.191),2.64,.21,'#edcf9d',seg=24)
    p.to_object('ENV__roads',{'paths':json.dumps([[[round(x,2),round(y,2)] for x,y in pts] for pts,_ in lines])})
    return lines

def tunnel():
    # Straight bore, spring line 4.65, clear width 8.6, crown 8.95.
    p=Part()
    y=132
    for side in (-1,1):
        p.box((-37.5,y+side*5.18,2.12),(35,1.8,5.1),'#566275')
    for i in range(20):
        a=(i+.5)*pi/20
        p.box((-37.5,y+4.8*cos(a),4.65+4.8*sin(a)),(35,1,.83),'#56687b',rot=(a,0,0))
    for x in [-55,-48,-41,-34,-27,-20]:
        portal=x in (-55,-20)
        for s in (-1,1):
            p.box((x,y+4.9*s,2.2),(1.35,1.7,5),'#c8dfe5',bevel=.09)
            p.sphere((x,y+3.95*s,4.3),.28,'#ffce70',glow=True)
        for i in range(17):
            a=(i+.5)*pi/17
            p.box((x,y+4.93*cos(a),4.65+4.93*sin(a)),(1.46,1.78,.92),
                  '#f4f9f9' if i%2 else '#b1d2df',rot=(a,0,0),bevel=.045,seg=1)
        if portal:
            p.box((x,y,10.1),(1.64,4.7,1.22),'#195564',bevel=.12)
            for k in (-1,0,1):
                p.box((x,y+1.24*k,10.1),(1.7,.52,.52),'#ffdb86',rot=(pi/4,0,0))
    # Faceted snow ridge above the vault. No solid across either portal.
    # Rock shoulders and a continuous irregular cap, with the bore left empty.
    from garden_detail import outcrop
    mass=Part()
    for x,cy,z,r,h in [(-49,120,-1,10,18),(-36,120,-1,12,26),(-25,121,-1,9,17),
                       (-47,143,-1,8,14),(-35,142,-1,8,20),(-26,144,-1,10,12),
                       (-47,131,9,10,10),(-36,130,9,12,16),(-28,133,9,9,8)]:
        start=len(mass.bm.verts)
        outcrop(mass,x,cy,z,r,h,True)
        mass.bm.verts.ensure_lookup_table()
        for i in range(start,len(mass.bm.verts)):
            co=mass.bm.verts[i].co
            if z>0: co.z=max(co.z,9.4)
            elif cy<y: co.y=min(co.y,y-4.92)
            else: co.y=max(co.y,y+4.92)
    for v in mass.bm.verts:
        x,b,h=v.co
        if x<-54: v.co.x=-54-.06*(-54-x)
        if x>-21: v.co.x=-21+.06*(x+21)
        if h<9.6 and abs(b-y)<5.2:
            v.co.y=y+(1 if b>y else -1)*(4.9+.04*abs(b-y))
    mass.to_object('ENV__snow_ridge')
    for side in (-1,1):
        p.box((-37.5,y+side*3.06,.04),(35,2.08,.22),'#738293')
        for x in range(-54,-19,3):
            p.box((x,y+side*2.28,.19),(1.35,.21,.09),'#ffcc73',glow=True)
    p.to_object('ENV__snow_tunnel')

def polar_gate():
    p=Part()
    for y in (73.8,82.2):
        p.box((-65,y,3),(5,1.5,6.4),'#a6daec',bevel=.26)
    p.box((-65,78,6.5),(5.5,10.9,1.3),'#e1f8ff',bevel=.38)
    p.box((-65,78,3),(1,7,6),'#17546a')
    p.box((-68,78,5.45),(.5,8.3,1.25),'#217e9c',bevel=.14)
    for j in range(-3,4):
        p.sphere((-68.3,78+j,5.45),.16,'#fff5cf',glow=True)
    p.box((-67,78,.12),(4,8,.18),'#dbf4fa')
    p.to_object('ENV__polar_entry')
