# Denetim

Oyunun yeni bir oyuncu gözüyle baştan sona denetimi: takılan, saçma, sıkıcı ya da anlaşılmayan yerler.
Durum: **düzeltildi** (kod + test bu dalda), **öneri** (karar ister), **görsel** (model / ışık / dünya sorumlusuna).

Önem: **A** oyunu kilitler ya da yanlış söyler, **B** oyuncuyu şaşırtır ya da bekletir, **C** cila.

## 1. İlerleme

Benzetim: `npx vitest run --config tests/sim/vitest.config.ts` (yarım dakika, tablo `build/sim/ilerleme.txt`).
Dört oyuncu tipi, seviye 1'den 40'a, gerçek yürüme ve okuma süreleriyle. Bağımsız bir hakem (`tests/sim/oracle.ts`) her rica,
sipariş ve ikramın o an yapılabildiğini denetler. Kısa hâli her `npm test`te çalışır (`tests/unit/ilerleme.test.ts`).

| Oyuncu | Seviye 40 | Oynanan süre | Son altın | Kazanılan / harcanan elmas |
| --- | --- | --- | --- | --- |
| Düzenli (günde 3 oturum) | 11. gün | 11 saat | ~630 bin | 510 / 7 |
| Maraton (günde 3 saat) | 5. gün | 14 saat | ~750 bin | 475 / 7 |
| Dalgın (her şeyi alır, tek düğmeyle satar) | 28–34. gün | 11–14 saat | ~260 bin | 540 / 7 |
| Yalnız Nine (sipariş ve misafir ricası dışında bir şey yapmaz) | 75. gün | 37 saat | ~715 bin | 665 / 7 |

| Önem | Bulgu | Nerede | Durum |
| --- | --- | --- | --- |
| A | **Oyun ilk dakikada kilitlenebiliyordu.** Büyük Sepet'in ilk fiyatı tam başlangıç altını kadar (20) ve dükkân balonu oyuncuyu ilk andan çağırıyordu. Alan oyuncunun tohum parası, satacak ürünü, kazanma yolu kalmıyordu. | `rules.seedCost`, `main.ts` | Düzeltildi: bir buğday tohumluk altını kalmayana buğday bedava; dükkân balonu ilk ricadan sonra çıkar. |
| A | **Görevden önce yapılan iş sayılmıyordu** (un, ekmek, peynir, reçel, ay çiçeği, lavanta, ilk sipariş, ilk ikram): "zaten yaptım" denen iş yeniden isteniyordu. | `quests.ts` `total`, `game.goalProgress` | Düzeltildi: hikâye görevleri oyunun başından beri yapılanı sayar; bütün hikâye görevlerini dolaşan test var. |
| A | **"Hepsini sat" ricanın ürününü de satıyordu.** Dalgın oyuncu aynı yumurtayı defalarca topluyordu; benzetimde seviye 40, 48–87 günden 28–34 güne indi. | `game.promised`, pazar, çanta | Düzeltildi: ricalara ayrılan ürün işaretlenir, düğme "Fazlasını sat" olur; seçerek satmak serbest. |
| B | Haftalık şenlik düşük seviyede açılırsa liste kısa kalıyor, 80 puanlık sandık o hafta açılamıyordu; Defter'de alınamayan ödül için kırmızı nokta yanıyordu. | `meta.week`, `pendingRewards` | Düzeltildi; eski kayıttaki kısa liste tamamlanır. |
| B | Rica ve siparişler, kümes / inek yokken yumurtalı ya da sütlü atölye ürünü isteyebiliyordu. | `game.availableGoods` | Düzeltildi. |
| B | Vırak'ın süreli kazanç ricası her seferinde büyüyor, süre sabit kalıyordu: bir gün imkânsız olacaktı. | `guests.ts` | Düzeltildi (20. ricadan sonra büyümez). |
| B | Dükkân balonu ve rehber oku, seviyesi yetmeyen güçlendirme için de "alabilirsin" diyordu. | `rules.cheapestUpgrade` | Düzeltildi. |
| A | **Altın 9. seviyeden sonra anlamını yitiriyor.** Oyundaki bütün alınabilir şeylerin toplamı ~32 bin altın; düzenli oyuncu bunu 14. seviyede geçiyor, 40'ta 630 bini oluyor. Ricaların altın ödülü de o yüzden bir şey hissettirmiyor. | denge | **Öneri:** altın harcatan kalıcı bir hedef (çiftlik süsleri, evin odaları, tarlaya çit / yol, ada genişletme). Fiyat 15–40. seviyeler arasında 5 bin → 60 bin. Denge değişikliği olduğu için yapılmadı. |
| B | **Elmasın harcanacak yeri yok:** 40 seviyede 500'den fazla kazanılıyor, 7'si kümese harcanıyor; geri kalanı yalnız "Hızlandır" (1 elmas). | denge | **Öneri:** elmasla alınan süs, şapka, ek sipariş yeri ya da mevsim dışı tohum. |
| C | İlk altı seviye 1–4 dakikada geçiyor (3. ve 5. seviye ~1 dakika), sonrakiler 10–40 dakika. | denge | **Öneri:** 3. ve 5. seviyeye birer rica daha; şimdilik dokunulmadı. |
| C | 24. seviyeden sonra darboğaz altın değil **odun**: atölye 25–45 odun ister, sipariş ve ikramlar da odun yer. Altını çok oyuncu odun bekler. | denge | **Öneri:** Fındık'ın yardımı ya da tüccarda altınla odun. |

