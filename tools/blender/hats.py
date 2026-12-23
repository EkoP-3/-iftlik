"""Bütün şapkalar. Kafa ölçüsü: saç y=1.5'te yarıçap .43/.40, tepe 1.80 (player.py). Adlar: p_hat_<kimlik>."""
from lib import *
from house import _smooth

TILT = (-.2, 0, 0)
at = lambda o, p=(0, 1.62, -.06), t=TILT, s=1: place(o, p, t, s)


def petals(color, p, r, tilt, yaw=0, n=5, core=0xffc93c):
    ps = [ball(color, (r * .6 * math.cos(a), r * .6 * math.sin(a), 0), (r * .5, r * .5, r * .22), detail=2) for a in [k * 2 * math.pi / n for k in range(n)]]
    ps.append(ball(core, (0, 0, r * .16), (r * .36, r * .36, r * .26)))
    return [place(place(o, rot=(tilt, 0, 0)), p, (0, yaw, 0)) for o in ps]


def wreath(kind):
    r = random.Random(4); ps = []
    ps.append(ring(0x6d8f45 if kind == 'flower' else 0x8a5a36, (0, 0, 0), .425, .038, seg=30, tube=6))
    n = 40
    for i in range(n):
        a = 2 * math.pi * i / n + r.uniform(-.05, .05)
        c = (0x5cb452, 0x7acb62, 0x4a9e4c)[i % 3] if kind == 'flower' else (0xff9a3c, 0xe8693a, 0xffc34d, 0x9cbf4f)[i % 4]
        n_ = (math.cos(a) * .8, r.uniform(.2, 1), math.sin(a) * .8)
        ps.append(leaf(c, (.45 * math.cos(a), r.uniform(-.01, .06), .45 * math.sin(a)), n_, r.uniform(.17, .24), .55, .35, r.uniform(-.8, .8)))
    if kind == 'flower':
        for i, c in enumerate([0xff8fb8, 0xffffff, 0xffd45c, 0xc9a7ff, 0xff7d6e, 0xffffff, 0xff8fb8, 0xffd45c, 0xc9a7ff]):
            a = 2 * math.pi * i / 9 + .17
            ps += petals(c, (.465 * math.cos(a), .06, .465 * math.sin(a)), .115 if i % 2 else .135, -.55, math.pi / 2 - a, core=0xffc93c if c != 0xffd45c else 0xff9a3c)
    else:
        for a in (1.2, 1.95, 3.6, 5.6):  # palamut ve kızılcık
            p = (.47 * math.cos(a), .05, .47 * math.sin(a))
            ps += [ball(0xc98955, p, (.05, .065, .05)), ball(0x7a4b2e, (p[0], .095, p[2]), (.058, .035, .058))]
        for a in (1.57, 2.6, .5, 4.6): ps += [ball(0xe2463f, (.47 * math.cos(a) + d, .055, .47 * math.sin(a)), .036) for d in (-.03, .035)]
    return join([at(o, (0, 1.635, -.055)) for o in ps], f"p_hat_{'flower' if kind == 'flower' else 'leafcrown'}")


def knit(name, body, cuff, bobble=None, stripe=None):
    """Örgü bere: dikey fitiller, katlı kenar."""
    prof = _smooth([(0, .40), (.16, .385), (.31, .31), (.41, .17), (.45, .02), (.45, -.06)], 4)
    b = lathe(body, prof, seg=60)
    if stripe: blend(b, stripe, lambda g: ((g[:, 1] > .1) & (g[:, 1] < .19)) * 1.0)
    rib = lambda g, k, d: np.stack([g[:, 0] * (1 + d * np.cos(np.arctan2(g[:, 2], g[:, 0]) * k)), g[:, 1], g[:, 2] * (1 + d * np.cos(np.arctan2(g[:, 2], g[:, 0]) * k))], 1)
    deform(b, lambda g: rib(g, 20, .018)); shade(b, lambda g: .93 + .09 * np.cos(np.arctan2(g[:, 2], g[:, 0]) * 20))
    c = lathe(cuff, _smooth([(.44, .06), (.485, .04), (.495, -.03), (.48, -.1), (.44, -.11)], 3), seg=60)
    deform(c, lambda g: rib(g, 20, .02)); shade(c, lambda g: .92 + .1 * np.cos(np.arctan2(g[:, 2], g[:, 0]) * 20))
    ps = [b, c]
    if bobble:
        r = random.Random(1)
        ps += [ball(bobble, (r.uniform(-.055, .055), .46 + r.uniform(-.05, .06), r.uniform(-.055, .055)), .085) for _ in range(12)]
    return join([at(o, (0, 1.60, -.055), s=(1, 1, .96)) for o in ps], name)


