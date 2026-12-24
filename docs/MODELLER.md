# Model kuralları (Blender → oyun)

Kısa kural: **oyunda görünen her şey `tools/blender/<modül>.py` içinde modellenir**, oyun kodu yalnızca yerleştirir ve oynatır.

## Üretim
```bash
bash tools/blender/setup.sh                                             # bir kez (~/.blender-env)
~/.blender-env/bin/python tools/blender/prev.py crops /tmp/onizleme 20,35 180,20   # Cycles önizlemesi (yön,eğim)
npm run models -- crops                                                 # src/assets/models/crops.glb
npm run koyluler                                                        # panodaki 8 köylünün portresi (villagers.py değişince)
npm run build && npm run look -- models=crop_wheat_3,crop_corn_3        # oyunun kendi ışığında
```
- Modül `build()` ile **adlandırılmış** nesneler döndürür; isteğe bağlı `pose(objs)` yalnızca önizleme dizilişidir.
- Yeni modül `build.py` içindeki `MODULES` listesine eklenir. Her modülün GLB'si ayrıdır; iki kişi aynı GLB'ye dokunmaz.
- Yardımcılar `lib.py` içinde: `lathe` (yumuşak dönel gövde), `fuse` (parçaları kil gibi tek yüzeyde kaynaştırır), `tube`, `leaf`, `blend` / `shade` (renk geçişi), `wobble` (el yapımı hava), `ao` (temas gölgesi). Önce bunlara, sonra `house.py` ve `player.py` örneklerine bak.
- Az üçgenli parçalar da `lib.py` içinde: `patch` (renkli ızgara yüzey), `blade` (kıvrık yaprak), `stem` (dal, ip), `spindle` (tane, yaprakçık), `fan` (yassı yaprak ya da kapak), `brick` (pahsız kutu), `pad` (dolgun, yumuşak kenarlı yaprak). `o['aci'] = 60` nesnenin keskin kenar eşiğini değiştirir (varsayılan 38).
- Yumuşak normal: `soften(o, merkez, k)` köşeleri kütlenin normaliyle aydınlatır, yaprak kümesi kırık cam gibi parlamaz; `soft_normals(o, çekirdek)` aynı işi kaynaşmış bir kütleden okur. Parçaya `join`'den **önce** verilir, `finish` uygular; sert parça kendi normaliyle kalır. Yumuşak nesnede `o['aci'] = 180`.
- `cull(o)`: kameranın hiç göremeyeceği üçgenleri siler, gölgesini korur (tezgâhlarda yaklaşık dörtte bir kazanç). Yalnız dış dünyada **yönü sabit duran** nesnelerde, en son adım olarak kullan; böyle nesne oyunda döndürülmez.
- Ortak yapı takımı `kit.py` içinde: tahta, direk, tente, kiremit çatı, kasa, sepet, fıçı, çuval, fener, terazi, aletler, ürünler, sarmaşık, çiçek kümesi. Yeni bina ve iç mekânlar önce buradan alır.
- İç mekân takımı `oda.py` içinde: saksı, bitki, raf eşyası, `bands`. Karakter takımı `canli.py` içinde (göz, ağız, kaş, kulak: `Yuz`).
- Derlemede `tools/models/pack.mjs` her modelin yakın, orta, uzak ve gölge sürümünü kendisi hazırlar; model tek ve ayrıntılı yapılır, uzak sürüm elle yapılmaz. Bu adım düz yüzeydeki yumuşak renk geçişini **yutar**: geniş düz yüzeyde geçiş gerekiyorsa `oda.bands` ile şerit şerit ayrı parça yap. Küçük ve ince parça (0,03 birimden dar) uzakta kaybolur.

## Ölçü ve yön
- Koordinat oyunundur: +x sağ, +y yukarı, +z öne (kameraya). 1 birim ≈ 1 metre. Oyuncu 1,9 birim boyundadır.
- Başlangıç noktası (0,0,0) = **bugünkü kodda `position` verilen nokta**. Model eskisinin yerine geçince dünya konumu, çarpışma dairesi, tabela, duman ve balon yükseklikleri değişmemeli. Değişmesi gerekiyorsa modülün başına yorumla yaz, uyarlayıcı günceller.
- Hareket eden parça ayrı nesnedir ve başlangıç noktası **eklemin kendisidir** (kol: omuz, kafa: boyun, kapı: menteşe).
- Kamera yaklaşık 45° yukarıdan, 14 birim uzaktan bakar. Siluet ve üst yüzler önemlidir; arkadan ve alttan görünmeyen ayrıntıya üçgen harcama. Portrelerde yüz yakından görünür.

