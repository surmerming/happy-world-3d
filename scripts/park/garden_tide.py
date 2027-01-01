"""Tide Eye and the seven wave vaults. Coordinates in park metres, Z up."""
from math import sin, cos, pi, tau
from mathutils import Vector
from park_lib import Part

SHELL, GOLD, EDGE = '#fff6e7', '#efa851', '#ffdf96'
SEA, DARK = '#008fa6', '#083450'


def surface(part, fn, n, m, color):
    """Sample a parametric patch, sharing vertices for continuous highlights."""
    for i in range(n+1):
        row = [part.bm.verts.new(fn(i/n, j/m)) for j in range(m+1)]
        if i:
            for j in range(m):
                f = part.bm.faces.new((prev[j], row[j], row[j+1], prev[j+1]))
                part.paint([f], color((i-.5)/n, (j+.5)/m) if callable(color) else color, smooth=True)
        prev = row


def tube(part, fn, n, r, color, axis=(0,1,0)):
    # Use a stable transverse axis even where a scroll changes curvature.
    def point(t, a):
        d = (Vector(fn(min(1,t+.001))) - Vector(fn(max(0,t-.001)))).normalized()
        b = d.cross(Vector(axis)).normalized()
        return Vector(fn(t)) + (b*cos(tau*a)+b.cross(d)*sin(tau*a))*(r(t) if callable(r) else r)
    surface(part, point, n, 8, color)


def curve(points, t):
    k = (len(points)-1)//3
    i = min(k-1, int(t*k))
    a,b,c,d = points[i*3:i*3+4]
    u = t*k-i
    return tuple((1-u)**3*w+3*u*(1-u)**2*x+3*u*u*(1-u)*y+u**3*z for w,x,y,z in zip(a,b,c,d))


