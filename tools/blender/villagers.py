"""Sipariş panosundaki 8 köylünün baş-omuz modeli: k_<kimlik>, tek mesh, tek ifade.

Dünyada görünmezler, yalnız portreleri çekilir: `npm run koyluler` bu dosyayı `build/koyluler.glb` olarak yazar
(depoya ve oyun paketine girmez), oyunun portre stüdyosunda çekip `src/assets/koyluler/*.webp` üretir (tools/portreler). Resim panoda 44-56 birim
görünür: her birinin siluetini tek iri parça taşır (sarkık kulak, sivri burun, aşçı başlığı, muşamba, kuyruk, gaga, gözlük, fare kulağı).
Üçgen sınırı yoktur; ölçü, boyun yeri ve yüz dili guests.py ile aynıdır (kafa ortası (0,.98,.02), ön +z)."""
import os, sys
from guests import *
from guests import _kafaya
from canli import _g

UN = 0xfffaf2


# --- Ortak ------------------------------------------------------------------------------------

def _hex(c):
    s = [12.92 * v if v <= .0031308 else 1.055 * max(v, 0) ** (1 / 2.4) - .055 for v in c[:3]]
    r, g, b = [int(round(min(1, max(0, v)) * 255)) for v in s]
    return r << 16 | g << 8 | b


def kar(a, b, t): return _hex(mix(a, b, min(1, max(0, t))))


def kulak(renk, C, en, kalin, on=(0, 0, 1), ic=None, uc=None, icg=.72, cukur=.7, nu=22, alt=5):
    """Yassı, içi çukur kulak (kuyruk, bıyık da olur). C: orta çizgi; en, kalin: yarı ölçüler; on: ön yüzün yönü."""
    q = egri([[*p, e, k] for p, e, k in zip(C, en, kalin)], alt); m = len(q) - 1; R = [Vector(a[:3]) for a in q]
    def f(u, v):
        i = round(v * m); t = (R[min(i + 1, m)] - R[max(i - 1, 0)]).normalized(); n = Vector(on); n = (n - t * n.dot(t)).normalized(); w = t.cross(n)
        c, s = math.cos(2 * math.pi * u), math.sin(2 * math.pi * u); e, k = max(q[i][3], .001), max(q[i][4], .001)
        return R[i] + w * (e * c) + n * (k * s - (cukur * k * (1 - c * c) if s > 0 else 0))
    def boya(u, v):
        c, s = math.cos(2 * math.pi * u), math.sin(2 * math.pi * u); r = renk if uc is None else kar(renk, uc, (v - .45) / .4)
        if ic is None or s <= 0: return r
        return kar(r, ic, min((1 - abs(c) / icg) / .22, (v - .06) / .10, (.93 - v) / .08))
    return izgara(renk, f, nu, m, True, boya)


def yonlu(objs, pos, rot, poz=(0, 0, 0)):
    return [place(place(o, poz), pos, rot) for o in objs]


def yuzde(yz, x, y, *o, one=.4, lift=0.0):
    """Parçaları (öne bakan) yüzün o noktasına oturtur."""
    p, n = yz.on(x, y, lift); n = (n * (1 - one) + Vector((0, 0, 1)) * one).normalized()
    return [eksen(q, p, n) for q in o]


def ucburun(yz, y, renk, w=.040, h=.029):
    n = kubbe(renk, 14, 3, .2); deform(n, lambda g: np.stack([g[:, 0] * (1 + .35 * g[:, 1]), g[:, 1], g[:, 2]], 1)); p, nn = yz.on(0, y)
    d = (nn + Vector((0, .1, .5))).normalized(); i = eksen(kubbe(0xffffff, 8, 2, 0), p + nn * .020 + Vector((-w * .25, h * .40, .004)), (0, .4, 1), 0, (w * .28, h * .22, .006))
    return [eksen(n, p, d, 0, (w, h, .027)), i]


def gulus(yz, y, w, h, dis=0xffffff, renk=AGIZ, r=.0068, x=0.0, egik=0.0, kose=.16, lift=.007):
    """Açık gülüş: köşeleri yukarıda; egik: bir köşe daha yukarıda (muzip)."""
    a = lambda t: (x + w * t, y - kose * w * (1 - t * t) + egik * t); b = lambda t: (x + w * t, y - kose * w - (h - kose * w) * (1 - t * t) ** .62 + kose * w * abs(t) ** 8 + egik * t)
    return acik_agiz(yz, a, b, 20, 6, dis=dis, hat=renk, r=r, lift=lift) + [cizgi(yz, renk, [(x + s * (w - .006), y + egik * s - .002), (x + s * (w + .010), y + egik * s + .008), (x + s * (w + .014), y + egik * s + .020)], [r * .9, r * .8, r * .2], 2, 5) for s in (-1, 1)]


def biyikli(yz, x, y, renk=0xfffaf0, boy=.21, r=.0062, dy=.018):
    out = []
    for s in (-1, 1):
        for k in (1, 0, -1): q = yz.on(s * x, y + k * .028)[0]; out.append(boru(renk, [q - Vector((s * .01, 0, .01)), q + Vector((s * boy * .5, k * dy + .010, .012)), q + Vector((s * boy, k * dy * 2.4 - .006, -.03))], [r, r * .9, r * .4], 5, 2))
    return out


def bas(renk, *ek, tris_=5200): return fuse(list(ek), .019, 4, tris_)


def kollar(renk, el, poz, parmak=0):
    """poz: sol (+x) ve sağ kolun (rot) dönüşü; None = yok. Kol omuzda döner."""
    out = []
    for s, r in zip((1, -1), poz):
        if r is None: continue
        o = kolu(renk, el, f'k{s}', parmak, 900)
        if s < 0: o = kopya(o, (0, 0, 0), (0, 0, 0), (-1, 1, 1))
        out.append(place(o, (s * KOL[0], KOL[1], KOL[2]), r))
    return out


def bust(k, kafa, govde, poz=(0, 0, 0), ek=(), guc=.4):
    """Kafa parçaları kafa ortasına göre, gövde ve `ek` dünya konumunda verilir. poz: kafanın duruşu."""
    H = _kafaya(join(kafa)); place(place(H, (0, 0, 0), poz), KAFA); G = join([*govde, *ek])
    ao([H], .32, guc, ground=False, blockers=[G]); ao([G], .4, guc, ground=False, blockers=[H])
    return [join([H, G], f'k_{k}')]


def papatya(r, yaprak=0xffffff, orta=0xffc93d, n=10):
    """Öne (+z) bakan iri papatya: ayrık, dolgun taç yapraklar."""
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n; y = lathe(yaprak, profil([(0, 0), (.55, .22), (.98, .62), (.80, .92), (0, 1.04)], 3), seg=14); deform(y, lambda g: g * [.235, .78, .085]); blend(y, 0xd9cfe6, lambda g: .85 * np.clip((.42 - g[:, 1]) / .25, 0, 1))
        out.append(place(place(y, (0, .22, .05), (.16 + .06 * (i % 2), 0, 0)), rot=(0, 0, a)))
    g = kubbe(orta, 22, 5, .3); blend(g, 0xe08a2a, lambda q: .75 * np.clip((np.hypot(q[:, 0], q[:, 1]) - .6) / .3, 0, 1)); out.append(place(g, (0, 0, .06), scale=(.33, .33, .24)))
    return [place(o, scale=r) for o in out]


