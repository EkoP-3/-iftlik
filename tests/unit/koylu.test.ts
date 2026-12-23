import { describe, expect, it } from 'vitest';
import { CUSTOMERS } from '../../src/data/orders';
import { villagerPortrait } from '../../src/ui/villagers';

/** Dosya adı → resmin kendisi (base64). */
const FILES = import.meta.glob<string>('../../src/assets/koyluler/*.webp', { eager: true, query: '?inline', import: 'default' });
const name = (path: string): string => path.split('/').pop()!.replace('.webp', '');

describe('sipariş panosundaki köylüler', () => {
  it('her köylünün kendi portresi var, fazlası yok', () => {
    expect(Object.keys(FILES).map(name).sort()).toEqual(CUSTOMERS.map((c) => c.id).sort());
    for (const c of CUSTOMERS) expect(villagerPortrait(c.id)).toContain(`${c.id}.webp`);
  });
  it('sırası değişmez: kayıtlı siparişler köylüyü sırasıyla tutar', () => {
    expect(CUSTOMERS.slice(0, 8).map((c) => c.id)).toEqual(['lale', 'kemal', 'pofuduk', 'biyik', 'papatya', 'gagak', 'zipzip', 'fistik']);
  });
  it('resimler küçüktür (indirme boyutu)', () => {
    for (const data of Object.values(FILES)) expect(data.length * 0.75).toBeLessThan(12.5 * 1024);
  });
});
