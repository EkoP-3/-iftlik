/**
 * Faz 5 — Dostluk: misafirlerle 0–5 kalp.
 * Kalp; günlük sohbetle, ricaları bitirerek ve günde bir hediyeyle dolar.
 * Her yeni kalpte kısa bir sahne ve kalıcı bir ödül gelir.
 */
import type { Line, Reward } from './quests';

export type FriendId = 'diken' | 'pamuk' | 'virak' | 'findik' | 'bilge' | 'mirnav';
export const FRIEND_IDS: FriendId[] = ['diken', 'pamuk', 'virak', 'findik', 'bilge', 'mirnav'];
export const isFriend = (id: string): id is FriendId => (FRIEND_IDS as string[]).includes(id);

/** Kalp eşikleri (toplam puan): 1. kalp 100, …, 5. kalp 1000. Her gün uğrayan biri için 2–3 hafta. */
export const HEART_PTS = [100, 250, 450, 700, 1000];
export const MAX_HEARTS = HEART_PTS.length;

/** Puanlar. */
export const PTS = { talk: 10, quest: 20, loved: 40, liked: 20, neutral: 10, disliked: 2 } as const;

export type Taste = 'loved' | 'liked' | 'neutral' | 'disliked';

/** Can dostunun (5. kalp) her gün kendiliğinden yaptığı iş. */
export type HelpKind = 'harvest' | 'chop' | 'animals';
export const HELP: Record<FriendId, { kind: HelpKind; text: string; done: string }> = {
  diken: { kind: 'harvest', text: 'Her gün olgun tarlalarını hasat edip yeniden eker', done: 'postadan dönerken tarlanı hasat etti' },
  pamuk: { kind: 'harvest', text: 'Her gün olgun tarlalarını hasat edip yeniden eker', done: 'örgüsünü bırakıp tarlanı hasat etti' },
  virak: { kind: 'harvest', text: 'Her gün olgun tarlalarını hasat edip yeniden eker', done: 'zıplaya zıplaya tarlanı hasat etti' },
  bilge: { kind: 'harvest', text: 'Her gün olgun tarlalarını hasat edip yeniden eker', done: 'gece nöbetinde tarlanı hasat etti' },
  findik: { kind: 'chop', text: 'Her gün korudan senin için ağaç keser', done: 'korudan senin için ağaç kesti' },
  mirnav: { kind: 'animals', text: 'Her gün kümesten yumurta, mandıradan süt toplar', done: 'kümesi ve mandırayı dolaşıp ürünleri topladı' },
};
/** Bir yardımda en fazla kaç tarla / ağaç. */
export const HELP_PLOTS = 4;
export const HELP_TREES = 2;

/** 4. kalbin kalıcı kolaylığı. */
export type FriendPerk = 'board' | 'craft' | 'trader' | 'wood' | 'questXp' | 'album';

export interface FriendDef {
  id: FriendId;
  loves: string[];
  likes: string[];
  dislikes: string[];
  /** 2. kalpten itibaren günlük sohbette verdiği küçük hediye (5. kalpte iki katı). */
  daily: Reward;
  dailyText: string;
  /** 3. kalpte oyuncuya verdiği şapka. */
  hat: string;
  perk: FriendPerk;
  perkText: string;
  /** Hediye tepkileri. */
  react: Record<Taste, string>;
  /** 1..5. kalp sahneleri (misafirin ağzından). */
  scenes: string[][];
}

export const PERK_BOARD = 0.75; // Diken: pano yenilenmesi %25 hızlı
export const PERK_CRAFT = 0.9; // Pamuk: atölyeler %10 hızlı
export const PERK_TRADER = 0.85; // Vırak: tüccar %15 indirimli
export const PERK_WOOD = 1; // Fındık: ağaç başına +1 odun
export const PERK_XP = 1.2; // Bilge: ricalardan %20 fazla XP
export const PERK_ALBUM = 1.5; // Mırnav: nadir eşya şansı 1,5 kat

