#!/bin/bash
# Builds "Recupero.app" for this Mac into mac/build. With --install, puts it in Applications and opens it.
set -euo pipefail
cd "$(dirname "$0")/.."

ID=com.dleanjeans.recupero.mac
APP=build/Recupero.app
# Google sign-in client for the Mac app: an environment variable, or mac/google-client-id.txt (see README)
CLIENT_ID="${MAC_GOOGLE_CLIENT_ID:-$(cat google-client-id.txt 2>/dev/null || true)}"
CLIENT_ID="$(printf '%s' "$CLIENT_ID" | tr -d '[:space:]')"
if [[ -n "$CLIENT_ID" && ! "$CLIENT_ID" =~ ^[A-Za-z0-9.-]+\.apps\.googleusercontent\.com$ ]]; then
  echo "The Google client id must end in .apps.googleusercontent.com" >&2
  exit 1
fi
# Google sends the browser back to the client id written backwards
SCHEME="$(printf '%s' "$CLIENT_ID" | awk -F. '{for (i = NF; i > 0; i--) printf "%s%s", $i, (i > 1 ? "." : "")}')"

swift build -c release
BIN="$(swift build -c release --show-bin-path)/RecuperoMac"

if [[ -d build/Recupero.app ]]; then rm -r build/Recupero.app; fi
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp ../assets/icon.png "$APP/Contents/Resources/icon.png"
ICONSET=build/AppIcon.iconset
mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s ../assets/icon.png --out "$ICONSET/icon_${s}x$s.png" >/dev/null
  sips -z $((s * 2)) $((s * 2)) ../assets/icon.png --out "$ICONSET/icon_${s}x$s@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"
cp "$BIN" "$APP/Contents/MacOS/RecuperoMac"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key><string>$ID</string>
  <key>CFBundleName</key><string>Recupero</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundleExecutable</key><string>RecuperoMac</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>LSUIElement</key><true/>
  <key>CFBundleURLTypes</key>
  <array><dict><key>CFBundleURLSchemes</key><array><string>${SCHEME:-$ID}</string></array></dict></array>
  <key>GoogleClientID</key><string>$CLIENT_ID</string>
</dict>
</plist>
PLIST

# A steady signature lets the keychain recognise the app after an update. Without one, it still runs on this Mac.
SIGN="$(security find-identity -v -p codesigning 2>/dev/null | sed -n 's/.*"\(Apple Development: .*\)"/\1/p' | head -1)"
codesign --force --sign "${SIGN:--}" "$APP"
echo "Built $APP, signed with ${SIGN:-a one-off signature}"

if [[ "${1:-}" == "--install" ]]; then
  osascript -e "if application id \"$ID\" is running then tell application id \"$ID\" to quit" >/dev/null 2>&1 || true
  if [[ -d /Applications/Recupero.app ]]; then rm -r /Applications/Recupero.app; fi
  cp -R "$APP" /Applications/Recupero.app
  open /Applications/Recupero.app
  echo "Installed. Look for the Recupero icon in the menu bar."
fi
