"""欢乐天地 3D 乐园：Blender(bpy) 建模公共库。

坐标约定：Blender 中 X 向东、Y 向北、Z 向上；导出为 +Y Up 的 glTF 后，
Three.js 中 x = bx、y = bz、z = -by。需要跨端传递的点（轨道、散布物）
统一以 Three.js 坐标写入 extras。

所有静态模型使用同一份顶点色材质（ParkMat），发光部件使用 ParkGlow，
避免运行时创建大量材质实例，也方便 Three.js 端统一调光。
"""
import bpy
import bmesh
import json
import math
import os
from mathutils import Euler, Matrix, Vector


# ---------------------------------------------------------------------------
# 颜色
# ---------------------------------------------------------------------------
def _srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


_COLOR_CACHE = {}


def lin(hex_color):
    key = hex_color.lower()
    if key in _COLOR_CACHE:
        return _COLOR_CACHE[key]
    h = key.lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    val = (_srgb_to_linear(r), _srgb_to_linear(g), _srgb_to_linear(b))
    _COLOR_CACHE[key] = val
    return val


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_materials():
    if "ParkMat" in bpy.data.materials:
        return bpy.data.materials["ParkMat"], bpy.data.materials["ParkGlow"]
    mat = bpy.data.materials.new("ParkMat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.86
    bsdf.inputs["Metallic"].default_value = 0.0
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    mat.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])

    glow = bpy.data.materials.new("ParkGlow")
    glow.use_nodes = True
    gnodes = glow.node_tree.nodes
    gbsdf = gnodes.get("Principled BSDF")
    gbsdf.inputs["Roughness"].default_value = 0.45
    gattr = gnodes.new("ShaderNodeVertexColor")
    gattr.layer_name = "Col"
    glow.node_tree.links.new(gattr.outputs["Color"], gbsdf.inputs["Base Color"])
    if "Emission Color" in gbsdf.inputs:
        glow.node_tree.links.new(gattr.outputs["Color"], gbsdf.inputs["Emission Color"])
        gbsdf.inputs["Emission Strength"].default_value = 2.2
    return mat, glow


