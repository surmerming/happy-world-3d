"""Foreground architecture and baked contact lighting for the garden edition."""
from math import sin, cos, tau, pi, sqrt, atan2, hypot
import random
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from park_lib import Part, lin
from park_rides import _horse

ivory, gold, timber, teal = '#fff0c8', '#e2a546', '#784327', '#226863'


def beam(p, a, b, r, color):
    p.cyl(a, b, r, r, color, seg=7)


def line(p, pts, radius, color):
    for a,b in zip(pts,pts[1:]):
        beam(p,a,b,radius,color)


def gallery():
    """A curved glass shell with arched ribs and a fan-shaped entrance."""
    p, glass = Part(), Part()

    def arch(t,a):
        # Ends sweep inland, with a high point above the west entrance.
        x=27*t
        radius=9.8-2.6*t*t
        return (x, 51+4*t*t-radius*cos(a), 4.2+(10.6-2.4*t*t-1.2*sin(4*t))*sin(a))

    for i in range(49):
        t=i/24-1
        pts=[arch(t,j*pi/24) for j in range(25)]
        row=[glass.bm.verts.new(v) for v in pts]
        if i:
            faces=[glass.bm.faces.new((prev[j],row[j],row[j+1],prev[j+1])) for j in range(24)]
            glass.paint(faces,'#478596',smooth=True)
        if i%4==0:
            line(p,pts,.19 if i%8==0 else .11,'#d3e9e6')
        if i in (0,48):
            glass.paint([glass.bm.faces.new(row if i==48 else row[::-1])],'#387b86')
            for j in range(2,12,2):
                beam(p,pts[j],pts[24-j],.13,ivory)
        prev=row
    for j in range(0,25,3):
        line(p,[arch(i/24-1,j*pi/24) for i in range(49)],.11 if j%24 else .32,'#c2d7d4')
    for i in range(24):
        a,b=arch(i/12-1,0),arch((i+1)/12-1,0)
        yaw=atan2(b[1]-a[1],b[0]-a[0])
        x,y=(a[0]+b[0])/2,(a[1]+b[1])/2
        glass.box((x,y,2.35),(2.3,.36,3.9),'#1c4a59',rot=(0,0,yaw))
        p.box((x,y,.45),(2.5,1.1,.9),'#ceb58f',rot=(0,0,yaw))
        beam(p,(*a[:2],0),a,.14,ivory)
    p.box((0,55,2),(54,12,4),'#44656c')
    for i in range(3):
        p.box((0,40,.12+i*.21),(19-i,6-i,.23),'#e5d0ab')
    for x in (-6,-3,0,3,6):
        beam(p,(x,39,0),(x,39,5),.15,gold)
    for i in range(25):
        a=i*pi/24
        x=8*cos(a)
        z=4.7+3.2*sin(a)
        beam(p,(x,37,z),(x,43,z),.2,'#e8dbc1')
        if i:
            beam(p,old,(x,37,z),.43,ivory)
        old=(x,37,z)
    p.to_object('POI__ocean_wonder')
    glass.to_object('ENV__glazing',{'poiId':'ocean_wonder'})


