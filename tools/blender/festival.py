"""Festival çadırı. Yer: src/world/festival.ts (FEST_POS), önü +z; orijin çadırın ortası, y=0. Döndürülmez (arkası silinmiş).

Üç parça aynı orijine konur:
  tent      sabit renkli kısım (direkler, tezgâh, hediyeler, ip, fener, çark)
  tent_c1   birinci kumaş rengi (beyaz modellendi; malzeme rengi = festival.colors[0])
  tent_c2   ikinci kumaş rengi (beyaz; malzeme rengi = festival.colors[1])
Yükseklik 3.98. Çarpışma dün gibi: (0, 0, r 1.9) ve (0, 2.2, r .9). Fener camları: (-2.18, 1.78, 2.05), (2.18, 1.78, 2.05); çadırın içi (0, 1.32, 1.35)."""
from kit import *
from lib import _rgb

W = 0xffffff
N, PH = 12, TAU / 4 - TAU / 24   # 12 dilim; ön dilimin ortası +z
YE, RE, YT = 1.82, 2.16, 3.36


def roof_pt(k, u, t, R=RE, y0=YE, y1=YT, pw=1.75, r0=.10, bil=.10):
    a = PH + (k + u) * TAU / N; r = r0 + (R - r0) * t; b = math.sin(math.pi * u)
    return Vector(pol(a, r * (1 - .055 * b * t ** 2), y0 + (y1 - y0) * (1 - t) ** pw - bil * b * math.sin(math.pi * min(t * 1.05, 1)) ** .8 * (.35 + .65 * t) - .035 * b * t))


def cone(tier, col, k, nu=7, nt=8, **kw):
    U = np.linspace(0, 1, nu); T = np.linspace(0, 1, nt)
    c = _rgb(W); rows = [[roof_pt(k, u, t, **kw) for u in U] for t in T]
    return patch(rows, [[c * (.90 + .10 * math.sin(math.pi * u) ** .5 * (1 - .2 * t) + .02 * t) for u in U] for t in T], Vector(pol(PH + (k + .5) * TAU / N, 1, .8)))


def valance(k, drop=.30, R=RE, y0=YE, nu=7, **kw):
    """Dalgalı etek: dilim başına bir fisto."""
    U = np.linspace(0, 1, nu); c = _rgb(W); e = Vector(pol(PH + (k + .5) * TAU / N, 1, 0))
    f = lambda u, q: roof_pt(k, u, 1, R=R, y0=y0, **kw) + e * (.035 * q + .02 * math.sin(u * TAU + 1) * q) - Vector((0, drop * q * (.55 + .45 * math.sin(math.pi * u) ** .7), 0))
    return patch([[f(u, q) for u in U] for q in (0, .5, 1)], [[c * m] * nu for m in (.86, .97, 1.0)], e, both=True)


def wall(k):
    """Kıvrımlı yan kumaş."""
    U = np.linspace(0, 1, 9); a0 = PH + k * TAU / N; e = Vector(pol(a0 + TAU / N / 2, 1, 0)); c = _rgb(W)
    f = lambda u, t: Vector(pol(a0 + u * TAU / N, 1.74 + .10 * (1 - t) ** 2 + .030 * math.cos(u * TAU * 2) * (1 - .5 * t), 1.74 * t + .015))
    return patch([[f(u, t) for u in U] for t in (0, .12, .5, 1)], [[c * m * (.95 + .05 * math.cos(u * TAU * 2)) for u in U] for m in (.86, .98, 1.0, .92)], e, both=True)


def drape(s):
    """Girişte yana toplanmış perde."""
    rows, cc = [], []; c = _rgb(W)
    for y, x0, x1, z in ((1.80, .02, .90, 1.70), (1.45, .30, .90, 1.70), (1.12, .58, .90, 1.70), (.98, .70, .89, 1.70), (.80, .66, .92, 1.71), (.40, .60, .96, 1.73), (.03, .55, 1.0, 1.75)):
        rows.append([(s * (x0 + (x1 - x0) * u), y, z + .045 * math.cos(u * 14) * (.4 if .9 < y < 1.05 else 1) + .05 * (1 - u)) for u in np.linspace(0, 1, 9)]); cc.append([c * (.90 + .10 * math.cos(u * 14)) for u in np.linspace(0, 1, 9)])
    return patch(rows, cc, (0, .1, 1), both=True)


