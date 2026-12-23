"""Ağaç, kütük, fidan, çalı ve tarla yatakları. Yapraklar açık gri-yeşil tonlu: mevsim rengi oyunda çarpılır."""
from lib import *
from props import petals, pebble

BARK, WHITE = 0xa06a45, 0xffffff
rnd = random.Random(3)


def trunk():
    ps = [tube(BARK, [(0, 0, 0), (.05, .6, .02), (-.03, 1.2, 0), (.02, 1.95, 0)], [.36, .25, .22, .24], 12)]
    for a, l in ((.3, .62), (1.5, .5), (2.6, .6), (3.9, .52), (5.1, .58)):
        ps.append(tube(BARK, [(.1 * math.cos(a), .42, .1 * math.sin(a)), (.3 * math.cos(a), .14, .3 * math.sin(a)), (l * math.cos(a), .0, l * math.sin(a))], [.15, .13, .05], 8))
    ps.append(tube(BARK, [(0, 1.25, 0), (.3, 1.6, .1), (.55, 2.05, .15)], [.13, .1, .07], 8))
    ps.append(tube(BARK, [(0, 1.35, 0), (-.28, 1.7, -.05), (-.5, 2.1, -.1)], [.12, .09, .07], 8))
    t = fuse(ps, .045, 3, 640, 't_trunk')
    shade(t, lambda g: .9 + .13 * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 7 + g[:, 1] * 1.5) + .06 * g[:, 1])
    blend(t, 0x86b257, lambda g: .5 * np.clip(1 - g[:, 1] / .3, 0, 1) * (np.sin(np.arctan2(g[:, 2], g[:, 0]) * 2) > 0))
    knot = ring(0x7c4e33, (.02, .95, .235), .07, .025, (math.pi / 2, 0, 0), seg=10, tube=4)
    return join([t, knot], 't_trunk')


def _sur(core):
    """Kütlenin yüzleri: (merkez, normal, alan) oyun koordinatında."""
    w = lambda v: Vector((v.x, v.z, -v.y))
    return [(w(p.center), w(p.normal), p.area) for p in core.data.polygons]


def _spread(fs, n, r, ok, gap):
    """Yüzeye aralıklı dağılmış n nokta: üst üste binmez, boşluk kalmaz."""
    c = [f for f in fs if ok(*f[:2])]; r.shuffle(c); out = []
    while len(out) < n and gap > .02:
        for f in c:
            if len(out) >= n: break
            if all((f[0] - q[0]).length > gap for q in out): out.append(f)
        gap *= .9
    return out


def _near(g, blobs):
    """Her nokta için en yakın küme: kümenin kendi yüksekliği (-1..1), merkezden yön, oyuk derinliği (iki kümenin arasında 1)."""
    D, L, V = [], [], []
    for p, s in blobs:
        s = np.array((s,) * 3 if isinstance(s, (int, float)) else s); q = (g - np.array(p)) / s; D.append(np.linalg.norm(q, axis=1)); L.append(q[:, 1]); V.append(q / s)
    D, L, V = np.array(D), np.array(L), np.array(V); k = D.argmin(0); i = np.arange(len(g)); o = np.sort(D, 0)
    v = V[k, i]; return L[k, i], v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6), np.clip(1 - (o[1] - o[0]) / .30, 0, 1)


def _tint(g, lo, hi, blobs):
    """Taç tonu: altı serin koyu, ortası gövde, tepesi sarıya kayan açık (mevsim rengiyle çarpılır).
    Büyük pay kendi kümesinin yüksekliğinden: her kümenin tepesi aydınlık, dibi ve aralarındaki oyuk koyu; 3-4 büyük yaprak kümesi okunur."""
    loc, _, dip = _near(g, blobs)
    t = np.clip(.30 * (g[:, 1] - lo) / (hi - lo) + .70 * np.clip(loc * .58 + .46, 0, 1) - .40 * dip * (loc < .6) + .05, 0, 1)[:, None]
    a, m, b = np.array([.24, .42, .55]), np.array([.72, .79, .76]), np.array([1.0, 1.0, .64])
    return np.where(t < .5, a + (m - a) * t * 2, m + (b - m) * (t * 2 - 1))


