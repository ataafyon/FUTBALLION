# Oyun Tasarımı

> Kodu yazan AI'lar oyunun kurallarını buradan okur. Bir kural değişirse önce bu belgeyi güncelleyin (ayrı PR).
> **Kesin** = ekip karar verdi. **Öneri** = varsayılan değer; denerken değişebilir.

## Özet
Oyunda gerçek takım ve gerçek oyuncu yoktur. Her menajer **kendi kulübünü sıfırdan kurar**: kulüp adı, logo ve **tüm özellikleri 50/100 olan 25 oyuncu**. Böylece herkes tamamen eşit başlar. Fark; yönetim, taktik, antrenman, tesisler ve transferlerle oluşur.

Menajerler bir **dünya**ya katılır. Dünya tek ligle (16 kulüp) başlar. Menajer sayısı arttıkça yönetici dünya ayarlarından alt lig ekler; eklenen lig 16 bot kulüple kurulur ve sezon arasında açılır. Tek lig varken düşme yoktur; birden fazla lig açıkken ilk 3 yükselir, son 3 düşer. Yeni menajer boş bot kulübü olan en alt açık lige girer. Yeni dünyanın ilk maçları dünya kurulduktan 2 gün sonra oynanır. Her açık lig her sezon 16 takımlı bir eleme kupası oynar; kura ligin 3. haftası oynandıktan sonra çekilir: son 16, çeyrek final, yarı final ve final lig arası günlerde, tarafsız sahada oynanır. Berabere biten maçta 30 dakika uzatma, yine berabereyse penaltı atışları yapılır. Kupa maçının bilet geliri lig maçının 2 katıdır ve iki takıma yarı yarıya bölünür. Şampiyon kupayı kulüp profiline ekler; ödüller her ligde aynıdır: şampiyon 150.000, finalist 90.000, yarı finalde elenen iki takım 50.000'er Aslan. Her takım iki günlük lig turunda bir maç oynar. Sezon sonunda küme düşme ve çıkma olur, aynı kulüple yeni sezon başlar.

## 0. Oyunun amacı: adil rekabet — Kesin (en önemli kural)
Herkes **tamamen eşit** başlar ve **sadece verdiği kararlarla** (kadro, taktik, antrenman, tesis, transfer, bütçe) rekabet eder.
Hiçbir hile, açık, kestirme yol veya parayla satın alınan avantaj **olamaz**. Bir özellik bu kuralı bozuyorsa o özellik yapılmaz.

- **Eşit başlangıç:** 25 oyuncu, tüm özellikler 50, aynı bütçe ve aynı tesis seviyeleri. Sunucu (`join_world`) bunu zorlar.
- **Karar sunucuda verilir:** para, oyuncu, özellik, tesis, transfer, antrenman ve maç sonucu yalnızca sunucuda (SECURITY DEFINER fonksiyonlar / service_role) değişir. Tarayıcıdan gelen hiçbir değere güvenilmez; tarayıcıdaki yerel (demo) kayıtlar online oyunu etkileyemez.
- **Önceden bilinemez:** maçın rastgelelik tohumu (seed) ve sonucu, maç başlamadan hiçbir oyuncuya görünmez. Kimse maçı önceden kendi bilgisayarında deneyip taktik seçemez.
- **Botlar da aynı kurallarla oynar:** botların fazladan bilgisi veya özelliği yoktur.
- **Çoklu hesap ve anlaşmalı transfer yok:** bir kişi bir dünyada tek kulüp yönetir; kulüpler arası piyasa dışı (para aktarma amaçlı) transferler engellenir/işaretlenir.
- **Satın alınabilir avantaj yok:** gerçek parayla oyun içi güç, para, hız (inşaat hızlandırma vb.) satılmaz.

### Üyelik onayı — Kesin (#337)

Yeni menajer kullanıcı adı ve şifreyle başvurur. Yönetici onayından sonra kendi hesabıyla giriş yapar ve yalnızca yönettiği kulüp adına işlem yapabilir. Oyun ekranları ve veritabanındaki oyuncu işlemleri üyelik onayı gerektirir. Onay, başlangıç bütçesini, kadroyu ve tesisleri etkilemez. Mevcut hesaplar onaylı kalır ve geçiş döneminde e-posta adresleriyle giriş yapabilir.

