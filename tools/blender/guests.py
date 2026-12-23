"""Misafirler ve gezgin satıcı: g_<kimlik>_body, _head, _hat (varsa), _arm (sol, +x), _tail (varsa).

Eklem yerleri bu dosyadaki YER tablosundadır (oyun birimi, look.scale uygulanmadan önce; başlangıç noktası = eklem):
  gövde  (0, 0, 0)       ayaklar yerde
  kafa   (0, .70, .01)   BOYUN; eskiden kafanın ortası (0,.98,0). Kafa ortası eklemden +.28 yukarıda, dünya yüksekliği aynı (.98)
  şapka  kafanın çocuğu, aynı başlangıç; bere takılınca gizlenir
  kol    (±.285, .60, .03) omuz; sağ kol scale.x = -1. Duruş rot.z = ±.36 (eskiden ±.38,.66,.02 ve .40)
  kuyruk misafire göre (tabloda), dönüş tabloda; sallanma rot.z ile
El merkezi kolda (0,-.25,.015). Ayak merkezi (±.17,.07,.08).
"""
from canli import *

KAFA, KOL, DUR = (0, .70, .01), (.285, .60, .03), .36
MERKEZ = Vector((0, .98, .02))
EGIM = -.09
PEMBE, KOYU, ALTIN = 0xffa3b8, 0x3a2a30, 0xffd45c


def _yer(k, sapka=False, kuyruk=None, **e):
    d = dict(govde=f'g_{k}_body', kafa=(f'g_{k}_head', KAFA), sapka=f'g_{k}_hat' if sapka else None, kol=(f'g_{k}_arm', KOL, DUR),
             kuyruk=(f'g_{k}_tail', *kuyruk) if kuyruk else None)
    d.update(e)
    return d


YER = {
    'diken': _yer('diken', True, olcek=.9),
    'pamuk': _yer('pamuk', True, ((0, .27, -.31), (0, 0, 0)), olcek=.85),
    'virak': _yer('virak', True, olcek=.9),
}


# --- Ortak parçalar --------------------------------------------------------------------------

def _kafaya(o): return place(o, tuple(MERKEZ - Vector(KAFA)), (EGIM, 0, 0))


def armut(renk, karin=None, genis=1.0, tris_=900, ek=(), boy=1.0):
    """Armut gövde: altta geniş, omuzda dar. Karın rengi yumuşak kenarla boyanır."""
    b = fuse([ball(renk, (0, .345, 0), (.365 * genis, .315, .33 * genis), detail=3), ball(renk, (0, .55, .0), (.285 * genis, .245, .255 * genis), detail=3), *ek], .03, 3, tris_)
    if boy != 1: deform(b, lambda g: g * [1, boy, 1])
    if karin is not None: leke(b, karin, (0, .37, .34), (.25 * genis, .31, .30), .22)
    return degrade(b, .84, 1.05, .05, .72)


def ayaklar(renk, parmak=None, olcu=(.125, .082, .168)):
    """Kısa, iri ayak; parmak çizgisi yüzeye işlenir."""
    out = []
    for s in (-1, 1):
        f = fuse([ball(renk, (0, .075, .02), olcu), ball(renk, (0, .10, -.06), (.10, .09, .09))], .025, 2, 170)
        if parmak is not None:
            t = Yuzey(f)
            for dx in (-.042, .042):
                a, _ = t.on(dx, .085); b, _ = t.on(dx * .9, .055)
                out.append(place(boru(parmak, [a + Vector((0, .018, -.02)), a, b], [.004, .009, .005], 5, 1), (s * .17, 0, .07), (0, s * .16, 0)))
        out.append(place(f, (s * .17, 0, .07), (0, s * .16, 0)))
    return out


def kolu(renk, el, ad, parmak=0, tris_=430):
    """Kısa kol, tombul pati. Eklem = omuz (0,0,0)."""
    p = [ball(renk, (0, -.015, 0), (.10, .10, .10)), ball(renk, (.002, -.12, .003), (.082, .11, .082)), ball(el, (.002, -.245, .015), (.090, .088, .086)), ball(el, (-.022, -.225, .085), (.032, .044, .032), (.5, 0, 0))]
    o = fuse(p, .018, 3, tris_)
    # el rengi yumuşak geçişle
    if el != renk:
        c = colors(o); g = coords(o); w = np.clip((-.165 - g[:, 1]) / .03, 0, 1)[:, None]
        c[:, :3] = lin(renk) * (1 - w) + lin(el) * w; set_colors(o, c)
    out = [o]
    if parmak:
        t = Yuzey(o)
        for dx in (-.026, .026):
            a, _ = t.on(dx, -.262); b, _ = t.on(dx, -.298)
            out.append(boru(parmak, [a, b], [.007, .005], 5, 1))
    ao(out, .2, .35, ground=False)
    return join(out, f'g_{ad}_arm')


