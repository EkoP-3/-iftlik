/**
 * Misafirler (5. bölüm): seviye 26'dan itibaren her 2 seviyede mantar eve ya da çevresine yeni biri gelir.
 * Nane Nine günde 3 görev verir; geri kalan ricalar misafirlerden gelir (her biri günde 1).
 */
import { GIVER_NAMES } from './names';
import {
  choiceTemplate, dative, fitBasket, itemLabel, prefer, riddleTemplate, visitTemplate, type Line, type QuestCtx, type QuestTemplate,
} from './quests';

/** Misafir ricası: ürün ve sepete göre ayarlanmış adet. */
const ask = (item: string, want: number, c: QuestCtx) => ({ item, count: fitBasket(want, c, item) });

/** 3B model ve portre için görünüş. */
export interface CritterLook {
  body: number;
  belly: number;
  ear: 'round' | 'long' | 'pointy' | 'tuft' | 'none';
  snout: 'round' | 'beak' | 'wide';
  /** Kirpi dikenleri. */
  spines?: number;
  tail: 'puff' | 'long' | 'none';
  acc: 'postcap' | 'apron' | 'tophat' | 'scarf' | 'glasses' | 'bow';
  accColor: number;
  scale: number;
  /** Portre arka planı. */
  bg: string;
}

export interface GuestDef {
  id: string;
  name: string;
  /** Geldiği oyuncu seviyesi. */
  level: number;
  /** Nerede durur: mantar evin içinde mi, dışarıda mı. */
  where: 'house' | 'out';
  /** Durduğu yer (x, z) ve oturuyorsa yüksekliği. */
  pos: [number, number];
  y?: number;
  look: CritterLook;
  /** İlk karşılaşmada söyledikleri. */
  hello: Line[];
  templates: QuestTemplate[];
}

const crop = prefer;

