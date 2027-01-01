"""欢乐天地 · 风格化树木生成公共库（Blender bmesh）。

约定与 scripts/park/park_lib.py 一致：Blender 中 X 向东、Y 向北、Z 向上，导出 +Y Up 的 glTF。
顶点属性：
- Col（顶点色，线性）→ COLOR_0
- UVMap → TEXCOORD_0（树皮按长度平铺；叶片卡片指向叶簇图集）
- UV2 → TEXCOORD_1（x = flex 随风摆动权重，y = phase 相位）
法线全部自定义：树皮用径向法线，叶片卡片用「球面法线」，让树冠有体积感而不是纸片。
"""
import math

import bmesh
import bpy
from mathutils import Vector

tau = math.tau


def lin(hex_color):
    """sRGB 十六进制 → 线性 RGB。"""
    h = hex_color.lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def ramp(stops, t):
    """stops: [(位置, 颜色)] 升序；返回插值颜色。"""
    t = max(0.0, min(1.0, t))
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        if t <= p1:
            return mix(c0, c1, (t - p0) / (p1 - p0) if p1 > p0 else 0.0)
    return stops[-1][1]


def scale_color(c, k):
    return tuple(min(1.0, max(0.0, v * k)) for v in c)


def catmull(points, samples):
    """均匀 Catmull-Rom 采样：points 为 Vector 列表，返回 samples 个平滑点。"""
    pts = [points[0]] + list(points) + [points[-1]]
    segs = len(points) - 1
    out = []
    for s in range(samples):
        u = s / (samples - 1) * segs
        i = min(int(u), segs - 1)
        t = u - i
        p0, p1, p2, p3 = pts[i], pts[i + 1], pts[i + 2], pts[i + 3]
        out.append(
            0.5
            * (
                (2 * p1)
                + (-p0 + p2) * t
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3
            )
        )
    return out