def basak(n=5, boy=.30, renk=0xf0c04a, sap=0xd9a53c):
    """Yukarı (+y) uzanan buğday başağı; dibi (0,0,0)."""
    out = [boru(sap, [(0, 0, 0), (.004, boy * .5, 0), (0, boy, 0)], [.010, .009, .006], 6, 2)]
    for i in range(n):
        y = boy * (.48 + .50 * i / n)
        for s in (-1, 1): t = yaprakcik(renk, (s * .006, y, .006), (s * .55, 1, .1), .080, .026, .7, seg=8); blend(t, 0xffe08a, lambda g: np.clip((g[:, 1] - y - .035) / .03, 0, 1)); out.append(t)
    out.append(yaprakcik(renk, (0, boy, .004), (0, 1, 0), .085, .025, .7, seg=8))
    return out


# --- Lale: sarkık kulaklı fırıncı tavşan ----------------------------------------------------------

def _lale():
    C, K, KA, TUR, TUR_K, KREM = 0xfff4ea, 0xdc9c62, 0xf3c594, 0xffb35c, 0xe88a35, 0xfffaf0
    b0 = bas(C, ball(C, (0, 0, 0), (.400, .345, .35), detail=4), *[ball(C, (s * .205, -.115, .12), (.205, .165, .19), detail=3) for s in (-1, 1)],
             *[ball(C, (s * .058, -.095, .318), (.086, .070, .070), detail=3) for s in (-1, 1)], ball(C, (0, -.170, .27), (.085, .05, .09), detail=3))
    leke(b0, KA, (.205, .070, .30), (.150, .175, .26), .35)
    yanak(b0, .245, -.100, .090, .1, .95, 0xff9d8a)
    yz = Yuzey(b0); kafa = [b0]
    for s in (-1, 1):                                         # sarkık kulak: tepeden çıkar, yanaktan aşağı düşer
        kafa.append(kulak(C, [(s * .15, .235, -.06), (s * .300, .300, -.05), (s * .420, .200, -.01), (s * .462, .010, .03), (s * .462, -.190, .065), (s * .430, -.340, .075), (s * .41, -.370, .075)],
                          [.05, .078, .098, .112, .114, .070, .01], [.05, .060, .056, .048, .044, .034, .008], (s * .75, .15, 1), None, K, cukur=.15)); blend(kafa[-1], KA, lambda g: .85 * np.clip((.27 - g[:, 1]) / .16, 0, 1) * np.clip((g[:, 1] + .22) / .2, 0, 1))
        kafa += [*goz(yz, s * .150, .012, .062, .080, .032), *kirpikli(yz, s * .150, .012, .062, .080, .032, s)]
        kafa.append(cizgi(yz, 0xc98d62, [(s * .100, .152), (s * .150, .164), (s * .206, .138)], [.006, .013, .006], 2, 6))
        for dx, dy in ((.0, .0), (.032, -.022), (-.006, -.036)): kafa += yuzde(yz, s * (.235 + dx), -.072 + dy, place(kubbe(0xe79a78, 8, 1, .1), scale=(.0085, .0085, .003)))
    kafa += ucburun(yz, -.056, 0xff7f8e)
    kafa += gulus(yz, -.118, .092, .100)
    # Kabarık fırıncı kepi ve bandında başak
    kep = lathe(TUR, profil([(.262, .040), (.300, .070), (.372, .130), (.375, .205), (.300, .275), (.150, .312), (0, .318)], 4), seg=48)
    deform(kep, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2]], 1) * (1 + .030 * np.cos(9 * np.arctan2(g[:, 0], g[:, 2])) * np.clip((.29 - g[:, 1]) / .12, 0, 1) * (g[:, 1] > .05))[:, None])
    blend(kep, 0xffd79a, lambda g: .8 * np.clip((g[:, 1] - .20) / .10, 0, 1)); blend(kep, TUR_K, lambda g: .6 * np.clip((.115 - g[:, 1]) / .05, 0, 1))
    bant = lathe(KREM, [(.250, -.050), (.283, -.048), (.291, -.036), (.293, .040), (.286, .056), (.255, .060)], seg=40)
    bs = [place(o, (.115, -.030, .275), (.10, .38, -.85)) for o in basak(4, .25)]
    kafa += [place(o, (0, .238, -.035), (-.13, 0, .10)) for o in (kep, bant, *bs)]
    b = armut(C, None, 1.02, 2600); ys = Yuzey(b); govde = [b]
    U = [0, .02, .08, .085, .3, .5, .7, .915, .92, .98, 1]
    govde.append(giysi(ys, TUR, lambda v: (-.62 - .2 * v, .62 + .2 * v), .640, .20, U, [0, .02, .055, .06, .3, .6, 1], .020, False, lambda u, v: KREM if (min(u, 1 - u) < .082 or v < .057) else TUR))
    for s in (-1, 1): govde.append(boru(KREM, [ys.on(s * .150, .625, .014)[0], ys.on(s * .19, .70, .014)[0], (s * .20, .75, .0)], .026, 6, 2, .55))
    # Kollarında taze somun
    so = fuse([ball(0xd98b45, (0, 0, 0), (.255, .105, .115), detail=4)], .014, 2, 2400); blend(so, 0xf0b169, lambda g: np.clip((g[:, 1] - .01) / .06, 0, 1)); sy = Yuzey(so)
    kes = [cizgi(sy, 0xffe6bd, [(x - .030, .010), (x, .046), (x + .036, .074)], [.008, .021, .008], 3, 7) for x in (-.135, -.045, .045, .135)]
    ek = [place(o, (0, .525, .385), (-.35, 0, .05)) for o in (so, *kes)]
    ek += kollar(C, C, ((-1.05, 0, -.42), (-1.05, 0, .42)), 0xe3b9a8)
    return bust('lale', kafa, govde, (0, 0, .05), ek)


# --- Kemal: una bulanmış köstebek değirmenci -------------------------------------------------------

