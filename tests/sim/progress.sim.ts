/**
 * İlerleme benzetimi: 1'den 40. seviyeye dört oyuncu tipi, birkaç tohumla oynanır ve tablo build/sim/ilerleme.txt dosyasına yazılır.
 *   npx vitest run --config tests/sim/vitest.config.ts
 *   TIP=düzenli TOHUM=1,2 SEVIYE=40 AYRINTI=1   (isteğe bağlı süzgeçler)
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PROFILES, simulate } from './player';

const env = (k: string) => process.env[k];
const only = env('TIP')?.split(',');
const seeds = (env('TOHUM') ?? '1,2').split(',').map(Number);
const toLevel = Number(env('SEVIYE') ?? 40);

beforeEach(() => {
  // Saat sabit: yalnızca oyun içi süre ilerler (skipTime), sonuç her çalıştırmada aynı.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 2, 2, 9, 0));
});

const OUT = 'build/sim/ilerleme.txt';
mkdirSync('build/sim', { recursive: true });
writeFileSync(OUT, '');

const mmss = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(1)}sa` : `${Math.round(s / 60)}dk`);

describe('ilerleme', () => {
  for (const p of PROFILES.filter((x) => !only || only.includes(x.name))) for (const seed of seeds) {
    it(`${p.name} (tohum ${seed})`, () => {
      const r = simulate(p, seed, { toLevel });
      const rows = r.levels.map((l) => `${String(l.level).padStart(3)} | gün ${String(l.day + 1).padStart(3)} | oyun ${mmss(l.play).padStart(6)} | boş %${String(Math.round((l.idle / Math.max(1, l.play)) * 100)).padStart(2)} | altın ${String(l.coins).padStart(6)} +${l.earned} -${l.spent} | odun ${l.wood} | elmas ${l.gems} | rica ${l.quests} sipariş ${l.orders}`);
      const top = [...r.maxQuest].sort((a, b) => b.sec - a.sec).slice(0, 8).map((q) => `   ${mmss(q.sec)} ${q.id} "${q.title}" (sv ${q.level})`);
      const s = r.final.state;
      appendFileSync(OUT, [`== ${p.name} #${seed}: ${r.days} gün, ${mmss(r.played)} oyun, boş %${Math.round((r.idle / r.played) * 100)}, elmas +${r.gemsIn} -${r.gemsOut}, son altın ${s.coins}, hikâye ${s.quest.index}`,
        ...(env('AYRINTI') ? rows : rows.filter((_, i) => i < 6 || i % 5 === 4)), ' en uzun ricalar:', ...top,
        ...(r.problems.length ? [' SORUNLAR:', ...r.problems.map((x) => `   sv ${x.level} gün ${x.day + 1}: ${x.what}`)] : [' sorun yok'])].join('\n') + '\n');
      // Uzun süren rica dalgın oyuncuda olabilir (tabloya yazılır); yapılamayan istek ve yarıda kalan oyun olamaz.
      expect(r.problems.filter((x) => /yapılamaz|olunamadı/.test(x.what))).toEqual([]);
      expect(s.level).toBeGreaterThanOrEqual(toLevel);
    });
  }
});
