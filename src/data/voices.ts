/**
 * Karakterlerin sesi: her gün tekrarlanan kısa satırlar (selam, hediye alma, "bugünlük bu kadar", "sonra gel"...)
 * her karakterde ayrı söylenir. Görevlere özel satırlar quests.ts ve guests.ts içindedir.
 */
import type { FriendId } from './friends';
import type { Wearable } from './wearables';

export type VoiceId = 'nine' | FriendId;

/** Selamın değiştiği saatler; gündüz (11–17) selam satırı yoktur, konuşma doğrudan başlar. */
export type DayPart = 'morning' | 'evening' | 'night';
export function dayPart(hour: number): DayPart | null {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 17 && hour < 22) return 'evening';
  return hour >= 22 || hour < 5 ? 'night' : null;
}

export interface Voice {
  /** Yerel saate göre selam. */
  greet: Record<DayPart, string>;
  /** İyilik görevi: kendisine getirilen hediyeyi görünce. */
  gift: (gift: string) => string;
  /** Gönderene teşekkür (to: yönelme ekiyle ad, ör. "Nane Nine'ye"). */
  thanks: (to: string) => string;
  /** Giyilen hediyeyi takınca. */
  wear: Partial<Record<Wearable, string>>;
  /** Aynı giysiden ikinci kez gelince (görüntü değişmez, "taktım" denmez). */
  again: string;
  /** İstediği ürünü sepette görünce. */
  deliver: (what: string) => string;
  /** Daha istemeden hazır olan ürünü alırken. */
  take: string;
  /** Daha istemeden yapılmış iş için. */
  bravo: string;
  /** Oyuncu "Biraz sonra" deyince. */
  later: string;
  /** Bugünlük rica kalmadı (Nine'ninkinin devamı main.ts içinde, misafir ve hikâyeye göre değişir). */
  rest: string;
  /** Günün ilk sohbetindeki küçük hediye (n: gün sayısı, satır değişsin diye). */
  daily: (n: number) => string;
  /** Bugün zaten hediye verilmiş. */
  gifted: string;
}

const VOWELS = 'aeıioöuü';
const lastVowel = (s: string): string => [...s.toLocaleLowerCase('tr-TR')].reverse().find((c) => VOWELS.includes(c)) ?? 'e';
/** Soru eki, kelimeye uygun: "mektup mu", "paket mi", "örgü atkı mı", "süt mü". */
export function mi(word: string): string {
  const v = lastVowel(word);
  return `${word} ${'aı'.includes(v) ? 'mı' : 'ei'.includes(v) ? 'mi' : 'ou'.includes(v) ? 'mu' : 'mü'}`;
}
/** Cümle başı: ilk harfi büyütür (i → İ). */
export const capFirst = (s: string): string => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);

/** Bilge'nin günlük öğütleri (atasözleri). */
const ADVICE = [
  'Ne ekersen onu biçersin.', 'Damlaya damlaya göl olur.', 'Bakarsan bağ olur, bakmazsan dağ olur.',
  'Sabreden derviş muradına ermiş.', 'Ağaç yaşken eğilir.', 'Bir elin nesi var, iki elin sesi var.', 'Güneş balçıkla sıvanmaz.',
];