def _kemal():
    K, KK, AC, MOR, KETEN = 0x967362, 0x6b4e42, 0xf0dccb, 0x6b4fa0, 0xf6ead6
    b0 = bas(K, ball(K, (0, .015, -.03), (.385, .365, .345), detail=4), *[ball(K, (s * .20, -.120, .06), (.205, .175, .20), detail=3) for s in (-1, 1)],
             ball(K, (0, -.085, .27), (.180, .135, .17), detail=3), ball(K, (0, -.062, .40), (.120, .095, .12), detail=3), ball(K, (0, -.045, .485), (.075, .062, .07), detail=3))
    leke(b0, AC, (0, -.140, .40), (.235, .135, .30), .28); blend(b0, KK, lambda g: .55 * np.clip((-.02 - g[:, 2]) / .12, 0, 1))
    # Un: tepede serpinti, yanakta el izi, burun ucunda
    blend(b0, UN, lambda g: .95 * np.clip((g[:, 1] - .285 + .035 * np.sin(g[:, 0] * 21 + 1) + .025 * np.sin(g[:, 2] * 26 + g[:, 0] * 11)) / .035, 0, 1))
    for c, r in (((-.320, -.070, .15), (.060, .050, .11)), ((-.285, -.145, .17), (.036, .030, .08)), ((.330, .010, .10), (.040, .055, .10))): leke(b0, UN, c, r, .45, .92)
    yanak(b0, .270, -.110, .072, .05, .55, 0xff8f86)
    yz = Yuzey(b0); kafa = [b0]
    for s in (-1, 1):                                         # şişe dibi gözlük: açık cam, içinde iri göz
        x, y = s * .150, .052; p, n = yz.on(x, y); n = (n * .35 + Vector((s * .05, .05, 1)) * .65).normalized(); c = p + n * .060
        cam = kubbe(0xf1f6ff, 28, 3, .15); blend(cam, 0xcfe0f7, lambda g: .8 * np.clip((-g[:, 1] - .1) / .7, 0, 1)); kafa.append(eksen(cam, c - n * .012, n, 0, (.118, .118, .030)))
        kafa += goz(Yuzey(cam), x + s * .000 - s * .012, y + .002, .060, .070, .018, one=.6, gomme=.35)
        kafa.append(eksen(place(ring(MOR, (0, 0, 0), .122, .0185, seg=34, tube=8), rot=(math.pi / 2, 0, 0)), c, n)); kafa.append(boru(MOR, [c + Vector((s * .118, .012, -.012)), (s * .360, .075, .12), (s * .385, .080, -.04)], .015, 7, 2))
        kafa.append(cizgi(yz, KK, [(s * .078, .205), (s * .150, .232), (s * .225, .196)], [.010, .024, .009], 3, 7, .004))
    z = yz.on(0, .05)[0].z; q = yz.on(.150, .052)[0]; kafa.append(boru(MOR, [(-.040, .066, q.z + .062), (0, .080, max(z, q.z) + .070), (.040, .066, q.z + .062)], .016, 7, 2))
    brn = ball(0xff8c9c, (0, -.030, .555), (.082, .066, .058), detail=4); blend(brn, 0xe8627a, lambda g: .7 * np.clip((-.045 - g[:, 1]) / .04, 0, 1)); kafa.append(brn)
    kafa.append(ball(0xffffff, (-.024, .006, .600), (.021, .013, .010), (-.5, 0, .2), detail=2))
    kafa += gulus(yz, -.150, .108, .090, dis=0xffffff)
    # Ağzının köşesinde başak: siluetin imzası
    kok = yz.on(.098, -.160)[0]; kafa += [place(o, tuple(kok + Vector((-.012, -.004, -.004))), (.30, .12, -1.20)) for o in basak(6, .47)]
    b = armut(K, None, 1.08, 2600); ys = Yuzey(b); govde = [b]
    govde.append(giysi(ys, KETEN, (0, 2 * math.pi), .73, .20, 40, [0, .03, .3, .6, .9, 1], .020, True, lambda u, v: KETEN))
    govde.append(giysi(ys, 0xd9b98c, lambda v: (-.55 - .25 * v, .55 + .25 * v), .600, .20, [0, .03, .5, .97, 1], [0, .04, .4, 1], .036, False))
    fl = ring(MOR, (0, .700, .015), .240, .052, (.12, 0, 0), (1.06, .85, .98), 30, 8); blend(fl, 0x8f74c4, lambda g: .8 * (g[:, 1] > .715)); govde.append(fl)
    for s in (-1, 1): govde.append(serit(MOR, (s * .020, .655, .275), (s * .45, -1, .30), .135, .070, (0, .2, 1), .030, 1.5))
    govde.append(ball(0x5a4090, (0, .660, .290), (.045, .038, .035), detail=3))
    return bust('kemal', kafa, govde, (0, .05, -.06), kollar(KETEN, 0xffb3a6, ((0, 0, .36), (0, 0, -.36))))


# --- Pofuduk: yanakları dolu hamster aşçı ------------------------------------------------------------

def _pofuduk():
    T, TK, KREM, BEYAZ, KIR = 0xc98a5a, 0x9c6238, 0xfff0da, 0xffffff, 0xff6a5a
    b0 = bas(T, ball(T, (0, .030, -.02), (.385, .335, .34), detail=4), *[ball(T, (s * .270, -.125, .055), (.245, .210, .225), detail=4) for s in (-1, 1)],
             *[ball(T, (s * .046, -.085, .322), (.068, .056, .056), detail=3) for s in (-1, 1)], ball(T, (0, -.175, .24), (.13, .07, .10), detail=3))
    blend(b0, KREM, lambda g: np.clip((-.012 - .42 * np.clip(np.abs(g[:, 0]) - .10, 0, 1) + .10 * np.clip(.10 - np.abs(g[:, 0]), 0, 1) * 10 * .35 - g[:, 1]) / .05, 0, 1) * np.clip((g[:, 2] + .02) / .08, 0, 1))
    leke(b0, KREM, (0, .12, .36), (.046, .17, .14), .5); blend(b0, TK, lambda g: .5 * np.clip((g[:, 1] - .20) / .12, 0, 1))
    yanak(b0, .300, -.105, .098, .05, 1.0, 0xff8f7f)
    yz = Yuzey(b0); kafa = [b0]
    for s in (-1, 1):
        k = lathe(T, profil([(.100, -.06), (.108, .03), (.080, .098), (0, .128)], 3), seg=22); deform(k, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2] * .45 - .02 * (g[:, 2] > 0) * np.clip(1 - (g[:, 0] / .08) ** 2, 0, 1)], 1))
        blend(k, 0xffa8a8, lambda g: np.clip((1.1 - np.sqrt((g[:, 0] / .070) ** 2 + ((g[:, 1] - .03) / .066) ** 2)) / .35, 0, 1) * (g[:, 2] > -.012)); kafa.append(place(k, (s * .315, .245, -.02), (-.05, s * .15, -s * .72)))
        kafa += goz(yz, s * .160, .030, .056, .066, .032)
        kafa.append(cizgi(yz, TK, [(s * .108, .140), (s * .160, .156), (s * .212, .134)], [.007, .015, .007], 2, 6))
    kafa += ucburun(yz, -.050, 0xf0707c, .034, .025)
    kafa.append(ikiyay(yz, .070, -.100, .026, .0085))
    kafa += acik_agiz(yz, lambda t: (.040 * t, -.124 + .002 * t * t), lambda t: (.040 * t, -.124 - .054 * (1 - t * t) ** .55), 12, 5, dis=0xffffff, r=.009, lift=.007)
    kafa += biyikli(yz, .150, -.085, 0xfffaf0, .20)
    # Aşçı başlığı: dik bant, üstünde sekiz boğumlu kabarık tepe
    bant = lathe(BEYAZ, [(.215, -.060), (.243, -.058), (.250, -.046), (.254, .100), (.246, .114), (.215, .116)], seg=44); blend(bant, 0xe3e6f2, lambda g: .7 * np.clip((.0 - g[:, 1]) / .06, 0, 1))
    tepe = lathe(BEYAZ, profil([(.225, .085), (.270, .120), (.352, .200), (.355, .285), (.265, .350), (.120, .372), (0, .366)], 4), seg=64)
    deform(tepe, lambda g: g * (1 + .055 * np.cos(8 * np.arctan2(g[:, 0], g[:, 2])) * np.clip((g[:, 1] - .09) / .08, 0, 1) * np.clip((.375 - g[:, 1]) / .06, 0, 1))[:, None] ** [1, 0, 1])
    blend(tepe, 0xd5daec, lambda g: .75 * np.clip((-np.cos(8 * np.arctan2(g[:, 0], g[:, 2])) - .55) / .4, 0, 1) * (np.hypot(g[:, 0], g[:, 2]) > .12)); blend(tepe, 0xd5daec, lambda g: .6 * np.clip((.150 - g[:, 1]) / .05, 0, 1))
    kafa += [place(o, (-.020, .300, -.045), (-.14, 0, .12)) for o in (bant, tepe)]
    b = armut(T, None, 1.10, 2600); ys = Yuzey(b); govde = [b, giysi(ys, BEYAZ, (0, 2 * math.pi), .74, .20, 44, [0, .03, .3, .6, 1], .022, True, lambda u, v: BEYAZ if v < .8 else 0xeef0f8)]
    kiv = [ys.on(x, y, .026)[0] for x, y in ((.05, .66), (.075, .58), (.080, .48), (.070, .38))]; govde.append(boru(0xccd2e6, kiv, .008, 5, 3))
    for s in (-1, 1):
        for y in (.585, .500, .415): govde += yuzde(ys, s * .125 + .005, y, place(kubbe(KIR, 14, 3, .2), scale=(.024, .024, .018)), lift=.024)
    fl = ring(KIR, (0, .712, .015), .262, .058, (.12, 0, 0), (1.06, .85, .98), 30, 8); blend(fl, 0xff9a86, lambda g: .8 * (g[:, 1] > .73)); govde.append(fl)
    for s in (-1, 1): govde.append(serit(KIR, (s * .018, .655, .300), (s * .55, -1, .30), .120, .072, (0, .2, 1), .032, 1.5))
    govde.append(ball(0xd94a40, (0, .665, .315), (.046, .040, .036), detail=3))
    # Kepçe tutan sağ el
    ek = kollar(BEYAZ, T, ((0, 0, .34), (-.30, 0, -2.05)), 0x7c4e2a)
    el = Vector((-.505, .715, .105)); y_ = Vector((-.10, 1, .05)).normalized()
    ek += [boru(0xb9773f, [el - y_ * .16, el, el + y_ * .22], [.021, .019, .021], 9, 2)]
    kp_ = fuse([ball(0xc98a4e, (0, 0, 0), (.072, .098, .040), detail=3)], .010, 2, 900); leke(kp_, 0x9c6236, (0, .004, .045), (.050, .072, .045), .3); ek.append(place(kp_, tuple(el + y_ * .29), (0, 0, .10)))
    return bust('pofuduk', kafa, govde, (0, 0, -.05), ek)