def bitir(k, govde, kafa, sapka=None, kol=None, kuyruk=None, guc=.4):
    """Gölgeyi işler ve adlandırır. Kafa parçaları dünya konumunda değil, eklemine göre verilir."""
    B_, H = join(govde, f'g_{k}_body'), _kafaya(join(kafa, f'g_{k}_head'))
    S = _kafaya(join(sapka, f'g_{k}_hat')) if sapka else None
    place(B_, (-KAFA[0], -KAFA[1], -KAFA[2]))
    ao([H], .3, guc, ground=False, blockers=[B_] + ([S] if S else []))
    if S: ao([S], .3, .45, ground=False, blockers=[H])
    ao([B_], .4, guc, ground=False, blockers=[H])
    place(B_, KAFA); ao([B_], .25, .3)
    if kuyruk: ao([kuyruk], .2, .35, ground=False); kuyruk.name = f'g_{k}_tail'
    return [o for o in (B_, H, S, kol, kuyruk) if o]


def burun(yz, x, y, w, h, renk=KOYU, derin=.03):
    p, n = yz.on(x, y)
    b = eksen(kubbe(renk, 14, 3, .3), p - n * .008, (n + Vector((0, .15, .6))).normalized(), 0, (w, h, derin))
    i = eksen(kubbe(0xffffff, 8, 2, 0), p + n * derin * .72 + Vector((-w * .25, h * .42, 0)), (Vector((0, .5, 1))).normalized(), 0, (w * .30, h * .24, .006))
    return [b, i]


def ikiyay(yz, w, y, d, r=.0095, renk=AGIZ):
    """Hayvan ağzı: burnun altında birleşen iki yumuşak yay."""
    T = [-1, -.85, -.65, -.45, -.25, -.1, 0, .1, .25, .45, .65, .85, 1]
    return cizgi(yz, renk, [(w * t, y - d * abs(math.sin(math.pi * t)) ** .8 + .010 * t * t) for t in T], [r * (.45 if abs(t) == 1 else 1) for t in T], 1, 5)


def diken(renk, uc, pos, yon, boy, r, seg=6):
    """Kalın, açık tabanlı diken: dipte koyu, uçta açık."""
    o = lathe(renk, [(1, -.12), (.74, .46), (0, 1)], seg=seg)
    blend(o, uc, lambda g: np.where(g[:, 1] > .9, 1.0, np.where(g[:, 1] > .3, .30, 0)))
    deform(o, lambda g: g * np.array([r, boy, r]))
    return yonelt(o, pos, yon, (0, 1, .2))


# --- Diken: postacı kirpi --------------------------------------------------------------------

