"""两段水道共用一套岸线和地形开挖边界。Blender 坐标，单位米。"""
from math import sin, cos
import random
from mathutils import Vector
from mathutils.kdtree import KDTree
from park_lib import Part, catmull_rom

FEED = [(-52,59,.74),(-55,54,.68),(-56,50,.41),(-56,45,.33),
        (-58,40,.22),(-61,37,.19),(-62,35,-.22),(-65,32,-.31),(-71,29,-.38)]
OUT = [(-73,21,-.38),(-66,22,-.38),(-61,26,-.38),(-57,31,-.38),
       (-52,36.4,-.38),(-46,35.2,-.38),(-39,33.1,-.38),(-31,30.7,-.38),(-23,28.3,-.38)]
LINES=[catmull_rom(points,12,False) for points in (FEED,OUT)]
tree=KDTree(sum(map(len,LINES)))
for j,line in enumerate(LINES):
    for v in line:
        tree.insert((v.x,v.y,0),j)
tree.balance()

def distance(x,y):
    if not (-82<x<-15 and 9<y<70): return 100
    return tree.find((x,y,0))[2]

def open_plaza(p):
    # Cut both paving layers, the parapet and its handrail along the outlet.
    import bmesh
    bm=p.bm
    for y in (26.4,33.2):
        geom=[f for f in bm.faces if f.calc_center_median().x < -12]
        bmesh.ops.bisect_plane(bm,geom=geom+list({e for f in geom for e in f.edges}),
                              plane_co=(-28,y,0),plane_no=(.3,1,0),dist=.0001)
    def inside(v):
        return v.x<-15 and abs(v.y+.3*(v.x+28)-29.8)<3.399
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if inside(f.calc_center_median())],context='FACES')

def bridge(p,x,y,a,width,span=14):
    along=Vector((cos(a),sin(a),0))
    side=Vector((-sin(a),cos(a),0))
    def at(t,s):
        return Vector((x,y,.28+1.13*(1-(t/7)**2)))+along*(t*span/14)+side*s
    for i in range(28):
        t=i*.5-6.75
        p.box(at(t,0),(.493*span/14,width,.25),['#a2653b','#cc9059','#b97c47'][i%3],
              rot=(0,.046*t,a))
    for s in (-width/2,width/2):
        for i in range(8):
            t=i*2-7
            v=at(t,s)
            p.cyl(v,v+Vector((0,0,1.42)),.12,.11,'#654831',seg=8)
            p.sphere(v+Vector((0,0,1.45)),.15,'#e2ae64',seg=8,rings=5)
            if i:
                for h in (-.15,.63,1.27):
                    z=Vector((0,0,h))
                    p.cyl(at(t-2,s)+z,v+z,.11,.11,'#805232',seg=8)

def build():
    water,bank=Part(),Part()
    uv=water.bm.loops.layers.uv.new('Flow')
    stones=[]
    rng=random.Random(724)
    for j,line in enumerate(LINES):
        length=0
        for i,v in enumerate(line):
            t=line[min(i+1,len(line)-1)]-line[max(i-1,0)]
            n=Vector((-t.y,t.x,0)).normalized()
            width=(2.85 if j==0 else 3.15)+.24*sin(i*.16)
            if i:
                prev=length
                length+=(v-line[i-1]).length
            row=[water.bm.verts.new(v+n*width*(k/4-1)) for k in range(9)]
            if i:
                for k in range(8):
                    f=water.bm.faces.new((last[k],row[k],row[k+1],last[k+1]))
                    water.paint([f],'#48afbd',smooth=True)
                    for loop,u,d in zip(f.loops,[k,k,k+1,k+1],[prev,length,length,prev]):
                        loop[uv].uv=(u/8,1-d/8)
            last=row
            sides=[]
            for sign in (-1,1):
                # Submerge the ends of each bank where it opens into a wider pool.
                taper=min(1,i/9,(len(line)-1-i)/(14 if j else 8))
                def point(r,h):
                    return v+n*sign*r+Vector((0,0,h-1.5*(1-taper)))
                edge=[bank.bm.verts.new(point(r,h)) for r,h in
                      [(width-.55,-.46),(width+.12,.18),(width+.72,.66),(width+2.4,-v.z-.20)]]
                sides.append(edge)
                if i:
                    for k,c in enumerate(['#947955','#aa926f','#678449']):
                        q=[old[(sign+1)//2][k],edge[k],edge[k+1],old[(sign+1)//2][k+1]]
                        bank.paint([bank.bm.faces.new(q if sign>0 else q[::-1])],c,smooth=True)
                if 5<i<len(line)-6 and i%2==0:
                    ice=j==0 and v.y>49
                    color=rng.choice(['#b5d3d8','#e0f5fa'] if ice else ['#91785d','#746857','#b59e7b','#868173'])
                    stones.append((point(width+.3,.24),rng.uniform(.45,1.04),color,i))
            old=sides
    for pos,r,color,i in stones:
        # Leave the arched walkway and both landings clear of boulders.
        dx, dy = pos.x + 55.8, pos.y - 50
        if abs(dx*cos(2.6) + dy*sin(2.6)) < 8 and abs(dy*cos(2.6) - dx*sin(2.6)) < 2.6 + r:
            continue
        bank.ico(pos,r,color,scale=(1.25,1,.77),jitter=.19,seed=i)
    # Small rock gardens break up the slope and soften each confluence.
    for i,(x,y,z,r) in enumerate([(-61,46,3,2.6),(-63,42,2.2,2.3),(-65,39,1.6,2.3),
                                  (-62,30,.4,1),(-54,37.9,.38,1.1),
                                  (-57,34,.4,.8),(-46,40,.36,1.1),(-68,26,.4,.8),
                                  (-59,32,.45,.78),(-50,31,.42,.78),(-64,27,.38,.7)]):
        if i<3:
            bank.ico((x,y,z),r,'#776b58',scale=(1,1.25,1.45),jitter=.24,seed=i)
        else:
            for k,c in enumerate(['#587a39','#94ac45','#3d743e','#719438']):
                a=k*2.4
                bank.ico((x+r*cos(a)*.85,y+r*sin(a)*.85,z+.32),r,c,
                         scale=(1,1,.96),jitter=.18,seed=k+i)
    bridge(bank,-55.8,50,2.6,5.2)
    bridge(bank,-34,31.6,1.28,5.4,10.8)
    # Finish the exposed ends of the cut stone parapet.
    for side,end in [(1,-24.4),(-1,-29.7)]:
        for i in range(10):
            x=end-i*.79
            y=29.8-.3*(x+28)+side*3.46
            bank.ico((x,y,-.09),.73,['#aa9276','#96846d','#b59e7b'][i%3],
                     scale=(1.12,.84,.82),jitter=.16,seed=i)
    water.to_object('ENV__meltwater')
    bank.to_object('ENV__creek_banks')
