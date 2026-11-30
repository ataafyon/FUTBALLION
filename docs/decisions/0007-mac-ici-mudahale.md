# Maç içi müdahale

## Parça sınırları

Maç 0–15, 15–30, 30–45, 45–60, 60–75 ve 75–90+ olmak üzere altı parçadır. Motor ilk olayı 1. dakikada işler. Uzatma dakikaları eklendiğinde son parçaya aittir. Her parça skoru, sahadakileri ve kondisyonlarını, yedekleri, kartları, sakatlık ve çıkış kayıtlarını, oyuncu değişikliği haklarını ve rastgele sayı üreteçlerinin konumlarını devralır. Kondisyon ve ceza güncellemeleri maç sonunda bir kez uygulanır.

Başlama anında ilk 11, diziliş ve maç planı kilitlenir. Müdahale, takım talimatlarını ve mevcut diziliş içinde oyuncu değişikliklerini kapsar. #305'in beş oyuncu ve üç pencere sınırı uygulanır. 45. dakika sınırındaki değişiklikler pencere harcamaz.

## Zamanlama

Sunucu ilk parçayı başlama saatinden sonra işler. Beş dakikalık cron ile kesintisiz yayın ve oynatma bitmeden hesap garantisi verilemez. Altyapıda her parça yayımlandıktan sonra sıradaki parça için dört dakikalık ortak müdahale süresi açılır. Cron, bu süre bittikten sonraki ilk çalışmasında parçayı hesaplayıp yayımlar. Sonuç ve maç sonrası oyuncu durumları, son parçanın yayınından sonraki ilk uygun cron çalışmasında kaydedilir.

Karar 0005'in takvimi ve #267'nin parça içi oynatma temposu korunur. Parça akışına bağlanan ekran, sonraki parça gecikirse sınırda bekler. Parçayı okuyup oynatacak ekran ve cron dağıtım sıklığı bu kartın dosya kapsamı dışındadır. PM migration'ı uyguladıktan sonra eski maç günü işleyicisinin çağrıları durdurulup yeni işleyici beş dakikada bir çağrılmalıdır.

## Adil oyun

Müdahale süresi sunucu saatine göre iki takım için aynıdır. Menajer yalnız kendi takımına talimat gönderir. Bot, önceki yayımlanan skorda gerideyse hücuma geçer. Motor sahadaki, yedekteki ve değişiklik hakkı olan oyuncuları değerlendirir. Parça olayları üyelik ve yayın saati denetiminden geçer. Seed ve devam durumu yalnız sunucuda kalır.

Ekran bağlantısı, müdahale başına bir istek kimliğiyle `submit_fixture_intervention` çağırır. Aynı kimlikle tekrar gönderim ilk kabul edilen parçayı döndürür. Yayın okuyucusu `fixture_segments` tablosundan erişime açılan olayları alır. Üye rolünün erişimi [SQL kontrolüyle](../sql/mac-parcalari-rls-kontrolu.sql) doğrulanır.

Golden sonuçları korumak için mevcut dört rastgele sayı akışı sonraki parçaya aynen aktarılır. Her parçada `seed + parça no` ile yeniden başlatmak mevcut olay dizisini değiştirir. Aynı başlangıç ve aynı müdahaleler aynı sonucu üretir.

## Sınır durumları

- Bağlantı koparsa son kabul edilmiş değişiklik saklanır. Yeni bir müdahale yoksa mevcut talimatlar sürer.
- Süre kapandıktan sonra gelen istek sonraki açık parçaya aktarılır. Son parça da kapanmışsa istek reddedilir.
- Cron gecikirse kapanan parça yeniden açılmaz. Sonraki parçanın ortak süresi gerçek yayın anından başlar.
- İki menajer aynı anda yazabilir. Her takım ve parça için son kabul edilen istek geçerlidir. Sunucu önce ev sahibi, sonra deplasman değişikliklerini uygular. Tekrarlanan cron çalışmaları, parçayı ve maç sonu güncellemelerini bir kez yazar.
- Transfer, başlamış maçın kadrosunu değiştirmez. Maçın kondisyon ve ceza etkileri başlangıçta kaydedilen oyunculara işlenir.
