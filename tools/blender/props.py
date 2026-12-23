"""Küçük çevre parçaları: çit, patika taşı, çiçek, çimen öbeği, mantar, kaya, bulut. Hepsi y=0 zeminine oturur.

Çit: direk (x,0,z)'ye konur. Ray iki sırayı da içerir, direğin merkezinden başlar, +x yönünde 1 birimdir;
     direk aralığı neyse scale.x o yapılır (ahşap: 1.45, beyaz: 1.0 civarı), yön için y ekseninde döndürülür.
Patika taşı: yarıçapı ~.6 x .5, üstü y=.085; kenarı çimenin altına iner. Ölçek .9-1.1, serbest dönüş.
Çiçek: yaprak kısmı beyaz (üç kanal da > .8), sap yeşili ve sarı göbek kendi renginde. Boyarken yalnız beyaz köşeler boyanır.
Çimen öbeği: açık gri-beyaz, çimen rengiyle çarpılır. Bulut: ortası (0,0,0), eni ~4.6."""
from lib import *
from lib import _rgb
from crops import pol, TAU, CO, SI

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


def petals(p, R, n, up, w=.5, c=0xffffff, core=GOLD, core_r=.36, lift=.12, hump=.3):
    """n yuvarlak taç yaprağı (yaprak başına 3 üçgen) + kabarık göbek."""
    u = Vector(up).normalized(); t = u.cross(Vector((.2, .1, 1))).normalized(); v = u.cross(t); p = Vector(p); ps = []
    for k in range(n):
        a = k * TAU / n; d = t * CO(a) + v * SI(a); s = u.cross(d)
        b, l, r_, e = p + d * R * .12, p + d * R * .66 - s * R * w + u * R * lift, p + d * R * .66 + s * R * w + u * R * lift, p + d * R + u * R * lift * .5
        f_ = p + d * R + u * R * lift * .4
        ps.append(patch([[b], [l, r_], [f_ - s * R * w * .62, f_ + s * R * w * .62]], [[mix(c, 0xe6d9e6, .55)], [c, c], [c, c]], u))
    if core is not None: ps.append(lathe(core, [(1, 0), (0, .8)], seg=6))
    if core is not None:
        m = np.array(Vector((0, 1, 0)).rotation_difference(u).to_matrix()); o = ps[-1]
        blend(o, 0xf59a1c, lambda g: np.clip(1 - g[:, 1] * 2, 0, 1) * .6)
        set_coords(o, (coords(o) * R * core_r) @ m.T + np.array(p) + np.array(u) * R * .04)
    return ps


def flower_0():
    """Papatya: iki baş."""
    ps = []
    for (x, z, h, R, up) in ((0, 0, .27, .125, (.1, 1, .35)), (.13, .05, .17, .088, (.5, 1, .3))):
        ps += [stem(GR, [(x * .3, 0, z * .3), (x, h, z)], [.014, .011], 3)] + petals((x, h, z), R, 8 if R > .1 else 6, up, .3 if R > .1 else .4, lift=.1)
    for a in (2.6, 4.4): ps.append(blade(GR, GR2, [pol(a, .01, 0), pol(a, .08, .075), pol(a, .15, .06)], [.02, .034, 0], None))
    return join(ps, 'flower_0')


