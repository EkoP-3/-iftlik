/**
 * Nane Nine'nin görevleri.
 * Hikâye: Oyuncu, ninesinin uzun süredir bakımsız kalan adadaki çiftliğine gelir.
 * Nane Nine mantar evde, rahmetli Dede'nin kurduğu küçük serada yaşar. Her görevle
 * çiftlik biraz daha canlanır, Nine de anılarını paylaşır.
 */

export type Mood = 'happy' | 'sad' | 'surprised' | 'wink' | 'neutral' | 'love';

export interface Line {
  /** Konuşan: 'nine', 'you' ya da bir misafirin kimliği (ör. 'diken'). */
  who: string;
  text: string;
  mood?: Mood;
}

/**
 * Görev hedefleri.
 * - Sayaç hedefleri (plant, earn, chop, unlock, upgrade): bir önceki görevin ödülünden beri yapılanlar sayılır.
 *   Böylece bekleme sırasında erkenden yapılan işler de geçerli olur.
 * - Teslim hedefleri (deliver, deliverWood): eldeki ürün / odun sayılır; satılırsa düşer, teslimde alınır.
 * - Durum hedefleri (build, cows): kümes seviyesi / inek sayısı.
 */
export type Goal =
  | { type: 'plant'; count: number; crop?: string }
  | { type: 'earn'; count: number }
  | { type: 'chop'; count: number }
  | { type: 'unlock'; count: number }
  | { type: 'upgrade'; count: number }
  /** Sepetten ürün teslim et (ekin, yumurta, süt). Konuşunca alınır. */
  | { type: 'deliver'; count: number; crop: string }
  /** Odun teslim et (konuşunca alınır). */
  | { type: 'deliverWood'; count: number }
  /** Kümesi kur (kümes seviyesi en az count). */
  | { type: 'build'; count: number }
  /** Mandırada en az count inek olsun. */
  | { type: 'cows'; count: number };

export const isDeliver = (g: Goal): g is Extract<Goal, { type: 'deliver' | 'deliverWood' }> =>
  g.type === 'deliver' || g.type === 'deliverWood';

export interface Reward {
  coins?: number;
  gems?: number;
  xp?: number;
  wood?: number;
}

export interface QuestDef {
  id: string;
  title: string;
  goal: Goal;
  reward: Reward;
  /** Görev verilirken söylenenler. */
  intro: Line[];
  /** Görev tamamlanınca söylenenler. */
  outro: Line[];
  /** Görev listesinde açılması için gereken seviye. */
  minLevel?: number;
  /** Kabul butonunun yazısı (varsayılan: "Hallederim!"). */
  accept?: string;
}

import { PRODUCTS } from './animals';
import { CROP_BY_ID } from './crops';

export const NPC_NAME = 'Nane Nine';
/** Nine günde en fazla bu kadar görev verir; gerisi misafirlerden. */
export const NINE_DAILY = 3;
/** Misafirler günde birer görev verir. */
export const GUEST_DAILY = 1;

/** Ürünün küçük harfli adı (görev metinleri için). */
export function itemLabel(id: string): string {
  return (CROP_BY_ID[id]?.name ?? PRODUCTS[id]?.name ?? id).toLocaleLowerCase('tr-TR');
}
export const PLAYER_NAME = 'Sen';

const VOWELS = 'aeıioöuüAEIİOÖUÜ';
/** Türkçe yönelme eki: "Nane Nine" → "Nane Nine'ye", "Gezgin Vırak" → "Gezgin Vırak'a". */
export function dative(name: string): string {
  let last = '';
  for (const ch of name) if (VOWELS.includes(ch)) last = ch;
  const suf = 'aıouAIOU'.includes(last) ? 'a' : 'e';
  return `${name}'${VOWELS.includes(name[name.length - 1]) ? 'y' : ''}${suf}`;
}

