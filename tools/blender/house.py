"""Nane Nine'nin mantar evi. Ölçüler src/world/mushroomHouse.ts ile uyumlu: gövde 3.3 yüksek, kapı +z yönünde, dz=1.92."""
from lib import *

H = 3.3
RED, SPOT, STEM, WOOD, WOODD, STONE = 0xf4574f, 0xfff6e6, 0xfff0d8, 0xb97c4b, 0x8a5636, 0xd8cbb8
stem_r = lambda y: 1.72 + 0.22 * math.cos((y / H) * math.pi * 0.9)
rnd = random.Random(7)

CAPY = 3.02
# Şapka yan kesiti: sivri-tombul kubbe, aşağı kıvrılan dolgun kenar, içe dönen alt yüz
CAP = [(0, 2.62), (.35, 2.56), (.8, 2.36), (1.3, 1.98), (1.8, 1.47), (2.25, .92), (2.6, .42), (2.8, .02), (2.84, -.18), (2.76, -.33), (2.58, -.38), (2.3, -.30), (1.6, -.1)]


def warp(g):
    """Şapkanın el yapımı eğriliği: dalgalı kenar ve yana yatık tepe."""
    a = np.arctan2(g[:, 2], g[:, 0]); r = np.hypot(g[:, 0], g[:, 2])
    y = g[:, 1] - CAPY
    k = np.clip(r / 2.8, 0, 1) ** 3
    y2 = y + k * (.09 * np.sin(a * 3 + .5) + .05 * np.sin(a * 5 + 2))
    t = np.clip(y / 2.6, 0, 1.2) ** 2
    s = 1 + .025 * np.sin(a * 4 + 1) * k
    return np.stack([g[:, 0] * s + t * .28, y2 + CAPY, g[:, 2] * s - t * .1], 1)


def _smooth(prof, n=5):
    pts = [Vector((r, y, 0)) for r, y in prof]; out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n
            q = 0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
            out.append((max(q.x, 0), q.y))
    return out + [prof[-1]]


CAPS = _smooth(CAP, 4)


def cap_at(a, u):
    """u: kesit üzerinde 0 (tepe) .. 1 (kenar) -> nokta, dış normal (warp öncesi)."""
    top = CAPS[:29]
    f = u * (len(top) - 1); i = min(int(f), len(top) - 2); t = f - i
    r = top[i][0] * (1 - t) + top[i + 1][0] * t; y = top[i][1] * (1 - t) + top[i + 1][1] * t
    dr, dy = top[i + 1][0] - top[i][0], top[i + 1][1] - top[i][1]
    n = Vector((-dy, dr)).normalized()
    if n.y < 0 and i < 20: n = -n
    return Vector((r * math.cos(a), y + CAPY, r * math.sin(a))), Vector((n.x * math.cos(a), n.y, n.x * math.sin(a)))


def spot(a, u, size):
    """Yüzeye oturan kabarık benek: her noktası şapkanın kesitine izdüşürülür."""
    bm = bmesh.new(); rings = 5; seg = 18
    p0, n0 = cap_at(a, u); r0 = max(math.hypot(p0.x, p0.z), .3)
    ph = rnd.random() * 6
    vs = []
    for k in range(rings + 1):
        q = k / rings
        row = []
        for j in range(1 if k == 0 else seg):
            b = 2 * math.pi * j / seg
            s = size * q * (1 + .07 * math.sin(b * 2 + ph) + .05 * math.sin(b * 3 + ph * 2))
            p, n = cap_at(a + s * math.cos(b) / r0, min(max(u + s * math.sin(b) / 3.95, .002), .99))
            h = .085 * (1 - q ** 3.5) - (.03 if k == rings else 0)
            row.append(bm.verts.new(P(p + n * h)))
        vs.append(row)
    for k in range(rings):
        A, Bb = vs[k], vs[k + 1]
        for j in range(seg):
            j2 = (j + 1) % seg
            if len(A) == 1: bm.faces.new((A[0], Bb[j], Bb[j2]))
            else: bm.faces.new((A[j], Bb[j], Bb[j2], A[j2]))
    o = _mk(bm, SPOT, p0, n0)
    return deform(o, warp)