export const FRIENDS: Record<FriendId, FriendDef> = {
  diken: {
    id: 'diken',
    loves: ['strawberry', 'strawberryjam', 'cookie'],
    likes: ['corn', 'bread', 'egg', 'carrotcake'],
    dislikes: ['cabbage', 'lavender'],
    daily: { coins: 40 }, dailyText: 'posta bahşişi',
    hat: 'postcap',
    perk: 'board', perkText: 'Sipariş panosu %25 daha hızlı yenilenir',
    react: {
      loved: 'Ooo, bayıldım! Bunu çantamın en güvenli gözüne koyuyorum!',
      liked: 'Teşekkürler! Yolda atıştırırım, çok iyi gelir.',
      neutral: 'Sağ ol! Postanede belki birinin işine yarar.',
      disliked: 'Iıı... Bu bana pek göre değil ama düşündüğün için sağ ol.',
    },
    scenes: [
      ['Biliyor musun, adaya ilk geldiğimde kimseyi tanımıyordum.', 'Mektup getirdiğim her kapıda biraz daha az yabancı hissediyorum. Seninki en sıcak kapı!'],
      ['Sana bir sır: dikenlerim aslında yumuşak. Sadece korkunca kabarıyor.', 'Artık her gün bir posta bahşişi bırakacağım, sohbetimize karşılık!'],
      ['Al bakalım, yedek kasketim! Postacılar arkadaşlarına kasket verir.', 'Taktığında herkes seni de postacı sanacak. Hi hi!'],
      ['Mektupları artık senin pano için ayrı bir torbaya koyuyorum.', 'Siparişler bundan sonra panona daha çabuk gelecek!'],
      ['Ada adada, mektup mektupta... ama can dostu bir tane olur.', 'Sen benim can dostumsun! Bahşişlerim de iki katı, söz!'],
    ],
  },
  pamuk: {
    id: 'pamuk',
    loves: ['carrot', 'carrotcake', 'carrotjam'],
    likes: ['tulip', 'milk', 'cookie', 'cabbage'],
    dislikes: ['corn', 'cornmeal'],
    daily: { coins: 30, xp: 5 }, dailyText: 'örgü kesesi',
    hat: 'knitbow',
    perk: 'craft', perkText: 'Atölyeler %10 daha hızlı çalışır',
    react: {
      loved: 'Aman tatlım, bayıldım! Kulaklarım sevinçten dikildi bak!',
      liked: 'Ne incesin! Akşam çayımın yanına çok yakışır.',
      neutral: 'Zahmet etmişsin canım. Sepetimin yanına koyayım.',
      disliked: 'Hı... Bu biraz dişime takılır ama yine de sağ ol tatlım.',
    },
    scenes: [
      ['Nane ile gençken iki tavşan gibi koşardık. Şimdi o çay demliyor, ben örüyorum!', 'Seni görünce o günler aklıma geliyor tatlım.'],
      ['Sana her gün ufak bir örgü kesesi bırakacağım, içinde birkaç kuruş.', 'Nane\'ye söyleme ama; kesesiz kaldı diye kıskanır!'],
      ['Sana pembe bir fiyonk ördüm! Nane\'nin gençliğinde de aynısı vardı.', 'Tak bakalım başına, bir göreyim!'],
      ['Atölyecilere örgü önlükler ördüm, artık daha çabuk çalışıyorlar.', 'Bundan sonra atölyelerin biraz daha hızlı, söylemedi deme!'],
      ['Seni torunum gibi seviyorum, biliyorsun değil mi?', 'Can dostum oldun! Keseler artık iki kat dolu.'],
    ],
  },
  virak: {
    id: 'virak',
    loves: ['watermelon', 'cheese', 'lavender'],
    likes: ['strawberry', 'cornbread', 'sunflower'],
    dislikes: ['flour', 'egg'],
    daily: { coins: 60 }, dailyText: 'yol harçlığı',
    hat: 'tophat',
    perk: 'trader', perkText: 'Tüccar Çıngıl %15 indirim yapar',
    react: {
      loved: 'Vıraaak! Bayıldım! Bunu hiçbir adada bulamazsın!',
      liked: 'Güzel mal! Gözüm tuttu, teşekkürler.',
      neutral: 'Hmm, bir sonraki adada bunu bir şeyle takas ederim. Sağ ol!',
      disliked: 'Vırk... Bu benim bavuluma girmez ama yine de sağ ol.',
    },
    scenes: [
      ['Yedi denizde yedi pazar gördüm. Ama dönüp gelmek istediğim tek yer burası.', 'Belki de sebebi sensin, kim bilir?'],
      ['Her gün yol harçlığımdan biraz pay ayıracağım, hak ettin!', 'Tüccar dediğin cömert olur, vırak!'],
      ['Al, eski silindir şapkam! Bununla her pazarda saygı görürsün.', 'Biraz büyük gelebilir, kafa büyüdükçe olur!'],
      ['Çıngıl\'la konuştum. Tüccarlar arasında söz senettir...', 'Bundan sonra sana %15 indirim yapacak!'],
      ['Bavulumda yer azdır, ama kalbimde senin yerin hep var.', 'Can dostum! Yol harçlığın artık iki katı.'],
    ],
  },
  findik: {
    id: 'findik',
    loves: ['corn', 'cornbread', 'pumpkin'],
    likes: ['bread', 'butter', 'sunflower', 'wheat'],
    dislikes: ['tulip', 'strawberrycake'],
    daily: { wood: 6 }, dailyText: 'kuru odun',
    hat: 'leafcrown',
    perk: 'wood', perkText: 'Her ağaçtan 1 fazla odun çıkar',
    react: {
      loved: 'Ohooo! Bayıldım! Bir lokmada bitirmemek için kendimi zor tutuyorum!',
      liked: 'Eline sağlık, güzel bir azık oldu.',
      neutral: 'Eyvallah dostum. Kulübede dursun, lazım olur.',
      disliked: 'Hmm... Bu pek benlik değil ama emeğine sağlık.',
    },
    scenes: [
      ['Ağaçları sadece kesmem, her birine yenisini dikerim. Koru böyle yaşar.', 'Sen de toprağa öyle bakıyorsun. Aynı kökteniz!'],
      ['Kulübenin arkasında kuru odunlar birikiyor. Her gün sana birkaç tane ayırırım.', 'Sobanı hiç söndürme!'],
      ['Al, meşe yapraklarından taç ördüm. Koru bekçilerinin işaretidir!', 'Artık sen de korunun dostusun.'],
      ['Sana ağaçların damarını göstereyim: şuradan vurursan daha çok odun çıkar.', 'Bundan sonra her ağaçtan bir odun fazla!'],
      ['En yaşlı meşe bile senin kadar sağlam dost olamaz.', 'Can dostum! Odun payın iki katı.'],
    ],
  },
  bilge: {
    id: 'bilge',
    loves: ['sunflower', 'bread', 'cheese'],
    likes: ['lavender', 'flour', 'milk', 'carrotjam'],
    dislikes: ['watermelon', 'pumpkin'],
    daily: { xp: 15 }, dailyText: 'öğüt',
    hat: 'mortar',
    perk: 'questXp', perkText: 'Ricalardan %20 fazla XP kazanırsın',
    react: {
      loved: 'Huu huu! Bayıldım! Kitap karın doyurmuyor, bu doyuruyor!',
      liked: 'Hoş bir düşünce. Teşekkür ederim, genç çiftçi.',
      neutral: 'Huu. Her şeyin bir yeri vardır. Kitaplarımın yanına koyayım.',
      disliked: 'Huu... Bu bana ağır gelir ama niyetin güzel.',
    },
    scenes: [
      ['Deden ile yıldızlara isim verirdik. Birine senin adını da vermiştik, bilmezsin.', 'Huu huu. Şimdi öğrendin.'],
      ['Her gün sana bir öğüt vereceğim. Öğüt dinleyen çiftçi tecrübe kazanır.', 'İlk öğüt: Toprağı acele ettirme.'],
      ['Al, eski bilgin kepim. Deden de bunu takmıştı, yıldızları ezberlediği gün.', 'Şimdi sıra sende. Huu.'],
      ['Ricaları nasıl dinlemen gerektiğini öğrettim sana, fark ettin mi?', 'Bundan sonra her ricadan daha çok şey öğreneceksin.'],
      ['Bilgelik, iyi bir dostu tanımaktır. Ben tanıdım.', 'Can dostum! Öğütlerim artık iki katı.'],
    ],
  },
  mirnav: {
    id: 'mirnav',
    loves: ['milk', 'butter', 'strawberrycake'],
    likes: ['cheese', 'egg', 'cookie'],
    dislikes: ['carrot', 'cabbage'],
    daily: { coins: 35 }, dailyText: 'bulduğu boncuklar',
    hat: 'catears',
    perk: 'album', perkText: 'Nadir eşyalar 1,5 kat daha sık çıkar',
    react: {
      loved: 'Mırrr! Bayıldım! Bunu bıyıklarıma kadar seviyorum!',
      liked: 'Mır mır, nefis! Patilerimi yalaya yalaya yiyeceğim.',
      neutral: 'Mır... Koklarım, bakarım, belki sonra.',
      disliked: 'Pıf... Bu bana göre değil ama kızmadım, mır.',
    },
    scenes: [
      ['Ben her yeri gezerim, her köşeyi bilirim. Kimse görmez beni.', 'Ama sen görüyorsun. Mırrr, bu hoşuma gitti.'],
      ['Gezerken parlak boncuklar buluyorum. Bundan sonra her gün sana getiririm!', 'Bazıları belki altındır, kim bilir?'],
      ['Sana kedi kulaklı bir bant buldum! Artık sen de bizdensin.', 'Mırnav ailesine hoş geldin!'],
      ['Nadir şeyler nerede saklanır, bilirim. Sana da kokusunu öğrettim.', 'Bundan sonra nadir eşyaları daha sık bulacaksın!'],
      ['Kediler kolay sevmez. Ama sevince de bırakmaz.', 'Can dostum! Boncuklar iki kat parlak.'],
    ],
  },
};

