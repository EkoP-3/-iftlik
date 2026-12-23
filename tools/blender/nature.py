"""Ağaç, kütük, fidan, çalı ve tarla yatakları. Yapraklar açık gri-yeşil tonlu: mevsim rengi oyunda çarpılır."""
from lib import *

BARK, WHITE = 0xa06a45, 0xffffff
rnd = random.Random(3)


def trunk():
    ps = [tube(BARK, [(0, 0, 0), (.05, .6, .02), (-.03, 1.2, 0), (.02, 1.95, 0)], [.36, .25, .22, .24], 12)]
    for a, l in ((.3, .62), (1.5, .5), (2.6, .6), (3.9, .52), (5.1, .58)):
        ps.append(tube(BARK, [(.1 * math.cos(a), .42, .1 * math.sin(a)), (.3 * math.cos(a), .14, .3 * math.sin(a)), (l * math.cos(a), .0, l * math.sin(a))], [.15, .13, .05], 8))
    ps.append(tube(BARK, [(0, 1.25, 0), (.3, 1.6, .1), (.55, 2.05, .15)], [.13, .1, .07], 8))
    ps.append(tube(BARK, [(0, 1.35, 0), (-.28, 1.7, -.05), (-.5, 2.1, -.1)], [.12, .09, .07], 8))
    t = fuse(ps, .045, 3, 900, 't_trunk')
    shade(t, lambda g: .9 + .13 * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 7 + g[:, 1] * 1.5) + .06 * g[:, 1])
    blend(t, 0x86b257, lambda g: .5 * np.clip(1 - g[:, 1] / .3, 0, 1) * (np.sin(np.arctan2(g[:, 2], g[:, 0]) * 2) > 0))
    knot = ring(0x7c4e33, (.02, .95, .235), .07, .025, (math.pi / 2, 0, 0), seg=14, tube=6)
    return join([t, knot], 't_trunk')


def crown(name, blobs, count, seed):
    """Taç: kaynaşmış kütle + yüzeyini kaplayan yapraklar. Orijin: taç merkezi (oyunda y=2.0)."""
    r = random.Random(seed)
    core = fuse([ball(WHITE, p, s) for p, s in blobs], .11, 4, 600)
    shade(core, lambda g: np.clip(.60 + .2 * (g[:, 1] + .5), .4, .9))
    me = core.data
    fs = [(p.center.copy(), p.normal.copy(), p.area) for p in me.polygons]
    tot = np.cumsum([f[2] for f in fs])
    leaves = []
    for i in range(count):
        c, n, _ = fs[int(np.searchsorted(tot, r.random() * tot[-1]))]
        g, gn = Vector((c.x, c.z, -c.y)), Vector((n.x, n.z, -n.y))
        if gn.y < -.55: continue
        j = Vector((r.uniform(-1, 1), r.uniform(-.2, 1), r.uniform(-1, 1))) * .55
        k = r.uniform(.80, 1.02) * min(1.0, .74 + .2 * (g.y + .4))
        tone = np.array([1.0, 1.0, .92]) * k if r.random() > .2 else np.array([1.0, 1.0, .74]) * min(1, k * 1.14)
        leaves.append(leaf(tone, g + gn * r.uniform(.0, .09), gn + j, r.uniform(.33, .48), .62, .32, r.random() * 6.28))
    return join([core, *leaves], name)


def fruit(name, color, blob_r, kind):
    r = random.Random(5); ps = []
    for i in range(7):
        a = i * 2.4 + r.random(); y = r.uniform(.0, 1.0); R = 1.36 * math.sqrt(max(1 - ((y - .5) / 1.15) ** 2, .1))
        p = (R * math.cos(a), y, R * math.sin(a))
        if kind == 'apple':
            ap = lathe(color, [(0, -.11), (.06, -.115), (.12, -.05), (.135, .03), (.1, .1), (.04, .11), (0, .08)], p, (r.uniform(-.2, .2), 0, r.uniform(-.2, .2)), seg=12)
            ps += [ap, tube(0x7a4b2e, [(p[0], p[1] + .08, p[2]), (p[0] + .02, p[1] + .17, p[2])], .014, 5), ball(0xffffff, (p[0] * 1.06 + .0, p[1] + .05, p[2] * 1.06), (.03, .035, .03), detail=1)]
        else:
            for k in range(5):
                b = k * 2 * math.pi / 5
                ps.append(place(ball(color, (.075 * math.cos(b), .02, .075 * math.sin(b)), (.065, .03, .065), detail=1), p, (r.uniform(.2, .8) * math.sin(a), 0, -r.uniform(.2, .8) * math.cos(a))))
            ps.append(ball(0xffd45c, (p[0], p[1] + .04, p[2]), .04, detail=1))
    return join(ps, name)


