# Supabase (veritabanı ve giriş)

Supabase, oyunun sunucusudur: Postgres veritabanı + kullanıcı girişi.
Bölge: **Central EU (Frankfurt)**.

## Yerelde çalıştırmak için
1. `apps/web/.env.example` dosyasını kopyalayın ve adını `apps/web/.env.local` yapın.
2. İki değeri doldurun: Supabase → **Project Settings → API Keys** → **Project URL** ve **Publishable key**.
3. `pnpm dev`

`.env.local` git'e girmez. Şunlar **asla** koda, commit'e veya sohbete yazılmaz:
- **Secret key** (`sb_secret_...`) veya **service_role** anahtarı
- veritabanı şifresi

## Kullanıcı adıyla üyelik (#337)

PM, üyelik migration’ını inceleyip uyguladıktan sonra Authentication → Providers → Email bölümünde **Confirm email** ayarını kapatır. Uygulama kullanıcı adından yalnızca Auth için kullanılan bir `@uye.futballion.invalid` adresi üretir. Bu adrese doğrulama postası ulaşmaz, bu yüzden kayıt açılmadan önce ayar değişmelidir. Auth parola ayarlarında en az sekiz karakter ve harf ile rakam şartını da uygulayın.

Migration mevcut profilleri onaylar ve benzersiz kullanıcı adları üretir. PM listeyi gözden geçirir ve ekip üyelerinin mevcut profil kimlikleriyle ilk yöneticileri belirler. SQL Editor’da güncellenecek alan `public.profiles.is_admin` değeridir. Yeni üyeler beklemede başlar ve yöneticiler `/yonetim/uyeler` ekranından karar verir. Eski hesaplar mevcut e-posta adresleriyle giriş yapar.

## Tablolar (`supabase/migrations`)
| Tablo | İçerik |
|---|---|
| `profiles` | Menajer adı; kayıt olunca otomatik açılır |
| `worlds` | Dünya, davet kodu, sezon |
| `leagues` | Dünya başına 3 lig (kademe 1–3) |
| `clubs` | Kulüp: ad, kısaltma, logo, forma, bütçe, tesisler; `manager_id` boşsa kulübü bot yönetir |
| `players` | Oyuncular: rol, mevki hattı, özellikler, kondisyon, sakatlık… |
| `fixtures` | Fikstür ve maç sonuçları |
| `tactics` | Kulübün taktiği (rakipler göremez) |
| `world_waitlist` | Sezon başladıktan sonra gelen menajerlerin kulüp taslakları ve kayıt sırası |
| `auctions` | Dünyanın açık artırma ilanları ve durumları |
| `bids` | Açık artırmalardaki teklif geçmişi |

## Güvenlik kuralları (RLS)
- Giriş yapmamış kişi hiçbir oyun verisini göremez.
- Herkes sadece **üyesi olduğu dünyanın** verisini okuyabilir.
- Tarayıcıdan sadece şunlar değiştirilebilir:
  - kendi menajer adı
  - kendi kulübünün logosu ve formaları
  - kendi oyuncularının adı, forma numarası ve görünümü
  - kendi taktiği
- Kulüp kurma, dünyaya katılma, maç sonuçları, para, özellikler ve transferler sadece sunucu fonksiyonlarıyla yazılır. Bu fonksiyonlar ilgili kartlarda eklenecek.
- Menajer sadece kendi bekleme kayıtlarını okuyabilir ve silebilir. Kayıt ekleme ve kulüp atama sunucuda yapılır.

## Sezon başında dünyaya katılma (#201)

- `join_world`, güncel sezonun dünyadaki en erken maç saatinden itibaren doğrulanmış kulüp taslağını bekleme listesine ekler. Tekrar başvuru kayıt sırasını değiştirmez.
- Çevrimiçi sezon geçişinde, ilk maçtan önce lig geçişlerini ve yeni sezon fikstürünü yazın, ardından aynı işlemde `worlds.season_number` değerini ilerletin. Bu güncelleme, `admit_waitlist(p_world_id)` fonksiyonunu tetikler. Çevrimiçi sezonu ilerleten bir uygulama akışı henüz yok.
- `service_role`, yeni fikstür hazırsa ilk maçtan önce `admit_waitlist` fonksiyonunu tekrar çağırabilir. Fonksiyon 3. Lig botlarını kayıt sırasıyla devreder. Yer kalmazsa sonraki kayıtlar listede kalır.
- Dünya ekranı, sonraki sezonun ilk maç saati kaydedilince kalan gün sayısını gösterir. Bu kartın Supabase tipleri, #201 kapsamı içinde dünya özelliğinde tanımlıdır.

## Oyuncu rolleri ve kaleci kuralı (#245)