/** 4. kalbin kolaylığı açık mı? (durumdan bağımsız tip: döngüsel içe aktarma olmasın) */
export function hasPerk(s: { friends?: Record<string, { seen: number }> }, perk: FriendPerk): boolean {
  for (const id of FRIEND_IDS) if (FRIENDS[id].perk === perk && (s.friends?.[id]?.seen ?? 0) >= 4) return true;
  return false;
}

/** Hediye tadı. */
export function tasteOf(id: FriendId, item: string): Taste {
  const f = FRIENDS[id];
  if (f.loves.includes(item)) return 'loved';
  if (f.likes.includes(item)) return 'liked';
  if (f.dislikes.includes(item)) return 'disliked';
  return 'neutral';
}

/** Puandan kalp sayısı. */
export const heartsFor = (pts: number): number => HEART_PTS.filter((p) => pts >= p).length;

/** Kalp ödüllerinin kısa açıklaması (Defter için). */
export function heartRewardText(id: FriendId, heart: number): string {
  const f = FRIENDS[id];
  switch (heart) {
    case 1: return '2 elmas';
    case 2: return `Her gün sohbette ${f.dailyText}`;
    case 3: return 'Özel şapka';
    case 4: return f.perkText;
    default: return `Can dostu: 5 elmas, günlük hediye iki katı. ${HELP[id].text}`;
  }
}

export const HEART_GEMS: Record<number, number> = { 1: 2, 5: 5 };

/** Sahne satırları. */
export const heartScene = (id: FriendId, heart: number): Line[] =>
  (FRIENDS[id].scenes[heart - 1] ?? []).map((text, i) => ({ who: id, mood: i === 0 ? ('happy' as const) : ('love' as const), text }));
