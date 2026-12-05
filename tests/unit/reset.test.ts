import { describe, expect, it } from 'vitest';
import { resetIfNewBuild } from '../../src/core/save';

function mem() {
  const m = new Map<string, string>();
  return {
    m,
    s: {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    } as unknown as Storage,
  };
}

describe('yeni sürümde sıfırlama (test dönemi)', () => {
  it('aynı sürümde kayıt kalır, yeni sürümde silinir', () => {
    const { m, s } = mem();
    expect(resetIfNewBuild('a', s)).toBe(false); // ilk açılış, kayıt yok
    m.set('ciftlik.save', '{"coins":99}');
    expect(resetIfNewBuild('a', s)).toBe(false);
    expect(m.has('ciftlik.save')).toBe(true);
    expect(resetIfNewBuild('b', s)).toBe(true);
    expect(m.has('ciftlik.save')).toBe(false);
  });

  it('sürüm notu olmayan eski kayıt da sıfırlanır', () => {
    const { m, s } = mem();
    m.set('ciftlik.save', '{"coins":5}');
    expect(resetIfNewBuild('x', s)).toBe(true);
    expect(m.has('ciftlik.save')).toBe(false);
  });
});
