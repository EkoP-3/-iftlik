"""Ekinler: 10 ekin x 4 aşama, tek bitki (`crop_<ekin>_<0..3>`). Tarlaya 3x3 dizilir (aralık 1 birim).
Başlangıç noktası bitkinin dibi: oyunda toprağın sırtı y=.30'dadır, ekin kümesi oraya konur.
Yerleştirirken: ölçek .9-1.1, kayma en çok ±.06, y ekseninde serbest dönüş.
  İSTİSNA: ay çiçeği +z'ye (kameraya) bakar; dönüşü ±.45 radyanı geçmesin.
Bitki yarıçapı en çok .45 (tarla kasasının dışına taşmaz), en uzun ekin (mısır) 1.35 birim.
Yapraklar dolgun mercek kesitlidir (`pad`) ve kümenin normaliyle aydınlanır (`soften`): kümede tek yumuşak kütle görünür.
Olgunlaşmamış aşamada meyve rengi yoktur; oyuncu olgunu renkten anlar."""
from lib import *
from lib import _rgb

TAU = 2 * math.pi
G1, G2, G3, G4 = 0x3f8f4a, 0x5cb452, 0x7fcc5e, 0xa4dd74  # koyudan açığa yaprak yeşili
CO, SI = math.cos, math.sin


def pol(a, r, y):
    return Vector((CO(a) * r, y, SI(a) * r))


def arch(a, r0, r1, h, drop, n=4, y0=0.0, tw=0.0, ts=None):
    """Dipten çıkıp dışa kıvrılan yaprağın orta çizgisi (tek düzgün yay): h tepe, drop ucun inişi."""
    out = []; k = min(drop / max(h, 1e-3), 1); rc = r0 + (r1 - r0) * (.16 + .42 * k); yc = h * 1.05 + drop * 1.05; ye = h * 1.03 - drop
    for t in (ts or [i / n for i in range(n + 1)]):
        u = 1 - t
        out.append(pol(a + tw * t, u * u * r0 + 2 * u * t * rc + t * t * r1, y0 + 2 * u * t * yc + t * t * ye))
    return out


LTS, LPR = (0, .36, .72, .93, 1), (.55, 1, .86, .46, 0)


def frondlet(c0, c1, a, r0, r1, h, drop, w, y0=0., tw=0., ts=LTS, prof=LPR, thick=.34, vein=None, soft=.45):
    """Dipten çıkıp dışa kıvrılan dolgun yaprak, ucu yuvarlak. soft: kümenin normaline ne kadar uysun."""
    pts = arch(a, r0, r1, h, drop, y0=y0, tw=tw, ts=ts)
    o = pad(c0, c1, pts, [w * q for q in prof], thick, (-SI(a + tw * .5), 0, CO(a + tw * .5)), vein)
    o['lf'] = soft
    return o


def tuft(r, n, h, spread, c0, c1, w, y0=0, droop=.12, ts=(0, .48, .86, 1), prof=(.5, 1, .7, 0), **kw):
    ps = []
    for i in range(n):
        a = i * 2.4 + r.uniform(-.3, .3); hh = h * r.uniform(.8, 1.06); q = spread * r.uniform(.65, 1.1)
        ps.append(frondlet(c0, mix(c1, c0, r.random() * .35), a, .02 + .03 * (i % 3), q, hh, hh * droop, w * r.uniform(.9, 1.1), y0, ts=ts, prof=prof, **kw))
    return ps


def soft_leaves(ps, y=.0):
    """'lf' işaretli yaprakları, kümenin dibindeki merkeze göre kubbe gibi aydınlatır."""
    for o in ps:
        k = o.get('lf')
        if not k: continue
        if k > 0: soften(o, lambda g: g - np.array((0, y, 0)) + np.array((0, .18, 0)), k)
        else: soften(o, lambda g: g * np.array((-.6, 0, -.6)) + np.array((0, .35, 0)), -k)  # çanak: içi aydınlık
    return ps