# --- Bıyık: muşambalı yaşlı balıkçı kedi --------------------------------------------------------------

def _biyik():
    G, GK, AK, SARI, SARI_K, MAV, MAV_K = 0x9aa6b8, 0x6f7d94, 0xffffff, 0xffc93d, 0xe59a26, 0x5aa8ff, 0x357dd6
    b0 = bas(G, ball(G, (0, -.005, 0), (.410, .325, .335), detail=4), *[ball(G, (s * .225, -.120, .10), (.205, .165, .185), detail=3) for s in (-1, 1)],
             *[ball(G, (s * .055, -.095, .310), (.082, .064, .066), detail=3) for s in (-1, 1)], ball(G, (0, -.165, .255), (.100, .065, .09), detail=3))
    leke(b0, AK, (0, -.165, .33), (.215, .125, .24), .3)
    yanak(b0, .275, -.070, .078, .05, .8, 0xff9c92)
    yz = Yuzey(b0); kafa = [b0]; M0 = (0, 0, 0)
    kafa += [cizgili(yz, GK, M0, [(s * .85, y, .55), (s, y + .05, .20), (s, y + .08, -.25)], .060, 10) for s in (-1, 1) for y in (.06, -.22)]
    for s in (-1, 1):
        k = lathe(G, profil([(.135, -.06), (.120, .05), (.062, .150), (0, .205)], 3), seg=20); deform(k, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2] * .50 - .026 * (g[:, 2] > 0) * np.clip(1 - (g[:, 0] / .10) ** 2, 0, 1) * np.clip((.17 - g[:, 1]) / .1, 0, 1)], 1))
        blend(k, 0xffa9b4, lambda g: np.clip((1.1 - np.abs(g[:, 0]) / np.clip(.082 - g[:, 1] * .46, .004, 1)) / .4, 0, 1) * (g[:, 1] < .150) * (g[:, 2] > -.02)); kafa.append(place(k, (s * .335, .205, .060), (-.02, s * .1, -s * .62)))
        # Yarı inik göz: sakin, görmüş geçirmiş
        kafa += [*goz(yz, s * .158, .014, .060, .070, .030, alt=0x3f8fd0, one=.35), *kapak(yz, s * .158, .014, .060, .070, .030, 0x8793a8, .78, one=.35, tuy=0, kavis=.05)]
        kas = fuse([ball(AK, (0, 0, 0), (.060, .024, .026), detail=3), ball(AK, (s * .050, -.016, -.004), (.040, .020, .022), (0, 0, -s * .6), detail=3), ball(AK, (-s * .040, -.006, 0), (.034, .019, .021), detail=3)], .008, 2, 500); kafa += yuzde(yz, s * .160, .142, kas, lift=.012)
    kafa += ucburun(yz, -.045, 0xe8748a, .042, .030)
    # Pala bıyık: burnun altından iki yana, uçları kıvrık
    for s in (-1, 1):
        t = kulak(AK, [(s * .004, -.098, .395), (s * .080, -.108, .415), (s * .180, -.152, .385), (s * .275, -.172, .310), (s * .345, -.128, .245), (s * .352, -.080, .225)], [.030, .064, .076, .054, .028, .006], [.026, .046, .050, .038, .022, .005], (0, .05, 1), None, None, cukur=0, nu=18)
        blend(t, 0xc3ccdc, lambda g: .75 * np.clip(np.sin(g[:, 1] * 150 + np.abs(g[:, 0]) * 70) * 2 - .9, 0, 1) * (np.abs(g[:, 0]) > .05)); kafa.append(t)
    kafa += acik_agiz(yz, lambda t: (.066 * t, -.170 + .004 * t * t), lambda t: (.066 * t, -.170 - .062 * (1 - t * t) ** .55), 12, 5, r=.009, lift=.006)
    # Muşamba şapka: önü kalkık, arkası uzun siper
    sp = lathe(SARI, profil([(.470, -.045), (.455, -.030), (.330, .035), (.268, .075), (.262, .130), (.232, .235), (.135, .300), (0, .312)], 4), seg=48)
    alt_ = lathe(SARI_K, profil([(.470, -.045), (.440, -.046), (.300, .010), (.230, .060)], 3), seg=48)
    f = lambda g: np.stack([g[:, 0], g[:, 1] + np.clip(np.hypot(g[:, 0], g[:, 2]) - .27, 0, 1) * np.where(g[:, 2] > 0, .62 * (g[:, 2] / .47) ** 2, -.55 * (g[:, 2] / .47) ** 2) - .035 * (np.abs(g[:, 0]) / .47) ** 3, g[:, 2] * np.where(g[:, 2] < 0, 1.12, .92)], 1)
    for o in (sp, alt_): deform(o, f)
    blend(sp, 0xffe07c, lambda g: .7 * np.clip((g[:, 1] - .20) / .10, 0, 1)); blend(sp, SARI_K, lambda g: .8 * np.exp(-((g[:, 1] - .082) / .014) ** 2) * (np.hypot(g[:, 0], g[:, 2]) < .30))
    sam = ball(0xffffff, (0, 0, 0), .054, detail=3); blend(sam, 0xf0524a, lambda g: 1.0 * np.clip((g[:, 1] - .002) / .006, 0, 1)); sam = place(join([sam, boru(0x8a5a36, [(0, .045, 0), (0, .085, 0)], .009, 6, 1), boru(0x8a5a36, [(0, -.045, 0), (0, -.075, 0)], .008, 6, 1)]), (.185, .145, .215), (.1, .2, -.55))
    kafa += [place(o, (0, .205, -.055), (-.16, 0, -.05)) for o in (sp, alt_, sam)]
    b = armut(G, AK, 1.10, 2600); ys = Yuzey(b); govde = [b, giysi(ys, 0x2f5f9e, (0, 2 * math.pi), .66, .18, 44, [0, .03, .3, .6, 1], .020, True, lambda u, v: 0x2f5f9e)]
    # Kalın örgü atkı: iki dolama, sarkan püsküllü uç
    for y, R, r in ((.735, .235, .070), (.655, .285, .078)):
        a = ring(MAV, (0, y, .020), R, r, (.12, 0, 0), (1.08, .82, 1.0), 132, 14); q_ = lambda g: np.sin(np.arctan2(g[:, 0], g[:, 2] - .02) * 22 + (g[:, 1] - y) * 30); deform(a, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2] - .02], 1) * (1 + .035 * q_(g))[:, None] ** [1, 0, 1] + [0, 0, .02]); blend(a, MAV_K, lambda g: .8 * np.clip(-q_(g) * 1.3 - .1, 0, 1)); blend(a, 0x9accff, lambda g: .5 * np.clip(q_(g) * 1.5 - .6, 0, 1)); govde.append(a)
    uc = serit(MAV, (.150, .640, .315), (.16, -1, .16), .30, .150, (0, .1, 1), .050, 1.15, 0xfff3d6); govde.append(uc)
    return bust('biyik', kafa, govde, (0, 0, .04), kollar(0x2f5f9e, G, ((0, 0, .36), (0, 0, -.36))))


