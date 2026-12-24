import { describe, expect, it } from 'vitest';
import { nextTier } from '../../src/render/quality';

describe('otomatik kalite', () => {
  it('akıcıysa değişmez, izlemeyi bırakmaz', () => expect(nextTier(1, 58, null)).toEqual({ tier: 1, done: false }));
  it('35 karede takılan telefon bir kademe hafifler', () => expect(nextTier(1, 35, null)).toEqual({ tier: 2, done: false }));
  it('çok yavaşsa iki kademe birden iner', () => expect(nextTier(0, 15, null)).toEqual({ tier: 2, done: false }));
  it('en hafifte hızlandıysa orada kalır', () => expect(nextTier(3, 40, { tier: 1, fps: 25 })).toEqual({ tier: 3, done: true }));
  it('hız 30 karede kilitliyse eski görüntüye döner', () => expect(nextTier(3, 30, { tier: 1, fps: 30 })).toEqual({ tier: 1, done: true }));
});
