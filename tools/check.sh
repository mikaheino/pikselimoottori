#!/usr/bin/env bash
# Moottorin ja pelien staattinen tarkistus: syntaksi, liput ja pisteet, esineet ja tavoitteet. Ei käynnistä peliä.
# Käyttö: tools/check.sh [juuri] (oletus repon juuri; jatko-osien repossa esim. ../pikselimoottori/tools/check.sh jatko)
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; root="$(cd "${1:-$here/..}" && pwd)"; fail=0
while IFS= read -r f; do node --check "$f" 2>&1 || fail=1; done < <(find "$root/engine" "$here" -name '*.js' -o -name '*.mjs' | grep -v node_modules)
for d in "$root"/*/; do [[ -f "$d/files.js" ]] || continue; p="$(basename "$d")"
  while IFS= read -r f; do node --check "$f" 2>&1 || fail=1; done < <(find "$d" -name '*.js')
  echo "== $p"; node "$here/flags.mjs" "$p" "$root" | grep -v '^huom' || fail=1; node "$here/route.mjs" "$p" "$root" || fail=1
done
[[ $fail -eq 0 ]] && echo "check: OK" || { echo "check: VIRHEITÄ"; exit 1; }
