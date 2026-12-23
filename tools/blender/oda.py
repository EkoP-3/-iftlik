"""İç mekânların ortak parçaları: yuvarlak oda duvarı, porthole pencere, saksılar, mutfak ve raf eşyası.
Açı kuralı oyundaki gibi: a=0 doğu, pi/2 kuzey (arka duvar), pi batı, 3pi/2 güney (kamera)."""
from kit import *
from lib import _rgb, _obj
from props import _shroom

PI = math.pi
MINT, MINT_L, MINT_D = 0x9fd8bd, 0xbce6cf, 0x74b79a
SIVA, SIVA_L, SIVA_D = 0xffedd0, 0xfff6e6, 0xe2c79a
CORAL, LILAC, LILAC_L, BUTTER = 0xff8f86, 0xb59be8, 0xd6c6f7, 0xffe19a
TERRA, TERRA_D = 0xe58a62, 0xc76d49


def smooth(x):
    x = min(max(x, 0.), 1.); return x * x * (3 - 2 * x)


class Ring:
    """Yuvarlak oda: W(a, y, içeri) noktası ve duvara eşya oturtma."""
    def __init__(s, R): s.R = R
    def W(s, a, y, inset=0.): r = s.R - inset; return Vector((r * CO(a), y, -r * SI(a)))
    def face(s, a): return math.atan2(-CO(a), SI(a))
    def on(s, ps, a, y=0., inset=0., dx=0., turn=0.):
        """Parça listesi: yerel +z odaya, +x duvar boyunca sağa bakar."""
        return at(at(ps, (dx, 0, 0), (0, turn, 0)), tuple(s.W(a, y, inset)), (0, s.face(a), 0))
    def path(s, a0, a1, y, inset, step=.09):
        n = max(1, math.ceil(abs(a1 - a0) / step)); f = y if callable(y) else lambda a: y
        return [s.W(a0 + (a1 - a0) * i / n, f(a0 + (a1 - a0) * i / n), inset) for i in range(n + 1)]


def disc_up(p, R, c0, c1, n=10, puff=.0):
    """Yatay düz daire (toprak, çay, zemin)."""
    p = Vector(p); return fan(p + Vector((0, puff, 0)), [p + pol(-k * TAU / n, R, 0) for k in range(n)], c0, c1, (0, 1, 0))


def bands(rows, cols, hint=(0, 1, 0), d=.004):
    """Geniş düz yüzeyde renk geçişi. Her şerit ayrı parça: derlemedeki sadeleştirme (tools/models) düz yüzeydeki geçişi yutmasın.
    Sonraki şerit öncekinin altına biraz girer; arada çatlak görünmez."""
    h = Vector(hint).normalized() * d; out = []
    for i in range(len(rows) - 1):
        A = [Vector(p) - h * i for p in rows[i]]; B_ = [Vector(p) - h * i for p in rows[i + 1]]; A = [a.lerp(b, -.10) for a, b in zip(A, B_)] if i else A; out.append(patch([A, B_], [cols[i], cols[i + 1]], hint))
    return out


def pot(r=.13, h=.2, c=TERRA, soil=True, seg=12):
    """Saksı, taban y=0; toprağın üstü h*.9."""
    d = _rgb(c); b = lathe(c, [(r * .62, 0), (r * .70, h * .02), (r * .90, h * .70), (r * 1.04, h * .72), (r * 1.08, h * .80), (r * 1.06, h * .97), (r * .92, h), (r * .88, h * .86)], seg=seg)
    shade(b, lambda g: .84 + .24 * np.clip(g[:, 1] / h, 0, 1)); return [b] + ([disc_up((0, h * .87, 0), r * .9, 0x7a4c2f, 0x5e3a26, 9, .02)] if soil else [])


