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

## Kontroller
- **Telefon:** ekranın alt %40'ında sürükle = yürü, iki parmak = yakınlaştır, hedefin üstünde çıkan butonlar = eylem.
- **Bilgisayar:** WASD / ok tuşları = yürü, tekerlek = yakınlaştır, E / Boşluk / Enter = eylem ve diyaloğu ilerlet.

## Oyunda neler var
- **Mantar ev:** başlangıçta karşında duran ev. Kapıya yaklaşınca "Gir" butonu çıkar; içeride küçük bir sera var.
- **Nane Nine ve görevler:** Nine ile konuşunca hikâyeli görevler verir (12 görevlik hikâye, ardından giderek zorlaşan tekrar eden ricalar). Görevler `src/data/quests.ts` içinde. Her görev altın / elmas / XP / odun ve +1 kalp (dostluk) verir.
- **Ağaç kesme ve odun:** batıdaki koruda ağacın yanına gidince balta butonu çıkar; 3 vuruşta ağaç devrilir, 3 odun verir. Kütükten 60 saniyede yeni ağaç biter. Odun sağ üstte birikir; Nine'nin odun görevlerinde (eldeki odun da sayılır, teslimde düşer) ve yeni tarlaların çitinde harcanır. İleride bina inşası için de kullanılacak.
- **Yön oku:** yeni oyuncunun karakterinin yanında, gidilecek yeri (mantar ev, tarla, koru, pazar, dükkân) gösteren küçük altın bir ok döner. Bu beş yerin hepsi bir kez kullanılınca ok kaybolur.
- **Tarla, pazar, dükkân:** ek → hasat → sat → güçlendir.

## Yapı
- `src/game/` — oyun kuralları (Three.js'ten bağımsız, test edilir)
- `src/data/` — ekin, güçlendirme ve fiyat tabloları (denge ayarı buradan)
- `src/world/` — 3D dünya: ada, harita (`layout.ts`), tarlalar, ağaçlar, mantar ev, iç mekân, Nane Nine, karakter, kamera
- `src/render/` — toon materyal, parçacıklar, yer tutucu model yardımcıları
- `src/ui/` — arayüz, SVG ikonlar, diyalog, joystick, dükkân paneli
- `PLAN.md` — yol haritası
