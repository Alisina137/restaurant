#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${RUNNER_TEMP:?}" "${GITHUB_SHA:?}" "${ANDROID_HOME:?}" "${KEYSTORE_B64:?}" "${KS_PASSWORD:?}" "${KEY_ALIAS:?}" "${KEY_PASSWORD:?}" "${EXPECTED_CERT:?}"
[[ "$EXPECTED_CERT" =~ ^[a-fA-F0-9]{64}$ ]] || { echo 'HOLD: invalid expected certificate'; exit 1; }
tools="$ANDROID_HOME/build-tools/36.0.0"
work="$(mktemp -d "$RUNNER_TEMP/dineflow-sign.XXXXXX")"
trap 'rm -rf "$work"' EXIT
out="$RUNNER_TEMP/dineflow-apk"
mkdir -p "$out"
mapfile -t apks < <(find apps/mobile/android/app/build/outputs/apk/release -maxdepth 1 -type f -name '*.apk')
[[ "${#apks[@]}" == 1 ]] || { echo 'HOLD: expected one universal release APK'; exit 1; }
printf '%s' "$KEYSTORE_B64" | base64 --decode > "$work/key"
unset KEYSTORE_B64
"$tools/zipalign" -P 16 -f 4 "${apks[0]}" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$work/key" --ks-key-alias "$KEY_ALIAS" --ks-pass env:KS_PASSWORD --key-pass env:KEY_PASSWORD --out "$out/DineFlow.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$out/DineFlow.apk" > "$work/signature.txt"
"$tools/zipalign" -c -P 16 4 "$out/DineFlow.apk"
"$tools/aapt" dump badging "$out/DineFlow.apk" > "$work/badging.txt"
"$tools/aapt" dump xmltree "$out/DineFlow.apk" AndroidManifest.xml > "$work/manifest.txt"
"$tools/aapt" dump --values resources "$out/DineFlow.apk" > "$work/resources.txt"
python3 scripts/verify-android-apk.py "$out/DineFlow.apk" "$work/signature.txt" "$work/badging.txt" "$work/manifest.txt" "$work/resources.txt" "$out/apk-metadata.json"