def gift(p, s, c, rib, rot=0., h=1.):
    b = [box(c, (0, s * h / 2, 0), (s, s * h, s), bevel=.022, seg=1), box(rib, (0, s * h / 2, 0), (s * 1.02, s * h * 1.015, s * .20), bevel=.008, seg=1), box(rib, (0, s * h / 2, 0), (s * .20, s * h * 1.015, s * 1.02), bevel=.008, seg=1)]
    for q in (-1, 1): b.append(pad(rib, rib, [(0, s * h, 0), (q * s * .22, s * h + s * .26, .01), (q * s * .40, s * h + s * .16, 0), (q * s * .16, s * h + .012, 0)], [.02, s * .13, s * .12, 0], .5))
    return at(b, p, (0, rot, 0))


def lolly(p, c, h=.34, lean=0.):
    x, y, z = p; q = (x + lean * h, y + h, z); return [stem(0xfff6e6, [p, q], .014, 4), disc_((q[0], q[1], q[2] + .02), (.1, .35, 1), .10, 0xfff6e6, c, 10, .8), disc_((q[0], q[1] + .008, q[2] + .035), (.1, .35, 1), .055, c, 0xffd3dc, 8, .8)]


def balloon(p, c, s=1.):
    b = lathe(c, [(0, -.26), (.05, -.225), (.15, -.12), (.205, .02), (.19, .14), (.11, .225), (0, .25)], seg=12, scale=s); blend(b, W, lambda g: np.clip(1 - np.linalg.norm(g / s - np.array((-.09, .13, .13)), axis=1) / .075, 0, 1) * .75)
    return [place(b, p), spindle(c, (p[0], p[1] - .24 * s, p[2]), (p[0], p[1] - .31 * s, p[2]), .04 * s, 5, .9)]


def wheel():
    """Şans çarkı: sekiz renkli dilim, altın göbek."""
    cs = (0xff8f7e, 0xffe08a, 0x7cc8f0, 0xfff6e6, 0xc9a7ff, 0xffe08a, 0x8fd88a, 0xfff6e6); ps = []
    for k in range(8):
        A = [k * TAU / 8 + q * TAU / 8 / 3 for q in range(4)]; ps.append(patch([[(0, 0, .035)] , [(.50 * CO(a), .50 * SI(a), .03) for a in A]][::-1], [[_rgb(cs[k]) * .97] * 4, [_rgb(cs[k]) * 1.02]], (0, 0, 1)))
        a = (k + .5) * TAU / 8; ps.append(ball(BRASS, (.545 * CO(a), .545 * SI(a), .04), .028, detail=1))
    ps += [place(ring(OAK, (0, 0, 0), .545, .05, seg=26, tube=6), (0, 0, 0), (math.pi / 2, 0, 0)), lathe(OAK_D, [(0, -.03), (.50, -.03)], rot=(math.pi / 2, 0, 0), seg=16), lathe(BRASS, [(.09, .02), (.09, .07), (.05, .10), (0, .105)], rot=(math.pi / 2, 0, 0), seg=10)]
    ps = at(ps, (0, 1.02, .06), (0, 0, .2))
    ps.append(spindle(0xf0384f, (0, 1.70, .12), (0, 1.50, .13), .055, 4, .2)); ps += [beam(OAK_D, [(s * .34, 0, 0), (s * .06, 1.66, -.02)], .09, .07, (1, 0, 0)) for s in (-1, 1)] + [beam(OAK_D, [(0, 0, -.42), (0, 1.5, -.05)], .08, .07, (1, 0, 0)), plank(OAK, (0, .24, .0), (.66, .10, .07), seed=2)]
    return ps


