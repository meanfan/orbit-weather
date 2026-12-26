#!/usr/bin/env bash
# Run on macOS after cap sync ios. Build the device target, never the simulator.
set -euo pipefail
umask 077
project=ios/App/App.xcodeproj
work="$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/orbit-ios.XXXXXXXX")"
output="$PWD/release"
mkdir -p "$output" "$work/Payload"
keychain="$work/build.keychain-db"
profile=''
cleanup() {
  if [[ -f "$keychain" ]]; then security delete-keychain "$keychain" || true; fi
  if [[ -n "$profile" ]]; then rm -f -- "$profile"; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
if [[ -n "${IOS_CERTIFICATE_BASE64:-}" || -n "${IOS_PROFILE_BASE64:-}" || -n "${IOS_CERTIFICATE_PASSWORD:-}" ]]; then
  : "${IOS_CERTIFICATE_BASE64:?}" "${IOS_PROFILE_BASE64:?}" "${IOS_CERTIFICATE_PASSWORD:?}"
  printf '%s' "$IOS_CERTIFICATE_BASE64" | base64 -D > "$work/signing.p12"
  printf '%s' "$IOS_PROFILE_BASE64" | base64 -D > "$work/signing.mobileprovision"
  security cms -D -i "$work/signing.mobileprovision" > "$work/profile.plist"
  uuid="$(/usr/libexec/PlistBuddy -c 'Print :UUID' "$work/profile.plist")"
  team="$(/usr/libexec/PlistBuddy -c 'Print :TeamIdentifier:0' "$work/profile.plist")"
  [[ "$uuid" =~ ^[A-Za-z0-9-]+$ ]]
  profile_dir="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
  mkdir -p "$profile_dir"
  if [[ ! -f "$profile_dir/$uuid.mobileprovision" ]]; then
    profile="$profile_dir/$uuid.mobileprovision"
    cp "$work/signing.mobileprovision" "$profile"
  fi
  password="$(openssl rand -hex 24)"
  security create-keychain -p "$password" "$keychain"
  security set-keychain-settings -lut 3600 "$keychain"
  security unlock-keychain -p "$password" "$keychain"
  security import "$work/signing.p12" -P "$IOS_CERTIFICATE_PASSWORD" -k "$keychain" -T /usr/bin/codesign
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$keychain" >/dev/null
  security list-keychains -d user -s "$keychain" "$HOME/Library/Keychains/login.keychain-db"
  identity="$(security find-identity -v -p codesigning "$keychain" | awk '/[0-9]+\)/ && !id {id=$2} END {print id}')"
  [[ -n "$identity" ]]
  signing=(CODE_SIGN_STYLE=Manual "DEVELOPMENT_TEAM=$team" "CODE_SIGN_IDENTITY=$identity" "ORBIT_PROFILE=$uuid")
  kind=signed
else
  signing=(CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO)
  kind=unsigned
fi
unset IOS_CERTIFICATE_PASSWORD IOS_CERTIFICATE_BASE64 IOS_PROFILE_BASE64
xcodebuild -project "$project" -scheme App -configuration Release -sdk iphoneos \
  -destination 'generic/platform=iOS' -derivedDataPath "$work/build" \
  "CURRENT_PROJECT_VERSION=${GITHUB_RUN_NUMBER:-1}" "${signing[@]}" build
app="$work/build/Build/Products/Release-iphoneos/App.app"
test -f "$app/public/index.html"
test -f "$app/public/maps/mars.jpg"
xcrun lipo "$app/App" -verify_arch arm64
if [[ "$kind" == signed ]]; then
  test -f "$app/embedded.mobileprovision"
  codesign --verify --deep --strict "$app"
fi
ditto "$app" "$work/Payload/App.app"
cd "$work"
ipa="$output/OrbitWeather-ios-$kind.ipa"
ditto -c -k --keepParent --norsrc Payload "$ipa"
unzip -tq "$ipa" Payload/App.app/Info.plist Payload/App.app/App