def stump():
    ps = [cyl(BARK, (0, .22, 0), .4, .44, r2=.31, bevel=.03, seg=16)]
    for a, l in ((.3, .62), (1.5, .52), (2.6, .6), (3.9, .54), (5.1, .58)):
        ps.append(tube(BARK, [(.18 * math.cos(a), .24, .18 * math.sin(a)), (.36 * math.cos(a), .1, .36 * math.sin(a)), (l * math.cos(a), 0, l * math.sin(a))], [.13, .11, .04], 8))
    s = fuse(ps, .035, 2, 700)
    top = cyl(0xf6d6a2, (0, .45, 0), .285, .04, bevel=.012, seg=20)
    rs = [ring(0xd9a368, (0, .468, 0), R, .011, seg=20, tube=4) for R in (.08, .15, .215)]
    return join([s, top, *rs, leaf(0x7acb62, (.3, .3, .2), (.6, .8, .5), .2), leaf(0x5cb452, (.33, .25, .1), (1, .5, .2), .18)], 't_stump')


def sapling():
    ps = [tube(0x7fa84a, [(0, 0, 0), (.02, .25, 0), (0, .5, .01)], [.035, .028, .018], 7)]
    for i in range(7):
        a = i * 2.4; y = .2 + i * .055
        ps.append(leaf(0x8fe07a if i % 2 else 0x6cc65a, (.11 * math.cos(a), y, .11 * math.sin(a)), (math.cos(a) * .5, 1, math.sin(a) * .5), .24, .55, .3, -a + 1.57))
    return join(ps, 't_sapling')


def bush():
    r = random.Random(11)
    core = fuse([ball(WHITE, (0, .26, 0), (.46, .34, .44)), ball(WHITE, (.34, .2, .1), .27), ball(WHITE, (-.3, .19, -.06), .28), ball(WHITE, (.02, .16, .3), .24)], .06, 3, 260)
    shade(core, lambda g: .55 + .5 * g[:, 1])
    fs = [(p.center.copy(), p.normal.copy()) for p in core.data.polygons]; ls = []
    for i in range(95):
        c, n = fs[r.randrange(len(fs))]; g, gn = Vector((c.x, c.z, -c.y)), Vector((n.x, n.z, -n.y))
        if g.y < .05: continue
        k = r.uniform(.78, 1.0) * (.76 + .4 * g.y)
        ls.append(leaf(np.array([1, 1, .9]) * k, g + gn * .03, gn + Vector((r.uniform(-1, 1), r.uniform(0, 1), r.uniform(-1, 1))) * .5, r.uniform(.2, .29), .6, .3, r.random() * 6))
    return join([core, *ls], 'bush')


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
        ps.append(wobble(box(c1, (0, .13, s * (h - .07)), (SZ - .1, .26, .13), bevel=.045), .012, 2.1, s))
        ps.append(wobble(box(c2, (s * (h - .07), .13, 0), (.13, .26, SZ - .1), bevel=.045), .012, 2.1, s + 3))
        for q in (-1, 1): ps.append(cyl(0x9a6440, (s * (h - .06), .19, q * (h - .06)), .125, .4, bevel=.04, seg=12))


def soil():
    """Tarla: tahta kasalı yatak, z=-1,0,1'de kabarık sürülmüş sırtlar (ekinler bunların üstüne oturur)."""
    r = random.Random(2)
    def f(x, z):
        ridge = (.5 + .5 * math.cos(2 * math.pi * z)) ** .8
        edge = min(1, (1.42 - abs(x)) / .22)
        return .13 + .19 * ridge * max(edge, 0) ** .5 + .014 * math.sin(x * 9 + z * 5) + .01 * math.sin(x * 23 - z * 13)
    s = grid(0x9c6640, SZ - .2, SZ - .2, 20, 31, f)
    shade(s, lambda g: .58 + 1.65 * np.clip(g[:, 1] - .1, 0, .3))
    ps = [s]
    for i in range(20):
        x, z = r.uniform(-1.3, 1.3), r.uniform(-1.3, 1.3)
        q = r.uniform(.03, .07)
        ps.append(ball((0x8a5836, 0xa9734b, 0x7a4c2f)[i % 3], (x, f(x, z) + q * .3, z), (q, q * .75, q), (r.random(), r.random(), 0), 1))
    plank_frame(ps, 0xcf9560, 0xc48a56)
    return join(ps, 'plot_soil')


