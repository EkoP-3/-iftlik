"""Çiftlik modelleri için Blender (bpy) yardımcıları.

Bütün konumlar OYUN koordinatındadır: +x sağ, +y yukarı, +z öne (kameraya). Blender'a P() çevirir.
Renk dokusu yok: renk, ışık geçişi ve gölge (AO) köşe rengine işlenir; oyunda tek materyal yeter.
"""
import math, random
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

B = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # oyun -> Blender


def P(p):
    return Vector((p[0], -p[2], p[1]))


def lin(h):
    """0xRRGGBB (sRGB) -> doğrusal renk."""
    out = []
    for s in (16, 8, 0):
        c = ((h >> s) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return np.array(out)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _obj(bm, color, smooth=True):
    me = bpy.data.meshes.new('m')
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('m', me)
    bpy.context.collection.objects.link(o)
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    c = np.ones((len(me.vertices), 4), np.float32)
    c[:, :3] = lin(color) if isinstance(color, int) else color
    a.data.foreach_set('color', c.ravel())
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    return o


def place(o, pos=(0, 0, 0), rot=(0, 0, 0), scale=1):
    """Oyun koordinatında ölçek + dönüş (XYZ, radyan) + konum uygular (geometriye işlenir)."""
    s = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    m = Matrix.Translation(Vector(pos)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))
    B4 = B.to_4x4()
    o.data.transform(B4 @ m @ B4.inverted())
    if 'yn' in o.data.attributes:  # yumuşak normal hedefi de döner
        r = np.array((B4 @ Matrix.Translation((0, 0, 0)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ B4.inverted()).to_3x3())
        _set_yn(o, _get_yn(o) @ r.T)
    if s[0] * s[1] * s[2] < 0:
        o.data.flip_normals()
    return o


def _get_yn(o):
    a = np.zeros(len(o.data.vertices) * 3, np.float32)
    if 'yn' in o.data.attributes: o.data.attributes['yn'].data.foreach_get('vector', a)
    return a.reshape(-1, 3)


def _set_yn(o, n):
    at = o.data.attributes.get('yn') or o.data.attributes.new('yn', 'FLOAT_VECTOR', 'POINT')
    at.data.foreach_set('vector', np.asarray(n, np.float32).ravel())


def soften(o, to, k=.7):
    """Yumuşak normal: köşeler kendi yüzü yerine kütlenin normaliyle aydınlanır (yaprak kümesi kırık cam gibi parlamaz).
    to: kütlenin merkezi (kubbe gibi dışa bakar) ya da fn(g: Nx3) -> yön Nx3. k: 0 kendi normali, 1 yalnız kütleninki (sayı ya da N).
    Bilgi köşede taşınır (join ve place korur), `finish` uygular. Bitmiş nesneyi set_coords ile döndürürsen sonra çağır."""
    g = coords(o)
    n = np.asarray(to(g) if callable(to) else g - np.asarray(to, float), float)
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6) * (np.asarray(k, float).reshape(-1, 1) if np.ndim(k) else k)
    _set_yn(o, np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1))
    return o


def soft_normals(o, core, mix=.85):
    """`soften`in kaynaşmış kütleli hâli: her köşe, `core` yüzeyinde kendine en yakın noktanın normalini alır."""
    from mathutils.kdtree import KDTree
    vs = core.data.vertices; kd = KDTree(len(vs))
    for i, v in enumerate(vs): kd.insert(v.co, i)
    kd.balance()
    _set_yn(o, np.array([tuple(vs[kd.find(v.co)[1]].normal * mix) for v in o.data.vertices]))
    return o


# --- Temel şekiller -------------------------------------------------------------------------

