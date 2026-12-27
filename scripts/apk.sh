#!/usr/bin/env bash
# Run after :app:assembleRelease. A local PKCS12 directory never enters the build context.
set -euo pipefail
umask 077
tools="${ANDROID_HOME:?Set ANDROID_HOME}/build-tools/35.0.0"
source_apk=android/app/build/outputs/apk/release/app-release-unsigned.apk
work="$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/orbit-apk.XXXXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir -p release
keystore="$work/key"
store_pass=env:ANDROID_KEYSTORE_PASSWORD
key_args=(--key-pass env:ANDROID_KEY_PASSWORD)
if [[ -n "${ANDROID_SIGNING_DIR:-}" ]]; then
  keystore="$ANDROID_SIGNING_DIR/orbit-weather-release.p12"
  store_pass="file:$ANDROID_SIGNING_DIR/.env.password"
  key_args=()
  ANDROID_KEY_ALIAS=orbit-weather
  kind=signed
elif [[ -n "${ANDROID_KEYSTORE_BASE64:-}" ]]; then
  : "${ANDROID_KEY_ALIAS:?}" "${ANDROID_KEYSTORE_PASSWORD:?}" "${ANDROID_KEY_PASSWORD:?}"
  printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$work/key"
  kind=signed
elif [[ -n "${ANDROID_KEY_ALIAS:-}${ANDROID_KEYSTORE_PASSWORD:-}${ANDROID_KEY_PASSWORD:-}" ]]; then
  echo 'Android signing configuration is incomplete' >&2
  exit 1
else
  if [[ "${REQUIRE_RELEASE_KEY:-}" == true ]]; then
    echo 'No release key available' >&2
    exit 1
  fi
  kind=test
  export ANDROID_KEYSTORE_PASSWORD="$(openssl rand -hex 24)"
  export ANDROID_KEY_PASSWORD="$ANDROID_KEYSTORE_PASSWORD"
  ANDROID_KEY_ALIAS=orbit-test
  keytool -genkeypair -noprompt -alias "$ANDROID_KEY_ALIAS" -keystore "$work/key" \
    -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=Orbit Weather Test" \
    -storepass:env ANDROID_KEYSTORE_PASSWORD -keypass:env ANDROID_KEY_PASSWORD
fi
out="release/OrbitWeather-android-$kind.apk"
"$tools/zipalign" -P 16 -f 4 "$source_apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$keystore" --ks-key-alias "$ANDROID_KEY_ALIAS" \
  --ks-pass "$store_pass" "${key_args[@]}" \
  --out "$out" "$work/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$out"
"$tools/zipalign" -c -P 16 4 "$out"
unzip -tq "$out" assets/public/index.html assets/public/maps/mars.jpg
