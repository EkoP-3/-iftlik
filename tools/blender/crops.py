"""Ekinler: 10 ekin x 4 aşama, tek bitki (`crop_<ekin>_<0..3>`). Tarlaya 3x3 dizilir (aralık 1 birim).
Başlangıç noktası bitkinin dibi: oyunda toprağın sırtı y=.30'dadır, ekin kümesi oraya konur.
Yerleştirirken: ölçek .9-1.1, kayma en çok ±.06, y ekseninde serbest dönüş.
  İSTİSNA: ay çiçeği +z'ye (kameraya) bakar; dönüşü ±.45 radyanı geçmesin.
Bitki yarıçapı en çok .43 (tarla kasasının dışına taşmaz), en uzun ekin (mısır) 1.2 birim."""
from lib import *

TAU = 2 * math.pi
G1, G2, G3, G4 = 0x3f9444, 0x57b04a, 0x7ccb52, 0xa6dd62  # koyudan açığa yaprak yeşili
CO, SI = math.cos, math.sin


def pol(a, r, y):
    return Vector((CO(a) * r, y, SI(a) * r))


def arch(a, r0, r1, h, drop, n=4, y0=0.0, tw=0.0):
    """Dipten çıkıp dışa kıvrılan yaprağın orta çizgisi: h en yüksek nokta, drop ucun inişi."""
    out = []
    for i in range(n + 1):
        t = i / n
        y = y0 + h * math.sin(min(t * 1.35, 1) * math.pi / 2) - drop * max(0, (t - .55) / .45) ** 1.6
        out.append(pol(a + tw * t, r0 + (r1 - r0) * t ** 1.25, y))
    return out


def grass(r, n, h, spread, c0, c1, w=.034, y0=0, droop=.25):
    ps = []
    for i in range(n):
        a = i * 2.4 + r.uniform(-.3, .3); hh = h * r.uniform(.75, 1.05); s = spread * r.uniform(.6, 1.1)
        ps.append(blade(c0, c1, arch(a, .02 + .03 * (i % 3), s, hh, hh * droop, 2), [w * .8, w, 0], None, side=(-SI(a), 0, CO(a))))
    return ps


def lobed(c0, c1, p, a, size, tilt=.35, lobes=5, depth=.24, both=False, sharp=False):
    """Loplu yaprak (çilek değil: kabak, karpuz): sapı p'de, a yönüne uzanır, hafif şemsiye."""
    out = []
    d = Vector((CO(a), 0, SI(a))); s = Vector((-SI(a), 0, CO(a)))
    n = lobes * 2
    for i in range(n + 1):
        th = -math.pi * .86 + 2 * math.pi * .86 * i / n
        rr = 1 if i % 2 == 0 else 1 - depth
        if i in (0, n): rr = .72
        u, v = CO(th) * rr * .62 + .36, SI(th) * rr * .62
        out.append(Vector(p) + d * u * size + s * v * size + Vector((0, 1, 0)) * size * (tilt * u - .42 * (u - .3) ** 2 - .55 * v * v))
    c = Vector(p) + d * size * .3 + Vector((0, 1, 0)) * size * (tilt * .3 + .1)
    return fan(c, out, c0, c1, (0, 1, 0), both)


# ---------------------------------------------------------------- buğday

def wheat(st, r):
    if st == 0: return grass(r, 8, .26, .16, G2, G4, .036)
    if st == 1: return grass(r, 13, .47, .25, G2, G4, .04)
    ps = []
    n = (5, 6)[st - 2]
    gold = st == 3
    sc, ec, et = (0xd9a33a, 0xf2b632, 0xffe07a) if gold else (0x86bf4c, 0xa9cf55, 0xd6e67c)
    H, L = (.72, .37) if gold else (.60, .24)
    for i in range(n):
        a = TAU * i / n + r.uniform(-.25, .25)
        k = r.uniform(.88, 1.08); h = H * k * (1.06 if i % 2 else .92)
        rr = .085 if gold else .06
        b, t = pol(a, .1 if gold else .07, 0), pol(a + .2, .15 if gold else .12, h)
        ps.append(stem(sc, [b, t], [.021, .016], 3))
        # Başak: sapın ucundan dışa devrilen eksen boyunca iki sıra dolgun tane
        bend = 1.0 if gold else .35
        ax = []
        q, dr = t.copy(), (.55 if gold else .3)
        for j in range(5):
            ax.append((q.copy(), Vector((CO(a) * SI(dr), CO(dr), SI(a) * SI(dr)))))
            q = q + ax[-1][1] * L * .235; dr += bend * .36
        sd = Vector((-SI(a), 0, CO(a)))
        for j in range(3 if gold else 2):
            p, d = ax[j]
            u = sd if j % 2 == 0 else d.cross(sd)
            for s in (-1, 1):
                e = p + (d * .92 + u * s * .42) * L * .42
                ps.append(spindle(ec, p - d * .015, e, rr * .56, 4, .5, et))
        p, d = ax[3 if gold else 2]
        ps.append(spindle(ec, p - d * .03, p + d * L * .42, rr * .5, 4, .4, et))
    if gold: ps += grass(r, 8, .42, .33, 0xb98a34, 0xf0cc62, .036, droop=.5)
    else: ps += grass(r, 5, .45, .32, G2, 0xb9d862, .045, droop=.45)
    return ps


