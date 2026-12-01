# 0009 — Enerji ve yaş (#371)

30 Kasım 2026 tarihinde onaylandı. Enerji, mevcut `players.condition` alanının 0–100 değeridir. Kadro ve taktik ekranları yalnızca güncel enerjiyi çubuk ve sayıyla gösterir. Maç raporunda son enerji, canlı maçta isteğe bağlı enerji göstergesi yer alır. Oyuncu kartı yaş etkilerini gösterir. Antrenmanda süre ve yoğunluk seçilir. Tahmin, öneri, risk uyarısı ve otomatik seçim sunulmaz.

## Enerji

| Konu | Karar |
|---|---|
| Performans | 100 → %100, 70 → %94, 50 → %85, 30 → %70, 0 → %55. Ara değerler yumuşak eğriyle hesaplanır. |
| Maç tüketimi | 90 dakikada yaklaşık 25 puan. Oynanan dakikayla orantılı ve yaşa bağlı. |
| Maç içi | Güç her dakika anlık enerjiyle hesaplanır. Yedek kendi enerjisiyle girer. |
| Dinlenme | Saatte +0,5 temel hız. Yaş ve kondisyon merkezi hızı değiştirir. Enerji 100'ü geçmez. |
| Antrenman | Orta yoğunlukta 60, 90 ve 120 dakika sırasıyla 5, 8 ve 11 puan. Düşük ×0,6, yüksek ×1,5. Yaş çarpanı uygulanır. |

## Yaş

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

Bölge gücü enerji eğrisiyle tam ölçeklenir. Açık oyunda tek pozisyonun pas ve isabet olasılığı hesaplanırken, enerjinin bölge gücünde oluşturduğu farkın bir bölümü kullanılır. Bu ağırlık %40'tır ve yaş stratejileri ve rotasyon için sezon simülasyonuyla sınanır.

Kondisyon merkezinde her seviye, 48 saatte 1 ek enerji puanı sağlar. Golden maç kayıtları güncellenir. Dakikalık enerji, yaşa bağlı kritik anlar ve yeni kart ve sakatlık olasılıkları, aynı seed ile önceki kurallardan farklı olaylar üretir.

Yaş ve rotasyon kararları farklı avantajlar sağlar. Herkes aynı başlangıç koşullarında oynar ve aynı bilgilere erişir. Online etkileri sunucu, sabit olay zamanları ve maç tohumu üzerinden hesaplar. Maç için başlama saati, antrenman için seans bitişi esas alınır. Enerji güncellemesi aynı olay için yalnızca bir kez işlenir.