def _diken():
    T, KREM, SP, SPA, MAVI, MAVI_K = 0xc99a6a, 0xffe6c9, 0x7d4d30, 0xf2d3a0, 0x5aa8ff, 0x3478cf
    r = random.Random(5)
    base = fuse([
        ball(T, (0, 0, 0), (.375, .335, .335), detail=4), ball(T, (.18, -.115, .13), (.18, .15, .18)), ball(T, (-.18, -.115, .13), (.18, .15, .18)),
        ball(T, (0, -.075, .30), (.115, .092, .13)), ball(T, (0, -.050, .42), (.062, .056, .062)),
    ], .022, 3, 1150)
    # Krem yüz: iki göz çevresi + çene, alında sivri kahve
    def maske(g):
        d = np.minimum.reduce([np.sqrt((((g - np.array(m)) / np.array(s)) ** 2).sum(1)) for m, s in
                               [((.155, .03, .30), (.175, .195, .30)), ((-.155, .03, .30), (.175, .195, .30)), ((0, -.16, .28), (.30, .17, .36)), ((0, -.05, .42), (.13, .11, .2))]])
        return np.clip((1.1 - d) / .2, 0, 1)
    blend(base, KREM, maske)
    yanak(base, .225, -.10, .085, .1, .85)
    yz = Yuzey(base)
    kafa = [base]
    # Diken kabuğu ve sıraları: ilk iki sıra önden taç gibi görünür
    C, R = Vector((0, .02, -.06)), Vector((.40, .37, .35))
    kafa.append(ball(SP, tuple(C), tuple(R), detail=3))
    for sira, (th, n) in enumerate([(74, 16), (92, 17), (110, 16), (129, 13), (148, 9), (169, 4)]):
        for i in range(n):
            fi = 2 * math.pi * (i + .5 * (sira % 2)) / n + math.pi / 2 + r.uniform(-.05, .05)
            t = math.radians(th + r.uniform(-3, 3))
            d = Vector((math.sin(t) * math.cos(fi), math.sin(t) * math.sin(fi), math.cos(t)))
            p = C + Vector((d.x * R.x, d.y * R.y, d.z * R.z))
            if p.y > .235 and p.z > -.30: continue            # şapkanın oturduğu yer
            if d.y < -.55 and sira < 3: continue              # çene altı ve boyun
            y = (d + Vector((0, .10, .10 - .16 * sira))).normalized()
            kafa.append(diken(SP if (i + sira) % 3 else 0x8f5b39, SPA, p - y * .02, y, r.uniform(.175, .215) - .012 * sira, .062))
    for s in (-1, 1):
        # Kulak: dikenlerin önünde, yuvarlak
        e = ball(T, (0, 0, 0), (.088, .092, .045)); leke(e, PEMBE, (0, -.008, .05), (.055, .06, .05), .4)
        kafa.append(place(e, (s * .325, .175, .105), (0, s * .45, -s * .35)))
        kafa += goz(yz, s * .142, .012, .056, .080, .032)
        kafa.append(cizgi(yz, 0x8a5a36, [(s * .090, .146), (s * .140, .155), (s * .196, .128)], [.008, .014, .007], 2, 5))
    kafa += burun(yz, 0, -.040, .052, .044, KOYU, .040)
    kafa.append(cizgi(yz, AGIZ, [(-.072, -.150), (-.036, -.176), (0, -.183), (.036, -.176), (.072, -.150)], [.005, .010, .012, .010, .005], 2, 5))
    # Kasket: kabarık tepe, koyu bant, kısa siperlik, altın mektup rozeti
    kep = lathe(MAVI, profil([(.300, .03), (.335, .075), (.385, .125), (.375, .185), (.25, .225), (0, .232)], 2), seg=26)
    deform(kep, lambda g: g + np.stack([0 * g[:, 0], np.clip(g[:, 1] - .05, 0, 1) * g[:, 2] * .55, 0 * g[:, 0]], 1))
    blend(kep, 0x8cc6ff, lambda g: .6 * np.clip((g[:, 1] - .18) / .1, 0, 1))
    bant = lathe(MAVI_K, [(.290, -.02), (.316, -.015), (.318, .045), (.300, .055)], seg=26)
    sip = ball(MAVI_K, (0, 0, 0), (.235, .024, .165), detail=3)
    deform(sip, lambda g: np.stack([g[:, 0], g[:, 1] - 1.3 * g[:, 0] ** 2 - .35 * np.clip(g[:, 2], 0, 1) ** 1.5, g[:, 2]], 1)); blend(sip, 0x6fb4ff, lambda g: .8 * (g[:, 2] > .115))
    place(sip, (0, -.005, .305), (.05, 0, 0))
    roz = eksen(lathe(ALTIN, [(0, .0), (.062, .0), (.066, .012), (.05, .022), (0, .024)], seg=14), (0, .125, .385), (0, .25, 1)); place(roz, (0, 0, 0))
    roz = place(roz, (0, 0, 0))
    zarf = box(0xfffaf0, (0, .128, .408), (.062, .042, .012), (-.2, 0, 0), .006, 1)
    kalp = ball(0xff6b7a, (0, .130, .417), (.012, .012, .006), detail=1)
    sapka = [place(o, (0, .225, -.035), (-.17, 0, .07)) for o in (kep, bant, sip, roz, zarf, kalp)]
    # Gövde: krem karın, sırtta dikenler
    b = armut(T, KREM)
    ys = Yuzey(b)
    govde = [b, *ayaklar(0xb58556, 0x7d4d30)]
    sirt = ball(SP, (0, .40, -.075), (.345, .30, .305), detail=3); govde.append(sirt)
    ks = Yuzey(sirt)
    for j, (y, n) in enumerate([(.60, 5), (.49, 7), (.37, 8), (.25, 7)]):
        for i in range(n):
            a = math.pi + (i - (n - 1) / 2) * (2.5 / n) + r.uniform(-.05, .05)
            p, nn = ks.cevre(a, y, 0, (0, -.075))
            govde.append(diken(SP if (i + j) % 3 else 0x8f5b39, SPA, p - nn * .01, (nn + Vector((0, -.55, 0))).normalized(), .15, .056))
    # Posta çantası: çapraz kayış, önde deri çanta, içinden zarflar taşar
    tum = Yuzey(b, sirt)
    govde.append(dolama(tum, 0x9a6238, (0, .45, -.01), (.60, -.40, 0), .058, .014, 24))
    cp = Vector((.215, .285, .322)); cr = (.0, .52, .03)
    canta = box(0xb9783f, (0, 0, 0), (.235, .185, .095), bevel=.032)
    deform(canta, lambda g: np.stack([g[:, 0] * (1 - .5 * g[:, 1]), g[:, 1], g[:, 2] * (1 - .8 * g[:, 1])], 1))
    kapak_ = box(MAVI, (0, .042, .012), (.232, .120, .112), bevel=.03); blend(kapak_, MAVI_K, lambda g: .8 * (g[:, 1] < .0))
    toka = box(ALTIN, (0, -.018, .072), (.045, .045, .018), bevel=.008, seg=1)
    z1 = box(0xfffaf0, (-.045, .125, -.012), (.12, .10, .014), (0, 0, .16), .004, 1); z2 = box(0xffe0b8, (.05, .115, .006), (.105, .09, .014), (0, 0, -.2), .004, 1)
    muhur = ball(0xff6b7a, (-.045, .135, -.002), (.017, .017, .007), detail=1)
    govde += [place(o, tuple(cp), cr) for o in (canta, kapak_, toka, z1, z2, muhur)]
    return bitir('diken', govde, kafa, sapka, kolu(T, 0xdcb285, 'diken', 0x8a5a36))