# ---------------------------------------------------------------- havuç

def frond(c0, c1, pts, w, pairs):
    """Tüysü havuç yaprağı: ince sap, iki yanında uca doğru küçülen yaprakçıklar, uçta bir tane."""
    ps = []
    m = len(pts) - 1
    at = lambda t: pts[min(int(t * m), m - 1)].lerp(pts[min(int(t * m), m - 1) + 1], t * m - min(int(t * m), m - 1))
    sd = Vector((pts[-1].z - pts[0].z, 0, pts[0].x - pts[-1].x)).normalized()
    for j in range(pairs + 1):
        t = .36 + .5 * j / pairs; p = at(t); d = (at(min(t + .1, 1)) - at(t - .1)).normalized()
        k = w * (1.05 - .4 * j / pairs); c = mix(c0, c1, t)
        up = sd.cross(d); up = up if up.y > 0 else -up
        for s in ((-1, 1) if j < pairs else (0,)):
            u = (sd * s * .9 + d * .62 + up * .16).normalized() if s else d
            v = u.cross(up).normalized()
            e = p + u * k * (1.5 if s else 1.75); q = p + u * k * .8 + up * k * .1
            ps.append(patch([[p], [q - v * k * .36, q + v * k * .36], [e]], [[c * .85], [c, c], [mix(c, c1, .6)]], up, both=True))
    ps.append(blade(mix(c0, 0x2f7a3a, .3), c1, [pts[0], at(.45), at(.9)], [.02, .015, 0], None, side=sd))
    return join(ps)


def carrot(st, r):
    ps = []
    n, h, w, sp, pr = [(4, .25, .06, .16, 0), (5, .36, .085, .25, 1), (6, .46, .1, .33, 2), (8, .54, .105, .37, 2)][st]
    y0 = (0, 0, .05, .13)[st]
    for i in range(n):
        a = TAU * i / n * (1 if n < 8 else 1.618) + r.uniform(-.2, .2)
        inner = i % 3 == 0 and st > 1
        hh = h * r.uniform(.9, 1.06) * (1.16 if inner else 1); s = sp * (r.uniform(.4, .55) if inner else r.uniform(.85, 1.05))
        c0, c1 = ((G1, G3), (G2, G4))[i % 2]
        ps.append(frond(c0, c1, arch(a, .02, s, hh, hh * .42, 4, y0), w, pr) if st else
                  blade(G2, G4, arch(a, .015, s, hh, hh * .4, 2, y0), [.02, .045, 0], .3))
    if st >= 2:
        R = (.105, .175)[st - 2]; seg = 10 if st == 3 else 8
        o = lathe(0xff8a24, [(0, .84 * R), (.34 * R, .98 * R), (.82 * R, .72 * R), (1.0 * R, .1 * R), (.9 * R, -.6 * R)], (0, .02, 0), (.08, 0, .06), seg=seg)
        blend(o, 0xffb84d, lambda g: np.clip(g[:, 1] / R - .45, 0, 1) * .9)
        blend(o, 0xd9601a, lambda g: np.clip(.25 - g[:, 1] / R, 0, .8))
        ps.append(o)
    return ps


# ---------------------------------------------------------------- mısır

def cob(p, a, lean, s, ripe=True):
    """Koçan: dolgun sarı taneler, iki yana açılmış kabuk, püskül."""
    ps = []
    d = Vector((CO(a) * SI(lean), CO(lean), SI(a) * SI(lean)))
    if ripe:
        b = lathe(0xffc928, [(0, .34), (.045, .32), (.082, .23), (.092, .12), (.07, 0)], seg=7)
        # Tane sıraları: halka halka açık-koyu
        c = colors(b); g = coords(b)
        c[:, :3] *= (1 + .10 * np.sign(np.sin(g[:, 1] * 61 + np.arctan2(g[:, 2], g[:, 0]) * 3.5)))[:, None]; set_colors(b, c)
        blend(b, 0xffea82, lambda g: np.clip((g[:, 1] - .2) / .16, 0, 1) * .7)
    else:
        b = lathe(0x9bcf58, [(0, .33), (.04, .27), (.07, .16), (.06, 0)], seg=6)
        blend(b, 0xd8ea8c, lambda g: np.clip((g[:, 1] - .15) / .18, 0, 1) * .8)
    ps.append(b)
    for k in range(3 if ripe else 0):
        q = k * TAU / 3 + .5
        ps.append(blade(0x6cb948, 0xb9e07a, [pol(q, .055, -.04), pol(q, .108, .1), pol(q, .175, .22)], [.05, .085, 0], -.35, both=False))
    ps.append(spindle(0xd98a4a if ripe else 0xe8d27a, (0, .30, 0), (.035, .43, .02), .032, 3, .5, 0xf0b070 if ripe else 0xf6eaa0))
    m = Matrix.Rotation(-math.atan2(SI(a), CO(a)), 3, 'Y') @ Matrix.Rotation(-lean, 3, 'Z')
    for o in ps:
        g = coords(o); M = np.array(m); set_coords(o, (g * s) @ M.T + np.array(p))
    return ps