def lobed(c0, c1, p, a, size, tilt=.35, lobes=5, depth=.24, both=False, dome=.16, soft=.5):
    """Loplu yaprak: sapı p'de, a yönüne uzanır, şemsiye gibi kabarık. İki halkalıdır ki ışık üstünde yumuşak kaysın."""
    d = Vector((CO(a), 0, SI(a))); sd = Vector((-SI(a), 0, CO(a))); p = Vector(p); n = lobes * 2
    def at(u, v): return p + d * u * size + sd * v * size + Vector((0, 1, 0)) * size * (tilt * u + dome * (1 - ((u - .34) ** 2 + v * v) / .4) - .10)
    out, mid = [], []
    for i in range(n + 1):
        th = -math.pi * .84 + 2 * math.pi * .84 * i / n; q = 1 if i % 2 == 0 else 1 - depth
        if i in (0, n): q = .74
        out.append(at(CO(th) * q * .62 + .36, SI(th) * q * .62)); mid.append(at(CO(th) * .30 + .34, SI(th) * .30))
    c = at(.3, 0); ps = [fan(c, mid, mix(c0, 0xffffff, .10), c0, (0, 1, 0), closed=False),
                         patch([mid, out], [[c0] * (n + 1), [mix(c1, c0, .25 * (i % 2)) for i in range(n + 1)]], (0, 1, 0))]
    if both: ps.append(fan(c - Vector((0, .02 * size, 0)), out, mix(c1, G1, .5) * .7, mix(c1, G1, .4) * .8, (0, -1, 0), closed=False))
    o = join(ps); weld(o); o['lf'] = soft
    return o


