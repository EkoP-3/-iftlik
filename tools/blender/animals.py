"""Çiftlik hayvanları: 2 tavuk ve 6 inek. Başlangıç noktası = eklem; oyun birimi, +z yüz yönü. YER tablosu eklemleri verir.

TAVUK  chicken_white, chicken_brown: tek kütle, (0,0,0) zeminde. chicken_wing (beyaz), chicken_wing_brown: sol kanat (+x),
       eklem (.235, .50, .06); sağ kanat (-.235, .50, .06) ve scale.x = -1. Duruş rot.z = 0, çırpma rot.z 0..1.1 (dışa açılır).
İNEK   cow_body_<0..5>  (0,0,0) zeminde (bacak, meme, tasma dahil)
       cow_head_<0..5>  (0,1.42,.82) kafanın ortası (eskisiyle aynı); çene kafanın çocuğu
       cow_jaw          kafada (0,-.16,.30) (eskisiyle aynı); geviş y -.03, rot.y ±.08
       cow_eye, cow_shut, cow_ear_l_<i>, cow_ear_r_<i>  kafanın çocuğu, aynı başlangıç (gözler altı inekte ortak; göz kırpma ve kulak)
       cow_bell         (0,.990,.905), askı noktası; eskiden (0,.78,.98)
       cow_tail_<0..5>  (0,1.22,-.76); eskiden (0,1.25,-.78). Kavisi modelde: rotation.x SIFIR olmalı (eskiden -.25)
"""
from canli import *

KRP = 0xfff3d6
def _g(v): return Vector((v[0], v[2], -v[1]))


YER = {
    'inek': dict(kafa=(0, 1.42, .82), cene=(0, -.16, .30), can=(0, .990, .905), kuyruk=(0, 1.22, -.76), olcek=.92),
    'tavuk': dict(kanat=(.235, .50, .06)),
}


# --- Keskin benek: sınır çizgisi ağın içine kesilir, bulanık köşe rengi kalmaz -------------------------

