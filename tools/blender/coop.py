"""Tavuk kümesi: boş yer, 5 seviye bina, bahçe, folluk, yumurta. Yerler src/world/coop.ts ile aynı.

  coop_site, coop_1..5: orijin COOP_POS (binanın ortası, y=0), önü +z. Kapı (0, 1.12, 1.1), rampa z=2.3'e iner. Folluk yeri (-1.45, 0, 1.75) boş bırakıldı.
     Kamera arkasını görmediği için arka yüzler silinmiştir (`cull`): döndürülmez. Yükseklik: 1-2: 3.95, 3: 4.1, 4: 4.35, 5: 4.6.
     Seviyeler birbirinin üstüne eklenir: 1 küçük ev + çatıda koca yumurta, 2 solda folluk kutusu + çiçeklik, 3 çatı penceresi + horozlu rüzgârgülü,
     4 sağda külahlı kule + fener, 5 altın yumurta + taç, flamalar, çiçekli kapı.
     Fener camı (seviye 4, 5): (.72, 1.40, 1.36).
  coop_yard: orijin bahçenin ortası = ((YARD.minX+YARD.maxX)/2, 0, (YARD.minZ+YARD.maxZ)/2) = (5.75, 0, -11.2). Yemlik ve suluk FEEDER/TROUGH noktasında, çit doğuda (x=+3.45).
  nest: orijin folluğun ortası, y=0; içi y=.13'te. egg: orijin yumurtanın ortası, gerçek ölçüsünde (.25 x .32); beyaza yakın, EGG_COLORS ile çarpılır."""
from kit import *
from lib import _rgb
from props import petals

PINK, PINK_D, BUTTER, BUTTER_D, MILK = 0xff9bb5, 0xf58fae, 0xffe7b3, 0xf6d592, 0xfff6e6
W, RW, D, EY, RY = 2.36, 3.00, 1.32, 2.02, 3.22   # gövde eni, çatı eni, yamaç derinliği, saçak ve mahya yüksekliği


def base(level):
    ps = []
    # Ayaklar taşlara oturur, taban kirişi
    for x in (-1.05, 1.05):
        for z in (-.8, .86):
            ps.append(post(TIMBER, x, z, .08, .56, .12, seg=9)); ps.append(stone_((x, .07, z), (.21, .12, .19), x * 3 + z + 6, seg=9))
    ps.append(plank(OAK_D, (0, .56, 0), (2.62, .17, 2.12), seed=1, bevel=.04, seg=1))
    for i in range(9): ps.append(plank((OAK, OAK_L)[i % 2], (-1.16 + i * .29, .655, 1.06), (.275, .05, .34), seed=i, bevel=.015))
    # Gövde: dik tahtalar, yuvarlak köşe direkleri
    ps.append(box(BUTTER_D, (0, 1.37, 0), (W - .06, 1.46, 1.92), bevel=.03, seg=1))
    ps += gable_wall(W - .16, .64, lambda x: 2.12, None, .955, BUTTER, BUTTER_D, 9, 4)
    for s in (-1, 1):
        ps.append(post(MILK, s * (W / 2 - .02), .98, 0.62, 2.16, .105, seg=9)); ps.append(post(MILK, s * (W / 2 - .02), -.96, 0.62, 2.16, .105, seg=7))
        # Yan alınlık
        g = [(s * (W / 2 - .03), .66, -.96), (s * (W / 2 - .03), .66, .96), (s * (W / 2 - .03), 2.10, .96), (s * (W / 2 - .03), 3.08, 0), (s * (W / 2 - .03), 2.10, -.96)]
        ps.append(fan((s * (W / 2 - .03), 1.5, 0), g, _rgb(BUTTER), _rgb(BUTTER_D), (s, 0, 0)))
        for k in range(5): z = -.72 + k * .36; ps.append(brick(0xe6c07c, (s * (W / 2 - .025), .66 + .66 + (.5 - abs(z) * .5) * .5, z), (.03, 1.34 + (1 - abs(z)) * .5, .03)))
    ps.append(plank(MILK, (0, .78, 1.03), (W - .2, .12, .07), seed=2, bevel=.02))
    ps += roof()
    return ps


