"""Çevre canlıları: serçe, kelebek, balık (src/world/ambient.ts).

`a_bird_body`, `a_bird_wing`, `a_bfly_wing` ŞİFRELİ renktedir: kırmızı = ana renk ağırlığı, yeşil = ikinci renk, mavi = koyu
desen. Oyunda her canlı kendi iki rengini verir; AO çarpanı üç kanalda da aynıdır. Kanatların ekseni x=0'dadır, +x'e uzanır.
"""
from lib import *
from lib import _obj

MAIN, SECOND, DARK = 0xff0000, 0x00ff00, 0x0000ff
INK, WHITE = 0x3a2430, 0xffffff
g_ = lambda g, c, r: np.exp(-(((g - np.array(c)) / np.array(r)) ** 2).sum(1))


def bird():
    """Tombul serçe: gövde ve baş tek damla. Ayak y=0, boy ~0.40, ileri +z."""
    b = fuse([ball(MAIN, (0, .175, -.01), (.142, .13, .165)), ball(MAIN, (0, .275, .075), (.115, .108, .11)),
              box(MAIN, (0, .2, -.215), (.08, .032, .15), (.3, 0, 0), .015)], voxel=.017, smooth=3, tris=230)
    # Karın, yanak ve kaş altı ikinci renge döner; geçiş yumuşak
    blend(b, SECOND, lambda g: np.clip((.215 - g[:, 1]) / .07 + (g[:, 2] - .02) / .13, 0, 1) * np.clip((g[:, 2] + .13) / .06, 0, 1))
    blend(b, SECOND, lambda g: 1.1 * (g_(g, (.085, .262, .135), (.05, .042, .06)) + g_(g, (-.085, .262, .135), (.05, .042, .06))))
    blend(b, DARK, lambda g: .55 * np.clip((-.2 - g[:, 2]) / .06, 0, 1))
    b.name = 'a_bird_body'
    f = []
    for s in (-1, 1):
        f += [ball(INK, (s * .067, .306, .157), (.0225, .027, .015), (-.25, s * .4, 0), 1), ball(WHITE, (s * .067 + .007, .319, .168), .0085, detail=1),
              ball(0xff9a8f, (s * .092, .262, .148), (.02, .014, .01), (0, s * .6, 0), 1)]
    f += [lathe(0xffa53a, [(0, .058), (.013, .03), (.027, 0), (0, -.004)], (0, .272, .178), (math.pi / 2 + .12, 0, 0), (1.1, 1, .8), seg=7)]
    face = join(f, 'a_bird_face')
    legs = join([o for s in (-1, 1) for o in (box(0xe8893a, (s * .048, .03, .01), (.013, .066, .013), bevel=0, seg=1), box(0xe8893a, (s * .048, .006, .026), (.03, .012, .055), bevel=0, seg=1))], 'a_bird_legs')
    # Kanat: omuzdan (x=0) dışa; uçta iki kat tüy
    w = []
    for c, x, z, rx, rz, a in ((MAIN, .1, .0, .115, .062, -.12), (MAIN, .135, -.045, .11, .036, -.42), (DARK, .15, -.02, .115, .026, -.26)):
        w.append(ball(c, (x, -.004 if c == DARK else 0, z), (rx, .016, rz), (0, -a, 0), 1 if c == DARK else 2))
    w = fuse(w, voxel=.012, smooth=1, tris=64)
    blend(w, SECOND, lambda g: .9 * np.exp(-((g[:, 0] - .115 - g[:, 2] * .5) / .022) ** 2))
    shade(w, lambda g: .84 - .1 * (g[:, 0] > .17))  # sırttan koyu: katlıyken de okunur
    w.name = 'a_bird_wing'
    return [b, face, legs, w]


def sheet(outline, name):
    """İnce, hafif kubbeli kanat yaprağı: ortası şişkin fan. Oyunda iki yüzü de çizilir."""
    bm = bmesh.new()
    n = len(outline)
    cx, cz = np.mean([p[0] for p in outline]) * .95, np.mean([p[1] for p in outline])
    rim = [bm.verts.new(P((x, 0, z))) for x, z in outline]
    mid = [bm.verts.new(P((cx + (x - cx) * .8, .012, cz + (z - cz) * .8))) for x, z in outline]
    c = bm.verts.new(P((cx, .02, cz)))
    for i in range(n):
        j = (i + 1) % n
        for f in ((rim[i], rim[j], mid[j], mid[i]), (mid[i], mid[j], c)):
            fc = bm.faces.new(f); fc.normal_update()
            if fc.normal.z < 0: fc.normal_flip()
    o = _obj(bm, MAIN); o.name = name
    k = np.zeros(2 * n + 1); k[:n] = 1
    col = colors(o); col[:, :3] = np.outer(1 - k, [1, 0, 0]) + np.outer(k, [0, 0, 1]); set_colors(o, col)
    return o


def butterfly():
    """Kanat açıklığı 0.44. Üst ve alt kanat tek yaprakta; kenar koyu, içte ikinci renkten benek."""
    a = lambda c, r, t: (c[0] + r[0] * math.cos(t), c[1] + r[1] * math.sin(t))
    up = [a((.118, .062), (.105, .078), t) for t in np.linspace(-1.15, 2.75, 10)]
    lo = [a((.088, -.072), (.074, .07), t) for t in np.linspace(-2.7, .75, 8)]
    w = sheet([(.006, .012), *lo, *up], 'a_bfly_wing')
    deform(w, lambda g: np.stack([g[:, 0], g[:, 1] + .12 * g[:, 0] ** 2, g[:, 2]], 1))
    blend(w, SECOND, lambda g: .95 * g_(g, (.135, .02, .068), (.055, 9, .042)) + .85 * g_(g, (.095, .02, -.075), (.04, 9, .04)))
    body = lathe(0x5a4250, [(0, -.1), (.015, -.06), (.018, .015), (.021, .055), (.014, .08), (0, .086)], (0, .004, 0), (math.pi / 2, 0, 0), seg=6)
    ant = [box(0x5a4250, (s * .025, .03, .11), (.007, .007, .07), (-.35, s * .5, 0), 0, 1) for s in (-1, 1)]
    return [w, join([body, *ant], 'a_bfly_body')]


