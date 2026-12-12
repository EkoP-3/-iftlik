/**
 * Sayılara Türkçe ek: "Seviye 24'te", "Seviye 21'de", "Seviye 2'ye".
 * Ek, sayının okunuşundaki son kelimeye göre seçilir (ünlü uyumu ve sert ünsüz).
 */
const ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

function lastWord(n: number): string {
  const v = Math.abs(Math.floor(n));
  if (v === 0) return 'sıfır';
  if (v % 10) return ONES[v % 10];
  if (v % 100) return TENS[Math.floor((v % 100) / 10)];
  if (v % 1000) return 'yüz';
  if (v % 1000000) return 'bin';
  return 'milyon';
}

const lastVowel = (w: string) => [...w].reverse().find((c) => 'aıoueiöü'.includes(c)) ?? 'e';
const back = (w: string) => 'aıou'.includes(lastVowel(w));
const hard = (w: string) => 'çfhkpsşt'.includes(w[w.length - 1]);
const endsVowel = (w: string) => 'aıoueiöü'.includes(w[w.length - 1]);

/** Bulunma eki: 8'de, 24'te, 30'da, 40'ta. */
export const numLoc = (n: number): string => {
  const w = lastWord(n);
  return `${n}'${hard(w) ? 't' : 'd'}${back(w) ? 'a' : 'e'}`;
};

/** Yönelme eki: 2'ye, 3'e, 6'ya, 9'a. */
export const numDat = (n: number): string => {
  const w = lastWord(n);
  return `${n}'${endsVowel(w) ? 'y' : ''}${back(w) ? 'a' : 'e'}`;
};
