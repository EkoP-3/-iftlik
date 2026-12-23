# 3D Çiftlik Oyunu — Geliştirme Planı (Web → APK)

## Bağlam
Bilgisayara erişim olmadığı için Unity ve Godot'tan vazgeçildi. Oyun **web teknolojisiyle** yapılacak:
- Tarayıcıda çalışacak; bilgisayarda yerel olarak da açılabilecek.
- Ardından **Capacitor** ile Android APK'ya paketlenecek.

Bu yolun avantajları:
- Oyunun tamamı bu bulut oturumunda yazılır, test edilir ve build edilir; sizin bilgisayarınıza ihtiyaç yoktur.
- Her sürümü bir **linkle doğrudan telefonunuzdan** oynayabilirsiniz.

Oyunun hedefleri değişmedi:
- **Kamera ve dolaşma:** 3. şahıs kamera, çiftlikte dolaşan bir çiftçi karakter.
- **Döngü:** Tarla ve hayvanlarla etkileşim → ürün toplama → satış → güçlendirme.
- **Derinlik:** FarmVille 2 tarzı siparişler, üretim zinciri ve etkinlikler.
- **Görsel stil:** Tatlı, yuvarlak, yumuşak, canlı, "esnek" bir 3D stil. 3D modeller Higgsfield ile üretilecek.

**Özgünlük kuralı:** Referans oyunlardan yalnızca tür ve mekanikler örnek alınır. Ad, karakter, görsel ve müzik özgün olur.

## Teknoloji
| Katman | Seçim | Neden |
|---|---|---|
| Dil / build | TypeScript + Vite | Hızlı geliştirme, küçük ve hızlı build |
| 3D motor | **Three.js** | En yaygın web 3D kütüphanesi; GLB modelleri, iskeletli animasyonları ve gölgeleri destekler |
| Arayüz | HTML/CSS katmanı | Yuvarlak, zıplayan, yumuşak butonları CSS ile yapmak çok kolay |
| Tween ve juice | Küçük kendi tween modülümüz | Ezilip uzama (squash & stretch), "pop" ve sallanma efektleri |
| Kayıt | `localStorage` + JSON (sürüm numaralı) | Android'de Capacitor Preferences'a geçer |
| Android | **Capacitor** | Web build'ini gerçek bir APK/AAB'ye sarar. AdMob ve uygulama içi satın alma eklentileri var |
| Testler | Vitest (oyun mantığı) + Playwright (ekran görüntülü oynanış testi) | Bu ortamda Chromium hazır kurulu |

**Bilgisayarda yerel çalıştırma:** `npm run dev` ile çalışır. Oyun ayrıca PWA olarak tarayıcıdan "uygulama gibi" yüklenebilir.

## Proje yapısı
```
ciftlik-oyunu/
  index.html, vite.config.ts, capacitor.config.ts, package.json
  src/
    main.ts                 başlatma, oyun döngüsü
    core/                   time.ts (UTC zaman damgası), events.ts, save.ts, tween.ts, rng.ts
    data/                   crops.ts, animals.ts, buildings.ts, recipes.ts, upgrades.ts, events.json, i18n/{tr,en}.json
    game/                   state.ts, economy.ts, farming.ts, animals.ts, production.ts, orders.ts, upgrades.ts, liveEvents.ts
    world/                  scene.ts, lighting.ts, terrain.ts, player.ts, camera.ts, interactables.ts, models.ts
    render/                 toonMaterial.ts, sway.ts, particles.ts
    ui/                     hud.ts, joystick.ts, actionButton.ts, shop.ts, orders.ts, styles.css
  public/models/*.glb, public/audio/
  tests/unit/*.test.ts, tests/e2e/*.spec.ts
  tools/optimize-glb.mjs    gltf-transform ile poligon ve doku küçültme
  android/                  Capacitor'ın ürettiği Android projesi
```

