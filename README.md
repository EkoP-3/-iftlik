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
- **Nane Nine ve görevler:** Nine ile konuşunca hikâyeli görevler verir (14 görevlik hikâye, ardından giderek zorlaşan tekrar eden ricalar). Görevler `src/data/quests.ts` içinde. Her görev altın / elmas / XP / odun ve +1 kalp (dostluk) verir.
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
- **Yön oku:** yeni oyuncunun karakterinin yanında, gidilecek yeri (mantar ev, tarla, koru, pazar, dükkân, kümes) gösteren küçük altın bir ok döner. Bu yerlerin hepsi bir kez kullanılınca ok kaybolur (kümes, açıldıktan sonra listeye girer).
- **Tarla, pazar, dükkân:** ek → hasat → sat → güçlendir.

## Yapı
- `src/game/` — oyun kuralları (Three.js'ten bağımsız, test edilir)
- `src/data/` — ekin, güçlendirme ve fiyat tabloları (denge ayarı buradan)
- `src/world/` — 3D dünya: ada, harita (`layout.ts`), tarlalar, ağaçlar, mantar ev, iç mekân, Nane Nine, karakter, kamera
- `src/render/` — toon materyal, parçacıklar, yer tutucu model yardımcıları
- `src/ui/` — arayüz, SVG ikonlar, diyalog, joystick, dükkân paneli
- `PLAN.md` — yol haritası