class Builder:
    """bmesh 构建器：顶点色 + 两套 UV + 自定义法线。"""

    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new("Col")
        self.uv0 = self.bm.loops.layers.uv.new("UVMap")
        self.uv1 = self.bm.loops.layers.uv.new("UV2")
        self.vn = self.bm.verts.layers.float_vector.new("nrm")
        self.normals = []

    def vert(self, co, normal):
        v = self.bm.verts.new(co)
        n = Vector(normal).normalized()
        v[self.vn] = n
        self.normals.append(n)
        return v

    def face(self, items, mat=0):
        """items: [(vert, 颜色, uv0, uv1)]；按自定义法线自动校正绕序。"""
        f = self.bm.faces.new([it[0] for it in items])
        f.normal_update()
        want = Vector((0.0, 0.0, 0.0))
        for it in items:
            want += Vector(it[0][self.vn])
        if f.normal.dot(want) < 0:
            f.normal_flip()
            # BMesh 翻面会保留起始点，按顶点重新对应 UV 和颜色。
            by_vertex = {item[0]: item for item in items}
            items = [by_vertex[loop.vert] for loop in f.loops]
        f.material_index = mat
        f.smooth = True
        for loop, (_, c, u0, u1) in zip(f.loops, items):
            loop[self.col] = (c[0], c[1], c[2], 1.0)
            loop[self.uv0].uv = u0
            loop[self.uv1].uv = u1
        return f

    def triangles(self):
        return sum(len(f.verts) - 2 for f in self.bm.faces)

    def to_object(self, name, materials):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        assert len(me.vertices) == len(self.normals), (len(me.vertices), len(self.normals))
        for m in materials:
            me.materials.append(m)
        me.color_attributes.active_color = me.color_attributes["Col"]
        me.color_attributes.render_color_index = me.color_attributes.find("Col")
        me.normals_split_custom_set_from_vertices([tuple(n) for n in self.normals])
        obj = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def sweep(b, pts, radii, sides, color_at, flex_at, phase, mat=0, v_scale=0.45, cap=True, shade=None):
    """沿中心线扫出变截面枝干（平行输运标架，避免扭转）。
    shade(j, i) 可选：按环向/轴向返回明暗系数，用来刻纵向树皮条纹。"""
    n = len(pts)
    tangents = [(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(n)]
    t0 = tangents[0]
    ref = Vector((0.0, 0.0, 1.0)) if abs(t0.z) < 0.9 else Vector((1.0, 0.0, 0.0))
    u = t0.cross(ref).normalized()
    rings = []
    length = 0.0
    for i in range(n):
        t = tangents[i]
        u = (u - t * u.dot(t)).normalized()
        v = t.cross(u).normalized()
        if i:
            length += (pts[i] - pts[i - 1]).length
        ring = []
        for j in range(sides):
            a = tau * j / sides
            d = math.cos(a) * u + math.sin(a) * v
            co = pts[i] + d * radii[i]
            k = shade(j, i) if shade else 1.0
            ring.append((b.vert(co, d), scale_color(color_at(co), k), (j / sides, length * v_scale), (flex_at(co), phase)))
        rings.append(ring)
    for i in range(n - 1):
        for j in range(sides):
            j2 = (j + 1) % sides
            a0, a1 = rings[i][j], rings[i][j2]
            c0, c1 = rings[i + 1][j2], rings[i + 1][j]
            # 环向接缝处 UV 回绕，避免贴图拉伸
            a1 = (a1[0], a1[1], ((j + 1) / sides, a1[2][1]), a1[3])
            c0 = (c0[0], c0[1], ((j + 1) / sides, c0[2][1]), c0[3])
            b.face([a0, a1, c0, c1], mat)
    if cap:
        tip = pts[-1]
        tv = b.vert(tip + tangents[-1] * radii[-1] * 0.6, tangents[-1])
        for j in range(sides):
            j2 = (j + 1) % sides
            a0, a1 = rings[-1][j], rings[-1][j2]
            a1 = (a1[0], a1[1], ((j + 1) / sides, a1[2][1]), a1[3])
            b.face(
                [
                    a0,
                    a1,
                    (tv, color_at(tip), (0.5, length * v_scale), (flex_at(tip), phase)),
                ],
                mat,
            )


def card(b, base, right, up, w, h, rect, color_at, normal_at, flex, phase, mat=1):
    """叶簇卡片：底边中点贴在枝梢，向上/向外展开；rect = 图集内的 (u0, v0, u1, v1)。"""
    hw = w * 0.5
    u0, v0, u1, v1 = rect
    corners = [
        (-hw, 0.0, (u0, v0)),
        (hw, 0.0, (u1, v0)),
        (hw, h, (u1, v1)),
        (-hw, h, (u0, v1)),
    ]
    items = []
    for sx, sy, uv in corners:
        co = base + right * sx + up * sy
        items.append((b.vert(co, normal_at(co)), color_at(co), uv, (flex, phase)))
    b.face(items, mat)


def make_material(name, emission=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    vc = nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    if emission:
        shader = nodes.new("ShaderNodeEmission")
        links.new(vc.outputs["Color"], shader.inputs["Color"])
    else:
        shader = nodes.new("ShaderNodeBsdfPrincipled")
        shader.inputs["Roughness"].default_value = 0.9
        shader.inputs["Metallic"].default_value = 0.0
        links.new(vc.outputs["Color"], shader.inputs["Base Color"])
    links.new(shader.outputs[0], out.inputs["Surface"])
    return mat


def export_glb(path, obj, draco=True):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_normals=True,
        export_texcoords=True,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=draco,
        export_draco_mesh_compression_level=6,
    )


def blob(b, center, radii, segs, rings, rng, color_at, normal_at, flex_at, phase, mat=1, noise=0.16, profile=None, deform=None):
    """不规则椭球实体：树冠的主体。带低频噪声位移，法线取球面法线，明暗柔和不生硬。
    树冠因此有真正的厚度，侧面看不再是纸片。"""
    ph = [rng.uniform(0.0, tau) for _ in range(4)]
    row_co = []
    for j in range(rings + 1):
        phi = math.pi * j / rings
        row = []
        for i in range(segs):
            theta = tau * i / segs
            d = Vector((math.sin(phi) * math.cos(theta), math.sin(phi) * math.sin(theta), math.cos(phi)))
            k = 1.0 + noise * math.sin(phi) * (
                0.6 * math.sin(3 * theta + ph[0]) * math.sin(2 * phi + ph[1])
                + 0.4 * math.sin(5 * theta + ph[2]) * math.sin(4 * phi + ph[3])
            )
            if profile:
                k *= profile(d)
            offset = Vector((d.x * radii[0] * k, d.y * radii[1] * k, d.z * radii[2] * k))
            row.append(center + (deform(offset, d) if deform else offset))
        row_co.append(row)

    def item(co, u, v):
        return (b.vert(co, normal_at(co)), color_at(co), (u, v), (flex_at(co), phase))

    first_face = len(b.bm.faces)
    top = item(row_co[0][0], 0.5, 0.0)
    bottom = item(row_co[rings][0], 0.5, 1.0)
    band = [[item(row_co[j][i], i / segs, j / rings) for i in range(segs)] for j in range(1, rings)]
    for i in range(segs):
        i2 = (i + 1) % segs
        b.face([top, band[0][i], band[0][i2]], mat)
        b.face([bottom, band[-1][i2], band[-1][i]], mat)
    for j in range(len(band) - 1):
        for i in range(segs):
            i2 = (i + 1) % segs
            b.face([band[j][i], band[j + 1][i], band[j + 1][i2], band[j][i2]], mat)


    # 保存这一冠团的实际表面，供花朵和叶簇定位。避免把同心椭球误当成起伏的树冠。
    from mathutils.bvhtree import BVHTree
    b.bm.faces.ensure_lookup_table()
    faces = [b.bm.faces[i] for i in range(first_face, len(b.bm.faces))]
    verts = list(dict.fromkeys(v for face in faces for v in face.verts))
    index = {v: i for i, v in enumerate(verts)}
    return BVHTree.FromPolygons([v.co for v in verts], [[index[v] for v in f.verts] for f in faces])


def curved_card(b, center, right, up, w, h, bulge, rect, color_at, normal_at, flex, phase, mat=1, nu=2, nv=2):
    """有弧度的叶簇曲面片：中心向外隆起，侧面看有厚度而不是一张纸。"""
    normal = right.cross(up).normalized()
    u0, v0, u1, v1 = rect
    grid = []
    for j in range(nv + 1):
        v = j / nv
        row = []
        for i in range(nu + 1):
            u = i / nu
            du, dv = u - 0.5, v - 0.5
            k = bulge * max(0.0, 1.0 - 4.0 * (du * du + dv * dv))
            co = center + right * (du * w) + up * (dv * h) + normal * k
            uv = (u0 + (u1 - u0) * u, v0 + (v1 - v0) * v)
            row.append((b.vert(co, normal_at(co)), color_at(co), uv, (flex, phase)))
        grid.append(row)
    for j in range(nv):
        for i in range(nu):
            b.face([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]], mat)