**Mimari kararlar:**
- **Mantık ve görüntü ayrı:** Oyun mantığı (`game/`) Three.js'ten bağımsız saf TypeScript'tir, bu yüzden birim testleri kolaydır. Görüntü (`world/`, `ui/`) bu durumu okur ve olaylarla tepki verir.
- **Veri tabloları:** Ekin süreleri, fiyatlar ve maliyetler `data/` içinde tablo olarak durur. Denge ayarı için koda dokunmak gerekmez.
- **Gerçek zamanlı büyüme:** Süreler UTC zaman damgasıyla hesaplanır, böylece oyun kapalıyken de ilerleme olur.
- **Otomatik kayıt:** 15 saniyede bir ve sekme ya da uygulama arka plana geçince kaydedilir.
- **Mobil performans:** Gölge haritası tek yönlü ışıktan ve küçük tutulur. Ekinler için InstancedMesh kullanılır. Piksel oranı en fazla 2 ile sınırlanır. Hedef: orta segment telefonda 60 FPS.

## Oyun tasarımı (özgün)
**Çekirdek döngü:** Yürü → Ek → Büyümesini bekle (gerçek zamanlı) → Hasat et → Sat veya işle → Para ve XP kazan → Güçlendir veya yeni alan aç.

- **Kontrol:**
  - Mobilde sol yarıda sanal joystick, sağ yarıda kaydırarak kamera çevirme, iki parmakla zoom.
  - Bilgisayarda WASD ve fare.
  - Bir nesneye yaklaşınca yuvarlak bir **eylem butonu** belirir (Ek / Hasat / Besle / Topla / Sat). Olgun ekinlerin üzerinden yürüyerek **otomatik hasat** bir güçlendirme olarak açılır.
- **Tarlalar:** Durumlar sırasıyla boş → ekili → 3 büyüme aşaması → olgun. İlk ekinler buğday ve havuç; mısır, domates ve çilek seviyeyle açılır.
- **Hayvanlar:** Tavuk yumurta, inek süt, koyun yün verir. Ağıl içinde dolaşırlar, yemlenince ürün verirler ve ürün hazır olunca başlarının üstünde balon çıkar.
- **Üretim zinciri:** Yem değirmeni, fırın (ekmek, kek), mandıra (peynir). Her binada sıralı üretim yuvaları var.
- **Satış:** Pazar tezgâhında anında satış. Sipariş panosunda daha kârlı siparişler. Zamanlı **teslimat kamyonu** siparişleri.
- **Ekonomi:** Altın (oyun içi para), elmas (premium), XP ve seviye (yeni içerik açar), ambar kapasitesi.
- **Güçlendirmeler:** Hız, taşıma kapasitesi, büyüme hızı, hasat miktarı, otomatik sulama, **yardımcı işçi** (otomatik hasat eden NPC), arazi genişletme.
- **Etkinlikler:** Günlük görevler, giriş ödülü, haftalık ve mevsimsel etkinlikler, "2x süt saati", başarımlar. Takvim `events.json` dosyasında tutulur, daha sonra sunucudan çekilir.
- **Tutorial:** Rehber NPC ve hedef oku. Dil Türkçe ve İngilizce.