## 1. Kulüp kurma — Kesin
- Gerçek kulüp, gerçek oyuncu ve gerçek isim/logo **yoktur**.
- Menajer kulübün **adını** ve **kısaltmasını** girer (ör. "Yıldızspor", "YLD").
- **Logo** iki şekilde yapılır (ikisi de var):
  - **Oyun içi logo editörü** (varsayılan): arma şekli, renkler, desen, simge ve kısaltma.
  - **Resim yükleme**: menajer kendi resmini yükler.
    - Öneri: PNG/JPG/WEBP, en fazla 1 MB, kare olarak kırpılır.
    - Gerçek bir kulübün logosu veya uygunsuz içerik yasaktır; "bildir" butonu olur ve yönetici logoyu kaldırabilir.
- Öneri: forma renkleri (ev/deplasman) de seçilir.
- Bir kişi her dünyada tek kulüp yönetir.

## 2. Kadro oluşturma — Kesin
- Her menajer **tam olarak 25 oyuncu** oluşturur: ne eksik ne fazla. 25 olmadan kurulum bitmez.
- Mevki dağılımı serbesttir: istediği sayıda, istediği mevkide oyuncu oluşturabilir.
  - Öneri: en az 2 kaleci zorunlu olsun, böylece maç oynanabilir kalır.
- Oyuncu başına seçilenler:
  - isim ve soyisim
  - mevki
  - **yaş (17–34 arası)**
  - forma numarası
  - görünüm (öneri: ten, saç ve yüz seçenekleri)
- **Tüm oyuncuların tüm özellikleri 50/100** ile başlar. Özellik puanı dağıtma yoktur.
- **Düzenleme sadece kuruluşta** yapılır.
  - Lig başladıktan sonra mevki, yaş ve özellikler kilitlenir.
  - Sonrasında sadece isim, forma numarası ve görünüm değişebilir.
- Yeni katılan menajer kurduğu kulüple ligdeki bir **bot kulübün yerine** geçer. Öneri: başlangıçta 3. Lig.

