#!/usr/bin/env bash
# Publish the preview OTA by hand from a cloud thread or the Mac.
# Run after pushing to main:  pnpm ota
# Needs `eas login` (the Mac) or EXPO_TOKEN, and network access to expo.dev, api.expo.dev, u.expo.dev.
# Dry run (no publish): OTA_DRY=1 pnpm ota
set -euo pipefail
cd "$(dirname "$0")/.."

msg="$(git log -1 --pretty=%s)"
# Must match the preview APK's runtime version; app.config.ts reads APP_VARIANT.
export APP_VARIANT=preview
eas() { pnpm dlx eas-cli@latest "$@"; }
eas whoami >/dev/null || { echo "Not signed in to Expo: run 'eas login', or set EXPO_TOKEN." >&2; exit 1; }

notify() {
  [[ -z "${NTFY_TOPIC:-}" ]] && return 0
  local auth=(); [[ -n "${NTFY_TOKEN:-}" ]] && auth=(-H "Authorization: Bearer $NTFY_TOKEN")
  # Only a published update opens the APK download page; a failure has nothing to open.
  local click=(); [[ -n "${3:-}" ]] && click=(-H "Click: $3")
  # ${x[@]+...}: macOS's old bash calls an empty array unbound under `set -u`.
  curl -fsS -m 10 ${auth[@]+"${auth[@]}"} -H "Title: recupero: $1" -H "Tags: $2" ${click[@]+"${click[@]}"} -d "$msg" "https://ntfy.sh/$NTFY_TOPIC" >/dev/null || true
}

pnpm test:unit || { notify "tests failed, no OTA" x; exit 1; }

if [[ "${OTA_DRY:-}" == 1 ]]; then
  echo "Dry run: would publish '$msg' to branch preview (APP_VARIANT=$APP_VARIANT)"
  exit 0
fi

# The iPhone has the free version (scripts/iphone.sh), whose app config differs
if eas update --platform android --branch preview --environment preview --message "$msg" --non-interactive &&
  APP_VARIANT=free eas update --platform ios --branch preview --environment preview --message "$msg" --non-interactive; then
  notify "OTA published" rocket https://github.com/DleanJeans/recupero/releases/latest
else
  notify "OTA failed" x
  exit 1
fi
