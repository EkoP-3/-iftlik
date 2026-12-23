"""Ortak yapı takımı: tahta, tente, kiremit, kasa, sepet, fıçı, çuval, fener, ürünler, aletler.
Tezgâhlar, binalar ve iç mekânlar aynı parçaları kullanır ki dünya tek elden çıkmış görünsün.
Her işlev nesne listesi döndürür; `at(liste, konum, dönüş, ölçek)` ile yerleştirilir."""
from lib import *
from lib import _rgb
from crops import pol, TAU, CO, SI, berry, melon, gourd, cab_leaf, cup, blossom

OAK, OAK_L, OAK_D, TIMBER, DARK = 0xcf9560, 0xe2b077, 0xa86f45, 0x8a5636, 0x5e3a26
CREAM, BRASS, BRASS_D, IRON, ROPE = 0xfff4e0, 0xffc53a, 0xf0a030, 0x5b5560, 0xe8cf9a
LEAFS = (0x5cb452, 0x7acb62, 0x4a9e4c)


def at(ps, pos=(0, 0, 0), rot=(0, 0, 0), scale=1):
    ps = ps if isinstance(ps, (list, tuple)) else [ps]
    return [place(o, pos, rot, scale) for o in ps]


def plank(c, pos, size, rot=(0, 0, 0), seed=0., bevel=.02, seg=1, k=.05, tip=.35):
    """Hafif eğri, uçları solgun tahta. Uzun kenarı boyunca damarlı ton."""
    o = box(c, (0, 0, 0), size, bevel=bevel, seg=seg)
    ax = int(np.argmax(size)); oth = [i for i in range(3) if i != ax]; wd = max(oth, key=lambda i: size[i])
    shade(o, lambda g: 1 + k * np.sin(g[:, ax] * 5.1 / max(size[ax], .3) + seed * 2.1) + k * .8 * np.sin(g[:, wd] * 30 + seed))
    if tip: blend(o, 0xf3d6a8, lambda g: (np.abs(g[:, ax]) > size[ax] / 2 - bevel * 1.2) * tip)
    return place(o, pos, rot)


def post(c, x, z, y0, y1, r=.075, lean=0., seg=9):
    """Yuvarlak ağaç direk, ortası hafif ince."""
    h = y1 - y0
    o = lathe(c, [(r * 1.12, 0), (r * 1.02, h * .2), (r * .92, h * .55), (r, h * .94), (r * .82, h * .985), (0, h)], (x, y0, z), seg=seg)
    shade(o, lambda g: 1 + .06 * np.sin(np.arctan2(g[:, 2] - z, g[:, 0] - x) * 4 + g[:, 1] * 2))
    blend(o, 0xf0cd98, lambda g: (g[:, 1] > y0 + h * .975) * .8)
    return deform(o, lambda g: g + np.stack([lean * (g[:, 1] - y0) + .012 * np.sin(g[:, 1] * 2.3), 0 * g[:, 0], 0 * g[:, 0]], 1))


