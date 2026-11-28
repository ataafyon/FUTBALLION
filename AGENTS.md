# FUTBALLION — AI Ajanları İçin Kurallar

Bu dosya Claude Code ve Codex için **tek doğruluk kaynağıdır**. `CLAUDE.md` sadece bu dosyayı içe aktarır.
Ekip kodlama bilmiyor: açıklamaları Türkçe, kısa ve sade yap. Kod içi isimler İngilizce, yorumlar Türkçe olabilir.

## Proje
OSM tarzı, online çok oyunculu, web tarayıcı futbol menajerlik oyunu.
- `apps/web` — Next.js (App Router) + TypeScript + Tailwind arayüz
- `packages/engine` — maç simülasyonu. Saf TypeScript, tohumlu (seed) ve deterministik. React/DB kodu YOK.
- `packages/shared` — ortak tipler (Player, Team, MatchResult…)
- `supabase/migrations` — veritabanı değişiklikleri (Supabase/Postgres)
- `docs/` — oyun tasarımı, yol haritası, kararlar. Kod yazmadan önce ilgili dokümanı oku.

## Komutlar (kök klasörde)
- `pnpm install` — bağımlılıkları kur
- `pnpm dev` — oyunu çalıştır → http://localhost:3000
- `pnpm test` — testler
- `pnpm lint` — tip ve stil kontrolü
- `pnpm build` — üretim derlemesi
PR açmadan önce `pnpm lint && pnpm test && pnpm build` hepsi geçmeli.

## Çakışmayı önleyen kurallar (ZORUNLU)
1. **Her oturumun başında:** `git status` bak. Sonra `git fetch origin` ve `git rebase origin/main` (veya merge) ile dalı güncelle. Kaydedilmemiş değişiklik varsa önce kullanıcıya sor.
2. **`main` dalına asla doğrudan commit/push yapma.** Kullanıcı `main` üzerindeyse, işe başlamadan dal aç: `<isim>/<kisa-konu>` (örn. `ali/kadro-ekrani`). İsmi bilmiyorsan sor.
3. **Bir dal = bir GitHub Issue.** Kullanıcıdan issue numarasını öğren; commit ve PR açıklamasında `#numara` belirt (`Closes #12`).
4. **Sadece görevin klasörüne dokun.** Bir özellik `apps/web/src/features/<ozellik>/` ve gerekiyorsa `apps/web/src/app/<sayfa>/` altında yaşar. Başka bir özelliğin klasörünü değiştirmen gerekiyorsa DUR ve kullanıcıya söyle.
5. **Ortak dosyalar** — şunları değiştirmek gerekiyorsa önce kullanıcıya söyle; ayrı, küçük bir PR olmalı:
   - `packages/shared/**` (tip sözleşmesi)
   - `supabase/migrations/**` (veritabanı)
   - `package.json`, `pnpm-lock.yaml` (yeni paket eklemek)
   - `AGENTS.md`, `CLAUDE.md`, `.github/**`, kök config dosyaları
6. **Migration:** yeni dosya adı `YYYYMMDDHHMMSS_aciklama.sql`. Var olan migration'ı asla düzenleme; yenisini ekle.
7. **Küçük PR:** tek konu, yaklaşık 400 satırı geçmesin. Büyükse kullanıcıya bölmeyi öner.
8. **Kararları yaz:** oyun kuralı veya mimari bir karar verildiyse `docs/decisions/` altına kısa bir dosya ekle (`NNNN-baslik.md`).
9. **Gizli bilgiler:** API anahtarı/şifre asla koda veya commit'e girmez. `.env.local` kullan (git'e girmez); örnek değerler `.env.example`'a.
10. **Gerçek kulüp/oyuncu isimleri kullanma** — kurgusal veri.

## Kod kuralları
- TypeScript `strict`. `any` kullanma.
- Maç motoru deterministik kalmalı: `Math.random()` değil, `createRng(seed)` kullan.
- Oyun mantığı (hesaplamalar) UI bileşenlerinin içine değil, `packages/engine` veya `features/<x>/lib` içine.
- Yeni mantık = yeni test (`*.test.ts`, vitest).
- Online oyunda karar sunucuda verilir: maç sonucu, para, transfer gibi şeyler istemciye (tarayıcıya) güvenilerek hesaplanmaz.
- **Adil oyun (en önemli kural, `docs/GAME_DESIGN.md` §0):** herkes eşit başlar, sadece kararlar fark yaratır. Kodun bir hileye/açığa izin vermediğini kontrol et: menajer kendi bütçesini, oyuncu özelliklerini, tesis seviyesini doğrudan değiştirebiliyor mu? Başka kulübün verisine yazabiliyor mu? Maç seed'i veya sonucu önceden görülebiliyor mu? Aynı işlem iki kez gönderilince iki kez sayılıyor mu? Bunlardan biri "evet" ise PR açma, düzelt.

## İş bitince
1. `pnpm lint && pnpm test && pnpm build`
2. Commit (anlamlı Türkçe veya İngilizce mesaj, issue numarasıyla)
3. `git push -u origin <dal>` ve `gh pr create` — PR şablonunu doldur.
4. Kullanıcıya ne yaptığını sade dille, 3–5 cümlede anlat.
