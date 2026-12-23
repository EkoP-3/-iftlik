"""Nane Nine: mantar şapkalı, çan etekli, topuzlu, yuvarlak gözlüklü nine; şalı ve cebi nane yeşili.

Eklem yerleri (oyun birimi; nesnelerin başlangıç noktası eklemin kendisidir):
  n_body  (0, 0, 0)            zeminde
  n_head  (0, .86, .01)        BOYUN. Eskiden kafanın ortasıydı (0,1.08,0): dönüşler artık boyundan olur
  n_hat   n_head'in çocuğu, aynı başlangıç (0,0,0)
  n_eye_l, n_shut_l, n_brow_l, n_mouth ...  n_head'in çocuğu, aynı başlangıç: ifade parçaları (canli.Yuz). Nine'nin durağan gözü n_shut
  n_arm   (±.32, .655, .03)    omuz; sağ kol scale.x = -1 aynası. Duruş rot.z = ±.30 (eskiden ±.38,.72,.02 ve .35)
Kafa ortası 1.20 (eklemden +.34), şapkalı tepe 1.80. El: kolda (0,-.31,.01), yarıçap .08.
"""
from canli import *

SKIN, DRESS, DRESS_K, DRESS_A, APRON, SHAWL, SHAWL_K, SHAWL_A, HAIR, HAIR_K, HAT, GOLD = (
    0xffd9bd, 0xa98be0, 0x8a6bc9, 0xc6adf2, 0xfff3e0, 0x86d283, 0x66b86d, 0xdcf6bb, 0xf4f1f6, 0xcdc2e0, 0xff5d5d, 0xd9a066)
NANE, NANE_A = 0x4db57c, 0x86dba6

KAFA, KOL = (0, .86, .01), (.32, .655, .03)
MERKEZ = Vector((0, 1.20, .03))   # kafa ortası (dünya)
EGIM = -.10                       # yüz hafif yukarı bakar

YER = {'nine': dict(govde='n_body', kafa=('n_head', KAFA), sapka='n_hat', kol=('n_arm', KOL, .30))}

ETEK = profil([(.40, .055), (.475, .04), (.505, .075), (.497, .14), (.468, .24), (.42, .36), (.365, .47), (.32, .555), (.30, .63), (.27, .72), (.16, .82), (.0, .84)], 1)
_yum = profil([(.505, .075), (.497, .14), (.468, .24), (.42, .36), (.365, .47), (.32, .555), (.30, .63), (.27, .72)], 4)
_ey = np.array([y for r, y in _yum]); _er = np.array([r for r, y in _yum])
KIV = 8                           # etek kıvrımı sayısı


def _kiv(y): return np.clip((.54 - y) / .48, 0, 1) ** 1.3


def etek_r(a, y):
    """Eteğin (a açısı, y yüksekliği) yarıçapı; a=0 ön. Kıvrımlar aşağıda derinleşir."""
    return np.interp(y, _ey, _er) * (1 + .05 * _kiv(np.asarray(y)) * np.cos(np.asarray(a) * KIV))


def silindir(a, y, r): return (r * math.sin(a), y, r * math.cos(a) * .96)


