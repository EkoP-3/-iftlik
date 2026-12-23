# Model kuralları (Blender → oyun)

Kısa kural: **oyunda görünen her şey `tools/blender/<modül>.py` içinde modellenir**, oyun kodu yalnızca yerleştirir ve oynatır.

## Üretim
```bash
bash tools/blender/setup.sh                                             # bir kez (~/.blender-env)
~/.blender-env/bin/python tools/blender/prev.py crops /tmp/onizleme 20,35 180,20   # Cycles önizlemesi (yön,eğim)
npm run models -- crops                                                 # src/assets/models/crops.glb
npm run build && npm run look -- models=crop_wheat_3,crop_corn_3        # oyunun kendi ışığında
```
- Modül `build()` ile **adlandırılmış** nesneler döndürür; isteğe bağlı `pose(objs)` yalnızca önizleme dizilişidir.
- Yeni modül `build.py` içindeki `MODULES` listesine eklenir. Her modülün GLB'si ayrıdır; iki kişi aynı GLB'ye dokunmaz.
- Yardımcılar `lib.py` içinde: `lathe` (yumuşak dönel gövde), `fuse` (parçaları kil gibi tek yüzeyde kaynaştırır), `tube`, `leaf`, `blend` / `shade` (renk geçişi), `wobble` (el yapımı hava), `ao` (temas gölgesi). Önce bunlara, sonra `house.py` ve `player.py` örneklerine bak.
- Az üçgenli parçalar da `lib.py` içinde: `patch` (renkli ızgara yüzey), `blade` (kıvrık yaprak), `stem` (dal, ip), `spindle` (tane, yaprakçık), `fan` (yassı yaprak ya da kapak), `brick` (pahsız kutu), `pad` (dolgun, yumuşak kenarlı yaprak). `o['aci'] = 60` nesnenin keskin kenar eşiğini değiştirir (varsayılan 38).
- Yumuşak normal: `soften(o, merkez, k)` köşeleri kütlenin normaliyle aydınlatır, yaprak kümesi kırık cam gibi parlamaz; `soft_normals(o, çekirdek)` aynı işi kaynaşmış bir kütleden okur. Parçaya `join`'den **önce** verilir, `finish` uygular; sert parça kendi normaliyle kalır. Yumuşak nesnede `o['aci'] = 180`.
- `cull(o)`: kameranın hiç göremeyeceği üçgenleri siler, gölgesini korur (tezgâhlarda yaklaşık dörtte bir kazanç). Yalnız dış dünyada **yönü sabit duran** nesnelerde, en son adım olarak kullan; böyle nesne oyunda döndürülmez.
- Ortak yapı takımı `kit.py` içinde: tahta, direk, tente, kiremit çatı, kasa, sepet, fıçı, çuval, fener, terazi, aletler, ürünler, sarmaşık, çiçek kümesi. Yeni bina ve iç mekânlar önce buradan alır.

## Ölçü ve yön
- Koordinat oyunundur: +x sağ, +y yukarı, +z öne (kameraya). 1 birim ≈ 1 metre. Oyuncu 1,9 birim boyundadır.
- Başlangıç noktası (0,0,0) = **bugünkü kodda `position` verilen nokta**. Model eskisinin yerine geçince dünya konumu, çarpışma dairesi, tabela, duman ve balon yükseklikleri değişmemeli. Değişmesi gerekiyorsa modülün başına yorumla yaz, uyarlayıcı günceller.
- Hareket eden parça ayrı nesnedir ve başlangıç noktası **eklemin kendisidir** (kol: omuz, kafa: boyun, kapı: menteşe).
- Kamera yaklaşık 45° yukarıdan, 14 birim uzaktan bakar. Siluet ve üst yüzler önemlidir; arkadan ve alttan görünmeyen ayrıntıya üçgen harcama. Portrelerde yüz yakından görünür.

