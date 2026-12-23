"""Çiftçi. Eklem yerleri src/world/player.ts ile aynı: kol (±.36,.98), bacak (±.14,.45), sepet (0,.85,-.36).
Yüz ifadesi parçaları (p_eye_l, p_shut_l, p_brow_l, p_mouth, p_mouth_h ...; bkz. canli.Yuz) kafayla aynı uzaydadır."""
from canli import *

SKIN, HAIR, SHIRT, DENIM, BOOT = 0xffd9b8, 0x8a4f2c, 0xff7d6e, 0x5b95e8, 0x8b5836


def head():
    base = fuse([
        ball(SKIN, (0, 1.40, 0), (0.42, 0.375, 0.39), detail=4),
        ball(SKIN, (0.17, 1.29, 0.15), (0.2, 0.16, 0.2)), ball(SKIN, (-0.17, 1.29, 0.15), (0.2, 0.16, 0.2)),
        ball(SKIN, (0.41, 1.36, 0.0), (0.07, 0.1, 0.07)), ball(SKIN, (-0.41, 1.36, 0.0), (0.07, 0.1, 0.07)),
        ball(SKIN, (0, 1.335, 0.385), (0.045, 0.038, 0.04)),
    ], voxel=0.024, smooth=4, tris=2200)
    # Yanak ve burun pembeliği yüzeye boyanır
    for sx in (-1, 1):
        blend(base, 0xff9a8f, lambda g, sx=sx: 0.75 * np.exp(-(((g - [sx * .245, 1.29, .30]) / [.085, .06, .12]) ** 2).sum(1)))
    blend(base, 0xffb394, lambda g: 0.6 * np.exp(-(((g - [0, 1.335, .41]) / .05) ** 2).sum(1)))
    # Saç: tutamlar hâlinde, alna düşen perçem
    tufts = [ball(HAIR, (0, 1.49, -0.055), (0.43, 0.315, 0.40), detail=4), ball(HAIR, (0, 1.32, -0.18), (0.37, 0.24, 0.25))]
    for x, y, z, rx, rz, s in [(-.27, 1.55, .22, .3, .5, .11), (-.1, 1.59, .295, .3, .25, .1), (.08, 1.595, .3, .3, -.35, .105), (.26, 1.545, .22, .3, -.7, .11),
                               (.385, 1.46, .1, 0, -.2, .11), (-.385, 1.46, .1, 0, .2, .11), (.29, 1.23, -.17, 0, .3, .12), (-.29, 1.23, -.17, 0, -.3, .12), (.1, 1.18, -.27, 0, .1, .12), (-.1, 1.18, -.27, 0, -.1, .12)]:
        tufts.append(ball(HAIR, (x, y, z), (s * .8, s * 1.25, s * .6), (rx, 0, rz)))
    hair = fuse(tufts, voxel=0.028, smooth=3, tris=1500)
    blend(hair, 0xc9834d, lambda g: 0.5 * np.exp(-((g[:, 1] - 1.6) / .1) ** 2))
    # Gözler: iri, parlak, iki ışıklı
    Y, yz = Yuz(), Yuzey(base)
    for sx in (-1, 1):
        Y.ekle('eye', ball(0x3a2430, (sx * .148, 1.405, .357), (.058, .078, .028), (0, sx * .36, 0)),
                 ball(0xffffff, (sx * .148 + .02, 1.438, .384), (.02, .024, .01), detail=2),
                 ball(0xffffff, (sx * .148 - .018, 1.375, .383), (.01, .012, .007), detail=1), s=sx)
        Y.ekle('brow', tube(0xb5764c, [(sx * .195, 1.498, .335), (sx * .155, 1.517, .355), (sx * .115, 1.52, .366)], [.004, .009, .005], 6), s=sx)
        Y.kapali(yz, sx, .148, 1.395, .062, 0x3a2430)
    Y.ekle('mouth', tube(0xa8453f, [(-.05, 1.268, .378), (0, 1.25, .386), (.05, 1.268, .378)], [.007, .012, .007], 6)); Y.agizlar(yz, 1.272, .066)
    return join([base, hair], 'p_head'), Y.bitir('p')