# --- Papatya: kuyruğu başını aşan çiçekçi sincap --------------------------------------------------------

def _papatya():
    T, TK, KREM, PEM, PEM_K, YES = 0xe8935a, 0xb35c2c, 0xfff0dc, 0xff8fc7, 0xe85fa2, 0x7cc97a
    b0 = bas(T, ball(T, (0, 0, 0), (.375, .335, .335), detail=4), *[ball(T, (s * .200, -.105, .11), (.190, .155, .185), detail=3) for s in (-1, 1)],
             *[ball(T, (s * .050, -.095, .312), (.076, .062, .064), detail=3) for s in (-1, 1)], ball(T, (0, -.165, .25), (.095, .055, .09), detail=3),
             *[ball(T, (s * .350, -.120, -.005), (.085, .105, .080), (0, 0, s * .55), detail=3) for s in (-1, 1)], *[ball(T, (s * .372, -.040, -.02), (.060, .080, .065), (0, 0, s * .75), detail=3) for s in (-1, 1)])
    leke(b0, KREM, (0, -.165, .31), (.255, .120, .27), .22)
    for s in (-1, 1): leke(b0, 0xffd2a6, (s * .150, .012, .33), (.112, .125, .16), .30)
    blend(b0, TK, lambda g: .65 * np.clip((.055 - np.abs(g[:, 0])) / .035, 0, 1) * np.clip((g[:, 1] - .10) / .06, 0, 1))
    yanak(b0, .240, -.095, .080, .1, .95, 0xff8a86)
    yz = Yuzey(b0); kafa = [b0]
    for s in (-1, 1):
        kafa.append(kulak(T, [(s * .215, .180, -.02), (s * .250, .290, -.02), (s * .280, .400, -.03), (s * .300, .485, -.05), (s * .305, .520, -.055)], [.090, .110, .088, .040, .006], [.05, .048, .040, .024, .005], (s * .12, 0, 1), 0xffb9a6, TK, .66))
        for dx, bo, a in ((-.030, .150, -.25), (.0, .215, .02), (.032, .160, .38)): kafa.append(yaprakcik(TK, (s * (.292 + dx * .6), .455, -.045), (s * (.22 + a), 1, -.22), bo, .034, .55, seg=9))
        kafa += [*goz(yz, s * .148, .012, .062, .080, .032, alt=0x5f8a3c), *kirpikli(yz, s * .148, .012, .062, .080, .032, s)]
        kafa.append(cizgi(yz, TK, [(s * .098, .152), (s * .148, .164), (s * .200, .140)], [.006, .013, .006], 2, 6))
    kafa += ucburun(yz, -.054, 0x8a3f35, .036, .027)
    kafa += gulus(yz, -.116, .086, .096)
    kafa += [place(o, (-.265, .245, .135), (-.42, -.42, .1)) for o in papatya(.170)]
    for a in (.5, 2.4): kafa.append(yaprakcik(YES, (-.255, .235, .110), (-math.sin(a) * 1.0, math.cos(a), .10), .215, .052, .28, (0, .2, 1), 9, 0x4f9a55))
    # Kabarık kuyruk: arkadan yükselir, başın üstünde dışa kıvrılır
    kp = [(.05, .20, -.36), (.22, .30, -.46), (.39, .52, -.46), (.455, .78, -.44), (.420, 1.00, -.42), (.385, 1.18, -.40), (.425, 1.33, -.38), (.525, 1.35, -.36), (.565, 1.26, -.35)]
    kuy = boru(T, kp, [.09, .145, .185, .200, .195, .170, .135, .090, .030], 30, 8, uc=.9); L = np.array(egri(kp, 8)); u_ = np.linspace(0, 1, len(L))
    ku = u_[((coords(kuy)[:, None, :] - L[None]) ** 2).sum(2).argmin(1)]; c = colors(kuy); g0 = coords(kuy); orta = L[((g0[:, None, :] - L[None]) ** 2).sum(2).argmin(1)]
    for renk, w in ((0xffe3bd, .95 * np.clip((ku - .70) / .14, 0, 1)), (0xffc794, .9 * np.clip((.55 - np.abs((g0[:, 0] - orta[:, 0]) / .2)) / .35, 0, 1) * (g0[:, 2] > orta[:, 2]) * np.clip((.80 - ku) / .15, 0, 1))): w = w[:, None]; c[:, :3] = c[:, :3] * (1 - w) + lin(renk) * w
    set_colors(kuy, c)
    n_ = np.array([tuple(_g(v.normal)) for v in kuy.data.vertices]); set_coords(kuy, g0 + n_ * (.007 * np.sin(np.arctan2(g0[:, 0] - orta[:, 0], g0[:, 2] - orta[:, 2]) * 7 + ku * 9))[:, None] * np.clip(ku * 5, 0, 1)[:, None])
    b = armut(T, KREM, .98, 2600); ys = Yuzey(b); govde = [b, kuy]
    U = [0, .02, .08, .085, .3, .5, .7, .915, .92, .98, 1]
    govde.append(giysi(ys, YES, lambda v: (-.62 - .2 * v, .62 + .2 * v), .590, .20, U, [0, .02, .055, .06, .3, .6, 1], .020, False, lambda u, v: 0xf4ffe9 if (min(u, 1 - u) < .082 or v < .057) else YES))
    for s in (-1, 1): govde.append(boru(YES, [ys.on(s * .150, .580, .014)[0], ys.on(s * .19, .68, .014)[0], (s * .19, .75, .0)], .025, 6, 2, .55))
    pp = ys.on(0, .640, .030)[0]                               # iri pembe fiyonk
    for s in (-1, 1):
        f = fuse([ball(PEM, (s * .100, .012, 0), (.098, .078, .044), (0, 0, s * .32), detail=3), ball(PEM, (s * .040, 0, 0), (.050, .038, .036), detail=3)], .010, 3, 900); blend(f, PEM_K, lambda g: .8 * np.exp(-((np.abs(g[:, 0]) - .060) / .022) ** 2) * (np.abs(g[:, 1]) < .034)); govde.append(place(f, tuple(pp)))
        govde.append(place(serit(PEM, (s * .012, -.01, -.005), (s * .5, -1, .10), .150, .062, (0, 0, 1), .024, 1.5), tuple(pp)))
    govde.append(place(ball(PEM_K, (0, 0, .012), (.042, .044, .038), detail=3), tuple(pp)))
    return bust('papatya', kafa, govde, (0, 0, .06), kollar(T, KREM, ((0, 0, .36), (0, 0, -.36)), 0xe0b48e))


