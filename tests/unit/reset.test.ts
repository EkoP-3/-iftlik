import { describe, expect, it } from 'vitest';
import { loadState, peekSave, resetIfNewBuild, saveState, setSlot } from '../../src/core/save';
import { now } from '../../src/core/time';
import { createNewState } from '../../src/game/state';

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

describe('yeni sürümde sıfırlama: yalnızca test kaydı', () => {
  it('aynı sürümde test kaydı kalır, yeni sürümde silinir; asıl kayıt hiç silinmez', () => {
    const { m, s } = mem();
    expect(resetIfNewBuild('a', s)).toBe(false); // ilk açılış, kayıt yok
    m.set('ciftlik.save', '{"coins":99}');
    m.set('ciftlik.save.test', '{"coins":5}');
    expect(resetIfNewBuild('a', s)).toBe(false);
    expect(m.has('ciftlik.save.test')).toBe(true);
    expect(resetIfNewBuild('b', s)).toBe(true);
    expect(m.has('ciftlik.save.test')).toBe(false);
    expect(m.get('ciftlik.save')).toBe('{"coins":99}');
  });

  it('sürüm notu olmayan eski asıl kayıt korunur', () => {
    const { m, s } = mem();
    m.set('ciftlik.save', '{"coins":5}');
    expect(resetIfNewBuild('x', s)).toBe(false);
    expect(m.has('ciftlik.save')).toBe(true);
  });

  it('kayıtlar ayrı tutulur; özet okunur', () => {
    const { s } = mem();
    setSlot('test');
    const g = createNewState(now());
    g.level = 7;
    saveState(g, s);
    setSlot('main');
    expect(peekSave('main', s)).toBeNull();
    expect(peekSave('test', s)?.level).toBe(7);
    expect(loadState(now(), s).level).toBe(1);
    setSlot('test');
    expect(loadState(now(), s).level).toBe(7);
    setSlot('main');
  });
});
