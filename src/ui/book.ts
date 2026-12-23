/**
 * Defter (Faz 4): Şenlik (festival + haftalık Hasat Şenliği), Albüm, Ustalık, Rozetler sekmeleri.
 * Ayrıca giriş takvimi, mevsim kartı ve gezgin tüccar panelinin HTML'i. Olaylar hud.ts'te bağlanır.
 */
import { formatDuration, now } from '../core/time';
import { numLoc } from '../core/tr';
import { ALBUM_ITEM, ALBUM_SETS } from '../data/collections';
import { CHAPTERS } from '../data/chapters';
import { CROP_BY_ID, SEASON_CROP_LEVEL } from '../data/crops';
import { levelRoad, ROAD_END, type Unlock } from '../data/levels';
import {
  FEST_HARVEST_TOKENS, LOGIN_REWARDS, secondsToNextWeek, taskLabel, TRADER_LOOK, TRADER_NAME, WEEK_CHESTS,
  weekChestReward, type TraderOffer,
} from '../data/daily';
import { BADGES, MASTERY_ITEMS, masteryGoals, masteryPerks } from '../data/mastery';
import { daysToFestival, HATS, SEASONS, type SeasonDef } from '../data/seasons';
import type { Game } from '../game/game';
import {
  badgeProgress, FEST_LEVEL, festival, festivalDef, festOffers, festTasks, taskProgress, traderBought, traderOffers, traderTiming,
  traderVisit, week, WEEK_LEVEL, weekPoints,
} from '../game/meta';
import { itemName, masteryStars, seasonOf, xpToNext } from '../game/rules';
import { FRIEND_IDS, HELP, heartRewardText, MAX_HEARTS, PTS, tasteOf, type Taste } from '../data/friends';
import { GUEST_BY_ID } from '../data/guests';
import { canHelp, giftedToday, heartProgress, talkedToday } from '../game/friends';
import { critterPortrait } from './dialog';
import { albumIcon, cropIcon, ICONS, type IconName } from './icons';

export type BookTab = 'road' | 'friends' | 'fest' | 'album' | 'mastery' | 'badges';
export const BOOK_TABS: [BookTab, string, IconName][] = [
  ['road', 'Yol', 'pointer'], ['friends', 'Dostlar', 'heart'], ['fest', 'Şenlik', 'chest'], ['album', 'Albüm', 'book'], ['mastery', 'Ustalık', 'star'], ['badges', 'Rozetler', 'medal'],
];

const fmt = (n: number) => n.toLocaleString('tr-TR');
const cropName = (id: string) => itemName(id);
const bar = (v: number, max: number) => `<div class="bk-bar"><i style="width:${Math.min(100, Math.round((v / Math.max(1, max)) * 100))}%"></i></div>`;
const stars = (n: number) => [0, 1, 2].map((i) => `<span class="st ${i < n ? 'on' : ''}">${ICONS.star}</span>`).join('');

export const itemIcon = (id: string): string => {
  const a = ALBUM_ITEM[id];
  return a ? albumIcon(a.shape, a.color) : cropIcon(id);
};

/** Defter panelinin gövdesi (sekmeye göre). */
export function bookBody(game: Game, tab: BookTab): string {
  switch (tab) {
    case 'fest': return festTab(game);
    case 'album': return albumTab(game);
    case 'mastery': return masteryTab(game);
    case 'badges': return badgesTab(game);
    case 'road': return roadTab(game);
    case 'friends': return friendsTab(game);
  }
}