def carousel():
    p=Part()
    for z,r,c in [(0,14.7,'#a36a42'),(.37,14.1,ivory),(.74,13.6,'#bb7337')]:
        p.disc((52,-24,z),r,.37,c,seg=64)
    # Northern approach from the lakeside path. Leave a gate in both rails.
    for k in range(6):
        p.box((54,-8.85-k*.52,.09+.082*k),(4.1,.56,.18+.164*k),ivory if k%2 else '#d1a574')
    for j in range(40):
        a=tau*j/40
        if sin(a)<-.85 or j in (8,9,10): continue
        x,y=52+14*cos(a),-24+14*sin(a)
        beam(p,(x,y,.75),(x,y,2.6),.12,'#6b4432')
        p.sphere((x,y,2.62),.23,gold,seg=8,rings=5)
        b=a+tau/40
        if sin(b)>-.85 and j!=7:
            beam(p,(x,y,2.45),(52+14*cos(b),-24+14*sin(b),2.45),.12,timber)
    p.to_object('POI__carousel')
    p=Part()
    p.disc((0,0,1.1),12.9,.38,'#e8b771',seg=64)
    p.disc((0,0,1.48),3.9,7.9,'#983c28',seg=24)
    for i in range(12):
        a=i*tau/12
        x,y=3.9*cos(a),3.9*sin(a)
        p.box((x,y,5.6),(.27,1.66,5.9),gold,rot=(0,0,a))
        p.box((x*1.04,y*1.04,5.6),(.2,1.3,5.44),'#386968',rot=(0,0,a))
    for z,r,c in [(2,4,gold),(8,4,gold),(9,13.8,gold),(10.35,13.9,ivory),(15.35,2.5,gold)]:
        p.torus((0,0,z),r,.29,c,major=64)
    p.cyl((0,0,9),(0,0,10.4),13.83,13.83,'#ac4128',seg=64)
    for i in range(81):
        a=i*tau/80
        row=[p.bm.verts.new((r*cos(a),r*sin(a),z)) for r,z in
             [(14.1,10.4),(12.7,11.3),(8,12.65),(4,14.3),(2.4,15.6),(.32,17)]]
        if i:
            p.paint([p.bm.faces.new((prev[j],row[j],row[j+1],prev[j+1])) for j in range(5)],
                    '#d34b23' if (i-1)//4%2 else ivory,smooth=True)
        prev=row
        if i==80: break
        if i%4==0:
            line(p,[v.co for v in row],.11,gold)
        p.sphere((13.9*cos(a),13.9*sin(a),9.68),.23,ivory,seg=7,rings=4,glow=True)
    for i in range(10):
        a=i*tau/10
        x,y=10.2*cos(a),10.2*sin(a)
        beam(p,(x,y,1.45),(x,y,9.3),.14,gold)
        horse=Part()
        _horse(horse,x,y,4,a+pi/2,[ivory,'#c98348','#e8c08d','#f7edda','#98563d'][i%5])
        horse.sphere((x,y,4.69),1,teal if i%2 else '#ad3224',scale=(.8,.71,.21),rot=(0,0,a+pi/2),seg=10,rings=6)
        for side in (-1,1):
            horse.sphere((x-1.83*sin(a)+side*.3*cos(a),y+1.83*cos(a)+side*.3*sin(a),5.3),.085,'#30281d',seg=7,rings=4)
        horse.to_object('PONY__'+str(i),{'poiId':'carousel'})
    p.sphere((0,0,17.3),.82,gold)
    beam(p,(0,0,17),(0,0,20.7),.11,gold)
    p.box((1.5,0,19.65),(3,.12,1.8),'#c1321e')
    p.to_object('RIDE__roundabout',{'poiId':'carousel'})


def play_fort():
    p=Part()
    p.box((108,-22,.12),(31,20,.25),'#c39a61',bevel=.12)
    for x,y,h in [(99,-18,6),(115,-18,5),(123,-27,4)]:
        for dx in (-2.5,2.5):
            for dy in (-2.5,2.5):
                beam(p,(x+dx,y+dy,0),(x+dx,y+dy,h+4),.31,timber)
        p.box((x,y,h),(6,6,.49),'#b5743a')
        for k in range(-3,4):
            p.box((x+.69*k,y-2.5,h+1.12),(.56,.21,2),'#d3a064')
        p.box((x,y-2.5,h+2.15),(5.55,.47,.3),timber)
        p.cyl((x,y,h+3.8),(x,y,h+7),5.26,.34,teal if x==115 else '#a24726',seg=4,smooth=False)
        beam(p,(x,y,h+6.7),(x,y,h+9.2),.11,timber)
        p.box((x+1.2,y,h+8.42),(2.4,.11,1.36),gold)
    for i in range(19):
        t=i/18
        x=101.6+t*10.8
        z=6-t-1.35*sin(pi*t)
        p.box((x,-18,z),(.55,3,.25),'#ac7039',rot=(0,.09+.39*cos(pi*t),0))
        for s in (-1,1):
            y=-18+s*1.36
            beam(p,(x,y,z),(x,y,z+2),.076,timber)
            if i: beam(p,(x-.6,y,last+2),(x,y,z+2),.11,timber)
        last=z
    for x,h in [(99,6),(115,5)]:
        for j in range(16):
            t=j/15
            y=-20.5-t*10
            z=h-(h-.65)*(.5-.5*cos(t*pi))
            p.box((x,y,z),(2.3,1.06,.21),'#dc8a2b',rot=(atan2((h-.65)*pi*sin(t*pi),20),0,0))
            for s in (-1,1):
                if j: beam(p,(x+s*1.18,y+.666,last+.2),(x+s*1.18,y,z+.2),.24,teal)
            last=z
    for i in range(12):
        p.box((115+i*.68,-18,4.85-i*.395),(.73,2.3,.35),timber)
    p.to_object('POI__cheer_playland')


def palms():
    # Feathered fronds with an arched midrib and alternating leaflets.
    p=Part()
    rng=random.Random(223)
    for x,y,h in [(-136,-16,12),(-135,-21,9),(-108,-9,10),(-84,29,14),(-141,3,11),
                  (-79,-51,12),(-85,-55,8),(-52,-38,11),(-70,-28,10),(-116,20,13),
                  (86,-57,9),(89,-52,12),(114,-76,10),(82,-30,10),(125,-34,12),(68,-35,11)]:
        bend=rng.uniform(-2,2)
        for j in range(9):
            p.cyl((x+bend*(j/9)**2,y,j*h/9),(x+bend*((j+1)/9)**2,y,(j+1)*h/9),
                  .49-j*.027,.43-j*.027,'#845034',seg=7)
        for j in range(10):
            a=j*2.4
            r=rng.uniform(3.6,6.3)
            lift=rng.uniform(-2.8,1.2)
            def tip(t):
                return Vector((x+bend+r*t*cos(a),y+r*t*sin(a),h+1.9*sin(t*pi)+lift*t))
            normal=Vector((-sin(a),cos(a),0))
            c=rng.choice(['#406329','#65782e','#628236','#84983a'])
            for k in range(9):
                t=k/9
                a0,a1=tip(t),tip(t+1/9)
                beam(p,a0,a1,.068,c)
                for s in (-1,1):
                    w=s*(.24+.94*sin(t*pi))
                    edge=tip(t+.18)+normal*w-Vector((0,0,abs(w)*.56))
                    pts=[a0,edge,a1] if s<0 else [a1,edge,a0]
                    p.paint([p.bm.faces.new([p.bm.verts.new(v) for v in pts])],c)
    p.to_object('ENV__palms')


def bake_contacts():
    """Bake short-range hemispherical visibility into static vertex colours."""
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH' and
             not o.name.startswith(('RIDE__','RAFT__','PONY__','LAKE__','ENV__falls','ENV__rapids','ENV__guests','ENV__spray'))]
    coords, faces=[],[]
    for ob in objects:
        offset=len(coords)
        coords.extend([ob.matrix_world@v.co for v in ob.data.vertices])
        faces.extend([tuple(offset+i for i in f.vertices) for f in ob.data.polygons])
    tree=BVHTree.FromPolygons(coords,faces)
    dirs=[Vector((cos(i*2.4),sin(i*2.4),z)).normalized() for i,z in enumerate((.18,.44,.8,1.3,.23,.6,.31,1.9,.32,.7))]
    for ob in objects:
        if ob.name not in ('ENV__terrain','ENV__crags','ENV__market','ENV__ledge','ENV__roads',
                           'POI__polar_world','POI__gate','POI__river_rafting','POI__center_lake',
                           'POI__cinema_5d','ENV__bamboo','POI__cheer_playland','POI__petting_zoo','POI__ocean_wonder'):
            continue
        mesh=ob.data
        factors=[]
        for v in mesh.vertices:
            n=v.normal
            pt=v.co+n*.12
            loss,count=0,0
            for d in dirs:
                if d.dot(n)<.05: continue
                count+=1
                dist=tree.ray_cast(pt,d,6.5)[3]
                if dist is not None:
                    loss+=1-dist/6.5
            factors.append(1-.68*loss/max(1,count))
        colors=mesh.color_attributes['Col'].data
        for l in mesh.loops:
            f=factors[l.vertex_index]
            c=colors[l.index]
            r,g,b,a=c.color
            c.color=(r*f,g*f,b*(.12+.88*f),a)


