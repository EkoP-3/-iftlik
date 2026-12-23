"""Arka Vadi: köprü (kalbin onardığı canlı köprü ve kopuk hâli), kapalı tabelası, vadi süsleri. Yerler: src/world/valley.ts.

  bridge, bridge_broken: DÜNYA koordinatında (eski kod gibi; mesh orijinde kalır). Ortası z=-21.5, x=.8.
     Tahtaların üstü y=.05 (oyuncu y=0'da yürür, ayağı gömülmez); ortada .02'ye iner.
     Fener camları (gece ışığı, yalnız bridge): (-.54, 1.06, -18.42), (2.14, 1.06, -18.42).
  closed_sign: orijin direğin dibi. Yazı düzlemi eskisi gibi (0, 1.30, .06), ölçek .55.
  Süsler (orijin y=0, istenen yere konur; öneri dünya x, z, dönüş):
     valley_lamp   kıvrık direkte fener; cam (.42, 1.50, 0).           (2.35, -25.4, 3.14)  (-1.55, -28.9, 0)
     valley_bench  mantarlı kütük oturak.                             (-3.1, -26.9, .55)
     heart_stone   yosunlu taş, ortasında kalp oyuğu (ışıldar).        (3.35, -27.0, -.35)
     reeds         sazlık; kumsala, taban y=0.                          (-1.4, y=-1.95, -21.9)  (3.2, y=-1.95, -21.6)"""
from kit import *
from lib import _rgb
from props import gleaf, petals, _shroom

BX, BZ, HW, HL = .8, -21.5, 1.05, 2.9
WOODS = (0xe2a96e, 0xd99b5e, 0xeab87e, 0xd3935a)
OLD = (0xbb9674, 0xa98465, 0xc4a283, 0xb08c6c)
ROOTS, ROOT_L = 0x9a6440, 0xc08a58


def deck(i, n, cs, seed, y=None, rot=(0, 0, 0), dx=0., w=None, cut=0, dz=0.):
    """Köprü tahtası: ucu yuvarlak, ortası aşınmış. cut: kırık ucun yönü (-1 / 1)."""
    r = random.Random(seed * 31 + i); L = w or 2 * HW + .30 + r.uniform(-.07, .07); d = 2 * HL / n - .035
    b = box(cs[(i * 7 + seed) % len(cs)], (0, 0, 0), (L, .13, d), bevel=.045, seg=1); wobble(b, .014, 3.1, i * 1.7 + seed)
    blend(b, 0xf6dcae, lambda g: np.exp(-(g[:, 0] / .42) ** 2) * (g[:, 1] > .02) * .45); blend(b, 0x9a6b45, lambda g: (np.abs(g[:, 0]) > L / 2 - .05) * .35)
    ps = [b]
    if cut:
        for k in range(5): z = (k - 2) * d * .2; ps.append(spindle((0xf0cf9c, 0xe4b87e)[k % 2], (cut * (L / 2 - .10), r.uniform(-.03, .03), z), (cut * (L / 2 + r.uniform(.06, .22)), r.uniform(-.04, .04), z * 1.05), .055, 4, .25))
    else:
        for s in (-1, 1): ps.append(ball(0x6b4a3a, (s * (L / 2 - .17), .066, r.uniform(-.03, .03)), (.028, .014, .028), detail=1))
    z = HL - (i + .5) * 2 * HL / n; t = (i + .5) / n
    y = (-.015 - .03 * math.sin(math.pi * t)) if y is None else y
    return at(ps, (dx + r.uniform(-.03, .03), y, z + dz), (rot[0] + r.uniform(-.02, .02), rot[1] + r.uniform(-.025, .025), rot[2]))