# --- Pamuk Teyze: yemenili tavşan -------------------------------------------------------------

def _pamuk():
    W, WK, P1, P2, YEM, YEM_K = 0xfaf5f0, 0xe6dad8, 0xffb7c9, 0xff9ec7, 0xff8fbd, 0xe8689f
    base = fuse([
        ball(W, (0, 0, 0), (.385, .345, .35), detail=4), ball(W, (.18, -.11, .14), (.195, .155, .185)), ball(W, (-.18, -.11, .14), (.195, .155, .185)),
        ball(W, (.060, -.090, .315), (.088, .070, .072)), ball(W, (-.060, -.090, .315), (.088, .070, .072)), ball(W, (0, -.165, .27), (.085, .05, .09)),
    ], .022, 3, 1100)
    yanak(base, .230, -.095, .092, .1, .95, 0xff9fb0)
    yz = Yuzey(base); kafa = [base]
    # Kulaklar: soldaki dik, sağdaki ortadan kırık
    for s in (-1, 1):
        L = .56
        k = lathe(W, profil([(0, 0), (.085, .02), (.092, .16), (.112, .36), (.085, .50), (0, L)], 2), seg=14)
        deform(k, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2] * .48 - .030 * (g[:, 2] > 0) * np.clip(1 - (g[:, 0] / .07) ** 2, 0, 1) * np.clip((L - .03 - g[:, 1]) / .14, 0, 1)], 1))
        blend(k, P1, lambda g: np.clip(1.25 - np.sqrt((g[:, 0] / .066) ** 2 + ((g[:, 1] - .30) / .21) ** 2) * 1.0, 0, 1) ** .7 * (g[:, 2] > -.004) * (np.abs(g[:, 0]) < .075))
        if s < 0: bukum(k, .24, .38, -2.0, 'z'); place(k, (-.135, .265, -.06), (-.08, .12, .16))
        else: bukum(k, .1, .5, .30, 'z'); place(k, (.135, .265, -.06), (-.10, -.1, -.14))
        kafa.append(k)
    for s in (-1, 1):
        kafa += goz(yz, s * .148, .005, .057, .076, .032)
        kafa += kirpikli(yz, s * .148, .005, .057, .076, .032, s)
        kafa.append(cizgi(yz, 0xd9c5c8, [(s * .098, .146), (s * .146, .153), (s * .198, .130)], [.006, .012, .006], 2, 5))
    n = kubbe(0xff7f9e, 12, 2, .2); deform(n, lambda g: np.stack([g[:, 0] * (1 + .35 * g[:, 1]), g[:, 1], g[:, 2]], 1))
    p, nn = yz.on(0, -.055); kafa.append(eksen(n, p, (nn + Vector((0, .1, .5))).normalized(), 0, (.040, .029, .026)))
    kafa.append(ikiyay(yz, .070, -.116, .032))
    for s in (-1, 1): kafa.append(eksen(box(0xffffff, (0, 0, 0), (.026, .038, .012), bevel=.006, seg=1), yz.on(s * .0135, -.152)[0] + Vector((0, 0, .003)), (0, -.1, 1)))
    # Yemeni: alnın üstünden enseye bağlanan benekli başörtüsü, kenarında oya
    A = Vector((0, .62, -.78)).normalized(); X = Vector((1, 0, 0)); Yy = A.cross(X)
    C, R = Vector((0, .015, -.02)), Vector((.418, .378, .392))
    def nokta(fi, th, k=1.0):
        d = A * math.cos(th) + (X * math.cos(fi) + Yy * math.sin(fi)) * math.sin(th)
        return C + Vector((d.x * R.x, d.y * R.y, d.z * R.z)) * k
    ON = -math.pi / 2  # ön yön (yüze doğru)
    def sinir(fi): return math.radians(103 + 3 * math.sin(fi) - 7 * math.cos(fi) ** 2)
    def ort(u, v):
        fi = 2 * math.pi * u
        k = 1 + .012 * math.sin(fi * 7) * v ** 3
        return nokta(fi, sinir(fi) * v, k * (.88 if v > .999 else 1))
    VS = [0, .16, .32, .48, .62, .76, .84, .85, .90, .91, .985, 1]
    def desen(u, v): return 0xfff4f8 if .845 < v < .905 else YEM_K if v > .90 else YEM
    ortu = izgara(0, ort, 28, VS, True, desen); sapka = [ortu]
    ot = Yuzey(ortu)
    for a, e, rr in [(.0, .72, .034), (.95, .75, .036), (-.95, .75, .036), (1.55, .30, .042), (-1.55, .30, .042), (2.3, .50, .040), (-2.3, .50, .040), (3.1, .2, .04), (2.6, 1.0, .036), (-2.6, 1.0, .036), (.0, 1.25, .036), (1.9, 1.05, .03), (-1.9, 1.05, .03)]:
        d = Vector((math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)))
        h, nn, _, _ = ot.t.ray_cast(P(C + d * 2), P(-d))
        if h is None: continue
        h, nn = _gg(h), _gg(nn); nn = nn if nn.dot(d) > 0 else -nn
        sapka.append(eksen(kubbe(0xffffff, 8, 1, 0), h - nn * .004, nn, 0, (rr * 1.3, rr * 1.3, .012)))
    renkler = (0xffd45c, 0xffffff, 0x7cc97a, 0xffffff)
    for i in range(15):                                       # oya: ön kenarda renkli boncuklar
        fi = ON + math.pi * (i - 7) / 11
        q = nokta(fi, sinir(fi) + .02, 1.0)
        sapka.append(ball(renkler[i % 4], tuple(q), .021 if i % 4 else .025, detail=1))
    arka = nokta(math.pi / 2, math.radians(58), 1.0)
    sapka.append(ball(YEM_K, tuple(arka + Vector((0, 0, -.012))), (.062, .052, .048)))
    for s in (-1, 1): sapka.append(serit(YEM, tuple(arka + Vector((s * .02, -.005, -.02))), (s * .62, -1, -.30), .24, .095, (0, .25, -1), .022, 1.5, 0xfff4f8))
    # Gövde: beyaz, pembe önlük (askılı, kalpli cep), arkada fiyonk
    b = armut(W, None, 1.03); govde = [b, *ayaklar(0xffffff, 0xffa3b8, (.128, .085, .178))]
    ys = Yuzey(b)
    ust = giysi(ys, P2, lambda v: (-.50 - .18 * v, .50 + .18 * v), .635, .40, [0, .03, .10, .11, .5, .89, .90, .97, 1], [0, .04, .10, .11, .6, 1], .018, False, lambda u, v: 0xfff4f8 if (min(u, 1 - u) < .105 or v < .105) else P2)
    alt = giysi(ys, P2, lambda v: (-1.15 - .1 * v, 1.15 + .1 * v), .405, lambda u: .135 + .09 * abs(2 * u - 1) ** 2.2, 24, 6, .022, False,
                lambda u, v: 0xfff4f8 if v > .8 else (0xffb9d8 if round(u * 24) % 4 == 0 else P2), kivrim=lambda u, v: .010 * math.cos(u * 24 * math.pi / 2) * v)
    kemer = giysi(ys, 0xe8689f, (0, 2 * math.pi), .425, .372, 22, 3, .030, True)
    govde += [ust, alt, kemer]
    for s in (-1, 1): govde.append(boru(P2, [ys.on(s * .125, .62, .012)[0], ys.on(s * .15, .70, .010)[0], (s * .15, .735, .03), (s * .13, .71, -.17), ys.cevre(math.pi - s * .4, .6, .008)[0]], .022, 5, 2, .6))
    cp, cn = ys.on(0, .515, .020)                              # göğüste iri kalp
    for s in (-1, 1): govde.append(eksen(place(ball(0xff5f8a, (0, 0, 0), (.037, .045, .016), (0, 0, s * .5)), (s * .024, .010, 0)), cp, cn))
    govde.append(eksen(yaprakcik(0xff5f8a, (0, .020, 0), (0, -1, 0), .078, .050, .28, seg=6), cp, cn))
    q, qn = ys.cevre(math.pi, .40, .035)
    for s in (-1, 1):
        govde.append(place(ball(P2, (s * .085, .015, 0), (.085, .062, .032), (0, 0, s * .3)), tuple(q)))
    govde.append(ball(YEM_K, tuple(q), (.036, .038, .03)))
    kuy = fuse([ball(0xffffff, (0, .0, -.07), (.125, .12, .115), detail=3), *[ball(0xffffff, (.07 * math.cos(a), .06 * math.sin(a) + .005, -.12), .07) for a in (0, 1.26, 2.5, 3.77, 5.03)]], .02, 4, 300)
    return bitir('pamuk', govde, kafa, sapka, kolu(W, W, 'pamuk', 0xe3b9c2), kuy, .34)


