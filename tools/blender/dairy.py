"""Mandıranın (ahırın) içi. Yerler: src/world/dairy.ts. Oda koordinatı: orijin odanın ortası, y=0 zemin, kapı +z'de.

  da_room: kalın ahşap duvarlar, tuğla koridor, altı bölme (saman yatak, beyaz parmaklık, yemlik), isim tahtaları (boş), balyalar, güğümler, raf, fenerler, kapı eşiği.
  da_glow: ışıksız (MeshBasicMaterial, vertexColors): pencere manzarası, fener camları, odanın dışında karanlığa inen zemin.
  da_isin: toplamalı (AdditiveBlending, vertexColors) ışık: pencere huzmeleri ve fener haleleri; siyah = görünmez.
  da_pile: boş bölmenin saman yığını, orijin yerde ortası (COW_SPOTS); arkası silinmedi, döndürülebilir.
İsim düzlemi artık yan duvarda değil, bölmenin arkasındaki parmaklığın üstündeki tahtada (kameraya dönük): yer (yön * NX, NY, bölme z + NZ), eğim x = NR, ölçü 1.25 x .47, scale .9.
Fener ışıkları: (-4.2, 2.2, -4.25), (0, 2.2, -4.25), (4.2, 2.2, -4.25)."""
from oda import *
from lib import _rgb

W, B, F, H = 5.8, -4.7, 4.8, 3.6; BG = 0x3b2a20
FZ = (3.35, .9, -1.5, -3.95); SZ = (2.1, -.3, -2.7)
NX, NY, NZ, NR = 4.74, 1.60, -1.06, -.42
RED, RED_L, RED_D, CR, CR_D = 0xe0665a, 0xee7f6e, 0xc4524a, 0xfff1d6, 0xecd3ac
SAND = (0xecd3b4, 0xe2c4a4, 0xd6b494, 0xf0dcc2); HAYS = (0xf6d36b, 0xe8b94f, 0xffe08a)
UP = lambda x, z: (x, .85, z)


def top(z): return H - 2.42 * smooth((z - 1.9) / 2.9)


def warm(ps, n, k=.6):
    for o in ps: soften(o, lambda g: np.tile(n, (len(g), 1)), k)
    return ps


def boards(Fn, a0, a1, b0, tp, n, seed, nrm, c=(RED, RED_L, RED_D), rows=(0, .12, .32, .5, .68, 1)):
    """Dik tahta kaplama (tanesi 12 üçgen): kenarı koyu, dibi koyu, tepesi açık."""
    r = random.Random(seed); ps = []; w = (a1 - a0) / n
    for i in range(n):
        q0, q1 = a0 + w * i, a0 + w * (i + 1); cc = mix(mix(c[0], c[1], r.random()), c[2], .35 * (r.random() < .3)); h = .022 + .012 * r.random(); A = ((q0, 0, .66), (q0 + w * .12, h, 1), (q1 - w * .12, h, 1.02), (q1, 0, .66))
        ps.append(patch([[Fn(a, b0 + (tp((q0 + q1) / 2) - b0) * t, d) for a, d, _ in A] for t in rows], [[cc * m * (.80 + .27 * t ** .6) for _, _, m in A] for t in rows], nrm)); ps[-1]['aci'] = 70
    return ps


def floor():
    ps = []; r = random.Random(4)
    ps.append(patch([[(-2.62, .0, F + .05), (2.62, .0, F + .05)], [(-2.62, .0, B), (2.62, .0, B)]], [[0xb08d6c] * 2] * 2, (0, 1, 0)))
    ps += warm(pillows(lambda a, b, h: Vector((a, h, -b)), courses(-2.60, 2.60, -F - .02, -B, .56, .315, 3, .20), SAND, 5, .038, .20, .012, .85), (0, 1, 0), .4)
    for o in ps[1:]:   # koridor ortası açık, kenarlara doğru koyu; fener ve pencere ışığı tuğlaya düşer
        shade(o, lambda g: 1.03 - .13 * np.clip(np.abs(g[:, 0]) / 2.6, 0, 1) ** 2)
        blend(o, 0xfff0c4, lambda g: .55 * np.clip(1.25 - np.hypot((np.abs(g[:, 0]) - 1.95) / .62, (g[:, 2] + 2.45) / 1.0), 0, 1))
    for s in (-1, 1):   # bölme zemini: enine kalaslar + saman yatak
        z = F
        while z > B + .1:
            d = r.uniform(.40, .52); ps.append(plank(mix(0xc79058, 0xb07c4a, r.random()), (s * 4.24, -.045, z - d / 2), (3.24, .09, d - .018), seed=z, bevel=.014)); z -= d
        ps.append(plank(OAK_D, (s * 3.06, .05, .0), (.17, .15, 8.1), seed=s, bevel=.03))
        for j, z in enumerate(SZ):
            n, m = 9, 8; rows, cc = [], []; ph = j * 2 + s
            for i in range(n + 1):
                u = i / n * 2 - 1; row, c = [], []
                for k in range(m + 1):
                    v = k / m * 2 - 1; e = max(0, 1 - max(abs(u), abs(v)) ** 5); x = s * (4.34 + u * 1.17 + .05 * math.sin(v * 7 + ph) * (abs(u) > .9)); y = .012 + e * (.085 + .035 * math.sin(u * 5 + ph) * math.cos(v * 4 + ph)); row.append((x, y, z - .02 + v * 1.09 + .06 * math.sin(u * 8 + ph) * (abs(v) > .9))); c.append(_rgb(mix(0xe2b34e, 0xf9da7c, .5 + .5 * math.sin(u * 6 + v * 9 + ph))) * (.80 + .22 * e))
                rows.append(row); cc.append(c)
            ps.append(patch(rows, cc, (0, 1, 0)))
            for k in range(6): a, b = r.uniform(-.9, .9), r.uniform(-.95, .95); ps += straw((s * (4.34 + a * 1.1), .07, z + b * 1.0), .30, 7, k + j * 7, HAYS, .30, .22)
            ps += straw((s * 3.02, .10, z + r.uniform(-.7, .7)), .28, 6, j + 40, HAYS, .28, .15)
    for i in range(26): ps += straw((r.uniform(-2.2, 2.2), .042, r.uniform(-3.6, 4.3)), .22, 3, i + 60, HAYS, .26, .05)
    return ps


