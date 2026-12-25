#!/bin/sh
# Run on a client with curl. Optional first argument targets a new server IP with valid TLS.
set -eu
host=starbit.family
if [ -n "${1:-}" ]; then
 set -- --resolve "$host:443:$1" --resolve "$host:80:$1" --resolve "www.$host:443:$1"
fi
failed=0
check() {
 if [ "$1" = "$2" ]; then echo "PASS $3"; else echo "FAIL $3"; failed=1; fi
}
for url in http://$host/ https://www.$host/; do
 check "$(curl -sS --max-time 15 "$@" -o /dev/null -w '%{redirect_url}' "$url")" https://$host/ "$url redirect"
done
check "$(curl -fsS --max-time 15 "$@" https://$host/healthz)" starbit-0.9.6 "production origin"
for f in index.html admin.html wallet.html nova.js auth.js; do
 check "$(curl -sS --max-time 15 "$@" -o /dev/null -w '%{http_code}' https://$host/$f)" 200 "$f"
done
headers=$(curl -fsSI --max-time 15 "$@" https://$host/auth.html | tr -d '\r' | tr A-Z a-z)
for h in '^strict-transport-security: max-age=[1-9]' '^cache-control: no-store' '^x-frame-options: deny' '^content-security-policy: .*frame-ancestors .none.'; do
 if echo "$headers" | grep -q "$h"; then echo "PASS $h"; else echo "FAIL $h"; failed=1; fi
done
check "$(curl -sS --max-time 15 "$@" -o /dev/null -w '%{http_code}' https://$host/package.json)" 404 "source excluded"
exit "$failed"
