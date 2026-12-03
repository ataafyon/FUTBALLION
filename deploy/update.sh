#!/usr/bin/env bash
# Güncellemeyi yayınlar: main'i çeker, kurar, derler, yeniden başlatır.
# Maç saatlerinin dışında çalıştırın; yeniden başlatma birkaç saniye sürer.
# Kullanım (sunucuda): sudo -u futballion /srv/futballion/deploy/update.sh && sudo systemctl restart futballion-web
set -euo pipefail
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
cd /srv/futballion
git fetch --quiet origin
git checkout --quiet main
git reset --quiet --hard origin/main
pnpm install --frozen-lockfile
set -a; . /etc/futballion/web.env; set +a
pnpm build
echo "Derleme tamam: $(git log --oneline -1). Şimdi: sudo systemctl restart futballion-web"