def corn(st, r):
    h = (.0, .54, .92, 1.08)[st]
    if st == 0:
        ps = [spindle(G3, (0, 0, 0), (.01, .2, 0), .035, 4, .3, G4)]
        for i in range(3):
            a = i * TAU / 3 + .4
            ps.append(blade(G2, G4, arch(a, .01, .17, .27, .1, 3), [.03, .05, .04, 0], .4))
        return ps
    ps = [stem(0x77b84a, [(0, 0, 0), (.012, h * .5, .008), (0, h, 0)], [.05, .042, .024], 5)]
    shade(ps[0], lambda g: .82 + .3 * g[:, 1] / h)
    n = (4, 5, 6)[st - 1]
    for i in range(n):
        a = (i % 2) * math.pi + i * .38 + r.uniform(-.12, .12)
        y = h * (.08 + .66 * i / n); L = (.36, .43, .44)[st - 1] * (1.0 - .1 * (i / n))
        ps.append(blade(G1 if i % 2 else G2, 0x9ad65a, arch(a, .02, L, .30, .26 if i < n - 1 else .14, 3 if st == 1 else 4, y), [.05, .07, .06, 0] if st == 1 else [.05, .092, .095, .06, 0], .34, vein=0xc9ec8a, both=True))
    if st == 1: return ps
    for i in range(2 if st == 3 else 1):
        a = 1.25 + i * math.pi * .92
        ps += cob(pol(a, .035, h * (.34 if i == 0 else .46)), a, .48, 1.12 if st == 3 else .78, st == 3)
    # Tepe püskülü
    tc, tt = (0xd9a544, 0xf6dc8a) if st == 3 else (0xb7cf62, 0xe3e89a)
    for i in range(5):
        a = i * TAU / 5 + .3; o = .11 if i else 0
        ps.append(spindle(tc, (0, h - .02, 0), pol(a, o, h + (.2 if i else .25)), .024, 3, .6, tt))
    return ps


# ---------------------------------------------------------------- çilek

def trefoil(c0, c1, p, a, size, tilt=.25):
    """Üç yapraklı çilek yaprağı: her biri ortası kabarık yuvarlak yaprakçık."""
    ps = []
    for k, da in enumerate((-1.25, 0, 1.25)):
        b = a + da; d = Vector((CO(b), 0, SI(b))); s = Vector((-SI(b), 0, CO(b))); z = size * (1.0 if k == 1 else .92)
        f = lambda u, v, h: Vector(p) + d * u * z + s * v * z + Vector((0, h * z + tilt * u * z, 0))
        ps.append(fan(f(.5, 0, .12), [f(.02, 0, 0), f(.32, .36, -.03), f(.72, .36, -.08), f(1.0, 0, -.14), f(.72, -.36, -.08), f(.32, -.36, -.03)], c1, c0, (0, 1, 0)))
    return ps


def berry(p, a, s, tip=.95, seeds=6):
    """İri çilek: ucu dışa ve aşağı, sarı çekirdekli, yeşil taçlı."""
    seg = 7
    b = lathe(0xf5314a, [(0, -.19), (.055, -.155), (.1, -.05), (.082, .035), (0, .055)], seg=seg)
    blend(b, 0xff7a6a, lambda g: np.clip((g[:, 1] + .02) / .08, 0, 1) * .55)
    ps = [b]
    for k in range(seeds):
        q = k * 2.4 + 2.2; y = -.125 + .125 * (k / (seeds - 1)); R = .066 + .036 * min(1, (y + .125) / .08)
        c = pol(q, R + .004, y); t = Vector((-SI(q), 0, CO(q))) * .014; u = Vector((CO(q) * .3, .9, SI(q) * .3)) * .024
        ps.append(patch([[c - t - u * .4, c + t - u * .4], [c + u]], [[0xffe27a] * 2, [0xffe27a]], (CO(q), 0, SI(q))))
    o = []
    for k in range(8):
        q = k * TAU / 8; R = .108 if k % 2 == 0 else .042
        o.append(pol(q, R, .05 if k % 2 else .024))
    ps.append(fan((0, .078, 0), o, 0x7ccb52, 0x4aa246, (0, 1, 0)))
    m = np.array(Matrix.Rotation(-math.atan2(SI(a), CO(a)), 3, 'Y') @ Matrix.Rotation(tip, 3, 'Z'))
    for q in ps: set_coords(q, (coords(q) * s) @ m.T + np.array(p))
    return ps