def plant(kind, s=1., seed=0):
    """Küçük pencere önü bitkisi; dip y=0."""
    r = random.Random(seed); ps = []
    if kind == 'top':  # yuvarlak yastık (şimşir)
        ps += [leaf(LEAFS[i % 3], pol(i * 2.4, .07 * math.sqrt(i / 3), .05 + .07 * (1 - i / 14)), (CO(i * 2.4) * (i / 14), 1, SI(i * 2.4) * (i / 14)), .13, .8, .35, r.random() * 6) for i in range(12)]
    elif kind == 'cicek': ps += posy((0, .02, 0), (0xff9ec7, 0xffffff, 0xffd45c), 5, .10, .055, seed)
    elif kind == 'pembe': ps += posy((0, .02, 0), (0xff7f96, 0xff9ec7), 5, .10, .055, seed)
    elif kind == 'lale':
        for k in range(3):
            a = k * 2.1 + seed; b, t = pol(a, .02, 0), pol(a, .07, .17 + .03 * k); ps += [stem(0x5cb452, [b, t], [.011, .009], 3), spindle((0xff8fb8, 0xffd45c, 0xff8a5c)[k], t - Vector((0, .01, 0)), t + Vector((0, .085, 0)), .042, 6, .45, 0xffe0d0)]
        for k in range(4): ps.append(blade(0x4a9e4c, 0x8ed977, [pol(k * 1.7, .02, 0), pol(k * 1.7, .06, .09), pol(k * 1.7, .12, .12)], [.02, .025, 0], .2))
    elif kind == 'kaktus':
        b = lathe(0x5fae6e, [(.05, 0), (.075, .05), (.07, .12), (.035, .17), (0, .18)], seg=10); g = coords(b); k = np.round(np.arctan2(g[:, 2], g[:, 0]) / TAU * 10); q = np.where(k % 2 == 0, 1.14, .9); set_coords(b, g * np.stack([q, np.ones(len(g)), q], 1)); shade(b, lambda _: np.where(k % 2 == 0, 1.15, .85)); ps += [b] + blossom((.0, .185, 0), .045, 0xff8fb8, 0xffd45c)
    elif kind == 'sarkan':
        ps += plant('top', 1, seed + 1)
        for k in range(4): a = k * 1.6 + r.random(); ps += ivy([pol(a, .08, .05), pol(a, .17, .02), pol(a, .19, -.12), pol(a, .18, -.26)], 5, .08, seed + k, (CO(a), .2, SI(a)), spread=.02)
    return at(ps, scale=s)


def hanging(L=.55, c=TERRA, seed=0, arm=.75, n=8):
    """Duvar kolundan sarkan saksı: orijin duvardaki kol dibi, +z odaya. Saksı ağzı y=-L."""
    r = random.Random(seed); ps = [stem(0x6b4a3a, [(0, -.22, .0), (0, .0, .10), (0, .06, arm * .6), (0, 0, arm)], [.026, .024, .022, .018], 6), stem(0x6b4a3a, [(0, -.26, .03), (0, -.10, .10), (0, .035, arm * .45)], .014, 4), ball(BRASS, (0, .0, arm), .034, detail=1)]
    q = [lathe(c, [(0, -.24), (.10, -.235), (.20, -.13), (.235, .0), (.25, .01), (.25, .055), (.225, .06), (.21, .01)], seg=14), disc_up((0, .02, 0), .22, 0x7a4c2f, 0x5e3a26, 9, .02)]; shade(q[0], lambda g: .9 + .5 * (g[:, 1] + .05))
    for k in range(3): a = k * TAU / 3 + .5; q.append(stem(ROPE, [pol(a, .235, .05), (0, L, 0)], .010, 3))
    for i in range(12): a = i * 2.4; w = .19 * math.sqrt((i + .5) / 12); q.append(leaf(LEAFS[i % 3], pol(a, w, .09 + .05 * (1 - w / .19)), (CO(a) * .9, .9, SI(a) * .9), .17, .75, .3, r.random() * 6))
    for k in range(n):
        a = k * TAU / n + r.uniform(-.2, .2); l = r.uniform(.35, .85); pts = [pol(a, .20, .07), pol(a, .29, .04), pol(a, .315, -.16 * l), pol(a, .30, -.55 * l), pol(a, .315, -.95 * l)]
        q += ivy(pts, 6 + int(l * 4), .105, seed * 7 + k, (CO(a), .35, SI(a)), spread=.025)
        if k % 3 == 0: q += blossom(pts[2] + pol(a, .04, 0), .05, (0xffffff, 0xff9ec7)[k % 2], 0xffcf3a, (CO(a), .4, SI(a)))
    return ps + at(q, (0, -L, arm))


