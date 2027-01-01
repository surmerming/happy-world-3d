"""花园和乘船视角共用的峡谷。坐标单位、弯道、桥和水线完全一致。"""
import json
import random
import meltwater
from math import cos, sin, pi, tau, atan2, exp
from mathutils import Vector
from mathutils.kdtree import KDTree
from park_lib import Part, catmull_rom, add_empty, to_three
from garden_detail import riverbank, raft_guest, outcrop
from splash_models import palm

LEVEL = -.38
ORIGIN = Vector((-102, -3, 0))
# Start beside the icefall, drop into the broad runout, then return by lift.
CTRL = [Vector(v) for v in [
    (-76,70,21),(-68,65,21),(-67,57,18),(-71,46,9),(-76,36,1.4),
    (-78,29,LEVEL),(-79,19,LEVEL),(-82,8,LEVEL),(-96,-5,LEVEL),
    (-102,-19,LEVEL),(-85,-28,LEVEL),(-81,-39,LEVEL),(-96,-48,LEVEL),
    (-113,-43,LEVEL),(-128,-31,LEVEL),(-128,-18,LEVEL),(-116,-3,LEVEL),
    (-103,14,LEVEL),(-105,26,1),(-101,39,7),(-93,54,15),(-85,66,20)
]]
LINE = catmull_rom(CTRL, 24, True)
TREE = KDTree(len(LINE))
for i,v in enumerate(LINE):
    TREE.insert((v.x,v.y,LEVEL),i)
TREE.balance()


def distance(x,y):
    return TREE.find(Vector((x,y,LEVEL)))[2]


def frame(i):
    n=len(LINE)
    v=LINE[i%n]
    t=(LINE[(i+1)%n]-LINE[(i-1)%n]).normalized()
    return v,t,Vector((-t.y,t.x,0)).normalized()


def pool(v):
    return 5.8*exp(-((v.y-25)/9)**2-((v.x+78)/9)**2)


def river_mesh():
    p=Part()
    uv=p.bm.loops.layers.uv.new("Flow")
    length=0
    for i in range(len(LINE)+1):
        v,t,n=frame(i)
        if i:
            length+=(v-LINE[i-1]).length
        width=pool(v)+6.36+.44*sin(i*tau/36)+.34*cos(i*tau/60)
        row=[]
        for j in range(17):
            x=j/8-1
            row.append(p.bm.verts.new(v+n*width*x))
        if i:
            for j in range(1,17):
                f=p.bm.faces.new([last[j-1],row[j-1],row[j],last[j]])
                p.paint([f],"#278e93",smooth=True)
                for loop,u,d in zip(f.loops,[j-1,j-1,j,j],[prior,length,length,prior]):
                    loop[uv].uv=(u/16,1-d/16)
        last,prior=row,length
    return p,length


def bridge(p,index):
    v,t,n=frame(index)
    angle=atan2(n.y,n.x)
    def at(x,y,h):
        return v+n*x+t*y+Vector((0,0,h))
    for j in range(-18,19):
        x=j*.55
        h=5.65+.013*x*x
        p.box(at(x,0,h),(.535,3.35,.24),['#8a4926','#bb7945','#ae643a'][j%3],
              rot=(0,-.026*x,angle),bevel=.034,seg=1)
        for side in (-1,1):
            if j%3==0:
                p.cyl(at(x,side*1.48,h-.22),at(x,side*1.48,h+1.55),.081,.084,'#724023',seg=7)
            if j>-18:
                for dz,r,c in [(-.17,.13,'#542f20'),(.64,.055,'#bb8b52'),(1.42,.092,'#794124')]:
                    p.cyl(at(x-.55,side*1.48,5.65+.013*(x-.55)**2+dz),at(x,side*1.48,h+dz),r,r,c,seg=7)
    for side in (-1,1):
        for sign in (-1,1):
            x=sign*8.7
            p.cyl(at(x,side*1.5,-1),at(x,side*1.5,8.7),.28,.24,'#693822',seg=10)
            for h in (6.2,7.9,8.2):
                p.cyl(at(x,side*1.5,h),at(x,side*1.5,h+.19),.31,.31,'#dba658',seg=10)
            p.sphere(at(x,side*1.5,8.88),.34,'#ffbd41',seg=10,rings=6)