export const STORY_QUESTS: QuestDef[] = [
  {
    id: 'q1', title: '3 tarlaya buğday ek', goal: { type: 'plant', count: 3, crop: 'wheat' },
    reward: { coins: 15, xp: 4 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Aaa! Kapı mı çaldı? Yoksa... sen misin evladım?' },
      { who: 'nine', mood: 'love', text: 'Ne kadar da büyümüşsün! Gel, gel, sarılayım şöyle...' },
      { who: 'nine', mood: 'sad', text: 'Deden gittiğinden beri tarlalar sessiz. Benim de dizlerim eskisi gibi değil...' },
      { who: 'nine', mood: 'happy', text: 'Ama sen geldin ya! Hadi, şu tarlalara buğday ekelim. Toprak seni özlemiştir.' },
    ],
    accept: 'Merak etme Nine, buradayım!',
    outro: [
      { who: 'nine', mood: 'happy', text: 'Pencereden izledim, tıpkı deden gibi ekiyorsun! Tohumu toprağa öyle bir bırakıyordu ki...' },
      { who: 'nine', mood: 'wink', text: 'Al bakalım, ilk harçlığın. Benden söylemesi!' },
    ],
  },
  {
    id: 'q2', title: "Nine'ye 9 buğday getir", goal: { type: 'deliver', count: 9, crop: 'wheat' },
    reward: { coins: 30, xp: 6 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Buğdaylar sararınca üstüne git, hasat et. Sırtındaki sepet dedenindir, ona iyi bak.' },
      { who: 'nine', mood: 'happy', text: 'Kilere un lazım. Dokuz başak getir, sofraya bereket gelsin. Ama pazarda satma ha, onlar benim!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Şu altın başaklara bak! Kokusu bile çocukluğumu hatırlattı.' },
    ],
  },
  {
    id: 'q3', title: "Nine'ye 6 odun getir", goal: { type: 'deliverWood', count: 6 },
    reward: { coins: 25, xp: 6, gems: 1 },
    intro: [
      { who: 'nine', mood: 'sad', text: 'Sobamız soğudu evladım. Bana 6 odun getirir misin?' },
      { who: 'nine', mood: 'neutral', text: 'Batıdaki koruya git. Dedenin baltasıyla her ağaçtan 3 odun çıkar.' },
      { who: 'nine', mood: 'wink', text: 'Merak etme, kestiğin ağacın yerine yenisi biter. Bu ada cömerttir.' },
    ],
    outro: [
      { who: 'nine', mood: 'happy', text: 'Oh, sobaya attım bile, sıcacık oldu! Fazla odunun olursa yeni tarlaların çitine kullan.' },
      { who: 'nine', mood: 'wink', text: 'Bu parlak taşı da dedenin çekmecesinde buldum. Senin olsun.' },
    ],
  },
  {
    id: 'q4', title: 'Pazarda 40 altın kazan', goal: { type: 'earn', count: 40 },
    reward: { coins: 30, xp: 7 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Ürünleri pazara götür. Tezgâhtaki çizgili tente dedenin eseridir.' },
      { who: 'nine', mood: 'happy', text: '40 altın kazanırsan, sana bir sır vereceğim!' },
    ],
    outro: [
      { who: 'nine', mood: 'wink', text: 'Sır mı? Dede aslında hep benden kötü pazarlık yapardı. Hihi!' },
    ],
  },
  {
    id: 'q5', title: "Nine'ye 6 buğday getir", goal: { type: 'deliver', count: 6, crop: 'wheat' },
    reward: { coins: 40, xp: 8, gems: 2 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Bugün içimden ekmek yapmak geldi. Dedenin en sevdiği o ballı ekmekten.' },
      { who: 'nine', mood: 'happy', text: 'Bana sepetinde 6 buğdayla gel, gerisini ben hallederim.' },
    ],
    outro: [
      { who: 'nine', mood: 'sad', text: 'Fırından gelen bu koku... Sanki deden şimdi kapıdan girecek gibi.' },
      { who: 'nine', mood: 'love', text: 'İyi ki geldin evladım. Bu ev yeniden ev oldu.' },
    ],
  },
  {
    id: 'q6', title: 'Yeni bir tarla aç', goal: { type: 'unlock', count: 1 },
    reward: { coins: 50, xp: 10, gems: 1 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Tabelalı otlu alanları gördün mü? Eskiden oralar da tarlaydı!' },
      { who: 'nine', mood: 'happy', text: 'Biraz altın ve çit için birkaç odunla oraları yeniden açabilirsin. Haydi, çiftliği büyütelim!' },
    ],
    outro: [
      { who: 'nine', mood: 'happy', text: 'Çiftlik büyüyor! Yeni çit de ne güzel olmuş, tıpkı dedeninki gibi.' },
    ],
  },
  {
    id: 'q7', title: "Nine'ye 6 havuç getir", goal: { type: 'deliver', count: 6, crop: 'carrot' }, minLevel: 2,
    reward: { coins: 60, xp: 12 },
    intro: [
      { who: 'nine', mood: 'wink', text: 'Bana bak, havuç ekmeyi biliyor musun? Gözlere iyi gelir. Bak bana, gözlüğe rağmen her şeyi görüyorum!' },
      { who: 'nine', mood: 'happy', text: 'Altı turuncu havuç getir, akşama çorba yapalım.' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Ne güzel havuçlar! Çorbanın en güzel yeri, seninle içmek olacak.' },
    ],
  },
  {
    id: 'q8', title: "Nine'ye 12 odun getir", goal: { type: 'deliverWood', count: 12 },
    reward: { coins: 70, xp: 14, gems: 1 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Seranın camları çatırdıyor. Kış gelmeden çerçeveleri onarmam lazım.' },
      { who: 'nine', mood: 'happy', text: 'Bana 12 odun getirirsen çerçeveleri birlikte yenileriz.' },
    ],
    outro: [
      { who: 'nine', mood: 'happy', text: 'Ne kadar da güçlüsün! Dedene çekmişsin, o da baltayı tüy gibi sallardı.' },
    ],
  },
  {
    id: 'c1', title: 'Tavuk kümesini kur', goal: { type: 'build', count: 1 }, minLevel: 3,
    reward: { coins: 40, xp: 10, gems: 1 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Evladım, bugün komşu köyden iki tombul tavuk geldi! Deden onları hep çok severdi.' },
      { who: 'nine', mood: 'sad', text: 'Ama zavallıcıkların başını sokacak bir yuvası yok...' },
      { who: 'nine', mood: 'happy', text: 'Tarlanın kuzeyinde eski kümesin yeri duruyor. Biraz altın, biraz odunla oraya yeni bir kümes kuralım mı?' },
    ],
    accept: 'Kümesi kuruyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Duydun mu? Gıt gıt gıdak! Mutlu oldular, belli!' },
      { who: 'nine', mood: 'wink', text: 'Kümesi geliştirdikçe tavuk da yumurta da çoğalır, söylemedi deme.' },
    ],
  },
  {
    id: 'c2', title: "Nine'ye 6 yumurta getir", goal: { type: 'deliver', count: 6, crop: 'egg' },
    reward: { coins: 50, xp: 10 },
    intro: [
      { who: 'nine', mood: 'happy', text: 'Tavuklar her biraz da bir yumurtlar. Kümesin üstünde yumurta görünce git, topla.' },
      { who: 'nine', mood: 'wink', text: 'Bana altı yumurta getirirsen Dede\'nin meşhur kekini yaparız!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Ne taze yumurtalar! Kek fırında. Fazlası olursa pazarda da iyi para eder.' },
    ],
  },
  {
    id: 'q9', title: '2 güçlendirme al', goal: { type: 'upgrade', count: 2 },
    reward: { coins: 80, xp: 16 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Dükkândaki aletlere göz attın mı? İyi bir çiftçinin iyi aletleri olur.' },
      { who: 'nine', mood: 'wink', text: 'İki güçlendirme al, işin kolaylaşsın. Nineni de daha sık ziyaret edersin!' },
    ],
    outro: [
      { who: 'nine', mood: 'happy', text: 'Hızlı çizmeler mi? Sepet mi? Ne olursa olsun, sana çok yakışmış!' },
    ],
  },
  {
    id: 'q10', title: "Nine'ye 15 odun getir", goal: { type: 'deliverWood', count: 15 },
    reward: { coins: 100, xp: 20, gems: 3 },
    intro: [
      { who: 'nine', mood: 'sad', text: 'Dedenin bana yaptığı bahçe bankı kırıldı. Her akşam orada çay içerdik...' },
      { who: 'nine', mood: 'neutral', text: 'On beş odun getirirsen onu birlikte onarırız. Olur mu evladım?' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Bank yeniden ayakta! Bu akşam çayı orada içelim, sen de gel.' },
      { who: 'nine', mood: 'happy', text: 'Bu elmaslar dedenin "en zor gün için" diye sakladıklarıydı. Bugün o gün değil, bugün güzel gün!' },
    ],
  },
  {
    id: 'q11', title: "Nine'ye 9 mısır getir", goal: { type: 'deliver', count: 9, crop: 'corn' }, minLevel: 4,
    reward: { coins: 150, xp: 26 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Mısır mı ekebiliyorsun artık? Patlamış mısır yaparız!' },
      { who: 'nine', mood: 'happy', text: 'Dokuz koçan getir, sinema gecesi yapalım. Film yok ama ben çok hikâye bilirim!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Pıt pıt pıt! Dedenle tanıştığımız gece de mısır patlatıyorduk biliyor musun?' },
    ],
  },
  {
    id: 'd1', title: 'Mandıraya bir inek al', goal: { type: 'cows', count: 1 }, minLevel: 5,
    reward: { coins: 60, xp: 14, gems: 1 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Evladım, evin arkasındaki kırmızı ahırı gördün mü? Deden oraya "mandıra" derdi.' },
      { who: 'nine', mood: 'sad', text: 'Eskiden içi inek doluydu. Sabahları süt kokusu gelirdi... Şimdi bomboş.' },
      { who: 'nine', mood: 'happy', text: 'İçeri gir, bölmelerden birine bir inek al. Her ineğin kendi adı olur, bak gör!' },
    ],
    accept: 'Hemen gidiyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Möö diye bir ses duydum, kalbim yerinden oynadı! Mandıra yeniden canlandı.' },
    ],
  },
  {
    id: 'd2', title: "Nine'ye 4 süt getir", goal: { type: 'deliver', count: 4, crop: 'milk' },
    reward: { coins: 80, xp: 16 },
    intro: [
      { who: 'nine', mood: 'happy', text: 'İnekler sütünü kendileri vermez evladım. Her birinin yanına git, tek tek sağ.' },
      { who: 'nine', mood: 'wink', text: 'Bana 4 şişe süt getir, sütlaç yapacağım. Kaşığı da sana!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Sütlaç soğuyunca üstüne tarçın serperiz. Deden tarçını çok severdi.' },
    ],
  },
  {
    id: 'q12', title: 'Pazarda 300 altın kazan', goal: { type: 'earn', count: 300 },
    reward: { coins: 200, xp: 35, gems: 5 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Bugün kasabadan mektup geldi. Herkes "Çiftlik yeniden açılmış!" diyormuş.' },
      { who: 'nine', mood: 'happy', text: 'Hadi gösterelim onlara! Pazarda 300 altın kazan.' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Başardın evladım. Bu çiftlik yeniden nefes alıyor... Deden seninle gurur duyardı.' },
      { who: 'nine', mood: 'happy', text: 'Bundan sonra her gün sana üç küçük ricam olacak. Gerisi senin; çiftliğin keyfini çıkar!' },
    ],
  },
];

