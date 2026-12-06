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

URL seçenekleri: `?debug` FPS / draw call / üçgen sayısını gösterir, `?reset` kaydı siler.

**Test dönemi:** `src/config.ts` içindeki `RESET_ON_UPDATE = true` iken her yeni build açıldığında kayıt silinir ve oyun sıfırdan başlar (ekranda "Yeni sürüm!" bildirimi çıkar). Aynı sürümde sayfayı yenilemek ilerlemeyi silmez. Yayından önce `false` yapılmalı.

## Kontroller
- **Telefon:** ekranın alt %40'ında sürükle = yürü, iki parmak = yakınlaştır, hedefin üstünde çıkan butonlar = eylem.
- **Bilgisayar:** WASD / ok tuşları = yürü, tekerlek = yakınlaştır, E / Boşluk / Enter = eylem ve diyaloğu ilerlet.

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
- **Misafirler:** seviye 9'dan itibaren her 2 seviyede biri gelir; her biri günde 1 rica verir, ilk karşılaşmada kendini tanıtır.

  | Seviye | Misafir | Nerede | Ricaları |
  |---|---|---|---|
  | 9 | Postacı Diken (kirpi) | evin batısı | yumurta, buğday, mektup götürme, süreli yumurta |
  | 11 | Pamuk Teyze (tavşan) | mantar evde, taburede | çilek / havuç, süt, örgü götürme, seçmeli |
  | 13 | Gezgin Vırak (kurbağa) | pazarın yanı | pazarda kazanç, mısır, seçmeli, süreli kazanç |
  | 15 | Oduncu Fındık (ayı) | koru | ağaç kesme, odun, süreli kesim |
  | 17 | Bilge Baykuş | mantar evde, koltukta | ekim, güçlendirme, bilmece |
  | 19 | Mırnav (kedi) | kümesle mandıra arası | süt / yumurta, ekim, seçmeli |

  Tanımlar `src/data/guests.ts` içinde; 3B figürler ve portreler aynı görünüş tanımından kodla çizilir.
- **Ağaç kesme ve odun:** batıdaki koruda ağacın yanına gidince balta butonu çıkar; 3 vuruşta ağaç devrilir, 3 odun verir. Kütükten 60 saniyede yeni ağaç biter. Odun sağ üstte birikir; Nine'nin odun görevlerinde (eldeki odun da sayılır, teslimde düşer), yeni tarlaların çitinde ve kümesin kurulup geliştirilmesinde harcanır.
- **Tavuk kümesi:** tarlanın kuzeyinde. Oyuncu seviye 3 olunca açılır; altın + odunla kurulur. Tavuklar kümesin önündeki bahçede gezer (yaklaşınca telaşla kaçarlar), düzenli aralıklarla yumurtlar. Yumurtalar yuvada belirince "Topla" ile sepete alınır, pazarda satılır; sepete sığmayan yumurtalar yuvada bekler. Kümes 5 seviyedir:

  | Seviye | Oyuncu sv. | Bedel | Tavuk | Yumurta / tur | Süre |
  |---|---|---|---|---|---|
  | 1 (kurulum) | 3 | 60 altın, 8 odun | 2 | 2 | 90 sn |
  | 2 | 4 | 160 altın, 12 odun | 3 | 3 | 75 sn |
  | 3 | 5 | 340 altın, 18 odun | 4 | 4 | 60 sn |
  | 4 | 6 | 650 altın, 26 odun, 2 elmas | 5 | 6 | 45 sn |
  | 5 (MAKS) | 7 | 1200 altın, 40 odun, 5 elmas | 6 | 8 | 30 sn |

  Değerler `src/data/animals.ts` içinde. Bina her seviyede görsel olarak da büyür (çiçek kutusu, yuva kulübeleri, horozlu rüzgârgülü, fener, altın yıldız).
- **Mandıra:** evin kuzeybatısındaki kırmızı ahır. Oyuncu seviye 5 olunca açılır; kapıdan içeri girilir. İçeride 6 bölme var; inekler tek tek, **inek başına ödenerek** alınır ve **her inekten ayrı ayrı süt sağılır** (inek başına 2 dakikada 2 süt; süt pazarda 16 altın).

  | Bölme | İnek | Fiyat | Oyuncu sv. |
  |---|---|---|---|
  | 1 | Papatya | 120 | 5 |
  | 2 | Benekli | 180 | 5 |
  | 3 | Karamel | 260 | 6 |
  | 4 | Sütlaç | 360 | 7 |
  | 5 | Pamukçuk | 480 | 8 |
  | 6 | Kakao | 640 | 9 |