# ---------------------------------------------------------------------------
# 几何构建器：一个 Part 合并成一个网格对象，减少 draw call
# ---------------------------------------------------------------------------
class Part:
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new("Col")

    # -- 内部工具 ----------------------------------------------------------
    @staticmethod
    def _faces_from_verts(verts):
        faces = set()
        for v in verts:
            if v.is_valid:
                faces.update(v.link_faces)
        return list(faces)

    def paint(self, faces, color, glow=False, smooth=None):
        rgb = lin(color)
        rgba = (rgb[0], rgb[1], rgb[2], 1.0)
        for f in faces:
            if not f.is_valid:
                continue
            f.material_index = 1 if glow else 0
            if smooth is not None:
                f.smooth = smooth
            for loop in f.loops:
                loop[self.col] = rgba
        return faces

    @staticmethod
    def _trs(center, size=(1, 1, 1), rot=(0, 0, 0)):
        return (
            Matrix.Translation(Vector(center))
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        )

    # -- 基础体 ------------------------------------------------------------
    def box(self, center, size, color, rot=(0, 0, 0), bevel=0.0, seg=2, glow=False):
        mat = self._trs(center, size, rot)
        ret = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = ret["verts"]
        if bevel > 0:
            edges = list({e for v in verts for e in v.link_edges})
            res = bmesh.ops.bevel(
                self.bm,
                geom=edges,
                offset=bevel,
                segments=seg,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
            verts = list(verts) + list(res.get("verts", []))
        faces = self._faces_from_verts(verts)
        return self.paint(faces, color, glow=glow)

    def sphere(self, center, radius, color, scale=(1, 1, 1), rot=(0, 0, 0), seg=16, rings=10, glow=False, smooth=True):
        size = (radius * scale[0], radius * scale[1], radius * scale[2])
        mat = self._trs(center, size, rot)
        ret = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0, matrix=mat)
        return self.paint(self._faces_from_verts(ret["verts"]), color, glow=glow, smooth=smooth)

    def ico(self, center, radius, color, scale=(1, 1, 1), rot=(0, 0, 0), subdiv=2, jitter=0.0, seed=0, glow=False, smooth=True):
        size = (radius * scale[0], radius * scale[1], radius * scale[2])
        mat = self._trs(center, size, rot)
        ret = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=1.0, matrix=mat)
        verts = ret["verts"]
        if jitter > 0:
            import random

            rng = random.Random(seed)
            center_v = Vector(center)
            for v in verts:
                n = (v.co - center_v)
                if n.length > 1e-5:
                    v.co += n.normalized() * rng.uniform(-jitter, jitter) * radius
        faces = self._faces_from_verts(verts)
        return self.paint(faces, color, glow=glow, smooth=smooth)

    def cyl(self, p1, p2, r1, r2, color, seg=14, caps=True, glow=False, smooth=True):
        p1 = Vector(p1)
        p2 = Vector(p2)
        d = p2 - p1
        length = d.length
        if length < 1e-5:
            return []
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        mat = Matrix.Translation((p1 + p2) * 0.5) @ q.to_matrix().to_4x4()
        ret = bmesh.ops.create_cone(
            self.bm,
            cap_ends=caps,
            cap_tris=False,
            segments=seg,
            radius1=r1,
            radius2=r2,
            depth=length,
            matrix=mat,
        )
        faces = self._faces_from_verts(ret["verts"])
        rgb = lin(color)
        rgba = (rgb[0], rgb[1], rgb[2], 1.0)
        for f in faces:
            f.material_index = 1 if glow else 0
            # 侧面为四边形，端盖为多边形
            f.smooth = smooth and len(f.verts) == 4
            for loop in f.loops:
                loop[self.col] = rgba
        return faces

    def torus(self, center, R, r, color, normal=(0, 0, 1), major=36, minor=8, glow=False, arc=math.tau, start=0.0, smooth=True, scale=(1, 1, 1)):
        c = Vector(center)
        n = Vector(normal).normalized()
        helper = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
        u = helper.cross(n).normalized()
        v = n.cross(u).normalized()
        closed = abs(arc - math.tau) < 1e-4
        rings = []
        for i in range(major):
            theta = start + arc * i / major
            ring = []
            for j in range(minor):
                phi = math.tau * j / minor
                rr = R + r * math.cos(phi)
                local = (u * (rr * math.cos(theta)) + v * (rr * math.sin(theta))) * 1.0
                local = Vector((local.x * scale[0], local.y * scale[1], local.z * scale[2]))
                local += n * (r * math.sin(phi))
                ring.append(self.bm.verts.new(c + local))
            rings.append(ring)
        faces = []
        count = len(rings)
        for i in range(count if closed else count - 1):
            a = rings[i]
            b = rings[(i + 1) % count]
            for j in range(minor):
                j2 = (j + 1) % minor
                try:
                    faces.append(self.bm.faces.new((a[j], b[j], b[j2], a[j2])))
                except ValueError:
                    pass
        return self.paint(faces, color, glow=glow, smooth=smooth)

    def ribbon(self, pts, width, color, zfunc=None, offset=0.07, crown=0.1, glow=False, smooth=True):
        """沿折线生成贴地带状路面；zfunc(x,y) 用于贴合地形。"""
        if len(pts) < 2:
            return []
        pts = [Vector((p[0], p[1], 0.0)) for p in pts]
        rows = []
        n = len(pts)
        loop = (pts[0] - pts[-1]).length < 1e-3
        for i, p in enumerate(pts):
            prev_p = pts[(i - 1) % n] if (loop or i > 0) else p
            next_p = pts[(i + 1) % n] if (loop or i < n - 1) else p
            t = (next_p - prev_p)
            if t.length < 1e-6:
                t = Vector((1, 0, 0))
            t.normalize()
            perp = Vector((-t.y, t.x, 0.0))
            h = (zfunc(p.x, p.y) if zfunc else 0.0) + offset
            left = p + perp * (width * 0.5)
            right = p - perp * (width * 0.5)
            mid = p.copy()
            row = [
                self.bm.verts.new((left.x, left.y, (zfunc(left.x, left.y) if zfunc else 0.0) + offset)),
                self.bm.verts.new((mid.x, mid.y, h + crown)),
                self.bm.verts.new((right.x, right.y, (zfunc(right.x, right.y) if zfunc else 0.0) + offset)),
            ]
            rows.append(row)
        faces = []
        for i in range(n - 1):
            a, b = rows[i], rows[i + 1]
            for j in range(2):
                try:
                    faces.append(self.bm.faces.new((a[j], b[j], b[j + 1], a[j + 1])))
                except ValueError:
                    pass
        return self.paint(faces, color, glow=glow, smooth=smooth)

    def disc(self, center, radius, thickness, color, seg=28, glow=False):
        cx, cy, cz = center
        return self.cyl((cx, cy, cz), (cx, cy, cz + thickness), radius, radius, color, seg=seg, glow=glow)

    # -- 完成 --------------------------------------------------------------
    def to_object(self, name, props=None):
        mat, glow = get_materials()
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        me.materials.append(mat)
        me.materials.append(glow)
        if "Col" in me.color_attributes:
            me.color_attributes.active_color = me.color_attributes["Col"]
            idx = list(me.color_attributes).index(me.color_attributes["Col"])
            me.color_attributes.active_color_index = idx
            me.color_attributes.render_color_index = idx
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        for k, v in (props or {}).items():
            ob[k] = v
        return ob


# ---------------------------------------------------------------------------
# 曲线 / 场景辅助
# ---------------------------------------------------------------------------
def catmull_rom(points, samples=12, closed=True, alpha=0.5):
    pts = [Vector(p) for p in points]
    n = len(pts)
    out = []
    segs = n if closed else n - 1
    for i in range(segs):
        p0 = pts[(i - 1) % n] if closed else pts[max(i - 1, 0)]
        p1 = pts[i % n]
        p2 = pts[(i + 1) % n] if closed else pts[min(i + 1, n - 1)]
        p3 = pts[(i + 2) % n] if closed else pts[min(i + 2, n - 1)]

        def tj(ti, pa, pb):
            return ti + max((pb - pa).length, 1e-4) ** alpha

        t0 = 0.0
        t1 = tj(t0, p0, p1)
        t2 = tj(t1, p1, p2)
        t3 = tj(t2, p2, p3)
        for s in range(samples):
            t = t1 + (t2 - t1) * s / samples
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            c = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2
            out.append(c)
    if not closed:
        out.append(pts[-1])
    return out


def to_three(p):
    """Blender 坐标 → Three.js 坐标（+Y Up）。"""
    return [round(p[0], 3), round(p[2], 3), round(-p[1], 3)]


def add_empty(name, location, props=None):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = "PLAIN_AXES"
    ob.empty_display_size = 1.5
    ob.location = Vector(location)
    bpy.context.collection.objects.link(ob)
    for k, v in (props or {}).items():
        ob[k] = v
    return ob


def export_glb(filepath, draco=True):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    kwargs = dict(
        filepath=filepath,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_extras=True,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
    )
    if draco:
        kwargs.update(
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
        )
    bpy.ops.export_scene.gltf(**kwargs)
    size = os.path.getsize(filepath)
    print(f"[park] exported {filepath} ({size / 1024:.1f} KB)")