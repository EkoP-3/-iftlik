"""Pazar tezgâhı, dükkân, sipariş panosu ve pano notu.

Yerler eski kodla aynı (environment.ts `stall`, board.ts):
  stall_market / stall_shop: ortası (0,0,0), önü +z. Tabela tahtası boş ve düzdür: yazı düzlemi (0, 3.30, .75), ölçek .77 (1.69 x .53).
     Kamera arkasını görmediği için arka yüzler silinmiştir (`cull`): döndürülmez.
     Çarpışma: ortadaki r=1.7 kalır. Yandaki eşya dairenin dışına biraz taşar (|x|<=2.1, z<=1.45); şu daireler eklenmeli (tezgâha göre x, z, r):
       pazar (-1.80, .62, .30) ve (1.33, 1.02, .30); dükkân (1.72, .74, .34) ve (-1.45, .98, .42).
     Fener camı: pazar (1.45, 2.17, 1.02), dükkân (-1.45, 2.01, 1.02), pano (-1.50, 1.80, .20); gece ışığı istenirse buraya.
  board: ortası (0,0,0); yazı (0, 2.98, .20), ölçek .62. Not iğneleri x=-.74, 0, .74; y=1.62; z=.16.
  board_note: başlangıç noktası iğnedir. Kâğıt beyazdır, oyunda durumuna göre boyanır (yalnız üç kanalı da > .8 köşeler)."""
from kit import *
from lib import _rgb

r0 = random.Random(9)
SIGN = dict(y=3.30, w=1.90, h=.70, legs=.64, y0=2.75)  # tabela tahtası: tezgâhın yarısı kadar


def counter(front, top=OAK_L, tones=(OAK, 0xc98b57, 0xd8a06a), w=3.0, trim=TIMBER, planks=10):
    """Tezgâh gövdesi: dikey tahtalar, kuşaklar, kalın üst tabla (üst yüz y=1.10)."""
    ps = [box(DARK, (0, .5, -.05), (w - .1, .94, 1.02), bevel=.02, seg=1)]
    if front == 'planks':
        for i in range(planks):
            x = -w / 2 + (i + .5) * w / planks
            ps.append(plank(tones[(i * 2) % 3], (x, .5, .5), (w / planks - .014, .92, .07), (0, 0, r0.uniform(-.008, .008)), i, .016))
        for y in (.13, .88): ps.append(plank(trim, (0, y, .55), (w + .02, .11, .05), seed=y * 9, bevel=.015))
    for s in (-1, 1):
        for i in range(3): ps.append(brick(tones[i], (s * (w / 2 - .02), .5, -.36 + i * .33), (.06, .92, .315)))
    ps.append(plank(top, (0, 1.045, .05), (w + .24, .12, 1.42), seed=3, bevel=.04, seg=2, k=.04))
    return ps


def frame(c=TIMBER, h=2.86):
    ps = [post(c, x, z, 0, h if z < 0 else h - .14, .078, seg=7) for x in (-1.45, 1.45) for z in (-.52, .52)]
    for x in (-1.45, 1.45):
        ps.append(plank(c, (x, h - .12, .1), (.09, .1, 1.62), (.10, 0, 0), x, .02))
    return ps


