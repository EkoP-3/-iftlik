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
  /** Kısa satır: yazı bitince kendiliğinden geçer (dokunmak da geçirir). Oyuncunun cevapları için. */
  auto?: boolean;
}

/**
 * Görev hedefleri.
 * - Sayaç hedefleri (plant, earn, chop, unlock, upgrade): bir önceki görevin ödülünden beri yapılanlar sayılır.
 *   Böylece bekleme sırasında erkenden yapılan işler de geçerli olur. Hikâye görevlerinde total verilir:
 *   oyunun başından beri yapılanlar sayılır, görevden çok önce yapılmış iş yeniden istenmez.
 * - Teslim hedefleri (deliver, deliverWood): eldeki ürün / odun sayılır; satılırsa düşer, teslimde alınır.
 * - Durum hedefleri (build, cows): kümes seviyesi / inek sayısı.
 */
export type Goal =
  /** total: bugüne kadarki toplam da sayılır (hikâye; önceden ekilen, üretilen, teslim edilen boşa gitmez). */
  | { type: 'plant'; count: number; crop?: string; total?: number }
  | { type: 'earn'; count: number; total?: number }
  | { type: 'chop'; count: number }
  /** total: toplam açık tarla bu sayıya ulaştıysa da tamam (önceden açılmış tarla da sayılır). */
  | { type: 'unlock'; count: number; total?: number }
  /** total: toplam alınmış kademe bu sayıya ulaştıysa da tamam (önceden alınan güçlendirme de sayılır). */
  | { type: 'upgrade'; count: number; total?: number }
  /**
   * Sepetten ürün teslim et (ekin, yumurta, süt). Konuşunca alınır.
   * alt: seçmeli görev; ya count tane crop ya da alt.count tane alt.crop.
   */
  | { type: 'deliver'; count: number; crop: string; alt?: { crop: string; count: number } }
  /** Odun teslim et (konuşunca alınır). */
  | { type: 'deliverWood'; count: number }
  /** Kümesi kur (kümes seviyesi en az count). */
  | { type: 'build'; count: number }
  /** Mandırada en az count inek olsun. */
  | { type: 'cows'; count: number }
  /** İyilik: hediyeyi başka birine (who) götür, sonra görev verene dön. */
  | { type: 'visit'; count: 1; who: string; gift: string }
  /** Sipariş panosundan count sipariş tamamla (sayaç). */
  | { type: 'orders'; count: number; total?: number }
  /** Adanın Kalbi'ne count ikram sun (sayaç). */
  | { type: 'offer'; count: number; total?: number }
  /** Atölyeyi kur (durum). */
  | { type: 'workshop'; count: 1; id: FactoryId }
  /** Atölyede count ürün üret ve topla (sayaç; item verilirse yalnızca o ürün). */
  | { type: 'craft'; count: number; item?: string; total?: number };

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
  /** Görev verilmeden önce zaten yapılmışsa intro yerine söylenir (hikâye görevleri). */
  early?: Line[];
  /** Görev listesinde açılması için gereken seviye. */
  minLevel?: number;
  /** Kabul butonunun yazısı (varsayılan: "Hallederim!"). */
  accept?: string;
  /** Bilmece: istenen ürünün adı söylenmez; text bilmecedir, hint ikinci ipucu. */
  riddle?: { text: string; hint: string };
  /** Süreli bonus: kabul edildikten sonra bu sürede bitirilirse ek ödül. */
  bonus?: { seconds: number; reward: Reward };
  /** Zincir görevin adımı (0'dan) ve toplam adım sayısı. */
  chain?: { step: number; of: number; name: string };
  /** İyilik görevi: hediye verilirken söylenenler (genelde alan kişi konuşur). */
  handover?: Line[];
}

import { PRODUCTS } from './animals';
import { CROP_BY_ID } from './crops';
import type { FactoryId } from './factories';
import { giverName } from './names';
import { bonusReward, questReward } from './rewards';
import { voiceOf } from './voices';
import { wearableOf } from './wearables';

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

/** Ürünün birim değeri (seçmeli görevlerde adetleri dengelemek için). */
export function unitValue(id: string): number {
  return CROP_BY_ID[id]?.sellPrice ?? PRODUCTS[id]?.sellPrice ?? 4;
}

/** Ödülü düz yazıyla söyler: "30 altın ve 1 elmas". */
export function rewardWords(r: Reward): string {
  const parts = [r.coins ? `${r.coins} altın` : '', r.gems ? `${r.gems} elmas` : '', r.wood ? `${r.wood} odun` : '', r.xp ? `${r.xp} XP` : ''].filter(Boolean);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ve ${parts[parts.length - 1]}` : parts[0] ?? '';
}

/** Süreyi konuşma diliyle söyler: "6 dakika", "1,5 dakika", "45 saniye". */
export function durationWords(sec: number): string {
  if (sec < 90) return `${Math.round(sec)} saniye`;
  const m = Math.round((sec / 60) * 2) / 2;
  return `${String(m).replace('.', ',')} dakika`;
}

/** İki ödülü toplar (süreli bonus için). */
export function addReward(a: Reward, b: Reward | undefined): Reward {
  if (!b) return a;
  const out: Reward = { ...a };
  for (const k of ['coins', 'gems', 'xp', 'wood'] as const) if (b[k]) out[k] = (out[k] ?? 0) + b[k]!;
  return out;
}

/** Bilmeceler: istenen ürünün adı söylenmez. */
export const RIDDLES: Record<string, { text: string; hint: string }> = {
  wheat: { text: 'Altın saçlı, ince belli; rüzgârda dalga dalga sallanır. Ekmeğin annesidir!', hint: 'Tarlaya ilk ektiğin tohumu hatırla.' },
  carrot: { text: 'Turuncu burunlu, yeşil saçlı; toprağın altında saklanır. Tavşanlar ona bayılır!', hint: 'Gözlere iyi gelir derler.' },
  corn: { text: 'Yeşil ceketli, sarı dişli, püsküllü saçlı. Ateşte pıt pıt patlar!', hint: 'Koçan koçan toplanır.' },
  strawberry: { text: 'Kırmızı yanaklı, minik benekli; yeşil şapkasını hiç çıkarmaz.', hint: 'Pastaların en tatlı süsüdür.' },
  egg: { text: 'Kapısı yok, penceresi yok; içinde sapsarı bir güneş saklı.', hint: 'Gıt gıdak diyenlerden gelir.' },
  milk: { text: 'Bembeyazdır, şişede durur; möö diyenden gelir, kemiklere güç verir.', hint: 'Mandıraya bir uğra.' },
};

const VOWELS = 'aeıioöuüAEIİOÖUÜ';
/** Türkçe yönelme eki: "Nane Nine" → "Nane Nine'ye", "Gezgin Vırak" → "Gezgin Vırak'a". */
export function dative(name: string): string {
  let last = '';
  for (const ch of name) if (VOWELS.includes(ch)) last = ch;
  const suf = 'aıouAIOU'.includes(last) ? 'a' : 'e';
  return `${name}'${VOWELS.includes(name[name.length - 1]) ? 'y' : ''}${suf}`;
}