export const GUESTS: GuestDef[] = [
  {
    id: 'diken', name: GIVER_NAMES.diken, level: 26, where: 'out', pos: [-2.9, -2.6],
    look: { body: 0xc99a6a, belly: 0xffe2c4, ear: 'round', snout: 'round', spines: 0x8a5a36, tail: 'none', acc: 'postcap', accColor: 0x5aa8ff, scale: 0.9, bg: '#e6f2ff' },
    hello: [
      { who: 'diken', mood: 'surprised', text: 'Merhaba! Ben Diken, adanın yeni postacısıyım. Nane Nine\'ye mektup getirdim, çay da içtik!' },
      { who: 'diken', mood: 'happy', text: 'Köydekiler senin ürünlerini çok seviyor. Arada bana yardım eder misin?' },
    ],
    templates: [
      {
        feasible: (c) => c.coop > 0,
        pick: (n, c) => ask('egg', 3 + n, c),
        make: (count) => ({
          title: `Diken'e ${count} yumurta ver`, goal: { type: 'deliver', count, crop: 'egg' },
          reward: { coins: 40 + count * 12, xp: 10 + count },
          intro: [{ who: 'diken', mood: 'neutral', text: `Köyün fırıncısı ${count} yumurta sipariş etti. Paketleyip götüreyim!` }],
          outro: [{ who: 'diken', mood: 'happy', text: 'Tık tık, teslim edildi! Fırıncı sana selam söyledi.' }],
        }),
      },
      {
        feasible: () => true,
        pick: (n, c) => ask(crop(c, ['wheat']), 5 + n, c),
        make: (count, item = 'wheat') => ({
          title: `Diken'e ${count} ${itemLabel(item)} ver`, goal: { type: 'deliver', count, crop: item },
          reward: { coins: 30 + count * 8, xp: 8 + count },
          intro: [{ who: 'diken', mood: 'wink', text: `Değirmenci teyzeye ${count} ${itemLabel(item)} götürmem lazım. Var mı sende?` }],
          outro: [{ who: 'diken', mood: 'happy', text: 'Harika! Kargo yola çıktı. Dikenlerime takılmadı bile!' }],
        }),
      },
      visitTemplate('diken', {
        gifts: ['mektup', 'kartpostal', 'paket'],
        title: (to, gift) => `${dative(to)} ${gift} götür`,
        intro: (to, gift) => [
          { who: 'diken', mood: 'sad', text: 'Bugün çantam ağzına kadar dolu, ayacıklarım şişti...' },
          { who: 'diken', mood: 'happy', text: `Şu ${gift} ${GIVER_NAMES.nine === to ? 'Nine\'nin' : `${to} için`}. Benim yerime götürür müsün?` },
        ],
        handover: (to, gift) => [
          { who: to, mood: 'surprised', text: `Bana ${gift} mı var? Kimden acaba...` },
          { who: to, mood: 'love', text: 'Aa, eski bir dosttan! Diken\'e teşekkürlerimi ilet.' },
        ],
        outro: [{ who: 'diken', mood: 'happy', text: 'Sen olmasan ne yapardım! Al bakalım, postacı bahşişi.' }],
        reward: { coins: 50, xp: 12, gems: 1 },
      }),
      {
        feasible: (c) => c.coop > 0,
        pick: (n, c) => ask('egg', 2 + n, c),
        make: (count) => ({
          title: `Acele! Diken'e ${count} yumurta ver`, goal: { type: 'deliver', count, crop: 'egg' },
          reward: { coins: 30 + count * 10, xp: 8 + count },
          bonus: { seconds: 300 + count * 15, reward: { coins: 25, gems: 1 } },
          intro: [{ who: 'diken', mood: 'surprised', text: `Eyvah! Akşam teknesi kalkmadan ${count} yumurta göndermem lazım. Çabuk getirirsen bahşişi ikiye katlarım!` }],
          outro: [{ who: 'diken', mood: 'happy', text: 'Tekne düdüğünü çaldı, yumurtalar yolda! Teşekkürler!' }],
        }),
      },
    ],
  },
  {
    id: 'pamuk', name: GIVER_NAMES.pamuk, level: 28, where: 'house', pos: [-1.35, 1.55], y: 0.36,
    look: { body: 0xf6f0ea, belly: 0xffffff, ear: 'long', snout: 'round', tail: 'puff', acc: 'apron', accColor: 0xff9ec7, scale: 0.85, bg: '#ffe9f1' },
    hello: [
      { who: 'pamuk', mood: 'love', text: 'Aaa, Nane\'nin torunu sen misin? Ben Pamuk, Nane\'nin en eski örgü arkadaşıyım!' },
      { who: 'pamuk', mood: 'happy', text: 'Artık her gün çaya geliyorum. Bahçenden bir şeyler getirirsen sana güzel şeyler örerim.' },
    ],
    templates: [
      {
        feasible: () => true,
        pick: (n, c) => ask(crop(c, ['strawberry', 'carrot']), 4 + n, c),
        make: (count, item = 'carrot') => ({
          title: `Pamuk Teyze'ye ${count} ${itemLabel(item)} ver`, goal: { type: 'deliver', count, crop: item },
          reward: { coins: 50 + count * 10, xp: 10 + count, gems: 1 },
          intro: [{ who: 'pamuk', mood: 'happy', text: `Torunlarım gelecek, ${count} ${itemLabel(item)} ile tatlı yapacağım. Getirir misin canım?` }],
          outro: [{ who: 'pamuk', mood: 'love', text: 'Çok tatlısın! Al bakalım, bu da benden.' }],
        }),
      },
      {
        feasible: (c) => c.cows > 0,
        pick: (n, c) => ask('milk', 2 + n, c),
        make: (count) => ({
          title: `Pamuk Teyze'ye ${count} süt ver`, goal: { type: 'deliver', count, crop: 'milk' },
          reward: { coins: 60 + count * 14, xp: 12 + count },
          intro: [{ who: 'pamuk', mood: 'wink', text: `Nane'ye sürpriz kazandibi yapacağım. ${count} şişe süt getirir misin? Sakın söyleme!` }],
          outro: [{ who: 'pamuk', mood: 'love', text: 'Şşş, aramızda! Kazandibi harika olacak.' }],
        }),
      },
      visitTemplate('pamuk', {
        gifts: ['örgü atkı', 'yün bere', 'minik eldiven'],
        title: (to, gift) => `${dative(to)} ${gift} götür`,
        intro: (to, gift) => [
          { who: 'pamuk', mood: 'happy', text: `Bütün gece ördüm canım! Bu ${gift} ${to} için.` },
          { who: 'pamuk', mood: 'wink', text: 'Dizlerim yolu çekmez, sen götürür müsün?' },
        ],
        handover: (to, gift) => [
          { who: to, mood: 'surprised', text: `Bu ${gift} benim mi? Pamuk Teyze mi ördü?` },
          { who: to, mood: 'happy', text: 'Pamuk Teyze\'ye benim için kocaman teşekkür et, olur mu?' },
        ],
        outro: [{ who: 'pamuk', mood: 'love', text: 'Beğendi mi? Oh, içim ısındı. Al canım, bu da senin zahmetin.' }],
        reward: { coins: 55, xp: 12, gems: 1 },
      }),
      choiceTemplate({
        pool: (c) => c.crops.filter((x) => x !== 'wheat'),
        intro: (a, b) => [{ who: 'pamuk', mood: 'happy', text: `Torunlarıma reçel yapacağım ama hangisinden? ${a} ya da ${b}, hangisi varsa!` }],
        outro: [{ who: 'pamuk', mood: 'love', text: 'Kavanozlar doldu! Bir tanesini sana ayırdım.' }],
      }),
    ],
  },
  {
    id: 'virak', name: GIVER_NAMES.virak, level: 30, where: 'out', pos: [10.2, 10.0],
    look: { body: 0x7bd96a, belly: 0xe8ffd0, ear: 'none', snout: 'wide', tail: 'none', acc: 'tophat', accColor: 0x6b4fa0, scale: 0.9, bg: '#eaffdf' },
    hello: [
      { who: 'virak', mood: 'happy', text: 'Vırak! Ben gezgin tüccar Vırak. Bütün adaları dolaştım, en güzel pazar burada!' },
      { who: 'virak', mood: 'wink', text: 'Tezgâhın yanında kamp kurdum. İyi alışveriş yaparsan sana kâr payı veririm!' },
    ],
    templates: [
      {
        feasible: () => true,
        pick: (n) => ({ count: 120 + Math.min(n, 20) * 40 }),
        make: (count) => ({
          title: `Pazarda ${count} altın kazan`, goal: { type: 'earn', count },
          reward: { coins: Math.round(count * 0.35), xp: 12 + Math.round(count / 25), gems: 1 },
          intro: [{ who: 'virak', mood: 'wink', text: `Pazarda ${count} altınlık satış yap, sana kâr payı vereyim. Vırak sözü!` }],
          outro: [{ who: 'virak', mood: 'happy', text: 'Vıraaak! Tam bir tüccarsın. Al bakalım payını.' }],
        }),
      },
      {
        feasible: (c) => c.crops.includes('corn'),
        pick: (n, c) => ask('corn', 4 + n, c),
        make: (count, item = 'corn') => ({
          title: `Vırak'a ${count} ${itemLabel(item)} ver`, goal: { type: 'deliver', count, crop: item },
          reward: { coins: 60 + count * 14, xp: 12 + count },
          intro: [{ who: 'virak', mood: 'surprised', text: `Uzak adada mısıra bayılıyorlar! Bana ${count} koçan bulur musun?` }],
          outro: [{ who: 'virak', mood: 'happy', text: 'Teknem doldu! Bir sonraki seferde sana hediye getiririm.' }],
        }),
      },
      choiceTemplate({
        intro: (a, b) => [
          { who: 'virak', mood: 'wink', text: `Vırak! İki müşterim var, ikisi de acele ediyor. ${a} ya da ${b}, hangisini getirirsen ona satarım.` },
        ],
        outro: [{ who: 'virak', mood: 'happy', text: 'Anlaşma tamam! Vırak hiç sözünden dönmez.' }],
        reward: (count) => ({ coins: 55 + count * 11, xp: 10 + count, gems: 1 }),
      }),
      {
        feasible: () => true,
        // Süre sabit (8 dakika): hedef sınırsız büyürse bonus bir gün imkânsız olurdu.
        pick: (n) => ({ count: 100 + Math.min(n, 20) * 30 }),
        make: (count) => ({
          title: `Acele! Pazarda ${count} altın kazan`, goal: { type: 'earn', count },
          reward: { coins: Math.round(count * 0.3), xp: 12 + Math.round(count / 25) },
          bonus: { seconds: 480, reward: { gems: 2 } },
          intro: [
            { who: 'virak', mood: 'surprised', text: `Pazar kapanmadan ${count} altınlık satış yapabilir misin? Tam bir tüccar sınavı!` },
            { who: 'virak', mood: 'wink', text: 'Sekiz dakikada yaparsan iki parlak taş benden. Vırak!' },
          ],
          outro: [{ who: 'virak', mood: 'happy', text: 'Vıraaak! Senden iyi tüccar olur.' }],
        }),
      },
    ],
  },
  {
    id: 'findik', name: GIVER_NAMES.findik, level: 32, where: 'out', pos: [-11.0, 1.6],
    look: { body: 0xa8703f, belly: 0xe8c49a, ear: 'round', snout: 'round', tail: 'puff', acc: 'scarf', accColor: 0xff6b6b, scale: 1.15, bg: '#fff0de' },
    hello: [
      { who: 'findik', mood: 'happy', text: 'Selam küçük çiftçi! Ben Fındık. Korudaki ağaçların bekçisiyim.' },
      { who: 'findik', mood: 'wink', text: 'Her ağaç kesildiğinde yenisi biter, ben de onlara şarkı söylerim. Bana odun lazım olursa söylerim!' },
    ],
    templates: [
      {
        feasible: () => true,
        pick: (n) => ({ count: 3 + Math.min(n, 6) }),
        make: (count) => ({
          title: `Korudan ${count} ağaç kes`, goal: { type: 'chop', count },
          reward: { coins: 30 + count * 12, xp: 8 + count * 2 },
          intro: [{ who: 'findik', mood: 'neutral', text: `Koru çok sıklaştı, fidanlara güneş lazım. ${count} ağaç keser misin?` }],
          outro: [{ who: 'findik', mood: 'happy', text: 'Bak, fidanlar güneşe gülümsüyor! Teşekkürler dostum.' }],
        }),
      },
      {
        feasible: () => true,
        pick: (n) => ({ count: 8 + Math.min(n, 8) * 2 }),
        make: (count) => ({
          title: `Fındık'a ${count} odun ver`, goal: { type: 'deliverWood', count },
          reward: { coins: 40 + count * 5, xp: 10 + count, gems: 1 },
          intro: [{ who: 'findik', mood: 'happy', text: `Kış için kulübeme ${count} odun istiflemeliyim. Yardım eder misin?` }],
          outro: [{ who: 'findik', mood: 'love', text: 'Kulübem sıcacık olacak! Kışın sana bal getiririm.' }],
        }),
      },
      {
        feasible: () => true,
        pick: (n) => ({ count: 3 + Math.min(n, 5) }),
        make: (count) => ({
          title: `Acele! ${count} ağaç kes`, goal: { type: 'chop', count },
          reward: { coins: 30 + count * 10, xp: 8 + count * 2 },
          bonus: { seconds: 120 + count * 40, reward: { coins: 30, gems: 1 } },
          intro: [
            { who: 'findik', mood: 'surprised', text: 'Fırtına geliyor! Yaşlı ağaçlar devrilmeden kesmemiz lazım.' },
            { who: 'findik', mood: 'neutral', text: `${count} ağaç kes. Fırtınadan önce yetişirsen ballı çöreğim senin!` },
          ],
          outro: [{ who: 'findik', mood: 'happy', text: 'Koru güvende! Sen gerçek bir oduncusun.' }],
        }),
      },
    ],
  },
  {
    id: 'bilge', name: GIVER_NAMES.bilge, level: 34, where: 'house', pos: [-3.3, -1.6], y: 0.55,
    look: { body: 0x9a7a5a, belly: 0xf3e2c4, ear: 'tuft', snout: 'beak', tail: 'none', acc: 'glasses', accColor: 0xd9a066, scale: 0.85, bg: '#f5ecff' },
    hello: [
      { who: 'bilge', mood: 'neutral', text: 'Huu huu. Ben Bilge. Deden ile yıllarca yıldızları izledik. Şimdi bu koltuk benim.' },
      { who: 'bilge', mood: 'wink', text: 'Toprak sabırlı olanı sever. Arada sana küçük ödevler veririm, huu.' },
    ],
    templates: [
      {
        feasible: () => true,
        pick: (n) => ({ count: 5 + Math.min(n, 7) }),
        make: (count) => ({
          title: `${count} kez ekim yap`, goal: { type: 'plant', count },
          reward: { coins: 40 + count * 8, xp: 10 + count, gems: 1 },
          intro: [{ who: 'bilge', mood: 'neutral', text: `Ekilen her tohum bir umuttur. Bugün ${count} tohum ek, huu.` }],
          outro: [{ who: 'bilge', mood: 'happy', text: 'Toprak sana teşekkür ediyor. Ben de. Huu huu.' }],
        }),
      },
      {
        feasible: (c) => c.upgradesLeft > 0,
        pick: () => ({ count: 1 }),
        make: (count) => ({
          title: 'Dükkândan 1 güçlendirme al', goal: { type: 'upgrade', count },
          reward: { coins: 80, xp: 16, gems: 2 },
          intro: [{ who: 'bilge', mood: 'wink', text: 'İyi alet, yarım iştir. Dükkândan bir güçlendirme al, huu.' }],
          outro: [{ who: 'bilge', mood: 'happy', text: 'Bilge bir seçim. Al bakalım, bunlar da yolda lazım olur.' }],
        }),
      },
      riddleTemplate('bilge', {
        intro: 'Huu huu. Akıl, bilmeceyle bilenir. Dinle bakalım...',
        outro: (item) => `Huu! Elbette ${item}. Sen bilge bir çiftçisin.`,
      }, (count) => ({ coins: 60 + count * 10, xp: 12 + count, gems: 2 })),
    ],
  },
  {
    id: 'mirnav', name: GIVER_NAMES.mirnav, level: 36, where: 'out', pos: [1.2, -14.6],
    look: { body: 0xffb35c, belly: 0xfff1dc, ear: 'pointy', snout: 'round', tail: 'long', acc: 'bow', accColor: 0xff6b8a, scale: 0.8, bg: '#fff4e0' },
    hello: [
      { who: 'mirnav', mood: 'love', text: 'Mırrr... Merhaba! Mandıradan süt kokusu geldi, ben de geldim. Adım Mırnav!' },
      { who: 'mirnav', mood: 'wink', text: 'Kümesle mandıranın arasında güneşleniyorum. Arada bana bir şeyler getirirsen... mırr.' },
    ],
    templates: [
      {
        feasible: (c) => c.cows > 0 || c.coop > 0,
        pick: (n, c) => ask(c.cows > 0 ? 'milk' : 'egg', 2 + n, c),
        make: (count, item = 'milk') => ({
          title: `Mırnav'a ${count} ${itemLabel(item)} ver`, goal: { type: 'deliver', count, crop: item },
          reward: { coins: 50 + count * 14, xp: 12 + count, gems: 1 },
          intro: [{ who: 'mirnav', mood: 'happy', text: `Kedi kardeşlerim aç... ${count} ${itemLabel(item)} getirir misin? Mırr?` }],
          outro: [{ who: 'mirnav', mood: 'love', text: 'Mırrrr! Bütün kediler sana bayılıyor artık.' }],
        }),
      },
      {
        feasible: () => true,
        pick: (n) => ({ count: 4 + Math.min(n, 6) }),
        make: (count) => ({
          title: `${count} kez ekim yap`, goal: { type: 'plant', count },
          reward: { coins: 40 + count * 8, xp: 10 + count },
          intro: [{ who: 'mirnav', mood: 'wink', text: 'Tarlanın kenarında kelebek kovalamak istiyorum. Biraz çiçeklensin diye ekim yapar mısın?' }],
          outro: [{ who: 'mirnav', mood: 'happy', text: 'Kelebekler geldi! Mırr, en güzel gün.' }],
        }),
      },
      choiceTemplate({
        pool: (c) => [...(c.cows > 0 ? ['milk'] : []), ...(c.coop > 0 ? ['egg'] : []), prefer(c, ['corn', 'carrot'])],
        intro: (a, b) => [{ who: 'mirnav', mood: 'love', text: `Mırrr... Kedi kardeşlerim için ziyafet! ${a} ya da ${b}. Hangisi olursa, mırr!` }],
        outro: [{ who: 'mirnav', mood: 'happy', text: 'Ziyafet başladı! Bütün kediler sana mırlıyor.' }],
        reward: (count) => ({ coins: 50 + count * 12, xp: 11 + count, gems: 1 }),
      }),
    ],
  },
];

export const GUEST_BY_ID: Record<string, GuestDef> = Object.fromEntries(GUESTS.map((g) => [g.id, g]));