def flower_1():
    """Lale: dolgun kadeh, iki geniş yaprak."""
    seg = 6; ps = [stem(GR, [(0, 0, 0), (.015, .2, 0)], [.018, .015], 3)]
    rows = []; cs = []
    for y, R, zz in ((.19, .02, 0), (.225, .075, 0), (.30, .085, 0), (.385, .05, 1)):
        rows.append([pol(k * TAU / 12, R if not zz else (.062 if k % 2 == 0 else .058), y if not zz or k % 2 == 0 else .325) for k in range(13)] if zz else [pol(k * TAU / 6 + (TAU / 12 if y > .2 and 0 else 0), R, y) for k in range(7)])
        cs.append([mix(0xffffff, 0xe3d6e0, .8 if y < .2 else .25 if y < .28 else 0)] * len(rows[-1]))
    ps.append(patch(rows[:3], cs[:3], (0, 0, 1)))
    # taç yaprağı uçları: her biri bir üçgen + iç yüz
    ps.pop(); b = lathe(0xffffff, [(.018, .185), (.072, .22), (.086, .30)], seg=6)
    blend(b, 0xe3d6e0, lambda g: np.clip((.24 - g[:, 1]) * 12, 0, .8)); ps.append(b)
    for k in range(6):
        a0, a1 = k * TAU / 6, (k + 1) * TAU / 6; am = (a0 + a1) / 2; tipR = .05 if k % 2 else .062
        ps.append(patch([[pol(a0, .086, .30), pol(a1, .086, .30)], [pol(am, tipR, .395 if k % 2 == 0 else .38)]], [[0xffffff] * 2, [0xffffff]], pol(am, 1, .2), both=True))
    ps.append(fan((0, .27, 0), [pol(j * TAU / 6, .086, .30) for j in range(6)], 0xb9a6bd, 0xe9dbe6, (0, 1, 0)))
    for a, L in ((.5, .2), (3.4, .17)):
        ps.append(blade(GR, GR2, [pol(a, .015, 0), pol(a, .07, .12), pol(a, L * .8, .21), pol(a, L, .17)], [.03, .044, .034, 0], None, both=True))
    return join(ps, 'flower_1')


def flower_2():
    """Çan çiçeği: yukarı bakan, ağzı yıldız gibi açılan iki iri çan."""
    ps = []
    for x, z, h, k, tl in ((-.03, 0, .20, 1.15, (.28, 0, .12)), (.1, .06, .1, .95, (.35, 0, -.45))):
        b = lathe(0xffffff, [(.018, 0), (.054, .05), (.058, .1)], seg=5)
        blend(b, 0xd2e8b6, lambda g: np.clip(1 - g[:, 1] * 30, 0, 1) * .8)
        q = [b, fan((0, .05, 0), [pol(j * TAU / 5, .058, .1) for j in range(5)], 0xc9b2d8, 0xf6eaf6, (0, 1, 0)), spindle(GOLD, (0, .06, 0), (0, .135, 0), .016, 3, .7)]
        for j in range(5):
            a0, a1 = j * TAU / 5, (j + 1) * TAU / 5; am = (a0 + a1) / 2
            q.append(patch([[pol(a0, .058, .1), pol(a1, .058, .1)], [pol(am, .118, .118)]], [[0xffffff] * 2, [0xffffff]], (0, 1, 0), both=False))
        ps += [place(o, (x, h, z), tl, k) for o in q]
        ps.append(stem(GR, [(x * .2, 0, z * .2), (x, h + .01, z)], [.015, .012], 3))
    for a, L in ((2.4, .19), (4.5, .17)):
        ps.append(blade(GR, GR2, [pol(a, .015, 0), pol(a, .07, .1), pol(a, L, .1)], [.03, .046, 0], None, both=False))
    return join(ps, 'flower_2')


def flower_3():
    """Küme çiçeği: yeşil yastık üstünde dokuz minik çiçek."""
    d = lathe(0x5fae4a, [(.13, .03), (.12, .13), (.0, .19)], seg=6); shade(d, lambda g: .75 + 1.4 * g[:, 1]); ps = [d]
    for k in range(9):
        a = k * 2.4; R = .155 * math.sqrt(k / 8.6); y = .245 - 2.6 * R * R; u = Vector((CO(a) * R * 5, 1, SI(a) * R * 5)).normalized()
        t = u.cross(Vector((.2, .1, 1))).normalized(); v = u.cross(t); p = pol(a, R * 1.12, y); s = .058
        o = [p + (t * CO(j * TAU / 5 + k) + v * SI(j * TAU / 5 + k)) * s for j in range(5)]
        ps.append(fan(p + u * .012, o, 0xffd75a, 0xffffff, u))
    for a in (1.0, 3.1, 5.2): ps.append(blade(GR, GR2, [pol(a, .06, .02), pol(a, .15, .085), pol(a, .22, .05)], [.03, .05, 0], None, both=False))
    return join(ps, 'flower_3')