def book(h=.26, w=.06, d=.19, c=0xf4675c):
    """Dik duran kitap (yazısız), sırtı +z."""
    return [box(c, (0, h / 2, 0), (w, h, d), bevel=.012, seg=1), brick(0xfff3dc, (0, h / 2, -.006), (w * .7, h * .94, d)), brick(mix(c, 0xffffff, .55), (0, h * .74, d / 2 + .002), (w * .98, .022, .004))]


def cup(c=0xffffff, tea=0xc4713a, saucer=True, r=.085):
    ps = [lathe(c, [(r * .5, .0), (r * .86, r * .4), (r, r * 1.15), (r * .9, r * 1.12), (r * .8, r * .8)], seg=12), disc_up((0, r * .92, 0), r * .92, _rgb(tea) * 1.1, tea, 10), ring(c, (r * 1.18, r * .62, 0), r * .30, r * .095, (PI / 2, 0, 0), seg=9, tube=4)]
    if saucer: ps = at(ps, (0, .018, 0)) + [lathe(mix(c, 0xffffff, .4), [(0, .006), (r * .9, .006), (r * 1.7, .028), (r * 1.72, .018), (r * .8, 0)], seg=16)]
    return ps


def teapot(body=SIVA_L, lid=0xf4574f, s=1.):
    """Mantar kapaklı demlik; taban y=0, ağzı +x."""
    b = lathe(body, [(.10, 0), (.15, .02), (.195, .10), (.19, .19), (.135, .27), (.10, .285)], seg=16); shade(b, lambda g: .88 + .5 * np.clip(g[:, 1], 0, .26))
    ps = [b, stem(body, [(.15, .09, 0), (.26, .14, 0), (.31, .25, 0), (.345, .275, 0)], [.050, .034, .024, .026], 7), stem(body, [(-.15, .23, 0), (-.27, .25, 0), (-.29, .14, 0), (-.18, .07, 0)], .021, 6)]
    c = lathe(lid, [(.0, .40), (.07, .39), (.14, .34), (.165, .285), (.15, .262), (.05, .27)], seg=14); shade(c, lambda g: .86 + 1.6 * np.clip(g[:, 1] - .28, 0, .1)); ps.append(c)
    for k in range(6): a = k * TAU / 5 + .3; u = Vector((CO(a), 1.2, SI(a))) if k else Vector((0, 1, 0)); ps.append(disc_(pol(a, .115 if k else 0, .357 if k else .40), u, .026 if k else .036, 0xfffaf0, 0xf6e6d4, 7, .6, .012))
    for k in range(5): a = k * TAU / 5; ps += blossom(pol(a, .197, .13), .032, 0xffb3c7, 0xffcf3a, (CO(a), .0, SI(a)))
    return at(ps, scale=s)


def pan(r=.17, c=0xd98a52, c2=0xf3b98a, L=.30):
    """Asılı bakır tava: askı noktası (0,0,0), yüzü +z."""
    ps = [lathe(c, [(0, .0), (r * .9, .0), (r, .012), (r * 1.02, .05), (r * .95, .055), (r * .88, .022), (0, .02)], (0, -L - r, 0), (PI / 2, 0, 0), seg=16), stem(0x6b4a3a, [(0, -L, .02), (0, -.02, .02)], [.018, .014], 5), ring(0x6b4a3a, (0, 0, .02), .022, .008, (PI / 2, 0, 0), seg=8, tube=3)]
    blend(ps[0], c2, lambda g: (np.hypot(g[:, 0], g[:, 1] + L + r) < r * .9) * .8); return ps


def garlic(n=7, L=.62, seed=0, c=0xfff3e4):
    """Örgü sarımsak dizisi, askı (0,0,0)."""
    ps = [stem(0xcdb97c, [(0, 0, .03), (.01, -L * .5, .05), (0, -L, .05)], .02, 4)]
    for i in range(n): x = (.06 if i % 2 else -.06) * (1 if i < n - 1 else 0); y = -.12 - (L - .1) * i / n; b = lathe(c, [(0, -.055), (.05, -.04), (.062, 0), (.035, .045), (.0, .085)], (x, y, .07), (.4, i, .5 * (1 if x > 0 else -1)), seg=8); blend(b, 0xd9a9c9, lambda g: np.clip((y - g[:, 1]) * 10, 0, .4)); ps.append(b)
    return ps


