# Maç içi müdahale

Maç iki yarıda hesaplanır. İlk yarı 0–45+, ikinci yarı 45–90+ dakikalarını kapsar. İlk 11 ve maç planı başlama saatinde kilitlenir. Başlangıç dizilişi de bu saatte kilitlenir ve devre arasında ikinci yarı için değiştirilebilir. Sakin dakikalar yaklaşık iki saniye, önemli anlar gerçek zamanlı oynatılır.

İlk yarının son eylemi bittiğinde üç dakikalık devre arası başlar. Menajerler yalnız bu aralıkta kendi dizilişlerini, takım talimatlarını ve oyuncu değişikliklerini kaydeder. Beş oyuncu ve üç pencere sınırı geçerlidir. 45. dakika sınırındaki değişiklikler pencere harcamaz. Son kabul edilen istek uygulanır. Gerideki bot hücuma geçer.

Canlı sayfa süre dolunca ikinci yarıyı tetikler. Cron aynı akışı yedekler. Saati veritabanı denetler ve ikinci yarı bir kez kaydedilir. Üyeler olayları oynatma zamanı geldiğinde okur. Seed, devam durumu ve rakibin müdahalesi gizli kalır. Maç sonu etkileri yayın bittikten sonra bir kez uygulanır. Tekrar izleme üç dakikalık arayı atlar.

Altı parçalı akışta başlamış maçlar aynı akışta tamamlanır.