def blossom(p, s, c=0xffffff, core=0xffcf3a, up=(0, 1, 0), n=5):
    u = Vector(up).normalized(); t = u.cross(Vector((.2, .1, 1))).normalized(); v = u.cross(t); p = Vector(p)
    o = [p + (t * CO(k * TAU / (2 * n)) + v * SI(k * TAU / (2 * n))) * s * (1 if k % 2 == 0 else .6) + u * s * .12 for k in range(2 * n)]
    return [fan(p, o, mix(c, core, .35), c, u, both=False), spindle(core, p, p + u * s * .42, s * .3, 4, .5)]


def strawberry(st, r):
    ps = []
    n, sz, sp = [(3, .13, .05), (5, .19, .13), (6, .215, .19), (5, .235, .18)][st]
    for i in range(n):
        a = TAU * i / n + r.uniform(-.15, .15); y = (.09, .13, .17, .2)[st] * r.uniform(.85, 1.1)
        ps += trefoil(G1 if i % 2 else G2, G3 if i % 2 else G4, pol(a, sp * .55, y), a, sz * r.uniform(.92, 1.06), .12)
    if st: ps += trefoil(G2, G4, (.0, (.17, .23, .27)[st - 1], 0), .7, sz * .9, .05)
    ps.append(spindle(G1, (0, -.02, 0), (0, (.1, .15, .22, .25)[st], 0), (.03, .06, .13, .13)[st], 5, .5))
    if st == 2:
        for i in range(4):
            a = TAU * (i + .5) / 4 + r.uniform(-.2, .2)
            ps += blossom(pol(a, .27, .2 + .03 * (i % 2)), .075, up=(CO(a) * .5, 1, SI(a) * .5))
        ps.append(spindle(0xd9ec9a, pol(.3, .3, .1), pol(.3, .33, .0), .04, 5, .4, 0xffb0a0))
    if st == 3:
        for i in range(5):
            a = TAU * (i + .5) / 5 + r.uniform(-.12, .12)
            ps += berry(pol(a, .29, .225 - .03 * (i % 2)), a, 1.08, .72)
        ps += blossom((.02, .33, .03), .07)
    return ps


# ---------------------------------------------------------------- ay çiçeği

def heart_leaf(c0, c1, p, a, L, w, tilt, drop=.25, both=True):
    q = [Vector(p) + Vector((CO(a) * L * t, tilt * L * t - drop * L * t * t, SI(a) * L * t)) for t in (0, .28, .66, 1)]
    return blade(c0, c1, q, [w * .25, w, w * .72, 0], .22, vein=0xc4ea84, both=both)


def sunflower(st, r):
    if st == 0:
        ps = [stem(0x8ccf5a, [(0, 0, 0), (0, .15, 0)], [.03, .024], 4)]
        for s in (0, math.pi): ps.append(heart_leaf(G2, G4, (0, .14, 0), s + .5, .19, .085, .55, .3))
        ps.append(heart_leaf(G3, G4, (0, .15, 0), 2.1, .1, .04, 1.4, .1))
        return ps
    h = (0, .5, .82, .98)[st]
    bend = [(0, 0, 0), (.015, h * .5, -.02), (0, h * .9, -.015), (0, h, .05)]
    ps = [stem(0x6fb548, bend, [.045, .038, .034, .03], 5)]
    shade(ps[0], lambda g: .85 + .25 * g[:, 1] / h)
    n = (4, 5, 5)[st - 1]
    for i in range(n):
        a = i * 2.4 + .5; y = h * (.16 + .56 * i / n); L = (.24, .3, .34)[st - 1] * (1 - .25 * i / n)
        ps.append(heart_leaf(G1 if i % 2 else G2, 0x8fd357, (0, y, 0), a, L, L * .46, .75, .75))
    if st == 1:
        ps.append(spindle(G3, (0, h - .03, 0), (0, h + .1, .02), .05, 5, .45, G4)); return ps
    fl = []
    if st == 2:  # kapalı tomurcuk: yeşil çanak, sızan sarı
        fl.append(lathe(0x86c654, [(0, -.07), (.09, -.045), (.135, .02), (.12, .07)], seg=8))
        c = lathe(0xffd23e, [(.12, .06), (.08, .125), (0, .14)], seg=8); fl.append(c)
        for k in range(8):
            a = k * TAU / 8; fl.append(spindle(0x6fb548, pol(a, .1, -.01), pol(a + .1, .155, .13), .034, 3, .4, 0xa6dd62))
        R = 1.0
    else:
        for lay, (m, r0, r1, w, y0, y1, c0, c1) in enumerate([(12, .1, .335, .062, -.005, .015, 0xffab14, 0xffd23a), (12, .1, .26, .05, .022, .06, 0xffc425, 0xffe45c)]):
            for k in range(m):
                a = (k + .5 * lay) * TAU / m; s = Vector((-SI(a), 0, CO(a))); d = Vector((CO(a), 0, SI(a)))
                rm = r0 + (r1 - r0) * .55
                b, tp, md = d * r0 * .8 + Vector((0, y0, 0)), d * r1 + Vector((0, y1 - .035, 0)), d * rm + Vector((0, (y0 + y1) / 2 + .018, 0))
                L_, R_ = d * rm - s * w + Vector((0, y0, 0)), d * rm + s * w + Vector((0, y0, 0))
                fl.append(fan(md, [b, L_, tp, R_], mix(c0, c1, .6), [mix(c0, 0xf08a10, .4), mix(c0, c1, .5), _rgb(c1), mix(c0, c1, .5)], (0, 1, 0)))
        back = lathe(0x5fa845, [(0, -.075), (.13, -.03), (.29, -.004)], seg=9)
        fl.append(back)
        disc = lathe(0x6b3f22, [(.15, .02), (.135, .058), (.075, .082), (0, .078)], seg=12)
        blend(disc, 0x9a5f2c, lambda g: (np.abs(np.hypot(g[:, 0], g[:, 2]) - .135) < .01) * .9)
        blend(disc, 0x4a2a1c, lambda g: (np.hypot(g[:, 0], g[:, 2]) < .02) * .7)
        fl.append(disc)
    for o in fl: place(o, (0, h + .02, .07), (.86, 0, 0))
    return ps + fl


