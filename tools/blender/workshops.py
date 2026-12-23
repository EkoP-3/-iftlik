"""Atölyeler: boş arsa, değirmen + kanat, fırın, peynirhane + yayık çubuğu, reçelhane + tencere kapağı.
Yerler src/world/factories.ts ile aynı: orijin binanın ortası, y=0, önü +z. Kamera arkasını görmediği için binaların arka yüzleri silinmiştir (`cull`): döndürülmez.

  Yazı düzlemi (ölçek .6; boş tahtası modelde):  değirmen (1.50, .92, 2.10; yerde, kapının sağında)  fırın (0, 2.30, 1.90)  peynirhane (0, 1.70, 1.40)  reçelhane (0, 1.98, 1.66)
     arsa: (0, 1.0, 1.9 x arsa ölçeği), ölçek .62.
  Hareketli parça:  ws_mill_sails orijin göbek -> (0, 3.35, 1.85), z ekseninde döner (önde kalması için z değişmesin)
     ws_creamery_dasher orijin kapağın üstü -> (1.72, .92, .85), yukarı .14 hoplar    ws_jam_lid orijin kapağın altı -> (1.92, 1.12, .75)
  Duman çıkışı:  fırın (1.1, 4.62, -.6)  peynirhane (.72, 3.92, -.55)  reçelhane (1.92, 1.25, .75)
  Çarpışma: eski daireler yeter; eklenecekler (binaya göre x, z, r):  değirmen (-1.45, 1.25, .42) ve tabela (1.50, 1.95, .55)  fırın (-2.05, .85, .45)  peynirhane (1.15, 1.62, .34)  reçelhane (-.02, 1.55, 0) yok
  Üstteki balon (top): değirmen 5.6, fırın 4.6, peynirhane 4.6, reçelhane 4.7."""
from kit import *
from lib import _rgb

PLASTER, PLASTER_L, DIRT = 0xfff0d8, 0xfff6e6, 0xe2c79a


def board_(y, z, w=1.52, h=.56, rim=OAK_L, c=OAK_D, rot=0.):
    """Tabela: boş tahta, önü z-.03'te."""
    return [plank(rim, (0, y, z - .10), (w, h, .07), (rot, 0, 0), 1, .035, 2, tip=0), plank(c, (0, y, z - .065), (w - .12, h - .12, .05), (rot, 0, 0), 4, .02, tip=.2)]


# ---------------------------------------------------------------- arsa

def lot():
    from coop import soil_patch
    ps = [soil_patch(2.60, 2.35, 0xcfa06c, 0xbd8c5a, 4, 32)]; r = random.Random(9)
    for i in range(9):
        a = TAU * (i + .5) / 9 + .35
        if abs(a - TAU / 4) < .35: continue
        p = pol(a, 1, 0); x, z = p[0] * 2.32, p[2] * 2.06; ps.append(post(OAK_L, x, z, -.02, .52 + r.uniform(-.05, .05), .065, r.uniform(-.06, .06), 7)); ps.append(lathe((0xff8f7e, 0x6fb7e8, 0xffd45c)[i % 3], [(.076, .38), (.084, .40), (.084, .46), (.076, .48)], (x, 0, z), seg=7))
    # Temel çukuru: dizili taşlar
    ps += stones_line([(-1.25, .0, -1.0), (1.15, .0, -1.0), (1.15, 0, .15)], 11, (.18, .13, .15), 3)
    # Kalas yığını, taş yığını, el arabası
    for i in range(8):
        k = (0, 0, 0, 0, 1, 1, 1, 2)[i]; q = (-.36, -.12, .12, .36, -.24, 0, .24, .06)[i]
        ps.append(plank((OAK_L, OAK, 0xf0c890)[i % 3], (-.62 + .04 * math.sin(i * 3), .13 + k * .125, -.12 + q), (1.55 - .1 * k, .115, .225), (0, .25 + .04 * math.sin(i * 2.7), 0), i, .022))
    for x in (-1.1, -.15): ps.append(plank(OAK_D, (x, .055, -.12), (.13, .08, 1.0), (0, .25, 0), x, .02))
    for i, (x, y, z, s) in enumerate([(.72, .13, .75, 1), (1.05, .12, .55, .9), (.98, .11, .92, .8), (.88, .32, .72, .85)]): ps.append(stone_((x, y, z), (.22 * s, .17 * s, .20 * s), i * 1.9 + .3, seg=10))
    ps += at(barrow(), (-1.35, .03, 1.05), (0, .55, 0)); ps += at(bucket(.15, .26, 0x7fb6d9), (.35, .03, 1.15)); ps += at(shovel(1.25), (.62, .12, -.55), (.25, .4, .3))
    # Tabela (yazı düzlemi z=1.9)
    ps += [post(TIMBER, s * .58, 1.78, 0, 1.22, .07, seg=8) for s in (-1, 1)] + board_(1.0, 1.9, 1.86, .66)
    ps += posy((-.72, 0, 1.92), (0xffffff, 0xffd45c), 4, .16, .066, 3); ps += posy((.78, 0, 1.95), (0xff9ec7, 0xffffff), 4, .16, .066, 5)
    o = join(ps, 'ws_lot'); o['aci'] = 55; ao([o], .5, .55, rays=18); return cull(o, small=.012)


def barrow():
    """El arabası: içi toprak dolu."""
    t = box(0x6fb7a5, (0, .42, 0), (.56, .28, .72), bevel=.04, seg=1); deform(t, lambda g: np.stack([g[:, 0] * (1 + .5 * (g[:, 1] - .42)), g[:, 1], g[:, 2] * (1 + .4 * (g[:, 1] - .42))], 1)); ps = [t]
    m = lathe(0x9c6640, [(.30, .52), (.26, .58), (.16, .66), (.0, .69)], seg=16); deform(m, lambda g: np.stack([np.sign(g[:, 0]) * np.abs(g[:, 0] / .30) ** .6 * .27, g[:, 1] + .015 * np.sin(g[:, 0] * 30 + g[:, 2] * 23), np.sign(g[:, 2]) * np.abs(g[:, 2] / .30) ** .6 * .355], 1)); shade(m, lambda g: .92 + .8 * (g[:, 1] - .52)); ps.append(m)
    ps += [ring(0x6b4a3a, (0, .17, .50), .13, .042, (0, 0, math.pi / 2), seg=12, tube=5), cyl(BRASS, (0, .17, .50), .05, .10, (0, 0, math.pi / 2), bevel=.01, seg=7)]
    for s in (-1, 1): ps += [stem(OAK_D, [(s * .09, .17, .52), (s * .22, .30, .0), (s * .27, .50, -.75)], .032, 5, True), stem(OAK_D, [(s * .22, .30, -.18), (s * .24, .0, -.26)], .03, 5)]
    return ps


