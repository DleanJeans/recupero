#!/usr/bin/env bash
# REC-197: puts the exported code into a simulator build and drives it.  repro/run.sh <build.tar.gz> <bundle dir>
set -euo pipefail
out="$PWD/repro-out"
work="$PWD/repro-work"
mkdir -p "$out" "$work/app"
tar -xzf "$1" -C "$work/app"
app="$(find "$work/app" -maxdepth 2 -name '*.app' | head -n1)"
id="$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")"
cp "$2/main.jsbundle" "$app/main.jsbundle"
if [[ -d "$2/assets" ]]; then cp -R "$2/assets" "$app/"; fi
# Its own channel, so no published update replaces the code under test
plutil -replace EXUpdatesRequestHeaders -json '{"expo-channel-name":"rec-197-none"}' "$app/Expo.plist"
codesign --force --sign - --preserve-metadata=entitlements "$app"
udid="$(xcrun simctl list devices available --json | jq -r '[.devices | to_entries[] | select(.key | test("iOS")) | .value[] | select(.name | test("^iPhone [0-9]+( Pro)?$"))] | last | .udid')"
xcrun simctl list devices | grep -B30 "$udid" | grep -E "^--|$udid" | tail -2
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid"
cd repro
xcodebuild build-for-testing -project Repro.xcodeproj -scheme ReproTests -destination "id=$udid" -derivedDataPath "$work/dd" > "$out/build.log" 2>&1 || { tail -40 "$out/build.log"; exit 1; }
status=0
for test in testReloadFromSidebar testReloadFromSettings testColdStart; do
  xcrun simctl uninstall "$udid" "$id" || true
  xcrun simctl install "$udid" "$app"
  data="$(xcrun simctl get_app_container "$udid" "$id" data)"
  store="$data/Library/Application Support/$id/RCTAsyncLocalStorage_V1"
  mkdir -p "$store"
  cp "seeds/$test.json" "$store/manifest.json"
  echo "=== $test"
  xcodebuild test-without-building -project Repro.xcodeproj -scheme ReproTests -destination "id=$udid" -derivedDataPath "$work/dd" \
    -only-testing:"ReproTests/ReproTests/$test" -resultBundlePath "$work/$test.xcresult" > "$out/$test.log" 2>&1 || status=1
  grep -E '^REPRO|error:' "$out/$test.log" || tail -30 "$out/$test.log"
  xcrun xcresulttool export attachments --path "$work/$test.xcresult" --output-path "$out/$test-pictures" || true
  xcrun simctl spawn "$udid" log show --last 6m --style compact --predicate 'process == "Recupero"' > "$out/$test-app.log" || true
  grep -iE 'attempt to present|already presenting|unhandled|fatal' "$out/$test-app.log" | cut -c1-240 | head -20 || true
done
exit $status
