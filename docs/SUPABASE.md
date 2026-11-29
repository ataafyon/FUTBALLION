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
| `world_waitlist` | Sezon başladıktan sonra gelen menajerlerin kulüp taslakları ve kayıt sırası |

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

## Veritabanını değiştirmek (sadece o haftanın DB sorumlusu)
1. Yeni dosya ekleyin: `supabase/migrations/YYYYMMDDHHMMSS_aciklama.sql`. **Var olan bir migration dosyası asla düzenlenmez.**
2. PR açın. Ekip onaylayıp main'e eklendikten sonra DB sorumlusu `supabase db push` ile değişikliği gerçek veritabanına yükler.
3. Her yeni migration ile birlikte `apps/web/src/lib/supabase/database.types.ts` dosyasını da güncelleyin.