def outcrop(p,x,y,z,r,h,snow):
    """Build a fractured rock face. The snow line follows local slope and elevation."""
    rng=random.Random(round(x*217+y*479+h))
    n=17
    ridges=[rng.uniform(.76,1.21) for _ in range(n)]
    dx,dy=rng.uniform(-.33,.33),rng.uniform(-.32,.32)
    base=rng.choice(['#716454','#7f786c','#8c7961']) if not snow else '#8195a5'
    profile=[(-.18,1.19),(.12,1.08),(.28,1),(.33,.86),(.55,.82),(.65,.66),(.71,.55),(.92,.42),(1,.21)]
    if snow:
        profile=[(t,w*(1-.46*max(0,t))) for t,w in profile]
    for j,(t,w) in enumerate(profile):
        row=[]
        for i,k in enumerate(ridges):
            a=tau*i/n+.07*sin(t*6)
            q=k*w*rng.uniform(.91,1.09)
            row.append(p.bm.verts.new((x+r*(q*cos(a)+dx*t),y+r*(q*sin(a)+dy*t),
                                       z+h*(t+.044*sin(a*3+t)+rng.uniform(-.018,.018)))))
        if j:
            for i,v in enumerate(row):
                f=p.bm.faces.new((prev[i-1],prev[i],v,row[i-1]))
                f.normal_update()
                shade=.68+.29*ridges[i]+rng.uniform(-.09,.09)
                color=base
                if snow and (t+.48*f.normal.z>.81 or t>.91):
                    color='#f5faff' if f.normal.z>.31 else '#c8dce6'
                elif not snow and f.normal.z>.6 and t>.32:
                    color=rng.choice(['#8d9157','#98925e','#af9d77'])
                p.paint([f],color,smooth=j in (1,2,5,7,8))
                for loop in f.loops:
                    scale=shade*(.77 if j in (4,7) and loop.vert in (prev[i-1],prev[i]) else 1)
                    loop[p.col]=(*(c*scale for c in lin(color)),1)
        prev=row
    p.paint([p.bm.faces.new(row)],'#ffffff' if snow else '#939359')