## Görünüm
- Renk, geçiş ve gölge köşe rengindedir; doku, yazı, logo yoktur (tabela yazılarını oyun çizer, tabelanın boş tahtası modele aittir).
- Ayrıntılı stil: `docs/STIL.md`. Hazır model, başka oyundan alınmış karakter ya da yapay zekâyla üretilmiş 3D model kullanılmaz.
- Mevsimle rengi değişen yapraklar açık gri-beyaz tonlu yapılır, oyunda `tintLeaves` boyar. Kar `snowOn` ile oyunda eklenir; model karsız yapılır.

## Adlar ve üçgen sınırları
Sınırlar "en çok"tur. Aynı anda ekranda çok bulunanlar sıkı tutulur.

| Modül | Adlar | Sınır (tek parça) |
|---|---|---|
| `crops` | `crop_<ekin>_<0..3>`; tek bitki, ekinler: wheat carrot corn strawberry sunflower lavender tulip watermelon pumpkin cabbage. Tarlaya 9 tane konur | aşama 0: 160, 1: 220, 2: 380, 3: 600 |
| `stalls` | `stall_market`, `stall_shop`, `board`, `board_note` | 6000 |
| `props` | `fence_post`, `fence_rail` (1 birim, +x yönünde), `fence_white_post`, `fence_white_rail`, `path_stone_0..3`, `flower_0..3` (yaprak kısmı beyaz, oyunda boyanır), `grass_tuft`, `mushroom_0..1`, `rock_0..2`, `cloud_0..1` | direk ve ray 200, taş 90, çiçek 130, öbek 60, mantar 500, kaya 260, bulut 500 |
| `nine` | `n_body`, `n_head`, `n_hat`, `n_arm` (sol, +x; sağ kol aynalanır) | toplam 9000 |
| `guests` | `g_<kimlik>_body`, `_head`, `_hat` (varsa), `_arm`, `_tail` (varsa). Kimlikler: diken pamuk virak findik bilge mirnav cingil | misafir başına 7000 |
| `wear` | `w_scarf`, `w_beanie`, `w_mitten`, `w_bootie` ve Nine için `w_n_scarf`, `w_n_beanie`; gövdesi çok farklı misafir için `w_<kimlik>_<hediye>` | 900 |
| `animals` | `chicken_white`, `chicken_brown`, `chicken_wing`; `cow_body_<0..5>`, `cow_head_<0..5>` (renkler `COWS` sırası), `cow_jaw`, `cow_bell`, `cow_tail_<0..5>` | tavuk 1500, inek 6000 |
| `coop` | `coop_site`, `coop_1` … `coop_5`, `coop_yard`, `nest`, `egg` | bina 9000, bahçe 3000 |
| `barn` | `barn`, `barn_*` | 9000 |
| `workshops` | `ws_lot`, `ws_mill`, `ws_mill_sails`, `ws_bakery`, `ws_creamery`, `ws_creamery_dasher`, `ws_jam`, `ws_jam_lid` | bina 10000 |
| `valley` | `bridge`, `bridge_broken`, vadiye özgü süsler | 5000 |
| `festival` | `tent` (iki renkli kumaş beyaz ve gri tonlu; oyunda boyanır), süsler | 8000 |
| `interior` | `in_*`: duvar, zemin ve mobilyalar mantar evden | sahne toplamı 90 bin |
| `basement` | `ba_*`: mahzen, kökler, kapak, Adanın Kalbi (atan parça ayrı) | sahne toplamı 70 bin |
| `dairy` | `da_*`: ahırın içi, bölmeler, yemlikler, güğümler | sahne toplamı 70 bin |

Kalabalık iç mekânda her eşya ayrı nesne olmak zorunda değildir: hareket etmeyenler tek nesnede birleştirilir (daha az çizim).

## Hız sınırları
En kalabalık dış sahne: yüksek kalitede en çok 400 bin, düşük kalitede 250 bin üçgen (gölge geçişi dahil); en çok 170 çizim. Oyun dosyası sıkıştırılmış en çok 4 MB.