def end_post(x, z, h=1.20, c=OAK, lean=0., wrap=True, seed=0, ns=5):
    ps = [post(c, x, z, -.15, h, .125, lean, 9), lathe(OAK_D, [(.13, h - .10), (.165, h - .08), (.165, h - .02), (.11, h + .02), (.12, h + .06), (.085, h + .13), (0, h + .155)], (x + lean * h, 0, z), seg=9)]
    ps += [stone_((x + .18 * CO(a), .06, z + .18 * SI(a)), (.12, .11, .11), a * 3 + seed, seg=8, rows=3) for a in (seed, seed + 1.3, seed + 2.7, seed + 4.2, seed + 5.2)[:ns]]
    if wrap: ps += [ring(ROPE, (x + lean * (h * .72 + k * .055), h * .72 + k * .055, z), .125, .030, (.06 * (k - 1), 0, 0), seg=11, tube=4) for k in range(3)]
    return ps


def bridge():
    ps = []; n = 15; r = random.Random(3); XR = HW + .17
    for i in range(n): ps += deck(i, n, WOODS, 2)
    for s in (-1, 1): ps.append(stem(0x9b6a42, [(s * .82, -.17, HL + .1), (s * .84, -.23, 0), (s * .82, -.17, -HL - .1)], .10, 8, False))
    for s in (-1, 1):
        for z in (HL + .12, -HL - .12): ps += end_post(s * XR, z, 1.22 if z > 0 else 1.12, seed=s + z, wrap=False, ns=3)
        # Kökten korkuluk: iki kök birbirine sarılır
        Z = lambda t: HL + .06 - t * (2 * HL + .12); Y = lambda t: .98 - .24 * math.sin(math.pi * t) + .02 * math.sin(t * 17)
        for q in (0, 1):
            pts = [(s * (XR + .058 * math.cos(t * 17 + q * math.pi)), Y(t) + .058 * math.sin(t * 17 + q * math.pi), Z(t)) for t in np.linspace(0, 1, 22)]
            o = stem((ROOTS, ROOT_L)[q], pts, [.062 + .014 * math.sin(k * 1.9 + q) for k in range(22)], 5); ps.append(o)
        # Dikmeler: ince kökler, dibi tahtaya tutunur
        for k in range(6):
            t = (k + 1) / 7; z = Z(t); d = .09 * (1 if k % 2 else -1)
            ps.append(stem(ROOTS, [(s * (XR - .02), Y(t) - .02, z), (s * (XR + .05), .48, z + d), (s * (XR - .01), .10, z + d * .3), (s * (XR - .16), .055, z + d * .2)], [.032, .026, .036, .020], 5))
        # Yapraklar ve çiçekler: üst üste değil, kümeler hâlinde
        for k, t in enumerate((.05, .22, .40, .62, .80, .95)):
            p = Vector((s * XR, Y(t) + .07, Z(t))); big = k % 2 == 0
            for j in range(7 if big else 4): a = j * 1.26 + k; ps.append(leaf(LEAFS[j % 3], p + Vector((.09 * CO(a), .01, .15 * SI(a))), (CO(a), .9, SI(a)), .24, .62, .3, a * 2))
            for j in range(3 if big else 1):
                a = j * 2.1 + k * 1.3; c = (0xff9ec7, 0xffffff, 0xffd45c, 0xffb3c4)[(k + j) % 4]; ps += petals(p + Vector((s * .03 + .08 * CO(a) * (j > 0), .08 + .02 * j, .16 * SI(a) * (j > 0))), .125 if j == 0 else .092, 5, (s * .25, 1, .45), .52, c, 0xffcf3a if c != 0xffd45c else 0xff9a3c)
        # Direğe tırmanan kök ve fener (güney başında)
        for z in (HL + .12, -HL - .12):
            e = 1 if z > 0 else -1
            ps.append(stem(ROOT_L, [(s * XR + .145 * math.cos(a), .02 + a * .125, z + .145 * math.sin(a)) for a in np.linspace(0, 7.6, 14)], [.05 - .0016 * k for k in range(14)], 5, True))
            for a in (.4, 2.3): ps.append(stem(ROOTS, [(s * XR, .10, z), (s * (XR + .22 * CO(a)), .075, z + e * .30 * abs(SI(a)) + e * .1), (s * (XR + .48 * CO(a)), -.03, z + e * .55 * abs(SI(a)) + e * .14)], [.08, .055, .012], 5))
        z = HL + .12; ps.append(stem(0x6b4a3a, [(s * XR, 1.16, z), (s * (XR + .08), 1.36, z + .02), (s * (XR + .12), 1.42, z + .05)], .024, 5, True)); ps += at(lantern(), (s * (XR + .12), 1.42, z + .05), scale=.95)
        for a, sz in ((1.0, 1), (2.6, .7)): ps += at(_shroom(0, 0, .46 * sz, 0xff8f7e, (.1, 0, .08), 10, 4, 3, 6), (s * (XR + .34 * CO(a) * s), 0, z + .16 + .16 * SI(a)))
    ps += stones_line([(-.95, -.02, HL + .20), (.95, -.02, HL + .20)], 5, (.24, .11, .17), 4); ps += stones_line([(-.95, -.02, -HL - .20), (.95, -.02, -HL - .20)], 5, (.24, .11, .17), 7)
    o = join(at(ps, (BX, 0, BZ)), 'bridge'); o['aci'] = 55; ao([o], .7, .5, rays=20)
    glow_up(o, [(BX + s * (XR + .12), 1.42, BZ + HL + .17) for s in (-1, 1)], scale=.95)
    return cull(o, small=.02)


