import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TRADER_LOOK } from '../../src/data/daily';
import { GUESTS } from '../../src/data/guests';
import type { Wearable } from '../../src/data/wearables';
import { Critter, figureOf } from '../../src/world/critter';
import { loadModels } from '../../src/render/models';
import { Figure } from '../../src/world/figure';

// Yüzey dokuları modülle birlikte yüklenmeye başlar; tarayıcı yokken boş bir resim yeter.
vi.hoisted(() => {
  vi.stubGlobal('document', { createElementNS: () => ({ addEventListener: () => {}, removeEventListener: () => {} }) });
});

const ALL: Wearable[] = ['scarf', 'beanie', 'mittens', 'booties'];
const count = (f: Figure): number => { let n = 0; f.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) n++; }); return n; };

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
      f.setWorn(['scarf']);
      expect(count(f), id).toBe(bare + 1);
      f.setWorn(ALL);
      const full = count(f);
      expect(full, id).toBeGreaterThan(bare + 3);
      f.setWorn([...ALL].reverse());
      expect(count(f), id).toBe(full);
      f.setWorn([]);
      expect(count(f), id).toBe(bare);
    }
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