# ---------------------------------------------------------------- değirmen

PLUM, PLUM_D = 0xa77bc4, 0x9c6fa8
MR = lambda y: 1.58 - .50 * min(max(y, 0), 3.4) / 3.4 + .10 * math.exp(-max(y, 0) / .25)


def mill():
    ps = []; r = random.Random(4)
    w = lathe(PLASTER, [(MR(y), y) for y in np.linspace(0, 3.4, 9)] + [(0, 3.4)], seg=36); blend(w, 0xcdb894, lambda g: np.clip((1.28 + .22 * np.sin(np.arctan2(g[:, 0], g[:, 2]) * 3.2 + .6) - g[:, 1]) * 9, 0, 1) * .85); shade(w, lambda g: .94 + .025 * g[:, 1]); ps.append(w)
    F = cylF(MR); edge = lambda a: 1.28 + .22 * math.sin(a / MR(1.0) * 3.2 + .6)
    door = lambda a, b: abs(a) < .66 and b < 1.62
    ps += pillows(F, courses(-2.35, 2.35, .02, 1.52, .36, .21, 3, .3, lambda a, b: b > edge(a) or door(a, b)), STONES + (0xcdbba6,), 2, .055)
    ps += pillows(F, [(a, a + .24, b, b + .12) for a, b in ((-1.15, 2.62), (-.98, 2.75), (-1.20, 2.76), (1.20, 2.95), (1.02, 2.83), (1.35, 1.90), (1.50, 2.03))], (0xdba67c, 0xd0946a), 5, .04, .2)
    # Kapı: yuvarlak duvara oturan taş kemer
    ps += at(door_(.94, 1.42, n=5, frame=None), (0, .06, MR(.7) + .02))
    for k in range(9):
        a = math.pi * (k + .5) / 9; ps.append(stone_((.60 * math.cos(a), 1.00 + .60 * math.sin(a), MR(1.0) + .04), (.115, .13, .15), k * 1.3, 0xe3d6c2 if k == 4 else None, 8, 3, ry=.01))
    for s in (-1, 1):
        for k in range(3): ps.append(stone_((s * .61, .15 + k * .29, MR(.4) + .02), (.13 + .02 * (k % 2), .15, .15), k * 2.1 + s, None, 8, 3, ry=.01))
    ps += [stone_((.02, .03, 1.86), (.62, .10, .30), .4, 0xe3d6c2, 13), stone_((-.10, .0, 2.24), (.42, .07, .22), 2.2, 0xd8cbb8, 11)]
    # Balkon: tahta döşeme, payandalar, korkuluk; tabela ortada
    yb, Rb = 1.84, 1.70
    ps += [lathe(OAK_D, [(1.2, yb - .10), (Rb, yb - .10), (Rb + .03, yb - .05), (Rb + .03, yb)], seg=32), lathe(OAK, [(Rb + .03, yb), (1.2, yb + .005)], seg=32)]
    for k in range(9):
        a = -1.9 + k * 3.8 / 8; x, z = math.sin(a), math.cos(a)
        if abs(a) > .2: ps.append(beam(TIMBER, [(x * (MR(1.4) - .02), 1.38, z * (MR(1.4) - .02)), (x * 1.58, yb - .10, z * 1.58)], .09, .09, (z, 0, -x)))
        ps.append(lathe(OAK, [(.05, 0), (.036, .15), (.05, .30), (.0, .44)], (x * (Rb - .06), yb, z * (Rb - .06)), seg=6))
        if k < 8: a2 = -1.9 + (k + .5) * 3.8 / 8; ps.append(lathe(OAK_L, [(.034, 0), (.026, .15), (.034, .32)], (math.sin(a2) * (Rb - .06), yb, math.cos(a2) * (Rb - .06)), seg=5))
    ps.append(stem(OAK_D, [(math.sin(a) * (Rb - .06), yb + .37, math.cos(a) * (Rb - .06)) for a in np.linspace(-1.95, 1.95, 19)], .05, 6, True))
    for q in (-1, 0, 1): ps += at(flower_box(.62 if q == 0 else .50, (0xc9a7ff, 0xfff6e6, 0xffd45c), 4 + q, OAK_D, 5 if q == 0 else 4), (math.sin(q * .86) * (Rb - .02), yb + .36, math.cos(q * .86) * (Rb - .02)), (0, q * .86, 0))
    # Tabela yerde, kapının sağında (balkonda kanatların arkasında kalıyordu): iki direk, boş tahta, tepesinde başak
    ps += at(board_(.92, 2.10, 1.50, .54), (1.50, 0, 0))
    for x in (.92, 2.08): ps += [post(OAK_D, x, 1.95, -.05, 1.24, .058, seg=8), ball(PLASTER_L, (x, 1.28, 1.95), .078, detail=2), stone_((x, .02, 1.97), (.15, .09, .13), x * 3, None, 8, 3, ry=.01)]
    for s in (-1, 1):
        for k in range(3): q = Vector((1.50 + s * (.05 + .10 * k), 1.20 + .035 * k, 2.03)); ps.append(spindle(0xffc53a, q, q + Vector((s * .17, .10 - .02 * k, .01)), .042, 4, .5, 0xffe08a))
    ps += [ball(0xffe08a, (1.50, 1.215, 2.04), .055, detail=1)] + posy((1.30, 0, 2.06), (0xc9a7ff, 0xfff6e6, 0xffd45c), 6, .20, .068, 8) + ivy([(2.08, .05, 2.02), (2.05, .45, 2.03), (2.11, .85, 2.02)], 7, .11, 5, (0, .2, 1))
    # Pencereler
    for th, y in ((-.62, 2.42), (.62, 2.42)): ps += on_cyl(window_('arch', .36, .52, frame=OAK, sill=OAK_D), MR, th, y, .03)
    for th in (-1.02, 1.02): ps += on_cyl(window_('round', .34, frame=OAK), MR, th, 1.0, .06)
    # Külah: kalın saçaklı mürdüm kiremit
    C = [(.03, 1.98), (.30, 1.58), (.62, 1.08), (.98, .60), (1.34, .24), (1.66, .0)]; F = coneF(C, 0, 0, 3.18, (.10, -.06), .03, 4)
    ps += shingles(F, 7, lambda j: (6, 9, 12, 15, 18, 20, 21)[j], PLUM, PLUM_D, 5, closed=True, lift=.035, thick=.055)
    ps += [lathe(PLUM_D, [(0, 5.0), (.28, 4.68), (.60, 4.18), (.96, 3.72), (1.32, 3.36), (1.60, 3.14)], seg=24), lathe(OAK_L, [(1.64, 3.14), (1.60, 3.05), (.9, 3.14)], seg=32)]
    # Tepe: altın başak
    top = F(0, 0) + Vector((-.03, 0, 0)); ps.append(lathe(PLASTER_L, [(.14, -.12), (.12, .02), (.05, .08), (.08, .14), (0, .19)], top, seg=9)); ps.append(stem(0xe0a83e, [top + Vector((0, .1, 0)), top + Vector((.01, .55, 0))], .022, 4))
    for k in range(3):
        for s in (-1, 1): q = top + Vector((.008, .26 + k * .11, 0)); ps.append(spindle(0xffc53a, q, q + Vector((s * .13, .15, 0)), .05, 4, .5, 0xffe08a))
    ps.append(spindle(0xffc53a, top + Vector((.01, .54, 0)), top + Vector((.01, .74, 0)), .05, 4, .5, 0xffe08a))
    # Mil yatağı: küçük çatılı kutu
    ps += [box(OAK, (0, 3.33, 1.26), (.62, .60, .66), bevel=.05, seg=1), cyl(OAK_D, (0, 3.35, 1.62), .19, .22, (math.pi / 2, 0, 0), bevel=.03, seg=12)]
    for s in (-1, 1):
        G = gableF(.92, .52, 3.92, .34, s, .1, .02, 0, 1.24, 'z', 0); ps += shingles(G, 2, 3, PLUM, PLUM_D, 7 + s, lift=.022, thick=.035); ps += slab(G, 0xc79a72, .05, 3, 2, edge=OAK_L, deck=PLUM_D); ps.append(beam(PLASTER_L, [G(1, t) + Vector((0, -.02, .03)) for t in (0, 1.04)], .06, .11, (0, 0, 1)))
    ps += ridge([(0, 3.95, 1.72), (0, 3.95, 1.3), (0, 3.95, .95)], PLASTER_L, .06, 6)
    # Kümeler: sağda un çuvalları, solda değirmen taşı ve başak demeti
    ps += at(sack(0xfff0d8, 0xf2c14e, seed=1, tie=PLUM_D), (1.52, 0, 1.00), (0, .5, 0), 1.10); ps += at(sack(0xf6e4c6, 0xf2c14e, seed=2, tie=PLUM_D), (1.96, 0, .48), (0, 1.0, 0), .98); ps += at(sack(0xfff6e6, 0xf2c14e, seed=3, tie=PLUM_D), (2.06, 0, 1.12), (0, .2, .1), .72)
    ms = [lathe(0xd8cbb8, [(.09, -.09), (.40, -.09), (.45, -.05), (.45, .05), (.40, .09), (.09, .09), (.09, -.09)], seg=20)] + [brick(0xa89a86, pol(k * TAU / 6, .25, .092), (.26, .012, .035), (0, -k * TAU / 6, 0)) for k in range(6)]
    ps += at(at(ms, rot=(math.pi / 2 - .30, 0, 0)), (-1.42, .43, 1.28), (0, -.62, 0))
    ps += at(wheat_sheaf(.95, 8), (-1.86, 0, .84), (0, .3, .12)); ps += posy((-1.02, 0, 1.72), (0xc9a7ff, 0xfff6e6), 5, .19, .07, 3); ps += posy((1.02, 0, 1.66), (0xffd45c, 0xfff6e6), 4, .17, .07, 6)
    o = join(ps, 'ws_mill'); footing(o, .4, DIRT, .35, .1); o['aci'] = 55; ao([o], 1.2, .62, rays=20); return cull(o, small=.02)