def body():
    skirt = lathe(DRESS, ETEK, seg=KIV * 5)
    aci = lambda g: np.arctan2(g[:, 0], g[:, 2] / .96)
    def f(g):
        s = 1 + .05 * _kiv(g[:, 1]) * np.cos(np.arctan2(g[:, 0], g[:, 2]) * KIV)
        return np.stack([g[:, 0] * s, g[:, 1], g[:, 2] * s * .96], 1)
    deform(skirt, f)
    blend(skirt, DRESS_K, lambda g: .7 * np.clip(-np.cos(aci(g) * KIV), 0, 1) * np.clip((.5 - g[:, 1]) / .3, 0, 1))
    blend(skirt, DRESS_A, lambda g: .6 * np.clip(np.cos(aci(g) * KIV), 0, 1) * np.clip((.55 - g[:, 1]) / .3, 0, 1))
    parts = [skirt]
    # Etek ucunda krem fırfır ve üstünde ince şerit
    def firfir(u, v):
        a = 2 * math.pi * u; w = math.cos(a * KIV)
        return silindir(a, [.128, .115, .040][round(v * 2)] + .006 * v * w, float(etek_r(a, .10)) + [.004, .018, .040][round(v * 2)] + .018 * v * w)
    parts.append(izgara(0, firfir, KIV * 5, 2, True, lambda u, v: 0xdccbf3 if v == .5 else 0xe6daf6 if v > .9 and math.cos(2 * math.pi * u * KIV) < -.5 else 0xfffaf0))
    # Önlük: eteğe oturan yarım ay, kenarı fistolu, dikiş çizgili
    def onluk(u, v):
        s = 2 * u - 1
        y = .575 - v * .385 * (1 - .22 * abs(s) ** 2.4)
        a = s * (.50 + .36 * min(1, v * 2.2))
        kenar = min(1 - abs(s), 1 - v)
        if v > .9: y -= .014 * abs(math.sin(u * math.pi * 5))
        return silindir(a, y, float(etek_r(a, y)) + (.022 if kenar > .001 else -.010))
    parts.append(izgara(0, onluk, 20, 7, False, lambda u, v: 0xf3cf9f if (round(v * 7) == 5 and .08 < u < .92) or round(min(u, 1 - u) * 20) == 2 and 0 < v < .75 else APRON))
    # Kemer ve arkada büyük fiyonk
    def kemer(u, v):
        a = 2 * math.pi * u; y = .60 - v * .055
        return silindir(a, y, float(etek_r(a, y)) + [.0, .026, .026, .0][round(v * 3)])
    parts.append(izgara(0xffe2b8, kemer, 20, 3, True))
    for s in (-1, 1):
        hal = fuse([ball(APRON, (.115, .03, -.01), (.105, .078, .045), (0, 0, .3)), ball(APRON, (.05, 0, 0), (.06, .04, .04))], .02, 2, 100)
        blend(hal, 0xe8c79c, lambda g: .8 * np.exp(-(((g - [.115, .03, -.05]) / [.05, .03, .05]) ** 2).sum(1)))
        parts.append(place(hal, (0, .555, -.345), (-.1, 0, 0), (s, 1, 1)))
        parts.append(serit(0xffeccd, (s * .02, .55, -.35), (s * .30, -1, -.42), .24, .075, (0, .3, -1), .02, 1.5))
    parts.append(ball(0xffdca6, (0, .555, -.362), (.044, .046, .036)))
    # Cep ve içindeki nane dalı
    ca, cy = .34, .365
    n = Vector((math.sin(ca), .24, math.cos(ca))).normalized()
    c = Vector(silindir(ca, cy, float(etek_r(ca, cy)) + .034))
    cep = box(0xffa9cb, (0, 0, 0), (.165, .13, .045), bevel=.022)
    deform(cep, lambda g: np.stack([g[:, 0] * (1 + .5 * g[:, 1]), g[:, 1] - 1.2 * g[:, 0] ** 2 * (g[:, 1] < 0), g[:, 2]], 1))
    blend(cep, 0xffffff, lambda g: 1.0 * (g[:, 1] > .035))
    sag = Vector((0, 1, 0)).cross(n).normalized(); yu = n.cross(sag)
    for i, (x, y, dx, b, w) in enumerate([(0, .03, .05, .175, .045), (-.03, .03, -.75, .135, .042), (.03, .03, .85, .13, .042)]):
        parts.append(yaprakcik(NANE_A if i == 0 else NANE, c + sag * x + yu * y + n * (.002 + .008 * (i == 0)), sag * dx + yu + n * .25, b, w, .35, n, 6, 0xd4f7d6 if i == 0 else NANE_A))
    parts.append(eksen(cep, c, n))
    # Şal: omuza oturan örgü; arkada üçgen uç, önde düğüm
    def sal(u, v):
        a = 2 * math.pi * u; ca_ = math.cos(a); arka = max(0, -ca_) ** 2.6; yan = abs(math.sin(a)) ** 2
        kiv = math.cos(a * 8)
        w = v ** .9
        y = .885 - (.265 + .06 * arka + .02 * yan) * w ** 1.25 + .022 * kiv * w ** 2
        r = .165 + (.265 + .03 * yan) * math.sin(min(1, w * 1.02) * math.pi / 2) + .024 * kiv * w ** 1.4
        if v > .999: r -= .022
        return (r * math.sin(a), y, r * math.cos(a) * .92 + .01)
    parts.append(izgara(0, sal, 40, 7, True, lambda u, v: [SHAWL, SHAWL, SHAWL, SHAWL_K, SHAWL, SHAWL_A, SHAWL_A, SHAWL][round(v * 7)]))
    for s in (-1, 1): parts.append(serit(SHAWL if s > 0 else 0x74c273, (s * .015, .70, .405), (s * .45, -1, .20), .19, .085, (0, .2, 1), .034, 1.35, SHAWL_A))
    parts.append(ball(0x6dbd70, (0, .705, .415), (.06, .052, .045)))
    parts.append(ball(SKIN, (0, .86, .01), (.16, .10, .15)))   # boyun dolgusu: kafa dönünce boşluk açılmaz
    for s in (-1, 1):
        sh = fuse([ball(0x9a5f3c, (0, .062, .06), (.10, .062, .125)), ball(0x9a5f3c, (0, .07, -.03), (.09, .07, .09))], .02, 3, 150)
        blend(sh, 0x6b3f2a, lambda g: 1.0 * (g[:, 1] < .025)); blend(sh, 0xc98d62, lambda g: .6 * np.exp(-(((g - [0, .13, .08]) / .05) ** 2).sum(1)))
        parts.append(place(sh, (s * .165, 0, .375), (0, s * .2, 0)))
    b = join(parts, 'n_body')
    return degrade(b, .92, 1.04, 0, .85)