def roof():
    ps = []
    for s in (1, -1):
        F = gableF(RW, D, RY, RY - EY, s, .30, .15)
        ps += shingles(F, 6, 9, PINK, PINK_D, 3) if s > 0 else [patch([[F(u, t) for u in np.linspace(0, 1, 5)] for t in (0, .5, 1)], [[_rgb(PINK_D)] * 5] * 3, (0, 1, -1))]
        ps += slab(F, 0xe6c79c, .10, 9, 4, edge=MILK, deck=PINK_D)
        for u in (0, 1):  # alınlık pervazı
            q = [F(u, t) + Vector(((u - .5) * .10, -.045, 0)) for t in (0, .25, .5, .75, 1.0, 1.05)]
            ps.append(beam(MILK, q, .09, .20, (1, 0, 0)))
            ps.append(ball(MILK, F(u, 1.05) + Vector(((u - .5) * .10, -.05, 0)), .10, detail=1))
    F = gableF(RW, D, RY, RY - EY, 1, .30, .15)
    ps += ridge([F(u, 0) + Vector((0, .04, 0)) for u in np.linspace(-.02, 1.02, 10)], MILK, .115)
    # Saçakta süt damlası gibi fisto
    for i in range(13):
        u = (i + .5) / 13; p = F(u, 1.02); ps.append(ball(MILK, p + Vector((0, -.12, -.03)), (.105, .085 + .03 * (i % 2), .05), detail=1))
    return ps


def front(level):
    """Kapı, rampa, kalp, pencere."""
    ps = []; z = 1.03
    # Yuvarlak kapı: kalın çerçeve, içi sıcak, eşikte saman
    n = 14; o = [(.40 * math.cos(k * TAU / n), 1.13 + .42 * math.sin(k * TAU / n), z + .015) for k in range(n)]
    ps.append(fan((0, 1.02, z + .015), o, 0xb8713a, [mix(0xc98544, 0x5e3a26, min(1, max(0, (y - .75) / .5))) for _, y, _ in o], (0, 0, 1)))
    ps.append(ring((MILK, MILK, MILK, MILK, 0xffc53a)[level - 1], (0, 1.13, z + .04), .44, .078, (math.pi / 2, 0, 0), (1, 1, 1.05), seg=20, tube=7))
    ps += straw((0, .70, z + .07), .30, 9, 3, L=.26, up=.5, sq=.22)
    # Rampa: iki yan kiriş, üç kalas, basamak çıtaları
    a, b = Vector((0, .64, 1.20)), Vector((0, .035, 2.34)); d = b - a; ang = math.atan2(a.y - b.y, b.z - a.z)
    for s in (-1, 0, 1): ps.append(plank((OAK_L, OAK, OAK_L)[s + 1], (a + b) / 2 + Vector((s * .215, 0, 0)), (.205, .055, d.length), (ang, 0, .02 * s), s + 2, .018))
    for i in range(5): ps.append(plank(OAK_D, a.lerp(b, .12 + i * .185) + Vector((0, .045, .02)), (.62, .05, .065), (ang, .02 * (i % 2 * 2 - 1), 0), i, .015))
    # Sağda pencere
    ps += at(window_('round', .48, frame=MILK), (-.78, 1.36, z))
    # Kalp: sağda, kabarık
    h = [(0, -.13), (-.10, -.04), (-.145, .05), (-.115, .115), (-.055, .12), (0, .075), (.055, .12), (.115, .115), (.145, .05), (.10, -.04)]
    hf = fan((0, .01, .06), [(x * 1.25, y * 1.25, 0) for x, y in h], 0xff7fa2, 0xf0648c, (0, 0, 1)); hf['aci'] = 180
    ps.append(place(hf, (.80, 1.24, z + .03), (0, 0, -.08), 1.1))
    return ps


