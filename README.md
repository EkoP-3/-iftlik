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
- **Nane Nine ve görevler:** Nine ile konuşunca hikâyeli görevler verir (16 görevlik hikâye, ardından giderek zorlaşan ricalar). Görevler `src/data/quests.ts` içinde. Her görev altın / elmas / XP / odun ve Nine'ninkiler +1 kalp (dostluk) verir.
  - **Günde 3 rica:** Nine günde en fazla 3 görev verir (hikâye dahil); sonra "yarın yine gel" der ve oyuncu özgürce çiftliğiyle uğraşır. Yeni gün yerel gece yarısında başlar. Test döneminde Nine'nin "dinleniyor" konuşmasında **"Yarına atla (test)"** seçeneği vardır.
  - **Teslim görevleri** ("Nine'ye 9 buğday getir") sepetteki ürünü sayar: pazarda satılan ürün görev çubuğundan düşer. Yeterince olunca Nine'ye konuşup verilir.
  - **Sayaç görevleri** (ek, kazan, kes, aç, güçlendir) bir önceki görevin bittiği andan itibaren sayılır. Görev verilmeden önce zaten yapılmışsa Nine ekstra bir cümleyle ("Sana ... diyecektim ama sen çoktan halletmişsin!") ödülü doğrudan verir.
  - Sol üstteki görev kartları (Nine + istekte bulunan misafirler, telefonda en fazla 3 kart) mantar evin içinde gizlenir.
- **Misafirler:** seviye 9'dan itibaren her 2 seviyede biri gelir; her biri günde 1 rica verir, ilk karşılaşmada kendini tanıtır.

  | Seviye | Misafir | Nerede | Ricaları |
  |---|---|---|---|
  | 9 | Postacı Diken (kirpi) | evin batısı | yumurta, buğday |
  | 11 | Pamuk Teyze (tavşan) | mantar evde, taburede | çilek / havuç, süt |
  | 13 | Gezgin Vırak (kurbağa) | pazarın yanı | pazarda kazanç, mısır |
  | 15 | Oduncu Fındık (ayı) | koru | ağaç kesme, odun |
  | 17 | Bilge Baykuş | mantar evde, koltukta | ekim, güçlendirme |
  | 19 | Mırnav (kedi) | kümesle mandıra arası | süt / yumurta, ekim |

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
- **Yön oku:** yeni oyuncunun karakterinin yanında, gidilecek yeri (mantar ev, tarla, koru, pazar, dükkân, kümes, mandıra) gösteren küçük altın bir ok döner. Bu yerlerin hepsi bir kez kullanılınca ok kaybolur (kümes ve mandıra, açıldıktan sonra listeye girer).
- **Tarla, pazar, dükkân:** ek → hasat → sat → güçlendir.

## Yapı
- `src/game/` — oyun kuralları (Three.js'ten bağımsız, test edilir)
- `src/data/` — ekin, güçlendirme ve fiyat tabloları (denge ayarı buradan)
- `src/world/` — 3D dünya: ada, harita (`layout.ts`), tarlalar, ağaçlar, mantar ev, iç mekân, Nane Nine, kümes, mandıra ve inekler (`dairy.ts`), misafir figürleri (`critter.ts`), karakter, kamera
- `src/render/` — toon materyal, parçacıklar, yer tutucu model yardımcıları
- `src/ui/` — arayüz, SVG ikonlar, diyalog, joystick, dükkân paneli
- `PLAN.md` — yol haritası