def _lobes(o, core, blobs, k=.86, own=.55):
    """Kütle normali ile kümenin kendi yönünü karıştırır: her küme ayrı bir topmuş gibi aydınlanır."""
    from mathutils.bvhtree import BVHTree as T
    t = T.FromPolygons([v.co for v in core.data.vertices], [tuple(p.vertices) for p in core.data.polygons]); vn = [v.normal for v in core.data.vertices]
    g = coords(o); N = []
    for q in g:
        f = t.find_nearest(P(q)); p = core.data.polygons[f[2]]; w = [1 / max((core.data.vertices[i].co - f[0]).length, 1e-4) for i in p.vertices]
        n = sum((vn[i] * x for i, x in zip(p.vertices, w)), Vector()); N.append((n.x, n.z, -n.y))
    N = np.array(N); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); d = _near(g, blobs)[1]
    return soften(o, lambda _: N * (1 - own) + d * own, k)


def crown(i, blobs, nleaf, seed, core_tris=460):
    """Taç: kaynaşmış kütle + kenarı kıran yaprak demetleri; hepsi kütlenin normaliyle aydınlanır (kırık cam gibi parlamaz).
    Orijin: taç merkezi (oyunda y=2.0). Döner: taç, meyveleri, çiçekleri (üçü de aynı orijinde)."""
    r = random.Random(seed)
    core = fuse([ball(WHITE, p, s) for p, s in blobs], .08, 3, core_tris)
    fs = _sur(core); g = coords(core); lo, hi = g[:, 1].min(), g[:, 1].max()
    ls = []
    for c, n, _ in _spread(fs, nleaf, r, lambda c, n: n.y > -.5, .36):
        k = r.uniform(.94, 1.06) * (1.12 if r.random() < .26 else 1); q = r.uniform(.23, .34)
        o = leaf(np.array([1, 1, 1.]) * k, c + n * .03, n + Vector((r.uniform(-1, 1), r.uniform(-.5, .9), r.uniform(-1, 1))) * .55, q, .66, .34, r.random() * 6.28)
        ls.append(o)
    body = core.copy(); body.data = core.data.copy(); bpy.context.collection.objects.link(body)
    o = join([body, *ls], f't_crown{i}')
    _lobes(o, core, blobs)
    shade(o, lambda q: _tint(q, lo, hi, blobs))
    ff = _spread([f for f in fs], 9, random.Random(seed + 7), lambda c, n: -.15 < n.y < .8 and c.y > lo + .78, .85)
    fb = _spread([f for f in fs], 13, random.Random(seed + 9), lambda c, n: n.y > -.1, .7)
    return o, join([w for k, f in enumerate(ff) for w in apple_(f[0], f[1], k)], f't_crown{i}_fruit'), join([bloom(f[0], f[1], k) for k, f in enumerate(fb)], f't_crown{i}_bloom'), core


def apple_(c, n, k):
    """Elma: beşte ikisi yaprağa gömülü durur."""
    p = c + n * .035 - Vector((0, .02, 0)); s = (1.0, .9, 1.08)[k % 3]
    a = lathe(0xff5a50, [(0, -.135), (.080, -.128), (.135, -.075), (.153, .005), (.130, .078), (.055, .105), (0, .07)], seg=11)
    blend(a, 0xffc65a, lambda g: np.clip(.05 + .5 * g[:, 0] * (1, -1)[k % 2] / .15 - g[:, 1] * 2, 0, .4))
    a['aci'] = 180; soften(a, (0, 0, 0), .5)
    st = spindle(0x7a4b2e, (0, .06, 0), (.03, .19, 0), .018, 3)
    lf = leaf(0xb8e07a, (.08, .16, .02), (.3, 1, .4), .17, .6, .3, .4)
    return [place(q, p, (.12 * math.sin(k * 2.1), k * 2.4, .12 * math.cos(k * 1.7)), s) for q in (a, st, lf)]