def _gg(v): return Vector((v[0], v[2], -v[1]))


# --- Vırak: silindir şapkalı tüccar kurbağa -----------------------------------------------------

def _virak():
    G, GK, GA, MOR, MOR_K = 0x7bd96a, 0x4fae4a, 0xecffd4, 0x6b4fa0, 0x4c3579
    EY = [(.205, .215, .165), (-.205, .215, .165)]
    base = fuse([
        ball(G, (0, -.04, 0), (.425, .285, .345), detail=4), ball(G, (.22, -.09, .08), (.215, .17, .22)), ball(G, (-.22, -.09, .08), (.215, .17, .22)),
        ball(G, (0, -.13, .14), (.30, .15, .235)), *[ball(G, p, (.145, .145, .135), detail=3) for p in EY],
    ], .024, 3, 1300)
    # Alt çene ve boyun açık; sınır ağız çizgisinde
    blend(base, GA, lambda g: np.clip((-.105 - .30 * np.abs(g[:, 0]) ** 1.0 * 0 + 1.05 * g[:, 0] ** 2 - g[:, 1]) / .03, 0, 1) * np.clip((g[:, 2] - .02) / .06, 0, 1))
    for x, y, z, r in [(.33, .06, -.05, .05), (-.29, .10, -.12, .06), (.10, .22, -.12, .05), (-.36, -.02, .0, .035), (.0, .12, -.3, .07), (.2, .05, -.28, .055)]:
        leke(base, GK, (x, y, z), (r, r, r * 2), .5, .75)
    yanak(base, .30, -.075, .070, .05, .8, 0xffa08a)
    yz = Yuzey(base); kafa = [base]
    for i, (x, y, z) in enumerate(EY):
        s = 1 if x > 0 else -1
        # Beyaz göz küresi + iri gözbebeği; sağ göz kapağı kalkık, sol yarı inik (kurnaz bakış)
        n = Vector((s * .16, .10, 1)).normalized(); c = Vector((x, y + .012, z + .050))
        kafa.append(eksen(kubbe(0xfffdf5, 18, 3, .3), c, n, 0, (.108, .108, .100)))
        g = Yuzey(kafa[-1])
        kafa += goz(g, x + s * .004, y + .012, .056, .066, .020, one=.5, gomme=.35)
        kafa += kapak(g, x, y + .014, .106, .106, .020, G, .50 if s > 0 else .22, s * .12 if s > 0 else -s * .22, one=.4, gomme=2.6, kirpik=GK, tuy=0) if False else []
        k = kubbe(GK, 18, 4, 0)
        bm = bmesh.new(); bm.from_mesh(k.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=P((0, .52 if s > 0 else .20, 0)), plane_no=P((0, 1, 0)), clear_inner=True)
        bm.to_mesh(k.data); bm.free()
        blend(k, G, lambda q: np.clip((q[:, 1] - (.62 if s > 0 else .30)) / .1, 0, 1))
        kafa.append(eksen(k, c, n, -s * .16 if s > 0 else -s * .10, (.117, .117, .118)))
    kafa.append(boru(GK, [(.105, .352, .200), (.200, .378, .215), (.300, .330, .190)], [.012, .024, .010], 5, 2))   # kalkık kaş
    # Ağız: baştan başa gülümseme, uçta gamze
    kafa.append(cizgi(yz, 0x2f6b35, [(-.300, -.040), (-.255, -.082), (-.13, -.128), (0, -.140), (.13, -.128), (.255, -.078), (.305, -.022)], [.006, .012, .014, .014, .014, .012, .006], 3, 6))
    for s in (-1, 1):
        kafa.append(cizgi(yz, 0x2f6b35, [(s * .290, -.018 + .012 * s), (s * .312, -.036 + .014 * s), (s * .306, -.060 + .012 * s)], [.004, .010, .004], 2, 5))
        p, n = yz.on(s * .040, .020); kafa.append(eksen(kubbe(0x3f8a41, 8, 1, 0), p - n * .002, n, 0, (.013, .010, .005)))
    # Silindir şapka: gözlerin arkasında, yana yatık; altın kurdele
    sil_ = lathe(MOR, [(.0, .012), (.225, .010), (.250, .022), (.246, .036), (.168, .036), (.158, .060), (.160, .10), (.172, .22), (.186, .318), (.176, .336), (.10, .338), (0, .334)], seg=26)
    blend(sil_, 0x9a7ad0, lambda g: .55 * np.clip((g[:, 1] - .24) / .1, 0, 1)); blend(sil_, MOR_K, lambda g: .6 * (g[:, 1] < .03))
    deform(sil_, lambda g: np.stack([g[:, 0] + .10 * np.clip(g[:, 1] - .05, 0, 1) ** 1.3, g[:, 1] + .022 * np.cos(2 * np.arctan2(g[:, 2], g[:, 0])) * (np.hypot(g[:, 0], g[:, 2]) > .2) , g[:, 2]], 1))
    band = lathe(ALTIN, [(.150, .044), (.172, .046), (.174, .092), (.156, .094)], seg=26)
    tuy = yaprakcik(0xff6b8a, (-.155, .075, .075), (-.45, 1, -.1), .20, .040, .3, (-.4, 0, 1), 6, 0xffb3c4)
    sapka = [place(o, (.015, .225, -.115), (-.14, 0, -.13)) for o in (sil_, band, tuy)]
    # Gövde: açık karın, mor yelek, altın düğme ve saat zinciri; belde para kesesi
    b = armut(G, GA, 1.02); ys = Yuzey(b)
    ay = []
    for s in (-1, 1):                                         # perdeli geniş ayak
        a = fuse([ball(G, (0, .055, .01), (.115, .060, .125)), *[ball(G, (dx, .042, .125 - abs(dx) * .35), (.044, .040, .058)) for dx in (-.078, 0, .078)]], .02, 2, 230)
        blend(a, GA, lambda g: .9 * np.clip((g[:, 2] - .12) / .04, 0, 1) * (g[:, 1] > .03)); ay.append(place(a, (s * .175, 0, .075), (0, s * .24, 0)))
    US = [0, .004, .016, .022] + [i / 24 for i in range(2, 23)] + [.978, .984, .996, 1]; VS = [0, .03, .25, .45, .65, .84, .87, .95, 1]
    yel = giysi(ys, MOR, lambda v: (.36 + .42 * v ** 2, 2 * math.pi - .36 - .42 * v ** 2), .70, .275, US, VS, .020, False,
                lambda u, v: ALTIN if (u < .017 or u > .983 or v > .86) else MOR)
    govde = [b, *ay, yel]
    for s in (-1, 1):                                         # yaka
        p, n = ys.cevre(s * .43, .60, .030); govde.append(eksen(yaprakcik(MOR_K, (0, .06, 0), (0, -1, 0), .19, .070, .22, seg=6), p, n, s * .35))
    for y in (.44, .345): p, n = ys.cevre(.58 if y > .4 else .74, y, .026); govde.append(eksen(kubbe(ALTIN, 10, 2, .2), p, n, 0, (.022, .022, .014)))
    pap = [ball(0xff6b8a, (s * .062, 0, 0), (.062, .046, .028), (0, 0, s * .28)) for s in (-1, 1)] + [ball(0xe04f6e, (0, 0, .008), (.024, .028, .026))]
    pp = ys.on(0, .655, .02)[0]; govde += [place(o, tuple(pp + Vector((0, -.008, .012)))) for o in pap]
    zin = [ys.cevre(-.70 + .16 * i, .36 - .05 * math.sin(math.pi * i / 4), .008)[0] for i in range(5)]
    govde.append(boru(ALTIN, zin, .0095, 5, 2))
    k = Vector((.255, .215, .275))
    kese = lathe(0xc98d55, profil([(0, -.095), (.085, -.085), (.112, -.02), (.085, .045), (.038, .068), (.062, .108), (0, .10)], 2), seg=14)
    ip = ring(ALTIN, (0, .068, 0), .044, .013, seg=12, tube=4)
    para = eksen(lathe(ALTIN, [(0, 0), (.040, 0), (.044, .008), (0, .014)], seg=12), (0, -.02, .108), (0, .1, 1)); place(para, (0, 0, 0))
    pr = kubbe(ALTIN, 12, 1, .2); eksen(pr, (0, -.022, .108), (0, .1, 1), 0, (.044, .044, .018)); yl = kubbe(0xfff2b8, 8, 1, 0); eksen(yl, (0, -.022, .121), (0, .1, 1), 0, (.026, .026, .010))
    bpy.data.objects.remove(para)
    govde += [place(o, tuple(k), (0, .55, .05)) for o in (kese, ip, pr, yl)]
    # El: üç yuvarlak parmak ucu
    kol = fuse([ball(G, (0, -.015, 0), (.095, .098, .095)), ball(G, (.002, -.12, .003), (.070, .11, .070)), ball(G, (.002, -.225, .012), (.074, .064, .070)),
                *[ball(G, (.002 + dx, -.278, .022 + dz), (.034, .036, .034)) for dx, dz in ((-.052, .012), (0, .030), (.052, .0))]], .017, 2, 470)
    blend(kol, GA, lambda g: np.clip((-.262 - g[:, 1]) / .03, 0, 1)); mans = ring(ALTIN, (0, -.105, 0), .076, .020, seg=14, tube=5)
    omuz = fuse([ball(MOR, (0, -.01, 0), (.112, .108, .110)), ball(MOR, (0, -.06, 0), (.096, .06, .096))], .02, 2, 200)
    K = join([kol, omuz, mans], 'g_virak_arm'); ao([K], .2, .35, ground=False)
    return bitir('virak', govde, kafa, sapka, K)


YAP = {'diken': _diken, 'pamuk': _pamuk, 'virak': _virak}


def build(only=None):
    out = []
    for k, f in YAP.items():
        if only is None or k in only: out += f()
    return out


def pose(objs):
    d = {o.name: o for o in objs}; out = []
    for i, (k, y) in enumerate(YER.items()): out.append(place(dizilis(d, y), ((i - (len(YER) - 1) / 2) * 1.2, 0, 0)))
    return out