def _kafaya(o):
    """Kafa çevresinde kurulan parça (merkez 0) -> yüzü hafif yukarı, eklem boyunda."""
    return place(o, tuple(MERKEZ - Vector(KAFA)), (EGIM, 0, 0))


def head():
    base = fuse([
        ball(SKIN, (0, 0, 0), (.385, .345, .355), detail=4),
        ball(SKIN, (.185, -.115, .13), (.20, .165, .205)), ball(SKIN, (-.185, -.115, .13), (.20, .165, .205)),
        ball(SKIN, (0, -.20, .11), (.19, .13, .2)),
        ball(SKIN, (0, -.055, .365), (.062, .054, .055)),
    ], .022, 3, 1150)
    yanak(base, .225, -.115, .095, .1, .85)
    blend(base, 0xffa98c, lambda g: .7 * np.exp(-(((g - [0, -.055, .41]) / .06) ** 2).sum(1)))
    yz = Yuzey(base)
    # Saç: ortadan ayrık iki dalga, kulak üstünde bukleler, ensede topuz
    s = [ball(HAIR, (0, .075, -.06), (.41, .315, .37), detail=4), ball(HAIR, (0, -.08, -.16), (.39, .27, .26))]
    for sx in (-1, 1):
        s.append(ball(HAIR, (sx * .30, -.06, -.06), (.115, .20, .19)))
        for x, y, z, sc, rz in [(.105, .245, .275, (.135, .078, .075), -.32), (.24, .165, .235, (.115, .082, .08), -.75), (.335, .045, .135, (.078, .115, .09), -.2),
                                (.37, -.085, .06, (.075, .10, .09), .1), (.355, -.20, -.01, (.078, .085, .085), .3)]:
            s.append(ball(HAIR, (sx * x, y, z), sc, (0, sx * .5, sx * rz)))
    hair = fuse(s, .024, 2, 880)
    blend(hair, HAIR_K, lambda g: .8 * np.clip(np.sin(np.arctan2(np.abs(g[:, 0]), g[:, 1] + .35) * 17) * 1.4 - .4, 0, 1) * (g[:, 2] > -.3))
    blend(hair, HAIR_K, lambda g: .8 * np.exp(-(g[:, 0] / .018) ** 2) * (g[:, 1] > .1))
    # Topuz: burma çizgili, nane yeşili tokalı; şapkanın altından görünür
    sar = lambda g: np.sin(np.arctan2(g[:, 2], g[:, 0]) * 2 + np.hypot(g[:, 0], g[:, 2]) * 46)
    bun = lathe(HAIR, profil([(0, -.15), (.12, -.115), (.165, 0), (.115, .105), (.0, .14)], 2), seg=14)
    deform(bun, lambda g: g * (1 + .05 * sar(g))[:, None])
    blend(bun, HAIR_K, lambda g: 1.0 * np.clip(-sar(g) * 1.3, 0, 1) * (np.hypot(g[:, 0], g[:, 2]) > .02))
    place(bun, (0, -.115, -.445), (-1.45, 0, 0))
    lastik = place(ring(SHAWL, (0, 0, 0), .115, .034, seg=14, tube=4), (0, -.10, -.365), (-1.45, 0, 0))
    igne = boru(GOLD, [(-.215, -.02, -.44), (.215, -.20, -.46)], .015, 5, 1)
    parts = [base, hair, bun, lastik, igne, ball(0xff7d9c, (-.225, -.015, -.44), .036, detail=2)]
    gozluk, Y = _yuz(yz)
    return _kafaya(join(parts + gozluk, 'n_head')), Y.bitir('n', _kafaya)


