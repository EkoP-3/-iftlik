# Fikirler: "his" veren küçük dokunuşlar ve sorulacak büyük fikirler

Oyunda zaten olanlar (ustalık yıldızları, rozetler, albüm, giriş takvimi, Çıngıl, haftalık şenlik, mevsimler,
festivaller, şapkalar, giyilen hediyeler, dostluk kalpleri, sipariş panosu, atölyeler, Adanın Kalbi) listeye
alınmadı.

**Kaynaklar hakkında:** Bağlantılardaki sayfalar bu ortamdan açılamadı; bilgiler arama sonuçlarındaki
özetlerden alındı. "Ölçüm" yazmayan her şey yorum ya da izlenimdir, kanıt gibi okunmamalı.

## 1. Küçük dokunuşlar

Ekonomiye, seviyeye ve kayda dokunmaz. "Durum" sütunu bu dalda bitenleri gösterir; oyuna bağlanması
`src/main.ts` içindeki ayrı deneme kaydındadır.

| # | Dokunuş | Neden iyi hissettirir | Yer | Durum |
|---|---|---|---|---|
| 1 | Çiçeklerin üstünde kelebekler; yaklaşınca kaçışır | Dünya oyuncuyu fark eder | `src/world/ambient.ts` | yapıldı |
| 2 | Çitlere ve çimene konan, seken, eşelenen, yaklaşınca havalanan serçeler | Yürümek bile bir şey yapar | `ambient.ts` | yapıldı |
| 3 | Akşam 19.00'dan sonra (yerel saat) ateş böcekleri, gündüz uğur böcekleri | Farklı saatte girene küçük ödül | `ambient.ts` | yapıldı |
| 4 | Kıyıda ara sıra sıçrayan balık, düştüğü yerde halka | Deniz boş durmaz | `ambient.ts` | yapıldı |
| 5 | Ağaç altından geçerken üstten birkaç yaprak süzülmesi | Yakınlık tepkisi, mevsim rengi | `ambient.ts` | yapıldı |
| 6 | Ekinlerin arasından geçince bitkiler oyuncudan yana eğilir | En sık yapılan iş canlanır | `ambient.ts` `bendNear()` | yapıldı |
| 7 | Koşarken ayak altında minik toz; durunca bir "puf" | Ağırlık hissi | `ambient.ts` | yapıldı |
| 8 | Art arda hasatta "pıt" sesi her tarlada yarım ton yükselsin | Zincir hissi, para etkisi yok | `src/core/sfx.ts` | öneri |
| 9 | Kuş cıvıltısı, kanat, su "şıp", gece cırcır böceği (çok kısık) | Sessiz dünya boş gelir | `src/core/sfx.ts` | öneri |
| 10 | Nine ve misafirler saate göre selam versin ("Günaydın", "Bu saatte uyumadın mı?") | Zamanı fark eden metin sıcak gelir | `src/data` metinleri | öneri |
| 11 | Kar ve yaprak parçacıkları kare değil yuvarlak ve yaprak biçimli olsun | Kare kar taneleri göze batıyor | `src/world/season.ts` | öneri |
| 12 | Uzun süre durunca çiftçi esnesin, etrafa baksın, sepetini düzeltsin | Boştayken de canlı | `src/world/player.ts` | öneri |
| 13 | Telefonda hasat ve seviye atlamada çok kısa titreşim (ayarlardan kapanır) | Dokunma tepkisi | `src/core` | öneri |

Kaçınılacaklar: her adımda ses, art arda ekran sarsıntısı, ekranı kaplayan parıltı, oyuncuyu suçlayan metin
("beni unuttun"). Rahatlatıcı oyunda küçük tepki yeterlidir.

## 2. Büyük fikirler (kullanıcıya sorulacak)

Bunlar yeni sistem ister. İş büyüklüğü: **K** = birkaç dosya, kayıt değişmez; **O** = yeni ekran, yeni modeller
ve kayıt alanı; **B** = birden çok sistemi etkiler.