def ball(color, pos=(0, 0, 0), scale=1, rot=(0, 0, 0), detail=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    return place(_obj(bm, color), pos, rot, scale)


def box(color, pos, size, rot=(0, 0, 0), bevel=0.04, seg=2):
    """Yuvarlatılmış kenarlı kutu (pah gerçek ölçüde: kutu uzasa da kenar bozulmaz)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(size[0], size[2], size[1]), verts=bm.verts)
    b = min(bevel, min(size) * 0.48)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=0.5, affect='EDGES')
    return place(_obj(bm, color), pos, rot)


def brick(color, pos, size, rot=(0, 0, 0)):
    """Pahsız kutu (12 üçgen): çok küçük ayrıntılar için."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(size[0], size[2], size[1]), verts=bm.verts)
    return place(_obj(bm, color), pos, rot)


def lathe(color, prof, pos=(0, 0, 0), rot=(0, 0, 0), scale=1, seg=32, close=False):
    """Profil [(yarıçap, y)...] y ekseni çevresinde döner."""
    bm = bmesh.new()
    rings = []
    for r, y in prof:
        if r < 1e-4:
            rings.append([bm.verts.new((0, 0, y))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), y)) for i in range(seg)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if close else [])
    for a, b in pairs:
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return place(_obj(bm, color), pos, rot, scale)


def cyl(color, pos, r, h, rot=(0, 0, 0), r2=None, bevel=0.03, seg=16):
    """Dikey silindir (merkez pos), kenarları yuvarlak; r2 üst yarıçap."""
    r2 = r if r2 is None else r2
    b = min(bevel, h * 0.45, r * 0.9, r2 * 0.9)
    prof = [(0, -h / 2), (r - b, -h / 2), (r - b * 0.3, -h / 2 + b * 0.3), (r, -h / 2 + b),
            (r2, h / 2 - b), (r2 - b * 0.3, h / 2 - b * 0.3), (r2 - b, h / 2), (0, h / 2)]
    return lathe(color, prof, pos, rot, seg=seg)


def ring(color, pos, R, r, rot=(0, 0, 0), scale=1, seg=28, tube=8):
    """Yatay halka (delik y ekseninde)."""
    prof = [(R + r * math.cos(2 * math.pi * k / tube), r * math.sin(2 * math.pi * k / tube)) for k in range(tube)]
    return lathe(color, prof, pos, rot, scale, seg=seg, close=True)


