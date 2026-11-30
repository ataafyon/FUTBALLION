# 0006 — Oyuncu değişikliği

Her takım en çok beş oyuncu ve üç değişiklik penceresi kullanabilir. Aynı dakikadaki değişiklikler tek pencere sayılır. Devre arası planı 46. dakikada, ikinci yarı başlamadan uygulanır ve pencere harcamaz. İlk yarının 45. dakikasındaki değişiklikler normal pencere kullanır.

Sakatlıkta uygun yedek varsa motor, çıkan oyuncunun saha rolüne en yüksek `roleFit` değerine sahip yedeği alır. Eşitlikte yedek listesinin sırası kullanılır. Kaleci ve saha oyuncusu yer değiştiremez. Kırmızı kartlı oyuncunun yeri boş kalır.

Menajer ilk 11'den çıkacak ve yedekten girecek oyuncuyu seçer. En fazla beş kural, kayıt sırasıyla değerlendirilir. Dakika kuralı belirtilen dakikada, kondisyon ve önde olma koşulları ise belirtilen dakikadan itibaren kontrol edilir. Kondisyon eşiği motorun kullandığı maç başı kondisyonuna uygulanır. Devre arasında plan ikinci yarı başlamadan uygulanır. Diğer dakikalarda sakatlık değişiklikleri planlardan önce değerlendirilir.

Kurallar sunucuda çalışır, iki takıma eşit uygulanır ve aynı kadro, plan ve seed aynı sonucu verir. Oynanan süre çıkış veya giriş dakikasından hesaplanır ve maç sonucuna kaydedilir.
