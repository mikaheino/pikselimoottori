#!/usr/bin/env bash
# Kaikki testit yhdellä komennolla; tuloste on yksi rivi työkalua kohden. Käyttö: tools/test.sh [juuri] [--nopea]
#   check (syntaksi, liput, esineet) ja unit aina; play, shots ja perf jokaiselle pelille, jolla on
#   ratkaisu.json / kuvat.json. --nopea: vain check ja unit (ei Chromea).
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; fast=0; args=()
for a in "$@"; do [[ $a == --nopea ]] && fast=1 || args+=("$a"); done
root="$(cd "${args[0]:-$here/..}" && pwd)"; fail=0
# Tuloste: virherivit kokonaan, onnistumiset yhdeksi riviksi (token-säästö).
run() { local out; out="$("$@" 2>&1)"; local c=$?
  if [[ $c -eq 0 ]]; then echo "$out" | grep -E '^(OK|HYVÄKSYTTY)' | tr '\n' ';' | sed 's/;$/\n/; s/;/ ; /g'; else echo "$out" | grep -vE '^(OK |== |huom)'; fail=1; fi; }
run "$here/check.sh" "$root"
[[ -f "$root/index.html" ]] && run node "$here/unit.mjs" "$root"
if [[ $fast -eq 0 ]]; then
  for d in "$root"/*/; do p="$(basename "$d")"; [[ -f "$d/files.js" ]] || continue
    [[ -f "$d/ratkaisu.json" ]] && run node "$here/play.mjs" "$p" "$d/ratkaisu.json" "$root"
    [[ -f "$d/kuvat.json" ]] && { run node "$here/shots.mjs" "$p" "$root"; run node "$here/perf.mjs" "$p" "$root"; run node "$here/art.mjs" "$p" "$root"; }
  done
fi
[[ $fail -eq 0 ]] && echo "test: OK" || { echo "test: VIRHEITÄ"; exit 1; }