def torso():
    body = fuse([
        ball(SHIRT, (0, .90, 0), (.275, .24, .235)), ball(DENIM, (0, .62, 0), (.335, .27, .29), detail=4),
        ball(SHIRT, (.2, .97, 0), (.13, .11, .13)), ball(SHIRT, (-.2, .97, 0), (.13, .11, .13)),
    ], voxel=.025, smooth=4, tris=1500)
    bib = box(DENIM, (0, .85, .225), (.32, .27, .06), (-.16, 0, 0), .035, 3)
    pocket = box(0x4a80d0, (0, .83, .262), (.17, .13, .03), (-.16, 0, 0), .025)
    stitch = tube(0xffe2a0, [(-.07, .872, .279), (0, .868, .284), (.07, .872, .279)], .006, 5)
    parts = [body, bib, pocket, stitch]
    for sx in (-1, 1):
        parts.append(tube(DENIM, [(sx * .125, .93, .235), (sx * .155, 1.05, .13), (sx * .15, 1.06, -.02), (sx * .11, .9, -.235)], .032, 8))
        parts.append(cyl(0xffd766, (sx * .12, .945, .252), .035, .025, (1.4, 0, 0), bevel=.01, seg=12))
    scarf = ring(0xffd45c, (0, 1.075, .01), .185, .052, (.06, 0, 0), (1, .85, .95), 24, 8)
    parts += [scarf, ball(0xffd45c, (.1, 1.045, .22), (.055, .05, .045)),
              ball(0xffc23d, (.075, .985, .25), (.04, .085, .02), (0, 0, -.3)), ball(0xffc23d, (.14, .99, .24), (.036, .08, .02), (0, 0, .35))]
    return join(parts, 'p_torso')


def leg():
    trouser = fuse([ball(DENIM, (0, -.06, 0), (.145, .16, .145)), ball(DENIM, (0, -.17, 0), (.125, .1, .125))], .02, 3, 420)
    cuff = ring(0x8db8f5, (0, -.225, 0), .108, .032, seg=18)
    boot = fuse([ball(BOOT, (0, -.29, 0), (.115, .1, .115)), ball(BOOT, (0, -.365, .055), (.128, .085, .175)), box(BOOT, (0, -.395, .045), (.22, .07, .3), bevel=.034)], .02, 3, 620)
    sole = box(0x5e3a24, (0, -.432, .048), (.235, .036, .335), bevel=.018)
    deform(sole, lambda g: g * np.stack([1 - .35 * np.clip(np.abs(g[:, 2] - .048) / .17, 0, 1) ** 3, np.ones(len(g)), np.ones(len(g))], 1))
    return join([trouser, cuff, boot, sole], 'p_leg')


def arm():
    sleeve = fuse([ball(SHIRT, (0, -.03, 0), (.105, .11, .105)), ball(SHIRT, (0, -.12, 0), (.1, .1, .1))], .018, 3, 380)
    cuff = ring(0xffa396, (0, -.19, 0), .078, .025, seg=16)
    hand = fuse([ball(SKIN, (0, -.2, 0), (.062, .09, .062)), ball(SKIN, (0, -.31, 0), (.088, .092, .085)), ball(SKIN, (0, -.29, .075), (.036, .05, .036), (.5, 0, 0))], .016, 3, 460)
    return join([sleeve, cuff, hand], 'p_arm')


def straw():
    """Hasır şapka: dalgalı kenar, örgü halkaları, kurdele. Kafanın arkasına hafif yatık."""
    C, D = 0xf7d98a, 0xe2b456
    prof = [(.0, .27), (.12, .265), (.22, .235), (.285, .16), (.31, .06), (.33, .012), (.40, .0), (.45, -.008), (.49, -.022), (.5, -.036), (.482, -.042), (.43, -.03), (.32, -.02), (.28, -.02)]
    # her profil parçasını böl: hasır örgü halkaları için
    fine = []
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        for k in range(2): fine.append((r0 + (r1 - r0) * k / 2, y0 + (y1 - y0) * k / 2))
    fine.append(prof[-1])
    fine = [(r, y + (.007 if i % 2 else -.004)) for i, (r, y) in enumerate(fine)]
    hat = lathe(C, fine, seg=40)
    blend(hat, D, lambda g: .55 * (np.sin(np.hypot(g[:, 0], g[:, 2]) * 95) > 0.1))
    blend(hat, 0xfff0bd, lambda g: .45 * np.clip((g[:, 1] - .15) / .1, 0, 1))
    deform(hat, lambda g: g + np.stack([0 * g[:, 0], .035 * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 3 + .6) * np.clip((np.hypot(g[:, 0], g[:, 2]) - .33) / .2, 0, 1), 0 * g[:, 0]], 1))
    band = lathe(0xff6f61, [(.318, .02), (.33, .03), (.322, .085), (.305, .11), (.29, .1)], seg=32)
    bow = [ball(0xff6f61, (.31, .07, .13), (.04, .07, .085), (.5, .4, 0)), ball(0xff6f61, (.30, .05, -.02), (.04, .07, .085), (-.5, -.2, 0)), ball(0xe2564b, (.325, .06, .055), (.038, .04, .035))]
    daisy = [ball(0xffffff, (.17 + .05 * math.cos(a), .075 + .05 * math.sin(a), .285 - .02 * math.cos(a)), (.03, .03, .014), (0, .5, 0), 1) for a in [i * 2 * math.pi / 7 for i in range(7)]]
    daisy.append(ball(0xffc93c, (.177, .075, .297), (.028, .028, .018), (0, .5, 0), 2))
    h = join([hat, band, *bow, *daisy], 'p_hat_straw')
    return place(h, (0, 1.685, -.075), (-.24, 0, .03), (1.17, 1.1, 1.17))