def grass_tuft():
    r = random.Random(3); ps = []
    for i in range(10):
        a = i * 2.4; h = r.uniform(.2, .36) * (1.1 if i < 3 else .9); L = .05 + .016 * i * r.uniform(.8, 1.1)
        c1 = mix(0xffffff, 0xf4ffd8, r.random())
        s = (-SI(a + .6), 0, CO(a + .6))
        ps.append(blade(c1 * .62, c1, [pol(a, .02 + .006 * i, -.01), pol(a, .03 + L * .45, h * .62), pol(a, .03 + L * 1.25, h)], [.022, .021, 0], None, side=s))
    return join(ps, 'grass_tuft')


# ---------------------------------------------------------------- mantar, kaya, bulut

def _shroom(x, z, s, c, lean, seg=12, dots=5, seed=0):
    r = random.Random(seed)
    st = lathe(0xfff0d8, [(.105, -.02), (.085, .08), (.062, .2), (.075, .3)], seg=max(7, seg - 4))
    blend(st, 0xe2c79a, lambda g: np.clip(.12 - g[:, 1], 0, .14) * 5)
    cp = lathe(c, [(0, .475), (.1, .46), (.19, .395), (.243, .30), (.238, .262), (.20, .25), (.06, .285)], seg=seg)
    shade(cp, lambda g: .8 + .9 * np.clip(g[:, 1] - .26, 0, .25))
    blend(cp, 0xffe3c2, lambda g: ((g[:, 1] < .29) & (np.hypot(g[:, 0], g[:, 2]) < .22)) * 1.)
    ps = [st, cp]
    for k in range(dots):
        a = k * TAU / max(dots - 1, 1) + r.random() * .5; R = .165 if k else .02
        y = (.418 if k else .478); q = .045 if k % 2 else .058
        u = Vector((CO(a) * (1.0 if k else 0), .95, SI(a) * (1.0 if k else 0))).normalized()
        t = u.cross(Vector((.2, .1, 1))).normalized(); v = u.cross(t); p = pol(a, R, y)
        ps.append(fan(p + u * .02, [p + (t * CO(j * TAU / 7) + v * SI(j * TAU / 7)) * q - u * .004 for j in range(7)], 0xfff8ec, 0xf3e4d2, u))
    return [place(o, (x, 0, z), (lean[0], seed, lean[1]), s) for o in ps]


def mushroom_0():
    o = join(_shroom(0, 0, 1.0, 0xf4574f, (.05, -.06), 14, 6, 1) + _shroom(.24, .13, .55, 0xff6a5a, (.1, -.25), 10, 4, 2), 'mushroom_0'); return o


def mushroom_1():
    return join(_shroom(-.08, 0, .8, 0xffa04d, (0, .08), 12, 5, 3) + _shroom(.16, .08, .6, 0xffb768, (.08, -.18), 10, 4, 4) + _shroom(-.02, .22, .42, 0xff8f40, (.25, .05), 9, 3, 5), 'mushroom_1')


