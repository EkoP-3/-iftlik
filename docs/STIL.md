# Stil kılavuzu

Bu dosya "nasıl görünmeli" sorusunu sayıyla cevaplar. Teknik kurallar `docs/MODELLER.md` içindedir. Temel alınan modeller: `player.py`, `house.py`, `nature.py`; yeni işler onlarla yan yana durunca aynı elden çıkmış görünmeli.

**Üç kelime:** tombul, sıcak, elle yapılmış. Oyuncak gibi değil, **oyulmuş ve boyanmış** gibi.

**Bitti mi? testi** (her model için, sırayla):
1. *Siluet:* model tek renge boyanınca ne olduğu anlaşılıyor mu?
2. *Gri:* renk kapatılınca zeminden ve komşusundan ayrılıyor mu? (aşağıdaki L* kuralı)
3. *Telefon:* 390×844 ekranda, oyun uzaklığında 1 saniyede okunuyor mu? (`npm run look -- summer mobile yer=...`)
4. *Komşu:* `player` ve `house` yanında durunca ölçüsü, yuvarlaklığı ve ton sayısı aynı mı?

## 1. Ekranda ne okunur
Oyun uzaklığında (17 birim, 40° açı) **telefonda 1 birim ≈ 68 piksel**, 720 piksellik bilgisayar ekranında ≈ 58 piksel. Yatay yüzeyler derinlik yönünde ×0,7 basık görünür. Oyuncu ≈ 92 piksel, tavuk ≈ 35 piksel, bir ekin ≈ 40–70 pikseldir.

| Biçim | Ölçü (birim) | Telefonda | İşi |
|---|---|---|---|
| Büyük | 0,5 ve üstü | 34 px + | siluet: nesneyi bu tek başına anlatır |
| Orta | 0,12 – 0,5 | 8 – 34 px | anlam: kapı, pencere, kiremit, yaprak, göz |
| Küçük | 0,05 – 0,12 | 3 – 8 px | tat: çivi, düğme, dikiş, benek |
| Boşa giden | 0,04 altı | 2 px ve altı | yalnız **portrede görünen yüzde** kullanılır, başka yerde yapma |

- Yüzeyin kabaca %60'ı büyük, %30'u orta, %10'u küçük biçimdir. Küçükler **eşit dağıtılmaz**: ayrıntının %70'i yüzeyin %30'unda toplanır [1]. Binada bu yer kapı ve çevresidir (yerden 0–2,2 birim); çatı ve arka duvar dinlenme alanıdır.
- Dinlenme alanı boş demek değildir: içinde 3–7 orta boy biçim (benek, kiremit sırası, tek pencere) ve bir renk geçişi olur. 1,5 × 1,5 birimden büyük, tek renk, düz yüzey **yasak**.
- Fazla ayrıntı oyuncuyu yorar, eksik ayrıntı da "bitmemiş" görünür; ağaç ve çimen sade ve simgesel, oyuncunun yakından baktığı şeyler (ekin, hayvan, eşya) ayrıntılı olur [2].

