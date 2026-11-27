# Oyun Tasarımı

> Kodu yazan AI'lar oyunun kurallarını buradan okur. Bir kural değişirse önce bu belgeyi güncelleyin (ayrı PR).
> **Kesin** = ekip karar verdi. **Öneri** = varsayılan değer; denerken değişebilir.

## Özet
Arkadaşlar bir **dünya**ya katılır. Her dünyada 3 kademeli lig vardır. Her oyuncu bir kulübü yönetir: kadro, detaylı taktik, antrenman, açık artırmalı transferler ve finans. Maçlar 2 günde bir saat 21:00'de sunucuda otomatik oynanır. Sezon bitince küme düşme/çıkma olur ve aynı kulüple yeni sezon başlar.

## 1. Dünya ve ligler — Kesin
- Bir **dünya** = 3 lig: **1. Lig, 2. Lig, 3. Lig**. Her ligde **16 takım** var, toplam 48 kulüp.
- İnsanların yönetmediği kulüpleri **bot** yönetir. Lig her zaman doludur.
- Yeni katılan menajer, bir bot kulübü devralır. Öneri: başlangıçta 3. Lig'den bir kulüp seçer.
- Menajer oyundan ayrılırsa veya uzun süre girmezse kulübü bota geçer. Öneri: 14 gün.
- Kulüp ve oyuncu isimleri kurgusaldır.

## 2. Takvim — Kesin
- Maçlar **2 günde bir, saat 21:00'de** (Türkiye saati, Europe/Istanbul) oynanır.
- Çift devreli lig: 16 takım → **30 hafta** → sezon yaklaşık **60 gün** sürer.
- Maçlar sunucuda oynanır. Sonuç seed ile hesaplanır ve kaydedilir, tekrar hesaplansa da değişmez.
- Maç saatinden önceki son kadro ve taktik geçerlidir. Öneri: maça 5 dakika kala kilitlenir.
- Öneri: sezon arası 4 gün (transfer dönemi ve yeni fikstür).

## 3. Sezon sonu — Kesin
- 1. Lig'in şampiyonu dünya şampiyonudur.
- **Son 3 takım bir alt lige düşer, ilk 3 takım bir üst lige çıkar** (1↔2 ve 2↔3 arasında).
- Puanlama: galibiyet 3, beraberlik 1, mağlubiyet 0. Eşitlikte sırasıyla averaj, atılan gol, ikili maçlar.
- Yeni sezonda kadrolar korunur; oyuncular 1 yaş büyür, sözleşmeler 1 yıl azalır.
- Öneri: kademeye göre sezon sonu para ödülü ve TV geliri (1. Lig > 2. Lig > 3. Lig).

## 4. Oyuncular — Kesin + Öneri
- Mevkiler: GK, DF, MF, FW (ileride LB/CB/RB, DM/CM/AM, LW/RW/ST'ye ayrılabilir).
- Genel güç `rating` 1–100 arası. Öneri: alt özellikler (hücum, savunma, pas, hız, kondisyon) ileride eklenecek.
- Ek alanlar: yaş, kondisyon (0–100), moral, potansiyel, maaş, sözleşme süresi, piyasa değeri.
- Öneri: kadro en az 16, en fazla 25 oyuncu.

## 5. Gelişim ve antrenman — Kesin
- Genç oyuncular antrenman ve maç süresiyle gelişir; potansiyellerini aşamazlar.
- Öneri: 30 yaşından sonra yavaş düşüş, 33 yaşından sonra hızlı düşüş.
- Antrenman yoğunluğu (düşük/orta/yüksek): yükseldikçe gelişim artar, ama kondisyon düşer ve sakatlık riski artar.

## 6. Sakatlık ve kartlar — Kesin
- Maçta sakatlık olabilir; sakat oyuncu belli bir süre (maç sayısı) oynayamaz.
- Sarı ve kırmızı kart var. Kırmızı kart: 1 maç ceza (öneri). Sarı kart birikimi: 5 sarı = 1 maç ceza (öneri).
- Düşük kondisyon ve yüksek tempo/pres sakatlık riskini artırır.

## 7. Taktik — Kesin: detaylı (adım adım geliştirilecek)
Hedef seviye **detaylı**. Sırayla eklenecek:
1. **Temel:** diziliş (4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 5-3-2…), ilk 11 ve yedekler.
2. **Takım talimatları:** oyun tarzı (hücum / dengeli / savunma), pres yoğunluğu, tempo, savunma hattı yüksekliği, paslaşma (kısa / uzun).
3. **Oyuncu talimatları:** ileri çık / geride kal, serbest rol, adam markajı.
4. **Duran toplar:** penaltı, frikik ve korner kullanıcısı.
5. **Maç planı:** önceden kurallar, örneğin "60'ta gerideysek hücuma geç, X yerine Y girsin". Maç sunucuda oynandığı için canlı müdahale yok; plan önceden yapılır.

Her taktik seçimi motorda **ölçülebilir bir etki** yaratmalıdır ve bir avantajı varsa bedeli de olmalıdır (ör. yüksek pres → daha fazla top kapma, ama kondisyon düşer).

## 8. Transfer — Kesin: açık artırma
- Menajer oyuncusunu **açık artırmaya** çıkarır ve bir başlangıç fiyatı belirler.
- Açık artırma **24 saat** sürer. Süre bitince en yüksek teklifi veren oyuncuyu alır.
- Öneri: son 5 dakikada teklif gelirse süre 5 dakika uzar (son saniye kapma önlemi).
- Teklif veren kulübün bütçesi teklif tutarını karşılamalıdır. Öneri: teklif tutarı bütçede "bloke" edilir.
- Kulüpsüz (serbest) oyuncular ve bot kulüplerin satışları da açık artırmaya düşer.
- Kadro sınırı aşılamaz (25).
- Öneri: transferler sadece belirli dönemlerde değil, her zaman açık olacak (basitlik için). Tartışılabilir.

## 9. Finans — Öneri (tamamı denenip ayarlanacak)
- Gelirler: bilet (iç saha maçları), TV payı (kademeye göre), sezon sonu ödülü, oyuncu satışı.
- Giderler: maaşlar (her maç günü düşer), antrenman tesisi.
- Bütçe eksiye düşerse transfer yapılamaz.
- Öneri: stadyum ve tesis geliştirme Aşama 3–4'te gelecek.

## 10. Hile ve adalet — Kesin
- Maç, para ve transfer gibi tüm önemli hesaplar **sunucuda** yapılır; tarayıcıya güvenilmez.
- Bir kişi her dünyada tek kulüp yönetebilir.

## Açık sorular
- Başlangıç bütçesi ve maaş seviyeleri ne olsun? (ilk dengeleme testlerinde karar)
- Gençlik akademisi olsun mu?
- Bir kişi birden fazla dünyaya katılabilsin mi?
- Kupa turnuvası (lig dışı eleme) olsun mu?
- Lig içi sohbet / bildirim kanalı ne olsun?
