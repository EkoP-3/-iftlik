"""Küçük çevre parçaları: çit, patika taşı, çiçek, çimen öbeği, mantar, kaya, bulut. Hepsi y=0 zeminine oturur.

Çit: direk (x,0,z)'ye konur. Ray iki sırayı da içerir, direğin merkezinden başlar, +x yönünde 1 birimdir;
     direk aralığı neyse scale.x o yapılır (ahşap: 1.45, beyaz: 1.0 civarı), yön için y ekseninde döndürülür.
Patika taşı: yarıçapı ~.6 x .5, üstü y=.085; kenarı çimenin altına iner. Ölçek .9-1.1, serbest dönüş.
Çiçek: yaprak kısmı beyaza yakın (üç kanal da > .6 doğrusal), sap yeşili ve sarı göbek kendi renginde. Boyarken yalnız beyaz köşeler boyanır.
Çimen öbeği: açık gri-beyaz, çimen rengiyle çarpılır. Bulut: ortası (0,0,0), eni ~4.6."""
from lib import *
from lib import _rgb
from crops import pol, TAU, CO, SI, cup, frondlet

WOOD, WOOD_L, WOOD_D, END = 0xc98f5a, 0xdca86e, 0x9a6440, 0xf0cd98
PAINT, PAINT_D = 0xfffaf0, 0xe9dcc8


def grain(o, k=.06, f=5, seed=0.):
    """Ahşap damarı: çevrede hafif açık-koyu çizgiler."""
    return shade(o, lambda g: 1 + k * np.sin(np.arctan2(g[:, 2], g[:, 0]) * f + seed) * (1 + .5 * np.sin(g[:, 1] * 9 + seed)))


def fence_post():
    b = lathe(WOOD, [(.122, -.06), (.118, .08), (.100, .34), (.104, .62), (.112, .72), (.094, .775), (0, .79)], seg=10)
    grain(b, .07, 5)
    blend(b, END, lambda g: (g[:, 1] > .74) * .85)
    blend(b, 0x86a85a, lambda g: np.clip(.16 - g[:, 1], 0, .12) * 5 * (np.sin(np.arctan2(g[:, 2], g[:, 0]) * 2 + 1) > -.2))
    deform(b, lambda g: g + np.stack([.02 * np.sin(g[:, 1] * 3.2), .035 * g[:, 0] * (g[:, 1] > .7), .014 * np.sin(g[:, 1] * 4 + 1)], 1))
    # Rayı direğe bağlayan ip
    rope = [ring(0xe8cf9a, (.014 * k, .545 + .034 * k, .004), .108, .02, (.10 * k, 0, .16), seg=9, tube=4) for k in (-1,)]
    knot = spindle(0xf2dfb4, (-.05, .54, .10), (.05, .50, .145), .03, 4)
    tail = spindle(0xe8cf9a, (.03, .52, .125), (.055, .42, .13), .014, 3)
    return join([b, *rope, knot, tail], 'fence_post')


def _log(c, y0, y1, bow, r, z):
    pts = [(0, y0, z), (.33, (y0 * 2 + y1) / 3 - bow, z + .008), (.67, (y0 + 2 * y1) / 3 - bow, z - .006), (1, y1, z)]
    o = stem(c, pts, [r * .82, r * 1.04, r, r * .82], 6)
    deform(o, lambda g: np.stack([g[:, 0], g[:, 1], z + (g[:, 2] - z) * .72], 1))
    return shade(o, lambda g: .92 + .16 * (g[:, 1] > (y0 + y1) / 2 - bow))


def fence_rail():
    return join([_log(WOOD_L, .545, .545, .012, .062, 0), _log(WOOD, .29, .29, -.01, .055, 0)], 'fence_rail')


