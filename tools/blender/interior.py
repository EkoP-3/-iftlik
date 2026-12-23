"""Mantar evin içi. Yerler: src/world/interior.ts. Hepsi oda koordinatında (orijin odanın ortası, y=0 zemin).

  in_room: duvar, şapka kenarı, zemin ve hareket etmeyen bütün eşya (tek çizim).
  in_glow: ışıksız çizilir (MeshBasicMaterial, vertexColors): pencere manzaraları, soba ateşi, mantar lamba başlığı, peri ışıkları,
           odanın dışındaki toprak halkası (dış kenarı arka plan rengi 0x2c2233 ile aynı, sınır görünmez).
  Koddan gelenler: fotoğraf düzlemi (çerçevesi burada), teraryumun cam kubbesi, Nine, ateş böcekleri, ışıklar.
  Kamera hep güneyden baktığı için arka yüzler silinmiştir."""
from oda import *
from lib import _rgb
from props import _shroom

R = 6.2; Q = Ring(R); C0, C1 = -.02 * PI, 1.02 * PI; GAP = .150; BG = 0x2c2233
SOUTH0, SOUTH1 = -.5 * PI + GAP, 1.5 * PI - GAP
WINDOWS = ((PI / 2, 2.0, .85), (.22 * PI, 1.9, .60), (.945 * PI, 2.05, .55))
POSTS = (.0, .155 * PI, .275 * PI, .395 * PI, .605 * PI, .815 * PI, .905 * PI, 1.0 * PI)


def top(a):
    """Duvar yüksekliği: arkada şapkaya kadar, yanlarda yumuşakça iner, önde alçak eşik."""
    d = max(C0 - a, a - C1, 0.); return 3.36 - smooth(d / (.20 * PI)) * 2.90 + .02 * math.sin(a * 9)


def wains(a): return min(.94, top(a) - .05)


def floor():
    ps = [disc_up((0, -.02, 0), R + .2, 0xa06c44, 0x8a5c3a, 48)]; r = random.Random(4); ed = (.02, 1.0, 1.95, 2.9, 3.85, 4.8, 5.6, 6.24)
    for j, (r0, r1) in enumerate(zip(ed, ed[1:])):
        n = 6 if j == 0 else round(TAU * (r0 + r1) / 2 / 1.75); a = r.random()
        for i in range(n):
            a0, a1 = a + TAU * i / n, a + TAU * (i + 1) / n; g = .011; m = max(2, math.ceil((a1 - a0) * r1 / .40)); c = mix(0xecc290, 0xd6a270, r.random() * .7) * r.uniform(.97, 1.03); ph = r.random() * 6
            rows = [[pol(-(a0 + g / q + (a1 - a0 - 2 * g / q) * k / m), q, 0) for k in range(m + 1)] for q in (r0 + g, (r0 + r1) / 2, r1 - g)]
            ps.append(patch(rows, [[c * (.93 + .05 * math.sin(k * 1.9 + ph + z * 2) + (.05 if z == 1 else 0)) for k in range(m + 1)] for z in range(3)], (0, 1, 0)))
            for k in (0, 1):  # çivi başları
                q = a0 + .10 / r1 if k == 0 else a1 - .10 / r1
                if j > 1: ps.append(disc_up(pol(-q, (r0 + r1) / 2, .004), .026, 0x8a5a38, 0x7a4c2f, 5))
    return ps


def shell():
    """Lambri, sıva, kesik kenar, dış taş."""
    ps = []; r = random.Random(9); n = 116
    for i in range(n):  # nane yeşili lambri tahtaları
        a0 = SOUTH0 + (SOUTH1 - SOUTH0) * i / n; a1 = SOUTH0 + (SOUTH1 - SOUTH0) * (i + 1) / n; am = (a0 + a1) / 2; e = .024 / R; c = mix(MINT, MINT_L, r.random() * .8) * r.uniform(.96, 1.03)
        cols = ((a0, .0, .60), (a0 + e, .035, 1), (a1 - e, .035, 1), (a1, .0, .60)); h = wains(am)
        ps.append(patch([[Q.W(a, y, d) for a, d, _ in cols] for y in (0, h * .5, h)], [[c * m * q for _, _, m in cols] for q in (.84, 1, 1.03)], (-CO(am), 0, SI(am)))); soften(ps[-1], lambda g: np.tile((-CO(am), .25, SI(am)), (len(g), 1)), .8)
    a0, a1 = C0 - .13 * PI, C1 + .13 * PI; m = 84; A = np.linspace(a0, a1, m + 1); rows, cc = [], []
    for j in range(8):  # sıva
        t = j / 7; row, cr = [], []
        for a in A:
            lo = wains(a); y = lo + (top(a) - lo) * t; w = .018 * math.sin(a * 13 + y * 2.3) + .014 * math.sin(a * 7 - y * 3.1); row.append(Q.W(a, y, w)); cr.append(mix(mix(0xf6dcb4, 0xfff3dd, smooth(t * 3.2)), 0xfffaf0, .8 * smooth((t - .2) * 1.8)) * (1 + .012 * math.sin(a * 31 + y * 9)))
        rows.append(row); cc.append(cr)
    w = patch(rows, cc, (0, 0, 1)); soften(w, lambda g: np.stack([-g[:, 0], .75 * R + 0 * g[:, 0], -g[:, 2]], 1), .8); ps.append(w)
    # Lambri üst pervazı ve süpürgelik
    for y, sz, d, c in ((lambda a: wains(a) + .02, (.10, .11), .055, OAK), (lambda a: .075, (.16, .07), .06, OAK_D)):
        ps.append(beam(c, Q.path(C0 - .12 * PI, C1 + .12 * PI, y, d, .085), sz[0], sz[1], (0, 1, 0)))
    for s0, s1 in ((SOUTH0, C0 - .11 * PI), (C1 + .11 * PI, SOUTH1)): ps.append(beam(OAK_D, Q.path(s0, s1, .075, .06, .1), .16, .07, (0, 1, 0)))
    # Kesik kenar: mantar eti gibi krem, iki yanı kabuk
    for s0, s1 in ((SOUTH0, C0 + .015), (C1 - .015, SOUTH1)):
        A = [s0 + (s1 - s0) * k / 34 for k in range(35)]; P = ((-.17, .03, 0xe8bd8c), (-.24, .035, 0xfff0d6), (-.36, .02, 0xfff3de), (-.45, -.03, 0xf3d3a8), (-.49, -.13, 0xd9b48c))
        ps.append(patch([[Q.W(a, top(a) + dy, d) for a in A] for d, dy, _ in P], [[_rgb(c) * (1 + .03 * math.sin(k * 1.7 + d * 9)) for k in range(35)] for d, _, c in P], (0, 1, 0)))
        ps.append(patch([[Q.W(a, top(a) + dy, d) for a in A] for d, dy in ((.10, -.02), (.05, .035), (-.19, .04))], [[OAK_D] * 35] * 3, (0, 1, 0)))
        n = 10; WP = ((.115, -.12, .62), (.12, -.01, .95), (.08, .055, 1.04), (-.06, .075, 1.0), (-.18, .06, .95), (-.215, .0, .62))  # ahşap küpeşte: parça parça tahta
        for i in range(n):
            b0, b1 = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n; e = .007 / R; bb = [b0 + e, b0 + e * 5, b0 * .67 + b1 * .33, b0 * .33 + b1 * .67, b1 - e * 5, b1 - e]; c = mix(OAK, OAK_L if i % 2 else 0xc48a55, .3 + .5 * r.random())
            ps.append(patch([[Q.W(a, top(a) + dy, d) for a in bb] for d, dy, _ in WP], [[c * q * (.78 if k in (0, 5) else 1 + .04 * math.sin(k * 2 + i)) for k in range(6)] for *_, q in WP], (0, 1, 0)))
            for a in (b0 + .045, b1 - .045): ps.append(disc_(Q.W(a, top(a) + .075, -.03), (0, 1, 0), .024, BRASS_D, 0xc98a3a, 6, .7, .004))
        # Dış yüz: gövde sıvası, yere doğru toprak
        B = [a for a in A if SI(a) < .35]; H = ((0, SIVA), (.45, SIVA_D), (.8, 0xc9a071), (1.05, 0x8a6a4c)); rows = [[Q.W(a, (top(a) - .12) * (1 - t) - .05 * (t > 1), -.48 - .16 * t ** 2) for a in B] for t, _ in H]; ps.append(patch(rows, [[c] * len(B) for _, c in H], (0, 0, 1)))
        e = s0 if s0 == SOUTH0 else s1; sg = 1 if s0 == SOUTH0 else -1  # kapı boşluğunun yanakları
        ps.append(patch([[Q.W(e, y, d) for d in (.075, -.20, -.5)] for y in (0, top(e) + .0)], [[SIVA_D] * 3, [0xfff0d6] * 3], (-sg * CO(e + PI / 2) * -1, 0, 0) if 0 else (-1 if e == SOUTH0 and Q.W(e, 0).x > 0 else 1 if Q.W(e, 0).x < 0 else -1, 0, 0)))
    st = random.Random(2)
    for i in range(46):  # dış temel taşları
        a = PI + .06 + (PI - .12) * (i + .5) / 46
        if abs(a - 1.5 * PI) < GAP + .05: continue
        p = Q.W(a, .07, -.68 - st.uniform(0, .06)); ps.append(stone_(p, (.24 * st.uniform(.8, 1.2), .17 * st.uniform(.8, 1.25), .19), st.random() * 9, seg=9, rows=4, moss=st.random() < .45, ry=-(a - 1.5 * PI)))
    return ps


SEC = [(-.30, 3.10), (-.42, 3.26), (-.52, 3.46), (-.53, 3.58), (-.46, 3.70), (-.30, 3.84), (-.02, 3.97), (.34, 3.98), (.70, 3.82), (1.0, 3.50), (1.12, 3.20), (1.0, 3.04), (.55, 3.05), (.0, 3.10)]


