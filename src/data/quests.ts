/**
 * Nane Nine'nin görevleri.
 * Hikâye: Oyuncu, ninesinin uzun süredir bakımsız kalan adadaki çiftliğine gelir.
 * Nane Nine mantar evde, rahmetli Dede'nin kurduğu küçük serada yaşar. Her görevle
 * çiftlik biraz daha canlanır, Nine de anılarını paylaşır.
 */

export type Mood = 'happy' | 'sad' | 'surprised' | 'wink' | 'neutral' | 'love';

export interface Line {
  who: 'nine' | 'you';
  text: string;
  mood?: Mood;
}

export type Goal =
  | { type: 'plant'; count: number; crop?: string }
  | { type: 'harvest'; count: number; crop?: string }
  | { type: 'earn'; count: number }
  | { type: 'chop'; count: number }
  | { type: 'unlock'; count: number }
  | { type: 'upgrade'; count: number }
  /** Sepetten Nine'ye ürün teslim et (konuşunca alınır). */
  | { type: 'deliver'; count: number; crop: string }
  /** Odun teslim et (konuşunca alınır). */
  | { type: 'deliverWood'; count: number }
  /** Kümesi kur. */
  | { type: 'build'; count: number }
  /** Kümesten yumurta topla. */
  | { type: 'collect'; count: number };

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

export const NPC_NAME = 'Nane Nine';
export const PLAYER_NAME = 'Sen';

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
    id: 'q2', title: '9 buğday hasat et', goal: { type: 'harvest', count: 9, crop: 'wheat' },
    reward: { coins: 20, xp: 5 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Buğdaylar sararınca üstüne git, hasat et. Sırtındaki sepet dedenindir, ona iyi bak.' },
      { who: 'nine', mood: 'happy', text: 'Dokuz başak getir, sofraya bereket gelsin.' },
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
    id: 'q7', title: '6 havuç hasat et', goal: { type: 'harvest', count: 6, crop: 'carrot' }, minLevel: 2,
    reward: { coins: 60, xp: 12 },
    intro: [
      { who: 'nine', mood: 'wink', text: 'Bana bak, havuç ekmeyi biliyor musun? Gözlere iyi gelir. Bak bana, gözlüğe rağmen her şeyi görüyorum!' },
      { who: 'nine', mood: 'happy', text: 'Altı turuncu havuç topla, akşama çorba yapalım.' },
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
    id: 'c2', title: '6 yumurta topla', goal: { type: 'collect', count: 6 },
    reward: { coins: 50, xp: 10 },
    intro: [
      { who: 'nine', mood: 'happy', text: 'Tavuklar her biraz da bir yumurtlar. Kümesin üstünde yumurta görünce git, topla.' },
      { who: 'nine', mood: 'wink', text: 'Altı yumurta toplarsan sana Dede\'nin meşhur kekinin tarifini anlatırım!' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Ne taze yumurtalar! Pazarda da iyi para eder, sakla birkaçını.' },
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
    id: 'q11', title: '9 mısır hasat et', goal: { type: 'harvest', count: 9, crop: 'corn' }, minLevel: 4,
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
    id: 'q12', title: 'Pazarda 300 altın kazan', goal: { type: 'earn', count: 300 },
    reward: { coins: 200, xp: 35, gems: 5 },
    intro: [
      { who: 'nine', mood: 'neutral', text: 'Bugün kasabadan mektup geldi. Herkes "Çiftlik yeniden açılmış!" diyormuş.' },
      { who: 'nine', mood: 'happy', text: 'Hadi gösterelim onlara! Pazarda 300 altın kazan.' },
    ],
    outro: [
      { who: 'nine', mood: 'love', text: 'Başardın evladım. Bu çiftlik yeniden nefes alıyor... Deden seninle gurur duyardı.' },
      { who: 'nine', mood: 'happy', text: 'Bundan sonra da arada bir uğra, olur mu? Senin için her gün küçük bir ricam olacak!' },
    ],
  },
];

/** Hikâye bitince her gün yenilenen, giderek zorlaşan ricalar. */
const REPEAT_TEMPLATES: Array<(n: number, level: number) => Omit<QuestDef, 'id'>> = [
  (n) => ({
    title: `${12 + n * 3} buğday hasat et`, goal: { type: 'harvest', count: 12 + n * 3, crop: 'wheat' },
    reward: { coins: 60 + n * 15, xp: 10 + n * 2 },
    intro: [{ who: 'nine', mood: 'happy', text: 'Komşulara ekmek dağıtacağım. Biraz buğday getirir misin?' }],
    outro: [{ who: 'nine', mood: 'love', text: 'Komşular sana dua ediyor! Sağ ol evladım.' }],
  }),
  (n) => ({
    title: `Nine'ye ${6 + n * 3} odun getir`, goal: { type: 'deliverWood', count: 6 + n * 3 },
    reward: { coins: 50 + n * 15, xp: 8 + n * 2, gems: 1 },
    intro: [{ who: 'nine', mood: 'neutral', text: 'Akşamları serinledi, sobaya odun lazım.' }],
    outro: [{ who: 'nine', mood: 'happy', text: 'Çıtır çıtır yanıyor! Çayımı demledim bile.' }],
  }),
  (n, level) => {
    const crop = level >= 4 ? 'corn' : 'carrot';
    return {
      title: `Nine'ye ${5 + n} ${crop === 'corn' ? 'mısır' : 'havuç'} getir`,
      goal: { type: 'deliver', count: 5 + n, crop },
      reward: { coins: 80 + n * 20, xp: 12 + n * 2, gems: 1 },
      intro: [{ who: 'nine', mood: 'wink', text: 'Yeni bir tarif denemek istiyorum. Bana biraz ürün getirir misin?' }],
      outro: [{ who: 'nine', mood: 'love', text: 'Mmm, kokusu harika oldu! İlk tadı sana.' }],
    };
  },
  (n) => ({
    title: `Pazarda ${150 + n * 50} altın kazan`, goal: { type: 'earn', count: 150 + n * 50 },
    reward: { coins: 90 + n * 20, xp: 14 + n * 2 },
    intro: [{ who: 'nine', mood: 'neutral', text: 'Seraya yeni saksılar almak istiyorum. Pazarda biraz kazanç yapar mısın?' }],
    outro: [{ who: 'nine', mood: 'happy', text: 'Yeni saksılar geldi! Çiçekler sana teşekkür ediyor.' }],
  }),
];

/** Sıradaki görevi döndürür: önce hikâye, sonra giderek zorlaşan tekrar eden ricalar. */
export function questAt(index: number, level: number): QuestDef {
  if (index < STORY_QUESTS.length) return STORY_QUESTS[index];
  const n = index - STORY_QUESTS.length;
  const t = REPEAT_TEMPLATES[n % REPEAT_TEMPLATES.length];
  return { id: `r${n}`, ...t(Math.floor(n / REPEAT_TEMPLATES.length) + 1, level) };
}
