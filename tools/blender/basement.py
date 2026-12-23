"""Mantar evin altındaki mahzen ve Adanın Kalbi. Yerler: src/world/basement.ts. Oda koordinatı: orijin odanın ortası, y=0 zemin.

  ba_room: duvar, zemin, merdiven, taş sahne, kök yuvası, dört kökün kendisi, sönük tomurcuklar, eşya (tek çizim).
  ba_glow: ışıksız (MeshBasicMaterial, vertexColors): mavi mantar başlıkları, mumlar, fener, sahnenin ışık havuzu, odanın dışındaki karanlığa inen toprak.
  ba_<kök>_<k> (soil herd craft shore, k=0..4): beslenen basamağın ışıklı damarı ve açılan tomurcuğu; oda koordinatında, k < seviye iken görünür. Işıksız.
  ba_<kök>_tam: kök bitince duvardaki madalyonun parlayan arması ve ışınları. Işıksız.
  ba_heart: Adanın Kalbi (atan parça), orijin kalbin ortası (HEART_POS, y 1.9). Işıksız çizilir (içten yanar gibi boyandı); uyurken malzeme rengi koyultulur.
  ba_heart_leaf: kalbin tepesindeki filiz (ışıklı malzeme), kalple aynı orijin ve ölçek.
  ba_halo: toplamalı (AdditiveBlending) ışık halesi, orijin merkez; kenarı siyah = görünmez.
  ba_trap: evdeki kapağın çerçevesi (TRAPDOOR_POS), ba_trap_in: açıkken görünen kuyu (ışıksız), ba_trap_lid: kapak, orijin menteşe (-.85, .06, 0)."""
from oda import *
from lib import _rgb, _obj, _apply
from props import _shroom

R = 5.6; Q = Ring(R); BG = 0x24160f; HX, HZ = 0., -1.7
EARTH, EARTH_D, EARTH_L, ROOT, ROOT_D, ROOT_L = 0x8a6248, 0x674636, 0xa87a58, 0xa4704a, 0x7a4c34, 0xc89468
ST = (0xd3c0b0, 0xc2ab9e, 0xb39b91)
COL = dict(soil=(0x8fe07a, 0xe6ffc4), herd=(0xffe48a, 0xfffbe0), craft=(0xffa94d, 0xffe6ae), shore=(0x7cc9ff, 0xe0f6ff))
ANG = dict(soil=.80 * PI, herd=.625 * PI, craft=.375 * PI, shore=.20 * PI)   # duvardaki madalyonun yeri (a=0 doğu, pi/2 kuzey)
PATHS = {}
for k_, sx in (('soil', -1), ('shore', 1)):
    e = Q.W(ANG[k_], 0, .30); PATHS[k_] = [(sx * 1.05, .30, -1.62), (sx * 1.55, .36, -1.50), (sx * 2.25, .15, -1.62), (sx * 3.05, .17, -2.05), (sx * 3.72, .16, -2.78), (e.x * .985, .55, e.z * .965), (e.x, .98, e.z), (e.x * .955, 1.24, e.z * .955 + .02)]
for k_, sx in (('herd', -1), ('craft', 1)):
    e = Q.W(ANG[k_], 0, .30); PATHS[k_] = [(sx * .72, .30, -2.50), (sx * 1.10, .38, -2.82), (sx * 1.62, .16, -3.15), (sx * 1.95, .17, -3.75), (sx * 1.86, .20, -4.45), (e.x * 1.0, .60, e.z), (e.x * 1.02, 1.0, e.z), (e.x * .98, 1.26, e.z + .06)]
RAD = [.25, .24, .205, .19, .175, .155, .13, .08]


def top(a):
    d = max(-.03 * PI - a, a - 1.03 * PI, 0.); return 3.42 - smooth(d / (.19 * PI)) * 2.96 + .05 * math.sin(a * 5) + .03 * math.sin(a * 11 + 1)


def curve(pts, n=6):
    pts = [Vector(p) for p in pts]; out = []; m = len(pts)
    for i in range(m - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, m - 1)]
        for k in range(n): t = k / n; out.append((.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3), i + t))
    return out + [(pts[-1], m - 1.)]


