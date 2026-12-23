"""Misafirler ve gezgin satıcı: g_<kimlik>_body, _head, _hat (varsa), _arm (sol, +x), _tail (varsa).

Eklem yerleri bu dosyadaki YER tablosundadır (oyun birimi, look.scale uygulanmadan önce; başlangıç noktası = eklem):
  gövde  (0, 0, 0)       ayaklar yerde
  kafa   (0, .70, .01)   BOYUN; eskiden kafanın ortası (0,.98,0). Kafa ortası eklemden +.28 yukarıda, dünya yüksekliği aynı (.98)
  şapka  kafanın çocuğu, aynı başlangıç; bere takılınca gizlenir
  kol    (±.285, .60, .03) omuz; sağ kol scale.x = -1. Duruş rot.z = ±.36 (eskiden ±.38,.66,.02 ve .40)
  kuyruk misafire göre (tabloda), dönüş tabloda; sallanma rot.z ile
El merkezi kolda (0,-.25,.015). Ayak merkezi (±.17,.07,.08).
Genelden ayrılanlar: findik kol (±.365,.60,.02) duruş .34, el (.004,-.30,.015), _hat = perçem; bilge kol = kanat (±.335,.60,0) duruş .20,
  ucu (0,-.40,-.01), kuyruğu gövdede; mirnav _hat = fiyonk; cingil _hat yok, sırt çantası ve boyun atkısı gövdede.
Yüz ifadesi ve kulak parçaları (g_<kimlik>_eye_l, _shut_l, _brow_l, _ear_l, _mouth, _mouth_h ...; bkz. canli.Yuz) kafanın çocuğudur, aynı başlangıç.
  Kuyruk eklemi: pamuk (0,.27,-.31), findik (0,.27,-.37), mirnav (0,.25,-.27), cingil (0,.20,-.30); kavisi modelde, dönüş 0.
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
    'findik': _yer('findik', True, ((0, .27, -.37), (0, 0, 0)), olcek=1.15, kol=('g_findik_arm', (.365, .60, .02), .34)),
    'bilge': _yer('bilge', olcek=.85, kol=('g_bilge_arm', (.335, .60, .0), .20)),
    'mirnav': _yer('mirnav', True, ((0, .25, -.27), (0, 0, 0)), olcek=.8),
    'cingil': _yer('cingil', False, ((0, .20, -.30), (0, 0, 0)), olcek=.9),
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


def bitir(k, govde, kafa, sapka=None, kol=None, kuyruk=None, guc=.4, yuz=None):
    """Gölgeyi işler ve adlandırır. Kafa parçaları dünya konumunda değil, eklemine göre verilir."""
    B_, H = join(govde, f'g_{k}_body'), _kafaya(join(kafa, f'g_{k}_head'))
    S = _kafaya(join(sapka, f'g_{k}_hat')) if sapka else None
    place(B_, (-KAFA[0], -KAFA[1], -KAFA[2]))
    yp = yuz.bitir(f'g_{k}', _kafaya) if yuz else []
    ao([H, *[o for o in yp if '_ear_' in o.name]], .3, guc, ground=False, blockers=[B_] + ([S] if S else []))
    if S: ao([S], .3, .45, ground=False, blockers=[H])
    ao([B_], .4, guc, ground=False, blockers=[H])
    place(B_, KAFA); ao([B_], .25, .3)
    if kuyruk: ao([kuyruk], .2, .35, ground=False); kuyruk.name = f'g_{k}_tail'
    return [o for o in (B_, H, S, kol, kuyruk, *yp) if o]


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
    kafa = [base]; Y = Yuz()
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
        Y.ekle('ear', place(e, (s * .325, .175, .105), (0, s * .45, -s * .35)), s=s)
        Y.ekle('eye', *goz(yz, s * .142, .012, .056, .080, .032), s=s); Y.kapali(yz, s, .142, .000, .062)
        Y.ekle('brow', cizgi(yz, 0x8a5a36, [(s * .090, .146), (s * .140, .155), (s * .196, .128)], [.008, .014, .007], 2, 5), s=s)
    kafa += burun(yz, 0, -.040, .052, .044, KOYU, .040)
    Y.ekle('mouth', cizgi(yz, AGIZ, [(-.072, -.150), (-.036, -.176), (0, -.183), (.036, -.176), (.072, -.150)], [.005, .010, .012, .010, .005], 2, 5)); Y.agizlar(yz, -.142, .078)
    # Kasket: kabarık tepe, koyu bant, kısa siperlik, altın mektup rozeti
    KP = [(.300, .03), (.332, .070), (.378, .115), (.392, .150), (.372, .186), (.30, .212), (.20, .206), (.10, .200), (.035, .206)]
    DU = [k / 8 + d for k in range(8) for d in (0, .007, .034, .0625, .091, .118)] + [1]
    def kep_f(u, v):                                          # 8 dilim: dikiş çukur, dilim ortası kabarık, tepe hafif çökük
        rr, y = KP[round(v * 8)]; a = 2 * math.pi * u + math.pi / 8; t = (u * 8) % 1
        sis = math.sin(math.pi * t) ** .5 if 0 < t < 1 else 0
        y += (.016 * sis - .006) * (v > .3) * (v < .95); rr *= 1 + .018 * sis * (v > .15)
        z = rr * math.cos(a)
        return (rr * math.sin(a), y + max(0, y - .05) * z * .55, z)
    def kep_r(u, v):
        t = (u * 8) % 1; k = round(v * 8)
        if (t < .06 or t > .94) and 1 < k: return 0x2f72c6
        return [0x3f8fe6, 0x4a9bf2, MAVI, 0x6cb4ff, 0x8cc8ff, 0x9fd3ff, 0x86c4ff, 0x6fb6ff, 0x5aa8ff][k]
    kep = izgara(0, kep_f, DU, 8, True, kep_r)
    dugme = place(ball(ALTIN, (0, .212, 0), (.050, .024, .050)))
    bant = lathe(MAVI_K, [(.290, -.02), (.316, -.015), (.318, .045), (.300, .055)], seg=26)
    sip = ball(MAVI_K, (0, 0, 0), (.235, .024, .165), detail=3)
    deform(sip, lambda g: np.stack([g[:, 0], g[:, 1] - 1.3 * g[:, 0] ** 2 - .35 * np.clip(g[:, 2], 0, 1) ** 1.5, g[:, 2]], 1)); blend(sip, 0x6fb4ff, lambda g: .8 * (g[:, 2] > .115))
    place(sip, (0, -.005, .305), (.05, 0, 0))
    roz = eksen(lathe(ALTIN, [(0, .0), (.062, .0), (.066, .012), (.05, .022), (0, .024)], seg=14), (0, .125, .385), (0, .25, 1)); place(roz, (0, 0, 0))
    roz = place(roz, (0, 0, 0))
    zarf = box(0xfffaf0, (0, .128, .408), (.062, .042, .012), (-.2, 0, 0), .006, 1)
    kalp = ball(0xff6b7a, (0, .130, .417), (.012, .012, .006), detail=1)
    sapka = [place(o, (0, .225, -.035), (-.17, 0, .07)) for o in (kep, dugme, bant, sip, roz, zarf, kalp)]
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
    return bitir('diken', govde, kafa, sapka, kolu(T, 0xdcb285, 'diken', 0x8a5a36), yuz=Y)


# --- Pamuk Teyze: yemenili tavşan -------------------------------------------------------------

def _pamuk():
    W, WK, P1, P2, YEM, YEM_K = 0xfaf5f0, 0xe6dad8, 0xffb7c9, 0xff9ec7, 0xff8fbd, 0xe8689f
    base = fuse([
        ball(W, (0, 0, 0), (.385, .345, .35), detail=4), ball(W, (.18, -.11, .14), (.195, .155, .185)), ball(W, (-.18, -.11, .14), (.195, .155, .185)),
        ball(W, (.060, -.090, .315), (.088, .070, .072)), ball(W, (-.060, -.090, .315), (.088, .070, .072)), ball(W, (0, -.165, .27), (.085, .05, .09)),
    ], .022, 3, 1100)
    yanak(base, .230, -.095, .092, .1, .95, 0xff9fb0)
    yz = Yuzey(base); kafa = [base]; Y = Yuz()
    # Kulaklar: soldaki dik, sağdaki ortadan kırık
    for s in (-1, 1):
        L = .56
        k = lathe(W, profil([(0, 0), (.085, .02), (.092, .16), (.112, .36), (.085, .50), (0, L)], 2), seg=14)
        deform(k, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2] * .48 - .030 * (g[:, 2] > 0) * np.clip(1 - (g[:, 0] / .07) ** 2, 0, 1) * np.clip((L - .03 - g[:, 1]) / .14, 0, 1)], 1))
        blend(k, P1, lambda g: np.clip(1.25 - np.sqrt((g[:, 0] / .066) ** 2 + ((g[:, 1] - .30) / .21) ** 2) * 1.0, 0, 1) ** .7 * (g[:, 2] > -.004) * (np.abs(g[:, 0]) < .075))
        if s < 0: bukum(k, .24, .38, -2.0, 'z'); place(k, (-.135, .265, -.06), (-.08, .12, .16))
        else: bukum(k, .1, .5, .30, 'z'); place(k, (.135, .265, -.06), (-.10, -.1, -.14))
        Y.ekle('ear', k, s=s)
    for s in (-1, 1):
        Y.ekle('eye', *goz(yz, s * .148, .005, .057, .076, .032), *kirpikli(yz, s * .148, .005, .057, .076, .032, s), s=s); Y.kapali(yz, s, .148, -.005, .062, kirpik=2)
        Y.ekle('brow', cizgi(yz, 0xd9c5c8, [(s * .098, .146), (s * .146, .153), (s * .198, .130)], [.006, .012, .006], 2, 5), s=s)
    n = kubbe(0xff7f9e, 12, 2, .2); deform(n, lambda g: np.stack([g[:, 0] * (1 + .35 * g[:, 1]), g[:, 1], g[:, 2]], 1))
    p, nn = yz.on(0, -.055); kafa.append(eksen(n, p, (nn + Vector((0, .1, .5))).normalized(), 0, (.040, .029, .026)))
    Y.ekle('mouth', ikiyay(yz, .070, -.116, .032)); Y.agizlar(yz, -.112, .074)
    for s in (-1, 1): Y.ekle('mouth', eksen(box(0xffffff, (0, 0, 0), (.026, .038, .012), bevel=.006, seg=1), yz.on(s * .0135, -.152)[0] + Vector((0, 0, .003)), (0, -.1, 1)))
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
    OTUR = -1.15
    # Hep taburede oturur: bacaklar öne uzanır, tabanlar öne bakar (oturma yüzeyi y=.03).
    ayak = ayaklar(0xffffff, 0xffa3b8, (.128, .085, .178))
    for s in (-1, 1):                                         # taban yastıkları
        ayak += [place(o, (s * .17, 0, .07), (0, s * .16, 0)) for o in [ball(0xffa3b8, (0, -.004, -.005), (.056, .012, .052)), *[ball(0xffa3b8, (dx, .002 + abs(dx) * .12, .112 - abs(dx) * .30), (.023, .012, .024), detail=1) for dx in (-.055, 0, .055)]]]
    for o in ayak: place(o, (0, .085, .355), (OTUR, 0, 0))
    b = armut(W, None, 1.03, ek=[ball(W, (s * .165, .105, .24), (.115, .098, .17), (0, s * .1, 0)) for s in (-1, 1)]); govde = [b, *ayak]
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
    return bitir('pamuk', govde, kafa, sapka, kolu(W, W, 'pamuk', 0xe3b9c2), kuy, .34, yuz=Y)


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
    blend(base, GA, lambda g: np.clip((-.125 + 1.05 * g[:, 0] ** 2 - g[:, 1]) / .03, 0, 1) * np.clip((g[:, 2] - .02) / .06, 0, 1))
    for x, y, z, r in [(.33, .06, -.05, .05), (-.29, .10, -.12, .06), (.10, .22, -.12, .05), (-.36, -.02, .0, .035), (.0, .12, -.3, .07), (.2, .05, -.28, .055)]:
        leke(base, GK, (x, y, z), (r, r, r * 2), .5, .75)
    yanak(base, .30, -.075, .070, .05, .8, 0xffa08a)
    yz = Yuzey(base); kafa = [base]; Y = Yuz()
    for i, (x, y, z) in enumerate(EY):
        s = 1 if x > 0 else -1
        # Beyaz göz küresi + iri gözbebeği; sağ göz kapağı kalkık, sol yarı inik (kurnaz bakış)
        n = Vector((s * .10, .30, 1)).normalized(); c = Vector((x, y + .018, z + .046))
        ak = eksen(kubbe(0xfffdf5, 18, 3, .3), c, n, 0, (.108, .108, .100))
        Y.ekle('eye', *goz(Yuzey(ak), x - s * .006, y + .010, .064, .076, .022, one=.55, gomme=.35), ak, s=s); Y.kapali(yz, s, abs(x), y - .010, .080, 0x2f6b35, .017, lift=.004)
        k = kubbe(GK, 18, 4, 0); ac = .84 if s > 0 else .76       # kapak yalnız gözün tepesinde: uyanık, neşeli
        bm = bmesh.new(); bm.from_mesh(k.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=P((0, ac, 0)), plane_no=P((0, 1, 0)), clear_inner=True)
        bm.to_mesh(k.data); bm.free()
        blend(k, G, lambda q: np.clip((q[:, 1] - ac - .08) / .08, 0, 1))
        Y.ekle('eye', eksen(k, c, n, s * .10, (.115, .115, .115)), s=s)
    Y.ekle('brow', boru(GK, [(.112, .378, .190), (.205, .408, .195), (.302, .352, .175)], [.012, .024, .010], 5, 2), s=1)        # kalkık kaş
    Y.ekle('brow', boru(GK, [(-.110, .345, .205), (-.200, .368, .215), (-.295, .322, .190)], [.010, .018, .009], 5, 2), s=-1)
    # Ağız: baştan başa açık gülüş, içinde pembe dil; uçlarda gamze
    ust = lambda t: (.290 * t, -.045 - .088 * (1 - t * t) ** .9 + .022 * abs(t) ** 6)
    alt_ = lambda t: (.290 * t, -.045 - .165 * (1 - t * t) ** .75 + .022 * abs(t) ** 6)
    Y.ekle('mouth', *acik_agiz(yz, ust, alt_, 18, hat=0x2f6b35, r=.0115, ic=0x8f2f3c, lift=.007)); Y.agizlar(yz, -.040, .150, 0x2f6b35, r=.0115, gulus=False)
    for s in (-1, 1):
        kafa.append(cizgi(yz, 0x2f6b35, [(s * .282, .000), (s * .306, -.020), (s * .302, -.046)], [.004, .010, .004], 2, 5))
        p, n = yz.on(s * .040, .030); kafa.append(eksen(kubbe(0x3f8a41, 8, 1, 0), p - n * .002, n, 0, (.013, .010, .005)))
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
    return bitir('virak', govde, kafa, sapka, K, yuz=Y)


# --- Fındık: oduncu ayı --------------------------------------------------------------------------

def _findik():
    K, KK, KREM, KIR, KIR_K, KIR_A = 0xa8703f, 0x7c4e2a, 0xf0d3a8, 0xf2605a, 0xb23a3e, 0xffa08c
    base = fuse([
        ball(K, (0, .0, 0), (.395, .345, .35), detail=4), ball(K, (.21, -.12, .10), (.20, .165, .19)), ball(K, (-.21, -.12, .10), (.20, .165, .19)),
        ball(K, (0, -.105, .275), (.175, .135, .135)), ball(K, (0, .06, .24), (.20, .10, .12)),
        *[ball(K, (s * .345, -.17, -.02), (.10, .10, .08), (0, 0, s * .6)) for s in (-1, 1)],                       # yanak tüyü
    ], .024, 3, 1500)
    leke(base, KREM, (0, -.115, .345), (.185, .135, .17), .18)
    leke(base, 0xc08a56, (0, .10, .33), (.24, .10, .14), .6, .7)
    blend(base, KK, lambda g: .55 * np.clip((g[:, 1] - .30) / .08, 0, 1))
    yanak(base, .245, -.075, .080, .1, .8, 0xff8f7c)
    yz = Yuzey(base); kafa = [base]; Y = Yuz()
    for s in (-1, 1):
        kulak = fuse([ball(K, (0, 0, 0), (.125, .125, .070), detail=3)], .03, 1, 150)
        leke(kulak, 0xe2a67c, (0, -.012, .08), (.082, .082, .06), .35)
        Y.ekle('ear', place(kulak, (s * .285, .255, -.02), (-.1, s * .25, -s * .35)), s=s)
        Y.ekle('eye', *goz(yz, s * .142, .030, .044, .056, .026), s=s); Y.kapali(yz, s, .142, .020, .056)
        Y.ekle('brow', cizgi(yz, 0x5a3318, [(s * .080, .134), (s * .138, .144), (s * .204, .106)], [.013, .023, .011], 2, 6), s=s)   # gür kaş
    sac = []                                                  # ayrı mesh (g_findik_hat): bere takılınca gizlenir
    for dx, rz, bo in ((-.050, .55, .13), (.055, -.60, .12), (.0, -.08, .17)):                                     # perçem
        t = yaprakcik(0x8f5a30, (dx, .315, .10), (-rz, 1, .35), bo, .048, .6, (0, .2, 1), 8); blend(t, 0xc08a56, lambda g: np.clip((g[:, 1] - .40) / .06, 0, 1)); sac.append(t)
    kafa += burun(yz, 0, -.040, .078, .056, 0x3a2430, .045)
    kafa.append(cizgi(yz, 0x6b3a2a, [(0, -.088), (0, -.118), (0, -.140)], [.006, .008, .006], 1, 5))
    Y.ekle('mouth', cizgi(yz, AGIZ, [(-.105, -.138), (-.060, -.166), (0, -.172), (.060, -.166), (.112, -.128)], [.005, .011, .012, .011, .005], 2, 5)); Y.agizlar(yz, -.134, .098)
    Y.ekle('mouth', cizgi(yz, 0x6b3a2a, [(.104, -.112), (.120, -.128), (.118, -.146)], [.003, .008, .003], 1, 5))
    # Gövde: en geniş; ekose gömlek, kemer, krem askı
    b = armut(K, None, 1.17, 900, [ball(K, (s * .24, .585, 0), (.155, .125, .15)) for s in (-1, 1)])
    ys = Yuzey(b); govde = [b, *ayaklar(KK, 0x4a2c18, (.145, .092, .185))]
    def ekose(u, v):
        a, c = round(u * 40) % 4, round(v * 10) % 3
        return KIR_K if a == 0 and c == 0 else (KIR_A if a == 2 and c != 0 else (0xd04a4c if a == 0 or c == 0 else KIR))
    govde.append(giysi(ys, KIR, (0, 2 * math.pi), .70, .235, 40, 10, .020, True, ekose))
    govde.append(giysi(ys, 0x6b4226, (0, 2 * math.pi), .300, .235, 24, 3, .036, True))
    p, n = ys.cevre(0, .268, .050); govde += [eksen(box(ALTIN, (0, 0, 0), (.115, .085, .024), bevel=.016, seg=1), p, n), eksen(box(0xc9963a, (0, 0, .008), (.065, .040, .02), bevel=.008, seg=1), p, n)]
    for s in (-1, 1):
        q = [ys.cevre(s * t, y, .034)[0] for t, y in ((.42, .28), (.47, .42), (.52, .56), (.62, .67))] + [(s * .19, .745, -.02)] + [ys.cevre(math.pi - s * t, y, .034)[0] for t, y in ((.60, .66), (.45, .48), (.32, .29))]
        govde.append(boru(0xffe7c2, q, .030, 5, 1, .45))
        govde.append(eksen(kubbe(ALTIN, 8, 1, .2), *ys.cevre(s * .425, .335, .046), 0, (.024, .024, .012)))
    # Göğüs cebinde fındıklar
    p, n = ys.cevre(-.42, .505, .024)
    cep = box(0xd04a4c, (0, 0, 0), (.150, .125, .045), bevel=.018, seg=1); blend(cep, KIR_A, lambda g: 1.0 * (g[:, 1] > .035)); cepc = [cep]
    for dx, dy, rz in ((-.036, .078, .3), (.034, .085, -.25)):
        fn = lathe(0xc98544, profil([(0, -.045), (.040, -.020), (.042, .012), (.020, .040), (0, .052)], 1), seg=10); blend(fn, 0xf3d9a4, lambda g: 1.0 * (g[:, 1] < -.015)); blend(fn, 0x8a5428, lambda g: .8 * (g[:, 1] > .035))
        cepc.append(place(fn, (dx, dy, .002), (math.pi, 0, rz)))
    govde += [eksen(o, p, n) for o in cepc]
    # Boyunda atkı (kalın, tek düğüm)
    govde.append(ring(KIR_K, (0, .705, .015), .235, .058, (.10, 0, 0), (1.06, .85, .98), 22, 6)); blend(govde[-1], KIR, lambda g: 1.0 * (g[:, 1] > .705))
    # Sırtta çapraz balta: baş omuzun üstünden görünür
    a0, a1 = Vector((-.30, .16, -.42)), Vector((.40, .86, -.40)); d = (a1 - a0).normalized()
    govde.append(boru(0xd9a05f, [a0, a0 + d * .35, a1 + d * .05], [.034, .029, .036], 7, 1))
    bas = box(0xb4c1cb, (0, 0, 0), (.27, .17, .070), bevel=.022)
    deform(bas, lambda g: np.stack([g[:, 0], g[:, 1] * (1 + 2.4 * np.clip(g[:, 0], 0, 1)), g[:, 2] * (1.25 - 3.4 * np.clip(g[:, 0], 0, .3))], 1)); blend(bas, 0xf4f8fb, lambda g: 1.0 * (g[:, 0] > .10)); blend(bas, 0x8796a3, lambda g: .6 * (g[:, 0] < -.08))
    yan = d.cross(Vector((0, 0, 1))).normalized()
    M = Matrix((yan, d, yan.cross(d))).transposed().to_4x4(); B4 = B.to_4x4()
    bas.data.transform(B4 @ (Matrix.Translation(a1 - d * .03 + yan * .055) @ M) @ B4.inverted()); govde.append(bas)
    ka = [ys.cevre(math.pi + t, y, .040)[0] for t, y in ((-.55, .55), (-.1, .47), (.35, .41))]; govde.append(boru(0x6b4226, [p_ + Vector((0, 0, -.045 if i == 1 else 0)) for i, p_ in enumerate(ka)], .024, 5, 2, .5))
    # Kalın ekose kol
    kol = fuse([ball(KIR, (0, -.02, 0), (.130, .130, .130)), ball(KIR, (.004, -.14, .003), (.112, .13, .112))], .02, 3, 330)
    blend(kol, KIR_K, lambda g: .75 * np.clip(np.sin(g[:, 1] * 62 + 1) * 3 - 1.6, 0, 1)); blend(kol, KIR_A, lambda g: .5 * np.clip(np.sin(np.arctan2(g[:, 0], g[:, 2]) * 4) * 3 - 1.8, 0, 1))
    man = ring(KIR_K, (.004, -.225, .003), .092, .030, seg=16, tube=5)
    el = fuse([ball(K, (.004, -.24, .005), (.080, .06, .08)), ball(K, (.004, -.300, .015), (.108, .098, .102)), ball(K, (-.024, -.272, .100), (.038, .050, .038), (.5, 0, 0))], .02, 3, 260)
    t = Yuzey(el); tir = [boru(KK, [t.on(dx, -.318)[0], t.on(dx, -.356)[0]], [.008, .005], 5, 1) for dx in (-.032, .034)]
    Ko = join([kol, man, el, *tir], 'g_findik_arm'); ao([Ko], .2, .35, ground=False)
    kuy = fuse([ball(K, (0, 0, -.05), (.105, .10, .10), detail=3), ball(K, (0, .04, -.10), (.06, .06, .05))], .024, 3, 200); blend(kuy, 0xc89562, lambda g: .7 * np.clip((-g[:, 2] - .08) / .06, 0, 1))
    return bitir('findik', govde, kafa, sac, Ko, kuy, yuz=Y)


# --- Bilge: gözlüklü baykuş ----------------------------------------------------------------------

def _bilge():
    K, KK, KREM, ALT, GAGA = 0x9a7a5a, 0x6f553d, 0xfbecd0, 0xe0b25a, 0xffb03a
    # Kafa: geniş, tepesi basık; iki açık yüz diski
    base = fuse([ball(K, (0, .0, -.01), (.415, .345, .345), detail=4), ball(K, (0, -.13, .02), (.37, .22, .33)), *[ball(K, (s * .155, .0, .20), (.185, .185, .15), detail=3) for s in (-1, 1)]], .022, 3, 1700)
    def disk(g, r0, k):
        d = np.minimum(*[np.sqrt(((g[:, 0] - s * .150) / r0) ** 2 + ((g[:, 1] - .005) / (r0 * 1.02)) ** 2) for s in (-1, 1)])
        return np.clip((1 + k / 2 - d) / k, 0, 1) * (g[:, 2] > .08)
    blend(base, 0x7f6144, lambda g: .9 * disk(g, .205, .16)); blend(base, KREM, lambda g: disk(g, .172, .16))
    blend(base, KREM, lambda g: np.clip((1.05 - np.sqrt((g[:, 0] / .15) ** 2 + ((g[:, 1] + .16) / .11) ** 2)) / .2, 0, 1) * (g[:, 2] > .1))
    yz = Yuzey(base); kafa = [base]; Y = Yuz()
    for s in (-1, 1):
        # Kaş tüyü: gagadan kulağa doğru yükselen kalın tüyler (siluetin imzası)
        for boy, en, a, z, c, uc in ((.36, .062, .62, .02, KK, 0xc9a67c), (.26, .050, .95, .035, K, 0xd9bb93), (.17, .040, 1.22, .05, KK, 0xc9a67c)):
            t = yaprakcik(c, (0, 0, 0), (s * math.sin(a), math.cos(a), -.12), boy, en, .42, (0, .2, 1), 8); g0 = coords(t); blend(t, uc, lambda g: np.clip((np.linalg.norm(g, axis=1) / boy - .55) / .4, 0, 1))
            Y.ekle('brow', place(t, (s * .10, .185 + z * .2, .215 - z)), s=s)
        # Göz: kehribar iris, iri bebek; dikkatli, sıcak bakış
        x, y = s * .150, .008; p, n = yz.on(x, y); n = (n * .4 + Vector((0, 0, 1)) * .6).normalized()
        iris = kubbe(0xf2a93b, 18, 2, .3); blend(iris, 0xffd98a, lambda g: 1.0 * (g[:, 1] < -.5) * (g[:, 2] < .7)); eksen(iris, p - n * .008, n, 0, (.093, .096, .022))
        Y.ekle('eye', *goz(Yuzey(iris), x, y + .004, .066, .070, .016, one=.6, gomme=.45, alt=0x6b4030), iris, s=s); Y.kapali(yz, s, .150, .000, .070, r=.017)
        # Gözlük: ince altın, iri yuvarlak
        gl = place(ring(ALT, (0, 0, 0), .128, .0125, seg=22, tube=5), rot=(math.pi / 2, 0, 0)); blend(gl, 0xffe7a8, lambda q: .8 * (q[:, 1] > .07)); q = p + n * .034
        kafa.append(eksen(gl, q, n)); kafa.append(boru(ALT, [(s * .272, .030, q.z - .045), (s * .345, .045, .15), (s * .405, .045, .0)], .010, 5, 1))
    zk = yz.on(.15, .008)[0].z + .045; kafa.append(boru(ALT, [(-.030, .034, zk), (0, .050, zk + .012), (.030, .034, zk)], .011, 5, 1))
    # Gaga: kısa, kıvrık; altında küçük gülümseme
    g = lathe(GAGA, profil([(0, .066), (.048, .040), (.056, .0), (.030, -.045), (0, -.078)], 1), seg=10); deform(g, lambda q: np.stack([q[:, 0], q[:, 1], q[:, 2] * 1.25 - .028 * np.clip(-q[:, 1] / .078, 0, 1) ** 2 + .012], 1)); blend(g, 0xffd27a, lambda q: .8 * (q[:, 1] > .03)); blend(g, 0xd9822a, lambda q: .8 * (q[:, 1] < -.03))
    p, n = yz.on(0, -.070); Y.ekle('mouth', place(g, tuple(p + Vector((0, 0, .012))), (.12, 0, 0)))
    yanak(base, .270, -.105, .060, .1, .55, 0xff9f7a)
    # Gövde: yumurta; göğüste sıra sıra krem tüy
    b = fuse([ball(K, (0, .40, 0), (.375, .37, .335), detail=4), ball(K, (0, .60, 0), (.315, .18, .28))], .03, 3, 950); leke(b, KREM, (0, .38, .34), (.285, .33, .28), .15); degrade(b, .84, 1.05, .05, .72)
    ys = Yuzey(b); govde = [b]
    for j, (y, n) in enumerate([(.575, 4), (.475, 5), (.375, 6), (.275, 5)]):
        for i in range(n):
            a = (i - (n - 1) / 2) * .27; p, nn = ys.cevre(a, y, -.002)
            t = lathe(0xe3bd85 if (i + j) % 2 else 0xd4a96c, [(1, 0), (.72, .62), (0, 1)], seg=8); blend(t, 0xf6dcae, lambda g: 1.0 * (g[:, 1] < .2)); deform(t, lambda g: np.stack([g[:, 0] * .052, -g[:, 1] * .070, g[:, 2] * .018], 1)); t.data.flip_normals()
            govde.append(eksen(t, p, (nn + Vector((0, -.12, 0))).normalized()))
    for j, (y, n) in enumerate([(.56, 3), (.45, 4), (.34, 3)]):                                # sırt tüyleri
        for i in range(n):
            p, nn = ys.cevre(math.pi + (i - (n - 1) / 2) * .42, y, -.002)
            t = lathe(KK, [(1, 0), (.72, .62), (0, 1)], seg=8); blend(t, 0xb9966f, lambda g: 1.0 * (g[:, 1] < .2)); deform(t, lambda g: np.stack([g[:, 0] * .075, -g[:, 1] * .10, g[:, 2] * .020], 1)); t.data.flip_normals()
            govde.append(eksen(t, p, (nn + Vector((0, -.12, 0))).normalized()))
    # Turuncu pençe, kısa kuyruk telekleri
    for s in (-1, 1):
        for dx in (-.07, 0, .07): govde.append(boru(GAGA, [(s * .15 + dx * .3, .085, .03), (s * .15 + dx * .8, .070, .12), (s * .15 + dx * 1.15, .030, .205 - abs(dx) * .4)], [.040, .040, .022], 6, 2))
        govde.append(ball(KREM, (s * .15, .105, .03), (.095, .075, .10)))
    for dx, bo in ((-.10, .20), (.10, .20), (0, .24)): govde.append(yaprakcik(KK if dx else K, (dx, .30, -.27), (dx * 1.6, -1, -.75), bo + .06, .075, .3, (0, .5, -1), 8))
    # Kitap: kanadın altında, altın köşeli, ayraçlı
    kt = [box(0x2f9c95, (0, 0, 0), (.215, .265, .085), bevel=.014, seg=1), box(0xfff6e0, (.012, 0, 0), (.205, .245, .058), bevel=.006, seg=1), box(0x4cc0b4, (-.012, 0, .040), (.180, .225, .014), bevel=.005, seg=1),
          eksen(kubbe(ALT, 10, 1, .2), (-.008, .02, .046), (0, 0, 1), 0, (.044, .044, .012)), *[box(ALT, (.082, sy * .108, .040), (.045, .045, .016), bevel=.006, seg=1) for sy in (-1, 1)],
          box(0xff5f6d, (.045, -.150, .0), (.030, .085, .010), bevel=.003, seg=1)]
    govde += [place(o, (.262, .315, .245), (-.08, .62, -.16)) for o in kt]
    # Kanat kol: damla, uçta üç telek
    kn = fuse([ball(K, (0, -.03, 0), (.088, .115, .135)), ball(K, (.006, -.17, -.005), (.072, .15, .150)), ball(K, (.004, -.30, -.01), (.050, .10, .110))], .022, 3, 420)
    blend(kn, KK, lambda g: np.clip((-.13 - g[:, 1]) / .10, 0, 1)); blend(kn, 0xc9a67c, lambda g: .9 * np.exp(-((g[:, 1] + .145 + .5 * (g[:, 2] ** 2)) / .018) ** 2))
    tel = [yaprakcik(c, (.004, -.24, z), (0, -1, zz), bo, .050, .38, (1, 0, 0), 8) for z, zz, bo, c in ((.055, .20, .165, KK), (-.010, .0, .195, 0x82664a), (-.075, -.22, .165, KK))]
    for t in tel: blend(t, 0xd9bb93, lambda g: np.clip((-.36 - g[:, 1]) / .05, 0, 1))
    Ko = join([kn, *tel], 'g_bilge_arm'); ao([Ko], .2, .35, ground=False)
    return bitir('bilge', govde, kafa, None, Ko, yuz=Y)


# --- Mırnav: kelebek kovalayan kedi ----------------------------------------------------------------

def _mirnav():
    T, TK, KREM, PEM = 0xffb35c, 0xe2803a, 0xfff4e2, 0xffa3b0
    base = fuse([
        ball(T, (0, 0, 0), (.390, .325, .335), detail=4), ball(T, (.20, -.09, .12), (.185, .145, .175)), ball(T, (-.20, -.09, .12), (.185, .145, .175)),
        ball(T, (.052, -.095, .305), (.078, .062, .066)), ball(T, (-.052, -.095, .305), (.078, .062, .066)), ball(T, (0, -.150, .26), (.09, .06, .09)),
    ], .022, 3, 1250)
    leke(base, KREM, (0, -.150, .33), (.205, .115, .22), .25); leke(base, KREM, (0, .0, .36), (.050, .14, .10), .5)
    yanak(base, .240, -.085, .078, .1, .85, 0xff8d78)
    yz = Yuzey(base); kafa = [base]; Y = Yuz()
    M0 = (0, 0, 0)                                            # tekir çizgileri: alında üç, yanakta ikişer, ensede üç
    kafa += [cizgili(yz, TK, M0, [(0, .45, 1), (0, .9, .75), (0, 1, .1)], .085), *[cizgili(yz, TK, M0, [(s * .24, .55, 1), (s * .30, .9, .7), (s * .30, 1, .15)], .070) for s in (-1, 1)],
             *[cizgili(yz, TK, M0, [(s * .82, y, .62), (s, y + .06, .25), (s, y + .10, -.25)], .060) for s in (-1, 1) for y in (.10, -.18)],
             *[cizgili(yz, TK, M0, [(-.55, y, -1), (0, y + .10, -1), (.55, y, -1)], .070) for y in (.55, .20, -.15)]]
    for s in (-1, 1):
        k = lathe(T, profil([(.150, -.06), (.125, .06), (.062, .185), (0, .245)], 2), seg=12); deform(k, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2] * .50 - .028 * (g[:, 2] > 0) * np.clip(1 - (g[:, 0] / .10) ** 2, 0, 1) * np.clip((.20 - g[:, 1]) / .1, 0, 1)], 1))
        blend(k, PEM, lambda g: np.clip((1.1 - np.abs(g[:, 0]) / np.clip(.088 - g[:, 1] * .42, .004, 1)) / .4, 0, 1) * (g[:, 1] < .19) * (g[:, 2] > -.03) * np.clip(g[:, 2] * 60 + 1.2, 0, 1)); blend(k, TK, lambda g: np.clip((g[:, 1] - .185) / .03, 0, 1))
        Y.ekle('ear', place(k, (s * .235, .235, -.01), (-.08, -s * .15, -s * .38)), s=s)
        # Badem göz, yeşil parıltı, dış köşesi yukarı
        Y.ekle('eye', *goz(yz, s * .150, .008, .062, .070, .030, roll=s * .16, alt=0x4fae5a, one=.3), cizgi(yz, GOZ, [(s * .098, .080), (s * .148, .095), (s * .203, .066), (s * .234, .066)], [.004, .009, .010, .004], 2, 5, -.002), s=s)
        Y.kapali(yz, s, .150, -.002, .064, kirpik=1); Y.ekle('brow', cizgi(yz, TK, [(s * .105, .150), (s * .155, .160), (s * .205, .134)], [.005, .012, .005], 2, 5), s=s)
        for dy, dz in ((.020, .02), (-.018, .0), (-.055, -.02)): q = yz.on(s * .200, -.095 + dy * .8)[0]; kafa.append(boru(0xfffaf0, [q - Vector((s * .01, 0, .01)), q + Vector((s * .11, dy * .8 + .012, .015)), q + Vector((s * .225, dy * 1.9, -.035))], [.0070, .0065, .003], 4, 1))
    n_ = kubbe(0xff7f94, 12, 2, .2); deform(n_, lambda g: np.stack([g[:, 0] * (1 + .35 * g[:, 1]), g[:, 1], g[:, 2]], 1)); p, nn = yz.on(0, -.060); kafa.append(eksen(n_, p, (nn + Vector((0, .1, .5))).normalized(), 0, (.036, .026, .024)))
    Y.ekle('mouth', ikiyay(yz, .098, -.108, .044, .0105)); Y.agizlar(yz, -.108, .082)
    Y.ekle('mouth', eksen(yaprakcik(0xffffff, (0, 0, 0), (0, -1, 0), .042, .015, .6, seg=6), yz.on(.052, -.145)[0] + Vector((0, 0, .004)), (0, -.1, 1)))   # tek sivri diş
    # Fiyonk: sol kulak dibinde (bere takılınca gizlenir)
    KR = 0xff5f86; f = [fuse([ball(KR, (s * .085, .012, 0), (.085, .070, .036), (0, 0, s * .35)), ball(KR, (s * .035, 0, 0), (.045, .034, .032))], .018, 2, 150) for s in (-1, 1)]
    for o in f: blend(o, 0xd13f68, lambda g: .8 * np.exp(-((np.abs(g[:, 0]) - .055) / .02) ** 2) * (np.abs(g[:, 1]) < .035))
    f += [ball(0xe14a73, (0, 0, .010), (.036, .038, .034))]
    for s in (-1, 1): f.append(serit(KR, (s * .012, -.01, -.005), (s * .5, -1, .05), .115, .050, (0, 0, 1), .018, 1.4))
    sapka = [place(o, (.150, .275, .135), (-.55, .25, -.30)) for o in f]
    # Gövde: ince, krem göğüs, çizgili sırt; çoraplı pati; boynunda balık künyeli tasma
    b = armut(T, KREM, .92, 950)
    ys = Yuzey(b); govde = [b, *ayaklar(KREM, 0xe8b48a, (.118, .080, .165))]
    govde += [cizgili(ys, TK, (0, .40, 0), [(s * .75, y, .55), (s, y + .05, -.1), (s * .35, y + .12, -1)], .075, 8) for s in (-1, 1) for y in (.42, .08, -.26)]
    for a, y, bo in ((0, .625, .12), (.24, .615, .10), (-.24, .615, .10)): p, nn = ys.cevre(a, y, -.012); govde.append(yaprakcik(KREM, p, (nn * .5 + Vector((0, -1, 0))), bo, .055, .4, nn, 8))   # göğüs tüyü
    govde.append(ring(0xff5f86, (0, .668, .012), .232, .028, (.10, 0, 0), (1.0, 1, .95), 22, 5))
    bal = [ball(ALTIN, (0, 0, 0), (.058, .038, .016)), yaprakcik(ALTIN, (-.045, 0, 0), (-1, .45, 0), .050, .020, .5, seg=6), yaprakcik(ALTIN, (-.045, 0, 0), (-1, -.45, 0), .050, .020, .5, seg=6), ball(0x9a6a1e, (.032, .008, .014), .007, detail=1)]
    p = Vector((0, .605, ys.on(0, .60)[0].z + .022)); govde += [eksen(o, p, (0, -.1, 1), .12) for o in bal]
    # Uzun kuyruk: yanda yükselip ucunda kıvrılır
    kp = [(0, 0, .03), (.09, -.05, -.10), (.28, -.02, -.19), (.44, .14, -.20), (.49, .37, -.18), (.42, .57, -.16), (.29, .58, -.15), (.265, .47, -.14)]
    kuy = boru(T, kp, [.062, .066, .066, .064, .064, .068, .064, .045], 10, 4)
    L = np.array(egri(kp, 8)); u_ = np.linspace(0, 1, len(L))
    def oran(g): return u_[((g[:, None, :] - L[None]) ** 2).sum(2).argmin(1)]
    kc = oran(coords(kuy)); c = colors(kuy)
    for a in (.22, .36, .50, .64): w = np.clip((1.3 - np.abs(kc - a) / .035) / .5, 0, 1)[:, None]; c[:, :3] = c[:, :3] * (1 - w) + lin(TK) * w
    w = np.clip((kc - .78) / .05, 0, 1)[:, None]; c[:, :3] = c[:, :3] * (1 - w) + lin(KREM) * w; set_colors(kuy, c)
    Ko = kolu(T, KREM, 'mirnav', 0xe8b48a)
    return bitir('mirnav', govde, kafa, sapka, Ko, kuy, yuz=Y)


# --- Çıngıl: sırtında dükkân taşıyan rakun ----------------------------------------------------------

def _cingil():
    G, GK, GA, MASKE, SARI, SARI_K = 0x9aa4b0, 0x6c7683, 0xf7f3ec, 0x4b5262, 0xffc43d, 0xe0972a
    base = fuse([
        ball(G, (0, 0, 0), (.385, .325, .335), detail=4), ball(G, (.215, -.095, .10), (.20, .145, .18)), ball(G, (-.215, -.095, .10), (.20, .145, .18)),
        ball(G, (0, -.095, .29), (.125, .095, .125)), ball(G, (0, -.070, .375), (.060, .050, .060)),
        *[ball(G, (s * .365, -.135, -.01), (.085, .075, .07), (0, 0, s * .4)) for s in (-1, 1)],
    ], .022, 3, 1350)
    # Yüz: açık kaş-burun, göz çevresinde koyu maske
    leke(base, GA, (0, -.04, .33), (.335, .215, .30), .2)
    blend(base, G, lambda g: 1.0 * np.clip((.07 - np.abs(g[:, 0]) * .9 - np.abs(g[:, 1] - .20) * .15) / .03, 0, 1) * np.clip((g[:, 1] - .03) / .05, 0, 1))
    yanak(base, .235, -.130, .066, .1, .9, 0xff9a8f)
    yz = Yuzey(base); kafa = [base]; Y = Yuz()
    for s in (-1, 1):
        k = lathe(GK, profil([(.110, -.05), (.112, .05), (.075, .125), (0, .160)], 2), seg=12); deform(k, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2] * .50], 1)); blend(k, GA, lambda g: np.clip((g[:, 1] - .10) / .03, 0, 1)); blend(k, 0xffb7bd, lambda g: np.clip((1.1 - np.sqrt((g[:, 0] / .066) ** 2 + ((g[:, 1] - .03) / .066) ** 2)) / .4, 0, 1) * (g[:, 2] > .01))
        Y.ekle('ear', place(k, (s * .245, .235, .0), (-.08, -s * .1, -s * .45)), s=s)
        kafa.append(yama(yz, MASKE, s * .185, -.010, .150, .098, -s * .38, sekil=lambda a, s=s: 1 + .16 * max(0, math.cos(a) * s) ** 3, lift=.008))
        # Kocaman, heyecanlı göz: beyaz çerçeve maskeden ayırır
        p, n = yz.on(s * .150, .010); n = (n * .65 + Vector((0, 0, 1)) * .35).normalized(); ak = eksen(kubbe(0xffffff, 18, 2, .3), p - n * .010, n, 0, (.074, .088, .024))
        Y.ekle('eye', *goz(Yuzey(ak), s * .146, .008, .054, .070, .018, gomme=.4, alt=0x8a5a2a), ak, s=s); Y.kapali(yz, s, .152, -.004, .066, 0xfff4e2, .0165, lift=.008)
        Y.ekle('brow', cizgi(yz, MASKE, [(s * .090, .176), (s * .148, .182), (s * .210, .136)], [.008, .016, .007], 2, 5), s=s)
    kafa += burun(yz, 0, -.045, .050, .038, KOYU, .036)
    ust = lambda t: (.118 * t, -.128 - .020 * (1 - t * t) + .026 * abs(t) ** 3); alt_ = lambda t: (.118 * t, -.128 - .098 * (1 - t * t) ** .7 + .026 * abs(t) ** 3)
    Y.ekle('mouth', *acik_agiz(yz, ust, alt_, 14, dis=0xffffff)); Y.agizlar(yz, -.132, .100, gulus=False)
    # Gövde: açık karın, sarı atkı ve çıngırak
    b = armut(G, GA, .98, 850); ys = Yuzey(b); govde = [b, *ayaklar(MASKE, 0x2e3340)]
    at = ring(SARI, (0, .700, .015), .238, .062, (.10, 0, 0), (1.05, .9, .98), 24, 6); blend(at, SARI_K, lambda g: 1.0 * (np.round(np.arctan2(g[:, 0], g[:, 2] - .015) / (2 * math.pi) * 24) % 4 == 0)); govde.append(at)
    p = ys.on(-.12, .58, .035)[0]; govde.append(serit(SARI, (-.115, .690, .245), (-.12, -1, .22), .27, .110, (0, .2, 1), .038, 1.25, SARI_K))
    can = lathe(ALTIN, profil([(0, .062), (.030, .055), (.045, .010), (.062, -.030), (.066, -.042)], 1) + [(.050, -.040), (0, -.030)], seg=14); cy = Vector((.060, .600, .300))
    govde += [place(can, tuple(cy), (-.15, 0, -.12)), ball(0x8a5a1e, (.066, .555, .306), .020, detail=1), ball(SARI_K, (.050, .672, .262), (.042, .036, .034))]
    # Koca sırt çantası: gövdeden geniş; üstünde rulo halı, yanda fener ve cezve
    CD, CK = 0xb5713c, 0x8a5128
    ct = box(CD, (0, .470, -.475), (.66, .60, .36), bevel=.09, seg=2); deform(ct, lambda g: np.stack([g[:, 0] * (1.08 - .22 * (g[:, 1] - .17)), g[:, 1], g[:, 2]], 1)); govde.append(ct)
    kp_ = box(0x3fa79a, (0, .690, -.490), (.64, .20, .40), bevel=.075, seg=2); blend(kp_, 0x2c7f78, lambda g: .8 * (g[:, 1] < .62)); govde.append(kp_)
    cb = box(CK, (0, .345, -.680), (.38, .26, .10), bevel=.04); blend(cb, CD, lambda g: 1.0 * (g[:, 1] > .43)); govde += [cb, box(ALTIN, (0, .440, -.735), (.07, .06, .02), bevel=.01, seg=1)]
    for s in (-1, 1): govde.append(box(CK, (s * .185, .60, -.685), (.060, .24, .03), bevel=.01, seg=1))
    hal = lathe(0xe8574f, [(0, -.52), (.095, -.52), (.105, -.505), (.105, -.40), (.105, -.385), (.105, -.30), (.105, -.285), (.105, .285), (.105, .30), (.105, .385), (.105, .40), (.105, .505), (.095, .52), (0, .52)], seg=11)
    blend(hal, 0xffe2a0, lambda g: 1.0 * (((np.abs(g[:, 1]) > .295) & (np.abs(g[:, 1]) < .39)))); blend(hal, 0xfff1d6, lambda g: 1.0 * (np.abs(g[:, 1]) > .515) * (np.hypot(g[:, 0], g[:, 2]) > .05))
    govde.append(place(hal, (0, .880, -.515), (0, 0, math.pi / 2 + .05)))
    for s in (-1, 1): govde.append(ring(CK, (s * .20, .880 + s * .010, -.515), .112, .018, (0, 0, math.pi / 2), 1, 14, 4))
    fx = Vector((.435, .300, -.400))                                                          # fener
    govde += [boru(0x4a4038, [fx + Vector((-.06, .20, 0)), fx + Vector((-.01, .215, 0)), fx + Vector((0, .15, 0))], .014, 5, 2), cyl(0xffe08a, tuple(fx), .062, .13, bevel=.012, seg=10), cyl(0x4a4038, tuple(fx + Vector((0, .080, 0))), .074, .040, r2=.040, bevel=.01, seg=10), cyl(0x4a4038, tuple(fx - Vector((0, .072, 0))), .072, .028, bevel=.008, seg=10)]
    tv = Vector((-.420, .330, -.400)); tav = lathe(0x5b6472, [(0, 0), (.095, 0), (.115, .030), (.105, .032), (.088, .012), (0, .012)], seg=14)   # tava
    govde += [place(tav, tuple(tv), (0, 0, math.pi / 2 + .12)), boru(CK, [tv + Vector((-.005, .10, 0)), tv + Vector((.01, .27, .01))], .018, 5, 1)]
    for s in (-1, 1): q = [(s * .20, .70, -.32), ys.cevre(s * 2.2, .69, .02)[0], ys.cevre(s * .75, .62, .022)[0], ys.cevre(s * .80, .46, .024)[0], ys.cevre(s * 1.35, .33, .020)[0], (s * .30, .27, -.30)]; govde.append(boru(CK, q, .030, 5, 2, .45))
    # Halkalı kabarık kuyruk: çantanın yanından öne kıvrılır
    kp = [(0, 0, .04), (.14, -.05, -.06), (.33, -.03, -.13), (.49, .08, -.13), (.565, .25, -.09), (.56, .43, -.05)]
    kuy = boru(G, kp, [.060, .090, .120, .128, .110, .050], 12, 5, uc=.8)
    L = np.array(egri(kp, 8)); u_ = np.linspace(0, 1, len(L)); kc = u_[((coords(kuy)[:, None, :] - L[None]) ** 2).sum(2).argmin(1)]; c = colors(kuy)
    for a in (.24, .46, .68): w = np.clip((1.3 - np.abs(kc - a) / .055) / .4, 0, 1)[:, None]; c[:, :3] = c[:, :3] * (1 - w) + lin(MASKE) * w
    w = np.clip((kc - .86) / .05, 0, 1)[:, None]; c[:, :3] = c[:, :3] * (1 - w) + lin(MASKE) * w; set_colors(kuy, c)
    return bitir('cingil', govde, kafa, None, kolu(G, MASKE, 'cingil', 0x2e3340), kuy, yuz=Y)


YAP = {'diken': _diken, 'pamuk': _pamuk, 'virak': _virak, 'findik': _findik, 'bilge': _bilge, 'mirnav': _mirnav, 'cingil': _cingil}


def build(only=None):
    out = []
    for k, f in YAP.items():
        if only is None or k in only: out += f()
    return out


def pose(objs):
    d = {o.name: o for o in objs}; out = []
    for i, (k, y) in enumerate(YER.items()): out.append(place(dizilis(d, y), ((i - (len(YER) - 1) / 2) * 1.2, 0, 0)))
    return out