def cap_rim():
    """Şapkanın kesilmiş kenarı: üstü kırmızı benekli, iç eteği pileli solungaç; iki ucu mantar dilimi gibi."""
    ps = []; A = np.linspace(C0 - .004, C1 + .004, 58); W = lambda a, q: Q.W(a, q[1] + .035 * math.sin(a * 6.3 + 1) * (q[0] > -.4), -q[0] - .03 * math.sin(a * 5) * (q[0] > 0))
    skin = SEC[4:12]; cs = (0xffd9b8, 0xf4685a, 0xf75c52, 0xf4574f, 0xe94c47, 0xd9433f, 0xc93b3b, 0xe2b98a)
    ps.append(patch([[W(a, q) for a in A] for q in skin], [[_rgb(c) * (1 + .035 * math.sin(k * .9 + i)) for k in range(len(A))] for i, c in enumerate(cs)], (0, 1, 0)))
    ps.append(patch([[W(a, q) for a in A] for q in (SEC[2], SEC[3], SEC[4])], [[0xf3cfa6] * len(A), [0xfff0d8] * len(A), [0xffe3c8] * len(A)], (0, 0, 1)))  # et rengi dudak
    n = 104; rows, cc = [], []
    for q, w, c in ((SEC[0], .055, 0xf0c3a2), (SEC[1], .05, 0xffe0c2), (SEC[2], .018, 0xfff0dc)):  # solungaç pileleri
        rows.append([Q.W(C0 + (C1 - C0) * k / (2 * n), q[1], -q[0] - (w if k % 2 else -w * .4)) for k in range(2 * n + 1)]); cc.append([_rgb(c) * (1.0 if k % 2 else .80) for k in range(2 * n + 1)])
    g = patch(rows, cc, (0, 0, 1)); g['aci'] = 80; ps.append(g)
    ps.append(patch([[Q.W(a, 3.05, 0.02) for a in A], [Q.W(a, 3.10, .30) for a in A]], [[0xe2b98a] * len(A), [0xd8a688] * len(A)], (0, -1, 0)))
    def sm(P, n=4):
        out = []; m = len(P)
        for i in range(m):
            p0, p1, p2, p3 = (Vector(P[(i + j - 1) % m]) for j in range(4))
            for k in range(n): t = k / n; out.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
        return out
    out = sm(SEC); inn = sm([(-.36, 3.36), (-.44, 3.50), (-.36, 3.66), (-.22, 3.76), (.0, 3.865), (.33, 3.87), (.63, 3.73), (.88, 3.46), (.98, 3.24), (.60, 3.33), (.0, 3.35)])
    for a in (C0 - .004, C1 + .004):  # dilim kesiti: kırmızı kabuk, krem et, altta solungaç taraması
        for P_, c0, c1, z in ((out, 0xf4574f, 0xe2473f, .0), (inn, 0xfffaf0, 0xffecd4, .014)):
            pts = [Q.W(a, v.y, -v.x) + Vector((0, 0, z)) for v in P_]; f = fan(sum(pts, Vector()) / len(pts) + Vector((0, 0, .02)), pts, c0, c1, (0, 0, 1)); soften(f, lambda g: np.tile((0, .5, 1), (len(g), 1)), .8); ps.append(f)
        n = 26; X = [-.34 + 1.34 * k / n for k in range(n + 1)]; g = patch([[Q.W(a, y + .05 * smooth((x - .7) / .4) * -1 + (.05 if y < 3.2 and x < -.2 else 0), -x) + Vector((0, 0, .016 + (.03 if k % 2 else 0))) for k, x in enumerate(X)] for y in (3.095, 3.22, 3.34)], [[_rgb(c) * (1.04 if k % 2 else .80) for k in range(n + 1)] for c in (0xf0b896, 0xf7cdac, 0xffe6cc)], (0, 0, 1)); g['aci'] = 80; soften(g, lambda g: np.tile((0, .5, 1), (len(g), 1)), .6); ps.append(g)
    r = random.Random(8)
    for i in range(15):  # benekler, yüzeye oturan kabarık yastıklar
        a = C0 + .10 + (C1 - C0 - .2) * (i + .5) / 15 + r.uniform(-.03, .03); s = (.30, .17, .23)[i % 3]; u0 = (.10, .36, .22)[i % 3]
        f = lambda da, q: (lambda y: Q.W(a + da, y + .035 * math.sin((a + da) * 6.3 + 1), -q - .03 * math.sin(a * 5) * (q > 0)))(np.interp(q, [p[0] for p in SEC[4:11]], [p[1] for p in SEC[4:11]]))
        o = [f(s * CO(k * TAU / 14) / R, u0 + s * .86 * SI(k * TAU / 14)) + Vector((0, .012, 0)) for k in range(14)]; m = [f(s * .6 * CO(k * TAU / 14) / R, u0 + s * .5 * SI(k * TAU / 14)) + Vector((0, .05, 0)) for k in range(14)]
        ps.append(patch([o + [o[0]], m + [m[0]], [f(0, u0) + Vector((0, .065, 0))]], [[0xf3dcc6] * 15, [0xfffaf0] * 15, [0xffffff]], (0, 1, 0)))
    return ps


def timbers():
    ps = []
    for i, a in enumerate(POSTS):
        p = Q.W(a, 0, .10); ps.append(post(OAK if i % 2 else 0xc48a55, p.x, p.z, 0, 3.32, .125, .0, 9)); ps.append(lathe(OAK_D, [(.16, 0), (.165, .06), (.15, .14), (.11, .17)], (p.x, 0, p.z), seg=9))
        for s in (-1, 1):
            if C0 < a + s * .10 < C1: ps.append(beam(OAK_D, [Q.W(a + s * .012, 2.34, .12), Q.W(a + s * .045, 2.60, .13), Q.W(a + s * .10, 2.88, .16), Q.W(a + s * .125, 3.16, .20)], .085, .085, (-SI(a), 0, -CO(a))))
    return ps


def sprigs():
    """Sıvanın üstünde soluk yaprak baskısı."""
    ps = []; bad = [(a, y, (s + .28) / R, s + .26) for a, y, s in WINDOWS] + [(.68 * PI, 2.15, .13, .66), (.33 * PI, 1.75, .15, .75), (.586 * PI, 2.2, .05, .4), (.77 * PI, 1.9, .10, .75), (PI / 2, 1.8, .23, 1.2)] + [(p, 1.8, .04, 3) for p in POSTS]
    for j, y in enumerate((1.22, 1.62, 2.02, 2.42, 2.80)):
        n = 48
        for i in range(n):
            a = C0 - .03 * PI + (C1 - C0 + .06 * PI) * (i + .5 * (j % 2)) / n
            if y > top(a) - .3 or any(abs(a - b) < w and abs(y - c) < h for b, c, w, h in bad): continue
            t = (i + j) % 2; c = 0xc3dfba if t else 0xf6cdb0; q = []
            for k, (dx, dy, an) in enumerate(((0, .035, 0), (-.03, .0, .9), (.03, .0, -.9))):
                d = Vector((-SI(an), CO(an), 0)); s = Vector((d.y, -d.x, 0)); b = Vector((dx * .5, dy, .0)); q.append(patch([[b], [b + d * .035 - s * .017, b + d * .035 + s * .017], [b + d * .075]], [[c], [c] * 2, [_rgb(c) * 1.03]], (0, 0, 1)))
            q = join(q); soften(q, lambda g: np.tile((0, .3, 1), (len(g), 1)), 1); ps += Q.on([q], a, y, .036)
    return ps


def rug():
    """Örgü halı: iç içe halat halkaları."""
    ps = []; band = [(0x9fd8bd, 2), (0xfff3de, 1), (CORAL, 2), (0xfff3de, 1), (LILAC_L, 1), (0xfff3de, 1), (CORAL, 1)]; cs = [c for c, n in band for _ in range(n)]; n = len(cs); rx, rz = 1.92, 1.80; seg = 60
    ps.append(place(lathe(0xc98f86, [(0, .012), (1.0, .012), (1.0, 0)], seg=40), (0, 0, 1.0), scale=(rx - .03, 1, rz - .03)))
    for i, c in enumerate(cs):
        q0, q1 = i / n, (i + 1) / n; m = max(14, int(seg * (.35 + .65 * q1))); rows, cc = [], []
        for t, y in ((0.02, .018), (.26, .055), (.74, .055), (.98, .018)):
            q = q0 + (q1 - q0) * t; rows.append([(rx * q * CO(-k * TAU / m), y + .008 * math.sin(k * PI) * (y > .03), 1.0 + rz * q * SI(-k * TAU / m)) for k in range(m + 1)]); cc.append([_rgb(c) * ((1.05 if (k + int(t * 2)) % 2 else .90) if y > .03 else .72) for k in range(m + 1)])
        ps.append(patch(rows, cc, (0, 1, 0)))
    for k in range(44): a = -k * TAU / 44; p = Vector((rx * .985 * CO(a), .03, 1 + rz * .985 * SI(a))); ps.append(spindle(0xffe6d0, p, p + Vector((CO(a) * .13, -.010, SI(a) * .13)), .026, 4, .6))
    return ps