def cascade(p,rock,i,side,h):
    v,t,n=frame(i)
    n*=side
    for j in (-1,0,1):
        q=v+n*10.7+t*j*3
        outcrop(rock,q.x,q.y,-1,3.85,h+1.6,False)
    for j in range(21):
        row=[]
        for k in range(18):
            f=k/17
            q=v+n*(9.5-4.45*f)+t*((j-10)*(.225+.042*f)+.056*sin(k+j))
            q.z+=h*(1-f*f)+.15*cos(j*7)-.18
            row.append(p.bm.verts.new(q))
        if j:
            for k in range(1,18):
                p.paint([p.bm.faces.new((last[k-1],last[k],row[k],row[k-1]))],'#b0e9ef',smooth=True)
        last=row


def banks():
    p,plants,falls=Part(),Part(),Part()
    rng=random.Random(9384)
    for side in (-1,1):
        last=None
        for i in range(len(LINE)+1):
            v,t,n=frame(i)
            n*=side
            row=[]
            for r,h in [(5.12,-.62),(6.05,.24),(7.35,1.2),(10,.12)]:
                q=v+n*(pool(v)+r+.32*sin(i*tau/36))
                q.z+=h
                if v.z<4 and meltwater.distance(q.x,q.y)<4.1: q.z=LEVEL-1
                row.append(p.bm.verts.new(q))
            if last:
                for k,c in enumerate(['#79684a','#756249','#4f763b']):
                    vs=[last[k],row[k],row[k+1],last[k+1]]
                    p.paint([p.bm.faces.new(vs if side>0 else vs[::-1])],c,smooth=True)
                # Close the raised flume beneath the water, leaving paths clear below.
                if max(v.z,LINE[i-1].z) > -.35 and meltwater.distance(q.x,q.y)>4.1:
                    a,b=last[-1],row[-1]
                    c=p.bm.verts.new(b.co-n*2-Vector((0,0,2.3)))
                    d=p.bm.verts.new(a.co-frame(i-1)[2]*side*2-Vector((0,0,2.3)))
                    for quad in ([a,b,c,d],[d,c,p.bm.verts.new(v-Vector((0,0,2.18))),
                                                p.bm.verts.new(LINE[i-1]-Vector((0,0,2.18)))]):
                        p.paint([p.bm.faces.new(quad if side>0 else quad[::-1])],'#526778')
            last=row
        for i in range(0,len(LINE),3):
            v,t,n=frame(i)
            n*=side
            q=v+n*(pool(v)+rng.uniform(7.6,8.9))
            if v.z>0:
                if meltwater.distance(q.x,q.y)<5.6: continue
                if i%6==0:
                    snow=v.z>11
                    size=2.55+.56*cos(i*1.44)
                    q.z-=.34
                    p.ico(q,size,'#a1bfce' if snow else '#786652',
                          scale=(1.2,1.3,.84),jitter=.28,seed=i)
                    if snow:
                        p.ico(q+Vector((0,0,size*.59)),size*.8,'#effbff',scale=(1,1,.49),jitter=.19,seed=i)
                continue
            d=distance(q.x,q.y)
            if d<6.35: continue
            r=min(rng.uniform(2.25,3.8),(d-3.95)*.74)
            h=rng.uniform(1.7,5.5)
            if i%12==0 and d>7 and not (-87<q.x<-67 and q.y<4):
                h+=rng.uniform(2,6)
            if meltwater.distance(q.x,q.y)<6.3: continue
            outcrop(p,q.x,q.y,-1.2,r,h,False)
            riverbank(plants,q.x,q.y,-.56,r,h,i+side*703)
            if i%9==0:
                # 蕨丛和林冠留在河道外，避免内弯处伸入船道。
                b=v+n*10.3
                if meltwater.distance(b.x,b.y)>6 and distance(b.x,b.y)>7 and not (-83<b.x and b.y<4):
                    palm(plants,b.x,b.y,h+6.5,-1.2*n.x)
                    for j in range(4):
                        a=j*2.4
                        plants.ico((b.x+2*cos(a),b.y+2*sin(a),h*.7+1.6),2.45,
                                   ['#246644','#407f38','#68a33b','#8cac37'][j],
                                   scale=(1.4,1,.88),jitter=.19,seed=i+j)
    # Rock buttresses flank the pedestrian underpass.
    for i in (65,79,446,463,477):
        v=LINE[i]
        outcrop(p,v.x,v.y,-1,5.3,v.z-1.4,v.z>12)
    for x,y,h,r in [(-85,43,16,7),(-82,50,19,6),(-87,34,10,5),
                    (-91,45,12,4),(-83,73,20,3.4),(-68,64,20,3.0),(-88,55,16,3.2),
                    (-60,71,29,6),(-57,79,33,7)]:
        outcrop(p,x,y,-1,r,h,h>13)
    # A sheet of meltwater fans out across the outer lip of the summit basin.
    for j in range(25):
        row=[]
        for k in range(20):
            f=k/19
            x=-59-14*f+(j-12)*(.15+.05*f)
            y=80-6*f+.12*sin(j)+.13*(j-12)
            row.append(falls.bm.verts.new((x,y,31-10.45*f*f+.12*cos(j))))
        if j:
            for k in range(1,len(row)):
                falls.paint([falls.bm.faces.new((last[k-1],last[k],row[k],row[k-1]))],'#c2effa',smooth=True)
        last=row
    for i in (181,277,372):
        bridge(p,i)
    for args in [(161,1,9),(264,1,12),(337,1,8)]:
        cascade(falls,p,*args)
    return p,plants,falls