def broken():
    ps = []; n = 15; XR = HW + .17
    for i in (0, 1, 2, 3): ps += deck(i, n, OLD, 4, rot=(0, .05 * (i == 2), 0))
    ps += deck(4, n, OLD, 4, y=-.10, rot=(.16, .10, -.06)); ps += deck(5, n, OLD, 4, y=-.30, rot=(.55, -.16, .14), w=1.45, cut=1, dx=-.42, dz=.05)
    for i in (11, 12, 13, 14): ps += deck(i, n, OLD, 4)
    ps += deck(10, n, OLD, 4, y=-.14, rot=(-.22, -.12, .08)); ps += deck(9, n, OLD, 4, y=-.40, rot=(-.7, .14, -.12), w=1.30, cut=-1, dx=.46, dz=-.02)
    # Halattan sallanan tahta
    ps += deck(7, n, OLD, 9, y=-.95, rot=(.30, .22, .50), w=1.7, dx=.15)
    for x, y1, x2, y2 in ((-1.10, .10, -.58, -1.36), (1.02, .06, .86, -.52)): ps.append(stem(ROPE, [(x, y1, 1.35 if x < 0 else -1.25), (x * .9, -.35, .7 if x < 0 else -.6), (x2, y2, .0)], .026, 5))
    # Kırık taşıyıcı kütükler: kıymıklı uçlar
    for s in (-1, 1):
        for e, L in ((1, 1.62 + .14 * s), (-1, 1.72 - .1 * s)):
            a, b = Vector((s * .82, -.17, e * (HL + .1))), Vector((s * .83, -.27, e * (HL - L)))
            ps.append(stem(0x8a6a50, [a, a.lerp(b, .5), b], .10, 8)); d = (b - a).normalized()
            for k in range(5): q = pol(k * 1.26, .055, 0); q = Vector((q[0], q[2], 0)); ps.append(spindle((0xe6c496, 0xd4ab78)[k % 2], b + q - d * .06, b + q * 1.1 + d * (.12 + .10 * ((k * 7) % 3)), .045, 4, .2))
        ps += end_post(s * XR, HL + .12, 1.18, 0xb08864, s * .05, seed=s); ps += end_post(s * XR, -HL - .12, 1.06, 0xb08864, -s * .10, seed=s + 4)
        # Kopuk halatlar: direkten sarkar, ucu püsküllü
        for e, k in ((1, 1.0), (-1, .8)):
            z = e * (HL + .06); X = s * (XR + .05 * e); pts = [(X, .92, z), (X, .60, z - e * .34 * k), (X * 1.02, .22, z - e * .62 * k), (X * 1.05, -.12, z - e * .80 * k), (X * 1.05, -.62 * k, z - e * .88 * k)]
            ps.append(stem(ROPE, pts, .038, 6)); p = Vector(pts[-1]); ps.append(ring(0xc99f62, p, .036, .02, seg=7, tube=4))
            for j in range(4): ps.append(spindle((ROPE, 0xf3dfae)[j % 2], p, p + Vector((.05 * CO(j * 1.6), -.17, .05 * SI(j * 1.6))), .018, 3, .6))
        # Yosun ve filiz: kalp uyanınca olacakların habercisi
        for z in (HL + .30, -HL - .28):
            for j in range(4): ps.append(gleaf(j * 1.6 + z, .13, .11, .03, .04)); place(ps[-1], (s * (XR - .02) + .1 * CO(j), .02, z + .06 * SI(j * 2)))
    for x, z, a in ((-.55, 1.9, .3), (.7, 2.35, 1.2), (.35, -2.2, 2.0)): ps.append(place(lathe(0x8fbf5a, [(.15, .0), (.11, .022), (0, .03)], seg=9, scale=(1.2, 1, .7)), (x, .045, z), (0, a, 0)))
    ps += stones_line([(-.95, -.02, HL + .20), (.95, -.02, HL + .20)], 5, (.24, .11, .17), 4, moss=True); ps += stones_line([(-.95, -.02, -HL - .20), (.95, -.02, -HL - .20)], 5, (.24, .11, .17), 7, moss=True)
    # Sıkışmış minik ışıltılı filiz
    ps += [stem(0x5cb452, [(-XR + .30, .0, HL + .34), (-XR + .32, .14, HL + .36), (-XR + .29, .24, HL + .37)], [.022, .016, .012], 5)] + petals((-XR + .29, .25, HL + .37), .075, 5, (.1, 1, .5), .5, 0xff9ec7)
    o = join(at(ps, (BX, 0, BZ)), 'bridge_broken'); o['aci'] = 55; ao([o], .7, .5, rays=20); return cull(o, small=.02)


