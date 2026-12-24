import { describe, expect, it } from 'vitest';
import { FRIENDS, FRIEND_IDS, HELP } from '../../src/data/friends';
import { GUESTS } from '../../src/data/guests';
import { GIVER_NAMES } from '../../src/data/names';
import { dative, NINE_TEMPLATES, STORY_QUESTS, type Line, type QuestCtx, type QuestDef, type QuestTemplate } from '../../src/data/quests';
import { capFirst, dayPart, mi, VOICES, voiceOf, type Voice } from '../../src/data/voices';
import { WEARABLES } from '../../src/data/wearables';
import { harvestStep, HARVEST_CHAIN_MS } from '../../src/core/sfx';
import { formatDuration } from '../../src/core/time';

/** Bütün konuşma satırları: hikâye, günlük şablonlar (birkaç zar), misafirler, dostluk ve sesler. */
const ctx: QuestCtx = {
  level: 40, basketCap: 60, coop: 5, cows: 6, crops: ['wheat', 'carrot', 'corn', 'strawberry'], upgradesLeft: 3, plotsLocked: 0,
  givers: ['nine', ...FRIEND_IDS], board: true, goods: ['flour', 'bread', 'cheese', 'strawberryjam'],
};
const linesOf = (where: string, q: Omit<QuestDef, 'id'>): [string, Line][] =>
  [...q.intro, ...q.outro, ...(q.early ?? []), ...(q.handover ?? [])].map((l) => [where, l]);
const roll = (name: string, ts: QuestTemplate[]): [string, Line][] => ts.flatMap((t, k) =>
  [0.05, 0.4, 0.75, 0.95].flatMap((r) => Array.from({ length: t.steps ?? 1 }, (_, step) => {
    const g = t.pick(3, ctx, () => r, step);
    return linesOf(`${name}#${k}`, t.make(g.count, g.item, { ...g, tpl: k, step }));
  }).flat()));
const voiceLines = (v: Voice): string[] => [
  ...Object.values(v.greet), v.gift('örgü atkı'), v.gift('mektup'), v.thanks("Nane Nine'ye"), ...Object.values(v.wear), v.again,
  v.deliver('4 süt'), v.take, v.bravo, v.later, v.rest, v.daily(0), v.daily(3), v.gifted,
];
const all: [string, Line][] = [
  ...STORY_QUESTS.flatMap((q) => linesOf(q.id, q)),
  ...roll('nine', NINE_TEMPLATES),
  ...GUESTS.flatMap((g) => [...g.hello.map((l): [string, Line] => [`${g.id} hello`, l]), ...roll(g.id, g.templates)]),
  ...FRIEND_IDS.flatMap((id) => [...Object.values(FRIENDS[id].react), ...FRIENDS[id].scenes.flat()].map((text): [string, Line] => [`${id} dostluk`, { who: id, text }])),
  ...Object.entries(VOICES).flatMap(([id, v]) => voiceLines(v).map((text): [string, Line] => [`${id} ses`, { who: id, text }])),
];