- **Sipariş panosu:** pazarın batısında kırmızı çatılı pano; oyuncu seviye 3 olunca açılır. Panoda köylülerin (Fırıncı Lale, Değirmenci Kemal, Aşçı Pofuduk...) 3 siparişi asılı durur; teslim edilen her siparişin yerine biraz sonra yenisi gelir. Değerler `src/data/orders.ts` içinde.

  | Yuva | Tür | İstek | Ödül |
  |---|---|---|---|
  | 1 | Hızlı | tek çeşit, az ürün ya da odun; bazen **Acil** (5 dk içinde teslim, ×1,5 altın; süre dolarsa müşteri gider) | ürün değeri ×1,3 |
  | 2 | Büyük | sepetin yarısından fazlası, 1–2 çeşit | ×1,5, çoğunlukla 1 elmas |
  | 3 | Karışık | 2–3 çeşit, varsa yumurta/süt | ×1,7, bazen 1 elmas |

  - Gün ilerledikçe siparişler büyür ve yenilenme süresi uzar (ilk sipariş 15 sn'de, sonra +20 sn, en fazla 4 dk).
  - Beğenilmeyen sipariş **iki dokunuşla değiştirilir** (30 sn sonra yenisi gelir).
  - Günde **5 sipariş** tamamlanınca sandık açılır (seviyeyle büyüyen altın + 2 elmas + XP). Sayaç her gün sıfırlanır.
  - Siparişlerin sepete girecek kısmı her zaman sepet kapasitesine sığar.
- **Adanın Kalbi (seviye 7):** Nine, mantar evin altından gelen bir sesten bahseder. Evin içindeki kapaktan bodruma inilir; köklerin arasında Adanın Kalbi atar. İlk inişte Nine merdivenin başından seslenir ve Kalbi kısaca anlatır. Değerler `src/data/heart.ts` içinde.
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
- **Arka Vadi ve atölyeler:** köprünün ötesindeki ikinci ada. Atölyeler çift seviyelerde kurulur (tek seviyelerde misafir gelir), altın + odunla bir kez kurulur. Hammadde sepetten alınır, üretim sıraya girer (2 yuva), biten ürün "Topla" ile sepete alınır; sepet doluysa atölyede bekler. Tarifler `src/data/factories.ts` içinde.

  | Sv | Atölye | Tarifler |
  |---|---|---|
  | 8 | Değirmen | 3 buğday → un (1 dk) · 2 mısır → mısır unu (2 dk) |
  | 10 | Fırın | 2 un → ekmek (2 dk) · 2 mısır unu + 1 yumurta → mısır ekmeği (3 dk) · sv 11: 2 un + 2 havuç + 1 yumurta → havuçlu kek (5 dk) |

  İşlenmiş ürünler pazarda satılır, panodaki karışık siparişlerde ve Nine'nin ricalarında da istenir. Sırada: Peynirhane (12), Pastane (14), Reçelhane (16).
- **Yön oku:** yeni oyuncunun karakterinin yanında, gidilecek yeri (mantar ev, tarla, koru, pazar, dükkân, kümes, mandıra, pano) gösteren küçük altın bir ok döner. Bu yerlerin hepsi bir kez kullanılınca ok kaybolur (kümes, mandıra ve pano, açıldıktan sonra listeye girer).
- **Tarla, pazar, dükkân:** ek → hasat → sat → güçlendir.

## Yapı
- `src/game/` — oyun kuralları (Three.js'ten bağımsız, test edilir)
- `src/data/` — ekin, güçlendirme ve fiyat tabloları (denge ayarı buradan)
- `src/world/` — 3D dünya: ada, harita (`layout.ts`), tarlalar, ağaçlar, mantar ev, iç mekân, Nane Nine, kümes, mandıra ve inekler (`dairy.ts`), sipariş panosu (`board.ts`), Arka Vadi ve köprü (`valley.ts`), atölyeler (`factories.ts`), bodrum ve Kalp (`basement.ts`), misafir figürleri (`critter.ts`), karakter, kamera
- `src/render/` — toon materyal, parçacıklar, yer tutucu model yardımcıları
- `src/ui/` — arayüz, SVG ikonlar, diyalog, joystick, dükkân, pano, atölye ve Kalp panelleri
- `PLAN.md` — yol haritası