def closed_sign():
    ps = [post(OAK, 0, -.07, -.05, 1.66, .075, 0, 9), lathe(OAK_D, [(.085, 1.63), (.10, 1.65), (.09, 1.71), (0, 1.76)], (0, 0, -.07), seg=9)]
    ps += [plank(OAK_L, (0, 1.30, -.015), (1.42, .56, .07), (0, 0, 0), 2, .035, 2), plank(OAK_D, (0, 1.30, .005), (1.30, .44, .05), (0, 0, 0), 4, .02, tip=.2)]
    ps += [ring(ROPE, (0, .98 + .05 * k, -.07), .078, .024, seg=9, tube=4) for k in range(3)]
    ps += [stone_((.13 * CO(a), .05, -.07 + .13 * SI(a)), (.11, .10, .10), a * 2, seg=8, rows=3) for a in (.2, 1.5, 2.8, 4.1, 5.3)]
    # Halatla sarkan küçük düğüm ve yaprak
    ps += [stem(ROPE, [(-.60, 1.05, .01), (-.62, .90, .02), (-.60, .80, .02)], .016, 4)] + ivy([(0, .05, .02), (.05, .35, .03), (-.04, .65, .02)], 6, .12, 3)
    ps.append(gleaf(2.2, .20, .16, .04, .05)); ps.append(gleaf(.4, .18, .13, .04, .045))
    o = join(ps, 'closed_sign'); o['aci'] = 55; ao([o], .4, .45, rays=18); return o


