# FUTBALLION devir rehberi

Bu belge, projeyi devralan kişinin (geliştirici, PM veya sunucu yöneticisi) tek başına devam edebilmesi için yazıldı.
Güncel tutun: kural, erişim veya yayın düzeni değişince burayı da değiştirin.

## 1. Proje bir bakışta

FUTBALLION, tarayıcıda oynanan çok oyunculu bir futbol menajerlik oyunudur (OSM benzeri). Menajerler bir **dünya**ya katılır, kulüplerini yönetir; maçları sunucu her gün belirli saatlerde oynatır ve canlı (2D/3D) yayınlar.

| Parça | Nerede |
|---|---|
| Kod | GitHub: `ataafyon/FUTBALLION` (herkese açık, `main` dalı esas) |
| Web uygulaması | `apps/web` — Next.js 16 (App Router), TypeScript, Tailwind |
| Oyun mantığı | `packages/*` — saf TypeScript paketleri (motor, lig, ekonomi, transfer…). Harita: [ARCHITECTURE.md](ARCHITECTURE.md) |
| Veritabanı + giriş | Supabase (Postgres + Auth), bölge Frankfurt. Şema: `supabase/migrations` |
| Maç zamanlayıcısı | `/api/cron/matchday` uç noktası, dakikada bir çağrılır. Bkz. bölüm 6 |
| Sunucu | Şu an PM'in bilgisayarı + geçici tünel. Kalıcı sunucuya kurulum: [../deploy/README.md](../deploy/README.md) |

Diğer belgeler: [GAME_DESIGN.md](GAME_DESIGN.md) (oyun kuralları), [SUPABASE.md](SUPABASE.md), [ZAMANLAYICI.md](ZAMANLAYICI.md), [CANLI_MAC.md](CANLI_MAC.md), [WORKFLOW.md](WORKFLOW.md) (ekip çalışma düzeni), [decisions/](decisions) (karar kayıtları), [../tools/pm/README.md](../tools/pm/README.md) (Codex şeritleri).

## 2. Erişimler ve sahiplik

Şifre, anahtar veya kişisel bilgi bu belgeye **yazılmaz**; yalnızca nerede olduğu yazılır.

| Erişim | Sahibi / nasıl verilir |
|---|---|
| GitHub deposu | Sahip: `ataafyon`. Ekip: `meteafyon`, `pexert` (yazma yetkisi). Yeni kişi: Settings → Collaborators. |
| Supabase projesi | Sahibin hesabında. Yeni kişi: Supabase → Organization → Team → **Invite**. Gizli anahtarı (Secret key) kişi kendisi panelden alır; anahtar kimseye mesajla gönderilmez. |
| Sunucu (VPS) ve alan adı | Satın alan kişinin hesabında. SSH erişimi **anahtarla** verilir (şifre paylaşılmaz). |
| Oyun içi yönetici | Ayrı bir yönetici hesabı (`profiles.is_admin = true`). Oyunun sahibi kendi oyuncu hesabıyla **normal oyuncu** olarak oynar; oyuncu hesabı yönetici yapılmaz. |
| Test hesapları | `testyonetici`, `testmenajer`, `testbasvuru`: yalnızca test dünyalarında kullanılır, gerçek dünyaya asla katılmaz. |