def brimmed(c, brim, crown_r, h, seg=40, wave=.03):
    prof = _smooth([(0, h), (crown_r * .6, h * .97), (crown_r * .92, h * .72), (crown_r, h * .3), (crown_r + .02, .02), (crown_r + .1, -.005), (brim, -.05), (brim + .012, -.066), (brim - .03, -.07), (crown_r, -.03)], 3)
    o = lathe(c, prof, seg=seg)
    return deform(o, lambda g: g + np.stack([0 * g[:, 0], wave * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 3 + .6) * np.clip((np.hypot(g[:, 0], g[:, 2]) - crown_r) / (brim - crown_r), 0, 1), 0 * g[:, 0]], 1))


def build():
    H = [wreath('flower'), wreath('leaf'), knit('p_hat_beanie', 0xff9a3c, 0xffd45c, stripe=0xfff0cf), knit('p_hat_bobble', 0xf25c54, 0xfff6ea, 0xfff6ea, 0xfff6ea)]
    # Plaj şapkası
    s = brimmed(0xfff0c8, .66, .4, .29); blend(s, 0xf3d794, lambda g: .5 * (np.sin(np.hypot(g[:, 0], g[:, 2]) * 80) > .2))
    ps = [s, lathe(0x5aa8ff, _smooth([(.415, .02), (.43, .05), (.42, .1), (.4, .11)], 2), seg=36), ball(0x5aa8ff, (.36, .06, .24), (.05, .08, .07)), ball(0x5aa8ff, (.42, .05, .1), (.05, .08, .07)), ball(0x3f86d9, (.41, .06, .17), .04)]
    ps += petals(0xffffff, (-.2, .1, .4), .1, -.3, -.4)
    H.append(join([at(o, (0, 1.665, -.075), (-.24, 0, .02)) for o in ps], 'p_hat_sunhat'))
    # Postacı kasketi
    top = lathe(0x5aa0f0, _smooth([(0, .27), (.25, .25), (.45, .16), (.475, .1), (.43, .05), (.42, -.04)], 4), seg=36)
    vis = lathe(0x34537f, _smooth([(.40, 0), (.52, -.015), (.60, -.05), (.605, -.07), (.5, -.045), (.4, -.03)], 3), seg=48)
    deform(vis, lambda g: np.stack([g[:, 0] * .8, g[:, 1] + .01, np.where(g[:, 2] > 0, g[:, 2] * 1.05, g[:, 2] * .6)], 1))
    ps = [top, vis, lathe(0x3a6fb8, _smooth([(.425, .055), (.44, .03), (.44, -.03), (.42, -.05)], 2), seg=36), tube(0xffd45c, [(.36, .0, .25), (.2, -.005, .4), (0, -.01, .455), (-.2, -.005, .4), (-.36, 0, .25)], .014, 6),
          box(0xffd45c, (0, .105, .455), (.15, .105, .03), (-.25, 0, 0), .014), tube(0xc98a1f, [(-.055, .135, .468), (0, .1, .48), (.055, .135, .468)], .008, 5)]
    H.append(join([at(o, (0, 1.64, -.05), (-.12, 0, 0)) for o in ps], 'p_hat_postcap'))
    # Örgü fiyonk
    ps = []
    for sx in (-1, 1):
        l = ball(0xff8fbd, (sx * .15, .02, 0), (.15, .115, .07), (0, 0, sx * .25), 3); deform(l, lambda g, sx=sx: np.stack([g[:, 0], .02 + (g[:, 1] - .02) * (.45 + 3.2 * np.abs(g[:, 0])), g[:, 2]], 1))
        shade(l, lambda g: .92 + .1 * np.cos(g[:, 1] * 90)); ps += [l, ball(0xff7bab, (sx * .08, -.12, 0), (.05, .1, .035), (0, 0, sx * .45))]
    ps.append(ball(0xf0609a, (0, .01, .02), (.058, .07, .065)))
    H.append(join([place(o, (.25, 1.76, .1), (-.5, .45, -.3), 1.15) for o in ps], 'p_hat_knitbow'))
    # Silindir şapka
    ps = [lathe(0x7a5ab8, _smooth([(0, .56), (.33, .555), (.375, .53), (.355, .3), (.35, .06), (.38, .02), (.5, .03), (.56, .075), (.575, .07), (.54, .02), (.4, -.025), (.35, -.02)], 4), seg=40),
          lathe(0xffd45c, _smooth([(.36, .05), (.372, .08), (.372, .15), (.355, .18)], 2), seg=36), box(0xfff2c0, (0, .115, .375), (.12, .13, .03), bevel=.02), box(0x7a5ab8, (0, .115, .39), (.06, .065, .02), bevel=.008),
          leaf(0x8ed977, (.24, .22, .3), (.6, .1, .8), .26, .4, .3, 1.2), leaf(0x6cc65a, (.3, .2, .24), (.8, .1, .6), .22, .4, .3, .9)]
    H.append(join([at(o, (.02, 1.68, -.08), (-.18, 0, -.08)) for o in ps], 'p_hat_tophat'))
    # Kep
    ps = [lathe(0x4a4468, _smooth([(0, .2), (.3, .19), (.43, .1), (.455, -.02), (.43, -.05)], 3), seg=32), box(0x565080, (0, .225, 0), (.86, .05, .86), (0, math.pi / 4, 0), .02),
          cyl(0xffc93c, (0, .262, 0), .04, .03, seg=12), tube(0xffc93c, [(0, .27, 0), (.2, .27, .2), (.4, .255, .2), (.43, .12, .2), (.43, -.02, .2)], .012, 5), cyl(0xffc93c, (.43, -.09, .2), .025, .16, r2=.035, bevel=.01, seg=10), ball(0xffb01f, (.43, .0, .2), .035)]
    H.append(join([at(o, (0, 1.65, -.06), (-.14, 0, 0)) for o in ps], 'p_hat_mortar'))
    # Kedi kulağı
    ps = [tube(0xd9803a, [(-.43, -.1, 0), (-.36, .14, 0), (0, .29, 0), (.36, .14, 0), (.43, -.1, 0)], .026, 8)]
    for sx in (-1, 1):
        prof = _smooth([(0, .30), (.05, .24), (.12, .1), (.14, 0), (.1, -.03)], 3)
        e = place(lathe(0xffa94d, prof, seg=18), scale=(1, 1, .55)); i = place(lathe(0xffd3dc, prof, seg=14), (0, .0, .035), scale=(.66, .8, .5))
        ps += [place(x, (sx * .25, .2, 0), (0, sx * .2, -sx * .42)) for x in (e, i)]
    H.append(join([place(o, (0, 1.545, -.02), (-.06, 0, 0)) for o in ps], 'p_hat_catears'))
    for h in H: ao([h], .3, .5, rays=18, ground=False)
    return H


def pose(objs):
    import player
    head, _ = player.head()
    out = []
    for i, h in enumerate(objs):
        for s in (h, head):
            c = s.copy(); c.data = s.data.copy(); bpy.context.collection.objects.link(c); place(c, ((i % 5) * 1.35, -1 + .0, (i // 5) * 1.7)); out.append(c)
        h.hide_render = True
    head.hide_render = True
    return out
