"""Giyilen hediyeler: örgü atkı, bere, eldiven, patik. RENKLER MODELE BOYALI (WEAR_COLORS'un aynısı); oyunda boyama gerekmez.

Hangi kimlikte hangi model, nereye, hangi ölçekte: GIY tablosu. Konumlar karakterin kendi biriminde (look.scale'den önce):
  atkı    gövdenin çocuğu (0,0,0); her gövdenin yüzeyine ışın atılarak oturtuldu
  bere    kafanın çocuğu (0,0,0); şapka (g_*_hat / n_hat) gizlenir. Kulak, diken ve kaş tüyü berenin içinden çıkar
  eldiven kolun çocuğu; tablodaki kaydırma ve ölçekle. Sağ kol zaten scale.x = -1
  patik   gövdenin çocuğu, TEK ayak: (±x, 0, z), rot.y = ±yaw, ölçek
"""
from canli import *
import nine, guests

ATKI, ATKI_K, ATKI_2 = 0xff6b6b, 0xe04c52, 0xffffff
BERE, BERE_K, BERE_2 = 0x7fb6ff, 0x5a95ea, 0xffffff
ELDV, ELDV_K, ELDV_2 = 0xffb03a, 0xe08f22, 0xfff1d6
PATK, PATK_K, PATK_2 = 0xb58cff, 0x9468e8, 0xffffff

_G = dict(atki='w_scarf', bere='w_beanie', eldiven=('w_mitten', (0, 0, 0), 1.0), patik=('w_bootie', (.17, 0, .07), .16, 1.0))
GIY = {
    'nine': dict(atki='w_n_scarf', bere='w_n_beanie', eldiven=('w_mitten', (.002, -.066, -.006), .95), patik=('w_bootie', (.165, 0, .385), .20, .86)),
    'diken': dict(_G), 'pamuk': dict(_G), 'mirnav': dict(_G),
    'virak': dict(_G, atki='w_virak_scarf', bere='w_virak_beanie', patik=('w_bootie', (.175, 0, .085), .24, 1.03)),
    'findik': dict(_G, atki='w_findik_scarf', eldiven=('w_mitten', (.002, .0, -.003), 1.20), patik=('w_bootie', (.17, 0, .07), .16, 1.16)),
    'bilge': dict(_G, atki='w_bilge_scarf', eldiven=('w_bilge_mitten', (0, 0, 0), 1.0), patik=('w_bootie', (.165, 0, .085), .10, 1.0)),
    'cingil': dict(_G, atki='w_cingil_scarf'),
}


def scarf(ad, govdeler, y=.715, r=.066, x0=-.115, uc=.37, egim=.06, en_cok=9):
    """Kalın örgü halka + önde iki uç. Yarıçap ve öne sarkan uçlar verilen gövdelerin yüzeyinden ölçülür."""
    Y = [Yuzey(g) for g in govdeler]
    def yari(a):
        m = 0
        for yz in Y:
            for dy in (-.035, 0, .03):
                p, _ = yz.cevre(a, y + dy); m = max(m, math.hypot(p.x, p.z))
        return m
    A = [2 * math.pi * i / 32 for i in range(32)]; R = np.array([yari(a) for a in A])
    R = np.minimum(R, en_cok)                                                      # sırttaki çanta ve baltayı sarmasın
    for _ in range(3): R = np.maximum(R, (np.roll(R, 1) + np.roll(R, -1)) / 2)
    R = (np.roll(R, 1) + R + np.roll(R, -1)) / 3 + r * .55
    def halka(u, v):
        a = 2 * math.pi * u; i = round(u * 32) % 32; b = 2 * math.pi * v
        k = r * (1 + .13 * math.cos(b * 1 + a * 8))                         # burma örgü
        q = R[i] + k * math.cos(b) * .95
        return (q * math.sin(a), y + egim * math.cos(a) * -1 + k * math.sin(b) * 1.12, q * math.cos(a))
    h = izgara(0, halka, 32, 7, True, lambda u, v: ATKI_2 if round(u * 32) % 8 in (0, 1) else (ATKI_K if (round(u * 32) + round(v * 7)) % 4 == 0 else ATKI))
    bmesh_kapat(h); parts = [h]
    def on(x, yy): return max((yz.on(x, yy)[0].z for yz in Y))
    for s, dx, uz, en in ((0, -.075, uc, .125), (1, .055, uc + .055, .115)):
        yb = y - egim - .01; xs = x0 + s * .035
        zs = [max(on(xs + dx * t + e, yb - (yb - uz) * t) for e in (-.045, 0, .045)) for t in np.linspace(0, 1, 9)]
        zs[0] = max(zs[0], R[0] * math.cos(.35) + r * .4)
        zs = [max(z, max(zs[max(0, i - 1):i + 2]) * .5 + z * .5) for i, z in enumerate(zs)]
        def uc_(u, v, xs=xs, dx=dx, uz=uz, en=en, zs=zs, s=s):
            i = round(v * 8); w = en * (1 + .22 * v); kn = u < .01 or u > .99
            return (xs + dx * v + (u - .5) * w, yb - (yb - uz) * v + (u - .5) * dx * .5, zs[i] + (.004 if kn else .034 + .008 * s) + .006 * s)
        def rk(u, v): return ATKI_2 if round(v * 8) in (5, 7) else (ATKI_K if round(v * 8) == 0 else ATKI)
        t = izgara(0, uc_, [0, .05, .5, .95, 1], 8, False, rk); parts.append(t)
        if sum(f.normal.y * f.area for f in t.data.polygons) > 0: t.data.flip_normals()   # açık yüzey: önü oyuncuya (Blender'da -y) baksın
        for k in range(5):                                                      # püskül
            t = (k + .5) / 5; p = Vector(uc_(t, 1)); parts.append(boru(ATKI_2 if k % 2 else ATKI, [p + Vector((0, .015, -.008)), p + Vector((dx * .06, -.050, -.004))], [.0125, .010], 4, 1))
    parts.append(ball(ATKI_K, (x0 + .02, y - egim, R[0] + r * .55), (.062, .058, .045)))      # düğüm
    o = join(parts, ad); ao([o], .15, .35, ground=False, blockers=govdeler)
    return o