def back(G, A):
    ps = []; z = B; Fn = lambda a, b, h: Vector((a, b, z + h))
    ps.append(patch([[(-W - .1, 0, z - .03), (W + .1, 0, z - .03)], [(-W - .1, H, z - .03), (W + .1, H, z - .03)]], [[0x8e4a40] * 2, [0xb0544a] * 2], (0, 0, 1)))
    ps += warm(pillows(lambda a, b, h: Vector((a, b, z + .05 + h)), courses(-W, W, 0, .62, .62, .31, 8, .3), ST_, 3, .085, .2, .010, .6), UP(0, .7), .45)
    ps += boards(Fn, -W, W, .60, lambda a: H - .12, 27, 5, (0, 0, 1))
    for o in ps[-27:]: soften(o, lambda g: np.tile(UP(0, .8), (len(g), 1)), .5); [blend(o, 0xffc98a, lambda g, x=x: .30 * np.exp(-((g[:, 0] - x) / .62) ** 2 - ((g[:, 1] - 2.05) / .75) ** 2)) for x in (-4.2, 0, 4.2)]
    ps.append(plank(CR, (0, .68, z + .10), (W * 2, .16, .16), seed=2, bevel=.035, seg=2, tip=0))
    # Direkler, tepe kirişi, kavisli payandalar
    for x in (-5.62, -3.34, -1.42, 1.42, 3.34, 5.62): ps += [plank(OAK, (x, 1.80, z + .16), (.27, 3.3, .22), seed=x, bevel=.045, seg=2), plank(OAK_D, (x, .10, z + .18), (.36, .22, .30), seed=x + 1, bevel=.05)]
    ps.append(plank(OAK_L, (0, H - .02, z + .20), (W * 2 + .3, .34, .38), seed=5, bevel=.06, seg=2, tip=0))
    for x, d in ((-3.34, -1), (-3.34, 1), (-1.42, 1), (1.42, -1), (3.34, -1), (3.34, 1), (-5.62, 1), (5.62, -1)): ps.append(beam(OAK_D, [(x + d * .10, 2.72, z + .17), (x + d * .20, 3.02, z + .18), (x + d * .40, 3.26, z + .18), (x + d * .66, 3.42, z + .18)], .14, .14, (0, 0, 1)))
    # Pencereler: beyaz kasa, kemerli, dışarıda çayır; pervazda çiçek
    for i, x in enumerate((-2.38, 2.38)):
        g = []; ps += at(window(g, i), (x, 1.70, z + .06)); G += at(g, (x, 1.70, z + .06))
    # Orta: kalpli madalyon, buğday çelengi
    c = Vector((0, 2.83, z + .10)); ps.append(lathe(CR, [(0, .05), (.30, .055), (.36, .10), (.42, .10), (.45, .04), (.45, -.05)], tuple(c), (PI / 2, 0, 0), seg=26))
    Hp = [(0, -.24), (.12, -.12), (.225, .0), (.25, .11), (.20, .20), (.10, .215), (0, .125), (-.10, .215), (-.20, .20), (-.25, .11), (-.225, 0), (-.12, -.12)]; ps += at([fan((0, .0, .15), [(x_, y_, .055) for x_, y_ in Hp], 0xff93a2, 0xe8536a, (0, 0, 1))], tuple(c))
    for i in range(22):
        a = -PI / 2 + (.32 + (PI - .62) * (i // 2) / 10) * (1 if i % 2 else -1); p = c + Vector((CO(a) * .47, SI(a) * .47, .05)); d = Vector((-SI(a), CO(a), 0)) * (1 if i % 2 else -1) + Vector((CO(a), SI(a), 0)) * .5; ps.append(spindle((0xf2c25a, 0xffd97a)[i // 2 % 2], p, p + d.normalized() * .20 + Vector((0, 0, .03)), .043, 5, .4))
    ps += [ribbon for k in (-1, 1) for ribbon in (leaf(MINT_D, c + Vector((k * .09, -.52, .10)), (k * .3, .1, 1), .24, .6, .3, k * 1.2), leaf(MINT, c + Vector((k * .06, -.60, .09)), (k * .1, -.1, 1), .22, .4, .2, k * .35 + PI))] + [ball(MINT_D, c + Vector((0, -.52, .13)), .045, detail=1)]
    # Fenerler
    for x in (-4.2, 0, 4.2):
        y = 2.50 if x else 2.20; p = Vector((x, y, B + .46)); ps += [stem(0x54382c, [(x, y + .02, B + .10), (x, y + .12, B + .26), (x, y + .11, B + .40), tuple(p)], [.026, .024, .022, .020], 6), disc_((x, y + .02, B + .06), (0, 0, 1), .075, 0x6b4a3a, 0x54382c, 8, .6, .01)]
        L = at(lantern(), tuple(p), scale=1.12); G.append(L.pop(3)); ps += L; A.append((p + Vector((0, -.26, .08)), .75))
    return ps


ST_ = (0xe6d5c0, 0xd9c5b0, 0xcab49f)


def window(G, k=0):
    """Kemerli ahır penceresi; orijin camın alt ortası, yüzü +z."""
    w, h = 1.02, .98; o = arch_pts(w, h, 10); cx, cy = .10, .72; ps = []
    G.append(fan((cx, cy, .03), [(x, y, .03) for x, y in o], 0xfffbe2, [mix(0xfdf0c4, 0x9fdcf5, min(1, math.hypot(x - cx, y - cy) / .8)) for x, y in o], (0, 0, 1)))
    for y0, am, ph, c0, c1, d in ((.40, .06, .6 + k * 2, 0xc4e89f, 0x97d27c, .036), (.24, .05, 2.4 + k, 0x9ad977, 0x62b354, .042)):
        X = np.linspace(-w / 2, w / 2, 9); G.append(patch([[(x, 0, d) for x in X], [(x, y0 + am * math.sin(x * 5 + ph), d) for x in X]], [[c1] * 9, [c0] * 9], (0, 0, 1)))
    q = -.24 if k == 0 else .26
    for dx, dy, R_ in ((0, .10, .13), (-.09, .03, .09), (.09, .04, .09)): G.append(fan((q + dx, .43 + dy, .056), [(q + dx + R_ * CO(a), .43 + dy + R_ * SI(a), .050) for a in np.linspace(0, TAU, 11)[:-1]], 0x9ade7c, 0x5cb055, (0, 0, 1)))
    G.append(stem(0x9a6a48, [(q, .26, .046), (q, .42, .046)], .018, 4))
    for i in range(3): G.append(disc_((-q + (i - 1) * .10, .66 + .03 * (i == 1), .046), (0, 0, 1), .085 + .02 * (i == 1), 0xffffff, 0xf4fbff, 9, .1, .0))
    ps.append(beam(CR, [(x * 1.10, y + (.045 if y > 0 else -.02), .07) for x, y in o], .15, .16, (0, 0, 1))); ps += [box(CR, (0, h * .5, .065), (.058, h * .98, .06), bevel=.015, seg=1), box(CR, (0, .47, .067), (w, .058, .06), bevel=.015, seg=1)]
    ps.append(plank(CR_D, (0, -.06, .16), (w + .42, .10, .34), seed=k, bevel=.03, seg=2))
    if k == 0: ps += flower_box(.94, (0xffffff, 0xff9ec7, 0xffd45c), 3, 0x6fae8c, 6, .06)
    else:
        for i, (c, kind) in enumerate(((TERRA, 'pembe'), (0xfff6e6, 'top'), (0x7fc4e8, 'lale'))): ps += at(pot(.105, .16, c) + at(plant(kind, .9, i + 4), (0, .14, 0)), ((i - 1) * .33, -.01, .18))
    return ps


def sides():
    ps = []; r = random.Random(9); Z1 = F + .12
    for s in (-1, 1):
        Fn = lambda a, b, h: Vector((s * (W - h), b, -a)); tp = lambda a: top(-a) - .05; nrm = (-s, 0, 0); n = 22
        k = boards(Fn, -Z1, -B, .56, tp, n, 7 + s, nrm); ps += warm(k, (-s * .42, .85, .55), .72)
        ps += warm(pillows(lambda a, b, h: Vector((s * (W - .05 - h), b, -a)), courses(-Z1, -B, 0, .58, .62, .29, 11 + s, .3), ST_, 4, .085, .2, .010, .6), (-s * .5, .85, .5), .6)
        ps.append(plank(CR, (s * (W - .10), .64, 0), (.16, .16, F - B), seed=s, bevel=.035, seg=2, tip=0)); soften(ps[-1], lambda g: np.tile((-s * .4, .9, .4), (len(g), 1)), .3)
        for z in FZ: ps += [plank(OAK, (s * (W - .16), (top(z) + .1) / 2, z), (.22, top(z) - .05, .26), seed=z, bevel=.045, seg=2), plank(OAK_D, (s * (W - .18), .10, z), (.30, .22, .36), seed=z + 1, bevel=.05)]
        ps.append(beam(CR_D, [(s * (W - .06), 1.72, z) for z in np.linspace(B + .2, 3.9, 6)], .10, .14, (1, 0, 0)))
        # Tepe kirişi: kalın, duvarın kesik üstünü örter
        P_ = [(s * (W + .16), top(z) + .06, z) for z in np.linspace(B - .10, Z1 + .02, 30)]; ps.append(beam(OAK_D, [(x, y - .08, z) for x, y, z in P_], .40, .12, (1, 0, 0))); z = B - .15; i = 0
        while z < Z1 - .05:   # kesik üst: enine kısa tahtalar, arada saman ve çiçek
            d = r.uniform(.40, .56); m = z + d / 2; sl = math.atan2(top(m + .1) - top(m - .1), .2); ps.append(plank(mix(OAK_L, 0xc98f5c, r.random()), (s * (W + .13 + r.uniform(-.02, .02)), top(m) + .07 + .03 / CO(sl) + .01 * math.sin(i * 2.3), m), (.46 + .05 * r.random(), .085, (d - .025) / CO(sl)), (-sl, 0, 0), seed=i + s, bevel=.024, seg=2)); ps.append(disc_((s * (W + .02), top(m) + .12 + .03 / CO(sl), m), (0, CO(sl), -SI(sl)), .020, 0x6b4a3a, 0x54382c, 6, .7, .006))
            if i % 5 == 2: ps += straw((s * (W + .1), top(m) + .15, m), .22, 5, i, HAYS, .28, .08)
            z += d; i += 1
        ps += [lathe(OAK, [(.23, -.05), (.24, .10), (.19, .18), (.18, 1.12), (.215, 1.17), (.215, 1.25), (.08, 1.28)], (s * (W + .12), 0, F + .16), seg=14), ball(CR, (s * (W + .12), 1.38, F + .16), .165, detail=2), ring(BRASS, (s * (W + .12), .98, F + .16), .185, .026, seg=14, tube=4)] + ivy([(s * (W - .02), .05, F + .36), (s * (W + .16), .45, F + .36), (s * (W + .0), .86, F + .35)], 10, .14, 7 + s, (0, .2, 1))
        for z in (-3.0, -.4, 2.0): ps.append(ring(0x6b4a3a, (s * (W - .10), 2.18, z), .06, .018, (0, 0, PI / 2), seg=9, tube=4))
        # Duvarda asılı takımlar
        ps += at(rope_coil(), (s * (W - .12), 2.12, -.4), (0, -s * PI / 2, 0)) + at(bell_strap(s), (s * (W - .12), 2.16, -3.0), (0, -s * PI / 2, 0)) + at(halter(s), (s * (W - .12), 2.16, 2.0), (0, -s * PI / 2, 0))
    return ps


def rope_coil():
    ps = [place(ring(ROPE, (0, 0, 0), .20 + .015 * i, .030, (PI / 2, 0, 0), seg=16, tube=5), (.01 * i, -.20 - .02 * i, .05 + .035 * i), (0, 0, i)) for i in range(3)]; return ps + [stem(ROPE, [(.02, .02, .12), (.0, -.12, .15), (.03, -.24, .14)], .030, 5)]


def bell_(c=BRASS, s=1.):
    return at([lathe(c, [(0, .02), (.05, .0), (.075, -.05), (.085, -.13), (.115, -.17), (.10, -.18), (.05, -.12)], seg=12), ball(BRASS_D, (0, -.18, 0), .034, detail=1)], scale=s)


def bell_strap(s): return [ring(CORAL, (0, -.18, .05), .20, .030, (PI / 2, 0, 0), (1, 1, 1.15), seg=18, tube=5)] + at(bell_(), (0, -.40, .08), scale=1.05)


def halter(s): return [ring(MINT_D, (0, -.20, .05), .20, .028, (PI / 2, 0, 0), seg=16, tube=5), ring(BRASS, (-.17, -.31, .08), .045, .014, (PI / 2, 0, 0), seg=8, tube=4), stem(MINT_D, [(-.17, -.31, .08), (0, -.27, .10), (.18, -.10, .07)], .024, 5), stem(MINT_D, [(.12, -.36, .06), (.17, -.52, .07), (.13, -.66, .08)], .022, 5)]


def dividers():
    """Beyaz parmaklık: yuvarlak başlı direk, iki kalın ray, alt tahtalar."""
    ps = []
    for s in (-1, 1):
        x0, x1 = 3.0, W - .22; L = x1 - x0; cx = s * (x0 + x1) / 2
        for j, z in enumerate(FZ):
            ps += [lathe(OAK, [(.135, 0), (.14, .10), (.115, .16), (.108, 1.06), (.125, 1.10), (.125, 1.16), (.09, 1.19)], (s * x0, 0, z), seg=12), ball(CR, (s * x0, 1.28, z), .125, detail=2), ring(BRASS if j % 2 else 0x8a5636, (s * x0, .92, z), .112, .022, seg=12, tube=4)]
            ps += warm([plank(CR, (cx, 1.02, z), (L, .16, .13), seed=z, bevel=.045, seg=2, tip=.2), plank(CR, (cx, .66, z), (L, .15, .10), seed=z + 1, bevel=.035, tip=.2), plank(CR, (cx, .30, z), (L, .16, .10), seed=z + 2, bevel=.035, tip=.2), plank(CR, (cx, .62, z - .02), (.15, .92, .08), seed=z + 3, bevel=.03, tip=.2)], UP(.15, .75), .6)
            ps.append(ring(ROPE, (s * (x0 + .02), .66, z), .128, .022, seg=11, tube=4))
    return ps


def name_boards():
    """Bölmenin arka parmaklığında, kameraya eğik boş isim tahtası ve ineğe özel küçük amblem."""
    ps = []
    for i in range(6):
        s = -1 if i % 2 == 0 else 1; z = SZ[i // 2]; k = [plank(OAK_D, (0, 0, -.055), (1.42, .68, .07), seed=i, bevel=.05, seg=2), plank(OAK_L, (0, 0, -.022), (1.31, .57, .05), seed=i + 3, bevel=.04), box(CR, (0, 0, -.004), (1.18, .455, .02), bevel=.008, seg=1)]
        for x in (-.62, .62): k += [disc_((x, y, .006), (0, 0, 1), .024, BRASS, BRASS_D, 7, .7, .008) for y in (-.255, .255)]
        k += at(emblem(i), (-.56, .34, .03)) + [leaf(LEAFS[j % 3], (-.56 + .13 * (j + 1), .34 - .01 * j, .01), (.3, .6, 1), .17, .55, .3, -1.2 - .2 * j) for j in range(2)]
        ps += at(k, (s * NX, NY, z + NZ - .01), (NR, 0, 0))
        for x in (-.52, .52): ps.append(plank(OAK_D, (s * NX + x, 1.26, z + NZ - .12), (.11, .60, .08), seed=x + i, bevel=.025))
    return ps


def emblem(i):
    if i == 0: return blossom((0, 0, .02), .19, 0xffffff, 0xffcf3a, (0, .15, 1), 8)
    if i == 1: return [disc_((0, 0, 0), (0, .1, 1), .165, 0xffffff, 0xf4e8dc, 12, .35, .02), disc_((-.05, .05, .045), (-.2, .2, 1), .062, 0x8a5a36, 0x7a4c2c, 7, .4, .012), disc_((.07, -.045, .042), (.2, -.2, 1), .050, 0x8a5a36, 0x7a4c2c, 7, .4, .012), disc_((.075, .085, .036), (.3, .3, 1), .030, 0x8a5a36, 0x7a4c2c, 6, .4, .012)]
    if i == 2: return [box(0xd98a3e, (-.06, -.03, .04), (.19, .16, .14), (0, .3, .1), .035, 2), box(0xe8a04e, (.10, -.05, .05), (.15, .13, .12), (0, -.3, -.15), .03, 2), box(0xf2b765, (.02, .10, .04), (.15, .12, .12), (0, .2, .25), .03, 2)]
    if i == 3: return [lathe(0x7fc4e8, [(.06, -.13), (.13, -.09), (.175, .02), (.165, .045), (.12, .0)], (0, 0, .05), (.35, 0, 0), seg=14), place(ball(0xfff3dc, (0, 0, 0), (.150, .05, .150), detail=2), (0, .035, .062), (.35, 0, 0))] + [ball(0xb5703a, (x, .078, .075 + z), (.026, .012, .026), detail=1) for x, z in ((-.05, .02), (.04, .05), (.03, -.03), (-.02, -.05))]
    if i == 4: return [ball(0xffffff, (CO(a) * .075, SI(a) * .075, .05), .092, detail=2) for a in np.linspace(.3, TAU + .3, 6)[:-1]] + [ball(0xffffff, (0, .01, .10), .085, detail=2)] + [leaf(0x9a6a48, (CO(a) * .10, SI(a) * .10 - .02, .03), (CO(a) * .3, SI(a) * .3, 1), .15, .5, .3, a - PI / 2) for a in (-.4, -1.2, -2.0, -2.8)]
    b = ball(0xb0623a, (0, 0, .05), (.105, .175, .09), (0, 0, -.6), 3); shade(b, lambda g: 1 + .16 * np.cos((g[:, 0] * CO(-.6) + g[:, 1] * SI(-.6)) * 62)); return [b, stem(0x6b4a3a, [(.10, .13, .05), (.15, .20, .05)], .018, 5)]


def troughs():
    ps = []
    for i in range(6):
        s = -1 if i % 2 == 0 else 1; z = SZ[i // 2]; k = []
        for q in (-1, 1): k += [plank(OAK, (q * .185, .245, 0), (.06, .33, 1.30), (0, 0, -q * .22), seed=i + q, bevel=.022, seg=2), plank(OAK_D, (0, .24, q * .62), (.36, .34, .07), seed=i + q + 5, bevel=.025), plank(OAK_D, (0, .06, q * .44), (.46, .12, .10), seed=q, bevel=.02), box(0x6b4a3a, (q * .222, .25, q * .40), (.02, .35, .075), (0, 0, -q * .22), .008, 1)]
        m, n = 9, 4; k.append(patch([[((u / n * 2 - 1) * .185, .33 + .10 * (1 - (u / n * 2 - 1) ** 2) * (1 + .25 * math.sin(v * 2 + i)), (v / m * 2 - 1) * .58) for u in range(n + 1)] for v in range(m + 1)], [[mix(0xe2b34e, 0xffe08a, .5 + .5 * math.sin(u * 3 + v * 2 + i)) for u in range(n + 1)] for v in range(m + 1)], (0, 1, 0)))
        for j in range(4): k += straw((0, .42, -.45 + j * .3), .17, 6, i * 5 + j, HAYS, .26, .25)
        t = i % 3
        if t == 0: k += at(carrot_(.62, i), (.02, .47, .22), (1.35, .5, 0)) + at(carrot_(.56, i + 1), (-.05, .47, .02), (1.3, -.5, 0))
        elif t == 1: k += at(apple(0xf5493f, .62), (.04, .47, -.20)) + at(apple(0xa9d65c, .58), (-.05, .46, -.02)) + at(apple(0xf5493f, .55), (.06, .45, .14))
        else: k += at(corn_cob(.60), (.0, .48, -.10), (1.35, .9, 0)) + at(corn_cob(.55), (.04, .48, .20), (1.35, -.4, 0))
        ps += at(k, (s * 2.82, 0, z), (0, 0 if s < 0 else PI, 0))
    return ps


def corner(s):
    """Arka köşelerdeki yem yeri: çuvallar, fıçı, kasa."""
    ps = []
    if s < 0: ps += at(sack(seed=2), (-5.18, 0, -4.32), (0, .3, 0), 1.0) + at(sack(emblem=0xf4675c, seed=4), (-4.62, 0, -4.36), (0, -.2, 0), .95) + at(barrel(.27, .66, OAK), (-3.86, 0, -4.36)) + at([x for i in range(6) for x in at(apple((0xf5493f, 0xf5493f, 0xa9d65c)[i % 3], .72), tuple(pol(i * 2.4, .13 if i else 0, .05 * (i < 3))))], (-3.86, .62, -4.36))
    else: ps += at(barrel(.30, .74, OAK_D), (5.22, 0, -4.34)) + at(crate(.70, .46, .40), (4.42, 0, -4.36), (0, .1, 0)) + [x for i in range(5) for x in at(carrot_(.7, i), (4.20 + i * .11, .43, -4.36 + .06 * (i % 2)), (.35 + .1 * (i % 2), i * .3, .2 * (i % 3 - 1)))] + at(broom(), (3.72, 0, -4.42), (-.10, 0, .10))
    return ps


def broom():
    ps = [stem(OAK_L, [(0, .42, 0), (0, 1.62, 0)], .030, 7), lathe(0xe8b94f, [(.05, .50), (.11, .40), (.16, .05), (.13, .02), (0, .03)], scale=(1.35, 1, .7), seg=14)]; shade(ps[-1], lambda g: 1 + .13 * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 13)); return ps + [ring(CORAL, (0, .44, 0), .085, .022, scale=(1.35, 1, .7), seg=12, tube=4)]


def fork(h=1.75):
    ps = [stem(OAK_L, [(0, .50, 0), (0, h, 0)], .030, 7), stem(0x8d8a94, [(0, .60, 0), (0, .44, 0)], .034, 6), stem(0x8d8a94, [(-.17, .40, 0), (0, .46, 0), (.17, .40, 0)], .024, 5)]; return ps + [stem(0xa7a4ae, [(x, .40, 0), (x * 1.05, .22, .03), (x * 1.02, .02, .07)], [.022, .019, .008], 5) for x in (-.17, -.057, .057, .17)] + [ball(CORAL, (0, h, 0), .042, detail=1)]


def hen():
    """Samanlıkta kuluçkaya yatmış tavuk, gözleri kapalı."""
    W_ = 0xfff6e6; b = fuse([ball(W_, (0, .20, 0), (.27, .20, .20)), ball(W_, (.20, .36, .02), (.115, .14, .11)), ball(W_, (-.26, .33, 0), (.13, .12, .07), (0, 0, .7))], .03, 5, 620); blend(b, 0xf0d2ac, lambda g: np.clip(.6 - g[:, 1] * 3, 0, .7)); ps = [b]
    for i, (x, y) in enumerate(((.17, .50), (.23, .515), (.28, .485))): ps.append(ball(0xf2544a, (x, y, .02), (.036, .048, .028), detail=1))
    ps += [spindle(0xffa938, (.29, .38, .02), (.40, .355, .03), .038, 5, .15), ball(0xf2544a, (.30, .315, .04), (.024, .04, .02), detail=1)] + [stem(0x5a3b34, [(.215, .405, .118), (.245, .388, .122), (.275, .402, .112)], .009, 4)]
    return ps + [patch([[(-.12, .30, .17), (.02, .31, .19)], [(-.20, .20, .19), (.06, .19, .215)], [(-.24, .13, .16), (-.02, .11, .19)]], [[0xfff1dc] * 2, [0xf6dcb8] * 2, [0xe8c79c] * 2], (0, .2, 1), True)]


def props(G):
    ps = []
    # Balyalar, tırmık ve kuluçkadaki tavuk
    ps += at(hay_bale(.98, .60, .64, 4), (-1.44, 0, -4.10), (0, .04, 0)) + at(hay_bale(.94, .58, .62, 7), (-.47, 0, -4.12), (0, -.07, 0)) + at(hay_bale(.92, .56, .60, 9), (-.98, .60, -4.12), (0, .10, 0)) + at(hen(), (-.98, 1.17, -4.06), (0, -.35, 0), .95) + straw((-.98, 1.18, -4.04), .30, 12, 5, HAYS, .26, .12)
    ps += at(fork(), (.17, 0, -4.10), (-.17, .2, -.05))
    # Güğümler, süt rafı
    ps += at(milk_can(.94, 0xeaf1f7, 0x6fb7e8, 18), (1.06, 0, -4.02)) + at(milk_can(.80, 0xe2ebf3, 0xff9ec7, 16), (1.60, 0, -3.84), (0, .5, 0)) + at(milk_can(.88, 0xeaf1f7, 0x8fd0a8, 16), (2.08, 0, -4.08), (0, 1.1, 0))
    k = [plank(OAK_L, (0, 0, .17), (1.34, .08, .34), seed=3, bevel=.026, seg=2)] + [x for q in (-.5, .5) for x in at([beam(OAK_D, [(q, -.30, .03), (q, -.22, .13), (q, -.05, .27)], .07, .07, (1, 0, 0))])]
    for i, (x, c) in enumerate(((-.52, 0xffffff), (-.34, 0xffffff), (-.16, 0xffd3e0))): k += at(bottle(c, (0x6fb7e8, CORAL, 0xff9ec7)[i]), (x, .04, .17 + .03 * (i % 2)))
    k += at(cheese(.20, .15, wedge=1.0, seed=3), (.14, .04, .18), (0, -.9, 0)) + at(cup(0x7fc4e8, 0xfffaf0, False, .075), (.42, .04, .19)); ps += at(k, (.0 + .78 * 0 + .74, 1.36, B + .04))
    # Kova, tabure ve öndeki saman
    ps += at(bucket(.25, .42, 0x8fc6e6, 0xffffff), (-2.10, 0, 4.10), (0, .5, 0)) + at(stool(), (-2.02, 0, 3.52), (0, .3, 0)) + at(pile(.60, 5), (2.10, 0, 4.10)) + at(fork(1.45), (2.33, .02, 4.02), (-.12, -.4, -.22))
    ps += at(barrow(), (-4.35, 0, 4.12), (0, .28, 0)) + at(roll(), (4.62, 0, 4.12), (0, -.22, 0)) + at(milk_can(.60, 0xeaf1f7, CORAL, 14), (3.55, 0, 4.32), (0, .4, 0))
    # Kırlangıç yuvası
    ps += at(nest_(), (1.42, 3.02, B + .34)); return ps


def barrow():
    """Nane yeşili el arabası, içinde saman ve kır çiçeği; burnu -x yönünde."""
    k = []; A = [(-.52, .62, .34), (.50, .70, .34), (.50, .70, -.34), (-.52, .62, -.34)]; D_ = [(-.30, .28, .20), (.34, .28, .20), (.34, .28, -.20), (-.30, .28, -.20)]
    for i in range(4):
        a, b, c, d = Vector(A[i]), Vector(A[(i + 1) % 4]), Vector(D_[(i + 1) % 4]), Vector(D_[i]); n = (b - a).cross(d - a); m = (a + b + c + d) / 4; n = n if n.dot(m - Vector((0, .45, 0))) > 0 else -n; k.append(patch([[d, c], [a, b]], [[MINT_D] * 2, [MINT] * 2], tuple(n), True))
    k.append(stem(MINT_L, [Vector(p) for p in A + A[:1]], [.030] * 5, 6)); k += [y for y in at(pile(.62, 8), (.0, .50, 0), (0, .3, 0), (1.02, .8, .78))]
    for s in (-1, 1): k += [stem(OAK, [(-.72, .20, s * .10), (-.2, .30, s * .24), (.5, .42, s * .30), (1.02, .56, s * .32)], [.036, .036, .034, .032], 7), stem(CORAL, [(.86, .515, s * .315), (1.06, .572, s * .322)], .046, 7), stem(OAK_D, [(.36, .36, s * .27), (.44, .0, s * .30)], .034, 6)]
    k += [ring(OAK_D, (-.74, .20, 0), .165, .042, (PI / 2, 0, 0), seg=16, tube=6), cyl(BRASS, (-.74, .20, 0), .045, .24, (PI / 2, 0, 0), seg=8)] + [stem(OAK_L, [(-.74 + .15 * CO(a), .20 + .15 * SI(a), 0), (-.74 - .15 * CO(a), .20 - .15 * SI(a), 0)], .018, 4) for a in (0, 1.05, 2.1)]
    return k + at(posy((0, 0, 0), (0xffffff, 0xff9ec7, 0xffd45c), 5, .13, .058, 2), (.10, .84, .16))


def roll():
    """Yuvarlak saman balyası; sarmal yüzü öne bakar."""
    R_, L = .50, .74; k = [lathe(0xeec156, [(R_ * .92, -L / 2), (R_, -L / 2 + .06), (R_, L / 2 - .06), (R_ * .92, L / 2)], (0, R_, 0), (PI / 2, 0, 0), seg=26), disc_((0, R_, L / 2), (0, 0, 1), R_ * .93, 0xf6d36b, 0xdba845, 26, .10, .0)]; shade(k[0], lambda g: 1 + .09 * np.sin(g[:, 2] * 34 + np.arctan2(g[:, 1] - R_, g[:, 0]) * 5))
    T = np.linspace(.6, 4.1 * TAU, 58); q = R_ * .90 / T[-1]; k.append(stem(0xffe08a, [(q * t * CO(t), R_ + q * t * SI(t), L / 2 + .012 + .03 * (1 - t / T[-1])) for t in T], [.010 + .016 * t / T[-1] for t in T], 5))
    for z in (-.17, .17): k.append(ring(0xff8fae, (0, R_, z), R_ + .004, .020, (PI / 2, 0, 0), seg=26, tube=4))
    return k + straw((0, .02, .30), .5, 12, 4, HAYS, .28, .1) + straw((-.1, 1.0, 0), .28, 8, 6, HAYS, .24, .15)


def bottle(milk, cap):
    return [lathe(milk, [(.062, .0), (.070, .02), (.070, .17), (.040, .24), (.036, .29)], seg=12), lathe(cap, [(.042, .28), (.046, .29), (.046, .33), (0, .34)], seg=10)]


def stool():
    ps = [lathe(OAK_L, [(0, .36), (.20, .355), (.225, .33), (.22, .29), (.0, .28)], seg=18)]; shade(ps[0], lambda g: 1 + .06 * np.sin(g[:, 0] * 40)); return ps + [stem(OAK_D, [(CO(a) * .11, .30, SI(a) * .11), (CO(a) * .19, .0, SI(a) * .19)], .034, 7, True) for a in (.5, 2.6, 4.7)]


def nest_():
    ps = [lathe(0xb08050, [(.02, -.16), (.13, -.10), (.19, .0), (.195, .04), (.14, .02), (0, -.02)], seg=14)]; wobble(ps[0], .02, 9, 2); shade(ps[0], lambda g: 1 + .13 * np.sin(g[:, 1] * 90 + np.arctan2(g[:, 2], g[:, 0]) * 5)); ps += straw((0, .03, 0), .17, 10, 3, (0xd9a86a, 0xb98550, 0xc9965c), .16, .1)
    for x, z, a in ((-.085, .05, -.4), (.085, .06, .4), (.0, -.02, 0)): p = Vector((x, .085, z)); ps += [ball(0x4a5a78, p, (.068, .072, .066), detail=2), ball(0xffe3c4, p + Vector((SI(a) * .025, -.012, .030)), (.050, .050, .045), detail=2), spindle(0xffb23a, p + Vector((SI(a) * .06, .0, .06)), p + Vector((SI(a) * .11, .025, .13)), .030, 4, .1)] + [ball(0x2a2030, p + Vector((q * .030 + SI(a) * .04, .030, .055)), .011, detail=1) for q in (-1, 1)]
    return ps


def pile(s=1., seed=0):
    """Kabarık saman yığını, orijin yerde ortası."""
    r = random.Random(seed); m, rows, cc = 18, [], []
    for t, (q, y) in enumerate(((1., .0), (.98, .10), (.84, .26), (.60, .40), (.32, .49), (.0, .53))):
        rows.append([Vector((q * .80 * s * (1 + .09 * math.sin(k * 2.0 + t) + .06 * math.sin(k * 5 + t * 2)) * CO(-k * TAU / m), y * s * (1 + .10 * math.sin(k * 3 + t)), q * .66 * s * (1 + .09 * math.cos(k * 2.0 + t * 1.3)) * SI(-k * TAU / m))) for k in range(m)] if q else [Vector((0, y * s, 0))]); 
        if q: rows[-1].append(rows[-1][0])
        cc.append([mix(0xdba845, 0xffe08a, min(max(y * 1.5 + .22 * math.sin(k * 2.7 + t * 1.9), 0), 1)) for k in range(m)] if q else [_rgb(0xffe490)]); 
        if q: cc[-1].append(cc[-1][0])
    ps = [patch(rows, cc, (0, 1, 0))]
    for i in range(int(16 + 12 * s)):
        a = r.random() * TAU; q = math.sqrt(r.random()) * .74; y = .52 * (1 - (q / .82) ** 2) * s; p = Vector((q * .84 * s * CO(a), max(y, .03), q * .68 * s * SI(a))); d = Vector((CO(a + r.uniform(-1.2, 1.2)), r.uniform(-.05, .55), SI(a + r.uniform(-1.2, 1.2)))).normalized(); L = r.uniform(.20, .34) * (.5 + .5 * s); ps.append(spindle(HAYS[i % 3], p - d * L * .4, p + d * L * .6 + Vector((0, .05, 0)), .021, 3, .5))
    return ps


def front(G):
    """Alçak taş ön duvar, kapı dikmeleri, dışa açılmış kapı kanatları, paspas, dışarıdaki taşlar."""
    ps = []; z = F + .16; r = random.Random(8)
    for s in (-1, 1):
        a0, a1 = 1.30, W + .40; ps += [plank(CR_D, (s * (a0 + a1) / 2, .43, z), (a1 - a0, .11, .44), seed=s, bevel=.04, seg=2, tip=.2), box(0xa88d74, (s * (a0 + a1) / 2, .18, z), (a1 - a0 - .05, .42, .28), bevel=.02, seg=1)]
        ps += warm(pillows(lambda a, b, h: Vector((s * a, b, z + .13 + h)), courses(a0, a1, -.06, .38, .50, .22, 21 + s, .3), ST_, 5, .07, .2, .010, .6), UP(0, .7), .5)
        x = s * 1.22; ps += [lathe(OAK, [(.17, -.05), (.175, .10), (.135, .17), (.125, .92), (.15, .96), (.15, 1.02), (.06, 1.05)], (x, 0, z), seg=12), ball(CR, (x, 1.13, z), .13, detail=2)] + ivy([(x + s * .05, .02, z + .14), (x - s * .03, .36, z + .15), (x + s * .05, .74, z + .14)], 9, .13, 3 + s, (0, .2, 1))
        # Kapı kanadı: yarım boy, dışa açık
        k = [plank((RED, RED_L, RED_D, RED)[i], (.115 + i * .225, .44, 0), (.215, .82, .07), seed=i + s, bevel=.022, tip=.2) for i in range(4)] + [plank(CR, (.45, y, .05), (.90, .13, .05), seed=y, bevel=.02) for y in (.12, .76)] + [plank(CR, (.45, .44, .045), (.98, .11, .04), (0, 0, q * .60), seed=q, bevel=.016) for q in (-1, 1)] + [plank(CR, (x_, .44, .052), (.11, .80, .05), seed=x_, bevel=.02) for x_ in (.055, .845)]
        ps += at(k if s > 0 else at(k, (-.90, 0, 0)), (x + s * .10, .0, z + .20), (0, -s * .38, 0))
        ps += at(posy((0, 0, 0), (0xffffff, 0xffd45c, 0xff9ec7), 6, .16, .062, 5 + s), (s * (W - .5), .48, z))
    ps += mat_(); ps.append(plank(OAK_D, (0, -.02, z + .02), (2.2, .12, .34), seed=4, bevel=.03, seg=2))
    ps += [stone_((.02, -.03, z + .62), (.74, .10, .34), 1.1, 0xe3d6c2, 14, ry=.04), stone_((-.22, -.05, z + 1.20), (.46, .085, .25), 2.4, 0xd8cbb8, 12, ry=-.12), stone_((.30, -.06, z + 1.66), (.36, .07, .22), 4.2, 0xc6b7a4, 11, ry=.2)]
    for i in range(20):
        x = -W + .2 + i * (2 * W - .4) / 19; 
        if abs(x) < 1.0: continue
        p = Vector((x + r.uniform(-.1, .1), -.05, z + .36 + r.uniform(0, .35))); ps += [blade(0x5b8a4e, 0x9cc46a, [p, p + pol(b, .07, .15 + .05 * (i % 2)), p + pol(b, .17, .20 + .07 * (j % 2))], [.036, .032, 0], .2) for j, b in enumerate((.3, 1.6, 2.7, 4.2, 5.4))]
    return ps


def mat_():
    """Kapı paspası: örgü, saçaklı."""
    ps = [box(0xffa07c, (0, .055, 4.52), (1.50, .06, .62), bevel=.025, seg=1)]
    for j, (c, w, d) in enumerate(((0xffd9b0, 1.30, .46), (0x8fd0a8, 1.10, .30), (0xfff6e6, .92, .16))): ps.append(patch([[(-w / 2, .088 + j * .003, 4.52 + d / 2), (w / 2, .088 + j * .003, 4.52 + d / 2)], [(-w / 2, .088 + j * .003, 4.52 - d / 2), (w / 2, .088 + j * .003, 4.52 - d / 2)]], [[c] * 2] * 2, (0, 1, 0)))
    return ps + [stem(0xfff1d6, [(s * .75, .05, 4.27 + i * .083), (s * .86, .035, 4.27 + i * .083 + .01)], .018, 4, True) for s in (-1, 1) for i in range(7)]


def loft(G):
    """Arka duvarın kesik üstü: samanlık katı. Kalaslar, balyalar, taşan saman; arkası karanlığa iner."""
    ps = []; r = random.Random(14); y = H + .14
    for i in range(24): w = (2 * W + .9) / 24; x = -W - .45 + w * (i + .5); L = r.uniform(1.25, 1.45); ps.append(plank(mix(OAK_L, 0xb97c4b, r.random()), (x, y, B + .18 - L / 2), (w - .02, .10, L), seed=i, bevel=.02, tip=.4))
    for x, s, k in ((-4.6, 1.25, 1), (-3.55, .9, 2), (-1.2, 1.05, 3), (2.3, 1.0, 4), (4.75, 1.3, 5)): ps += at(pile(s, k), (x, y + .03, B - .72), (0, k, 0))
    ps += at(hay_bale(.95, .55, .60, 3), (-2.45, y + .05, B - .62), (0, .15, 0)) + at(hay_bale(.95, .55, .60, 6), (3.55, y + .05, B - .60), (0, -.12, 0)) + at(crate(.62, .46, .34), (.35, y + .05, B - .55), (0, .2, 0)) + [x_ for i in range(5) for x_ in at(apple((0xf5493f, 0xa9d65c)[i % 2], .8), tuple(Vector((.35, y + .36, B - .55)) + pol(i * 2.4, .15 if i else 0, .04)))] + at(basket(.24, .24), (1.25, y + .05, B - .55))
    for i in range(17): x = -5.4 + i * .675 + r.uniform(-.15, .15); ps += straw((x, y + .04, B + .12), .24, 7, i + 90, HAYS, .34, .02)   # kirişten sarkan saplar
    X = [x * (W + 3.0) / 17 for x in range(-17, 18)]; cs = ((B - 1.0, 0x7a5638), (B - 1.35, 0x5f4430), (B - 1.9, 0x493427), (B - 2.7, BG)); fade = lambda x: smooth((abs(x) - W + .2) / 3.0)
    G += bands([[(x, y - .06 - .1 * i, z + .10 * abs(x / W) ** 3 * i) for x in X] for i, (z, _) in enumerate(cs)], [[mix(_rgb(c) * (1 + (.08 * math.sin(k * 2.1) if i < 2 else 0)), BG, fade(x)) for k, x in enumerate(X)] for i, (_, c) in enumerate(cs)])
    return ps


def dark(G):
    """Yanlarda ve önde dışarısı: duvar üstünden ve eşikten yumuşakça karanlığa."""
    for s in (-1, 1):
        Z = np.linspace(B - 1.4, F + .30, 16); G += bands([[(s * (W + d), (top(z) if z > B else H) + .02 - e, z + (d * .25 if z > 4 else 0)) for z in Z] for d, e in ((.40, .06), (.75, .14), (1.3, .35), (2.1, .7))], [[_rgb(c) * (1 + (.07 * math.sin(k * 1.9) if i < 2 else 0)) for k in range(16)] for i, c in enumerate((0x7a5638, 0x5d432f, 0x49342a, BG))])
    X = [x * (W + 2.9) / 17 for x in range(-17, 18)]; cs = ((F - 2.4, -.06, BG), (F - 1.2, -.06, 0x5d4634), (F + .10, -.06, 0x8a6e4c), (F + .75, -.07, 0x7f6446), (F + 1.35, -.09, 0x634c38), (F + 2.1, -.12, 0x4b372a), (F + 3.0, -.2, BG)); fade = lambda x: smooth((abs(x) - W + .3) / 2.9)
    G += bands([[(x, y, z - .10 * abs(x / W) ** 3 * max(i - 2, 0)) for x in X] for i, (z, y, _) in enumerate(cs)], [[mix(_rgb(c) * (1 + (.09 * math.sin(k * 2.3 + i) if 1 < i < 5 else 0)), BG, fade(x)) for k, x in enumerate(X)] for i, (_, _, c) in enumerate(cs)])


def beams(A):
    """Toplamalı ışık: pencerelerden inen huzmeler, fenerlerin haleleri."""
    ps = []; c = lin(0xffe2a0)
    for x in (-2.38, 2.38):
        for w0, w1, k in ((.44, .74, .050), (.27, .52, .045)):
            rows = [[(x * (1 - .16 * t) + u * (w0 + (w1 - w0) * t), 2.30 - 2.24 * t + .30 * (1 - t) * (1 - abs(u)), B + .20 + 2.45 * t) for u in (-1, -.6, 0, .6, 1)] for t in (0, .3, .65, 1)]; ps.append(patch(rows, [[c * k * e * f for e in (0, .75, 1, .75, 0)] for f in (1., .75, .40, 0)], (0, .6, 1)))
    for p, R_ in A:
        n = 20; o = [[p]] + [[p + Vector((q * R_ * CO(i * TAU / n), q * R_ * SI(i * TAU / n) * CO(.79), -q * R_ * SI(i * TAU / n) * SI(.79) * .0 + .05)) for i in range(n + 1)] for q in (.18, .38, .60, .80, 1)]; ps.append(patch(o[::-1], [[c * k] * (n + 1) for k in (0, .008, .035, .10, .20)] + [[c * .32]], (0, 0, 1)))
    return ps


def build():
    G, A = [], []; ps = floor() + back(G, A) + sides() + troughs() + corner(-1) + corner(1) + props(G) + front(G) + loft(G); dark(G)
    o = join(ps); c = join(dividers() + name_boards()); print('ham', tris(o) + tris(c)); ao([o], 1.1, .60, rays=18, ground=False, blockers=[c]); ao([c], .8, .26, rays=18, ground=False, blockers=[o]); o = join([o, c], 'da_room'); o['aci'] = 50
    g = join(G, 'da_glow'); g['aci'] = 180; S = Vector((3, 11, 8)).normalized()
    cull(o, small=.03, ground=False, sun=S); cull(g, blockers=[o], small=9, ground=False)
    b = join(beams(A), 'da_isin'); b['aci'] = 180; p = join(pile(1.12, 2), 'da_pile'); p['aci'] = 60; ao([p], .5, .45, rays=16)
    return [o, g, b, p]


def pose(objs): return objs