def boat(guests):
    p=Part()
    p.disc((0,0,.03),2.45,.24,'#19303c',seg=32)
    p.torus((0,0,.18),2.59,.615,'#203843',major=48,minor=12)
    p.torus((0,0,.54),2.52,.69,'#ffae12',major=56,minor=16)
    p.torus((0,0,.42),3.18,.056,'#d67b11',major=56,minor=6)
    p.torus((0,0,.33),1.72,.319,'#1d4951',major=36,minor=10)
    p.torus((0,0,.95),1.82,.064,'#fcdf91',major=40,minor=7)
    for j in range(12):
        a=j*tau/12
        u=Vector((cos(a),sin(a),0))
        p.torus((2.52*u.x,2.52*u.y,.54),.69,.038,'#ba6613',normal=(-u.y,u.x,0),major=20,minor=6)
        p.cyl((1.82*u.x,1.82*u.y,.36),(1.82*u.x,1.82*u.y,.95),.055,.055,'#253b49',seg=6)
        p.box((2.52*u.x,2.52*u.y,1.23),(.33,.16,.058),'#3e4143',rot=(0,0,a),bevel=.027,seg=1)
    if guests:
        for j in range(4):
            raft_guest(p,pi*.25+j*pi/2,['#ffe5ad','#b44424','#214861','#f0b542'][j])
    return p


def build(garden=False):
    shift=Vector((0,0,0)) if garden else ORIGIN
    def obj(p,name,props=None):
        for v in p.bm.verts:
            v.co-=shift
        return p.to_object(name,props)
    path=json.dumps([to_three(v-shift) for v in CTRL])
    water,length=river_mesh()
    obj(water,'ENV__rapids' if garden else 'WATER__river',{'path':path,'length':length,'poiId':'river_rafting'})
    rock,plants,falls=banks()
    obj(rock,'POI__river_rafting' if garden else 'ENV__canyon')
    obj(plants,'ENV__river_plants')
    obj(falls,'ENV__river_cascades')
    for j in range(5):
        name='RAFT__' if garden else 'CAR__raft_'
        ob=boat(garden or j!=0).to_object(name+str(j),{'poiId':'river_rafting'})
        ob.location=LINE[(len(LINE)*j)//5]-shift
        if not garden and j==0:
            seat=add_empty('SEAT__raft',(0,0,0))
            seat.parent=ob
            seat.location=(0,.38,2.03)
    if not garden:
        # 水道外的峡谷地表。中心线下挖，水面和泥土保持分离。
        ground=Part()
        for j in range(-50,51):
            row=[]
            for i in range(-50,51):
                x=ORIGIN.x+i*1.65
                y=ORIGIN.y+j*1.65
                d=distance(x,y)-pool(Vector((x,y,0)))
                z=-2.8 if d<6.4 else min(1,(d-6.4)/5)*(.4+.22*sin(x*.47)+.19*cos(y*.42))
                row.append(ground.bm.verts.new((x,y,z)))
            if j>-50:
                for i in range(1,len(row)):
                    ground.paint([ground.bm.faces.new([prev[i-1],prev[i],row[i],row[i-1]])],"#557a3c",smooth=True)
            prev=row
        obj(ground,"ENV__raft_ground")
        add_empty('TRACK__raft' ,(0,0,0),{'path':path})
        add_empty('CAM__river_rafting__overview',(36,-75,71))
        add_empty('CAM__river_rafting__entry',CTRL[0]-shift+Vector((0,0,2)))