/** Seviye yolu: sıradaki seviye üstte, sonra ileride açılacaklar, en altta açtıkların. */
function roadTab(game: Game): string {
  const s = game.state;
  const row = (level: number, items: Unlock[], cls: string) => {
    const ch = CHAPTERS.find((c) => c.level === level);
    const head = ch && ch.n > 1 ? `<div class="rd-ch">${ICONS[ch.icon]}<b>Bölüm ${ch.n}: ${ch.title}</b></div>` : '';
    const chips = items.filter((u) => !u.text.startsWith('Bölüm '))
      .map((u) => `<span class="rd-chip ${u.major ? 'major' : ''}">${ICONS[u.icon]}${u.text}</span>`).join('');
    return `${head}<div class="rd-row ${cls}"><span class="rd-lv">${level}</span><div class="rd-items">${chips || '<span class="rd-chip">Yeni görevler</span>'}</div></div>`;
  };
  const road = levelRoad(Math.max(ROAD_END, s.level + 1));
  const next = road.find((r) => r.level === s.level + 1);
  const need = xpToNext(s.level);
  const top = next ? `<div class="bk-card rd-next"><div class="bk-h">${ICONS.star}<b>Seviye ${numLoc(next.level)}</b><span class="bk-time">${fmt(s.xp)}/${fmt(need)} XP</span></div>
      ${bar(s.xp, need)}
      <div class="rd-items">${next.items.map((u) => `<span class="rd-chip ${u.major ? 'major' : ''}">${ICONS[u.icon]}${u.text}</span>`).join('') || '<span class="rd-chip">Yeni görevler</span>'}</div>
      <p class="bk-p">XP yalnızca işlerden gelir: Nine'nin ve misafirlerin ricaları, panodaki siparişler, Kalbe ikramlar.</p></div>` : '';
  const ahead = road.filter((r) => r.level > s.level + 1).map((r) => row(r.level, r.items, '')).join('');
  const past = road.filter((r) => r.level <= s.level).reverse().map((r) => row(r.level, r.items, 'past')).join('');
  return `${top}${ahead ? `<div class="bk-sub">İleride</div><div class="bk-card rd-list">${ahead}</div>` : ''}
    ${past ? `<div class="bk-sub">Açtıkların</div><div class="bk-card rd-list">${past}</div>` : ''}`;
}