def _mk(bm, color, p, n):
    from lib import _obj
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    if sum((f.normal.dot(P(n)) for f in bm.faces)) < 0:
        for f in bm.faces: f.normal_flip()
    return _obj(bm, color)


def cap():
    c = lathe(RED, CAPS, (0, CAPY, 0), seg=52)
    shade(c, lambda g: np.clip(.70 + .36 * (g[:, 1] - CAPY + .3) / 2.4, .6, 1.08))
    blend(c, 0xff8a5e, lambda g: .45 * np.clip((g[:, 1] - CAPY - 1.2) / 1.4, 0, 1))
    under = lambda g: ((g[:, 1] < CAPY - .06) & (np.hypot(g[:, 0], g[:, 2]) < 2.66)) * 1.0
    blend(c, 0xffe3c2, under)
    deform(c, warp)
    parts = [c]
    for i in range(44):  # lameller
        a = 2 * math.pi * i / 44
        g = box(0xf6cfa4, (2.08, CAPY - .27, 0), (1.05, .16, .045), (0, 0, .13), .02, 1)
        parts.append(deform(place(g, rot=(0, a, 0)), warp))
    for a, u, s in [(1.95, .34, .36), (.75, .42, .47), (2.75, .55, .42), (1.55, .68, .40), (.35, .75, .33), (2.3, .82, .27), (1.05, .86, .25), (3.35, .35, .40), (3.8, .68, .43), (3.15, .84, .27),
                    (4.5, .45, .45), (5.2, .7, .42), (5.7, .42, .40), (6.1, .80, .27), (4.55, .82, .30), (0.6, .10, .36), (2.05, .6, .15), (.75, .66, .14), (5.4, .5, .13), (2.6, .30, .16)]:
        parts.append(spot(a, u, s))
    return parts


def frame_pt(th, y, out=0.0):
    r = stem_r(y) + out
    return (math.sin(th) * r, y, math.cos(th) * r)


def window(th, y, s, box_on=True):
    """Yuvarlak pencere: kalın çerçeve, sıcak cam, haç kayıt, iki kepenk, dolu çiçeklik."""
    ps = []
    c = frame_pt(th, y, .0)
    loc = lambda o: place(place(o, rot=(0, th, 0)), c)
    ps.append(loc(ring(WOOD, (0, 0, .05), s, .085, (math.pi / 2, 0, 0), seg=26)))
    gl = loc(cyl(0xffd97a, (0, 0, .02), s, .08, (math.pi / 2, 0, 0), seg=26))
    blend(gl, 0xfff3c4, lambda g: np.clip((g[:, 1] - y) / s, 0, 1) * .8)
    ps.append(gl)
    ps += [loc(box(WOOD, (0, 0, .085), (s * 1.95, .065, .05), bevel=.018)), loc(box(WOOD, (0, 0, .085), (.065, s * 1.95, .05), bevel=.018))]
    for sx in (-1, 1):
        for k in range(3):
            h = s * (1.75, 1.6, 1.25)[k]
            pl = box((0x6fb7a5, 0x64ab99, 0x6fb7a5)[k], (sx * (s + .17 + k * .125), 0, .06 - k * .035), (.118, h, .055), (0, sx * .3, 0), .02)
            ps.append(loc(pl))
        ps.append(loc(box(0x4f9182, (sx * (s + .295), .22 * s, .075), (.33, .06, .05), (0, sx * .3, 0), .015)))
        ps.append(loc(box(0x4f9182, (sx * (s + .295), -.3 * s, .075), (.33, .06, .05), (0, sx * .3, 0), .015)))
    if box_on:
        by = -s - .2
        ps.append(loc(box(0xc9854f, (0, by, .24), (s * 2.35, .25, .34), bevel=.045)))
        ps.append(loc(box(0xe0a068, (0, by + .11, .24), (s * 2.5, .07, .4), bevel=.03)))
        for sx in (-1, 1): ps.append(loc(tube(WOODD, [(sx * s * .8, by - .3, .02), (sx * s * .8, by - .16, .13), (sx * s * .8, by - .12, .3)], .035, 6)))
        fl = [0xff8fb8, 0xffd45c, 0xffffff, 0xc9a7ff, 0xff7d6e]
        for i in range(9):
            x = (i / 8 - .5) * s * 2.1
            ps.append(loc(ball(0x5cb452 if i % 2 else 0x7acb62, (x, by + .18 + rnd.random() * .05, .24 + rnd.uniform(-.09, .11)), (.13, .1, .12), detail=2)))
        for i in range(8):
            ps += [loc(o) for o in flower(fl[i % 5], ((i / 7 - .5) * s * 2.0, by + .30 + rnd.random() * .07, .27 + rnd.uniform(-.1, .13)), .082)]
    return ps


