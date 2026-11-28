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

## Tablolar (`supabase/migrations`)
| Tablo | İçerik |
|---|---|
| `profiles` | Menajer adı; kayıt olunca otomatik açılır |
| `worlds` | Dünya, davet kodu, sezon |
| `leagues` | Dünya başına 3 lig (kademe 1–3) |
| `clubs` | Kulüp: ad, kısaltma, logo, forma, bütçe, tesisler; `manager_id` boşsa kulübü bot yönetir |
| `players` | Oyuncular: özellikler, kondisyon, sakatlık… |
| `fixtures` | Fikstür ve maç sonuçları |
| `tactics` | Kulübün taktiği (rakipler göremez) |

## Güvenlik kuralları (RLS)
- Giriş yapmamış kişi hiçbir oyun verisini göremez.
- Herkes sadece **üyesi olduğu dünyanın** verisini okuyabilir.
- Tarayıcıdan sadece şunlar değiştirilebilir:
  - kendi menajer adı
  - kendi kulübünün logosu ve formaları
  - kendi oyuncularının adı, forma numarası ve görünümü
  - kendi taktiği
- Kulüp kurma, dünyaya katılma, maç sonuçları, para, özellikler ve transferler sadece sunucu fonksiyonlarıyla yazılır. Bu fonksiyonlar ilgili kartlarda eklenecek.

## Maç seed'i ve sonuç erişimi

- Bekleyen maçlar seed olmadan kaydedilir. Maç günü cron'u, başlama saati geldiğinde `next_due_matchday_fixture` fonksiyonunu çağırır. Veritabanı kriptografik bir seed üretip saklar. Sonraki denemelerde aynı seed kullanılır. Fonksiyonu sadece `service_role` çalıştırabilir.
- Giriş yapan üyeler fikstür bilgilerini okuyabilir. Sonucu okumak için `member_fixtures` görünümü kullanılır. Görünüm sadece üye olunan dünyaları döndürür, seed içermez ve başlama saatinden itibaren 90 dakika boyunca sonucu `null` gösterir. Bu süre maç senaryosunun normal oynatma hızına karşılık gelir.
- Fikstür ekranı yayına alınmadan önce `fixtures.select("*")` sorgusu `member_fixtures` görünümüne geçirilmeli ve sonuç eşlemesinin seed bağımlılığı kaldırılmalıdır. Supabase tipleri de yeni görünüme ve boş olabilen seed sütununa göre güncellenmelidir.


## Tesis geliştirme

- `start_facility_upgrade(p_club, p_type)` çağrısını kulübün menajeri yapar. Sunucu seviye sınırını, kulüpte açık inşaat olup olmadığını ve bütçeyi kontrol eder. Bütçeyi düşüp süreyi aynı işlemde kaydeder ve güncel tesisleri döndürür.
- `clubs.facilities` her tesis için `{ "level": 1, "upgradeCompletesAt": null }` biçimini kullanır. İnşaat sırasında mevcut seviye ve UTC bitiş zamanı saklanır. Maliyet `upgradeBase × adım²`, süre `adım × 24 saat` olarak hesaplanır. Adım, hedef seviyeden 1 çıkarılarak bulunur.
- Cron, `service_role` ile `complete_facility_upgrades()` çağırır. Fonksiyon süresi dolan inşaatların seviyesini artırır, bitiş zamanını temizler ve güncellenen kulüp sayısını döndürür. Yeni bir inşaat başlatılırken süresi dolmuş işler de hesaba katılır.

## Veritabanını değiştirmek (sadece o haftanın DB sorumlusu)
1. Yeni dosya ekleyin: `supabase/migrations/YYYYMMDDHHMMSS_aciklama.sql`. **Var olan bir migration dosyası asla düzenlenmez.**
2. PR açın. Ekip onaylayıp main'e eklendikten sonra DB sorumlusu `supabase db push` ile değişikliği gerçek veritabanına yükler.
3. Her yeni migration ile birlikte `apps/web/src/lib/supabase/database.types.ts` dosyasını da güncelleyin.