def eye():
    frame, glass, lights, pearl = Part(), Part(), Part(), Part()
    # Two independent cubic silhouettes let the lip taper to a point and the
    # upper tip curl back on itself without self-intersections at the throat.
    outer = [(18,15),(16,7),(8,1),(-4,1),(-16,1),(-22,10),(-21,20),
             (-20,33),(-9,41),(3,40),(13,39),(19,32),(16,25),
             (14,20),(8,19),(7,23),(6,25),(9,26),(9,24)]
    inner = [(18,15),(15,10),(8,8),(2,9),(-4,10),(-6,14),(-5,20),
             (-4,26),(1,30),(6,30),(11,30),(13,26),(11,24),
             (10,23),(9,22),(8.5,23),(8,23.6),(9,24.6),(9,24)]
    def pt(t, v, side=-1, off=0):
        x,z = curve(outer,t)
        a,b = curve(inner,t)
        width = min(1,.08+7*t,.08+4*(1-t))
        return (-3+x+(a-x)*v, 86+side*(width*(3.15+.6*sin(pi*v))+off), 32+z+(b-z)*v)
    for side in (-1,1):
        surface(glass, lambda t,v:pt(t,v,side), 108,12, SEA)
        for i in range(1,20):
            t=i/24
            tube(frame,lambda v:pt(t+.014*sin(v*pi),v,side,.1),14,.17,GOLD)
        for i in range(1,48,2):
            tube(frame,lambda v:pt(i/48+.014*sin(v*pi),v,side,.04),9,.055,'#93dfed')
        for v in (0,1):
            tube(lights,lambda t:pt(t,v,side,.35),114,lambda t:.78*min(1,.15+7*t,.15+4*(1-t)),SHELL)
            tube(frame,lambda t:pt(t,.064+.872*v,side,.55),108,.14,EDGE)
        # Horizontal gallery floors and balcony railings behind the ribs.
        for h,xa,xb in [(39,-17,5),(44,-21,-7),(49,-23,-8),(54,-23,-8),(59,-21,-6),(64,-17,11)]:
            y=86+side*3.92
            frame.box(((xa+xb)/2,y,h),(xb-xa,.52,.29),GOLD)
            frame.box(((xa+xb)/2,y,h+1),(xb-xa,.08,.09),EDGE)
            for x in range(xa,xb,2):
                frame.box((x,y,h+.5),(.065,.08,1),GOLD)
                if (x+h)%3:
                    frame.cyl((x,y-side*.14,h),(x,y-side*.14,h+1.17),.17,.22,('#ff8242',SHELL,DARK)[x%3],seg=6)
                    frame.sphere((x,y-side*.14,h+1.4),.21,'#ffce97',seg=7,rings=4)
    for v in (0,1):
        surface(frame,lambda t,s:pt(t,v,2*s-1,.35),108,6,SHELL)
        for s in (-.65,0,.65):
            tube(frame,lambda t:pt(t,v,s),108,.1,GOLD)
    # Broken buttresses below the lookout and planting along its shoulders.
    cliff=Part()
    for i in range(18):
        a=i*tau/18
        x,y=-6+11.6*cos(a),88+11.6*sin(a)
        cliff.ico((x,y,18.2),1,['#83735c','#766551','#958369'][i%3],
                  scale=(5,5,12.9),subdiv=2,jitter=.13,seed=i,smooth=False)
        if -15<x<-5 and y<85: continue
        for k in range(4):
            r=14.8+.48*cos(k*4)
            b=a+.073*k
            cliff.ico((-6+r*cos(b),88+r*sin(b),31.2+.45*sin(i+k)),1.24,
                      ['#8aaf32','#45782d','#bac932','#688523'][k],subdiv=1,jitter=.22,seed=i+k,smooth=False)
        if i%2 and sin(a)<.3:
            cliff.ico((x+3*cos(a),y+3*sin(a),19),1,'#776653',scale=(5,5,8+i%5),subdiv=2,jitter=.24,seed=i,smooth=False)
            for k in range(6):
                cliff.ico((x+3*cos(a)+2*cos(k),y+3*sin(a)+2*sin(k),26+i%5),1.12,
                          ['#718933','#62872b','#a1b832'][k%3],subdiv=1,jitter=.15,seed=i+k,smooth=False)
    for i in range(17):
        a=pi*(1+i/16)
        x,y=-6+13.1*cos(a),88+13.1*sin(a)
        if -14<x<-6: continue
        frame.cyl((x,y,33.06),(x,y,33.76),.14,.12,DARK,seg=6)
        frame.cyl((x,y,33.7),(x,y,34.3),.2,.23,['#df6429','#218296',SHELL][i%3],seg=7)
        frame.sphere((x,y,34.53),.22,'#eca570',seg=8,rings=5)
    cliff.to_object('ENV__tideCliff',{'poiId':'polar_world'})
    pearl.sphere((1,85,47.2),4.25,SHELL,seg=48,rings=30)
    # Terrace and the spillway sit on the existing waterfall lip.
    for z,r,c,h in [(29,14,'#956a49',3),(32,15,GOLD,.42),(32.42,15.2,SHELL,.52),(32.94,14.9,'#eec894',.12)]:
        frame.disc((-6,88,z),r,h,c,seg=72)
    for i in range(60):
        a=tau*i/60
        if sin(a)<0 and -14 < -6+14.7*cos(a)<-6: continue
        def rail(t):
            return (-6+14.7*cos(a+t*tau/60),88+14.7*sin(a+t*tau/60),34.12)
        x,y,z=rail(0)
        frame.cyl((x,y,33),(x,y,z),.073,.073,GOLD,seg=6)
        frame.cyl(rail(0),rail(1),.087,.087,EDGE,seg=6)
    frame.box((-10,77.5,33.08),(6.6,9,.12),'#64e9ef')
    for x in (-13.4,-6.6):
        frame.box((x,77.5,33.22),(.24,9,.37),SHELL)
    for part,key in [(frame,'Frame'),(glass,'Sea'),(lights,'Scroll'),(pearl,'Pearl')]:
        part.to_object('ENV__tide'+key,{'poiId':'tide_eye'})