def bloom(c, n, k):
    """Beş yapraklı bahar çiçeği: 25 üçgen, kabarıklığı normalden."""
    u = (n + Vector((0, .25, .15))).normalized(); s = (.17, .145, .16)[k % 3]
    return join(petals(tuple(c + n * .088), s, 5, tuple(u), .62, (0xffc4dd, 0xffd6e6, 0xffb3d2)[k % 3], 0xffd45c, .3, .16))


def stump():
    ps = [cyl(BARK, (0, .22, 0), .4, .44, r2=.31, bevel=.03, seg=16)]
    for a, l in ((.3, .62), (1.5, .52), (2.6, .6), (3.9, .54), (5.1, .58)):
        ps.append(tube(BARK, [(.18 * math.cos(a), .24, .18 * math.sin(a)), (.36 * math.cos(a), .1, .36 * math.sin(a)), (l * math.cos(a), 0, l * math.sin(a))], [.13, .11, .04], 8))
    s = fuse(ps, .035, 2, 480)
    top = cyl(0xf6d6a2, (0, .45, 0), .285, .04, bevel=.012, seg=16)
    rs = [ring(0xd9a368, (0, .468, 0), R, .013, seg=n, tube=3) for R, n in ((.09, 9), (.195, 14))]
    return join([s, top, *rs, leaf(0x7acb62, (.3, .3, .2), (.6, .8, .5), .2), leaf(0x5cb452, (.33, .25, .1), (1, .5, .2), .18)], 't_stump')


def sapling():
    ps = [tube(0x7fa84a, [(0, 0, 0), (.02, .25, 0), (0, .5, .01)], [.035, .028, .018], 7)]
    for i in range(7):
        a = i * 2.4; y = .2 + i * .055
        ps.append(leaf(0x8fe07a if i % 2 else 0x6cc65a, (.11 * math.cos(a), y, .11 * math.sin(a)), (math.cos(a) * .5, 1, math.sin(a) * .5), .24, .55, .3, -a + 1.57))
    return join(ps, 't_sapling')


def bush():
    r = random.Random(11)
    bl = [((0, .26, 0), (.46, .36, .44)), ((.36, .19, .1), .27), ((-.32, .19, -.06), .28), ((.02, .16, .3), .24)]
    core = fuse([ball(WHITE, p, s) for p, s in bl], .06, 3, 380); ls = []
    g = coords(core); lo, hi = g[:, 1].min(), g[:, 1].max()
    for c, n, _ in _spread(_sur(core), 88, r, lambda c, n: c.y > .04 and n.y > -.3, .22):
        ls.append(leaf(np.array([1, 1, 1.]) * r.uniform(.94, 1.06) * (1.07 if r.random() < .28 else 1), c + n * .02, n + Vector((r.uniform(-1, 1), r.uniform(-.3, 1), r.uniform(-1, 1))) * .5, r.uniform(.15, .22), .66, .34, r.random() * 6))
    body = core.copy(); body.data = core.data.copy(); bpy.context.collection.objects.link(body)
    o = soft_normals(join([body, *ls], 'bush'), core, .86); bpy.data.objects.remove(core); o['aci'] = 180
    return shade(o, lambda q: _tint(q, lo, hi, bl))


SZ = 3.0


def grid(color, sx, sz, nx, nz, fn):
    from lib import _obj
    bm = bmesh.new()
    vs = [[bm.verts.new(P((x, fn(x, z), z))) for x in np.linspace(-sx / 2, sx / 2, nx)] for z in np.linspace(-sz / 2, sz / 2, nz)]
    for a, b in zip(vs, vs[1:]):
        for i in range(nx - 1): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    if sum(f.normal.z for f in bm.faces) < 0:
        for f in bm.faces: f.normal_flip()
    return _obj(bm, color)