# ---------------------------------------------------------------- lavanta

def lavender(st, r):
    ps = []
    g0, g1 = 0x6f9f72, 0xa9cf9a
    n, h, sp, w = [(6, .2, .13, .03), (10, .32, .23, .032), (10, .36, .29, .036), (10, .36, .33, .038)][st]
    ps += grass(r, n, h, sp, g0, g1, w, droop=.18)
    if st < 2: return ps
    m, H = ((8, .5), (12, .62))[st - 2]
    c0, c1 = (0x8f86c0, 0xb9b4d8) if st == 2 else (0x7a4fd0, 0xc39cff)
    for i in range(m):
        a = i * 2.4; o = (.05 + .27 * math.sqrt(i / m)) if i else 0
        hh = H * (1.1 - .32 * (i / m)) * r.uniform(.94, 1.06)
        b, t = pol(a, o * .25, 0), pol(a, o, hh)
        d = (t - pol(a, o * .45, hh * .4)).normalized()
        ps.append(stem(0x86ab78, [b, t], [.016, .012], 3))
        k = st; q = t - d * .02; L = (.06, .095)[st - 2]; R = (.034, .062)[st - 2]
        for j in range(k):
            e = q + d * L * (1.35 if j < k - 1 else 1.5)
            ps.append(spindle(c0, q, e, R * (1.05 - .22 * j), 4, .42, mix(c0, c1, .35 + .32 * j)))
            q = q + d * L * .86
    return ps


# ---------------------------------------------------------------- lale

def cup(p, d, s, c0, c1, open_=.0):
    """Lale başı: iç içe üç + üç dolgun taç yaprağı."""
    ps = []
    for lay in range(2):
        for k in range(3):
            a = (k + .5 * lay) * TAU / 3; dr = pol(a, 1, 0); sd = Vector((-SI(a), 0, CO(a)))
            R = 1.0 if lay == 0 else .86; H = .19 if lay == 0 else .2
            q = lambda rr, y, v: dr * rr * R + sd * v + Vector((0, y, 0))
            rows = [[q(.012, 0, 0)], [q(.058, .05, -.07), q(.094, .045, 0), q(.058, .05, .07)], [q(.042, .135, -.06), q(.083, .14, 0), q(.042, .135, .06)], [q(.03 + open_, H + .02, 0)]]
            cc = [[mix(c0, 0xffe9a0, .35)], [_rgb(c0)] * 3, [mix(c0, c1, .5), mix(c0, c1, .15), mix(c0, c1, .5)], [mix(c0, c1, .7)]]
            ps.append(patch(rows, cc, dr))
            ps.append(patch(rows[2:], [[mix(c0, 0x8a1f4a, .35)] * 3, [_rgb(c1)]], -dr + Vector((0, .5, 0))))
    m = np.array(Vector((0, 1, 0)).rotation_difference(Vector(d).normalized()).to_matrix())
    for o in ps: set_coords(o, (coords(o) * s) @ m.T + np.array(p))
    return ps


