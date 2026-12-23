"""Canlı varlıklar (karakter ve hayvan) için ortak yardımcılar. lib.py'nin üstüne yazılır, onu değiştirmez.

Yüz işleme kuralı: göz, ağız, kaş yüzeye ışın atılarak oturtulur (Yuzey), böylece hiçbiri havada durmaz ya da
içeri gömülmez. Göz, ağız ve yanak ölçüleri docs/STIL.md §4'teki oranlara göre verilir.
"""
from lib import *
from lib import _obj

GOZ, GOZ_ALT, YANAK, AGIZ = 0x3a2430, 0x7a4a3c, 0xff9a8f, 0xa8453f


# --- Eğriler --------------------------------------------------------------------------------

def egri(pts, alt=3):
    """Noktalardan geçen Catmull-Rom eğrisi (boyut serbest: 1B, 2B, 3B); her aralık `alt` parçaya bölünür."""
    q = np.array(pts, float)
    if q.ndim == 1: q = q[:, None]
    out = []
    for i in range(len(q) - 1):
        p0, p1, p2, p3 = q[max(i - 1, 0)], q[i], q[i + 1], q[min(i + 2, len(q) - 1)]
        for k in range(alt):
            t = k / alt
            out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(q[-1])
    return np.array(out)


def profil(pts, alt=3):
    """lathe için yumuşatılmış profil."""
    q = [(float(r), float(y)) for r, y in egri(pts, alt)]
    # ara noktalar eksene değmesin: uçta iki sıfır yarıçap yüzeyde delik bırakır
    return [(max(r, 0 if i in (0, len(q) - 1) else .004), y) for i, (r, y) in enumerate(q)]