def big_egg(level):
    """İmza: mahyadaki saman yuvada koca yumurta. 5. seviyede altın ve taçlı."""
    k = (1, 1, 1, 1, 1.14)[level - 1]; gold = level == 5; y = RY + .02; ps = []
    for i in range(3):
        R = (.50, .42, .33)[i] * k; ps.append(ring((0xe8b94f, 0xf6d36b, 0xdca63f)[i], (0, y + .06 + i * .085, 0), R, .095, seg=16, tube=5, scale=(1.12, 1, .82)))
    q = ps[:]; [wobble(o, .02, 5, 1) for o in q]
    ps += straw((0, y + .20, .02), .50 * k, 16, 5, L=.34, up=.45, sq=.75)
    e = egg_(0xffd15a if gold else 0xfff6e9, .98 * k, None, 18, 10, 0xfff0b0 if gold else 0xf6bfa2, 9, 2)
    if gold: blend(e[0], 0xf0a52e, lambda g: np.clip(-g[:, 1] * 1.4 - .05, 0, .55)); blend(e[0], 0xfff3c0, lambda g: np.exp(-(((g - [.16, .22, .30]) / [.13, .17, .13]) ** 2).sum(1)) * .9)
    ps += at(e, (0, y + .56 * k, 0), (.06, .3, -.09))
    if gold:  # küçük taç: beş uçlu, pembe taşlı
        c = lathe(0xffb52e, [(.155, 0), (.165, .07), (.155, .075), (.135, .07)], seg=10); t = [c]
        for j in range(5): a = j * TAU / 5 + TAU / 4; t += [spindle(0xffb52e, pol(a, .155, .03), pol(a, .195, .22), .062, 4, .35, 0xffe08a), ball(0xff7fa2, pol(a, .20, .235), .032, detail=1)]
        ps += at(t, (-.105, y + 1.02 * k, .06), (.10, 0, -.13))
    return ps


def annex():
    """2. seviye: solda sundurma çatılı folluk kutusu; kemerli ağzından saman ve yumurta görünür."""
    ps = []; x0, x1 = -2.16, -1.12; cx = (x0 + x1) / 2
    for z in (-.5, .62): ps.append(post(TIMBER, x0 + .12, z, .02, .72, .085, seg=8))
    ps.append(plank(OAK_D, (cx, .70, .06), (1.10, .12, 1.36), seed=5, bevel=.03))
    ps.append(box(BUTTER_D, (cx, 1.08, .04), (.98, .72, 1.18), bevel=.03, seg=1))
    ps += at(gable_wall(.94, .74, lambda x: 1.50 + x * .22, None, 0, BUTTER, BUTTER_D, 4, 8), (cx, 0, .63))
    ps.append(post(MILK, x0 + .05, .62, .72, 1.42, .075, seg=7))
    o = arch_pts(.56, .46, 6); ps.append(fan((0, .2, 0), [(x, y, 0) for x, y in o], 0xe8a552, [mix(0xffc96a, 0x8a5636, y / .5) for x, y in o], (0, 0, 1))); place(ps[-1], (cx - .02, .82, .70))
    ps.append(place(beam(MILK, [(x * 1.12, y + .02, 0) for x, y in o], .09, .08, (0, 0, 1)), (cx - .02, .82, .71)))
    ps += straw((cx - .02, .84, .74), .24, 10, 7, L=.24, up=.5, sq=.3); ps += at(egg_(0xfff1dc, .20, seg=10, rows=6), (cx - .06, .93, .70), (0, 0, .5))
    F = lambda u, t: Vector((-1.02 - 1.38 * t, 2.02 - .62 * t - .10 * math.sin(math.pi * t) + .05 * (2 * u - 1) ** 2, -.72 + 1.62 * u))
    ps += shingles(F, 4, 5, PINK, PINK_D, 8); ps += slab(F, 0xe6c79c, .08, 4, 4, edge=MILK, deck=PINK_D)
    for u in (0, 1): ps.append(beam(MILK, [F(u, t) + Vector((0, -.03, (u - .5) * .09)) for t in (0, .35, .7, 1.04)], .09, .16, (0, 0, 1)))
    return at(ps, (-.02, 0, .22)) + at(flower_box(.66, (0xff7fa2, 0xfff6e6, 0xffd45c), 3), (-.78, 1.07, 1.03))