def fish():
    """Tombul balık: burun +z, boy ~0.62."""
    k = np.linspace(0, 1, 10)
    b = lathe(0xff8457, [(.158 * math.sin(math.pi * t ** .6) ** .62 * (1 - .25 * t) if 0 < t < 1 else (0 if t == 0 else .02), .29 - .5 * t) for t in (1 - np.cos(k * math.pi)) / 2], rot=(math.pi / 2, 0, 0), scale=(.78, 1, 1.05), seg=12)
    blend(b, 0xfff3dc, lambda g: np.clip((-.02 - g[:, 1]) / .05, 0, 1))
    blend(b, 0xffd45c, lambda g: .9 * np.exp(-((g[:, 1] - .005) / .03) ** 2) * (g[:, 2] < .16))
    blend(b, 0xe0543c, lambda g: .8 * np.clip((g[:, 1] - .09) / .05, 0, 1))
    fin = lambda pts, c: flat(pts, c)
    ps = [b, fin([(0, 0, -.2), (0, .15, -.36), (0, .1, -.31), (0, .0, -.29), (0, -.1, -.31), (0, -.14, -.35)], 0xffc24d),
          fin([(0, .12, .08), (0, .23, -.03), (0, .2, -.09), (0, .11, -.1)], 0xffc24d)]
    for s in (-1, 1):
        ps += [place(fin([(0, 0, .02), (0, .05, -.09), (0, -.02, -.11), (0, -.035, -.02)], 0xffc24d), (s * .115, -.03, .07), (0, s * -.6, s * .5)),
               ball(WHITE, (s * .103, .045, .185), (.02, .036, .036), (0, s * .3, 0), 2), ball(INK, (s * .118, .046, .19), (.01, .025, .025), (0, s * .3, 0), 2), ball(WHITE, (s * .126, .056, .197), .008, detail=1),
               ball(0xff9a8f, (s * .108, -.008, .2), (.008, .018, .022), (0, s * .3, 0), 1)]
    return join(ps, 'a_fish')


def flat(pts, color):
    """İki yüzlü ince yüzgeç."""
    bm = bmesh.new()
    for off in (.004, -.004):
        v = [bm.verts.new(P((p[0] + off, p[1], p[2]))) for p in pts]
        c = bm.verts.new(P(np.mean(pts, 0) + np.array([off * 3, 0, 0])))
        for i in range(len(v)):
            q = (v[i], v[(i + 1) % len(v)], c)
            f = bm.faces.new(q); f.normal_update()
            if f.normal.x * off < 0: f.normal_flip()
    return _obj(bm, color)


def build():
    out = [*bird(), *butterfly(), fish()]
    ao([out[0]], dist=.12, strength=.35, tint=(1, 1, 1))
    return out



def pose(objs):
    """Önizleme: şifreli renkleri gerçek renge çevirir, parçaları yan yana dizer."""
    def real(o, m, s, d):
        c = colors(o); c[:, :3] = c[:, :1] * lin(m) + c[:, 1:2] * lin(s) + c[:, 2:3] * lin(d); set_colors(o, c); return o
    n = {o.name: o for o in objs}
    def dup(o):
        q = o.copy(); q.data = o.data.copy(); bpy.context.collection.objects.link(q); return q
    out = []
    for i, (m, s, x) in enumerate(((0xb98256, 0xfff0d8, -.5), (0x8c6a50, 0xff8a4a, 0), (0x5fa8e8, 0xffe27a, .5))):
        out += [place(real(dup(n['a_bird_body']), m, s, 0x5a3a34), (x, 0, 0)), place(dup(n['a_bird_face']), (x, 0, 0)), place(dup(n['a_bird_legs']), (x, 0, 0))]
        for sx in (1, -1):
            w = real(dup(n['a_bird_wing']), m, s, 0x5a3a34)
            if i == 2: out.append(place(w, (x + sx * .095, .225, 0), (0, 0, sx * .5), (sx, 1, 1)))
            else:  # katlı: boyuna uzanan kanat gövdenin yanına yatar (ambient.ts'teki dönüşümle aynı)
                deform(w, lambda g, sx=sx, x=x: np.stack([x + sx * (.137 + g[:, 1] - .2 * g[:, 0] - .1 * np.abs(g[:, 2])), .205 + g[:, 2] - .12 * g[:, 0], .06 - g[:, 0] * .95], 1))
                if sx > 0: w.data.flip_normals()
                out.append(w)
    for i, (m, s) in enumerate(((0xff9a3c, 0xffe27a), (0x8fb8ff, 0xffffff), (0xff8fc0, 0xfff0a0))):
        x = -.55 + i * .55
        out.append(place(dup(n['a_bfly_body']), (x, .1, .55)))
        for sx in (1, -1): out.append(place(real(dup(n['a_bfly_wing']), m, s, 0x4a3040), (x, .105, .55), (0, 0, sx * .35), (sx, 1, 1)))
    out.append(place(dup(n['a_fish']), (1.0, .25, .35), (0, .9, 0)))
    for o in objs: bpy.data.objects.remove(o)
    return out
