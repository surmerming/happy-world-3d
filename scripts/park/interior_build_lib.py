"""欢乐天地：内部场景构建公共几何辅助。"""
import math

from mathutils import Vector

from park_lib import Part

tau = math.tau


def ellipse_disc(p, cx, cy, z, rx, ry, thickness, color, top_color=None, seg=48):
    """椭圆台面（顶面法线 +Z）。"""
    top = []
    bot = []
    for i in range(seg):
        a = tau * i / seg
        x, y = cx + rx * math.cos(a), cy + ry * math.sin(a)
        top.append(p.bm.verts.new((x, y, z + thickness)))
        bot.append(p.bm.verts.new((x, y, z)))
    p.paint([p.bm.faces.new(top)], top_color or color)
    sides = []
    for i in range(seg):
        j = (i + 1) % seg
        sides.append(p.bm.faces.new((top[i], bot[i], bot[j], top[j])))
    p.paint(sides, color)


def ellipse_tube(p, cx, cy, z, rx, ry, tube, color, seg=56, minor=8, arc=tau, start=0.0, glow=False):
    """沿椭圆的圆管环（可做台阶镶边、池沿）。"""
    closed = abs(arc - tau) < 1e-4
    rings = []
    for i in range(seg):
        t = start + arc * i / seg
        px, py = cx + rx * math.cos(t), cy + ry * math.sin(t)
        tx, ty = -rx * math.sin(t), ry * math.cos(t)
        ln = math.hypot(tx, ty) or 1.0
        nx, ny = ty / ln, -tx / ln
        ring = []
        for j in range(minor):
            phi = tau * j / minor
            ox, oy = nx * math.cos(phi) * tube, ny * math.cos(phi) * tube
            oz = math.sin(phi) * tube
            ring.append(p.bm.verts.new((px + ox, py + oy, z + oz)))
        rings.append(ring)
    faces = []
    count = seg if closed else seg - 1
    for i in range(count):
        a, b = rings[i], rings[(i + 1) % seg]
        for j in range(minor):
            j2 = (j + 1) % minor
            faces.append(p.bm.faces.new((a[j], b[j], b[j2], a[j2])))
    p.paint(faces, color, glow=glow, smooth=True)


def flat_path(p, pts, width, color, z=0.1, thickness=0.06):
    """用带倒角的扁盒拼出贴地小路（法线朝上，避免 ribbon 背面受光发暗）。"""
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        dx, dy = x1 - x0, y1 - y0
        ln = math.hypot(dx, dy)
        if ln < 1e-4:
            continue
        yaw = math.atan2(-dx, dy)
        p.box(((x0 + x1) / 2, (y0 + y1) / 2, z), (width, ln + width * 0.32, thickness), color,
              rot=(0, 0, yaw), bevel=thickness * 0.36, seg=1)


def ribs_dome(p, radius, height, color, ribs=12, segs=9, tube=0.12, top_angle=1.32, ring_at=(0.32, 0.56, 0.78), ring_tube=0.08):
    """穹顶骨架：经向肋条 + 纬向圆环（鸟笼/温室感）。"""
    def point(theta, phi):
        r = radius * math.cos(phi)
        return (r * math.cos(theta), r * math.sin(theta), height * math.sin(phi))

    for k in range(ribs):
        th = tau * k / ribs
        for s in range(segs):
            a = point(th, top_angle * s / segs)
            b = point(th, top_angle * (s + 1) / segs)
            p.cyl(a, b, tube, tube * 0.82, color, seg=5, caps=False)
    for f in ring_at:
        phi = math.asin(min(1.0, f))
        rr = radius * math.cos(phi)
        zz = height * math.sin(phi)
        p.torus((0, 0, zz), rr, ring_tube, color, normal=(0, 0, 1), major=36, minor=5)