function festTab(game: Game): string {
  const s = game.state;
  const t = now();
  const season = SEASONS[seasonOf(s, t)];
  const f = festival(game, t);
  const def = festivalDef(game, t);
  let fest = '';
  if (f) {
    const tasks = festTasks(game, t).map((task, i) => {
      const p = taskProgress(s, f.base, task);
      const done = p >= task.goal;
      const claimed = f.claimed.includes(i);
      const btn = claimed ? `<span class="bk-done">${ICONS.star}</span>`
        : done ? `<button class="buy small" data-fest-task="${i}">Al +${task.tokens}</button>`
        : `<span class="bk-tok">${ICONS.token}${task.tokens}</span>`;
      return `<div class="bk-task ${claimed ? 'claimed' : ''}"><div class="bk-tl"><span>${taskLabel(task.key, task.goal, cropName)}</span>${bar(p, task.goal)}<small>${fmt(p)}/${fmt(task.goal)}</small></div>${btn}</div>`;
    }).join('');
    const offers = festOffers(game).map((o) => {
      let ic: string, name: string, sold = false, sub = '';
      if (o.kind === 'piece') { ic = itemIcon(o.item); name = ALBUM_ITEM[o.item].name; sold = o.owned; }
      else if (o.kind === 'hat') { ic = ICONS.gift; name = HATS[o.hat].name; sold = o.owned; }
      else { ic = o.kind === 'gems' ? ICONS.gem : ICONS.coin; name = `+${fmt(o.count)}`; sold = o.left <= 0; sub = `<small>${o.left} hak</small>`; }
      const can = !sold && f.tokens >= o.cost;
      return `<div class="bk-offer ${sold ? 'sold' : ''}"><div class="bo-ic">${ic}</div><div class="bo-n">${name}${sub}</div>
        ${sold ? '<span class="bk-done">Alındı</span>' : `<button class="buy small ${can ? '' : 'cant'}" data-fest-buy="${o.id}">${ICONS.token}${o.cost}</button>`}</div>`;
    }).join('');
    fest = `<div class="bk-card fest" style="--fc:#${def.colors[0].toString(16).padStart(6, '0')}">
      <div class="bk-h">${ICONS.tent}<b>${def.name}</b><span class="bk-tokens">${ICONS.token}${f.tokens}</span></div>
      <p class="bk-p">${def.blurb} Mevsim ekini <b>${cropName(season.crop)}</b> her hasatta +${FEST_HARVEST_TOKENS} jeton verir.</p>
      <div class="bk-tasks">${tasks}</div>
      <div class="bk-sub">Festival tezgâhı</div>
      <div class="bk-offers">${offers}</div></div>`;
  } else {
    const d = daysToFestival(t);
    const lock = s.level < FEST_LEVEL ? ` (seviye ${numLoc(FEST_LEVEL)} açılır)` : '';
    fest = `<div class="bk-card soft"><div class="bk-h">${ICONS.tent}<b>${def.name}</b></div>
      <p class="bk-p">Her ayın 10–13'ünde pazarın batısında festival çadırı kurulur${lock}. ${d > 0 ? `Sonraki festivale <b>${d} gün</b> var.` : ''}</p></div>`;
  }
  const w = week(game, t);
  const pts = weekPoints(game);
  const chests = WEEK_CHESTS.map((need, i) => {
    const open = w.claimed.includes(i);
    const ready = !open && pts >= need;
    const r = weekChestReward(i, s.level);
    const tip = [r.coins ? `${ICONS.coin}${r.coins}` : '', r.gems ? `${ICONS.gem}${r.gems}` : '', r.album ? ICONS.book : ''].join('');
    return `<button class="wk-chest ${open ? 'open' : ready ? 'ready' : ''}" data-chest="${i}" style="left:${(need / WEEK_CHESTS[2]) * 100}%">${ICONS.chest}<small>${open ? '✓' : tip}</small></button>`;
  }).join('');
  const tasks = w.tasks.map((task) => {
    const p = taskProgress(s, w.base, task);
    const done = p >= task.goal;
    return `<div class="bk-task ${done ? 'claimed' : ''}"><div class="bk-tl"><span>${taskLabel(task.key, task.goal, cropName)}</span>${bar(p, task.goal)}<small>${fmt(p)}/${fmt(task.goal)}</small></div>${done ? `<span class="bk-done">${ICONS.star}</span>` : '<span class="bk-pt">+10</span>'}</div>`;
  }).join('');
  if (s.level < WEEK_LEVEL) {
    return `${fest}
    <div class="bk-card soft"><div class="bk-h">${ICONS.chest}<b>Hasat Şenliği</b></div>
      <p class="bk-p">Her pazartesi 8 görevlik yeni bir liste gelir, puan biriktikçe sandıklar açılır. Şenlik <b>seviye ${numLoc(WEEK_LEVEL)}</b> başlar.</p></div>`;
  }
  return `${fest}
    <div class="bk-card"><div class="bk-h">${ICONS.chest}<b>Hasat Şenliği</b><span class="bk-time">${ICONS.clock}${formatDuration(secondsToNextWeek(t))}</span></div>
      <div class="wk-track"><div class="wk-fill" style="width:${Math.min(100, (pts / WEEK_CHESTS[2]) * 100)}%"></div>${chests}</div>
      <div class="wk-pts">${pts} / ${WEEK_CHESTS[2]} puan · her pazartesi yeni liste</div>
      <div class="bk-tasks">${tasks}</div></div>`;
}