def leaf_blade(b, base, direction, side, length, width, curl, ridge, rect, color_at, normal_at, flex, phase, mat=1):
    """独立小叶片：基部窄、中部宽、叶尖收拢；中脉处沿法线抬起成屋脊，叶尖按 curl 弯折。
    三列两段共 8 个三角形，单片叶子自身就有弧度与厚度。"""
    u0, v0, u1, v1 = rect
    normal = direction.cross(side).normalized()
    profile = ((0.0, 0.16), (0.45, 1.0), (1.0, 0.06))
    rows = []
    for v, widen in profile:
        row = []
        for k, sx in enumerate((-0.5, 0.0, 0.5)):
            lift = ridge * width if k == 1 else 0.0
            co = (
                base
                + direction * (length * v)
                + side * (sx * width * widen)
                + normal * (lift + curl * length * v * v)
            )
            uv = (u0 + (u1 - u0) * (sx + 0.5), v0 + (v1 - v0) * v)
            row.append((b.vert(co, normal_at(co)), color_at(co), uv, (flex, phase)))
        rows.append(row)
    for j in range(len(rows) - 1):
        for i in range(2):
            b.face([rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]], mat)


def _frame(axis):
    axis = axis.normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(axis.z) < 0.9 else Vector((1.0, 0.0, 0.0))
    t1 = axis.cross(ref).normalized()
    t2 = axis.cross(t1).normalized()
    return axis, t1, t2


def flower(b, center, normal, size, rng, petal, core, normal_at, flex, phase, mat=1, petals=5):
    """立体小花：五片花瓣呈碗状向外展开 + 中心花蕊。纯顶点色，不依赖贴图，
    所以近看是真的有花瓣形状的花，而不是把叶子染成粉色。"""
    axis, t1, t2 = _frame(normal)
    for i in range(petals):
        a = tau * i / petals + rng.uniform(-0.18, 0.18)
        d = t1 * math.cos(a) + t2 * math.sin(a)
        side = axis.cross(d)
        lift = size * rng.uniform(0.22, 0.36)
        width = size * rng.uniform(0.34, 0.42)
        pts = [
            center + d * (size * 0.1),
            center + d * (size * 0.56) + side * width + axis * (lift * 0.55),
            center + d * (0.93 * size) + side * width * 0.66 + axis * lift,
            center + d * (0.93 * size) - side * width * 0.66 + axis * lift,
            center + d * (size * 0.56) - side * width + axis * (lift * 0.55),
        ]
        col = scale_color(petal, rng.uniform(0.9, 1.06))
        b.face([(b.vert(p, normal_at(p)), col, (0.5, 0.5), (flex, phase)) for p in pts], mat)
    tip = center + axis * (size * 0.36)
    tv = (b.vert(tip, normal_at(tip)), core, (0.5, 0.5), (flex, phase))
    ring = [
        (b.vert(center + (t1 * math.cos(tau * k / 4) + t2 * math.sin(tau * k / 4)) * (size * 0.2), normal_at(center)), core, (0.5, 0.5), (flex, phase))
        for k in range(4)
    ]
    for k in range(4):
        b.face([ring[k], ring[(k + 1) % 4], tv], mat)


def bud(b, center, normal, size, color, normal_at, flex, phase, mat=1):
    """花苞：朝外的小四棱锥，颜色比花瓣深一档。"""
    axis, t1, t2 = _frame(normal)
    tip = center + axis * (size * 1.5)
    tv = (b.vert(tip, normal_at(tip)), color, (0.5, 0.5), (flex, phase))
    ring = [
        (b.vert(center + (t1 * math.cos(tau * k / 4) + t2 * math.sin(tau * k / 4)) * (size * 0.55), normal_at(center)), color, (0.5, 0.5), (flex, phase))
        for k in range(4)
    ]
    for k in range(4):
        b.face([ring[k], ring[(k + 1) % 4], tv], mat)