## 2. Oran ve siluet
- **Kalınlaştır:** gerçek hayattaki inceliği 2–3 katına çıkar. En ince taşıyıcı parça 0,09 birim (6 px): çit direği 0,16–0,2, tezgâh direği 0,16–0,2, tabela tahtası 0,08, kulp ve ip 0,05–0,06.
- **Boyunu kıs, eni büyüt:** bina gövdesi yüksekliği genişliğin 0,7–0,9 katı; çatı bina genişliğinin 1,25–1,5 katı ve toplam yüksekliğin %45–60'ı (mantar ev böyle). Kapı oyuncunun 1,1–1,2 katı yüksek, kapı kolu avuç kadar.
- **Düz çizgi yok:** 0,6 birimden uzun her kenar eğrilir ya da yatırılır (uzunluğun %2–4'ü kadar yay; `tube` ile üç nokta ya da `wobble(o, .01–.02)`). Silindir yerine konik: üst uç alttan %10–25 dar ya da ortası şişkin.
- **Eşitlik yok:** aynı parçadan yan yana 3 tane varsa boyları %10–20, dönüşleri 3–8°, tonları %6–8 değişir. İkiye bölünen yüzey 70/30 bölünür, 50/50 değil.
- **Bir imza:** her nesnenin uzaktan tanınan tek abartılı özelliği vardır, diğer her şey ona yer açar: evin beneği, değirmenin kanadı, fırının somun çatısı, kümesin koca yumurtası, kirpinin dikeni, baykuşun gözü.
- **Yuvarlaklık:** dış siluette 90° köşe yok. Pah: küçük parça 0,03, tahta 0,02–0,03, duvar ve kasa 0,06–0,15, bina köşesi 0,2–0,4. Dönel gövde dış silueti büyükse en az 28 dilim, küçükse 12–16. Siluette **sayılabilen kenar (çokgen) görünmemeli**.
- **Tepeden bak:** kamera 45° yukarıdadır, oyuncunun en çok gördüğü yüz **çatı ve tepedir**. Önce onu tasarla.

### Karakter oranları
| | Boy (kafa sayısı) | Kafa eni : gövde eni | Not |
|---|---|---|---|
| Oyuncu (var) | 2,4 | 1,25 : 1 | değişmez, ölçü birimi budur |
| Nane Nine | 2,1 – 2,2 | 1,1 : 1 | çan etek; tabanı en geniş yeri, mantar şapka kafanın 1,45 katı |
| Misafirler | 1,9 – 2,1 | 1,15 – 1,3 : 1 | armut gövde, kısa kol, kocaman ayak; boyun yok |
| İnek | gövde 1 : kafa 0,5 (boy) | kafa gövde eninin %75'i | bacak gövde yüksekliğinin %35'i, kalın ve kısa |
| Tavuk | tek kütle | kafa ile gövde kaynaşık | damla silueti: göğüs dolgun, kuyruk yukarı kalkık, ibik kafanın üçte biri |

Büyük kafa, yüksek alın, iri göz, küçük burun ve ağız "sevimli" algısını deneyle ölçülmüş biçimde artırır [3]; bu yüzden kafa ve gözde cimrilik yok, burun ve ağız hep küçük.

## 3. Renk
Model rengi köşe rengidir ve oyunda **yazdığın renge çok yakın görünür** (0x8FD16A çim, güneşte #8AC762 ölçüldü). Kutudan çıkmış ham renk (S %85+) kullanma.

### Zemin ve doğa
| | İlkbahar | Yaz | Sonbahar | Kış |
|---|---|---|---|---|
| Çim | 95DC6E | 8FD16A | B9C95E | E9F3F2 |
| Taç (`src/world/trees.ts`, `foliage`) | 7FD36A 6CC65A FFB8D2 | 63C25A 52B04F 78D16A | FF9A3C E8693A FFC34D | 4F9A6A 5AA878 + kar |
| Çiçek | FF9EC7 FFFFFF FFD45C C9A7FF | aynı + FF7B7B | FF9A3C FFD45C C0503A | beyaz ve buz mavisi; **kırmızı nokta yok** (karda leke gibi) |

Sabitler: toprak 9C6640, sürülmüş çukur 7A4C2F, patika ve kum F3E2B8 / F0D9A8, su 7FD8EA.

### Malzeme (açık / orta / koyu)
| Malzeme | Açık | Orta | Koyu | Kullanım |
|---|---|---|---|---|
| Ahşap | E0A068 | B97C4B | 8A5636 | açık: üst yüz, tezgâh · orta: tahta · koyu: direk, kiriş |
| Demir | – | 6B4A3A | 54382C | menteşe, çivi, fener (soğuk gri değil) |
| Taş | E3D6C2 | D8CBB8 | B7A896 | temel, kemer, baca |
| Sıva | FFF6E6 | FFF0D8 | E2C79A | gövde üstü · gövde · yere yakın kirlenme |
| Yaprak (boyanmayan) | 8ED977 | 5CB452 | 3F8F4A | sarmaşık, çalı, ekin |
| Altın süs | FFE08A | FFC93C | E0A52E | kapı kolu, çan, yıldız; model başına en çok 3 yerde |
| Cam (sıcak) | FFF3C4 | FFD97A | – | **bütün pencereler sıcak sarı**: içeride biri var hissi |

### Her binanın kendi çatı rengi
Yukarıdan bakınca bina çatısından tanınır. Bugün ev, ahır, değirmen, reçelhane ve pazar kırmızı; ayrılmıyorlar.

| Bina | Çatı (açık / orta) | Gövde |
|---|---|---|
| Mantar ev (var) | FF8A5E / F4574F | sıva |
| Ahır (mandıra) | 8FA6B8 / 7E92A3 arduvaz + krem mahya | **kırmızı duvar** D9534A, krem pervaz |
| Kümes | FF9BB5 / F58FAE pembe | FFE7B3 tereyağı |
| Değirmen | A77BC4 / 9C6FA8 mürdüm | sıva + taş |
| Fırın | E9B06A / C9854F kızarmış somun | F0A070 tuğla |
| Peynirhane | 6FB7E8 / 4F94D6 mavi | FDF9F0 |
| Reçelhane | F0384F / C93B4B çilek + yeşil yaprak yaka | FFC9D4 |
| Pazar tentesi | FF6B6B + FFF6E6 şerit | orta ahşap |
| Dükkân tentesi | 5AA8FF + FFF6E6 şerit | orta ahşap |

### Ekinler (olgun hâl)
Buğday F2C14E, başak ucu FFE08A · havuç FF8A2B, yaprak 5CB452 · mısır FFD93B, kabuk 8ED977 · çilek F0384F, çekirdek FFE08A · ay çiçeği FFC52E, göbek 8A5636 · lavanta A98BE0, uç C9A7FF · lale FF6B8F ve FFC4DC · karpuz 3F9A4C, şerit 8ED977 · balkabağı F58A2C, sap 5C9A3A · lahana A9DCB0, iç E8F7E0. Olgunlaşmamış aşamada meyve rengi **görünmez** (yalnız yeşil): oyuncu olgunu renkten anlar.

### Ten, saç, yüz
Ten FFD9B8 (oyuncu), FFD9BD (Nine) · yanak FF9A8F · burun FFB394 · göz 3A2430 (siyah değil) · ağız A8453F · oyuncu saçı 8A4F2C, parıltı C9834D · Nine saçı F4F1F6, gölgesi D8CFE6.

### Değer (açıklık) kuralları
- **Zemin L\* 78'dir** (kışın 95). Odak nesnesinin en büyük kütlesi zeminden **en az 15 L\*** ya da **en az 60° renk tonu** ayrılmalı; ikisi birden olursa daha iyi. Yeşil zemine yeşil büyük kütle konmaz (yaz festival çadırı istisna değildir: şeritlerle bölünür, çimle L\* farkı açılır).
- Bir nesnede **3 değer** olur: açık (L\* 80+), orta (55–75), koyu (30–50). Koyu alan %10–20'yi geçmez. L\* 28'in altı yalnız göz, ağız içi ve kapı boşluğu.
- **Yukarısı aydınlık:** tepe ×1,05–1,10, dip ×0,82–0,90 (`shade`). Karakterde de aynısı: en açık ve en doygun bölge yüz ve göğüs, en sakin bölge bacak [4].
- Doygunluk payı: %70 sakin (S 15–55), %25 canlı (S 55–70), %5 vurgu (S 70–80). Bir nesnede en çok 3 ana renk + 1 vurgu.
- Gölge **siyaha değil sıcak mora** kayar (`ao(tint=(.55,.38,.42))`, yaprakta `(.45,.60,.62)`); ışık sarıya kayar.

Zor durumlar: Fındık (L\*52, kahve) ve Bilge (L\*54) kahverengi zeminde kaybolur, göğüsleri en az L\*82 olmalı ve aksesuarları canlı kalmalı; Vırak (L\*79, yeşil) çimde kaybolur, karnı ve silindir şapkası onu ayırır.

## 4. Yüz
Yüz oyunun en değerli 30 pikselidir; portrede de yakından görünür.
- **Göz:** yüksekliği kafa yüksekliğinin %18–22'si (misafirlerde %20–24), eni boyunun %70–75'i. Merkezi kafanın **ortasında ya da biraz altında** (çeneden %42–50). İki göz arası, merkezden merkeze, kafa eninin %34–40'ı. Koyu oval 3A2430, üstte büyük (gözün %35'i), altta çapraz küçük (%18) iki beyaz ışık. Işıklar iki gözde **aynı yöne** bakar.
- Telefonda göz en az 9 × 12 px olmalı: kafası 0,7 birim olan misafirde göz boyu **en az 0,16 birim** (bugün 0,12).
- **Yanak:** her karakterde vardır, boyanır (küre eklenmez), gözün dış altında, kafa eninin %18–22'si, kenarı erir.
- **Ağız:** küçük gülümseme, genişliği göz aralığının %30–35'i, uçları yukarı. Burun hayvanda ağızlığın tepesinde küçük üçgenimsi yastık, üst yüzünde tek ışık.
- **Ağızlık** (kirpi, tavşan, ayı, kedi): kafa eninin %40–50'si, öne çıkıntısı kafa derinliğinin %12–18'i; açık renk, kafaya `fuse` ile kaynaşır, top gibi yapıştırılmaz.
- **Kaş** duygu verir: Nine yumuşak ve düşük, Vırak tek kaşı kalkık, Bilge kalın ve püsküllü.
- Kafa yüzü öne 5–8° kalkık durur: 45° yukarıdaki kameraya göz görünsün. Şapka siperi gözü örtmez (alın payı ≥ kafa yüksekliğinin %15'i).

### Karakter başına imza (tek bakışta tanıma)
Konuşma portreleri `src/data/guests.ts` içindeki `look` renklerinden çizilir; 3D model aynı ana renkleri ve aynı aksesuarı kullanır ki portreyle figür aynı kişi olsun.

| | Siluet | Yüz | Renk payı |
|---|---|---|---|
| Nane Nine | mantar şapka + çan etek + arkada topuz | kapalı gülen göz, yuvarlak gözlük | mor elbise, krem önlük, yeşil şal |
| Postacı Diken | **önden de görünen** diken tacı (kafa çevresinde 2–3 sıra kalın, uçları açık diken), omuz çantası | sivri küçük burun | kahve diken, krem yüz, mavi kasket |
| Pamuk Teyze | uzun, biri kırık kulak; puf kuyruk; önlük | yarım kapalı tatlı göz | beyaz + pembe |
| Gezgin Vırak | geniş ağız, tepede iki göz, silindir şapka, sırt torbası | koca gülümseme | yeşil + mor |
| Oduncu Fındık | en iri gövde, geniş omuz, atkı, belinde balta | küçük göz, büyük burun yastığı | sıcak kahve + kırmızı |
| Bilge Baykuş | yumurta gövde, kaş tüyleri, kanat kollar, kitap | gözü çevreleyen iki açık disk, gözlük | kahve + altın |
| Mırnav | üçgen kulak, uzun kıvrık kuyruk, fiyonk | badem göz, ω ağız, üçer bıyık | turuncu + krem göğüs + koyu şerit |
| Çıngıl (tüccar) | rakun: halkalı puf kuyruk, boyundan büyük sırt çantası, boynunda çıngırak | koyu göz maskesi, geniş sırıtma | gri (9AA4B0) + sarı atkı (FFC43D) |

### Hayvan dokusu
- Tüy **tek tek yapılmaz**; kütlenin kenarında 3–6 büyük tutam (0,08–0,15 birim) ve renkte yumuşak geçiş yeter. Benek `blend` ile boyanır, kenarı yumuşak ama net; köşeli yama yapılmaz.
- Ayak ve pati büyük, yuvarlak ve yere basık; tabanında temas gölgesi. Hayvanın ağırlığı görünmeli: karın aşağı sarkar, göğüs öne çıkar.

## 5. Malzeme işleme
- **Ahşap:** tahta eni 0,12–0,30, araları 0,012–0,03 koyu çizgi, her tahtanın tonu ±%6–8 ve boyu ±%5 farklı. Uçlar hizalı değil (0,03–0,08 taşar). 2–3 tahtada bir çivi (0,03) ya da budak. Doku çizgisi oyunun ahşap yüzeyinden gelir, modele çizme.
- **Kiremit:** alttan üste 4–7 sıra, kiremit eni 0,3–0,5, her sıra yarım kayık, alt kenarı 0,06–0,10 kalın ve yuvarlak. 8–12 kiremitte bir tane ±%8 farklı ton; bir iki tanesi hafif kaymış. Saçak ucu dalgalı. Mahya ayrı, açık renk ve 0,2 kalın.
- **Taş:** `stone()` (üs 0,72) ile yastık gibi; büyüklükleri 0,12–0,30 arası karışık, ton ±%10; büyükler altta. Yere basan taş %25–35 gömülü, çevresinde çimene geçiş.
- **Kumaş:** en az 0,05 kalın, iki tutunma noktası arasında açıklığın %5–8'i kadar sarkar, kenarı fistolu (yarım daire eni 0,35–0,45). Şerit sayısı 5–7. Dikiş: açık renk, 0,02–0,03 boru; yalnız karakterde.
- **Yaprak taçlar:** yaprak dik kenarlı parıltı değil **tek yumuşak kütle** görünmeli (bkz. §7). Taçta 3 ton: üstte sarıya kayan açık küme, ortada ana renk, altta maviye kayan koyu.
- **Cam ve metal:** parlak malzeme yok; cam üstünde tek açık geçiş, metal üst kenarda açık çizgi.
- **Duman, bulut, köpük:** saydam küre zinciri değil, kaynaşmış **mat krem kütle** (FFF6E6), alt yüzü hafif lavanta E6DCEE; küçülerek kaybolur.

## 6. Köşe rengi, kenar ve temas
- Renk geçişi köşeye yazılır: geçiş isteyen yüzeyde köşe aralığı en çok 0,25 birim, yoksa basamak görünür.
- Yere değen her modelin alt %15–25'i toprağa/çime döner: `blend(o, 0xE2C79A ya da 0x86B257, ...)` en çok %55.
- `ao`: bina dist 1,3 güç 0,7 · eşya 0,5 / 0,55 · karakter 0,3–0,5 / 0,45. Saçak altı, kapı içi, çene altı, kol altı belirgin koyulaşmalı: gölge parçaları **birbirine bağlar**.
- Karakter ve hayvanda 1,25 px kontur oyunda eklenir; iki parça iç içe girerse kontur çirkin keser. Birleşen etleri `fuse` et, ayrı eşyayı (kemer, çanta) en az 0,01 dışarı al.
- Yerde duran her küçük eşyanın (kova, sandık, saksı, çiçek öbeği) altında bir şey olur: ot, taş, saman ya da gölgeli taban. Boşlukta tek başına durmaz; **2–3'lü küme** yapılır (büyük + orta + küçük).

## 7. Var olan Blender modellerinde eksik gördüklerim
1. **Ağaç taçları** (`nature.py`): yaprakların her biri kendi yönünde gölgelendiği için kırık cam gibi parlıyor ve ekrandaki en keskin şey ağaç oluyor. Çözüm denendi ve oyunda çalıştı: yaprak köşelerine çekirdek kütlenin normalini ver (yaprak kartlarında yaygın yöntem [5]). `crown` içinde `join` öncesi çekirdeğin kopyası alınır, `finish`'ten **sonra** uygulanır:
   ```python
   def soft_normals(o, core, mix=.85):          # lib.py'ye eklenecek
       from mathutils.kdtree import KDTree
       vs = core.data.vertices; kd = KDTree(len(vs))
       for i, v in enumerate(vs): kd.insert(v.co, i)
       kd.balance(); ns = [v.normal.copy() for v in vs]
       o['soft'] = [c for v in o.data.vertices for c in (ns[kd.find(v.co)[1]] * mix + v.normal * (1 - mix)).normalized()]
   # export() ve preview() içinde finish(o) satırından sonra:
   if 'soft' in o: o.data.normals_split_custom_set_from_vertices([tuple(n) for n in np.array(o['soft']).reshape(-1, 3)])
   ```
   Yanında: yaprak tonu farkını yarıya indir (bugün 0,80–1,14), taçları 3 farklı siluete ayır (yuvarlak, basık-geniş, iki katlı); tepede sarıya kayan açık küme.
2. **Mantar evin arkası:** çatı penceresinin kubbesi arkadan ve yukarıdan "yapışmış kırmızı top" gibi (`summer-desktop-ahir`, `-kumes`). Kubbeye arkadan da görünen 3–4 benek ve ana şapkaya geçişte yaka (krem halka) gerekir.
3. **Çiçekler** (`house.py` çiçeklikleri iyi): 0,08 yarıçaplı çiçek telefonda 5 px. Ön plandakiler 0,11–0,13 olsun, sayısı azalsın.
4. **Üçgen bütçesi:** bugün telefon ekranında, `gfx=high` ile kümes, pazar ve misafir noktalarında 532–585 bin üçgen ölçüldü; hedef 400 bin. Yeni modeller sınırın altında kalmalı, ev ve taçlar da hafiflemeli.

## 8. Yapma (bugünkü görüntülerden)
| Görüntü | Sorun | Doğrusu |
|---|---|---|
| `cadir` | Yeşil çimende düz yeşil 8 köşeli koni: ne olduğu anlaşılmıyor | iki renk şerit, sarkan kumaş, dalgalı etek, açık giriş |
| `ahir`, `kopru` | Çatı tek parça dev plaka, kırmızı üstüne kırmızı | kiremit sıraları, arduvaz renk, saçak kalınlığı |
| `kumes` | Yan kutular siyah delikli göz ya da tekerlek gibi; aynı yerde 6 canlı renk | delik sıcak sarı, 3 ana renk, tek büyük yumurta imzası |
| `kumes` çiti | Beyaz çubuklar üst üste binip testere gibi | kalın, seyrek, iki kuşaklı; uçları yuvarlak |
| `degirmen` | Kanatlar gövdeden ince, pervane gibi; kapı eğri yapışmış | kalın çıtalı kumaş kanat, gövdeye oturan kapı |
| `tarla` | Mısır iğne gibi, çilek yeşil çokgen kubbe, karpuz kaplumbağa gibi | bitki başına bir imza; yaprak kalın ve kıvrık, meyve büyük (0,2+) |
| `tarla`, her yer | Çiçekler konfeti gibi rastgele nokta | 3–5'li öbek, yaprağı belli, yol ve duvar dibinde |
| `misafir` | Kirpi, dikeni görünmediği için ayıcık sanılıyor; kahve üstüne kahve yüz | §4 imza tablosu, açık yüz maskesi |
| `evarkasi` | Duman, içi görünen saydam küre zinciri | mat, kaynaşık, küçülen bulut |
| `pazar`, `dukkan` | Tabela yazısı tezgâhtan büyük ve havada; tente ince | tabela tentenin altında, tahtası modele ait, eni tezgâhın %55'i |
| her yer (patika) | Eşit aralıklı, eşit boy, havada duran diskler | boy ±%30, %30 gömülü, arada çakıl ve ot |
| `ic-basement` | Duvarlar yan yana dizilmiş sosis; zemin köşeli çokgen; basamaklar havada | kök kıvrımları, taş örgü, yuvarlak halı ışığı, ipli merdiven |
| `ic-dairy` | Yan duvarlar boşlukta yatık levha; inek benekleri köşeli | duvar kalınlığı ve kiriş, boyalı benek |
| `winter` | Karda kırmızı-mavi noktalar leke gibi; yağan kar kare | kış çiçeği yok ya da kardelen öbeği; kar tanesi yuvarlak |

Ayrıca: saf siyah ya da saf beyaz büyük yüzey, aynı modelin döndürülmeden tekrarı, birbirine değmeyen (havada duran) parça, başka oyunları çağrıştıran karakter ya da eşya.

## Kaynaklar
Sayfaların tamamı bu ortamdan açılamadı (ağ izni yok); aşağıdakiler arama sonuçlarında özetlenen kısımlara dayanır. Sayısal oranların kaynağı belirtilmeyenleri bizim oyunumuzda yapılan ölçüm ve seçimdir.
1. Ayrıntının %70'i alanın %30'unda: [80.lv, Environment Design](https://80.lv/articles/environment-design-modularity-color-composition); 70/30 bölme ve büyük/orta/küçük biçim: [N. Blevins](http://www.neilblevins.com/cg_education/primary_secondary_and_tertiary_shapes/primary_secondary_and_tertiary_shapes.htm)
2. Animal Crossing: New Horizons sanat yönetmeninin CEDEC 2020 konuşması; ayrıntı nesnenin oyundaki işine göre verilir, kalabalık ekran oyuncuyu edilgen yapar: [VGC](https://www.videogameschronicle.com/news/animal-crossings-developers-say-the-series-must-continue-to-evolve/), [Famitsu](https://www.famitsu.com/news/202009/05205296.html)
3. Glocker ve ark. 2009, bebek şeması deneyi: [Penn](https://repository.upenn.edu/entities/publication/2bfa14b1-140d-43bc-94ac-6dbffa99194a)
4. Değer geçişi ayaktan başa açılır, doygunluk yukarı artar, gri testi: [Valve, Dota 2 Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935)
5. Yaprak kartlarında normal aktarma: [Polycount](https://polycount.com/discussion/209623/smooth-foliage-like-in-breath-of-the-wild-europa-by-helder-pinto-mini-tutorial)
- Oyunsuluk için abartılı biçim ve "meyvemsi" renk seçimi: [Coral Island sanat yönetmeni](https://blog.stairwaygames.com/post/swag-crew-damas-nawanda-co-art-director)
- Kafa boyun üçte biri ile yarısı arasında: [Chibi](https://en.wikipedia.org/wiki/Chibi_(style)); renk tonu kaydırarak gölge: [GDQuest / Construct](https://www.construct.net/en/tutorials/game-art-hue-shifting-965)