def awning(w, n, ca, cb, prof, sag=.07, arch=lambda x: 0., drop=.24, cols=3, wave=.028, xshift=0.):
    """Çizgili bez tente. prof: arkadan öne (z, y) kesiti. Her şerit hafif şişkin; ortası direkler arasında sarkar;
    önde yuvarlak uçlu etek. arch(x): kemerli tente için ek yükseklik."""
    ps = []; sw = w / n; m = len(prof)
    Y = lambda x, t: arch(x) - sag * (1 - (2 * x / w) ** 2) * math.sin(math.pi * min(1, .25 + .6 * t))
    zf, yf = prof[-1]
    for i in range(n):
        c = _rgb(ca if i % 2 else cb); x0 = -w / 2 + i * sw
        rows, cc = [], []
        for j, (z, y) in enumerate(prof):
            t = j / (m - 1); row, cr = [], []
            for k in range(cols + 1):
                u = k / cols; x = x0 + u * sw
                puff = .028 * math.sin(math.pi * u)
                row.append((x + xshift, y + Y(x, t) + puff, z + .012 * math.sin(x * 5 + t * 4)))
                cr.append(c * (.90 + .10 * math.sin(math.pi * u)) * (1.04 - .10 * t))
            rows.append(row); cc.append(cr)
        ps.append(patch(rows, cc, (0, 1, .4)))
        # Etek: yuvarlak uçlu, hafif dalgalı
        rows, cc = [], []; xc = x0 + sw / 2
        for j, (d, hw) in enumerate(((0, 1), (.38, 1.0), (.72, .86), (.93, .5), (1, 0))):
            row, cr = [], []
            for k in range(cols + 1) if hw else (0,):
                u = (k / cols * 2 - 1) if hw else 0
                x = xc + u * sw / 2 * hw
                row.append((x + xshift, yf + Y(xc + u * sw / 2, 1) + (.028 * math.sin(math.pi * (u + 1) / 2) if d == 0 else 0) - d * drop * (.96 + .08 * math.sin(i * 2.4)),
                            zf + .03 + .02 * d + wave * math.sin(x * 7 + i) * d))
                cr.append(c * (.88 + .16 * d) if True else c)
            rows.append(row); cc.append(cr)
        ps.append(patch(rows, cc, (0, 0, 1)))
    # Alt yüz (gölge düşürür, içeriden boş görünmez) ve ön kenar kıvrımı
    pick = sorted({0, 1, m // 2, m - 1})
    rows = [[(x, prof[j][1] + Y(x, j / (m - 1)) - .075, prof[j][0]) for x in np.linspace(-w / 2, w / 2, 5)] for j in pick]
    ps.append(place(patch(rows, [[_rgb(cb) * .62] * 5] * len(rows), (0, -1, 0)), (xshift, 0, 0)))
    xs = np.linspace(-w / 2 - .02, w / 2 + .02, 13 if arch(0) else 7)
    ps.append(stem(mix(cb, 0xe9dcc8, .3), [(x + xshift, yf + Y(x, 1) + .016, zf + .014) for x in xs], .04, 4, True))
    return ps


def tile_roof(w, prof, rows, n, ca, cb, x0=0., seed=1, ridge=True, cap=0xffd9c2):
    """Üst üste binen yuvarlak kiremitler. prof: ((z_üst, y_üst), (z_alt, y_alt)) tek yamaç; n: sıradaki kiremit."""
    r = random.Random(seed); ps = []
    (z0, y0), (z1, y1) = prof
    d = Vector((0, y1 - y0, z1 - z0)); L = d.length; d.normalize(); nr = Vector((0, abs(d.z), math.copysign(abs(d.y), z1 - z0)))
    tw = w / n; tl = L / rows
    for j in range(rows):
        off = .5 * (j % 2)
        for i in range(n + (j % 2)):
            xc = -w / 2 + (i + .5 - off) * tw
            hw = tw * .54
            if j % 2 and i in (0, n): hw *= .5; xc += tw * .25 * (1 if i == 0 else -1)
            c = mix(ca, cb, r.random()) * r.uniform(.93, 1.06)
            base = Vector((x0 + xc, y0, z0)) + d * (j * tl - tl * .06)
            lift = .026 + r.uniform(-.004, .006)
            rows_, cols_ = [], []
            for t, sc, h, sh in ((0, 1, 0, .80), (.62, 1, .55, .98), (.98, .80, 1.0, 1.08), (1.18, .34, 1.05, 1.10)):
                rows_.append([base + d * (tl * t) + Vector((u * hw * sc, 0, 0)) + nr * (lift * h + .024 * (1 - u * u) + .012) for u in (-1, -.45, .45, 1)]); cols_.append([c * sh] * 4)
            rows_.append([p - nr * .034 - d * .008 for p in rows_[-1]]); cols_.append([c * .62] * 4)
            ps.append(patch(rows_, cols_, nr))
    return ps


def crate(w, d, h, c=OAK_L, seed=0.):
    """Üstü açık tahta kasa (önü iki çıtalı). Taban y=0, ortası (0,0)."""
    ps = [brick(DARK, (0, .03, 0), (w - .04, .05, d - .04))]
    for k in range(2): ps.append(plank(mix(c, OAK, k * .5), (0, h * (.28 + .47 * k), d / 2), (w, h * .42, .04), (0, 0, .012 * (1 - 2 * k)), seed + k, .013))
    ps.append(brick(OAK, (0, h * .5, -d / 2), (w, h, .035)))
    for s in (-1, 1): ps.append(brick(OAK, (s * (w / 2 - .02), h * .5, 0), (.035, h * .96, d - .03)))
    return ps


def basket(r, h, c=0xe0ac68, c2=0xc48a4c, seg=16, handle=True, rim=True):
    """Örme sepet: köşeler dönüşümlü içe-dışa, renkler dama."""
    ps = []; n = 6
    prof = [(r * (.74 + .26 * math.sin(math.pi / 2 * i / (n - 1))), h * i / (n - 1)) for i in range(n)]
    b = lathe(c, [(r * .5, .0)] + prof, seg=seg)
    g = coords(b); a = np.arctan2(g[:, 2], g[:, 0]); k = np.round(a / TAU * seg).astype(int); j = np.round(g[:, 1] / h * (n - 1)).astype(int); odd = (k + j) % 2
    cc = colors(b); cc[:, :3] = np.where(odd[:, None] == 1, lin(c2) * .92, lin(c) * 1.06); set_colors(b, cc)
    set_coords(b, g * np.stack([1 + .045 * odd, np.ones(len(g)), 1 + .045 * odd], 1)); ps.append(b)
    if rim: ps.append(ring(mix(c, 0xfff0c8, .25), (0, h, 0), r * 1.02, r * .085, seg=seg, tube=5))
    ps.append(fan((0, h * .72, 0), [pol(-q * TAU / 10, r * .97, h * .82) for q in range(10)], _rgb(DARK), _rgb(0x7a4e30), (0, 1, 0)))
    if handle: ps.append(stem(c2, [(-r, h, 0), (-r * .86, h + r * .75, 0), (-r * .3, h + r * 1.15, 0), (r * .3, h + r * 1.15, 0), (r * .86, h + r * .75, 0), (r, h, 0)], r * .075, 5))
    return ps


def barrel(r, h, c=OAK_D, seg=14, hoop=0x8d8a94, inner=True):
    ps = []
    b = lathe(c, [(r * .8, 0), (r * .97, h * .28), (r * 1.02, h * .5), (r * .97, h * .75), (r * .84, h), (r * .74, h), (r * .72, h * .8)], seg=seg)
    k = np.round(np.arctan2(coords(b)[:, 2], coords(b)[:, 0]) / TAU * seg).astype(int); cc = colors(b); cc[:, :3] *= np.where(k % 2 == 0, 1.08, .9)[:, None]; set_colors(b, cc)
    ps.append(b)
    for y, q in ((h * .2, .945), (h * .8, .955)): ps.append(lathe(hoop, [(r * q, y - .03), (r * q + .022, y - .022), (r * q + .022, y + .022), (r * q, y + .03)], seg=seg))
    if inner: ps.append(fan((0, h * .8, 0), [pol(-q * TAU / 10, r * .74, h * .8) for q in range(10)], _rgb(DARK), _rgb(DARK), (0, 1, 0)))
    return ps


def sack(c=0xe3c592, emblem=0x6fbf4a, lying=False, seed=0., tie=0xc97f4a):
    """Dolgun çuval, ağzı bağlı; önünde yaprak kabartması (yazı yok)."""
    o = lathe(c, [(.18, 0), (.30, .1), (.315, .26), (.27, .43), (.15, .54), (.072, .59), (.15, .70), (.09, .69), (0, .62)], seg=11)
    deform(o, lambda g: np.stack([g[:, 0] * (1 + .05 * np.sin(g[:, 1] * 11 + seed)), g[:, 1] + .012 * np.sin(g[:, 0] * 14 + seed) * (g[:, 1] > .05), g[:, 2] * (.78 + .05 * np.sin(g[:, 1] * 9 + seed * 2))], 1))
    shade(o, lambda g: .9 + .2 * np.clip(g[:, 1] / .6, 0, 1) + .05 * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 5) * (g[:, 1] > .45))
    ps = [o, lathe(tie, [(.075, .555), (.105, .585), (.075, .62)], seg=9)]
    if emblem is not None:
        for s in (-1, 1):
            b = fan((s * .065, .29, .262), [(0, .19, .252), (s * .045, .29, .262), (s * .10, .35, .25), (s * .155, .36, .236), (s * .14, .27, .243), (s * .08, .20, .25)], _rgb(emblem) * 1.1, _rgb(emblem), (0, 0, 1))
            ps.append(b)
        ps.append(stem(_rgb(emblem) * .8, [(0, .12, .245), (0, .2, .262), (0, .27, .268)], .013, 3))
    if lying: ps = at(ps, (0, .24, -.3), (math.pi / 2 - .0, 0, 0))
    return ps


def lantern(glow=0xffdf86, metal=0x6b4a3a):
    """Asılı fener; askı noktası (0,0,0), aşağı sarkar (~.5)."""
    ps = [stem(metal, [(0, 0, 0), (0, -.08, 0)], .012, 4), ring(metal, (0, -.1, 0), .035, .011, (math.pi / 2, 0, 0), seg=8, tube=4)]
    ps.append(lathe(metal, [(0, -.125), (.05, -.135), (.13, -.215), (.15, -.235), (.09, -.24)], seg=8))
    g = lathe(glow, [(.085, -.24), (.105, -.31), (.105, -.37), (.085, -.43)], seg=8)
    blend(g, 0xfff8dc, lambda q: np.exp(-((q[:, 1] + .35) / .05) ** 2) * .9)
    ps += [g, lathe(metal, [(.09, -.425), (.125, -.44), (.12, -.475), (0, -.48)], seg=8)]
    for k in range(4): ps.append(stem(metal, [pol(k * TAU / 4 + .4, .112, -.235), pol(k * TAU / 4 + .4, .122, -.34), pol(k * TAU / 4 + .4, .112, -.44)], .011, 3))
    return ps


# ---------------------------------------------------------------- ürünler (tezgâh boyu, iri ve parlak)

def corn_cob(s=1.0):
    """Yatan mısır koçanı: +x ucu, kabuğu soyulmuş."""
    seg = 8
    prof = [(0, .30), (.05, .28), (.074, .22), (.086, .15), (.088, .08), (.078, .01)]
    b = lathe(0xffcb2e, prof, seg=seg)
    g = coords(b); k = np.round(np.arctan2(g[:, 2], g[:, 0]) / TAU * seg); j = np.round(g[:, 1] / .07)
    cc = colors(b); cc[:, :3] *= np.where((k + j) % 2 == 0, 1.12, .86)[:, None]; set_colors(b, cc)
    ps = [b]
    for q in range(3):
        a = q * TAU / 3 + .5
        ps.append(blade(0x64b448, 0xc3e58a, [pol(a, .04, -.09), pol(a, .1, .04), pol(a, .125, .15), pol(a, .17, .24)], [.04, .085, .06, 0], -.3, side=(-SI(a), 0, CO(a)), both=False))
    ps.append(stem(0x9ccf66, [(0, .02, 0), (0, -.14, 0)], [.06, .034], 5, True))
    return at(ps, rot=(0, 0, -math.pi / 2), scale=s)


def carrot_(s=1.0, seed=0):
    """Yatan havuç: ucu +z'ye, yaprağı -z'ye."""
    r = random.Random(seed)
    b = lathe(0xff8a24, [(0, -.30), (.024, -.27), (.055, -.1), (.079, .05), (.05, .1), (0, .105)], seg=7)
    shade(b, lambda g: 1 - .12 * (np.sin(g[:, 1] * 46 + seed) > .55)); blend(b, 0xffb95a, lambda g: np.clip((g[:, 1] - .03) * 8, 0, .5))
    ps = [b]
    for k in range(4):
        a = k * TAU / 4 + r.random(); q = pol(a, .1 + .05 * r.random(), .30 + .07 * r.random())
        ps.append(spindle(0x4aa544 if k % 2 else 0x6cc24e, pol(a, .015, .09), q, .052, 3, .68, 0xa6e06a))
    return at(ps, rot=(-math.pi / 2, 0, 0), scale=s)


def apple(c=0xf5493f, s=1.0, seed=0):
    a = lathe(c, [(0, -.095), (.055, -.10), (.105, -.05), (.118, .02), (.092, .085), (.04, .10), (0, .075)], seg=9)
    blend(a, 0xffd36a, lambda g: np.clip(.5 * np.sin(np.arctan2(g[:, 2], g[:, 0]) + seed) * (g[:, 1] > 0), 0, .45))
    return at([a, stem(TIMBER, [(0, .07, 0), (.012, .14, 0)], .011, 3), leaf(0x6cc24e, (.05, .13, 0), (.2, 1, .2), .1, .5)], rot=(random.Random(seed).uniform(-.4, .4), seed, .2), scale=s)


def wheat_sheaf(h=.95, n=11, seed=2):
    """Bağlanmış başak demeti, dipten y=0."""
    r = random.Random(seed); ps = []
    for i in range(n):
        a = i * 2.4; o = .17 * math.sqrt((i + .5) / n); hh = h * r.uniform(.8, 1.0) * (1 - .3 * o / .17 * .3)
        b, m, t = pol(a, o * .9, 0), pol(a, o * .42, h * .42), pol(a, o * 1.75, hh * .8)
        ps.append(stem(0xe0b04a, [b, m, t], [.024, .021, .016], 3))
        d = (t - m).normalized(); u = d.cross(Vector((SI(a), 0, -CO(a)))).normalized(); v = d.cross(u)
        for j in range(2):
            p = t + d * .075 * j
            for s in (-1, 1): ps.append(spindle(0xf0b63a, p, p + (d * .9 + (u if j % 2 else v) * s * .45) * .15, .042, 3, .5, 0xffe07a))
    ps.append(lathe(0xf4574f, [(.085, h * .37), (.105, h * .385), (.105, h * .455), (.085, h * .47)], seg=10))
    return ps


def cabbage_(s=1.0, seed=0):
    ps = []
    for l, (n, r0, L, w, e0, e1, y0) in enumerate([(5, .05, .24, .13, .55, .75, .0), (4, .04, .22, .12, 1.0, 1.2, .02)]):
        for i in range(n): ps.append(cab_leaf(*((0x3f9160, 0x86cf80), (0x5cae66, 0xb4e596))[l], 0xe6f8d6, TAU * (i + .5 * l) / n + seed, r0, L, w, e0, e1, y0, .02, 2, ph=i))
    b = lathe(0xc6ee9e, [(.12, .06), (.145, .14), (.09, .24), (0, .265)], seg=8); blend(b, 0xecfccf, lambda g: np.clip((g[:, 1] - .12) * 6, 0, .8)); ps.append(b)
    return at(ps, scale=s)


def ivy(pts, n, size=.13, seed=0, out=(0, 0, 1), c=LEAFS, spread=.09):
    """Bir çizgi boyunca sarmaşık: ince dal + yapraklar."""
    r = random.Random(seed); pts = [Vector(p) for p in pts]; ps = [stem(0x5b7a3c, pts, .014, 3)]; m = len(pts) - 1
    for i in range(n):
        t = r.random() * m; k = min(int(t), m - 1); p = pts[k].lerp(pts[k + 1], t - k)
        nrm = Vector(out) + Vector((r.uniform(-.7, .7), r.uniform(-.1, .9), r.uniform(-.5, .5)))
        ps.append(leaf(c[i % len(c)], p + Vector((r.uniform(-1, 1) * spread, r.uniform(-1, 1) * spread, 0)) + Vector(out) * r.uniform(.01, .05), nrm, size * r.uniform(.8, 1.2), .75, .3, r.random() * 6))
    return ps


def posy(p, colors_, n, R, s=.07, seed=0, y=.0):
    """Çiçek kümesi: yeşil yastık + beş yapraklı çiçekler."""
    r = random.Random(seed); p = Vector(p); ps = []
    for i in range(n * 2):
        a = i * 2.4; q = R * math.sqrt((i + .5) / (n * 2))
        ps.append(leaf(LEAFS[i % 3], p + pol(a, q, y + r.uniform(0, .04)), (CO(a) * .8, 1, SI(a) * .8), s * 2.1, .6, .3, r.random() * 6))
    for i in range(n):
        a = i * 2.4 + .6; q = R * .85 * math.sqrt((i + .3) / n)
        c = colors_[i % len(colors_)]
        ps += blossom(p + pol(a, q, y + .07 + .05 * (1 - q / R) + r.uniform(0, .02)), s, c, 0xffcf3a if c != 0xffd45c else 0xff9a3c, (CO(a) * .5, 1, SI(a) * .5 + .35))
    return ps


# ---------------------------------------------------------------- aletler

def shovel(h=1.75):
    ps = [stem(0xdca86e, [(0, .32, 0), (.01, h * .6, .0), (0, h, 0)], [.03, .027, .027], 6)]
    ps.append(ring(0xc98f5a, (0, h + .055, 0), .062, .02, (math.pi / 2, 0, 0), (1.25, 1, 1), seg=9, tube=4))
    sh = [[(-.115, .36, .0), (0, .37, .028), (.115, .36, .0)], [(-.125, .2, .012), (0, .2, .05), (.125, .2, .012)], [(-.1, .07, .02), (0, .05, .055), (.1, .07, .02)], [(0, -.02, .03)]]
    cs = [[0x9aa3b5] * 3, [0xb9c2d2] * 3, [0xdfe6f0] * 3, [0xf0f5fb]]
    ps += [patch(sh, cs, (0, 0, 1), both=True), lathe(0x8a93a6, [(.03, .30), (.042, .33), (.036, .46)], seg=6)]
    return ps


def rake(h=1.8, c=0xf4675c):
    ps = [stem(0xdca86e, [(0, .1, 0), (-.01, h * .5, 0), (0, h, 0)], [.028, .026, .026], 6, True)]
    ps.append(box(c, (0, .09, 0), (.46, .055, .06), bevel=.015, seg=1))
    for k in range(6): ps.append(spindle(_rgb(c) * .85, (-.2 + k * .08, .08, 0), (-.2 + k * .08, -.05, .05), .018, 3, .3))
    return ps


def hoe(h=1.7):
    return [stem(0xc98f5a, [(0, .08, 0), (.012, h * .5, 0), (0, h, 0)], [.028, .026, .026], 6, True), stem(0x8a93a6, [(0, .14, 0), (0, .03, .03), (0, .02, .1)], .02, 4),
            box(0xc6cedb, (0, -.02, .15), (.22, .02, .15), (.5, 0, 0), .008, 1)]


def boot(c=0xffc93c, sole=0xe59a1c, trim=0xfff0c0):
    """Lastik çizme: topuk (0,0,0)'da, burnu +z'ye."""
    b = fuse([lathe(c, [(0, .05), (.085, .05), (.09, .2), (.098, .36), (.0, .37)], seg=14), ball(c, (0, .085, .03), (.095, .085, .11)), ball(c, (0, .075, .155), (.092, .068, .12))], .02, 3, 210)
    s = box(sole, (0, .022, .085), (.19, .044, .36), bevel=.02, seg=1)
    deform(s, lambda g: np.stack([g[:, 0] * (1 - .35 * np.clip(np.abs(g[:, 2] - .085) / .18, 0, 1) ** 3), g[:, 1], g[:, 2]], 1))
    return [b, s, lathe(trim, [(.075, .335), (.108, .34), (.112, .385), (.085, .392), (.078, .33)], seg=12), fan((0, .345, 0), [pol(-k * TAU / 8, .08, .35) for k in range(8)], _rgb(0x7a4a1c), _rgb(0x8a561f), (0, 1, 0))]


def watering_can(c=0x5fb0f2, trim=0xffd45c):
    """Sulama kabı: ağzı -x'e."""
    d = _rgb(c)
    b = lathe(c, [(0, 0), (.155, .0), (.17, .03), (.165, .16), (.15, .28), (.12, .30), (.1, .27)], seg=12); shade(b, lambda g: .88 + .5 * g[:, 1])
    ps = [b, lathe(trim, [(.165, .045), (.182, .055), (.182, .085), (.165, .095)], seg=12), fan((0, .24, 0), [pol(-k * TAU / 8, .115, .275) for k in range(8)], d * .4, d * .55, (0, 1, 0))]
    ps.append(stem(d * .95, [(-.13, .07, 0), (-.24, .15, 0), (-.33, .29, 0)], [.045, .034, .026], 6))
    ps.append(place(lathe(trim, [(.026, 0), (.062, .05), (.0, .066)], seg=8), (-.325, .28, 0), (0, 0, .62)))
    ps.append(stem(d * .9, [(.15, .07, 0), (.27, .13, 0), (.26, .27, 0), (.13, .28, 0)], .02, 5))
    ps.append(stem(d * .9, [(-.1, .28, 0), (-.05, .40, 0), (.06, .40, 0), (.1, .28, 0)], .02, 5))
    return ps


def scale_():
    """Pirinç kefeli terazi, yüksekliği ~.72."""
    ps = [lathe(BRASS_D, [(.15, .0), (.15, .035), (.07, .06), (.032, .1), (.028, .5), (.045, .53), (.02, .58), (.035, .615), (0, .65)], seg=8)]
    for o in ps: blend(o, 0xffe49a, lambda g: np.clip(np.sin(g[:, 1] * 14), 0, 1) * .5)
    tl = .10
    ps.append(stem(BRASS, [(-.32, .55 + tl * .32, 0), (-.16, .575 + tl * .1, 0), (0, .555, 0), (.16, .575 - tl * .1, 0), (.32, .55 - tl * .32, 0)], [.016, .021, .026, .021, .016], 5, True))
    for s in (-1, 1):
        y = .55 - s * tl * .32; yb = y - .30
        for k in range(3): ps.append(stem(BRASS_D, [(s * .32, y, 0), (s * .32 + .115 * CO(k * TAU / 3 + .5), yb + .02, .115 * SI(k * TAU / 3 + .5))], .006, 3))
        pan = lathe(BRASS, [(0, yb - .045), (.08, yb - .03), (.135, yb + .025), (.115, yb + .02), (.06, yb - .015), (0, yb - .022)], (s * .32, 0, 0), seg=9)
        blend(pan, 0xfff0b8, lambda g: np.clip((g[:, 1] - yb) * 30, 0, .6)); ps.append(pan)
    return ps


def glow_up(o, centers, r=.125, h=(-.44, -.23), scale=1.0, c=0xffe08a):
    """AO'dan sonra: fener camları kararmasın, içten yanıyormuş gibi parlasın. centers: askı noktaları."""
    g = coords(o); w = np.zeros(len(g))
    for x, y, z in centers:
        d = np.hypot(g[:, 0] - x, g[:, 2] - z) / scale; q = (g[:, 1] - y) / scale
        w = np.maximum(w, ((d < .108) & (q > h[0]) & (q < h[1])) * (.75 + .25 * np.exp(-((q + .34) / .06) ** 2)))
    cc = colors(o); k = np.array(lin(c)); hot = np.array(lin(0xfff6d2))
    t = np.clip((w - .75) * 4, 0, 1)[:, None]; m = (w > 0)[:, None]
    cc[:, :3] = np.where(m, k * (1 - t) + hot * t, cc[:, :3]); set_colors(o, cc)
    return o


def sign_board(z=.66, y=3.55, w=2.46, h=.92, legs=.85, y0=2.75, c=OAK_D, rim=OAK_L):
    """Tabela tahtası: önü z+.05'te düz ve boş; oyundaki yazı z=.75'te önüne gelir."""
    ps = [plank(rim, (0, y, z - .02), (w, h, .07), seed=1, bevel=.035, seg=2), plank(c, (0, y, z + .02), (w - .13, h - .13, .06), seed=4, bevel=.02)]
    for s in (-1, 1):
        ps.append(post(TIMBER, s * legs, z - .1, y0, y + h * .28, .05, seg=7))
        ps += [lathe(BRASS, [(.032, 0), (.03, .016), (0, .026)], (s * (w / 2 - .075), y + q * (h / 2 - .075), z + .012), (math.pi / 2, 0, 0), seg=6) for q in (-1, 1)]
    return ps


# ---------------------------------------------------------------- bina parçaları

GLASS, GLASS_L, STONES = 0xffd97a, 0xfff3c4, (0xe3d6c2, 0xd8cbb8, 0xc6b7a4)


def gableF(w, D, y1, h, side=1, flare=.25, sway=.12, x0=0., z0=0., axis='x', wav=.012):
    """Beşik çatının bir yamacı: F(u, t) -> nokta. u: mahya boyunca 0..1, t: mahyadan saçağa 0..1.
    flare: saçağa doğru yatıklaşma, sway: mahyanın iki ucu yukarı. axis='z': mahya kameraya doğru uzanır, side=+1 sağ yamaç."""
    def F(u, t):
        a = (u - .5) * w; b = side * D * t
        y = y1 - h * ((1 + flare) * t - flare * t * t) + sway * ((2 * u - 1) ** 2) * (1 - .35 * t) + wav * math.sin(a * 4.3 + 1) * t
        return Vector((x0 + a, y, z0 + b)) if axis == 'x' else Vector((x0 + b, y, z0 + a))
    return F


def coneF(prof, x0=0., z0=0., y0=0., lean=(0, 0), wav=.02, k=5):
    """Koni/soğan çatı: prof tepeden saçağa (yarıçap, y); u açı (0.25 = +z)."""
    m = len(prof) - 1
    def F(u, t):
        i = min(max(int(t * m), 0), m - 1); f = t * m - i
        r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f; y = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f
        a = u * TAU; q = max(0, 1 - t)
        return Vector((x0 + r * math.cos(a) + lean[0] * q * q, y0 + y + wav * math.sin(a * k) * t * t, z0 + r * math.sin(a) + lean[1] * q * q))
    return F


def _nrm(F, u, t):
    a = F(u + .01, t) - F(u - .01, t); b = F(u, min(t + .02, 1)) - F(u, min(t + .02, 1) - .04)
    n = b.cross(a)
    if n.y < 0: n = -n
    return n.normalized() if n.length > 1e-9 else Vector((0, 1, 0))


def shingles(F, rows, n, ca, cb, seed=1, closed=False, lift=.03, thick=.045, arc=None, tip=1.18):
    """Üst üste binen yuvarlak kiremit (18 üçgen). n: sıradaki sayı ya da fn(sıra). closed: koni (uçlar birleşir).
    arc=(u0,u1): yalnız bu açı aralığı örülür (arkası hiç görünmeyen koni)."""
    r = random.Random(seed); ps = []
    for j in range(rows):
        m = n(j) if callable(n) else n
        for i in range(m + (0 if closed else j % 2)):
            uc = (i + .5 - .5 * (j % 2)) / m; hw = .54 / m
            if arc and not (arc[0] <= uc % 1 <= arc[1]): continue
            q = r.random(); c = mix(ca, cb, r.random()) * (r.uniform(.96, 1.04) if q > .13 else r.choice((.88, 1.09)))
            slip = r.uniform(-.02, .05) if q < .1 else 0; rows_, cols_ = [], []
            for dt, dk, sc, h, sh in ((-.08, 0, 1, 0, .84), (.80, 0, .98, .8, 1.0), (tip, .15, .86, 1.0, 1.08)):
                row = []
                for v in (-1, -.45, .45, 1):
                    u = uc + v * hw * sc; t = (j + dt - dk * (abs(v) == 1) + slip) / rows
                    if not closed: u = min(max(u, -.004), 1.004)
                    row.append(F(u, t) + _nrm(F, u, min(t, 1)) * (lift * h + .026 * (1 - v * v) + .010))
                rows_.append(row); cols_.append([c * sh * (1.05 - .09 * t)] * 4)
            nr = _nrm(F, uc, min((j + .8) / rows, 1))
            rows_.append([p - nr * thick - (rows_[-1][0] - rows_[-2][0]).normalized() * .012 for p in rows_[-1]]); cols_.append([c * .60] * 4)
            ps.append(patch(rows_, cols_, nr))
    return ps


def slab(F, c=0xc79a72, off=.09, nu=6, nt=4, u0=0., u1=1., edge=None, deck=None):
    """Çatının altı ve saçak alnı (kiremitlerin altında kalın levha)."""
    us, ts = np.linspace(u0, u1, nu), np.linspace(0, 1, nt)
    G = [[F(u, t) - _nrm(F, u, t) * off for u in us] for t in ts]
    T = [F(u, 1.0) + _nrm(F, u, 1.) * .01 for u in us]
    nr = _nrm(F, (u0 + u1) / 2, .5); out = (F((u0 + u1) / 2, 1) - F((u0 + u1) / 2, .9)).normalized()
    top = [patch([[F(u, t) for u in us] for t in ts], [[_rgb(deck) * .72] * nu] * nt, nr)] if deck is not None else []  # kiremit aralarından çimen görünmesin
    return top + [patch(G, [[_rgb(c) * .8] * nu] * nt, -nr), patch([T, G[-1]], [[_rgb(edge or c)] * nu, [_rgb(edge or c) * .85] * nu], out)]


def beam(c, pts, w, h, side, cap=True, tone=.05):
    """Nokta dizisi boyunca dikdörtgen kesitli kiriş/pervaz. side: genişlik (w) yönü; h ona dik."""
    pts = [Vector(p) for p in pts]; s = Vector(side).normalized(); bm = bmesh.new(); rg = []; cs = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); v = d.cross(s).normalized(); s2 = v.cross(d).normalized()
        rg.append([bm.verts.new(P(p + s2 * a * w / 2 + v * b * h / 2)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        cs += [_rgb(c) * (1 + tone * math.sin(i * 2.1 + q)) for q in range(4)]
    for a, b in zip(rg, rg[1:]):
        for k in range(4): bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    if cap: bm.faces.new(rg[0][::-1]); bm.faces.new(rg[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    from lib import _obj
    return _obj(bm, np.array(cs))


def ridge(pts, c, r=.11, seg=7, k=.12):
    """Mahya: birbirine binen yarım boru kiremitler."""
    pts = [Vector(p) for p in pts]; q, rr = [], []
    for a, b in zip(pts, pts[1:]): q += [a, b - (b - a) * .02]; rr += [r * (1 + k), r * (1 - k)]
    o = stem(c, q + [pts[-1]], rr + [r * .9], seg)
    return [shade(o, lambda g: .94 + .08 * np.sin(g[:, 0] * 19 + g[:, 2] * 17))] + [ball(c, p, r * 1.22, detail=1) for p in (pts[0], pts[-1])]


def stone_(p, s, seed=0., c=None, seg=9, rows=4, moss=False, ry=0.):
    """Yastık gibi taş; p: merkezi."""
    from props import pebble
    o = pebble(s, STONES[int(seed * 7) % 3] if c is None else c, seg, .74, seed, moss, rows, .06)
    return shade(place(o, p, (0, ry or seed, 0)), lambda g: np.full(len(g), .94 + .12 * ((seed * 3.7) % 1)))


def stones_line(pts, n, s=(.2, .16, .15), seed=0, skip=None, jit=.25, moss=False):
    """Bir çizgi boyunca temel taşları (yere gömülü)."""
    r = random.Random(seed); pts = [Vector(p) for p in pts]; L = [0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + (b - a).length)
    ps = []
    for i in range(n):
        d = (i + .5) / n * L[-1]; k = max(j for j in range(len(L)) if L[j] <= d); k = min(k, len(pts) - 2)
        p = pts[k].lerp(pts[k + 1], (d - L[k]) / (L[k + 1] - L[k])); e = pts[k + 1] - pts[k]
        if skip and skip(p): continue
        q = 1 + r.uniform(-jit, jit); h = s[1] * r.uniform(.8, 1.2)
        ps.append(stone_((p.x, p.y + h * .55, p.z), (s[0] * q, h, s[2] * r.uniform(.85, 1.15)), r.random() * 9, seg=8, rows=3, moss=moss, ry=math.atan2(-e.z, e.x) + r.uniform(-.12, .12)))
    return ps


def pane(outline, z=0., c0=GLASS, c1=GLASS_L):
    """Sıcak cam: üstte açık, altta koyu bal rengi; ortası parlak."""
    ys = [p[1] for p in outline]; lo, hi = min(ys), max(ys); cx = sum(p[0] for p in outline) / len(outline)
    return fan((cx, (lo + hi) / 2, z), [(x, y, z) for x, y in outline], mix(c0, c1, .75), [mix(0xf6b95a, c1, (y - lo) / (hi - lo)) for x, y in outline], (0, 0, 1))


def arch_pts(w, h, n=8, y0=0.):
    """Kemer ana hattı: (sol alt, ... tepe ..., sağ alt), iç ölçü; h tepe yüksekliği."""
    r = w / 2; return [(-r, y0)] + [(-r * math.cos(math.pi * i / n), y0 + h - r + r * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(r, y0)]


def window_(kind='arch', w=.5, h=.7, frame=OAK_L, bars=True, sill=OAK_D, z=0., t=.085):
    """Pencere; ön yüzü z yönünde, orijin alt orta (yuvarlakta merkez). Cam hep sıcak sarı."""
    if kind == 'round':
        o = [(w / 2 * math.cos(k * TAU / 14), w / 2 * math.sin(k * TAU / 14)) for k in range(14)]
        ps = [pane(o, z + .01), ring(frame, (0, 0, z + .03), w / 2, t / 2 + .012, (math.pi / 2, 0, 0), seg=16, tube=6)]; cy, b, q = 0, w * .5, -w / 2
    else:
        o = arch_pts(w, h, 8) if kind == 'arch' else [(-w / 2, 0), (-w / 2, h), (w / 2, h), (w / 2, 0)]
        ps = [pane(o, z + .01)]
        ps.append(beam(frame, [(x * 1.05, y + (.02 if y > 0 else 0), z + .035) for x, y in o], .09, t, (0, 0, 1))); cy, b, q = h * .5, h, 0
    if bars:
        ps.append(brick(frame, (0, cy, z + .03), (.035, b * .98, .04))); ps.append(brick(frame, (0, cy + (0 if kind == 'round' else h * .03), z + .03), (w, .035, .04)))
    if sill and kind != 'round': ps.append(plank(sill, (0, q - .035, z + .07), (w + .22, .075, .17), seed=w, bevel=.018))
    return ps


def flower_box(w, cs, seed=0, c=OAK_D, n=None, z=0.):
    """Pencere önü çiçekliği; orijin üst kenarın ortası (duvar yüzü z=0)."""
    r = random.Random(seed); n = n or max(3, int(w / .15)); ps = [plank(c, (0, -.09, z + .11), (w, .17, .20), seed=seed, bevel=.025)]
    for i in range(n + 3): ps.append(leaf(LEAFS[i % 3], ((i / (n + 2) - .5) * w * 1.02, .03 + r.uniform(0, .03), z + .12 + r.uniform(-.04, .09)), (r.uniform(-.5, .5), .8, .7), .2, .62, .3, r.random() * 6))
    for i in range(n): ps += blossom(((i / max(n - 1, 1) - .5) * w * .9, .09 + r.uniform(0, .05), z + .13 + r.uniform(-.03, .07)), .078, cs[i % len(cs)], 0xffcf3a, (r.uniform(-.3, .3), .7, .8))
    return ps


def door_(w=.95, h=1.55, cs=(OAK, 0xc58a56, 0xd9a066), n=5, frame=OAK_D, z=0., knob=1, peep=True, hinge=0x6b4a3a, t=.12):
    """Kemerli tahta kapı (hareketsiz), orijin alt orta, yüzü +z."""
    ps = []; r = w / 2
    for i in range(n):
        x0, x1 = -r + w * i / n, -r + w * (i + 1) / n; f = lambda x: h - r + math.sqrt(max(r * r - x * x, 0))
        a, b = x0 + .008, x1 - .008; c = _rgb(cs[i % len(cs)]) * (1 + .04 * math.sin(i * 2.7))
        xs = np.linspace(a, b, 3); q = .02
        ps.append(patch([[(x, .02, z + (0 if k != 1 else q)) for k, x in enumerate(xs)], [(x, h * .55, z + (0 if k != 1 else q)) for k, x in enumerate(xs)], [(x, f(x), z + (0 if k != 1 else q)) for k, x in enumerate(xs)]], [[c * .8] * 3, [c] * 3, [c * 1.05] * 3], (0, 0, 1)))
    ps.append(patch([[(-r, 0, z - .015), (r, 0, z - .015)], [(-r, h - r * .4, z - .015), (r, h - r * .4, z - .015)]], [[_rgb(DARK)] * 2] * 2, (0, 0, 1)))
    if frame is not None: ps.append(beam(frame, [(x * 1.07, y + (.03 if y > 0 else 0), z + .03) for x, y in arch_pts(w, h, 8)], .15, t, (0, 0, 1)))
    for y in (h * .2, h * .62): ps.append(plank(hinge, (-knob * w * .14, y, z + .035), (w * .62, .07, .03), seed=y, bevel=.012)); ps.append(spindle(hinge, (knob * w * .14, y, z + .035), (knob * w * .27, y, z + .035), .045, 4, .4))
    if peep: ps += [disc_((0, h * .80, z + .03), (0, 0, 1), .1, GLASS_L, GLASS), ring(frame or OAK_D, (0, h * .80, z + .035), .105, .026, (math.pi / 2, 0, 0), seg=10, tube=4)]
    ps.append(ball(BRASS, (knob * w * .33, h * .42, z + .07), .05, detail=1))
    return ps


def disc_(p, u, R, c0, c1, n=9, puff=.5, lift=.0):
    from props import disc
    return disc(p, u, R, n, c0, c1, puff, lift)


def straw(p, R, n, seed=0, c=(0xf6d36b, 0xe8b94f, 0xffe08a), L=.22, up=.25, sq=1.):
    """Dağınık saman sapları."""
    r = random.Random(seed); p = Vector(p); ps = []
    for i in range(n):
        a = i * 2.4; q = R * math.sqrt((i + .5) / n); b = r.random() * TAU; m = p + Vector((q * CO(a), .015 + r.uniform(0, .02), q * SI(a) * sq))
        d = Vector((CO(b), r.uniform(-.02, up), SI(b))) * L * r.uniform(.7, 1.2) / 2
        ps.append(spindle(c[i % 3], m - d + Vector((0, abs(d.y), 0)), m + d + Vector((0, abs(d.y), 0)), .022, 3, .5))
    return ps


def bunting(a, b, n, cs, sag=.25, s=.2, rope=ROPE):
    """İp üstünde üçgen flamalar."""
    a, b = Vector(a), Vector(b); f = lambda t: a.lerp(b, t) - Vector((0, sag * 4 * t * (1 - t), 0)); ps = [stem(rope, [f(k / 8) for k in range(9)], .014, 3)]
    for i in range(n):
        t = (i + .5) / n; p, q = f(t - .36 / n), f(t + .36 / n); m = (p + q) / 2 + Vector((0, -s * 1.15, .03 * math.sin(i * 2)))
        nr = (q - p).cross(Vector((0, 1, 0))); nr = -nr if nr.z < 0 else nr; c = _rgb(cs[i % len(cs)])
        ps.append(patch([[p, q], [p.lerp(m, .55) + nr.normalized() * .02, q.lerp(m, .55) + nr.normalized() * .02], [m]], [[c * .92] * 2, [c * 1.04] * 2, [c]], nr, both=True))
    return ps


def flag(p, c, h=.5, w=.34, pole=TIMBER, r=.022, a=0.):
    """Direkte dalgalanan çatal uçlu bayrak."""
    x, y, z = p; q = lambda u, v: (x + u * w * math.cos(a), y + h - .03 - v * w * .55 - .05 * u + .03 * math.sin(u * 5), z + u * w * math.sin(a) + .035 * math.sin(u * 5.5))
    c = _rgb(c)
    return [stem(pole, [(x, y - .1, z), (x, y + h, z)], r, 5, True), ball(BRASS, (x, y + h + .02, z), r * 2, detail=1),
            patch([[q(u, 0) for u in (0, .33, .66, 1)], [q(u, 1) for u in (0, .33, .62, .8)]], [[c * 1.06, c, c * .92, c * 1.04], [c * .94, c * .9, c * .84, c * .95]], (0, 0, 1), both=True)]


def egg_(c, H, R=None, seg=16, rows=9, freck=None, n=7, seed=0):
    """Yumurta, orijin merkez. freck: benek rengi (yüzeye yapışık kabarık yuvarlaklar)."""
    R = R or H * .39; r = random.Random(seed); f = lambda a: (R * math.sin(a) * (1 + .15 * math.cos(a)), -H / 2 * math.cos(a))
    o = lathe(c, [f(math.pi * i / rows) for i in range(rows)] + [(0, H / 2)], seg=seg); shade(o, lambda g: .90 + .14 * (g[:, 1] / H + .5)); ps = [o]
    for i in range(n if freck is not None else 0):
        a = math.pi * (.30 + .55 * ((i * .618 + .1) % 1)); b = i * 2.4 + 1.1; q, y = f(a); u = Vector((CO(b) * math.sin(a), -math.cos(a) * .8, SI(b) * math.sin(a)))
        ps.append(disc_(pol(b, q * .99, y), u, H * r.uniform(.055, .1), freck, freck, 7, .8, H * .012))
    return ps


def chimney(x, z, y0, y1, r=.24, seed=0, c=STONES, cap=0xb7a896, n=6):
    """Taş örgü baca; ağzı y1'de."""
    ps = []; rows = max(2, int((y1 - y0) / .24)); h = (y1 - y0) / rows; rr = random.Random(seed)
    for k in range(rows):
        for j in range(n):
            a = TAU * (j + .5 * (k % 2)) / n; ps.append(stone_((x + r * CO(a), y0 + (k + .5) * h, z + r * SI(a)), (r * .62, h * .60, r * .42), rr.random() * 9, c[rr.randrange(3)], 8, 4, ry=-a + math.pi / 2))
    ps += [lathe(cap, [(r * .75, y1 - .02), (r * 1.32, y1 - .02), (r * 1.38, y1 + .05), (r * 1.26, y1 + .11), (r * .8, y1 + .11), (r * .74, y1 - .02)], (x, 0, z), seg=12), fan((x, y1 + .03, z), [(x + r * .8 * CO(-k * TAU / 8), y1 + .03, z + r * .8 * SI(-k * TAU / 8)) for k in range(8)], 0x3f2c28, 0x54382c, (0, 1, 0))]
    return ps


def footing(o, h=.4, c=0xe2c79a, k=.5, grass=.12):
    """Yere yakın kısmı toprağa ve çime karıştırır (temas)."""
    blend(o, c, lambda g: k * np.clip(1 - g[:, 1] / h, 0, 1)); return blend(o, 0x86b257, lambda g: .5 * np.clip(1 - g[:, 1] / grass, 0, 1))


def gable_wall(w, y0, F0, F1, z, c0, c1, n=8, seed=0, d=.05, skip=None):
    """Dik tahtalı cephe: altı y0, üstü çatı yamacına kadar. top(x) = F0/F1 fonksiyonu yerine tek fonksiyon da olur."""
    top = F0 if F1 is None else lambda x: (F0 if x < 0 else F1)(abs(x)); ps = []; r = random.Random(seed)
    for i in range(n):
        x0, x1 = -w / 2 + w * i / n - .003, -w / 2 + w * (i + 1) / n + .003; xm = (x0 + x1) / 2; c = mix(c0, c1, r.random()) * r.uniform(.97, 1.03); q = r.uniform(0, .012)
        f = lambda x, y, e: (x, y, z + d * e + q)
        ps.append(patch([[f(x0, y0, 0), f(x0 + .02, y0, 1), f(x1 - .02, y0, 1), f(x1, y0, 0)], [f(x0, (y0 + top(xm)) / 2, 0), f(x0 + .02, (y0 + top(xm)) / 2, 1), f(x1 - .02, (y0 + top(xm)) / 2, 1), f(x1, (y0 + top(xm)) / 2, 0)], [f(x0, top(x0), 0), f(x0 + .02, top(x0), 1), f(x1 - .02, top(x1), 1), f(x1, top(x1), 0)]], [[c * q * m for m in (.62, 1, 1, .62)] for q in (.86, 1, 1.03)], (0, 0, 1)))
        soften(ps[-1], lambda g: np.tile((0, .1, 1), (len(g), 1)), .85)  # derz kenar ışığıyla parlamasın
    return ps


def profF(prof, w, side=1, axis='z', x0=0., z0=0., sway=.1, wav=.012, n=6):
    """Kesiti verilen beşik çatı (kambur ahır çatısı gibi): prof mahyadan saçağa (uzaklık, y); köşeler yumuşar. u: mahya boyunca."""
    pts = [Vector((a, b, 0)) for a, b in prof]; q = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n; q.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    q.append(pts[-1]); L = [0]
    for a, b in zip(q, q[1:]): L.append(L[-1] + (b - a).length)
    def F(u, t):
        d = t * L[-1]; i = 0
        while i < len(L) - 2 and L[i + 1] < d: i += 1
        f = (d - L[i]) / (L[i + 1] - L[i]); p = q[i] + (q[i + 1] - q[i]) * f; a = (u - .5) * w
        y = p.y + sway * ((2 * u - 1) ** 2) * (1 - .5 * t) + wav * math.sin(a * 3.7 + 1) * t
        return Vector((x0 + side * p.x, y, z0 + a)) if axis == 'z' else Vector((x0 + a, y, z0 + side * p.x))
    F.top = lambda x: next((a.y + (b.y - a.y) * (abs(x) - a.x) / max(b.x - a.x, 1e-6) for a, b in zip(q, q[1:]) if a.x <= abs(x) <= b.x), q[-1].y)
    return F


def milk_can(h=.62, c=0xdfe6ee, band=0x6fb7e8, seg=12):
    """Süt güğümü, taban y=0."""
    r = h * .34
    b = lathe(c, [(r * .92, 0), (r, .03), (r, h * .58), (r * .9, h * .68), (r * .56, h * .80), (r * .54, h * .90), (r * .70, h * .93), (r * .70, h * .97), (0, h * 1.0)], seg=seg); shade(b, lambda g: .86 + .26 * g[:, 1] / h)
    ps = [b, lathe(band, [(r * 1.01, h * .30), (r * 1.06, h * .32), (r * 1.06, h * .42), (r * 1.01, h * .44)], seg=seg), ball(band, (0, h * 1.02, 0), r * .22, detail=1 + (seg > 14))]
    for s in (-1, 1): ps.append(stem(0xaab6c4, [(s * r * .55, h * .84, 0), (s * r * 1.02, h * .80, 0), (s * r * .98, h * .62, 0)], .018, 4))
    return ps


def bucket(r=.15, h=.26, c=0x7fb6d9, fill=None):
    ps = [lathe(c, [(r * .72, 0), (r * .96, h * .9), (r * 1.06, h * .91), (r * 1.06, h), (r * .86, h * .97), (r * .74, h * .45), (0, h * .45)], seg=11), stem(0x8a93a6, [(-r, h * .95, 0), (-r * .6, h + r * .9, .03), (r * .6, h + r * .9, .03), (r, h * .95, 0)], .012, 4)]
    if fill is not None: ps.append(disc_((0, h * .80, 0), (0, 1, 0), r * .84, fill, _rgb(fill) * .92, 9, .8))
    return ps


def hay_bale(w=.86, h=.50, d=.52, seed=4):
    """Saman balyası: iki ip, uçlarından saplar taşar."""
    b = box(0xf0c75a, (0, h / 2, 0), (w, h, d), bevel=.07, seg=1); wobble(b, .015, 6, seed); shade(b, lambda g: .95 + .09 * np.sin(g[:, 0] * 31 + g[:, 1] * 9)); ps = [b]
    for s in (-1, 1): ps.append(beam(0xff8fae, [(s * w * .24, 0, d / 2 + .012), (s * w * .24, h + .012, d / 2 - .02), (s * w * .24, h + .012, -d / 2 + .02), (s * w * .24, 0, -d / 2 - .012)], .045, .02, (1, 0, 0)))
    r = random.Random(seed)
    for i in range(14):
        s = 1 if i % 2 else -1; p = Vector((s * w / 2, r.uniform(.08, h - .06), r.uniform(-d / 2, d / 2))); ps.append(spindle((0xffe08a, 0xe8b94f)[i % 3 == 0], p, p + Vector((s * .13, r.uniform(-.04, .08), r.uniform(-.05, .05))), .018, 3))
    return ps + straw((0, h, 0), .34, 7, seed, L=.2, up=.2)


def pillows(F, cells, cs, seed=0, puff=.045, cut=.28, gap=.012, soft=.8):
    """Duvara gömülü yastık taş/tuğla (tanesi 8 üçgen). F(a, b, h): yüzey; cells: (a0, a1, b0, b1) gerçek ölçüde hücreler."""
    r = random.Random(seed); ps = []
    for a0, a1, b0, b1 in cells:
        a0 += gap; a1 -= gap; b0 += gap; b1 -= gap; q = min(a1 - a0, b1 - b0) * cut
        o = [(a0 + q, b0), (a1 - q, b0), (a1, b0 + q), (a1, b1 - q), (a1 - q, b1), (a0 + q, b1), (a0, b1 - q), (a0, b0 + q)]
        m = Vector(F((a0 + a1) / 2, (b0 + b1) / 2, puff)); lo = Vector(F((a0 + a1) / 2, (b0 + b1) / 2, 0)); nr = (m - lo).normalized()
        c = _rgb(cs[r.randrange(len(cs))]) * r.uniform(.93, 1.07); k = lo - nr * max(a1 - a0, b1 - b0) * .55
        f = fan(m, [F(a, b, .006) for a, b in o], c * 1.04, [c * (.80 if b < (b0 + b1) / 2 else 1.0) for a, b in o], nr)
        ps.append(soften(f, lambda g: g - np.array(k), soft))
    return ps


def courses(a0, a1, b0, b1, w, h, seed=0, jit=.22, skip=None):
    """Şaşırtmalı sıra hücreleri (pillows için)."""
    r = random.Random(seed); out = []; m = max(1, round((b1 - b0) / h)); h = (b1 - b0) / m
    for j in range(m):
        a = a0 - (w * .5 if j % 2 else 0)
        while a < a1 - .02:
            q = w * (1 + r.uniform(-jit, jit)); s, e = max(a, a0), min(a + q, a1)
            if a1 - e < w * .25: e = a1
            if e - s > w * .2 and not (skip and skip((s + e) / 2, b0 + (j + .5) * h)): out.append((s, e, b0 + j * h, b0 + (j + 1) * h))
            a = max(e, a + q)
    return out


def cylF(R, x0=0., z0=0., y0=0., sq=1.):
    """Yuvarlak duvar yüzeyi: a = önden sağa yay uzunluğu (a=0: +z), R(y) yarıçap; h dışa."""
    R0 = R(1.0)
    def F(a, b, h):
        t = a / R0; r = R(b) + h; return Vector((x0 + math.sin(t) * r, y0 + b, z0 + math.cos(t) * r * sq))
    return F


def on_cyl(ps, R, th, y, out=0., x0=0., z0=0.):
    """Parçayı (yüzü +z, orijini duvarda) yuvarlak duvara oturtur."""
    r = R(y) + out; return at(at(ps, rot=(0, th, 0)), (x0 + math.sin(th) * r, y, z0 + math.cos(th) * r))


def loaf(c0=0xe9b06a, c1=0xc9854f, L=.30, r=.10, cuts=3, seg=9):
    """Somun ekmek (yatay, x boyunca), tabanı y=0."""
    o = lathe(c0, [(0, -L / 2), (r * .62, -L * .44), (r * .95, -L * .22), (r, 0), (r * .95, L * .22), (r * .62, L * .44), (0, L / 2)], rot=(0, 0, math.pi / 2), seg=seg)
    deform(o, lambda g: np.stack([g[:, 0], np.where(g[:, 1] < 0, g[:, 1] * .45, g[:, 1] * .92) + r * .45, g[:, 2]], 1)); blend(o, c1, lambda g: np.clip(g[:, 1] / r * .75 - .1, 0, .75)); ps = [o]
    for k in range(cuts):
        x = (k - (cuts - 1) / 2) * L * .24; ps.append(spindle(0xffe9bd, (x - L * .05, r * 1.22, r * .5), (x + L * .05, r * 1.34, -r * .42), r * .24, 4, .5))
    return ps


def jar(c=0xe8344f, lid=0xfff6e6, h=.34, r=.13, cloth=True):
    """Reçel kavanozu, taban y=0; bez kapaklı."""
    b = lathe(c, [(r * .8, 0), (r, h * .08), (r, h * .62), (r * .72, h * .76), (r * .72, h * .80)], seg=10); blend(b, 0xffb3b8, lambda g: np.clip((g[:, 1] / h - .45) * 2.2, 0, .5)); ps = [b]
    ps.append(lathe(0xfff3e0, [(r * 1.005, h * .22), (r * 1.03, h * .24), (r * 1.03, h * .48), (r * 1.005, h * .50)], seg=10))
    if cloth:
        k = lathe(lid, [(r * 1.18, h * .68), (r * .80, h * .80), (r * .82, h * .88), (r * .5, h * .99), (0, h * 1.02)], seg=10); g = coords(k); a = np.arctan2(g[:, 2], g[:, 0]); set_coords(k, g * np.stack([1 + .10 * np.cos(a * 5) * (g[:, 1] < h * .7), np.ones(len(g)), 1 + .10 * np.cos(a * 5) * (g[:, 1] < h * .7)], 1)); ps.append(k)
    return ps


def cheese(r=.32, h=.19, c=0xffd968, rind=0xf0b232, wedge=0., seg=20, holes=5, seed=0):
    """Tekerlek peynir, taban y=0; wedge: kesilip alınmış dilim (radyan)."""
    rr = random.Random(seed); ps = []; n = seg if not wedge else max(6, int(seg * (1 - wedge / TAU))); A = [wedge / 2 + (TAU - wedge) * k / n for k in range(n + (1 if wedge else 0))]
    f = lambda a, q, y: (q * SI(a), y, q * CO(a)); cl = [_rgb(rind), _rgb(rind), _rgb(rind), _rgb(c), _rgb(c)]; rows, cc = [], []
    for q, y, c_ in ((r * .93, 0, _rgb(rind) * .8), (r, h * .16, _rgb(rind)), (r, h * .84, _rgb(rind) * 1.04), (r * .92, h, _rgb(c)), (r * .5, h * 1.02, _rgb(c) * 1.04)):
        rows.append([f(a, q, y) for a in (A if wedge else A + [A[0] + TAU])]); cc.append([c_] * len(rows[-1]))
    rows.append([(0, h * 1.02, 0)] * 1); cc.append([_rgb(c) * 1.04]); ps.append(patch(rows, cc, (0, 1, 0)))
    if wedge:
        for a, s in ((A[0], -1), (A[-1], 1)): ps.append(patch([[(0, 0, 0), f(a, r * .97, 0)], [(0, h * 1.02, 0), f(a, r * .97, h)]], [[_rgb(0xfff0b0)] * 2] * 2, (CO(a) * s, 0, -SI(a) * s)))
    for i in range(holes):
        a = wedge / 2 + (TAU - wedge) * ((i + .5) / holes); q = r * (.35 + .4 * rr.random()); ps.append(disc_(f(a, q, h * 1.015), (0, 1, 0), r * rr.uniform(.08, .16), 0xe0a22c, 0xf0bd48, 7, -.6, .004))
    return ps


def lit(o, up=.7, k=.75):
    """Saçak altındaki ön duvar gri düşmesin: normali yukarı-öne yatırır (güneş ve göğü daha çok alır)."""
    return soften(o, lambda g: np.tile((0, up, 1), (len(g), 1)), k)