def lamp():
    ps = [stem(OAK, [(0, -.05, 0), (.02, .55, .01), (-.03, 1.15, 0), (.04, 1.62, 0), (.22, 1.86, 0), (.40, 1.86, 0), (.44, 1.78, 0)], [.085, .070, .064, .058, .050, .040, .028], 8, True)]
    ps.append(shade(ps.pop(), lambda g: 1 + .07 * np.sin(g[:, 1] * 9 + g[:, 0] * 20))); ps += at(lantern(), (.42, 1.84, 0), scale=1.0)
    ps += [stone_((.15 * CO(a), .05, .15 * SI(a)), (.12, .10, .11), a * 2 + 1, seg=8, rows=3) for a in (.4, 1.7, 2.9, 4.3, 5.4)] + ivy([(.05, .05, .06), (.03, .5, .07), (-.02, 1.0, .06), (.03, 1.5, .06)], 10, .12, 5)
    ps += posy((-.14, 0, .20), (0xc9a7ff, 0xffffff), 3, .10, .055, 2)
    o = join(ps, 'valley_lamp'); o['aci'] = 60; ao([o], .4, .45, rays=18); glow_up(o, [(.42, 1.84, 0)]); return o


def bench():
    """Yarım kütük oturak; iki kütük ayak, yanında mantarlar."""
    b = lathe(OAK, [(0, -.72), (.20, -.72), (.235, -.68), (.24, 0), (.235, .68), (.20, .72), (0, .72)], rot=(0, 0, math.pi / 2), seg=14); deform(b, lambda g: np.stack([g[:, 0], np.minimum(g[:, 1], .03) * .9, g[:, 2]], 1)); shade(b, lambda g: 1 + .05 * np.sin(g[:, 2] * 40 + g[:, 0] * 3)); blend(b, 0xf0cd98, lambda g: (g[:, 1] > .015) * .75)
    ps = [place(b, (0, .42, 0))]
    for s in (-1, 1): ps += [cyl(OAK_D, (s * .46, .12, 0), .16, .34, bevel=.03, seg=10), disc_((s * .722, .36, 0), (s, 0, 0), .13, 0xf6d6a2, 0xe0b47c, 10, .9)]
    ps += _shroom(.62, .28, .50, 0xf0625a, (.1, 0, .1), 10, 4, 3, 6) + _shroom(.80, .20, .36, 0xf0625a, (-.15, 0, .05), 9, 3, 5, 6) + _shroom(-.68, .26, .42, 0xffb35c, (-.1, 0, .1), 9, 3, 4, 6)
    for x, z, a in ((-.45, .0, .4), (.30, -.10, 1.5)): ps.append(place(lathe(0x8fcf5a, [(.13, 0), (.10, .02), (0, .028)], seg=9, scale=(1.3, 1, .7)), (x, .446, z), (0, a, 0)))
    ps += [gleaf(1.2, .20, .16, .04, .05), gleaf(4.4, .22, .15, .04, .05)]; ps += posy((-.40, 0, .30), (0xffffff, 0xffd45c), 3, .10, .055, 7)
    o = join(ps, 'valley_bench'); o['aci'] = 50; ao([o], .5, .5, rays=18); return o


HEART = [(0, -.30), (-.14, -.16), (-.26, .0), (-.29, .13), (-.22, .23), (-.12, .24), (-.03, .18), (0, .12), (.03, .18), (.12, .24), (.22, .23), (.29, .13), (.26, .0), (.14, -.16)]