def loft():
    """3. seviye: ön yamaçta çatı penceresi, mahyada horozlu rüzgârgülü, yanda merdiven."""
    ps = []; x, zf, y0 = -.80, 1.02, 2.30
    ps.append(box(BUTTER, (x, y0 + .18, zf - .42), (.66, .66, .86), bevel=.03, seg=1))
    tri = lambda q: y0 + .83 - abs(q) * .95
    ps += at(gable_wall(.68, y0 - .16, tri, None, 0, BUTTER, BUTTER_D, 3, 5, .04), (x, 0, zf))
    ps += at(window_('arch', .34, .44, frame=MILK, sill=MILK), (x, y0 + .02, zf + .045))
    for s in (-1, 1):
        F = gableF(1.16, .56, y0 + .96, .58, s, .2, .04, x, zf - .36, 'z', 0)
        ps += shingles(F, 3, 3, PINK, PINK_D, 11 + s, lift=.025); ps += slab(F, 0xe6c79c, .06, 3, 3, edge=MILK, deck=PINK_D)
        ps.append(beam(MILK, [F(1, t) + Vector((0, -.03, .035)) for t in (0, .5, 1.05)], .07, .13, (0, 0, 1)))
    ps += ridge([(x, y0 + 1.0 + .03 * k * (k - 3) / 3, zf + .27 - k * .28) for k in range(4)], MILK, .07, 6)
    # Rüzgârgülü
    c = []; m = 0x8a5636
    c.append(stem(m, [(0, 0, 0), (0, .74, 0)], [.035, .024], 6)); c.append(stem(m, [(-.30, .42, 0), (.30, .42, 0)], .02, 5))
    c += [spindle(BRASS, (.24, .42, 0), (.44, .42, 0), .075, 4, .15), spindle(BRASS, (-.42, .42, 0), (-.24, .42, 0), .07, 4, .3)]
    b = fuse([ball(0xff8f6e, (0, .80, 0), (.17, .14, .085)), ball(0xff8f6e, (.15, .95, 0), (.085, .10, .07)), ball(0xff8f6e, (-.17, .92, 0), (.09, .15, .05), (0, 0, .5))], .022, 3, 260)
    c += [b, spindle(0xffc53a, (.22, .95, 0), (.32, .93, 0), .032, 4, .1), ball(0x3a2430, (.18, .985, .06), .014, detail=1)]
    c += [ball(0xf0484f, (.12 + .05 * i, 1.055 - .012 * i, 0), (.035, .045, .03), detail=1) for i in range(3)] + [ball(0xf0484f, (.21, .87, 0), (.022, .038, .02), detail=1)]
    c += [spindle(0xffc53a, (-.14, .86, 0), (-.38, 1.0 + .10 * i, .0), .04, 4, .6, 0xffe08a) for i in range(3)]
    ps += at(c, (1.22, RY + .13, 0), (0, .35, .03), .92)
    return ps


def tower():
    """4. seviye: sağda taş ayaklı yuvarlak kule, külah çatı, bayrak; kapı feneri."""
    ps = []; x, z, R = 1.80, .02, .50
    w = lathe(BUTTER, [(R + .10, .0), (R + .03, .5), (R, 1.3), (R + .02, 2.42), (R + .05, 2.55), (0, 2.56)], (x, 0, z), seg=20); shade(w, lambda g: .97 + .05 * np.sin(np.arctan2(g[:, 2] - z, g[:, 0] - x) * 10)); ps.append(w)
    ps += stones_line([(x + (R + .10) * CO(a), 0, z + (R + .10) * SI(a)) for a in np.linspace(-.5, math.pi + .5, 14)], 9, (.17, .19, .13), 6)
    ps += stones_line([(x + (R + .06) * CO(a), .27, z + (R + .06) * SI(a)) for a in np.linspace(-.3, math.pi + .3, 14)], 7, (.15, .12, .11), 9)
    for y in (1.18, 2.40): ps.append(ring(MILK, (x, y, z), R + .015, .055, seg=20, tube=5))
    ps += at(at(window_('arch', .34, .58, frame=MILK, sill=OAK_D), (0, 1.52, R + .015)), (x, 0, z), (0, -.12, 0))
    ps += at(at(window_('round', .24, frame=MILK, t=.06), (0, .86, R + .035)), (x, 0, z), (0, .1, 0))
    F = coneF([(.03, 1.52), (.20, 1.02), (.42, .55), (.64, .20), (.84, .0)], x, z, 2.48, (-.10, 0))
    ps += shingles(F, 6, lambda j: (5, 7, 9, 10, 12, 13)[j], PINK, PINK_D, 5, closed=True)
    ps.append(lathe(MILK, [(.83, 2.47), (.80, 2.40), (.4, 2.44)], (x, 0, z), seg=20)); ps.append(lathe(PINK_D, [(0, 4.0), (.34, 3.05), (.76, 2.50)], (x - .02, 0, z), seg=14))
    ps.append(lathe(MILK, [(.0, .30), (.05, .26), (.085, .19), (.05, .10), (.12, .0), (.10, -.10)], (x - .10, 3.95, z), seg=9))
    ps += flag((x - .10, 4.18, z), 0xffc53a, .40, .34)
    ps += at(lantern(), (.72, 1.75, 1.36)); ps.append(stem(TIMBER, [(.72, 1.80, 1.0), (.72, 1.86, 1.2), (.72, 1.76, 1.36)], .024, 5, True))
    return ps


