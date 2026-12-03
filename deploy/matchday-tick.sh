#!/usr/bin/env bash
# Maç günü uç noktasını bir kez çağırır. CRON_SECRET ortam dosyasından gelir; ekrana veya kayda yazılmaz.
set -euo pipefail
if [ -z "${CRON_SECRET:-}" ]; then
  echo "CRON_SECRET tanımlı değil (/etc/futballion/web.env)." >&2
  exit 1
fi
curl -sS --max-time 280 -o - -w ' HTTP%{http_code}\n' \
  -H @- http://127.0.0.1:3000/api/cron/matchday <<< "Authorization: Bearer ${CRON_SECRET}" | cut -c1-200