## Görsel stil ve 3D model hattı
1. **Önce yer tutucu modeller:** Oynanış, kodla oluşturulan yuvarlak şekillerle kurulur (kapsül gövdeli çiftçi, küre tavuk vb.). Bu ilk hali bile tatlı görünecek, ve sanat beklemeden oynanabilir.
2. **Stil rehberi:** Higgsfield ile tek bir konsept görseli üretilir ve tüm promptlarda aynı stil cümlesi kullanılır: *"cute, rounded soft shapes, toy-like, vibrant pastel, flat colors, no baked lighting"*.
3. **Görselden 3D'ye:** Her nesne için önce konsept görseli, sonra GLB model üretilir. **Üretimler sizin kredinizi harcar; her toplu üretimden önce maliyeti söyleyip onay alırım.**
4. **Optimizasyon:** `tools/optimize-glb.mjs` (gltf-transform) poligon sayısını azaltır, dokuları 512–1024 px'e indirir ve meshopt ile sıkıştırır. Hedefler: karakter ≤ 10 bin üçgen, hayvan ≤ 5 bin, ekin ≤ 1 bin üçgen.
5. **Görsel tutarlılık:** Ortak bir **toon materyali** (yumuşak gölge rampası, rim ışığı) bütün modelleri aynı görsel dile bağlar. Bitkiler için rüzgârda sallanma efekti eklenir.
6. **Animasyon:**
   - Hayvan, ekin ve binalar için kodla üretilen (prosedürel) animasyon: zıplama, sallanma, ezilip uzama.
   - Karakter önce prosedürel animasyonla yürür. Sonra rig'lenmiş bir modelle (Mixamo veya otomatik rig yapan bir araç) gerçek yürüme ve toplama animasyonları eklenir.

## Aşamalar
Her faz sonunda size **telefonda açılan bir oyun linki**, ekran görüntüleri ve uygun olduğunda bir **APK** verilir.

- **Faz 0 — Kurulum:** GitHub reposunun bağlanması, Vite + TypeScript + Three.js iskeleti, test altyapısı. Sonunda boş 3D sahne linkle telefonda açılır.
- **Faz 1 — Oynanabilir çekirdek:**
  - Joystick ve 3. şahıs kamera
  - 6 tarla, buğday ve havuç
  - Ek → büyüt → hasat → pazarda sat
  - Altın HUD'u, 2 güçlendirme, kayıt
- **Faz 2 — Görsel kimlik:** Stil rehberi, Higgsfield modelleri ve optimizasyon, toon materyali, juice efektleri, yuvarlak UI, sesler.
- **Faz 3 — İçerik:** Hayvanlar, üretim binaları, sipariş panosu, teslimat kamyonu, XP ve seviye, ambar, arazi genişletme, yardımcı işçi, tutorial.
- **Faz 4 — Uzun vadeli oyun (tamam):** ustalık yıldızları ve rozetler, koleksiyon albümü, günlük giriş takvimi, gezgin tüccar, uzun süreli ekinler, haftalık Hasat Şenliği, mevsimler ve aylık festivaller (ayrıntı README'de).
- **Seviye yolu (tamam):** XP yalnızca işlerden gelir (hasattan gelmez), yeni XP eğrisi, 6 bölüm ve seviye 1–40 arasına yayılmış açılımlar; kademeli güçlendirmeler (sepet 12, hız 6, büyüme 7, verim 4 kademe); dolu çantada kısmi hasat; görev ve sipariş adetleri sepete göre; Peynirhane, Reçelhane, kurabiye ve çilekli pasta; Kalbin 3–5. basamakları; Defter'de "Yol" sekmesi; eski kayıtlar için seviye göçü (ayrıntı README'de).
- **Görselleştirme (1. tur, bitti):** Higgsfield ile açılış çizimi, 5 zemin dokusu ve uygulama ikonu; koddan su ve kumsal, rüzgâr salınımı, çimen öbekleri, karakter konturu, daha sıcak ışık. Sonraki turda isteğe bağlı: yapay zekâyla 3D model (kredi gerektirir), vadinin çimen öbekleri, efekt cilası.
- **Görselleştirme (2. tur, bitti) — Blender modelleri:** kodla kurulan küre ve silindir modellerin yerini Blender'da yapılmış modeller aldı (`tools/blender`, kurallar `docs/MODELLER.md`, stil `docs/STIL.md`).
  - *Dış mekân:* mantar ev, ekinler (10 ekin × 4 aşama), pazar, dükkân, pano, çit, patika, ağaçlar, ahır, kümes (5 seviye), atölyeler, köprü ve festival çadırı. Dört mevsimin görünümü var; kışın üstü açık yerler kar tutar.
  - *Karakterler:* çiftçi, Nane Nine, altı misafir, Çıngıl, tavuklar, inekler, giyilen hediyeler; hepsinin kendi hareketleri ve 3D modelden çekilen portreleri var.
  - *İç mekânlar:* ev, bodrum ve Adanın Kalbi, mandıra.
  - *Hız:* modeller derlemede sadeleşir, uzakta ve gölgede daha sade sürümleri çizilir (`tools/models/pack.mjs`). Paket ayrı parçadır, kayıt ekranını bekletmez.
  - *Çevre:* kuş, kelebek, balık, ateş böceği; oyuncunun önünü kapatan binalar saydamlaşır.
  - *Denetim:* bulunan ve düzeltilen sorunlar `docs/DENETIM.md` dosyasında; seçilmeyi bekleyen büyük fikirler `docs/FIKIRLER.md` dosyasında.