def driving_school():
    p=Part()
    def road(a,r=0):
        return (138+(17+r)*cos(a)+2.8*sin(2*a),-53+(10+r)*sin(a)+1.8*cos(a))
    loop=[road(tau*i/96) for i in range(97)]
    p.ribbon(loop,6.3,'#444950',offset=.31,crown=.06)
    for i,(a,b) in enumerate(zip(loop,loop[1:])):
        yaw=atan2(b[1]-a[1],b[0]-a[0])
        if i%3==0:p.box((*a,.42),(1.34,.19,.06),ivory,rot=(0,0,yaw))
        for s in (-1,1):
            x=(a[0]+b[0])*.5-s*3.1*sin(yaw)
            y=(a[1]+b[1])*.5+s*3.1*cos(yaw)
            p.box((x,y,.35),(1.32,.49,.48),ivory if i%6<3 else '#b63620',rot=(0,0,yaw))
    for i in range(7):
        p.box((136+.5*i,-62.95+.025*i,.47),(.26,4,.07),ivory)
    for x,y in [(144,-52),(154,-39)]:
        p.box((x,y,1.85),(6,4.8,3.7),'#cc9164')
        p.box((x,y-2.4,2.25),(5.6,.22,1.77),'#214150')
        p.box((x,y,3.9),(7.4,6.2,.45),teal)
        for j in range(10):
            p.box((x+j*.61-2.7,y-2.9,3.42),(.61,1.56,.15),ivory if j%2 else '#b73322',rot=(.33,0,0))
    for x,y in [(131,-66),(142,-59),(120,-46)]:
        beam(p,(x,y,.1),(x,y,4.8),.15,timber)
        p.box((x,y,4.6),(1.37,1.15,3.2),'#30363a',bevel=.19)
        for j,c in enumerate(('#367950',gold,'#ca321b')):
            p.sphere((x,y-.55,3.75+j*.86),.36,c,seg=10,rings=6)
    p.to_object('POI__kids_driving_school',{'circuit':__import__('json').dumps([[x,.38,-y] for x,y in loop[:-1]])})
    for i,c in enumerate(('#b93627','#f1b338','#257677','#31669c')):
        car=Part()
        car.box((0,0,.91),(2.38,4.2,1.05),c,bevel=.36)
        car.box((0,.21,1.71),(2.14,2.36,1.08),'#234251',bevel=.38)
        car.box((0,.21,2.23),(2.09,2.26,.21),c,bevel=.09)
        car.box((0,-2.08,.63),(2.28,.25,.26),ivory)
        for s in (-1,1):
            for y in (-1.17,1.17):
                car.cyl((s*.96,y,.56),(s*1.29,y,.56),.55,.55,'#242832',seg=14)
                car.cyl((s*1.29,y,.56),(s*1.32,y,.56),.31,.31,ivory,seg=12)
            car.sphere((s*.81,-2.06,1),.24,ivory,seg=8,rings=6)
        car.to_object('MINI__'+str(i),{'poiId':'kids_driving_school'})