function albumTab(game: Game): string {
  const s = game.state;
  const owned = ALBUM_SETS.reduce((a, set) => a + set.items.filter((i) => s.album.items[i.id]).length, 0);
  const total = ALBUM_SETS.reduce((a, set) => a + set.items.length, 0);
  const sets = ALBUM_SETS.map((set) => {
    const n = set.items.filter((i) => s.album.items[i.id]).length;
    const done = s.album.done.includes(set.id);
    const fest = set.sources.includes('festival');
    const where = fest ? 'Festival tezgâhında' : ({ harvest: 'Hasatta', chop: 'Ağaç keserken', egg: 'Yumurta ve sütte', milk: 'Sütte', order: 'Siparişlerde', craft: 'Atölyede' } as Record<string, string>)[set.sources[0]];
    const tiles = set.items.map((i) => {
      const c = s.album.items[i.id] ?? 0;
      return `<div class="al-tile ${c ? 'has' : ''}"><div class="al-ic">${c ? albumIcon(i.shape, i.color) : '?'}</div><small>${c ? i.name : '???'}</small>${c > 1 ? `<b class="al-x">×${c}</b>` : ''}</div>`;
    }).join('');
    const prize = done ? `<span class="al-done">${ICONS.star} Tamamlandı${set.bonusText ? ` · ${set.bonusText}` : ''}</span>`
      : `<span class="al-prize">${where} bulunur · Ödül: ${ICONS.gem}${set.gems}${set.bonusText ? ` + ${set.bonusText.toLocaleLowerCase('tr')}` : ''}</span>`;
    return `<div class="bk-card ${done ? 'done' : ''}"><div class="bk-h"><b>${set.name}</b><span class="al-n">${n}/5</span></div>${prize}<div class="al-grid">${tiles}</div></div>`;
  }).join('');
  const hats = s.hats.map((h) => `<button class="hat-b ${s.hat === h ? 'on' : ''}" data-hat="${h}">${HATS[h]?.name ?? h}</button>`).join('');
  return `<div class="bk-note">${owned}/${total} eşya. Nadir eşyalar işler yapılırken ara sıra çıkar; set tamamlanınca kalıcı bonus gelir.</div>
    ${sets}
    <div class="bk-card"><div class="bk-h">${ICONS.gift}<b>Şapkalar</b></div><div class="hat-row">${hats}</div>
      <p class="bk-p">Festival tezgâhlarından yeni şapkalar alınır.</p></div>`;
}

function masteryTab(game: Game): string {
  const s = game.state;
  const ids = MASTERY_ITEMS.filter((id) => {
    const c = CROP_BY_ID[id];
    if (c) return c.unlockLevel <= s.level || (s.counters[`got:${id}`] ?? 0) > 0;
    return id === 'egg' ? s.coop.level > 0 : s.dairy.cows.length > 0;
  });
  const rows = ids.map((id) => {
    const n = s.counters[`got:${id}`] ?? 0;
    const goals = masteryGoals(id);
    const st = masteryStars(s, id);
    const next = goals[st];
    const perks = masteryPerks(id);
    const c = CROP_BY_ID[id];
    const tag = c?.season ? `<em class="ms-tag">${SEASONS[c.season].name}</em>` : c?.long ? '<em class="ms-tag">uzun</em>' : '';
    return `<div class="ms-row"><div class="ms-ic">${cropIcon(id)}</div>
      <div class="ms-mid"><div class="ms-name">${itemName(id)} ${tag}<span class="ms-stars">${stars(st)}</span></div>
        ${next ? `${bar(n, next)}<small>${fmt(n)}/${fmt(next)} · Sonraki: ${perks[st]}</small>` : `<small class="ms-max">Usta! ${perks.join(' · ')}</small>`}</div></div>`;
  }).join('');
  return `<div class="bk-note">Bir ürünü topladıkça ustalaşırsın. Her yıldız kalıcı bonus ve elmas verir <span style="white-space:nowrap">(${ICONS.gem}1 / 3 / 5).</span></div><div class="bk-card">${rows}</div>`;
}