def weld(o):
    """Üst üste gelen köşeleri birleştirir (yumuşak normal kesilmesin)."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bm.to_mesh(o.data); bm.free()
    return o


# ---------------------------------------------------------------- buğday

def wheat(st, r):
    if st == 0: return tuft(r, 6, .25, .16, G2, G4, .043)
    if st == 1: return tuft(r, 10, .46, .27, G2, G4, .048)
    ps = []
    gold = st == 3; n = 8 if gold else 6
    sc, ec, et = (0xdca63e, 0xf2c14e, 0xffe594) if gold else (0x86bf4c, 0xa2cc58, 0xcfe386)
    H, L = (.70, .37) if gold else (.60, .26)
    for i in range(n):
        a = i * 2.4 + r.uniform(-.2, .2); o = math.sqrt((i + .4) / n)
        h = H * r.uniform(.94, 1.08) * (1.14 - .24 * o); rr = .086 if gold else .062
        b, t = pol(a, .11 * o, 0), pol(a + .15, .2 * o, h)
        ps.append(stem(sc, [b, t], [.022, .017], 3))
        # Başak: sapın ucundan dışa devrilen eksen boyunca iki sıra dolgun tane
        bend = 1.0 if gold else .35
        ax = []; q, dr = t.copy(), (.35 + .3 * o if gold else .3)
        for j in range(5):
            ax.append((q.copy(), Vector((CO(a) * SI(dr), CO(dr), SI(a) * SI(dr)))))
            q = q + ax[-1][1] * L * .235; dr += bend * .36
        sd = Vector((-SI(a), 0, CO(a)))
        for j in range(3 if gold else 2):
            p, d = ax[j]; u = sd if j % 2 == 0 else d.cross(sd)
            for s in (-1, 1):
                e = p + (d * .92 + u * s * .42) * L * .42
                ps.append(spindle(ec, p - d * .015, e, rr * .6, 4, .5, et))
        p, d = ax[3 if gold else 2]
        ps.append(spindle(ec, p - d * .03, p + d * L * .42, rr * .55, 4, .4, et))
    if gold: ps += tuft(r, 5, .40, .31, 0xc08f3a, 0xf0cc6a, .044, droop=.35)
    else: ps += tuft(r, 5, .44, .3, G2, 0xb4d86a, .05, droop=.3)
    return ps


# ---------------------------------------------------------------- havuç

FTS, FPR = (0, .26, .40, .51, .65, .75, .88, 1), (.24, .24, 1.0, .56, .98, .52, .72, 0)


def frond(c0, c1, a, r0, r1, h, drop, w, y0=0.):
    """Tombul havuç yaprağı: dik duran, kenarı üçer loplu tüy."""
    return frondlet(c0, c1, a, r0, r1, h, drop, w, y0, ts=FTS, prof=FPR, thick=.24, vein=0xb9ea86, soft=.55)


def carrot(st, r):
    ps = []
    if st == 0: return tuft(r, 5, .24, .17, G2, G4, .042, ts=(0, .55, .88, 1), prof=(.35, 1, .72, 0))
    n, h, w, sp = [(4, .37, .085, .23), (7, .51, .108, .32), (8, .57, .122, .36)][st - 1]
    y0 = (0, .0, .13)[st - 1]
    for i in range(n):
        inner = i % 3 == 0 and st > 1; a = i * 2.4 + r.uniform(-.15, .15)
        hh = h * r.uniform(.94, 1.05) * (1.12 if inner else .92); q = sp * (.38 if inner else r.uniform(.9, 1.08))
        c0, c1 = ((G1, G3), (G2, G4))[i % 2]
        ps.append(frond(c0, c1, a, .025, q, hh, hh * (.02 if inner else .12), w * (.9 if inner else 1), y0))
    if st == 3:
        R = .19
        o = lathe(0xff8a2b, [(0, .84 * R), (.34 * R, .98 * R), (.8 * R, .74 * R), (1.0 * R, .12 * R), (.92 * R, -.6 * R)], (0, .02, 0), (.08, 0, .06), seg=12)
        blend(o, 0xffb84d, lambda g: np.clip(g[:, 1] / R - .45, 0, 1) * .8)
        blend(o, 0xd9601a, lambda g: np.clip(.25 - g[:, 1] / R, 0, .7))
        ps.append(o)
    return ps


# ---------------------------------------------------------------- mısır

def cob(p, a, lean, s, ripe=True):
    """Koçan: dolgun sarı taneler, iki yana açılmış kabuk, püskül."""
    ps = []
    d = Vector((CO(a) * SI(lean), CO(lean), SI(a) * SI(lean)))
    if ripe:
        b = lathe(0xffce35, [(0, .40), (.040, .37), (.068, .29), (.081, .19), (.083, .09), (.066, 0)], seg=9)
        # Tane sıraları: dama gibi açık-koyu
        c = colors(b); g = coords(b); k = np.round(np.arctan2(g[:, 2], g[:, 0]) / TAU * 9); j = np.round(g[:, 1] / .09)
        c[:, :3] *= (1 + .16 * np.where((k + j) % 2 == 0, 1, -1))[:, None]; set_colors(b, c)
        blend(b, 0xffea8c, lambda g: np.clip((g[:, 1] - .2) / .16, 0, 1) * .6)
    else:
        b = lathe(0x9bcf58, [(0, .33), (.04, .27), (.07, .16), (.06, 0)], seg=8)
        blend(b, 0xcfe88e, lambda g: np.clip((g[:, 1] - .15) / .18, 0, 1) * .8)
    ps.append(b)
    for k in range(3 if ripe else 0):
        q = k * TAU / 3 + .5
        ps.append(pad(0x6cb948, 0xbfe58a, [pol(q, .05, -.05), pol(q, .105, .05), pol(q, .135, .14), pol(q, .20, .21)], [.045, .09, .06, 0], .22, (-SI(q), 0, CO(q))))
    ps.append(spindle(0xc98a4a if ripe else 0xc9d27a, (0, .36, 0), (.03, .49, .02), .03, 4, .5, 0xf0b070 if ripe else 0xe6eaa0))
    m = Matrix.Rotation(-math.atan2(SI(a), CO(a)), 3, 'Y') @ Matrix.Rotation(-lean, 3, 'Z')
    for o in ps:
        g = coords(o); M = np.array(m); set_coords(o, (g * s) @ M.T + np.array(p))
    return ps


def corn(st, r):
    h = (.0, .54, .92, 1.10)[st]
    if st == 0: return [frondlet(G2, G4, i * TAU / 4 + .4, .012, (.05, .18, .16, .19)[i], (.32, .25, .28, .24)[i], (.0, .05, .05, .05)[i], .06) for i in range(4)]
    ps = [stem(0x77b84a, [(0, 0, 0), (.012, h * .5, .008), (0, h, 0)], [(.05, .062, .075)[st - 1], (.044, .054, .064)[st - 1], .028], 6)]
    shade(ps[0], lambda g: .82 + .3 * g[:, 1] / h)
    n = (5, 6, 7)[st - 1]
    for i in range(n):
        a = (i % 2) * math.pi + i * .16 + r.uniform(-.12, .12) - .45
        y = h * (.05 + .68 * i / n); L = (.33, .41, .43)[st - 1] * (1.0 - .12 * (i / n)); last = i == n - 1
        ps.append(frondlet(G1 if i % 2 else G2, (0x9ad66a, 0x8ed977)[i % 2], a, .02, L, .30, .14 if last else .27, (.075, .115, .135)[st - 1] * (1 - .2 * i / n), y,
                           ts=(0, .34, .66, .9, 1), prof=(.42, 1, .92, .46, 0), thick=.24, vein=0xc9ec9a, soft=.35))
    if st == 1: return ps
    for i in range(2 if st == 3 else 1):
        a = 1.5 + i * math.pi * .95
        ps += cob(pol(a, .06, h * (.22 if i == 0 else .40)), a, .40, (1.0, 1.6 - .2 * i)[st - 2], st == 3)
    # Tepe püskülü
    tc, tt = (0xd9a544, 0xf6dc8a) if st == 3 else (0xa9cc62, 0xd3e49a)
    for i in range(5):
        a = i * TAU / 5 + .3; o = .13 if i else 0
        ps.append(spindle(tc, (0, h - .03, 0), pol(a, o, h + (.2 if i else .26)), .032, 4, .6, tt))
    return ps


# ---------------------------------------------------------------- çilek

def trefoil(c0, c1, p, a, size, tilt=.25):
    """Üç yapraklı çilek yaprağı: her biri ortası kabarık yuvarlak yaprakçık."""
    ps = []
    for k, da in enumerate((-1.25, 0, 1.25)):
        b = a + da; d = Vector((CO(b), 0, SI(b))); s = Vector((-SI(b), 0, CO(b))); z = size * (1.0 if k == 1 else .92)
        f = lambda u, v, h: Vector(p) + d * u * z + s * v * z + Vector((0, h * z + tilt * u * z, 0))
        o = fan(f(.52, 0, .16), [f(.02, 0, 0), f(.22, .30, -.02), f(.55, .40, -.07), f(.85, .27, -.12), f(1.0, 0, -.15), f(.85, -.27, -.12), f(.55, -.40, -.07), f(.22, -.30, -.02)], c1, c0, (0, 1, 0))
        n0 = Vector((0, 1, 0)) - d * tilt * .6; cc = np.array(f(.52, 0, -.38))
        soften(o, lambda g: g - cc + np.array(n0) * .1 * z, .75)  # her yaprakçık yastık gibi
        ps.append(o)
    return ps


def berry(p, a, s, tip=.95, seeds=6):
    """İri çilek: ucu dışa ve aşağı, sarı çekirdekli, yeşil taçlı."""
    b = lathe(0xf0384f, [(0, -.19), (.056, -.155), (.1, -.05), (.085, .035), (0, .055)], seg=8)
    blend(b, 0xff7a6a, lambda g: np.clip((g[:, 1] + .02) / .08, 0, 1) * .55)
    ps = [b]
    for k in range(seeds):
        q = k * 2.4 + 2.2; y = -.125 + .125 * (k / (seeds - 1)); R = .066 + .036 * min(1, (y + .125) / .08)
        c = pol(q, R + .004, y); t = Vector((-SI(q), 0, CO(q))) * .014; u = Vector((CO(q) * .3, .9, SI(q) * .3)) * .024
        ps.append(patch([[c - t - u * .4, c + t - u * .4], [c + u]], [[0xffe08a] * 2, [0xffe08a]], (CO(q), 0, SI(q))))
    o = []
    for k in range(8):
        q = k * TAU / 8; R = .108 if k % 2 == 0 else .042
        o.append(pol(q, R, .05 if k % 2 else .024))
    ps.append(fan((0, .078, 0), o, 0x7ccb52, 0x4aa246, (0, 1, 0)))
    m = np.array(Matrix.Rotation(-math.atan2(SI(a), CO(a)), 3, 'Y') @ Matrix.Rotation(tip, 3, 'Z'))
    for q in ps: set_coords(q, (coords(q) * s) @ m.T + np.array(p))
    return ps


def blossom(p, s, c=0xffffff, core=0xffcf3a, up=(0, 1, 0), n=5):
    """Yuvarlak taç yapraklı çiçek, ortası kabarık. 3n + 6 üçgen."""
    u = Vector(up).normalized(); t = u.cross(Vector((.2, .1, 1))).normalized(); v = u.cross(t); p = Vector(p); o = []
    for k in range(n):
        for da, q, h in ((-.5, .5, .0), (-.24, 1.0, .10), (.24, 1.0, .10)):
            a = (k + da) * TAU / n; o.append(p + (t * CO(a) + v * SI(a)) * s * q + u * s * h)
    f = fan(p, o, mix(c, core, .35), [mix(c, 0xe0cfe0, .35) if i % 3 == 0 else _rgb(c) for i in range(3 * n)], u, both=False)
    soften(f, lambda g: np.tile(tuple(u), (len(g), 1)), .8)
    d = fan(p + u * s * .30, [p + (t * CO(j * TAU / 6) + v * SI(j * TAU / 6)) * s * .33 + u * s * .06 for j in range(6)], core, mix(core, 0xe07a1c, .4), u)
    soften(d, lambda g: g - np.array(p), .8)
    return [f, d]


def strawberry(st, r):
    ps = []
    n, sz, sp = [(3, .14, .06), (6, .19, .15), (7, .215, .20), (6, .235, .19)][st]
    for i in range(n):
        a = TAU * i / n + r.uniform(-.15, .15); y = (.09, .13, .17, .2)[st] * r.uniform(.85, 1.1)
        ps += trefoil(G1 if i % 2 else G2, G3 if i % 2 else G4, pol(a, sp * .55, y), a, sz * r.uniform(.92, 1.06), .12)
    ps += trefoil(G2, G4, (.0, (.12, .17, .23, .27)[st], 0), .7, sz * .9, .05)
    ps.append(spindle(G1, (0, -.02, 0), (0, (.1, .15, .22, .25)[st], 0), (.03, .06, .13, .13)[st], 6, .5))
    if st == 2:
        for i in range(5):
            a = TAU * (i + .5) / 5 + r.uniform(-.2, .2)
            ps += blossom(pol(a, .27, .2 + .03 * (i % 2)), .085, up=(CO(a) * .5, 1, SI(a) * .5))
    if st == 3:
        for i in range(5):
            a = TAU * (i + .5) / 5 + r.uniform(-.12, .12)
            ps += berry(pol(a, .295, .235 - .03 * (i % 2)), a, 1.2, .72, 5)
        ps += blossom((.02, .33, .03), .085)
    return ps


# ---------------------------------------------------------------- ay çiçeği

def heart_leaf(c0, c1, p, a, L, w, tilt, drop=.25, both=True):
    q = [Vector(p) + Vector((CO(a) * L * t, tilt * L * t - drop * L * t * t, SI(a) * L * t)) for t in (0, .28, .66, 1)]
    return blade(c0, c1, q, [w * .25, w, w * .72, 0], .22, vein=0xc4ea84, both=both)


def sprout(c0, c1, h, L, w, a0, a1=None, young=.6, tilt=.45):
    """İki dolgun çenekli filiz ve ortasında yeni yaprak."""
    ps = [stem(0x8ccf5a, [(0, 0, 0), (0, h, 0)], [.032, .026], 5)]
    for k in (0, 1):
        a = a0 + k * math.pi; L_ = L * (1 - .08 * k)
        pts = [Vector((CO(a) * L_ * t, h - .01 + tilt * L_ * t - .75 * L_ * t * t, SI(a) * L_ * t)) for t in (.04, .36, .72, .94, 1)]
        o = pad(c0, c1, pts, [w * .4, w, w * .92, w * .5, 0], .36, (-SI(a), 0, CO(a)), 0xc9ec9a); o['lf'] = .4; ps.append(o)
    if a1 is not None: ps.append(frondlet(mix(c0, c1, .5), c1, a1, .0, L * .32, L * young, .0, w * .55, h - .01))
    return ps


def sunflower(st, r):
    if st == 0: return sprout(G2, G4, .15, .2, .09, .5, 2.1)
    h = (0, .5, .82, .98)[st]
    bend = [(0, 0, 0), (.015, h * .5, -.02), (0, h * .9, -.015), (0, h, .05)]
    ps = [stem(0x6fb548, bend, [.045, .038, .034, .03], 5)]
    shade(ps[0], lambda g: .85 + .25 * g[:, 1] / h)
    n = (4, 5, 5)[st - 1]
    for i in range(n):
        a = i * 2.4 + .5; y = h * (.16 + .56 * i / n); L = (.24, .3, .34)[st - 1] * (1 - .25 * i / n)
        if st > 1: ps.append(heart_leaf(G1 if i % 2 else G2, 0x8fd357, (0, y, 0), a, L, L * .46, .75, .75)); continue
        o = pad(G1 if i % 2 else G2, 0x9ad66a, [Vector((CO(a) * L * t, y + .75 * L * t - .75 * L * t * t, SI(a) * L * t)) for t in (0, .3, .66, .92, 1)], [L * q for q in (.13, .5, .42, .18, 0)], .22, (-SI(a), 0, CO(a)), 0xc4ea84); o['lf'] = .35; ps.append(o)
    if st == 1:
        ps.append(spindle(G3, (0, h - .03, 0), (0, h + .12, .02), .06, 6, .45, G4)); return ps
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
    g0, g1 = 0x6f9f72, 0xa9cf9a
    n, h, sp, w = [(6, .2, .14, .036), (10, .32, .25, .042), (8, .34, .3, .046), (8, .34, .34, .048)][st]
    ps = tuft(r, n, h, sp, g0, g1, w, droop=.08)
    if st < 2: return ps
    m, H = ((8, .5), (12, .62))[st - 2]
    c0, c1 = (0x86ad78, 0xb9cfa6) if st == 2 else (0x9474dc, 0xcdb0ff)
    for i in range(m):
        a = i * 2.4; o = (.05 + .27 * math.sqrt(i / m)) if i else 0
        hh = H * (1.1 - .32 * (i / m)) * r.uniform(.94, 1.06)
        b, t = pol(a, o * .25, 0), pol(a, o, hh)
        d = (t - pol(a, o * .45, hh * .4)).normalized()
        ps.append(stem(0x86ab78, [b, t], [.018, .014], 3))
        k = st; q = t - d * .02; L = (.06, .095)[st - 2]; R = (.036, .064)[st - 2]
        for j in range(k):
            e = q + d * L * (1.35 if j < k - 1 else 1.5)
            ps.append(spindle(c0, q, e, R * (1.05 - .2 * j), 5, .42, mix(c0, c1, .4 + .3 * j)))
            q = q + d * L * .86
    return ps


# ---------------------------------------------------------------- lale

def cup(p, d, s, c0, c1, seg=9, open_=0.):
    """Lale başı: üç dolgun taç yaprağı yan yana kaynaşmış yumuşak kadeh; içinde kapalı göbek."""
    prof = [(.02, .0), (.082, .045), (.10, .115), (.082 + open_, .185)]
    b = lathe(c0, prof, seg=seg); g = coords(b); a = np.arctan2(g[:, 2], g[:, 0]); w = np.cos(a * 3)  # üç lob
    k = np.clip(g[:, 1] / .185, 0, 1)
    set_coords(b, np.stack([g[:, 0] * (1 + .07 * w * k), g[:, 1] + .055 * (w > .4) * k ** 3 - .012 * (w < -.4) * k ** 3, g[:, 2] * (1 + .07 * w * k)], 1))
    cc = colors(b); t = (k ** 1.4)[:, None] * (.62 + .38 * (w > .4))[:, None]; cc[:, :3] = _rgb(c0) * (1 - t) + _rgb(c1) * t; set_colors(b, cc)
    blend(b, 0xffe9a0, lambda q: np.clip(.05 - q[:, 1], 0, .05) * 9)
    i = lathe(mix(c0, c1, .35), [(.07, .12), (.06, .20), (0, .235)], (0, 0, 0), (0, .35, 0), seg=6)
    ps = [b, i]; m = np.array(Vector((0, 1, 0)).rotation_difference(Vector(d).normalized()).to_matrix())
    for o in ps: set_coords(o, (coords(o) * s) @ m.T + np.array(p))
    return ps


def tulip(st, r):
    g0, g1 = 0x4a9e52, 0x9fdc7a
    if st == 0:
        return [spindle(0x79c45c, (0, -.02, 0), (.015, .25, 0), .055, 6, .35, 0xcdeb9a),
                *[frondlet(g0, g1, i * TAU / 3 + .4, .02, .13, .21, .02, .055) for i in range(3)]]
    ps = []
    n, h, sp = [(6, .33, .2), (6, .38, .29), (6, .4, .33)][st - 1]
    for i in range(n):
        a = TAU * i / n + .3 + r.uniform(-.15, .15); k = 1.0 if i % 2 else .82
        ps.append(frondlet(g0, g1, a, .03, sp * k, h * k, .1 * k, .072, vein=0xbfeaa0, thick=.26))
    if st == 1:
        ps.append(spindle(0x8fd070, (0, .05, 0), (0, .38, 0), .042, 6, .7, 0xc8e89a)); return ps
    c = [(0xf4507c, 0xffaec6), (0xff6b8f, 0xffc4dc), (0xe8406e, 0xff9ab8)]
    for i, (a, o, hh, s) in enumerate([(1.4, .06, .57, 1.3), (3.5, .19, .45, 1.12), (5.6, .2, .4, 1.08), (.35, .2, .36, .98)][:st + 1]):
        t = pol(a, o, hh); d = Vector((CO(a) * o * 1.6, 1, SI(a) * o * 1.6))
        ps.append(stem(0x6db85a, [pol(a, .02, 0), pol(a, o * .6, hh * .5), t], [.024, .022, .02], 3))
        if st == 2:
            b = lathe(0x8fce6c, [(.012, -.01), (.05, .03), (.054, .085), (0, .17)], seg=7); blend(b, 0xd9e8a6, lambda g: np.clip((g[:, 1] - .07) * 9, 0, .7))
            m = np.array(Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix()); set_coords(b, (coords(b) * s) @ m.T + np.array(t)); ps.append(b)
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
    b = lathe(0x8ed977, [(x * R, y) for x, y in prof], seg=14)
    blend(b, 0xe4ee9c, lambda g: np.clip(-g[:, 1] / H - .12, 0, 1) * 1.2)
    ps = [b]
    # Zikzak koyu yeşil şeritler, yüzeye oturan ayrı bant
    pr = prof[1:]
    for k in range(7):
        a = k * TAU / 7; rows = []; col = []
        for i, (x, y) in enumerate(pr):
            if i == len(pr) - 1: rows.append([Vector((CO(a) * .02 * R, y + .007, SI(a) * .02 * R))]); col.append([0x33853f]); break
            w = (.10, .17, .13, .2)[i]; z = (.05, -.06, .05, -.03)[i]
            f = lambda da, k_=1.014: Vector((CO(a + da) * x * R * k_, y * 1.02 + .003, SI(a + da) * x * R * k_))
            rows.append([f(z - w), f(z, 1.02), f(z + w)]); col.append([0x3f9a4c, 0x33853f, 0x3f9a4c])
        ps.append(patch(rows, col, (CO(a), .5, SI(a))))
    return ps


def gourd(R, seg=24, rows=6):
    n = 8
    prof = [(.3, -.62), (.82, -.5), (1.0, .0), (.84, .5), (.42, .66), (0, .5)] if rows > 5 else [(.8, -.5), (1.0, .0), (.72, .56), (0, .52)]
    b = lathe(0xf98a28, [(x * R, y * R) for x, y in prof], seg=seg)
    def rib(g):
        a = np.arctan2(g[:, 2], g[:, 0]); rr = np.hypot(g[:, 0], g[:, 2]) / R
        k = 1 + (.075 * np.cos(a * n) - .045) * np.clip(rr * 1.4, 0, 1)
        return np.stack([g[:, 0] * k, g[:, 1] * (1 + .05 * np.cos(a * n)), g[:, 2] * k], 1)
    an = np.arctan2(coords(b)[:, 2], coords(b)[:, 0])
    blend(b, 0xffb347, lambda g: (np.cos(an * n) > .5) * np.clip(.35 + g[:, 1] / R, 0, .8))
    blend(b, 0xd95f12, lambda g: (np.cos(an * n) < -.5) * .75)
    blend(b, 0xc9560f, lambda g: np.clip(-g[:, 1] / R - .15, 0, 1) * .9)
    deform(b, rib)
    st = stem(0x5c9a3a, [(0, .48 * R, 0), (.01, .72 * R, .01), (.07 * R, .95 * R, .03), (.3 * R, 1.12 * R, .05)], [.06, .036, .032, .036], 5, True)
    blend(st, 0xb4a05a, lambda g: np.clip((g[:, 1] / R - .8) * 2, 0, .8))
    return [b, st]


def _vine_crop(st, r, kind):
    """Karpuz: mavimsi yeşil, derin parmaklı küçük yapraklar, soluk sarı çiçek, uzun oval meyve.
    Balkabağı: sarı-yeşil, iri yuvarlak yapraklar, turuncu huni çiçek, basık dilimli meyve."""
    m = kind == 'melon'
    c0, c1 = (0x3f8f62, 0x86c48c) if m else (0x5aa63a, 0xa6d850)
    lob, dp, dome = (5, .40, .12) if m else (6, .10, .20)
    if st == 0:
        if m: return sprout(c0, c1, .11, .2, .062, .3) + [lobed(c1, c0, (0, .12, 0), 1.9, .17, .5, lob, dp, True, dome)]
        return sprout(c0, c1, .12, .2, .115, .3) + [lobed(c1, c0, (0, .13, 0), 1.9, .15, .6, 5, dp, True, dome)]
    ps = []
    n, sz, sp, y = ([(4, .25, .17, .10), (7, .24, .22, .12), (7, .24, .235, .11)] if m else [(4, .27, .16, .12), (5, .30, .19, .14), (5, .30, .21, .13)])[st - 1]
    for i in range(n):
        a = TAU * i / n + r.uniform(-.2, .2); k = r.uniform(.9, 1.08)
        ps.append(lobed(c1, c0 if i % 2 else mix(c0, c1, .4), pol(a, sp * .82, y * (1.2 if i % 2 else .75)), a + r.uniform(-.3, .3), sz * k, -.06, lob, dp, False, dome))
    ps.append(vine(0x5fa060 if m else 0x7fb548, r, (.22, .3, .37)[st - 1], n=5, a0=.4))
    if st == 1:
        ps.append(lobed(c1, mix(c0, c1, .6), (-.05, .17, -.03), .8, sz * .72, .05, lob, dp, False, dome))
        if m: ps.append(curl(c1, (.12, .12, .12), .8, .07))
        return ps
    if st == 2:
        if m:
            b = lathe(0x8fcf86, [(0, -.17), (.085, -.13), (.115, 0), (.085, .13), (0, .17)], seg=10); an = np.arctan2(coords(b)[:, 2], coords(b)[:, 0])
            c = colors(b); c[:, :3] *= np.where(np.round(an / TAU * 10) % 2 == 0, 1.1, .72)[:, None]; set_colors(b, c); place(b, (0, .15, 0), (0, .5, 1.35))
            ps.append(b)
        else:
            q = gourd(.165, 16, 4)
            for o in q:
                c = colors(o); lum = c[:, :3] @ np.array([.3, .5, .2]); lum = lum / lum.max(); c[:, :3] = lin(0xa9d65a) * (.35 + .75 * lum[:, None]); set_colors(o, c); place(o, (0, .15, 0), (.1, 0, .08))
            ps += q
        for a in (1.1, 3.4): ps += blossom(pol(a, .28, .2), .1 if m else .125, 0xffe87a if m else 0xffb02e, 0xffc93c if m else 0xf08a1c, (CO(a) * .3, 1, SI(a) * .3))
        return ps
    R = .285 if m else .28
    f = melon(R) if m else gourd(R)
    for o in f: place(o, (0, R * (.46 if m else .6), 0), (.12, 0, .1) if not m else (.55, 0, .3))
    ps += f
    ps.append(curl(c1, pol(1.0, .3, .07), 1.0, .08))
    ps += blossom(pol(4.0, .35, .17), .085, 0xffe87a if m else 0xffb02e, 0xffc93c if m else 0xf08a1c, (CO(4) * .4, 1, SI(4) * .4))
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
        ps = [cab_leaf(c0, c1, v, i * TAU / 4 + .3, .01, .17, .08, .75, .2, .01, .01, 2, True) for i in range(4)]
        for o in ps: o['lf'] = -.6
        ps.append(spindle(c1, (0, 0, 0), (0, .12, 0), .035, 4, .5, v)); return ps
    ps = []
    layers = {1: [(4, .03, .25, .12, .7, .15, .0), (3, .02, .19, .1, 1.15, .6, .03)],
              2: [(5, .05, .33, .16, .6, .15, .0), (4, .04, .27, .14, 1.05, .55, .03), (3, .04, .2, .11, 1.35, .9, .06)],
              3: [(6, .07, .36, .17, .5, .22, .0), (5, .07, .30, .165, .95, .62, .03)]}[st]
    cc = [(0x3f9160, 0x86cf80), (0x58aa66, 0xa9e08e), (0x86cb78, 0xcdf0a8)]
    for l, (n, r0, L, w, e0, e1, y0) in enumerate(layers):
        for i in range(n):
            a = TAU * (i + .5 * l) / n + r.uniform(-.1, .1)
            ps.append(cab_leaf(*cc[l], v, a, r0, L * r.uniform(.93, 1.05), w, e0, e1, y0, .022, 3, st == 1 and l == 0, ph=i))
            if st == 1: ps[-1]['lf'] = -.6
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


KINDS = dict(wheat=wheat, carrot=carrot, corn=corn, strawberry=strawberry, sunflower=sunflower, lavender=lavender,
             tulip=tulip, watermelon=watermelon, pumpkin=pumpkin, cabbage=cabbage)
LIMIT = (160, 220, 380, 600)
KESKIN = {('sunflower', 2), ('sunflower', 3), ('cabbage', 2), ('cabbage', 3)}  # yaprak kıvrımı kenarlı kalan ekinler


def one(kind, st):
    r = random.Random(f'{kind}{st}')
    o = join(soft_leaves(KINDS[kind](st, r)), f'crop_{kind}_{st}')
    if st == 0: place(o, scale=1.3)  # filiz uzaktan seçilsin
    # Dipte serin koyuluk, uçta ışık: küme tek renk top gibi durmasın
    top = max(coords(o)[:, 1].max(), .15)
    shade(o, lambda g: .80 + .26 * np.clip(g[:, 1] / top, 0, 1) ** .8)
    ao([o], .28, .5, rays=18, tint=(.42, .46, .34))
    o['aci'] = 62 if (kind, st) in KESKIN else 180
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