def sails():
    """Kalın çıtalı, kumaş gergili dört kanat."""
    ps = []
    for k in range(4):
        a = [beam(OAK_D, [(.05, 0, 0), (1.1, 0, .0), (2.24, 0, -.02)], .13, .15, (0, 1, 0))]
        X = np.linspace(.50, 2.14, 6)
        rows = [[(x, .06 + .60 * v, -.035 + .05 * math.sin(math.pi * v) * (.6 + .4 * math.sin(i * 1.9))) for i, x in enumerate(X)] for v in (0, .34, .67, 1)]
        cc = [[_rgb(0xfff0cf) * (.93 + .07 * math.sin(i * 1.7 + j)) for i in range(6)] for j in range(4)]
        # Renk sınırı keskin olsun: iki ayrı parça
        a.append(patch([q[:5] for q in rows], [[_rgb(0xfff0cf) * (1.0 + .04 * math.sin(i * 1.7 + j)) for i in range(5)] for j in range(4)], (0, 0, 1), both=True)); a.append(patch([q[4:] for q in rows], [[_rgb(0xc48ae6) * (.96 + .06 * j / 3)] * 2 for j in range(4)], (0, 0, 1), both=True))
        for i, x in enumerate(X): a.append(beam(OAK, [(x, -.05, .035), (x, .70, .035)], .075, .05, (1, 0, 0)))
        for y in (.36, .66): a.append(beam(OAK_L, [(.44, y, .075), (1.3, y + .012, .08), (2.20, y, .075)], .07, .045, (0, 1, 0)))
        ps += at(a, rot=(0, 0, k * math.pi / 2))
    ps += [lathe(OAK_D, [(0, -.12), (.26, -.12), (.30, -.05), (.30, .08), (.24, .15), (0, .15)], rot=(math.pi / 2, 0, 0), seg=16), lathe(BRASS, [(.15, .14), (.15, .19), (.09, .25), (0, .27)], rot=(math.pi / 2, 0, 0), seg=12)]
    o = join(ps, 'ws_mill_sails'); o['aci'] = 50; ao([o], .3, .4, rays=16, ground=False); return o


# ---------------------------------------------------------------- fırın

CRUST, CRUST_D, BRICK, BRICK_D = 0xe9b06a, 0xc9854f, 0xf0a070, 0xd98656