# --- Gagak: kasketli marangoz kuş ----------------------------------------------------------------------

def _gagak():
    S_, SK, KREM, GA, GA_K, KIR, KIR_K, KOT = 0xf7d34a, 0xdba526, 0xfff4c2, 0xff9736, 0xdb6a1e, 0xe8594f, 0xb23a38, 0x4a7fc4
    b0 = bas(S_, ball(S_, (0, 0, 0), (.375, .365, .345), detail=4), *[ball(S_, (s * .185, -.125, .08), (.195, .175, .20), detail=3) for s in (-1, 1)],
             *[ball(S_, (s * .355, -.120, -.03), (.070, .100, .080), (0, 0, s * .6), detail=3) for s in (-1, 1)])
    for s in (-1, 1): leke(b0, KREM, (s * .150, .005, .32), (.150, .160, .17), .25)
    leke(b0, KREM, (0, -.150, .30), (.200, .130, .22), .3)
    for s in (-1, 1): leke(b0, 0xff8a4a, (s * .285, -.105, .20), (.078, .058, .14), .5, .95)
    yz = Yuzey(b0); kafa = [b0]
    for s in (-1, 1):
        kafa += goz(yz, s * .152, .020, .060, .074, .032)
        kafa.append(cizgi(yz, 0x9a6a1c, [(s * .090, .136), (s * .150, .160), (s * .222, .128)], [.009, .022, .008], 3, 7, .004))
    # Gaga: iri, açık, gülen; alt gaga içinde dil
    def gg(renk, w, h, boy, ust):
        def f(u, v):
            t = v; r = (1 - t) ** .62 * (1 - .12 * math.sin(math.pi * t)); a = math.pi * u
            y = h * r * math.sin(a) ** .9
            return (w * r * math.cos(a), (y if ust else -y * .62) - (.050 * t * t if ust else .010 * t) + .040 * abs(math.cos(a)) ** 3 * (1 - t) ** 2, boy * t)
        def g_(u, v):
            r = (1 - v) ** .62 * (1 - .12 * math.sin(math.pi * v)); x = 2 * u - 1
            return (w * r * x, -(.050 * v * v if ust else .010 * v) + .040 * abs(x) ** 3 * (1 - v) ** 2 - (.0 if ust else .012) * (1 - x * x) * (1 - v), boy * v)
        V = [0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .95, 1]
        return [izgara(renk, f, 16, V, False), izgara(0xa03542 if not ust else GA_K, g_, 12, V, False)]
    p = yz.on(0, -.055)[0]; ug = gg(GA, .125, .085, .235, True); ag = gg(GA_K, .100, .085, .165, False)
    blend(ug[0], 0xffc067, lambda g: .8 * np.clip((g[:, 1] - .035) / .03, 0, 1)); blend(ug[0], GA_K, lambda g: .8 * np.clip((g[:, 2] - .17) / .05, 0, 1))
    dil = ball(0xff8f95, (0, -.008, .075), (.050, .018, .065), detail=3)
    for s in (-1, 1): ug.append(ball(GA_K, (s * .034, .062, .070), (.010, .007, .014), detail=2))
    kafa += [place(o, tuple(p + Vector((0, .0, -.045))), (-.06, 0, 0)) for o in ug] + [place(o, tuple(p + Vector((0, -.012, -.045))), (.36, 0, 0)) for o in (*ag, dil)]
    # Kasket: yassı, yana yatık, sekiz dilimli; önde kısa siper
    ks = lathe(KIR, profil([(.300, -.035), (.345, .010), (.405, .070), (.385, .140), (.250, .185), (.090, .198), (0, .198)], 4), seg=64)
    deform(ks, lambda g: np.stack([g[:, 0] * 1.02, g[:, 1] + .10 * g[:, 2] * -1 * (g[:, 1] > .02), g[:, 2] * 1.0], 1))
    blend(ks, KIR_K, lambda g: .9 * np.exp(-((np.abs(((np.arctan2(g[:, 0], g[:, 2]) / (math.pi / 4)) + .5) % 1 - .5)) / .055) ** 2) * (np.hypot(g[:, 0], g[:, 2]) > .05) * (g[:, 1] > .0)); blend(ks, 0xff8a78, lambda g: .5 * np.clip((g[:, 1] - .16) / .05, 0, 1))
    dug = ball(KIR_K, (0, .205, 0), (.040, .024, .040), detail=3)
    kem = lathe(KIR_K, [(.280, -.060), (.312, -.058), (.318, -.046), (.318, .000), (.300, .008)], seg=44)
    def sip(u, v):
        a = (u - .5) * 2.1; r = .300 + .185 * v * math.cos((u - .5) * math.pi) ** .55
        return (math.sin(a) * r * 1.02, -.030 - .070 * v ** 1.4 + .030 * v * (2 * u - 1) ** 2, math.cos(a) * r)
    sp1 = izgara(KIR, sip, 24, 6); sp2 = izgara(KIR_K, lambda u, v: (sip(u, v)[0], sip(u, v)[1] - .016, sip(u, v)[2] - .004), 24, 6); kn = boru(KIR, [Vector(sip(i / 12, 1)) + Vector((0, -.008, 0)) for i in range(13)], [.003, .010] + [.014] * 9 + [.010, .003], 7, 2)
    kafa += [place(o, (-.020, .245, -.030), (-.13, .30, .15)) for o in (ks, dug, kem, sp1, sp2, kn)]
    # Kulağının arkasında kalem
    kl = [cyl(0x36a269, (0, 0, 0), .030, .30, bevel=.002, seg=6), cyl(0xd9dee6, (0, .165, 0), .031, .035, bevel=.004, seg=12), cyl(0xff8fa6, (0, .200, 0), .029, .040, bevel=.012, seg=12), lathe(0xf5d5a4, [(.029, -.150), (.010, -.215)], seg=6), lathe(0x3a2a30, [(.0105, -.214), (0, -.238)], seg=6)]
    kafa += [place(o, (-.385, .115, .105), (1.05, .10, .62)) for o in kl]
    b = armut(S_, KREM, 1.05, 2600); ys = Yuzey(b); govde = [b]
    govde.append(giysi(ys, KOT, lambda v: (-.60 - .3 * v, .60 + .3 * v), .600, .18, [0, .02, .06, .065, .3, .5, .7, .935, .94, .98, 1], [0, .02, .05, .055, .3, .6, 1], .022, False, lambda u, v: 0x8fb8ea if (.02 < min(u, 1 - u) < .0625 or .02 <= v < .052) else KOT))
    for s in (-1, 1): govde.append(boru(KOT, [ys.on(s * .150, .575, .020)[0], ys.on(s * .19, .68, .018)[0], (s * .20, .75, .0)], .034, 7, 2, .5)); govde += yuzde(ys, s * .152, .572, place(kubbe(ALTIN, 14, 3, .3), scale=(.030, .030, .022)), lift=.034)
    return bust('gagak', kafa, govde, (0, 0, -.05), kollar(S_, SK, ((0, 0, .36), (0, 0, -.36))))