def tube(color, pts, radii, seg=8):
    """Noktalardan geçen yumuşak boru; radii tek sayı ya da nokta başına."""
    pts = [Vector(p) for p in pts]
    if isinstance(radii, (int, float)): radii = [radii] * len(pts)
    fine, rad = [], []
    n = len(pts)
    for i in range(n - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n - 1)]
        steps = 5
        for k in range(steps + (i == n - 2)):
            t = k / steps
            fine.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
            rad.append(radii[i] + (radii[i + 1] - radii[i]) * t)
    bm = bmesh.new()
    rings, up = [], Vector((0.123, 0.95, 0.31)).normalized()
    for i, p in enumerate(fine):
        d = (fine[min(i + 1, len(fine) - 1)] - fine[max(i - 1, 0)]).normalized()
        a = d.cross(up)
        a = (a if a.length > 1e-3 else d.cross(Vector((1, 0, 0)))).normalized()
        up = a.cross(d).normalized()
        rings.append([bm.verts.new(P(p + (a * math.cos(2 * math.pi * k / seg) + up * math.sin(2 * math.pi * k / seg)) * rad[i])) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    for rg, p, s in ((rings[0], fine[0], -1), (rings[-1], fine[-1], 1)):
        i = 0 if s < 0 else len(fine) - 1
        d = (fine[min(i + 1, len(fine) - 1)] - fine[max(i - 1, 0)]).normalized() * s
        tip = bm.verts.new(P(p + d * rad[i] * 0.6))
        for k in range(seg): bm.faces.new((rg[k], rg[(k + 1) % seg], tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _obj(bm, color)


def leaf(color, pos, normal, size, width=0.55, cup=0.25, spin=0.0):
    """Tek yaprak: ortası kıvrık, 6 üçgenli rozet. normal yönüne yatık durur."""
    n = Vector(normal).normalized()
    t = n.cross(Vector((0, 1, 0)))
    t = (t if t.length > 1e-3 else Vector((1, 0, 0))).normalized()
    t = Matrix.Rotation(spin, 3, n) @ t
    s = n.cross(t)
    c = Vector(pos)
    f = lambda u, v, h: bm.verts.new(P(c + t * u * size + s * v * size * width + n * h * size * cup))
    bm = bmesh.new()
    a, b, m = f(-0.5, 0, -0.4), f(0.6, 0, -0.5), f(0.05, 0, 0.5)
    l1, r1 = f(-0.1, 0.5, 0), f(-0.1, -0.5, 0)
    l2, r2 = f(0.3, 0.34, -0.1), f(0.3, -0.34, -0.1)
    for q in ((a, m, l1), (l1, m, l2), (l2, m, b), (a, r1, m), (r1, r2, m), (r2, b, m)):
        fc = bm.faces.new(q)
        fc.normal_update()
        if fc.normal.dot(P(n)) < 0: fc.normal_flip()
    return _obj(bm, color)


# --- Az üçgenli bitki şekilleri (kalabalık sahneler için) --------------------------------------

def _rgb(c):
    return lin(c) if isinstance(c, (int, np.integer)) else np.asarray(c, float)


def mix(a, b, t):
    """İki rengin (0xRRGGBB ya da doğrusal) karışımı, doğrusal dizi döner."""
    return _rgb(a) * (1 - t) + _rgb(b) * t


def patch(rows, cols, hint=None, both=False):
    """Nokta satırlarından yüzey. Satırlar eşit uzunlukta ya da tek noktalı (uç) olur; cols nokta başına renk.
    hint: ön yüzün baktığı yön. both: arka yüz de örülür (gölge düşsün, alttan boş görünmesin)."""
    bm = bmesh.new()
    cs = []
    for side in range(2 if both else 1):
        off = Vector(hint).normalized() * -.003 if side and hint is not None else Vector()  # iki yüz üst üste gelmesin
        vs = [[bm.verts.new(P(Vector(p) + off)) for p in row] for row in rows]
        cs += [_rgb(c) for row in cols for c in row]
        fs = []
        for a, b in zip(vs, vs[1:]):
            for i in range(max(len(a), len(b)) - 1):
                q = [a[0], b[i + 1], b[i]] if len(a) == 1 else [a[i], a[i + 1], b[0]] if len(b) == 1 else [a[i], a[i + 1], b[i + 1], b[i]]
                fs.append(bm.faces.new(q))
        for f in fs: f.normal_update()
        want = P(hint) if hint is not None else Vector((0, 0, 1))
        if (sum((f.normal * f.calc_area() for f in fs), Vector()).dot(want) < 0) != (side == 1):
            for f in fs: f.normal_flip()
    return _obj(bm, np.array(cs))


def blade(c0, c1, pts, widths, fold=.35, side=None, vein=None, both=True):
    """Kıvrılan şerit yaprak: pts orta damar, widths yarı genişlik (son nokta uçtur). fold>0 oluk, <0 sırt.
    side: genişlik yönü (verilmezse yana). Renk dipten uca c0 -> c1, damar açık."""
    pts = [Vector(p) for p in pts]
    n = len(pts)
    rows, cols = [], []
    up = Vector((0, 1, 0))
    hint = Vector()
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        s = Vector(side) if side is not None else d.cross(up)
        s = (s if s.length > 1e-3 else Vector((1, 0, 0))).normalized()
        nr = s.cross(d).normalized()
        if side is None and nr.y < 0: nr = -nr
        hint += nr
        t = i / (n - 1)
        c = mix(c0, c1, t)
        w = widths[i]
        if i == n - 1 and w == 0:
            rows.append([p]); cols.append([c])
        elif fold is None:
            rows.append([p - s * w, p + s * w]); cols.append([c, c])
        else:
            rows.append([p - s * w + nr * fold * w, p, p + s * w + nr * fold * w])
            cols.append([c, mix(c, vein, .5) if vein is not None else c * 1.12, c])
    return patch(rows, cols, hint, both)


def pad(c0, c1, pts, widths, thick=.34, side=None, vein=None, soft=.0):
    """Dolgun yaprak: mercek kesitli, kapalı, yumuşak kenarlı (`blade`in iki yüzlü hâliyle aynı üçgen: 8/parça).
    pts orta çizgi, widths yarı genişlik (son nokta uç). Renk dipten uca c0 -> c1; alt yüz koyu."""
    pts = [Vector(p) for p in pts]; n = len(pts)
    bm = bmesh.new(); rg = []; cs = []; up = Vector((0, 1, 0)); last = None
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        s = Vector(side) if side is not None else d.cross(up)
        s = (s if s.length > 1e-3 else last or Vector((1, 0, 0))).normalized(); last = s
        nr = s.cross(d).normalized()
        if nr.y < 0 and side is None: s, nr = -s, -nr
        t = i / (n - 1); c = mix(c0, c1, t); w = widths[i]
        if i == n - 1:
            rg.append([bm.verts.new(P(p))]); cs.append(c * 1.04); break
        h = thick * (w ** .5) * (max(widths) ** .5)
        rg.append([bm.verts.new(P(q)) for q in (p - s * w, p + nr * h, p + s * w, p - nr * h * .7)])
        cs += [c, mix(c, vein, .55) if vein is not None else c * 1.08, c, c * .74]
    fs = []
    for a, b in zip(rg, rg[1:]):
        for k in range(4):
            q = (k + 1) % 4
            fs.append(bm.faces.new((a[k], a[q], b[0]) if len(b) == 1 else (a[k], a[q], b[q], b[k])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.dot(f.calc_center_median() - P(pts[n // 2])) for f in bm.faces) < 0:
        for f in bm.faces: f.normal_flip()
    o = _obj(bm, np.array(cs))
    if soft: soften(o, lambda g: np.tile((0, 1, 0), (len(g), 1)), soft)
    return o


def stem(color, pts, radii, seg=4, tip=False):
    """Seyrek boru (ara nokta eklemez): 2*seg üçgen/parça."""
    pts = [Vector(p) for p in pts]
    if isinstance(radii, (int, float)): radii = [radii] * len(pts)
    bm = bmesh.new(); rings = []
    up = Vector((.31, .2, .93)).normalized()
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.cross(up).normalized(); b = a.cross(d).normalized()
        up = b
        rings.append([bm.verts.new(P(p + (a * math.cos(2 * math.pi * k / seg) + b * math.sin(2 * math.pi * k / seg)) * radii[i])) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if tip:
        d = (pts[-1] - pts[-2]).normalized()
        t = bm.verts.new(P(pts[-1] + d * radii[-1]))
        for k in range(seg): bm.faces.new((rings[-1][k], rings[-1][(k + 1) % seg], t))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    c = sum((f.normal.dot(f.calc_center_median() - (P(pts[0]) + P(pts[-1])) / 2) for f in bm.faces))
    if c < 0:
        for f in bm.faces: f.normal_flip()
    return _obj(bm, color)


def spindle(color, a, b, r, seg=4, at=.45, top=None):
    """a -> b ekseninde iğ (tane, tomurcuk): 2*seg üçgen. top: uç rengi."""
    a, b = Vector(a), Vector(b); d = (b - a); m = a + d * at; d = d.normalized()
    u = d.cross(Vector((.13, .21, .97))).normalized(); v = d.cross(u)
    bm = bmesh.new()
    A, Bv = bm.verts.new(P(a)), bm.verts.new(P(b))
    rg = [bm.verts.new(P(m + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r)) for k in range(seg)]
    for k in range(seg):
        bm.faces.new((A, rg[k], rg[(k + 1) % seg])); bm.faces.new((Bv, rg[(k + 1) % seg], rg[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    c0 = _rgb(color); c1 = _rgb(top) if top is not None else c0
    return _obj(bm, np.array([c0 * .86, c1] + [(c0 + c1) / 2] * seg))


def fan(center, outline, c0, c1, hint, both=False, closed=True):
    """Ortası kabarık yelpaze yüzey (loplu yaprak, yıldız): üçgen = nokta sayısı."""
    bm = bmesh.new(); cs = []
    n = len(outline)
    for side in range(2 if both else 1):
        off = Vector(hint).normalized() * (-.003 * side)
        m = bm.verts.new(P(Vector(center) + off)); vs = [bm.verts.new(P(Vector(p) + off)) for p in outline]
        cs += [_rgb(c0)] + [_rgb(c1[i]) if isinstance(c1, (list, tuple)) else _rgb(c1) for i in range(n)]
        fs = [bm.faces.new((m, vs[i], vs[(i + 1) % n])) for i in range(n if closed else n - 1)]
        for f in fs: f.normal_update()
        if (sum((f.normal * f.calc_area() for f in fs), Vector()).dot(P(hint)) < 0) != (side == 1):
            for f in fs: f.normal_flip()
    return _obj(bm, np.array(cs))


# --- İşlemler -------------------------------------------------------------------------------

def coords(o):
    a = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', a)
    a = a.reshape(-1, 3)
    return np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)  # oyun koordinatı


def set_coords(o, g):
    a = np.stack([g[:, 0], -g[:, 2], g[:, 1]], 1).astype(np.float32)
    o.data.vertices.foreach_set('co', a.ravel())
    o.data.update()


def colors(o):
    a = np.empty(len(o.data.vertices) * 4, np.float32)
    o.data.color_attributes['Col'].data.foreach_get('color', a)
    return a.reshape(-1, 4)


def set_colors(o, c):
    o.data.color_attributes['Col'].data.foreach_set('color', np.clip(c, 0, 1).astype(np.float32).ravel())


def deform(o, fn):
    """fn(g: Nx3) -> Nx3, oyun koordinatında."""
    set_coords(o, fn(coords(o)))
    return o


def shade(o, fn):
    """fn(konum Nx3) -> N çarpan (ya da Nx3)."""
    c = colors(o)
    k = fn(coords(o))
    c[:, :3] *= k[:, None] if k.ndim == 1 else k
    set_colors(o, c)
    return o


def blend(o, color, fn):
    """fn(konum) -> 0..1 ağırlıkla verilen renge karıştırır."""
    c = colors(o)
    w = np.clip(fn(coords(o)), 0, 1)[:, None]
    c[:, :3] = c[:, :3] * (1 - w) + lin(color) * w
    set_colors(o, c)
    return o


def wobble(o, amp, freq=1.5, seed=0.0):
    """Düzgün gürültüyle hafif yamulma: her şey el yapımı görünsün."""
    def f(g):
        a = g * freq + seed
        d = np.stack([np.sin(a[:, 1] * 1.7 + a[:, 2] * 1.3 + 1.1), np.sin(a[:, 0] * 1.5 + a[:, 2] * 1.9 + 2.3), np.sin(a[:, 0] * 1.8 + a[:, 1] * 1.4 + 0.7)], 1)
        return g + d * amp
    return deform(o, f)


def join(objs, name=None):
    objs = [o for o in objs if o is not None]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = objs[0]
    if name: o.name = o.data.name = name
    return o


def _apply(o, kind, **kw):
    m = o.modifiers.new('x', kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='x')


def fuse(objs, voxel=0.04, smooth=6, tris=2000, name=None, sharp_color=0.0):
    """Parçaları tek yumuşak yüzeyde kaynaştırır (kil etkisi); renk en yakın kaynak parçadan geçer."""
    src = join(objs)
    me = src.data
    sc = colors(src).copy()
    polys = [tuple(p.vertices) for p in me.polygons]
    vs = [v.co.copy() for v in me.vertices]
    tree = BVHTree.FromPolygons(vs, polys)
    _apply(src, 'REMESH', mode='VOXEL', voxel_size=voxel, use_smooth_shade=True)
    if smooth: _apply(src, 'SMOOTH', factor=0.5, iterations=smooth)
    n = sum(len(p.vertices) - 2 for p in src.data.polygons)
    if n > tris: _apply(src, 'DECIMATE', ratio=tris / n)
    if 'Col' in src.data.color_attributes: src.data.color_attributes.remove(src.data.color_attributes['Col'])
    src.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    out = np.ones((len(src.data.vertices), 4), np.float32)
    for i, v in enumerate(src.data.vertices):
        _, _, fi, _ = tree.find_nearest(v.co)
        out[i] = sc[polys[fi][0]] if fi is not None else 1
    set_colors(src, out)
    src.data.polygons.foreach_set('use_smooth', [True] * len(src.data.polygons))
    if name: src.name = name
    return src


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def _hemi(n):
    g = (1 + 5 ** .5) / 2
    out = []
    for i in range(n):
        z = math.sqrt((i + 0.5) / n)
        a = 2 * math.pi * i / g
        r = math.sqrt(1 - z * z)
        out.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    return out


def ao(objs, dist=1.2, strength=0.6, rays=28, ground=True, tint=(0.55, 0.38, 0.42), blockers=()):
    """Ortam gölgesini köşe rengine işler. tint: gölgenin rengi (sıcak mor-kahve, siyah değil)."""
    vs, ps = [], []
    for o in [*objs, *blockers]:
        k = len(vs)
        vs += [v.co.copy() for v in o.data.vertices]
        ps += [tuple(i + k for i in p.vertices) for p in o.data.polygons]
    if ground:
        k = len(vs)
        vs += [Vector(c) for c in ((-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0))]
        ps.append((k, k + 1, k + 2, k + 3))
    tree = BVHTree.FromPolygons(vs, ps)
    dirs = _hemi(rays)
    tn = np.array(tint)
    for o in objs:
        c = colors(o)
        for i, v in enumerate(o.data.vertices):
            n = v.normal
            if n.length < 0.5: continue
            q = n.to_track_quat('Z', 'Y')
            org = v.co + n * 0.012
            occ = 0.0
            for d in dirs:
                hit = tree.ray_cast(org, q @ d, dist)
                if hit[0] is not None: occ += 1 - hit[3] / dist * 0.7
            k = min(1.0, occ / rays * 1.25) * strength
            c[i, :3] *= (1 - k) + k * tn * 0.55
        set_colors(o, c)


def finish(o, angle=38):
    """Keskin kenarları belirler, geri kalanı yumuşak gölgeler. Nesnede `o['aci']` varsa eşik odur (yaprak, bez: 60-80)."""
    if o.get('hazir'):  # `cull` normalleri zaten sabitledi
        o.data.color_attributes.active_color = o.data.color_attributes['Col']
        return o
    angle = o.get('aci', angle)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.data.set_sharp_from_angle(angle=math.radians(angle))
    if 'yn' in o.data.attributes:
        me = o.data; y = _get_yn(o)
        li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
        nl = np.array([tuple(c.vector) for c in me.corner_normals]); y = y[li]
        k = np.clip(np.linalg.norm(y, axis=1, keepdims=True), 0, 1)
        n = y + nl * (1 - k); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        me.normals_split_custom_set([tuple(v) for v in n])
        me.attributes.remove(me.attributes['yn']); o['hazir'] = 1
    o.data.color_attributes.active_color = o.data.color_attributes['Col']
    return o


SUN = Vector((9, 18, 7)).normalized()  # oyundaki güneş yönü (src/main.ts)


def cull(o, blockers=(), yaw=42, pitch=(18, 76), sun=SUN, ground=True, small=.0025, tut=None):
    """Kameranın hiçbir zaman göremeyeceği üçgenleri siler (oyunda kamera hep güneyden bakar, dönmez).
    Gölge haritası güneşe arka dönük yüzleri çizer: gölgeyi delecek olanlar (alanı `small` üstü) bırakılır. Kenar yumuşaklığı korunur.
    tut(merkez) -> bool: aralardan incecik görünen yüzleri (döşeme derzi gibi) her durumda bırakır.
    Yalnız yönü sabit duran yapılarda kullan; en son çağır (ao'dan sonra)."""
    finish(o)
    me = o.data
    vs = [v.co.copy() for v in me.vertices]
    ps = [tuple(p.vertices) for p in me.polygons]
    allv, allp = list(vs), list(ps)
    for b in blockers:
        k = len(allv); allv += [v.co.copy() for v in b.data.vertices]; allp += [tuple(i + k for i in p.vertices) for p in b.data.polygons]
    tree = BVHTree.FromPolygons(allv, allp)
    dirs = []
    for a in np.linspace(-yaw, yaw, 5):
        for e in np.linspace(pitch[0], pitch[1], 5):
            y, q = math.radians(a), math.radians(e)
            dirs.append(P((math.sin(y) * math.cos(q), math.sin(q), math.cos(y) * math.cos(q))))
    keep = np.zeros(len(ps), bool)
    s = P(sun)
    info = []
    for i, p in enumerate(me.polygons):
        n, c = p.normal.copy(), p.center.copy()
        info.append((n, c))
        if tut and tut(Vector((c.x, c.z, -c.y))): keep[i] = True; continue
        # Büyük yüzün küçük bir kısmı bile görünebilir: örnek sayısı boyla artar
        m = min(max(int(max((vs[a] - vs[b]).length for a, b in zip(p.vertices, p.vertices[1:])) / .09), 1), 12)
        tri = [vs[j] for j in p.vertices]
        pts = [c] + [c.lerp(v, .9) for v in tri]
        if m > 1:
            for k in range(1, len(tri) - 1):
                A, B_, C_ = tri[0], tri[k], tri[k + 1]
                pts += [A.lerp(B_, .02 + .96 * u / m).lerp(A.lerp(C_, .02 + .96 * u / m), v / m) for u in range(1, m + 1) for v in range(m + 1)]
        for d in dirs:
            if n.dot(d) < .01: continue
            if any(tree.ray_cast(q + n * .004, d)[0] is None for q in pts): keep[i] = True; break
    back = [i for i in range(len(ps)) if keep[i] and info[i][0].dot(s) < 0]; seen = int(keep.sum())
    st = BVHTree.FromPolygons(vs, [ps[i] for i in back]) if back else None
    for i, (n, c) in enumerate(info):
        if keep[i] or n.dot(s) >= 0: continue
        if (ground and c.z < .02) or me.polygons[i].area < small: continue
        if st is None or (st.ray_cast(c, s)[0] is None and st.ray_cast(c, -s)[0] is None): keep[i] = True
    print(f'ayıklama {o.name}: {len(ps)} -> {int(keep.sum())} (yalnız gölge için {int(keep.sum()) - seen})')
    nor = [tuple(x.vector) for x in me.corner_normals]
    kept = [nor[l] for i, p in enumerate(me.polygons) if keep[i] for l in p.loop_indices]
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep[f.index]], context='FACES')
    bm.to_mesh(me); bm.free()
    assert len(me.loops) == len(kept)
    me.normals_split_custom_set(kept)
    o['hazir'] = 1
    return o


def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        finish(o)
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE',
                              export_vertex_color='ACTIVE', export_texcoords=False, export_animations=False, export_apply=True)


def preview(objs, path, size=700, dist=None, pitch=35, yaw=20, target=None, samples=24, lens=55):
    """Hızlı Cycles önizlemesi (oyundaki ışığa yakın)."""
    sc = bpy.context.scene
    mat = bpy.data.materials.new('prev')
    mat.use_nodes = True
    nt = mat.node_tree
    at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs['Roughness'].default_value = 0.8
    nt.links.new(at.outputs[0], bs.inputs['Base Color'])
    pts = []
    for o in objs:
        o.data.materials.clear(); o.data.materials.append(mat)
        finish(o)
        pts.append(coords(o) + np.array([o.location.x, o.location.z, -o.location.y]))
    pts = np.concatenate(pts)
    lo, hi = pts.min(0), pts.max(0)
    c = Vector(target) if target else Vector((lo + hi) / 2)
    d = dist or float(np.linalg.norm(hi - lo)) * 1.65
    pr, yr = math.radians(pitch), math.radians(yaw)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.lens = lens
    pos = c + Vector((math.sin(yr) * math.cos(pr), math.sin(pr), math.cos(yr) * math.cos(pr))) * d
    cam.location = P(pos)
    cam.rotation_euler = (P(c) - P(pos)).to_track_quat('-Z', 'Y').to_euler()
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3.2; sun.data.angle = 0.15
    sun.data.color = (1, .93, .82)
    sun.rotation_euler = (math.radians(42), 0, math.radians(-35))
    gm = bpy.data.materials.new('g'); gm.use_nodes = True
    next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (*lin(0x8fd16a), 1)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60)
    me = bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free(); me.materials.append(gm)
    g = bpy.data.objects.new('g', me)
    for x in (cam, sun, g): sc.collection.objects.link(x)
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
    bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (.8, .92, 1, 1); bg.inputs[1].default_value = 0.75
    sc.camera = cam; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for x in (cam, sun, g): bpy.data.objects.remove(x)