def root(pts, rad, c=ROOT, seg=8, seed=0., tw=5.):
    """Boğumlu, damarlı, kalından inceye kök. rad: nokta başına yarıçap."""
    C = curve(pts); P_ = [p for p, _ in C]; rr = [np.interp(t, range(len(rad)), rad) * (1 + .09 * math.sin(i * 1.3 + seed)) for i, (_, t) in enumerate(C)]
    o = stem(c, P_, rr, seg, True); n = len(P_); idx = np.arange(len(o.data.vertices)); ring_ = np.minimum(idx // seg, n - 1); ang = (idx % seg) / seg * TAU
    cc = colors(o); g = coords(o); ctr = np.array([tuple(p) for p in P_])[ring_]; up = (g[:, 1] - ctr[:, 1]) / np.maximum(np.array(rr)[ring_], 1e-3)
    k = 1 + .24 * np.sin(ang * 4 + ring_ * .5 + seed); cc[:, :3] = cc[:, :3] * k[:, None] * (.92 + .10 * np.sin(ring_ * .9 + seed))[:, None]; w = np.clip(up, 0, 1)[:, None] * .55; cc[:, :3] = cc[:, :3] * (1 - w) + lin(ROOT_L) * w; set_colors(o, cc)
    set_coords(o, ctr + (g - ctr) * (1 + .10 * np.sin(ang * 3 + ring_ * .35 + seed))[:, None]); return o


def warm(ps, n, k=.7):
    """Duvar taşları griye düşmesin: normaller n yönüne (yukarı-öne) yatırılır. n: sabit yön ya da fn(g)."""
    for o in ps: soften(o, n if callable(n) else (lambda g: np.tile(n, (len(g), 1))), k)
    return ps


inward = lambda g: np.stack([-g[:, 0] * .55, np.full(len(g), R * .62), -g[:, 2] * .8 + R * .35], 1)


def tendril(p, d, L, r0, seed=0, c=ROOT, curl=1.2):
    """İnce, ucu kıvrık kök."""
    r = random.Random(seed); p = Vector(p); d = Vector(d).normalized(); s = d.cross(Vector((.3, 1, .2))).normalized(); u = s.cross(d); pts = [p]; a = 0
    for i in range(6): a += curl * (.12 + .15 * i) * (1 if seed % 2 else -1) * .5; pts.append(pts[-1] + (d * CO(a) + s * SI(a) * .9 + u * .12 * math.sin(i + seed)).normalized() * L / 6 * (1 - .08 * i))
    return stem(c, pts, [r0 * (1 - .8 * (i / 6) ** .8) for i in range(7)], 5, True)


# ---------------------------------------------------------------- oda

def floor(G):
    ps = [disc_up((0, -.05, 0), R + .15, EARTH, EARTH_D, 40)]; r = random.Random(3); rows, cc = [], []; m = 44
    for q in (.0, 1.2, 2.2, 3.1, 3.9, 4.6, 5.2, 5.75):   # toprak zemin, hafif dalgalı
        rows.append([Vector((q * CO(-k * TAU / m), -.012 + .016 * math.sin(TAU * k / m * 9 + q * 3), q * SI(-k * TAU / m))) for k in range(m + 1)] if q else [Vector((0, 0, 0))]); cc.append([mix(EARTH_L, EARTH, .5 + .3 * math.sin(p.x * 1.7 + 1) + .3 * math.sin(p.z * 2.1 + p.x)) * (1.04 if q < 4 else .92) for p in rows[-1]])
    ps = [patch(rows[::-1], cc[::-1], (0, 1, 0))]
    # Kalpten halka halka yayılan taşlar
    j = 0; q0 = 1.70
    while q0 < 7.4:
        w = .56 + .05 * math.sin(j * 2); n = round(TAU * (q0 + w / 2) / .86); off = r.random()
        for i in range(n):
            a0, a1 = off + TAU * i / n, off + TAU * (i + r.uniform(.94, 1.0)) / n; am = (a0 + a1) / 2; cx, cz = HX + (q0 + w / 2) * CO(am), HZ + (q0 + w / 2) * SI(am); d = math.hypot(cx, cz)
            if d > R - .42 or r.random() < .07 + .55 * smooth((d - 3.6) / 1.5) or (cx < -3.95 and cz > -1.5): continue
            q1 = q0 + w - .022; e = .018 / q0; c = mix(ST[r.randrange(3)], 0xe6d3bd, .35) * r.uniform(.92, 1.06); h = .045 + .02 * r.random(); f = lambda a, q, y: (HX + (q + .05 * math.sin(a * 17 + q * 5)) * CO(a + .05 * math.sin(q * 9 + a * 5) / q), y, HZ + (q + .05 * math.sin(a * 17 + q * 5)) * SI(a + .05 * math.sin(q * 9 + a * 5) / q)); t = r.uniform(.10, .17) * (a1 - a0); z = w * r.uniform(.12, .2)
            o = [f(a0 + t, q0, .0), f(a1 - t, q0, 0), f(a1 - e, q0 + z, 0), f(a1 - e, q1 - z, 0), f(a1 - t, q1, 0), f(a0 + t, q1, 0), f(a0 + e, q1 - z, 0), f(a0 + e, q0 + z, 0)]; ctr = Vector((cx, h, cz)); inn = [Vector(p).lerp(ctr, .22) + Vector((0, h * .75, 0)) for p in o]
            s = patch([[*o, o[0]], [*inn, inn[0]], [ctr]], [[c * .70] * 9, [c * .98] * 9, [c * 1.05]], (0, 1, 0)); s['aci'] = 80
            if r.random() < .22: blend(s, 0x86a85a, lambda g: .7 * np.clip(np.sin(g[:, 0] * 5 + i) + .2, 0, 1))
            ps.append(s)
        q0 += w; j += 1
    for k in range(16):   # yosun yastıkları ve minik otlar
        a = r.random() * TAU; q = r.uniform(3.6, 5.1); p = Vector((q * CO(a), 0, q * SI(a)))
        if p.x < -3.8 and p.z > -1.6: continue
        for i in range(4): b = i * 1.7 + k; ps.append(leaf((0x7a9c4e, 0x94b862, 0x6b8f4a)[i % 3], p + pol(b, .09, .02), (CO(b) * .5, 1, SI(b) * .5), .15, .8, .3, k + i))
    return ps


def walls(G):
    ps = []; r = random.Random(12); a0, a1 = -.17 * PI, 1.17 * PI; m = 64; A = [a0 + (a1 - a0) * k / m for k in range(m + 1)]
    # Toprak duvar: altı koyu, üstü katman katman
    rows, cc = [], []
    for t in (0, .2, .4, .6, .78, .9, 1.0): rows.append([Q.W(a, top(a) * t, -.05 + .05 * math.sin(a * 9 + t * 7)) for a in A]); cc.append([mix(EARTH_D, EARTH_L if t > .85 else EARTH, smooth(t * 1.2)) * (1 + .05 * math.sin(k * 1.3 + t * 9)) for k in range(m + 1)])
    ps.append(patch(rows, cc, (0, 0, 1)))
    # Yastık taş örgü; yukarı doğru seyrelir, toprağa karışır
    F = lambda s, b, h: Q.W(s / R, b, .02 + h)
    def skip(s, b):
        a = s / R; T = top(a); 
        if b > T - .16: return True
        q = b / max(T, .5); return r.random() < (.03 if b < 2.1 else .30 if b < 2.75 else .72)
    cells = courses(a0 * R, a1 * R, .0, 3.36, .70, .42, 5, .34, skip); ps += warm(pillows(F, cells, (0xe0cbb6, 0xcfb8a6, 0xc0a798), 7, .085, .17, .008, .62), inward, .62)
    for i in range(26):   # üst kısımda gömülü çakıllar
        a = r.uniform(0, PI); ps.append(stone_(Q.W(a, r.uniform(2.75, 3.2), .02), (.12, .10, .10), r.random() * 9, ST[i % 3], 7, 3, ry=-a))
    # Kesik kenar: arkada evin döşeme tahtaları, yanlarda ve önde kuyu ağzı gibi kapak taşları
    M = 110; B = [-.5 * PI + TAU * k / M for k in range(M + 1)]; pr = ((.08, -.18, EARTH_D), (.05, -.05, EARTH), (-.10, .0, EARTH_L), (-.50, .02, 0x966b4d), (-.86, .0, 0x74503b))
    ps.append(patch([[Q.W(a, top(a) + dy + .02 * math.sin(a * 23 + d * 9), d + .02 * math.sin(a * 17)) for a in B] for d, dy, _ in pr], [[_rgb(c) * (1 + .06 * math.sin(k * 1.9 + d * 7)) for k in range(M + 1)] for d, _, c in pr], (0, 1, 0)))
    n = 37; b0, b1 = -.005 * PI, 1.005 * PI
    for i in range(n):   # döşeme tahtaları (odaya hafif taşar), altında kiriş uçları
        a = b0 + (b1 - b0) * (i + .5) / n; w = (b1 - b0) / n * R - .02; L = r.uniform(.50, .74); c = mix(0xecc290, 0xc98f5c, r.random()); ps += Q.on([plank(c, (0, 0, .13 - L / 2), (w, .10, L), seed=i, bevel=.022, seg=1, tip=.5)], a, top(a) + .05 + .012 * math.sin(i * 2.3), 0)
        if i % 4 == 2: ps += Q.on([plank(OAK_D, (0, -.13, -.05), (.17, .17, .44), seed=i, bevel=.03)], a, top(a), 0)
    for s0, s1 in ((-.5 * PI, -.012 * PI), (1.012 * PI, 1.5 * PI)):
        a = s0; i = 0
        while a < s1 - .02:   # kapak taşları
            L = r.uniform(.52, .78) / R; e = min(a + L, s1); e = s1 if s1 - e < .05 else e; F = lambda u, v, h: Q.W(u, top(u) + .035 + h, .10 - v); c0 = _rgb((0xe3d2bf, 0xd2beac, 0xc4ae9e)[r.randrange(3)]) * r.uniform(.94, 1.05); D = .56 + r.uniform(-.05, .08); q = .010 / R; t = .055 / R
            o = [(a + q + t, 0), (e - q - t, 0), (e - q, .06), (e - q, D - .08), (e - q - t, D), (a + q + t, D), (a + q, D - .08), (a + q, .06)]; m = F((a + e) / 2, D / 2, .10); base = [F(u, v, -.06) for u, v in o]; mid = [F(u, v, .045) for u, v in o]; inn = [p.lerp(m, .16) + Vector((0, .035, 0)) for p in mid]
            k = patch([[*base, base[0]], [*mid, mid[0]], [*inn, inn[0]], [m]], [[c0 * .62] * 9, [c0 * .90] * 9, [c0] * 9, [c0 * 1.05]], (0, 1, 0)); k['aci'] = 70
            if r.random() < .4: blend(k, 0x86a85a, lambda g: .8 * np.clip(np.sin(g[:, 0] * 4 + i) * np.cos(g[:, 2] * 5) + .15, 0, 1))
            ps.append(k); a = e; i += 1
    # Karanlığa inen dış toprak (ışıksız)
    N = ((-.80, -.01, 0x604333), (-1.2, -.03, 0x4a3327), (-1.7, -.12, 0x38251b), (-2.4, -.3, 0x2b1b13), (-3.4, -.6, BG)); G += bands([[Q.W(a, top(a) + dy, d) for a in B] for d, dy, _ in N], [[_rgb(c) * (1 + (.07 * math.sin(k * 2.7) if i < 2 else 0)) for k in range(M + 1)] for i, (_, _, c) in enumerate(N)])
    for i in range(64):
        a = -.5 * PI + TAU * (i + r.uniform(.2, .8)) / 64; q = r.uniform(.66, 1.0); s = r.uniform(.07, .17); ps.append(stone_(Q.W(a, top(a) + .03, -q), (s * 1.25, s * .7, s), r.random() * 9, ST[i % 3], 8, 3, moss=i % 4 == 0, ry=r.random() * 6))
    ps += relics(); return ps


def relics():
    """Toprak kesitinde gömülü kalmış küçük şeyler: ammonit, kayıp anahtar, kemik, patates."""
    ps = []; f = lambda a, d, k: at(at(k, rot=(-PI / 2 + .25, 0, 0)), tuple(Q.W(a, top(a) + .06, -d - .36)), (0, Q.face(a), 0))
    sp = [Vector((CO(t) * (.03 + .024 * t), SI(t) * (.03 + .024 * t), 0)) for t in np.linspace(0, 2.1 * TAU, 30)]; am = stem(0xe8c9a0, sp, [.012 + .0035 * i for i in range(30)], 6); shade(am, lambda g: 1 + .16 * np.sin(np.arctan2(g[:, 1], g[:, 0]) * 16)); ps += f(.60 * PI, .36, [am])
    ps += f(.30 * PI, .34, [ring(BRASS, (-.17, 0, .02), .075, .022, (PI / 2, 0, 0), seg=12, tube=5), stem(BRASS, [(-.10, 0, .02), (.20, 0, .02)], .022, 6), brick(BRASS_D, (.17, -.05, .02), (.035, .09, .03)), brick(BRASS_D, (.11, -.04, .02), (.03, .07, .03))])
    ps += f(.815 * PI, .38, [stem(0xfff0dc, [(-.16, 0, .02), (.16, .02, .02)], .036, 6)] + [ball(0xfff6e6, (s * .18, .01 * s + q * .042, .02), .052, detail=1) for s in (-1, 1) for q in (-1, 1)])
    ps += f(.12 * PI, .32, [ball(0xc99a62, (0, 0, .01), (.14, .10, .08), (0, 0, .3), 2), ball(0xb98a55, (.17, -.06, 0), (.09, .07, .06), detail=2)])
    return ps


def big_roots():
    """Duvardan ve kenardan sarkan kalın kökler."""
    ps = []; S = ((.93, 1.15, 0, .15), (.715, 1.2, 1, .17), (.50, 2.35, 0, .16), (.285, 1.25, 1, .17), (.085, 1.1, 0, .15), (.56, 2.6, 1, .10), (.44, 2.7, 0, .09), (.89, 2.0, 1, .09), (.12, 1.9, 0, .09))
    for i, (a, y1, sg, q) in enumerate(S):
        a *= PI; w = .085 * (1 if sg else -1); T = top(a)
        ps.append(root([Q.W(a - w * 1.4, T - .05, -.62), Q.W(a - w, T + .16, -.18), Q.W(a - w * .3, T - .05, .20), Q.W(a + w * .6, (T + y1) / 2 + .35, .16), Q.W(a - w * .4, (T + y1) / 2 - .25, .14), Q.W(a + w * .5, y1, .20), Q.W(a + w * 1.2, y1 - .22, .34)], [q * .85, q * 1.05, q, q * .82, q * .62, q * .42, q * .15], (ROOT, ROOT_D)[i % 2], 8, i * 1.7))
        for k in range(3): b = a + w * (.5 if k % 2 else -.6); y = T - .5 - k * .55; ps.append(tendril(Q.W(b, y, .16), Vector((CO(a) * -.35 + (k - 1) * .5, -.8, SI(a) * .35)), .55 + .15 * k, .042, i * 3 + k, ROOT, 1.5))
    for i, a in enumerate((1.27, 1.73)):   # öndeki alçak kenarı saran kökler
        a *= PI; T = top(a); ps.append(root([Q.W(a - .30, T - .02, -.70), Q.W(a - .16, T + .11, -.42), Q.W(a, T + .13, -.10), Q.W(a + .15, T + .10, -.30), Q.W(a + .27, T + .02, -.66)], [.04, .085, .095, .06, .015], (ROOT_D, ROOT)[i % 2], 7, i + .5)); ps.append(tendril(Q.W(a, T + .12, -.2), (.3, .1, .9), .55, .045, i + 3, ROOT, 1.8))
    return ps


def stairs(G):
    """Batı duvarı boyunca kuzeye çıkan taş merdiven; direkleri arasında halat."""
    ps = []; r = random.Random(6); X0, X1 = -5.12, -4.02
    for i in range(7):
        z = 2.4 - i * .55; y = .12 + i * .42 + .11; h = y - .07
        ps.append(box(mix(EARTH_D, ST[2], .35), ((X0 + X1) / 2 - .04, h / 2 - .05, z - .02), (1.02, h + .06, .58), bevel=.03, seg=1))
        for k in range(2): ps.append(plank(mix(OAK, OAK_L, r.random() * .8), ((X0 + X1) / 2, y - .035, z + .145 - k * .285), (1.18, .085, .28), seed=i * 2 + k, bevel=.026, seg=2))
        ps.append(plank(OAK_D, ((X0 + X1) / 2, y - .13, z + .275), (1.10, .10, .04), seed=i, bevel=.012))
        # Yan yüz taşları
        F = lambda a, b, d: Vector((X1 + .02 + d, b, z + .28 - a)); ps += warm(pillows(F, courses(0, .56, 0, h - .06, .42, .34, i + 3, .3), (0xe0cbb6, 0xcfb8a6, 0xc0a798), i, .06, .17, .008, .5), (.8, .75, .5), .6)
    z = 2.4 - 7 * .55; y = 2.64 + .11; ps += [plank(mix(OAK, OAK_L, .4 * k), ((X0 + X1) / 2, y + .02, z + .14 - k * .24), (1.24, .09, .23), seed=k, bevel=.026, seg=2) for k in range(3)] + [box(mix(EARTH_D, ST[2], .3), ((X0 + X1) / 2, y - .5, z - .10), (.98, .92, .66), bevel=.05, seg=1)]
    for s in (-1, 1): ps.append(post(OAK, (X0 + X1) / 2 + s * .36, z - .36, y - .2, 4.02, .052, seg=8))
    for k in range(3):
        ps.append(stem(OAK_L, [((X0 + X1) / 2 - .42, y + .32 + k * .32, z - .35), ((X0 + X1) / 2 + .42, y + .32 + k * .32, z - .35)], .036, 6, True))
        ps += [ring(ROPE, ((X0 + X1) / 2 + s * .36, y + .32 + k * .32, z - .35), .062, .018, (PI / 2, 0, .5 * s), seg=8, tube=4) for s in (-1, 1)]
    P_ = []
    for i in (0, 2, 4, 6):
        z = 2.46 - i * .55; y = .23 + i * .42; h = .86; ps.append(post(OAK_D, X1 + .02, z, max(y - .5, 0), y + h, .062, seg=8)); ps.append(ball(OAK_L, (X1 + .02, y + h + .03, z), .075, detail=2)); P_.append(Vector((X1 + .02, y + h - .12, z))); ps.append(ring(ROPE, P_[-1], .070, .022, seg=9, tube=4))
    P_.append(Vector((-4.2, 3.55, -1.82)))
    for a, b in zip(P_, P_[1:]): ps.append(stem(ROPE, [a.lerp(b, t) - Vector((0, .16 * 4 * t * (1 - t), 0)) for t in np.linspace(0, 1, 8)], .026, 5))
    # Direkte fener
    a = P_[0]; ps += [stem(0x6b4a3a, [(a.x, a.y + .02, a.z), (a.x + .20, a.y + .10, a.z + .04), (a.x + .30, a.y + .05, a.z + .06)], .020, 5, True)]; L = at(lantern(), (a.x + .30, a.y + .05, a.z + .06), scale=.95); G.append(L.pop(3)); ps += L
    return ps


def stage(G):
    """Kalbin taş sahnesi: iki kademe, ışın ışın taşlar, dört kök renginde kakma, ortasında ışık havuzu."""
    ps = []; r = random.Random(2); C = Vector((HX, 0, HZ)); L_ = (0xeadccb, 0xdccaba, 0xd0bcae)
    ps.append(lathe(ST[2], [(1.66, -.02), (1.66, .07), (1.60, .115), (1.40, .12)], (HX, 0, HZ), seg=40)); ps.append(lathe(ST[1], [(1.44, .10), (1.46, .20), (1.40, .245), (.4, .25)], (HX, 0, HZ), seg=40))
    f = lambda a, q, y: C + Vector((q * CO(a), y, q * SI(a)))
    for q0, q1, n, y, h, cs in ((1.47, 1.69, 26, .10, .045, ST), (1.00, 1.42, 18, .235, .055, L_), (.60, .98, 12, .24, .050, L_)):
        for i in range(n):
            a0, a1 = TAU * i / n + .02 / q0, TAU * (i + 1) / n - .02 / q0; t = (a1 - a0) * .2; z = (q1 - q0) * .22; c = _rgb(cs[r.randrange(3)]) * r.uniform(.95, 1.05); o = [f(a0 + t, q0, y), f(a1 - t, q0, y), f(a1, q0 + z, y), f(a1, q1 - z, y), f(a1 - t, q1, y), f(a0 + t, q1, y), f(a0, q1 - z, y), f(a0, q0 + z, y)]
            m = f((a0 + a1) / 2, (q0 + q1) / 2, y + h); inn = [p.lerp(m, .20) + Vector((0, h * .8, 0)) for p in o]; s = patch([[*o, o[0]], [*inn, inn[0]], [m]], [[c * .72] * 9, [c * .99] * 9, [c * 1.05]], (0, 1, 0)); s['aci'] = 80; ps.append(s)
    for k, p in PATHS.items():   # kakma taşlar köklerin çıktığı yerde
        d = Vector((p[0][0] - HX, 0, p[0][2] - HZ)); a = math.atan2(d.z, d.x)
        for b in (-.30, .30): ps.append(disc_(f(a + b, 1.21, .305), (0, 1, 0), .085, COL[k][1], COL[k][0], 8, .8, .035))
    n = 30; G.append(patch([[f(-k * TAU / n, q, .262 + .012 * (q < .3)) for k in range(n + 1)] for q in (.60, .42, .20)] + [[f(0, 0, .28)]], [[0xd98a8a] * (n + 1), [0xffa9b4] * (n + 1), [0xffe0d0] * (n + 1), [0xfffbe8]], (0, 1, 0)))
    # Kök yuvası: iki el gibi kalbi avuçlar
    ps.append(ring(L_[0], (HX, .275, HZ), .60, .055, seg=30, tube=6)); shade(ps[-1], lambda g: 1 + .07 * np.sin(np.arctan2(g[:, 2] - HZ, g[:, 0]) * 11))
    for i in range(8):
        a = TAU * (i + .5) / 8 + .06; s = SI(a)
        if s > .6:   # öndekiler kâsenin ağzına sarılır, kalbi örtmez
            d = -1 if CO(a) > 0 else 1; ps.append(root([f(a - d * .42, 1.44, .20), f(a - d * .22, 1.24, .335), f(a + d * .04, 1.00, .36), f(a + d * .28, .80, .37), f(a + d * .60, .72, .365), f(a + d * .90, .74, .345), f(a + d * 1.12, .86, .31)], [.075, .115, .105, .09, .072, .05, .014], ROOT, 8, i * 2.1)); t = f(a + d * .28, .84, .45); ps += [leaf(LEAFS[j % 3], t + pol(a + j * 1.5, .05, 0), (CO(a) * .8 + j * .3, .8, .8), .17, .7, .3, a + j * 2.2) for j in range(2)]; continue
        h = .66 - .40 * max(s, 0) ** .7 + .26 * max(-s, 0); q = .118 - .016 * (i % 3) - .02 * max(s, 0)
        ps.append(root([f(a - .62, 1.38, .20), f(a - .38, 1.27, .36), f(a - .16, 1.10, .46 + h * .20), f(a + .02, .99, .46 + h * .62), f(a + .12, 1.00, .48 + h * 1.02), f(a + .18, 1.10, .50 + h * 1.30), f(a + .23, 1.24, .50 + h * 1.42)], [q * .75, q * 1.15, q * 1.12, q * .95, q * .74, q * .48, q * .12], ROOT if i % 2 else mix(ROOT, ROOT_L, .35), 8, i * 2.1))
        t = f(a + .16, 1.06, .50 + h * 1.20); ps += [leaf(LEAFS[(i + j) % 3], t + Vector((0, .05, 0)) + pol(a + j - .5, .07, .02), (CO(a) * .5 + j * .3, 1, SI(a) * .5), .20, .62, .3, a + j * 2.2) for j in range(2)]
        if i % 3 == 0: ps += blossom(f(a + .0, .90, .50 + h * .62), .065, 0xffc4dd, 0xffe08a, (CO(a), .8, SI(a)))
    # İkramlar: mumlar, çiçekler
    for i, (a, q, h) in enumerate(((1.02, 1.30, .22), (1.18, 1.46, .13), (.86, 1.50, .10), (2.12, 1.30, .18), (1.97, 1.47, .11), (2.30, 1.49, .15), (.42, 1.34, .16), (2.72, 1.34, .15))):
        y = .285 if q < 1.4 else .145; p = f(a, q, y); ps += [lathe((0xfff3e0, 0xffd9e2, 0xfff3e0)[i % 3], [(.07, -.02), (.062, .02), (.05, .04), (.048, h), (.03, h + .008), (0, h - .015)], tuple(p), seg=9)]; G.append(spindle(0xff9a3c, p + Vector((0, h, 0)), p + Vector((.0, h + .12, 0)), .027, 6, .35, 0xfff6c0)); ps.append(stem(0xfff3e0, [p + Vector((.05, h * .9, .02)), p + Vector((.062, h * .45, .024))], [.016, .02], 4, True))
    ps += at(posy((0, 0, 0), (0xffffff, 0xff9ec7, 0xffd45c), 7, .17, .062, 4), tuple(f(1.57, 1.50, .12))) + at(posy((0, 0, 0), (0xffd45c, 0xffffff), 4, .12, .055, 6), tuple(f(.10, 1.52, .12))) + at(posy((0, 0, 0), (0xc9a7ff, 0xffffff), 4, .12, .055, 7), tuple(f(3.05, 1.52, .12)))
    return ps


def medal(kind, glow=False):
    """Duvardaki taş madalyon ve kökün arması; yüzü +z. glow: yalnız arma, parlak renkle."""
    c0, c1 = COL[kind]; ps = []; z = .115; A, B_ = (c1, c0) if glow else (mix(c0, 0x8a6f60, .42), mix(c0, 0x6a4f44, .60))
    if not glow:
        ps += [lathe(ST[0], [(0, .06), (.30, .065), (.36, .10), (.42, .10), (.46, .05), (.47, -.08)], rot=(PI / 2, 0, 0), seg=24)]; shade(ps[-1], lambda g: 1 + .05 * np.sin(np.arctan2(g[:, 1], g[:, 0]) * 7)); n = 12
        for i in range(n): a = TAU * i / n; ps.append(disc_((CO(a) * .395, SI(a) * .395, .098), (0, 0, 1), .030, ST[1], ST[2], 6, .8, .012))
        z = .075
    def P2(pts, lift=.035): c = sum((Vector((x, y, 0)) for x, y in pts), Vector()) / len(pts); return fan(c + Vector((0, 0, z + lift)), [(x, y, z) for x, y in pts], A, B_, (0, 0, 1))
    if kind == 'soil':
        ps.append(stem(B_, [(0, -.24, z), (.015, -.08, z + .012), (0, .04, z + .012)], [.030, .026, .020], 5))
        for s in (-1, 1): ps.append(P2([(0, .0), (s * .05, .10), (s * .15, .19), (s * .25, .21), (s * .235, .10), (s * .15, .01), (s * .06, -.03)][::s]))
        ps.append(P2([(.0, .06), (.05, .15), (.0, .27), (-.05, .15)]))
    elif kind == 'herd':
        ps.append(P2([(.155 * CO(a) * (1 + .10 * math.cos(2 * a)), -.09 + .125 * SI(a) - .025 * abs(CO(a))) for a in np.linspace(0, TAU, 14)[:-1]]))
        for a, q, w in ((2.55, .235, .062), (1.98, .245, .070), (1.16, .245, .070), (.59, .235, .062)): x, y = CO(a) * q, SI(a) * q - .02; ps.append(P2([(x + w * .86 * CO(b), y + w * 1.15 * SI(b)) for b in np.linspace(0, TAU, 10)[:-1]]))
    elif kind == 'craft':
        o = [];
        for i in range(8):
            for d, q in ((-.30, .185), (-.18, .265), (.18, .265), (.30, .185)): a = TAU * (i + d) / 8; o.append((q * CO(a), q * SI(a)))
        n = len(o); inn = [(.10 * CO(TAU * (i + .5) / n), .10 * SI(TAU * (i + .5) / n)) for i in range(n)]; mid = [((x + u) / 2, (y + v) / 2) for (x, y), (u, v) in zip(o, inn)]
        g = patch([[(x, y, z) for x, y in o + o[:1]], [(x, y, z + .04) for x, y in mid + mid[:1]], [(x, y, z + .01) for x, y in inn + inn[:1]]], [[B_] * (n + 1), [A] * (n + 1), [B_] * (n + 1)], (0, 0, 1)); ps.append(g)
    else:
        n = 7; o = [(-.07, -.20), (.07, -.20)]
        for i in range(n):
            a = -.12 + (PI + .24) * (i + .5) / n; o += [(.25 * CO(a - .20), .23 * SI(a - .20) + .0), (.285 * CO(a), .265 * SI(a))]
        a = PI + .12; o.append((.25 * CO(a), .23 * SI(a))); ps.append(P2(o, .05))
        for i in range(n): a = .12 + (PI - .24) * i / (n - 1); ps.append(stem(A if glow else _rgb(A) * 1.12, [(CO(a) * .06, -.10 + SI(a) * .06, z + .040), (CO(a) * .16, SI(a) * .14, z + .040), (CO(a) * .25, SI(a) * .23, z + .010)], [.010, .014, .012], 4))
    if glow:
        n = 40; ps.append(patch([[(q * CO(i * TAU / n), q * SI(i * TAU / n), .125) for i in range(n + 1)] for q in (.345, .375, .405)], [[c0] * (n + 1), [c1] * (n + 1), [c0] * (n + 1)], (0, 0, 1)))
        for i in range(12): a = TAU * (i + .5) / 12; d = Vector((CO(a), SI(a), 0)); q = .52 + .05 * (i % 2); ps.append(spindle(c0, d * .50 + Vector((0, 0, .06)), d * (q + .13) + Vector((0, 0, .05)), .026, 4, .3, c1))
    return ps


def bud(p, n, c, seed=0, open_=False, s=1.):
    """Kök tomurcuğu: sönükken kapalı, beslenince ışıklı çiçek."""
    p = Vector(p); n = Vector(n).normalized(); t = n.cross(Vector((.2, .1, 1))).normalized(); v = n.cross(t); ps = []; c0, c1 = c
    if not open_:
        b = lathe(mix(ROOT_D, c0, .10), [(.055, -.02), (.085, .03), (.078, .09), (.035, .145), (0, .16)], seg=8); q = np.array([tuple(t), tuple(n), tuple(v)]).T; set_coords(b, coords(b) * s @ q.T + np.array(p)); ps.append(b)
        for k in range(4): a = k * TAU / 4 + seed; d = t * CO(a) + v * SI(a); ps.append(patch([[p + d * .070 * s - n * .01], [p + d * .098 * s + n * .055 * s + d.cross(n) * .038 * s, p + d * .098 * s + n * .055 * s - d.cross(n) * .038 * s], [p + d * .05 * s + n * .135 * s]], [[ROOT_D], [ROOT] * 2, [ROOT_L]], d))
        return ps
    # Tek parça dalgalı kâse: beş dolgun yaprak, araları koyu, ortası ışık
    for q, h, ph, k, M in ((.200, .045, 0., 0., 5), (.125, .100, .5, .45, 5)):
        m = M * 6; W = [abs(math.cos(M / 2 * i / m * TAU)) for i in range(m + 1)]; D = [t * CO(i / m * TAU + seed + ph * TAU / M) + v * SI(i / m * TAU + seed + ph * TAU / M) for i in range(m + 1)]
        R_ = [[p + n * (h - .035) * s + d * .03 * s for d in D]] + [[p + n * (h + dy) * s + d * q * s * u * (.70 + .30 * w ** .55 if u > .4 else 1) for d, w in zip(D, W)] for u, dy in ((.35, .010), (.75, .035), (1., .022))]
        C_ = [[c1] * (m + 1), [mix(c1, c0, .35)] * (m + 1), [mix(_rgb(c0) * .80, mix(c0, c1, .35 + k), min(w * 1.6, 1)) for w in W], [mix(_rgb(c0) * .74, mix(c0, c1, .15 + k), min(w * 1.6, 1)) for w in W]]
        ps.append(patch(R_, C_, n))
    ps.append(ball(mix(c1, 0xffffff, .5), p + n * .135 * s, .050 * s, detail=2)); return ps


def feed(G):
    """Dört kök: gövdeleri odaya, sönük tomurcukları odaya, ışıklı parçaları ayrı nesnelere. -> (oda parçaları, {ad: parçalar})"""
    ps, lit_ = [], {}
    for j, (k, pts) in enumerate(PATHS.items()):
        ps.append(root(pts, RAD, ROOT, 10, j * 1.3)); C = curve(pts, 10); L = [0.]
        for (a, _), (b, _) in zip(C, C[1:]): L.append(L[-1] + (b - a).length)
        def at_(s):
            i = min(max(int(np.searchsorted(L, s)) - 1, 0), len(L) - 2); f = (s - L[i]) / (L[i + 1] - L[i]); p = C[i][0].lerp(C[i + 1][0], f); d = (C[i + 1][0] - C[i][0]).normalized(); rad = np.interp(C[i][1] + f * (C[i + 1][1] - C[i][1]), range(len(RAD)), RAD); inward = Vector((-p.x, 0, -p.z + .6)).normalized()
            n = Vector((0, 1, 0)) + inward * (1.6 * max(d.y, 0)); n = (n - d * n.dot(d)).normalized(); return p, d, n, rad
        S = [L[-1] * (.17 + .165 * i) for i in range(5)]; prev = L[-1] * .045
        for i, s in enumerate(S):
            p, d, n, rad = at_(s); q = p + n * rad * .92; ps += bud(q, n, COL[k], i * 1.1 + j, False, 1.05); g = bud(q, n, COL[k], i * 1.1 + j, True, 1.05)
            m = 10; line = []
            for u in range(m + 1): p2, d2, n2, r2 = at_(prev + (s - .02 - prev) * u / m); e = d2.cross(n2); line.append(p2 + n2 * r2 * 1.06 + e * .040 * math.sin(u * .9 + i * 2))
            g.append(stem(COL[k][0], line, [.030 + .012 * math.sin(u / m * PI) for u in range(m + 1)], 5)); g.append(stem(COL[k][1], [x + Vector((0, .024, .010)) for x in line], .016, 4)); lit_[f'ba_{k}_{i}'] = g; prev = s + .06
        a = ANG[k]; ps += Q.on(at(medal(k), rot=(-.42, 0, 0)), a, 1.68, .16); lit_[f'ba_{k}_tam'] = Q.on(at(medal(k, True), rot=(-.42, 0, 0)), a, 1.68, .165)
        # Madalyonu kucaklayan kök uçları
        for s in (-1, 1): ps += Q.on([root([(s * .10, -.52, .14), (s * .40, -.42, .16), (s * .56, -.05, .10), (s * .46, .36, .02), (s * .22, .55, -.02)], [.085, .075, .06, .042, .012], ROOT, 7, j + s)], a, 1.68, .12)
        for i in range(3): p, d, n, rad = at_(L[-1] * (.30 + .2 * i)); e = d.cross(Vector((0, 1, 0))).normalized() * (1 if i % 2 else -1); ps.append(tendril(p, e + d * .7 + Vector((0, -.10, 0)), .75, .060, j * 3 + i, ROOT, 1.0))
    return ps, lit_


def shroom_glow(p, s, G, seed=0, n=3):
    """Işıldayan mavi mantar öbeği."""
    ps = []; r = random.Random(seed); p = Vector(p)
    for i in range(n):
        a = i * 2.4 + seed; q = 0 if i == 0 else .20 * s; k = s * (1 if i == 0 else .62 - .10 * (i % 2)); b = p + pol(a, q, 0); t = b + Vector((.05 * CO(a) * k, .40 * k, .05 * SI(a) * k)); ps.append(stem(0xe9e6f4, [b, b.lerp(t, .5) + Vector((.02, 0, 0)), t], [.075 * k, .055 * k, .05 * k], 8)); blend(ps[-1], 0x9fdcf5, lambda g: np.clip((g[:, 1] - b.y) / (.4 * k) - .35, 0, .7))
        c = lathe(0x7fd8ff, [(0, .19), (.10, .17), (.20, .09), (.25, .0), (.235, -.035), (.05, .01)], seg=16); blend(c, 0xd6f6ff, lambda g: np.clip(.45 - g[:, 1] * 2.6, 0, .85) * (g[:, 1] < .12)); blend(c, 0x4fb4ee, lambda g: np.clip((g[:, 1] - .10) * 6, 0, .55)); G += at([c], tuple(t - Vector((0, .02, 0))), (.10 * SI(a), 0, -.10 * CO(a)), k)
        for j in range(5): b_ = j * TAU / 5 + seed; q_ = (.155, .115)[j % 2]; G += at([disc_(pol(b_, q_, (.128, .158)[j % 2]), (CO(b_) * .8, 1, SI(b_) * .8), .032, 0xffffff, 0xe6fbff, 7, .7, .006)], tuple(t - Vector((0, .02, 0))), (.10 * SI(a), 0, -.10 * CO(a)), k)
    for i in range(5): a = i * 1.3; ps.append(leaf((0x7a9c4e, 0x94b862)[i % 2], p + pol(a, .16 * s, .02), (CO(a) * .5, 1, SI(a) * .5), .16 * s, .8, .3, i))
    return ps


def larder():
    """Duvar dibinde kiler: raflı dolap, turşular, fıçı, kasa (yürünen alanın dışında)."""
    k = [plank(OAK_D, (s * .82, .88, 0), (.09, 1.76, .40), seed=s, bevel=.02) for s in (-1, 1)] + [plank(OAK, (0, y, .0), (1.60, .06, .42), seed=y, bevel=.02, seg=2) for y in (.30, .88, 1.44)] + [plank(OAK_D, (0, 1.70, -.12), (1.70, .13, .07), seed=3, bevel=.02), plank(OAK_D, (0, .9, -.19), (1.58, 1.6, .03), seed=8, bevel=.01)]
    r = random.Random(5); cs = (0xe8344f, 0xf5b83d, 0x9ccf5a, 0xa98be0, 0xff8a3a)
    for j, y in enumerate((.33, .91, 1.47)):
        for i in range(4 + (j == 1)):
            x = -.60 + i * (1.2 / (3 + (j == 1))); 
            if j == 2 and i == 2: k += at(_shroom(0, 0, .5, 0xc9a7ff, (0, .05), 10, 5, 2, 7), (x, y, .02)); continue
            k += at(jar(cs[(i + j * 2) % 5], (0xfff6e6, CORAL, 0xffd45c)[(i + j) % 3], r.uniform(.27, .36), r.uniform(.105, .13)), (x, y, .02))
    ps = Q.on(k, .035 * PI, 0, .42)
    ps += at(barrel(.34, .82, OAK), tuple(Q.W(-.055 * PI, 0, .48))) + at(barrel(.27, .62, OAK_D), tuple(Q.W(-.105 * PI, 0, .42))) + at(at(crate(.62, .50, .36), (0, 0, 0)), tuple(Q.W(.105 * PI, 0, .44)), (0, Q.face(.105 * PI) + .2, 0))
    c = Q.W(.105 * PI, .28, .44); ps += [x for i in range(6) for x in at([ball((0xf0c98a, 0xe0b070)[i % 2], (0, 0, 0), (.12, .10, .10), detail=2)], tuple(c + pol(i * 2.4, .16 if i else 0, .06 * (i < 3))))]
    p = Q.W(-.055 * PI, .84, .48); ps += at(cheese(.24, .15, wedge=.9, seed=2), tuple(p), (0, -1.2, 0)); ps += at(garlic(7, .60, 3), tuple(Q.W(.085 * PI, 2.05, .10)), (0, Q.face(.085 * PI), 0)); return ps


# ---------------------------------------------------------------- Adanın Kalbi

HS, HZS, TILT = .72, 1.24, -.52


def _hf(x, y, z): z = z / HZS; return (x * x + 2.25 * z * z + y * y - 1) ** 3 - 1.34 * x * x * y ** 3 - .1125 * z * z * y ** 3


def hz(x, y):
    """Kalbin ön yüzünde (x, y) noktasının derinliği."""
    lo, hi = 0., 1.2
    if _hf(x, y, 0) > 0: return 0.
    for _ in range(26):
        m = (lo + hi) / 2; lo, hi = (m, hi) if _hf(x, y, m) < 0 else (lo, m)
    return lo


def heart():
    """Kalp biçimli tohum: dolgun, içten ışıklı; üstünde köklerden gelen altın damarlar ve iki kıvrım."""
    b = ball(0xff6b8a, detail=5); d = coords(b).astype(float); d /= np.linalg.norm(d, axis=1, keepdims=True); q = np.full(len(d), 1.6)
    for _ in range(80): out = _hf(*(d * q[:, None]).T) > 0; q = np.where(out, q - .0125, q)
    lo, hi = q, q + .0125
    for _ in range(20): m = (lo + hi) / 2; s = _hf(*(d * m[:, None]).T) < 0; lo, hi = np.where(s, m, lo), np.where(s, hi, m)
    set_coords(b, d * lo[:, None]); _apply(b, 'SMOOTH', factor=.5, iterations=5); g = coords(b); b.data.update(); n = np.array([(v.normal.x, v.normal.z, -v.normal.y) for v in b.data.vertices])
    # Boya: ortası ışıklı, kenarı derin; tepeden ışık, dipte sıcak yansıma
    c = np.tile(lin(0xff5c86), (len(g), 1)); W = lambda k, col: k[:, None] * lin(col) + (1 - k)[:, None] * c
    rim = np.clip(1 - np.abs(n[:, 2]), 0, 1) ** 1.5; c = W(np.clip(rim * .75, 0, 1), 0xe23368); c = W(np.clip(n[:, 1], 0, 1) ** 1.2 * .55, 0xff8fae); c = W(np.clip(-n[:, 1] - .15, 0, 1) * .5, 0xd12f66)
    lob = np.maximum(*(np.exp(-(((g[:, 0] - k * .46) / .40) ** 2 + ((g[:, 1] - .60) / .30) ** 2)) for k in (-1, 1))) * np.clip(n[:, 1] * .9 + n[:, 2] * .5, 0, 1); c = W(lob * .62, 0xffa3bb)
    yar = np.exp(-(g[:, 0] / .15) ** 2) * np.clip((g[:, 1] - .42) / .40, 0, 1); c = W(yar * .62, 0xc72a5e)
    kenar = np.clip((np.abs(g[:, 0]) - .62) / .4, 0, 1) * np.clip(-g[:, 1] + .45, 0, 1); c = W(np.clip(kenar, 0, 1) * .42, 0xb8265c)
    core = np.exp(-((g[:, 0] / .62) ** 2 + ((g[:, 1] - .02) / .58) ** 2)) * np.clip(n[:, 2] + .1, 0, 1); c = W(core * .78, 0xffb7c4); c = W(np.exp(-((g[:, 0] / .30) ** 2 + ((g[:, 1] + .02) / .32) ** 2)) * np.clip(n[:, 2], 0, 1) * .62, 0xffeadc); c = W(np.clip(-n[:, 2], 0, 1) * .5, 0xff7a9c)
    cc = colors(b); cc[:, :3] = c; set_colors(b, cc); ps = [b]
    S = lambda x, y, e=.0: Vector((x, y, hz(x, y) + e))
    def vein(P_, r0, r1, c0=0xffd98a, c1=0xfff6d6):
        P_ = [S(x, y, .004) for x, y in P_]; n_ = len(P_); ps.append(stem(c0, P_, [r0 + (r1 - r0) * i / (n_ - 1) for i in range(n_)], 5, True)); ps.append(stem(c1, [p + Vector((0, .006, .5 * (r0 + (r1 - r0) * i / (n_ - 1)))) for i, p in enumerate(P_)], [.62 * (r0 + (r1 - r0) * i / (n_ - 1)) for i in range(n_)], 5, True))
    def sm(P_, k=5): return [(p.x, p.y) for p, _ in curve([(x, y, 0) for x, y in P_], k)]
    vein(sm([(0, -.90), (.035, -.70), (-.02, -.48), (0, -.26)]), .044, .034)
    for s in (-1, 1):
        # Loba çıkan dal, sonunda filiz kıvrımı
        sp = [(.545 + CO(t) * (.055 + .036 * (TAU * 1.42 - (t - 2.9))), .40 + SI(t) * (.055 + .036 * (TAU * 1.42 - (t - 2.9)))) for t in np.linspace(4.05, 2.9 + TAU * 1.36, 24)]
        vein([(s * x, y) for x, y in sm([(0, -.28), (.09, -.15), (.22, -.045), (.37, .015)] + sp[2::2], 3)], .036, .014)
        vein([(s * x, y) for x, y in sm([(.0, -.52), (.16, -.40), (.36, -.33), (.52, -.19), (.60, -.02)])], .026, .009); vein([(s * x, y) for x, y in sm([(.01, -.70), (.12, -.62), (.26, -.58), (.34, -.49)])], .020, .007); vein([(s * x, y) for x, y in sm([(.36, -.33), (.50, -.36), (.62, -.30)])], .014, .006)
        vein([(s * x, y) for x, y in sm([(.06, -.18), (.09, .02), (.07, .20), (.12, .34)])], .018, .007)
        for x, y, w in ((.60, -.02, .036), (.34, -.49, .028), (.62, -.30, .025), (.12, .34, .030), (.545, .40, .036)): ps += [ball(0xfff8e0, S(s * x, y, .006), w, detail=2), disc_(S(s * x, y, .003), S(s * x, y) - S(s * x * .9, y * .9) + Vector((0, 0, .5)), w * 1.9, 0xffc9b8, 0xff8fa6, 10, .1, .004)]
    # İçinde yüzen ışık tohumları
    for x, y, w in ((-.20, .30, .018), (.24, .18, .022), (-.34, .10, .016), (.02, .52, .017), (.40, .66, .016), (-.62, .28, .014), (.72, .30, .017), (-.12, -.02, .014), (.30, -.16, .013), (-.40, -.20, .015)): ps.append(disc_(S(x, y, .006), (x * .6, y * .6, 1), w, 0xffffff, 0xffe3ea, 7, .6, .004))
    # Cam gibi parıltı: sol üst lob
    def shine(P_, w, k=.012): ps.append(patch([[S(x - u * w * m, y + v * w * m, k) for (x, y), (u, v), m in P_] , [S(x + u * w * m, y - v * w * m, k) for (x, y), (u, v), m in P_]], [[0xfff2f5] * len(P_), [0xffffff] * len(P_)], (0, 0, 1)))
    a = [(2.55 - 1.02 * t / 8) for t in range(9)]; shine([((-.50 + .47 * CO(q), .45 + .47 * SI(q)), (-CO(q), SI(q)), math.sin(PI * (i + .35) / 8.7) ** .6) for i, q in enumerate(a)], .050); ps.append(disc_(S(-.905, .52, .010), (-.7, .4, .8), .048, 0xffffff, 0xfff2f5, 9, .8, .010))
    return at(ps, rot=(TILT, 0, 0), scale=HS)


def sprout():
    """Kalbin tepesinden çıkan filiz: iki dolgun yaprak (papatyası ışıksız olan ba_heart'ta); dibinde altın kök halkası."""
    ps = []; y = 1.0 - .03
    for i, (x, h, c) in enumerate(((0, .34, 0x6cc25a),)): ps.append(stem(c, [(0, y - .05, 0), (.015, y + .12, .01), (-.01, y + h, .02)], [.050, .038, .028], 7))
    for s in (-1, 1):
        b = Vector((0, y + .20, .02)); P_ = [b, b + Vector((s * .10, .13, .01)), b + Vector((s * .23, .26, .03)), b + Vector((s * .37, .33, .06)), b + Vector((s * .46, .33, .08))]; o = pad(0x58b356, 0xb2ea86, P_, [.022, .085, .110, .070, 0], .30, side=(-s * .55, .45, 1), vein=0xdcf7b8); ps.append(o)
        ps.append(stem(0xd3f3ae, [p + Vector((0, .048, .010)) for p in P_[:4]], [.012, .012, .010, .004], 4))
    for k in range(5): a = k * TAU / 5 + .3; ps.append(stem(0xf2c25a, [(.05 * CO(a), y + .02, .05 * SI(a)), (.12 * CO(a), y - .005 + .02 * abs(CO(a)), .13 * SI(a)), (.20 * CO(a), y + .045 * abs(CO(a)) + .01, .22 * SI(a))], [.030, .024, .010], 5, True))
    return at(ps, rot=(TILT, 0, 0), scale=HS)


def halo():
    """Toplamalı hale: ortası pembe, kenarı siyah (görünmez), arada yumuşak ışınlar."""
    n = 72; rows, cc = [], []
    for q, k in ((0, 1.), (.35, .95), (.7, .72), (1.0, .42), (1.3, .15), (1.62, 0.)):
        if q == 0: rows.append([(0, 0, 0)]); cc.append([lin(0xff9ec7) * .85]); continue
        rows.append([(q * (1 + .10 * math.cos(i * TAU / n * 9) * (q > .7)) * CO(-i * TAU / n), q * (1 + .10 * math.cos(i * TAU / n * 9) * (q > .7)) * SI(-i * TAU / n), 0) for i in range(n + 1)]); cc.append([lin(0xff9ec7) * .85 * k * (1 + .35 * math.cos(i * TAU / n * 9) * (q > .7)) for i in range(n + 1)])
    return at([patch(rows[::-1], cc[::-1], (0, 0, 1))], (0, .30, -.42), (-.62, 0, 0))


# ---------------------------------------------------------------- evdeki kapak

def trap():
    ps = []; r = random.Random(3); n = 12
    for i in range(n):   # parçalı ahşap bilezik
        a0, a1 = TAU * i / n + .012, TAU * (i + 1) / n - .012; c = mix(OAK_D, OAK, r.random()); A = np.linspace(a0, a1, 4)
        ps.append(patch([[pol(-a, q, y) for a in A] for q, y in ((.80, .0), (.815, .055), (.86, .085), (.99, .085), (1.04, .055), (1.055, .0))], [[c * m * (.80 if k in (0, 3) else 1) for k in range(4)] for m in (.6, .9, 1.05, 1.03, .92, .7)], (0, 1, 0))); ps += [disc_(pol(-(a0 + .08), .925, .086), (0, 1, 0), .022, BRASS, BRASS_D, 6, .7, .008)]
    ps += [plank(0x6b4a3a, (-.93, .10, z), (.20, .035, .13), seed=z, bevel=.012) for z in (-.32, .32)]
    for s, x, z, c in ((.42, 1.12, .34, 0xf4574f), (.30, 1.20, .16, 0xc9a7ff), (.34, -.62, .92, 0xffb347)): ps += _shroom(x, z, s, c, (.05, -.1), 11, 5, int(x * 9), 7)
    ps += [root([(.70, .02, -.88), (.88, .10, -.66), (1.06, .11, -.40), (1.15, .06, -.16), (1.26, .03, -.02)], [.05, .07, .06, .045, .012], ROOT, 7, 2), root([(-.30, .02, 1.10), (-.10, .09, .98), (.18, .11, .97), (.40, .05, .98), (.62, .02, 1.04)], [.012, .05, .06, .05, .012], ROOT, 7, 4)]
    ps += ivy([(.66, .08, .80), (.86, .11, .55), (1.0, .10, .28)], 8, .12, 3, (0, 1, .2)); return ps


def trap_in():
    """Açık kuyu: düz ama derin boyalı; kuzey duvarı, inen basamaklar, dipte pembe ışık."""
    y = .050; n = 36; q = .815; ps = [disc_up((0, y, 0), q, 0x2a1712, 0x150b09, n)]; C = lambda t, a, b=0.: Vector((t * q * CO(a), y + .002 + b, t * q * SI(a)))
    rows, cc = [], []
    for t0, c in ((.995, 0x8a5f48), (.86, 0x6e4938), (.70, 0x4a2e26), (.52, 0x2a1712)): rows.append([Vector((q * .995 * CO(a) * (1 - (1 - t0) * .35), y + .003, q * .995 * SI(a) + (1 - t0) * 1.35 * q)) for a in np.linspace(PI + .10, TAU - .10, 25)]); cc.append([_rgb(c) * (1 + .10 * math.sin(i * 1.9 + t0 * 20)) for i in range(25)])
    ps.append(patch(rows, cc, (0, 1, 0))); ps.append(fan((.02, y + .006, .30), [(.02 + .46 * CO(-k * TAU / 20), y + .005, .30 + .30 * SI(-k * TAU / 20)) for k in range(20)], 0xd96a86, 0x2a1712, (0, 1, 0)))
    for i, (z, w, c) in enumerate(((-.22, .78, 0xe0a86e), (.02, .68, 0xb98254), (.24, .58, 0x8a5c44), (.43, .48, 0x6a4038))): ps.append(patch([[(-w / 2, y + .010 + i * .001, z), (w / 2, y + .010 + i * .001, z)], [(-w / 2 + .015, y + .010 + i * .001, z + .13), (w / 2 - .015, y + .010 + i * .001, z + .13)]], [[_rgb(c) * 1.05] * 2, [c] * 2], (0, 1, 0))); ps.append(patch([[(-w / 2 + .015, y + .010 + i * .001, z + .13), (w / 2 - .015, y + .010 + i * .001, z + .13)], [(-w / 2 + .02, y + .010 + i * .001, z + .185), (w / 2 - .02, y + .010 + i * .001, z + .185)]], [[_rgb(c) * .62] * 2, [_rgb(c) * .5] * 2], (0, 1, 0)))
    return ps


def trap_lid():
    """Kapak: yuvarlak tahta, demir kuşak, pirinç halka, ortasında kalp kabartması. Orijin menteşe; ortası x=.85."""
    ps = []; n = 7; q = .845
    for i in range(n):
        z0, z1 = -q + 2 * q * i / n + .006, -q + 2 * q * (i + 1) / n - .006; Z = np.linspace(z0, z1, 4); c = mix(OAK, OAK_L, .5 + .5 * math.sin(i * 2.3)); X = [math.sqrt(max(q * q - z * z, .0009)) for z in Z]
        for y0, y1, hint in ((.045, .075, 1), (.0, -.028, -1)):
            ps.append(patch([[(-x * k, y0 if abs(k) == 1 else (y1 if j in (1, 2) else y1 - .012 * hint), z) for j, (x, z) in enumerate(zip(X, Z))] for k in (-1, -.97, -.4, .4, .97, 1)], [[c * (.72 if j in (0, 3) else 1) * (.95 + .05 * math.sin(k * 5 + i)) * (1 if hint > 0 else .72) for j in range(4)] for k in (-1, -.97, -.4, .4, .97, 1)], (0, hint, 0)))
    m = 32; ps.append(patch([[(q * w * CO(a), y, q * w * SI(a)) for a in np.linspace(0, -TAU, m + 1)] for w, y in ((.985, -.030), (1.015, -.012), (1.015, .058), (.965, .084), (.90, .078))], [[0x6b4a3a] * (m + 1)] * 5, (0, 1, 0)))
    for z in (-.32, .32): ps += [plank(0x6b4a3a, (-.22, .088, z), (1.18, .022, .105), seed=z, bevel=.010), spindle(0x6b4a3a, (.34, .088, z), (.50, .088, z), .062, 4, .3), stem(0x54382c, [(-.86, .062, z - .08), (-.86, .062, z + .08)], .034, 7, True)] + [disc_((x, .100, z), (0, 1, 0), .022, BRASS, BRASS_D, 6, .7, .008) for x in (-.62, -.22, .18)]
    H = [(0, -.21), (.10, -.10), (.19, .0), (.215, .10), (.17, .18), (.085, .19), (0, .11), (-.085, .19), (-.17, .18), (-.215, .10), (-.19, 0), (-.10, -.10)]; ps.append(fan((0, .130, 0), [(x, .080, -y) for x, y in H], 0xffa9b8, 0xf0607f, (0, 1, 0)))
    ps += [disc_((.52, .080, 0), (0, 1, 0), .062, BRASS_D, 0xc98a3a, 9, .8, .012), place(ring(BRASS, (0, 0, 0), .115, .024, seg=18, tube=6), (.60, .112, 0), (0, 0, .10))]
    return at(ps, (.85, .0, 0))


def build():
    G = []; ps = floor(G) + walls(G) + big_roots() + stairs(G) + stage(G) + larder(); f, lit_ = feed(G); ps += f
    for x, z, s, n in ((3.2, 1.8, 1.0, 3), (3.7, 2.4, .7, 2), (-3.05, -4.15, .95, 3), (3.10, -4.10, .85, 3), (.0, -5.0, .75, 3), (-4.5, 3.05, .62, 2)): ps += shroom_glow((x, 0, z), s, G, int(x * 3) + 1, n)
    for a, s in ((1.20, .55), (1.33, .75), (1.44, .5), (1.58, .8), (1.69, .55), (1.80, .7), (.42, .5), (.57, .6), (.78, .5), (.21, .55)): ps += shroom_glow(Q.W(a * PI, top(a * PI) + (.10 if a > 1 else .02), -.30 if a > 1 else -.78), s, G, int(a * 20), 3 if s > .6 else 2)
    ps += at(sack(seed=1), tuple(Q.W(-.155 * PI, 0, .50)), (0, .6, 0), .95) + at(sack(emblem=None, lying=True, seed=3), tuple(Q.W(-.20 * PI, 0, .62)), (0, -.5, 0), .85)
    ps += at(shovel(1.35), tuple(Q.W(.158 * PI, .0, .34)), (-.16, Q.face(.158 * PI), .12))
    o = join(ps, 'ba_room'); print('ham', tris(o)); o['aci'] = 50; ao([o], 1.3, .66, rays=18, ground=False)
    g = join(G, 'ba_glow'); g['aci'] = 180; S = Vector((2, 10, 7)).normalized()
    cull(o, small=.03, ground=False, sun=S); cull(g, blockers=[o], small=9, ground=False); out = [o, g]
    for k, v in lit_.items(): x = join(v, k); x['aci'] = 180; out.append(cull(x, blockers=[o], small=9, ground=False))
    h = join(heart() + at(blossom((-.01, .97 + .40, .05), .125, 0xfffdf6, 0xffc93a, (0, .45, 1), 6), rot=(TILT, 0, 0), scale=HS), 'ba_heart'); h['aci'] = 180; l = join(sprout(), 'ba_heart_leaf'); l['aci'] = 60; ao([l], .5, .22, rays=16, ground=False); hl = join(halo(), 'ba_halo'); hl['aci'] = 180
    t = join(trap(), 'ba_trap'); t['aci'] = 50; ti = join(trap_in(), 'ba_trap_in'); ti['aci'] = 180; tl = join(trap_lid(), 'ba_trap_lid'); tl['aci'] = 50; ao([t], .5, .5, rays=16, blockers=[]); ao([tl], .4, .45, rays=16, ground=False)
    return out + [h, l, hl, cull(t, small=.01, sun=S), ti, tl]


def pose(objs): return objs