# --- Zıpzıp: iri gözlüklü öğretmen kurbağa ---------------------------------------------------------------

def _zipzip():
    G, GK, AC, KAH, HAR, HAR_K = 0x8fd16a, 0x5fa348, 0xf1ffd9, 0x5a3b28, 0xf2a93b, 0xd58420
    b0 = bas(G, ball(G, (0, -.035, 0), (.405, .300, .335), detail=4), *[ball(G, (s * .215, -.095, .09), (.205, .165, .20), detail=3) for s in (-1, 1)], ball(G, (0, -.110, .16), (.27, .15, .215), detail=4),
             *[ball(G, (s * .232, .185, .075), (.150, .150, .140), detail=4) for s in (-1, 1)])
    blend(b0, AC, lambda g: np.clip((-.150 + .75 * g[:, 0] ** 2 - g[:, 1]) / .04, 0, 1) * np.clip((g[:, 2] - .02) / .06, 0, 1))
    for x, y, z, r in ((0, .175, .21, .050), (.075, .225, .12, .034), (-.085, .215, .14, .030), (.345, .060, .06, .040), (-.355, .045, .05, .048), (-.33, -.03, .13, .024)): leke(b0, GK, (x, y, z), (r, r, r * 2), .4, .85)
    yanak(b0, .290, -.075, .078, .05, .95, 0xff9c8c)
    yz = Yuzey(b0); kafa = [b0]
    cs = []
    for s in (-1, 1):
        n = Vector((s * .12, .06, 1)).normalized(); c = Vector((s * .232, .192, .118))
        ak = eksen(kubbe(0xfffdf5, 30, 5, .3), c, n, 0, (.118, .118, .100)); kafa.append(ak)
        kafa += goz(Yuzey(ak), s * .212, .186, .064, .078, .020, one=.6, gomme=.35, alt=0x7a5a24)
        kp = kubbe(GK, 30, 5, 0); bm = bmesh.new(); bm.from_mesh(kp.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=P((0, .62, 0)), plane_no=P((0, 1, 0)), clear_inner=True); bm.to_mesh(kp.data); bm.free()
        blend(kp, G, lambda q: np.clip((q[:, 1] - .72) / .08, 0, 1)); kafa.append(eksen(kp, c, n, -s * .10, (.127, .127, .112)))
        m = c + n * .118 + Vector((s * .010, .004, 0)); cs.append(m)
        gl = place(ring(KAH, (0, 0, 0), .146, .019, seg=44, tube=9), rot=(math.pi / 2, 0, 0)); blend(gl, 0x9a6a44, lambda q: .8 * np.clip((q[:, 1] - .05) / .06, 0, 1)); kafa.append(eksen(gl, m, n))
        kafa.append(boru(KAH, [m + Vector((s * .144, .0, -.012)), (s * .410, .165, .10), (s * .400, .120, -.06)], .015, 7, 2))
        kafa.append(cizgi(yz, 0x4f8f3c, [(s * .268, -.030), (s * .300, -.052), (s * .296, -.082)], [.004, .011, .004], 2, 6))
        pb, nb = yz.on(s * .040, .020); kafa.append(eksen(kubbe(0x4f8f3c, 10, 2, 0), pb - nb * .002, nb, 0, (.013, .010, .005)))
    kafa.append(boru(KAH, [cs[0] + Vector((.142, .012, .0)), Vector((0, .226, cs[0].z + .012)), cs[1] + Vector((-.142, .012, .0))], .017, 8, 3))
    kafa.append(cizgi(yz, 0x3f7a30, [(.278 * t, -.052 - .092 * (1 - t * t) ** .85) for t in (-1, -.8, -.55, -.28, 0, .28, .55, .8, 1)], [.006, .012, .0135, .0135, .0135, .0135, .0135, .012, .006], 3, 7))
    kafa += acik_agiz(yz, lambda t: (.090 * t, -.1395 + .006 * t * t), lambda t: (.090 * t, -.1395 - .058 * (1 - t * t) ** .6 + .004 * t * t), 16, 5, hat=0x3f7a30, r=.010, lift=.006)
    # Hırka, beyaz yaka, kırmızı papyon
    b = armut(G, AC, 1.02, 2600); ys = Yuzey(b); govde = [b]
    govde.append(giysi(ys, 0xffffff, (0, 2 * math.pi), .72, .30, 40, [0, .04, .4, 1], .014, True, lambda u, v: 0xffffff))
    govde.append(giysi(ys, HAR, lambda v: (.30 + .10 * (1 - v) + .10 * v, 2 * math.pi - .30 - .10), .715, .18, [0, .006, .022, .024] + [i / 30 for i in range(2, 29)] + [.976, .978, .994, 1], [0, .03, .3, .6, 1], .032, False, lambda u, v: HAR_K if (u < .023 or u > .977) else HAR))
    for s in (-1, 1): p, n = ys.cevre(s * .30, .665, .040); govde.append(eksen(yaprakcik(0xffffff, (0, .055, 0), (s * .35, -1, 0), .150, .080, .22, seg=8), p, n))
    pp = ys.on(0, .640, .045)[0]
    for s in (-1, 1): govde.append(place(ball(0xf0594f, (s * .066, 0, 0), (.066, .050, .030), (0, 0, s * .28), detail=3), tuple(pp)))
    govde.append(place(ball(0xb93a38, (0, 0, .008), (.027, .031, .028), detail=3), tuple(pp)))
    # Göğsünde açık kitap
    kt = []
    for s in (-1, 1):
        kt.append(box(0x4f74c8, (s * .130, 0, -.018), (.262, .235, .022), (0, -s * .22, 0), bevel=.010, seg=2))
        kt.append(box(0xfff8e8, (s * .124, .006, .006), (.236, .225, .030), (0, -s * .22, 0), bevel=.010, seg=2))
    ek = [place(o, (0, .520, .390), (-.40, 0, 0)) for o in kt]
    ek += kollar(HAR, G, ((-1.10, 0, .16), (-1.10, 0, -.16)), 0)
    return bust('zipzip', kafa, govde, (0, 0, .05), ek)


# --- Fıstık: koca kulaklı pastacı fare ---------------------------------------------------------------------