### Yaş dengesi — Kesin (#371)
Yaş seçimi stratejiktir. Ayrıntılar [karar 0009'da](decisions/0009-enerji-ve-yas.md).

| Konu | Karar |
|---|---|
| Yorulma | 17 yaş ×0,88, 25–27 yaş ×1,00, 34 yaş ×1,12. Ara değerler doğrusal. |
| Toparlanma | 17 yaş +0,55/saat, 26 yaş +0,50/saat, 34 yaş +0,45/saat. Ara değerler doğrusal. |
| Tecrübe | Penaltı, net gol pozisyonu, son 10 dakika veya derbide 17 yaş −%6, 26 yaş %0, 34 yaş +%6 isabet veya doğru karar. Ara değerler doğrusal. |
| Gelişim | 17–21 ×1,4, 22–29 ×1,0, 30 ve üzeri ×0,5. |
| Gerileme | Sezon başında yaş arttığında 31 ve üzeri fiziksel özellikler 1–3 puan, 33 ve üzeri zihinsel ve teknik özellikler de 1–2 puan düşer. Miktar seed ile belirlenir. Antrenman düşüşü kısmen telafi eder. |
| Sakatlık | Enerji 40'ın altında risk kademeli artar, 20'de ×2. 17–21 yaş −%10, 30 ve üzeri +%15. |
| Liderlik ve kart | Gerideki takım sahadaki her 30 ve üzeri oyuncu başına %1 güç kazanır, en çok %3. 30 ve üzeri oyuncular %15 daha az kart görür. |
| Fizik | Maçta hız ve ivme 17–21 yaşta +%4, 22–29 yaşta %0, 30 ve üzerinde −%4. |

- **Emeklilik (Kesin, 4 Aralık 2026):** sezon geçişinde 35 yaşında %25, 36'da %50, 37'de %75 ihtimalle, 38 ve üzeri kesin emekli olur (oyuncu ve sezon tohumuyla). Açık artırmadaki oyuncu o sezon emekli olmaz. Emekliler `retired_players` tablosuna yazılır. 18'in altına düşen **bot** kadroları 17 yaşında, başlangıç özellikli gençlerle 18'e tamamlanır; insan menajer kadrosunu transfer ve akademiyle tamamlar.
- **Sözleşme (Kesin, 4 Aralık 2026):** sözleşmeler bitmez; oyuncu kulüpte kalır.
- Sarı kart sayacı her sezon başında sıfırlanır; çekilmekte olan ceza maçları devam eder.

## 3. Oyuncu özellikleri — Kesin: hepsi 50'den başlar
Özellikler 1–100 arasıdır. Liste aşağıdadır (öneri; motor geliştikçe netleşir):

| Grup | Özellikler |
|---|---|
| Hücum | bitiricilik, şut gücü, pas, dribbling, orta |
| Savunma | top kapma, markaj, kafa vuruşu |
| Fizik | hız, güç, dayanıklılık |
| Zihinsel | pozisyon alma, karar verme, liderlik |
| Kaleci | refleks, elle oyun, kaleci pozisyonu |

- Genel güç (`rating`), oyuncunun mevkisine göre özelliklerinin ağırlıklı ortalamasıdır.
- Mevkisinde oynamayan oyuncu performans kaybı yaşar (öneri).
- Ek durum alanları: enerji (0–100), moral, sakatlık, kart cezası, maaş, sözleşme.

## 4. Dünya ve ligler — Kesin
- Bir **dünya** = 3 lig: **1. Lig, 2. Lig, 3. Lig**. Her ligde **16 takım** var, toplam 48 kulüp.
- İnsanların yönetmediği yerleri **bot kulüpler** doldurur.
  - Bot kulüpler de 25 oyuncu, tüm özellikleri 50 ve kurgusal isimlerle otomatik oluşturulur.
- Menajer ayrılırsa veya uzun süre girmezse kulübü bota geçer. Öneri: 14 gün.
- **Dünyaya sadece sezon başında katılınır.** Sezon başladıktan (ilk maç düdüğünden) sonra gelen menajer **bekleme listesine** girer ve bir sonraki sezon başında kulübüyle 3. Lig'e katılır. Böylece kimse yarıda kalmış bir sezonun puanlarını, sırasını veya bot kulübün birikimini devralmaz (adil oyun, §0).

## 5. Takvim — Kesin
- Her takım iki günlük turda bir maç oynar. Bir takımın ardışık maçları arasında en az **36 saat** vardır.
- Türkiye saatiyle maç pencereleri **10:00–12:00** ve **15:00–17:00**. Gerekirse önce **09:00–13:00** ve **14:00–18:00**, ardından **09:00–22:00** kullanılır.
- Başlama saatleri 15 dakikalık aralıklarla belirlenir. Bir ligde aynı blokta en fazla iki maç başlar. Daha geniş saatler de yetmezse sınır üç olur.
- Aynı takvim tohumu aynı dağılımı verir. Sezon boyunca bir takımın sabah ve öğleden sonra maçları ile ilk ve ikinci gün maçları en fazla ikişer maç farklı olabilir. Enerji oynanan süreye ve geçen saate göre hesaplanır.
- Yeni saatler yeni oluşturulan sezonlarda kullanılır. Mevcut fikstür kayıtları kendi saatlerinde oynanır.
- Çift devreli lig: 16 takım → **30 hafta** → sezon yaklaşık **60 gün** sürer.
- Maçlar sunucuda, seed ile oynanır; sonuç tekrar hesaplansa da değişmez.
- Başlangıç kadrosu ve maç öncesi taktik her maçın kendi başlama saatinde kilitlenir.
- Online maç iki yarıda hesaplanır. Üç dakikalık devre arasında menajerler kendi takım talimatlarını ve oyuncu değişikliklerini kaydeder. 45. dakika sınırındaki değişiklikler pencere harcamaz. Olaylar üyeye oynatma zamanı geldikçe açılır. Ayrıntılar [karar 0007’de](decisions/0007-mac-ici-mudahale.md).
- Öneri: sezon arası 4 gün.

## 6. Sezon sonu — Kesin
- 1. Lig şampiyonu dünya şampiyonudur.
- **Son 3 takım bir alt lige düşer, ilk 3 takım bir üst lige çıkar.**
- Puanlama: galibiyet 3, beraberlik 1, mağlubiyet 0. Eşitlikte sırasıyla averaj, atılan gol, ikili maçlar.
- Kadrolar korunur; oyuncular 1 yaş büyür.
- Sezon ödülü ve TV payı lig kademesine göre belirlenir (§12).

## 7. Gelişim ve antrenman — Kesin
- Yaş gelişim çarpanı antrenmana uygulanır. Sezon başında yaş artınca yaş tablosundaki gerileme uygulanır.
- Antrenman yoğunluğu (düşük/orta/yüksek): yükseldikçe gelişim artar, ancak enerji düşer ve sakatlık riski artar.
- **Antrenman sahası** seviyesi gelişim hızını artırır (bkz. Tesisler).
- Odak seçilebilir (hücum/savunma/fizik/zihinsel/kaleci).
- Türkiye saatiyle 15 dakikalık adımlarda 60, 90 veya 120 dakikalık seanslar planlanır. Tüm kadro ya da seçili oyuncular katılabilir. Tek seferlik seanslar ve haftalık şablon birlikte günde en fazla iki seans oluşturur.
- Isınma veya yayın aralığıyla kesişen seansta bulunan oyuncu maç kadrosundan düşer. Uygun yedek girer, yedek yoksa takım eksik oynar. Maç raporu bu oyuncuları gösterir.
- Seans etkileri bitişte sunucuda bir kez işlenir. Varsayılan program günde bir orta yoğunluklu 90 dakikalık seansla önceki sezonluk gelişim düzeyini korur. İkinci seansın getirisi daha düşüktür. Ayrıntılar [karar 0008'de](decisions/0008-saatli-antrenman.md).

### Enerji — Kesin (#371)

| Konu | Karar |
|---|---|
| Performans | 100 → %100, 70 → %94, 50 → %85, 30 → %70, 0 → %55. Ara değerler yumuşak eğriyle hesaplanır. |
| Maç tüketimi | 90 dakikada yaklaşık 25 puan. Oynanan dakikayla orantılı ve yaşa bağlı. |
| Maç içi | Güç her dakika anlık enerjiyle hesaplanır. Yedek kendi enerjisiyle girer. |
| Dinlenme | Saatte +0,5 temel hız. Yaş ve kondisyon merkezi hızı değiştirir. Enerji 100'ü geçmez. |
| Antrenman | Orta yoğunlukta 60, 90 ve 120 dakika sırasıyla 5, 8 ve 11 puan. Düşük ×0,6, yüksek ×1,5. Yaş çarpanı uygulanır. |

## 8. Sakatlık ve kartlar — Kesin
- Enerji 40'ın altında risk artar ve 20'de yaklaşık iki katına çıkar. Yaş riski 17–21 için %10 azaltır, 30 ve üzeri için %15 artırır. 30 ve üzerindeki oyuncular %15 daha az kart görür.
- Maçta sakatlık olabilir; sakat oyuncu belli sayıda maç oynayamaz.
- **Fizik tedavi kliniği** seviyesi iyileşme süresini kısaltır.
- Sarı ve kırmızı kart var. Direkt kırmızı kart 2 maç ceza; ikinci sarıdan gelen kırmızı 1 maç ceza; 5 sarı kart 1 maç ceza.

## 9. Taktik — Kesin: detaylı (adım adım)
1. **Temel:** diziliş (4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 5-3-2…), ilk 11 ve yedekler.
2. **Takım talimatları:** oyun tarzı, pres, tempo, savunma hattı, pas tipi.
3. **Oyuncu talimatları:** ileri çık / geride kal, serbest rol, adam markajı.
4. **Duran toplar:** penaltı, frikik ve korner kullanıcısı.
5. **Maç planı:** önceden belirlenen kurallar, ör. "60'ta gerideysek hücuma geç, X yerine Y girsin".

Her taktik seçiminin motorda ölçülebilir bir etkisi ve bir bedeli olmalıdır.

**Oyuncu değişikliği:** Takım başına beş değişiklik ve üç pencere vardır. Devre arası pencere harcamaz. Sakatlıkta uygun yedek otomatik girer. Menajer en fazla beş dakika, kondisyon veya skor koşulu kaydedebilir. Ayrıntılar için [karar belgesine](decisions/0006-oyuncu-degisikligi.md) bak.

**Bölgeli saha — Kesin** (ayrıntı: `docs/decisions/0004-bolgeli-saha-ve-dizilisler.md`)
- Saha 30 bölgedir: 6 şerit × 5 koridor.
- Oyuncunun 14 detaylı rolü vardır, örneğin stoper, sol bek, ön libero, 10 numara, kanat, santrfor.
- Her diziliş, 11 yerin rolünü ve bölgesini tanımlar. Motor oyuncuyu **dizilişteki yerine** göre oynatır.
- Mevkisinde oynamayan oyuncunun gücü düşer.
- Bölge gücü bir toplamdır: boş bırakılan bölge zayıftır.
- İlk 11'in 1. yeri her zaman bir kalecidir.

## 10. Tesisler — Kesin: tesis yönetimi var
Her kulüp tüm tesislere **seviye 1** ile başlar. Herkes eşittir.

| Tesis | Ne işe yarar |
|---|---|
| **Stadyum** | Kapasite artar → bilet geliri. Öneri: iç saha avantajı da biraz artar. |
| **Antrenman sahası** | Oyuncu gelişim hızı artar. |
| **Fizik tedavi kliniği** | Sakatlık süresi kısalır, sakatlık riski azalır. |
| **Kondisyon merkezi** (öneri) | Maçlar arası kondisyon daha hızlı yenilenir. |
| **Taraftar mağazası** (öneri) | Ek gelir (forma, ürün satışı). |
| **Gençlik akademisi** | Menajer bir rol seçer, akademi o rolde 16 yaşında bir oyuncu yetiştirir. Seviye 1: 10 gün, tüm özellikler 40; seviye 10: 3 gün, tüm özellikler 50 (aradakiler doğrusal). Süre ve güç başlama anındaki seviyeyle sabitlenir. Aynı anda tek yetiştirme, ücretsiz, iptal yok. Kadro 30 ise başlatılamaz; biten oyuncu yer açılınca katılır. |

Geliştirme kuralları (öneri, dengelenecek):
- Seviyeler **1–10**. Her seviye bir öncekinden pahalıdır.
- Geliştirme hem **para** hem **inşaat süresi** ister. Seviye başına 1 gün: seviye 2 için 1 gün, seviye 10 için 9 gün.
- Aynı anda tek inşaat yapılabilir.
- Stadyum inşaatı sırasında kapasite düşmez (basitlik için).
- Tesislerin bakım gideri olur; yüksek seviye = yüksek gider.

## 11. Transfer — Kesin: açık artırma
- Menajer oyuncusunu **açık artırmaya** çıkarır ve başlangıç fiyatı belirler.
- Açık artırma **24 saat** sürer; en yüksek teklif kazanır.
  - Öneri: son 5 dakikada teklif gelirse süre 5 dakika uzar.
- Teklif tutarı bütçede bloke edilir.
- Bot kulüplerin oyuncuları da zaman zaman açık artırmaya düşer.
- Kadro limiti: kuruluşta tam 25 oyuncu. Sezon içinde öneri: **en az 18, en fazla 30**.

## 11b. Dostluk maçı — Kesin
- Aynı dünyadaki iki gerçek menajer arasında yapılır. Teklif eden rakibi, gün ve saati (15 dakikalık adımlarla) ve ev sahibini seçer.
- Teklif alıcının bildirim panelinde görünür; alıcı kabul eder veya reddeder. Teklif eden, cevaptan önce geri çekebilir. Maç saatine 5 dakika kalınca cevaplanmamış teklif düşer.
- İki kulüpten birinin seçilen saatin 90 dakika öncesi ve sonrası içinde maçı (lig veya dostluk) varsa teklif yapılamaz; bilgi teklif ekranında görünür. Kabul anında aynı kontrol tekrar yapılır.
- Maç saati en erken 30 dakika, en geç 14 gün sonrası olabilir. Bir kulüp bir günde en çok 1 dostluk maçı oynar ve en çok 3 bekleyen teklif gönderebilir. Ortak cihaz veya ağı olan kulüpler arasında dostluk maçı yapılamaz.
- Maç lig maçıyla aynı şekilde oynanır ve izlenir (devre arası değişiklikleri dahil). Kondisyon düşer, sakatlık olabilir. Puan durumu, istatistik ve kart cezaları etkilenmez; mevcut ceza ve sakatlık bu maçla azalmaz.
- Gelir yalnızca bilettir: ev sahibinin stadyum kapasitesi × ev sahibinin lig doluluk oranı × 12 AS. Ev sahibi ve deplasman takımı yarı yarıya paylaşır. TV payı, mağaza, maaş ve bakım dostluk maçında işlenmez.

## 12. Finans — Kesin

Para birimi **Aslan (AS)**. Her kulüp **500.000 AS** ile başlar. Değerleme tablosundaki 50 puanlı oyuncunun 100.000 AS temel değeri bu bütçenin beşte biridir.

| Yaş | Maç günü başına maaş aralığı | Maaşı henüz belirlenmemiş oyuncu |
|---|---:|---:|
| 17–21 | 350–450 AS | 400 AS |
| 22–29 | 550–750 AS | 650 AS |
| 30 ve üzeri | 450–650 AS | 550 AS |

Pozitif sözleşme maaşı aynen ödenir. Kuruluşta 0 yazılan maaş için tablodaki varsayılan tutar kullanılır. Maaşlar tüm kadroya 30 lig maçının her birinde ödenir.

| Kademe | Maç başına kulüp TV payı | Stadyum doluluğu | 16. sıra ödülü | Üst sıraya çıkılan her basamak | 1. sıra ödülü |
|---|---:|---:|---:|---:|---:|
| 1. Lig | 20.000 AS | %80 | 120.000 AS | 12.000 AS | 300.000 AS |
| 2. Lig | 16.000 AS | %70 | 90.000 AS | 8.000 AS | 210.000 AS |
| 3. Lig | 12.000 AS | %60 | 60.000 AS | 6.000 AS | 150.000 AS |

- Bilet fiyatı **12 AS**. Ev sahibinin stadyum kapasitesi ev sahibinin lig doluluk oranıyla çarpılır ve seyirci sayısı aşağı yuvarlanır. Lig maçında deplasman payı toplam bilet gelirinin %25’idir ve aşağı yuvarlanır. Kalan %75 ve yuvarlama farkı ev sahibine kalır.
- TV payı ve taraftar mağazası geliri iç sahada ve deplasmanda alınır. Mağaza maç başına seviye başına 2.000 AS getirir. Tüm tesislerin bakımı her maçta ödenir ve 1. seviyede toplam 6.650 AS tutar.
- 3. Lig'de stadyumu 2. seviyeye çıkarmak 120.000 AS tutar. Ev sahibinin 15 iç saha maçından aldığı 81.000 AS ek bilet gelirinden 30 maçın 60.000 AS ek bakımı düşülünce sezon başına 21.000 AS kalır. Aynı koşullarda yatırım yaklaşık 5,7 sezonda geri döner.
- Sezon sonu ödülü ligdeki son sıraya göre hesaplanır. Oyuncu satışı ve tesis inşaatı ayrı işlemlerde bütçeye yansır.
- Bütçe eksiye düşerse transfer teklifi verilemez ve inşaat başlatılamaz. Oyuncu satışa çıkarılabilir.

## 13. Hile ve adalet — Kesin
- Maç, para, transfer, inşaat ve antrenman hesaplarının hepsi **sunucuda** yapılır; tarayıcıya güvenilmez.
- Kadro kuralları (25 oyuncu, tüm özellikler 50, yaş 17–34) sunucuda da doğrulanır.

## Açık sorular
- Oyuncu potansiyeli herkes için aynı mı, yoksa yaşa mı bağlı?
- Bir kişi birden fazla dünyaya katılabilsin mi?
- Kupa turnuvası olsun mu?
