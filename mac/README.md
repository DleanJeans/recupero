# Recupero for Mac

A menu bar app that counts the time each app is in front and, once connected, turns it into logs for the behaviors
that track that app ("Auto-track app usage" in Edit Behavior). Websites stay with the browser extension.

## Install on your Mac

Needs macOS 14 or later and Xcode.

    cd mac
    ./scripts/build-app.sh --install

If Xcode is signed in with an Apple account (free is fine), the build uses its "Apple Development" certificate.

## How it counts

- Only the app that gets the keystrokes counts. It pauses after 2 minutes without mouse or keys (Settings), unless
  the app keeps the screen awake for a video or a call.
- Sleep, screen off, lock and another user end the session. macOS has no official lock signal, so the idle pause is
  the fallback.
- Sessions are stored whole in UTC, in `~/Library/Application Support/Recupero/usage.sqlite`, and split at
  Recupero's day cutoff hour only when shown.

## How it reaches Recupero

- It writes to `users/{uid}/macUsage` in Firestore, **not** to `users/{uid}/records`: cloud sync in an app version
  that doesn't know a record deletes it.
- `tracked` is written by Recupero (`src/utils/mac-usage-sync.ts`): the tracked bundle ids, the merge gap and the
  day cutoff. `apps-<mac>` lists the apps seen in the last 7 days for the picker. `day-<mac>-<UTC day>` holds
  finished blocks of the tracked apps only.
- A block's id becomes the log's id, so the phone and the web can both add it without making two logs.

### One-time setup

1. **Firestore rule:** paste `firestore.rules` in Firebase console > Firestore Database > Rules.
2. **Google sign-in client:** in the Google Cloud console of the `recupero-app` project, make an OAuth client of
   type iOS with bundle id `com.dleanjeans.recupero.mac`. Put its id in `mac/google-client-id.txt` (not committed),
   or in the repository variable `MAC_GOOGLE_CLIENT_ID` for CI builds. Without it the app works, but can't connect.

## Files

- `Sources/UsageCore`: counting rules, day math, history, what is sent. Tested in `Tests/UsageCoreTests` (`swift test`).
- `Sources/RecuperoMac`: the menu bar app.