def tulip(st, r):
    ps = []
    g0, g1 = 0x4a9e52, 0x9fdc7a
    if st == 0:
        ps.append(spindle(0x79c45c, (0, -.02, 0), (.015, .24, 0), .05, 5, .35, 0xf2b0b4))
        for i in range(2): ps.append(blade(g0, g1, arch(i * math.pi + .4, .02, .12, .2, .02, 3), [.035, .05, .035, 0], .45))
        return ps
    n, h, sp = [(5, .33, .2), (6, .38, .28), (6, .4, .32)][st - 1]
    for i in range(n):
        a = TAU * i / n + .3 + r.uniform(-.15, .15); k = 1.0 if i % 2 else .82
        ps.append(blade(g0, g1, arch(a, .03, sp * k, h * k, .1 * k, 3), [.045, .066, .05, 0], .42, vein=0xbfeaa0, both=True))
    if st == 1:
        ps.append(spindle(0x8fd070, (0, .05, 0), (0, .36, 0), .035, 5, .7, 0xc8e89a)); return ps
    c = [(0xfa3f7c, 0xff9fc0), (0xff6397, 0xffb7d0), (0xf0326e, 0xff86ae)]
    for i, (a, o, hh, s) in enumerate([(1.4, .06, .57, 1.3), (3.5, .19, .45, 1.1), (5.6, .2, .4, 1.05), (.35, .2, .36, .95)][:st + 1]):
        t = pol(a, o, hh); d = Vector((CO(a) * o * 1.6, 1, SI(a) * o * 1.6))
        ps.append(stem(0x6db85a, [pol(a, .02, 0), pol(a, o * .6, hh * .5), t], [.022, .02, .018], 3))
        if st == 2: ps.append(spindle(0x9bcf6a, t - Vector((0, .02, 0)), t + d.normalized() * .15 * s, .05 * s, 5, .4, 0xffa9b8))
        else: ps += cup(t, d, s, *c[i % 3])
    return ps


# ---------------------------------------------------------------- karpuz ve balkabağı

def vine(c, r, R, y=.035, n=7, a0=0., turn=5.0):
    return stem(c, [pol(a0 + turn * i / n, R * (.55 + .45 * min(1, i / 3)) * (1 + .1 * SI(i * 2.1)), y + .02 * SI(i * 1.7)) for i in range(n + 1)], [.02] * n + [.008], 3)


def curl(c, p, a, s=.06):
    """Filiz kıvrımı."""
    p = Vector(p); d = pol(a, 1, 0)
    return stem(c, [p + d * s * (.9 * t) + Vector((0, s * (.3 + 1.3 * t), 0)) + (d * CO(t * 7) + Vector((0, SI(t * 7), 0))) * s * .42 * (1 - .4 * t) for t in (0, .25, .5, .75, 1)], [.012, .011, .01, .009, .005], 3)


def melon(R):
    H = R * .86
    prof = [(0, -.55 * H), (.72, -.5 * H), (.98, -.12 * H), (.93, .4 * H), (.6, .82 * H), (0, .98 * H)]
    b = lathe(0x7fcf55, [(x * R, y) for x, y in prof], seg=12)
    blend(b, 0xe4ee9c, lambda g: np.clip(-g[:, 1] / H - .12, 0, 1) * 1.2)
    ps = [b]
    # Zikzak koyu yeşil şeritler, yüzeye oturan ayrı bant
    pr = prof[1:]
    for k in range(7):
        a = k * TAU / 7; rows = []; col = []
        for i, (x, y) in enumerate(pr):
            if i == len(pr) - 1: rows.append([Vector((CO(a) * .02 * R, y + .007, SI(a) * .02 * R))]); col.append([0x2c7d3c]); break
            w = (.10, .17, .13, .2)[i]; z = (.05, -.06, .05, -.03)[i]
            f = lambda da, k_=1.03: Vector((CO(a + da) * x * R * k_, y * 1.02 + .003, SI(a + da) * x * R * k_))
            rows.append([f(z - w), f(z, 1.035), f(z + w)]); col.append([0x36913f, 0x2c7d3c, 0x36913f])
        ps.append(patch(rows, col, (CO(a), .5, SI(a))))
    return ps