describe('oyuncu metinleri', () => {
  it('her satır büyük harfle başlar, noktalama ile biter, bozuk parça içermez', () => {
    for (const [where, l] of all) {
      expect(l.text, where).toMatch(/^[A-ZÇĞİÖŞÜ0-9"]/);
      expect(l.text, where).toMatch(/[.!?…"]$/);
      expect(l.text, where).not.toMatch(/undefined|NaN|\s{2}|\s[.,!?]|bir biraz|için bayılır/);
    }
  });

  it('satırlar telefonda en çok beş satır tutar', () => {
    for (const [where, l] of all) expect(l.text.length, `${where}: ${l.text}`).toBeLessThanOrEqual(150);
  });

  it('"Dükkân" hep aynı yazılır', () => {
    for (const [where, l] of all) expect(l.text, where).not.toMatch(/[Dd]ükkan/);
  });

  it('mevsim gerçek takvimden gelir: ricalar "kış geliyor" demez', () => {
    for (const [where, l] of all.filter(([w]) => !w.includes('ses'))) expect(l.text, where).not.toMatch(/[Kk]ış (gel|için)/);
  });

  it('karakterlerin gündelik satırları birbirinden farklı', () => {
    const seen = new Map<string, string>();
    for (const [id, v] of Object.entries(VOICES)) {
      for (const t of voiceLines(v)) {
        expect(seen.has(t) && seen.get(t) !== id, `${t} (${seen.get(t)} / ${id})`).toBe(false);
        seen.set(t, id);
      }
    }
    for (const t of ['loved', 'liked', 'neutral', 'disliked'] as const) expect(new Set(FRIEND_IDS.map((id) => FRIENDS[id].react[t])).size).toBe(FRIEND_IDS.length);
  });

  it('her görev verenin sesi var ve alabileceği her örgü için satırı var', () => {
    for (const id of Object.keys(GIVER_NAMES)) expect(VOICES[id as keyof typeof VOICES], id).toBeDefined();
    const giftsTo = (from: string, who: string) => (from === who ? [] : from === 'nine' ? ['örgü patik'] : ['örgü atkı', 'yün bere', 'minik eldiven']);
    for (const who of Object.keys(GIVER_NAMES)) {
      for (const from of ['nine', 'pamuk']) for (const g of giftsTo(from, who)) expect(voiceOf(who).wear[WEARABLES[g]], `${who} ${g}`).toBeTruthy();
    }
  });

  it('görüntü değişmeyecekse "taktım" denmez', () => {
    for (const v of Object.values(VOICES)) expect(v.again).not.toMatch(/[Tt]aktım|[Gg]iydim/);
  });

  it('şapka daha takılmadan "yakıştı" denmez (3. kalp sahnesi seçenekten önce oynar)', () => {
    for (const id of FRIEND_IDS) for (const t of FRIENDS[id].scenes[2]) expect(t).not.toMatch(/yakıştı/);
  });

  it('can dostunun yardımı bildirimde tam cümle olur', () => {
    for (const id of FRIEND_IDS) expect(HELP[id].done).toMatch(/(etti|kesti|topladı)$/);
  });

  it('ekler doğru', () => {
    expect(['mektup', 'paket', 'örgü atkı', '4 süt', 'yün bere'].map(mi)).toEqual(['mektup mu', 'paket mi', 'örgü atkı mı', '4 süt mü', 'yün bere mi']);
    expect(['Nane Nine', 'Gezgin Vırak', 'Mırnav', 'Bilge Baykuş'].map(dative)).toEqual(["Nane Nine'ye", "Gezgin Vırak'a", "Mırnav'a", "Bilge Baykuş'a"]);
    expect(capFirst('ince belli')).toBe('İnce belli');
  });
});

describe('küçük dokunuşlar', () => {
  it('selam sabah, akşam ve gece değişir; gündüz yoktur', () => {
    expect([5, 10, 11, 16, 17, 21, 22, 0, 4].map(dayPart)).toEqual(['morning', 'morning', null, null, 'evening', 'evening', 'night', 'night', 'night']);
  });

  it('art arda hasatta perde yarım ton yükselir, bir oktavda durur, ara verince başa döner', () => {
    let t = 1e6;
    const steps = Array.from({ length: 15 }, () => harvestStep(t += 900));
    expect(steps.slice(0, 4)).toEqual([0, 1, 2, 3]);
    expect(Math.max(...steps)).toBe(12);
    expect(harvestStep(t + HARVEST_CHAIN_MS + 1)).toBe(0);
  });

  it('uzun süreler gün olarak yazılır', () => {
    expect([45, 90, 3600, 3660, 86400, 390420].map(formatDuration).map((t) => t.replace(/\u00a0/g, ' '))).toEqual(['45sn', '1dk 30sn', '1sa', '1sa 1dk', '1 gün', '4 gün 12sa']);
  });
});
