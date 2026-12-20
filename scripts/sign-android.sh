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
  # Compare the actual certificate, independent of the SDK's display format.
  "$signer" verify --print-certs-pem "$out" > "$work/verified.pem"
  openssl x509 -in "$work/verified.pem" -outform DER -out "$work/actual.der"
  cmp "$work/cert.der" "$work/actual.der" || {
    echo "Unexpected signing certificate for $out" >&2
    exit 1
  }
  echo "Verified $out against the release certificate"
done
sha256sum PokeHelper-demo.apk PokeHelper-AYN.apk > SHA256SUMS.txt