## Görünüm
- Renk, geçiş ve gölge köşe rengindedir; doku, yazı, logo yoktur (tabela yazılarını oyun çizer, tabelanın boş tahtası modele aittir).
- Ayrıntılı stil: `docs/STIL.md`. Hazır model, başka oyundan alınmış karakter ya da yapay zekâyla üretilmiş 3D model kullanılmaz.
- Mevsimle rengi değişen yapraklar (`t_crown*`, `bush`) açık gri-beyaz tonlu yapılır; mevsim rengini oyunda `src/world/trees.ts` içindeki `foliage()` verir. Kar gölgelendiricide eklenir (yukarı bakan ve üstü açık yüzeye); model karsız yapılır.
- **Işıksız parça** (adı `_glow` ile biten, `ba_heart`, `ba_<kök>_<k>`): kendi ışığını renginde taşır, oyunda `glowMesh` ile çizilir; ışığı ve gölgesi modelde boyanır. **Toplamalı parça** (`ba_halo`, `da_isin`): `glowMesh(..., { add: true })`; rengi eklenen ışıktır, siyah görünmez, değerler küçük tutulur (0,03-0,3).

## Adlar ve üçgen sınırları
Sınırlar "en çok"tur. Aynı anda ekranda çok bulunanlar sıkı tutulur.

