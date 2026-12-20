#!/usr/bin/env bash
set -euo pipefail
umask 077
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
/usr/bin/python3 scripts/android-certificate.py "$work"
unset ANDROID_SIGNING_KEY
signer=$(find -L "$ANDROID_HOME/build-tools" -name apksigner | sort -V | tail -1)
test -x "$signer" || { echo "Missing Android apksigner" >&2; exit 1; }
for abi in AYN demo; do
  out="PokeHelper-$abi.apk"
  "$signer" sign --key "$work/sign.pk8" --cert "$work/cert.der" \
    --v4-signing-enabled false --out "$out" "unsigned-$abi.apk"
  verified=$("$signer" verify --print-certs "$out")
  grep -Fx "Signer #1 certificate SHA-256 digest: $(cat SIGNING-SHA256.txt)" <<<"$verified"
done
sha256sum PokeHelper-demo.apk PokeHelper-AYN.apk > SHA256SUMS.txt