def _yuz(yz):
    out, Y = [], Yuz()
    for s in (-1, 1):
        # Kapalı gülen göz (durağan hâli): kalın yay, dış ucunda kirpik; şaşırınca açılır
        Y.ekle('eye', *goz(yz, s * .138, .012, .048, .058, .024), s=s)
        Y.ekle('shut', cizgi(yz, GOZ, [(s * .072, .0), (s * .098, .038), (s * .138, .055), (s * .178, .038), (s * .204, -.002)], [.010, .0165, .0185, .0175, .010], 2, 6, -.003), s=s)
        Y.ekle('shut', cizgi(yz, GOZ, [(s * .190, .020), (s * .236, .042)], [.011, .003], 2, 5, -.002), s=s)
        # Kaş: yumuşak, beyaz
        Y.ekle('brow', cizgi(yz, 0xe0d8ec, [(s * .080, .128), (s * .135, .148), (s * .200, .130)], [.010, .018, .009], 2, 6, 0), s=s)
        # Gözlük: yüzeyin az önünde yuvarlak çerçeve
        p, n = yz.on(s * .138, .012)
        n = (n * .45 + Vector((0, 0, 1)) * .55).normalized()
        g = place(ring(GOLD, (0, 0, 0), .099, .0130, seg=18, tube=5), rot=(math.pi / 2, 0, 0))
        blend(g, 0xffdc9c, lambda q: .8 * (q[:, 1] > .05))
        q = p + n * .030
        out.append(eksen(g, q, n))
        out.append(boru(GOLD, [(s * .232, .035, q.z - .035), (s * .30, .05, .22), (s * .365, .05, .08)], .0105, 5, 1))
    zk = yz.on(.138, .012)[0].z + .035
    out.append(boru(GOLD, [(-.045, .030, zk + .006), (0, .044, zk + .022), (.045, .030, zk + .006)], .0115, 5, 1))
    Y.ekle('mouth', cizgi(yz, AGIZ, [(-.070, -.133), (-.036, -.158), (0, -.166), (.036, -.158), (.070, -.133)], [.006, .0115, .013, .0115, .006], 2, 6, -.002)); Y.agizlar(yz, -.128, .076)
    for s in (-1, 1): out.append(cizgi(yz, 0xe58f7c, [(s * .080, -.118), (s * .088, -.135), (s * .083, -.150)], [.003, .0075, .003], 1, 5, -.002))
    return out, Y


