# Çiftlik Oyunu (çalışma adı)

Tatlı, yuvarlak çizgili 3D çiftlik oyunu. Web teknolojisiyle yazılır, tarayıcıda ve bilgisayarda çalışır, Capacitor ile Android APK'ya paketlenir.

## Çalıştırma

```bash
npm install
npm run dev        # geliştirme sunucusu (telefondan aynı ağdaki IP ile açılabilir)
npm run build      # dist/ klasörüne üretim build'i
npm test           # oyun mantığı testleri (Vitest)
```

Oynanış testi (bot oyunu oynar, `build/screens/` altına ekran görüntüsü kaydeder):

```bash
npx vite preview --port 4173 &
npm run e2e
```

URL seçenekleri: `?debug` FPS / draw call / üçgen sayısını gösterir, `?slot=main|test` açılış ekranını atlayıp o kaydı açar, `?reset` seçili kaydı siler.

**İki kayıt:** açılışta iki kart çıkar.
- **Oyunum** (`ciftlik.save`): asıl kayıt; güncellemelerde **hiç silinmez**.
- **Test kaydı** (`ciftlik.save.test`): `src/config.ts` içindeki `RESET_ON_UPDATE = true` iken her yeni build'de kendiliğinden sıfırlanır (kartta "yeni sürüm: sıfırlandı" rozeti). "Sıfırdan" düğmesiyle elle de sıfırlanabilir. Test kaydındayken ekranın üstünde "TEST" etiketi durur.

**Admin paneli:** iki kayıtta da seviye rozetinin yanındaki anahtar düğmesiyle açılır. Kayıt değiştir / sıfırla; seviye –1, +1, +4 ve Bölüm 1–5'e atla (seviye atlarken gerçek seviye olayları çalışır, açılımlar ve misafirler doğru gelir); altın, elmas, odun, kalp; sepeti doldur / boşalt; zamanı +1 dk / +10 dk / +1 sa / yarına sar; Nine'nin görevini hazırla, hikâyede atla, günlük sınırları sıfırla, misafir ricalarını hazırla; FPS göstergesi. Mantık `src/game/admin.ts` içinde.

**Zaman ve kayıt:** zamanı ileri saran her şey (admin, "yarına atla") ofsetini kayda yazar; oyun yeniden açılınca saat asla geri gitmez, bu yüzden bekleme süreleri gir-çık yapınca bozulmaz. Oyun her değişiklikten 1 sn sonra, ayrıca 15 sn'de bir ve sayfa gizlenince kaydedilir.

## Kontroller
- **Telefon:** ekranın alt %40'ında sürükle = yürü, iki parmak = yakınlaştır, hedefin üstünde çıkan butonlar = eylem.
- **Bilgisayar:** WASD / ok tuşları = yürü, tekerlek = yakınlaştır, E / Boşluk / Enter = eylem ve diyaloğu ilerlet.

## Bölümler
Yenilikler her seviyeye değil, 4 seviyelik **5 bölüme** yayılır. Bölüm seviyesine gelince büyük bir "Yeni bölüm" kartı çıkar; ara seviyelerde küçük seviye kartı. Bölümler `src/data/chapters.ts` içinde.

| Bölüm | Seviye | Açılanlar |
|---|---|---|
| 1 Tarla | 1–4 | buğday, havuç (2), mısır (4); dükkân, yeni tarlalar |
| 2 Kümes ve Pano | 5–8 | kümes (5), sipariş panosu (6), çilek ve kümes sv 2 (7) |
| 3 Mandıra | 9–12 | mandıra ve inekler (9–12), kümes sv 3–4 |
| 4 Adanın Kalbi | 13–16 | Kalp ve Arka Vadi (13), değirmen (14), fırın (16), kümes MAKS |
| 5 Misafirler | 17+ | her 2 seviyede bir misafir (17–27) |