def lagoon():
    p=Part()
    for z,r,c in [(0,15.1,'#dfb87a'),(.27,14.25,ivory),(.48,13.5,'#5bbccc')]:
        p.disc((99,-60,z),r,.26,c,seg=64)
    for i in range(52):
        a=tau*i/52
        p.box((99+13.83*cos(a),-60+13.83*sin(a),.68),(.95,1.64,.39),ivory if i%2 else '#598ea0',rot=(0,0,a))
    import splash_models as play
    local=Part()
    play.fountain(local)
    for s,col in [(-1,play.coral),(1,play.teal)]:
        play.arch(local,s*7.3,2.4,col)
        play.shade(local,s*7,-6.2,col)
        play.palm(local,s*9,7,6.7,-s*.8)
        for i in range(9):
            a=pi*(.14+.09*i)
            x=s*7.3+2.68*cos(a)
            beam(local,(x,2.4,.15),(x,2.4,.33+2.68*sin(a)),.038,'#b6f3ff')
    for i in range(6):
        a=tau*i/6
        pts=[]
        for j in range(15):
            t=j/14
            r=.34+2.04*t
            pts.append((r*cos(a),r*sin(a),3.65+5.7*t-8.45*t*t))
        line(local,pts,.075,'#ceffff')
    for v in local.bm.verts:
        v.co=Vector((99,-60,.62))+v.co*1.08
    mesh=bpy.data.meshes.new("lagoon fixtures")
    local.bm.to_mesh(mesh)
    local.bm.free()
    p.bm.from_mesh(mesh)
    bpy.data.meshes.remove(mesh)
    p.to_object('POI__splash_pad')


def walkway_furniture():
    p=Part()
    for x,y in [(-30,-18),(30,-18),(-37,29),(37,29),(-33,-8),(33,-8),
                (-12,-42),(12,-42),(-12,-72),(12,-72)]:
        angle=atan2(y-12,x)+pi/2 if abs(x)>20 else pi/2
        for j in (-1,1):
            px,py=x+j*1.8*cos(angle),y+j*1.8*sin(angle)
            beam(p,(px,py,0),(px,py,1.04),.17,'#342e28')
        for k in range(-1,2):
            p.box((x-k*.41*sin(angle),y+k*.41*cos(angle),1.04),(4.9,.38,.17),'#995532',rot=(0,0,angle))
    for j in range(36):
        a=tau*j/36
        x,y=53*cos(a),12+36*sin(a)
        if abs(x)<21 or (y<0 and x>33) or (-37<x<-32 and y>37): continue
        beam(p,(x,y,.14),(x,y,4.9),.105,'#354038')
        p.disc((x,y,.2),.32,.66,'#354038')
        p.cyl((x,y,4.9),(x,y,5.94),.36,.57,ivory,seg=6)
        p.cyl((x,y,5.94),(x,y,6.44),.75,.1,'#354038',seg=6)
    p.to_object('ENV__furniture')


