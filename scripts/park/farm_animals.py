"""Grazers. Blender +Y is forward. Joint origins are shoulder, poll, jaw and ear roots."""
from math import cos, sin, tau, pi
from park_lib import Part


def loft(p, path, coat, vertical=False, sides=16, steps=3):
    """Cubic profile through elliptical sections (x,y,z,width,depth)."""
    rows = []
    for i in range(len(path)-1):
        a,b,c,d = [path[max(0,min(j,len(path)-1))] for j in range(i-1,i+3)]
        for k in range(steps + int(i==len(path)-2)):
            t=k/steps
            x,y,z,w,h = [B+.5*t*(C-A+t*(2*A-5*B+4*C-D+t*(3*(B-C)+D-A)))
                         for A,B,C,D in zip(a,b,c,d)]
            row=[]
            for j in range(sides):
                u=tau*j/sides
                r=max(.001,h)*sin(u)
                row.append(p.bm.verts.new((x+max(.001,w)*cos(u),y+r if vertical else y,z if vertical else z-r)))
            if rows:
                prev=rows[-1]
                for j in range(sides):
                    f=p.bm.faces.new((prev[j-1],prev[j],row[j],row[j-1]))
                    p.paint([f],coat,smooth=True)
                    for loop in f.loops:
                        shade=.83+.16*cos((loop.vert.co.x*12+loop.vert.co.y*2.6)) if vertical else .87+.13*cos((j/sides-.75)*tau)
                        col=loop[p.col]
                        for channel in range(3):
                            col[channel]*=shade
            rows.append(row)
    p.paint([p.bm.faces.new(rows[0][::-1]),p.bm.faces.new(rows[-1])],coat,smooth=True)


def joint(part, parent, name, origin):
    ob=part.to_object(name)
    ob.parent=parent
    ob.location=origin
    return ob