Eski kayıtlarda önceden açılmış şeyler (kurulmuş kümes, alınmış inek, teslim edilmiş sipariş, tanışılmış misafir, kurulmuş atölye) açık kalır; hikâyede bitmiş görevler tekrar gelmez (kayıt sürümü 8 göçü).

## Oyunda neler var
- **Mantar ev:** başlangıçta karşında duran ev. Kapıya yaklaşınca "Gir" butonu çıkar; içeride küçük bir sera var.
- **Nane Nine ve görevler:** Nine ile konuşunca hikâyeli görevler verir (21 görevlik hikâye, ardından giderek zorlaşan ricalar). Görevler `src/data/quests.ts` içinde. Her görev altın / elmas / XP / odun ve Nine'ninkiler +1 kalp (dostluk) verir.
  - **İki iz:** hikâye görevlerinde günlük sınır yoktur; Nine ilk gün her şeyi art arda öğretir (ek, buğday, odun, pazar, **dükkândan güçlendirme (u1)**, …). Sıradaki hikâye görevi seviye bekliyorsa Nine bir kez "Seviye X olunca sana anlatacağım bir şey var" der ve araya **günlük ricalar** koyar; seviye gelince (rica henüz kabul edilmediyse) hikâye öne geçer.
  - **Günde 3 rica:** günlük ricalar (hikâye dışı) günde en fazla 3 tanedir; sonra "yarın yine gel" der. Yeni gün yerel gece yarısında başlar. Test döneminde Nine'nin "dinleniyor" konuşmasında **"Yarına atla (test)"** seçeneği vardır.
  - **Ödüller tek formülle** (`src/data/rewards.ts`): ölçü istenenlerin pazar değeridir. Sipariş = değer × 1,4 / 1,6 / 1,8 (hızlı / büyük / karışık; acil ×1,4) + 5; rica = değer × 1,8 + 10 + seviye (+1 kalp). Emek görevleri (ekim, kesim, sipariş, iyilik) değere çevrilir. Hikâye ödülleri aynı eğriye göre elle ayarlıdır.
  - **Teslim görevleri** ("Nine'ye 9 buğday getir") sepetteki ürünü sayar: pazarda satılan ürün görev çubuğundan düşer. Yeterince olunca Nine'ye konuşup verilir.
  - **Sayaç görevleri** (ek, kazan, kes, aç, güçlendir) bir önceki görevin bittiği andan itibaren sayılır. Görev verilmeden önce zaten yapılmışsa hikâye anlatısı tekrar edilmez: hikâye görevlerinde Nine'nin kendine özgü "fark etme" satırları (`early`), günlük ricalarda tek kısa cümle söylenir ve ödül doğrudan verilir.
  - **Yön oku:** görev kimliğine ve eksik kalan adıma bakar: teslim görevinde istenen ekinin olgun tarlasını, yoksa büyüyenini, yoksa boş tarlayı gösterir; seçmeli görevde eksiği az olan seçeneğe gider. İpucu yazısı yalnızca ilk hikâye görevlerinde ve görev bitmemişken çıkar.
  - **Bildirimler** üst barın altında küçük ve tek satırdır; en fazla 3 tanesi görünür, fazlası sıraya girer, aynısı art arda gelirse "×2" olur. Seviye atlayınca tek bir **seviye kartı** çıkar (açılan ekin, yer, gelen misafir altında kısa satırlar).
  - **Çanta:** sağ üstte sepetin yanındaki çanta simgesi. Sepetteki ürünler kutucuklarda görünür; pazarın yanındayken bir kutucuğu **tezgâha sürüklemek** o ürünün hepsini satar, kutucuğa dokunmak –/+ adet seçici açar. "Hepsini sat" da durur. Diyalog açıkken joystick gizlenir.
  - **Güçlendirmeler:** alınabilecek bir güçlendirme varsa dükkânın üstünde balon çıkar; dükkânda en uygun olanı **"Önerilen"** rozetiyle başta durur ve kartlarda "şu an → sonra" farkı yazar. İlk fiyatlar: sepet 20, hız 25, gübre 50 altın.
  - Sol üstteki görev kartları (Nine + istekte bulunan misafirler, telefonda en fazla 3 kart) mantar evin içinde gizlenir.
  - **Görev çeşitleri** (hepsi `src/data/quests.ts` içinde, Nine'nin ve misafirlerin rastgele ricalarında karışık gelir):
    - **Seçmeli:** "6 havuç *ya da* 4 süt getir": hangisi sepette varsa o teslim edilir; kart en yakın seçeneği gösterir.
    - **Süreli bonus:** kabul edildiği andan itibaren süre işler (kartta saat). Süre dolmadan bitirilirse "Tam zamanında!" ile ek ödül; dolarsa görev yine geçerlidir, yalnızca bonus kaçar. Hikâyede q3 (odun) böyledir.
    - **Zincir:** "Kahvaltı Sofrası" gibi 3 adımlı ricalar; adımlar sırayla gelir, son adım 2 elmas verir.
    - **Bilmece:** Nine ürünü söylemez, bilmeceyle anlatır ("Turuncu burunlu, yeşil saçlı; toprağın altında saklanır..."). Hikâyede q7 böyledir; yön oku tarlayı gösterir ama cevabı vermez.
    - **İyilik / ziyaret:** "Pamuk Teyze'ye reçel götür": oyuncu hediyeyi götürür, karşıdaki karakter teşekkür eder; sonra ödül için görevi verene dönülür.
    - **Pano:** "Panodan N sipariş tamamla" (hikâyede o1: ilk sipariş).
- **Misafirler:** seviye 17'den itibaren her 2 seviyede biri gelir; her biri günde 1 rica verir, ilk karşılaşmada kendini tanıtır.

  | Seviye | Misafir | Nerede | Ricaları |
  |---|---|---|---|
  | 17 | Postacı Diken (kirpi) | evin batısı | yumurta, buğday, mektup götürme, süreli yumurta |
  | 19 | Pamuk Teyze (tavşan) | mantar evde, taburede | çilek / havuç, süt, örgü götürme, seçmeli |
  | 21 | Gezgin Vırak (kurbağa) | pazarın yanı | pazarda kazanç, mısır, seçmeli, süreli kazanç |
  | 23 | Oduncu Fındık (ayı) | koru | ağaç kesme, odun, süreli kesim |
  | 25 | Bilge Baykuş | mantar evde, koltukta | ekim, güçlendirme, bilmece |
  | 27 | Mırnav (kedi) | kümesle mandıra arası | süt / yumurta, ekim, seçmeli |

  Tanımlar `src/data/guests.ts` içinde; 3B figürler ve portreler aynı görünüş tanımından kodla çizilir.
- **Ağaç kesme ve odun:** batıdaki koruda ağacın yanına gidince balta butonu çıkar; 3 vuruşta ağaç devrilir, 3 odun verir. Kütükten 60 saniyede yeni ağaç biter. Odun sağ üstte birikir; Nine'nin odun görevlerinde (eldeki odun da sayılır, teslimde düşer), yeni tarlaların çitinde ve kümesin kurulup geliştirilmesinde harcanır.
- **Tavuk kümesi:** tarlanın kuzeyinde. Oyuncu seviye 5 olunca açılır; altın + odunla kurulur. Tavuklar kümesin önündeki bahçede gezer (yaklaşınca telaşla kaçarlar), düzenli aralıklarla yumurtlar. Yumurtalar yuvada belirince "Topla" ile sepete alınır, pazarda satılır; sepete sığmayan yumurtalar yuvada bekler. Kümes 5 seviyedir:

  | Seviye | Oyuncu sv. | Bedel | Tavuk | Yumurta / tur | Süre |
  |---|---|---|---|---|---|
  | 1 (kurulum) | 5 | 60 altın, 8 odun | 2 | 2 | 90 sn |
  | 2 | 7 | 160 altın, 12 odun | 3 | 3 | 75 sn |
  | 3 | 9 | 340 altın, 18 odun | 4 | 4 | 60 sn |
  | 4 | 11 | 650 altın, 26 odun, 2 elmas | 5 | 6 | 45 sn |
  | 5 (MAKS) | 13 | 1200 altın, 40 odun, 5 elmas | 6 | 8 | 30 sn |

  Değerler `src/data/animals.ts` içinde. Bina her seviyede görsel olarak da büyür (çiçek kutusu, yuva kulübeleri, horozlu rüzgârgülü, fener, altın yıldız).
- **Mandıra:** evin kuzeybatısındaki kırmızı ahır. Oyuncu seviye 9 olunca açılır; kapıdan içeri girilir. İçeride 6 bölme var; inekler tek tek, **inek başına ödenerek** alınır ve **her inekten ayrı ayrı süt sağılır** (inek başına 2 dakikada 2 süt; süt pazarda 16 altın).

  | Bölme | İnek | Fiyat | Oyuncu sv. |
  |---|---|---|---|
  | 1 | Papatya | 120 | 9 |
  | 2 | Benekli | 180 | 9 |
  | 3 | Karamel | 260 | 10 |
  | 4 | Sütlaç | 360 | 11 |
  | 5 | Pamukçuk | 480 | 12 |
  | 6 | Kakao | 640 | 13 |
- **Sipariş panosu:** pazarın batısında kırmızı çatılı pano; oyuncu seviye 6 olunca açılır. Panoda köylülerin (Fırıncı Lale, Değirmenci Kemal, Aşçı Pofuduk...) 3 siparişi asılı durur; teslim edilen her siparişin yerine biraz sonra yenisi gelir. Değerler `src/data/orders.ts` içinde.

  | Yuva | Tür | İstek | Ödül |
  |---|---|---|---|
  | 1 | Hızlı | tek çeşit, az ürün ya da odun; bazen **Acil** (5 dk içinde teslim, ×1,5 altın; süre dolarsa müşteri gider) | ürün değeri ×1,3 |
  | 2 | Büyük | sepetin yarısından fazlası, 1–2 çeşit | ×1,5, çoğunlukla 1 elmas |
  | 3 | Karışık | 2–3 çeşit, varsa yumurta/süt | ×1,7, bazen 1 elmas |

  - Gün ilerledikçe siparişler büyür ve yenilenme süresi uzar (ilk sipariş 15 sn'de, sonra +20 sn, en fazla 4 dk).
  - Beğenilmeyen sipariş **iki dokunuşla değiştirilir** (30 sn sonra yenisi gelir).
  - Günde **5 sipariş** tamamlanınca sandık açılır (seviyeyle büyüyen altın + 2 elmas + XP). Sayaç her gün sıfırlanır.
  - Siparişlerin sepete girecek kısmı her zaman sepet kapasitesine sığar.
- **Adanın Kalbi (seviye 13):** Nine, mantar evin altından gelen bir sesten bahseder. Evin içindeki kapaktan bodruma inilir; köklerin arasında Adanın Kalbi atar. İlk inişte Nine merdivenin başından seslenir ve Kalbi kısaca anlatır. Değerler `src/data/heart.ts` içinde.
  - **İkram sepetleri:** her sepet birkaç kalem ister (ürün, odun, Nine'nin kalpleri). Kalemler parça parça bırakılabilir, ilerleme saklanır. Nine'nin kalpleri ayrı bir "harcanabilir" sayaçtan düşer; dostluk göstergesi azalmaz.
  - **Uyanış:** ilk ikram (6 buğday, 3 havuç, 2 yumurta, 2 kalp) Kalbi uyandırır ve kuzeydeki kırık köprüyü onarır: **Arka Vadi** açılır.
  - **4 kök:** sıradaki basamaklarını oyuncu seçer (şimdilik her kökte 2 basamak, ileride 5).

  | Kök | Her basamakta |
  |---|---|
  | Toprak | ekinler %8 daha hızlı büyür |
  | Sürü | kümes ve inekler %8 daha hızlı |
  | Atölye | atölyeler %8 daha hızlı; 2. basamakta her atölyeye +1 üretim yuvası |
  | Kıyı | Arka Vadi'de 3 yeni tarla |

  - **Kilometre taşları** (toplam ikram): 1 → köprü, 3 → 3 elmas, 6 → 5 elmas.
- **Arka Vadi ve atölyeler:** köprünün ötesindeki ikinci ada. Atölyeler 4. bölümde açılır, altın + odunla bir kez kurulur. Hammadde sepetten alınır, üretim sıraya girer (2 yuva), biten ürün "Topla" ile sepete alınır; sepet doluysa atölyede bekler. Tarifler `src/data/factories.ts` içinde.

  | Sv | Atölye | Tarifler |
  |---|---|---|
  | 14 | Değirmen | 3 buğday → un (1 dk) · 2 mısır → mısır unu (2 dk) |
  | 16 | Fırın | 2 un → ekmek (2 dk) · 2 mısır unu + 1 yumurta → mısır ekmeği (3 dk) · 2 un + 2 havuç + 1 yumurta → havuçlu kek (5 dk) |

  İşlenmiş ürünler pazarda satılır, panodaki karışık siparişlerde ve Nine'nin ricalarında da istenir. Sırada: Peynirhane, Pastane, Reçelhane.
- **Yön oku:** yeni oyuncunun karakterinin yanında, gidilecek yeri (mantar ev, tarla, koru, pazar, dükkân, kümes, mandıra, pano) gösteren küçük altın bir ok döner. Bu yerlerin hepsi bir kez kullanılınca ok kaybolur (kümes, mandıra ve pano, açıldıktan sonra listeye girer).
- **Tarla, pazar, dükkân:** ek → hasat → sat → güçlendir.

## Uzun vadeli oyun (Faz 4)
Aylarca oynanan çiftlik oyunlarından (FarmVille, Hay Day, Stardew Valley, Animal Crossing) alınan dersler: geri dönme nedeni, uzun hedefler, takvim ve sürpriz. Hepsi sağ üstteki **Defter** düğmesinden izlenir. Hazır ödül varsa düğmede kırmızı sayı çıkar.

- **Ustalık yıldızları:** her ekin, yumurta ve süt topladıkça 3 yıldıza kadar ustalaşılır. Yıldızlar ve verdikleri bonuslar: ★1 satış fiyatı +%10, ★2 her hasatta +1 ürün, ★3 büyüme süresi -%15. Her yıldız 1, 3 ya da 5 elmas verir. Eşikler `src/data/mastery.ts` içinde.
- **Rozetler:** 35 uzun vadeli başarı (hasat, kazanç, kesim, sipariş, albüm, giriş, festival...). Hepsi elmas verir.
- **Koleksiyon albümü:** işler yapılırken nadir eşyalar düşer. 5 iş seti var: hasat, kesim, kümes ve ahır, sipariş, atölye. 4 festival seti de var. Eksik eşyaların çıkma olasılığı daha yüksektir. Set tamamlanınca elmas ve kalıcı %5 bonus gelir (büyüme, odun, sürü, fiyat, atölye). Veri `src/data/collections.ts` içinde.
- **Günlük giriş takvimi** (seviye 2+): 7 günlük ödül şeridi. Bir gün kaçırılırsa sıfırlanmaz, kaldığın yerden devam eder.
- **Gezgin tüccar Çıngıl** (seviye 3+): günde iki kez, ikişer saatliğine dükkânla pano arasına gelir. 3 teklif getirir (nadir albüm eşyası, indirimli ürün, odun, elmas), her biri ziyaret başına bir kez alınır.
- **Uzun süreli ekinler:** ay çiçeği (4 saat, seviye 6) ve lavanta (8 saat, seviye 10). Sabah ekip akşam toplamak için.
- **Hasat Şenliği (haftalık):** her pazartesi 8 görevlik yeni bir liste gelir. Görevler puan doldurur; 30, 50 ve 80 puanda birer sandık açılır.
- **Mevsimler:** gerçek takvimin ayına göre adanın çimi, yaprakları, çiçekleri, gökyüzü ve sisi değişir. Kışın kar, ilkbaharda pembe yaprak, sonbaharda turuncu yaprak yağar. Her mevsimin yalnızca o mevsim ekilebilen bir ekini var (lale, karpuz, balkabağı, kış lahanası). Mevsim değişince "Yeni mevsim" kartı çıkar.
- **Festivaller** (seviye 3+): her ayın 10–13'ünde dükkânın batısında renkli bir çadır kurulur. Festival görevleri ve mevsim ekini jeton kazandırır. Jetonlarla tezgâhtan festival albüm parçaları, elmas, altın ve festivale özel şapka alınır. Dört festival var: Bahar Çiçek Şenliği, Yaz Karpuz Şenliği, Hasat Panayırı ve Kış Fener Gecesi.
- **Admin:** "Uzun vadeli" bölümünden mevsim seçilir, festival açılıp kapatılır, festival jetonu, düşme garantisi, ustalık, haftalık görevler, tüccar ve giriş takvimi denenir.

Takvimler oyun saatini kullanır (admin "zaman atla" ile birlikte ilerler). Kayıt sürümü 9: eski kayıtlar yeni alanları varsayılanla alır.

## Konuşmalar ve giyilen hediyeler
- **Oyuncu da konuşur:** konuşma panelinde bizim karakter de kendi portresiyle cevap verir: seçim yapınca, tanışmada, teslimde ve hediye takılınca. Portrede o an takılı şapka görünür. Oyuncu satırları kısa sürede kendiliğinden geçer.
- **Giyilen hediyeler:** örgü atkı, yün bere, minik eldiven ve örgü patik götürüldüğü kişinin üstünde kalır. Hem konuşma portresinde hem 3D figürde hem de görev kartı yüzünde görünür (bere şapkanın yerine geçer). Veri `src/data/wearables.ts` içinde. Admin'deki "Hediye giydir" düğmesi herkese sıradaki hediyeyi takar; hepsi takılıysa çıkarır.
- **Kaydırılan eylem şeridi:** 4'ten fazla eylem varsa (ör. boş tarlada 7 ekin) şerit yana kayar ve her butonun altında adı yazar.

Kayıt sürümü 10: eski kayıtlar `worn: {}` ile açılır.

## Yapı
- `src/game/` — oyun kuralları (Three.js'ten bağımsız, test edilir)
- `src/data/` — ekin, güçlendirme ve fiyat tabloları (denge ayarı buradan)
- `src/world/` — 3D dünya: ada, harita (`layout.ts`), tarlalar, ağaçlar, mantar ev, iç mekân, Nane Nine, kümes, mandıra ve inekler (`dairy.ts`), sipariş panosu (`board.ts`), Arka Vadi ve köprü (`valley.ts`), atölyeler (`factories.ts`), bodrum ve Kalp (`basement.ts`), misafir figürleri (`critter.ts`), mevsim görünümü ve kar (`season.ts`), festival çadırı (`festival.ts`), karakter ve şapkalar, kamera
- `src/render/` — toon materyal, parçacıklar, yer tutucu model yardımcıları
- `src/ui/` — arayüz, SVG ikonlar, diyalog, joystick, dükkân, pano, atölye ve Kalp panelleri, Defter (`book.ts`)
- `PLAN.md` — yol haritası