def flower(color, p, r, tilt=.5):
    out = []
    for k in range(5):
        a = k * 2 * math.pi / 5
        out.append(ball(color, (r * .62 * math.cos(a), r * .62 * math.sin(a), 0), (r * .52, r * .52, r * .25), detail=1))
    out.append(ball(0xffc93c, (0, 0, r * .16), (r * .38, r * .38, r * .28), detail=1))
    return [place(o, p, (-tilt, 0, 0)) for o in out]


def stone(p, s, rot=(0, 0, 0), c=STONE):
    o = ball(c, detail=2)
    deform(o, lambda g: np.sign(g) * np.abs(g) ** .72)
    place(o, p, rot, s)
    from lib import _apply
    _apply(o, 'DECIMATE', ratio=.5)
    k = rnd.uniform(.86, 1.08)
    return shade(o, lambda g: np.full(len(g), k))


def mini(x, z, s, c, lean=0.0):
    st = lathe(STEM, _smooth([(0, 0), (.12, 0), (.1, .1), (.075, .22), (.085, .34), (0, .36)], 2), seg=8)
    cp = lathe(c, _smooth([(0, .56), (.1, .55), (.2, .47), (.27, .35), (.275, .3), (.24, .28), (.08, .32)], 2), seg=14)
    sp = [ball(SPOT, (.13 * math.cos(a), .52, .13 * math.sin(a)), (.045, .02, .045), (.5 * math.sin(a), 0, -.5 * math.cos(a)), 1) for a in (1.3, 3.2, 5.2)]
    sp.append(ball(SPOT, (.02, .56, 0), (.05, .02, .05), detail=1))
    return [place(o, (x, 0, z), (0, rnd.random() * 6, lean), s) for o in (st, cp, *sp)]


def door():
    """Kapı kanadı: menteşe x=0, genişlik 1.25; kemerli tahtalar."""
    w, h = 1.25, 1.35
    ps = []
    n = 5
    for i in range(n):
        x0, x1 = w * i / n, w * (i + 1) / n
        xm = (x0 + x1) / 2
        top = h + math.sqrt(max((w / 2) ** 2 - (xm - w / 2) ** 2, 0)) * .98
        b = box((0xbf7f4d, 0xb3744a, 0xc98955, 0xb3744a, 0xbf7f4d)[i], (xm, top / 2, 0), (w / n - .012, top, .13), bevel=.028)
        # tahtaların üstünü kemer eğimine kes
        deform(b, lambda g, x0=x0, x1=x1, top=top: np.stack([g[:, 0], np.where(g[:, 1] > top * .8, np.minimum(g[:, 1], h + np.sqrt(np.clip((w / 2) ** 2 - (g[:, 0] - w / 2) ** 2, 0, None)) * .99), g[:, 1]), g[:, 2]], 1))
        ps.append(b)
    for y in (.38, 1.28):
        ps.append(box(0x6b4a3a, (w * .42, y, .08), (w * .8, .09, .04), bevel=.015))
        ps += [ball(0x54382c, (x, y, .105), .03, detail=1) for x in (.12, .45, .8)]
    ps.append(ring(0x7a4b30, (w / 2, h + .12, .075), .21, .05, (math.pi / 2, 0, 0), seg=22))
    ps.append(cyl(0xffe08a, (w / 2, h + .12, .06), .2, .05, (math.pi / 2, 0, 0), seg=22))
    ps += [box(0x7a4b30, (w / 2, h + .12, .09), (.4, .04, .03), bevel=.01), box(0x7a4b30, (w / 2, h + .12, .09), (.04, .4, .03), bevel=.01)]
    ps += [ball(0xffcf4d, (w - .17, .78, .13), .075, detail=2), cyl(0xe0a52e, (w - .17, .78, .08), .06, .04, (math.pi / 2, 0, 0), seg=12)]
    return join(ps, 'h_door')