def fence_white_post():
    b = box(PAINT, (0, .33, 0), (.15, .74, .15), bevel=.028, seg=1)
    cap = lathe(PAINT, [(.105, .69), (.118, .715), (.105, .745), (.055, .765), (.075, .81), (.055, .865), (0, .885)], seg=9)
    blend(cap, 0xffd9e2, lambda g: (g[:, 1] > .77) * .8)
    blend(b, PAINT_D, lambda g: np.clip(.2 - g[:, 1], 0, .3) * 2.2)
    return join([b, cap], 'fence_white_post')


def _picket(x, h, c):
    w = .072
    o = [(-w, .06), (w, .06), (w, h - .085), (w * .72, h - .028), (0, h), (-w * .72, h - .028), (-w, h - .085)]
    f = fan((x, h * .55, .046), [(x + a, y, .038) for a, y in o], c, c, (0, 0, 1))
    k = fan((x, h * .55, .0), [(x + a, y, .004) for a, y in o], c, c, (0, 0, -1))
    n = len(o)
    side = [patch([[(x + o[i][0], o[i][1], .038), (x + o[(i + 1) % n][0], o[(i + 1) % n][1], .038)], [(x + o[i][0], o[i][1], .004), (x + o[(i + 1) % n][0], o[(i + 1) % n][1], .004)]],
                  [[c, c]] * 2, (o[i][0] + o[(i + 1) % n][0], (o[i][1] + o[(i + 1) % n][1]) / 2 - h * .5, 0)) for i in range(1, n)]
    return join([f, k, *side])


def fence_white_rail():
    ps = []
    for i, x in enumerate((.2, .4, .6, .8)):
        ps.append(place(_picket(x, (.585, .625, .6, .64)[i], (PAINT, 0xf8efe0)[i % 2]), (0, 0, 0), (0, 0, (.012, -.015, .01, -.01)[i])))
    for y in (.2, .46): ps.append(box(0xf4ead8, (.5, y, -.022), (1.0, .066, .045), bevel=.012, seg=1))
    return join(ps, 'fence_white_rail')