def boru(color, pts, radii, seg=6, alt=2, yassi=1.0, up=(0.123, 0.95, 0.31), uc=.6):
    """Az üçgenli yumuşak boru. radii tek sayı ya da nokta başına; yassi: kalınlığı bir yönde ezer."""
    n = len(pts)
    if isinstance(radii, (int, float)): radii = [radii] * n
    q = egri([[*p, r] for p, r in zip(pts, radii)], alt)
    fine, rad = [Vector(p[:3]) for p in q], [max(p[3], 1e-4) for p in q]
    bm = bmesh.new()
    rings, u = [], Vector(up).normalized()
    m = len(fine)
    for i, p in enumerate(fine):
        d = (fine[min(i + 1, m - 1)] - fine[max(i - 1, 0)]).normalized()
        a = d.cross(u)
        a = (a if a.length > 1e-3 else d.cross(Vector((1, 0, 0)))).normalized()
        u = a.cross(d).normalized()
        rings.append([bm.verts.new(P(p + (a * math.cos(2 * math.pi * k / seg) + u * math.sin(2 * math.pi * k / seg) * yassi) * rad[i])) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    for rg, i, s in ((rings[0], 0, -1), (rings[-1], m - 1, 1)):
        d = (fine[min(i + 1, m - 1)] - fine[max(i - 1, 0)]).normalized() * s
        tip = bm.verts.new(P(fine[i] + d * rad[i] * uc))
        for k in range(seg): bm.faces.new((rg[k], rg[(k + 1) % seg], tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)   # kıvrık boruda iç-dış şaşmasın
    return _obj(bm, color)


def izgara(color, f, nu, nv, kapali_u=False, renk=None):
    """f(u,v) -> (x,y,z), u,v 0..1: düzgün yüzey. kapali_u: u yönünde halka.
    nu, nv sayı ya da 0..1 arası sıralı liste (ince şerit için sık satır). renk(u,v) -> 0xRRGGBB: desen köşe sırasına oturur."""
    bm = bmesh.new()
    U = list(nu) if hasattr(nu, '__len__') else [i / nu for i in range(nu + 1)]
    V = list(nv) if hasattr(nv, '__len__') else [j / nv for j in range(nv + 1)]
    if kapali_u: U = U[:-1]
    cu, nu, nv = len(U), len(U) if kapali_u else len(U) - 1, len(V) - 1
    g = [[bm.verts.new(P(f(u, v))) for u in U] for v in V]
    if renk is not None: color = np.array([lin(renk(u, v)) for v in V for u in U])
    for j in range(nv):
        for i in range(nu):
            k = (i + 1) % cu
            q = [g[j][i], g[j][k], g[j + 1][k], g[j + 1][i]]
            try: bm.faces.new(q)
            except ValueError: pass
    if renk is None: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _obj(bm, color)


# --- Yüzeye oturtma -------------------------------------------------------------------------

def _g(v): return Vector((v[0], v[2], -v[1]))


def eksen(o, pos, n, roll=0.0, scale=1):
    """Nesneyi +z yönü n'ye bakacak biçimde koyar; roll n çevresinde döndürür."""
    z = Vector(n).normalized()
    x = Vector((0, 1, 0)).cross(z)
    x = (x if x.length > 1e-3 else Vector((1, 0, 0))).normalized()
    y = z.cross(x)
    R = Matrix((x, y, z)).transposed().to_4x4() @ Matrix.Rotation(roll, 4, 'Z')
    s = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    B4 = B.to_4x4()
    o.data.transform(B4 @ (Matrix.Translation(Vector(pos)) @ R @ Matrix.Diagonal((*s, 1))) @ B4.inverted())
    return o


class Yuzey:
    """Kaynaşmış bir yüzeye önden (ya da verilen yönden) ışın atıp nokta ve normal verir."""
    def __init__(self, *objs):
        vs, ps = [], []
        for o in objs:
            k = len(vs)
            vs += [v.co.copy() for v in o.data.vertices]
            ps += [tuple(i + k for i in p.vertices) for p in o.data.polygons]
        self.t = BVHTree.FromPolygons(vs, ps)

    def on(self, x, y, lift=0.0, yon=(0, 0, -1), uzak=3):
        """(x,y) noktasının önündeki yüzey: (konum, normal)."""
        d = Vector(yon).normalized()
        h = self.t.ray_cast(P(Vector((x, y, 0)) - d * uzak), P(d))
        if h[0] is None:
            h = self.t.find_nearest(P((x, y, 0)))
        n = _g(h[1])
        if n.dot(d) > 0: n = -n
        # Üçgen normali yerine çevre ortalaması: iki göz aynı eğimde dursun
        m = Vector(n)
        for dx, dy in ((.03, 0), (-.03, 0), (0, .03), (0, -.03)):
            k = self.t.ray_cast(P(Vector((x + dx, y + dy, 0)) - d * uzak), P(d))
            if k[1] is not None:
                q = _g(k[1]); m += q if q.dot(d) < 0 else -q
        m.normalize()
        return _g(h[0]) + m * lift, m


def _cevre(self, a, y, lift=0.0, merkez=(0, 0), uzak=2):
    """Gövde çevresinden (a açısı, 0 = ön; y yükseklik) eksene ışın: (konum, normal). Giysi ve kayış için."""
    d = Vector((-math.sin(a), 0, -math.cos(a)))
    o = Vector((merkez[0], y, merkez[1]))
    h = self.t.ray_cast(P(o - d * uzak), P(d))
    if h[0] is None: return o, -d
    n = _g(h[1])
    if n.dot(d) > 0: n = -n
    return _g(h[0]) + n * lift, n


Yuzey.cevre = _cevre


def giysi(yz, renk, aci, y0, y1, nu, nv, lift=.018, kapali=False, desen=None, merkez=(0, 0), kivrim=None):
    """Gövdeye oturan kumaş. aci(v) -> (a0,a1) açı aralığı; y0(u), y1(u) üst ve alt sınır (sayı da olur).
    Kenar satırları gövdenin içine döner: kalın kumaş izlenimi, açık kenar yok."""
    fy = lambda k, u: k(u) if callable(k) else k
    def f(u, v):
        a0, a1 = aci(v) if callable(aci) else aci
        a = a0 + (a1 - a0) * u; y = fy(y0, u) + (fy(y1, u) - fy(y0, u)) * v
        ic = v < 1e-6 or v > 1 - 1e-6 or (not kapali and (u < 1e-6 or u > 1 - 1e-6))
        p, n = yz.cevre(a, y, 0, merkez)
        d = Vector((math.sin(a), 0, math.cos(a)))
        return p + (n * .5 + d * .5).normalized() * ((-.012 if ic else lift) + (kivrim(u, v) if kivrim else 0))
    return izgara(renk, f, nu, nv, kapali, desen or (lambda u, v: renk))


def dolama(yz, renk, c, yon, boy, kalin=.016, n=22, lift=.004, a0=0.0, a1=2 * math.pi, renk2=None):
    """Gövdeyi saran yassı kayış: c merkezinden geçen, `yon` ile z ekseninin gerdiği düzlemde halka. boy: kayış eni."""
    u, z = Vector(yon).normalized(), Vector((0, 0, 1)); w = u.cross(z).normalized(); c = Vector(c)
    kapali = abs(a1 - a0) > 6.28
    def f(s, v):
        a = a0 + (a1 - a0) * s; d = u * math.cos(a) + z * math.sin(a)
        h = yz.t.ray_cast(P(c + d * 2), P(-d))
        q = _g(h[0]) if h[0] is not None else c + d * .3
        k = round(v * 3)
        return q + w * boy * (-.5 if k < 2 else .5) + d * (lift + (kalin if k in (1, 2) else -.02))
    return izgara(renk, f, n, 3, kapali, renk2 or (lambda u, v: renk))


def bukum(o, y0, y1, aci, eksen_='z'):
    """y0..y1 arasında kademeli bükme (kulak kırıklığı, tutam kıvrımı)."""
    def f(g):
        g = g.copy(); t = np.clip((g[:, 1] - y0) / (y1 - y0), 0, 1); a = aci * t
        # yay boyunca ilerle: bükülen kısım çember parçası olur
        L = np.clip(g[:, 1] - y0, 0, y1 - y0); R = (y1 - y0) / aci
        cy, cx = y0 + R * np.sin(L / R), R * (1 - np.cos(L / R))
        ust = np.clip(g[:, 1] - y1, 0, None)
        i = 0 if eksen_ == 'z' else 2
        e = g[:, i].copy(); m = g[:, 1] > y0
        ny = np.where(m, cy + ust * np.cos(a) - e * np.sin(a), g[:, 1]); ne = np.where(m, cx + ust * np.sin(a) + e * np.cos(a), e)
        g[:, 1] = ny; g[:, i] = ne
        return g
    return deform(o, f)


def kapak(yz, x, y, w, h, derin, renk, acik=.25, roll=0.0, one=.35, gomme=.25, kirpik=GOZ, tuy=2, sx=1, buyuk=1.12, kavis=0.0):
    """Üst göz kapağı: gözün (goz ile aynı ölçüler) üst kısmını örter; acik: kapağın alt sınırı (-1..1)."""
    p, n = yz.on(x, y); n = (n * (1 - one) + Vector((0, 0, 1)) * one).normalized()
    b = kubbe(renk, 18, 3)
    bm = bmesh.new(); bm.from_mesh(b.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=P((0, acik, 0)), plane_no=P((0, 1, 0)), clear_inner=True)
    bm.to_mesh(b.data); bm.free()
    c = p - n * derin * gomme
    parts = [eksen(b, c, n, roll, (w * buyuk, h * buyuk, derin * 1.3))]
    if kirpik is not None:
        e = math.sqrt(1 - acik ** 2)
        pts = [(t * e, acik - .02 - kavis * t ** 2, math.sqrt(max(0, 1 - acik ** 2 - (t * e) ** 2)) * 1.0) for t in (-1.08, -.6, 0, .6, 1.08)]
        k = boru(kirpik, [(a * w * buyuk, b_ * h * buyuk, c_ * derin * 1.32) for a, b_, c_ in pts], [.007, .010, .011, .010, .007], 5, 2)
        parts.append(eksen(k, c, n, roll))
        for i in range(tuy):
            q = boru(kirpik, [(sx * w * buyuk * (e - .06 - .2 * i), acik * h * buyuk, derin * .5), (sx * (w * buyuk * (e - .02 - .2 * i) + .034), acik * h * buyuk + .016 + .012 * i, derin * .35)], [.009, .003], 5, 1)
            parts.append(eksen(q, c, n, roll))
    return parts


def kirpikli(yz, x, y, w, h, derin, sx, renk=GOZ, one=.35, gomme=.25, tuy=2, r=.010):
    """goz() ile aynı yerde üst kirpik yayı ve dışa kıvrık `tuy` kirpik: tatlı, uykusuz bakış."""
    p, n = yz.on(x, y); n = (n * (1 - one) + Vector((0, 0, 1)) * one).normalized(); c = p - n * derin * gomme
    def q(t, k=1.03, z=.42): return (sx * math.cos(t) * w * k, math.sin(t) * h * k, derin * z)
    out = [boru(renk, [q(.18), q(.75), q(1.5), q(2.2), q(2.75)], [r * .9, r * 1.15, r, r * .8, r * .4], 5, 2)]
    for i in range(tuy):
        t = .22 + .42 * i
        out.append(boru(renk, [q(t, .98), q(t + .06, 1.0 + .036 / w, .30)], [r * .85, r * .25], 5, 1))
    return [eksen(o, c, n) for o in out]


def acik_agiz(yz, ust, alt, nu=16, nv=5, ic=0x9c3340, dil=0xff8f95, dis=None, hat=AGIZ, r=.010, lift=.003):
    """Gülen açık ağız: ust ve alt, t (-1..1) -> (x,y) eğrileri. dis: üst diş rengi. Kenarı çizgiyle kapanır."""
    def f(u, v):
        t = 2 * u - 1; a, b = ust(t), alt(t)
        return yz.on(a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, lift)[0]
    def rk(u, v):
        t = abs(2 * u - 1)
        if dis is not None and v < .36 and t < .86: return dis
        return dil if v > .62 and t < .62 else ic
    V = [0, .32, .37, .60, .8, 1] if dis is not None else [0, .3, .56, .66, 1]
    T = [-1 + 2 * i / 12 for i in range(13)]
    kal = lambda t: r * (.5 if abs(t) > .99 else 1)
    k = max(0, lift - .004)
    return [izgara(0, f, nu, V, False, rk), cizgi(yz, hat, [ust(t) for t in T], [kal(t) * 1.15 for t in T], 1, 5, k),
            cizgi(yz, hat, [alt(t) for t in T], [kal(t) * .8 for t in T], 1, 5, k)]


def yama(yz, renk, x, y, w, h, roll=0.0, lift=.005, seg=18, sekil=None):
    """Yüze önden oturan keskin kenarlı elips leke (maske, göz çevresi). sekil(a) yarıçap çarpanı verir."""
    ca, sa = math.cos(roll), math.sin(roll)
    def f(u, v):
        a = 2 * math.pi * u; k = max(v, .02) * (sekil(a) if sekil else 1)
        q, r = w * k * math.cos(a), h * k * math.sin(a)
        return yz.on(x + q * ca - r * sa, y + q * sa + r * ca, lift if v < .99 else -.004)[0]
    return izgara(renk, f, seg, [0, .5, .93, 1], True, lambda u, v: renk)


def cizgili(yz, renk, c, yonler, en, n=7, lift=.006):
    """Yüzeye sarılan sivri uçlu şerit (kaplan çizgisi). yonler: c merkezinden bakış yönleri; en: yarı genişlik."""
    c = Vector(c); q = egri([list(Vector(d).normalized()) for d in yonler], max(1, n // (len(yonler) - 1)))
    m = len(q) - 1
    def f(u, v):
        i = round(u * m); d = Vector(q[i]).normalized(); t = Vector(q[min(i + 1, m)] - q[max(i - 1, 0)]).normalized()
        yan = d.cross(t).normalized(); k = en * (math.sin(math.pi * min(1, .06 + u * .94)) ** .6 if 0 < u < 1 else .05)
        e = (d + yan * k * (2 * v - 1)).normalized()
        h = yz.t.ray_cast(P(c + e * 2), P(-e))
        return (_g(h[0]) if h[0] is not None else c + e * .3) + e * (lift if v == .5 else -.001)
    return izgara(renk, f, m, 2, False, lambda u, v: renk)


def kubbe(color, seg=16, rings=3, etek=.3):
    """Öne (+z) bakan yarım küre, arkası açık (yüzeye gömülür). Göz, burun, benek için az üçgenli parça."""
    prof = ([(.96, -etek)] if etek else []) + [(1, 0)] + [(math.cos(a), math.sin(a)) for a in [math.pi / 2 * k / rings for k in range(1, rings)]] + [(0, 1)]
    o = lathe(color, prof, seg=seg)
    return place(o, rot=(math.pi / 2, 0, 0))


def goz(yz, x, y, w, h, derin=.03, renk=GOZ, one=.35, roll=0.0, isik=1.0, seg=18, alt=GOZ_ALT, gomme=.25):
    """Parlak göz: koyu damla + altı sıcak kahve + iki ışık (iki gözde de aynı yönde). w,h: yarı ölçüler."""
    p, n = yz.on(x, y)
    n = (n * (1 - one) + Vector((0, 0, 1)) * one).normalized()
    b = kubbe(renk, seg, 3)
    if alt is not None: blend(b, alt, lambda g: .75 * np.clip((-g[:, 1] - .15) / .7, 0, 1) * (g[:, 2] > .2))
    parts = [eksen(b, p - n * derin * gomme, n, roll, (w, h, derin))]
    for lx, ly, r in ((.30, .36, .33), (-.30, -.42, .17)):
        r *= isik
        lz = math.sqrt(max(0, 1 - lx * lx - ly * ly))
        q = eksen(kubbe(0xffffff, 8, 2, 0), (0, 0, 0), (lx * derin / w, ly * derin / h, lz), 0, (w * r * 1.15, w * r * 1.25, derin * .22))
        parts.append(eksen(place(q, (lx * w, ly * h, lz * derin * .97)), p - n * derin * gomme, n, 0))
    return parts


def cizgi(yz, color, pts, r, alt=3, seg=5, lift=0.0, yassi=1.0):
    """Yüzeyin üstüne çizilen kalın çizgi (ağız, kaş, kapalı göz). pts: (x,y); r tek ya da nokta başına."""
    if isinstance(r, (int, float)): r = [r * .55] + [r] * (len(pts) - 2) + [r * .55]
    q = egri([[*p, k] for p, k in zip(pts, r)], alt)
    P3 = [yz.on(a, b, lift + k * .25)[0] for a, b, k in q]
    return boru(color, P3, [float(k) for k in q[:, 2]], seg, 1, yassi)


def yanak(o, x, y, r, z=None, guc=.8, renk=YANAK, oran=.72):
    """İki yanağa yumuşak pembelik boyar."""
    for sx in (-1, 1):
        def f(g, sx=sx):
            q = ((g[:, 0] - sx * x) / r) ** 2 + ((g[:, 1] - y) / (r * oran)) ** 2
            return guc * np.exp(-q ** 1.4 * .9) * (g[:, 2] > (0 if z is None else z))
        blend(o, renk, f)
    return o


def leke(o, renk, merkez, olcu, kenar=.25, guc=1.0):
    """Yumuşak ama belli kenarlı elips leke (karın, kontrast yüz, benek)."""
    m, s = np.array(merkez, float), np.array(olcu, float)
    def f(g):
        d = np.sqrt((((g - m) / s) ** 2).sum(1))
        return guc * np.clip((1 + kenar / 2 - d) / kenar, 0, 1)
    return blend(o, renk, f)


def yonelt(o, pos, yon, dis=(0, 0, 1)):
    """Nesnenin +y'sini yon'a, +z'sini (yassı yüzünü) olabildiğince dis'e çevirip pos'a koyar."""
    y = Vector(yon).normalized(); x = y.cross(Vector(dis))
    x = (x if x.length > 1e-3 else y.cross(Vector((1, 0, 0)))).normalized()
    R = Matrix((x, y, x.cross(y))).transposed().to_4x4()
    B4 = B.to_4x4()
    o.data.transform(B4 @ (Matrix.Translation(Vector(pos)) @ R) @ B4.inverted())
    return o


def yaprakcik(color, pos, yon, boy, en, kalin=.25, dis=(0, 0, 1), seg=8, damar=None):
    """İki yüzü dolu sivri uçlu yaprak (ya da tüy, diken); dibi pos'ta, yon'a uzanır, yassı yüzü dis'e bakar."""
    o = lathe(color, [(0, 0), (.66, .2), (1, .45), (.74, .76), (0, 1)], seg=seg)
    if damar is not None: blend(o, damar, lambda g: .8 * (np.abs(g[:, 0]) < .1))
    deform(o, lambda g: g * np.array([en, boy, en * kalin]))
    return yonelt(o, pos, yon, dis)


def serit(color, pos, yon, boy, en, dis=(0, 0, 1), kalin=.03, uc=1.25, renk2=None):
    """Kurdele / atkı ucu: aşağı doğru açılan yassı şerit, dibi pos'ta; renk2 verilirse uca yakın iki çizgi."""
    o = box(color, (0, .5, 0), (1, 1, 1), bevel=.16, seg=1)
    if renk2 is not None:
        bm = bmesh.new(); bm.from_mesh(o.data)
        for k in (.62, .70, .78, .86):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=P((0, k, 0)), plane_no=P((0, 1, 0)))
        bm.to_mesh(o.data); bm.free()
        blend(o, renk2, lambda g: 1.0 * ((g[:, 1] > .69) & (g[:, 1] < .79)))
    deform(o, lambda g: np.stack([g[:, 0] * en * (1 + (uc - 1) * g[:, 1]), g[:, 1] * boy, g[:, 2] * kalin], 1))
    return yonelt(o, pos, yon, dis)


def degrade(o, alt=.86, ust=1.06, y0=None, y1=None):
    """Alttan üste ışık geçişi."""
    g = coords(o)
    a, b = (g[:, 1].min() if y0 is None else y0), (g[:, 1].max() if y1 is None else y1)
    return shade(o, lambda q: alt + (ust - alt) * np.clip((q[:, 1] - a) / max(b - a, 1e-6), 0, 1))


def eklem(o, p):
    """Dünya konumunda kurulmuş parçayı eklemi (0,0,0) olacak biçimde kaydırır."""
    return place(o, (-p[0], -p[1], -p[2]))


# --- Önizleme: parçaları eklemlerinde birleştirir ---------------------------------------------

def kopya(o, pos=(0, 0, 0), rot=(0, 0, 0), scale=1):
    c = o.copy(); c.data = o.data.copy()
    bpy.context.collection.objects.link(c)
    c.hide_render = False
    return place(c, pos, rot, scale)


IFADE = {'neutral': ('eye_l', 'eye_r', 'mouth'), 'happy': ('shut_l', 'shut_r', 'mouth_h'), 'sad': ('eye_l', 'eye_r', 'mouth_sad'),
         'surprised': ('eye_l', 'eye_r', 'mouth_o'), 'wink': ('eye_l', 'shut_r', 'mouth_h')}


def dizilis(d, y, kol=None, kafa=(0, 0, 0), sapka=True, takili=(), kuyruk=0.0, ifade='neutral'):
    """y: {'govde','kafa':(ad,konum),'sapka','kol':(ad,konum,durus),'kuyruk':(ad,konum,dönüş)}. Tek nesne döndürür.
    takili: [(ad, 'govde'|'kafa'|'kol'), ...] giyilenler."""
    out = [kopya(d[y['govde']])]
    n, p = y['kafa']
    on = n.rsplit('_', 1)[0]
    kp = [n] + ([y['sapka']] if sapka and y.get('sapka') else []) + [a for a, yer in takili if yer == 'kafa']
    for ad in (*IFADE[ifade], 'brow_l', 'brow_r', 'ear_l', 'ear_r'):
        ad = f'{on}_{ad}'
        if ad.endswith(('mouth_h', 'mouth_sad', 'mouth_o')) and ad not in d: ad = f'{on}_mouth'
        if ad in d: kp.append(ad)
    out += [kopya(d[a], p, kafa) for a in kp]
    n, p, dur = y['kol']
    a = dur if kol is None else kol
    for ad in [n] + [a_ for a_, yer in takili if yer == 'kol']:
        out.append(kopya(d[ad], p, (0, 0, a)))
        out.append(kopya(kopya(d[ad], (0, 0, 0), (0, 0, a)), (-p[0], p[1], p[2]), (0, 0, 0), (-1, 1, 1)))
    if y.get('kuyruk'):
        n, p, r = y['kuyruk']
        out.append(kopya(d[n], p, (r[0], r[1], r[2] + kuyruk)))
    out += [kopya(d[a_]) for a_, yer in takili if yer == 'govde']
    for c in list(bpy.context.collection.objects):
        if c not in out and c.name not in d and not c.get('grup'): bpy.data.objects.remove(c)
    g = join(out, 'grup'); g['grup'] = 1
    return g


# --- Yüz ifadesi parçaları ---------------------------------------------------------------------

class Yuz(dict):
    """İfade parçaları: hepsi kafayla aynı uzayda, ayrı nesne olarak çıkar. Oyun göz kırpmayı, konuşmayı ve duyguyu
    bunları gizleyip ezerek kurar. Adlar: eye_l/r açık göz, shut_l/r gülen kapalı göz, brow_l/r kaş, ear_l/r kulak,
    mouth durağan ağız, mouth_h açık gülüş (konuşma, sevinç), mouth_o şaşkın, mouth_sad üzgün. l = +x."""

    def ekle(self, ad, *o, s=None): self.setdefault(ad if s is None else f"{ad}_{'l' if s > 0 else 'r'}", []).extend(o)

    def kapali(self, yz, s, x, y, w, renk=GOZ, r=.0155, kirpik=0, lift=-.002):
        """Gülen kapalı göz: kalın yay; dış ucunda isteğe bağlı kirpik."""
        self.ekle('shut', cizgi(yz, renk, [(s * (x - w), y - .30 * w), (s * (x - .58 * w), y + .30 * w), (s * x, y + .52 * w), (s * (x + .58 * w), y + .30 * w), (s * (x + w), y - .30 * w)], [r * .55, r * .92, r, r * .92, r * .55], 2, 6, lift), s=s)
        for i in range(kirpik):
            t = .55 + .40 * i
            self.ekle('shut', cizgi(yz, renk, [(s * (x + w * (.55 + .45 * t)), y + w * (.30 - .52 * t)), (s * (x + w * (.55 + .45 * t) + .040), y + w * (.30 - .52 * t) + .020 - .012 * i)], [r * .7, r * .2], 2, 5, lift), s=s)

    def agizlar(self, yz, y, w, renk=AGIZ, h=None, x=0.0, r=.010, gulus=True, dis=0xffffff, ic=0x9c3340, dil=0xff8f95):
        """Açık gülüş, şaşkın 'o' ve üzgün ağız. y: ağız köşelerinin yüksekliği, w: durağan ağzın yarı genişliği."""
        h = h or w * 1.05
        if gulus:
            k = w * 1.12
            self.ekle('mouth_h', *acik_agiz(yz, lambda t: (x + k * t, y - .16 * k * (1 - t * t) + .012 * abs(t) ** 3), lambda t: (x + k * t, y - .16 * k - (h - .16 * k) * (1 - t * t) ** .62 + .16 * k * abs(t) ** 8 + .012 * abs(t) ** 3),
                                              14, 5, dis=dis, hat=renk, r=r, ic=ic, dil=dil, lift=.008))
        a, b, c = w * .56, w * .72, y - .42 * w
        yay = lambda t: math.sqrt(max(0, 1 - t * t))
        self.ekle('mouth_o', *acik_agiz(yz, lambda t: (x + a * t, c + b * yay(t)), lambda t: (x + a * t, c - b * yay(t)), 12, 5, hat=renk, r=r, ic=ic, dil=dil, lift=.013))
        self.ekle('mouth_sad', cizgi(yz, renk, [(x - w * .82, y - .52 * w), (x - w * .45, y - .20 * w), (x, y - .10 * w), (x + w * .45, y - .20 * w), (x + w * .82, y - .52 * w)], [r * .5, r, r * 1.2, r, r * .5], 2, 6, -.001))

    def bitir(self, on, yer=lambda o: o):
        """Parçaları `on`_<ad> adıyla birleştirir ve kafanın yerine taşır."""
        out = []
        for ad, p in self.items(): o = join(p, f'{on}_{ad}'); yer(o); o.name = f'{on}_{ad}'; out.append(o)
        return out
