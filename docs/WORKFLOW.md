# Nasıl Çalışırız? (İnsanlar için rehber)

Kodlama bilmenize gerek yok. AI (Claude Code veya Codex) kodu yazar; sizin işiniz **ne istediğinizi anlatmak, sonucu denemek ve bu düzene uymak.**

## Temel fikir: herkes kendi "kopyasında" çalışır
- **GitHub** = kodun ortak, asıl hali. Buna `main` dalı denir.
- **Dal (branch)** = sizin kişisel çalışma kopyanız. Başkasının işini bozmazsınız.
- **Pull Request (PR)** = "benim kopyamdaki değişikliği asıl koda ekleyelim mi?" isteği. Bir ekip arkadaşı bakar, onaylar, eklenir.
- **Issue** = yapılacak bir iş kartı. Herkes aynı anda farklı kartta çalışır.

Çakışma, iki kişinin **aynı dosyayı aynı anda** değiştirmesiyle olur. Kurallarımız bunu engellemek için var.

## İlk kurulum (bir kere)
> **En kolay yol:** [ONBOARDING_PROMPT.md](ONBOARDING_PROMPT.md) içindeki tek prompt'u Claude Code'a veya Codex'e yapıştırın. Aşağıdaki adımların hepsini AI sizin yerinize yapar.

Elle kurmak isterseniz:
1. Git, Node.js ve GitHub CLI kurun (PowerShell'de):
   ```powershell
   winget install Git.Git OpenJS.NodeJS.LTS GitHub.cli
   ```
2. Yeni bir PowerShell açın, pnpm'i açın ve GitHub'a giriş yapın:
   ```powershell
   npm install -g pnpm
   gh auth login
   ```
3. Projeyi indirin (**OneDrive/Masaüstü dışında** bir yere, örn. `C:\dev`):
   ```powershell
   mkdir C:\dev; cd C:\dev; gh repo clone <kullanici>/FUTBALLION; cd FUTBALLION; pnpm install
   ```
4. Claude Code veya Codex'i bu klasörde açın.

## Her iş için döngü
1. **Kart seç:** GitHub → Projects panosunda boş bir issue'yu kendinize atayın. Atanmamış işe başlamayın.
2. **AI'a söyleyin:** "Issue #12 üzerinde çalışacağım, adım Ali. Dal aç ve başla." AI `AGENTS.md`'yi okuyup dalı açar.
3. **Ne istediğinizi anlatın:** ekran nasıl görünsün, ne olsun. AI yazar.
4. **Deneyin:** "Oyunu çalıştır" deyin, tarayıcıda bakın. Beğenmezseniz düzeltme isteyin.
5. **Bitirin:** "Kontrolleri çalıştır ve PR aç" deyin.
6. **Haber verin:** WhatsApp/Discord grubuna PR linkini atın. Bir arkadaş Vercel önizleme linkinden dener, onaylar, **Merge** der.
7. **Güncel kalın:** Her oturuma başlarken AI'a "main'den güncelle" deyin (AGENTS.md bunu zaten söylüyor).

## Altın kurallar
- `main` dalında asla çalışmayın.
- Bir PR = bir iş = en fazla 1–2 günlük iş. Büyükse bölün.
- Ortak dosyalar (`packages/shared`, `supabase/migrations`, paket ekleme) için önce grupta konuşun.
- Veritabanı değişikliğini haftanın "DB sorumlusu" yapar.
- Şifre/API anahtarı asla gruba veya koda yapıştırılmaz.

## Çakışma (conflict) olursa
Panik yok. AI'a deyin: "main ile çakışma var, çöz ve ne yaptığını anlat." Emin değilseniz değişikliği yapan arkadaşla konuşun.

## Claude Code mu, Codex mi?
İkisi de aynı `AGENTS.md` kurallarını okur (`CLAUDE.md` onu içe aktarır). Kim hangisini isterse kullanır; önemli olan aynı düzen.