def bmesh_kapat(o):
    """Halka ızgarasında v yönündeki dikişi kaynatır."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); return o


def beanie(ad, c, R, eksen_, aci, tepe=1.0, seg=28, pon=.098):
    """Kubbe bere: eksen_ yönünde tepe, kenar eksenden `aci` derecede; kalın lastikli kıvrım ve ponpon."""
    A = Vector(eksen_).normalized(); X = Vector((1, 0, 0)); Z = X.cross(A).normalized(); c = Vector(c)
    def nokta(fi, th, k):
        d = A * math.cos(th) + (X * math.sin(fi) + Z * math.cos(fi)) * math.sin(th)
        return c + Vector((d.x * R[0], d.y * R[1], d.z * R[2])) * k + A * (.05 * (tepe - 1) * 10 * max(0, math.cos(th)) ** 2)
    th1 = math.radians(aci)
    def kub(u, v): fi = 2 * math.pi * u; return nokta(fi, th1 * (.02 + .98 * v), 1.02 + .012 * math.cos(fi * 16) * min(1, v * 2.5))
    V = [0, .30, .56, .57, .70, .71, 1]
    def rk(u, v):
        if v in (.57, .70): return BERE_2                                                          # beyaz örgü bandı
        return BERE_K if round(u * seg) % 4 == 0 and v > .1 else BERE
    k = izgara(0, kub, seg, V, True, rk)
    def kivrim(u, v):
        fi = 2 * math.pi * u; n = round(v * 4); rib = .010 * (1 if round(u * seg) % 2 else -1)
        return nokta(fi, th1 * [.94, .875, .905, 1.02, 1.035][n], [1.0, 1.06, 1.115 + rib, 1.095 + rib, .965][n])
    ks = izgara(0, kivrim, seg, 4, True, lambda u, v: BERE_2 if round(u * seg) % 2 else 0xe3edff)
    q = nokta(0, 0, 1.0) + A * (pon * .72)
    pp = ball(BERE_2, (0, 0, 0), pon * 1.12, detail=3)                                               # tüylü ponpon
    deform(pp, lambda g: g * (1 + .07 * np.sin(g[:, 0] * 75 + 1) * np.sin(g[:, 1] * 80) + .06 * np.sin(g[:, 2] * 78 + 2))[:, None]); place(pp, tuple(q))
    blend(pp, 0xc9dcf8, lambda g: .7 * np.clip((q.y - .02 - g[:, 1]) / pon, 0, 1))
    o = join([k, ks, pp], ad); ao([o], .15, .3, ground=False)
    return o


def mitten():
    """El (0,-.25,.015) çevresinde; başparmak öne bakar."""
    g = fuse([ball(ELDV, (.002, -.255, .014), (.114, .108, .110), detail=3), ball(ELDV, (.002, -.195, .010), (.088, .06, .088)), ball(ELDV, (-.026, -.228, .104), (.044, .058, .044), (.5, 0, 0))], .018, 3, 420)
    blend(g, 0xffcf7a, lambda q: .7 * np.clip((q[:, 1] + .235) / .05, 0, 1)); blend(g, ELDV_K, lambda q: .6 * np.clip((-.30 - q[:, 1]) / .05, 0, 1))
    return join([g, _manset((.002, -.168, .010), .092, ELDV_2, 0xf3d9a8)], 'w_mitten')


def _manset(c, R, a, b, h=.062, seg=18):
    """Lastikli manşet: kabarık, iki tonlu fitil."""
    def f(u, v):
        t = 2 * math.pi * u; k = round(v * 5); rib = .006 * (1 if round(u * seg) % 2 else -1)
        q = R * [.80, 1.0, 1.14, 1.14, 1.0, .80][k] + rib * (1 if 0 < k < 5 else 0)
        return (c[0] + q * math.sin(t), c[1] + h * ([.42, .52, .30, -.30, -.52, -.42][k]), c[2] + q * math.cos(t))
    return izgara(0, f, seg, 5, True, lambda u, v: a if round(u * seg) % 2 else b)


def bilge_mitten():
    """Kanat ucuna geçen uzun eldiven."""
    g = fuse([ball(ELDV, (.004, -.36, -.008), (.074, .115, .132), detail=3), ball(ELDV, (.004, -.29, -.006), (.066, .07, .122)), ball(ELDV, (.004, -.33, .100), (.040, .062, .040), (.45, 0, 0))], .02, 3, 420)
    blend(g, 0xffcf7a, lambda q: .7 * np.clip((q[:, 1] + .34) / .05, 0, 1)); blend(g, ELDV_K, lambda q: .6 * np.clip((-.41 - q[:, 1]) / .05, 0, 1))
    m = _manset((0, 0, 0), .09, ELDV_2, 0xf3d9a8); deform(m, lambda q: q * np.array([.80, 1, 1.42])); place(m, (.004, -.262, -.006))
    return join([g, m], 'w_bilge_mitten')


def bootie():
    """Tek patik: başlangıç ayak ortası, zeminde; burun +z. Tabanı krem, üstünde ponpon."""
    g = fuse([ball(PATK, (0, .082, .030), (.150, .092, .196), detail=3), ball(PATK, (0, .120, -.055), (.120, .105, .112))], .022, 3, 420)
    deform(g, lambda q: np.stack([q[:, 0], np.maximum(q[:, 1], .006), q[:, 2]], 1))
    blend(g, PATK_2, lambda q: 1.0 * (q[:, 1] < .022)); blend(g, PATK_K, lambda q: .5 * np.clip((.07 - q[:, 1]) / .04, 0, 1) * (q[:, 1] > .022))
    blend(g, 0xd9c4ff, lambda q: .8 * np.clip((q[:, 1] - .115) / .05, 0, 1))
    m = _manset((0, .196, -.055), .102, PATK_2, 0xe4d6ff, .066)
    p = ball(PATK_2, (0, .178, .080), (.040, .036, .040))
    o = join([g, m, p], 'w_bootie'); ao([o], .15, .3)
    return o


def build(only=None):
    n = {o.name: o for o in nine.build()}; g = {o.name: o for o in guests.build()}
    b = lambda k: g[f'g_{k}_body']
    out = [scarf('w_scarf', [b('diken'), b('pamuk'), b('mirnav')]), scarf('w_virak_scarf', [b('virak')]), scarf('w_findik_scarf', [b('findik')], .725, .074, en_cok=.30),
           scarf('w_bilge_scarf', [b('bilge')], .705), scarf('w_cingil_scarf', [b('cingil')], .72, .064, en_cok=.285), scarf('w_n_scarf', [n['n_body']], .850, .070, -.13, .47, .045)]
    genel = beanie('w_beanie', (0, .015, -.030), (.415, .385, .400), (0, 1, -.42), 86)
    vir = beanie('w_virak_beanie', (0, .235, -.13), (.225, .20, .215), (-.10, 1, -.18), 92, 1.0, 26, .078)
    nin = beanie('w_n_beanie', (0, .055, -.055), (.432, .355, .400), (0, 1, -.40), 82)
    for o in (genel, vir): guests._kafaya(o)
    nine._kafaya(nin)
    out += [genel, vir, nin]
    for o in (mitten(), bilge_mitten()): ao([o], .15, .3, ground=False); out.append(o)
    out.append(bootie())
    for o in [*n.values(), *g.values()]: o.hide_render = True
    build.tum = {**n, **g}
    return out


def pose(objs):
    return objs
