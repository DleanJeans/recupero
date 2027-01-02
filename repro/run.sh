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
# The simulator's own notifications service, stopped and woken when a test asks for it
rm -f /tmp/rec197-notifications
( set +e +o pipefail; last=""
  while sleep 1; do
    want="$(cat /tmp/rec197-notifications 2>/dev/null)"
    [[ -z "$want" || "$want" == "$last" ]] && continue
    last="$want"
    for pid in $(pgrep -f usernotificationsd); do
      command="$(ps -o command= -p "$pid")"
      case "$command" in *RuntimeRoot*|*CoreSimulator*) kill "-$want" "$pid"; echo "$(date -u +%T) $want $pid $command" >> "$out/notifications.txt";; esac
    done
  done ) &
status=0
for test in $TESTS; do
  xcrun simctl uninstall "$udid" "$id" || true
  xcrun simctl install "$udid" "$app"
  data="$(xcrun simctl get_app_container "$udid" "$id" data)"
  store="$data/Library/Application Support/$id/RCTAsyncLocalStorage_V1"
  mkdir -p "$store"
  cp "seeds/$test.json" "$store/manifest.json"
  echo "=== $test"
  # What the app is doing every 25 s, for when it stands still
  ( set +e +o pipefail; n=0; while sleep 25; do n=$((n+1)); pid="$(pgrep -x Recupero | tail -1)"; [[ -n "$pid" ]] && sample "$pid" 1 -mayDie -file "$out/$test-sample-$n.txt" >/dev/null 2>&1; done ) &
  sampler=$!
  xcodebuild test-without-building -project Repro.xcodeproj -scheme ReproTests -destination "id=$udid" -derivedDataPath "$work/dd" \
    -only-testing:"ReproTests/ReproTests/$test" -resultBundlePath "$work/$test.xcresult" > "$out/$test.log" 2>&1 || status=1
  kill $sampler || true
  grep -E '^(REPRO|TREE|IMG) |error:' "$out/$test.log" || tail -30 "$out/$test.log"
  # Where the time went
  grep -E '^ +t = ' "$out/$test.log" | grep -vE 'Get (all|number)|Collecting' | cut -c1-170 | sed 's/^/STEP /' | head -260 || true
  xcrun simctl spawn "$udid" log show --last 12m --style compact --predicate 'process == "Recupero"' > "$out/$test-app.log" || true
  grep -E 'REPROJS' "$out/$test-app.log" | cut -c12-420 | sed 's/^/JS /' | head -400 || true
  grep -iE 'attempt to|already presenting|unhandled|fatal|unbalanced|com.facebook|RNS|hang|expo' "$out/$test-app.log" | cut -c1-260 | sed 's/^/APPLOG /' | head -80 || true
  for f in "$out/$test"-sample-[3-8].txt; do
    [[ -f "$f" ]] || continue
    echo "SAMPLE ===== $(basename "$f")"
    python3 repro-sample.py "$f" | sed 's/^/SAMPLE /'
  done
done
echo "REPRO service log:"; sed 's/^/REPRO service /' "$out/notifications.txt" || true
exit $status