def yarn(p, r, c):
    b = ball(c, p, r, detail=2); shade(b, lambda g: 1 + .13 * np.sin((g[:, 0] + g[:, 1] * .7) * 95)); ps = [b]
    for k in range(3): ps.append(ring(mix(c, 0xffffff, .28), p, r * .99, r * .10, (.5 + k * .9, k * 1.3, .3), seg=14, tube=3))
    return ps


def shelf(w=1.6, d=.34, c=OAK, bracket=OAK_D, t=.075):
    ps = [plank(c, (0, -t / 2, d / 2), (w, t, d), seed=w, bevel=.024, seg=2)]
    for s in (-1, 1): ps.append(beam(bracket, [(s * w * .36, -t - .24, .02), (s * w * .36, -t - .20, .10), (s * w * .36, -t - .10, d * .62), (s * w * .36, -t + .01, d * .78)], .06, .06, (1, 0, 0))); ps.append(plank(bracket, (s * w * .36, -t - .12, .02), (.07, .30, .05), seed=s, bevel=.015))
    return ps


def porthole(s, G, sky=0, tree=True, sill=True, plants=('pembe', 'top', 'lale'), frame=OAK, d=.13):
    """Yuvarlak kalın pencere: orijin merkez, yüzü +z. Dışarısı (gök, tepeler) ışıksız çizilen G listesine eklenir."""
    ps = []; n = 28; o = [(s * CO(k * TAU / n), s * SI(k * TAU / n)) for k in range(n)]; z = .03
    sun = Vector((s * .35, s * .42, 0))
    G.append(fan((sun.x, sun.y, z), [(x, y, z) for x, y in o], 0xfffbe2, [mix(0xfdf0c4, 0x9fdcf5, min(1, (Vector((x, y, 0)) - sun).length / s / 1.0)) for x, y in o], (0, 0, 1)))
    def hill(y0, amp, ph, c0, c1, dz):
        xs = np.linspace(-1, 1, 15); tp = []
        for x in xs: tp.append((x * s, min(y0 + amp * math.sin(x * 3 + ph), 9) * s))
        tp = [(x, y) for x, y in tp if x * x + y * y < s * s * .995] or [(0, y0 * s)]
        a0, a1 = math.atan2(tp[0][1], tp[0][0]) % TAU, math.atan2(tp[-1][1], tp[-1][0]); a1 = a1 + TAU if a1 < a0 - 1e-6 else a1; a0 = a0 if a0 < a1 else a0 - TAU
        arc = [(s * CO(a1 + (a0 - a1) * k / 12), s * SI(a1 + (a0 - a1) * k / 12)) for k in range(13)]
        G.append(fan((0, -s * .72, dz), [(x, y, dz) for x, y in tp + arc], mix(c0, c1, .5), [_rgb(c0)] * len(tp) + [_rgb(c1)] * 13, (0, 0, 1)))
    hill(-.10, .13, .6 + sky, 0xbfe59a, 0x8fce74, z + .006); hill(-.42, .10, 2.6 + sky, 0x9ad977, 0x5fb052, z + .012)
    if tree:
        q = s; G.append(stem(0x9a6a48, [(-q * .42, -q * .36, z + .018), (-q * .42, -q * .10, z + .018)], q * .035, 4)); G.append(fan((-q * .44, q * .10, z + .03), [(-q * .42 + q * .23 * CO(k * TAU / 11) * (1 + .08 * (k % 2)), q * .06 + q * .23 * SI(k * TAU / 11), z + .026) for k in range(11)], 0x9ade7c, 0x55ac52, (0, 0, 1)))
        for dx, dy, w in ((.30, .16, .15), (.42, .13, .11), (.18, .13, .10)): G.append(fan((q * dx, q * (dy + .40), z + .02), [(q * (dx + w * CO(k * TAU / 9)), q * (dy + .40 + w * .55 * SI(k * TAU / 9)), z + .02) for k in range(9)], 0xffffff, 0xf4fbff, (0, 0, 1)))
    ps.append(ring(frame, (0, 0, .055), s + .055, .095, (PI / 2, 0, 0), seg=32, tube=8)); shade(ps[-1], lambda g: 1 + .07 * np.sin(np.arctan2(g[:, 1], g[:, 0]) * 9)); ps.append(ring(OAK_L, (0, 0, .125), s + .02, .038, (PI / 2, 0, 0), seg=32, tube=6))
    for a in range(8): t = a * TAU / 8 + .39; ps.append(disc_((CO(t) * (s + .075), SI(t) * (s + .075), .148), (0, 0, 1), .022, BRASS, BRASS_D, 6, .7, .006))
    ps += [box(frame, (0, 0, .09), (s * 2, .062, .05), bevel=.014, seg=1), box(frame, (0, 0, .092), (.062, s * 2, .05), bevel=.014, seg=1)]
    if sill:
        y = -s - .13; ps.append(plank(OAK_L, (0, y, .19), (s * 2.25, .085, .36), seed=s, bevel=.026, seg=2)); ps += at([beam(OAK_D, [(x, y - .27, .03), (x, y - .20, .12), (x, y - .05, .26)], .07, .07, (1, 0, 0)) for x in (-s * .8, s * .8)])
        for i, k in enumerate(plants): x = (i - (len(plants) - 1) / 2) * s * 2 / len(plants) * .92; q = .105 + .012 * (i % 2); ps += at(pot(q, .17, (TERRA, 0x7fc4e8, 0xffb9d2, BUTTER)[(i + sky) % 4]) + at(plant(k, 1., i + sky * 3), (0, .15, 0)), (x, y + .042, .20))
    return ps