def leaf_tree(p, x, y, height=5.0, crown=2.2, trunk="#8a6444", colors=("#4f9a4a", "#63b45a", "#3f8a44"), seed=1):
    import random
    rng=random.Random(seed)
    root=(x,y,0)
    fork=(x+rng.uniform(-.3,.3),y,height*.43)
    p.cyl(root,fork,.31,.17,trunk,seg=9)
    for i in range(7):
        a=i*2.4+seed
        r=crown*(.83-i*.115)
        tx,ty=x+r*math.cos(a),y+r*math.sin(a)
        z=height*(.62+i*.054)
        p.cyl(fork,(tx,ty,z),.105,.042,trunk,seg=6)
        p.ico((tx,ty,z),crown*.61,colors[i%3],scale=(1.18,1,.84),subdiv=2,jitter=.11,seed=i+seed)
        for j in range(3):
            b=a+2.1*j
            p.ico((tx+.56*crown*math.cos(b),ty+.56*crown*math.sin(b),z+.16*crown),
                  crown*.35,colors[(j+1)%3],scale=(1.1,.92,.9),subdiv=1,jitter=.08,seed=i+j)


def palm(p, x, y, height=5.2, lean=0.5, seed=1, trunk="#a07a52", leaf="#5fb86a"):
    import random

    rng = random.Random(seed)
    top = Vector((x + lean, y + rng.uniform(-0.3, 0.3), height))
    mid = Vector((x + lean * 0.35, y, height * 0.55))
    p.cyl((x, y, 0), tuple(mid), 0.3, 0.22, trunk, seg=7)
    p.cyl(tuple(mid), tuple(top), 0.22, 0.15, trunk, seg=7)
    for k in range(7):
        a = tau * k / 7 + rng.uniform(-0.2, 0.2)
        tip = top + Vector((math.cos(a) * 2.1, math.sin(a) * 2.1, -0.55))
        p.cyl(tuple(top), tuple(tip), 0.1, 0.02, leaf, seg=4, caps=False)
        p.sphere(((top.x + tip.x) / 2, (top.y + tip.y) / 2, top.z - 0.1), 0.42, leaf, scale=(1.9, 0.5, 0.16), rot=(0, 0, a), seg=6, rings=4)


def star(p, x, y, z, r, color, glow=True):
    """立体小星星（用两个叠加四棱锥近似，简化为发光球）。"""
    p.sphere((x, y, z), r, color, seg=8, rings=5, glow=glow)


def person(p, x, y, z, yaw, h=1.0, shirt="#b63824", pants="#26374c", skin="#ecb081", hair="#422821", sitting=False):
    """简化游客（用于看台观众）。"""
    c, s = math.cos(yaw), math.sin(yaw)

    def P(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, z + lz * h)

    if sitting:
        # Seated figures face local +Y. The neck, shoulders, hips and knees meet.
        p.cyl(P(0,0,.25),P(0,0,.68),.18*h,.22*h,shirt,seg=10)
        p.cyl(P(0,0,.62),P(0,0,.83),.103*h,.1*h,skin,seg=8)
        for side in (-1,1):
            x0=side*.108*h
            p.cyl(P(x0,0,.26),P(x0,.34,.25),.11*h,.09*h,pants,seg=7)
            p.cyl(P(x0,.34,.25),P(x0,.37,.035),.089*h,.064*h,pants,seg=7)
            p.cyl(P(side*.18,0,.62),P(side*.21,.085,.41),.083*h,.062*h,shirt,seg=7)
            p.cyl(P(side*.21,.085,.41),P(x0,.28,.35),.063*h,.05*h,skin,seg=7)
        p.sphere(P(0,0,.89),.206*h,skin,seg=10,rings=7)
        p.sphere(P(0,-.046,1),.222*h,hair,scale=(1,1,.78),seg=10,rings=7)
        return
    else:
        for side in (-1, 1):
            p.cyl(P(side * 0.11, 0, 0.05), P(side * 0.1, 0, 0.72), 0.075 * h, 0.09 * h, pants, seg=5)
        p.cyl(P(0, 0, 0.7), P(0, 0, 1.35), 0.22 * h, 0.25 * h, shirt, seg=7)
    p.sphere(P(0, 0, 1.54), 0.2 * h, skin, seg=8, rings=5)
    p.sphere(P(0, 0.02, 1.66), 0.21 * h, hair, scale=(1, 1, 0.72), seg=8, rings=5)