def build():
    A, B, F = [], [], []   # kumaş 1, kumaş 2, sabit
    for k in range(N):
        (A if k % 2 == 0 else B).append(cone(0, W, k)); (B if k % 2 == 0 else A).append(valance(k))
        # Tepe külahı
        kw = dict(R=.62, y0=3.02, y1=3.60, pw=1.5, r0=.05, bil=.03); (B if k % 2 == 0 else A).append(cone(1, W, k, 3, 4, **kw)); (A if k % 2 == 0 else B).append(valance(k, .13, nu=4, **{q: v for q, v in kw.items()}))
        if k: (B if k % 2 == 0 else A).append(wall(k))
    # Ön dilim (k=0) açık: perdeler
    A += [drape(-1), drape(1)]
    # Saçak ve tepe fitili
    for R, y0, r, kw in ((RE, YE, .032, {}), (.62, 3.02, .02, dict(y1=3.60, pw=1.5, r0=.05, bil=.03))):
        F.append(stem(0xffe08a, [roof_pt(k // 4, (k % 4) / 4, 1, R=R, y0=y0, **kw) + Vector((0, .015, 0)) for k in range(N * 4 + 1)], r, 5))
    # İçerisi: sıcak ışık, halı
    F.append(patch([[(-.95, .03, 1.30), (.95, .03, 1.30)], [(-.95, 1.0, 1.25), (.95, 1.0, 1.25)], [(-.95, 1.85, 1.2), (.95, 1.85, 1.2)]], [[_rgb(0x8a4a34)] * 2, [_rgb(0xffa851)] * 2, [_rgb(0xffd98a)] * 2], (0, 0, 1)))
    F.append(lathe(0xf0b46a, [(1.78, .0), (1.74, .03), (0, .035)], seg=30)); F += at(lantern(), (0, 1.72, 1.42), scale=.9)
    for s in (-1, 1):
        F += [post(OAK, s * .93, 1.70, 0, 1.74, .065, 0, 8), ring(0xffe08a, (s * .795, .985, 1.70), .105, .026, (0, 0, .1 * s), (1, 1, .7), seg=11, tube=4), spindle(0xffe08a, (s * .74, .96, 1.80), (s * .72, .72, 1.81), .035, 5, .7)]
    # Tepe topuzu ve bayrak direği
    F += [lathe(BRASS, [(.10, 3.56), (.12, 3.60), (.06, 3.65), (.10, 3.71), (.10, 3.76), (0, 3.80)], seg=10), stem(TIMBER, [(0, 3.75, 0), (0, 4.02, 0)], .018, 5)]
    fl = flag((0, 3.62, 0), W, .40, .42, r=.016, a=.0); A.append(fl[2]); F.append(fl[1])
    # Gergi ipleri ve kazıkları
    for a in (-.32, math.pi + .32, .30, math.pi - .30):
        p, q = Vector(pol(a, RE * .985, YE - .02)), Vector(pol(a, 2.86, .02)); F.append(stem(ROPE, [p, p.lerp(q, .5) - Vector((0, .05, 0)), q], .016, 4)); F.append(stem(OAK_D, [q + Vector(pol(a, .05, -.10)), q + Vector(pol(a, -.04, .14))], [.035, .045], 6))
    # Tezgâh: kumaş etekli
    F += [plank(OAK_L, (0, .76, 2.22), (2.14, .09, .74), seed=2, bevel=.03, seg=2)] + [post(OAK_D, x, z, 0, .73, .05, 0, 6) for x in (-.94, .94) for z in (1.95, 2.48)]
    for i in range(7):
        x0 = -1.04 + i * 2.08 / 7; U = np.linspace(0, 1, 5); g = lambda u, q: (x0 + u * 2.08 / 7, .735 - q * (.24 + .16 * math.sin(math.pi * u) ** .7), 2.585 + .02 * q + .012 * math.sin(u * 6 + i))
        (A if i % 2 == 0 else B).append(patch([[g(u, q) for u in U] for q in (0, .5, 1)], [[_rgb(W) * m] * 5 for m in (.90, .98, 1)], (0, 0, 1), both=True))
    y = .805
    F += gift((-.74, y, 2.24), .30, 0xff8fae, 0xfff6e6, .25) + gift((-.40, y, 2.10), .21, 0x6fc3f2, 0xffe08a, -.4) + gift((-.44, y, 2.38), .15, 0xffd45c, 0xf0625a, .5, .8)
    # Jeton yığını, şekerleme kavanozu, lolipoplar
    for i, (x, z, n) in enumerate([(-.10, 2.40, 4), (.06, 2.44, 2), (-.02, 2.28, 6)]):
        for j in range(n): F.append(lathe((0xffc93c, 0xffe08a)[j % 2], [(.068, 0), (.072, .012), (.066, .026), (0, .027)], (x + .006 * math.sin(j * 2), y + j * .027, z), seg=10))
    F.append(lathe(0xd9f1fb, [(.12, 0), (.15, .03), (.15, .22), (.11, .27)], (.36, y, 2.18), seg=12)); r = random.Random(2)
    for i in range(9): a = i * 2.4; F.append(ball((0xff6b8a, 0x7cc8f0, 0xffd45c, 0x8fd88a, 0xc9a7ff)[i % 5], (.36 + .085 * CO(a), y + .25 + .025 * (i % 3), 2.18 + .085 * SI(a)), .048, detail=1))
    F += [lathe(OAK, [(.10, 0), (.13, .16), (.10, .16), (0, .14)], (.76, y, 2.24), seg=10)]
    for i, (dx, c) in enumerate([(-.22, 0xff6b8a), (.02, 0x7cc8f0), (.24, 0x8fd88a)]): F += lolly((.76 + dx * .15, y + .10, 2.24 + .03 * (i % 2)), c, .34 + .05 * (i % 2), dx)
    # Fener direkleri: kıvrık, kâğıt fenerli
    for s in (-1, 1):
        F += [stem(OAK, [(s * 2.10, -.05, 2.0), (s * 2.13, .7, 2.0), (s * 2.07, 1.5, 2.0), (s * 2.10, 2.15, 2.0), (s * 2.02, 2.34, 2.02), (s * 2.10, 2.42, 2.05), (s * 2.18, 2.30, 2.05)], [.075, .065, .055, .05, .042, .036, .026], 8, True), stem(0x6b4a3a, [(s * 2.18, 2.30, 2.05), (s * 2.18, 2.08, 2.05)], .012, 3)]
        L = lathe(W if s < 0 else 0xffd97a, [(.07, -.20), (.17, -.14), (.215, 0), (.17, .14), (.07, .20)], (s * 2.18, 1.87, 2.05), seg=14); shade(L, lambda g: 1 + .05 * np.cos(np.arctan2(g[:, 2] - 2.05, g[:, 0] - s * 2.18) * 7)); (A if s < 0 else F).append(L)
        F += [lathe(OAK_D, [(.085, .19), (.085, .23), (0, .24)], (s * 2.18, 1.87, 2.05), seg=9), lathe(OAK_D, [(0, -.24), (.085, -.23), (.085, -.19)], (s * 2.18, 1.87, 2.05), seg=9), spindle(0xffe08a, (s * 2.18, 1.65, 2.05), (s * 2.18, 1.42, 2.05), .035, 5, .7)]
        F += [stone_((s * 2.10 + .14 * CO(a), .05, 2.0 + .14 * SI(a)), (.11, .10, .10), a * 2, seg=8, rows=3) for a in (.4, 1.9, 3.4, 5.0)]
        # Flamalar: direkten saçağa
        a, b = (s * 2.06, 2.30, 2.02), tuple(Vector(pol(TAU / 4 - s * .30, RE * 1.0, YE + .05))); bb = bunting(a, b, 5, (W,), .10, .20); F.append(bb[0]); [(A if i % 2 else B).append(m) for i, m in enumerate(bb[1:])]
    # Balonlar (sol) ve şans çarkı (sağ); hediye kasası
    k0 = Vector((-1.98, .42, 1.42))
    for i, (d, L) in enumerate([((-.30, 1.62, .10), 0), ((.10, 1.86, .0), 1), ((-.08, 1.42, .30), 2), ((.26, 1.50, .22), 0)]):
        p = k0 + Vector(d); b = balloon(p, (W, W, 0xffd45c)[L], 1.0 - .06 * i); (A if L == 0 else B if L == 1 else F).extend(b); F.append(stem(0xfff6e6, [k0, k0.lerp(p, .5) + Vector((.03, 0, .02)), p - Vector((0, .30, 0))], .008, 3))
    F += at(crate(.52, .44, .40, OAK_L, 3), (-1.98, 0, 1.42), (0, .35, 0)); F += gift((-2.06, .30, 1.36), .20, 0xc9a7ff, 0xffe08a, .6) + gift((-1.86, .30, 1.50), .17, 0x8fd88a, 0xfff6e6, .1)
    F += at(wheel(), (2.02, 0, 1.22), (0, -.12, 0), .92)
    F += posy((1.25, 0, 2.62), (0xffffff, 0xffd45c, 0xffb3c4), 5, .17, .07, 5) + posy((-1.28, 0, 2.60), (0xffb3c4, 0xffffff), 4, .15, .07, 8)
    a, b, f = join(A, 'tent_c1'), join(B, 'tent_c2'), join(F, 'tent')
    for o in (a, b): o['aci'] = 70
    f['aci'] = 55; footing(f, .15, 0xe2c79a, .3, .1); ao([f, a, b], 1.0, .50, rays=20); glow_up(f, [(0, 1.72, 1.42)], scale=.9)
    # Kumaşın gölgesi mor-kahve değil, nötr kalsın (üstüne festival rengi çarpılır)
    for o in (a, b): c = colors(o); l = c[:, :3].mean(1, keepdims=True); c[:, :3] = np.clip(l * .75 + c[:, :3] * .25, 0, 1); set_colors(o, c)
    out = [cull(f, (a, b), small=.02), cull(a, (f, b), small=.02), cull(b, (f, a), small=.02)]; n = sum(tris(o) for o in out)
    if n > 8000: print('SINIR çadır toplam', n)
    return out


def pose(objs): return objs