def curtain(w0, w1, h, c0=LILAC, c1=LILAC_L, side=1, folds=5, tie=.62):
    """Yana toplanmış perde: üst dış kenar (0,0,0); side=1 sola doğru açılır. w0 üst, w1 bağ altı genişliği."""
    rows, cc = [], []; n = folds * 4; T = (0, .12, .30, .48, tie, .74, .88, 1.)
    for t in T:
        w = w0 * (1 - .74 * smooth(t / tie)) if t <= tie else w0 * .26 + (w1 - w0 * .26) * smooth((t - tie) / (1 - tie))
        row, cr = [], []
        for k in range(n + 1):
            u = k / n; f = math.sin(u * folds * TAU); amp = .045 * (1 - .4 * math.exp(-((t - tie) / .1) ** 2))
            row.append((-side * (u * w), -h * t - .05 * t * math.sin(u * 3), .06 + amp * f + .05 * math.exp(-((t - tie) / .12) ** 2))); cr.append(mix(c0, c1, .5 + .5 * f) * (1.04 - .14 * t))
        rows.append(row); cc.append(cr)
    o = patch(rows, cc, (0, 0, 1)); soften(o, lambda g: np.tile((0, .3, 1), (len(g), 1)), .35); q = w0 * .26
    return [o, lathe(0xffd45c, [(q * .52, -.035), (q * .60, -.02), (q * .60, .02), (q * .52, .035)], (-side * q * .48, -h * tie, .10), scale=(1, 1, .75), seg=10)]


def shroom_seat(c, s=1., seed=0):
    """Mantar tabure: üstü y=.79."""
    st = lathe(0xfff0d8, [(.24, 0), (.215, .03), (.165, .20), (.15, .42), (.17, .56)], seg=14); blend(st, 0xe2c79a, lambda g: np.clip(1 - g[:, 1] / .25, 0, .6))
    cp = lathe(c, [(0, .80), (.15, .795), (.29, .755), (.385, .67), (.41, .59), (.385, .545), (.31, .535), (.15, .57)], seg=20); shade(cp, lambda g: .82 + .85 * np.clip(g[:, 1] - .56, 0, .24)); blend(cp, 0xffe3c2, lambda g: ((g[:, 1] < .58) & (np.hypot(g[:, 0], g[:, 2]) < .33)) * 1.)
    ps = [st, cp]
    for k in range(7): a = k * TAU / 7 + seed; q, y = ((.335, .705), (.20, .782))[k % 2]; ps.append(disc_(pol(a, q, y), (CO(a) * (.9 if k % 2 == 0 else .3), 1, SI(a) * (.9 if k % 2 == 0 else .3)), .055 if k % 2 == 0 else .042, 0xfffaf0, 0xf6e6d4, 9, .7, .012))
    return at(ps, rot=(0, seed, 0), scale=s)