/** Görev üretmek için oyunun durumu (yapılamayacak görev verilmesin). */
export interface QuestCtx {
  level: number;
  basketCap: number;
  coop: number;
  cows: number;
  /** Ekilebilen ekinler. */
  crops: string[];
  /** Alınabilecek güçlendirme kaldı mı? */
  upgradesLeft: number;
  /** Açılmamış tarla sayısı. */
  plotsLocked: number;
}

/** Hikâye dışı (günlük) bir görevin kaydedilen tarifi. */
export interface QuestGen {
  tpl: number;
  count: number;
  item?: string;
}

export interface QuestTemplate {
  feasible(ctx: QuestCtx): boolean;
  /** n: kaçıncı kez (zorluk), r: rastgele 0..1 */
  pick(n: number, ctx: QuestCtx, r: () => number): { count: number; item?: string };
  make(count: number, item: string | undefined): Omit<QuestDef, 'id'>;
}

/** Sepete sığacak teslim adedi. */
export const fitBasket = (want: number, ctx: QuestCtx) => Math.max(2, Math.min(want, ctx.basketCap));
const choose = <T,>(arr: T[], r: () => number): T => arr[Math.floor(r() * arr.length) % arr.length];
const animalItems = (ctx: QuestCtx) => [...(ctx.coop > 0 ? ['egg'] : []), ...(ctx.cows > 0 ? ['milk'] : [])];