def stove(G):
    """Emaye soba; yerel yüzü +z. Ateşin alevi G listesine (ışıksız) gider."""
    T, TL, IR, IRD = 0x3f8f97, 0x62b3b4, 0x6b4a3a, 0x54382c; ps = []
    for s in (-1, 1):
        for z in (-.30, .30): ps.append(stem(IRD, [(s * .34, .26, z), (s * .44, .16, z * 1.3), (s * .42, .04, z * 1.35), (s * .47, .0, z * 1.5)], [.055, .045, .032, .05], 6, True))
    b = lathe(T, [(.40, .20), (.55, .26), (.63, .45), (.645, .70), (.60, .96), (.50, 1.12), (.46, 1.15)], seg=26); shade(b, lambda g: .84 + .34 * np.clip(g[:, 1] - .2, 0, 1)); blend(b, TL, lambda g: .55 * np.clip((g[:, 1] - .7) * 2, 0, 1)); ps.append(b)
    for y, q in ((.285, .565), (1.09, .535)): ps.append(ring(BRASS, (0, y, 0), q, .028, seg=26, tube=6))
    ps.append(lathe(IR, [(.44, 1.13), (.56, 1.15), (.58, 1.19), (.55, 1.225), (.0, 1.23)], seg=24)); ps += [ring(IRD, (x, 1.232, z), q, .016, seg=14, tube=4) for x, z, q in ((-.21, .12, .17), (.24, .14, .14))]
    # Kapak: kemerli demir çerçeve, arkasında ateş
    z = .615; o = arch_pts(.46, .47, 9); ps.append(beam(IR, [(x * 1.10, y + .43 + (.02 if y > 0 else -.02), z + .03 - .10 * (abs(x) / .3) ** 2) for x, y in o] + [(-.253, .41, z - .04)], .10, .10, (0, 0, 1)))
    G.append(at([fan((0, .58, z - .01), [(x, y + .43, z - .05) for x, y in o], 0xff9a3a, [mix(0xd9481c, 0xff7a24, y / .47) for x, y in o], (0, 0, 1))])[0])
    for x, h, w, c, dz in ((-.11, .25, .085, 0xffb23e, .0), (.11, .22, .08, 0xffb23e, .0), (0, .34, .12, 0xffc648, .006), (-.05, .19, .06, 0xfff0a8, .014), (.055, .16, .05, 0xfff0a8, .014), (0, .22, .06, 0xfffbe0, .02)):
        y0 = .455; G.append(fan((x, y0 + h * .3, z + dz + .012), [(x + w * u, y0 + h * v, z + dz + .008) for u, v in ((-.55, 0), (-1, .28), (-.62, .62), (-.12, 1), (.12, .74), (.62, .55), (1, .26), (.55, 0))], c, _rgb(c) * .97, (0, 0, 1)))
    for i, (x, y) in enumerate(((-.1, .465), (.1, .465))): ps.append(spindle(0x5e3a26, (x - .13, y, z + .03), (x + .13, y + .03 * (1 - 2 * i), z + .03), .038, 5, .5))
    for x in (-.115, 0, .115): ps.append(stem(IRD, [(x, .44, z + .055), (x, .88 - abs(x) * .5, z + .055)], .012, 4))
    ps += [stem(BRASS, [(.27, .60, z), (.30, .60, z + .07), (.30, .72, z + .07), (.27, .72, z)], .018, 5)]
    # Kül çekmecesi, havlu demiri
    ps += [plank(IR, (0, .315, .585), (.34, .10, .06), seed=3, bevel=.02), ball(BRASS, (0, .315, .63), .024, detail=1)]
    ps += [stem(BRASS, [(-.60, .92, .16), (-.70, .94, .24), (-.62, .94, .46), (-.44, .94, .60)], .018, 5)]
    ps.append(patch([[(-.72 + .24 * u, y, .27 + .28 * u + (.025 if u in (0, .5, 1) else 0) + .03) for u in (0, .25, .5, .75, 1)] for y in (.955, .74, .52)], [[CORAL, 0xffb0a8, CORAL, 0xffb0a8, CORAL], [0xf27d74, CORAL, 0xf27d74, CORAL, 0xf27d74], [0xfff0dc] * 5], (-.7, 0, .7), both=True))
    # Baca borusu: dirsekle duvara
    ps += [lathe(IR, [(.17, 1.22), (.17, 1.27), (.125, 1.30), (.125, 2.45)], (0, 0, -.26), seg=12), stem(IR, [(0, 2.42, -.26), (0, 2.62, -.30), (0, 2.74, -.45), (0, 2.77, -1.1)], .125, 12), ring(IRD, (0, 1.95, -.26), .128, .02, seg=12, tube=4), ring(IRD, (0, 2.77, -.94), .16, .035, (PI / 2, 0, 0), seg=14, tube=5)]
    for k in (.6, 0, -.6): ps.append(spindle(BRASS, (.12, 1.62, -.26), (.12 + .10 * CO(k), 1.62 + .1 * SI(k), -.20), .012, 3))
    # Bakır çaydanlık ve güveç
    k = lathe(0xd98a52, [(.11, 0), (.165, .02), (.185, .09), (.15, .17), (.08, .21), (.0, .215)], seg=16); shade(k, lambda g: .86 + 1.0 * np.clip(g[:, 1], 0, .2)); kt = [k, stem(0xc97a45, [(.14, .07, 0), (.24, .13, 0), (.28, .21, 0)], [.036, .026, .020], 6), stem(IRD, [(-.13, .16, 0), (-.12, .31, 0), (0, .36, 0), (.12, .31, 0), (.13, .16, 0)], .018, 5), ball(BRASS, (0, .235, 0), .027, detail=1)]
    ps += at(kt, (-.21, 1.245, .12), (0, -.5, 0), 1.05)
    ps += at([lathe(CORAL, [(.12, 0), (.155, .02), (.165, .12), (.175, .14), (.16, .155), (.0, .20)], seg=16), ball(SIVA_L, (0, .21, 0), .028, detail=1)] + [ball(CORAL, (s * .175, .11, 0), (.035, .022, .03), detail=1) for s in (-1, 1)], (.24, 1.245, .14), (0, .4, 0))
    return ps


def wood_pile():
    ps = []; r = random.Random(5)
    for j, n in enumerate((5, 4, 3)):
        for i in range(n):
            q = .098 * r.uniform(.88, 1.08); x = (i - (n - 1) / 2) * .205; y = .11 + j * .178; L = .46 * r.uniform(.9, 1.08); c = mix(OAK_D, TIMBER, r.random())
            ps.append(place(lathe(c, [(q * .96, 0), (q, .03), (q, L)], seg=9), (x, y, .06), (PI / 2, 0, 0))); ps.append(disc_((x, y, .06 + L), (0, 0, 1), q * .97, 0xf6d6a4, 0xe0b27c, 9, .9, .006)); ps.append(ring(0xd9a56c, (x, y, .068 + L), q * .5, .008, (PI / 2, 0, 0), seg=9, tube=3))
    for s in (-1, 1): ps.append(post(OAK, s * .58, .34, 0, .74, .045, seg=7))
    ps.append(plank(OAK_D, (0, .02, .3), (1.24, .05, .4), seed=2, bevel=.015)); return ps


def armchair():
    """Bilge'nin yaprak koltuğu: arkalığı dev yaprak, yanları kıvrık."""
    ps = []; G1, G2, G3 = 0x74c069, 0x9add7e, 0x4c9a50
    b = fuse([box(G1, (0, .36, -.02), (1.08, .34, .92), bevel=.13), ball(G2, (-.56, .56, .03), (.18, .25, .47)), ball(G2, (.56, .56, .03), (.18, .25, .47)), ball(G1, (-.57, .74, .30), (.15, .13, .18)), ball(G1, (.57, .74, .30), (.15, .13, .18))], .045, 4, 900); shade(b, lambda g: .80 + .26 * np.clip(g[:, 1], 0, .9)); ps.append(b)
    bk = ball(G1, detail=4); g = coords(bk); v = (g[:, 1] + 1) / 2; w = .70 * (np.clip(v + .10, 0, 1) ** .5) * np.clip(1.02 - v, 0, 1) ** .60 * 1.62; q = g[:, 0] / np.sqrt(np.maximum(1 - g[:, 1] ** 2, 1e-4))
    x = q * w; y = .42 + v * 1.42; z = -.40 + g[:, 2] * .135 + .34 * x ** 2 - .16 * v ** 2 + .10 * np.clip(v - .8, 0, 1) * 3 - .035 * np.exp(-(x / .05) ** 2) * (g[:, 2] > 0); set_coords(bk, np.stack([x, y, z], 1).astype(np.float32))
    blend(bk, G2, lambda g: np.clip((g[:, 1] - .7) * .9, 0, .85) * np.clip(.35 + np.abs(g[:, 0]) * 1.4, 0, 1)); blend(bk, G3, lambda g: np.clip(1 - (g[:, 1] - .4) * 2, 0, .5)); ps.append(bk)
    fz = lambda x, y: -.40 + .125 + .34 * x * x - .16 * ((y - .42) / 1.42) ** 2 + .30 * max((y - .42) / 1.42 - .8, 0)
    ps.append(stem(0xc9efa4, [(0, y, fz(0, y) - .01) for y in (.72, 1.0, 1.28, 1.52, 1.70)], [.030, .026, .020, .014, .006], 5))
    for s in (-1, 1):
        for y0, L in ((.86, .36), (1.10, .34), (1.33, .24)): ps.append(stem(0xb9e795, [(s * L * t, y0 + L * .55 * t ** 1.2, fz(s * L * t, y0 + L * .55 * t ** 1.2) + .002) for t in (.03, .5, 1)], [.017, .013, .004], 4))
    c = box(0xffe9d6, (0, .605, .10), (.84, .20, .76), bevel=.085, seg=3); wobble(c, .008, 5); shade(c, lambda g: .90 + .16 * np.clip((g[:, 1] - .5) * 5, 0, 1)); ps += [c, stem(CORAL, [(x * .425, .61, .10 + z * .385) for x, z in ((-1, -.8), (-1, .8), (-.8, 1), (.8, 1), (1, .8), (1, -.8))], .016, 5)]
    p = ball(LILAC, (0, 0, 0), (.21, .20, .075), detail=2); ps += at([p, ball(BUTTER, (0, 0, .073), .024, detail=1)], (-.27, .87, -.17), (-.25, .25, .3))
    # Kırkyama örtü: sağ kolda
    pr = [(.32, .70, 0), (.41, .765, 0), (.52, .835, 0), (.64, .815, 0), (.755, .70, 0), (.785, .53, 0), (.785, .36, 0)]; cs = (CORAL, BUTTER, MINT, LILAC_L, 0xfff6e6, 0x9fd3f2)
    for i in range(6):
        for j in range(4): z0, z1 = -.18 + j * .135, -.18 + (j + 1) * .135; A, B = Vector(pr[i]), Vector(pr[i + 1]); f = lambda p, z: p + Vector((0, .01, z)); k = cs[(i * 2 + j * 3) % 6]; ps.append(patch([[f(A, z0), f(A, z1)], [f((A + B) / 2 + Vector((.012, .012, 0)), z0), f((A + B) / 2 + Vector((.012, .012, 0)), z1)], [f(B, z0), f(B, z1)]], [[_rgb(k) * .94] * 2, [k] * 2, [_rgb(k) * .94] * 2], (.5, 1, 0) if i < 4 else (1, .1, 0), both=True))
    for s in (-1, 1):
        for z in (-.34, .34): ps.append(lathe(OAK_D, [(.045, 0), (.06, .09), (.07, .22)], (s * .42, 0, z), seg=8))
    return ps