def hat():
    """Mantar şapka: kubbe, kıvrık kenar, krem lamelli alt; arkaya yatık, yüz açık kalır."""
    R = .54
    cap = lathe(HAT, profil([(0, .335), (.17, .32), (.33, .26), (.45, .165), (.525, .05), (.54, -.02), (.515, -.062), (.455, -.045)], 2)[:-1] + [(.455, -.045)], seg=34)
    alt = lathe(0xffe9cf, [(.46, -.047), (.36, .0), (.20, .02)], seg=34)
    blend(alt, 0xe8b98f, lambda g: .8 * (np.round(np.arctan2(g[:, 0], g[:, 2]) / (2 * math.pi) * 34) % 2 > .5))
    def sek(g):
        a = np.arctan2(g[:, 0], g[:, 2]); r = np.hypot(g[:, 0], g[:, 2]) / R
        g = g.copy(); g[:, 1] += (.022 * np.sin(a * 3 + .8) + .014 * np.sin(a * 5 + 2)) * np.clip(r - .45, 0, 1) * 1.6
        return g
    for o in (cap, alt): deform(o, sek)
    blend(cap, 0xff8a78, lambda g: .75 * np.clip((g[:, 1] - .20) / .13, 0, 1))
    blend(cap, 0xd93f52, lambda g: .7 * np.clip((.03 - g[:, 1]) / .09, 0, 1))
    # Benekler yüzeye oturan basık kabartılar; büyük-orta-küçük
    t = Yuzey(cap); parts = [cap, alt]
    for a, e, r in [(.35, .95, .108), (-.62, .62, .128), (1.35, .55, .10), (2.35, .85, .115), (-1.75, .72, .118), (-2.75, .50, .10), (.42, .36, .072), (-.12, .28, .055), (-1.2, .28, .062), (1.95, .30, .062), (3.05, 1.12, .07), (-.75, 1.15, .06), (2.75, .27, .055), (.95, .22, .045), (-2.15, .24, .05)]:
        d = Vector((math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)))
        h, n, _, _ = t.t.ray_cast(P(Vector((0, -.02, 0)) + d * 2), P(-d))
        h, n = Vector((h[0], h[2], -h[1])), Vector((n[0], n[2], -n[1]))
        n = n if n.dot(d) > 0 else -n
        s = kubbe(0xfff8ea, 14 if r > .09 else 10, 2, 0)
        blend(s, 0xffc9bd, lambda g: .9 * (g[:, 2] < .05))
        parts.append(eksen(s, h - n * .004, n, 0, (r, r * .92, .026)))
    h = join(parts, 'n_hat')
    degrade(h, .94, 1.05)
    place(h, (0, .225, -.085), (-.33, 0, .06))
    return _kafaya(h)


def arm():
    """Kol: balon omuz, krem manşet, başparmaklı tombul el. Eklem (0,0,0) = omuz."""
    kol = fuse([ball(DRESS, (0, -.01, 0), (.115, .112, .112)), ball(DRESS, (.004, -.10, 0), (.098, .11, .098)), ball(DRESS, (.004, -.175, .003), (.088, .07, .088))], .02, 3, 230)
    blend(kol, DRESS_A, lambda g: .5 * np.clip(g[:, 0] / .1, 0, 1))
    fir = ring(0xfff6e6, (.004, -.222, .003), .076, .029, seg=14, tube=5)
    el = fuse([ball(SKIN, (.004, -.235, .003), (.055, .07, .055)), ball(SKIN, (.004, -.315, .008), (.082, .084, .080)), ball(SKIN, (-.012, -.292, .078), (.034, .048, .034), (.5, 0, 0))], .016, 3, 250)
    blend(el, 0xffb39a, lambda g: .45 * np.clip((-.33 - g[:, 1]) / .06, 0, 1))
    return join([kol, fir, el], 'n_arm')


def build():
    B_, (H, yp), S, A = body(), head(), hat(), arm()
    place(B_, (0, -KAFA[1], -KAFA[2]))   # gölge hesabı için kafayla aynı uzayda
    ao([H], .32, .42, ground=False, blockers=[S, B_]); ao([S], .4, .5, ground=False, blockers=[H]); ao([B_], .4, .32, ground=False, blockers=[H])
    place(B_, KAFA); ao([B_], .3, .3)
    ao([A], .22, .4, ground=False)
    return [B_, H, S, A, *yp]


def pose(objs):
    return [dizilis({o.name: o for o in objs}, YER['nine'])]