def basket():
    W, D = 0xd89a5c, 0xa86c38
    def r_at(y): return .205 + .055 * (y + .17) / .34
    parts = [cyl(0x8b5a30, (0, -.01, 0), .2, .3, r2=.245, bevel=.03, seg=18)]
    rows, n = 6, 14
    for k in range(rows):  # örgü: sıra sıra içeri-dışarı dalgalanan şeritler
        y = -.14 + k * .054
        R = r_at(y)
        pts = []
        w = ring(W if k % 2 else 0xe6b077, (0, y, 0), R, .029, seg=28, tube=5)
        deform(w, lambda g, k=k: np.stack([g[:, 0] * (1 + .055 * np.cos(np.arctan2(g[:, 2], g[:, 0]) * n / 2 + math.pi * k)), g[:, 1], g[:, 2] * (1 + .055 * np.cos(np.arctan2(g[:, 2], g[:, 0]) * n / 2 + math.pi * k))], 1))
        parts.append(w)
    parts.append(ring(D, (0, .165, 0), r_at(.165) + .012, .038, seg=28))
    for sx in (-1, 1): parts.append(tube(0x9a5f38, [(sx * .15, .12, .22), (sx * .17, .2, .3), (sx * .165, .1, .33)], .025, 6))
    return join(parts, 'p_basket')


def axe():
    handle = tube(0xc98d55, [(0, -.27, 0), (0, -.5, .012), (0, -.75, -.01), (0, -.99, .01)], [.036, .03, .031, .038])
    grip = tube(0xff6f61, [(0, -.3, 0), (0, -.42, .008)], .043)
    hd = box(0xa9b7c2, (0, -.92, .12), (.085, .19, .27), bevel=.03)
    deform(hd, lambda g: np.stack([g[:, 0] * (1.2 - 2.6 * np.clip(g[:, 2], 0, .3)), -.92 + (g[:, 1] + .92) * (1 + 2.2 * np.clip(g[:, 2] - .03, 0, .3)), g[:, 2]], 1))
    blend(hd, 0xf2f7fa, lambda g: (g[:, 2] > .2) * 1.0)
    return join([handle, grip, hd], 'p_axe')


def build():
    T, (H, yp), L, A, S, K, X = torso(), head(), leg(), arm(), straw(), basket(), axe()
    ao([T], .5, .55, ground=False, blockers=[H]); ao([H], .3, .4, ground=False, blockers=[T, S])
    ao([L], .3, .45, ground=False); ao([A], .25, .4, ground=False); ao([S], .35, .5, ground=False); ao([K], .25, .75, ground=False); ao([X], .2, .4, ground=False)
    return [T, H, L, A, S, K, X, *yp]


def pose(objs):
    """Önizleme: parçaları oyundaki yerlerine kopyalar."""
    d = {o.name: o for o in objs}
    out = [d[n] for n in ('p_torso', 'p_head', 'p_hat_straw', 'p_eye_l', 'p_eye_r', 'p_brow_l', 'p_brow_r', 'p_mouth')]
    def cp(n, pos, rot=(0, 0, 0)):
        c = d[n].copy(); c.data = d[n].data.copy(); bpy.context.collection.objects.link(c); place(c, pos, rot); out.append(c)
    cp('p_leg', (.14, .45, 0)); cp('p_leg', (-.14, .45, 0)); cp('p_arm', (.36, .98, 0), (0, 0, .25)); cp('p_arm', (-.36, .98, 0), (0, 0, -.25)); cp('p_basket', (0, .85, -.36), (-.15, 0, 0))
    for o in objs:
        if o not in out: o.hide_render = True
    return out