def boulder(r, size, color, n=11, bevel=.075, moss=True):
    """Yontulmuş yüzlü, köşeleri aşınmış kaya: rastgele noktaların dış kabuğu, pahlanır."""
    from lib import _obj
    bm = bmesh.new(); pts = []
    for k in range(n):  # küreye yayılmış noktalar: yüzler iri ve düzenli çıkar
        y = 1 - 2 * (k + .5) / n; q = math.sqrt(max(1 - y * y, 0)); a = k * 2.4 + r.uniform(-.35, .35)
        v = Vector((q * CO(a), y, q * SI(a))) * r.uniform(.88, 1.1)
        m = max(abs(v.x), abs(v.y), abs(v.z)); v *= .72 + .28 / m  # hafif küpe yaklaştır
        pts.append(bm.verts.new((v.x, v.y, v.z)))
    bmesh.ops.convex_hull(bm, input=bm.verts[:])
    bmesh.ops.dissolve_limit(bm, angle_limit=.32, verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, profile=.6, affect='EDGES')
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for v in bm.verts: v.co = P((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(bm, color)
    nr = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', nr); up = nr.reshape(-1, 3)[:, 2]
    shade(o, lambda g: .74 + .38 * np.clip(up, -.4, 1) + .05 * np.sin(g[:, 0] * 9 + g[:, 2] * 7))
    if moss: blend(o, 0x86b84e, lambda g: np.clip((up - .72) * 5 + .7 * np.sin(g[:, 0] * 5 + 1) * np.cos(g[:, 2] * 6), 0, .9) * (up > .55))
    return o


def rock(i):
    r = random.Random((71, 72, 77)[i])
    sets = [[(0, 0, .42, .36, .38)], [(-.1, 0, .38, .46, .34), (.36, .14, .2, .18, .19)], [(0, 0, .54, .27, .38), (-.42, .2, .17, .14, .16), (.44, -.08, .22, .22, .2)]][i]
    ps = []
    for j, (x, z, sx, sy, sz) in enumerate(sets):
        o = boulder(r, (sx, sy, sz), (0xb9b3ac, 0xaea8a4, 0xc4bcae)[(i + j) % 3], 14 if j == 0 else 9, .085 if j == 0 else .1, j == 0)
        ps.append(place(o, (x, sy * .62, z), (0, r.random() * 6, 0)))
    return join(ps, f'rock_{i}')


def cloud(i):
    """Üst üste binen yumak yumak küreler, altı düz ve mavimsi."""
    bl = [[(0, .28, 0, 1.12), (1.2, .02, .12, .84), (-1.22, -.04, .05, .86), (.62, .72, -.25, .78), (2.0, -.2, .05, .5), (-2.0, -.22, .1, .52)],
          [(-.35, .34, 0, 1.08), (.85, .12, .1, .94), (-1.45, -.08, .1, .72), (1.85, -.14, 0, .62), (.3, .85, -.3, .7), (-.2, -.05, .6, .7)]][i]
    ps = []
    for k, (x, y, z, s) in enumerate(bl):
        o = ball(0xffffff, (x, y, z), (s, s * .92, s * .86), (k * .7, k * 1.3, 0), detail=2)
        ps.append(deform(o, lambda g: np.stack([g[:, 0], np.where(g[:, 1] < -.38, -.38 + (g[:, 1] + .38) * .22, g[:, 1]), g[:, 2]], 1)))
        blend(o, 0xbcd8f4, lambda g: np.clip((y - s * .1 - g[:, 1]) / s * .75, 0, .75))
    o = join(ps, f'cloud_{i}')
    blend(o, 0xa9cbee, lambda g: np.clip((-.12 - g[:, 1]) * 2.2, 0, .6))
    o['aci'] = 180
    return o


def build():
    wood = [fence_post(), fence_rail(), fence_white_post(), fence_white_rail()]
    stones = [path_stone(i) for i in range(4)]
    fl = [flower_0(), flower_1(), flower_2(), flower_3()]
    tuft, sh, ro, cl = grass_tuft(), [mushroom_0(), mushroom_1()], [rock(i) for i in range(3)], [cloud(i) for i in range(2)]
    for o in wood: ao([o], .3, .45, rays=18, ground='post' in o.name)
    for o in fl: place(o, scale=1.22)
    for o in fl: ao([o], .1, .3, rays=14, tint=(.6, .66, .55)); o['aci'] = 70
    for o in sh: ao([o], .3, .5, rays=18); o['aci'] = 60
    for o in ro: ao([o], .35, .55, rays=18); o['aci'] = 28
    return [*wood, *stones, *fl, tuft, *sh, *ro, *cl]


LIM = dict(fence=200, path=90, flower=90, grass=60, mushroom=600, rock=320, cloud=500)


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