/** Dostlar: her misafirin kalpleri, öğrenilen hediyeler ve sıradaki ödül. */
function friendsTab(game: Game): string {
  const s = game.state;
  const met = FRIEND_IDS.filter((id) => game.hasMet(id));
  if (!met.length) {
    return `<div class="bk-note">Seviye ${GUEST_BY_ID.diken.level}'da ilk misafir gelir. Onunla her gün sohbet et, ricalarını yap, sevdiği hediyeleri ver: dostluğunuz kalp kalp büyür.</div>`;
  }
  const tasteCls: Record<Taste, string> = { loved: 'lv', liked: 'lk', neutral: 'nt', disliked: 'dl' };
  const tasteName: Record<Taste, string> = { loved: 'Bayılır', liked: 'Sever', neutral: 'Fark etmez', disliked: 'Sevmez' };
  const cards = met.map((id) => {
    const f = s.friends[id];
    const p = heartProgress(s, id);
    const hearts = [0, 1, 2, 3, 4].map((i) => `<span class="fr-h ${i < p.hearts ? 'on' : ''}">${i < p.hearts ? ICONS.heart : ICONS.heartEmpty}</span>`).join('');
    const known = (f?.known ?? []).map((it) => ({ it, t: tasteOf(id, it) }))
      .sort((a, b) => ['loved', 'liked', 'neutral', 'disliked'].indexOf(a.t) - ['loved', 'liked', 'neutral', 'disliked'].indexOf(b.t));
    const chips = known.length
      ? known.map(({ it, t }) => `<span class="fr-chip ${tasteCls[t]}" title="${tasteName[t]}">${cropIcon(it)}${itemName(it)}</span>`).join('')
      : '<small>Henüz hediye vermedin. Ne sevdiğini hediye vererek öğrenirsin.</small>';
    const next = p.hearts < MAX_HEARTS
      ? `${bar(p.cur, p.need)}<small>${p.hearts + 1}. kalp: ${heartRewardText(id, p.hearts + 1)}</small>`
      : `<small class="ms-max">Can dostu! ${ICONS.heart}</small>`;
    const perks = [2, 3, 4].filter((h) => (f?.seen ?? 0) >= h).map((h) => `<li>${heartRewardText(id, h)}</li>`).join('')
      + ((f?.seen ?? 0) >= MAX_HEARTS ? `<li><b>${HELP[id].text}</b> · ${canHelp(s, id) ? 'bugün iş bekliyor' : 'bugün yardım etti'}</li>` : '');
    const today = [talkedToday(s, id) ? '' : 'sohbet', giftedToday(s, id) ? '' : 'hediye'].filter(Boolean);
    return `<div class="bk-card fr-card"><div class="fr-top"><div class="fr-pic">${critterPortrait(GUEST_BY_ID[id].look, p.hearts >= 3 ? 'love' : 'happy', s.worn[id] ?? [])}</div>
      <div class="ms-mid"><div class="ms-name">${GUEST_BY_ID[id].name}</div><div class="fr-hearts">${hearts}</div>${next}</div></div>
      ${perks ? `<ul class="fr-perks">${perks}</ul>` : ''}
      <div class="fr-chips">${chips}</div>
      ${today.length ? `<div class="fr-today">${ICONS.talk}Bugün: ${today.join(' ve ')} hakkın var</div>` : ''}</div>`;
  }).join('');
  return `<div class="bk-note">Her gün sohbet et (+${PTS.talk}), ricalarını bitir (+${PTS.quest}), günde bir hediye ver (sevdiği +${PTS.loved}). Her kalp bir sahne ve ödül getirir.</div>${cards}`;
}

function badgesTab(game: Game): string {
  const s = game.state;
  const got = BADGES.filter((b) => s.badges.includes(b.id)).length;
  const rows = BADGES.map((b) => {
    const has = s.badges.includes(b.id);
    const p = badgeProgress(s, b);
    return `<div class="bd-row ${has ? 'has' : ''}"><div class="bd-ic">${(ICONS as Record<string, string>)[b.icon] ?? ICONS.medal}</div>
      <div class="ms-mid"><div class="ms-name">${b.name}</div><small>${b.desc}</small>${has ? '' : bar(p, b.goal)}</div>
      ${has ? `<span class="bk-done">${ICONS.medal}</span>` : `<span class="bd-gem">${ICONS.gem}${b.gems}</span>`}</div>`;
  }).join('');
  return `<div class="bk-note">${got}/${BADGES.length} rozet</div><div class="bk-card">${rows}</div>`;
}

