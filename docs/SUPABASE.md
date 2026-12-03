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
| `leagues` | Dünyanın ligleri: 1. Lig ile başlar, yönetici alt lig ekler (`active=false` olan lig sezon arasında açılır) |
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

## Kulüp defteri (#472)

`club_ledger` maç gelirlerini, giderleri ve sezon ödüllerini tutar. Bütçe, deftere eklenen tutar kadar aynı işlemde değişir. Lig ve dostluk maçlarının bilet payları kendi kurallarına göre kaydedilir. Lig kademesi ve sıralama kapanan sezonun fikstüründen alınır. Sezon ödülü, `worlds.season_number` ilerlediğinde tamamlanan ligler için bir kez işlenir.

`recent_club_match_ledger` son beş maçın satırlarını döndürür. Defterin RLS kuralı yalnızca kulübün menajerine okuma hakkı verir.

PM onayıyla uygulanacak migration `20261202160000_lig_ekonomisi.sql`. Uygulamadan sonra test veritabanında [ekonomi SQL regresyonunu](../packages/fairplay/economy-rpc-regression.sql) çalıştırın.

## Veritabanını değiştirmek (sadece o haftanın DB sorumlusu)
1. Yeni dosya ekleyin: `supabase/migrations/YYYYMMDDHHMMSS_aciklama.sql`. **Var olan bir migration dosyası asla düzenlenmez.**
2. PR açın. Ekip onaylayıp main'e eklendikten sonra DB sorumlusu `supabase db push` ile değişikliği gerçek veritabanına yükler.
3. Her yeni migration ile birlikte `apps/web/src/lib/supabase/database.types.ts` dosyasını da güncelleyin.

## Adil oyun (#307)

Üyelik onayı migration'ı uygulandıktan sonra PM, yeni migration'ı Supabase projesine uygular. Migration saatlik özet temizliği için Supabase Cron (`pg_cron`) kullanır. Dağıtımdan önce `apps/web/.env.local` veya dağıtım ortamına uzun, rastgele bir `FAIRPLAY_HMAC_SECRET` girin. `SUPABASE_SECRET_KEY` yalnızca sunucuda kalır. HMAC anahtarı değiştiğinde eski ve yeni özetler birbiriyle eşleşmez.

Giriş ve kulüp kurma sırasında tarayıcıda üretilen kalıcı cihaz kimliği HMAC-SHA256 ile özetlenir. Ağ özeti IPv4 için /24, IPv6 için /48 önekinden ayrı bir HMAC ile üretilir. Vercel'de platformun `x-vercel-forwarded-for` başlığı kullanılır. Diğer dağıtımlarda ağ özeti için FAIRPLAY_TRUST_PROXY=1 ayarlanmalı. Güvenilen ters vekil istemcinin gönderebileceği `x-futballion-client-ip` başlığını silmeli ve gerçek istemci adresiyle yeniden yazmalıdır. Bu başlık yoksa veya geçersizse yalnızca cihaz özeti tutulur. Adil oyun tablolarına ve uygulama günlüklerine ham IP yazılmaz. Özetler son kayıttan 90 gün sonra kontrollerden çıkar ve saatlik işte fiziksel olarak silinir.

Web sunucusu dünyaya katılım için `join_world_fairplay` çağrısını yapar. Cihaz kontrolünden sonra mevcut `join_world` fonksiyonu katılım ve eşit başlangıç kurallarını uygular. Dünya kilidi altında cihaz kontrolü yapılır. Sezon başında bekleme listesinden alım da aynı kontrolden geçer. Ortak ağ tek başına kulüp kurmayı engellemez. Ortak cihaz veya ağı olan kulüpler arasında teklif ve satış engellenir. Fiyatı şüpheli satış incelemeye kadar açık artırma bütçe rezervini korur. Yönetici onayından sonra sonraki `settle_auctions()` çağrısı normal kadro, bütçe ve bağlantı kontrollerini de yapar. Geri alınan fiyat incelemesinde sonraki çağrı ilanı satılmadan kapatır. Diğer işaretlerde yönetici kararı incelemeyi kapatır.

Eşiklerin tek doğruluk kaynağı `packages/fairplay/src/rules.ts` içindeki `FAIRPLAY_RULES` değerleridir. SQL'deki `fairplay_rules()` aynı değerleri uygular ve paket testi eşitliği kontrol eder. Piyasa değeri SQL'de oyuncunun kayıtlı verisinden, `@futballion/valuation` ve `@futballion/engine` formülleriyle hesaplanır. Alt sınır %40 ve üst sınır %250 dahil olmak üzere satış incelemeye gider. Transfer geçmişi migration sonrasında tamamlanan satışlardan başlar.

Dünya ekranındaki incelemeler, üyeliği onaylanmış ve `public.profiles.is_admin` alanı etkin olan yöneticilere açıktır. RPC yetkiyi `is_membership_admin()` üzerinden denetler. Çalışan migration bulunan ayrı bir test veritabanında `packages/fairplay/rpc-regression.sql` dosyasını çalıştırarak cihaz, teklif, fiyat ve yetki kontrollerini doğrulayabilirsiniz.
