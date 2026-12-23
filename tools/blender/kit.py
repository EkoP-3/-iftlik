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


def plank(c, pos, size, rot=(0, 0, 0), seed=0., bevel=.02, seg=1, k=.05):
    """Hafif eğri, uçları solgun tahta. Uzun kenarı boyunca damarlı ton."""
    o = box(c, (0, 0, 0), size, bevel=bevel, seg=seg)
    ax = int(np.argmax(size)); oth = [i for i in range(3) if i != ax]; wd = max(oth, key=lambda i: size[i])
    shade(o, lambda g: 1 + k * np.sin(g[:, ax] * 5.1 / max(size[ax], .3) + seed * 2.1) + k * .8 * np.sin(g[:, wd] * 30 + seed))
    blend(o, 0xf3d6a8, lambda g: (np.abs(g[:, ax]) > size[ax] / 2 - bevel * 1.2) * .35)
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