## 3. Metinler

Bütün konuşma satırları `tests/unit/metin.test.ts` içinde dolaşılır (noktalama, uzunluk, ek, "söylenen ile olan"). Karakter sesleri
tek yerde: `src/data/voices.ts` (selam, teşekkür, hediye, "sonra", dinlenme, günlük armağan).

| Önem | Bulgu | Durum |
| --- | --- | --- |
| A | Un ve fırın hikâyesi kendiyle çelişiyordu: değirmen kurulmadan "değirmenden un" isteniyor, fırın yokken Nine "fırına verdim" diyordu. | Düzeltildi: el değirmeni → bazlama → soba → değirmen ve fırın sırası. |
| A | "Taktım, yakıştı" denip görüntünün değişmediği üç yer: aynı örgü ikinci kez gidince, 3. kalpte şapka seçilmeden önce, yalnız Nine'de tanımlı giysi satırları. | Düzeltildi: ricalar önce o örgüyü giymeyen kişiyi seçer; hepsi giyiyorsa "bir tane daha, yedeği olur" denir. |
| B | Mevsim yazıları gerçek takvimle uyuşmuyordu ("kış geliyor" yazın da söyleniyordu). | Düzeltildi: ricalar mevsimden bağımsız, mevsim yazıları yalnız mevsim kartında. |
| B | Altı karakter aynı cümlelerle konuşuyordu ("Vay, … getirmişsin!", "Tamam, acele yok", "Seni görmek ne güzel"). | Düzeltildi: her birinin kendi satırları var; testi iki karakterin aynı satırı kullanmasını engeller. |
| B | İki ayrı "gezgin tüccar" vardı: Gezgin Vırak ve Gezgin Çıngıl. | Düzeltildi: "Tüccar Çıngıl". |
| B | Mantar evde oturan Nine, Pamuk ve Bilge birbirine hediye yollarken "dizlerim yolu çekmez" diyordu; aynı odadalar. | Düzeltildi: aynı evdekiler için "sürpriz olsun, sen ver" satırları. |
| C | Günlük armağan "Görev tamam!" diye bildiriliyordu; iş bitince ve ödül alınca aynı başlık çıkıyordu. | Düzeltildi: "Günlük hediye!", "İş bitti! Ödül için … dön", "Görev tamam!". |
| C | Hediye notu "çilek için bayılır" gibi ek hatalıydı. | Düzeltildi: "Çilek: Postacı Diken buna bayılır". |
| C | Dükkânda ilk kademe "-%0 → -%8" yazıyordu; "Dükkan / Dükkân" karışıktı; uyarılar ("Satacak ürün yok") alakasız yerde çıkıyordu. | Düzeltildi. |

Yeni küçük dokunuşlar: karakterler sabah, akşam ve gece birer kez saate göre selam verir (`?saat=20` ile denenir); art arda hasatta
ses her tarlada yarım ton yükselir (en çok bir oktav, 4 saniye ara verince başa döner); kuş, kanat, balık ve akşamları cırcır böceği
kısık duyulur. **Oyunda sesi kapatma düğmesi yoktu**: Defter başlığının soluna hoparlör düğmesi eklendi (tercih cihazda saklanır, kayda karışmaz).