def plank_frame(ps, c1, c2):
    h = SZ / 2
    for s in (-1, 1):
        ps.append(wobble(box(c1, (0, .13, s * (h - .07)), (SZ - .1, .26, .13), bevel=.045, seg=1), .012, 2.1, s))
        ps.append(wobble(box(c2, (s * (h - .07), .13, 0), (.13, .26, SZ - .1), bevel=.045, seg=1), .012, 2.1, s + 3))
        for q in (-1, 1): ps.append(cyl(0x9a6440, (s * (h - .06), .19, q * (h - .06)), .125, .4, bevel=.04, seg=10))


def soil():
    """Tarla: tahta kasalı yatak, z=-1,0,1'de kabarık sürülmüş sırtlar (ekinler bunların üstüne oturur)."""
    r = random.Random(2)
    def f(x, z):
        ridge = (.5 + .5 * math.cos(2 * math.pi * z)) ** .8
        edge = min(1, (1.42 - abs(x)) / .22)
        return .13 + .19 * ridge * max(edge, 0) ** .5 + .014 * math.sin(x * 9 + z * 5) + .01 * math.sin(x * 23 - z * 13)
    s = grid(0x9c6640, SZ - .2, SZ - .2, 15, 31, f)
    shade(s, lambda g: .58 + 1.65 * np.clip(g[:, 1] - .1, 0, .3))
    ps = [s]
    for i in range(20):
        x, z = r.uniform(-1.3, 1.3), r.uniform(-1.3, 1.3)
        q = r.uniform(.03, .07)
        ps.append(ball((0x8a5836, 0xa9734b, 0x7a4c2f)[i % 3], (x, f(x, z) + q * .3, z), (q, q * .75, q), (r.random(), r.random(), 0), 0))
    plank_frame(ps, 0xcf9560, 0xc48a56)
    return join(ps, 'plot_soil')


def locked():
    """Kilitli tarla: yabani ot basmış yatak, taşlar, kütük ve boş tabela."""
    r = random.Random(4)
    f = lambda x, z: .10 + .05 * math.sin(x * 2.1 + 1) * math.cos(z * 1.8) + .05 * max(0, 1 - (x * x + z * z) / 2)
    s = grid(0x7fbf58, SZ - .2, SZ - .2, 13, 13, f)
    blend(s, 0xa87a4c, lambda g: .75 * (np.sin(g[:, 0] * 2.7 + 1) * np.sin(g[:, 2] * 2.3 + 2) > .45))
    ps = [s]
    for i in range(30):
        x, z = r.uniform(-1.25, 1.25), r.uniform(-1.25, 1.25)
        if abs(x) < .6 and -.1 < z < .6: continue
        for k in range(5):
            a = k * 1.26 + r.random(); h = r.uniform(.2, .4)
            b = blade((0x4f9438, 0x67ab45, 0x5a9c3f)[(i + k) % 3], (0x9ad86a, 0xb2e27a, 0x86c95c)[(i + k) % 3], [(x + .03 * math.cos(a), f(x, z), z + .03 * math.sin(a)), (x + .09 * math.cos(a), f(x, z) + h * .6, z + .09 * math.sin(a)), (x + .2 * math.cos(a), f(x, z) + h, z + .2 * math.sin(a))], [.034, .036, 0], None, side=(-math.sin(a), 0, math.cos(a)))
            ps.append(soften(b, lambda g: (g - np.array((x, 0, z))) * np.array((1, 0, 1)) + np.array((0, .35, 0)), .85))
    for x, z, q in ((-.95, .85, .2), (-.72, 1.02, .13), (1.02, -.75, .22), (.82, -1.0, .13), (1.05, .95, .15)):
        ps.append(place(pebble((q, q * .75, q * .85), 0xddd0bc, 9, .74, x * 5, True, 4), (x, .12 + q * .35, z), (0, x * 5, 0)))
    ps.append(tube(0x8a5a36, [(0, 0, .2), (.02, .5, .2), (0, 1.12, .2)], .07, 8))
    for y, w, a in ((1.12, 1.1, .03), (.82, 1.02, -.03)): ps.append(wobble(box((0xd9a066, 0xcf955b)[y < 1], (0, y, .29), (w, .27, .08), (0, 0, a), .035), .01, 3))
    ps += [ball(0x7a5a46, (x, y, .34), .025, detail=1) for x in (-.42, .42) for y in (1.12, .82)]
    plank_frame(ps, 0xa58a6a, 0x9a7f60)
    return join(ps, 'plot_locked')