def build():
    parts = []
    # Gövde: şişkin, sıvalı mantar sapı
    prof = _smooth([(2.12, 0), (2.02, .22), (1.93, .6), (1.86, 1.3), (1.75, 2.1), (1.62, 2.7), (1.6, 3.2)], 4)
    prof = [(max(r, stem_r(min(y, H)) - .02), y) if y > .5 else (r, y) for r, y in prof]
    s = lathe(STEM, prof, seg=56)
    shade(s, lambda g: .93 + .05 * np.sin(np.arctan2(g[:, 0], g[:, 2]) * 14) * np.clip((g[:, 1] - 1.8) / 1.2, 0, 1) + .05 * np.clip(g[:, 1] / 2, 0, 1))
    blend(s, 0xe2c79a, lambda g: .55 * np.clip(1 - g[:, 1] / .9, 0, 1))
    parts.append(s)
    # Yer yer dökülmüş sıvanın altından görünen tuğlalar
    for th, y in [(-.36, 2.35), (-.27, 2.2), (-.42, 2.18), (1.75, .95), (1.85, 1.1), (1.67, 1.12), (.52, 2.62), (.43, 2.48)]:
        parts.append(place(box(0xdba67c, (0, 0, 0), (.21, .11, .07), bevel=.03), frame_pt(th, y, .0), (0, th, 0)))
    # Taş temel: tek tek taşlar
    n = 25
    for i in range(n):
        th = 2 * math.pi * i / n + rnd.uniform(-.04, .04)
        if abs(math.sin(th)) < .4 and math.cos(th) > 0: continue
        h = rnd.uniform(.17, .27)
        parts.append(stone((math.sin(th) * 2.1, h * .6, math.cos(th) * 2.1), (.29, h, .2), (0, th, rnd.uniform(-.1, .1))))
    for i in range(18):
        th = 2 * math.pi * (i + .5) / 18
        if abs(math.sin(th)) < .45 and math.cos(th) > 0: continue
        parts.append(stone((math.sin(th) * 1.97, .46, math.cos(th) * 1.97), (.24, .14, .15), (0, th, 0)))
    dz = 1.92
    # Kapı kemeri: kama taşlar
    parts.append(box(0x5e3a26, (0, .72, dz - .05), (1.4, 1.44, .12), bevel=.02))
    parts.append(cyl(0x5e3a26, (0, 1.4, dz - .05), .7, .12, (math.pi / 2, 0, 0), seg=26))
    for k in range(9):
        a = math.pi * (k + .5) / 9
        parts.append(stone((.83 * math.cos(a), 1.36 + .83 * math.sin(a), dz + .05), (.155, .17, .19), (0, 0, a - math.pi / 2), 0xe3d6c2 if k == 4 else STONE))
    for sx in (-1, 1):
        for k in range(4): parts.append(stone((sx * .84, .17 + k * .33, dz + .05), (.17 + .03 * (k % 2), .175, .19)))
    # Eşik ve paspas
    parts += [stone((0, .05, dz + .45), (1.0, .11, .42)), stone((0, .0, dz + .95), (.8, .1, .36))]
    parts += [box(0xff9e7a, (0, .165, dz + .47), (1.05, .035, .5), bevel=.015), box(0xffe0bd, (0, .18, dz + .47), (.8, .025, .3), bevel=.01)]
    # Tabela: yaprak oymalı tahta, iki zincir
    parts.append(box(0xc98955, (0, 2.52, stem_r(2.5) + .33), (1.25, .36, .1), (-.06, 0, .03), .05, 3))
    for sx in (-1, 0, 1):
        parts.append(leaf(0x8ed977, (sx * .32, 2.52, stem_r(2.5) + .40), (0, 0, 1), .27, .6, .15, .6 * sx + 1.57))
    # Pencereler
    for th, y, z in ((-.98, 1.62, .40), (.98, 1.62, .40), (2.2, 1.7, .36), (-2.2, 1.7, .36)): parts += window(th, y, z)
    # Şapka, çatı penceresi, baca
    parts += cap()
    dcx, dcy, dcz = -1.12, CAPY + 1.3, 1.52
    dr = lambda o: place(o, (dcx, dcy, dcz), (0, -.55, 0))
    parts += [dr(cyl(STEM, (0, .0, -.12), .40, .95, (math.pi / 2, 0, 0), seg=24)), dr(ring(WOOD, (0, 0, .36), .34, .075, (math.pi / 2, 0, 0), seg=24)), dr(cyl(0xffdf8a, (0, 0, .34), .33, .06, (math.pi / 2, 0, 0), seg=24)),
              dr(box(WOOD, (0, 0, .39), (.62, .05, .04), bevel=.015)), dr(box(WOOD, (0, 0, .39), (.05, .62, .04), bevel=.015))]
    hood = lathe(RED, _smooth([(0, .5), (.25, .47), (.48, .33), (.62, .1), (.64, -.02), (.56, -.07), (.3, .02)], 4), seg=28)
    shade(hood, lambda g: .82 + .5 * np.clip(g[:, 1], 0, .5))
    parts.append(dr(place(hood, (0, .26, -.02), (.08, 0, 0), (1, .95, 1.1))))
    for a, r in ((1.2, .3), (2.4, .38), (.2, .4), (4.0, .3)): parts.append(dr(ball(SPOT, (r * math.cos(a), .26 + .46 - r * r * .95, r * math.sin(a)), (.095, .04, .095), (.9 * r * math.sin(a) * 2, 0, -.9 * r * math.cos(a) * 2), 2)))
    for k in range(5):
        y = CAPY + 1.35 + k * .27
        for j in range(6):
            a = 2 * math.pi * (j + .5 * (k % 2)) / 6
            parts.append(stone((1.3 + .03 * k + .21 * math.cos(a), y, -.62 + .21 * math.sin(a)), (.155, .15, .155), (0, -a, 0), 0xcdbfae))
    parts += [cyl(0x4a3a36, (1.44, CAPY + 2.63, -.62), .2, .1), ring(0xb7a896, (1.44, CAPY + 2.62, -.62), .3, .09, seg=20)]
    # Fener direkleri (kıvrık)
    for sx in (-1, 1):
        x, z = sx * 1.45, dz + 1.0
        parts.append(tube(WOODD, [(x, 0, z), (x + sx * .03, .8, z), (x + sx * .02, 1.75, z), (x - sx * .12, 2.02, z), (x - sx * .3, 1.95, z)], [.085, .065, .055, .05, .04]))
        parts.append(ring(0x6f4530, (x - sx * .3, 1.86, z), .035, .014, (math.pi / 2, 0, 0), seg=10, tube=5))
        parts.append(lathe(0x5a3b2c, [(0, .22), (.05, .2), (.17, .1), (.2, .06), (.16, .05), (0, .05)], (x - sx * .3, 1.62, z), seg=14))
        parts.append(cyl(0x5a3b2c, (x - sx * .3, 1.35, z), .13, .06, seg=14))
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            parts.append(tube(0x5a3b2c, [(x - sx * .3 + .12 * math.cos(a), 1.37, z + .12 * math.sin(a)), (x - sx * .3 + .13 * math.cos(a), 1.68, z + .13 * math.sin(a))], .014, 5))
        parts += [stone((x + .1, .06, z + .05), (.17, .12, .15)), stone((x - .12, .05, z + .08), (.13, .1, .12))]
    # Posta kutusu
    parts.append(tube(WOODD, [(2.4, 0, 2.6), (2.43, .5, 2.6), (2.4, .95, 2.6)], .065))
    mb = box(0x5aa8ff, (2.4, 1.1, 2.6), (.36, .32, .56), bevel=.13, seg=4)
    parts += [mb, box(0x3f86d9, (2.4, 1.1, 2.88), (.28, .24, .03), bevel=.012), ball(0xffd45c, (2.4, 1.13, 2.9), .03, detail=1), box(0xff6b6b, (2.61, 1.22, 2.5), (.035, .28, .05), bevel=.012), box(0xff6b6b, (2.61, 1.33, 2.56), (.035, .1, .16), bevel=.012)]
    # Sarmaşık: kapının solundan şapkaya
    for th0, sgn in ((-.55, -1), (1.55, 1)):
        pts = [frame_pt(th0 + sgn * .1 * math.sin(k * 1.3), .15 + k * .5, .03) for k in range(6)]
        parts.append(tube(0x5b7a3c, pts, [.035, .03, .028, .024, .02, .012], 6))
        for k in range(46):
            f = rnd.random(); y = .15 + f * 2.45
            th = th0 + sgn * .1 * math.sin(f * 5 * 1.3) + rnd.uniform(-.15, .15) * (1.1 - f * .5)
            p = frame_pt(th, y, .06 + rnd.random() * .06)
            parts.append(leaf((0x5cb452, 0x79c95e, 0x4a9e4c)[k % 3], p, (math.sin(th), .45, math.cos(th)), rnd.uniform(.17, .26), .75, .3, rnd.random() * 6))
    # Çevre: minik mantarlar, çiçekli çalılar, fıçı
    caps = [0xff9a5c, 0xc9a7ff, 0xf4574f, 0xffb347]
    for i, (a, d, s) in enumerate([(1.35, 2.6, 1.3), (1.5, 2.95, .9), (-1.4, 2.7, 1.5), (-1.25, 3.1, 1.0), (-1.55, 3.15, .8), (2.7, 2.8, 1.2), (-2.7, 2.9, 1.3), (3.1, 2.7, .9), (.72, 2.75, .8)]):
        parts += mini(math.sin(a) * d, math.cos(a) * d, s, caps[i % 4], rnd.uniform(-.12, .12))
    fl = [0xff8fb8, 0xffffff, 0xffd45c, 0xc9a7ff]
    for a, d in [(.62, 2.45), (1.05, 2.5), (-.66, 2.42), (-1.05, 2.5), (1.95, 2.5), (-1.95, 2.55), (2.4, 2.5), (-2.35, 2.55)]:
        x, z = math.sin(a) * d, math.cos(a) * d
        for k in range(11):
            n = Vector((rnd.uniform(-1, 1), rnd.uniform(.3, 1.1), rnd.uniform(-1, 1))).normalized()
            parts.append(leaf((0x5cb452, 0x7acb62, 0x68bf58)[k % 3], (x + n.x * .24, .06 + n.y * .22, z + n.z * .24), n, .26, .5, .3, rnd.random() * 6))
        parts.append(ball(0x4f9e49, (x, .1, z), (.24, .18, .24), detail=2))
        for k in range(4): parts += flower(fl[(k + int(d * 100)) % 4], (x + rnd.uniform(-.2, .2), .33 + rnd.random() * .08, z + rnd.uniform(-.12, .2)), .085, .9)
    house = join(parts, 'house')
    d = door()
    ao([house], 1.3, .72, rays=22)
    ao([d], .3, .45, ground=False)
    return [house, d]


def pose(objs):
    place(objs[1], (-.625, .06, 1.96))
    return objs