Gizli değerler: `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `FAIRPLAY_HMAC_SECRET` ve veritabanı şifresi. Bunlar yalnızca sunucudaki ortam dosyasında (`/etc/futballion/web.env`) veya yerelde `apps/web/.env.local`'da durur. Koda, commit'e, PR'a, sohbete yazılmaz.

## 3. Değişmez kurallar

1. **Adil oyun.** Herkes tamamen eşit başlar (bütçe, oyuncu özellikleri, tesisler; botlarla da aynı). Sonuçları yalnızca menajerin kararları belirler. Bütün oyun durumu sunucuda tutulur; istemci hiçbir sonucu, tohumu (seed) veya gizli bilgiyi göremez ve yazamaz. Hile/açık bulunursa önce o kapatılır.
2. **Oyun içinde öneri yok.** Menajere "şunu yap", uyarı veya tahmin gösterilmez; yalnızca olgular gösterilir.
3. **Yönetici araçları oyunculardan gizlidir** (yönetici menüsü yalnızca `is_admin` hesaplarda görünür).
4. **Veritabanı değişiklikleri** önce incelenir, test edilir ve oyunun sahibinin açık onayıyla uygulanır (bölüm 5).
5. **Kişisel e-posta commit'lenmez.** Depo herkese açık; git e-postası GitHub'ın `…@users.noreply.github.com` adresi olmalı (`git config user.email`). GitHub → Settings → Emails → "Keep my email addresses private" açık olmalı.
6. Kart/PR açıklamaları ve oyun metinleri Türkçe; oyunda "sen" dili.
7. 3D görsel işler Codex kartlarıyla yapılır; PM inceler ve birleştirir.

## 4. Günlük çalışma

- **Yerel kurulum:** [WORKFLOW.md](WORKFLOW.md) ve [ONBOARDING_PROMPT.md](ONBOARDING_PROMPT.md). Kısaca: Node.js LTS, `corepack enable`, `pnpm install`, `apps/web/.env.local` (şablon `.env.example`), `pnpm dev`.
- **Kontroller (CI ile aynı):** `pnpm lint`, `pnpm test`, `pnpm test:sql`, `pnpm build`. CI (GitHub Actions) her PR'da bunları ve e2e testlerini çalıştırır; yeşil olmayan PR birleştirilmez.
- **İş akışı:** her iş bir GitHub kartı (issue) → dal → PR → CI → inceleme → squash-merge. Kartta **Klasör** bölümü (dokunulacak yerler) ve bağımlılıklar yazılır.
- **Codex ile kart yaptırma:** [../tools/pm/README.md](../tools/pm/README.md).
- **Ekip arkadaşının eski PR'ı:** dalı zorla itmeden güncelleyin (`git merge origin/main`, çakışmayı çözün, push). Büyük ekran çakışmalarında (ör. canlı maç ekranı) PR sahibine korunacak özellikleri yazıp ona bırakın.

## 5. Veritabanı değişiklikleri

Supabase'e migration'lar **SQL Editor** üzerinden elle uygulanır (CLI kullanılmıyor). Sıra önemlidir; dosya adları tarih sırasıdır.

1. Yeni dosya: `supabase/migrations/YYYYMMDDHHMMSS_kisa_ad.sql` (main'deki en son dosyadan sonraki zaman).
2. Mevcut fonksiyon değişiyorsa `create or replace` kullanın (yetkiler korunur). Yeni fonksiyonlara açık `revoke … from public, anon, authenticated, service_role` + gereken `grant` yazın.
3. Test: `pnpm test:sql` — bütün migration'ları bellekte çalışan bir Postgres'e (PGlite) uygular ve `packages/fairplay/*-regression.sql` testlerini çalıştırır. Yeni kurallar için regresyon dosyasına test ekleyin (her test `begin … rollback` içinde).
4. PR'da migration'ı açıkça belirtin. Uygulama kodu yeni sütun/fonksiyon kullanıyorsa **önce migration uygulanır, sonra kod yayınlanır**.
5. Oyunun sahibi onaylayınca: Supabase → SQL Editor → dosyanın tamamını yapıştır → Run. "Destructive operation" uyarısı kısıt değiştirmede normaldir; veri silen komut varsa ayrıca kontrol edin.
6. Doğrulama sorgusu çalıştırın (yeni fonksiyon/sütun var mı, yetkiler doğru mu), sonra PR'ı birleştirip yayınlayın.

En son uygulanan migration (bu belge yazıldığında): `20261203220000_kupa_kurasi_3_haftadan_sonra.sql`. Onay bekleyen: `20261204120000_sezon_sonu_yaslanma_emeklilik.sql`.

Supabase ücretsiz planda otomatik yedek yoktur. Gerçek oyuncular gelmeden ücretli plana geçilmesi (günlük yedek) önerilir.

## 6. Zamanlayıcı ne yapar

`/api/cron/matchday` (Authorization: `Bearer CRON_SECRET`) her çağrıda sırayla:

1. Süresi dolan tesis inşaatlarını tamamlar.
2. Akademi yetiştirmelerini tamamlar.
3. Zamanı gelen maçları oynatır (iki devre, devre arası 3 dk; antrenman kilidi; kupa maçında 90' berabereyse uzatma ve penaltılar).
4. Açık artırmaları sonuçlandırır, gece bot transfer ilanlarını açar.
5. Kupa kurasını kontrol eder (ligin 3. haftası bitince çekilir).
6. Sezon bittiyse yeni sezonu başlatır (bölüm 7).

Çağrı kaçarsa sorun olmaz; bir sonraki çağrı gecikmiş işleri yapar. Zamanlayıcı **tek bir yerde** çalışmalıdır.

## 7. Oyun takvimi (özet)

- Yeni dünya **tek ligle** (16 kulüp) başlar; ilk maçlar dünya kurulduktan 2 gün sonra. Lig maçları iki günde bir; sezon 30 hafta.
- Yönetici **Yönetici → Dünya ayarları**'ndan alt lig ekler; lig 16 bot kulüple kurulur ve **sezon arasında** açılır. Tek ligde düşme yoktur; birden fazla açık ligde ilk 3 çıkar, son 3 düşer.
- Yeni menajer boş bot kulübü olan en alt açık lige girer; yer yoksa veya sezon başladıysa bekleme listesine alınır.
- **Kupa:** her açık lig her sezon 16 takımlı eleme; kura 3. haftadan sonra; turlar 4, 11, 19, 27. haftaların ertesi günü; tarafsız saha, uzatma + penaltı; bilet geliri lig maçının 2 katı ve yarı yarıya; ödül 150.000 / 90.000 / 50.000 + 50.000; kupa kulüp profiline yazılır.
- **Sezon geçişi:** tüm lig maçları bittikten 3 saat sonra; yeni sezon 4 gün sonra başlar. Düşme/çıkma, bekleyen ligleri açma, yeni fikstür, oyuncu yaşı +1, sezon ödülleri ve bekleme listesi tek işlemde.
- **Kartlar:** direkt kırmızı 2 maç, ikinci sarıdan kırmızı 1 maç, her 5 sarı 1 maç ceza; dostluk maçları sayılmaz. Sarı kart sayacı sezon başında sıfırlanır.
- **Yaşlanma ve emeklilik (sezon geçişinde):** 31+ fiziksel özellikler 1–3, 33+ diğerleri 1–2 puan düşer; 35'te %25, 36'da %50, 37'de %75, 38+ kesin emeklilik. 18'in altına düşen bot kadroları gençlerle tamamlanır. Sözleşmeler bitmez.

Ayrıntılar ve gerekçeler: [GAME_DESIGN.md](GAME_DESIGN.md), [decisions/](decisions).

## 8. Yönetici işleri (oyun içinden)

| İş | Nerede |
|---|---|
| Üyelik başvurularını onaylama/reddetme | Yönetici → Üyelik başvuruları (`/yonetim/uyeler`) |
| Dünya kurma | Dünyalar (`/dunya`), yalnızca yönetici hesabında görünür |
| Alt lig ekleme, dünya durumunu görme | Yönetici → Dünya ayarları (`/yonetim/dunyalar`) |
| Fair play şüpheli işlemler | Yönetici ekranları (`/yonetim/...`) |

## 9. Açık işler (bu belge yazıldığında)

**İlk sezon bitmeden izlenmeli:**
- Emekli oyuncuların oyunda gösterilmesi (haberler / kulüp geçmişi): veri `retired_players` tablosunda, ekran yok.
- Canlıda henüz görülmedi: sezon geçişi, kupa maçları, uzatma/penaltı yayını, alt lig ekleme ekranı. Test dünyasında izlenmeli.

**Açılış için:**
- Kalıcı sunucu + alan adı ([../deploy/README.md](../deploy/README.md)); geçişte PM bilgisayarındaki zamanlayıcı kapatılır.
- Supabase yedek planı.
- Gerçek dünyanın kurulması, sahibin oyuncu hesabının onaylanması.
- Geçmiş yeniden yazıldığı için ekip arkadaşları depoyu yeniden klonlamalı.

**Bekleyen PR'lar:** GitHub'da açık PR listesine bakın. Önemli bağımlılıklar: #438 (TV tarzı skor kutusu) → #454 (3D oyuncu etiketleri) ve #299 (oynatma kontrolleri); #379 (forma sistemi) → #358 (forma tasarımcısı); #466 → #583. #443 bildirimler PR'ı PWA (#446) değişikliklerini de içerir.

## 10. Sık karşılaşılan sorunlar

| Sorun | Çözüm |
|---|---|
| CI'da `page-titles` testi kalıyor | Yeni sayfaya `export const metadata = { title: "…" }` ekleyin. |
| Test `server-only` paketini bulamıyor | Testte `vi.mock("server-only", () => ({}))`. |
| Golden (500 maç) testi değişti | Motor değişikliği maç sonuçlarını değiştiriyor demektir; bilerek yapılmadıysa geri alın. Bilerek yapıldıysa farkın yalnızca beklenen alanlarda olduğunu doğrulayıp `vitest -u` ile güncelleyin. |
| `localeCompare` sırası makineye göre değişiyor | Sıralamada `localeCompare(x, "en")` kullanın. |
| Next yerelde eski görünüyor | `apps/web/.next` klasörünü silip yeniden derleyin. |
