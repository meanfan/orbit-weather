#!/usr/bin/env bash
# Check the public release identity, including when the APK was signed offline.
set -euo pipefail
apk="${1:?APK path required}"
tools="${ANDROID_HOME:?Set ANDROID_HOME}/build-tools/35.0.0"
expected=e8d30e340525044f9973db336eb505aed05eb99ec6cb12a81b784f1788a698d8
report="$("$tools/apksigner" verify --print-certs --verbose "$apk")"
fingerprint="$(awk '/^Signer #[0-9]+ certificate SHA-256 digest:/ {print $NF}' <<< "$report")"
if [[ "$fingerprint" != "$expected" ]]; then
  echo "Unexpected Android publisher, refusing to publish $apk" >&2
  exit 1
fi
version="$(node -p "require('./package.json').version")"
badging="$("$tools/aapt2" dump badging "$apk")"
grep -Fq "package: name='com.meanfan.orbitweather'" <<< "$badging"
grep -Fq "versionName='$version'" <<< "$badging"
if grep -q '^application-debuggable' <<< "$badging"; then exit 1; fi
"$tools/zipalign" -c -P 16 4 "$apk"
unzip -tq "$apk" assets/public/index.html assets/public/maps/mars.jpg
echo "Verified Orbit Weather $version, Android certificate SHA-256 $fingerprint"