def produce_crate(kind, w=.88, d=.72, seed=0):
    ps = crate(w, d, .27, seed=seed); r = random.Random(seed)
    fill = {'corn': 0x5a9a3c, 'carrot': 0x7a4a2c, 'berry': 0x4a8f3e}[kind]
    ps.append(brick(fill, (0, .15, 0), (w - .07, .12, d - .07)))
    if kind == 'corn':
        for i, (x, y, z, a) in enumerate([(-.27, .27, .02, 1.45), (-.08, .28, .04, 1.62), (.11, .27, .0, 1.5), (.29, .27, .03, 1.7), (-.17, .40, -.05, 1.56), (.04, .41, -.02, 1.42), (.22, .39, -.06, 1.66)]):
            ps += at(corn_cob(1.0), (x, y, z), (0, -a, 0))
    if kind == 'carrot':
        for i, (x, y, z, a) in enumerate([(-.30, .27, .08, .1), (-.15, .28, .1, -.08), (.0, .27, .08, .05), (.15, .28, .1, -.05), (.30, .27, .08, -.12), (-.2, .38, .05, .12), (-.02, .40, .07, -.04), (.17, .38, .05, .06)]):
            ps += at(carrot_(1.16, i), (x, y, z), (.12, a, 0))
    if kind == 'berry':
        for i in range(12):
            x, z = -.30 + .2 * (i % 4) + r.uniform(-.02, .02), -.2 + .2 * (i // 4)
            ps += berry((x, .30 + .05 * (1 - abs(x) * 2) + r.uniform(0, .03), z), r.uniform(.9, 2.2), 1.2, r.uniform(.9, 1.35), 5)
    return ps


def berry_ornament(y, z):
    """Pazar tabelasının tepesi: iki çilek ve yapraklar."""
    ps = berry((-.12, y + .20, z + .02), 2.4, 1.35, .5) + berry((.13, y + .19, z + .03), .8, 1.35, .5)
    for i, (x, dy, sp) in enumerate([(-.34, .06, 3.3), (.34, .06, 0), (-.18, .24, 2.4), (.2, .24, .8), (0, .30, 1.57)]):
        ps.append(leaf(LEAFS[i % 3], (x, y + dy, z), (0, .25, 1), .30, .6, .25, sp))
    return ps


def market():
    ps = counter('planks', planks=9) + frame()
    ps += awning(3.5, 7, 0xff6b6b, 0xfff6e6, [(-.86, 2.98), (-.6, 3.03), (-.2, 3.03), (.25, 2.95), (.65, 2.825), (.98, 2.68)], sag=.08)
    ps += sign_board(**SIGN)
    ps += berry_ornament(3.70, .66)
    # Üst sıra: öne eğik kasalar
    ps += at(produce_crate('corn', seed=1), (-1.02, 1.17, .42), (.33, .03, 0))
    ps += at(produce_crate('carrot', seed=2), (-.06, 1.17, .42), (.33, -.02, 0))
    # Terazi, bez örtü ve altınlar
    ps.append(plank(0xff8a78, (.98, 1.112, .2), (.92, .02, 1.02), seed=2, bevel=.008)); ps.append(plank(0xff8a78, (.98, 1.0, .765), (.92, .24, .015), seed=2, bevel=.006))
    for k in range(6): ps.append(fan((.98 - .39 + k * .156, .86, .775), [(.98 - .39 + k * .156 + dx, .89 + dy, .772) for dx, dy in ((-.075, .0), (.075, .0), (.045, -.07), (0, -.095), (-.045, -.07))], CREAM, CREAM, (0, 0, 1)))
    ps += at(scale_(), (.98, 1.12, .46), (0, .12, 0), .98)
    ps += at(apple(0xf5493f, .72, 3), (.672, 1.44, .50))
    for k in range(4): ps.append(lathe(BRASS, [(.064, 0), (.064, .022), (0, .026)], (1.28 + (.05, 0, .02, -.04)[k], 1.125 + (0, 0, .024, .05)[k], .60 + (.07, 0, .04, .02)[k]), seg=7))
    # Alt sıra: yerde çilek kasası, lahana sepeti, balkabağı ve karpuz
    ps += at(produce_crate('berry', .92, .62, seed=3), (-.98, .10, 1.0), (.36, .06, 0))
    ps.append(plank(TIMBER, (-.98, .07, .84), (.8, .14, .1), seed=5, bevel=.015))
    ps += at(basket(.30, .30, seg=12, handle=False), (.02, 0, 1.0))
    for i, (x, y, z, s) in enumerate([(-.13, .22, 1.08, .98), (.17, .23, 1.06, .96), (.02, .27, .86, .98)]): ps += at(cabbage_(s, i), (x, y, z), (.25 * (z - 1) * 3 + .15, i, -.4 * x))
    ps += at(gourd(.29, 16), (.80, .19, 1.0), (.12, .4, .08)); ps += at(melon(.27), (1.33, .15, 1.02), (1.0, .2, .55)); ps += at(gourd(.17, 16), (1.08, .11, 1.26), (.1, 1, -.2))
    # Yanlar: ay çiçeği kovası, başak demeti
    ps += at(barrel(.27, .52, seg=12), (-1.80, 0, .62)); ps += sunflowers((-1.80, .42, .62))
    ps += at(wheat_sheaf(1.12, 8), (1.76, 0, .40), (-.16, .4, -.13))
    ps += at(lantern(), (1.45, 2.56, 1.02), scale=1.15)
    ps.append(stem(TIMBER, [(1.45, 2.62, .5), (1.45, 2.62, .8), (1.45, 2.57, 1.02)], .024, 5, True))
    ps += ivy([(-1.45, .0, .6), (-1.40, .5, .61), (-1.5, 1.1, .61), (-1.42, 1.7, .61), (-1.47, 2.3, .61)], 20, .165, 4)
    ps += posy((-1.42, .0, .78), (0xffffff, 0xffd45c), 5, .2, .07, 5)
    m = join(ps, 'stall_market'); ao([m], .8, .55, rays=20); return cull(glow_up(m, [(1.45, 2.56, 1.02)], scale=1.15), small=.008)


def sunflowers(p):
    ps = []
    for i, (x, z, h, t) in enumerate([(-.10, .06, .62, .25), (.13, .10, .50, -.3), (.02, -.08, .80, .02)]):
        ps.append(stem(0x6fb548, [p, (p[0] + x * .8, p[1] + h * .5, p[2] + z), (p[0] + x * 1.5, p[1] + h, p[2] + z * 1.4)], .02, 4))
        q = []
        for k in range(11):
            a = k * TAU / 11; d = pol(a, 1, 0); s = Vector((-SI(a), 0, CO(a)))
            q.append(fan(d * .15 + Vector((0, .02, 0)), [d * .06, d * .14 - s * .045, d * .235 + Vector((0, -.015, 0)), d * .14 + s * .045], 0xffd23a, [_rgb(0xffa91c), _rgb(0xffc92e), _rgb(0xffe05a), _rgb(0xffc92e)], (0, 1, 0)))
        disc = lathe(0x6b3f22, [(.105, .005), (.085, .045), (0, .055)], seg=9); blend(disc, 0x9a5f2c, lambda g: (np.hypot(g[:, 0], g[:, 2]) > .09) * .8); q.append(disc)
        q.append(lathe(0x5fa845, [(0, -.05), (.17, -.004)], seg=8))
        ps += at(q, (p[0] + x * 1.5, p[1] + h + .02, p[2] + z * 1.4 + .03), (.85, 0, t))
        ps.append(leaf(0x57b04a, (p[0] + x * 1.6 + .08, p[1] + h * .55, p[2] + z + .04), (.3, 1, .4), .24, .6, .3, i))
    return ps


def shop():
    BLUE, BLUE_D, TEAL = 0x5aa8ff, 0x3f7fc9, 0x7db8e8
    ps = counter('drawers', 0xe2b077, (TEAL, 0x73addd, 0x88c1ee))
    # Önü çekmece dolu dolap: tohum, çivi, ip... hırdavatçı
    ps.append(plank(0x5b93cc, (0, .5, .47), (3.0, .92, .06), seed=1, bevel=.015))
    for j in range(2):
        for i in range(5):
            x, y = -1.18 + i * .59, .30 + j * .38
            ps.append(plank((0xf0d9ae, 0xe6c892, 0xf5e2bd)[(i + j * 2) % 3], (x, y, .52), (.51, .31, .06), seed=i + j * 5, bevel=.02))
            ps.append(lathe(BRASS, [(.032, 0), (.036, .02), (0, .042)], (x, y, .548), (math.pi / 2, 0, 0), seg=6))
    ps.append(plank(BLUE_D, (0, .06, .53), (3.06, .1, .08), seed=1, bevel=.015))
    ps += frame(0x7a4e33, 2.60)
    arch = lambda x: .34 * (1 - (x / 1.75) ** 2)
    ps += awning(3.5, 7, BLUE, 0xfff6e6, [(-.86, 2.58), (-.6, 2.64), (-.15, 2.66), (.35, 2.63), (.7, 2.565), (.98, 2.48)], sag=0., arch=arch, drop=.22)
    ps += sign_board(rim=0xe2b077, c=0x8a5a3a, **SIGN)
    # Tabela tepesi: nal ve iki yaprak
    ps.append(tube(0x9aa3b5, [(-.1, 3.68, .66), (-.155, 3.80, .66), (-.10, 3.93, .66), (0, 3.97, .66), (.10, 3.93, .66), (.155, 3.80, .66), (.1, 3.68, .66)], [.028, .036, .04, .042, .04, .036, .028], 5))
    for s in (-1, 1): ps += [leaf(LEAFS[0], (s * .34, 3.73, .66), (0, .25, 1), .28, .6, .25, 0 if s > 0 else math.pi), leaf(LEAFS[1], (s * .27, 3.82, .65), (0, .25, 1), .22, .6, .25, .7 if s > 0 else 2.4)]
    # Tezgâh üstü: sulama kabı, tohum paketleri, saksı, zil
    ps += at(watering_can(0xff8a5c, 0xffe08a), (-1.02, 1.11, .38), (0, .5, 0), 1.25)
    ps += seed_box((-.18, 1.11, .42))
    ps += pots((.52, 1.11, .45))
    ps += at([lathe(BRASS, [(0, .125), (.05, .115), (.085, .06), (.1, .015), (.09, .0)], seg=10), ball(0xfff0b0, (0, .135, 0), .022, detail=1), cyl(TIMBER, (0, .0, 0), .11, .025, bevel=.008, seg=10)], (1.12, 1.125, .55))
    # Sol ön: gübre çuvalları
    ps += at(sack(0xe6cb9a, 0x6fbf4a, seed=1), (-1.52, 0, .93), (0, .25, 0), 1.12); ps += at(sack(0xd9ba86, 0x6fbf4a, seed=2), (-.98, 0, 1.0), (0, -.12, 0), 1.05); ps += at(sack(0xeed6aa, 0xff9a5c, seed=3), (-1.24, .0, 1.18), (0, .1, -.06), .8)
    # Orta ön: çizme ve sepetler
    ps += at(boot(), (.02, 0, .98), (0, .25, 0), 1.12); ps += at(boot(), (.26, 0, 1.02), (0, -.12, 0), 1.12)
    ps += at(basket(.27, .24, seg=12, handle=False), (.86, 0, 1.0)); ps += at(basket(.25, .26, 0xecc07c, 0xd09a58, seg=12), (.87, .17, 1.0), (0, .5, .03))
    # Sağ: fıçıda aletler
    ps += at(barrel(.31, .60, 0x9a6440), (1.72, 0, .74))
    up = lambda t, h, x, lean: at(at(t, rot=(math.pi, math.pi, 0)), (0, h, 0)) and at(t, (1.72 + x * .4, .12, .74), (.16 + abs(x) * .5, 0, lean))
    ps += up(shovel(1.45), 1.45, .1, -.13); ps += up(rake(1.62), 1.62, -.1, .10); ps += up(hoe(1.25), 1.25, .0, -.32)
    # Sol: asılı fener ve ip kangalı
    ps += at(lantern(), (-1.45, 2.40, 1.02), scale=1.15); ps.append(stem(TIMBER, [(-1.45, 2.46, .5), (-1.45, 2.46, .8), (-1.45, 2.41, 1.02)], .024, 5, True))
    for k in range(2): ps.append(ring(ROPE, (1.45, 1.80 - .012 * k, .625 + .035 * k), .14, .024, (math.pi / 2, 0, .1 * k), (1, 1, 1.2), seg=12, tube=4))
    ps += posy((.52, .0, 1.22), (0xc9a7ff, 0xffffff), 4, .15, .066, 8); ps += posy((1.32, .0, 1.12), (0xffd45c, 0xffffff), 4, .16, .066, 9)
    m = join(ps, 'stall_shop'); ao([m], .8, .55, rays=20); return cull(glow_up(m, [(-1.45, 2.40, 1.02)], scale=1.15))


def seed_box(p):
    """Tohum paketleri: renkli zarflar, üstlerinde meyve/çiçek kabartması (yazı yok)."""
    x, y, z = p; ps = at(crate(.62, .34, .15, OAK, 3), p)
    cs = [(0xff8fb8, 0xfff4e0), (0xffd45c, 0xf4574f), (0x9fdc7a, 0xff8a2b), (0xc9a7ff, 0xffd45c)]
    for j in range(2):
        for i in range(4):
            c, d = cs[(i + j) % 4]; q = (x - .215 + i * .143, y + .19 + .10 * (1 - j), z - .07 + .13 * j)
            ps += at([brick(c, (0, 0, 0), (.125, .22, .022)), brick(CREAM, (0, .075, .004), (.128, .05, .024)), spindle(d, (0, -.068, .012), (0, .012, .016), .036, 6, .45)], q, (-.22, 0, .04 * (i % 2 * 2 - 1)))
    return ps


def pots(p):
    ps = []
    for i, (dx, dz, s, c) in enumerate([(0, 0, 1.0, 0xe07a4c), (.25, -.06, .8, 0xd46a42)]):
        q = Vector(p) + Vector((dx, 0, dz))
        ps += at([lathe(c, [(0, 0), (.075, 0), (.105, .14), (.125, .145), (.125, .185), (.1, .185), (.095, .15), (0, .15)], seg=10)], q, scale=s)
        for k in range(6):
            a = k * TAU / 6 + i; ps.append(leaf(LEAFS[k % 3], q + pol(a, .06 * s, .24 * s), (CO(a) * .9, .8, SI(a) * .9), .19 * s, .5, .3, 1.57))
        ps += blossom(q + Vector((0, .33 * s, .03)), .085 * s, (0xff8fb8, 0xffffff)[i], up=(0, 1, .6))
    return ps


def board():
    ps = []
    for s in (-1, 1):
        ps.append(post(TIMBER, s * 1.25, 0, 0, 2.42, .098, seg=10))
        for k in range(4):
            a = k * TAU / 4 + .6; o = ball((0xcfc3b4, 0xbdb2a6)[k % 2], (s * 1.25 + .15 * CO(a), .065, .15 * SI(a)), (.13, .10, .12), (0, a, 0), 1); ps.append(o)
    # Çerçeve ve mantar yüz (ön yüz z=.10)
    ps.append(box(0xe9bd84, (0, 1.46, .035), (2.30, 1.26, .12), bevel=.02, seg=1))
    cork = grid_face(-1.10, 1.10, .87, 2.05, .10, 15, 9); ps.append(cork)
    for y, h in ((2.12, .15), (.80, .15)): ps.append(plank(OAK_D, (0, y, .06), (2.44, h, .19), seed=y * 3, bevel=.03, seg=2))
    for s in (-1, 1): ps.append(plank(OAK, (s * 1.14, 1.46, .062), (.13, 1.24, .18), seed=s, bevel=.03, seg=1))
    # Kiremit çatı: öne ve arkaya iki yamaç, mahya
    (zr, yr), (zf, yf) = (-.13, 2.84), (.37, 2.38)  # ön saçak kısa: güneş notlara vurur
    zb = 2 * zr - zf
    tilt = math.atan2(yr - yf, zf - zr); ln = math.hypot(yr - yf, zf - zr)
    for q, z in ((1, (zr + zf) / 2), (-1, (zr + zb) / 2)):
        ps.append(plank(TIMBER, (0, (yr + yf) / 2 - .055, z), (2.98, .05, ln), (q * tilt, 0, 0), 2, .015))
        for s in (-1, 1): ps.append(plank(0xe2b077, (s * 1.50, (yr + yf) / 2 - .02, z), (.05, .12, ln + .04), (q * tilt, 0, 0), s, .015))
    ps += tile_roof(3.06, ((zr, yr), (zf, yf)), 3, 11, 0xff7d62, 0xf0584c, seed=2)
    ps += tile_roof(3.06, ((zr, yr), (zb, yf)), 2, 11, 0xff7d62, 0xf0584c, seed=3)
    for i in range(9):
        ps.append(lathe(mix(0xff8a6c, 0xf0604e, (i % 3) / 2), [(.082, -.18), (.094, -.12), (.09, .14), (.082, .17)], (-1.36 + i * .34, yr + .012, zr), (0, 0, math.pi / 2), seg=9))
    for s in (-1, 1): ps.append(plank(TIMBER, (s * 1.10, 2.28, .16), (.07, .07, .30), (-.6, 0, 0), s, .015))
    # Tabela tahtası (yazı düzlemi z=.20)
    ps += [plank(OAK_L, (0, 2.98, .135), (1.56, .58, .06), seed=1, bevel=.03, seg=2), plank(OAK_D, (0, 2.98, .16), (1.46, .48, .05), seed=2, bevel=.02)]
    for s in (-1, 1): ps.append(post(TIMBER, s * .55, .08, 2.66, 3.12, .035, seg=6))
    # Üst raf: mektup rulosu, elma sepeti, paket; alt raf: kavanoz ve çiçek
    ps.append(plank(OAK_L, (0, .56, .24), (2.3, .07, .40), seed=3, bevel=.02, seg=2))
    for x in (-.95, .95): ps.append(plank(TIMBER, (x, .43, .20), (.07, .2, .28), (0, 0, 0), x, .015))
    ps += at(basket(.17, .15, handle=False, seg=12), (-.72, .60, .26)); 
    for i, (dx, dz) in enumerate([(-.07, .04), (.07, .05), (0, -.06), (0, .02)]): ps += at(apple((0xf5493f, 0xffb52e, 0x9fd44e, 0xf5493f)[i], .68, i), (-.72 + dx, .745 + .07 * (i == 3), .26 + dz))
    ps += parcel((-.10, .60, .25), (.34, .20, .26), .15) + parcel((-.06, .80, .24), (.22, .13, .19), -.25, 0xf0d3a0, 0x5aa8ff)
    for k, (x, y, a) in enumerate([(.42, .65, 0), (.54, .65, 0), (.48, .74, 0)]): ps += [cyl(0xfff3da, (x, y, .26), .052, .30, (math.pi / 2, 0, .06), bevel=.008, seg=8), ring((0xf4574f, 0x5aa8ff, 0x7acb62)[k], (x, y, .27), .054, .012, (math.pi / 2, 0, 0), seg=8, tube=4)]
    ps += at([lathe(0xe07a4c, [(0, 0), (.07, 0), (.1, .13), (.118, .135), (.118, .17), (.0, .15)], seg=10)], (.88, .60, .26)); ps += posy((.88, .77, .26), (0xff8fb8, 0xffd45c, 0xffffff), 5, .12, .06, 3)
    ps += at(lantern(), (-1.50, 2.12, .20), scale=.95); ps.append(stem(TIMBER, [(-1.25, 2.0, .0), (-1.40, 2.14, .12), (-1.50, 2.13, .20)], .02, 5, True))
    ps += bird((1.02, 2.83, -.08))
    ps += ivy([(1.25, 0, .12), (1.30, .5, .11), (1.20, 1.0, .12), (1.29, 1.5, .11), (1.24, 1.95, .12)], 22, .15, 2)
    ps += posy((1.30, .0, .27), (0xffffff, 0xff8fb8), 5, .19, .068, 11); ps += posy((-1.25, .0, .27), (0xffd45c, 0xffffff), 5, .18, .066, 12)
    m = join(ps, 'board'); ao([m], .6, .5, rays=20); return cull(glow_up(m, [(-1.50, 2.12, .20)], scale=.95))


def grid_face(x0, x1, y0, y1, z, nx, ny):
    """Mantar yüzey: ince renk benekli düz pano."""
    r = random.Random(6); rows = []; cs = []
    for y in np.linspace(y0, y1, ny):
        rows.append([(x, y, z) for x in np.linspace(x0, x1, nx)]); cs.append([mix(0xf7c594, (0xe0a06a, 0xffdcb4)[r.random() > .5], r.random() ** 2 * .75) for _ in range(nx)])
    return patch(rows, cs, (0, 0, 1))


def parcel(p, s, ry, c=0xd9a468, string=0xf4574f):
    return at([box(c, (0, s[1] / 2, 0), s, bevel=.015, seg=1), box(string, (0, s[1] / 2, 0), (.028, s[1] + .012, s[2] + .012), bevel=.004, seg=1), box(string, (0, s[1] / 2, 0), (s[0] + .012, s[1] + .012, .028), bevel=.004, seg=1),
               spindle(string, (-.055, s[1] + .02, 0), (0, s[1] + .015, 0), .022, 4), spindle(string, (.055, s[1] + .02, 0), (0, s[1] + .015, 0), .022, 4)], p, (0, ry, 0))


def bird(p):
    """Çatıya konmuş minik kuş."""
    c = 0x6cb8f5
    b = fuse([ball(c, (0, .10, 0), (.095, .088, .115)), ball(c, (0, .19, .065), (.075, .072, .072)), ball(c, (0, .10, -.12), (.035, .025, .09), (.35, 0, 0))], .016, 3, 230)
    blend(b, 0xffe3c4, lambda g: np.exp(-(((g - [0, .09, .11]) / [.07, .07, .05]) ** 2).sum(1)) * 1.1)
    ps = [b, spindle(0xffb03a, (0, .185, .125), (0, .178, .18), .02, 4, .1)]
    for s in (-1, 1): ps += [ball(0x3a2430, (s * .045, .205, .115), .015, detail=1), spindle(_rgb(c) * .72, (s * .085, .13, .03), (s * .07, .08, -.11), .04, 4, .4), stem(0xffb03a, [(s * .035, .03, .02), (s * .035, -.01, .03)], .01, 3)]
    return at(ps, p, (0, -.5, 0), 1.15)


def note():
    """Not kâğıdı: iğne (0,0,0)'da; kâğıt .56 x .70, alt köşesi hafif kıvrık."""
    W, H = .56, .70; rows, cs = [], []
    for j in range(6):
        t = j / 5; y = .05 - t * H; row, cr = [], []
        for i in range(5):
            u = i / 4 * 2 - 1
            z = .012 + .02 * t * t + .07 * max(0, u + t - 1.25) * 1.3 + .012 * math.sin(u * 2 + t * 3)
            row.append((u * W / 2 * (1 - .012 * math.sin(t * 9)), y, z)); cr.append(_rgb(0xffffff) * (1 - .06 * t - .05 * (max(0, u + t - 1.4))))
        rows.append(row); cs.append(cr)
    ps = [patch(rows, cs, (0, 0, 1)), patch([[(x, y, z - .02) for x, y, z in r] for r in rows], [[_rgb(0xe2d6cc)] * 5] * 6, (0, 0, -1))]
    z = lambda x, y: .03 + .02 * ((.05 - y) / H) ** 2 + .012 * math.sin(x / W * 4 + (.05 - y) / H * 3) - .006
    # Yazı yerine elle çizilmiş gibi dalgalı çizgiler ve minik bir yaprak işareti
    for y, x0, x1 in ((-.34, -.19, .19), (-.43, -.19, .15), (-.52, -.19, .06)):
        xs = np.linspace(x0, x1, 7); ps.append(patch([[(x, y + .016 + .007 * math.sin(k * 1.9 + y * 20), z(x, y)) for k, x in enumerate(xs)], [(x, y - .016 + .007 * math.sin(k * 1.9 + y * 20), z(x, y)) for k, x in enumerate(xs)]], [[0x8a6a5a] * 7] * 2, (0, 0, 1)))
    for s in (-1, 1): ps.append(fan((s * .05, -.17, .036), [(0, -.235, .034), (s * .075, -.215, .034), (s * .095, -.13, .034), (s * .03, -.15, .034)], 0x7acb62, 0x5cb452, (0, 0, 1)))
    pin = lathe(0xf4574f, [(0, .075), (.035, .07), (.055, .05), (.05, .03), (.02, .02), (.012, 0)], (0, 0, .02), (math.pi / 2, 0, 0), seg=10); blend(pin, 0xffa79a, lambda g: np.clip((g[:, 1] - .01) * 30, 0, .6)); ps.append(pin)
    o = join(ps, 'board_note'); o['aci'] = 60; return o


def build():
    m, s, b, n = market(), shop(), board(), note()
    for o in (m, s, b):
        if tris(o) > 6000: print('SINIR', o.name, tris(o))
    return [m, s, b, n]


def pose(objs):
    d = {o.name: o for o in objs}; out = []
    place(d['stall_market'], (3.6, 0, 0)); place(d['stall_shop'], (-3.6, 0, 0))
    for i in range(3):
        c = d['board_note'].copy(); c.data = d['board_note'].data.copy(); bpy.context.collection.objects.link(c)
        shade(c, lambda g: np.tile(lin((0xfff3a8, 0xbfe3ff, 0xffd0e6)[i]), (len(g), 1))); out.append(place(c, ((i - 1) * .74, 1.62, .16)))
    d['board_note'].hide_render = True
    return [o for o in objs if o.name != 'board_note'] + out