def bread_roof():
    """İmza: kocaman kızarmış somun; dört kertik, un serpintisi ve susam. Köşe sütunları kertik kenarlarına oturur (testere dişi olmaz)."""
    X, Dp, H, Y, nv = 2.16, 1.80, 1.46, 2.42, 21; CUT = (-1.26, -.43, .40, 1.23); Q = (-1.6, -1.08, -.92, -.5, 0, .5, .92, 1.08, 1.6)
    cols = [(None, u) for u in (-1, -.985, -.94, -.86, -.76)]
    for i, c in enumerate(CUT):
        cols += [(c, q) for q in Q]
        if i < 3: cols.append((None, (c + CUT[i + 1]) / 2 / X))
    cols += [(None, u) for u in (.76, .86, .94, .985, 1)]; bm = bmesh.new(); vs = []; cs = []
    for j in range(nv):
        v = math.pi * j / (nv - 1); row = []; cz = math.copysign(abs(math.cos(v)) ** .82, math.cos(v)); s = math.sin(v)
        for c, q in cols:
            lens = max(0, 1 - (cz * 1.24) ** 2) ** .6; g = lip = 0
            if c is None: x = q * X; x += .26 * cz * max(0, 1 - (x / X) ** 4)
            else:
                x = c + q * (.045 + .155 * lens) + .26 * cz * (1 - (c / X) ** 4); aq = abs(q)
                if lens > 0: g = max(0, 1 - aq ** 2.4) * min(1, lens * 1.8); lip = {1.08: 1, .92: .55, 1.6: .30}.get(aq, 0) * min(1, lens * 1.8)
            u = max(-1, min(1, x / X)); e = max(0, 1 - abs(u) ** 3.2) ** .42; k = .86 + .14 * math.cos(u * 2.4)
            p = Vector((u * X, H * (.25 + .75 * e) * k * s ** .80 * (e > 0) + .05 * math.sin(u * 5 + 1) * s, Dp * e * cz)); n = Vector((p.x * .12, p.y + .3, p.z * .5)).normalized(); p += n * (.085 * lip - .075 * g)
            crust = mix(CRUST, CRUST_D, min(1, max(0, .12 + .95 * s ** 1.6 + .12 * math.sin(p.x * 4 + p.z * 3)))) * (.88 + .15 * s); w = 1. if g > .05 else 0.
            row.append(bm.verts.new(P(p + Vector((0, Y, 0))))); cs.append(crust * (1 - w) * (1 + .12 * lip) + mix(0xffefca, 0xf9d798, abs(q) if w else 0) * w)
        vs.append(row)
    for a, b in zip(vs, vs[1:]):
        for i in range(len(cols) - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    if sum(f.normal.z for f in bm.faces) < 0:
        for f in bm.faces: f.normal_flip()
    from lib import _obj
    o = _obj(bm, np.array(cs)); ps = [o]; r = random.Random(8)
    tree = BVHTree.FromPolygons([v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons])
    soften(o, lambda g: np.stack([g[:, 0] * .35, g[:, 1] - Y + .35, g[:, 2] * .75], 1), .45)
    for i in range(60):
        x, z = r.uniform(-1.9, 1.9), r.uniform(-1.2, 1.62); h = tree.ray_cast(P((x, 6, z)), Vector((0, 0, -1)))
        if h[0] is None or h[1].z < .35 or min(abs(x - c - .26 * z / Dp) for c in CUT) < .27: continue
        q = Vector((h[0].x, h[0].z, -h[0].y)); m = Vector((h[1].x, h[1].z, -h[1].y)); a = r.random() * TAU; d = Vector((CO(a), 0, SI(a))); d = (d - m * d.dot(m)).normalized() * .055; ps.append(spindle(0xfff0c8, q - d + m * .02, q + d + m * .02, .028, 4, .4))
    return ps


def oven():
    """Ön yüzde kubbeli fırın ağzı: taş kemer, içeride kor ve ekmekler, önünde raf."""
    ps = []; r = .46
    o = arch_pts(2 * r, .80, 8); ps.append(fan((0, .22, 0), [(x, y, 0) for x, y in o], 0xffd35a, [mix(0xff8a2b, 0x8a3a22, min(1, y / .7)) for x, y in o], (0, 0, 1)))
    for k in range(9): a = math.pi * (k + .5) / 9; ps.append(stone_(((r + .10) * math.cos(a), .80 - r + (r + .10) * math.sin(a), .07), (.115, .12, .15), k * 1.7, 0xe3d6c2 if k == 4 else None, 8, 3, ry=.01))
    for s in (-1, 1):
        for k in range(1): ps.append(stone_((s * (r + .10), .16, .07), (.125, .16, .15), s + 3, None, 8, 3, ry=.01))
    for i, (x, h) in enumerate([(-.24, .24), (-.08, .36), (.10, .30), (.26, .20)]): ps.append(spindle(0xff9a3c, (x, .02, .03), (x + .03, h, .04), .075, 5, .3, 0xffe27a))
    ps += [box(0xd8cbb8, (0, -.06, .22), (1.30, .13, .44), bevel=.04, seg=1)]
    for i, (x, z, a) in enumerate([(-.30, .24, .3), (.08, .28, -.2), (.42, .22, .5)]): ps += at(loaf(L=.34, r=.105), (x, .0, z), (0, a, 0))
    return ps


def pretzel(s=1.0, c=0xc9854f):
    pts = [(-.16, -.26, 0), (.05, -.10, .02), (.26, .08, 0), (.24, .27, 0), (.06, .26, 0), (0, .12, 0), (-.06, .26, 0), (-.24, .27, 0), (-.26, .08, 0), (-.05, -.10, -.02), (.16, -.26, 0)]
    pts = [(x, y, z) for x, y, z in [(-.20, -.02, .04), (-.08, -.20, .05), (.10, -.24, .02), (.27, -.06, 0), (.24, .18, 0), (.08, .20, 0), (0, .02, .0), (-.08, .20, .0), (-.24, .18, 0), (-.27, -.06, 0), (-.10, -.24, -.02), (.08, -.20, -.05), (.20, -.02, -.04)]]
    o = tube(c, pts, .05, 6); blend(o, CRUST, lambda g: np.clip(g[:, 2] * 12, 0, .5)); return at([o] + [ball(0xfff6e6, (x, y, .055), .018, detail=0) for x, y in ((-.25, .06), (.25, .06), (-.16, .20), (.16, .20), (0, -.22))], scale=s)


def bakery():
    ps = []; w, d, h = 1.78, 1.46, 2.36
    ps.append(box(0xc98a66, (0, h / 2, 0), (2 * w - .05, h, 2 * d - .05), bevel=.16, seg=2))
    Fz = lambda a, b, q: Vector((a, b, d - .02 + q)); dx, ox = -.86, .86
    skip = lambda a, b: (abs(a - dx) < .60 and b < 1.72) or (abs(a - ox) < .62 and .55 < b < 1.42) or b < .30
    ps += pillows(Fz, courses(-w + .10, w - .10, .30, 2.22, .37, .175, 3, .12, skip), (BRICK, 0xf5ae82, 0xe8946a, 0xf0a070), 4, .03, .2)
    for s in (-1, 1): ps += pillows(lambda a, b, q, s=s: Vector((s * (w - .02 + q), b, -s * a)), courses(-1.3, 1.3, .30, 2.22, .37, .175, 6 + s, .12), (BRICK, 0xf5ae82, 0xe8946a), 9 + s, .03, .2)
    for s in (-1, 1):
        for k in range(7): ps.append(stone_((s * (w - .05), .17 + k * .33, d - .06), (.17 if k % 2 else .21, .165, .17 if k % 2 else .20), k * 1.9 + s, None, 8, 3, ry=.01))
    ps += stones_line([(-w, 0, -1.2), (-w, 0, d + .02), (dx - .62, 0, d + .06)], 11, (.20, .17, .15), 3); ps += stones_line([(dx + .62, 0, d + .06), (w, 0, d + .02), (w, 0, -1.2)], 15, (.20, .17, .15), 5)
    # Saçak kirişi ve somun çatı
    sl = lathe(0xfff0d8, [(0, 2.31), (1.72, 2.31), (1.80, 2.36), (1.80, 2.48), (1.72, 2.53), (0, 2.53)], seg=48); deform(sl, lambda g: np.stack([np.sign(g[:, 0]) * np.abs(g[:, 0] / 1.8) ** .42 * 2.0, g[:, 1], np.sign(g[:, 2]) * np.abs(g[:, 2] / 1.8) ** .42 * 1.68], 1)); ps.append(sl)
    for i in range(9): ps.append(plank(OAK_D, (-1.72 + i * .43, 2.28, d + .06), (.12, .13, .26), seed=i, bevel=.025))
    ps += bread_roof(); ps += board_(2.30, 1.90, 1.52, .56, 0xffe2b8, OAK_D)
    for s in (-1, 1): ps.append(plank(OAK_D, (s * .55, 2.34, 1.72), (.08, .10, .22), seed=s, bevel=.015))
    # Kapı, tentecik, fırın ağzı
    ps += at(door_(.90, 1.54, (OAK_D, 0xb97c4b, 0xa86f45), 4, 0xffe2b8, peep=True), (dx, .06, d + .02)); ps += [stone_((dx, .02, d + .40), (.62, .10, .30), .3, 0xe3d6c2, 12)]
    aw = awning(1.30, 5, 0xff8f7e, 0xfff6e6, [(-.05, .34), (.22, .24), (.48, .06)], .02, drop=.15, cols=2); ps += at(aw, (dx, 1.66, d + .02))
    ps += at(oven(), (ox, .62, d + .02))
    # Baca: tuğla, ağzı y=4.5
    ps += chimney(1.1, -.6, 3.2, 4.44, .27, 3, (BRICK, 0xe8946a, 0xd98656), 0xffe2b8)
    # Kümeler: ekmek sepeti, un çuvalı ve odun yığını, asılı simit tabelası, kürek
    ps += at(basket(.30, .30, seg=12, handle=False), (1.92, 0, 1.38))
    for i, (x, z, a, l) in enumerate([(-.10, .04, .35, 1.0), (.06, -.06, -.3, 1.05), (.12, .10, .1, .9), (-.02, .0, -.15, .8)]): ps += at(at(loaf(L=.62 * l, r=.075, cuts=4, seg=8), rot=(0, 0, 1.15 + a)), (1.92 + x, .42 + .03 * i, 1.38 + z), (0, i * .7, 0))
    for i, (x, y) in enumerate([(-.22, .10), (.0, .10), (.22, .10), (-.11, .28), (.11, .28), (0, .46)]): ps += at([cyl(OAK_D, (0, 0, 0), .105, .62, (math.pi / 2, 0, 0), bevel=.012, seg=9), disc_((0, 0, .315), (0, 0, 1), .088, 0xf6d6a2, 0xe0b47c, 9, .9)], (-2.08 + x * .92, y, .86 + .04 * math.sin(i * 3)), (0, .10 * math.sin(i * 2), 0))
    ps += at(sack(0xfff0d8, 0xe9b06a, seed=4), (-1.66, 0, 1.78), (0, .3, 0), .86)
    ps += [stem(0x6b4a3a, [(-1.72, 2.02, d), (-1.74, 2.10, d + .24), (-1.74, 2.06, d + .46)], .028, 5, True), stem(0x6b4a3a, [(-1.74, 2.04, d + .36), (-1.74, 1.92, d + .36)], .012, 3)]; ps += at(pretzel(.95), (-1.74, 1.70, d + .38), (0, .3, 0))
    ps += at([stem(OAK_L, [(0, .5, 0), (0, 1.2, 0), (.01, 1.85, 0)], .026, 5, True), box(OAK_L, (0, .30, 0), (.30, .46, .035), bevel=.03, seg=1)], (.10, 0, d + .20), (-.10, 0, -.06))
    ps += posy((1.40, 0, 1.80), (0xffd45c, 0xfff6e6), 5, .18, .07, 4); ps += posy((-.18, 0, 1.70), (0xff9ec7, 0xfff6e6), 4, .15, .066, 6)
    o = join(ps, 'ws_bakery'); footing(o, .4, DIRT, .35, .1); o['aci'] = 55; ao([o], 1.2, .60, rays=20)
    # Kor kararmasın
    g = coords(o); m = (np.abs(g[:, 0] - ox) < .44) & (g[:, 1] > .62) & (g[:, 1] < 1.02) & (g[:, 2] < d + .10) & (g[:, 2] > d); cc = colors(o); cc[m, :3] = np.clip(cc[m, :3] * 1.35, 0, 1); set_colors(o, cc)
    return cull(o, small=.02)


# ---------------------------------------------------------------- peynirhane

BLUE, BLUE_D, MILKW = 0x6fb7e8, 0x4f94d6, 0xfdf9f0
CP = [(0, 3.62), (.55, 3.02), (1.10, 2.36), (1.52, 1.94), (1.80, 1.76)]


def creamery():
    ps = []; zf = 1.20; w = 1.30
    fR, fL = profF(CP, 3.02, 1, 'z', 0, .06, .10), profF(CP, 3.02, -1, 'z', 0, .06, .10); top = lambda x: fR.top(abs(x)) - .06
    ps.append(box(0xe3d6c2, (0, .10, 0), (2.92, .22, 2.66), bevel=.06, seg=1))
    ps.append(box(MILKW, (0, 1.05, 0), (2 * w, 1.80, 2.36), bevel=.12, seg=2))
    # Ön cephe: sıva alınlık, mavi süpürgelik
    xs = np.linspace(-w + .04, w - .04, 13); G = [[(x, y0 + (top(x) - y0) * t, zf + .012 * math.sin(x * 5 + t * 6)) for x in xs] for y0, t in ((.24, 0), (.24, .3), (.24, .65), (.24, 1))]
    ps.append(lit(patch(G, [[_rgb(0xfff6e2) * q] * 13 for q in (.95, 1, 1.02, 1.02)], (0, 0, 1)), .9, .85))
    ps += pillows(lambda a, b, q: Vector((a, b, zf + .01 + q)), courses(-w + .06, w - .06, .22, .74, .30, .175, 2, .15, lambda a, b: abs(a + .60) < .50), (0xbfe0f8, 0xa9d4f2, 0xcfe8fa), 3, .035, .22)
    ps += pillows(lambda a, b, q: Vector((a, b, zf + .012 + q)), [(a, a + .22, b, b + .11) for a, b in ((.40, 2.62), (.52, 2.75), (-1.02, 1.62), (-.92, 1.75))], (0xe3d6c2, 0xd8cbb8), 5, .03, .2)
    for s in (-1, 1): ps.append(post(BLUE_D, s * (w - .03), zf - .01, .18, 1.94, .085, seg=9))
    # Mavi kiremit çatı, krem saçak, süt damlası fisto
    for F, s in ((fR, 1), (fL, -1)):
        ps += shingles(F, 6, 7, BLUE, BLUE_D, 4 + s, lift=.032, thick=.05); ps += slab(F, 0xe6d6c0, .10, 5, 6, edge=PLASTER_L, deck=BLUE_D)
        ps.append(beam(PLASTER_L, [F(1, t) + Vector((0, -.05, .05)) for t in np.linspace(0, 1.03, 8)], .11, .18, (0, 0, 1))); ps.append(beam(PLASTER_L, [F(0, t) + Vector((0, -.05, -.05)) for t in np.linspace(0, 1.03, 5)], .10, .18, (0, 0, 1)))
        for i in range(6): p = F(1, (i + .6) / 6.2); ps.append(ball(PLASTER_L, p + Vector((0, -.17, .05)), (.105, .10 + .035 * (i % 2), .05), detail=1))
    ps += ridge([fR(u, 0) + Vector((0, .04, 0)) for u in np.linspace(-.01, 1.01, 8)], PLASTER_L, .115)
    # İmza 1: alınlıkta dilimi alınmış koca peynir; imza 2: baca yerine dev süt güğümü
    ps.append(lathe(BLUE_D, [(0, .0), (.55, .0), (.57, .03), (.54, .06), (0, .06)], (0, 2.58, zf - .01), (math.pi / 2, 0, 0), seg=26))
    ps += at(at(cheese(.47, .17, wedge=.85, seg=22, holes=7, seed=3), rot=(0, 2.35, 0)), (0, 2.58, zf + .04), (math.pi / 2, 0, 0))
    ps += at(milk_can(1.62, 0xf2f6fa, BLUE, 22), (.72, 2.30, -.55), (0, .5, -.05))
    # Kapı ve yuvarlak pencere
    ps += at(door_(.76, 1.24, (BLUE_D, 0x5b9fdf, 0x478acb), 4, PLASTER_L, peep=True), (-.60, .22, zf + .03)); ps.append(stone_((-.60, .04, zf + .52), (.50, .11, .28), .3, 0xe3d6c2, 12))
    ps += at(window_('round', .54, frame=PLASTER_L), (.62, 1.16, zf + .03)); ps += at(flower_box(.72, (0xffffff, 0xffd45c, 0xbfe0f8), 3, BLUE_D, 5), (.62, .84, zf + .04))
    for s in (-1, 1): ps.append(plank(BLUE, (.62 + s * .42, 1.16, zf + .06), (.17, .52, .05), (0, 0, 0), s, .025, tip=0))
    ps += board_(1.70, 1.40, 1.48, .50, PLASTER_L, 0x4a86bd)
    # Yayık (tokmağı ayrı)
    b = lathe(OAK, [(.27, 0), (.32, .22), (.325, .45), (.29, .80), (.25, .92), (.0, .93)], (1.72, 0, .85), seg=14); k = np.round(np.arctan2(coords(b)[:, 2] - .85, coords(b)[:, 0] - 1.72) / TAU * 14).astype(int); cc = colors(b); cc[:, :3] *= np.where(k % 2 == 0, 1.07, .90)[:, None]; set_colors(b, cc); ps.append(b)
    for y, q in ((.18, .313), (.62, .312)): ps.append(lathe(0x6b4a3a, [(q, y - .03), (q + .022, y - .02), (q + .022, y + .02), (q, y + .03)], (1.72, 0, .85), seg=14))
    ps.append(lathe(OAK_D, [(.06, .93), (.27, .93), (.285, .95), (.28, .985), (.10, 1.0), (.075, 1.03), (.05, 1.0)], (1.72, 0, .85), seg=14))
    # Güğümler, peynirler, süt şişeleri
    ps += at(milk_can(.80), (-1.74, 0, .90), (0, .4, 0)); ps += at(milk_can(.64, 0xeef3f7, 0xffd968), (-1.96, 0, .38), (0, 1.3, 0)); ps += at(bucket(.15, .25, OAK, 0xfffaf0), (-1.52, 0, 1.36), (0, .5, 0))
    ps += at(cheese(.34, .19, holes=6, seed=1), (1.15, .0, 1.62)); ps += at(cheese(.29, .17, 0xfff0b8, 0xf6cf6a, wedge=.7, holes=5, seed=2), (1.17, .195, 1.60), (0, .3, 0))
    ps += straw((1.15, 0, 1.62), .42, 9, 3, L=.22, up=.04)
    ps += posy((-1.22, 0, 1.56), (0xffffff, 0xffd45c), 5, .18, .07, 4); ps += posy((.12, 0, 1.50), (0xbfe0f8, 0xffffff), 4, .14, .066, 6)
    o = join(ps, 'ws_creamery'); footing(o, .3, DIRT, .3, .1); o['aci'] = 55; ao([o], 1.1, .58, rays=20); return cull(o, small=.02)


def dasher():
    """Yayık tokmağı; orijin kapağın üstünde, sapı kapağın içine iner."""
    ps = [stem(OAK_L, [(0, -.30, 0), (0, .2, 0), (0, .62, 0)], [.045, .045, .04], 8), ball(OAK_D, (0, .67, 0), (.085, .075, .085), detail=2), cyl(OAK, (0, .47, 0), .045, .38, (0, 0, math.pi / 2), bevel=.02, seg=8), lathe(PLASTER_L, [(.0, .16), (.09, .13), (.10, .09), (.05, .08)], seg=9)]
    o = join(ps, 'ws_creamery_dasher'); o['aci'] = 60; ao([o], .2, .35, rays=14, ground=False); return o


# ---------------------------------------------------------------- reçelhane

STRAW, STRAW_D, ROSE = 0xf0384f, 0xc93b4b, 0xffc9d4
JP = [(0, 1.62), (.22, 1.72), (.55, 1.76), (.95, 1.62), (1.36, 1.28), (1.68, .80), (1.84, .34), (1.86, .06), (1.76, -.10), (1.50, -.12), (1.2, -.02)]
JY = 1.74


def jam_dome():
    """İmza: çatı kocaman bir çilek; sarı çekirdekler, yeşil yaprak yaka."""
    pts = [Vector((a, b, 0)) for a, b in JP]; q = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(3): t = k / 3; q.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    q.append(pts[-1]); prof = [(max(p.x, 0), p.y) for p in q]
    warp = lambda g: np.stack([g[:, 0] * (1 + .02 * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 3)), g[:, 1] + .05 * np.sin(np.arctan2(g[:, 2], g[:, 0]) * 3 + 1) * np.clip(np.hypot(g[:, 0], g[:, 2]) / 1.8, 0, 1) ** 3, g[:, 2] * .84 - .08], 1)
    dome = lathe(STRAW, prof, seg=40); shade(dome, lambda g: .80 + .20 * np.clip(g[:, 1] / 1.6, 0, 1.1)); blend(dome, 0xff6f73, lambda g: .45 * np.clip((g[:, 1] - .8) / .9, 0, 1)); blend(dome, 0xffd3c8, lambda g: ((g[:, 1] < .0) & (np.hypot(g[:, 0], g[:, 2]) < 1.70)) * 1.)
    ps = []
    # Çekirdekler: çukurda, damla biçimli; altın açıyla sarmal (gerçek çilekteki gibi)
    A = [0.]; m0 = next(i for i, p in enumerate(prof) if p[0] > .78); m1 = next(i for i, p in enumerate(prof) if i > m0 and p[1] < .02)
    for i in range(m0, m1): A.append(A[-1] + (prof[i][0] + prof[i + 1][0]) / 2 * math.dist(prof[i], prof[i + 1]))
    N = 76
    for k in range(N):
        d = A[-1] * (k + .5) / N; i = max(j for j in range(len(A)) if A[j] <= d); f = (d - A[i]) / (A[i + 1] - A[i]); p0, p1 = prof[m0 + i], prof[m0 + i + 1]; tx, ty = p1[0] - p0[0], p1[1] - p0[1]; nn = Vector((-ty, tx, 0)).normalized(); T = Vector((tx, ty, 0)).normalized()
        a = k * 2.39996; R3 = lambda v: Vector((v.x * CO(a), v.y, v.x * SI(a))); p = R3(Vector((p0[0] + tx * f, p0[1] + ty * f, 0))); U, V = R3(nn), R3(T); W = U.cross(V)
        o = [p + V * (.088 * CO(t)) + W * (.054 * SI(t) * (1 + .25 * CO(t))) for t in np.linspace(0, TAU, 7, endpoint=False)]
        ps.append(fan(p + U * .038, o, 0xffe79a, 0xf6c04a, U)); hal = [p + V * (.125 * CO(t)) + W * (.090 * SI(t)) + U * .004 for t in np.linspace(0, TAU, 8, endpoint=False)]; ps.append(fan(p + U * .012, hal, 0xc02a40, 0xd6354b, U))
    # Yaka: iki kat kıvrık yaprak ve sap
    for l, (n, L, w0, up, c0, c1) in enumerate([(8, 1.02, .30, .16, 0x3f9f3e, 0x7acb52), (6, .66, .24, .30, 0x4fae48, 0x9adb66)]):
        for k in range(n):
            a = TAU * (k + .5 * l) / n + .2; z = 1.70 + .05 * l
            pp = [pol(a, .08, z), pol(a, L * .28, z + .10 + .03 * l), pol(a, L * .52, z + .12 + .04 * l), pol(a, L * .74, z + .03 + up * .25), pol(a, L * .93, z - .03 + up * .6), pol(a, L * 1.10, z - .04 + up)]
            ps.append(pad(c0, c1, pp, [.10, w0 * .86, w0, w0 * .80, w0 * .44, 0], .26, vein=0xa9e07c, soft=.35))
    ps.append(tube(0x5cb452, [(0, 1.62, 0), (.02, 1.95, 0), (.14, 2.22, .02), (.32, 2.36, .06)], [.13, .095, .085, .10], 8))
    return [place(deform(o, warp), (0, JY, 0)) for o in [dome] + ps]


