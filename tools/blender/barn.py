"""Mandıra: kırmızı ahır, kambur arduvaz çatı, samanlık, süt güğümleri. Yer: src/world/environment.ts (BARN_POS), önü +z.

  barn: orijin binanın ortası, y=0. Kapı z=2.12'de, eşik z=2.75'e kadar. Yükseklik 4.6 (rüzgârgülü 6.1).
     Kamera arkasını görmediği için arka yüzler silinmiştir (`cull`): döndürülmez.
     Tabela tahtası boş: yazı düzlemi eskisi gibi (0, 2.42, 2.36), ölçek .8.
     Çarpışma: ortadaki r=2.8 kalır; önündeki eşya için şu daireler eklenmeli (ahıra göre x, z, r): (-1.95, 2.62, .45), (1.98, 2.60, .55).
     Fener camları (gece ışığı): (-1.18, 1.72, 2.52), (1.18, 1.72, 2.52)."""
from kit import *
from lib import _rgb

RED, RED_L, RED_D, CR, SL, SL_D = 0xd9534a, 0xe4675a, 0xb8433c, 0xfff1d6, 0x8fa6b8, 0x7e92a3
PROF = [(0, 4.52), (.72, 4.20), (1.42, 3.62), (1.98, 2.72), (2.40, 2.14)]
ZF = 2.10   # ön duvar


def cow_vane():
    """İnekli rüzgârgülü."""
    c = [stem(0x6b4a3a, [(0, 0, 0), (0, .55, 0)], [.035, .024], 6), stem(0x6b4a3a, [(-.34, .30, 0), (.34, .30, 0)], .02, 5), spindle(BRASS, (.26, .30, 0), (.46, .30, 0), .075, 4, .15), spindle(BRASS, (-.44, .30, 0), (-.26, .30, 0), .07, 4, .3)]
    W = 0xfff6e6
    b = fuse([ball(W, (0, .72, 0), (.24, .145, .10)), ball(W, (.25, .84, 0), (.095, .09, .08)), ball(W, (.33, .80, 0), (.055, .05, .06))] + [cyl(W, (x, .57, z), .04, .16, seg=8) for x in (-.15, .15) for z in (-.05, .05)], .024, 3, 330)
    blend(b, 0x6b4a3a, lambda g: ((np.hypot(g[:, 0] + .10, (g[:, 1] - .76)) < .085) | (np.hypot(g[:, 0] - .10, (g[:, 1] - .70)) < .06)) * 1.); blend(b, 0xffb3a7, lambda g: (g[:, 0] > .325) * .9)
    c += [b, stem(0x6b4a3a, [(-.23, .78, 0), (-.33, .70, 0), (-.34, .58, 0)], .014, 4), ball(0x6b4a3a, (-.34, .55, 0), .032, detail=1), ball(0x3a2430, (.29, .865, .07), .014, detail=1)]
    for s in (-1, 1): c += [spindle(W, (.22, .90, s * .05), (.20, .91, s * .16), .03, 4), spindle(0xf0cd98, (.24, .92, s * .035), (.26, .99, s * .055), .018, 4, .2)]
    return c


def big_door():
    """Çift kanatlı kapı: krem çerçeve, çapraz kuşaklar, demir halkalar; sol kanat aralık, içerisi sıcak."""
    ps = []; w, h = .90, 1.84
    ps.append(patch([[(-w, .04, .0), (w, .04, .0)], [(-w, h, .0), (w, h, .0)]], [[_rgb(0xffb35a)] * 2, [_rgb(0x7a4630)] * 2], (0, 0, 1)))
    for s in (-1, 1):
        k = []
        for i in range(4):
            c = _rgb((0xe9574c, 0xdb4e45, 0xe2604f, 0xd64a42)[i]); x = -.445 + .11 + i * .222
            k.append(plank(c, (x, h / 2, 0), (.212, h - .04, .07), seed=i + s, bevel=.02, tip=0))
        for y in (.13, h - .13): k.append(plank(CR, (0, y, .05), (.89, .16, .05), seed=y, bevel=.02))
        k.append(plank(CR, (0, h / 2, .045), (.89, .12, .05), seed=2, bevel=.018))
        for x in (-.385, .385): k.append(plank(CR, (x, h / 2, .05), (.12, h - .05, .055), seed=x, bevel=.02))
        for y0, q in ((.17, 1), (.99, -1)):
            L = math.hypot(.66, .68); k.append(plank(CR, (0, y0 + .34, .042), (L, .10, .04), (0, 0, s * q * math.atan2(.68, .66)), y0, .014))
        k.append(ring(0x6b4a3a, (-s * .30, .92, .10), .075, .02, (math.pi / 2, 0, 0), seg=10, tube=4))
        a = .42 if s < 0 else .10   # aralık
        ps += at(at(k, (-s * .45, 0, 0)), (s * w, .03, .06), (0, s * a, 0))
    # Çerçeve
    for s in (-1, 1): ps.append(plank(CR, (s * (w + .10), h / 2 + .04, .06), (.19, h + .10, .15), seed=s + 4, bevel=.035))
    ps.append(plank(CR, (0, h + .12, .07), (2 * w + .50, .20, .18), seed=9, bevel=.04))
    return at(ps, (0, 0, ZF + .02))