/**
 * Hikâye görevleri (ilk günler). Günlük sınır bunlara uygulanmaz; seviye kilidi varsa arada günlük ricalar gelir.
 * early: görev verilmeden önce zaten yapılmışsa intro yerine söylenir (Nine fark eder, hikâye kısmı yine anlatılır).
 * Ödül eğrisi elle ayarlı: ilk görevler küçük (15–40 altın), mandıra ve pazar hedefiyle büyür (q12: 200 altın).
 */
export const STORY_QUESTS: QuestDef[] = [
  {
    id: 'q1', title: '3 tarlaya buğday ek', goal: { type: 'plant', count: 3, crop: 'wheat', total: 3 },
    reward: { coins: 15, xp: 8 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Aaa! Kapı mı çaldı? Yoksa... sen misin evladım?' },
      { who: 'nine', mood: 'love', text: 'Ne kadar da büyümüşsün! Gel, gel, sarılayım şöyle...' },
      { who: 'nine', mood: 'sad', text: 'Deden gittiğinden beri tarlalar sessiz. Benim de dizlerim eskisi gibi değil...' },
      { who: 'nine', mood: 'happy', text: 'Ama sen geldin ya! Evin sağındaki tarlalara buğday ekelim. Tarlanın yanına git, butona dokun.' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Aaa! Sen misin evladım? Ne kadar da büyümüşsün!' },
      { who: 'nine', mood: 'love', text: 'Daha kapıdan girmeden tarlalara buğday ekmişsin! Pencereden gördüm, tıpkı deden gibi.' },
    ],
    accept: 'Merak etme Nine, buradayım!',
    outro: [
      { who: 'nine', mood: 'happy', text: 'Pencereden izledim, tohumu toprağa ne güzel bırakıyorsun!' },
      { who: 'nine', mood: 'wink', text: 'Al bakalım, ilk harçlığın. Hak ettin!' },
    ],
  },
  {
    id: 'q2', title: "Nine'ye 9 buğday getir", goal: { type: 'deliver', count: 9, crop: 'wheat' },
    reward: { coins: 40, xp: 8 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Buğdaylar sararınca üstüne git, hasat et. Sırtındaki sepet dedenindir, ona iyi bak.' },
      { who: 'nine', mood: 'happy', text: 'Kilerde un kalmadı. Dokuz buğday getir, el değirmeninde öğüteyim. Pazarda satma ha, onlar benim!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Sepetin buğday dolu! Ben de un kalmadı diyordum, sen düşünmüşsün bile.' },
      { who: 'nine', mood: 'happy', text: 'Dokuzunu alıyorum, gerisi senin olsun.' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Şu altın başaklara bak! Kokusu bile çocukluğumu hatırlattı.' },
    ],
  },
  {
    id: 'q3', title: "Nine'ye 6 odun getir", goal: { type: 'deliverWood', count: 6 },
    reward: { coins: 25, xp: 8, gems: 1 },
    bonus: { seconds: 240, reward: { coins: 15 } },
    intro: [
      { who: 'nine', mood: 'sad', text: 'Sobamız soğudu evladım. Bana 6 odun getirir misin?' },
      { who: 'nine', mood: 'neutral', text: 'Batıdaki koruya git. Baltayla üç kez vur; her ağaçtan 3 odun çıkar.' },
      { who: 'nine', mood: 'wink', text: 'Kestiğin ağacın yerine yenisi biter, bu ada cömerttir. Çay soğumadan dönersen fazladan harçlık var!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Odunların mı var? Sobamız da tam soğumuştu!' },
      { who: 'nine', mood: 'happy', text: 'Altısını sobaya atıyorum. Kalanını sakla, yeni tarlaların çitine lazım olur.' },
    ],
    outro: [
      { who: 'nine', mood: 'happy', text: 'Oh, sıcacık oldu! Fazla odunun olursa yeni tarlaların çitine kullan.' },
      { who: 'nine', mood: 'wink', text: 'Çekmecede şu parlak taşı buldum. Elmas derler; büyüyen ekini bir anda olgunlaştırır!' },
    ],
  },
  {
    id: 'q4', title: 'Pazarda 40 altın kazan', goal: { type: 'earn', count: 40, total: 40 },
    reward: { coins: 30, xp: 8 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Fazla ürünü pazara götür, çizgili tenteli tezgâha. Orada satarsın.' },
      { who: 'nine', mood: 'happy', text: '40 altın kazanırsan sana bir sır vereceğim!' },
    ],
    early: [
      { who: 'nine', mood: 'wink', text: 'Pazarda epey kazanmışsın, kasabada adın duyulmuş bile!' },
      { who: 'nine', mood: 'happy', text: 'Sana bir sır vereyim: Deden hep benden kötü pazarlık yapardı. Hihi!' },
    ],
    outro: [
      { who: 'nine', mood: 'wink', text: 'Sır mı? Deden aslında hep benden kötü pazarlık yapardı. Hihi!' },
    ],
  },
  {
    id: 'u1', title: 'Dükkândan bir güçlendirme al', goal: { type: 'upgrade', count: 1, total: 1 },
    reward: { coins: 35, xp: 9, gems: 1 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Pazarın karşısında mavi tenteli bir dükkân var. Orada işini kolaylaştıran aletler satılır.' },
      { who: 'nine', mood: 'happy', text: 'Bence önce Büyük Sepet al: daha çok ürün taşırsın, pazara daha az gidip gelirsin.' },
      { who: 'nine', mood: 'wink', text: 'Hızlı Çizmeler de fena değil ama. Seçim senin!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Dükkândan alışveriş yapmışsın! Ben de sana bunu söyleyecektim.' },
      { who: 'nine', mood: 'happy', text: 'Akıllı yatırım evladım. Al şu taşı da bir dahakine kullanırsın.' },
    ],
    accept: 'Dükkâna bakarım!',
    outro: [
      { who: 'nine', mood: 'happy', text: 'Hayırlı olsun! Altın biriktikçe dükkâna yine uğra; her alet işini biraz daha kolaylaştırır.' },
    ],
  },
  {
    id: 'q5', title: "Nine'ye 6 buğday getir", goal: { type: 'deliver', count: 6, crop: 'wheat' },
    reward: { coins: 35, xp: 9, gems: 1 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Bugün içimden ballı bazlama yapmak geldi.' },
      { who: 'nine', mood: 'happy', text: 'Bana sepetinde 6 buğdayla gel, gerisini ben hallederim.' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Sepetinde buğday var mı? Var! İçimden ballı bazlama yapmak geçiyordu, altısını alıyorum.' },
    ],
    outro: [
      { who: 'nine', mood: 'sad', text: 'Sacın üstünden yükselen bu koku... Sanki deden şimdi kapıdan girecek gibi.' },
      { who: 'nine', mood: 'love', text: 'İyi ki geldin evladım. Bu ev yeniden ev oldu.' },
    ],
  },
  {
    id: 'q6', title: 'Yeni bir tarla aç', goal: { type: 'unlock', count: 1, total: 4 }, minLevel: 2,
    reward: { coins: 50, xp: 10, gems: 1 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Tabelalı otlu alanları gördün mü? Eskiden oralar da tarlaydı!' },
      { who: 'nine', mood: 'happy', text: 'Biraz altın ve çit için birkaç odunla oraları yeniden açabilirsin. Haydi, çiftliği büyütelim!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Yeni bir tarla mı açmışsın? Çiti de ne güzel olmuş!' },
      { who: 'nine', mood: 'happy', text: 'Eskiden oralar hep tarlaydı. Çiftlik yeniden büyüyor!' },
    ],
    outro: [
      { who: 'nine', mood: 'happy', text: 'Çiftlik büyüyor! Diğer tabelalı alanları da zamanla açarsın.' },
    ],
  },
  {
    id: 'q7', title: 'Bilmece: 6 tane ne?', goal: { type: 'deliver', count: 6, crop: 'carrot' }, minLevel: 2,
    reward: { coins: 60, xp: 10, gems: 1 },
    riddle: { text: 'Turuncu burunlu, yeşil saçlı; toprağın altında saklanır. Tavşanlar ona bayılır!', hint: 'Gözlere iyi gelir derler. Seviye 2\'de açılan tohuma bak.' },
    intro: [
      { who: 'nine', mood: 'wink', text: 'Akşama çorba yapacağım ama ne koyacağımı söylemeyeceğim. Bir bilmecem var!' },
      { who: 'nine', mood: 'happy', text: 'Turuncu burunlu, yeşil saçlı; toprağın altında saklanır. Tavşanlar ona bayılır! Bundan bana 6 tane getir.' },
      { who: 'nine', mood: 'neutral', text: 'İpucu: yeni seviyede açılan tohumlara bir bak.' },
    ],
    early: [
      { who: 'nine', mood: 'wink', text: 'Sana bir bilmece soracaktım: turuncu burunlu, yeşil saçlı, toprağın altında saklanır...' },
      { who: 'nine', mood: 'surprised', text: 'Ama sepetinde zaten havuç var! Bilmeden bilmişsin. Çorbalık 6 tanesini alıyorum!' },
    ],
    accept: 'Buldum galiba!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Bildin! Tabii ki havuç! Çorbanın en güzel yeri, seninle içmek olacak.' },
    ],
  },
  {
    id: 'o1', title: 'Panodan 1 sipariş tamamla', goal: { type: 'orders', count: 1, total: 1 }, minLevel: 3,
    reward: { coins: 60, xp: 11, gems: 1 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Haber duydun mu? Köylüler pazarın yanındaki panoya sipariş asmaya başlamış!' },
      { who: 'nine', mood: 'happy', text: 'Panoda üç kâğıt olur: hızlı, büyük ve karışık. Hepsi pazardan daha iyi öder; karışık olan en çok.' },
      { who: 'nine', mood: 'wink', text: 'Beğenmediğin siparişi değiştirebilirsin de. Hadi, bir tanesini yetiştir bakalım!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Panodan sipariş mi yetiştirdin? Köyde herkes "Nane Nine\'nin torunu ne becerikli!" diyor.' },
    ],
    accept: 'Panoya bakıyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Köyde herkes senden bahsediyor! Günde beş sipariş yetiştirirsen bir de sandık hediye ediyorlarmış.' },
    ],
  },
  {
    id: 'q8', title: "Nine'ye 12 odun getir", goal: { type: 'deliverWood', count: 12 }, minLevel: 3,
    reward: { coins: 65, xp: 11, gems: 1 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Seranın çerçeveleri çatırdıyor. İlk sert rüzgârda camlar iner diye korkuyorum.' },
      { who: 'nine', mood: 'happy', text: 'Bana 12 odun getirirsen hepsini birlikte yenileriz.' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Bu ne güzel odun yığını! Seranın çerçeveleri tam da çatırdıyordu.' },
      { who: 'nine', mood: 'happy', text: 'On ikisini alıyorum, birlikte onarırız.' },
    ],
    outro: [
      { who: 'nine', mood: 'happy', text: 'Çerçeveler sapasağlam oldu! Sen de baltayı tüy gibi sallıyorsun, maşallah.' },
    ],
  },
  {
    id: 'q11', title: "Nine'ye 9 mısır getir", goal: { type: 'deliver', count: 9, crop: 'corn' }, minLevel: 4,
    reward: { coins: 200, xp: 12 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Mısır mı ekebiliyorsun artık? Patlamış mısır yaparız!' },
      { who: 'nine', mood: 'happy', text: 'Dokuz koçan getir, sinema gecesi yapalım. Film yok ama ben çok hikâye bilirim!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Mısır mı yetiştirdin? Hem de dokuz koçan! Bu akşam patlamış mısır var!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Pıt pıt pıt! Dedenle tanıştığımız gece de mısır patlatıyorduk biliyor musun?' },
    ],
  },
  {
    id: 'q9', title: '1 güçlendirme daha al', goal: { type: 'upgrade', count: 1, total: 2 }, minLevel: 5,
    reward: { coins: 80, xp: 13 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'İşler büyüdü, aletlerin de büyüsün. Dükkâna bir uğra.' },
      { who: 'nine', mood: 'wink', text: 'Sihirli Gübre ekinleri çabuk büyütür; Hızlı Çizmeler de seni. Bir tane daha al bakalım!' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Yine dükkândan bir şey almışsın! Tam da önerecektim, aferin.' },
    ],
    outro: [
      { who: 'nine', mood: 'happy', text: 'Çizme mi aldın, gübre mi? Hangisi olursa olsun, işin artık daha kolay!' },
    ],
  },
  {
    id: 'q10', title: "Nine'ye 15 odun getir", goal: { type: 'deliverWood', count: 15 }, minLevel: 6,
    reward: { coins: 100, xp: 14, gems: 2 },
    intro: [
      { who: 'nine', mood: 'sad', text: 'Dedenin bana yaptığı bahçe bankı kırıldı. Her akşam orada çay içerdik...' },
      { who: 'nine', mood: 'neutral', text: 'On beş odun getirirsen onu birlikte onarırız. Olur mu evladım?' },
    ],
    early: [
      { who: 'nine', mood: 'sad', text: 'Dedenin yaptığı bahçe bankı kırıldı evladım...' },
      { who: 'nine', mood: 'surprised', text: 'Ama bu odunlar tam onarmaya yeter! On beşini alıyorum.' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Bank yeniden ayakta! Bu akşam çayı orada içelim, sen de gel.' },
      { who: 'nine', mood: 'happy', text: 'Bu elmaslar dedenin "en zor gün için" diye sakladıklarıydı. Bugün o gün değil, bugün güzel gün!' },
    ],
  },
  {
    id: 'c1', title: 'Tavuk kümesini kur', goal: { type: 'build', count: 1 }, minLevel: 8,
    reward: { coins: 60, xp: 17, gems: 1 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Evladım, bugün komşu köyden iki tombul tavuk geldi!' },
      { who: 'nine', mood: 'sad', text: 'Ama zavallıcıkların başını sokacak bir yuvası yok...' },
      { who: 'nine', mood: 'happy', text: 'Tarlanın kuzeyinde eski kümesin yeri duruyor. Biraz altın, biraz odunla oraya yeni bir kümes kuralım mı?' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Kümesi kendin kurmuşsun! Komşunun getirdiği tavuklar çoktan yerleşmiş.' },
      { who: 'nine', mood: 'love', text: 'Gıt gıt gıdak! Mutlu oldukları belli.' },
    ],
    accept: 'Kümesi kuruyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Duydun mu? Gıt gıt gıdak! Mutlu oldular, belli!' },
      { who: 'nine', mood: 'wink', text: 'Kümesi geliştirdikçe tavuk da yumurta da çoğalır, söylemedi deme.' },
    ],
  },
  {
    id: 'c2', title: "Nine'ye 6 yumurta getir", goal: { type: 'deliver', count: 6, crop: 'egg' }, minLevel: 8,
    reward: { coins: 80, xp: 17 },
    intro: [
      { who: 'nine', mood: 'happy', text: 'Tavuklar arada bir yumurtlar. Kümesin üstünde yumurta görünce git, topla.' },
      { who: 'nine', mood: 'wink', text: 'Bana altı yumurta getirirsen Dede\'nin meşhur kekini yaparız!' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Yumurtaları toplamışsın bile! Altısıyla Dede\'nin meşhur kekini yapalım.' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Ne taze yumurtalar! Kek sobanın gözünde kabarıyor. Yumurtanın fazlası pazarda da iyi para eder.' },
    ],
  },
  {
    id: 's1', title: "Nine'ye 6 çilek getir", goal: { type: 'deliver', count: 6, crop: 'strawberry' }, minLevel: 9,
    reward: { coins: 150, xp: 18, gems: 1 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Artık çilek tohumun da var! Kırmızı, mis kokulu, tam turtalık...' },
      { who: 'nine', mood: 'happy', text: 'Bir tarlaya çilek ek, bana altı tane getir. Çilekli turta yapacağım!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Sepetin kıpkırmızı! Çilek mi yetiştirdin? Altısını turtaya alıyorum.' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Turta sobada pişiyor, koku bütün evi sardı! Çileğin tohumu pahalıdır ama pazarda iyi para eder.' },
    ],
  },
  {
    id: 'f1', title: 'Bir tarlaya ay çiçeği ek', goal: { type: 'plant', count: 1, crop: 'sunflower', total: 1 }, minLevel: 11,
    reward: { coins: 120, xp: 20, gems: 1 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Ay çiçeği aceleyi sevmez evladım. Ekersin, birkaç saat sonra güneş gibi açar.' },
      { who: 'nine', mood: 'happy', text: 'Bir tarlaya ay çiçeği ek. Sen oyundan çıksan da büyür, dönünce hasat seni bekler.' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Ay çiçeği ekmişsin! Uzun sürer ama bir tarladan bir sepet dolusu çıkar.' },
    ],
    accept: 'Ekiyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Güzel oldu! Uzun ekinleri hep giderayak ek: sen yokken büyürler, dönünce tarla altın sarısı olur.' },
    ],
  },
  {
    id: 'd1', title: 'Mandıraya bir inek al', goal: { type: 'cows', count: 1 }, minLevel: 14,
    reward: { coins: 90, xp: 24, gems: 1 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Evladım, evin arkasındaki kırmızı ahırı gördün mü? Deden oraya "mandıra" derdi.' },
      { who: 'nine', mood: 'sad', text: 'Eskiden içi inek doluydu. Sabahları süt kokusu gelirdi... Şimdi bomboş.' },
      { who: 'nine', mood: 'happy', text: 'İçeri gir, bölmelerden birine bir inek al. Her ineğin kendi adı olur, bak gör!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Mandıradan möö sesi geliyor! İnek mi aldın yoksa?' },
      { who: 'nine', mood: 'love', text: 'Eskiden sabahları süt kokusu gelirdi... Mandıra yeniden canlandı!' },
    ],
    accept: 'Hemen gidiyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Möö diye bir ses duydum, kalbim yerinden oynadı! Mandıra yeniden canlandı.' },
    ],
  },
  {
    id: 'd2', title: "Nine'ye 4 süt getir", goal: { type: 'deliver', count: 4, crop: 'milk' }, minLevel: 14,
    reward: { coins: 120, xp: 24 },
    intro: [
      { who: 'nine', mood: 'happy', text: 'İnekler sütünü kendileri vermez evladım. Her birinin yanına git, tek tek sağ.' },
      { who: 'nine', mood: 'wink', text: 'Bana 4 şişe süt getir, sütlaç yapacağım. Kaşığı da sana!' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Süt de mi sağdın? Dört şişesini alıyorum, sütlaç yapacağım. Kaşığı da sana!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Sütlaç soğuyunca üstüne tarçın serperiz. Deden tarçını çok severdi.' },
    ],
  },
  {
    id: 'l1', title: 'Bir tarlaya lavanta ek', goal: { type: 'plant', count: 1, crop: 'lavender', total: 1 }, minLevel: 16,
    reward: { coins: 200, xp: 27, gems: 1 },
    intro: [
      { who: 'nine', mood: 'love', text: 'Lavanta kokusunu bilir misin? Deden yastığımın altına hep bir demet koyardı.' },
      { who: 'nine', mood: 'happy', text: 'Bir tarlaya lavanta ek. Büyümesi uzun sürer ama adanın en değerli ekinidir.' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Tarladan lavanta kokusu geliyor! Sen benden önce davranmışsın.' },
    ],
    accept: 'Ekiyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Bu koku... Evin her yeri dedenin bahçesi gibi kokacak.' },
    ],
  },
  {
    id: 'q12', title: 'Pazarda 800 altın kazan', goal: { type: 'earn', count: 800 }, minLevel: 17,
    reward: { coins: 200, xp: 28, gems: 3 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Bugün kasabadan mektup geldi. Herkes "Çiftlik yeniden açılmış!" diyormuş.' },
      { who: 'nine', mood: 'happy', text: 'Hadi gösterelim onlara! Pazarda 800 altın kazan.' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Kasabadan mektup geldi: pazarda senin ürünlerin kapış kapış gidiyormuş!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Başardın evladım. Bu çiftlik yeniden nefes alıyor... Deden seninle gurur duyardı.' },
      { who: 'nine', mood: 'neutral', text: 'Ama dikkat et: geceleri evin altından garip sesler geliyor. Büyüdükçe sana anlatacağım...' },
    ],
  },
  {
    id: 'h1', title: "Adanın Kalbi'ne ilk ikramı sun", goal: { type: 'offer', count: 1, total: 1 }, minLevel: 20,
    reward: { coins: 150, xp: 33, gems: 2 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'Evladım, geceleri evin altından bir ses geliyor... Tık, tık... sanki bir kalp atıyor!' },
      { who: 'nine', mood: 'neutral', text: 'Deden derdi ki: "Bu adanın bir kalbi var, bodrumda köklerin arasında uyur." Ben masal sanırdım.' },
      { who: 'nine', mood: 'wink', text: 'Halının altındaki kapağı aç, merdivenden in. Kalbe biraz ürün ve sevgi ikram et; belki uyanır!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Bodruma inmişsin! Gece bütün ada titredi, ben de deprem sandım.' },
      { who: 'nine', mood: 'love', text: 'Demek Kalp uyandı... Deden masal değil, gerçeği anlatıyormuş.' },
    ],
    accept: 'Hemen inerim!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Duydun mu? Bütün ada titredi! Kuzeydeki eski köprü kendi kendine onarılmış!' },
      { who: 'nine', mood: 'happy', text: 'Köprünün ötesinde Arka Vadi var. Deden orada değirmen kurmak isterdi...' },
    ],
  },
  {
    id: 'm1', title: "Arka Vadi'de değirmeni kur", goal: { type: 'workshop', count: 1, id: 'mill' }, minLevel: 21,
    reward: { coins: 160, xp: 34, wood: 10 },
    intro: [
      { who: 'nine', mood: 'happy', text: 'El değirmeninde un öğütmekten kolum koptu! Arka Vadi\'deki boş arsaya bir yel değirmeni kuralım.' },
      { who: 'nine', mood: 'neutral', text: 'Biraz altın, biraz da odun lazım. Köprüden geç, arsaya yaklaş, "Kur"a dokun.' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Vadide kanatları dönen bir şey gördüm, değirmeni kurmuşsun!' },
    ],
    outro: [{ who: 'nine', mood: 'love', text: 'Kanatları dönüyor! Deden de böyle bir değirmen hayal ederdi.' }],
  },
  {
    id: 'm2', title: 'Değirmende 3 un öğüt', goal: { type: 'craft', count: 3, item: 'flour', total: 3 }, minLevel: 21,
    reward: { coins: 120, xp: 34, gems: 1 },
    intro: [
      { who: 'nine', mood: 'wink', text: 'Değirmene buğday götür, un öğüt. Biten unu "Topla" ile al, yoksa değirmende bekler!' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Un da mı öğüttün? Bembeyaz, mis gibi!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Bembeyaz un! Fırın kurulunca bundan sıcacık ekmekler yaparız.' },
    ],
  },
  {
    id: 'b1', title: "Arka Vadi'de fırını kur", goal: { type: 'workshop', count: 1, id: 'bakery' }, minLevel: 24,
    reward: { coins: 220, xp: 38, wood: 10 },
    intro: [
      { who: 'nine', mood: 'happy', text: 'Unumuz bol, yumurtamız bol. Ama bizim soba bu işe küçük geliyor artık; bize kocaman bir fırın lazım!' },
      { who: 'nine', mood: 'neutral', text: 'Değirmenin yanındaki boş arsaya bir taş fırın kuralım. Altınla odunu hazırla, arsaya git, "Kur"a dokun.' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Vadiden ekmek kokusu geliyor! Fırını kurmuşsun bile.' },
    ],
    accept: 'Fırını kuruyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Bacasından duman tütüyor! Deden ilk ekmeği hep bana pişirirdi.' },
    ],
  },
  {
    id: 'b2', title: 'Fırında 2 ekmek pişir', goal: { type: 'craft', count: 2, item: 'bread', total: 2 }, minLevel: 24,
    reward: { coins: 180, xp: 38, gems: 1 },
    intro: [
      { who: 'nine', mood: 'wink', text: 'Fırına un götür, ekmek pişir. Pişen ekmeği "Topla" ile almayı unutma!' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Ekmek de mi pişirdin? Kabuğu çıtır çıtır!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Sıcak ekmek, demli çay... Bundan güzel sabah olur mu?' },
      { who: 'nine', mood: 'happy', text: 'Çiftliğin ünü kasabayı aştı evladım. Yakında adaya misafirler gelir, görürsün!' },
    ],
  },
  {
    id: 'p1', title: "Arka Vadi'de Peynirhane'yi kur", goal: { type: 'workshop', count: 1, id: 'creamery' }, minLevel: 27,
    reward: { coins: 300, xp: 42, wood: 10 },
    intro: [
      { who: 'nine', mood: 'surprised', text: 'İnekler o kadar çok süt veriyor ki şişeler kilere sığmıyor!' },
      { who: 'nine', mood: 'happy', text: 'Vadide küçük bir peynirhane kuralım: sütü mayalayıp tekerlek peynir yaparız, çalkalayıp tereyağı.' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Peynirhaneyi kurmuşsun! Vadiden taze peynir kokusu geliyor.' },
    ],
    accept: 'Peynirhaneyi kuruyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Deden kahvaltıda peynirsiz oturmazdı. Şimdi sofrayı biz kuruyoruz!' },
    ],
  },
  {
    id: 'p2', title: 'Peynirhanede 2 peynir yap', goal: { type: 'craft', count: 2, item: 'cheese', total: 2 }, minLevel: 27,
    reward: { coins: 260, xp: 42, gems: 1 },
    intro: [
      { who: 'nine', mood: 'wink', text: 'Peynirhaneye süt götür. Tekerlek peynir sabır ister ama tadı her şeye değer!' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Peynir de mi yaptın? Kokusu buraya kadar geliyor!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Bir dilim bana, bir dilim sana. Bir dilim de misafirlerimize!' },
    ],
  },
  {
    id: 'r1', title: "Arka Vadi'de Reçelhane'yi kur", goal: { type: 'workshop', count: 1, id: 'jam' }, minLevel: 31,
    reward: { coins: 400, xp: 47, wood: 12 },
    intro: [
      { who: 'nine', mood: 'love', text: 'Bilir misin, dedenle ilk tanıştığımız gün bana bir kavanoz çilek reçeli getirmişti.' },
      { who: 'nine', mood: 'happy', text: 'Vadideki son arsaya bir reçelhane kuralım. Bakır kazan, şeker, meyve... Ada mis gibi kokacak!' },
    ],
    early: [
      { who: 'nine', mood: 'surprised', text: 'Vadide pembe bir bina mı gördüm? Reçelhaneyi kurmuşsun!' },
    ],
    accept: 'Reçelhaneyi kuruyorum!',
    outro: [
      { who: 'nine', mood: 'love', text: 'Bacasından pembe buhar çıkıyor! Deden görseydi çok sevinirdi.' },
    ],
  },
  {
    id: 'r2', title: 'Reçelhanede 2 çilek reçeli kaynat', goal: { type: 'craft', count: 2, item: 'strawberryjam', total: 2 }, minLevel: 31,
    reward: { coins: 340, xp: 47, gems: 2 },
    intro: [
      { who: 'nine', mood: 'wink', text: 'Reçelhaneye çilek götür, iki kavanoz kaynat. Biri kahvaltıya, biri kışa!' },
    ],
    early: [
      { who: 'nine', mood: 'happy', text: 'Reçel de mi kaynattın? Kavanozlar ışıl ışıl!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Ellerine sağlık evladım. Bu ada yeniden bir yuva oldu, hem de senin sayende.' },
      { who: 'nine', mood: 'happy', text: 'Bundan sonra her gün sana küçük ricalarım olacak. Gerisi senin; çiftliğin keyfini çıkar!' },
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
  /** Görev verenler (Nine ve gelmiş misafirler): iyilik görevlerinin alıcıları. */
  givers?: string[];
  /** Sipariş panosu açık mı? */
  board?: boolean;
  /** Kurulu atölyelerin ürünleri. */
  goods?: string[];
  /** Kimin üstünde hangi örgü hediye var. */
  worn?: Record<string, string[]>;
}

/** Hikâye dışı (günlük) bir görevin kaydedilen tarifi. */
export interface QuestGen {
  tpl: number;
  count: number;
  item?: string;
  /** Seçmeli görevin ikinci seçeneği. */
  alt?: { item: string; count: number };
  /** Zincir görevin adımı. */
  step?: number;
  /** İyilik görevinin alıcısı. */
  who?: string;
  /** Görev üretildiğindeki oyuncu seviyesi (ödül ölçüsü). */
  level?: number;
}

export interface QuestTemplate {
  feasible(ctx: QuestCtx): boolean;
  /** n: kaçıncı kez (zorluk), r: rastgele 0..1, step: zincir adımı */
  pick(n: number, ctx: QuestCtx, r: () => number, step?: number): Omit<QuestGen, 'tpl' | 'step'>;
  make(count: number, item: string | undefined, g?: QuestGen): Omit<QuestDef, 'id'>;
  /** Zincir görev: art arda verilen adım sayısı. */
  steps?: number;
  /** Adet zorlukla büyümez (ör. iyilik görevi). */
  fixed?: boolean;
}

/**
 * Teslim adedi: istenen sayı, ama en fazla sepetin yarısı ve seviyeye göre bir değer sınırı
 * (pahalı üründen az, ucuz üründen çok ister). Böylece istenen hep tek sepete rahat sığar.
 */
export const fitBasket = (want: number, ctx: QuestCtx, item: string) => {
  const byValue = Math.round((20 + 8 * ctx.level) / unitValue(item));
  return Math.max(2, Math.min(want, byValue, Math.floor(ctx.basketCap / 2)));
};
export const choose = <T,>(arr: T[], r: () => number): T => arr[Math.floor(r() * arr.length) % arr.length];
export const animalItems = (ctx: QuestCtx) => [...(ctx.coop > 0 ? ['egg'] : []), ...(ctx.cows > 0 ? ['milk'] : [])];
/** Teslim edilebilecek her şey: ekinler + hayvan ürünleri. */
export const itemPool = (ctx: QuestCtx) => [...ctx.crops, ...animalItems(ctx)];
/** Tercih sırasına göre ekilebilen ilk ekin. */
export const prefer = (ctx: QuestCtx, pref: string[]) => pref.find((c) => ctx.crops.includes(c)) ?? 'wheat';

// --- Şablon kalıpları: Nine ve misafirler aynı kalıpları kendi sözleriyle kullanır ---

/** Seçmeli görev: iki üründen biri (adetler değerce dengelenir). */
export function choiceTemplate(say: {
  title?: (a: string, b: string) => string;
  intro: (a: string, b: string) => Line[];
  outro: Line[];
  reward?: (count: number) => Reward;
  pool?: (ctx: QuestCtx) => string[];
}): QuestTemplate {
  const pool = say.pool ?? itemPool;
  return {
    feasible: (ctx) => pool(ctx).length >= 2,
    pick: (n, ctx, r) => {
      const p = pool(ctx);
      const a = choose(p, r);
      const b = choose(p.filter((x) => x !== a), r);
      const count = fitBasket(4 + n, ctx, a);
      return { item: a, count, alt: { item: b, count: fitBasket(Math.max(2, Math.round((count * unitValue(a)) / unitValue(b))), ctx, b) } };
    },
    make: (count, item = 'wheat', g) => {
      const alt = g?.alt ?? { item: item === 'carrot' ? 'wheat' : 'carrot', count: Math.max(2, count - 2) };
      const a = `${count} ${itemLabel(item)}`, b = `${alt.count} ${itemLabel(alt.item)}`;
      return {
        title: say.title?.(a, b) ?? `${a} ya da ${b} getir`,
        goal: { type: 'deliver', count, crop: item, alt: { crop: alt.item, count: alt.count } },
        reward: say.reward?.(count) ?? { coins: 45 + count * 9, xp: 9 + count },
        intro: say.intro(a, b),
        outro: say.outro,
        accept: 'Seçimi bana bırak!',
      };
    },
  };
}

/** Bilmece görevi: ürünün adı söylenmez. */
export function riddleTemplate(who: string, say: { intro: string; outro: (item: string) => string }, reward = (count: number): Reward => ({ coins: 50 + count * 10, xp: 10 + count, gems: 1 })): QuestTemplate {
  return {
    feasible: () => true,
    pick: (n, ctx, r) => {
      const item = choose(itemPool(ctx).filter((id) => RIDDLES[id]), r);
      return { item, count: fitBasket(3 + n, ctx, item) };
    },
    make: (count, item = 'wheat') => {
      const rd = RIDDLES[item] ?? RIDDLES.wheat;
      return {
        title: `Bilmece: ${count} tane ne?`,
        goal: { type: 'deliver', count, crop: item },
        riddle: rd,
        reward: reward(count),
        intro: [{ who, mood: 'wink', text: say.intro }, { who, mood: 'happy', text: `${rd.text} Bundan bana ${count} tane getir!` }],
        outro: [{ who, mood: 'love', text: say.outro(itemLabel(item)) }],
        accept: 'Bildim galiba!',
      };
    },
  };
}

/** Mantar evde oturanlar. */
const INDOOR = ['nine', 'pamuk', 'bilge'];

/** İyilik görevi: bir hediyeyi başka birine götür. */
export function visitTemplate(from: string, say: {
  gifts: string[];
  targets?: (ctx: QuestCtx) => string[];
  title: (to: string, gift: string) => string;
  /** indoor: alan kişi mantar evde (Nine, Pamuk ve Bilge aynı odada; "yol uzun" denmez). */
  intro: (to: string, gift: string, indoor: boolean) => Line[];
  outro: Line[];
  reward: Reward;
}): QuestTemplate {
  const targets = say.targets ?? ((ctx: QuestCtx) => (ctx.givers ?? []).filter((g) => g !== from));
  return {
    fixed: true,
    feasible: (ctx) => targets(ctx).length > 0,
    pick: (_n, ctx, r) => {
      const who = choose(targets(ctx), r);
      // Zaten giydiği örgü yerine başkası: hediye takılınca görüntü değişsin. Hepsi varsa fark etmez.
      const fresh = say.gifts.filter((x) => { const w = wearableOf(x); return !w || !ctx.worn?.[who]?.includes(w); });
      return { count: 1, who, item: choose(fresh.length ? fresh : say.gifts, r) };
    },
    make: (_count, gift = say.gifts[0], g) => {
      const who = g?.who ?? (from === 'nine' ? 'diken' : 'nine');
      const to = giverName(who);
      return {
        title: say.title(to, gift),
        goal: { type: 'visit', count: 1, who, gift },
        reward: say.reward,
        intro: say.intro(to, gift, INDOOR.includes(who)),
        // Hediyeyi alan kendi sesiyle konuşur (src/data/voices.ts).
        handover: [
          { who, mood: 'surprised', text: voiceOf(who).gift(gift) },
          { who, mood: 'love', text: voiceOf(who).thanks(dative(giverName(from))) },
        ],
        outro: say.outro,
        accept: 'Hemen götürürüm!',
      };
    },
  };
}

/** Hikâye bittikten sonra Nine'nin her gün verdiği (günde 3) ricalar. Yeni şablonlar sona eklenir (kayıttaki sıra bozulmasın). */
export const NINE_TEMPLATES: QuestTemplate[] = [
  {
    feasible: () => true,
    pick: (n, ctx, r) => {
      const item = choose(ctx.crops, r);
      return { item, count: fitBasket(4 + n, ctx, item) };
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
      intro: [{ who: 'nine', mood: 'neutral', text: `Soba sönmek üzere, çay kaynamaz böyle! Bana ${count} odun getirir misin?` }],
      outro: [{ who: 'nine', mood: 'happy', text: 'Çıtır çıtır yanıyor! Çayımı demledim bile.' }],
    }),
  },
  {
    feasible: (ctx) => animalItems(ctx).length > 0,
    pick: (n, ctx, r) => {
      const item = choose(animalItems(ctx), r);
      return { item, count: fitBasket(3 + Math.ceil(n / 2), ctx, item) };
    },
    make: (count, item = 'egg') => ({
      title: `Nine'ye ${count} ${itemLabel(item)} getir`, goal: { type: 'deliver', count, crop: item },
      reward: { coins: 50 + count * 12, xp: 10 + count },
      intro: [{ who: 'nine', mood: 'happy', text: item === 'milk' ? `Komşunun bebeği oldu, ona muhallebi yapacağım. ${count} süt lazım!` : `Komşulara çörek yapacağım, ${count} yumurta lazım evladım.` }],
      outro: [{ who: 'nine', mood: 'love', text: 'Ellerine sağlık! Komşular da çok sevinecek.' }],
    }),
  },
  {
    feasible: () => true,
    pick: (n) => ({ count: 80 + Math.min(n, 10) * 30 }),
    make: (count) => ({
      title: `Pazarda ${count} altın kazan`, goal: { type: 'earn', count },
      reward: { coins: Math.round(count * 0.4), xp: 10 + Math.round(count / 20) },
      intro: [{ who: 'nine', mood: 'neutral', text: `Kasabada herkes senin ürünlerini soruyormuş. Pazarda ${count} altınlık satış yapar mısın evladım?` }],
      outro: [{ who: 'nine', mood: 'happy', text: 'Duydum, tezgâhın önünde kuyruk olmuş! Aferin evladım.' }],
    }),
  },
  {
    feasible: () => true,
    pick: (n) => ({ count: 4 + Math.min(n, 6) }),
    make: (count) => ({
      title: `${count} kez ekim yap`, goal: { type: 'plant', count },
      reward: { coins: 30 + count * 6, xp: 8 + count },
      intro: [{ who: 'nine', mood: 'happy', text: `Toprak boş kalmasın evladım. ${count} kez tohum serpelim mi?` }],
      outro: [{ who: 'nine', mood: 'love', text: 'Tarlalar yemyeşil! Deden görse sevinçten ağlardı.' }],
    }),
  },
  // 5: seçmeli
  choiceTemplate({
    intro: (a, b) => [
      { who: 'nine', mood: 'neutral', text: `Sofrada bir şey eksik ama ne, karar veremedim! ${a} ya da ${b}, hangisini getirirsen onu koyarım.` },
      { who: 'nine', mood: 'wink', text: 'Hangisi kolayına gelirse, seçim senin!' },
    ],
    outro: [{ who: 'nine', mood: 'love', text: 'Güzel seçim! Sofrayı kurunca ilk tabak senin.' }],
  }),
  // 6: bilmece
  riddleTemplate('nine', {
    intro: 'Bir bilmecem var evladım! Bilirsen ödül benden.',
    outro: (item) => `Bildin! Tabii ki ${item}! Akıllı torunum benim.`,
  }),
  // 7: süreli bonus
  {
    feasible: () => true,
    pick: (n, ctx, r) => {
      const item = choose(ctx.crops, r);
      return { item, count: fitBasket(3 + n, ctx, item) };
    },
    make: (count, item = 'wheat') => ({
      title: `Acele! ${count} ${itemLabel(item)} getir`,
      goal: { type: 'deliver', count, crop: item },
      reward: { coins: 35 + count * 8, xp: 8 + count },
      bonus: { seconds: 360 + count * 20, reward: { coins: 20 + count * 3, gems: 1 } },
      intro: [
        { who: 'nine', mood: 'surprised', text: `Eyvah, ocağı yaktım ama ${itemLabel(item)} bitmiş! Bana ${count} tane getirir misin?` },
        { who: 'nine', mood: 'wink', text: 'Ocak sönmeden yetiştirirsen bir de sürprizim var!' },
      ],
      outro: [{ who: 'nine', mood: 'happy', text: 'Yemeğin kokusu bütün adaya yayıldı! Ellerine sağlık.' }],
    }),
  },
  // 8: zincir (3 adım)
  {
    steps: 3,
    feasible: () => true,
    pick: (n, ctx, _r, step = 0) => {
      const animal = animalItems(ctx);
      const items = [
        'wheat',
        animal.includes('egg') ? 'egg' : prefer(ctx, ['carrot', 'wheat']),
        animal.includes('milk') ? 'milk' : prefer(ctx, ['strawberry', 'corn', 'carrot']),
      ];
      const item = items[step] ?? 'wheat';
      return { item, count: fitBasket(3 + Math.ceil(n / 2) + step, ctx, item) };
    },
    make: (count, item = 'wheat', g) => {
      const step = g?.step ?? 0;
      const what = `${count} ${itemLabel(item)}`;
      const intro: Line[][] = [
        [
          { who: 'nine', mood: 'happy', text: 'Aklıma bir şey geldi: bütün adayı kahvaltıya çağıralım! Sofrayı üç adımda hazırlarız.' },
          { who: 'nine', mood: 'wink', text: `İlk adım ekmek: bana ${what} getir.` },
        ],
        [{ who: 'nine', mood: 'happy', text: `Ekmek pişti! İkinci adım: sofraya renk katalım, bana ${what} getir.` }],
        [{ who: 'nine', mood: 'surprised', text: `Son adım! ${what} getirirsen kahvaltı sofrası tamam.` }],
      ];
      const outro: Line[][] = [
        [{ who: 'nine', mood: 'happy', text: 'Hamuru yoğurdum bile. Bir adım tamam, sıradakine hazır ol!' }],
        [{ who: 'nine', mood: 'wink', text: 'Az kaldı! Bir adım daha.' }],
        [
          { who: 'nine', mood: 'love', text: 'Sofra kuruldu! Bütün ada burada, hepsi senin sayende evladım.' },
          { who: 'nine', mood: 'happy', text: 'Bu da zincirin büyük ödülü, hak ettin!' },
        ],
      ];
      return {
        title: `Kahvaltı Sofrası ${step + 1}/3: ${what}`,
        goal: { type: 'deliver', count, crop: item },
        chain: { step, of: 3, name: 'Kahvaltı Sofrası' },
        reward: step === 2 ? { coins: 90 + count * 12, xp: 18 + count, gems: 2 } : { coins: 30 + count * 8, xp: 8 + count },
        intro: intro[step] ?? intro[0],
        outro: outro[step] ?? outro[0],
        accept: step === 0 ? 'Harika fikir!' : 'Devam!',
      };
    },
  },
  // 9: iyilik
  visitTemplate('nine', {
    gifts: ['kurabiye', 'reçel', 'örgü patik'],
    targets: (ctx) => (ctx.givers ?? []).filter((g) => g !== 'nine'),
    title: (to, gift) => `${dative(to)} ${gift} götür`,
    intro: (to, gift, indoor) => (indoor
      ? [
        { who: 'nine', mood: 'happy', text: `Şşş, yavaş konuş! ${to} için ${gift} hazırladım.` },
        { who: 'nine', mood: 'wink', text: 'Sürpriz olsun evladım, sen verir misin?' },
      ]
      : [
        { who: 'nine', mood: 'happy', text: `${to} adaya alıştı mı acaba? Ona ${gift} hazırladım.` },
        { who: 'nine', mood: 'wink', text: 'Götürür müsün evladım? Komşuluk böyle olur.' },
      ]),
    outro: [{ who: 'nine', mood: 'love', text: 'Sevindi mi? Ne güzel. İyilik yap, denize at; balık bilmezse Halik bilir.' }],
    reward: { coins: 45, xp: 12, gems: 1 },
  }),
  // 10: sipariş panosu
  {
    feasible: (ctx) => !!ctx.board,
    pick: (n) => ({ count: 2 + Math.min(Math.floor(n / 2), 3) }),
    make: (count) => ({
      title: `Panodan ${count} sipariş tamamla`,
      goal: { type: 'orders', count },
      reward: { coins: 40 + count * 20, xp: 10 + count * 3 },
      intro: [{ who: 'nine', mood: 'happy', text: `Köylüler panoya yine sipariş asmış. ${count} tanesini yetiştirir misin? Herkes senden bahsediyor!` }],
      outro: [{ who: 'nine', mood: 'love', text: 'Köyde herkes senin ürünlerini konuşuyor. Göğsüm kabardı!' }],
    }),
  },
  // 11: atölye ürünü
  {
    feasible: (ctx) => (ctx.goods?.length ?? 0) > 0,
    pick: (n, ctx, r) => ({ item: choose(ctx.goods!, r), count: 1 + Math.min(Math.floor(n / 4), 2) }),
    make: (count, item = 'flour') => ({
      title: `Nine'ye ${count} ${itemLabel(item)} getir`, goal: { type: 'deliver', count, crop: item },
      reward: { coins: Math.round(unitValue(item) * count * 1.4) + 20, xp: 10 + count * 4 },
      intro: [{ who: 'nine', mood: 'happy', text: `Komşulara ikram edeceğim. Atölyeden ${count} ${itemLabel(item)} getirir misin?` }],
      outro: [{ who: 'nine', mood: 'love', text: 'Atölye ürünü başka oluyor! Eline sağlık.' }],
    }),
  },
];

/** Sıradaki görevi döndürür: önce hikâye, sonra kaydedilmiş günlük görev tarifi. */
export function questAt(index: number, gen: QuestGen | undefined, templates: QuestTemplate[] = NINE_TEMPLATES, prefix = 'r'): QuestDef {
  if (prefix === 'r' && index < STORY_QUESTS.length) return STORY_QUESTS[index];
  const g = gen ?? { tpl: 0, count: 3, item: 'wheat' };
  const t = templates[g.tpl % templates.length];
  const def = t.make(g.count, g.item, g);
  // Ödül tek ölçüden: istenenlerin değeri (src/data/rewards.ts). Şablondaki ödül yalnızca taslaktır.
  const last = !!def.chain && def.chain.step === def.chain.of - 1;
  const special = !!def.riddle || def.goal.type === 'visit' || last;
  const reward = questReward(def.goal, g.level ?? 1, special);
  if (last) reward.gems = 2;
  const bonus = def.bonus ? { ...def.bonus, reward: bonusReward(reward) } : undefined;
  return { id: `${prefix}${index}`, ...def, reward, ...(bonus ? { bonus } : {}) };
}

/** Yapılabilir şablonlardan birini seçip görev tarifi üretir (aynı şablon art arda gelmesin). */
export function genQuest(templates: QuestTemplate[], n: number, ctx: QuestCtx, r: () => number, avoid = -1): QuestGen {
  let ok = templates.map((t, i) => (t.feasible(ctx) ? i : -1)).filter((i) => i >= 0);
  if (ok.length > 1) ok = ok.filter((i) => i !== avoid);
  if (!ok.length) ok = [0];
  const tpl = ok[Math.floor(r() * ok.length) % ok.length];
  const t = templates[tpl];
  return { tpl, ...(t.steps ? { step: 0 } : {}), ...t.pick(n, ctx, r, 0), level: ctx.level };
}

/** Zincir görevin bir sonraki adımı (zincir bittiyse null). */
export function nextInChain(templates: QuestTemplate[], prev: QuestGen | undefined, n: number, ctx: QuestCtx, r: () => number): QuestGen | null {
  if (!prev) return null;
  const t = templates[prev.tpl % templates.length];
  const step = (prev.step ?? 0) + 1;
  if (!t?.steps || step >= t.steps) return null;
  return { tpl: prev.tpl, step, ...t.pick(n, ctx, r, step), level: ctx.level };
}