def heart_stone():
    """Yosunlu eski taş; ortasında kalp oyuğu, içi sıcak ışıldar."""
    b = fuse([ball(0xd8cbb8, (0, .62, 0), (.46, .74, .27)), ball(0xd8cbb8, (.06, .24, .02), (.56, .34, .34)), ball(0xcbbda8, (-.10, 1.05, -.02), (.32, .34, .22))], .05, 4, 420); wobble(b, .03, 3.4, 2); shade(b, lambda g: .86 + .20 * np.clip(g[:, 1] / 1.2, 0, 1))
    blend(b, 0x8fbf5a, lambda g: np.clip((g[:, 1] - 1.02 - .10 * np.sin(g[:, 0] * 9)) * 6, 0, .9)); blend(b, 0x7cae4c, lambda g: np.clip((.16 + .06 * np.sin(g[:, 0] * 8 + g[:, 2] * 5) - g[:, 1]) * 9, 0, .8)); ps = [b]
    z = .285; k = lambda s, d, zz: [(x * s, .74 + y * s, zz) for x, y in d]
    ps.append(fan((0, .75, z + .02), k(1.18, HEART, z - .03), 0xa2937e, 0xb7a896, (0, 0, 1))); ps.append(fan((0, .75, z + .075), k(.86, HEART, z + .025), 0xffc0b8, 0xff6f84, (0, 0, 1)))
    ps += ivy([(-.52, .02, .18), (-.44, .45, .24), (-.36, .85, .20), (-.20, 1.2, .16)], 12, .14, 4); ps += [stone_((.50, .10, .22), (.22, .17, .18), 2.0, seg=9, moss=True), stone_((-.52, .07, .28), (.16, .12, .14), 4.4, seg=8, rows=3)]
    ps += posy((.20, 0, .46), (0xff9ec7, 0xffffff, 0xffd45c), 5, .17, .065, 3); ps.append(gleaf(5.6, .24, .20, .04, .055)); ps.append(gleaf(3.6, .22, .16, .04, .05))
    o = join(ps, 'heart_stone'); o['aci'] = 60; ao([o], .5, .5, rays=18)
    g = coords(o); m = (np.abs(g[:, 0]) < .27) & (np.abs(g[:, 1] - .73) < .28) & (g[:, 2] > z + .015) & (g[:, 2] < z + .09); c = colors(o); c[m, :3] = np.clip(c[m, :3] * 1.15 + .04, 0, 1); set_colors(o, c); return o


def reeds():
    r = random.Random(5); ps = []
    for i in range(9):
        a = i * 2.4; q = .30 * math.sqrt((i + .4) / 9); x, z = q * CO(a), q * SI(a); h = r.uniform(.75, 1.25); l = .16 * CO(a), .16 * SI(a)
        if i % 3 != 2:
            ps.append(stem(0x7fae52, [(x, 0, z), (x + l[0] * .4, h * .6, z + l[1] * .4), (x + l[0], h, z + l[1])], [.018, .014, .010], 4)); t = Vector((x + l[0], h, z + l[1])); d = Vector((l[0] * .6, 1, l[1] * .6)).normalized()
            ps.append(stem(0x9a6440, [t - d * .02, t + d * .02, t + d * .18, t + d * .21], [.018, .048, .046, .014], 6)); ps.append(spindle(0xd9c07a, t + d * .20, t + d * .31, .012, 3))
        w = r.uniform(.035, .05); b = a + .9; ps.append(pad(0x5c9a48, 0xa9d66b, [(x, 0, z), (x + .10 * CO(b), h * .5, z + .10 * SI(b)), (x + .24 * CO(b), h * .82, z + .24 * SI(b)), (x + .42 * CO(b), h * .86, z + .42 * SI(b))], [w * .7, w, w * .8, 0], .25))
    ps += [stone_((.30, .04, .18), (.17, .11, .14), 1.2, seg=8, rows=3), stone_((-.28, .03, .24), (.12, .09, .11), 3.1, seg=8, rows=3)]
    o = join(ps, 'reeds'); o['aci'] = 60; ao([o], .3, .4, rays=16); return o


def build():
    out = [bridge(), broken(), closed_sign(), lamp(), bench(), heart_stone(), reeds()]
    for o in out:
        if tris(o) > (5600 if 'bridge' in o.name else 1200): print('SINIR', o.name, tris(o))
    return out


def pose(objs):
    for i, o in enumerate(objs[2:]): set_coords(o, coords(o) + np.array([-3 + i * 1.6, 0, -16.5]))
    return objs