/** Giriş takvimi kartı. */
export function loginCardHtml(game: Game): string {
  const step = game.state.login.step;
  const tiles = LOGIN_REWARDS.map((r, i) => {
    const parts = [r.coins ? `${ICONS.coin}<b>${r.coins}</b>` : '', r.gems ? `${ICONS.gem}<b>${r.gems}</b>` : '', r.wood ? `${ICONS.wood}<b>${r.wood}</b>` : '', r.album ? `${ICONS.book}<b>Nadir</b>` : ''].filter(Boolean).join('');
    return `<div class="lg-day ${i < step ? 'past' : i === step ? 'now' : ''} ${i === 6 ? 'big' : ''}"><small>${i + 1}. gün</small><div class="lg-r">${parts}</div></div>`;
  }).join('');
  return `<div class="modal-back"><div class="panel interactive login-card">
    <div class="ch-ic">${ICONS.calendar}</div>
    <div class="ch-kicker">Günün ödülü</div>
    <h2>Hoş geldin!</h2>
    <p class="ch-blurb">Her gün gel, ödül al. Bir gün kaçırırsan sıfırlanmaz, kaldığın yerden devam eder.</p>
    <div class="lg-grid">${tiles}</div>
    <button class="buy wide" data-login>Al</button>
  </div></div>`;
}

/** Yeni mevsim kartı. */
export function seasonCardHtml(def: SeasonDef): string {
  const icon = { spring: ICONS.tulip, summer: ICONS.sun, autumn: ICONS.leaf, winter: ICONS.snow }[def.id];
  return `<div class="modal-back"><div class="panel interactive chapter-card season-card ${def.id}">
    <div class="ch-ic">${icon}</div>
    <div class="ch-kicker">Yeni mevsim</div>
    <h2>${def.name}</h2>
    <p class="ch-blurb">${def.blurb}</p>
    <div class="ch-list">
      <div>${cropIcon(def.crop)}<span>Mevsim ekini: <b>${itemName(def.crop)}</b> (seviye ${SEASON_CROP_LEVEL})</span></div>
      <div>${ICONS.tent}<span>${def.festival.name}: her ayın 10–13'ü</span></div>
      <div>${ICONS.book}<span>Festival albüm seti ve şapkası tezgâhta</span></div>
    </div>
    <button class="buy wide" data-season-go>Harika!</button>
  </div></div>`;
}

const offerHtml = (o: TraderOffer, i: number, bought: boolean, coins: number): string => {
  let ic: string, name: string;
  if (o.kind === 'album') { ic = itemIcon(o.item); name = `Nadir eşya: ${ALBUM_ITEM[o.item].name}`; }
  else if (o.kind === 'goods') { ic = cropIcon(o.item); name = `${o.count} ${itemName(o.item).toLocaleLowerCase('tr')} (indirimli)`; }
  else if (o.kind === 'wood') { ic = ICONS.wood; name = `${o.count} odun`; }
  else { ic = ICONS.gem; name = `${o.count} elmas`; }
  return `<div class="bk-offer wide ${bought ? 'sold' : ''}"><div class="bo-ic">${ic}</div><div class="bo-n">${name}</div>
    ${bought ? '<span class="bk-done">Alındı</span>' : `<button class="buy small ${coins >= o.coins ? '' : 'cant'}" data-trade="${i}">${ICONS.coin}${fmt(o.coins)}</button>`}</div>`;
};

/** Gezgin tüccar paneli. */
export function traderHtml(game: Game): string {
  const visit = traderVisit(game);
  const tm = traderTiming(game);
  const face = critterPortrait(TRADER_LOOK, 'happy');
  const body = visit
    ? traderOffers(game, visit).map((o, i) => offerHtml(o, i, traderBought(game, visit).includes(i), game.state.coins)).join('')
    : '<p class="bk-p">Çıngıl yola çıktı.</p>';
  return `<div class="modal-back"><div class="panel interactive trader-panel">
    <div class="panel-head"><span class="ph-gap"></span><h2>${TRADER_NAME}</h2><button class="close">✕</button></div>
    <div class="tr-top"><div class="tr-face">${face}</div><p>"Uzak adalardan getirdim! Her şeyden yalnızca bir tane, kaçırma." <small>${ICONS.clock}${tm.here ? `${formatDuration(tm.seconds)} sonra gidiyor` : ''}</small></p></div>
    <div class="bk-offers col">${body}</div>
  </div></div>`;
}