def path_stone(i):
    """Dere taşı gibi dolgun, kenarı yuvarlanmış yassı taş."""
    r = random.Random(40 + i)
    n = 16
    tone = (0xf2e0b6, 0xe4d2b2, 0xf6e8c8, 0xe3cdb0)[i]
    h2, h3, h4 = ((.10, .05, .02), (.05, .07, .03), (.12, .02, .035), (.07, .06, -.03))[i]
    ph = r.random() * 6; sq = (.86, .9, .84, .88)[i]
    out = [.60 * (1 + h2 * math.cos(2 * k * TAU / n) + h3 * math.cos(3 * k * TAU / n + ph) + h4 * math.cos(4 * k * TAU / n + ph * 2)) for k in range(n)]
    tl = (r.uniform(-.02, .02), r.uniform(-.02, .02))
    rows = [(1.03, -.035), (.95, .056), (.83, .088)]
    bm = bmesh.new(); rg = []; cs = []
    for s, y in rows:
        rg.append([])
        for k in range(n):
            a = k * TAU / n; R = out[k] * s
            x, z = R * CO(a), R * SI(a) * sq
            yy = y + (x * tl[0] + z * tl[1] if y > 0 else 0) + (.006 * math.sin(k * 2.3 + ph) if s < .9 else 0)
            rg[-1].append(bm.verts.new(P((x, yy, z))))
            cs.append(mix(tone, 0x9fae72, .55 * (.5 + .5 * math.sin(k * 1.1 + ph))) * .52 if y < 0 else _rgb(tone) * (.90 if s > .9 else 1.05 + .035 * math.sin(k * 1.7 + ph)))
    c = bm.verts.new(P((.05, .082, .03))); cs.append(mix(tone, 0xcdb68c, .45))
    for a, b in zip(rg, rg[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    for k in range(n): bm.faces.new((rg[-1][k], rg[-1][(k + 1) % n], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    if sum(f.normal.z for f in bm.faces) < 0:
        for f in bm.faces: f.normal_flip()
    from lib import _obj
    o = _obj(bm, np.array(cs)); o.name = o.data.name = f'path_stone_{i}'; o['aci'] = 100
    return o


# ---------------------------------------------------------------- çiçekler

GR, GR2, GOLD = 0x4fa648, 0x8fd35c, 0xffc62e


def disc(p, u, R, n, c0, c1, puff=.5, lift=.0, ph=0., notch=0., k=.85):
    """Yastık gibi kabarık görünen yassı yuvarlak (benek, göbek, minik çiçek): n üçgen; kabarıklık normalden gelir."""
    u = Vector(u).normalized(); t = u.cross(Vector((.2, .1, 1))).normalized(); v = u.cross(t); p = Vector(p)
    o = fan(p + u * lift, [p + (t * CO(ph + j * TAU / n) + v * SI(ph + j * TAU / n)) * R * (1 - notch * (j % 2)) for j in range(n)], c0, c1, u)
    return soften(o, lambda g: g - np.array(p - u * R * puff), k)


def petals(p, R, n, up, w=.5, c=0xffffff, core=GOLD, core_r=.36, lift=.10):
    """n yuvarlak taç yaprağı (yaprak başına 4 üçgen) + kabarık göbek (7 üçgen)."""
    u = Vector(up).normalized(); t = u.cross(Vector((.2, .1, 1))).normalized(); v = u.cross(t); p = Vector(p); ps = []
    for k in range(n):
        a = k * TAU / n; d = t * CO(a) + v * SI(a); s = u.cross(d); q = lambda x, y, h: p + d * R * x + s * R * w * y + u * R * h
        o = fan(q(.62, 0, lift * 1.5), [q(.14, 0, 0), q(.55, 1, lift), q(.94, .55, lift * .5), q(.94, -.55, lift * .5), q(.55, -1, lift)], c, [mix(c, 0xd9cbe0, .5), _rgb(c), _rgb(c), _rgb(c), _rgb(c)], u)
        ps.append(soften(o, lambda g: g - np.array(q(.55, 0, -.75)), .7))
    if core is not None: ps.append(disc(p + u * R * .10, u, R * core_r, 7, core, mix(core, 0xf08a1c, .55), .4, R * .16))
    return ps


def gleaf(a, r1, h, drop, w, r0=.012):
    o = frondlet(GR, GR2, a, r0, r1, h, drop, w, ts=(0, .5, .87, 1), prof=(.45, 1, .66, 0), thick=.26)
    return soften(o, lambda g: g + np.array((0, .15, 0)), .45)


def flower_0():
    """Papatya: iki baş, yuvarlak taç yaprakları."""
    ps = []
    for (x, z, h, R, up, n) in ((0, 0, .27, .135, (.1, 1, .35), 8), (.15, .05, .16, .10, (.5, 1, .3), 6)):
        ps += [stem(GR, [(x * .3, 0, z * .3), (x, h, z)], [.017, .013], 3)] + petals((x, h, z), R, n, up, .36 if n == 8 else .46)
    ps.append(gleaf(2.9, .16, .10, .03, .036))
    return join(ps, 'flower_0')


def flower_1():
    """Lale: üç loplu yumuşak kadeh, iki geniş yaprak."""
    ps = [stem(GR, [(0, 0, 0), (.015, .2, 0)], [.02, .017], 3)] + cup((.015, .185, 0), (.12, 1, .15), 1.12, 0xe9dcea, 0xffffff, 8)
    return join(ps + [gleaf(.5, .17, .24, .04, .05), gleaf(3.5, .15, .19, .04, .046)], 'flower_1')


def flower_2():
    """Çan çiçeği: yukarı bakan, ağzı beş loplu açılan iki iri çan."""
    ps = []
    for x, z, h, k, tl in ((-.03, 0, .20, 1.2, (.28, 0, .12)), (.1, .06, .1, 1.0, (.35, 0, -.45))):
        b = lathe(0xffffff, [(.018, 0), (.056, .05), (.112, .10)] if k > 1.1 else [(.03, .01), (.112, .10)], seg=10); g = coords(b); a = np.arctan2(g[:, 2], g[:, 0]); w = np.cos(a * 5) * (g[:, 1] > .08)
        set_coords(b, g * np.stack([1 + .17 * w, 1 + .06 * w, 1 + .17 * w], 1)); blend(b, 0xd2e8b6, lambda q: np.clip(1 - q[:, 1] * 24, 0, 1) * .8)
        f = fan((0, .045, 0), [pol(j * TAU / 10, .112 * (1.17 if j % 2 == 0 else .83), .1015 if j % 2 else .1055) for j in range(10)], 0xc9b2d8, 0xffffff, (0, 1, 0)); soften(f, lambda q: q * np.array((-.6, 0, -.6)) + np.array((0, .1, 0)), .8)
        q = [b, f, disc((0, .075, 0), (0, 1, 0), .026, 5, GOLD, 0xf2a01e, .4, .02)]
        ps += [place(o, (x, h, z), tl, k) for o in q]
        ps.append(stem(GR, [(x * .2, 0, z * .2), (x, h + .01, z)], [.018, .014], 3))
    return join(ps + [gleaf(2.4, .2, .12, .03, .046)], 'flower_2')


def flower_3():
    """Küme çiçeği: yeşil yastık üstünde minik yuvarlak çiçekler."""
    d = lathe(0x5cb452, [(.11, .0), (.155, .07), (.12, .15), (.0, .19)], seg=8); shade(d, lambda g: .72 + 1.5 * g[:, 1]); ps = [d]
    for k in range(9):
        a = k * 2.4; R = .15 * math.sqrt(k / 8.2); y = .225 - 2.9 * R * R; u = Vector((CO(a) * R * 6, 1, SI(a) * R * 6)).normalized()
        ps.append(disc(pol(a, R * 1.15, y), u, .064, 8, 0xffd35a, 0xffffff, .7, .012, k, .0))
    return join(ps, 'flower_3')


def grass_tuft():
    r = random.Random(3); ps = []
    for i in range(10):
        a = i * 2.4; h = r.uniform(.2, .36) * (1.1 if i < 3 else .9); L = .05 + .016 * i * r.uniform(.8, 1.1)
        c1 = mix(0xffffff, 0xf4ffd8, r.random())
        s = (-SI(a + .6), 0, CO(a + .6))
        o = blade(c1 * .74, c1, [pol(a, .02 + .006 * i, -.01), pol(a, .03 + L * .45, h * .62), pol(a, .03 + L * 1.25, h)], [.034, .036, 0], None, side=s)
        ps.append(soften(o, lambda g: g * np.array((1, 0, 1)) + np.array((0, .4, 0)), .9))
    return join(ps, 'grass_tuft')


# ---------------------------------------------------------------- mantar, kaya, bulut

def _shroom(x, z, s, c, lean, seg=16, dots=6, seed=0, sseg=9):
    r = random.Random(seed)
    st = lathe(0xfff0d8, [(.112, -.02), (.085, .10), (.064, .29)], seg=sseg)
    blend(st, 0xe2c79a, lambda g: np.clip(.12 - g[:, 1], 0, .14) * 5)
    cp = lathe(c, [(0, .478), (.105, .458), (.198, .388), (.246, .30), (.232, .255), (.06, .285)], seg=seg)
    shade(cp, lambda g: .80 + .95 * np.clip(g[:, 1] - .26, 0, .25))
    blend(cp, 0xffe3c2, lambda g: ((g[:, 1] < .29) & (np.hypot(g[:, 0], g[:, 2]) < .22)) * 1.)
    ps = [st, cp]
    for k in range(dots):
        # Benekler kabarık yastık: biri tepede, ötekiler iki boyda çevrede
        a = k * TAU / max(dots - 1, 1) + r.random() * .5; R = (.172 if k % 2 else .15) if k else .015
        y = (.412 if k % 2 else .432) if k else .479; q = (.040 if k % 2 == 0 else .060) if k else .062
        u = Vector((CO(a) * (.95 if k else 0), .95, SI(a) * (.95 if k else 0)))
        ps.append(disc(pol(a, R, y), u, q, 8 if q > .05 else 7, 0xfffaf0, 0xf6e6d4, .6, .02, r.random()))
    return [place(o, (x, 0, z), (lean[0], seed, lean[1]), s) for o in ps]


def mushroom_0():
    return join(_shroom(0, 0, 1.0, 0xf4574f, (.05, -.06), 18, 7, 1, 10) + _shroom(.25, .13, .56, 0xff6a5a, (.1, -.25), 13, 5, 2, 7), 'mushroom_0')


def mushroom_1():
    return join(_shroom(-.08, 0, .8, 0xffa04d, (0, .08), 14, 6, 3, 8) + _shroom(.17, .08, .6, 0xffb768, (.08, -.18), 11, 5, 4, 7) + _shroom(-.02, .22, .42, 0xff8f40, (.25, .05), 9, 3, 5, 6), 'mushroom_1')


def pebble(size, color, seg=12, pw=.74, seed=0., moss=True, rows=5, taper=.1):
    """Yastık gibi dolgun taş: küre ile küp arası yumuşak gövde, hafif yamuk; altı açık (toprağa gömülür)."""
    ph = [math.pi * (.0 + .70 * i / rows) for i in range(rows + 1)]
    o = lathe(color, [(math.sin(a), math.cos(a)) for a in ph], seg=seg)
    def f(g):
        g = np.sign(g) * np.abs(g) ** pw
        n = .07 * np.sin(g[:, 0] * 2.3 + seed) + .06 * np.sin(g[:, 2] * 2.9 + seed * 1.7 + 1) + .05 * np.sin(g[:, 1] * 3.1 + g[:, 0] * 1.4 + seed * 2.3)
        g = g * (1 + n)[:, None]; g[:, 0] += .13 * math.sin(seed * 3) * g[:, 1]; g[:, 1] += .10 * math.cos(seed * 2) * g[:, 0]
        g[:, [0, 2]] *= (1 - taper * g[:, 1:2])
        return g * np.array(size)
    deform(o, f)
    top = size[1]
    shade(o, lambda g: .80 + .24 * np.clip((g[:, 1] / top + .5) / 1.5, 0, 1) + .035 * np.sin(g[:, 0] * 8 + seed) * np.cos(g[:, 2] * 7))
    if moss: blend(o, 0x86b257, lambda g: np.clip((g[:, 1] / top - .74) * 3.2 + .35 * np.sin(g[:, 0] * 6 + seed) * np.cos(g[:, 2] * 7 + 1), 0, .85))
    return o


def rock(i):
    sets = [[(0, 0, .43, .40, .38, 1.0)], [(-.1, 0, .40, .42, .37, 2.2), (.38, .15, .22, .18, .20, 4.0)], [(0, 0, .52, .30, .38, 3.1), (-.44, .2, .19, .16, .17, .6), (.45, -.06, .23, .23, .21, 5.0)]][i]
    ps = []
    for j, (x, z, sx, sy, sz, sd) in enumerate(sets):
        o = pebble((sx, sy, sz), (0xe0d3c0, 0xd2c4b2, 0xe6dac6)[(i + j) % 3], 14 if i == 0 else 12 if j == 0 else 9, .88 if (i, j) == (1, 0) else .74, sd, j == 0, 5 if j == 0 else 4, .30 if (i, j) == (1, 0) else .12)
        blend(o, 0x86b257, lambda g: np.clip(-.12 * sy / .4 - g[:, 1] + .02, 0, .16) * 4.6)  # dibi çimene karışır
        ps.append(place(o, (x, sy * .60, z), (0, sd, 0)))
    return join(ps, f'rock_{i}')


def cloud(i):
    """Mat krem yumak: küreler kaynaşmış kütlenin normaliyle aydınlanır, aralarında çizgi kalmaz; altı düz ve lavanta."""
    bl = [[(0, .28, 0, 1.12), (1.2, .02, .12, .84), (-1.22, -.04, .05, .86), (.62, .72, -.25, .78), (2.0, -.2, .05, .5), (-2.0, -.22, .1, .52)],
          [(-.35, .34, 0, 1.08), (.85, .12, .1, .94), (-1.45, -.08, .1, .72), (1.85, -.14, 0, .62), (.3, .85, -.3, .7), (-.2, -.05, .6, .7)]][i]
    ps = []
    for k, (x, y, z, s) in enumerate(bl):
        o = ball(0xfffaf0, (x, y, z), (s, s * .92, s * .86), (k * .7, k * 1.3, 0), detail=2)
        ps.append(deform(o, lambda g: np.stack([g[:, 0], np.where(g[:, 1] < -.38, -.38 + (g[:, 1] + .38) * .22, g[:, 1]), g[:, 2]], 1)))
    core = fuse([ball(0xffffff, (x, y, z), (s, s * .92, s * .86)) for x, y, z, s in bl], .16, 8, 1500)
    o = join(ps, f'cloud_{i}'); soft_normals(o, core, .8); bpy.data.objects.remove(core)
    blend(o, 0xddd3ec, lambda g: np.clip((.35 - g[:, 1]) * 1.05, 0, .9))
    o['aci'] = 180
    return o


def build():
    wood = [fence_post(), fence_rail(), fence_white_post(), fence_white_rail()]
    stones = [path_stone(i) for i in range(4)]
    fl = [flower_0(), flower_1(), flower_2(), flower_3()]
    tuft, sh, ro, cl = grass_tuft(), [mushroom_0(), mushroom_1()], [rock(i) for i in range(3)], [cloud(i) for i in range(2)]
    for o in wood: ao([o], .3, .45, rays=18, ground='post' in o.name)
    for o in wood: o['aci'] = 62  # pah ve gövde yumuşak, çıta kenarı keskin
    for o in fl: place(o, scale=1.22)
    for o in fl: ao([o], .1, .3, rays=14, tint=(.6, .66, .55)); o['aci'] = 180
    for o in sh: ao([o], .3, .5, rays=18); o['aci'] = 80
    for o in ro: ao([o], .35, .5, rays=18); o['aci'] = 180
    return [*wood, *stones, *fl, tuft, *sh, *ro, *cl]


LIM = dict(fence=200, path=90, flower=130, grass=60, mushroom=500, rock=260, cloud=500)


def pose(objs):
    d = {o.name: o for o in objs}; out = []
    for o in objs:
        lim = LIM[o.name.split('_')[0]]
        if tris(o) > lim: print('SINIR', o.name, tris(o), '>', lim)
    def cp(n, pos, sc=1, ry=0):
        c = d[n].copy(); c.data = d[n].data.copy(); bpy.context.collection.objects.link(c); place(c, pos, (0, ry, 0), sc); out.append(c)
    for i in range(3):
        cp('fence_post', (-2.4 + i * 1.2, 0, -1.2)); cp('fence_white_post', (1.2 + i, 0, -1.2))
        if i < 2: cp('fence_rail', (-2.4 + i * 1.2, 0, -1.2), (1.2, 1, 1)); cp('fence_white_rail', (1.2 + i, 0, -1.2))
    for i in range(4): cp(f'path_stone_{i}', (-2.0 + i * 1.3, 0, .2 + .1 * (i % 2)), 1, i); cp(f'flower_{i}', (-1.8 + i * .6, 0, 1.2))
    for i in range(3): cp('grass_tuft', (.9 + i * .4, 0, 1.0 + .2 * (i % 2)), 1, i); cp(f'rock_{i}', (-2.0 + i * 1.2, 0, 2.1))
    for i in range(2): cp(f'mushroom_{i}', (1.7 + i * .8, 0, 2.0)); cp(f'cloud_{i}', (-2 + i * 4.4, .5, -3.6), .7)
    for o in objs: o.hide_render = True
    return out