def _fistik():
    T, TK, KREM, PEM, PEM_A, IC = 0xf2c48a, 0xc98f55, 0xffffff, 0xff6b8a, 0xff9db3, 0xffa6b4
    b0 = bas(T, ball(T, (0, .005, -.01), (.360, .325, .325), detail=4), *[ball(T, (s * .180, -.110, .09), (.185, .155, .185), detail=3) for s in (-1, 1)],
             ball(T, (0, -.100, .28), (.135, .100, .13), detail=3), ball(T, (0, -.082, .375), (.075, .058, .062), detail=3))
    leke(b0, KREM, (0, -.165, .32), (.205, .105, .24), .28)
    yanak(b0, .225, -.105, .080, .1, 1.0, 0xff8f92)
    yz = Yuzey(b0); kafa = [b0]
    for s in (-1, 1):                                         # kocaman yuvarlak kulak
        k = lathe(T, profil([(0, -.045), (.13, -.043), (.205, -.022), (.222, .008), (.205, .030), (.172, .022), (.10, .000), (0, -.008)], 4), seg=40); place(k, rot=(math.pi / 2, 0, 0))
        blend(k, IC, lambda g: np.clip((.182 - np.hypot(g[:, 0], g[:, 1])) / .025, 0, 1) * (g[:, 2] > -.012)); blend(k, 0xff8598, lambda g: .55 * np.clip((.10 - np.hypot(g[:, 0], g[:, 1] + .05)) / .10, 0, 1) * (g[:, 2] > -.012))
        kafa.append(place(k, (s * .375, .270, -.05), (-.05, s * .22, 0)))
        if s > 0: Y = Yuz(); Y.kapali(yz, s, .140, .004, .066, r=.015, kirpik=2); kafa += Y['shut_l']      # göz kırpar
        else: kafa += [*goz(yz, s * .140, .012, .060, .078, .032), *kirpikli(yz, s * .140, .012, .060, .078, .032, s)]
        kafa.append(cizgi(yz, TK, [(s * .092, .148), (s * .140, .160), (s * .190, .138)], [.006, .013, .006], 2, 6))
    p, n = yz.on(0, -.066); kafa.append(eksen(ball(0xff7f95, (0, 0, 0), (.046, .036, .032), detail=3), p + n * .008, n)); kafa.append(ball(0xffffff, tuple(p + n * .034 + Vector((-.012, .016, 0))), (.012, .007, .006), detail=2))
    kafa += gulus(yz, -.128, .078, .088)
    kafa += biyikli(yz, .120, -.098, 0xfffaf0, .22)
    # Krema şapka: beyaz bant üstünde dönen pembe krema, tepede kiraz, serpme şeker
    bant = lathe(0xffffff, [(.165, -.060), (.196, -.058), (.203, -.046), (.210, .055), (.202, .068), (.170, .070)], seg=40)
    def krem(u, v):
        a = 2 * math.pi * u; h = v + u / 3.6                       # sarmal katlar
        kat = h * 3.6; r = .285 * (1 - v) ** .62 * (1 - .10 * v) + .034 * math.cos(2 * math.pi * kat) * (1 - v) ** .4
        if v == 0: r *= .55                                       # alt yüz kapalı
        return (r * math.sin(a), .040 + .300 * v, r * math.cos(a))
    kr = izgara(PEM, krem, 48, [0, .002] + [i / 40 for i in range(1, 40)] + [.992], True); g0 = coords(kr)
    kt = ((g0[:, 1] - .040) / .300 + (np.arctan2(g0[:, 0], g0[:, 2]) / (2 * math.pi)) % 1 / 3.6) * 3.6; w = (.5 + .5 * np.cos(2 * math.pi * kt)); c = colors(kr); c[:, :3] = c[:, :3] * (1 - (.75 * w)[:, None]) + lin(PEM_A) * (.75 * w)[:, None]; w2 = (.8 * np.clip(.35 - w, 0, 1) / .35)[:, None]; c[:, :3] = c[:, :3] * (1 - w2) + lin(0xe04a70) * w2; set_colors(kr, c)
    sap = [bant, kr, ball(0xe5304a, (.0, .372, 0), (.062, .058, .062), detail=3), ball(0xffffff, (-.022, .398, .046), (.014, .010, .008), detail=2), boru(0x5a8a3a, [(0, .420, 0), (.020, .470, 0), (.060, .500, 0)], [.009, .008, .010], 6, 3)]
    ky = Yuzey(kr); rk = (0xffffff, 0xffd45c, 0x7fd6ff, 0xffffff, 0x9be07a, 0xffd45c)
    for i, (x, y) in enumerate([(-.17, .105), (-.06, .13), (.07, .095), (.17, .135), (-.115, .195), (.02, .205), (.115, .215), (-.04, .275), (.06, .285)]): pp, nn = ky.on(x, y, .004); sap.append(eksen(place(ball(rk[i % 6], (0, 0, 0), (.026, .0095, .0095), detail=2), rot=(0, 0, i * 1.3)), pp, nn))
    kafa += [place(o, (.035, .305, -.030), (-.14, 0, -.13)) for o in sap]
    b = armut(T, KREM, .96, 2600); ys = Yuzey(b); govde = [b]
    govde.append(giysi(ys, 0xffffff, (0, 2 * math.pi), .72, .20, 44, [0, .03, .3, .6, 1], .016, True, lambda u, v: 0xffffff))
    govde.append(giysi(ys, PEM, lambda v: (-.62 - .2 * v, .62 + .2 * v), .620, .20, [0, .02, .10, .105] + [.105 + .79 * i / 24 for i in range(1, 24)] + [.895, .90, .98, 1], [0, .02, .055, .06, .3, .6, 1], .030, False,
                       lambda u, v: 0xffffff if (min(u, 1 - u) < .102 or v < .057) else (PEM if int((u - .105) / .79 * 12 - 1e-6) % 2 else PEM_A)))
    for s in (-1, 1): govde.append(boru(PEM, [ys.on(s * .150, .605, .026)[0], ys.on(s * .19, .69, .022)[0], (s * .19, .75, .0)], .025, 6, 2, .55))
    # Ellerinde minik kek
    kp = lathe(0xffd9a0, [(0, -.075), (.066, -.075), (.092, .020), (0, .022)], seg=32); deform(kp, lambda g: g * (1 + .05 * np.sign(np.cos(12 * np.arctan2(g[:, 0], g[:, 2]))) * (np.hypot(g[:, 0], g[:, 2]) > .04))[:, None] ** [1, 0, 1])
    kk = [kp, lathe(0xfff4f8, profil([(.090, .010), (.108, .032), (.088, .062), (.070, .070), (.076, .088), (.050, .116), (0, .140)], 3), seg=28), ball(0xe5304a, (0, .148, 0), .028, detail=2)]
    ek = [place(o, (0, .535, .410), (.05, 0, .03)) for o in kk] + kollar(0xffffff, T, ((-1.02, 0, -.46), (-1.02, 0, .46)), 0xb9834e)
    return bust('fistik', kafa, govde, (0, 0, -.06), ek)


YAP = {'lale': _lale, 'kemal': _kemal, 'pofuduk': _pofuduk, 'biyik': _biyik, 'papatya': _papatya, 'gagak': _gagak, 'zipzip': _zipzip, 'fistik': _fistik}


def build(only=None):
    out = []
    for k, f in YAP.items():
        if only is None or k in only: out += f()
    return out


if __name__ == '__main__':
    import lib
    lib.reset()
    hedef = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../build/koyluler.glb')
    os.makedirs(os.path.dirname(hedef), exist_ok=True)
    o_ = build(sys.argv[1:] or None)
    for o in o_: print(f'{o.name:12s} {lib.tris(o):6d} üçgen')
    lib.export(o_, hedef)