- **Faz 5 — Dostluk seviyeleri (tamam):** altı misafirle 0–5 kalp; günlük sohbet, rica ve günde bir hediyeyle artar; hediye tercihleri oynayarak öğrenilir; her kalpte sahne ve ödül (elmas, günlük hediye, özel şapka, kalıcı kolaylık, can dostu ve her gün işe gerçek yardım); Defter'de Dostlar sekmesi; 3 yeni rozet (ayrıntı README'de).
- **Faz 6 — Dekorasyon ve çiftlik düzenleme:** dükkânda süs eşyaları (çit, çiçek, fener, bank), düzenleme modunda yerleştirme, döndürme ve taşıma; tarla ve binaların da taşınması.
- **Faz 7 — APK ve yayın:**
  - Capacitor Android projesi, uygulama ikonu ve açılış ekranı
  - Yerel bildirimler ("ekinler hazır", "tüccar geldi")
  - İmzalı APK/AAB
  - AdMob ödüllü reklam, uygulama içi satın alma
  - Play Console dahili test

  Bu faz için Google Play geliştirici hesabı (25 $) ve AdMob hesabı gerekir.
- **Faz 8 — Çevrimiçi (sonra):** Bulut kayıt, arkadaşlar ve ortak etkinlikler (Firebase veya benzeri).

## Sizden gerekenler
1. **GitHub'da boş bir repo** (ör. `ciftlik-oyunu`). Bu ortam geçicidir; kodun kaybolmaması için şart. Oturuma ben bağlarım.
2. **APK için ağ izni:** APK üretmek için Android SDK gerekir. SDK'nın indirildiği `dl.google.com` şu an engelli. Faz 7'de bu adres için ortam ayarı önereceğim, siz onaylayacaksınız. Olmazsa APK'yı GitHub Actions ile repoda ürettiririz.
3. **Higgsfield kredisi** ve oyun için bir çalışma adı.

## Doğrulama
- **Mantık testleri:** `npm test` (Vitest) ekonomi, büyüme süreleri, çevrimdışı ilerleme, kayıt/yükleme ve siparişleri test eder.
- **Oynanış testi:** `npx playwright test` oyunu Chromium'da açar. Bir bot yürür, eker, hasat eder, satar ve güçlendirme alır; mobil ve masaüstü ekran boyutlarında ekran görüntüleri kaydedilir. Görüntüleri ben incelerim, önemlilerini size gönderirim.
- **Build:** `npm run build` hatasız tamamlanmalı. Build bir artifact linki olarak yayınlanır ve siz telefondan oynarsınız.
- **APK:** `npx cap sync android && ./gradlew assembleDebug` ile üretilip size dosya olarak gönderilir. Siz telefona kurarsınız.

## Riskler
- **WebView performansı:** Düşük poligon, instancing ve sınırlı gölge kullanılır. Ekranda bir FPS göstergesiyle her fazda ölçülür.
- **Yapay zekâ modellerinde stil tutarsızlığı:** Stil rehberi, görselden 3D yöntemi ve ortak toon materyali ile azaltılır.
- **Kapsam:** Önce Faz 1–3 ile eğlenceli çekirdek kanıtlanır.