def jam():
    ps = []; rx, rz, cz = 1.42, 1.12, -.10; zf = cz + rz
    # Yuvarlak köşeli pembe gövde
    b = lathe(ROSE, [(1.0, 0), (.985, .12), (.955, .5), (.95, 1.2), (.97, 1.95), (0, 1.95)], seg=40); deform(b, lambda g: np.stack([np.sign(g[:, 0]) * np.abs(g[:, 0]) ** .62 * rx, g[:, 1], np.sign(g[:, 2]) * np.abs(g[:, 2]) ** .62 * rz + cz], 1)); shade(b, lambda g: .95 + .05 * np.clip(g[:, 1] / 1.5, 0, 1)); blend(b, 0xfff0d8, lambda g: np.clip((.62 + .10 * np.sin(g[:, 0] * 3.2 + 1) - g[:, 1]) * 9, 0, 1) * .9); ps.append(b)
    ps += stones_line([(-rx + .02, 0, -.9), (-rx - .02, 0, .5), (-rx + .28, 0, zf + .02), (-.98, 0, zf + .05)], 9, (.19, .16, .14), 3); ps += stones_line([(-.10, 0, zf + .05), (rx - .28, 0, zf + .02), (rx + .02, 0, .5), (rx - .02, 0, -.9)], 12, (.19, .16, .14), 5)
    ps += jam_dome()
    # Kapı: kalpli; pencere: kepenkli, çiçeklikli
    fz = zf + .015
    ps += at(door_(.80, 1.22, (0xb97c4b, OAK, 0xa86f45), 4, PLASTER_L, peep=False), (-.55, .06, fz)); ps.append(stone_((-.55, .02, fz + .40), (.50, .10, .27), .3, 0xe3d6c2, 12))
    h = [(0, -.13), (-.10, -.04), (-.145, .05), (-.115, .115), (-.055, .12), (0, .075), (.055, .12), (.115, .115), (.145, .05), (.10, -.04)]
    ps.append(place(fan((0, .01, .05), [(x * .85, y * .85, 0) for x, y in h], 0xff6f84, STRAW, (0, 0, 1)), (-.55, .94, fz + .035)))
    ps += at(window_('arch', .56, .66, frame=PLASTER_L, sill=None), (.62, .72, fz)); ps += at(flower_box(.80, (0xffffff, 0xffb3c4, 0xffd45c), 6, OAK_D, 5), (.62, .70, fz + .01))
    for s in (-1, 1): ps.append(plank(STRAW_D, (.62 + s * .42, 1.03, fz + .03), (.18, .58, .05), (0, -s * .15, 0), s, .025, tip=0)); ps.append(place(fan((0, .01, .035), [(x * .42, y * .42, 0) for x, y in h], CREAM, CREAM, (0, 0, 1)), (.62 + s * .42, 1.06, fz + .062), (0, -s * .15, 0)))
    ps += board_(1.98, 1.66, 1.48, .52, PLASTER_L, 0x9a4a3a)
    for s in (-1, 1): ps.append(plank(PLASTER_L, (s * .55, 1.95, 1.40), (.08, .10, .26), seed=s, bevel=.015))
    # Sol tezgâh: kareli örtü, kavanozlar
    ps.append(plank(OAK_L, (-1.92, .60, .70), (.78, .08, 1.10), seed=3, bevel=.025, seg=1))
    for x, z in ((-2.22, .26), (-2.22, 1.14), (-1.62, 1.14), (-1.62, .26)): ps.append(post(OAK_D, x, z, 0, .57, .05, seg=6))
    ps.append(plank(0xfff6e6, (-1.92, .648, .70), (.60, .02, 1.12), seed=1, bevel=.006, tip=0)); ps.append(plank(0xfff6e6, (-1.92, .52, 1.265), (.60, .26, .014), seed=1, bevel=.005, tip=0))
    for i in range(3): ps.append(plank(0xff8ba0, (-2.10 + i * .18, .52, 1.275), (.07, .25, .012), seed=i, bevel=.004, tip=0)); ps.append(plank(0xff8ba0, (-2.10 + i * .18, .655, .70), (.07, .018, 1.12), seed=i, bevel=.004, tip=0))
    for i, (x, z, s, c, l) in enumerate([(-2.06, .36, 1.05, STRAW, 0xfff6e6), (-1.78, .46, .95, 0xff9a3c, 0xffb3c4), (-2.04, .72, 1.1, 0x8a5bc0, 0xffe08a), (-1.80, .84, 1.0, STRAW, 0xffb3c4), (-2.04, 1.06, .92, 0xff9a3c, 0xfff6e6)]): ps += at(jar(c, l, .36, .135), (x, .66, z), scale=s)
    # Sağda tuğla ocak ve bakır kazan (kapağı ayrı)
    cx, cz2 = 1.92, .75
    ps.append(box(0xb5694a, (cx, .33, cz2), (.80, .66, .80), bevel=.05, seg=1))
    ps += pillows(lambda a, b, q: Vector((cx + a, b, cz2 + .40 + q)), courses(-.40, .40, .03, .66, .27, .155, 2, .1, lambda a, b: abs(a) < .24 and b < .42), (0xf0a070, 0xe8946a, 0xf5ae82), 3, .03, .2)
    for s in (-1, 1): ps += pillows(lambda a, b, q, s=s: Vector((cx + s * (.40 + q), b, cz2 - s * a)), courses(-.40, .40, .03, .66, .27, .155, 5 + s, .1), (0xf0a070, 0xe8946a), 6 + s, .03, .2)
    o_ = arch_pts(.44, .40, 6); ps.append(place(fan((0, .10, 0), [(x, y, 0) for x, y in o_], 0xffd35a, [mix(0xff8a2b, 0x7a2e1c, min(1, y / .36)) for x, y in o_], (0, 0, 1)), (cx, .03, cz2 + .412)))
    for i, (x, h2) in enumerate([(-.10, .18), (.02, .26), (.12, .16)]): ps.append(spindle(0xff9a3c, (cx + x, .05, cz2 + .43), (cx + x, h2 + .04, cz2 + .44), .05, 4, .3, 0xffe27a))
    COP, COP_D = 0xe09455, 0xb5683a
    k = lathe(COP, [(.24, .64), (.38, .72), (.44, .86), (.42, 1.02), (.40, 1.06), (.45, 1.085), (.45, 1.115), (.38, 1.11), (.36, 1.03), (0, 1.03)], (cx, 0, cz2), seg=18); shade(k, lambda g: .86 + .5 * np.clip(g[:, 1] - .68, 0, .4)); blend(k, 0xffd2a0, lambda g: np.exp(-((g[:, 1] - .90) / .05) ** 2) * .5); ps.append(k)
    ps.append(disc_((cx, 1.05, cz2), (0, 1, 0), .36, 0xff5a70, STRAW, 12, .9))
    for s in (-1, 1): ps.append(ring(COP_D, (cx + s * .46, .95, cz2), .085, .022, (0, 0, math.pi / 2), seg=9, tube=4))
    ps += at(at([stem(OAK_L, [(0, 0, 0), (0, .5, 0)], .022, 5, True), ball(OAK, (0, 0, 0), (.055, .075, .03), detail=1)], rot=(0, 0, .5)), (cx + .05, .70, cz2 + .52), (-.25, 0, 0))
    # Çilek sepeti, sarmaşıkta çilekler, odun
    ps += at(basket(.27, .24, seg=12, handle=True), (1.20, 0, 1.52), (0, .4, 0)); r = random.Random(6)
    for i in range(8): a = i * 2.4; q = .17 * math.sqrt((i + .4) / 8); ps += berry((1.20 + q * CO(a), .31 + .05 * (1 - q * 5) + r.uniform(0, .03), 1.52 + q * SI(a)), r.uniform(0, 6), 1.15, r.uniform(.6, 1.4), 4)
    ps += posy((.14, 0, 1.30), (0xffffff, 0xffb3c4), 5, .17, .07, 5); ps += posy((-1.28, 0, 1.36), (0xffffff, 0xffd45c), 5, .18, .07, 8)
    for i, (x, y) in enumerate([(0, .08), (.17, .08), (.085, .22)]): ps += at([cyl(OAK_D, (0, 0, 0), .085, .46, (math.pi / 2, 0, 0), bevel=.01, seg=8), disc_((0, 0, .235), (0, 0, 1), .07, 0xf6d6a2, 0xe0b47c, 8, .9)], (1.72 + x, y, 1.62), (0, .1 * i, 0))
    o = join(ps, 'ws_jam'); footing(o, .3, DIRT, .3, .1); o['aci'] = 55; ao([o], 1.1, .58, rays=20); return cull(o, small=.02)


def jam_lid():
    """Kazan kapağı; orijin alt yüzün ortası."""
    l = lathe(0xe09455, [(.40, -.01), (.43, .0), (.42, .035), (.30, .085), (.12, .115), (0, .12)], seg=18); blend(l, 0xffd2a0, lambda g: np.clip((g[:, 1] - .05) * 9, 0, .55))
    ps = [l, lathe(OAK_D, [(.03, .10), (.035, .15), (.08, .17), (.085, .215), (.05, .25), (0, .255)], seg=10)]
    o = join(ps, 'ws_jam_lid'); o['aci'] = 60; ao([o], .15, .35, rays=14, ground=False); return o


LIM = dict(ws_lot=3200, ws_mill_sails=2000, ws_creamery_dasher=500, ws_jam_lid=500)


def build():
    out = [lot(), mill(), sails(), bakery(), creamery(), dasher(), jam(), jam_lid()]
    for o in out:
        if tris(o) > LIM.get(o.name, 10000): print('SINIR', o.name, tris(o))
    return out


def pose(objs): return objs