Dekorasyon ve çiftlik düzenleme listede yok, çünkü zaten Faz 6'da planlı. Araştırma onu öne almayı destekliyor:
Hay Day mağaza sayfası [özelleştirme ve süslemeyi][hayday] öne çıkarıyor, AppMagic'in tahminine göre Heartopia'da
harcama [özelleştirmede toplanıyor][appmagic]. Aşağıdaki 2. ve 5. fikirler onunla birlikte daha anlamlı olur.

### 2.1 Akşam ve gece
- **Ne:** Oyunun ışığı yerel saate uyar: sabah, gündüz, gün batımı, gece. Gece fenerler ve pencereler yanar.
- **Neden tutuyor:** Animal Crossing oyuncularıyla yapılan 1.898 kişilik [ankette][tuni] günlük rutin öne çıkıyor;
  farklı saatlerde girmenin küçük bir törene dönüştüğü [yazılıyor][pmc]. Uyarı: gece yeni bir şey sunmuyorsa yalnız
  karanlık olur ([yorum][ashort]).
- **Bizde:** Işık ve gökyüzü rengi 4 anahtar arasında yumuşak geçer; gece asla koyu olmaz, mor-mavi ve parlak kalır.
  Akşam ateş böcekleri (hazır), misafirlerin akşam sözleri, yalnız gece açan bir çiçek. Ayarlarda "hep gündüz" seçeneği.
- **İş:** O. Işık, gökyüzü, su ve pencere renkleri; okunurluk için bütün mevsimlerde yeniden kontrol. Kayıt değişmez.

### 2.2 Bahçe köşeleri ve yabani ziyaretçiler
- **Ne:** Oyuncu küçük köşeler kurar (kuş yemliği, minik gölet, çiçek öbeği, kütük). Köşeye göre kirpi, kurbağa,
  kelebek türleri, tavşan uğrar; gelenler deftere eklenir.
- **Neden tutuyor:** Neko Atsume'de çekirdek döngü budur: yemek ve oyuncak bırak, sen yokken gelsinler, deftere ekle
  ([çözümleme][neko]). Pokopia incelemelerinde yaşam alanı kurma döngüsü [övülüyor][pokopia]. İkisi de yorum.
- **Bizde:** Sen yokken gelen ziyaretçi iz bırakır (tüy, ayak izi, küçük hediye). Gelmemek ceza değildir, ziyaretçi
  kaçmaz. Albüme bir "Yabani dostlar" bölümü eklenir.
- **İş:** O–B. 5–6 küçük hayvan modeli, 4–5 köşe modeli, ziyaret kuralı, albüm sayfası, yeni kayıt alanı.

### 2.3 Kıyıda kolay balık tutma
- **Ne:** Kumsalda ya da iskelede olta at, şamandıra batınca dokun. Tek dokunuş; kaçırınca bir şey kaybedilmez.
- **Neden tutuyor:** [DiGRA 2023 bildirisine][digra] göre balık tutma isteğe bağlı olduğunda iyi çalışıyor, çoğu oyuncu
  ödülü açınca bırakıyor. Stardew'de zor bulunması oyuncuyu [bölüyor][stardew]. Bu yüzden kolay ve kısa olmalı.
- **Bizde:** Mevsime ve saate göre 12–16 balık, albümde sayfa, boy rekoru. Balık satılırsa ekonomi etkilenir; ilk
  sürümde yalnız albüm, ricalar ve hediyeler için olsun.
- **İş:** O. Olta ve balık modelleri, tek küçük arayüz, albüm sayfası, kayıt alanı.

### 2.4 Yol arkadaşı (minik evcil hayvan)
- **Ne:** Peşinden gelen bir yavru (köpek, ördek ya da kuzu); sevilir, adı konur, süs takar.
- **Neden tutuyor:** Elimdeki kanıt zayıf: Stardew için peşten gelen evcil hayvan [modları][petmod] var, yani isteyen var;
  elde tutmaya etkisini ölçen bir kaynak bulamadım.
