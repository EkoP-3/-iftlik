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
- **Telefon:** sol yarıda sürükle = yürü, sağ yarıda sürükle = kamerayı çevir, iki parmak = yakınlaştır, sağ alttaki butonlar = eylem.
- **Bilgisayar:** WASD / ok tuşları = yürü, fareyle sürükle = kamera, tekerlek = yakınlaştır, E / Boşluk = eylem.

## Yapı
- `src/game/` — oyun kuralları (Three.js'ten bağımsız, test edilir)
- `src/data/` — ekin, güçlendirme ve fiyat tabloları (denge ayarı buradan)
- `src/world/` — 3D dünya: ada, tarlalar, karakter, kamera
- `src/render/` — toon materyal, parçacıklar, yer tutucu model yardımcıları
- `src/ui/` — arayüz, joystick, dükkân paneli
- `PLAN.md` — yol haritası