def party():
    """5. seviye: flamalar, çiçekli kapı kemeri, kapı yanında çiçek saksıları."""
    ps = []; r = random.Random(4); cs = (0xff7fa2, 0xfff6e6, 0xffd45c)
    ps += bunting((-1.62, 2.06, 1.50), (.02, 1.98, 1.58), 7, cs, .16, .2); ps += bunting((.02, 1.98, 1.58), (1.46, 2.12, 1.44), 6, cs, .14, .2)
    for i in range(15):
        a = math.pi * (-.16 + 1.32 * i / 14); p = Vector((.53 * math.cos(a), 1.13 + .56 * math.sin(a), 1.11))
        ps.append(leaf(LEAFS[i % 3], p + Vector((r.uniform(-.04, .04), r.uniform(-.04, .04), -.01)), (math.cos(a) * .6, .5, .9), .21, .62, .3, r.random() * 6))
        if i % 2 == 0: ps += blossom(tuple(p + Vector((0, 0, .06))), .092, cs[(i // 2) % 3], 0xffc53a, (math.cos(a) * .4, .4, 1))
    for s in (-1, 1):
        x = s * .62; ps.append(lathe(0xe8925f, [(0, .02), (.12, .02), (.165, .22), (.19, .23), (.19, .30), (.0, .27)], (x, 0, 1.66), seg=11))
        ps += posy((x, .27, 1.66), cs, 4, .18, .092, 5 + s)
    return ps


def coop(level):
    ps = base(level) + front(level) + big_egg(level)
    if level >= 2: ps += annex()
    if level >= 3: ps += loft()
    if level >= 4: ps += tower()
    if level >= 5: ps += party()
    # Çevre kümesi: yem çuvalı, kova, ot
    ps += at(sack(0xe9cf9c, 0xffc53a, seed=1), (1.05, 0, 1.42), (0, -.25, 0), .82)
    if level >= 3: ps += at(sack(0xdcbf8c, 0xffc53a, seed=2), (1.42, 0, 1.22), (0, .3, .08), .66)
    b = [lathe(0x7fb6d9, [(.10, 0), (.14, .24), (.155, .245), (.155, .27), (.125, .26), (.11, .12), (0, .12)], seg=11), stem(0x8a93a6, [(-.14, .25, 0), (-.08, .38, .03), (.08, .38, .03), (.14, .25, 0)], .012, 4), fan((0, .20, 0), [pol(-k * TAU / 8, .115, .19) for k in range(8)], 0xffe08a, 0xf2c14e, (0, 1, 0))]
    ps += at(b, (.62 if level < 5 else 1.02, 0, 1.78 if level < 5 else 1.86), (0, .4, 0))
    ps += straw((.0, 0, 1.75), .95, 14, 9, L=.28, up=.06, sq=.8)
    ps += posy((-1.12, 0, 1.12), (0xffffff, 0xffd45c), 4, .17, .066, 3)
    o = join(ps, f'coop_{level}'); footing(o, .3, 0xe2c79a, .35)
    ao([o], 1.0, .62, rays=20)
    if level >= 4: glow_up(o, [(.72, 1.75, 1.36)])
    o['aci'] = 55; return cull(o, small=.02)


# ---------------------------------------------------------------- boş yer, bahçe, folluk

def soil_patch(rx, rz, c, c1, seed=0, n=28, h=.05, k=.06):
    """Kenarı düzensiz, çimene yumuşak inen toprak alan."""
    r = random.Random(seed); f = [1 + k * math.sin(3 * a + seed) + k * .7 * math.sin(5 * a + seed * 2) for a in np.linspace(0, TAU, n, endpoint=False)]
    rows, cs = [], []; bm = bmesh.new(); cc = [_rgb(c) * 1.03]; m = bm.verts.new(P((0, h, 0))); rg = []
    for s, y, q in ((.24, h, 1.01), (.48, h, 1.0), (.72, h * .95, .98), (.91, h * .7, .95), (1.0, -.02, .82)):
        rg.append([bm.verts.new(P((rx * s * f[i] * math.cos(i * TAU / n), y + .010 * math.sin(i * 2.3 + s * 9) * (y > 0), rz * s * f[i] * math.sin(i * TAU / n)))) for i in range(n)])
        cc += [mix(c, c1, .5 + .5 * math.sin(rx * s * f[i] * math.cos(i * TAU / n) * 2.1 + seed) * math.cos(rz * s * f[i] * math.sin(i * TAU / n) * 2.7 + 1)) * q for i in range(n)]
    for i in range(n): bm.faces.new((m, rg[0][i], rg[0][(i + 1) % n]))
    for a, b in zip(rg, rg[1:]):
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    if sum(x.normal.z for x in bm.faces) < 0:
        for x in bm.faces: x.normal_flip()
    from lib import _obj
    o = _obj(bm, np.array(cc)); o['aci'] = 80; return o


def site():
    ps = [soil_patch(2.05, 1.72, 0xcfa06c, 0xbd8c5a, 2)]
    # Köşe kazıkları ve ip
    c = [(-1.45, -1.05), (1.45, -1.05), (1.45, .95), (-1.45, .95)]
    for x, z in c: ps.append(post(OAK_L, x, z, 0, .55, .06, .05 * (x > 0) - .02, seg=7)); ps.append(lathe(0xff7fa2, [(.072, .40), (.078, .42), (.078, .48), (.07, .50)], (x, 0, z), seg=7))
    for (a, b), (d, e) in zip(c, c[1:] + c[:1]): ps.append(stem(ROPE, [(a, .43, b), ((a + d) / 2, .36, (b + e) / 2), (d, .43, e)], .018, 4))
    # Temel taşları ve kalas yığını
    for i, (x, z, s) in enumerate([(-1.0, -.7, 1), (.95, -.72, 1.1), (1.0, .55, .95), (-1.0, .55, 1.05)]): ps.append(stone_((x, .10, z), (.22 * s, .15, .20 * s), i * 1.3 + .4, seg=10))
    for i in range(7):
        k = (0, 0, 0, 1, 1, 2, 2)[i]; x = (-.24, 0, .24, -.12, .12, -.05, .10)[i]
        ps.append(plank((OAK_L, OAK, 0xf0c890)[i % 3], (.02 + .03 * math.sin(i * 3), .115 + k * .125 + (.05 if i == 6 else 0), -.10 + x), (1.70 - .10 * k, .115, .225), (.05 if i == 6 else 0, .05 * math.sin(i * 2.7) + (.3 if i == 6 else 0), 0), i, .022))
    for z in (-.32, .30): ps.append(plank(OAK_D, (z * .3 - .4 * (1 if z > 0 else -1), .06, -.10), (.13, .09, .80), (0, .05, 0), z, .02))
    # Boş tabela: üstünde kabartma yumurta
    ps += [post(TIMBER, 1.30, 1.14, 0, 1.30, .075, seg=8), plank(OAK_L, (1.30, 1.10, 1.23), (1.02, .62, .08), (0, 0, .03), 2, .035, 2), plank(OAK, (1.30, 1.10, 1.26), (.90, .50, .06), (0, 0, .03), 4, .02)]
    e = egg_(0xfff6e9, .38, seg=12, rows=7, freck=0xf6bfa2, n=6, seed=3); ps += at(e, (1.30, 1.10, 1.29), (0, 0, .03), (1, 1, .3))
    for s in (-1, 1): ps += [leaf(LEAFS[0], (1.30 + s * .24, 1.02, 1.31), (0, .1, 1), .22, .6, .2, 1.0 if s > 0 else 2.1)]
    # Kova, çekiç, saman
    ps += at(barrel(.17, .30, OAK, 10), (-1.45, .03, 1.35)); ps += at([stem(OAK_L, [(0, 0, 0), (0, .02, .42)], .025, 5, True), box(0x8a93a6, (0, .03, .43), (.22, .08, .08), bevel=.015, seg=1)], (.30, .50, -.35), (0, .9, 0))
    ps += straw((-.6, .03, .95), .5, 12, 2); ps += posy((1.62, 0, 1.30), (0xffffff, 0xff9ec7), 4, .16, .066, 3)
    o = join(ps, 'coop_site'); o['aci'] = 55; ao([o], .5, .55, rays=20); return cull(o, small=.012)


def hen_fence(z0, z1, x, n=5):
    """Kalın, seyrek, iki kuşaklı bahçe çiti; uçları yuvarlak."""
    ps = []
    for i in range(n):
        z = z0 + (z1 - z0) * i / (n - 1)
        b = lathe(MILK, [(.10, -.05), (.098, .2), (.088, .55), (.10, .60), (.115, .68), (.10, .77), (.055, .83), (0, .845)], (x, 0, z), seg=10); blend(b, PINK, lambda g: np.clip((g[:, 1] - .60) * 30, 0, .75)); b['aci'] = 100; ps.append(b)
        ps += [leaf(LEAFS[(i + k) % 3], (x - .12 + .06 * k, .05, z + .1 - .1 * k), (-.4 + .4 * k, .8, .5), .2, .55, .3, k * 2 + i) for k in range(3)]
        if i < n - 1:
            z2 = z0 + (z1 - z0) * (i + 1) / (n - 1)
            for y, q in ((.26, .01), (.51, -.012)): ps.append(beam(0xfdf0dc, [(x - .02, y, z), (x - .025, y + q - .012, (z + z2) / 2), (x - .02, y, z2)], .07, .115, (1, 0, 0)))
    return ps


def yard():
    ps = [soil_patch(3.10, 1.78, 0xecd2a0, 0xdfc08a, 1, 34)]; place(ps[0], (0, 0, -.3))
    ps += at(straw((0, 0, 0), 2.6, 46, 6, L=.26, up=.04, sq=.52), (-.2, .045, -.2))
    ps += hen_fence(-2.9, 1.5, 3.45)
    # Suluk: oyuk kütük, çakıl; yemlik: tahta tekne ve pembe çatılı yem kutusu
    t = [beam(OAK, [(-.52, .20, 0), (0, .19, 0), (.52, .20, 0)], .42, .26, (0, 0, 1)), patch([[(-.44, .325, -.14), (0, .33, -.15), (.44, .325, -.14)], [(-.46, .335, 0), (0, .335, 0), (.46, .335, 0)], [(-.44, .325, .14), (0, .33, .15), (.44, .325, .14)]], [[0x8fdcf0] * 3, [0xc9f2fb] * 3, [0x8fdcf0] * 3], (0, 1, 0))]
    for s in (-1, 1): t += [plank(OAK_L, (0, .33, s * .19), (1.12, .10, .07), (0, 0, 0), s, .02), plank(OAK_L, (s * .53, .33, 0), (.07, .10, .42), (0, 0, 0), s, .02), plank(OAK_D, (s * .36, .05, 0), (.12, .12, .50), (0, 0, 0), s, .02)]
    ps += at(t, (2.45, .02, -.80), (0, 1.4, 0))
    f = [lathe(OAK, [(.36, 0), (.42, .13), (.44, .135), (.44, .17), (.38, .165), (.36, .09), (0, .09)], seg=16), fan((0, .19, 0), [pol(-k * TAU / 12, .375, .13) for k in range(12)], 0xffe08a, 0xf0bd48, (0, 1, 0)), lathe(BUTTER, [(.17, .15), (.19, .52), (.0, .52)], seg=12)]
    F = coneF([(.02, .40), (.13, .24), (.27, .08), (.37, 0)], 0, 0, .52); f += shingles(F, 3, lambda j: (5, 7, 9)[j], PINK, PINK_D, 3, closed=True, lift=.02, thick=.03); f += [lathe(PINK_D, [(0, .9), (.34, .52), (.1, .5)], seg=9), ball(MILK, (0, .95, 0), .055, detail=1)]
    r = random.Random(3)
    for k in range(12): a = k * 2.4; f.append(ball((0xffd45c, 0xf2b63c)[k % 2], pol(a, r.uniform(.24, .36), .18), .032, detail=0))
    ps += at(f, (2.35, .02, 1.0))
    # Saman balyası ve çiçek kümesi, çitin dibinde
    ps += at(bale(), (3.0, .0, -2.35), (0, -.3, 0)); ps += posy((3.22, 0, -1.72), (0xffffff, 0xff9ec7, 0xffd45c), 5, .2, .07, 7); ps += posy((3.2, 0, 1.62), (0xffd45c, 0xffffff), 4, .18, .07, 8)
    for i in range(5): ps.append(stone_((-2.9 + .25 * i + (.1 if i % 2 else 0), .02, 1.22 + .10 * (i % 2)), (.10 + .03 * (i % 3), .07, .09), i * 1.7 + 1, seg=7, rows=3))
    o = join(ps, 'coop_yard'); o['aci'] = 60; ao([o], .45, .5, rays=16, ground=False); return cull(o, small=.012)


def bale(w=.86, h=.50, d=.52):
    """Saman balyası: iki ip, uçlarından saplar taşar."""
    b = box(0xf0c75a, (0, h / 2, 0), (w, h, d), bevel=.07, seg=1); wobble(b, .015, 6); shade(b, lambda g: .95 + .09 * np.sin(g[:, 0] * 31 + g[:, 1] * 9)); ps = [b]
    for s in (-1, 1): ps.append(beam(0xff8fae, [(s * w * .24, 0, d / 2 + .012), (s * w * .24, h + .012, d / 2 - .02), (s * w * .24, h + .012, -d / 2 + .02), (s * w * .24, 0, -d / 2 - .012)], .045, .02, (1, 0, 0)))
    r = random.Random(4)
    for i in range(16):
        s = 1 if i % 2 else -1; p = Vector((s * w / 2, r.uniform(.08, h - .06), r.uniform(-d / 2, d / 2))); ps.append(spindle((0xffe08a, 0xe8b94f)[i % 3 == 0], p, p + Vector((s * .13, r.uniform(-.04, .08), r.uniform(-.05, .05))), .018, 3))
    return ps + straw((0, h, 0), .34, 8, 3, L=.2, up=.2)


def nest():
    ps = []
    for i, (R, y, t, c) in enumerate([(.53, .06, .10, 0xdca63f), (.55, .15, .095, 0xf2c95a), (.50, .23, .075, 0xffdc80)]):
        o = ring(c, (0, y, 0), R, t, seg=18, tube=6); wobble(o, .022, 6, i); shade(o, lambda g: .92 + .14 * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 13 + g[:, 1] * 40)); ps.append(o)
    ps.append(lathe(0xe0ad4a, [(0, .125), (.30, .14), (.48, .20)], seg=14))
    r = random.Random(7)
    for i in range(34):
        a = i * 2.4; R = r.uniform(.46, .60); y = r.uniform(.10, .29); b = a + math.pi / 2 + r.uniform(-.5, .5); p = Vector(pol(a, R, y)); d = Vector((CO(b), r.uniform(-.1, .35), SI(b))) * r.uniform(.12, .20)
        ps.append(spindle((0xffe392, 0xf2c14e, 0xe0a83e)[i % 3], p - d, p + d, .024, 3, .5))
    ps += straw((0, .15, 0), .34, 10, 5, L=.2, up=.15)
    o = join(ps, 'nest'); o['aci'] = 80; ao([o], .3, .5, rays=18); return o


def egg():
    o = egg_(0xffffff, .32, .125, 14, 8)[0]; o.name = o.data.name = 'egg'; shade(o, lambda g: .97 + .3 * g[:, 1]); o['aci'] = 180; return o


def build():
    out = [site()] + [coop(i) for i in range(1, 6)] + [yard(), nest(), egg()]
    for o in out:
        if tris(o) > (3000 if o.name in ('coop_yard', 'nest') else 9000): print('SINIR', o.name, tris(o))
    return out


def pose(objs):
    for i, o in enumerate(objs): o.location = P((i * 5, 0, 0))
    return objs
