import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TRADER_LOOK } from '../../src/data/daily';
import { GUESTS } from '../../src/data/guests';
import type { Wearable } from '../../src/data/wearables';
import { Critter, figureOf } from '../../src/world/critter';
import { loadModels, modelGeo, modelNames } from '../../src/render/models';
import { mirrored } from '../../src/world/face';
import { Figure } from '../../src/world/figure';
import { PartSkeleton } from '../../src/render/rig';

// Yüzey dokuları modülle birlikte yüklenmeye başlar; tarayıcı yokken boş bir resim yeter.
vi.hoisted(() => {
  vi.stubGlobal('document', { createElementNS: () => ({ addEventListener: () => {}, removeEventListener: () => {} }) });
});

const ALL: Wearable[] = ['scarf', 'beanie', 'mittens', 'booties'];
const count = (f: Figure): number => { let n = 0; f.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) n++; }); return n; };
/** Takılı ve görünür örgü parçası sayısı (adı w_ ile başlayan modeller). */
const knit = () => new Set(modelNames().filter((n) => n.startsWith('w_')).flatMap((n) => [modelGeo(n), mirrored(n)]));
const worn = (f: Figure): number => { const k = knit(); let n = 0; f.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible && k.has((o as THREE.Mesh).geometry)) n++; }); return n; };

describe('karakterler', () => {
  beforeAll(loadModels);

  it('her misafirin ve satıcının 3B modeli var', () => {
    for (const g of GUESTS) expect(figureOf(g.look)).toBe(g.id);
    expect(figureOf(TRADER_LOOK)).toBe('cingil');
  });

  it('hediyeler takılır, tekrar verilince çoğalmaz, geri alınca iz kalmaz', () => {
    for (const id of ['nine', ...GUESTS.map((g) => g.id)] as const) {
      const f = new Figure(id as ConstructorParameters<typeof Figure>[0], false);
      const bare = count(f);
      // Her hediye tek başına da görünür (bere şapkanın yerini alır, eldiven ve patik çifttir).
      const hat = Number(['nine', 'diken', 'pamuk', 'virak', 'findik', 'mirnav'].includes(id));
      for (const [w, n] of [['scarf', 1], ['beanie', 1 - hat], ['mittens', 2], ['booties', 2]] as const) {
        f.setWorn([w]);
        expect(count(f), `${id} ${w}`).toBe(bare + n);
        expect(worn(f), `${id} ${w}`).toBeGreaterThan(0);
      }
      f.setWorn(ALL);
      const full = count(f);
      expect(full, id).toBe(bare + 6 - hat);
      f.setWorn([...ALL].reverse());
      expect(count(f), id).toBe(full);
      f.setWorn([]);
      expect(count(f), id).toBe(bare);
    }
  });

  it('karakterden çıkan parça (sepetteki eski ürünler) olduğu yerde asılı kalmaz', () => {
    const root = new THREE.Group(), body = new THREE.Mesh(), goods = new THREE.Mesh();
    root.add(body, goods);
    root.position.set(3, 0, 4);
    root.updateMatrixWorld(true);
    const sk = new PartSkeleton([body, goods], root);
    const at = (i: number) => [...sk.boneMatrices!.slice(i * 16, i * 16 + 16)];
    sk.update();
    expect(at(1)[12]).toBe(3);
    goods.removeFromParent();
    sk.update();
    expect(at(0)[12]).toBe(3);
    expect(at(1).every((v) => v === 0)).toBe(true);
  });

  it('etiket yüksekliği karakterin boyuna uyar', () => {
    for (const g of GUESTS) {
      const h = new Critter(g.look).height;
      expect(h, g.id).toBeGreaterThan(1);
      expect(h, g.id).toBeLessThan(1.9);
    }
  });

  it('uzun süre güncellenince hareketler sınırda kalır', () => {
    const f = new Critter(GUESTS.find((g) => g.id === 'mirnav')!.look);
    for (let i = 0; i < 4000; i++) {
      if (i % 600 === 0) f.emote((['happy', 'sad', 'surprised', 'wink', 'love'] as const)[(i / 600) % 5]);
      if (i % 900 === 0) f.setTalking(i % 1800 === 0);
      f.update(1 / 30, i / 30);
    }
    f.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(f.root);
    expect(Number.isFinite(box.max.y)).toBe(true);
    expect(box.max.y).toBeLessThan(2.4);
    expect(box.min.y).toBeGreaterThan(-0.15);
  });
});
