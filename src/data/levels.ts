/**
 * Seviye yolu: hangi seviyede ne açılır, hepsi tek yerden.
 * Seviye kartı (seviye atlayınca) ve Defter'deki "Yol" sekmesi bu listeyi kullanır.
 * Kurallar: her seviyede en az bir yenilik var, büyük yenilikler (bölüm, bina, misafir) seviyelere yayılır.
 */
import type { IconName } from '../ui/icons';
import { COOP_LEVELS, COWS, DAIRY_UNLOCK_LEVEL, PRODUCTS } from './animals';
import { CHAPTERS } from './chapters';
import { CROPS, SEASON_CROP_LEVEL } from './crops';
import { FEST_LEVEL, LOGIN_LEVEL, TRADER_LEVEL, WEEK_LEVEL } from './daily';
import { FACTORIES } from './factories';
import { GUESTS } from './guests';
import { HEART_LEVEL, ROOT_TIER_LEVELS } from './heart';
import { BADGES } from './mastery';
import { BOARD_UNLOCK_LEVEL } from './orders';
import { PLOT_UNLOCK_LEVELS, UPGRADES } from './upgrades';

/** Oyunun öngörülen son seviyesi (yol bu seviyeye kadar gösterilir). */
export const ROAD_END = 40;

export interface Unlock {
  icon: IconName;
  text: string;
  /** Büyük yenilik: bölüm, bina, misafir, yeni sistem. Kartta önce gösterilir. */
  major: boolean;
}

const CROP_ICON: Record<string, IconName> = {
  wheat: 'wheat', carrot: 'carrot', corn: 'corn', strawberry: 'strawberry', sunflower: 'sunflower', lavender: 'lavender',
};
const UP_ICON: Record<string, IconName> = { speed: 'bolt', basket: 'basket', growth: 'sprout', yield: 'harvest' };
const FACTORY_ICON: Record<string, IconName> = { mill: 'mill', bakery: 'bakery', creamery: 'creamery', jam: 'jam' };
const ordinal = (n: number) => `${n}.`;

/** Bir seviyede açılan her şey (büyükler önce). 1. seviye oyunun başıdır. */
export function levelUnlocks(level: number): Unlock[] {
  const out: Unlock[] = [];
  const add = (icon: IconName, text: string, major = false) => out.push({ icon, text, major });

  const ch = CHAPTERS.find((c) => c.level === level && c.n > 1);
  if (ch) add('star', `Bölüm ${ch.n}: ${ch.title}`, true);

  for (const g of GUESTS) if (g.level === level) add('gift', `Misafir: ${g.name}`, true);
  if (level === COOP_LEVELS[0].minLevel) add('coop', 'Tavuk kümesi', true);
  if (level === DAIRY_UNLOCK_LEVEL) add('dairy', 'Mandıra', true);
  if (level === HEART_LEVEL) add('heart', 'Adanın Kalbi (bodrum)', true);
  ROOT_TIER_LEVELS.forEach((l, i) => { if (i > 0 && l === level) add('root', `Kalbin kökleri ${i + 1}. basamak`); });
  for (const f of FACTORIES) if (f.level === level) add(FACTORY_ICON[f.id] ?? 'mill', `${f.name} (Arka Vadi)`, true);
  if (level === BOARD_UNLOCK_LEVEL) add('board', 'Sipariş panosu', true);
  if (level === TRADER_LEVEL) add('trader', 'Tüccar Çıngıl', true);
  if (level === FEST_LEVEL) add('tent', 'Ayın festivali', true);
  if (level === WEEK_LEVEL) add('chest', 'Haftalık Hasat Şenliği', true);
  if (level === LOGIN_LEVEL) add('calendar', 'Giriş takvimi', true);

  for (const c of CROPS) {
    if (c.unlockLevel !== level || c.season || level === 1) continue;
    add(CROP_ICON[c.id] ?? 'sprout', `Tohum: ${c.name}${c.long ? ' (uzun ekin)' : ''}`);
  }
  if (level === SEASON_CROP_LEVEL) add('tulip', 'Mevsim ekinleri');
  for (const f of FACTORIES) {
    for (const r of f.recipes) {
      if (r.level === level && f.level !== level) add(FACTORY_ICON[f.id] ?? 'mill', `Tarif: ${PRODUCTS[r.output]?.name ?? r.output}`);
    }
  }
  COOP_LEVELS.forEach((c, i) => { if (i > 0 && c.minLevel === level) add('chicken', `Kümes ${i + 1}. seviye`); });
  for (const c of COWS) if (c.minLevel === level) add('cow', `İnek: ${c.name}`);
  PLOT_UNLOCK_LEVELS.forEach((l, i) => { if (i >= 3 && l === level) add('unlock', `Yeni tarla (${i + 1}.)`); });
  for (const u of UPGRADES) {
    u.tiers.forEach((t, i) => {
      if (t.level !== level || level === 1) return;
      add(UP_ICON[u.id] ?? 'wrench', i === 0 ? `Dükkânda yeni: ${u.name}` : `${u.name} ${ordinal(i + 1)} kademe`);
    });
  }
  for (const b of BADGES) if (b.stat === 'level' && b.goal === level) add('medal', `Rozet: ${b.name}`);
  return out.sort((a, b) => Number(b.major) - Number(a.major));
}

/** Seviye yolu: 2. seviyeden son seviyeye kadar her seviyenin açtıkları. */
export function levelRoad(to = ROAD_END): { level: number; items: Unlock[] }[] {
  const road: { level: number; items: Unlock[] }[] = [];
  for (let l = 2; l <= to; l++) road.push({ level: l, items: levelUnlocks(l) });
  return road;
}