def gallery():
    frame, glass, fins, gate, gem = (Part() for _ in range(5))
    # Continuous vaulted envelope under seven swept, flaring nacre blades.
    def base(x):
        return 41+6*(x/28)**2
    # Each vault is one continuous surface. Its white leading edge rolls
    # back into a glazed skylight; adjacent edges share the same spring line.
    bounds = [-28,-21.5,-14.5,-7.5,7.5,14.5,21.5,28]
    for j in range(-3,4):
        lo,hi = bounds[j+3:j+5]
        height = [12.8,7.2,5.7,4.3][abs(j)]
        def blade(s,t):
            crest = sin(pi*s)**.87
            x = lo+(hi-lo)*s+crest*(3.48 if j==0 else 2.47)*(1-t)-1.7*sin(pi*t)
            y = base(x)-1.45-2.85*crest*(1-t)+16*t
            z = 4.22+height*crest*(1-t)**2.03 + (5.65+5.25*cos(x*pi/56)**4)*sin(pi*t)**1.15
            return (x,y,z)
        def split(s):
            return .04+.31*sin(pi*s)**1.6+.095*s
        def nacre(s,t):
            return blade(s,t*split(s))
        def skylight(s,t):
            return blade(s,split(s)+(1-split(s))*t)
        surface(fins,nacre,32,9,lambda s,t:'#fff9ee' if s>.24 else '#f7dfcc')
        surface(glass,skylight,32,19,'#007d9d')
        tube(frame,lambda s:blade(s,0),38,.16,GOLD)
        tube(fins,lambda s:nacre(s,.065),38,.17,SHELL)
        tube(frame,lambda s:skylight(s,0),38,.145,EDGE)
        for i in range(1,10):
            tube(fins,lambda t:nacre(i/10,t),8,.05,'#ffefd9',(1,0,0))
        for i in range(1,4):
            tube(frame,lambda t:skylight(i/4,t),19,.072,EDGE,(1,0,0))
            tube(frame,lambda s:skylight(s,i/4),28,.068,'#92d9e6')
        for s in (0,1):
            tube(frame,lambda t:blade(s,t),24,.125,GOLD,(1,0,0))
        if j:
            def window(s,v):
                x,y,z=blade(s,0)
                return (x,y+v*(base(x)-y),z+(4.06-z)*v)
            surface(glass,window,32,5,'#07536c')
            for i in range(1,6):
                tube(frame,lambda v:window(i/6,v),4,.068,GOLD,(1,0,0))
        else:
            front = [blade(i/48,0) for i in range(49)]
    for side in (-1,1):
        surface(glass,lambda t,v:(28*side,base(28)-1.45+16*t,(4.22+5.65*sin(pi*t)**1.15)*v),32,2,SEA)
        for x in range(7,28):
            a=side*(x+.5)
            glass.box((a,base(a),2.05),(1.15,.44,4.1),DARK if x%3 else '#105f73')
            frame.box((side*x,base(x)-.26,2.05),(.106,.22,4.1),GOLD)
            frame.box((a,base(a)-.26,.28),(1.12,.35,.56),SHELL)
            gate.box((a,base(a)-.27,2.88),(.85,.08,.1),EDGE)
    frame.box((0,56,2),(56,1,4),DARK)
    # Golden fan radiating from the recessed entrance into the central crest.
    def arch(t,v):
        a=pi*t
        return ((7.55-2.9*v)*cos(a),36.2+5*v, .35+4.25*v+(11.85-9*v)*sin(a))
    def gable(t,v):
        return Vector(arch(t,0)).lerp(Vector(front[round((1-t)*48)]),v)
    surface(gate,gable,48,6,'#b56524')
    for i in range(1,24):
        tube(gate,lambda v:gable(i/24,v),5,.091,EDGE,(1,0,0))
    surface(gate,arch,48,12,'#9a4117')
    for i in range(23):
        tube(gate,lambda v:arch(i/22,v),10,.13,EDGE,(1,0,0))
    for v in (0,.08,.96):
        tube(gate,lambda t:arch(t,v),48,.24,EDGE)
    for s in (-1,1):
        frame.box((s*6,44,2.3),(3,8,4.6),DARK)
        for i in range(4):
            gate.box((s*4.6,40+i*2,2.3),(.16,.22,4.6),EDGE)
    surface(gate,lambda t,v:Vector(arch(t,1)).lerp(Vector((4.65*cos(pi*t),41.2,4.56)),v),32,3,'#ffb23d')
    for i in range(15):
        gate.cyl((0,41.08,4.55),arch(i/14,1),.045,.082,EDGE,seg=6)
    gate.box((0,42.1,2.5),(9.2,.18,5),'#ffb354')
    for i in range(-4,5):
        frame.box((i,41.94,2.5),(.095,.2,5),DARK)
    gem.sphere((1.15,35.96,13.85),1.12,SHELL,seg=32,rings=18)
    for i in range(11):
        x=i*.94-4.7
        y=35.6+2*sin(i*3.7)
        if abs(x)<1.6: continue
        frame.cyl((x,y,.29),(x,y,1),.14,.13,DARK,seg=6)
        frame.cyl((x,y,1),(x,y,1.62),.19,.23,['#e98829','#136892',SHELL][i%3],seg=7)
        frame.sphere((x,y,1.82),.21,'#e8a562',seg=8,rings=5)
    for i in range(3):
        frame.box((0,39,.09+i*.16),(20-i,8-i,.18),'#f6dcb5')
    frame.box((0,45,.23),(9.2,9,.48),'#f8ddb2')
    for side in (-1,1):
        for z,r,c in [(.12,3.6,SHELL),(.39,3.32,GOLD),(.47,3.16,'#11bdd1')]:
            start=len(frame.bm.verts)
            frame.disc((side*15,38,z),r,.3 if z<.2 else .1,c,seg=44)
            for vert in list(frame.bm.verts)[start:]:
                vert.co.y=38+(vert.co.y-38)*.64
        for k in range(19):
            a=k*pi/18
            x,y=side*15+3.85*cos(a),38+2.5*sin(a)
            frame.ico((x,y,.56),.59,'#64983b',subdiv=1,smooth=False)
            frame.ico((x,y,.98),.28,['#ff9d60','#fc728c','#fff4b9'][k%3],subdiv=1)
    frame.to_object('POI__ocean_wonder')
    for part,name in [(glass,'glazing'),(fins,'tideWaves'),(gate,'tideGate'),(gem,'tideGem')]:
        part.to_object('ENV__'+name,{'poiId':'ocean_wonder'})