export const VOICES: Record<VoiceId, Voice> = {
  nine: {
    greet: {
      morning: 'Günaydın evladım! Çay yeni demlendi, kahvaltını ettin mi?',
      evening: 'İyi akşamlar evladım! Akşam çayına tam vaktinde geldin.',
      night: 'Bu saatte ayakta mısın evladım? Söyle bakalım, sonra doğru yatağa!',
    },
    gift: (g) => `Aa, bana ${mi(g)} geldi? Kim düşünmüş beni, gözlerim doldu evladım!`,
    thanks: (to) => `${to} söyle, bu akşam çay da kurabiye de benden!`,
    wear: {
      scarf: 'Taktım bile evladım! Boynum sıcacık oldu, yakıştı mı?',
      beanie: 'Taktım bile evladım! Başım hiç bu kadar ısınmamıştı. Nasıl olmuş?',
      mittens: 'Taktım bile! Artık sıcak çay bardağını bunlarla tutarım.',
    },
    again: 'Bir tane daha! Birini yıkarken ötekini takarım, ne güzel düşünmüş.',
    deliver: (w) => `Aa, ${mi(w)} getirdin? Ver bakalım evladım!`,
    take: 'Alıyorum evladım, ödülün benden!',
    bravo: 'Aferin evladım, ödülün hazır!',
    later: 'Tamam evladım, acele yok. Hazır olunca gel.',
    rest: 'Bugünlük ricam bu kadar, ellerine sağlık!',
    daily: () => 'Hoş geldin evladım!',
    gifted: 'Bugün zaten verdin evladım, yarına sakla.',
  },
  diken: {
    greet: {
      morning: 'Günaydın! İlk posta çoktan dağıtıldı, tık tık!',
      evening: 'İyi akşamlar! Son mektubu da bıraktım, ayaklarım dinleniyor.',
      night: 'Gece postası mı? Fenerim yanık, buyur!',
    },
    gift: (g) => `${capFirst(mi(g))}? Hep ben dağıtırım, bana gelince elim ayağıma dolaşıyor!`,
    thanks: (to) => `${to} selam söyle! Cevabım ilk postada.`,
    wear: {
      scarf: 'Taktım bile! Koşarken arkamdan bayrak gibi dalgalanacak!',
      beanie: 'Taktım bile! Kasketim bugün izinli.',
      mittens: 'Taktım bile! Artık zarfların kenarı elimi kesmez.',
      booties: 'Giydim bile! Bunlarla mektupları iki kat hızlı dağıtırım!',
    },
    again: 'Bir tane daha! Bunu da çantama atıyorum, yolda yedeğim olur.',
    deliver: (w) => `Tık tık, ${w} gelmiş! Hemen paketleyeyim mi?`,
    take: 'Hemen paketliyorum, bahşişin de burada!',
    bravo: 'Postadan bile hızlısın, ödülün hazır!',
    later: 'Olur olur, bu posta bekler! Hazır olunca gel.',
    rest: 'Bugünlük posta bitti, çantam bomboş! Yarın yine uğra.',
    daily: () => 'Tık tık, postan var! Bahşişlerden payını ayırdım, al bakalım.',
    gifted: 'Bugünkü hediyen çantamda duruyor! Yarın yine beklerim.',
  },
  pamuk: {
    greet: {
      morning: 'Günaydın canım! Sabahın ilk ilmeğini attım bile.',
      evening: 'İyi akşamlar tatlım! Akşam örgüsünün tadı başka.',
      night: 'Hâlâ uyumadın mı tatlım? Ben de şu sırayı bitirip yatacağım.',
    },
    gift: (g) => `Aman tatlım, bana ${g} ha? Dur gözlüğümü bulayım, iyice bakayım!`,
    thanks: (to) => `${to} kocaman bir öpücük götür canım.`,
    wear: {
      scarf: 'Taktım tatlım! Ne yumuşacık yün, kim ördüyse eli dert görmesin.',
      beanie: 'Taktım tatlım! Kulaklarım dışarıda kaldı ama ne gam!',
      mittens: 'Taktım tatlım! Örgü örerken çıkarırım artık.',
      booties: "Giydim tatlım! Nane'nin ilmekleri hâlâ sımsıkı, bak!",
    },
    again: 'Bir tane daha! Bunu torunuma ayırayım, çok sevinir.',
    deliver: (w) => `Aman ne güzel, ${w}! Alayım mı canım?`,
    take: 'Alıyorum canım, bu da senin!',
    bravo: 'Aferin canım, ödülün hazır!',
    later: 'Ne zaman istersen canım, ben buradayım.',
    rest: 'Bugün bir isteğim yok canım, şu sırayı bitireyim. Yarın beklerim!',
    daily: () => 'Hoş geldin canım! Bugünkü örgü kesen hazır, cebine koy.',
    gifted: 'Bugün zaten verdin canım, şımartma beni! Yarına sakla.',
  },
  virak: {
    greet: {
      morning: 'Günaydın, vırak! Erken gelen iyi malı kapar.',
      evening: 'İyi akşamlar! Altınları saydım, güzel gündü, vırak.',
      night: 'Vırak! Gece pazarı mı kuruyoruz yoksa?',
    },
    gift: (g) => `Vırak! Bedava ${mi(g)}? Böyle ticaret görmedim!`,
    thanks: (to) => `${to} söyle, Vırak iyiliği unutmaz. Faiziyle öder!`,
    wear: {
      scarf: 'Taktım! Vıraaak, tam bir zengin tüccar boynu!',
      beanie: 'Taktım! Silindir şapkam bugün izinli, vırak!',
      mittens: 'Taktım! Altınları artık sıcacık ellerle sayarım!',
      booties: 'Giydim! Vırak, kurbağa ayağına tam numara!',
    },
    again: 'Bir tane daha! Satmam, söz... Yedekte dursun, vırak.',
    deliver: (w) => `Vırak! Sepetinde ${w} görüyorum. Anlaştık mı?`,
    take: 'Anlaştık! Ödemen de peşin, vırak!',
    bravo: 'Erken davranan kazanır, vırak! Ödülün hazır.',
    later: 'Pazarlık payı diyelim, vırak! Fikrin değişirse buradayım.',
    rest: 'Bugünlük bütün işler bağlandı, vırak! Yarın yeni bir anlaşma yaparız.',
    daily: () => 'Vırak! Ortağım gelmiş. Bugünkü yol harçlığın, say da al!',
    gifted: 'Günde bir hediye yeter, vırak! Yoksa sana borçlu kalırım.',
  },
  findik: {
    greet: {
      morning: 'Günaydın dostum! Koru bu saatte mis gibi kokuyor.',
      evening: 'İyi akşamlar dostum! Baltayı astım, biraz dinleniyorum.',
      night: 'Şşş, ağaçlar uyuyor. Alçak sesle konuşalım dostum.',
    },
    gift: (g) => `Ohooo, ${g}! Korunun ortasında kimse beni hatırlamaz sanırdım.`,
    thanks: (to) => `${to} teşekkürümü ilet dostum. Kulübemin kapısı hep açık.`,
    wear: {
      scarf: 'Taktım! Eski atkımın üstüne cuk oturdu, iki kat sıcak!',
      beanie: 'Taktım! Koca kafama uydu ya, helal olsun!',
      mittens: 'Taktım! Balta sapı artık elimi acıtmaz.',
      booties: 'Giydim! Koruda gezerken kuşları ürkütmem artık.',
    },
    again: 'Bir tane daha! Kulübenin askısına asarım, ıslanınca değiştiririm.',
    deliver: (w) => `Ohooo, ${w}! Tam lazım olan şey. Alayım mı?`,
    take: 'Alıyorum dostum, bu da sana!',
    bravo: 'Eline sağlık dostum, ödülün hazır!',
    later: 'Sorun değil dostum, ağaçlar da acele etmez.',
    rest: 'Bugün koru sakin, bir ricam yok. Yarın yine gel dostum.',
    daily: () => 'Selam dostum! Sana kuru odun ayırdım, al götür.',
    gifted: 'Bugün verdin ya dostum, elin bol! Yarın yine gel.',
  },
  bilge: {
    greet: {
      morning: 'Günaydın. Huu... Aslında benim yatma vaktim geldi.',
      evening: 'İyi akşamlar. Huu, yıldızlar birazdan derse başlar.',
      night: 'Huu! Gecenin kıymetini bir sen bilirsin, bir de ben.',
    },
    gift: (g) => `Huu? ${capFirst(g)}... Demek ki biri beni düşünmüş.`,
    thanks: (to) => `${to} de ki: Hatırlanmak en güzel hediyedir. Huu.`,
    wear: {
      scarf: 'Taktım. Huu. Yıldızları artık üşümeden sayarım.',
      beanie: 'Taktım. Sıcak baş, serin fikir. Huu.',
      mittens: 'Taktım. Sayfa çevirmek zorlaştı ama değer, huu.',
      booties: 'Giydim. Ayaklarım ilk kez kafam kadar sıcak, huu.',
    },
    again: 'Bir tane daha. Huu. Bilge kuş yedeğini saklar.',
    deliver: (w) => `Huu. ${capFirst(w)}... Sözünün eriymişsin. Alabilir miyim?`,
    take: 'Alıyorum. Karşılığı da burada, huu.',
    bravo: 'Huu, sorudan önce cevap! Ödülün hazır.',
    later: 'Huu. Her işin bir vakti var.',
    rest: 'Huu. Bugünün dersi bitti. Yarın yenisi var.',
    daily: (n) => `Huu. Bugünün öğüdü: ${ADVICE[((n % ADVICE.length) + ADVICE.length) % ADVICE.length]}`,
    gifted: 'Huu. Bir güne bir hediye yeter. Yarın da gün.',
  },
  mirnav: {
    greet: {
      morning: 'Günaydın, mırr... Güneşin en güzel yeri burası.',
      evening: 'İyi akşamlar! Gözlerim yeni yeni açılıyor, mırr.',
      night: 'Gece bizim saatimiz, mırr. Gölge kovalayalım mı?',
    },
    gift: (g) => `Mırr? ${capFirst(g)}! Önce bir koklayayım... Evet, bu benim.`,
    thanks: (to) => `${to} mırladığımı söyle. O anlar.`,
    wear: {
      scarf: 'Taktım! Canım sıkılınca ucuyla da oynarım, mırr!',
      beanie: 'Taktım! Kulaklarım sıcacık, mırr. Nasılım?',
      mittens: 'Taktım! Patilerim pofuduk oldu. Tırmalamak yok, söz!',
      booties: 'Giydim! Artık kimse geldiğimi duymaz, mırr.',
    },
    again: 'Bir tane daha! İçine kıvrılıp uyurum, mırr.',
    deliver: (w) => `Mırr! ${capFirst(w)} kokusu alıyorum. Bana, değil mi?`,
    take: 'Bunlar benim, şunlar senin! Mırr.',
    bravo: 'Mırr, aklımı mı okudun? Ödülün hazır!',
    later: 'Peki... Ben biraz daha güneşleneyim. Mırr.',
    rest: 'Bugün şekerleme günü, mırr. Yarın yine gel.',
    daily: () => 'Mırr, bak ne buldum! Bu boncuklar senin.',
    gifted: 'Mırr, bugünkü hediyemin tadını çıkarıyorum. Yarın bir tane daha?',
  },
};

export const voiceOf = (id: string): Voice => VOICES[id as VoiceId] ?? VOICES.nine;
