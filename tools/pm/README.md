# PM araçları (Codex'e kart yaptırma, inceleme, birleştirme)

Bu betikler, proje yöneticisinin (PM) GitHub kartlarını Codex'e sırayla yazdırıp, kontrol edip birleştirmesi için kullanılır.
Şimdiye kadar PM'in Windows bilgisayarında `C:\dev\futballion-tools` klasöründen çalıştı; buradaki kopyalar aynıdır.

> Betiklerin içinde bu bilgisayara özgü yollar var: `C:\dev\futballion-tools` (araçlar ve `logs`), `C:\dev\FUTBALLION` (inceleme kopyası), `C:\dev\FUTBALLION-codex*` (Codex çalışma kopyaları). Başka bir bilgisayarda aynı klasör düzenini kurun ya da betiklerin başındaki `R=`, `T=`, `LOCK=` ve `C:\dev\...` yollarını kendi düzeninize göre değiştirin.

## Gerekenler

- Windows + Git Bash (betikler `bash` ile, `codex-run.ps1` ve `pm-check.ps1` PowerShell 5.1 ile çalışır).
- `gh` (GitHub CLI, depoya yazma yetkili hesapla giriş yapılmış), `pnpm`, Node.js.
- Codex CLI (`codex exec`). Codex'in kum havuzu `.git`'e yazamaz ve ağa çıkamaz; bu yüzden dalı açmak, commit, push ve PR betiklerin işidir.
- Çalışma kopyaları: ana kopyadan `git worktree add C:\dev\FUTBALLION-codex2 origin/main` gibi. Her şerit kendi kopyasında çalışır.

## Betikler

| Betik | İşi |
|---|---|
| `lane2.sh <kopya> <etiket> [fix:<pr>:<dal>:<kart>] <kart>…` | **Şerit.** Kartları sırayla Codex'e yazdırır, inceler, birleştirir. CI kalırsa CI hatasıyla en fazla 2 düzeltme turu yapar; yine olmazsa şeridi durdurur (bağımlı kartlar eksik temel üzerine yazılmasın). `fix:` önce açık bir PR'ı düzeltir. `wait:<kart>` o kart kapanana kadar bekler. |
| `codex-queue.sh` | Kartları tek kopyada sırayla Codex'e yazdırıp PR açar (birleştirmez). |
| `start-card.sh` | Kartı Codex'e atar; kart başkasına atanmışsa başlatmaz. |
| `codex-run.ps1` | Tek kartı `codex exec` ile çalıştırır; kayıt `logs\issue-<no>.log`. |
| `review-pr.sh <pr> "<not>"` | `pm-check.ps1` ile main'i ekleyip frozen install + lint + test + build çalıştırır, geçerse onaylar ve `merge-pr.sh` ile birleştirir. Aynı anda tek inceleme için `review.lock` kullanır. |
| `pm-check.ps1 -Branch <dal>` | İnceleme kopyasında dalı main ile birleştirip tüm kontrolleri çalıştırır. |
| `merge-pr.sh <pr>` | CI'ı bekler, geçerse squash-merge eder. |
| `merge-package-json.js` | İki dalın eklediği bağımlılık satırlarını birleştirir (package.json çakışması). |
| `matchday-loop.sh` | **Yerel** maç zamanlayıcısı (dakikada bir `localhost:3005/api/cron/matchday`). Sunucuya geçildiğinde yerine `deploy/futballion-matchday.timer` kullanılır. |

Örnek (iki şerit, arka arkaya):

```bash
bash lane2.sh /c/dev/FUTBALLION-codex3 ui 705 706 < /dev/null > logs/lane-ui.txt 2>&1 &
bash lane2.sh /c/dev/FUTBALLION-codex4 canli fix:690:codex/gor-313:313 280 < /dev/null > logs/lane-canli.txt 2>&1 &
```

## Dersler (bu betikleri kullanırken)

- Yeniden başlatmadan önce eski şeritleri listeleyip (`Get-CimInstance Win32_Process | ? CommandLine -match 'lane2?\.sh|codex-run'`) `taskkill /T` ile kapatın; aynı kopyada iki şerit yanlış dala commit üretir.
- Elektrik/çökme sonrası `review.lock` klasörü kalmışsa (ve `pm-check.ps1` çalışmıyorsa) silin; yoksa incelemeler sonsuza kadar bekler.
- Çalışan bir bash betiğini düzenlemek çalışan kopyayı değiştirmez; yeniden başlatın.
- Kart metninde **Klasör** bölümü olmazsa Codex hangi dosyalara dokunacağını sorup hiçbir şey yapmadan çıkar.
- Kart başka bir PR'a bağlıysa (ör. aynı ekranı değiştiren PR) şeride koymayın; çakışmayı Codex kötü çözebilir.
- Bir PR başka bir PR'ın dalını taban alıyorsa (`baseRefName` main değilse) birleştirmek onu main'e değil o dala ekler.