def picture_house():
    """Local south-facing frontage, angled towards the entrance square."""
    p=Part()
    granite,bronze,glass='#546075','#9f5136','#214051'
    p.box((0,0,.12),(37,34,.34),'#d6b79a',bevel=.15)
    p.box((0,1,6.6),(33,22,12.8),'#cfad85',bevel=.6)
    for z,w,d,c in [(1,33.5,22.5,bronze),(11.9,34,23,ivory),(13,34.5,23.5,granite),(13.5,33,22,'#889299')]:
        p.box((0,1,z),(w,d,.76),c,bevel=.15)
    for x in range(-15,16,3):
        p.box((x,1,13.91),(.11,21.8,.14),'#bec4bf')
    for s in (-1,1):
        for y in range(-7,12,4):
            p.box((16.55*s,y,6),(.36,1,10),ivory)
            p.box((16.55*s,y+1.85,7),(.22,2.4,5),glass)
        x=s*12.3
        p.box((x,-10,7),(8.2,2.5,14),'#b97953',bevel=.3)
        p.box((x,-11.4,8),(6.5,.5,6.4),granite)
        p.box((x,-11.74,8),(5.6,.24,5.5),glass)
        for k in (-3,3):
            p.box((x+k,-11.5,7),(.47,.6,13.4),ivory)
        for z in (4.6,11.5,13.7):
            p.box((x,-10.6,z),(8.3,3,.4),ivory)
        p.box((x,-11.4,2.35),(4.8,.3,3.7),glass)
        p.box((x,-11.6,2.35),(.16,.25,3.7),gold)
    p.ribbon([(0,-15),(0,-20),(2,-23),(7,-25),(14,-26),(19,-27),(24,-29)],5.6,'#d3ad87',offset=.24,crown=.04)
    for s in (-1,1):
        for i in range(5):
            x=s*(6+i*2)
            p.box((x,-15,.76),(1.98,1.25,.84),bronze)
            for j in range(3):
                p.ico((x+.59*j-.6,-15,1.41),.55,'#648232',jitter=.12)
                p.ico((x+.59*j-.6,-15.2,1.88),.21,['#ef9646','#ed5349','#ffdb93'][j],subdiv=1)
    # Raised 5D lettering on each wing
    for x in (-12.3,12.3):
        for sign in (-1,1):
            p.box((x+1.97,-12,8+sign*1.23),(.56,.4,1.11),gold,rot=(0,-sign*.76,0))
        for a,b,w,h in [(-1.25,1.55,2.1,.53),(-2.05,.8,.55,1.5),(-1.25,0,2.1,.53),
                        (-.47,-.78,.55,1.55),(-1.25,-1.55,2.1,.53),(.52,0,.55,3.6),
                        (1,1.55,1.42,.55),(1,-1.55,1.42,.55),(2.31,0,.55,1.97)]:
            p.box((x+a,-12,8+b),(w,.4,h),gold,bevel=.09)
    p.box((0,-10.4,3),(16,.9,5.2),glass)
    for x in range(-8,9,2):
        p.box((x,-11,3),(.17,.35,5),gold)
    for k in range(-10,11):
        y=-14.9+.029*k*k
        p.box((k,(y-10)/2,5.45),(1.03,-10-y,.54),bronze)
        p.box((k,y,5.5),(1.08,.54,1.15),'#962f27',rot=(0,0,.055*k))
        for z in (5.15,5.87):
            p.sphere((k,y-.34,z),.14,ivory,seg=7,rings=4,glow=True)
    for y,w,h,c in [(-11,18.6,10,granite),(-11.6,17.6,9.2,gold),(-12.2,16.8,8.6,'#17638b')]:
        p.box((0,y,10.9),(w,.82,h),c,bevel=.32)
    # Ocean relief with swimming whale, flukes, bubbles and foam
    p.sphere((-5,-12.66,12.6),1.63,'#ffb444',scale=(1,.18,1))
    for i in range(17):
        p.sphere((i-8,-12.7,7.8+.43*sin(i)),.88,'#78d6d4',scale=(.84,.3,.73))
    p.sphere((-1,-13,11),1,'#40b5ce',scale=(4.1,.75,1.82),rot=(0,.24,0))
    p.sphere((-1.4,-13.2,10.4),1,ivory,scale=(3.52,.65,1.12),rot=(0,.24,0))
    p.sphere((-3.5,-13.74,11.6),.28,glass)
    for s in (-1,1):
        p.sphere((4.25,-13,10.1+s*.83),1,'#47b7cb',scale=(2.2,.48,.7),rot=(0,-s*.55,0))
    p.sphere((0,-13.91,9.97),1,'#207397',scale=(1.85,.31,.59),rot=(0,.5,0))
    for k in range(9):
        p.sphere((1+k*.72,-12.7,13+.8*sin(4*k)),.12+.08*(k%3),ivory,seg=9,rings=5)
    for v in p.bm.verts:
        x,y=v.co.x,v.co.y
        v.co.x=59+cos(.39)*x+sin(.39)*y
        v.co.y=-65-sin(.39)*x+cos(.39)*y
    p.to_object('POI__cinema_5d')


