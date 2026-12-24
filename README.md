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
npm run build
npm run e2e        # oynanış testi; ONLY=mobile|desktop PART=temel,ciftlik,vadi,mevsim,dostluk,gecis
npm run ekran      # ekran denetimi: her panel dört ekran boyunda (build/ekran)
npm run gezi       # her köşenin görüntüsü: -- seviye=1,16,40 mevsim=winter ekran=m390 [saat=20] [fest] [tuccar] (build/gezi)
npm run gezi -- film=hepsi   # hareketler kare kare: yürüme, ekme, kesme, sağma, inşaat... (build/gezi/film)
npm run ilk        # hiçbir şey bilmeyen oyuncu: yalnız oku izler, öne çıkan düğmeye basar (build/ilk/…/gunluk.txt)
npm run sim        # ilerleme benzetimi: seviye 1–40, dört oyuncu tipi (build/sim)
```

URL seçenekleri: `?slot=main|test` açılış ekranını atlayıp o kaydı açar, `?saat=20` selamları ve akşam seslerini o saatte dener. Yalnız Test kaydında: `?debug` FPS / draw call / üçgen sayısını gösterir, `?reset` kaydı siler.

**İki kayıt:** açılışta iki kart çıkar.
- **Oyunum** (`ciftlik.save`): asıl kayıt; güncellemelerde **hiç silinmez**.
- **Test kaydı** (`ciftlik.save.test`): `src/config.ts` içindeki `RESET_ON_UPDATE = true` iken her yeni build'de kendiliğinden sıfırlanır (kartta "yeni sürüm: sıfırlandı" rozeti). "Sıfırdan" düğmesiyle elle de sıfırlanabilir. Test kaydındayken ekranın üstünde "TEST" etiketi durur.

**Admin paneli:** yalnız Test kaydında, seviye rozetinin yanındaki anahtar düğmesiyle açılır. "Oyunum"da admin paneli, "Yarına atla (test)" seçeneği, `?debug` ve `?reset` yoktur; daha önce orada zorlanmış mevsim, festival ya da garantili nadir eşya ayarı açılışta takvime döner. Kayıt değiştir / sıfırla; seviye –1, +1, +4 ve Bölüm 1–6'ya atla (seviye atlarken gerçek seviye olayları çalışır, açılımlar ve misafirler doğru gelir); altın, elmas, odun, kalp; sepeti doldur / boşalt; zamanı +1 dk / +10 dk / +1 sa / yarına sar; Nine'nin görevini hazırla, hikâyede atla, günlük sınırları sıfırla, misafir ricalarını hazırla; FPS göstergesi. Mantık `src/game/admin.ts` içinde.

**Zaman ve kayıt:** zamanı ileri saran her şey (admin, "yarına atla") ofsetini kayda yazar; oyun yeniden açılınca saat asla geri gitmez, bu yüzden bekleme süreleri gir-çık yapınca bozulmaz. Oyun her değişiklikten 1 sn sonra, ayrıca 15 sn'de bir ve sayfa gizlenince kaydedilir.

## Kontroller
- **Telefon:** ekranın alt %40'ında sürükle = yürü, iki parmak = yakınlaştır, hedefin üstünde çıkan butonlar = eylem.
- **Bilgisayar:** WASD / ok tuşları = yürü, tekerlek = yakınlaştır, E / Boşluk / Enter = eylem ve diyaloğu ilerlet.

## Seviye yolu ve bölümler
Seviyeler yavaş ilerler ve her seviyede yalnızca bir iki yenilik açılır. Tam liste tek yerde: `src/data/levels.ts` (oyunda **Defter → Yol** sekmesi: sıradaki seviyede ne açılacağı, ileride neler olduğu ve açtıkların).

- **XP yalnızca işlerden gelir:** Nine'nin ve misafirlerin ricaları, hikâye görevleri, panodaki siparişler, günlük sipariş sandığı, haftalık şenlik sandıkları ve Kalbe ikramlar. Hasat, yumurta, süt, ağaç kesme, bina kurma ve atölye üretimi XP **vermez**.
- **Eğri:** seviye atlamak (seviye + 5)² / 2 XP ister. Bir iş (seviye + 5) × ağırlık XP verir (rica 1; bilmece, ziyaret ve zincirin son adımı 1,4; sipariş hızlı 0,6, büyük ve karışık 1, acil +0,3; günlük sandık 1,5; Kalp sepeti 2, uyanış 3). Yani bir seviye yaklaşık (seviye + 5) / 2 iş sürer: 1. seviyede 3, 10. seviyede 7-8, 30. seviyede 17-18 iş.
- Bölüm seviyesine gelince büyük bir "Yeni bölüm" kartı, ara seviyelerde küçük seviye kartı çıkar (en fazla 4 satır; fazlası "Defter'de Yol" diye özetlenir).

| Bölüm | Seviye | Açılanlar |
|---|---|---|
| 1 Tarla ve Pazar | 1–7 | buğday, havuç ve giriş takvimi (2), sipariş panosu (3), mısır (4), Sihirli Gübre ve gezgin tüccar (5), mevsim ekinleri (6), festival (7) |
| 2 Kümes | 8–13 | tavuk kümesi (8), çilek (9), Bereketli Toprak ve haftalık şenlik (10), ay çiçeği (11), kümes sv 2 (12) |
| 3 Mandıra | 14–19 | mandıra ve ilk inek (14), lavanta (16), her seviyede yeni inek ya da kümes seviyesi |
| 4 Adanın Kalbi | 20–25 | Kalp ve Arka Vadi (20), değirmen (21), mısır unu (22), kök 2. basamak (23), fırın (24), mısır ekmeği (25) |
| 5 Misafirler | 26–30 | Postacı Diken (26), Peynirhane ve havuçlu kek (27), Pamuk Teyze (28), tereyağı (29), Gezgin Vırak (30) |
| 6 Vadinin Ustaları | 31+ | Reçelhane (31), Oduncu Fındık (32), kurabiye (33), Bilge Baykuş (34), havuç reçeli (35), Mırnav (36), çilekli pasta (37), son güçlendirmeler (38–40) |

Tarlalar da seviyeyle açılır (4. tarla sv 2, sonra 4, 6, 9, 12, 17). Güçlendirmeler kademelidir; her kademenin bir seviye şartı ve fiyatı var (`src/data/upgrades.ts`):

| Güçlendirme | Kademe | Etki | Açıldığı seviyeler |
|---|---|---|---|
| Büyük Sepet | 12 | sepet +6 (10 → 82) | 1, 2, 5, 8, 11, 13, 16, 19, 23, 27, 32, 38 |
| Hızlı Çizmeler | 6 | yürüme +%12 | 1, 4, 10, 18, 26, 34 |
| Sihirli Gübre | 7 | büyüme -%8 | 5, 7, 12, 17, 24, 30, 39 |
| Bereketli Toprak | 4 | hasatta +1 ürün | 10, 18, 28, 40 |

**Kayıt sürümü 11:** eski kayıtlar yeni yola taşınır. Eski seviye, açtığı içerik kaybolmasın diye yeni yoldaki karşılığına geçer (5 → 8, 9 → 14, 13 → 20, 17 → 26, misafir seviyeleri 19–27 → 28–36); XP oranı korunur. Bitmiş hikâye görevleri bitmiş kalır, araya giren yeni görevler (çilek, ay çiçeği, lavanta, fırın, peynirhane, reçelhane) sıradaki olur. Kurulmuş binalar, alınmış inekler ve güçlendirmeler yerinde kalır.

## Oyunda neler var
- **Mantar ev:** başlangıçta karşında duran ev. Kapıya yaklaşınca "Gir" butonu çıkar; içeride küçük bir sera var.
- **Nane Nine ve görevler:** Nine ile konuşunca hikâyeli görevler verir (30 görevlik hikâye, aralarda ve sonrasında günlük ricalar). Görevler `src/data/quests.ts` içinde. Her görev altın / elmas / XP / odun ve Nine'ninkiler +1 kalp (dostluk) verir.
  - **İki iz:** hikâye görevlerinde günlük sınır yoktur; Nine ilk gün her şeyi art arda öğretir (ek, buğday, odun, pazar, **dükkândan güçlendirme (u1)**, …). Sıradaki hikâye görevi seviye bekliyorsa Nine bir kez "Seviye X olunca sana anlatacağım bir şey var" der ve araya **günlük ricalar** koyar; seviye gelince (rica henüz kabul edilmediyse) hikâye öne geçer.
  - **Günde 3 rica:** günlük ricalar (hikâye dışı) günde en fazla 3 tanedir; sonra "yarın yine gel" der. Yeni gün yerel gece yarısında başlar. Test döneminde Nine'nin "dinleniyor" konuşmasında **"Yarına atla (test)"** seçeneği vardır.
  - **Ödüller tek formülle** (`src/data/rewards.ts`): ölçü istenenlerin pazar değeridir. Sipariş = değer × 1,4 / 1,6 / 1,8 (hızlı / büyük / karışık; acil ×1,4) + 5; rica = değer × 1,8 + 10 + seviye (+1 kalp). Emek görevleri (ekim, kesim, sipariş, iyilik) değere çevrilir. Hikâye ödülleri aynı eğriye göre elle ayarlıdır. XP işin büyüklüğüne değil seviyeye göredir (yukarıdaki seviye yolu).
  - **Hep sepete sığar:** ricalar en fazla sepetin yarısını ister, pahalı üründen daha az (seviyeyle büyüyen bir değer sınırı); siparişlerde hızlı sepetin %35'ini, büyük %70'ini, karışık %60'ını geçmez.
  - **Yarım hasat:** sepet dolarsa tarladan sığdığı kadar alınır, kalanı tarlada olgun bekler ("Sepet doldu! Tarlada N kaldı"). Satıp geri gelince toplanır.
  - **Teslim görevleri** ("Nine'ye 9 buğday getir") sepetteki ürünü sayar: pazarda satılan ürün görev çubuğundan düşer. Yeterince olunca Nine'ye konuşup verilir.
  - **Sayaç görevleri** (ek, kazan, kes, aç, güçlendir) bir önceki görevin bittiği andan itibaren sayılır. Görev verilmeden önce zaten yapılmışsa hikâye anlatısı tekrar edilmez: hikâye görevlerinde Nine'nin kendine özgü "fark etme" satırları (`early`), günlük ricalarda tek kısa cümle söylenir ve ödül doğrudan verilir.
  - **Yön oku:** görev kimliğine ve eksik kalan adıma bakar: teslim görevinde istenen ekinin olgun tarlasını, yoksa büyüyenini, yoksa boş tarlayı gösterir; seçmeli görevde eksiği az olan seçeneğe gider. İpucu yazısı yalnızca ilk hikâye görevlerinde ve görev bitmemişken çıkar.
  - **Bildirimler** üst barın altında küçük ve tek satırdır; en fazla 3 tanesi görünür, fazlası sıraya girer, aynısı art arda gelirse "×2" olur. Seviye atlayınca tek bir **seviye kartı** çıkar (açılan ekin, yer, gelen misafir altında kısa satırlar).
  - **Çanta:** sağ üstte sepetin yanındaki çanta simgesi. Sepetteki ürünler kutucuklarda görünür; pazarın yanındayken bir kutucuğu **tezgâha sürüklemek** o ürünün hepsini satar, kutucuğa dokunmak –/+ adet seçici açar. "Hepsini sat" da durur; kabul edilmiş ricalara ayrılan ürünler işaretlenir ve düğme "Fazlasını sat" olur (ayrılan ürün yine de seçerek satılabilir). Diyalog açıkken joystick gizlenir.
  - **Güçlendirmeler:** alınabilecek bir güçlendirme varsa dükkânın üstünde balon çıkar; dükkânda en uygun olanı **"Önerilen"** rozetiyle başta durur ve kartlarda "şu an → sonra" farkı yazar. İlk fiyatlar: sepet 20, hız 25, gübre 50 altın. Seviyesi gelmemiş kademe dükkânda kilitli görünür ("Sv 13").
  - Sol üstteki görev kartları (Nine + istekte bulunan misafirler, telefonda en fazla 3 kart) mantar evin içinde gizlenir.
  - **Görev çeşitleri** (hepsi `src/data/quests.ts` içinde, Nine'nin ve misafirlerin rastgele ricalarında karışık gelir):
    - **Seçmeli:** "6 havuç *ya da* 4 süt getir": hangisi sepette varsa o teslim edilir; kart en yakın seçeneği gösterir.
    - **Süreli bonus:** kabul edildiği andan itibaren süre işler (kartta saat). Süre dolmadan bitirilirse "Tam zamanında!" ile ek ödül; dolarsa görev yine geçerlidir, yalnızca bonus kaçar. Hikâyede q3 (odun) böyledir.
    - **Zincir:** "Kahvaltı Sofrası" gibi 3 adımlı ricalar; adımlar sırayla gelir, son adım 2 elmas verir.
    - **Bilmece:** Nine ürünü söylemez, bilmeceyle anlatır ("Turuncu burunlu, yeşil saçlı; toprağın altında saklanır..."). Hikâyede q7 böyledir; yön oku tarlayı gösterir ama cevabı vermez.
    - **İyilik / ziyaret:** "Pamuk Teyze'ye reçel götür": oyuncu hediyeyi götürür, karşıdaki karakter teşekkür eder; sonra ödül için görevi verene dönülür.
    - **Pano:** "Panodan N sipariş tamamla" (hikâyede o1: ilk sipariş).
- **Misafirler:** seviye 26'dan itibaren her 2 seviyede biri gelir; her biri günde 1 rica verir, ilk karşılaşmada kendini tanıtır.

  | Seviye | Misafir | Nerede | Ricaları |
  |---|---|---|---|
  | 26 | Postacı Diken (kirpi) | evin batısı | yumurta, buğday, mektup götürme, süreli yumurta |
  | 28 | Pamuk Teyze (tavşan) | mantar evde, taburede | çilek / havuç, süt, örgü götürme, seçmeli |
  | 30 | Gezgin Vırak (kurbağa) | pazarın yanı | pazarda kazanç, mısır, seçmeli, süreli kazanç |
  | 32 | Oduncu Fındık (ayı) | koru | ağaç kesme, odun, süreli kesim |
  | 34 | Bilge Baykuş | mantar evde, koltukta | ekim, güçlendirme, bilmece |
  | 36 | Mırnav (kedi) | kümesle mandıra arası | süt / yumurta, ekim, seçmeli |

  Tanımlar `src/data/guests.ts` içinde; 3B modelleri `tools/blender/guests.py`, hareketleri `src/world/figure.ts`, yüz ifadeleri `src/world/face.ts` içindedir. Portreler oyunda aynı modelden çekilir (`src/render/portrait.ts`), giydikleri hediyelerle birlikte.
- **Ağaç kesme ve odun:** batıdaki koruda ağacın yanına gidince balta butonu çıkar; 3 vuruşta ağaç devrilir, 3 odun verir. Kütükten 60 saniyede yeni ağaç biter. Odun sağ üstte birikir; Nine'nin odun görevlerinde (eldeki odun da sayılır, teslimde düşer), yeni tarlaların çitinde ve kümesin kurulup geliştirilmesinde harcanır.
- **Tavuk kümesi:** tarlanın kuzeyinde. Oyuncu seviye 8 olunca açılır; altın + odunla kurulur. Tavuklar kümesin önündeki bahçede gezer (yaklaşınca telaşla kaçarlar), düzenli aralıklarla yumurtlar. Yumurtalar yuvada belirince "Topla" ile sepete alınır, pazarda satılır; sepete sığmayan yumurtalar yuvada bekler. Kümes 5 seviyedir:

  | Seviye | Oyuncu sv. | Bedel | Tavuk | Yumurta / tur | Süre |
  |---|---|---|---|---|---|
  | 1 (kurulum) | 8 | 60 altın, 8 odun | 2 | 2 | 90 sn |
  | 2 | 12 | 160 altın, 12 odun | 3 | 3 | 75 sn |
  | 3 | 15 | 340 altın, 18 odun | 4 | 4 | 60 sn |
  | 4 | 18 | 650 altın, 26 odun, 2 elmas | 5 | 6 | 45 sn |
  | 5 (MAKS) | 22 | 1200 altın, 40 odun, 5 elmas | 6 | 8 | 30 sn |

  Değerler `src/data/animals.ts` içinde. Bina her seviyede görsel olarak da büyür (çiçek kutusu, yuva kulübeleri, horozlu rüzgârgülü, fener, altın yıldız).
- **Mandıra:** evin kuzeybatısındaki kırmızı ahır. Oyuncu seviye 14 olunca açılır; kapıdan içeri girilir. İçeride 6 bölme var; inekler tek tek, **inek başına ödenerek** alınır ve **her inekten ayrı ayrı süt sağılır** (inek başına 2 dakikada 2 süt; süt pazarda 16 altın).

  | Bölme | İnek | Fiyat | Oyuncu sv. |
  |---|---|---|---|
  | 1 | Papatya | 120 | 14 |
  | 2 | Benekli | 180 | 15 |
  | 3 | Karamel | 260 | 17 |
  | 4 | Sütlaç | 360 | 19 |
  | 5 | Pamukçuk | 480 | 21 |
  | 6 | Kakao | 640 | 23 |
- **Sipariş panosu:** pazarın batısında kırmızı çatılı pano; oyuncu seviye 3 olunca açılır. Panoda köylülerin (Fırıncı Lale, Değirmenci Kemal, Aşçı Pofuduk...) 3 siparişi asılı durur; teslim edilen her siparişin yerine biraz sonra yenisi gelir. Değerler `src/data/orders.ts` içinde.

  | Yuva | Tür | İstek | Ödül |
  |---|---|---|---|
  | 1 | Hızlı | tek çeşit, az ürün ya da odun; bazen **Acil** (5 dk içinde teslim, ×1,5 altın; süre dolarsa müşteri gider) | ürün değeri ×1,3 |
  | 2 | Büyük | sepetin %40–70'i, 1–2 çeşit (pahalı üründe daha az) | ×1,5, çoğunlukla 1 elmas |
  | 3 | Karışık | 2–3 çeşit, varsa yumurta/süt | ×1,7, bazen 1 elmas |

  - Gün ilerledikçe siparişler büyür ve yenilenme süresi uzar (ilk sipariş 15 sn'de, sonra +20 sn, en fazla 4 dk).
  - Beğenilmeyen sipariş **iki dokunuşla değiştirilir** (30 sn sonra yenisi gelir).
  - Günde **5 sipariş** tamamlanınca sandık açılır (seviyeyle büyüyen altın + 2 elmas + XP). Sayaç her gün sıfırlanır.
  - Siparişlerin sepete girecek kısmı her zaman sepete rahat sığar (en fazla %70).
  - Sipariş XP'si: hızlı 0,6, büyük ve karışık 1 iş; acil +0,3.
- **Adanın Kalbi (seviye 20):** Nine, mantar evin altından gelen bir sesten bahseder. Evin içindeki kapaktan bodruma inilir; köklerin arasında Adanın Kalbi atar. İlk inişte Nine merdivenin başından seslenir ve Kalbi kısaca anlatır. Değerler `src/data/heart.ts` içinde.
  - **İkram sepetleri:** her sepet birkaç kalem ister (ürün, odun, Nine'nin kalpleri). Kalemler parça parça bırakılabilir, ilerleme saklanır. Nine'nin kalpleri ayrı bir "harcanabilir" sayaçtan düşer; dostluk göstergesi azalmaz.
  - **Uyanış:** ilk ikram (6 buğday, 3 havuç, 2 yumurta, 2 kalp) Kalbi uyandırır ve kuzeydeki kırık köprüyü onarır: **Arka Vadi** açılır.
  - **4 kök, 5'er basamak:** sıradaki basamağı oyuncu seçer. Basamaklar oyuncu seviyesiyle açılır: 1. basamak sv 20, 2. sv 23, 3. sv 28, 4. sv 32, 5. sv 36. Sepetler yalnızca o seviyede üretilebilen ürünleri ister. Panelde her kökün 5 basamaklı merdiveni görünür (bitti ✓ / sıradaki / kilitli "Sv 32"); bitmiş kök altın bir "Tamamlandı" kartı alır, bodrumda beslenen köklerde ışıklı damar atar.

  | Kök | Her basamakta |
  |---|---|
  | Toprak | ekinler %8 daha hızlı büyür (toplam %40) |
  | Sürü | kümes ve inekler %8 daha hızlı (toplam %40) |
  | Atölye | atölyeler %8 daha hızlı; 2. ve 4. basamakta her atölyeye +1 üretim yuvası |
  | Kıyı | 1-2: Arka Vadi'de 3'er tarla · 3: Ambar, sepet +10 · 4: pazarda her şey %5 daha değerli · 5: ağaçlar iki kat hızlı biter, ağaç başına +1 odun |

  - **Kilometre taşları** (toplam ikram): 1 → köprü, 3 → 3 elmas + 100 altın, 6 → 5 elmas + 250, 10 → 8 elmas + 500, 15 → 12 elmas + 900, 21 (hepsi) → 20 elmas + 1500.
- **Arka Vadi ve atölyeler:** köprünün ötesindeki ikinci ada. Değirmen 4. bölümde, Fırın ve Peynirhane 5. bölümde, Reçelhane 6. bölümde açılır; her biri altın + odunla bir kez kurulur. Her tarifin kendi açılış seviyesi vardır. Hammadde sepetten alınır, üretim sıraya girer (2 yuva), biten ürün "Topla" ile sepete alınır; sepet doluysa atölyede bekler. Tarifler `src/data/factories.ts` içinde.

  | Sv | Atölye | Tarifler (açılış seviyesi) |
  |---|---|---|
  | 21 | Değirmen | 3 buğday → un, 1 dk (21) · 2 mısır → mısır unu, 2 dk (22) |
  | 24 | Fırın | 2 un → ekmek, 2 dk (24) · 2 mısır unu + 1 yumurta → mısır ekmeği, 3 dk (25) · 2 un + 2 havuç + 1 yumurta → havuçlu kek, 5 dk (27) · 2 un + 1 tereyağı + 1 yumurta → kurabiye, 4 dk (33) · 2 un + 1 çilek reçeli + 1 süt → çilekli pasta, 6 dk (37) |
  | 27 | Peynirhane | 3 süt → tekerlek peynir, 2,5 dk (27) · 2 süt → tereyağı, 2 dk (29) |
  | 31 | Reçelhane | 4 çilek → çilek reçeli, 4 dk (31) · 5 havuç → havuç reçeli, 3 dk 20 sn (35) |

  İşlenmiş ürünler pazarda satılır, panodaki karışık siparişlerde ve Nine'nin ricalarında da istenir. Peynirhane taş duvarlı, yuvarlak peynir tabelalı; Reçelhane bakır kazanlı, kavanoz raflı bir kulübe. İkisi de Arka Vadi'de değirmen ve fırının yanında durur. Hikâyenin son dört görevi bu iki atölyeyi kurdurur ve ilk ürünlerini yaptırır.
- **Yön oku:** yeni oyuncunun karakterinin yanında, gidilecek yeri (mantar ev, tarla, koru, pazar, dükkân, kümes, mandıra, pano) gösteren küçük altın bir ok döner. Bu yerlerin hepsi bir kez kullanılınca ok kaybolur (kümes, mandıra ve pano, açıldıktan sonra listeye girer).
- **Tarla, pazar, dükkân:** ek → hasat → sat → güçlendir. Bir buğday tohumluk altını bile kalmayana buğday bedavadır; oyun parasızlıktan kilitlenmez.

## Uzun vadeli oyun (Faz 4)
Aylarca oynanan çiftlik oyunlarından (FarmVille, Hay Day, Stardew Valley, Animal Crossing) alınan dersler: geri dönme nedeni, uzun hedefler, takvim ve sürpriz. Hepsi sağ üstteki **Defter** düğmesinden izlenir. Hazır ödül varsa düğmede kırmızı sayı çıkar.

- **Ustalık yıldızları:** her ekin, yumurta ve süt topladıkça 3 yıldıza kadar ustalaşılır. Yıldızlar ve verdikleri bonuslar: ★1 satış fiyatı +%10, ★2 her hasatta +1 ürün, ★3 büyüme süresi -%15. Her yıldız 1, 3 ya da 5 elmas verir. Eşikler `src/data/mastery.ts` içinde.
- **Rozetler:** 40 uzun vadeli başarı (seviye 10, 20, 30 ve 40 rozetleri dahil) (hasat, kazanç, kesim, sipariş, albüm, giriş, festival...). Hepsi elmas verir.
- **Koleksiyon albümü:** işler yapılırken nadir eşyalar düşer. 5 iş seti var: hasat, kesim, kümes ve ahır, sipariş, atölye. 4 festival seti de var. Eksik eşyaların çıkma olasılığı daha yüksektir. Set tamamlanınca elmas ve kalıcı %5 bonus gelir (büyüme, odun, sürü, fiyat, atölye). Veri `src/data/collections.ts` içinde.
- **Günlük giriş takvimi** (seviye 2+): 7 günlük ödül şeridi. Bir gün kaçırılırsa sıfırlanmaz, kaldığın yerden devam eder.
- **Tüccar Çıngıl** (seviye 5+): günde iki kez, ikişer saatliğine dükkânla pano arasına gelir. 3 teklif getirir (nadir albüm eşyası, indirimli ürün, odun, elmas), her biri ziyaret başına bir kez alınır.
- **Uzun süreli ekinler:** ay çiçeği (4 saat, seviye 11) ve lavanta (8 saat, seviye 16). Sabah ekip akşam toplamak için.
- **Hasat Şenliği (haftalık, seviye 10+):** her pazartesi 8 görevlik yeni bir liste gelir. Görevler puan doldurur; 30, 50 ve 80 puanda birer sandık açılır.
- **Mevsimler:** gerçek takvimin ayına göre adanın çimi, yaprakları, çiçekleri, gökyüzü ve sisi değişir. Kışın kar, ilkbaharda pembe yaprak, sonbaharda turuncu yaprak yağar. Her mevsimin yalnızca o mevsim ekilebilen bir ekini var (lale, karpuz, balkabağı, kış lahanası; seviye 6+). Mevsim değişince "Yeni mevsim" kartı çıkar.
- **Festivaller** (seviye 7+): her ayın 10–13'ünde dükkânın batısında renkli bir çadır kurulur. Festival görevleri ve mevsim ekini jeton kazandırır. Jetonlarla tezgâhtan festival albüm parçaları, elmas, altın ve festivale özel şapka alınır. Dört festival var: Bahar Çiçek Şenliği, Yaz Karpuz Şenliği, Hasat Panayırı ve Kış Fener Gecesi.
- **Admin:** "Uzun vadeli" bölümünden mevsim seçilir, festival açılıp kapatılır, festival jetonu, düşme garantisi, ustalık, haftalık görevler, tüccar ve giriş takvimi denenir.

Takvimler oyun saatini kullanır (admin "zaman atla" ile birlikte ilerler). Kayıt sürümü 9: eski kayıtlar yeni alanları varsayılanla alır.

## Konuşmalar ve giyilen hediyeler
- **Oyuncu da konuşur:** konuşma panelinde bizim karakter de kendi portresiyle cevap verir: seçim yapınca, tanışmada, teslimde ve hediye takılınca. Portrede o an takılı şapka görünür. Oyuncu satırları kısa sürede kendiliğinden geçer.
- **Giyilen hediyeler:** örgü atkı, yün bere, minik eldiven ve örgü patik götürüldüğü kişinin üstünde kalır. Hem konuşma portresinde hem 3D figürde hem de görev kartı yüzünde görünür (bere şapkanın yerine geçer). Veri `src/data/wearables.ts` içinde. Admin'deki "Hediye giydir" düğmesi herkese sıradaki hediyeyi takar; hepsi takılıysa çıkarır.
- **Kaydırılan eylem şeridi:** 4'ten fazla eylem varsa (ör. boş tarlada 7 ekin) şerit yana kayar ve her butonun altında adı yazar.

Kayıt sürümü 10: eski kayıtlar `worn: {}` ile açılır.

## Dostluk (Faz 5)
Altı misafirle (Diken, Pamuk, Vırak, Fındık, Bilge, Mırnav) 0–5 kalplik dostluk kurulur. Nane Nine'nin kendi kalpleri (Adanın Kalbi için) ayrıdır.

- **Puan:** günün ilk sohbeti +10, biten rica +20, günde bir hediye (bayıldığı +40, sevdiği +20, fark etmeyen +10, sevmediği +2). Kalp eşikleri 100, 250, 450, 700 ve 1000 puan; her gün uğrayan biri için 2–3 hafta.
- **Hediye:** misafirin yanında "Hediye" düğmesi sepetteki ürünleri gösterir. Tepkiden ne sevdiği öğrenilir ve Defter'e not düşülür; bilinen sevdikleri listede önde ve sarı çıkar.
- **Kalp ödülleri:** 1. kalp 2 elmas; 2. kalp her gün sohbette küçük hediye (altın, odun ya da XP); 3. kalp misafire özel şapka (postacı kasketi, örgü fiyonk, gezgin silindiri, meşe tacı, bilgin kepi, kedi kulakları); 4. kalp kalıcı kolaylık; 5. kalp "can dostu": 5 elmas, günlük hediye iki katı ve her gün gerçek yardım.
- **Can dostunun yardımı:** her can dostu günde bir kez, yapacak iş çıkınca kendiliğinden işe koyulur. Diken, Pamuk, Vırak ve Bilge olgun tarlaları (en çok 4) hasat edip sepete koyar ve aynı tohumu yeniden eker; Fındık 2 ağaç keser; Mırnav kümesteki yumurtaları ve ahırdaki sütü toplar. İş yoksa ya da sepet doluysa hak harcanmaz, sonra yeniden dener. Yardım bildirimle ve tarlada efektle görünür; Defter'deki kartta "bugün yardım etti" yazar.
- **4. kalp kolaylıkları:** Diken pano %25 hızlı yenilenir, Pamuk atölyeler %10 hızlı, Vırak tüccar %15 indirimli, Fındık ağaç başına +1 odun, Bilge ricalardan %20 fazla XP, Mırnav nadir eşya 1,5 kat sık.
- **Sahneler:** her yeni kalpte misafir kısa bir şey anlatır, oyuncu cevap verir; 3. kalpte şapka hemen takılabilir.
- **Arayüz:** konuşma panelinde misafirin adının yanında 5 kalp görünür ve kalp artınca zıplar. Defter'in **Dostlar** sekmesinde portreler, kalpler, sıradaki ödül, açılan kolaylıklar, öğrenilen hediyeler ve o günkü haklar yer alır.
- **Rozetler:** Sıcak Selam (toplam 5 kalp), Can Dostu (bir can dostu), Adanın Gönlü (altı can dostu).
- **Admin:** "Dostluk" bölümünde her misafir için "+1 kalp" (sahne bir sonraki sohbette oynar) ve "Hediye hakkını yenile" (sohbet, hediye ve can dostu yardımı hakları yenilenir).

Veri `src/data/friends.ts`, mantık `src/game/friends.ts` içinde. Kayıt sürümü 12: eski kayıtlarda bitirilen misafir ricaları başlangıç dostluğu sayılır (rica başına 20 puan, en fazla 2. kalbin hemen altı); kazanılan kalbin sahnesi bir sonraki sohbette oynar.

## Görünüm
- **Zemin dokuları:** çimen, toprak, taş yol, tahta ve kum için elle boyanmış gibi duran gri ayrıntı haritaları (`src/assets/tex/`). Dünya koordinatında üç yönden örneklenir (`src/render/surfaces.ts`), köşe renklerinin ve mevsim tonlarının üstüne biner. Geniş alanlarda (çimen, toprak) ikinci döndürülmüş örnek ve büyük ölçekli lekeler döşeme tekrarını gizler. Ahşap parçalar renginden tanınıp otomatik etiketlenir (`tagWood`).
- **Su ve kumsal:** sığdan derine renk geçişi, parıltılar ve kıyıyı saran köpük (`src/world/water.ts`); adanın ve vadinin kıyısında kumsal şeridi.
- **Rüzgâr:** ağaç taçları, ekinler ve çimen öbekleri yükseklikle artan bir salınımla sallanır (`toon({ sway })`).
- **Çimen öbekleri:** adaya dağılmış 320 ince yaprak öbeği (kışın 70), tek InstancedMesh.
- **Kontur:** oyuncu, Nine, misafirler, tavuklar ve inekler ekranda sabit kalınlıkta, kendi renginin koyusuyla çizilen ince bir hatla çevrelenir (`src/render/outline.ts`).
- **Işık:** biraz daha sıcak güneş, yumuşak gölge kenarı ve ekran kenarlarında hafif kararma.
- **Otomatik grafik kalitesi:** kare hızı oyun boyunca izlenir; saniyede 48 karenin altındaysa kademe kademe hafifler (yüksek, orta, düşük, en hafif: `src/render/quality.ts`). Telefon ortadan başlar, bulunan kademe 3 gün saklanır. Hafiflemek hızı artırmıyorsa eski görüntüye döner. Admin panelindeki "Grafik" düğmesi ya da `?gfx=high|mid|low|min` elle seçer. İç mekânların gölgelendiricileri açılıştan sonra arkada derlenir.
- **Açılış ekranı ve ikon:** ada çizimi açılış ekranının arka planı (`src/assets/start.webp`); uygulama ikonu `public/` içinde (favicon, apple-touch-icon, 192/512 manifest ikonları).

**Yapay zekâ ile üretilen görseller:** açılış çizimi, 5 zemin dokusu ve uygulama ikonu Higgsfield'da `nano_banana_3` modeliyle üretildi (Aralık 2026), sonra elle işlendi (dikişsiz hale getirme, griye çevirme, ölçekleme). Kaynak ve iş kimlikleri `ASSETS.md` dosyasında.

### 3D modeller (Blender)

Modeller `tools/blender` altındaki Python betikleriyle Blender'da kurulur ve her modül kendi dosyasına (`src/assets/models/<modül>.glb`) çıkar. Kurallar `docs/MODELLER.md` dosyasında. Doku yoktur: renk, geçiş ve ortam gölgesi köşe rengine işlenir. Kışın çatıya ve yapraklara kar, `src/render/models.ts` içinde eklenir.

```bash
bash tools/blender/setup.sh            # Blender 5.3.1 (~/.blender-env; Python 3.13 ister)
~/.blender-env/bin/python tools/blender/prev.py house onizleme 0,45   # tek modülün önizlemesi (yön,eğim)
npm run models                         # hepsini üretir (tek modül: npm run models -- crops)
npm run koyluler                       # panodaki köylü portrelerini yeniden çeker (villagers.py değişince)
npm run build && npm run look -- summer   # oyundan ekran görüntüleri
npm run look -- models=house,h_door       # modelleri oyunun ışığında yan yana gösterir
```

## Yapı
- `src/game/` — oyun kuralları (Three.js'ten bağımsız, test edilir)
- `src/data/` — ekin, güçlendirme ve fiyat tabloları (denge ayarı buradan)
- `src/world/` — 3D dünya: ada, harita (`layout.ts`), tarlalar, ağaçlar, mantar ev, iç mekân, Nane Nine, kümes, mandıra ve inekler (`dairy.ts`), sipariş panosu (`board.ts`), Arka Vadi ve köprü (`valley.ts`), atölyeler (`factories.ts`), bodrum ve Kalp (`basement.ts`), misafir figürleri (`critter.ts`), mevsim görünümü ve kar (`season.ts`), festival çadırı (`festival.ts`), karakter ve şapkalar, kamera
- `src/render/` — toon materyal, yüzey dokuları (`surfaces.ts`), kontur (`outline.ts`), parçacıklar, model yardımcıları
- `src/assets/` — açılış çizimi ve zemin dokuları; `public/` — ikonlar ve manifest
- `src/ui/` — arayüz, SVG ikonlar, diyalog, joystick, dükkân, pano, atölye ve Kalp panelleri, Defter (`book.ts`)
- `PLAN.md` — yol haritası
