#!/usr/bin/env bash
# Mac gunu zamanlayicisi (yerel): her dakika 3005'teki oyun sunucusunun mac gunu ucunu cagirir.
# CRON_SECRET apps/web/.env.local'den okunur; ekrana veya kayda yazilmaz.
ENV=/c/dev/FUTBALLION-pm/apps/web/.env.local
URL=http://localhost:3005/api/cron/matchday
while :; do
  secret=$(grep -E '^CRON_SECRET=' "$ENV" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '\r"')
  if [ -z "$secret" ]; then
    echo "$(date +%H:%M) CRON_SECRET yok (.env.local) - bekleniyor"
  else
    out=$(curl -s --max-time 280 -o - -w ' HTTP%{http_code}' -H @- "$URL" <<< "Authorization: Bearer $secret")
    echo "$(date +%H:%M:%S) $out" | cut -c1-200
  fi
  sleep 60
done