def build():
    T, S, Q, Bu = trunk(), stump(), sapling(), bush()
    # Üç ayrı silüet: yuvarlak top, basık-geniş şemsiye, iki katlı
    sets = [[((0, .55, 0), (1.18, 1.05, 1.18)), ((.74, .30, .30), .74), ((-.72, .34, -.12), .76), ((.08, 1.28, .05), .74), ((-.22, .28, .78), .66), ((.15, .34, -.74), .66)],
            [((0, .28, 0), (1.42, .66, 1.32)), ((.98, .16, .22), (.72, .54, .70)), ((-1.0, .20, .0), (.74, .56, .72)), ((.12, .82, -.05), (.98, .58, .92)), ((-.25, .12, .86), (.72, .52, .60)), ((.3, .14, -.82), (.72, .52, .6))],
            [((0, .12, 0), (1.22, .62, 1.18)), ((.66, .05, .42), (.66, .5, .6)), ((-.68, .08, .30), (.66, .5, .62)), ((.02, .85, 0), (.56, .5, .56)), ((.02, 1.42, .0), (.86, .62, .84)), ((.05, 1.92, .0), (.5, .42, .5))]]
    crowns = [crown(i, b, (250, 250, 262)[i], i + 1, (900, 900, 1000)[i]) for i, b in enumerate(sets)]
    So, Lo = soil(), locked()
    for o in (So, Lo): o['aci'] = 62
    for o in (T, S, Q, Bu, So, Lo): ao([o], .5, .6, rays=20, ground=o in (T, S, Q, Bu))
    out = []
    for o, f, b, core in crowns:
        ao([o], .55, .38, rays=14, ground=False, tint=(.45, .6, .62)); o['aci'] = 180
        bpy.data.objects.remove(core); out += [o, f, b]
    # Eski adlar: oyun kodu yeni adlara geçene kadar 0 numaralı taca göre durur
    old = []
    for q, n in ((out[1], 't_apples'), (out[2], 't_blossoms')):
        c = q.copy(); c.data = q.data.copy(); bpy.context.collection.objects.link(c); c.name = c.data.name = n; old.append(c)
    return [T, *out, *old, S, Q, Bu, So, Lo]


def pose(objs):
    d = {o.name: o for o in objs}
    for n in ('t_crown0', 't_crown1', 't_crown2'): shade(d[n], lambda g: np.tile(lin(0x6fd05c) , (len(g), 1)))
    shade(d['bush'], lambda g: np.tile(lin(0x72cc5a), (len(g), 1)))
    out = []
    def cp(n, pos):
        c = d[n].copy(); c.data = d[n].data.copy(); bpy.context.collection.objects.link(c); place(c, pos); out.append(c)
    for i in range(3): cp('t_trunk', (i * 3.4 - 3.4, 0, -2)); cp(f't_crown{i}', (i * 3.4 - 3.4, 2, -2))
    cp('t_crown0_fruit', (-3.4, 2, -2)); cp('t_crown2_bloom', (3.4, 2, -2)); cp('t_stump', (-4.2, 0, 1.4)); cp('t_sapling', (-3.2, 0, 1.8)); cp('bush', (4.3, 0, 1.2)); cp('plot_soil', (-1, 0, 2.3)); cp('plot_locked', (2.3, 0, 2.3))
    for o in objs: o.hide_render = True
    return out