| Modül | Adlar | Sınır (tek parça) |
|---|---|---|
| `crops` | `crop_<ekin>_<0..3>`; tek bitki, ekinler: wheat carrot corn strawberry sunflower lavender tulip watermelon pumpkin cabbage. Tarlaya 9 tane konur | aşama 0: 160, 1: 220, 2: 380, 3: 600 |
| `stalls` | `stall_market`, `stall_shop`, `board`, `board_note` | 6000 |
| `props` | `fence_post`, `fence_rail` (1 birim, +x yönünde), `fence_white_post`, `fence_white_rail`, `path_stone_0..3`, `flower_0..3` (yaprak kısmı beyaz, oyunda boyanır), `grass_tuft`, `mushroom_0..1`, `rock_0..2`, `cloud_0..1` | direk ve ray 200, taş 90, çiçek 130, öbek 60, mantar 500, kaya 260, bulut 500 |
| `nature` | `t_trunk`, `t_stump`, `t_sapling`; taç `t_crown<0..2>` ve aynı orijinde mevsim süsü `t_crown<i>_fruit`, `t_crown<i>_bloom`; `bush`, `plot_soil`, `plot_locked` | taç 2600, meyve 1100, çiçek 420, çalı 950, tarla 2600 |
| `house`, `player`, `hats` | `house`, `h_door`; `p_head`, `p_torso`, `p_arm`, `p_leg`, `p_basket`, `p_axe`, `p_hat_straw`; `p_hat_<ad>` | ev 55000, çiftçi toplam 16000, şapka 5000 |
| `ambient` | `a_bfly_body`, `a_bfly_wing`, `a_bird_body`, `a_bird_face`, `a_bird_legs`, `a_bird_wing`, `a_fish` | 700 |
| `nine` | `n_body`, `n_head`, `n_hat`, `n_arm` (sol, +x; sağ kol aynalanır); ifade parçaları kafanın çocuğu: `n_eye_l/r`, `n_shut_l/r`, `n_brow_l/r`, `n_mouth`, `n_mouth_h` (gülen), `_o` (şaşkın), `_sad` | toplam 9000 |
| `guests` | `g_<kimlik>_body`, `_head`, `_arm`; `_hat` (bilge ve cingil'de yok; `g_findik_hat` perçem, `g_mirnav_hat` fiyonktur), `_tail` (pamuk findik mirnav cingil); ifade parçaları `_eye_l/r`, `_shut_l/r`, `_brow_l/r`, `_mouth`, `_mouth_h`, `_mouth_o`, `_mouth_sad`, kulak `_ear_l/r` (virak ve bilge'de yok). Kimlikler: diken pamuk virak findik bilge mirnav cingil | misafir başına 7000 |
| `wear` | `w_scarf`, `w_beanie`, `w_mitten`, `w_bootie`; Nine için `w_n_scarf`, `w_n_beanie`; gövdesi farklı olanlar `w_virak_scarf`, `w_virak_beanie`, `w_findik_scarf`, `w_bilge_scarf`, `w_bilge_mitten`, `w_cingil_scarf`. Hangi kimlikte hangisi: `wear.py` içindeki `GIY` | 900 |
| `animals` | `chicken_white`, `chicken_brown`, `chicken_wing`, `chicken_wing_brown`; `cow_body_<0..5>`, `cow_head_<0..5>` (renkler `COWS` sırası), `cow_tail_<0..5>`, `cow_ear_l_<0..5>`, `cow_ear_r_<0..5>`; altısında ortak `cow_jaw`, `cow_bell`, `cow_eye`, `cow_shut` | tavuk 1700, inek toplam 8500 |
| `coop` | `coop_site`, `coop_1` … `coop_5`, `coop_yard`, `nest`, `egg` | bina 9000, bahçe 3000 |
| `barn` | `barn` | 9000 |
| `workshops` | `ws_lot`, `ws_mill`, `ws_mill_sails`, `ws_bakery`, `ws_creamery`, `ws_creamery_dasher`, `ws_jam`, `ws_jam_lid` | bina 10000 |
| `valley` | `bridge`, `bridge_broken` (dünya koordinatında), `closed_sign`, `valley_lamp`, `valley_bench`, `heart_stone`, `reeds` | köprü 5600, süs 1000 |
| `festival` | `tent` (direk, tezgâh, süsler), `tent_c1` ve `tent_c2` (kumaşın iki rengi; beyaz, oyunda festival rengine boyanır) | toplam 8000 |
| `interior` | `in_room` (duvar, zemin, bütün eşya; tek çizim), `in_glow` (ışıksız: pencere manzarası, soba ateşi, mantar lamba, ışık dizisi, evin dışındaki karanlığa inen toprak) | sahne toplamı 90 bin |
| `basement` | `ba_room`, `ba_glow`; kök basamakları `ba_<soil herd craft shore>_<0..4>` (k < seviye iken görünür), biten kök `ba_<kök>_tam`; Kalp `ba_heart` (orijini Kalbin ortası), `ba_heart_leaf`, `ba_halo`; evdeki kapak `ba_trap` (çerçeve), `ba_trap_in` (kuyu), `ba_trap_lid` (orijini menteşe) | sahne toplamı 70 bin |
| `dairy` | `da_room` (duvar, bölmeler, yemlik, eşya; tek çizim), `da_glow`, `da_isin` (toplamalı ışık huzmeleri), `da_pile` (boş bölmedeki saman; döndürülebilir) | sahne toplamı 70 bin |

Kalabalık iç mekânda her eşya ayrı nesne olmak zorunda değildir: hareket etmeyenler tek nesnede birleştirilir (daha az çizim).

`t_apples` ve `t_blossoms` eski addır: her tacın kendi meyvesi ve çiçeği varken kullanılmaz.

## Yazı düzlemleri
Boş tahtanın önünde yazıyı oyun çizer. Konum, binanın (odanın) orijinine göre; ölçek `sign()` ölçeğidir.

| Tahta | Konum | Ölçek |
|---|---|---|
| Pazar ve dükkân | (0, 3.30, .75) | .77 |
| Sipariş panosu | (0, 2.98, .20); notlar x -.74 / 0 / .74, y 1.62, z .16 | .62 |
| Mandıra (dış) | (0, 2.42, 2.36) | .8 |
| Değirmen | (1.50, .92, 2.10), yerde, kapının sağında | .6 |
| Fırın, Peynirhane, Reçelhane | (0, 2.30, 1.90), (0, 1.70, 1.40), (0, 1.98, 1.66) | .6 |
| Kapalı köprü tabelası | (0, 1.30, .06) | .55 |
| İnek adları (`da_room`) | (±4.74, 1.60, bölme z'si - 1.06), rot.x -.42, düzlem 1.25 x .47 | .9 |

## Hız sınırları
En kalabalık dış sahne: yüksek kalitede en çok 400 bin, düşük kalitede 250 bin üçgen (gölge geçişi dahil); en çok 170 çizim. Oyun dosyası sıkıştırılmış en çok 4 MB.
