# Denetim

Oyunun yeni bir oyuncu gözüyle baştan sona denetimi: takılan, saçma, sıkıcı ya da anlaşılmayan yerler.
Durum: **düzeltildi** (kod + test bu dalda), **öneri** (karar ister), **görsel** (model / ışık / dünya sorumlusuna).

Önem: **A** oyunu kilitler ya da yanlış söyler, **B** oyuncuyu şaşırtır ya da bekletir, **C** cila.

## 1. İlerleme

Benzetim: `npx vitest run --config tests/sim/vitest.config.ts` (yarım dakika, tablo `build/sim/ilerleme.txt`).
Dört oyuncu tipi, seviye 1'den 40'a, gerçek yürüme ve okuma süreleriyle. Bağımsız bir hakem (`tests/sim/oracle.ts`) her rica,
sipariş ve ikramın o an yapılabildiğini denetler. Kısa hâli her `npm test`te çalışır (`tests/unit/ilerleme.test.ts`).

| Oyuncu | Seviye 40 | Oynanan süre | Son altın | Kazanılan / harcanan elmas |
| --- | --- | --- | --- | --- |
| Düzenli (günde 3 oturum) | 11. gün | 11 saat | ~630 bin | 510 / 7 |
| Maraton (günde 3 saat) | 5. gün | 14 saat | ~750 bin | 475 / 7 |
| Dalgın (her şeyi alır, tek düğmeyle satar) | 28–34. gün | 11–14 saat | ~260 bin | 540 / 7 |
| Yalnız Nine (sipariş ve misafir ricası dışında bir şey yapmaz) | 75. gün | 37 saat | ~715 bin | 665 / 7 |

| Önem | Bulgu | Nerede | Durum |
| --- | --- | --- | --- |
| A | **Oyun ilk dakikada kilitlenebiliyordu.** Büyük Sepet'in ilk fiyatı tam başlangıç altını kadar (20) ve dükkân balonu oyuncuyu ilk andan çağırıyordu. Alan oyuncunun tohum parası, satacak ürünü, kazanma yolu kalmıyordu. | `rules.seedCost`, `main.ts` | Düzeltildi: bir buğday tohumluk altını kalmayana buğday bedava; dükkân balonu ilk ricadan sonra çıkar. |
| A | **Görevden önce yapılan iş sayılmıyordu** (un, ekmek, peynir, reçel, ay çiçeği, lavanta, ilk sipariş, ilk ikram): "zaten yaptım" denen iş yeniden isteniyordu. | `quests.ts` `total`, `game.goalProgress` | Düzeltildi: hikâye görevleri oyunun başından beri yapılanı sayar; bütün hikâye görevlerini dolaşan test var. |
| A | **"Hepsini sat" ricanın ürününü de satıyordu.** Dalgın oyuncu aynı yumurtayı defalarca topluyordu; benzetimde seviye 40, 48–87 günden 28–34 güne indi. | `game.promised`, pazar, çanta | Düzeltildi: ricalara ayrılan ürün işaretlenir, düğme "Fazlasını sat" olur; seçerek satmak serbest. |
| B | Haftalık şenlik düşük seviyede açılırsa liste kısa kalıyor, 80 puanlık sandık o hafta açılamıyordu; Defter'de alınamayan ödül için kırmızı nokta yanıyordu. | `meta.week`, `pendingRewards` | Düzeltildi; eski kayıttaki kısa liste tamamlanır. |
| B | Rica ve siparişler, kümes / inek yokken yumurtalı ya da sütlü atölye ürünü isteyebiliyordu. | `game.availableGoods` | Düzeltildi. |
| B | Vırak'ın süreli kazanç ricası her seferinde büyüyor, süre sabit kalıyordu: bir gün imkânsız olacaktı. | `guests.ts` | Düzeltildi (20. ricadan sonra büyümez). |
| B | Dükkân balonu ve rehber oku, seviyesi yetmeyen güçlendirme için de "alabilirsin" diyordu. | `rules.cheapestUpgrade` | Düzeltildi. |
| A | **Altın 9. seviyeden sonra anlamını yitiriyor.** Oyundaki bütün alınabilir şeylerin toplamı ~32 bin altın; düzenli oyuncu bunu 14. seviyede geçiyor, 40'ta 630 bini oluyor. Ricaların altın ödülü de o yüzden bir şey hissettirmiyor. | denge | **Öneri:** altın harcatan kalıcı bir hedef (çiftlik süsleri, evin odaları, tarlaya çit / yol, ada genişletme). Fiyat 15–40. seviyeler arasında 5 bin → 60 bin. Denge değişikliği olduğu için yapılmadı. |
| B | **Elmasın harcanacak yeri yok:** 40 seviyede 500'den fazla kazanılıyor, 7'si kümese harcanıyor; geri kalanı yalnız "Hızlandır" (1 elmas). | denge | **Öneri:** elmasla alınan süs, şapka, ek sipariş yeri ya da mevsim dışı tohum. |
| C | İlk altı seviye 1–4 dakikada geçiyor (3. ve 5. seviye ~1 dakika), sonrakiler 10–40 dakika. | denge | **Öneri:** 3. ve 5. seviyeye birer rica daha; şimdilik dokunulmadı. |
| C | 24. seviyeden sonra darboğaz altın değil **odun**: atölye 25–45 odun ister, sipariş ve ikramlar da odun yer. Altını çok oyuncu odun bekler. | denge | **Öneri:** Fındık'ın yardımı ya da tüccarda altınla odun. |