def gourd(R, seg=24):
    n = 8
    prof = [(.3, -.62), (.82, -.5), (1.0, .0), (.84, .5), (.42, .66), (0, .5)]
    b = lathe(0xff8a1f, [(x * R, y * R) for x, y in prof], seg=seg)
    def rib(g):
        a = np.arctan2(g[:, 2], g[:, 0]); rr = np.hypot(g[:, 0], g[:, 2]) / R
        k = 1 + (.075 * np.cos(a * n) - .045) * np.clip(rr * 1.4, 0, 1)
        return np.stack([g[:, 0] * k, g[:, 1] * (1 + .05 * np.cos(a * n)), g[:, 2] * k], 1)
    an = np.arctan2(coords(b)[:, 2], coords(b)[:, 0])
    blend(b, 0xffb347, lambda g: (np.cos(an * n) > .5) * np.clip(.35 + g[:, 1] / R, 0, .8))
    blend(b, 0xd95f12, lambda g: (np.cos(an * n) < -.5) * .75)
    blend(b, 0xc9560f, lambda g: np.clip(-g[:, 1] / R - .15, 0, 1) * .9)
    deform(b, rib)
    st = stem(0x7a9a3e, [(0, .48 * R, 0), (.01, .72 * R, .01), (.07 * R, .95 * R, .03), (.3 * R, 1.12 * R, .05)], [.06, .036, .032, .036], 5, True)
    blend(st, 0xb4a05a, lambda g: np.clip((g[:, 1] / R - .8) * 2, 0, .8))
    return [b, st]


def _vine_crop(st, r, kind):
    m = kind == 'melon'
    c0, c1 = (0x3f9a4c, 0x7fcb5a) if m else (0x4b9c3c, 0x93cf4c)
    dp = .36 if m else .16
    if st == 0:
        ps = [stem(0x8ccf5a, [(0, 0, 0), (0, .11, 0)], [.028, .024], 4)]
        for s in (0, math.pi): ps.append(heart_leaf(c0, 0xa6dd62, (0, .1, 0), s + .3, .19, .09, .5, .35))
        ps.append(lobed(c0, c1, (0, .11, 0), 1.9, .14, .7, 5, dp, True))
        return ps
    ps = []
    n, sz, sp, y = [(4, .23, .15, .1), (6, .25, .2, .13), (6, .25, .22, .12)][st - 1]
    for i in range(n):
        a = TAU * i / n + r.uniform(-.2, .2); k = r.uniform(.9, 1.08)
        ps.append(lobed(c1, c0 if i % 2 else mix(c0, c1, .4), pol(a, sp * .82, y * (1.15 if i % 2 else .75)), a + r.uniform(-.3, .3), sz * k, -.06, 5, dp))
    ps.append(vine(0x6fb04a, r, (.22, .3, .37)[st - 1], n=6 if st > 1 else 5, a0=.4))
    if st == 1:
        ps.append(lobed(c1, mix(c0, c1, .5), (0, .17, 0), 1.0, .2, .1, 5, dp)); ps.append(curl(0x8fcb58, (.1, .12, .1), .8, .07))
        ps.append(spindle(c0, (0, -.02, 0), (0, .18, 0), .05, 4)); return ps
    R = (.13, .285 if m else .28)[st - 2]
    if st == 2:
        b = lathe(0x9fd46a, [(x * R, y * R + R * .8) for x, y in [(.6, -.75), (.98, -.1), (.8, .6), (.35, .88), (0, .9)]], seg=10)
        c = colors(b); an = np.arctan2(coords(b)[:, 2], coords(b)[:, 0]); c[:, :3] *= (1 + .17 * np.cos(an * 5))[:, None]; set_colors(b, c)
        ps.append(b)
        if not m: ps.append(stem(0x6da044, [(0, R * 1.6, 0), (.01, R * 1.95, .01), (.05, R * 2.15, .02)], [.03, .02, .02], 3, True))
        for a in (1.1, 3.4): ps += blossom(pol(a, .26, .2), .1, 0xffd23a, 0xff9f1c, (CO(a) * .3, 1, SI(a) * .3))
        ps.append(curl(0x8fcb58, pol(5.2, .17, .13), 5.2, .07))
        return ps
    f = melon(R) if m else gourd(R)
    for o in f: place(o, (0, R * (.46 if m else .6), 0), (.12, 0, .1) if not m else (.55, 0, .3))
    ps += f
    ps.append(curl(0x8fcb58, pol(1.0, .3, .07), 1.0, .08))
    ps += blossom(pol(4.0, .34, .17), .075, 0xffd23a, 0xff9f1c, (CO(4) * .4, 1, SI(4) * .4))
    return ps


watermelon = lambda st, r: _vine_crop(st, r, 'melon')
pumpkin = lambda st, r: _vine_crop(st, r, 'pumpkin')


# ---------------------------------------------------------------- lahana