def kes(o, f, renk, eps=.007, sik=.085):
    """f(g) < 0 olan yeri `renk` yapar. Önce sınır çevresini sıklaştırır (kenar <= sik), sonra sınır boyunca ağı böler;
    yakın köşeler sınıra çekilir. Geçiş 2*eps kalınlığında; normal dikişi oluşmaz."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces)
    yuz = BVHTree.FromBMesh(bm)
    for q in getattr(f, 'yuvar', ()):                                               # yuvarlak benek ortası yüzeye otursun
        q[0] = tuple(_g(yuz.find_nearest(P(q[0]))[0]))
    K = lambda vs: np.array([(v.co.x, v.co.z, -v.co.y) for v in vs])
    for q, _ in getattr(f, 'yuvar', ()):                                            # küçük benek bir üçgenin içinde kaybolmasın
        bm.faces.ensure_lookup_table(); T_ = BVHTree.FromBMesh(bm); c, _, k, _ = T_.find_nearest(P(q)); y = bm.faces[k]
        if (f(K(y.verts)) > -eps).all() and min((v.co - c).length for v in y.verts) > eps: bmesh.ops.poke(bm, faces=[y])['verts'][0].co = c
    def bol(es, ts, ust=()):
        ust = list(ust)
        for e, t in zip(es, ts): ust.append(bmesh.utils.edge_split(e, e.verts[0], float(np.clip(t, .05, .95)))[1])
        if ust: bmesh.ops.connect_verts(bm, verts=ust)
        bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 3])
    for _ in range(4):                                                              # sıklaştır
        E = list(bm.edges); a, b = K([e.verts[0] for e in E]), K([e.verts[1] for e in E]); L = np.linalg.norm(b - a, axis=1)
        d = np.abs(f((a + b) / 2)); w = np.flatnonzero((L > sik) & (d < L * .55))
        if not len(w): break
        # yalnız üçgeninin en uzun kenarı bölünür: ince üçgen çıkmasın
        w = [k for k in w if all(E[k].calc_length() >= max(x.calc_length() for x in q.edges) * .999 for q in E[k].link_faces)] or list(w[:1])
        bol([E[k] for k in w], [.5] * len(w))
    def ara(L):                                                                     # iki ucu aynı, ortası farklı yanda kalan kenar (yakın iki benek)
        for _ in range(8):
            E = list(bm.edges); a, b = K([e.verts[0] for e in E]), K([e.verts[1] for e in E]); sa, sb = f(a) < L + eps * .3, f(b) < L + eps * .3
            T = (.5, .35, .65, .2, .8); M = np.stack([f(a + (b - a) * t) - L for t in T]); M = np.where(sa, M, -M); w = np.flatnonzero((sa == sb) & (M.max(0) > eps * .8))
            if not len(w): break
            bol([E[k] for k in w], [T[M[:, k].argmax()] for k in w])
    for L in (-eps, eps):
        ara(L)
        V = list(bm.verts); g = K(V); d = f(g) - L; h = .002                        # yakın köşeyi sınıra çek
        yak = np.flatnonzero((np.abs(d) < sik * .28) & (d > (-eps * .6 if L > 0 else -9)))
        if len(yak):
            q = g[yak]; G = np.stack([(f(q + np.eye(3)[k] * h) - f(q - np.eye(3)[k] * h)) / (2 * h) for k in range(3)], 1)
            n = np.array([(V[k].normal.x, V[k].normal.z, -V[k].normal.y) for k in yak]); G -= (G * n).sum(1)[:, None] * n
            m = (G ** 2).sum(1); q2 = q - G * (d[yak] / np.maximum(m, .15))[:, None]
            for k, p in zip(yak, q2):
                c = yuz.find_nearest(P(p))[0]
                if (c - V[k].co).length < sik * .5: V[k].co = c
            bm.normal_update()
        ara(L)
        V = list(bm.verts); bm.verts.index_update(); g = K(V); d = f(g) - L; yer = np.abs(d) < eps * .75; d[yer] = 0
        es = [e for e in bm.edges if d[e.verts[0].index] * d[e.verts[1].index] < 0]; ust = [V[k] for k in np.flatnonzero(yer)]
        if es:
            ia, ib = [e.verts[0].index for e in es], [e.verts[1].index for e in es]
            a, b = g[ia], g[ib]; lo, hi = np.zeros(len(es)), np.ones(len(es)); sa = np.sign(d[ia])
            for _ in range(8):
                m = (lo + hi) / 2; s = np.sign(f(a + (b - a) * m[:, None]) - L) == sa; lo = np.where(s, m, lo); hi = np.where(s, hi, m)
            bol(es, (lo + hi) / 2, ust)
    for _ in range(6):                                                              # kesilmeden kalan uzun geçiş kenarları
        E = list(bm.edges); a, b = K([e.verts[0] for e in E]), K([e.verts[1] for e in E]); fa, fb = f(a), f(b); L = np.linalg.norm(b - a, axis=1)
        w = np.flatnonzero(((fa < 0) != (fb < 0)) & (L > eps * 4))
        if not len(w): break
        a, b, fa, fb = a[w], b[w], fa[w], fb[w]; ic = np.minimum(fa, fb); h = np.where(ic < -eps * 1.6, -eps, eps)
        h = np.where((h > 0) & (np.maximum(fa, fb) < eps * 1.6), 0, h); lo, hi = np.zeros(len(w)), np.ones(len(w)); sa = fa < 0
        for _ in range(8):
            m = (lo + hi) / 2; q = f(a + (b - a) * m[:, None]) < h; q = q == sa; lo = np.where(q, m, lo); hi = np.where(q, hi, m)
        if (h == 0).all(): break
        k = h != 0; bol([E[i] for i in w[k]], ((lo + hi) / 2)[k])
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update()
    bm.to_mesh(o.data); bm.free(); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.update()
    return blend(o, renk, lambda g: 1.0 * (f(g) < 0))


def lekeler(L, dalga=.035, k=.07, faz=0.0):
    """Birbirine akan, kenarı kıvrımlı lekeler. L: [(merkez, yarıçap ya da (rx,ry,rz)), ...]"""
    L = [list(q) for q in L]
    def f(g):
        w = dalga * (np.sin(g[:, 2] * 11 + faz) * np.cos(g[:, 1] * 9 + faz * 2) + .5 * np.sin(g[:, 1] * 17 + g[:, 2] * 13 + faz * 3))
        d = None
        for c, r in L:
            r = np.array((r,) * 3 if isinstance(r, (int, float)) else r, float); q = (np.sqrt((((g - np.array(c)) / r) ** 2).sum(1)) - 1) * r.mean()
            if d is None: d = q
            else: h = np.clip(.5 + .5 * (d - q) / k, 0, 1); d = d * (1 - h) + q * h - k * h * (1 - h)
        return d + w
    f.yuvar = [q for q in L if isinstance(q[1], (int, float))]
    return f


def kalp(c, R):
    """Yan yüzde (z,y düzlemi) kalp biçimli benek; iki yanda da aynı."""
    def f(g):
        x = np.abs(g[:, 2] - c[2]) / R; y = (g[:, 1] - c[1]) / R + .5
        ust = np.hypot(x - .25, y - .75) - math.sqrt(2) / 4
        m = np.maximum(x + y, 0) * .5; alt = np.sqrt(np.minimum(x ** 2 + (y - 1) ** 2, (x - m) ** 2 + (y - m) ** 2)) * np.sign(x - y)
        return np.where(np.abs(g[:, 0]) > .16, np.where(x + y > 1, ust, alt) * R, .5)
    return f


def _sos(L, ust, r=.085, k=.07):
    """Sırttan akan karamel sosu: `ust` üstü sos, L: [(x, z, alt uç, en)] damlalar. Sos OLMAYAN yer < 0 döner."""
    def f(g):
        d = ust - g[:, 1]
        for x, z, y, e in L:
            q = np.hypot(np.hypot((g[:, 0] - x) * .55, g[:, 2] - z), np.maximum(y - g[:, 1], 0)) - r * e
            h = np.clip(.5 + .5 * (d - q) / k, 0, 1); d = d * (1 - h) + q * h - k * h * (1 - h)
        return -d
    return f


def _yildiz(g):
    a = np.arctan2(g[:, 0], g[:, 1] - .165); return np.where(g[:, 2] > 0, np.hypot(g[:, 0], g[:, 1] - .165) - .060 * (1 + .34 * np.cos(5 * a)), .5)


def ve(*fs):
    f = lambda g: np.minimum.reduce([k(g) for k in fs])
    f.yuvar = [q for k in fs for q in getattr(k, 'yuvar', ())]
    return f


# --- İnekler -----------------------------------------------------------------------------------------

BEYAZ, TOY, PEM, PEM_K = 0xfffaf2, 0x7a5644, 0xffb8c6, 0xc06a7c
D = lambda c, r: (c, r)


def _noktalar():
    """Benekli: her yana dağılmış, irili ufaklı yuvarlak benekler."""
    r = random.Random(12); P_ = []
    aday = [((s * .50, y, z), q) for s, y, z, q in ((1, 1.10, .52, .125), (1, .82, .30, .09), (1, 1.12, .10, .15), (1, .74, -.06, .075), (1, .98, -.30, .10), (1, 1.16, -.56, .12), (1, .78, -.60, .10),
                                               (-1, 1.02, .50, .10), (-1, 1.16, .24, .10), (-1, .84, .08, .135), (-1, 1.12, -.14, .085), (-1, .96, -.44, .15), (-1, .70, -.30, .07), (-1, 1.15, -.63, .10), (-1, .74, .44, .075))]
    aday += [((x, 1.37, z), q) for x, z, q in ((.20, .34, .085), (-.12, .08, .115), (.17, -.22, .09), (-.16, -.44, .10))] + [((.12, 1.0, -.88), .10), ((-.18, .82, -.85), .07)]
    return lekeler([(c, q) for c, q in aday], .006, .01)


TASMA = (0, 1.155, .64)
TASMA_ON = [0, 0, 0]
INEK = [
    # Papatya: büyük siyah kara parçaları, yüzünde geniş beyaz akıtma, kulağında papatya
    dict(ad='Papatya', renk=BEYAZ, benek=0x40302c, kulak=1, percem=0,
         govde=lekeler([D((.46, 1.10, .46), (.30, .30, .25)), D((.40, 1.22, -.42), (.36, .34, .33)), D((.52, .78, -.66), .17), D((-.46, 1.08, .02), (.30, .36, .33)), D((-.34, 1.28, .30), .17),
                        D((-.44, .92, -.70), (.26, .26, .22)), D((-.50, .72, .50), .13)], .035, .08, 1.0),
         kafa=lekeler([D((.40, .14, -.10), (.22, .30, .28)), D((-.42, .10, -.06), (.22, .27, .30))], .02, .05)),
    # Benekli: yuvarlak puantiyeler, tek gözünde kahverengi leke
    dict(ad='Benekli', renk=BEYAZ, benek=0x8a5a36, kulak=2, percem=1, sik=.078, sikk=.058, govde=_noktalar(),
         kafa=lekeler([D((.225, .07, .24), (.135, .150, .22)), D((-.12, .22, .22), .045), D((-.25, .15, .10), .055), D((-.32, -.06, .12), .05), D((.10, .26, -.22), .08), D((-.18, .08, -.30), .07)], .004, .01)),
    # Karamel: sırtından akan karamel sosu, altı krema beyazı; alnından burnuna inen beyaz akıtma
    dict(ad='Karamel', renk=0xe8b07a, benek=0xfffaf2, kulak=0, percem=0, sac=0xc98a52, sik=.085,
         govde=_sos([(.50, .50, .86, 1.0), (.50, .20, .68, 1.15), (.50, -.10, .90, .9), (.50, -.40, .74, 1.1), (.50, -.68, .92, .9),
                     (-.50, .54, .72, 1.1), (-.50, .26, .90, .9), (-.50, -.03, .70, 1.15), (-.50, -.33, .88, .95), (-.50, -.62, .66, 1.1),
                     (.14, .84, .84, 1.1), (.10, -.86, .74, 1.1)], 1.06, .085, .055),
         kafa=lekeler([D((0, .20, .26), (.062, .20, .24)), D((0, -.12, .30), (.27, .13, .26))], .006, .06)),
    # Sütlaç: krem, sırtına tarçın serpilmiş
    dict(ad='Sütlaç', renk=0xfff0d8, benek=0xb98a5e, kulak=1, percem=0, sik=.080,
         govde=ve(lekeler([D((0, 1.42, -.05), (.40, .19, .72)), D((.30, 1.26, .28), (.20, .16, .22)), D((-.30, 1.25, -.30), (.22, .18, .26))], .05, .08, 2.0),
                  lekeler([D((s * .51, y, z), q) for s, y, z, q in ((1, 1.00, -.04, .072), (1, .93, -.30, .058), (1, .84, -.14, .044), (1, 1.02, .46, .058), (1, .88, .30, .046), (1, 1.02, -.58, .050), (1, .80, -.50, .038),
                           (-1, 1.00, .12, .068), (-1, .98, .42, .054), (-1, .84, .26, .042), (-1, .90, -.13, .058), (-1, .98, -.56, .060), (-1, .80, -.36, .040))], .0, .006)),
         kafa=ve(lekeler([D((0, .33, .0), (.27, .15, .27))], .025, .05, 1.0), lekeler([D((s * x, y, .24), q) for s, x, y, q in ((1, .265, -.045, .020), (1, .315, -.010, .017), (1, .300, -.080, .015), (-1, .265, -.045, .020), (-1, .315, -.010, .017), (-1, .300, -.080, .015))], 0, .004))),
    # Pamukçuk: iki yanında kalp, mor-gri sağrı; tepesinde pamuk gibi kabarık perçem
    dict(ad='Pamukçuk', renk=BEYAZ, benek=0x7a688e, kulak=2, percem=2, sac=0xfffaf2,
         govde=ve(kalp((0, .98, .14), .40), lekeler([D((0, 1.16, -.80), (.60, .42, .27))], .03, .05, .6)),
         kafa=lekeler([D((.40, .12, -.12), (.17, .20, .22)), D((-.40, .12, -.12), (.17, .20, .22))], .01)),
    # Kakao: kakao rengi, ortasında krem kuşak; krem perçem, alnında yıldız
    dict(ad='Kakao', renk=0xa9724a, benek=0xffe8d0, kulak=0, percem=1,
         govde=lambda g: np.abs(g[:, 2] - .02 - .03 * np.sin(g[:, 1] * 8 + np.sign(g[:, 0]) * 1.2)) - (.215 + .025 * np.sin(g[:, 1] * 13 + g[:, 0] * 5)),
         sikk=.055, kafa=ve(_yildiz, lekeler([D((0, -.13, .32), (.25, .11, .24))], .004, .02))),
]


def _inek_govde(i, t):
    R = t['renk']
    b = fuse([
        ball(R, (0, .93, .38), (.465, .425, .455), detail=4), ball(R, (0, .955, -.40), (.485, .435, .470), detail=4), ball(R, (0, .885, -.02), (.525, .440, .62), detail=4),
        ball(R, (0, 1.17, .60), (.275, .300, .265), detail=3), ball(R, (0, 1.24, -.66), (.13, .10, .12)),
        *[lathe(R, [(0, .004), (.150, .006), (.180, .045), (.176, .13), (.158, .22), (.158, .34), (.190, .55), (.12, .70), (0, .74)], (x, 0, z), seg=20) for x, z in ((-.285, .46), (.285, .46), (-.300, -.50), (.300, -.50))],
    ], .035, 4, 1500)
    degrade(b, .86, 1.04, .25, 1.35)
    kes(b, t['govde'], t['benek'], .006, t.get('sik', .10))
    kes(b, lambda g: np.maximum(g[:, 1] - .135 - .012 * np.sin(np.arctan2(g[:, 0], g[:, 2]) * 3), 0) + np.minimum(g[:, 1] - .135, 0), TOY, .005, .12)
    yz = Yuzey(b); out = [b]
    for x in (-.285, .285):                                                                                    # çatal tırnak
        q = [yz.on(x, y, .0)[0] for y in (.125, .07, .02)]; out.append(boru(0x553a30, q, [.006, .012, .008], 5, 1))
    m = fuse([ball(PEM, (0, .47, -.27), (.225, .150, .215), detail=3), *[ball(PEM, (x, .350, z), (.036, .062, .036)) for x in (-.095, .095) for z in (-.36, -.18)]], .022, 3, 260)
    blend(m, PEM_K, lambda g: .55 * np.clip((.335 - g[:, 1]) / .04, 0, 1)); meme = m
    # Tasma: boyuna sarılı kırmızı kayış, altın dikiş düğmesi
    c = Vector(TASMA); e = Vector((0, -.52, .85)).normalized()                                       # boyun halkasının öne-aşağı yönü
    def f(u, v):
        a = 2 * math.pi * u; d = Vector((1, 0, 0)) * math.sin(a) + e * math.cos(a); w = Vector((1, 0, 0)).cross(e)
        h = yz.t.ray_cast(P(c + d * 1.5), P(-d)); q = _g(h[0]) if h[0] is not None else c + d * .3
        k = round(v * 4); TASMA_ON[:] = q if u < 1e-6 else TASMA_ON; return q + w * .092 * (-.5, -.5, 0, .5, .5)[k] + d * (-.03, .022, .030, .022, -.03)[k]
    out.append(izgara(0xff6b6b, f, 26, 4, True, lambda u, v: 0xff8a84 if v == .5 else 0xe8545c))
    return join(out, f'cow_body_{i}'), meme


def _inek_kafa(i, t):
    R, BN = t['renk'], t['benek']; koyu_kulak = BN if t['kulak'] in (1, 2) else R
    b = fuse([ball(R, (0, .055, -.03), (.375, .300, .300), detail=4), ball(R, (0, -.055, .10), (.330, .240, .265), detail=4), *[ball(R, (s * .20, -.085, .14), (.155, .135, .150)) for s in (-1, 1)],
              *[ball(R, (s * .325, .165, -.06), (.085, .060, .065)) for s in (-1, 1)]], .024, 3, 760)
    kes(b, t['kafa'], BN, .0055, t.get('sikk', .075))
    yanak(b, .255, -.075, .080, .05, .85, 0xff9eae)
    yz = Yuzey(b); out = [b]; Y = Yuz()
    for s in (-1, 1):
        # Kulak: yana uzanan, ucu hafif düşük iri yaprak; içi pembe
        k = lathe(koyu_kulak, profil([(.035, -.03), (.078, .06), (.098, .150), (.072, .245), (0, .305)], 2), seg=12)
        deform(k, lambda g: np.stack([g[:, 0], g[:, 1], g[:, 2] * .42 - .030 * (g[:, 2] > 0) * np.clip(1 - (g[:, 0] / .085) ** 2, 0, 1) * np.clip((.26 - g[:, 1]) / .1, 0, 1)], 1))
        blend(k, 0xffb3c7, lambda g: np.clip((1.05 - np.abs(g[:, 0]) / .068) / .4, 0, 1) * (g[:, 1] < .245) * (g[:, 1] > .02) * np.clip(g[:, 2] * 60 + 1.4, 0, 1))
        bukum(k, .10, .30, s * .45); Y.ekle('ear', place(k, (s * .315, .165, -.055), (.25, s * .10, -s * 1.42)), s=s)
        # Boynuz: kısa, içe kıvrık, ucu koyu
        h = boru(KRP, [(s * .165, .250, -.05), (s * .215, .345, -.055), (s * .222, .425, -.04), (s * .195, .475, -.02)], [.062, .052, .036, .016], 9, 2, uc=.7)
        blend(h, 0xc9a27a, lambda g: np.clip((g[:, 1] - .41) / .05, 0, 1)); out.append(h)
        # Uysal bakışlı iri göz, üst kirpik
        Y.ekle('eye', *goz(yz, s * .195, .055, .062, .082, .034, one=.30, roll=-s * .05), *kirpikli(yz, s * .195, .055, .062, .082, .034, s, tuy=2, r=.0105, one=.30))
        Y.kapali(yz, s, .195, .045, .066, r=.016, kirpik=2)
    if t['percem'] == 2:                                                                                        # pamuk perçem
        tp = fuse([ball(t.get('sac', BN), p, q) for p, q in (((0, .345, .06), .120), ((-.115, .325, .07), .088), ((.115, .325, .07), .088), ((-.055, .285, .175), .078), ((.065, .290, .170), .074), ((0, .415, .0), .082), ((.0, .345, -.08), .09))], .02, 1, 420)
        blend(tp, 0xd9cdea, lambda g: .7 * np.clip((.33 - g[:, 1]) / .08, 0, 1)); out.append(tp)
    else:
        for dx, rz, bo, en in ((-.075, .75, .155, .055), (.080, -.70, .150, .055), (.0, .10, .195, .066)):             # öne düşen perçem
            q = yaprakcik(t.get('sac', BN), (dx * .5, .325, .025), (-rz, -.30, 1.0), bo + .03, en, .62, (0, 1, .4), 8); out.append(q)
        out.append(ball(t.get('sac', BN), (0, .325, .0), (.115, .055, .085)))
    if i == 0:                                                                                                  # papatya
        fl = [yaprakcik(0xffffff, (0, 0, 0), (math.sin(a), math.cos(a), 0), .082, .024, .5, (0, 0, 1), 6) for a in [k * math.pi / 4 for k in range(8)]] + [ball(0xffc93c, (0, 0, .012), (.032, .032, .020), detail=2)]
        out += [eksen(o, (-.262, .262, .115), (-.45, .55, 1), .2) for o in fl]
    Y['shut'] = Y.pop('shut_l') + Y.pop('shut_r')                                                                 # iki göz tek parça ve altı inekte ortak
    yp = dict(zip(list(Y), Y.bitir('cow')))
    for ad in ('ear_l', 'ear_r'): yp[ad].name = f'cow_{ad}_{i}'
    return join(out, f'cow_head_{i}'), yp


def _cene():
    """Kabarık pembe burun: burun delikleri, gülümseme; geviş getirirken oynar."""
    b = fuse([ball(PEM, (0, .010, -.02), (.265, .150, .175), detail=4), ball(PEM, (0, -.055, -.03), (.225, .120, .150), detail=3)], .022, 3, 360)
    blend(b, 0xffd0da, lambda g: .8 * np.clip((g[:, 1] - .07) / .07, 0, 1)); blend(b, 0xf59db0, lambda g: .7 * np.clip((-.06 - g[:, 1]) / .08, 0, 1))
    yz = Yuzey(b); out = [b]
    for s in (-1, 1):
        p, n = yz.on(s * .105, .055); out.append(eksen(kubbe(0x8a4a5a, 10, 2, .3), p - n * .012, (n + Vector((0, .1, .2))).normalized(), -s * .5, (.030, .042, .018)))
    T = np.linspace(-1, 1, 9)
    out.append(cizgi(yz, 0xa8566a, [(.135 * t, -.062 + .034 * t * t) for t in T], [.004, .008, .010, .011, .011, .011, .010, .008, .004], 1, 5, .001))
    o = join(out, 'cow_jaw'); return o


def _can():
    c = lathe(0xffc93c, [(0, -.004), (.040, -.010), (.066, -.040), (.078, -.095), (.100, -.150), (.108, -.172), (.092, -.178), (.070, -.150), (0, -.110)], seg=13, scale=.92)
    blend(c, 0xffe48a, lambda g: .9 * np.exp(-((g[:, 1] + .150) / .012) ** 2)); blend(c, 0xe09a22, lambda g: .7 * np.clip((-.02 - g[:, 1]) / .05, 0, 1) * (g[:, 1] > -.10))
    return join([c, ring(0xe0a030, (0, .016, -.014), .034, .010, (0, 0, math.pi / 2), 1, 12, 5), ball(0x8a5a36, (0, -.178, 0), .032)], 'cow_bell')


def _kuyruk(i, t):
    R = t['renk'] if i != 0 else BEYAZ
    k = boru(R, [(0, .01, .05), (0, .02, -.06), (0, -.08, -.145), (0, -.26, -.185), (0, -.44, -.170)], [.062, .052, .040, .034, .036], 9, 2)
    s = t.get('sac', t['benek']) if t['percem'] != 2 else t['benek']
    p = fuse([ball(s, (0, -.50, -.165), (.062, .085, .062)), ball(s, (.0, -.575, -.155), (.072, .085, .068)), ball(s, (.012, -.655, -.140), (.040, .060, .038)), ball(s, (-.030, -.625, -.150), (.034, .060, .034))], .016, 1, 220)
    return join([k, p], f'cow_tail_{i}')


def inekler(only=None):
    out, goz_ = [], []; J = Vector(YER['inek']['kafa']); cene, can = _cene(), _can()
    ao([cene], .15, .35, ground=False); ao([can], .1, .4, ground=False)
    for i, t in enumerate(INEK):
        if only is not None and i not in only: continue
        (g, m), (k, yp), q = _inek_govde(i, t), _inek_kafa(i, t), _kuyruk(i, t)
        kl = [yp['ear_l'], yp['ear_r']]; ao([k, *kl], .3, .4, ground=False)
        if not goz_: goz_ += [yp['eye'], yp['shut']]
        else:
            for ad in ('eye', 'shut'): bpy.data.objects.remove(yp[ad])
        place(k, tuple(J)); ao([g], .55, .45, blockers=[k]); ao([m], .12, .4, ground=False); g = join([g, m], g.name); place(k, tuple(-J)); ao([q], .2, .35, ground=False)
        out += [g, k, q, *kl]
    return out + [cene, can, *goz_]


# --- Tavuklar ----------------------------------------------------------------------------------------

def _tavuk(ad, R, R2, UC):
    IB, GA = 0xff5e6c, 0xffb03a
    b = fuse([ball(R, (0, .365, -.03), (.300, .262, .325), detail=4), ball(R, (0, .430, .115), (.262, .275, .245), detail=3), ball(R, (0, .600, .165), (.205, .200, .195), detail=3), ball(R, (0, .715, .175), (.192, .185, .185), detail=3),
              ball(R, (0, .520, -.27), (.150, .165, .150), (-.6, 0, 0), detail=3)], .024, 4, 540)
    blend(b, R2, lambda g: .85 * np.clip((.30 - g[:, 1]) / .16, 0, 1)); blend(b, 0xffffff if R != 0xf2c48d else 0xffe6c4, lambda g: .6 * np.exp(-((g[:, 0] / .17) ** 2 + ((g[:, 1] - .42) / .17) ** 2)) * (g[:, 2] > .1))
    yanak(b, .118, .665, .046, .12, .9, 0xff9fb4)
    yz = Yuzey(b); out = [b]
    # Kuyruk: yukarı açılan beş telek
    for a, bo, z, r in ((0, .300, -.30, UC), (.42, .265, -.29, R2), (-.42, .265, -.29, R2), (.80, .205, -.27, UC), (-.80, .205, -.27, UC)):
        q = yaprakcik(r, (math.sin(a) * .05, .500, z), (math.sin(a) * .95, 1.0, -.72), bo, .072, .42, (0, -.55, -1), 6); out.append(q)
    # İbik: üç yuvarlak diş, kafanın üçte biri; gaga altı sakal
    out.append(fuse([ball(IB, (0, .915, .240), (.044, .062, .052)), ball(IB, (0, .948, .165), (.048, .082, .058)), ball(IB, (0, .905, .088), (.044, .060, .050)), ball(IB, (0, .875, .165), (.040, .040, .115))], .016, 1, 130))
    p, n = yz.on(0, .600); out += [ball(IB, tuple(p + Vector((s * .026, .012, .010))), (.026, .044, .022), detail=1) for s in (-1, 1)]
    # Gaga: kısa, tombul, iki parça
    g = lathe(GA, [(.062, -.02), (.056, .022), (.030, .070), (0, .092)], seg=10); deform(g, lambda q: q * [1, 1, .72]); p, n = yz.on(0, .690); out.append(yonelt(g, p, (0, -.16, 1), (0, 1, 0)))
    blend(g, 0xe08a22, lambda q: .8 * (q[:, 1] < p.y - .012))
    for s in (-1, 1):
        out += goz(yz, s * .098, .752, .029, .037, .018, one=.35, seg=12, isik=1.1)
        # Bacak ve üç parmak
        out.append(boru(GA, [(s * .100, .175, .01), (s * .100, .03, .015)], [.026, .021], 6, 1))
        out += [boru(GA, [(s * .100, .022, .005), (s * .100 + math.sin(a) * L, .016, .010 + math.cos(a) * L)], [.021, .014], 5, 1) for a, L in ((0, .105), (.62, .092), (-.62, .092), (math.pi, .055))]
    o = join(out, ad); ao([o], .3, .4); return o


def _kanat(ad, R, R2, UC):
    """Damla kanat; ucu geriye bakar, altında üç kat tüy."""
    p = [ball(R, (.018, -.045, -.030), (.052, .115, .135)), ball(R, (.020, -.080, -.120), (.044, .095, .130)), ball(R, (.018, -.085, -.215), (.030, .060, .080))]
    o = fuse(p, .018, 2, 110)
    t = [yaprakcik(c, (.030, y, z), (.05, -.42, -1), b, .042, .45, (1, .2, 0), 5) for y, z, b, c in ((-.150, -.055, .150, UC), (-.115, -.110, .165, R2), (-.072, -.165, .150, UC))]
    o = join([o, *t], ad); ao([o], .12, .3, ground=False); return o


def tavuklar():
    return [_tavuk('chicken_white', 0xfffaf0, 0xf0e2c8, 0xf6ead4), _tavuk('chicken_brown', 0xf2c48d, 0xd99a58, 0xb8703c),
            _kanat('chicken_wing', 0xfbf1de, 0xf0e2c8, 0xe9d6b6), _kanat('chicken_wing_brown', 0xe6ad72, 0xd0894a, 0xb8703c)]


def build(only=None):
    return inekler() + tavuklar()