- `players.role` zorunludur ve tasarım kararındaki 14 rolden birini alır. Veritabanı, `position` değerinin rolün hattıyla eşleşmesini denetler. Migration mevcut oyuncuları GK → GK, DF → CB, MF → CM ve FW → ST olarak dönüştürür.
- `join_world` oyuncunun rolünü doğrular ve kadroda en az iki GK arar. `assign_world_club`, `position` değerini rolden üretir. Yalnızca eski mevki hattını gönderen istemciler ve mevcut bekleme kayıtları da bu dönüşümle çalışır.
- `validate_tactic_lineup` taktik eklenirken veya güncellenirken ilk sırada GK rolü ister ve ilk 11’in kalanında kaleciye izin vermez. Yedeklere kaleci eklenebilir.
- `worldgen` her bot için tasarımdaki 25 kişilik rol dağılımını üretir. Mevcut web yazıcısı sadece `position` gönderdiği için veritabanı bu kayıtlarda hattın varsayılan rolünü kullanır. Ayrıntılı rolleri saklamak için bot yazıcısı ve Supabase tipleri güncellenmelidir.

## Maç seed'i ve sonuç erişimi

- Bekleyen maçlar seed olmadan kaydedilir. Maç günü cron'u, başlama saati geldiğinde `next_due_matchday_fixture` fonksiyonunu çağırır. Veritabanı kriptografik bir seed üretip saklar. Sonraki denemelerde aynı seed kullanılır. Fonksiyonu sadece `service_role` çalıştırabilir.
- Giriş yapan üyeler fikstür bilgilerini okuyabilir. Sonucu okumak için `member_fixtures` görünümü kullanılır. Görünüm sadece üye olunan dünyaları döndürür, seed içermez ve başlama saatinden itibaren 90 dakika boyunca sonucu `null` gösterir. Bu süre maç senaryosunun normal oynatma hızına karşılık gelir.
- Fikstür ekranı yayına alınmadan önce `fixtures.select("*")` sorgusu `member_fixtures` görünümüne geçirilmeli ve sonuç eşlemesinin seed bağımlılığı kaldırılmalıdır. Supabase tipleri de yeni görünüme ve boş olabilen seed sütununa göre güncellenmelidir.

## Transfer açık artırmaları

Dünya üyeleri ilanları ve teklif geçmişini okuyabilir. İlanları sunucu `service_role` ile ekler. Varsayılan süre 24 saattir ve bir oyuncunun aynı anda tek açık ilanı olabilir.

Menajer `place_bid(p_auction, p_amount)` ile kendi kulübü adına teklif verir ve teklif kimliğini alır. İlk teklif başlangıç fiyatına ulaşmalı, sonraki teklifler en az %5 artmalı ve artış yukarı yuvarlanır. Son 5 dakikada kabul edilen teklif mevcut bitişe 5 dakika ekler. Sonuçlandırılmamış ilanlarda sadece önde olan teklif tutarı ve bir kadro yeri ayrılır. Harcanabilir bütçeyi hesaplayan diğer sunucu işlemleri de bu ayrılan tutarı düşmelidir.

Süre dolunca `service_role` ile `settle_auctions()` çağrılır. En yüksek teklif geçerliyse oyuncu ve para tek işlemde el değiştirir. Teklifsiz veya artık tamamlanamayan ilan `unsold` olarak kapanır. Alıcıda forma numarası doluysa ilk boş numara atanır.


## Tesis geliştirme

- `start_facility_upgrade(p_club, p_type)` çağrısını kulübün menajeri yapar. Sunucu seviye sınırını, kulüpte açık inşaat olup olmadığını ve bütçeyi kontrol eder. Bütçeyi düşüp süreyi aynı işlemde kaydeder ve güncel tesisleri döndürür.
- `clubs.facilities` her tesis için `{ "level": 1, "upgradeCompletesAt": null }` biçimini kullanır. İnşaat sırasında mevcut seviye ve UTC bitiş zamanı saklanır. Maliyet `upgradeBase × adım²`, süre `adım × 24 saat` olarak hesaplanır. Adım, hedef seviyeden 1 çıkarılarak bulunur.
- Cron, `service_role` ile `complete_facility_upgrades()` çağırır. Fonksiyon süresi dolan inşaatların seviyesini artırır, bitiş zamanını temizler ve güncellenen kulüp sayısını döndürür. Yeni bir inşaat başlatılırken süresi dolmuş işler de hesaba katılır.

## Veritabanını değiştirmek (sadece o haftanın DB sorumlusu)
1. Yeni dosya ekleyin: `supabase/migrations/YYYYMMDDHHMMSS_aciklama.sql`. **Var olan bir migration dosyası asla düzenlenmez.**
2. PR açın. Ekip onaylayıp main'e eklendikten sonra DB sorumlusu `supabase db push` ile değişikliği gerçek veritabanına yükler.
3. Her yeni migration ile birlikte `apps/web/src/lib/supabase/database.types.ts` dosyasını da güncelleyin.
