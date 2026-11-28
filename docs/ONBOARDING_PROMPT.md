# Ekibe Katılma — Tek Prompt

Yeni katılan kişi, aşağıdaki kutudaki metnin tamamını kendi AI'ına (Claude Code veya Codex) yapıştırır. Kurulumdan ilk PR'a kadar her adımı AI yürütür.

**Önce gereken tek şey:** Repo sahibi seni GitHub'da collaborator olarak eklemeli (**Settings → Collaborators**) ve sen de e-postayla gelen daveti kabul etmelisin.

**Nasıl kullanılır:** Claude Code veya Codex'i herhangi bir klasörde aç, metni yapıştır, Enter'a bas. Senin yapacağın tek şey AI'ın istediği onayları vermek ve GitHub kodunu tarayıcıda girmek.

```text
Merhaba! FUTBALLION adlı bir oyun projesine katılıyorum. Ben kodlama bilmiyorum; bütün teknik işleri sen yapacaksın, ben sadece senin istediğin onayları vereceğim ve tarayıcıda giriş yapacağım. Benimle her zaman Türkçe, sade ve kısa konuş. Her adımda ne yaptığını tek cümleyle söyle.

PROJE: GitHub'daki gizli repo ataafyon/FUTBALLION. Bu repo, arkadaşlarla oynanan online bir futbol menajerlik oyunu. Next.js + TypeScript ile, pnpm monorepo olarak yazılıyor. Birden fazla kişi kendi AI'ıyla aynı anda çalışıyor. Bu yüzden repodaki AGENTS.md kurallarına harfiyen uymak zorundasın.

ADIM 1 — ARAÇLAR. Bilgisayarımda git, node (LTS), gh (GitHub CLI) ve pnpm olup olmadığını kontrol et. Eksik olanları kur:
- Windows: winget install --id Git.Git -e, winget install --id OpenJS.NodeJS.LTS -e, winget install --id GitHub.cli -e, ardından npm install -g pnpm. PowerShell betik hatası (UnauthorizedAccess / SecurityError) alırsan, önce bana sorup onay al, sonra Set-ExecutionPolicy -Scope CurrentUser RemoteSigned çalıştır. Kurulumdan sonra yeni terminal açmak gerekirse PATH'i yenile veya bana söyle.
- Mac: Homebrew ile brew install git node gh, ardından npm install -g pnpm.
Windows'ta bir yönetici onay penceresi açılacaksa bana önceden "Evet'e bas" diye söyle.

ADIM 2 — GITHUB GİRİŞİ. gh auth status ile kontrol et. Giriş yapılmamışsa gh auth login --hostname github.com --git-protocol https --web komutunu çalıştır. Ekranda çıkan 8 haneli kodu bana açıkça yaz ve https://github.com/login/device adresinde bu kodu girmemi söyle. Ben onayladıktan sonra gh auth status ile girişi doğrula. Sonra gh auth setup-git çalıştır. Şifremi ya da kodu asla kendin girmeye çalışma.

ADIM 3 — ERİŞİM. gh repo view ataafyon/FUTBALLION komutuyla repoya erişimim olup olmadığına bak. Erişim yoksa bana tam olarak şunu söyle ve dur: "Repo sahibinden seni GitHub'da collaborator olarak eklemesini iste, gelen davet e-postasını kabul et, sonra bana tekrar yaz."

ADIM 4 — PROJEYİ İNDİR. Projeyi OneDrive, Masaüstü veya Dropbox gibi senkronize edilen bir klasöre KOYMA; git dosyalarını bozar. Windows'ta C:\dev\FUTBALLION, Mac'te ~/dev/FUTBALLION kullan. Klasör zaten varsa yeniden indirme; git pull ile güncelle. Yoksa gh repo clone ataafyon/FUTBALLION ile indir. Ardından o klasörde pnpm install çalıştır. git config user.name ayarlı değilse GitHub kullanıcı adımı yaz.

ADIM 5 — PROJEYİ ÖĞREN. Şu dosyaları baştan sona oku: AGENTS.md, docs/WORKFLOW.md, docs/GAME_DESIGN.md, docs/BRAND.md, docs/ROADMAP.md, docs/TASKS-ASAMA-1.md. Bundan sonra AGENTS.md'deki kurallar senin için zorunludur. Özellikle:
- main dalına asla commit veya push yapma.
- Bir iş = bir dal = bir GitHub issue.
- Sadece o issue'nun klasörüne dokun.
- Ortak dosyalara (packages/shared, supabase/migrations, package.json, pnpm-lock.yaml'ı elle düzenlemek, AGENTS.md, .github) dokunman gerekirse önce bana sor.
- Sadece docs/BRAND.md'deki renkleri kullan.
- Gerçek kulüp ve oyuncu adı kullanma.
Sonra pnpm test ve pnpm dev çalıştır, http://localhost:3000 adresini açmamı söyle ve projeyi bana 5 cümlede anlat.

ADIM 6 — İŞ SEÇ. gh issue list --state open komutuyla açık işleri listele. Kimseye atanmamış ve bağımlılıkları bitmiş (issue içindeki "Bağımlı" kısmına bak) işleri bana sade Türkçeyle, her birini tek cümleyle anlatarak sun ve hangisini almak istediğimi sor. Ben seçince:
- gh issue edit <no> --add-assignee @me ile işi bana ata.
- Issue'ya "🤖 <kullanıcı adım> üzerinde çalışıyor (dal: <dal adı>)" yorumunu yaz.
- git checkout main && git pull ile güncellen, ardından <github-kullanıcı-adım>/<kısa-konu> adında bir dal aç.
Bir kişiye atanmış bir işe asla dokunma.

ADIM 7 — ÇALIŞ. Issue'daki "Yapılacaklar" listesini uygula. Oyun mantığını testli, saf fonksiyonlara yaz. Görsel bir iş yapıyorsan sonucu tarayıcıda bana göster ve beğenip beğenmediğimi sor. Takıldığın ya da issue'da yazmayan bir karar gerektiğinde tahmin etme, bana sor.

ADIM 8 — TESLİM. Önce pnpm lint, pnpm test ve pnpm build çalıştır; üçü de geçmeli. pnpm-lock.yaml'ı asla elle düzenleme; sadece pnpm install ile değişebilir. Sonra:
- Commit mesajına "Closes #<issue no>" ekle.
- git push -u origin <dal> ile dalı gönder.
- gh pr create ile PR aç. PR açıklamasını .github/pull_request_template.md şablonuna göre Türkçe doldur: Ne yaptım? Nasıl denenir? Kontrol listesi.
- PR'ı kendin main'e EKLEME (merge yapma). Bana PR linkini ver ve "Bu linki gruba at; bir ekip arkadaşı bakıp onaylasın" de.

ADIM 9 — SONRAKİ SEFERLER. Her yeni oturumun başında git status'a bak, ardından git fetch ile main'deki yenilikleri dalına al. Çakışma (conflict) çıkarsa çöz, bana ne yaptığını anlat, emin olmadığın yerde sor.

GÜVENLİK: Şifre, API anahtarı ya da .env içeriğini asla koda, commit'e veya sohbete yazma. Kalıcı ayar değiştirmeden ve kurulum yapmadan önce bana sor.

SANDBOX NOTU: Eğer güvenli/kısıtlı bir modda çalışıyorsan ve git'e yazamıyor ya da internete çıkamıyorsan (git commit/push, gh ve pnpm install bu yüzden başarısız olursa), sessizce vazgeçme. Bana hangi komut için izin gerektiğini söyle ve onayımı iste.

Şimdi ADIM 1'den başla.
```
