#!/usr/bin/env bash
# Boş bir Ubuntu 22.04/24.04 sunucusuna FUTBALLION'u kurar. root olarak bir kez çalıştırılır:
#   curl -fsSL https://raw.githubusercontent.com/ataafyon/FUTBALLION/main/deploy/setup-ubuntu.sh -o setup.sh
#   sudo bash setup.sh futballion.com
# Sonra /etc/futballion/web.env doldurulur ve deploy/README.md'deki son adımlar yapılır.
set -euo pipefail
DOMAIN=${1:?Kullanım: sudo bash setup-ubuntu.sh <alan-adi>}
REPO=https://github.com/ataafyon/FUTBALLION.git

apt-get update
apt-get install -y curl git ca-certificates debian-keyring debian-archive-keyring apt-transport-https gnupg ufw

# Node.js (LTS) ve pnpm (corepack, depodaki packageManager sürümünü kullanır)
curl -fsSL https://deb.nodesource.com/setup_lts.x | bash -
apt-get install -y nodejs
corepack enable

# Caddy (https ve ters vekil)
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt-get update
apt-get install -y caddy

# Güvenlik duvarı: yalnızca SSH ve web
ufw allow OpenSSH
ufw allow 80
ufw allow 443
ufw --force enable

# Uygulama kullanıcısı ve kod
id futballion >/dev/null 2>&1 || useradd --system --create-home --shell /bin/bash futballion
mkdir -p /srv/futballion /etc/futballion
chown futballion:futballion /srv/futballion
[ -d /srv/futballion/.git ] || sudo -u futballion git clone "$REPO" /srv/futballion

# Ortam dosyası (değerler elle doldurulur)
if [ ! -f /etc/futballion/web.env ]; then
  cp /srv/futballion/deploy/web.env.example /etc/futballion/web.env
  sed -i "s|^CRON_SECRET=.*|CRON_SECRET=$(openssl rand -hex 32)|" /etc/futballion/web.env
  sed -i "s|^FAIRPLAY_HMAC_SECRET=.*|FAIRPLAY_HMAC_SECRET=$(openssl rand -hex 32)|" /etc/futballion/web.env
fi
chown root:futballion /etc/futballion/web.env
chmod 640 /etc/futballion/web.env

# Servisler
cp /srv/futballion/deploy/futballion-web.service /srv/futballion/deploy/futballion-matchday.service \
  /srv/futballion/deploy/futballion-matchday.timer /etc/systemd/system/
chmod +x /srv/futballion/deploy/*.sh
sed "s/ALAN_ADI/$DOMAIN/g" /srv/futballion/deploy/Caddyfile > /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable futballion-web futballion-matchday.timer
systemctl reload caddy || systemctl restart caddy

echo
echo "Kurulum tamam. Kalan adımlar (deploy/README.md):"
echo "  1) /etc/futballion/web.env içine Supabase değerlerini girin."
echo "  2) sudo -u futballion /srv/futballion/deploy/update.sh"
echo "  3) sudo systemctl start futballion-web futballion-matchday.timer"