def bamboo_garden():
    p=Part()
    rng=random.Random(36)
    ink,fur='#202231','#fff6e0'
    for x,y,size,yaw in [(44,81,1.15,.28),(62,80,.86,-.43)]:
        def oval(a,b,c,w,d,h,col,tilt=0):
            p.sphere((x+size*(a*cos(yaw)-b*sin(yaw)),y+size*(a*sin(yaw)+b*cos(yaw)),size*c),
                     size,col,scale=(w,d,h),rot=(0,tilt,yaw))
        oval(0,0,3.1,3.25,2.76,3.32,fur)
        oval(0,-.32,4.8,3.23,2.65,1.86,ink)
        oval(0,-1,7.36,3.48,2.72,3.03,fur)
        for s in (-1,1):
            oval(s*2.47,-.8,9.48,1.08,.78,1.17,ink)
            oval(s*1.42,-3.35,7.62,.86,.48,1.08,ink,-.51*s)
            oval(s*1.25,-3.79,7.9,.19,.1,.19,ivory)
            oval(s*2.37,-2.04,4.19,1.02,1.32,2.16,ink,.52*s)
            oval(s*2.1,-2.36,1.23,1.37,1.35,1.22,ink)
            oval(s*2.1,-3.47,1.22,.64,.28,.61,'#654d45')
        oval(0,-3.45,6.8,1.23,.82,.84,fur)
        oval(0,-4.21,7.12,.53,.26,.34,ink)
        beam(p,(x-3*size,y-4,2),(x+4*size,y-3.7,6),.18,'#91ac38')
        for k in range(5):
            p.sphere((x+4*size+.72*cos(k),y-3.75,6+.72*sin(k)),1,'#84a534',scale=(1.14,.12,.27),rot=(0,-k,0))
    for x,y in [(37,86),(43,92),(66,88),(71,84),(58,100)]:
        for i in range(7):
            a,b=x+rng.uniform(-2,2),y+rng.uniform(-2,2)
            h=rng.uniform(7,17)
            beam(p,(a,b,0),(a,b,h),.19,'#889746')
            for k in range(6):
                t=k*2.4+i
                p.ico((a+cos(t),b+sin(t),h-k*.77),1,'#69852f' if k%2 else '#99ae41',
                      scale=(1.77,.5,.21),rot=(0,-.31,t),subdiv=1)
    p.ribbon([(24,78),(29,74),(35,72),(44,71),(56,70),(65,70),(71,72)],4.1,'#e1c29c',offset=.18)
    for i in range(27):
        a,b=(35+i*1.49,74+1.1*cos(i*.33))
        beam(p,(a,b,0),(a,b,1.6),.14,timber)
        if i:
            for z in (.6,1.4):
                beam(p,(*last,z),(a,b,z),.1,timber)
        last=(a,b)
    p.to_object('ENV__bamboo')


def riverbank(p,x,y,z,r,h,seed):
    """A skirt of partly submerged pebbles and fern rosettes in bank crevices."""
    rng=random.Random(seed)
    for j in range(4):
        a=rng.random()*tau
        s=rng.uniform(.17,.41)*r
        px,py=x+r*cos(a),y+r*sin(a)
        p.ico((px,py,z+.31*s),s,rng.choice(['#857866','#746e58','#989280']),
              scale=(1,.82,.73),jitter=.23,subdiv=1,seed=seed+j)
    if seed%3: return
    a=seed*2.4
    center=Vector((x+.79*r*cos(a),y+.79*r*sin(a),z+.35*h))
    p.ico(center,r*.44,'#687632',scale=(1,.73,.56),jitter=.24)
    for i in range(13):
        angle=i*2.4
        d=Vector((cos(angle),sin(angle),0))*rng.uniform(.77,2.13)
        edge=Vector((-sin(angle),cos(angle),0))*.23
        rise=Vector((0,0,rng.uniform(.7,1.9)))
        mid=center+.53*d+.86*rise
        pts=[p.bm.verts.new(v) for v in (center,mid-edge,mid+rise*.13,mid+edge,center+d+rise*.61)]
        for tri,c in [((0,1,2),'#658130'),((1,4,2),'#90a040'),((0,2,3),'#4f702b'),((2,4,3),'#7a9135')]:
            p.paint([p.bm.faces.new([pts[k] for k in tri])],c)


