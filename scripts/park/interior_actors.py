"""欢乐天地：内部场景可动角色建模（全部在本地坐标系内建模，+Y 为前方，Z 向上）。

这些 Part 构建函数只负责几何与顶点色；对象命名、父子关系、机位与轨迹由
build_interiors.py 负责。所有角色最终在 Three.js 中以 -Z 为前进方向。
"""
import math
import random

from mathutils import Vector

tau = math.tau


def loft_body(p, profile, top, belly, mid=None, seg=18):
    """沿 +Y 放样的闭合鱼/兽体。profile: [(y, zc, rx, rz), ...]。"""
    rows = []
    for (y, zc, rx, rz) in profile:
        row = []
        for j in range(seg):
            th = tau * j / seg
            row.append(p.bm.verts.new((math.cos(th) * rx, y, zc + math.sin(th) * rz)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(seg):
            th = tau * (j + 0.5) / seg
            s = math.sin(th)
            col = top if s > 0.28 else (belly if s < -0.18 else (mid or top))
            f = p.bm.faces.new((a[j], b[j], b[(j + 1) % seg], a[(j + 1) % seg]))
            p.paint([f], col, smooth=True)
    p.paint([p.bm.faces.new(rows[0])], belly)
    p.paint([p.bm.faces.new(rows[-1][::-1])], top)


def _profile_at(profile, y):
    if y <= profile[0][0]:
        return profile[0][2], profile[0][3]
    if y >= profile[-1][0]:
        return profile[-1][2], profile[-1][3]
    for a, b in zip(profile, profile[1:]):
        if a[0] <= y <= b[0]:
            t = (y - a[0]) / max(1e-5, b[0] - a[0])
            return a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t
    return profile[-1][2], profile[-1][3]


# ---------------------------------------------------------------------------
# 海豚
# ---------------------------------------------------------------------------
DOLPHIN_PROFILE = [
    (-1.18, 0.02, 0.09, 0.12),
    (-0.90, 0.00, 0.24, 0.28),
    (-0.45, 0.00, 0.34, 0.37),
    (0.05, 0.00, 0.39, 0.41),
    (0.48, 0.02, 0.35, 0.37),
    (0.82, 0.07, 0.25, 0.27),
    (1.04, 0.03, 0.13, 0.13),
    (1.44, -0.02, 0.05, 0.06),
]


def _foil(p, stations, scale, color, dorsal=False):
    """Paired leading and trailing edges, varying thickness along the span."""
    rings=[]
    for span,lead,trail,lift,width in stations:
        row=[]
        for i in range(18):
            a=tau*i/18
            y=(lead+trail)/2+(lead-trail)*.5*math.cos(a)
            depth=lift+width*math.sin(a)
            q=(depth,y,span) if dorsal else (span,y,depth)
            row.append(p.bm.verts.new(tuple(v*scale for v in q)))
        if rings:
            prev=rings[-1]
            for j in range(18):
                loop=(prev[j-1],prev[j],row[j],row[j-1])
                reverse=dorsal or span<0
                p.paint([p.bm.faces.new(loop[::-1] if reverse else loop)],color,smooth=True)
        rings.append(row)
    p.paint([p.bm.faces.new(row[::-1] if reverse else row)],color,smooth=True)


def dolphin(p, scale=1.0):
    def S(x,y,z):
        return x*scale,y*scale,z*scale
    prof=[(-1.27,.016,.041,.044),(-1.15,.012,.069,.109),(-.92,.01,.118,.168),
          (-.72,.017,.174,.214),(-.45,.031,.251,.274),(-.12,.038,.301,.314),
          (.19,.032,.322,.327),(.48,.041,.303,.308),(.64,.05,.279,.28),
          (.8,.053,.239,.243),(.923,.052,.187,.181),(1,.018,.139,.125),
          (1.045,-.031,.114,.077),(1.28,-.046,.075,.057),(1.401,-.041,.042,.04),
          (1.436,-.04,.012,.016)]
    loft_body(p,[tuple(v*scale for v in row) for row in prof],"#355976","#dcebef","#79a4b7",seg=36)
    _foil(p,[(.28,.16,-.44,0,.066),(.38,.08,-.34,0,.044),(.51,-.03,-.258,0,.032),
             (.62,-.136,-.247,0,.02),(.694,-.254,-.28,0,.007)],scale,"#365772",True)
    p.sphere(S(0,.638,.328),.042*scale,"#1a3747",scale=(1,.62,.16))
    for side in (-1,1):
        _foil(p,[(side*x,a,b,h,w) for x,a,b,h,w in [
            (.185,.62,.29,-.127,.048),(.34,.47,.209,-.18,.039),
            (.485,.293,.102,-.226,.031),(.586,.114,.024,-.263,.017),(.625,.005,-.021,-.29,.006)]],scale,"#446581")
        _foil(p,[(side*x,a,b,h,w) for x,a,b,h,w in [
            (0,-1.06,-1.26,.016,.041),(.105,-1.061,-1.34,.013,.042),(.284,-1.116,-1.323,.021,.035),
            (.46,-1.22,-1.35,.032,.022),(.57,-1.361,-1.382,.049,.006)]],scale,"#365b78")
        p.sphere(S(side*.228,.827,.04),.045*scale,"#263c49",scale=(.63,1.47,1.05))
        p.sphere(S(side*.249,.839,.044),.032*scale,"#101824",scale=(.61,1,1))
        p.sphere(S(side*.267,.85,.058),.009*scale,"#ffffff",seg=9,rings=6)
        line=[(.204,.85,-.028),(.141,.984,-.063),(.115,1.045,-.052),(.075,1.28,-.058),(.038,1.41,-.046)]
        for l,r in zip(line,line[1:]):
            p.cyl(S(side*l[0],*l[1:]),S(side*r[0],*r[1:]),.009*scale,.007*scale,"#1c3e4d",seg=7)


# ---------------------------------------------------------------------------
# 白鲸（圆滚滚的白色身体 + 额隆 + 无背鳍）
# ---------------------------------------------------------------------------
# Stations along the spine: forward distance, half-width, crown and belly.
# The melon flows into a short upturned muzzle without a separate forehead mesh.
BELUGA_PROFILE = [
    (-1.46, .035, .08, -.015), (-1.31, .097, .112, -.086),
    (-1.08, .125, .11, -.192), (-.8, .20, .177, -.295),
    (-.48, .325, .31, -.39), (-.12, .432, .428, -.454),
    (.28, .486, .49, -.473), (.53, .51, .57, -.446),
    (.76, .556, .736, -.385), (.96, .554, .785, -.342),
    (1.12, .498, .748, -.258), (1.24, .413, .655, -.239),
    (1.325, .339, .515, -.207), (1.366, .303, .353, -.2),
    (1.397, .272, .236, -.183), (1.46, .216, .142, -.15),
    (1.51, .145, .094, -.115), (1.536, .076, .038, -.078),
    (1.544, .012, -.015, -.033),
]


def _beluga_sections():
    # Catmull-Rom interpolation keeps the head and tail smooth in close-ups.
    points = [Vector(row) for row in BELUGA_PROFILE]
    for i, b in enumerate(points[:-1]):
        a, c, d = points[max(0, i-1)], points[i+1], points[min(i+2, len(points)-1)]
        for j in range(3):
            t = j / 3
            yield b + .5*t*((c-a) + t*((2*a-5*b+4*c-d) + t*(3*(b-c)+d-a)))
    yield points[-1]


def beluga(p, scale=1.0):
    from park_lib import lin

    def S(x, y, z):
        return (x * scale, y * scale, z * scale)

    # Blend a warm ivory crown into pearly blue shadows and soft cheek colour.
    sections = list(_beluga_sections())
    start = len(p.bm.faces)
    loft_body(p, [(y, (top+base)/2, w, (top-base)/2) for y,w,top,base in sections],
              "#ffffff", "#ffffff", seg=40)
    ivory, blue, pink = map(lin, ("#fffaf1", "#b3cceb", "#ff9996"))
    for face in list(p.bm.faces)[start:]:
        for loop in face.loops:
            x,y,z = loop.vert.co / scale
            light = min(1, max(0, .64 + .93*z + .14*y))
            blush = .88*math.exp(-((y-1.09)/.122)**2 - ((z-.043)/.09)**2)
            rgb = [(lo+(hi-lo)*light)*(1-blush)+rose*blush for lo,hi,rose in zip(blue,ivory,pink)]
            loop[p.col] = (*rgb, 1)

    for side in (-1, 1):
        # Rounded paddles, swept back from the shoulders.
        _foil(p, [(side*x,a,b,h,w) for x,a,b,h,w in [
            (.29,.58,.065,-.132,.105),(.47,.54,.003,-.165,.107),
            (.595,.449,-.097,-.204,.09),(.72,.316,-.166,-.269,.068),
            (.813,.154,-.185,-.333,.051),(.864,.02,-.157,-.37,.035),
            (.882,-.063,-.107,-.381,.012)]], scale, "#deecff")
        # Two curved flukes share a narrow central notch.
        _foil(p, [(side*x,a,b,h,w) for x,a,b,h,w in [
            (0,-1.21,-1.46,.01,.066),(.102,-1.218,-1.535,.017,.072),
            (.26,-1.25,-1.584,.034,.065),(.42,-1.32,-1.594,.055,.05),
            (.56,-1.416,-1.62,.091,.033),(.642,-1.528,-1.632,.129,.019),
            (.667,-1.608,-1.628,.153,.005)]], scale, "#cfdef7")

        # Offset each layer along the cheek normal so both eyes read head-on.
        def eye(depth, lateral, z, size, color):
            x = .399 + .82*(.752*depth - .659*lateral)
            y = 1.177 + .82*(.659*depth + .752*lateral)
            p.sphere(S(side*x,y,.24+.82*(z-.22)), .82*scale, color, scale=size,
                     rot=(0,0,side*.72), seg=24, rings=16)
        eye(0,0,.222,(.073,.153,.169),"#7587a0")
        eye(.009,0,.215,(.075,.148,.16),"#fffefa")
        eye(.033,.02,.219,(.076,.126,.145),"#12223d")
        eye(.046,.024,.209,(.07,.115,.128),"#3683a3")
        eye(.056,.029,.23,(.066,.101,.113),"#10152c")
        eye(.117,.062,.281,(.018,.037,.039),"#ffffff")
        eye(.115,-.018,.195,(.011,.016,.016),"#caefff")

        # Trace a tapered smile along the actual curved surface, corner to lip.
        smile = []
        for y,w,top,base in sections:
            if y < 1.293:
                continue
            t = max(0, sections[-1][0]-y)/.251
            z = -.024 + .11*t**1.6
            x = w * math.sqrt(max(0,1-((2*z-top-base)/(top-base))**2))
            smile.append((S(side*x,y,z), (.011+.006*t)*scale))
        smile.append((S(0,1.544,-.024), .012*scale))
        for (a,r),(b,s) in zip(smile,smile[1:]):
            p.cyl(a,b,r,s,"#66384b",seg=8,caps=False)
            p.sphere(a,r,"#66384b",seg=8,rings=5)


# ---------------------------------------------------------------------------
# 海狮
# ---------------------------------------------------------------------------
SEA_LION_PROFILE = [
    (-1.0, 0.02, 0.1, 0.1),
    (-0.72, 0.0, 0.3, 0.28),
    (-0.2, 0.0, 0.43, 0.4),
    (0.25, 0.03, 0.45, 0.42),
    (0.62, 0.2, 0.29, 0.3),
    (0.88, 0.38, 0.23, 0.24),
    (1.08, 0.33, 0.16, 0.15),
    (1.22, 0.3, 0.08, 0.075),
]


def sea_lion(p, scale=1.0):
    def S(x, y, z):
        return (x * scale, y * scale, z * scale)

    prof = [(y * scale, zc * scale, rx * scale, rz * scale) for (y, zc, rx, rz) in SEA_LION_PROFILE]
    loft_body(p,prof,"#76452c","#b07c52",mid="#905c39",seg=28)
    for side in (-1,1):
        p.sphere(S(side*.212,.84,.502),.059*scale,"#603825",scale=(.65,.6,1.36))
        p.sphere(S(side*.178,.986,.432),.049*scale,"#201d23")
        p.sphere(S(side*.213,1.006,.45),.011*scale,"#fffefa",seg=8,rings=6)
        p.sphere(S(side*.083,1.156,.302),.112*scale,"#bb845d",scale=(.92,1.22,.78))
        for k in range(7):
            z=.259+.026*k
            p.cyl(S(side*.127,1.243,z),S(side*.325,1.328,z+.042-.012*k),.006*scale,.001*scale,"#ebd9bc",seg=5)
        _foil(p,[(side*x,a,b,h,w) for x,a,b,h,w in [
            (.29,.54,.13,-.04,.075),(.485,.443,.037,-.096,.072),
            (.637,.29,-.117,-.137,.056),(.757,.12,-.251,-.198,.036),(.797,-.18,-.28,-.268,.016)]],scale,"#573321")
        _foil(p,[(side*x,a,b,h,w) for x,a,b,h,w in [
            (.012,-.812,-1.31,-.018,.052),(.13,-.87,-1.38,-.032,.058),
            (.31,-1.04,-1.42,-.065,.039),(.421,-1.34,-1.45,-.073,.013)]],scale,"#633721")
    p.sphere(S(0,1.257,.364),.088*scale,"#291f21",scale=(1,.78,.77))


# ---------------------------------------------------------------------------
# 鲸鲨
# ---------------------------------------------------------------------------
WHALE_SHARK_PROFILE = [
    (-5.4, 0.0, 0.14, 0.36),
    (-5.0, 0.0, 0.34, 0.56),
    (-4.0, 0.0, 0.8, 0.84),
    (-2.6, 0.0, 1.25, 1.18),
    (-0.8, 0.0, 1.52, 1.38),
    (1.0, 0.0, 1.58, 1.34),
    (2.6, 0.0, 1.42, 1.12),
    (3.9, 0.0, 1.06, 0.8),
    (4.9, 0.0, 0.64, 0.46),
    (5.5, 0.0, 0.2, 0.18),
]


def whale_shark(p):
    top, belly, mid = "#2f6185", "#e2f0f2", "#3f7799"
    loft_body(p, WHALE_SHARK_PROFILE, top, belly, mid=mid, seg=24)
    # 白色斑点
    rng = random.Random(17)
    for side in (-1, 1):
        for k in range(30):
            y = rng.uniform(-4.6, 4.4)
            th = side * rng.uniform(0.15, 1.25)  # 0 水平，π/2 头顶
            rx, rz = _profile_at(WHALE_SHARK_PROFILE, y)
            x = math.cos(th) * rx * 1.012
            z = math.sin(th) * rz * 1.012
            r = rng.uniform(0.07, 0.14)
            p.sphere((x, y, z), r, "#eef8f8", scale=(1.0, rng.uniform(1.0, 1.6), 0.5), rot=(0, 0, 0), seg=6, rings=4)
        # 鳃裂
        for k in range(5):
            yy = 2.3 + k * 0.34
            rx, rz = _profile_at(WHALE_SHARK_PROFILE, yy)
            p.cyl((side * rx * 0.99, yy, -0.25), (side * rx * 0.99, yy + 0.07, 0.22), 0.035, 0.035, "#1d3d55", seg=5)
        # 眼睛
        p.sphere((side * 0.82, 4.72, 0.16), 0.09, "#0d1c2a", seg=7, rings=5)
        # 胸鳍（宽大）
        p.sphere((side * 2.05, 2.3, -0.72), 1.0, "#2c5a7c", scale=(1.5, 0.85, 0.14), rot=(0.1, side * 0.36, side * -0.42), seg=12, rings=7)
        # 嘴线
        p.cyl((side * 0.82, 4.95, -0.12), (side * 0.08, 5.55, -0.22), 0.05, 0.04, "#1d3d55", seg=5)
    # 背鳍
    p.sphere((0, 0.4, 1.62), 0.72, "#2a5779", scale=(0.2, 1.15, 1.25), rot=(0.3, 0, 0), seg=12, rings=7)
    # 尾鳍（竖直新月形）
    p.sphere((0, -5.7, 1.0), 0.85, "#2a5779", scale=(0.16, 0.72, 1.9), rot=(-0.35, 0, 0), seg=12, rings=7)
    p.sphere((0, -5.45, -0.5), 0.6, "#2a5779", scale=(0.14, 0.6, 1.2), rot=(-0.3, 0, 0), seg=10, rings=6)
    # 尾柄小鳍
    for side in (-1, 1):
        p.sphere((side * 0.3, -4.1, -0.2), 0.34, "#2c5a7c", scale=(1.0, 0.9, 0.14), rot=(0, 0, side * 0.5), seg=8, rings=5)


# ---------------------------------------------------------------------------
# 蝠鲼
# ---------------------------------------------------------------------------
def manta(p):
    dark, light, pale = "#1f3c58", "#2c5273", "#eef6f8"
    # 菱形双翼
    pts_top = [
        Vector((0, 1.0, 0.05)),
        Vector((-1.85, -0.05, 0.22)),
        Vector((-0.9, -0.42, 0.1)),
        Vector((0, -0.82, 0.02)),
        Vector((0.9, -0.42, 0.1)),
        Vector((1.85, -0.05, 0.22)),
    ]
    top_v = [p.bm.verts.new(q) for q in pts_top]
    bot_v = [p.bm.verts.new((q.x, q.y, q.z - 0.09)) for q in pts_top]
    center_t = p.bm.verts.new((0, 0.05, 0.16))
    center_b = p.bm.verts.new((0, 0.05, 0.02))
    faces = []
    for i in range(len(top_v)):
        a, b = top_v[i], top_v[(i + 1) % len(top_v)]
        faces.append(p.bm.faces.new((center_t, b, a)))
    p.paint(faces, dark, smooth=True)
    faces = []
    for i in range(len(bot_v)):
        a, b = bot_v[i], bot_v[(i + 1) % len(bot_v)]
        faces.append(p.bm.faces.new((center_b, a, b)))
    p.paint(faces, pale, smooth=True)
    edges = []
    for i in range(len(top_v)):
        a, b = top_v[i], top_v[(i + 1) % len(top_v)]
        a2, b2 = bot_v[i], bot_v[(i + 1) % len(top_v)]
        edges.append(p.bm.faces.new((a, b, b2, a2)))
    p.paint(edges, light, smooth=True)
    # 背上的浅色斑块
    for side in (-1, 1):
        p.sphere((side * 0.55, 0.2, 0.15), 0.2, "#6f97b8", scale=(1.2, 1.3, 0.12), seg=8, rings=5)
        # 头鳍
        p.sphere((side * 0.3, 0.95, 0.02), 0.14, dark, scale=(0.75, 1.5, 0.4), rot=(0.2, 0, side * -0.25), seg=8, rings=5)
        # 眼睛
        p.sphere((side * 0.22, 0.62, 0.11), 0.04, "#0c1420", seg=6, rings=4)
    p.sphere((0, 0.1, 0.16), 0.38, dark, scale=(0.9, 1.5, 0.36), seg=10, rings=6)
    # 细长尾
    p.cyl((0, -0.75, 0.02), (0, -2.5, 0.0), 0.055, 0.012, dark, seg=5)


# ---------------------------------------------------------------------------
# 海龟
# ---------------------------------------------------------------------------
def turtle(p):
    shell, rim, skin = "#4c7a43", "#c8b06a", "#74a95c"
    p.sphere((0, 0, 0.12), 0.62, shell, scale=(0.92, 1.15, 0.42), seg=14, rings=9)
    p.sphere((0, 0, 0.02), 0.64, rim, scale=(0.94, 1.16, 0.18), seg=14, rings=7)
    # 甲片纹路
    for ox, oy in [(-0.22, 0.28), (0.22, 0.28), (-0.26, -0.16), (0.26, -0.16), (0, 0.05)]:
        p.sphere((ox, oy, 0.34), 0.16, "#5e9152", scale=(1.0, 1.1, 0.2), seg=8, rings=5)
    p.sphere((0, 0.86, 0.12), 0.2, skin, scale=(0.9, 1.15, 0.8), seg=10, rings=7)
    p.sphere((0, 1.04, 0.16), 0.13, skin, scale=(0.9, 0.9, 0.8), seg=8, rings=6)
    for side in (-1, 1):
        p.sphere((side * 0.1, 0.94, 0.22), 0.035, "#182018", seg=6, rings=4)
        # 前鳍
        p.sphere((side * 0.78, 0.5, 0.06), 0.34, skin, scale=(1.15, 0.5, 0.14), rot=(0.15, side * 0.3, side * -0.5), seg=10, rings=6)
        # 后鳍
        p.sphere((side * 0.46, -0.74, 0.04), 0.22, skin, scale=(1.0, 0.7, 0.12), rot=(0, 0, side * 0.55), seg=8, rings=5)
    p.cyl((0, -0.72, 0.06), (0, -0.95, 0.04), 0.07, 0.03, skin, seg=6)


# ---------------------------------------------------------------------------
# 鱼群（合并为单个对象，整体游动）
# ---------------------------------------------------------------------------
def fish_school(p, colors, seed=1, count=18, span=(1.6, 1.1, 0.8)):
    rng = random.Random(seed)
    for i in range(count):
        ox = rng.uniform(-span[0], span[0])
        oy = rng.uniform(-span[1], span[1])
        oz = rng.uniform(-span[2], span[2])
        s = rng.uniform(0.16, 0.26)
        col = colors[i % len(colors)]
        yaw = rng.uniform(-0.35, 0.35)
        c, sn = math.cos(yaw), math.sin(yaw)
        p.ico((ox, oy, oz), s, col, scale=(0.55, 1.5, 0.85), rot=(0, 0, yaw), subdiv=1)
        p.sphere((ox - sn * 0 - 0.0, oy - s * 1.35, oz), s * 0.7, col, scale=(0.2, 0.75, 0.9), rot=(0, 0, yaw), seg=6, rings=4)
        p.sphere((ox + s * 0.35 * sn, oy + s * 0.9 * c, oz + s * 0.18), s * 0.22, "#12202c", seg=5, rings=3)


# ---------------------------------------------------------------------------
# 水母
# ---------------------------------------------------------------------------
def jelly(p, color="#ff9ecb"):
    p.sphere((0, 0, 0.32), 0.42, color, scale=(1.0, 1.0, 0.8), seg=12, rings=8, glow=True)
    p.sphere((0, 0, 0.16), 0.36, "#fff3f8", scale=(1.0, 1.0, 0.35), seg=10, rings=6)
    rng = random.Random(7)
    for k in range(7):
        a = tau * k / 7
        x, y = 0.22 * math.cos(a), 0.22 * math.sin(a)
        h = rng.uniform(0.55, 1.05)
        p.cyl((x, y, 0.12), (x * 1.6 + 0.06 * math.sin(k), y * 1.6, 0.12 - h), 0.035, 0.015, color, seg=4, caps=False)


# ---------------------------------------------------------------------------
# 鸟类：火烈鸟、孔雀、白鹭
# ---------------------------------------------------------------------------
def flamingo(p):
    pink, deep, leg = "#ff8fa3", "#ff6f8c", "#ff9aa8"
    for side in (-1, 1):
        p.cyl((side * 0.11, 0.0, 0.0), (side * 0.1, 0.02, 0.78), 0.035, 0.045, leg, seg=6)
        p.sphere((side * 0.1, 0.02, 0.78), 0.05, leg, seg=6, rings=4)
    p.sphere((0, 0, 0.98), 1.0, pink, scale=(0.24, 0.42, 0.3), seg=12, rings=8)
    p.sphere((0, -0.1, 1.0), 1.0, deep, scale=(0.2, 0.34, 0.24), rot=(0.2, 0, 0), seg=10, rings=6)
    p.cyl((0, 0.3, 1.08), (0, 0.44, 1.36), 0.075, 0.065, pink, seg=7)
    p.cyl((0, 0.44, 1.36), (0, 0.32, 1.62), 0.065, 0.06, pink, seg=7)
    p.cyl((0, 0.32, 1.62), (0, 0.48, 1.78), 0.06, 0.065, pink, seg=7)
    p.sphere((0, 0.5, 1.8), 0.1, pink, seg=9, rings=6)
    p.cyl((0, 0.57, 1.78), (0, 0.72, 1.64), 0.05, 0.028, "#fff0dc", seg=6)
    p.sphere((0, 0.72, 1.62), 0.034, "#2b2b3a", seg=6, rings=4)
    p.sphere((0.06, 0.54, 1.85), 0.02, "#20202b", seg=5, rings=3)
    p.sphere((-0.06, 0.54, 1.85), 0.02, "#20202b", seg=5, rings=3)
    p.sphere((0, -0.42, 0.96), 0.14, deep, scale=(0.5, 0.9, 0.5), rot=(0.4, 0, 0), seg=6, rings=4)


def egret(p):
    white, cream = "#fffdf6", "#ece5d6"
    for side in (-1, 1):
        p.cyl((side * 0.11, 0.0, 0.0), (side * 0.1, 0.02, 0.82), 0.035, 0.045, "#f2b347", seg=6)
    p.sphere((0, 0, 1.2), 1.0, white, scale=(0.3, 0.5, 0.36), seg=12, rings=8)
    p.sphere((0, -0.18, 1.24), 0.24, cream, scale=(0.85, 1.15, 0.3), rot=(0.35, 0, 0), seg=9, rings=5)
    p.cyl((0, 0.34, 1.4), (0, 0.48, 1.86), 0.07, 0.06, white, seg=7)
    p.cyl((0, 0.48, 1.86), (0, 0.36, 2.12), 0.06, 0.055, white, seg=7)
    p.sphere((0, 0.4, 2.2), 0.13, white, seg=9, rings=6)
    p.cyl((0, 0.48, 2.19), (0, 0.86, 2.08), 0.06, 0.015, "#ffb347", seg=6)
    p.sphere((0.065, 0.44, 2.27), 0.025, "#20202b", seg=5, rings=3)
    p.sphere((-0.065, 0.44, 2.27), 0.025, "#20202b", seg=5, rings=3)
    p.sphere((0, -0.42, 1.3), 0.12, cream, scale=(0.5, 0.95, 0.3), rot=(0.5, 0, 0), seg=6, rings=4)


def peacock(p):
    blue, deep, gold, green = "#2f6fd0", "#2558a8", "#ffd166", "#2fa36b"
    for side in (-1, 1):
        p.cyl((side * 0.1, 0.0, 0.0), (side * 0.09, 0.02, 0.62), 0.035, 0.04, "#d9b17a", seg=6)
    p.sphere((0, 0, 0.82), 1.0, blue, scale=(0.22, 0.36, 0.28), seg=12, rings=8)
    p.cyl((0, 0.24, 0.96), (0, 0.3, 1.32), 0.09, 0.075, blue, seg=7)
    p.sphere((0, 0.34, 1.42), 0.12, deep, seg=9, rings=6)
    p.cyl((0, 0.42, 1.41), (0, 0.56, 1.38), 0.045, 0.015, gold, seg=6)
    for k in range(3):
        a = (k - 1) * 0.4
        p.cyl((0, 0.34, 1.52), (math.sin(a) * 0.12, 0.34, 1.72), 0.014, 0.01, deep, seg=4)
        p.sphere((math.sin(a) * 0.12, 0.34, 1.74), 0.045, blue, seg=6, rings=4)
    # 开屏尾羽
    base = Vector((0, -0.24, 0.82))
    for k in range(11):
        a = (k - 5) * 0.19
        dx, dz = math.sin(a), math.cos(a)
        length = 1.5
        center = base + Vector((dx * length * 0.52, -0.3 - abs(math.sin(a)) * 0.18, dz * length * 0.52))
        p.sphere(tuple(center), 1.0, green if k % 2 == 0 else "#3bbf7d", scale=(0.13, 0.05, 0.78), rot=(0, a, 0), seg=8, rings=5)
        tip = base + Vector((dx * length * 0.95, -0.38, dz * length * 0.95))
        p.sphere(tuple(tip), 0.1, gold, scale=(1.0, 0.35, 1.0), seg=7, rings=5, glow=True)
        p.sphere(tuple(tip + Vector((0, 0.03, 0))), 0.055, blue, scale=(1.0, 0.4, 1.0), seg=6, rings=4)


# ---------------------------------------------------------------------------
# 飞鸟：身体 + 可独立拍动的左右翼
# ---------------------------------------------------------------------------
def macaw_body(p, palette=("#e8452f", "#2f7fd0", "#ffd166")):
    main, wingc, tailc = palette
    p.sphere((0, 0, 0), 1.0, main, scale=(0.15, 0.32, 0.17), seg=12, rings=8)
    p.sphere((0, 0.24, 0.1), 0.125, main, seg=10, rings=7)
    # 白色脸颊
    for side in (-1, 1):
        p.sphere((side * 0.075, 0.3, 0.1), 0.06, "#f8f2e8", scale=(0.45, 0.9, 0.9), seg=7, rings=5)
        p.sphere((side * 0.1, 0.33, 0.14), 0.022, "#1b1b24", seg=5, rings=3)
        p.sphere((side * 0.14, 0.02, 0.0), 0.12, wingc, scale=(0.45, 1.25, 0.7), rot=(0.2, 0, side * -0.2), seg=8, rings=5)
    # 大钩喙
    p.sphere((0, 0.38, 0.09), 0.07, "#2c2a33", scale=(0.75, 1.25, 1.15), seg=8, rings=5)
    p.sphere((0, 0.37, 0.03), 0.055, "#d9d2c4", scale=(0.7, 1.1, 0.75), seg=7, rings=4)
    # 长尾羽
    for k, col in enumerate([main, tailc, wingc]):
        x = (k - 1) * 0.055
        p.sphere((x, -0.58, 0.02 - k * 0.02), 1.0, col, scale=(0.045, 0.36, 0.035), rot=(0.16, 0, (k - 1) * 0.12), seg=6, rings=4)


def toucan_body(p, palette=("#23283a", "#ff9f2e")):
    main, beak = palette
    p.sphere((0, 0, 0), 1.0, main, scale=(0.15, 0.28, 0.17), seg=12, rings=8)
    p.sphere((0, 0.21, 0.1), 0.12, main, seg=10, rings=7)
    p.sphere((0, 0.2, 0.02), 0.1, "#f6efe0", scale=(0.85, 0.8, 0.7), seg=8, rings=5)
    # 巨大的喙
    p.cyl((0, 0.3, 0.11), (0, 0.68, 0.06), 0.095, 0.03, beak, seg=9)
    p.sphere((0, 0.68, 0.055), 0.04, "#2b2b33", seg=7, rings=4)
    p.cyl((0, 0.3, 0.06), (0, 0.6, 0.04), 0.05, 0.02, "#e57f1f", seg=7)
    for side in (-1, 1):
        p.sphere((side * 0.065, 0.26, 0.14), 0.035, "#8fd6ff", seg=6, rings=4)
        p.sphere((side * 0.07, 0.27, 0.14), 0.016, "#14141c", seg=5, rings=3)
        p.sphere((side * 0.14, 0.0, 0.0), 0.1, "#31384f", scale=(0.42, 1.2, 0.65), rot=(0.2, 0, side * -0.15), seg=8, rings=5)
    p.sphere((0, -0.5, 0.0), 1.0, "#1d2131", scale=(0.09, 0.32, 0.06), rot=(0.1, 0, 0), seg=7, rings=4)


def bird_wing(p, side, main, accent, span=0.5):
    """单侧翅膀：对象原点在肩部，几何沿 side*X 展开，Three 端绕 Z 轴拍动。"""
    s = span
    p.sphere((side * s * 0.42, -0.02, 0), 1.0, main, scale=(s * 0.55, 0.19, 0.05), rot=(0, 0, side * 0.16), seg=10, rings=5)
    p.sphere((side * s * 0.78, -0.07, 0.02), 1.0, accent, scale=(s * 0.34, 0.13, 0.04), rot=(0, 0, side * 0.34), seg=9, rings=4)
    p.sphere((side * s * 0.5, 0.1, 0.01), 1.0, accent, scale=(s * 0.3, 0.08, 0.035), rot=(0, 0, side * 0.1), seg=8, rings=4)


def lorikeet_body(p, palette=("#4fbf6a", "#ff8a3d", "#2f7fd0")):
    main, head, wingc = palette
    p.sphere((0, 0, 0), 1.0, main, scale=(0.09, 0.2, 0.1), seg=10, rings=7)
    p.sphere((0, 0.17, 0.06), 0.08, head, seg=9, rings=6)
    p.cyl((0, 0.22, 0.06), (0, 0.34, 0.04), 0.04, 0.015, "#ff9f2e", seg=6)
    for side in (-1, 1):
        p.sphere((side * 0.045, 0.2, 0.08), 0.018, "#15151c", seg=5, rings=3)
        p.sphere((side * 0.085, 0.0, 0.0), 0.075, wingc, scale=(0.45, 1.15, 0.6), seg=7, rings=4)
    p.sphere((0, -0.3, 0.0), 1.0, main, scale=(0.05, 0.2, 0.04), rot=(0.12, 0, 0), seg=6, rings=4)


# ---------------------------------------------------------------------------
# 旋转木马（本地原点 = 蹄下平台面，面朝 +Y）
# ---------------------------------------------------------------------------
def carousel_horse(p, color="#ff8a7a", saddle="#ffd166", mane="#fff3dc"):
    body = color
    # 躯干
    p.sphere((0, 0, 1.18), 1.0, body, scale=(0.4, 0.84, 0.47), seg=14, rings=9)
    # 胸与脖子
    p.sphere((0, 0.6, 1.36), 0.34, body, scale=(0.86, 0.86, 1.0), seg=12, rings=8)
    p.cyl((0, 0.68, 1.44), (0, 0.94, 2.04), 0.25, 0.2, body, seg=10)
    # 头
    p.sphere((0, 1.06, 2.14), 0.26, body, scale=(0.86, 1.22, 0.95), rot=(0.25, 0, 0), seg=12, rings=8)
    p.sphere((0, 1.32, 2.02), 0.15, body, scale=(0.92, 1.15, 0.86), seg=10, rings=7)
    p.sphere((0, 1.44, 1.98), 0.12, "#ffe6d0", scale=(0.95, 0.7, 0.72), seg=8, rings=6)
    # 耳朵
    for side in (-1, 1):
        p.cyl((side * 0.12, 0.98, 2.38), (side * 0.13, 0.96, 2.56), 0.055, 0.015, body, seg=6)
        # 眼睛
        p.sphere((side * 0.19, 1.16, 2.2), 0.045, "#2a2433", seg=7, rings=5)
        p.sphere((side * 0.2, 1.18, 2.22), 0.015, "#ffffff", seg=5, rings=3)
    # 鬃毛
    for k in range(5):
        t = k / 4
        p.sphere((0, 0.62 + 0.34 * t, 2.36 - 0.5 * t), 0.15, mane, scale=(0.55, 0.7, 0.85), rot=(0.3, 0, 0), seg=8, rings=5)
    # 尾巴
    p.cyl((0, -0.8, 1.24), (0, -1.12, 1.02), 0.15, 0.11, mane, seg=8)
    p.cyl((0, -1.12, 1.02), (0, -1.28, 0.62), 0.13, 0.06, mane, seg=8)
    # 四腿（前腿前伸、后腿后蹬）
    for side in (-1, 1):
        # 前腿
        p.cyl((side * 0.2, 0.5, 0.96), (side * 0.2, 0.88, 0.78), 0.13, 0.11, body, seg=8)
        p.cyl((side * 0.2, 0.88, 0.78), (side * 0.2, 1.08, 0.46), 0.105, 0.085, body, seg=8)
        p.sphere((side * 0.2, 1.08, 0.42), 0.1, "#4a3a35", scale=(0.9, 1.15, 0.85), seg=8, rings=6)
        # 后腿
        p.cyl((side * 0.2, -0.5, 0.96), (side * 0.2, -0.8, 0.68), 0.135, 0.11, body, seg=8)
        p.cyl((side * 0.2, -0.8, 0.68), (side * 0.2, -0.78, 0.26), 0.105, 0.085, body, seg=8)
        p.sphere((side * 0.2, -0.78, 0.22), 0.1, "#4a3a35", scale=(0.9, 1.15, 0.85), seg=8, rings=6)
    # 鞍垫与鞍座
    p.box((0, -0.06, 1.62), (0.78, 0.86, 0.1), saddle, bevel=0.08, seg=2)
    p.box((0, -0.04, 1.72), (0.58, 0.6, 0.14), "#fff3dc", bevel=0.1, seg=2)
    p.sphere((0, -0.32, 1.78), 0.13, saddle, scale=(1.4, 0.8, 0.9), seg=8, rings=6)
    p.sphere((0, 0.26, 1.8), 0.11, saddle, scale=(1.2, 0.7, 0.9), seg=8, rings=6)


# ---------------------------------------------------------------------------
# 牧场动物：羊驼、绵羊、小马、山羊、兔子、小鸭（本地原点在地面，面朝 +Y）
# ---------------------------------------------------------------------------
def alpaca(p, color="#f2e2c8", dark="#e0c9a8"):
    # 四条长腿
    for side in (-1, 1):
        for fy in (0.36, -0.34):
            p.cyl((side * 0.24, fy, 0.0), (side * 0.22, fy + 0.02, 0.68), 0.085, 0.1, "#d9b78f", seg=7)
            p.cyl((side * 0.24, fy, 0.0), (side * 0.24, fy, 0.08), 0.1, 0.105, "#6f5a4a", seg=7)
    # 蓬松的绒毛躯干
    p.sphere((0, 0, 1.06), 0.58, color, scale=(0.82, 1.22, 0.86), seg=14, rings=9)
    puffs = [(-0.32, 0.2, 1.34, 0.28), (0.3, 0.12, 1.36, 0.3), (0, -0.4, 1.28, 0.32), (-0.26, -0.32, 1.16, 0.28), (0.28, -0.34, 1.22, 0.28), (0, 0.42, 1.24, 0.3)]
    for k, (ox, oy, oz, r) in enumerate(puffs):
        p.sphere((ox, oy, oz), r, color if k % 2 else dark, scale=(0.9, 0.95, 0.8), seg=10, rings=6)
    # 长脖子
    p.cyl((0, 0.4, 1.24), (0, 0.56, 1.86), 0.22, 0.18, color, seg=10)
    p.sphere((0, 0.48, 1.56), 0.24, color, scale=(0.9, 1.0, 1.2), seg=10, rings=6)
    # 头
    p.sphere((0, 0.64, 1.98), 0.25, color, scale=(0.86, 1.05, 0.95), seg=12, rings=8)
    p.sphere((0, 0.86, 1.9), 0.15, "#fff4e6", scale=(0.88, 1.05, 0.82), seg=10, rings=6)
    p.sphere((0, 0.97, 1.92), 0.055, "#c98a86", scale=(1.1, 0.7, 0.8), seg=7, rings=4)
    for side in (-1, 1):
        p.cyl((side * 0.14, 0.58, 2.12), (side * 0.19, 0.54, 2.36), 0.065, 0.022, color, seg=6)
        p.sphere((side * 0.18, 0.8, 2.04), 0.042, "#2a2026", seg=7, rings=5)
    for ox in (-0.09, 0.09, 0):
        p.sphere((ox, 0.6, 2.2), 0.15, color, scale=(0.9, 0.9, 0.85), seg=8, rings=5)
    p.sphere((0, -0.68, 1.12), 0.19, color, seg=8, rings=5)


def sheep(p, wool="#fbf7ee", face="#4a4038"):
    for side in (-1, 1):
        for fy in (0.28, -0.26):
            p.cyl((side * 0.2, fy, 0.0), (side * 0.19, fy, 0.5), 0.075, 0.085, face, seg=6)
    p.sphere((0, 0, 0.78), 0.5, wool, scale=(0.9, 1.2, 0.82), seg=12, rings=8)
    puffs = [(-0.3, 0.2, 0.94, 0.28), (0.3, 0.18, 0.96, 0.27), (0, -0.4, 0.94, 0.3), (-0.3, -0.28, 0.84, 0.26), (0.3, -0.3, 0.86, 0.26), (0, 0.36, 0.9, 0.27), (0, 0, 1.14, 0.3)]
    for k, (ox, oy, oz, r) in enumerate(puffs):
        p.sphere((ox, oy, oz), r, wool if k % 2 == 0 else "#f2ecdf", seg=9, rings=6)
    p.sphere((0, 0.58, 0.9), 0.24, face, scale=(0.82, 1.0, 0.92), seg=10, rings=7)
    p.sphere((0, 0.76, 0.82), 0.13, "#6a5c50", scale=(0.8, 0.9, 0.8), seg=8, rings=5)
    p.sphere((0, 0.56, 1.08), 0.16, wool, scale=(1.1, 0.8, 0.6), seg=8, rings=5)
    for side in (-1, 1):
        p.sphere((side * 0.2, 0.56, 0.96), 0.09, face, scale=(0.5, 0.9, 0.6), seg=7, rings=4)
        p.sphere((side * 0.1, 0.74, 0.96), 0.032, "#1c1718", seg=6, rings=4)


def farm_pony(p, body="#b9794a", mane="#5a3a2a", saddle="#ffd166"):
    for side in (-1, 1):
        for fy in (0.42, -0.4):
            p.cyl((side * 0.24, fy, 0.0), (side * 0.22, fy, 0.68), 0.09, 0.11, body, seg=7)
            p.cyl((side * 0.24, fy, 0.0), (side * 0.24, fy, 0.08), 0.11, 0.115, "#4a3a35", seg=7)
    p.sphere((0, 0, 0.98), 0.5, body, scale=(0.78, 1.14, 0.86), seg=14, rings=9)
    p.cyl((0, 0.42, 1.16), (0, 0.68, 1.68), 0.24, 0.19, body, seg=10)
    p.sphere((0, 0.82, 1.8), 0.24, body, scale=(0.84, 1.12, 0.94), rot=(0.25, 0, 0), seg=12, rings=8)
    p.sphere((0, 1.04, 1.7), 0.14, "#e8d2b8", scale=(0.86, 1.0, 0.8), seg=8, rings=6)
    for side in (-1, 1):
        p.cyl((side * 0.12, 0.76, 2.0), (side * 0.13, 0.74, 2.18), 0.055, 0.02, body, seg=6)
        p.sphere((side * 0.17, 0.94, 1.86), 0.045, "#221a16", seg=7, rings=5)
    for k in range(4):
        t = k / 3
        p.sphere((0, 0.5 + 0.28 * t, 2.0 - 0.42 * t), 0.14, mane, scale=(0.55, 0.7, 0.9), rot=(0.3, 0, 0), seg=8, rings=5)
    p.cyl((0, -0.56, 1.06), (0, -0.82, 0.78), 0.12, 0.08, mane, seg=7)
    p.cyl((0, -0.82, 0.78), (0, -0.9, 0.42), 0.1, 0.04, mane, seg=7)
    p.box((0, -0.04, 1.34), (0.78, 0.82, 0.09), saddle, bevel=0.07, seg=1)
    p.box((0, -0.04, 1.42), (0.58, 0.56, 0.1), "#fff3dc", bevel=0.08, seg=1)


def goat(p, body="#eee7d8", horn="#b9a488"):
    for side in (-1, 1):
        for fy in (0.34, -0.32):
            p.cyl((side * 0.2, fy, 0.0), (side * 0.19, fy, 0.62), 0.075, 0.09, body, seg=7)
            p.cyl((side * 0.2, fy, 0.0), (side * 0.2, fy, 0.07), 0.095, 0.1, "#5a4a3c", seg=7)
    p.sphere((0, 0, 0.88), 0.46, body, scale=(0.74, 1.2, 0.84), seg=13, rings=8)
    p.cyl((0, 0.42, 1.02), (0, 0.56, 1.42), 0.2, 0.16, body, seg=9)
    p.sphere((0, 0.66, 1.48), 0.21, body, scale=(0.84, 1.06, 0.92), seg=11, rings=7)
    p.sphere((0, 0.84, 1.4), 0.11, "#f6efe2", scale=(0.82, 0.95, 0.8), seg=8, rings=5)
    p.sphere((0, 0.78, 1.26), 0.07, "#f2e9d8", scale=(0.7, 0.6, 1.4), seg=7, rings=5)
    for side in (-1, 1):
        p.cyl((side * 0.09, 0.6, 1.64), (side * 0.16, 0.44, 1.92), 0.05, 0.02, horn, seg=6)
        p.cyl((side * 0.16, 0.44, 1.92), (side * 0.26, 0.36, 1.98), 0.03, 0.012, horn, seg=6)
        p.sphere((side * 0.14, 0.78, 1.52), 0.036, "#221c1a", seg=6, rings=4)
        p.sphere((side * 0.24, 0.6, 1.5), 0.09, body, scale=(0.5, 0.8, 0.6), seg=7, rings=4)
    p.sphere((0, -0.54, 0.96), 0.12, body, scale=(0.7, 0.9, 0.8), seg=7, rings=5)


def rabbit(p, color="#f6f1e6", ear_in="#ffb8c4"):
    p.sphere((0, 0, 0.26), 0.26, color, scale=(0.88, 1.15, 0.9), seg=12, rings=8)
    p.sphere((0, 0.24, 0.46), 0.2, color, scale=(0.9, 1.0, 0.92), seg=11, rings=7)
    p.sphere((0, 0.42, 0.42), 0.09, "#ffffff", scale=(0.9, 0.9, 0.75), seg=8, rings=5)
    p.sphere((0, 0.49, 0.45), 0.03, "#ff8fa3", seg=6, rings=4)
    for side in (-1, 1):
        p.cyl((side * 0.08, 0.2, 0.58), (side * 0.12, 0.14, 0.98), 0.055, 0.03, color, seg=7)
        p.cyl((side * 0.08, 0.215, 0.6), (side * 0.115, 0.165, 0.92), 0.028, 0.014, ear_in, seg=5)
        p.sphere((side * 0.12, 0.36, 0.5), 0.032, "#261c1c", seg=6, rings=4)
        p.sphere((side * 0.15, -0.06, 0.12), 0.12, color, scale=(0.6, 1.0, 0.55), seg=8, rings=5)
        p.sphere((side * 0.09, 0.2, 0.1), 0.08, color, scale=(0.7, 1.1, 0.5), seg=7, rings=4)
    p.sphere((0, -0.3, 0.36), 0.11, "#fffaf2", seg=8, rings=5)


def duck(p, body="#ffd85e", wing="#ffbf3d"):
    p.sphere((0, 0, 0.24), 0.24, body, scale=(1.0, 1.25, 0.85), seg=12, rings=8)
    p.sphere((0, 0.18, 0.48), 0.15, body, seg=10, rings=7)
    p.sphere((0, 0.34, 0.46), 0.06, "#ff9f2e", scale=(0.85, 1.25, 0.55), seg=7, rings=4)
    p.sphere((0, 0.42, 0.45), 0.035, "#ff7a1f", scale=(0.9, 0.7, 0.5), seg=6, rings=4)
    for side in (-1, 1):
        p.sphere((side * 0.08, 0.26, 0.55), 0.026, "#1c1814", seg=6, rings=4)
        p.sphere((side * 0.23, -0.02, 0.26), 0.15, wing, scale=(0.35, 1.1, 0.65), seg=8, rings=5)
    p.sphere((0, -0.28, 0.32), 0.1, body, scale=(0.7, 1.0, 0.7), rot=(-0.5, 0, 0), seg=7, rings=4)
    for side in (-1, 1):
        p.cyl((side * 0.08, 0, 0.02), (side * 0.08, 0.02, 0.1), 0.03, 0.035, "#ff9f2e", seg=5)