/** Hikâye bittikten sonra Nine'nin her gün verdiği (günde 3) ricalar. */
export const NINE_TEMPLATES: QuestTemplate[] = [
  {
    feasible: () => true,
    pick: (n, ctx, r) => {
      const item = choose(ctx.crops, r);
      return { item, count: fitBasket(4 + n, ctx) };
    },
    make: (count, item = 'wheat') => ({
      title: `Nine'ye ${count} ${itemLabel(item)} getir`, goal: { type: 'deliver', count, crop: item },
      reward: { coins: 40 + count * 8, xp: 8 + count },
      intro: [{ who: 'nine', mood: 'wink', text: `Yeni bir tarif denemek istiyorum. Bana ${count} ${itemLabel(item)} getirir misin?` }],
      outro: [{ who: 'nine', mood: 'love', text: 'Mmm, kokusu harika oldu! İlk tadı sana.' }],
    }),
  },
  {
    feasible: () => true,
    pick: (n) => ({ count: 6 + Math.min(n, 8) * 2 }),
    make: (count) => ({
      title: `Nine'ye ${count} odun getir`, goal: { type: 'deliverWood', count },
      reward: { coins: 40 + count * 4, xp: 8 + Math.round(count / 2), gems: 1 },
      intro: [{ who: 'nine', mood: 'neutral', text: `Akşamları serinledi, sobaya ${count} odun lazım.` }],
      outro: [{ who: 'nine', mood: 'happy', text: 'Çıtır çıtır yanıyor! Çayımı demledim bile.' }],
    }),
  },
  {
    feasible: (ctx) => animalItems(ctx).length > 0,
    pick: (n, ctx, r) => ({ item: choose(animalItems(ctx), r), count: fitBasket(3 + Math.ceil(n / 2), ctx) }),
    make: (count, item = 'egg') => ({
      title: `Nine'ye ${count} ${itemLabel(item)} getir`, goal: { type: 'deliver', count, crop: item },
      reward: { coins: 50 + count * 12, xp: 10 + count },
      intro: [{ who: 'nine', mood: 'happy', text: item === 'milk' ? 'Komşunun bebeği oldu, ona muhallebi yapacağım. Biraz süt lazım!' : 'Bayram çöreği yapacağım, yumurta lazım evladım.' }],
      outro: [{ who: 'nine', mood: 'love', text: 'Ellerine sağlık! Komşular da çok sevinecek.' }],
    }),
  },
  {
    feasible: () => true,
    pick: (n) => ({ count: 80 + Math.min(n, 10) * 30 }),
    make: (count) => ({
      title: `Pazarda ${count} altın kazan`, goal: { type: 'earn', count },
      reward: { coins: Math.round(count * 0.4), xp: 10 + Math.round(count / 20) },
      intro: [{ who: 'nine', mood: 'neutral', text: 'Seraya yeni saksılar almak istiyorum. Pazarda biraz kazanç yapar mısın?' }],
      outro: [{ who: 'nine', mood: 'happy', text: 'Yeni saksılar geldi! Çiçekler sana teşekkür ediyor.' }],
    }),
  },
  {
    feasible: () => true,
    pick: (n) => ({ count: 4 + Math.min(n, 6) }),
    make: (count) => ({
      title: `${count} kez ekim yap`, goal: { type: 'plant', count },
      reward: { coins: 30 + count * 6, xp: 8 + count },
      intro: [{ who: 'nine', mood: 'happy', text: 'Toprak boş kalmasın evladım. Tarlalara biraz tohum serpelim mi?' }],
      outro: [{ who: 'nine', mood: 'love', text: 'Tarlalar yemyeşil! Deden görse ağlardı sevinçten.' }],
    }),
  },
];

/** Sıradaki görevi döndürür: önce hikâye, sonra kaydedilmiş günlük görev tarifi. */
export function questAt(index: number, gen: QuestGen | undefined, templates: QuestTemplate[] = NINE_TEMPLATES, prefix = 'r'): QuestDef {
  if (prefix === 'r' && index < STORY_QUESTS.length) return STORY_QUESTS[index];
  const g = gen ?? { tpl: 0, count: 3, item: 'wheat' };
  const t = templates[g.tpl % templates.length];
  return { id: `${prefix}${index}`, ...t.make(g.count, g.item) };
}

/** Yapılabilir şablonlardan birini seçip görev tarifi üretir (aynı şablon art arda gelmesin). */
export function genQuest(templates: QuestTemplate[], n: number, ctx: QuestCtx, r: () => number, avoid = -1): QuestGen {
  let ok = templates.map((t, i) => (t.feasible(ctx) ? i : -1)).filter((i) => i >= 0);
  if (ok.length > 1) ok = ok.filter((i) => i !== avoid);
  if (!ok.length) ok = [0];
  const tpl = ok[Math.floor(r() * ok.length) % ok.length];
  return { tpl, ...templates[tpl].pick(n, ctx, r) };
}
