#!/usr/bin/env bash
# Checks the Quran Foundation keys in .env.local: gets a token, then fetches
# word timings for Ayat al-Kursi (2:255) and Surah Ya-Sin 36:1.
set -uo pipefail
cd "$(dirname "$0")/.."
set -a; source .env.local; set +a
SCOPES='content.quran.read content.audio.read content.translations.read'

check() { # name auth-base api-base id secret
  local name=$1 auth=$2 api=$3 id=$4 secret=$5
  if [ -z "$id" ] || [ -z "$secret" ]; then echo "$name: no keys set"; return; fi
  local token
  token=$(curl -s -u "$id:$secret" --data-urlencode grant_type=client_credentials --data-urlencode "scope=$SCOPES" "$auth/oauth2/token" \
    | python3 -c 'import sys,json; d=json.load(sys.stdin); print(d.get("access_token") or "ERROR: "+json.dumps(d))')
  case "$token" in ERROR*) echo "$name: $token"; return;; esac
  for key in 2:255 36:1; do
    local code
    code=$(curl -s -o /dev/null -w "%{http_code}" -H "x-auth-token: $token" -H "x-client-id: $id" "$api/verses/by_key/$key")
    echo "$name: token OK, ayah $key -> HTTP $code"
  done
}

check pre-live https://prelive-oauth2.quran.foundation https://apis-prelive.quran.foundation/content/api/v4 "${QF_CLIENT_ID:-}" "${QF_CLIENT_SECRET:-}"
check production https://oauth2.quran.foundation https://apis.quran.foundation/content/api/v4 "${QF_PROD_CLIENT_ID:-}" "${QF_PROD_CLIENT_SECRET:-}"
