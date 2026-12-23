# Görsel varlıklar ve kaynakları

Bu dosya oyunda kullanılan, yapay zekâ ile üretilmiş görselleri ve nasıl işlendiklerini kaydeder.

| Dosya | Ne | Kaynak | İşlem |
|---|---|---|---|
| `src/assets/start.webp` | Açılış ekranı ada çizimi | Higgsfield, `nano_banana_3`, iş `74674ea6-4f10-44bf-993a-17fb4b1611fa` | 1530×2720 → 900×1600 WebP |
| `src/assets/tex/grass.jpg` | Çimen ayrıntı haritası | Higgsfield, `nano_banana_3`, iş `36aa0d84-ea54-4fde-973d-29fea5c4166b` | Dikişsiz yapıldı, griye çevrildi, ortalama 1'e normalize, 512² |
| `src/assets/tex/soil.jpg` | Toprak ayrıntı haritası | Higgsfield, `nano_banana_3`, iş `84f0bb87-64dc-4519-b5de-26ca810957c4` | Aynı işlem |
| `src/assets/tex/stone.jpg` | Taş yol ayrıntı haritası | Higgsfield, `nano_banana_3`, iş `4ae60d38-7611-4c45-a0ea-0b5e26b3c22f` | Aynı işlem |
| `src/assets/tex/wood.jpg` | Tahta ayrıntı haritası | Higgsfield, `nano_banana_3`, iş `d3f3449a-06dc-4747-be93-fb60bdad3715` | Aynı işlem |
| `src/assets/tex/sand.jpg` | Kum ayrıntı haritası | Higgsfield, `nano_banana_3`, iş `36d74ca2-ee36-4316-9ecb-76532c886a91` | Aynı işlem |
| `public/icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, `favicon-32.png` | Uygulama ikonu (mantar ev) | Higgsfield, `nano_banana_3`, iş `fb2c25f6-f4c2-456c-ba29-96296bad52be` | 2048² → 512/192/180/32 |

- Hepsi Aralık 2026'da üretildi; toplam yaklaşık 5,25 Higgsfield kredisi harcandı.
- Hiçbir görselde yazı, logo veya başka bir oyundan alınmış karakter yok.
- Mağaza başvurularında (ör. Google Play) "yapay zekâ ile üretilmiş içerik" sorusu bu dosyaya göre yanıtlanır.
- `src/assets/models/*.glb`: Blender 5.3 ile bu proje için sıfırdan yapıldı. Kaynağı `tools/blender/*.py` betikleridir; betikleri yapay zekâ kod yardımcısı yazdı. Hazır model paketi ya da 3D model üreten bir servisin çıktısı içermez. Mağaza başvurusunda bunlar da "yapay zekâ yardımıyla üretilmiş içerik" olarak belirtilmelidir.
- `src/assets/koyluler/*.webp` (sipariş panosundaki 8 köylü, 288×288, toplam yaklaşık 90 KB): aynı yöntemle modellendi (`tools/blender/villagers.py`), oyunun kendi portre stüdyosunda çekildi (`npm run koyluler`, `tools/portreler`). Görsel üreten bir servis kullanılmadı; model betiği yukarıdakiler gibi yapay zekâ yardımıyla yazıldı.
- Oyundaki karakter portreleri ayrı görsel değildir: oyun açılırken aynı 3D modellerden çekilir (`src/render/portrait.ts`).
- Geriye kalan küçük parçalar (duman, ışık, bulut, su, çimen, sepetteki ürünler, balon simgeleri) kodla çizilir.