- **Bizde:** Dururken yanına oturur, kelebek kovalar (ambient hazır), yağmurda silkelenir. Açlık ya da küsme yok.
- **İş:** O. 1–3 model, yürüme ve oturma hareketi, ad ekranı, kayıt alanı. Karakter işiyle birlikte yapılırsa ucuzlar.

### 2.5 Fotoğraf ve kartpostal
- **Ne:** Arayüzü gizleyen, kamerayı serbest döndüren mod; çerçeve ve damga ekleyip resmi kaydeder ya da paylaşır.
- **Neden tutuyor:** Oyuncu paylaşımlarının oyunu tanıttığı [yazılıyor][foto] (ölçüm değil). Neko Atsume'de de
  [fotoğraf defteri][neko2] var.
- **Bizde:** Çiftçi poz verir, misafir yakındaysa o da el sallar. Mevsim damgası. Resim telefondan çıkmaz, paylaşmayı
  oyuncu seçer.
- **İş:** K–O. Kamera modu, 4–5 poz, çerçeve, resim indirme. Kayıt gerekmez. En ucuz büyük fikir.

### 2.6 Geri dönene sıcak karşılama
- **Ne:** Uzun aradan sonra girince "sen yokken" kartı: hangi misafir ne yaptı, hangi ürünler hazır, küçük bir hediye.
- **Neden tutuyor:** Heartopia için etkinlik temposunun ["suçluluk aboneliği"][guilt] gibi hissettirebildiği uyarısı var
  (yorum). Tersini yapmak bizi ayırır: ara vermek cezalandırılmaz, dönmek ödüllendirilir.
- **Bizde:** Giriş takvimi zaten sıfırlanmıyor; üstüne Nine'nin mektubu ve misafirlerin 2–3 küçük haberi gelir. Hediye
  birkaç odun ya da süs düzeyinde kalır.
- **İş:** K–O. Bir kart, 20–30 kısa metin, son giriş zamanından seçim. Hediye miktarı ekonomi kararı ister.

### Önerdiğim sıra
1. **Fotoğraf (2.5)** ve **karşılama (2.6)**: az iş, risk düşük.
2. **Akşam ve gece (2.1)**: bütün oyunun görünüşünü değiştirir; yeni modeller bittikten sonra yapılmalı.
3. **Faz 6 dekorasyon + bahçe köşeleri (2.2)**: aynı yerleştirme sistemini paylaşır, ikisi bir arada ucuzlar.
4. **Yol arkadaşı (2.4)**, sonra **balık (2.3)**.

Kullanıcıya soru önerisi: "Modeller bitince ilk hangisi gelsin: fotoğraf modu, akşam ve gece, bahçeye gelen yabani
hayvanlar, yoksa peşinden gelen bir yavru?"

[hayday]: https://apps.apple.com/dk/app/hay-day/id506627515?uo=2
[appmagic]: https://appmagic.rocks/blog/heartopia-life-sim-hit/?hl=en
[tuni]: https://blogs.tuni.fi/playlab/game-research-highlights/finding-structure-and-connections-through-animal-crossing-horizons-how-games-can-help-us-cope-with-crises/
[pmc]: https://pmc.ncbi.nlm.nih.gov/articles/PMC13197054/
[ashort]: https://ashortsail.com/blog/best-cozy-games-with-day-and-night/
[neko]: https://alexiamandeville.medium.com/game-design-breakdown-the-simplicity-of-neko-atsume-a8616a937a47
[neko2]: https://en.wikipedia.org/wiki/Neko_Atsume
[pokopia]: https://opencritic.com/game/19667/view
[digra]: https://dl.digra.org/index.php/dl/article/download/1911/1910
[stardew]: https://arxiv.org/pdf/2007.03787
[petmod]: https://www.nexusmods.com/stardewvalley/mods/48970
[foto]: https://www.lacedrecords.com/blogs/blog/point-and-shoot-bringing-video-game-photo-modes-into-focus
[guilt]: https://gameloop.gg/articles/heartopia-live-service-events-cozy-game-mlp-onsen-frostspore-analysis/