def barn():
    ps = []; r = random.Random(3)
    fR = profF(PROF, 4.86, 1, 'z', 0, .10, .16); fL = profF(PROF, 4.86, -1, 'z', 0, .10, .16); top = lambda x: fR.top(abs(x)) - .07
    # Gövde kutusu + dik tahtalı ön cephe
    ps.append(box(RED_D, (0, 1.15, -.05), (3.80, 2.22, 4.16), bevel=.05, seg=1))
    xs = np.linspace(-1.96, 1.96, 13); ps.append(fan((0, 1.6, ZF - .05), [(-1.96, .2, ZF - .05)] + [(x, fR.top(abs(x)) - .02, ZF - .05) for x in xs] + [(1.96, .2, ZF - .05)], RED_D, _rgb(RED_D) * .8, (0, 0, 1)))
    ps += gable_wall(3.86, .24, top, None, ZF - .03, RED, RED_L, 15, 6, .045)
    for s in (-1, 1):
        for i in range(8): ps.append(plank(mix(RED, RED_L, r.random()), (s * 1.91, 1.20, -1.85 + i * .55), (.06, 2.0, .53), seed=i, bevel=.02, tip=0))
        ps.append(plank(CR, (s * 1.88, 1.18, ZF + .02), (.20, 2.1, .14), seed=s, bevel=.035))
    ps.append(plank(CR, (0, 2.17, ZF + .04), (3.96, .17, .12), seed=5, bevel=.03))
    # Taş temel
    ps += stones_line([(-2.0, 0, -1.9), (-2.0, 0, 2.12), (-1.06, 0, 2.18)], 13, (.20, .17, .15), 3); ps += stones_line([(1.06, 0, 2.18), (2.0, 0, 2.12), (2.0, 0, -1.9)], 13, (.20, .17, .15), 5)
    # Kambur çatı
    for F, s in ((fR, 1), (fL, -1)):
        ps += shingles(F, 7, 9, SL, SL_D, 5 + s, lift=.035, thick=.05); ps += slab(F, 0xc79a72, .11, 6, 7, edge=CR, deck=SL_D)
        for u in (0, 1): ps.append(beam(CR, [F(u, t) + Vector((0, -.06, (u - .5) * .10)) for t in np.linspace(0, 1.03, 9)], .11, .21, (0, 0, 1)))
        ps.append(ball(CR, F(1, 1.03) + Vector((0, -.07, .05)), .14, detail=1))
    ps += ridge([fR(u, 0) + Vector((0, .05, 0)) for u in np.linspace(-.01, 1.01, 11)], CR, .15, 8)
    # Samanlık: açık kapak, taşan saman, makaralı kiriş
    y0 = 2.92; zl = ZF + .02; ps.append(patch([[(-.42, y0, zl), (.42, y0, zl)], [(-.42, y0 + .72, zl), (.42, y0 + .72, zl)]], [[_rgb(0xe8a552)] * 2, [_rgb(0x6b3a2c)] * 2], (0, 0, 1)))
    for s in (-1, 1):
        ps.append(plank(CR, (s * .47, y0 + .36, zl + .05), (.12, .84, .12), seed=s, bevel=.025))
        k = [plank(RED_L, (s * .20, .36, 0), (.40, .70, .055), seed=3, bevel=.018, tip=0), plank(CR, (s * .20, .36, .035), (.76 * .9, .08, .03), (0, 0, s * 1.05), 3, .01)] + [plank(CR, (s * .20, q, .035), (.40, .09, .03), seed=q, bevel=.012) for q in (.06, .66)]
        ps += at(k, (s * .53, y0, zl + .05), (0, -s * .30, 0))
    ps.append(plank(CR, (0, y0 + .79, zl + .06), (1.12, .13, .14), seed=8, bevel=.03)); ps.append(plank(CR, (0, y0 - .05, zl + .08), (1.10, .11, .20), seed=7, bevel=.03))
    h = fuse([ball(0xf2c95a, (0, y0 + .14, zl + .05), (.38, .20, .16)), ball(0xf2c95a, (.12, y0 + .04, zl + .13), (.20, .15, .10)), ball(0xf2c95a, (-.16, y0 + .28, zl + .02), (.20, .15, .12))], .05, 2, 170); shade(h, lambda g: .95 + .10 * np.sin(g[:, 0] * 22 + g[:, 1] * 31)); ps.append(h)
    for i in range(26):
        p = Vector((r.uniform(-.36, .36), y0 + r.uniform(-.02, .30), zl + .12 + r.uniform(0, .07))); ps.append(spindle((0xffe392, 0xe0a83e, 0xf6d36b)[i % 3], p, p + Vector((r.uniform(-.13, .13), r.uniform(-.20, .02), .10)), .02, 3))
    ps += [beam(OAK_D, [(0, 3.98, ZF - .3), (0, 3.98, 2.72)], .14, .15, (1, 0, 0)), ring(0x6b4a3a, (0, 3.80, 2.60), .085, .03, (0, 0, math.pi / 2), seg=12, tube=5), stem(ROPE, [(0, 3.80, 2.69), (0, 3.30, 2.70), (0, 3.18, 2.70)], .018, 4)]
    # Tabela: iki zincirle asılı boş tahta (yazı düzlemi z=2.36)
    ps += [plank(CR, (0, 2.42, 2.275), (1.98, .68, .07), seed=1, bevel=.035, seg=2), plank(0xc9853f, (0, 2.42, 2.305), (1.86, .56, .06), seed=4, bevel=.02)]
    ps += big_door()
    # Pencereler: kemerli, çiçeklikli
    for s in (-1, 1):
        ps += at(window_('arch', .40, .56, frame=CR, sill=None), (s * 1.44, 1.02, ZF + .05)); ps += at(flower_box(.62, (0xfff6e6, 0xffd45c, 0xffb3a7), 5 + s, OAK_D, 4), (s * 1.44, .99, ZF + .05))
        ps.append(stem(0x6b4a3a, [(s * 1.18, 2.08, ZF + .06), (s * 1.18, 2.12, ZF + .28), (s * 1.18, 2.06, ZF + .42)], .022, 5, True)); ps += at(lantern(), (s * 1.18, 2.06, ZF + .42), scale=1.0)
    # Eşik taşları
    ps += [stone_((-.38, .03, 2.52), (.48, .10, .30), .3, 0xe3d6c2, 12), stone_((.46, .02, 2.56), (.42, .10, .28), 1.9, 0xd8cbb8, 11)]
    ps += straw((0, .10, 2.62), .9, 16, 8, L=.28, up=.05, sq=.35)
    # Kuleli havalandırma ve inekli gül
    q = [box(CR, (0, 4.74, 0), (.72, .62, .72), bevel=.05, seg=1), box(CR, (0, 4.48, 0), (.90, .16, .90), bevel=.05, seg=1)]
    for a in (0, math.pi / 2, -math.pi / 2): q += at(at(window_('arch', .30, .34, frame=0xe2c79a, bars=False, sill=None, t=.05), (0, 4.60, .365)), rot=(0, a, 0))
    F = coneF([(.02, .52), (.20, .34), (.42, .12), (.62, .0)], 0, 0, 5.04, wav=0); q += shingles(F, 4, lambda j: (5, 8, 10, 12)[j], SL, SL_D, 9, closed=True, lift=.025, thick=.035); q += [lathe(SL_D, [(0, 5.52), (.58, 5.03), (.2, 5.0)], seg=12)]
    q += at(cow_vane(), (0, 5.50, 0), (0, .25, 0), .95)
    ps += at(q, (0, 0, .72))
    # Kümeler: solda güğümler ve kova, sağda balyalar ve dirgen
    ps += at(milk_can(.74), (-2.12, 0, 2.50), (0, .4, 0)); ps += at(milk_can(.60, 0xeef2f6, 0xff8f7e), (-1.70, 0, 2.78), (0, 1.2, 0)); ps += at(bucket(.17, .28, OAK, 0xfffaf0), (-2.12, 0, 2.98), (0, .5, 0))
    ps += at(hay_bale(.92, .52, .56, 4), (2.02, 0, 2.52), (0, -.16, 0)); ps += at(hay_bale(.72, .42, .48, 6), (2.10, .52, 2.46), (0, .22, 0))
    fk = [stem(0xdca86e, [(0, .35, 0), (.01, .9, 0), (0, 1.55, 0)], [.03, .027, .027], 6, True)] + [stem(0x6b4a3a, [(0, .38, 0), (d, .34, 0), (d, .18, .02), (d * .95, -.02, .05)], .017, 4, True) for d in (-.12, 0, .12)]
    ps += at(at(fk, (0, .05, 0)), (1.46, 0, 2.52), (-.22, .3, .10))
    ps += posy((-1.28, 0, 2.50), (0xffffff, 0xffd45c), 5, .20, .07, 3); ps += posy((2.52, 0, 2.92), (0xffd45c, 0xffffff, 0xff9ec7), 5, .20, .07, 9)
    ps += ivy([(1.98, .0, 2.16), (1.90, .6, 2.20), (1.99, 1.2, 2.19), (1.90, 1.8, 2.20), (1.96, 2.3, 2.2)], 20, .18, 6)
    o = join(ps, 'barn'); footing(o, .34, 0xe2c79a, .35); o['aci'] = 55; ao([o], 1.3, .66, rays=20)
    glow_up(o, [(s * 1.18, 2.06, ZF + .42) for s in (-1, 1)])
    return cull(o, small=.02)


def build():
    o = barn()
    if tris(o) > 9000: print('SINIR', o.name, tris(o))
    return [o]


def pose(objs): return objs