def raft_guest(p,a,shirt):
    def seat(r,b,z):
        return (r*cos(a)-b*sin(a),r*sin(a)+b*cos(a),z)
    skin='#eba77a'
    p.sphere(seat(1.52,0,.75),.54,shirt,scale=(1,.95,1.22),seg=9,rings=6)
    p.sphere(seat(1.54,0,1.04),.56,'#ee6026',scale=(1,1,.57),seg=9,rings=6)
    p.sphere(seat(1.49,0,1.59),.42,skin,seg=10,rings=7)
    p.sphere(seat(1.52,0,1.79),.463,'#ffcd44',scale=(1,1,.69),seg=10,rings=6)
    for s in (-1,1):
        beam(p,seat(1.49,.48*s,1.07),seat(.93,.51*s,.76),.14,skin)
        beam(p,seat(1.42,.24*s,.54),seat(.68,.24*s,.44),.19,'#284059')


def entry_details(p):
    # Fanlights, paired lanterns and a clock facing the approach.
    for x,h in [(-23,12),(-10,18),(10,18),(23,12)]:
        for z in (2,h-5,h+.48):
            p.box((x,-129,z),(6.41,6.64,.19),gold)
        for z in (h-2,):
            p.box((x,-132.24,z),(.12,.14,2.72),gold)
            p.box((x,-132.24,z+.26),(2.1,.14,.13),gold)
        for s in (-1,1):
            a=x+s*1.97
            beam(p,(a,-132,6.8),(a,-133.4,6.8),.1,timber)
            p.cyl((a,-133.34,5.31),(a,-133.34,6.47),.35,.49,'#ffe5a4',seg=6)
            p.cyl((a,-133.34,6.47),(a,-133.34,6.87),.64,.1,teal,seg=6)
            p.sphere((a,-133.34,5.29),.24,gold,seg=7,rings=5)
        for i in range(8):
            a=i*pi/4
            beam(p,(x+4.41*cos(a),-129+4.41*sin(a),h),(x+.76*cos(a),-129+.76*sin(a),h+5),.084,'#8ac1aa')
    for x,r,z in [(0,7.4,6),(-16.5,4,4),(16.5,4,4)]:
        for rad,col in [(r-1.02,timber),(r+1.02,gold)]:
            line(p,[(x+rad*cos(i*pi/24),-131.58,z+rad*sin(i*pi/24)) for i in range(25)],.15,col)
        for i in range(13):
            a=pi*i/12
            p.sphere((x+(r-.7)*cos(a),-131.78,z+(r-.7)*sin(a)),.155,ivory,seg=7,rings=4)
    for radius,y,col in [(2.34,-132.6,teal),(2.12,-132.81,gold),(1.88,-133,ivory)]:
        p.cyl((0,y+.66,15.4),(0,y,15.4),radius,radius,col,seg=36)
    for i in range(12):
        a=i*tau/12
        p.sphere((1.58*cos(a),-133.09,15.4+1.58*sin(a)),.135,timber,seg=6,rings=4)
    for x,z in [(-.82,.6),(1.22,.83)]:
        beam(p,(0,-133.13,15.4),(x,-133.13,15.4+z),.112,teal)
    for s in (-1,1):
        for j,offset in enumerate((8.8,11.13,21.3,23.63)):
            x=s*offset
            p.box((x,-136,.63),(2.31,2,.91),'#c16d47')
            p.box((x,-136,1.15),(2.38,2.13,.22),ivory)
            for i in range(6):
                px=x+.67*(i%3-1)
                py=-136+.68*(i//3-.5)
                p.ico((px,py,1.41),.68,'#567135',subdiv=1)
                p.ico((px,py-.15,1.91),.35,['#f5ad29','#cd3d24','#ff7963'][(i+j)%3],subdiv=1)