def knitting():
    ps = basket(.27, .30, handle=False) + yarn((-.09, .36, .03), .135, 0xff8fa3) + yarn((.11, .34, .08), .115, 0x8fd3ff) + yarn((.03, .34, -.12), .115, BUTTER)
    for s in (-1, 1): ps += [stem(0xe9c79a, [(s * .02, .33, 0), (s * .19, .74, -.06)], .012, 4), ball(CORAL, (s * .195, .755, -.062), .026, detail=1)]
    cs = (CORAL, 0xfff6e6, MINT); pr = [(.02, .43, .10), (.14, .42, .22), (.24, .33, .29), (.285, .18, .33), (.31, .06, .37), (.40, .022, .48), (.55, .020, .62), (.70, .02, .72)]
    for i in range(7):  # sarkan atkı
        A, B = Vector(pr[i]), Vector(pr[i + 1]); d = (B - A).normalized(); s = d.cross(Vector((0, 1, 0))); s = s.normalized() * .10; ps.append(patch([[A - s, A + Vector((0, .012, .006)), A + s], [B - s, B + Vector((0, .012, .006)), B + s]], [[_rgb(cs[i % 3]) * .95] * 3, [cs[i % 3]] * 3], (.5, 1, .8), both=True))
    return ps


def tea_table():
    ps = [lathe(OAK, [(0, .72), (.74, .72), (.83, .745), (.86, .79), (.84, .83), (.78, .842), (0, .842)], seg=30), lathe(OAK_D, [(.30, .0), (.24, .05), (.12, .11), (.095, .30), (.13, .48), (.10, .60), (.20, .72)], seg=14)]; shade(ps[0], lambda g: 1 + .05 * np.sin(np.hypot(g[:, 0], g[:, 2]) * 30))
    for k in range(3): a = k * TAU / 3 + .5; ps.append(beam(OAK_D, [pol(a, .05, .16), pol(a, .26, .12), pol(a, .44, .04), pol(a, .50, .025)], .10, .085, (-SI(a), 0, CO(a))))
    n = 48; ps.append(fan((0, .858, 0), [pol(-k * TAU / n, .70 + .045 * abs(math.sin(k * PI / 4)), .848) for k in range(n)], CORAL, _rgb(CORAL) * .95, (0, 1, 0))); ps.append(fan((0, .864, 0), [pol(-k * TAU / n, .63 + .045 * abs(math.sin(k * PI / 4)), .854) for k in range(n)], 0xfffaf0, 0xfff0dc, (0, 1, 0)))
    ps += at(teapot(s=1.12), (.02, .862, -.02), (0, -.45, 0)); ps += at(cup(0xffc4dd), (.44, .862, .24), (0, .6, 0)); ps += at(cup(0xbfe6f7), (-.34, .862, -.42), (0, 2.4, 0))
    ps.append(lathe(0xffffff, [(0, .012), (.12, .012), (.19, .04), (.195, .03), (.10, 0)], (.18, .862, -.46), seg=18))
    for k, (x, z) in enumerate(((-.07, .02), (.06, .05), (.02, -.07), (.0, .01))): ps.append(lathe((0xe0a45e, 0xd9985a)[k % 2], [(.0, .04), (.045, .034), (.062, .015), (.055, 0)], (.18 + x, .878 + (.034 if k == 3 else 0), -.46 + z), (.1 * x, 0, .1), seg=9)); ps += [disc_((.18 + x + .022 * CO(q * 2.1), .92 + (.034 if k == 3 else 0), -.46 + z + .022 * SI(q * 2.1)), (0, 1, 0), .010, 0x7a4630, 0x7a4630, 5, .6, .003) for q in range(3)]
    # Teraryum tabanı (cam kubbe koddan): r .26, merkez (-.2, .86, .38)
    x, z = -.2, .38; ps += [lathe(OAK_D, [(0, .862), (.27, .862), (.285, .88), (.275, .90), (.255, .905)], (x, 0, z), seg=18), disc_up((x, .905, z), .255, 0x86c26a, 0x5b8f45, 12, .035)]
    ps += at(_shroom(0, 0, .46, 0xc9a7ff, (.08, -.06), 10, 5, 1, 6), (x - .05, .92, z)); ps += at(_shroom(0, 0, .32, 0xff8a5c, (0, .16), 9, 4, 2, 6), (x + .09, .92, z - .05)); ps += [stone_((x + .07, .93, z + .10), (.045, .03, .035), 2, seg=7, rows=3)] + [leaf(LEAFS[k % 3], (x + .15 * CO(k * 1.3), .945, z + .15 * SI(k * 1.3)), (CO(k * 1.3), 1, SI(k * 1.3)), .07, .6, .3, k) for k in range(6)]
    return ps