def locked():
    """Kilitli tarla: yabani ot basmış yatak, taşlar, kütük ve boş tabela."""
    r = random.Random(4)
    f = lambda x, z: .10 + .05 * math.sin(x * 2.1 + 1) * math.cos(z * 1.8) + .05 * max(0, 1 - (x * x + z * z) / 2)
    s = grid(0x7fbf58, SZ - .2, SZ - .2, 18, 18, f)
    blend(s, 0xa87a4c, lambda g: .75 * (np.sin(g[:, 0] * 2.7 + 1) * np.sin(g[:, 2] * 2.3 + 2) > .45))
    ps = [s]
    for i in range(30):
        x, z = r.uniform(-1.25, 1.25), r.uniform(-1.25, 1.25)
        if abs(x) < .6 and -.1 < z < .6: continue
        for k in range(5):
            a = k * 1.26 + r.random(); h = r.uniform(.2, .4)
            ps.append(leaf((0x67ab45, 0x86c95c, 0x5a9c3f)[(i + k) % 3], (x + .07 * math.cos(a), f(x, z) + h * .42, z + .07 * math.sin(a)), (math.cos(a), .55, math.sin(a)), h, .26, .4, 1.57 if k % 2 else -1.57))
    for x, z, q in ((-.95, .85, .2), (-.72, 1.02, .13), (1.02, -.75, .22), (.82, -1.0, .13), (1.05, .95, .15)):
        o = ball(0xcfc6b8, detail=2); deform(o, lambda g: np.sign(g) * np.abs(g) ** .75); ps.append(place(o, (x, .12 + q * .3, z), (0, x * 5, 0), (q, q * .7, q * .85)))
    ps.append(tube(0x8a5a36, [(0, 0, .2), (.02, .5, .2), (0, 1.12, .2)], .07, 8))
    for y, w, a in ((1.12, 1.1, .03), (.82, 1.02, -.03)): ps.append(wobble(box((0xd9a066, 0xcf955b)[y < 1], (0, y, .29), (w, .27, .08), (0, 0, a), .035), .01, 3))
    ps += [ball(0x7a5a46, (x, y, .34), .025, detail=1) for x in (-.42, .42) for y in (1.12, .82)]
    plank_frame(ps, 0xa58a6a, 0x9a7f60)
    return join(ps, 'plot_locked')


def build():
    T, S, Q, Bu = trunk(), stump(), sapling(), bush()
    c1 = crown('t_crown0', [((0, .55, 0), (1.12, .98, 1.12)), ((.72, .25, .25), .72), ((-.68, .28, -.2), .72), ((.1, 1.22, .05), .72), ((-.1, .25, .75), .62), ((.1, .3, -.75), .62)], 400, 1)
    c2 = crown('t_crown1', [((0, .35, 0), (1.18, .75, 1.18)), ((.1, 1.0, 0), (.9, .7, .9)), ((0, 1.6, 0), (.55, .55, .55)), ((.75, .15, -.3), .55), ((-.6, .15, .5), .58)], 390, 2)
    c3 = crown('t_crown2', [((.45, .45, .2), .88), ((-.5, .6, -.1), .92), ((0, .3, .55), .75), ((.05, .95, -.35), .8), ((.6, .95, -.1), .55), ((-.2, 1.25, .1), .62)], 400, 3)
    F, Bl = fruit('t_apples', 0xff5a50, 1.2, 'apple'), fruit('t_blossoms', 0xffc4dd, 1.2, 'b')
    So, Lo = soil(), locked()
    for o in (T, S, Q, Bu, So, Lo): ao([o], .5, .6, rays=20, ground=o in (T, S, Q, Bu))
    for o in (c1, c2, c3): ao([o], .6, .5, rays=14, ground=False, tint=(.45, .6, .62))
    return [T, c1, c2, c3, F, Bl, S, Q, Bu, So, Lo]


def pose(objs):
    d = {o.name: o for o in objs}
    for n in ('t_crown0', 't_crown1', 't_crown2'): shade(d[n], lambda g: np.tile(lin(0x6fd05c) , (len(g), 1)))
    shade(d['bush'], lambda g: np.tile(lin(0x72cc5a), (len(g), 1)))
    out = []
    def cp(n, pos):
        c = d[n].copy(); c.data = d[n].data.copy(); bpy.context.collection.objects.link(c); place(c, pos); out.append(c)
    for i in range(3): cp('t_trunk', (i * 3.4 - 3.4, 0, -2)); cp(f't_crown{i}', (i * 3.4 - 3.4, 2, -2))
    cp('t_apples', (-3.4, 2, -2)); cp('t_blossoms', (3.4, 2, -2)); cp('t_stump', (-4.2, 0, 1.4)); cp('t_sapling', (-3.2, 0, 1.8)); cp('bush', (4.3, 0, 1.2)); cp('plot_soil', (-1, 0, 2.3)); cp('plot_locked', (2.3, 0, 2.3))
    for o in objs: o.hide_render = True
    return out