def build(kind, index):
    pony, goat, sheep, alp = [kind==k for k in ("pony","goat","sheep","alpaca")]
    # Back height, half length, flank width, belly radius, poll forward/rise.
    z,L,w,r,reach,rise = {
        "pony": (1.03,.86,.36,.423,.39,.66),
        "goat": (.88,.65,.267,.32,.32,.5),
        "alpaca": (1.08,.69,.37,.42,.19,.88),
        "sheep": (.72,.63,.374,.389,.265,.266)
    }[kind]
    coat={"pony":"#ac5731","goat":["#ebd6ad","#b98555"][index%2],
          "sheep":["#f8f0d9","#d9c5aa","#fffae7"][index%3],"alpaca":["#daab75","#efe0c7"][index%2]}[kind]
    dark="#402921" if pony else "#463633"
    face=dark if sheep else coat
    p=Part()
    loft(p,[(0,y*L,z+dz*r,a*w,b*r) for y,dz,a,b in [
        (-1,.14,.055,.075),(-.92,.09,.61,.6),(-.72,.04,.88,.92),(-.4,0,.96,.97),
        (-.07,-.055,1,1.01),(.34,0,.97,1),(.61,.087,.92,.97),(.85,.09,.67,.78),(1,.12,.04,.12)]],coat,sides=24)
    if sheep or alp:
        # Stagger tight curls across the flank with a golden-angle spiral.
        for i in range(285):
            t=(i-142)/153
            f=(1-t**4)**.53
            a=i*2.39996+.09*sin(4.11*i)
            radius=(.09 if sheep else .078)*(.9+.21*sin(31*i))
            p.ico((w*.89*f*cos(a),t*L,z+r*.9*f*sin(a)),radius,
                  coat,scale=(1,1.38,1.15),subdiv=1,jitter=.14,seed=i)
    for side in (-1,1):
        for rear in (False, True):
            x=side*w*.565
            y=L*(-.62 if rear else .625)
            width=.099 if pony else .074
            bend=-1 if rear else 1
            leg=face if sheep else coat
            profile=[(.061,.015,.77,.87),(.14,-.008,.87,1),(.222,-.013,.71,.75),
                     (.39,bend*(.065 if rear else .014),.95,1.07),(.47,bend*(.042 if rear else .006),.89,1.16),
                     (.66,-bend*(.06 if rear else .024),1.35,1.65),(.86,-.014,1.43,1.86),(1.03,0,1.14,1.43),(1.13,0,.66,.86),(1.17,0,.15,.17)]
            loft(p,[(x,y+dy,z*h,width*wx,width*wy) for h,dy,wx,wy in profile],leg,True,12)
            split=1 if pony else 2
            for k in range(split):
                hx=x+(k-.5*(split-1))*width*.536
                loft(p,[(hx,y+dy,z*h,width*wx/split,width*wy) for h,dy,wx,wy in
                        [(0,.043,1.14,1.47),(.026,.043,1.17,1.49),(.106,.014,.89,1),(.122,.005,.75,.84)]],dark,True,12,2)
    if pony:
        for j in range(9):
            a=j*tau/9
            loft(p,[(sin(a)*.072,-L+.07+.094*cos(a),z*.28+.14*sin(a),.026,.04),
                    (.08*sin(a),-L-.14+.071*cos(a),z*.59,.053,.053),
                    (.052*sin(a),-L-.064+.062*cos(a),z*.99,.063,.056),
                    (.03*sin(a),-L+.15,z*1.27,.046,.048)],dark,True,9)
    else:
        p.sphere((0,-L,z+.14),.117,coat,scale=(.74,1.04,1.51),rot=(.62 if goat else -.61,0,0))
    key=f"{kind}_{index}"
    root=p.to_object("ANIMAL__"+key)
    base=(0,.602*L,z+.04)
    n=Part()
    nw=w*(.58 if alp else .62 if sheep else .72)
    loft(n,[(0,reach*t,rise*t,nw*rx,nw*ry) for t,rx,ry in [
        (-.26,.65,.72),(-.04,1.13,1.48),(.25,1.04,1.33),(.62,.8,.92),(.87,.73,.79),(1.09,.45,.53)]],coat,True,20)
    if pony:
        for i in range(12):
            t=i/12
            x=.13+.022*sin(i*1.2)
            n.sphere((x,t*reach-.218,t*rise+.044),.113,dark,scale=(1,.91,1.88),rot=(0,-.45,.2))
    if alp:
        for i in range(93):
            a=i*2.4
            t=i/112
            n.ico((nw*(1.01-.27*t)*sin(a),reach*t+nw*(1.28-.5*t)*cos(a),rise*t),.057+.018*sin(i*7),coat,subdiv=2,jitter=.092,seed=i)
    neck=joint(n,root,"NECK__"+key,base)
    h=Part()
    size=1.2 if pony else 1.075 if alp else 1
    length=.56 if pony else .29 if alp else .388
    # The jaw is a separate child so chewing cannot squash the cranium.
    loft(h,[(0,length*t,dz*size,rx*size,rz*size) for t,dz,rx,rz in [
        (-.47,.014,.035,.047),(-.32,.008,.136,.155),(-.056,0,.185,.2),(.21,.006,.171,.183),
        (.46,-.022,.13,.133),(.73,-.084,.101,.096),(.915,-.103,.11,.08),(1.01,-.105,.061,.044)]],face,sides=24)
    nose="#594341" if not sheep else "#261f22"
    h.sphere((0,length,-.109*size),.088*size,nose,scale=(1.06,.6,.637))
    if sheep or alp:
        for i in range(22):
            a=i*2.4
            h.ico((.138*cos(a),-.061+.115*sin(a),.144+.045*cos(i*7)),.086,coat,subdiv=2,jitter=.064,seed=i)
    if pony:
        for i in range(7):
            h.sphere(((i-3)*.038,.031,.217),.075,dark,scale=(.48,1.68,.88),rot=(.15,0,.12*i))
    for side in (-1,1):
        h.sphere((side*.053*size,length+.038*size,-.108*size),.021*size,"#171217",scale=(1,.6,.64))
        ex=.158*size*side
        ey=.101*size
        ez=.043*size
        h.sphere((ex,ey,ez),.052*size,"#4b3322",scale=(.64,1.19,.87))
        h.sphere((ex*1.086,ey+.01,ez),.043*size,"#bc8341" if goat or sheep else "#52341f",scale=(.65,1,.86))
        h.sphere((ex*1.207,ey+.014,ez),.035*size,"#161316",scale=(.4,1,.34 if goat or sheep else .88))
        h.sphere((ex*1.269,ey+.025,ez+.012),.008*size,"#fffefa",seg=8,rings=6)
        if goat:
            def horn(t):
                return side*(.091+.117*t),-.037-.294*t*t,.132+.54*t-.148*t*t
            for i in range(18):
                t=i/18
                h.cyl(horn(t),horn(t+1/18),.066*(1-t)**.74,.061*(1-t-1/18+.001)**.74,
                      "#895e38" if i<9 else "#533627",seg=14)
    head=joint(h,neck,"HEAD__"+key,(0,reach,rise))
    jaw=Part()
    jaw.sphere((0,length*.31,-.051*size),.083*size,face,scale=(1,length*4.42,.68),rot=(-.32,0,0))
    if goat:
        for i in range(7):
            a=i*tau/7
            jaw.cyl((.04*cos(a),.084+.044*sin(a),-.07),(.021*cos(a),.015+.018*sin(a),-.271+.035*cos(3*a)),
                    .036,.003,"#b58751",seg=8)
    joint(jaw,head,"JAW__"+key,(0,length*.29,-.101*size))
    for side in (-1,1):
        e=Part()
        tilt=1.75 if sheep else 1.27 if goat else .36
        for j in range(2):
            e.sphere((side*.105*sin(tilt),.032*j,.105*cos(tilt)),.082,
                     face if not j else "#c48572",scale=(.84-.29*j,.48-.29*j,1.76-.52*j),
                     rot=(0,side*tilt,0),seg=17,rings=10)
        joint(e,head,("LEFT__" if side>0 else "RIGHT__")+key,(side*.147*size,-.064,(.184 if alp else .118)*size))
    return root
