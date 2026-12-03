# Sunucuya kurulum (VPS)

Bu klasör, oyunu kiralık bir Linux sunucusunda 7/24 çalıştırmak için gereken her şeyi içerir.
Veritabanı Supabase'de kalır; sunucuya yalnızca web uygulaması ve maç zamanlayıcısı kurulur.

## Ne gerekir

| Ne | Öneri |
|---|---|
| Sunucu | Ubuntu 22.04 veya 24.04, en az 2 çekirdek, **4 GB RAM** (derleme için), 40 GB disk, SSH erişimi |
| Konum | Avrupa (Hollanda / Almanya). Veritabanı Frankfurt'ta; yakın olması her sayfayı hızlandırır. |
| Alan adı | Herhangi bir firmadan. DNS'te `A` kaydı sunucunun IP adresine yönlendirilir. |
| Erişimler | GitHub deposu (okuma yeterli), Supabase projesine üyelik (gizli anahtarı almak için) |

> AlmaLinux gibi başka bir Linux kullanılacaksa `setup-ubuntu.sh` içindeki `apt-get` satırları `dnf` karşılıklarıyla değiştirilir; geri kalan her şey aynıdır.

## Dosyalar

| Dosya | İşi |
|---|---|
| `setup-ubuntu.sh` | Boş sunucuya Node.js, pnpm, Caddy, güvenlik duvarı, kullanıcı, kod ve servisleri kurar. Bir kez çalışır. |
| `web.env.example` | `/etc/futballion/web.env` şablonu (gizli değerler sadece sunucuda durur). |
| `futballion-web.service` | Web uygulaması (`next start`, yalnızca 127.0.0.1:3000). Çökerse/yeniden başlarsa kendiliğinden açılır. |
| `futballion-matchday.timer` + `.service` + `matchday-tick.sh` | Dakikada bir `/api/cron/matchday` çağrısı: maçlar, antrenman, transfer, kupa kurası, sezon geçişi. |
| `Caddyfile` | https (sertifikayı Caddy kendisi alır ve yeniler) ve 3000 portuna yönlendirme. |
| `update.sh` | Güncelleme: `main`'i çeker, kurar, derler. Ardından servis yeniden başlatılır. |

## İlk kurulum

1. **DNS:** Alan adının `A` kaydını sunucunun IP adresine yönlendirin (`www` de kullanılacaksa onun için de). Yayılması birkaç dakika–birkaç saat sürebilir.
2. **Kurulum betiği** (sunucuda, root olarak):
   ```bash
   curl -fsSL https://raw.githubusercontent.com/ataafyon/FUTBALLION/main/deploy/setup-ubuntu.sh -o setup.sh
   sudo bash setup.sh ALAN-ADI.com
   ```
   Betik `CRON_SECRET` ve `FAIRPLAY_HMAC_SECRET` için rastgele değerleri kendisi üretir.
3. **Supabase değerleri:** `sudo nano /etc/futballion/web.env`
   - `NEXT_PUBLIC_SUPABASE_URL` ve `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase → Project Settings → API Keys (gizli değildir).
   - `SUPABASE_SECRET_KEY`: aynı sayfadaki **Secret key**. Bu anahtar veritabanına tam erişim verir: yalnızca bu dosyaya yazılır; sohbete, e-postaya, koda yazılmaz.
4. **Derle ve başlat:**
   ```bash
   sudo -u futballion /srv/futballion/deploy/update.sh
   sudo systemctl start futballion-web futballion-matchday.timer
   ```
5. **Kontrol:**
   ```bash
   systemctl status futballion-web --no-pager
   journalctl -u futballion-matchday -n 5 --no-pager   # her dakika {"played":0} HTTP200 benzeri satırlar
   ```
   Tarayıcıda `https://ALAN-ADI.com` açılmalı.

## Eski düzenden geçiş (bir kez)

Oyun şu an PM'in bilgisayarında (`localhost:3005` + geçici tünel) çalışıyor. Yeni sunucu çalışınca:

1. PM bilgisayarındaki maç zamanlayıcı döngüsünü ve sunucuyu durdurur. Zamanlayıcı iki yerde birden çalışmamalı (veritabanı kilitleri çift işlemi engeller ama gereksiz yük oluşur).
2. GitHub Actions'taki `Maç günü zamanlayıcısı` (`.github/workflows/matchday.yml`) yedek olarak kalabilir; kullanılacaksa depo sırları `MATCHDAY_URL=https://ALAN-ADI.com/api/cron/matchday` ve sunucudaki `CRON_SECRET` ile aynı değer olmalı. Kullanılmayacaksa sırlar boş bırakılır (iş akışı çağrıyı atlar).
3. Oyunculara yeni adres duyurulur. Veri Supabase'de olduğu için hiçbir şey taşınmaz.

## Güncelleme yayınlama

Maç saatleri dışında (lig maçları fikstürdeki saatlerde; kupa maçları lig arası günlerde 21.00 civarı):

```bash
sudo -u futballion /srv/futballion/deploy/update.sh
sudo systemctl restart futballion-web
```

Güncelleme bir **veritabanı değişikliği (migration)** içeriyorsa önce migration uygulanır, sonra kod yayınlanır. Ayrıntı: [../docs/DEVIR.md](../docs/DEVIR.md#veritaban%C4%B1-de%C4%9Fi%C5%9Fiklikleri).

## Sorun giderme

| Belirti | Bakılacak yer |
|---|---|
| Site açılmıyor | `systemctl status futballion-web`, `journalctl -u futballion-web -n 100`, `systemctl status caddy` |
| https sertifikası yok | DNS IP'yi gösteriyor mu? `journalctl -u caddy -n 50` |
| Maçlar oynanmıyor | `systemctl list-timers futballion*`, `journalctl -u futballion-matchday -n 20` (HTTP401: `CRON_SECRET` boş/yanlış) |
| Derleme bellek hatası | Sunucuda 4 GB RAM yoksa geçici takas alanı (swap) açın. |