def cab_leaf(c0, c1, vein, a, r0, L, w, e0, e1, y0, ruffle=.02, rows=3, both=False, ph=0.):
    """Kıvrık kenarlı geniş yaprak: dipte dik (e0), uçta yatık (e1) açıyla uzanır."""
    d = Vector((CO(a), 0, SI(a))); s = Vector((-SI(a), 0, CO(a))); up = Vector((0, 1, 0))
    p = d * r0 + up * y0; R = []; C = []
    W = [.45, .95, 1.0, .62][-(rows + 1):] if rows == 3 else [.5, 1.0, .66]
    for i in range(rows + 1):
        t = i / rows; e = e0 + (e1 - e0) * t; dr = d * CO(e) + up * SI(e); nr = up * CO(e) - d * SI(e)
        row = []; col = []
        for j, v in enumerate((-1, -.36, .36, 1)):
            cupv = abs(v) ** 2 * w * .42
            z = ruffle * SI(j * 2.6 + i * 2.2 + ph) * t
            row.append(p + s * v * w * W[i] + nr * (cupv + z) - dr * (abs(v) > .9) * L * .07 * (1 if i == rows else 0))
            edge = max(t * .8, abs(v) * .55)
            col.append(mix(mix(c0, c1, edge), vein, .55 * (1 - t) if abs(v) < .5 else 0))
        R.append(row); C.append(col)
        p = p + dr * L / rows
    return patch(R, C, up * CO(e0 * .6) - d * SI(e0 * .6), both)


def cabbage(st, r):
    c0, c1, v = 0x4f9f6a, 0x9ed98a, 0xdcf5cf
    if st == 0:
        ps = [cab_leaf(c0, c1, v, i * TAU / 4 + .3, .01, .17, .075, .75, .2, .01, .01, 2, True) for i in range(4)]
        ps.append(spindle(c1, (0, 0, 0), (0, .12, 0), .035, 4, .5, v)); return ps
    ps = []
    layers = {1: [(4, .03, .25, .12, .7, .15, .0), (3, .02, .19, .1, 1.15, .6, .03)],
              2: [(5, .05, .33, .16, .6, .15, .0), (4, .04, .27, .14, 1.05, .55, .03), (3, .04, .2, .11, 1.35, .9, .06)],
              3: [(6, .07, .36, .17, .5, .22, .0), (5, .07, .30, .165, .95, .62, .03)]}[st]
    cc = [(0x3f9160, 0x86cf80), (0x58aa66, 0xa9e08e), (0x86cb78, 0xcdf0a8)]
    for l, (n, r0, L, w, e0, e1, y0) in enumerate(layers):
        for i in range(n):
            a = TAU * (i + .5 * l) / n + r.uniform(-.1, .1)
            ps.append(cab_leaf(*cc[l], v, a, r0, L * r.uniform(.93, 1.05), w, e0, e1, y0, .022, 2 if st == 1 else 3, ph=i))
    if st == 3:
        # Göbek: üst üste sarılmış yapraklar
        b = lathe(0xb9e890, [(.17, .05), (.2, .15), (.165, .27), (.08, .335), (0, .345)], seg=9)
        blend(b, 0xe6fbc4, lambda g: np.clip((g[:, 1] - .16) / .17, 0, 1) * .85)
        ps.append(b)
        for i in range(4):
            a = i * TAU / 4 + .5; R = []; C = []
            for j, (rr, y) in enumerate([(.185, .06), (.232, .17), (.185, .3), (.085, .368)]):
                w = (.5, .85, .78, .35)[j]
                R.append([pol(a - w, rr * .97, y), pol(a, rr, y + .008), pol(a + w, rr * 1.06, y + .004)])
                C.append([mix(0x9fdc7e, 0xdff7b8, j / 3), mix(0xc4ee9e, 0xf0ffd8, j / 3), mix(0x86cf74, 0xe6fbc4, j / 3)])
            ps.append(patch(R, C, pol(a, 1, .4)))
    return ps


from lib import _rgb  # noqa: E402
KINDS = dict(wheat=wheat, carrot=carrot, corn=corn, strawberry=strawberry, sunflower=sunflower, lavender=lavender,
             tulip=tulip, watermelon=watermelon, pumpkin=pumpkin, cabbage=cabbage)
LIMIT = (120, 120, 260, 420)


def one(kind, st):
    r = random.Random(f'{kind}{st}')
    o = join(KINDS[kind](st, r), f'crop_{kind}_{st}')
    if st == 0: place(o, scale=1.3)  # filiz uzaktan seçilsin
    # Dipte serin koyuluk, uçta ışık: küme tek renk top gibi durmasın
    top = max(coords(o)[:, 1].max(), .15)
    shade(o, lambda g: .80 + .26 * np.clip(g[:, 1] / top, 0, 1) ** .8)
    ao([o], .28, .5, rays=18, tint=(.42, .46, .34))
    o['aci'] = 62
    if tris(o) > LIMIT[st]: print('SINIR', o.name, tris(o), '>', LIMIT[st])
    return o


def build():
    return [one(k, s) for k in KINDS for s in range(4)]


def pose(objs):
    out = []
    for i, k in enumerate(KINDS):
        for s in range(4):
            o = next((o for o in objs if o.name == f'crop_{k}_{s}'), None)
            if o: out.append(place(o, ((i % 5) * 1.15 + (i // 5) * .4, 0, (i // 5) * 4.3 + s * .9)))
    return out
