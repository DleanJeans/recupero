#!/usr/bin/env bash
# Opens a simulator build on a Mac, checks that it stays open and saves a picture and its log to ios-check/.
# Used by .github/workflows/ios-test-build.yml:  scripts/ios-simulator-check.sh <build.tar.gz>
set -euo pipefail
out=ios-check
mkdir -p "$out/app"
tar -xzf "$1" -C "$out/app"
app="$(find "$out/app" -maxdepth 2 -name '*.app' | head -n1)"
bundle_id="$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")"
# A plain iPhone: one that folds has two displays, and a picture needs to be told which
udid="$(xcrun simctl list devices available --json | jq -r '[.devices | to_entries[] | select(.key | test("iOS")) | .value[] | select(.name | test("^iPhone [0-9]+( Pro)?$"))] | last | .udid')"
echo "Opening $bundle_id on $(xcrun simctl list devices | grep "$udid")"
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid"
xcrun simctl install "$udid" "$app"
rm -rf "$out/app"
xcrun simctl launch "$udid" "$bundle_id"
# The first start on a busy runner is slow, so one picture early and one late
for wait in 20 40; do
  sleep "$wait"
  xcrun simctl io "$udid" screenshot "$out/after-$wait.png"
done
xcrun simctl spawn "$udid" log show --last 3m --style compact --predicate 'process == "Recupero"' > "$out/app.log" || true
grep -iE 'fatal|unhandled|RCTFatal|exception' "$out/app.log" | head -n 20 || true
if ! xcrun simctl spawn "$udid" launchctl list | grep -q "$bundle_id"; then
  echo "::error::The app closed by itself"
  find ~/Library/Logs/DiagnosticReports -name 'Recupero*' -exec cp {} "$out/" \; || true
  exit 1
fi
echo "Still open after 60 seconds"
