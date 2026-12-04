# Maç günü zamanlayıcısı

GitHub Actions maç günü uç noktasını beş dakikada bir çağıracak şekilde planlanır. Her maçın başlama saati fikstürde ayrı tutulur. Uygulama fikstüre bakar ve zamanı gelen, henüz oynanmamış maçları oynatır.

İlk yarı, başlama saatinde veya sonrasındaki ilk zamanlayıcı çağrısında hesaplanır. Devre arası üç dakikadır. Süre dolunca canlı sayfa ikinci yarıyı tetikler ve zamanlayıcı aynı işlemi yedekler. Yayın sayfası açıksa ikinci yarı için beş dakikalık cron aralığı beklenmez. Uygulama kodu önce yayınlanabilir. PM yeni migration’ı uygulayana kadar önceki cron akışı sürer.

Migration sonrası yetki denetimini test veritabanında [devre arası SQL testiyle](../apps/web/src/features/server-matchday/lib/halftime-access.test.sql) yapın.

Her yetkili çağrı, maç işlemi öncesinde hizmet rolüyle `complete_facility_upgrades()` fonksiyonunu çalıştırır. Süresi dolan inşaatlar kulübün tesis kaydına işlenir. Hatalar sunucu günlüğüne yazılır ve maç işlemi devam eder. Zamanlayıcı gecikirse maç ve antrenman, bitiş saati geçmiş inşaatların yeni seviyesini hesaplamaya dahil eder.

Her çağrı, maç işleminin ardından hizmet rolüyle süresi dolan açık artırmaları sonuçlandırır. Transfer hataları sunucu günlüğüne yazılır ve maç yanıtını değiştirmez. Türkiye saatiyle 22.00–00.00 arasında dünya başına günde bir bot ilanı turu yürütülür. Her turda mevcut açık ilanlar hesaba katılır ve fazla oyuncusu olan bot kulüplerden toplam en fazla üç ilan açılır.

PM onayıyla uygulanacak #469 migration’ı: `20261202000000_transfer_sunucusu.sql`. Uygulamadan sonra [transfer SQL regresyonunu](../packages/fairplay/transfer-rpc-regression.sql) test veritabanında çalıştırın.

## Maç günü ekonomisi (#472)

Yayın tamamlanıp sonuç yazılınca lig maçının gelir ve giderleri kulüp defterine ve bütçeye aynı işlemde bir kez işlenir. Dostluk maçında mevcut bilet paylaşımı uygulanır. Sezon ödülü çevrimiçi sezon numarası ilerletildiğinde kaydedilir.

PM onayıyla `20261202160000_lig_ekonomisi.sql` migration’ı uygulanır. Ek cron çağrısı gerekmez.

## Kurulum

1. Uygulamanın yayınlandığı ortamda sunucu ortam değişkeni olarak `CRON_SECRET` tanımlayın. Güçlü ve rastgele bir değer kullanın. Ortam değişikliğinin etkin olması için gerekiyorsa uygulamayı yeniden yayınlayın.
2. GitHub'da FUTBALLION deposunu açın. **Settings → Secrets and variables → Actions → Secrets** yolunu izleyin.
3. **New repository secret** düğmesine tıklayın. Adı `MATCHDAY_URL`, değeri ise maç günü uç noktasının tam HTTPS adresi olsun. Örnek adres `https://ornek.example/api/cron/matchday`. **Add secret** ile kaydedin.
4. Aynı şekilde `CRON_SECRET` adlı bir depo sırrı ekleyin. Uygulamanın yayın ortamındaki `CRON_SECRET` değerini aynen girin. Bu değeri koda veya PR'a yazmayın.
5. İş akışı dosyası varsayılan dala alındığında beş dakikalık tetikleme devreye girer.

## Elle çalıştırma

1. GitHub deposunda **Actions → Maç günü zamanlayıcısı** sayfasını açın.
2. **Run workflow** düğmesine tıklayın. Varsayılan dalı seçip **Run workflow** ile başlatın. Elle tetikleme, zamanı gelmiş maçları oynatabilir.
3. Çalıştırmayı açıp **Maç günü uç noktasını çağır** adımının günlüğüne bakın. Başarılı bir istek, oynanacak maç bulunmadığında da yeşil görünür. Sırlardan biri eksikse çalışma yeşil biter ve günlükte çağrının atlandığı yazar. Bağlantı veya HTTP hatasında adım kırmızı görünür.

[GitHub Actions sırları](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) · [GitHub Actions tetikleyicileri](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)

## Tarayıcı bildirimleri (GEL-06)

Maç günü zamanlayıcısı her çalıştığında bildirim döngüsünü de çalıştırır. Önce bildirimleri kuyruğa alır, sonra gönderir:

- **Maç hatırlatma:** Başlamaya 15 dk kala gönderilir. Metin: "Taktiğin X dk sonra kilitlenecek."
- **Maç başladı:** İlk yarı yayını başlayınca, canlı izleme linkiyle gönderilir.
- **Maç sonucu:** Yalnızca ikinci yarı yayını **bittikten sonra** kuyruğa girer. Bildirim yayından önce sonucu göstermez.

Veritabanı tetikleyicileri şu olayları da kuyruğa ekler (`20261204110000_bildirim_olaylari.sql`). Bunlar zamanlayıcının bir sonraki çalışmasında, yani en geç 5 dk içinde gider:

- **Teklifin geçildi:** Önceki en yüksek teklifi veren kulübe gider.
- **Açık artırma:** Kazanan kulübe "kazandın", diğer teklif verenlere "kaybettin" gider.
- **İnşaat bitti:** Tesis seviyesi artınca gider.
- **Sakatlık ve ceza:** Maçta olduysa, kulübün maç yayını **bittikten sonra** gider (spoiler yok).

Bildirim metinleri tek kaynaktan, `packages/notify` şablonlarından gelir. Bildirim eklenemezse asıl işlem (teklif, maç sonu, tesis) bozulmaz. Sezon sonu ve sözleşme bildirimleri, bu işlemler oyuna eklenince bağlanacak.

Bildirimlere şu kurallar uygulanır:

- **Gece sessizliği:** Varsayılan 23:00–08:00 (Türkiye saati). Oyuncu bu aralığı profilinden değiştirebilir.
- **Saatlik sınır:** Saatte en çok 4 bildirim gider. Fazlası tek bir özet bildirimde toplanır.
- **Tek gönderim:** Aynı olay iki kez kuyruğa girmez. İki zamanlayıcı aynı anda çalışırsa da aynı bildirimi ikisi birden göndermez.

### Kurulum

1. Bir kez VAPID anahtar çifti üretin: `npx web-push generate-vapid-keys`
2. Yayın ortamına üç ortam değişkeni ekleyin:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: açık anahtar.
   - `VAPID_PRIVATE_KEY`: gizli anahtar.
   - `VAPID_SUBJECT`: iletişim adresi, örneğin `mailto:...`.
   Gizli anahtarı koda, PR'a veya sohbete yazmayın.
3. PM `supabase/migrations/20261204100000_web_bildirim.sql` ve `20261204110000_bildirim_olaylari.sql` dosyalarını sırayla uygular.

Anahtarlar tanımlı değilse bildirimler kuyrukta bekler ve 7 gün sonra silinir. Maç günü bundan etkilenmez.

iPhone ve iPad'de web push yalnızca oyun ana ekrana eklenip oradan açılınca çalışır. Profildeki ayar bunu oyuncuya açıklar.