def counter(G):
    """Mutfak: duvara oturan kavisli tezgâh, meyve, evye, ekmek, kavanozlar; üstünde bakır tavalar."""
    ps = []; A = [(.643 + .036 * i) * PI for i in range(5)]; h = .86
    for i, a in enumerate(A):
        k = [box(SIVA_L, (0, h / 2 + .02, .30), (.655, h - .04, .56), bevel=.03, seg=1), plank(OAK_D, (0, .05, .54), (.65, .10, .06), seed=i, bevel=.012)]
        if i == 1:  # evye altı: çizgili perde
            m = 25; k.append(patch([[(-.27 + .54 * u / (m - 1), y, .60 + .016 * math.sin(u * PI / 2)) for u in range(m)] for y in (.76, .42, .12)], [[(_rgb(CORAL) if (u // 2) % 2 else _rgb(0xfff6e6)) * q for u in range(m)] for q in (.95, 1, .9)], (0, 0, 1))); k.append(stem(BRASS, [(-.30, .765, .605), (.30, .765, .605)], .014, 5))
        elif i == 3:
            for y in (.24, .47, .69): k += [plank(MINT_L, (0, y, .595), (.56, .195, .04), seed=y, bevel=.018, tip=0), ball(BRASS, (0, y, .63), .024, detail=1)]
        else:
            k += [plank(MINT_L, (0, .45, .595), (.56, .66, .04), seed=i, bevel=.022, tip=0), plank(SIVA_L, (0, .45, .618), (.40, .48, .022), seed=i, bevel=.012, tip=0), ball(BRASS, (.225 if i % 2 == 0 else -.225, .47, .635), .024, detail=1)]
            s = .075; k.append(fan((0, .47, .640), [(s * q * 1.0, .47 + s * p, .634) for q, p in ((0, -1.05), (.62, -.42), (1, .22), (.86, .72), (.42, .82), (0, .46), (-.42, .82), (-.86, .72), (-1, .22), (-.62, -.42))], 0xff9c93, CORAL, (0, 0, 1)))
        ps += Q.on(k, a)
    a0, a1 = .623 * PI, .807 * PI; T = [a0 + (a1 - a0) * k / 14 for k in range(15)]; pr = ((.66, .845), (.70, .86), (.71, .90), (.685, .935), (.06, .935))
    ps.append(patch([[Q.W(a, y, d) for a in T] for d, y in pr], [[_rgb(c) * (1 + .05 * math.sin(k * 1.7)) for k in range(15)] for c in (OAK_D, OAK, OAK, OAK_L, OAK_L)], (0, 1, .3)))
    # Üstündekiler
    y = .935; k = [lathe(0x7fc4e8, [(.10, 0), (.16, .02), (.235, .10), (.25, .11), (.235, .12), (.16, .05)], seg=16)]
    for i in range(6): a = i * 2.4; k += at(apple((0xf5493f, 0xffb23e, 0x9ccf5a)[i % 3], .92, i), tuple(pol(a, .115 if i < 5 else 0, .13 if i < 5 else .23)))
    ps += Q.on(k, A[0], y, .36)
    k = [lathe(0xf4f7fa, [(.255, 0), (.265, .035), (.245, .045), (.20, -.02), (.0, -.05)], seg=20), disc_up((0, .002, 0), .225, 0xbfeaf7, 0x8fd0ea, 12, .0), stem(BRASS, [(0, .0, -.24), (0, .30, -.24), (0, .37, -.16), (0, .33, -.07), (0, .28, -.06)], [.026, .022, .022, .022, .020], 7), ball(CORAL, (-.09, .06, -.24), .032, detail=1), ball(0x8fd3ff, (.09, .06, -.24), .032, detail=1)]; ps += Q.on(at(k, scale=(1.05, 1, .95)), A[1], y, .36)
    k = [plank(OAK_D, (0, .018, 0), (.56, .036, .34), seed=3, bevel=.014)] + at(loaf(L=.40, r=.12), (-.02, .036, -.03), (0, .25, 0)) + at([lathe(0xf3cf94, [(0, .0), (.10, .0), (.105, .02), (.09, .035), (0, .036)], seg=10)], (.19, .036, .08), (0, 0, .0)); ps += Q.on(k, A[2], y, .36, turn=.1)
    for i, (c, h_, r_) in enumerate(((0xf5b83d, .27, .105), (0xe8344f, .30, .11), (0xa98be0, .24, .10))): ps += Q.on(jar(c, (0xfff6e6, 0xffd45c, 0xffc4dd)[i], h_, r_), A[3], y, .22 + .10 * (i == 1), dx=(i - 1) * .235)
    ps += Q.on(at(cabbage_(.92, 1), (-.10, 0, -.05)) + at(carrot_(.95, 2), (.16, .075, .08), (0, .5, 0)) + at(carrot_(.85, 5), (.22, .07, .0), (0, .8, 0)), A[4], y, .36)
    # Bakır tavalar ve sarımsak, ray üstünde
    a = .765 * PI; q = [stem(0x6b4a3a, [(-.86, 0, .12), (.86, 0, .12)], .022, 6)] + [stem(0x6b4a3a, [(x, .0, .0), (x, .02, .09), (x, 0, .12)], .022, 5) for x in (-.8, .8)]
    q += at(pan(.185), (-.62, -.03, .12)) + at(pan(.145, 0xc97a45, L=.24), (-.20, -.03, .12)) + at(garlic(), (.66, -.02, .08)) + at([stem(0xe9c79a, [(0, 0, .02), (0, -.42, .03)], [.012, .018], 5), ball(0xe9c79a, (0, -.50, .035), (.062, .095, .022), detail=2)], (.36, -.03, .12)) + at([stem(0x9fb0c0, [(0, 0, .02), (0, -.40, .02)], .012, 5), lathe(0xb9c8d6, [(0, 0), (.06, .02), (.085, .075), (.09, .07), (.07, .0), (.0, -.02)], (0, -.45, .05), (.9, 0, 0), seg=10)], (.14, -.03, .12))
    ps += Q.on(q, a, 2.22, .05); return ps


def potting():
    """Nine'nin saksı tezgâhı; yerel yüzü +z, üstü y=.91."""
    ps = [plank(OAK, (0, .88, z), (1.80, .065, .225), seed=z, bevel=.022, seg=2) for z in (-.235, .0, .235)] + [plank(OAK_D, (0, .79, .30), (1.66, .12, .06), seed=4, bevel=.02), plank(OAK, (0, .27, .0), (1.60, .05, .58), seed=5, bevel=.018)]
    for x in (-.78, .78):
        for z in (-.27, .27): ps.append(post(OAK_D, x, z, 0, .86, .05, seg=8))
    ps += at(watering_can(), (.60, .915, .02), (0, .35, 0), 1.0)
    for i in range(3): ps += at(pot(.105, .17, (TERRA, 0xffc79a, TERRA)[i]) + at([blade(0x7acb62, 0xb9ea86, [(0, 0, 0), (s * .05, .10, 0), (s * .12, .13, .0)], [.03, .045, 0], .2) for s in (-1, 1)] + [stem(0x7acb62, [(0, 0, 0), (0, .08, 0)], .012, 4)], (0, .14, 0), (0, i * 1.1, 0)), (-.70 + i * .29, .915, .12 - .05 * (i % 2)))
    s = ball(0x7a4c2f, (.18, .92, .08), (.19, .085, .15), detail=2); wobble(s, .01, 14); ps += [s] + at([stem(OAK_L, [(0, 0, 0), (.0, 0, .12)], .02, 5), lathe(0xc6d0da, [(0, .0), (.045, .02), (.05, .12), (0, .20)], (0, -.0, -.0), (-PI / 2, 0, 0), (1, 1, .35), seg=8)], (.24, 1.00, .16), (.5, .5, 0))
    for i, (x, c) in enumerate(((-.62, CORAL), (-.42, BUTTER), (-.22, LILAC_L))): ps += at([plank(c, (0, .10, 0), (.15, .20, .014), seed=i, bevel=.006, tip=0), brick(0xfffaf0, (0, .11, .009), (.105, .10, .003))] + blossom((0, .115, .014), .036, (0xff8fb8, 0xffb23e, 0x8fd3ff)[i], 0xffcf3a, (0, 0, 1)), (x, .912, -.24), (-.18, .1 * (i - 1), 0))
    for i, (x, z, n) in enumerate(((-.50, .05, 3), (-.18, .0, 2))):
        for k in range(n): ps += at(pot(.13, .16, (TERRA, TERRA_D)[k % 2], False, 11), (x, .295 + k * .055, z), (0, k, .02 * k))
    ps += at(sack(lying=False, seed=2), (.42, .0, .22), (0, -.2, 0), .82); return ps


def pantry():
    """Raf: reçeller, kitaplar, çay kutuları."""
    lo, hi = shelf(1.6, .36), shelf(1.6, .34)
    for i, (c, l) in enumerate(((0xe8344f, 0xfff6e6), (0xf5b83d, CORAL), (0x8fcf6a, 0xfff6e6))): lo += at(jar(c, l, .30 - .03 * (i == 1), .115), (-.62 + i * .25, 0, .18))
    for i, (h, w, c) in enumerate(((.27, .06, 0xf4675c), (.24, .05, 0x5aa8ff), (.29, .07, 0x74b79a), (.25, .055, 0xffc93c), (.26, .06, 0xa98be0))): lo += at(book(h, w, .19, c), (.17 + i * .068, 0, .17), (0, 0, -.16 if i == 4 else 0))
    lo += at(plant('kaktus', 1.1), (.67, .13, .18)) + at(pot(.09, .15, 0x7fc4e8), (.67, 0, .18))
    for i, (c, h) in enumerate(((0x7fc4e8, .24), (CORAL, .20), (BUTTER, .27))): hi += at([lathe(c, [(.085, 0), (.095, .01), (.095, h * .75), (.10, h * .76), (.10, h * .97), (.07, h), (0, h)], seg=14), lathe(0xfff6e6, [(.0958, h * .2), (.098, h * .24), (.098, h * .56), (.0958, h * .6)], seg=14)], (-.66 + i * .22, 0, .17))
    hi += at(_shroom(0, 0, .52, 0xf4574f, (0, .04), 12, 6, 3, 8), (.06, 0, .17)) + at(cup(0xffffff, saucer=False, r=.08), (.29, 0, .20), (0, -.6, 0)) + at(pot(.11, .16, TERRA) + at(plant('sarkan', 1, 4), (0, .14, 0)), (.60, 0, .19))
    return at(lo, (0, 1.39, 0)) + at(hi, (0, 2.19, 0))


def window_seat():
    """Sağ pencerenin altında minderli sandık."""
    ps = [box(MINT_L, (0, .20, .27), (1.50, .38, .52), bevel=.035, seg=2), plank(OAK, (0, .41, .28), (1.58, .06, .58), seed=2, bevel=.024, seg=2), plank(OAK_D, (0, .05, .53), (1.46, .09, .05), seed=2, bevel=.012)] + [plank(SIVA_L, (x, .21, .535), (.60, .22, .02), seed=x, bevel=.012, tip=0) for x in (-.36, .36)] + [ball(BRASS, (x, .21, .555), .024, detail=1) for x in (-.36, .36)]
    c = box(LILAC_L, (0, .50, .28), (1.44, .15, .50), bevel=.065, seg=3); wobble(c, .007, 6); ps.append(c)
    for x, q, m in ((-.48, CORAL, 0xfff6e6), (.50, BUTTER, 0xffffff)):
        p = box(q, (0, 0, 0), (.40, .36, .15), bevel=.07, seg=3); ps += at([p] + [disc_((dx, dy, .075), (0, 0, 1), .030, m, m, 7, .7, .006) for dx, dy in ((0, 0), (-.09, .08), (.09, .08), (-.09, -.08), (.09, -.08))], (x, .73, .13), (-.32, -.15 * (1 if x > 0 else -1), .06))
    ps += at(book(.24, .05, .18, 0x74b79a), (.12, .605, .34), (0, .5, PI / 2)); return ps


def clock():
    """Papatya saat; yerel yüzü +z, merkez."""
    ps = []; r = .20
    for k in range(10): a = k * TAU / 10; d = Vector((CO(a), SI(a), 0)); ps.append(pad(0xff8fae, 0xffc4d6, [d * r * .7 + Vector((0, 0, .03)), d * r * 1.2 + Vector((0, 0, .05)), d * r * 1.65 + Vector((0, 0, .035)), d * r * 1.78 + Vector((0, 0, .03))], [.05, .068, .05, 0], .22, side=(-SI(a), CO(a), 0))); soften(ps[-1], lambda g: np.tile((0, .5, 1), (len(g), 1)), .8)
    ps += [lathe(0xffcf4a, [(0, .075), (r * .8, .07), (r * .98, .045), (r, .0)], (0, 0, .02), (PI / 2, 0, 0), seg=20), ring(0xe0a030, (0, 0, .06), r * .96, .018, (PI / 2, 0, 0), seg=20, tube=5)]
    for a, l, w in ((.9, .10, .022), (2.35, .145, .016)): ps.append(beam(0x54382c, [(0, 0, .105), (CO(a) * l, SI(a) * l, .105)], w, .010, (-SI(a), CO(a), 0)))
    ps.append(ball(0x54382c, (0, 0, .105), .018, detail=1)); ps += [disc_((CO(k * PI / 2) * r * .74, SI(k * PI / 2) * r * .74, .092), (0, 0, 1), .014, 0x8a5636, 0x8a5636, 6, .7, .004) for k in range(4)]
    for x, L in ((-.06, .52), (.07, .66)): ps += [stem(0x6b4a3a, [(x, -.16, .03), (x, -L, .03)], .007, 3), spindle(0xa86f45, (x, -L + .02, .03), (x, -L - .11, .03), .030, 6, .4, 0xe2b077)]
    return ps


def photo_frame():
    """Fotoğraf düzlemi 1.04 x .82 (duvardan .21 içeride): çerçeve onu sarar."""
    ps = [brick(0x8a5636, (0, 0, .10), (1.14, .92, .16))]; w, h, t = .52, .41, .10
    for s in (-1, 1): ps += [plank(OAK, (0, s * (h + t * .42), .19), (2 * w + 2 * t, t, .11), seed=s, bevel=.028, seg=2), plank(OAK, (s * (w + t * .42), 0, .19), (t, 2 * h, .108), seed=s + 3, bevel=.028, seg=2)]
    for x, y in ((-1, 1), (1, -1)): ps += blossom((x * .57, y * .45, .262), .075, 0xffffff, 0xffcf3a, (0, .1, 1), 6) + blossom((x * .44, y * .475, .258), .05, 0xff9ec7, 0xffcf3a, (0, .1, 1)); ps += [leaf(LEAFS[k], (x * (.50 - .1 * k), y * (.46 + .01 * k), .25), (0, .2, 1), .13, .5, .2, 1.5 * k) for k in range(2)]
    return ps


def bed_box(kind, seed=0):
    """Sera yatağı 1.9 x .9, y .7; yerel yüzü +z."""
    r = random.Random(seed); ps = []
    for j in range(2):
        y = .19 + j * .29; ps += [plank(mix(OAK, OAK_L, r.random()), (0, y, .42), (1.80, .275, .08), seed=j + seed, bevel=.026, seg=2), plank(OAK_D, (0, y, -.42), (1.80, .275, .06), seed=j, bevel=.02)] + [plank(mix(OAK, OAK_L, r.random()), (s * .91, y, 0), (.08, .275, .80), seed=j + s, bevel=.026) for s in (-1, 1)]
    for x in (-.92, .92): ps.append(post(OAK_D, x, .43, 0, .78, .075, seg=8)); ps.append(post(OAK_D, x, -.41, 0, .78, .07, seg=8))
    n, m = 12, 5; ps.append(patch([[(-.90 + 1.8 * i / n, .60 + .045 * math.sin(i * 2.1 + j * 1.7 + seed) + .03 * math.sin(j * PI / m), -.40 + .80 * j / m) for i in range(n + 1)] for j in range(m + 1)], [[mix(0x7a4c2f, 0x94623f, .5 + .5 * math.sin(i * 1.9 + j * 2.7)) for i in range(n + 1)] for j in range(m + 1)], (0, 1, 0)))
    if kind == 0:
        for x in (-.62, 0, .62): ps += at(tomato(seed + int(x * 9)), (x, .60, -.10))
        for x in (-.31, .31): ps += at(lettuce(seed + 2), (x, .60, .16), scale=.86)
        for x in (-.80, .80): ps += at(posy((0, 0, 0), (0xffb23e, 0xffd45c), 3, .10, .055, seed), (x, .60, .27))
    else:
        for i, x in enumerate((-.66, -.22)): ps += at(lettuce(i, (0x7fc866, 0xd6f3a4) if i else (0xa06bb0, 0xe0b3dd)), (x, .60, -.08), scale=.98)
        for i, x in enumerate((.28, .70)):
            for k in range(9): a = k * 2.4; ps.append(leaf(LEAFS[k % 3], (x + .15 * CO(a) * math.sqrt(k / 9), .70 + .05 * (1 - k / 9), .02 + .15 * SI(a) * math.sqrt(k / 9)), (CO(a) * .8, 1, SI(a) * .8), .20, .8, .3, r.random() * 6))
            for k in range(3): ps += [stem(0x8ed977, [(x + (k - 1) * .13, .72, .15), (x + (k - 1) * .15, .74, .40), (x + (k - 1) * .16, .62, .515)], .010, 3)]; from crops import berry; ps += berry((x + (k - 1) * .16, .53 - .05 * (k % 2), .53), -PI / 2, .82, .55)
            ps += blossom((x + .10, .80, .12), .055, 0xffffff, 0xffcf3a, (.2, 1, .5))
        for k in range(14): a = k * 2.4; q = .13 * math.sqrt(k / 14); ps.append(leaf((0x5aa84f, 0x7fca62)[k % 2], (-.02 + q * CO(a), .70 + .10 * (1 - k / 14), .20 + q * SI(a)), (CO(a) * .6, 1, SI(a) * .6), .12, .62, .3, k))
    # Küçük tahta etiketler (yazısız)
    for x in (-.45, .45): ps += at([plank(OAK_L, (0, .17, 0), (.17, .12, .022), seed=x, bevel=.01), stem(OAK, [(0, 0, -.012), (0, .15, -.012)], .013, 4)], (x, .60, .33), (-.25, 0, 0))
    return ps


def tomato(seed=0):
    r = random.Random(seed); ps = [stem(OAK_L, [(0, 0, -.05), (.01, 1.12, -.05)], .021, 5, True), stem(0x5cb452, [(0, 0, 0), (.05, .30, .01), (-.03, .62, 0), (.02, .92, 0)], [.024, .02, .016, .01], 5)]
    for i in range(13): a = i * 2.4 + seed; y = .16 + i * .063; q = .16 * (1.15 - y * .6); ps.append(leaf(LEAFS[i % 3], pol(a, q, y), (CO(a) * .6, 1, SI(a) * .6), .25 - .07 * y, .66, .35, PI / 2 * 0 + a * 0 + r.random() * 6))
    for i in range(6):
        a = PI / 2 + (i - 2.5) * .62; y = .26 + .12 * i % .62; p = pol(a, .17, y); c = (0xf5493f, 0xf5493f, 0xff8a3a, 0xf5493f, 0xb9d85a, 0xf5493f)[i]; t = ball(c, p, (.074, .066, .074), detail=2); blend(t, 0xffa27a, lambda g: np.clip((g[:, 1] - y) * 9, 0, .4)); ps.append(t)
        ps.append(fan(p + Vector((0, .072, 0)), [p + pol(-k * TAU / 10, .058 if k % 2 == 0 else .02, .066 if k % 2 else .056) for k in range(10)], 0x6fbf55, 0x4a9e4c, (0, 1, 0)))
    for y in (.40, .78): ps.append(ring(ROPE, (0, y, -.02), .036, .009, seg=7, tube=3))
    return ps


def lettuce(seed=0, cs=(0x7fc866, 0xd6f3a4)):
    ps = []
    for l, (n, r0, L, w, e0, e1, y0) in enumerate(((7, .05, .25, .115, .45, .60, .0), (6, .035, .22, .10, .95, 1.05, .02), (4, .02, .17, .075, 1.3, 1.25, .04))):
        for i in range(n): ps.append(cab_leaf(mix(cs[0], cs[1], l * .25), mix(cs[1], 0xffffff, .12 * l), 0xf0fbd8, TAU * (i + .5 * l) / n + seed, r0, L, w, e0, e1, y0, .035, 2, ph=i * 1.7))
    return ps


def trellis():
    """Sera duvarındaki çıta kafes ve tırmanan sarmaşık."""
    ps = []
    for i in range(5): ps.append(plank(SIVA_L, ((i - 2) * .36, .85, .05), (.05, 1.7, .035), seed=i, bevel=.01))
    for j in range(5): ps.append(plank(SIVA_L, (0, .10 + j * .38, .08), (1.62, .05, .035), seed=j, bevel=.01))
    for k, pts in enumerate((((-.6, 0, .1), (-.42, .5, .12), (-.66, 1.0, .12), (-.3, 1.5, .12), (.05, 1.72, .12)), ((.55, 0, .1), (.68, .5, .12), (.30, .9, .12), (.55, 1.35, .12), (.30, 1.7, .12)), ((.0, 0, .1), (-.1, .4, .12), (.12, .8, .12), (-.08, 1.2, .12)))): ps += ivy(pts, 26, .15, k + 3, (0, .15, 1))
    r = random.Random(4)
    for i in range(11): ps += blossom((r.uniform(-.65, .65), .2 + i * .14, .19), .075 if i % 2 else .06, (0xff9ec7, 0xffffff, LILAC_L)[i % 3], 0xffcf3a, (r.uniform(-.3, .3), .3, 1))
    return ps


def monstera():
    """Koca yapraklı saksı bitkisi (~1.75)."""
    r = random.Random(1); ps = at(pot(.42, .62, TERRA, seg=20), (0, 0, 0)) + [ring(0xf4b08c, (0, .30, 0), .335, .022, seg=20, tube=4)]
    for i in range(11):
        a = i * 2.4 + .4; q = .20 + .42 * ((i * .37) % 1) + .12 * (i < 5); h = 1.62 - .085 * i; b, m, t = pol(a, .06, .54), pol(a, q * .45, h * .72), pol(a, q, h); ps.append(stem(0x6fbf55, [b, m, t], [.026, .020, .014], 5)); S = .44 - .013 * i
        # Yırtmaçlı yaprak: orta damardan iki kanat
        d = (Vector((CO(a), -.30 - .02 * i, SI(a)))).normalized(); s = d.cross(Vector((0, 1, 0))).normalized(); nr = s.cross(d); nr = -nr if nr.y < 0 else nr; o = []; cc = []; c = mix(0x4fae52, 0x8ed977, r.random() * .7)
        for sg in (1, -1):
            seq = [(-.18, .10), (-.12, .42), (.12, .60), (.20, .34), (.32, .60), (.52, .54), (.56, .28), (.68, .42), (.88, .28), (1.0, .0)]
            for u, v in (seq if sg == 1 else seq[::-1][1:]): o.append(t + d * (u * S * 1.05) + s * sg * v * S - nr * (.42 * v * v * S + .25 * max(u, 0) ** 2 * S)); cc.append(c * (1.0 if v < .4 else 1.10))
        f = fan(t + d * S * .30 + nr * .012, o, _rgb(0xb9ea9a) * .9, cc, nr, both=True); soften(f, lambda g: np.tile(tuple(nr), (len(g), 1)), .55); ps.append(f)
    return ps


def lemon_tree():
    ps = at(pot(.36, .54, 0x7fc4e8, seg=20)) + [ring(0xfff6e6, (0, .26, 0), .285, .02, seg=20, tube=4), stem(0x9a6a48, [(0, .45, 0), (.03, .72, 0), (-.01, .98, 0)], [.05, .042, .035], 7)]; r = random.Random(6)
    core = fuse([ball(0x4a9e4c, (0, 1.18, 0), (.36, .33, .35)), ball(0x5cb452, (.20, 1.05, .10), (.22, .20, .22)), ball(0x5cb452, (-.20, 1.08, .08), (.23, .21, .22)), ball(0x5cb452, (.02, 1.42, 0), (.23, .19, .22))], .05, 3, 260); shade(core, lambda g: .62 + .42 * np.clip((g[:, 1] - .85) / .7, 0, 1)); ps.append(core); C = np.array((0, 1.15, 0))
    vs = coords(core); r.shuffle(idx := list(range(len(vs))))
    for i in idx[:74]: v = Vector(vs[i]); n = (v - Vector(C)).normalized(); o = leaf(mix(LEAFS[i % 3], 0x9ade6c, np.clip((v.y - 1.0) * .9, 0, .6)), v + n * .02, n + Vector((0, .5, 0)), .20, .52, .3, r.random() * 6); soften(o, lambda g: g - C, .55); ps.append(o)
    for k, (a, y, q) in enumerate(((1.2, 1.02, .37), (2.2, 1.12, .38), (.5, 1.20, .38), (1.7, 1.36, .30), (2.9, 1.30, .33))): p = pol(a, q, y); l = lathe(0xffd93b, [(0, -.10), (.028, -.082), (.066, -.02), (.062, .035), (.02, .075), (0, .08)], tuple(p), (.15, 0, .2 * CO(a)), seg=9); blend(l, 0xfff0a0, lambda g: np.clip((g[:, 1] - y) * 8, 0, .5)); ps.append(l)
    for k, (a, y) in enumerate(((1.0, 1.42), (2.0, .98), (2.5, 1.45))): ps += blossom(pol(a, .35 if y < 1.4 else .25, y), .055, 0xffffff, 0xffcf3a, (CO(a), .6, SI(a)))
    return ps


def small_pot(c, kind, seed=0):
    ps = at(pot(.25, .38, c, seg=16)) + [ring(mix(c, 0xffffff, .5), (0, .19, 0), .195, .016, seg=16, tube=4)]
    if kind == 'lale':
        for k in range(7): a = k * 2.4 + seed; q = .15 * math.sqrt(k / 7); b, t = pol(a, q * .5, .32), pol(a, q * 1.35, .72 + .10 * ((k * .6) % 1)); ps += [stem(0x5cb452, [b, t], [.017, .013], 4)]; c1 = (0xff8fb8, 0xffc4dc, 0xff6b8f)[k % 3]; ps.append(lathe(c1, [(0, -.03), (.055, -.01), (.072, .05), (.060, .11), (.035, .095), (0, .08)], tuple(t), (.2 * SI(a), 0, -.2 * CO(a)), seg=8))
        for k in range(9): a = k * TAU / 9 + .2; ps.append(blade(0x4a9e4c, 0x9ade7c, [pol(a, .10, .32), pol(a, .17, .52), pol(a, .30, .60)], [.035, .042, 0], .25))
    else: ps += posy((0, .34, 0), (0xffffff, 0xffffff, 0xffe9a8), 9, .22, .085, seed)
    return ps


def lamp(G):
    """Büyük mantar lamba: başlığı ışıksız listede, içten yanar gibi boyanır."""
    st = lathe(0xfff3dc, [(.36, 0), (.33, .05), (.255, .25), (.215, .60), (.235, .92), (.20, 1.0)], seg=16); blend(st, 0xffc56e, lambda g: np.clip((g[:, 1] - .35) * 1.3, 0, .75)); ps = [st, lathe(0xffe0a0, [(.20, .72), (.33, .74), (.36, .70), (.30, .66)], seg=16)]
    for k in range(3): a = k * 2.2 + .6; ps += _shroom(.44 * CO(a), .44 * SI(a), .42 + .12 * (k == 1), (0xff8a5c, 0xc9a7ff, 0xf4574f)[k], (.1 * SI(a), -.1 * CO(a)), 10, 5, k, 6)
    pr = [(0, 1.62), (.22, 1.595), (.46, 1.48), (.65, 1.28), (.745, 1.06), (.735, .955), (.66, .93), (.42, 1.0)]; cp = lathe(0xffb347, pr, seg=26); g = coords(cp); t = np.clip((g[:, 1] - .93) / .69, 0, 1)[:, None]; side = .92 + .08 * np.clip(g[:, 2:3] / .7 + g[:, 0:1] * -.3, -1, 1)
    col = np.where(t < .25, lin(0xffe9a0) * (1 - t * 4) + lin(0xffbf52) * t * 4, np.where(t < .7, lin(0xffbf52) * (1 - (t - .25) / .45) + lin(0xff9e3f) * (t - .25) / .45, lin(0xff9e3f) * (1 - (t - .7) / .3) + lin(0xffa94a) * (t - .7) / .3)); cc = colors(cp); cc[:, :3] = col * side; set_colors(cp, cc); G.append(cp)
    for k in range(11): a = k * 2.4; q = (.0, .30, .55, .66)[0 if k == 0 else 1 + k % 3]; y = float(np.interp(q, [p[0] for p in pr[:5]], [p[1] for p in pr[:5]])); u = Vector((CO(a) * q * 1.3, .55, SI(a) * q * 1.3)).normalized(); G.append(disc_(pol(a, q, y) + u * .004, u, (.10, .085, .07, .095)[k % 4], 0xfffbe6, 0xffedb8, 11, .7, .012))
    return ps


def fairy(G):
    """Direkler arasında sarkan peri ışıkları."""
    ps = []; P = [C0 + .03] + [p for p in POSTS[1:-1]] + [C1 - .03]; cs = (0xfff3a0, 0xffc4dd, 0xc8f2ff, 0xd8ffb0)
    f = lambda a: 3.0; k = 0
    for a0, a1 in zip(P, P[1:]):
        L = (a1 - a0) * R; n = max(2, round(L / .62)); y = lambda t: 2.98 - 4 * t * (1 - t) * (.12 + .06 * L); ps.append(stem(0x5b7a3c, [Q.W(a0 + (a1 - a0) * i / 8, y(i / 8), .24) for i in range(9)], .013, 3))
        for i in range(n):
            t = (i + .5) / n; p = Q.W(a0 + (a1 - a0) * t, y(t) - .07, .26); c = cs[k % 4]; k += 1; ps.append(lathe(0x5b7a3c, [(.022, .03), (.026, .055), (.0, .075)], tuple(p), seg=5)); b = lathe(c, [(0, -.075), (.042, -.045), (.05, -.005), (.024, .04)], tuple(p), seg=8); blend(b, 0xffffff, lambda g: .7 * np.exp(-((g[:, 1] - p.y + .02) / .025) ** 2)); G.append(b)
    return ps


def mouse_hole(G):
    """Süpürgelikte minik fare kapısı."""
    ps = [beam(OAK_D, [(x * 1.12, y + .01, .12) for x, y in arch_pts(.25, .34, 7)], .07, .06, (0, 0, 1)), stone_((0, .01, .20), (.15, .025, .07), 2, seg=8, rows=3), patch([[(-.12, .02, .115), (0, .02, .125), (.12, .02, .115)], [(-.12, .22, .115), (0, .22, .125), (.12, .22, .115)], [(0, .335, .115)]], [[_rgb(CORAL) * .85] * 3, [CORAL] * 3, [CORAL]], (0, 0, 1)), ball(BRASS, (.07, .14, .14), .014, detail=1)]
    G.append(disc_((0, .235, .130), (0, 0, 1), .042, 0xfff6c8, 0xffd97a, 9)); ps.append(ring(OAK_D, (0, .235, .128), .046, .011, (PI / 2, 0, 0), seg=9, tube=3)); ps += at(_shroom(0, 0, .30, 0xf4574f, (0, .1), 9, 4, 1, 6), (.25, 0, .16)) + at(pot(.05, .07, 0x7fc4e8, seg=8) + at(plant('cicek', .5, 2), (0, .06, 0)), (-.22, 0, .15)); return ps


def hooks():
    """Askılık: şal, hasır şapka, şemsiye."""
    ps = [plank(OAK, (0, 0, .04), (1.25, .12, .05), seed=2, bevel=.02)]
    for x in (-.45, 0, .45): ps += [stem(BRASS, [(x, -.02, .06), (x, -.05, .14), (x, .02, .17)], .016, 5), ball(BRASS, (x, .03, .17), .026, detail=1)]
    n = 21; ps.append(patch([[(-.45 + w * (u / (n - 1) - .5), y, .13 + .028 * math.sin(u * PI / 2) + dz) for u in range(n)] for y, w, dz in ((.02, .10, .03), (-.18, .26, .02), (-.55, .40, .01), (-.90, .46, 0))], [[mix(LILAC, LILAC_L, .5 + .5 * math.sin(u * PI / 2)) for u in range(n)], [mix(LILAC, LILAC_L, .5 + .5 * math.sin(u * PI / 2)) for u in range(n)], [mix(LILAC, LILAC_L, .5 + .5 * math.sin(u * PI / 2)) for u in range(n)], [_rgb(0xfff6e6)] * n], (0, 0, 1), both=True))
    h = lathe(0xf2cf7a, [(.0, .17), (.10, .16), (.15, .10), (.165, .02), (.22, .0), (.33, -.03), (.32, -.045), (.15, -.015)], seg=22); shade(h, lambda g: 1 + .06 * np.sin(np.hypot(g[:, 0], g[:, 2]) * 60)); ps += at([h, lathe(CORAL, [(.166, .015), (.176, .03), (.166, .075), (.155, .08)], seg=22)], (.0, -.14, .16), (PI / 2 - .15, 0, 0))
    ps += [stem(0x9a6a48, [(.45, -.02, .16), (.45, -1.2, .16)], .014, 5)] + [spindle((CORAL, 0xfff6e6)[k % 2], (.45 + .03 * CO(k * TAU / 6), -.28, .17 + .03 * SI(k * TAU / 6)), (.45, -1.06, .17), .045, 4, .25) for k in range(6)]
    return ps


def mat():
    """Kapı paspası 1.5 x .8 (üstü y .09) ve eşik."""
    ps = []; n = 9; z0 = 4.92
    for i in range(n):
        z = z0 + .0445 + i * .089; c = CORAL if i in (0, 1, 7, 8) else 0xfff0d8 if i in (2, 6) else 0xffd0a8; m = 24; w = 1.5 - .05 * (i in (0, n - 1)); rows = [[(-w / 2 + w * k / m, y, z + d) for k in range(m + 1)] for d, y in ((-.044, .01), (-.02, .085), (.02, .085), (.044, .01))]
        ps.append(patch(rows, [[_rgb(c) * ((1.05 if (k + i) % 2 else .90) if 0 < j < 3 else .7) for k in range(m + 1)] for j in range(4)], (0, 1, 0)))
        for s in (-1, 1): ps.append(spindle(0xfff0d8, (s * w / 2, .04, z), (s * (w / 2 + .10), .02, z), .02, 3))
    z = z0 + .40; f = [(-.20, -.02), (-.215, .05), (-.15, .14), (0, .19), (.15, .14), (.215, .05), (.20, -.02)]; ps.append(fan((0, .098, z - .03), [(x, .094, z - y) for x, y in f][::-1], 0xf75c52, 0xe94c47, (0, 1, 0))); ps.append(fan((0, .098, z + .08), [(x, .094, z - y) for x, y in ((-.065, -.02), (.065, -.02), (.08, -.15), (-.08, -.15))], 0xfffaf0, 0xfff0d8, (0, 1, 0))); ps += [disc_((x, .102, z - y), (0, 1, 0), q, 0xffffff, 0xfff0e0, 7, .7, .003) for x, y, q in ((-.10, .05, .034), (.02, .11, .036), (.12, .04, .028))]
    return ps


def snail():
    """Küpeştede gezen salyangoz; başı +x."""
    b = fuse([ball(0xffd9a8, (-.06, .035, 0), (.13, .035, .045)), ball(0xffd9a8, (.08, .05, 0), (.06, .045, .042)), ball(0xffe3bd, (.125, .10, 0), (.045, .045, .042))], .014, 3, 200); ps = [b]
    ps += [ball(CORAL, (-.035, .125, 0), (.098, .095, .062), detail=2)] + [ring(0xffb9a8, (-.035 + .008 * s, .125, s * .040), q, .013, (PI / 2, 0, 0), seg=12, tube=4) for s in (-1, 1) for q in (.058, .028)]
    for s in (-1, 1): ps += [stem(0xffd9a8, [(.13, .13, s * .02), (.165, .185, s * .038)], [.010, .008], 4), ball(0x3a2430, (.167, .192, s * .040), .013, detail=1), ball(0xff9a8f, (.155, .092, s * .034), (.010, .008, .006), detail=1)]
    return ps


def outside(G):
    """Eşik ve çevresi: kısa kütükler, basamak taşı, yosun ve mantarlar; dışı yumuşak karanlık."""
    ps = []; cs = ((6.42, 0x7a6048), (7.0, 0x7a6048), (7.5, 0x655048), (8.3, 0x4c3f45), (9.4, 0x393040), (10.8, 0x2f2537), (12.2, BG), (16., BG)); m = 48
    G.append(patch([[(q * CO(-k * TAU / m), -.05 - .02 * (q - 6.4), q * SI(-k * TAU / m)) for k in range(m + 1)] for q, _ in cs], [[_rgb(c) * (1 + (.10 * math.sin(k * 2.3) if i < 3 else 0)) for k in range(m + 1)] for i, (_, c) in enumerate(cs)], (0, 1, 0)))
    ps += [plank(OAK_D, (0, -.045, 6.36), (1.92, .10, .30), seed=3, bevel=.03, seg=2), plank(OAK, (0, .0, 6.24), (1.86, .06, .14), seed=5, bevel=.02)]
    ps += [stone_((-.03, -.02, 6.72), (.86, .10, .40), 1.1, 0xe3d6c2, 16, ry=.04), stone_((.22, -.04, 7.32), (.50, .085, .27), 2.4, 0xd8cbb8, 12, ry=-.12), stone_((-.42, -.05, 7.80), (.36, .07, .23), 4.2, 0xc6b7a4, 11, ry=.2)]
    for s in (-1, 1):
        x, z = s * 1.13, 6.22; ps += [lathe(TIMBER, [(.235, -.05), (.20, .06), (.18, .30), (.19, .66), (.175, .72)], (x, 0, z), seg=12), disc_((x, .725, z), (0, 1, 0), .175, 0xf6d6a4, 0xd9a56c, 12, .8, .012), ring(0xd9a56c, (x, .732, z), .095, .009, seg=12, tube=3)]; shade(ps[-3], lambda g: 1 + .12 * np.sin(np.arctan2(g[:, 2] - z, g[:, 0] - x) * 7))
        ps.append(lathe(0xfff3dc, [(.055, .72), (.045, .82), (.05, .92)], (x, 0, z), seg=8)); c = lathe(0xffc45c, [(0, 1.09), (.08, 1.075), (.155, .99), (.175, .915), (.15, .89), (.04, .91)], (x, 0, z), seg=14); blend(c, 0xfff2b8, lambda g: np.clip((1.0 - g[:, 1]) * 8, 0, .9)); G.append(c); G += [disc_((x + .10 * CO(a), 1.045, z + .10 * SI(a)), (CO(a), 1.2, SI(a)), .026, 0xfffbe6, 0xfff3cc, 7, .7, .006) for a in (.4, 1.9, 3.4, 5.0)]
        ps += ivy([(x + s * .02, .02, z + .2), (x - s * .05, .3, z + .2), (x + s * .06, .62, z + .19)], 9, .13, 3 + s, (0, .2, 1))
    for i, (a, L) in enumerate(((1.23 * PI, .5), (1.40 * PI, .34), (-.24 * PI, .5), (-.375 * PI, .3))):
        for k in range(4):
            b = a + (k - 1.5) * .045; l = L * (.7 + .3 * math.sin(k * 2 + i)); q = [Q.W(b, top(b) + .08, .02), Q.W(b, top(b) + .10, -.20), Q.W(b, top(b) + .02, -.48), Q.W(b, top(b) - l * .5, -.56), Q.W(b, max(top(b) - l, .1), -.60)]
            ps += ivy(q, 11, .14, i * 9 + k, tuple(Vector((CO(a) * .5, .8, -SI(a) * .8))), spread=.05)
        ps += [x for k in range(4) for x in blossom(Q.W(a + (k - 1.5) * .05, top(a) + .12 + .02 * (k % 2), -.10 - .12 * (k % 2)), .062, (0xffffff, 0xff9ec7, LILAC_L, 0xffd45c)[(i + k) % 4], 0xffcf3a if (i + k) % 4 != 3 else 0xff9a3c, (0, 1, .5))]
    ps += at(snail(), tuple(Q.W(-.315 * PI, top(-.315 * PI) + .07, -.05)), (0, -2.45, 0), 1.25)
    r = random.Random(12)
    for i in range(44):
        a = PI + .16 + (PI - .32) * i / 43
        if abs(a - 1.5 * PI) < .24: continue
        p = Q.W(a, -.05, -.98 - r.uniform(0, .30) - (.25 if i % 5 == 0 else 0))
        if i % 5 == 0: ps += at(_shroom(0, 0, r.uniform(.45, .8), (0xf4574f, 0xc9a7ff, 0xffb347)[i // 5 % 3], (r.uniform(-.1, .1), r.uniform(-.1, .1)), 11, 6, i, 7), tuple(p))
        else:
            for k in range(5): b = k * 1.3 + r.random(); ps.append(blade(0x4f7f4a, 0x86b25e, [p, p + pol(b, .07, .13 + .05 * (i % 2)), p + pol(b, .16, .18 + .06 * (k % 2) + .05 * (i % 2))], [.034, .03, 0], .2))
    return ps


def build():
    G = []; ps = floor() + shell() + cap_rim() + timbers() + sprigs() + rug() + mat() + outside(G)
    for i, (a, y, s) in enumerate(WINDOWS):
        g = []; ps += Q.on(porthole(s, g, i, tree=i != 2, plants=('pembe', 'top', 'lale', 'cicek') if i == 0 else ('cicek', 'kaktus') if i == 1 else ('top', 'pembe')), a, y, .02); G += Q.on(g, a, y, .02)
    # Ana pencerenin perdeleri
    k = [stem(OAK_D, [(-1.42, 1.16, .14), (1.42, 1.16, .14)], .034, 7)] + [ball(BRASS, (s * 1.45, 1.16, .14), .062, detail=2) for s in (-1, 1)]
    for s in (-1, 1): k += at(curtain(.62, .34, 2.02, side=s), (s * 1.36, 1.15, .10)); k += [ring(BRASS, (s * (1.32 - .15 * i), 1.16, .14), .045, .011, (0, 0, PI / 2), seg=8, tube=3) for i in range(4)]
    k.append(patch([[(-1.36 + 2.72 * u / 48, y + (0 if y > 1 else -.05 * abs(math.sin(u * PI / 6))), .19 + .022 * math.sin(u * PI / 2)) for u in range(49)] for y in (1.17, 1.02, .90)], [[mix(LILAC, LILAC_L, .5 + .5 * math.sin(u * PI / 2)) * q for u in range(49)] for q in (.96, 1, 1.02)], (0, 0, 1)))
    ps += Q.on(k, PI / 2, 2.0, .02)
    ps += Q.on(photo_frame(), .68 * PI, 2.15); ps += Q.on(pantry(), .33 * PI, 0, .03); ps += Q.on(window_seat(), .22 * PI, 0, .06); ps += Q.on(clock(), .5855 * PI, 2.28, .03)
    g = []; ps += Q.on(stove(g), .86 * PI, 0, 1.05); G += Q.on(g, .86 * PI, 0, 1.05); ps += Q.on(wood_pile(), .953 * PI, 0, .06); ps += counter(G); ps += Q.on(potting(), .55 * PI, 0, .75)
    ps += Q.on(hooks(), 1.045 * PI, 1.95, .02)
    ps += at(armchair(), (-3.3, 0, -1.6), (0, .9, 0)); ps += at(knitting(), (-2.3, 0, -2.2)); ps += at(tea_table(), (-2.5, 0, 1.2)); ps += at(shroom_seat(0xff8a5c, 1, .3), (-1.35, 0, 1.55)); ps += at(shroom_seat(LILAC, 1, 1.3), (-2.8, 0, 2.35))
    ps += Q.on(bed_box(0, 1), -.06 * PI, 0, .85); ps += Q.on(bed_box(1, 2), .08 * PI, 0, .85); ps += Q.on(trellis(), .035 * PI, .94, .05)
    ps += at(monstera(), (-4.4, 0, 2.4)); ps += at(lemon_tree(), (4.2, 0, 2.6), scale=1.12); ps += at(small_pot(0xffb9d2, 'lale'), (-1.6, 0, 4.4)); ps += at(small_pot(0xb7dd9a, 'papatya', 3), (1.6, 0, 4.4))
    g = []; ps += at(lamp(g), (3.0, 0, -3.7)); G += at(g, (3.0, 0, -3.7))
    for a, y, c, s in ((.395 * PI, 2.86, TERRA, 1), (.155 * PI, 2.80, 0x7fc4e8, 2), (.905 * PI, 2.90, 0xffb9d2, 3)): ps += Q.on(hanging(.50, c, s, .62), a, y, .16)
    g = []; ps += Q.on(mouse_hole(g), .428 * PI, 0, 0); G += Q.on(g, .428 * PI, 0, 0); ps += fairy(G)
    for x, z, c, s in ((-3.6, 3.9, 0xf4574f, 1), (3.5, 4.05, 0xffb347, 2)): ps += _shroom(x, z, .95, c, (.05, .08), 14, 6, s, 8) + _shroom(x + .26, z + .16, .60, 0xc9a7ff, (.1, -.12), 11, 5, s + 1, 7) + _shroom(x - .22, z + .20, .48, c, (.0, .16), 10, 5, s + 2, 6)
    o = join(ps, 'in_room'); print('ham', tris(o)); o['aci'] = 50; ao([o], 1.1, .62, rays=18, ground=False)
    g = join(G, 'in_glow'); g['aci'] = 180
    cull(o, small=.03, ground=False, sun=Vector((3, 10, 7)).normalized(), tut=lambda c: -.021 < c.y < -.019); cull(g, blockers=[o], small=9, ground=False)
    return [o, g]


def pose(objs): return objs