## 2. Ekran

Denetim aracı: `npm run build && npm run ekran` (dört ekran: 390×844 çentikli, 360×640, yatay 844×390 çentikli, 1280×720; 65'er sahne).
Her sahnenin görüntüsünü `build/ekran/` altına koyar ve kendisi ölçer: ekrandan taşma, kesik yazı, 44 pikselden küçük dokunma alanı,
11,5 pikselden küçük yazı, birbirine binen parçalar, karakteri örten düğme. Başta ekran başına 570–790 bulgu vardı; şimdi dört
ekranda toplam 4 (birkaç saniyelik bildirimin bir balona değmesi).

| Önem | Bulgu | Durum |
| --- | --- | --- |
| A | Mobilde bildirimler görev kartlarının üstüne biniyor, ikisi de okunmuyordu. | Düzeltildi: bildirimler görevlerin altında başlar; yatayda sağındaki boşlukta durur. |
| A | Dört–yedi görev kartı ekranın solunu dolduruyordu. | Düzeltildi: telefonda tek tam kart (sıradaki iş) + kişilerin yuvarlak resimleri (halka = ilerleme, hediye = hazır, saat = süreli). Yuvarlağa dokununca o rica büyür ve yön oku onu gösterir. |
| A | Konuşma kutusu ve eylem düğmeleri karakterin üstünü örtüyordu. | Düzeltildi: düğmeler karakterden ve göstergeden kaçan en iyi yeri seçer; konuşurken kamera iki kişiyi kutunun üstünde tutar. |
| B | Tarla / ağaç balonları göstergelerin altına girip karışıyordu. | Düzeltildi: göstergenin altına giren balon gizlenir. |
| B | Altı–sekiz tohumlu ekim şeridi küçük telefonda tek tohum gösteriyordu. | Düzeltildi: şerit iki gösterge arasına sığar, sığmıyorsa karakterin altına tam genişlikte iner. |
| B | 44 pikselin altında 20'den çok dokunma alanı (sepet, anahtar, sekmeler, "Bırak", "Değiştir", şapkalar) ve 8–10 piksellik yazılar. | Düzeltildi. |
| B | Yeşil / kırmızı / altın düğmelerde beyaz yazının kontrastı düşüktü. | Düzeltildi. |
| B | Yatayda paneller, başlangıç ekranı ve seviye kartı ekrana sığmıyor, çentiğin altına giriyordu. | Düzeltildi. |
| B | Sipariş, sandık ve şenlik süreleri "108sa 27dk" diye yazıyordu. | Düzeltildi: "4 gün 12sa". |
| B | İlk görevlerde ne kadar bekleneceği belli değildi ("biraz bekle"); "40 altın kazan" görevinde hiç ipucu yoktu; tarlalar boşken ok büyüyen tarlayı gösteriyordu. | Düzeltildi: "Buğday büyüyor · 12sn sonra hasat et", "Kırmızı tenteli pazara git", ekili olan yetmeyecekse boş tarla gösterilir. |
| A | Asıl kayıtta da görünen anahtar (admin) düğmesi ve Nine'nin "Yarına atla (test)" seçeneği oyunun gerçeğini bozuyordu; `?slot=main&reset` adresi asıl kaydı silebiliyordu. | Düzeltildi (kullanıcı kararı): test araçları yalnız Test kaydında. Asıl kayıtta daha önce zorlanmış mevsim, festival ya da garantili nadir eşya ayarı açılışta takvime döner; ilerlemeye dokunulmaz. |
| B | Yatayda konuşma kutusu göstergelerin üstüne biniyordu. | Düzeltildi: kısa ekranda konuşurken göstergeler çekilir. |

## 3. Metinler

Bütün konuşma satırları `tests/unit/metin.test.ts` içinde dolaşılır (noktalama, uzunluk, ek, "söylenen ile olan"). Karakter sesleri
tek yerde: `src/data/voices.ts` (selam, teşekkür, hediye, "sonra", dinlenme, günlük armağan).

| Önem | Bulgu | Durum |
| --- | --- | --- |
| A | Un ve fırın hikâyesi kendiyle çelişiyordu: değirmen kurulmadan "değirmenden un" isteniyor, fırın yokken Nine "fırına verdim" diyordu. | Düzeltildi: el değirmeni → bazlama → soba → değirmen ve fırın sırası. |
| A | "Taktım, yakıştı" denip görüntünün değişmediği üç yer: aynı örgü ikinci kez gidince, 3. kalpte şapka seçilmeden önce, yalnız Nine'de tanımlı giysi satırları. | Düzeltildi: ricalar önce o örgüyü giymeyen kişiyi seçer; hepsi giyiyorsa "bir tane daha, yedeği olur" denir. |
| B | Mevsim yazıları gerçek takvimle uyuşmuyordu ("kış geliyor" yazın da söyleniyordu). | Düzeltildi: ricalar mevsimden bağımsız, mevsim yazıları yalnız mevsim kartında. |
| B | Altı karakter aynı cümlelerle konuşuyordu ("Vay, … getirmişsin!", "Tamam, acele yok", "Seni görmek ne güzel"). | Düzeltildi: her birinin kendi satırları var; testi iki karakterin aynı satırı kullanmasını engeller. |
| B | İki ayrı "gezgin tüccar" vardı: Gezgin Vırak ve Gezgin Çıngıl. | Düzeltildi: "Tüccar Çıngıl". |
| B | Mantar evde oturan Nine, Pamuk ve Bilge birbirine hediye yollarken "dizlerim yolu çekmez" diyordu; aynı odadalar. | Düzeltildi: aynı evdekiler için "sürpriz olsun, sen ver" satırları. |
| C | Günlük armağan "Görev tamam!" diye bildiriliyordu; iş bitince ve ödül alınca aynı başlık çıkıyordu. | Düzeltildi: "Günlük hediye!", "İş bitti! Ödül için … dön", "Görev tamam!". |
| C | Hediye notu "çilek için bayılır" gibi ek hatalıydı. | Düzeltildi: "Çilek: Postacı Diken buna bayılır". |
| C | Dükkânda ilk kademe "-%0 → -%8" yazıyordu; "Dükkan / Dükkân" karışıktı; uyarılar ("Satacak ürün yok") alakasız yerde çıkıyordu. | Düzeltildi. |

Yeni küçük dokunuşlar: karakterler sabah, akşam ve gece birer kez saate göre selam verir (`?saat=20` ile denenir); art arda hasatta
ses her tarlada yarım ton yükselir (en çok bir oktav, 4 saniye ara verince başa döner); kuş, kanat, balık ve akşamları cırcır böceği
kısık duyulur. **Oyunda sesi kapatma düğmesi yoktu**: Defter başlığının soluna hoparlör düğmesi eklendi (tercih cihazda saklanır, kayda karışmaz).

## 4. Mantık ve geçişler

Birim: `tests/unit/gecis.test.ts`, `tests/unit/eski-kayit.test.ts`; tarayıcıda: `PART=gecis npm run e2e`.

| Önem | Bulgu | Durum |
| --- | --- | --- |
| A | **Çift dokunuş elmas yakıyordu:** "Ek" düğmesi, basılınca aynı yerde "Hızlandır (1 elmas)" oluyor; ikinci dokunuş ona gidiyordu. Klavyede E'ye art arda basınca da aynı. | Düzeltildi: parmağın altında yeni beliren düğme 0,35 sn (elmas harcayan 0,9 sn) basılmaz; aynı düğmeye hızlı basmak serbest. |
| A | **Bölüm kartı konuşmanın ortasına açılıyordu**; giriş takvimi de sahne geçişi sırasında ya da iki cümle arasında girebiliyordu. | Düzeltildi: kartlar konuşma, panel ve geçiş bitince sırayla açılır. |
| A | Joystick basılıyken sekme gizlenir ya da telefon kilitlenirse karakter dönünce kendi kendine yürüyordu. | Düzeltildi. |
| B | Telefonun saati oyun açıkken geri alınırsa ekinler, kümes ve atölye saatlerce "büyüyor"da kalıyordu. | Düzeltildi: oyun saati geri gitmez. |
| B | Panelin ✕'ine çift dokunuş altta kalan Defter / çanta düğmesini açıyor; paneli açan çift dokunuş perdeye gidip geri kapatıyordu. | Düzeltildi. |
| B | Konuşmayı hızlı geçen dokunuş, yeni beliren seçeneği okumadan seçiyordu. | Düzeltildi (seçenek 0,35 sn sonra basılır). |
| B | Masaüstünde fareyle Defter'i açıp kapattıktan sonra Boşluk onu yeniden açıyordu; Esc hiçbir paneli kapatmıyordu. | Düzeltildi. |
| B | Telefonda sekmeden dönünce ses gelmiyordu (tarayıcı ses motorunu durdurur). | Düzeltildi. |
| C | Birkaç seviye birden atlanınca kartta hep "+1 elmas" yazıyordu. | Düzeltildi. |
| — | Sepet doluyken her toplama yolu (hasat, yumurta, süt, atölye, tüccar), kapıdan girip çıkma, gece yarısı, mevsim değişimi (400 gün, bütün ricacılar) | Sorun çıkmadı; testi eklendi. |
| — | Sürüm 17 kaydı: o sürümün kendi koduyla oynanmış 8 kayıt (seviye 2–38, `tests/fixtures/v17`) açılır, hiçbir şey kaybolmaz, yarıdaki ricalar biter, oyun ilerler. | Sorun çıkmadı; testi eklendi. |

## 5. Görsel bulgular (model / ışık / dünya sorumlusuna)

| Önem | Bulgu | Nerede |
| --- | --- | --- |
| A | Yakındaki ağaç oyuncuyu ve konuştuğu kişiyi tamamen örtüyor: pazarın ve dükkânın hemen güneyi, Vırak'ın yeri. Oyuncu ile kamera arasına giren taç yarı saydam olmalı ya da ağaç kaydırılmalı. | `src/world/layout.ts` ağaç yerleri / `src/render` |
| B | Mırnav'la konuşurken mantar evin bacası ve dumanı ekranın ortasını kaplıyor (büyük saydam çokgenler). | `src/world` baca dumanı |
| B | Çiftçi uzun süre durunca kıpırtısız: küçük boşta hareketler (esneme, etrafa bakma, şapkayı düzeltme). | uyarlama |
| C | Kar ve yaprak parçacıkları kare. | parçacık dokusu |
| C | Dükkân tabelasında "DÜKKAN" yazıyor; oyunun her yerinde "Dükkân". | `src/world/environment.ts:178` |

## 6. İkinci tur: yeni modeller, karakterler ve iç mekânlarla

Bütün yeni modeller bir araya gelince oyun baştan gezildi. Araçlar:

- `npm run ilk -- ekran=m390 gorev=9`: yeni oyuncu gibi yalnız yön okunu izler ve beliren ilk düğmeye basar; takıldığı adımı ve her adımın
  görüntüsünü `build/ilk/<ekran>/` altına yazar. Okun ya da ipucunun yanlış olduğu yerde takılır.
- `npm run gezi -- seviye=1,16,40 mevsim=winter ekran=m390,yatay [fest] [tuccar] [saat=20]`: adanın 42 köşesinden görüntü.
- `npm run gezi -- film=kes,sag,yumurta,yuru,otur,insa,seviye,ek,topla,sat`: hareketleri kare kare şerit yapar.

| Önem | Bulgu | Nerede | Durum |
| --- | --- | --- | --- |
| A | **Tezgâhın arkasından satış yapılamıyordu.** Tarladan gelen oyuncuyu ok pazarın arkasına götürüyor, orada düğme çıkmıyordu; "Pazarda 40 altın kazan" görevinde yeni oyuncu takılıyordu. | `main.ts` `findTarget` | Düzeltildi: pazar, dükkân, pano ve atölyeler her yanından kullanılır. |
| A | **Mandıra telefonda dik ekranda** yalnız koridoru gösteriyordu; iki yandaki inekler, bölmeler ve isim tahtaları ekran dışındaydı. Evde ve bodrumda da kenarlar kesikti. | `camera.ts` `frameRoom` | Düzeltildi: iç mekânda kamera odanın genişliğine göre geri çekilir, yandan ortaya kayar; konuşurken yaklaşır. |
| A | Komşu atölyeden ötekine yürüyünce düğmede öncekinin simgesi kalıyordu (peynirhanede değirmen). | `hud.setActions` | Düzeltildi. |
| A | **Havada asılı ürünler:** oyun sepette ürünle açılınca ilk satış ya da hasattan sonra eski ürün demeti olduğu yerde havada kalıyor, oyun kapanana kadar silinmiyordu. | `player.setBasket`, `rig.ts` | Düzeltildi; testi `figur.test.ts`. |
| A | **7. görevden sonra rehber susuyordu:** pano öğrenilince yön oku kapanıyor, "Yeni bir tarla aç" görevinde ne ok ne yazı kalıyordu; sipariş görevinde ok, teslim edilecek bir şey yokken de panoyu gösteriyordu. | `main.ts` `guide`, `game.orderGap` | Düzeltildi: yeni bir yer ya da iş tanıtan bütün hikâye görevlerinde ok ve yazı var; sipariş için eksik olan ürünün yerine götürür. |
| B | Atölye kurulunca panel açık kalıyor, binanın yükselişi ve kutlama arkada görünmüyordu. | `main.ts` `buildWorkshop` | Düzeltildi: panel kapanır, bina oyuncunun gözünün önünde kurulur. |
| B | Çiftçi ekim karığında toprağa dizine kadar gömülüyordu. | `player.setGround`, `layout.groundAt` | Düzeltildi: toprağın üstünde yürür. |
| B | Dokunulan çiçekler eğilirken parçalanıyordu (yaprak ve sap ayrı ayrı kayıyordu). | `ambient.ts` | Düzeltildi: bitki kökünden bütün hâlinde eğilir. |
| B | Tavuklar birbirinin, yem kabının ve oyuncunun içinden geçiyordu. | `chicken.ts`, `coop.ts` | Düzeltildi: aralarını açarlar. |
| B | Kışın pazar ve dükkânın tenteleri bembeyazdı; oysa ipucu "kırmızı tenteli pazara git" diyor. Kümesin çatısı, tarlalar ve Kış Fener Gecesi'nin çadırı da kar altında seçilmiyordu (toprakta inek deseni gibi lekeler). | `season.ts` `thaw` | Düzeltildi: kar tentenin önünden, çatının ve çadırın eteğinden, toprağın ortasından kayar. |
| B | Dışarıda kar yağarken evin ve mandıranın penceresinden yemyeşil yaz tepeleri görünüyordu. | `season.ts` `windowView` | Düzeltildi: manzara mevsime uyar. |
| B | Ok kuzeyi gösterirken şapkanın, çalının ya da tezgâhın arkasında kayboluyordu. | `compass.ts` | Düzeltildi: kuzeyde daha açıkta durur, örtülen parçası soluk görünür. |
| B | Ödülü almak için Nine'yle konuşurken "İş bitti! Ödül için Nine'ye dön" bildirimi çıkıyordu; görev kartı da aynı şeyi yineliyordu. | `main.ts`, `hud.cheerCard` | Düzeltildi: kart parlar, konuşurken bildirim çıkmaz. |
| C | "Yeni görev" bildirimi telefonda çanta düğmesinin üstüne biniyordu; dükkânda kademe sayısı adın altına kayıyordu. | `styles.css`, `hud.ts` | Düzeltildi. |
| C | "Bodruma in" düğmesinin simgesi (kök) çöp adama benziyordu. | `icons.ts` `cellar` | Düzeltildi: kapak, merdiven, aşağı ok. |
| C | Kalp uyurken önündeki ışık havuzu parlak kalıyordu. | `basement.ts` | Düzeltildi: kalple birlikte söner. |
| B | Kuşlar uçarken ve sekerken birbirinin içinden geçiyordu (iki başlı kuş gibi görünen kareler). | `ambient.ts` | Düzeltildi: her kuş kendi şeridinde uçar, dolu yere sekmez. |
| C | Bilmece görevinde (7.) ok tarlayı gösteriyor ama ne yapılacağı yazmıyordu; bilmeyen oyuncu buğday ekip satarak dönüp duruyordu. | `main.ts` `guide` | Düzeltildi: "Bilmecenin cevabını ek, 6 tane topla". Cevabın kendisi söylenmez; ipucu görev kartında. |
| C | Telefon yan tutulunca boşta duran yürüme çubuğu ekranın ortasındaydı; yan tutan elin başparmağı oraya yetişmez. | `input.ts` | Düzeltildi: yatayda sol alttadır, dikte ortadadır. |
| C | Tek sözcük alt satıra düşen ipucu ve bildirimler. | `styles.css` | Düzeltildi: satırlar dengeli bölünür. |
| B | Yan tutulan telefonda ekim şeridi baştan açılıyor, ana eylem (en sağdaki büyük düğme) ekran dışında kalıyordu. | `hud.placeActions` | Düzeltildi: şerit ana eylemi gösterecek biçimde açılır; oyuncu kaydırdıysa yerinde kalır. `ekran.mjs` ölçer. |
| B | Rehber "boş tarlaya buğday ek" derken büyük düğme son ekileni (havucu) gösteriyordu; hızlı basan oyuncu yanlış ekini ekip duruyordu. | `main.ts` `contextFor` | Düzeltildi: görevin ya da siparişin istediği ekin öne geçer. |
| C | Bütün tarlalar başka ekinle doluyken ok kayboluyor; 4. görevden sonra sepet dolunca ok pazarı gösteriyor ama nedeni yazmıyordu. | `main.ts` `guide` | Düzeltildi: "Tarlalar dolu · 12 sn sonra hasat et", "Olgun ekini hasat et, tarla boşalsın", "Sepetin doldu! Pazarda sat". |
| C | 360 piksellik telefonda bildirim konuşma kartının sözünü örtüyordu. | `hud.liftToasts` | Düzeltildi: konuşurken bildirim yukarı kayar. |
| C | Birim testi (günlük sipariş sayımı) ve oynanış testinin eski kayıt adımı gece yarısına yakın çalışınca kalıyordu: ortada gün değişiyordu. | `variety.test.ts`, `play.mjs` | Düzeltildi: birim testinde saat öğlene sabit, oynanış testi gece yarısının geçmesini bekler. |

**Gezilen durumlar.** Yeni kayıt (seviye 1, hikâyenin 1–12. görevi), seviye 16 ve 40; dört mevsim; festival (kış, yaz, sonbahar çadırı), tüccar günü,
akşam saati; dik (390 ve 360 piksel), yatay ve masaüstü. v17 örnek kayıtları (seviye 2, 5, 9, 16, 21, 29, 34, 38) sorunsuz açılıyor; altın, elmas,
odun ve sepet aynı kalıyor.

**Model istekleri.** Bu turda Blender'da düzeltilmesi gereken bozuk model çıkmadı. İki isteğe bağlı öneri: (1) kışın adada çiçek kalmıyor, zemin boş;
birkaç küçük kış süsü (kardan adam, kızılcık dalı, kızak) iyi gelir. (2) Kışın pazar panosunun çatısı bembeyaz; öteki tezgâhlar gibi ön eteği açıkta kalabilir.

**Denge önerileri (değiştirilmedi).** Altın 9–14. seviyeden sonra birikip anlamını yitiriyor; elmasın harcanacak yeri az; odun 24. seviyeden sonra
darboğaz oluyor; ilk üç seviye birkaç dakikada geçiyor. Ayrıntı ve ölçümler 1. bölümde.
