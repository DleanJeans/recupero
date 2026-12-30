# Recupero Website Tracker (Chrome and Firefox)

Counts time on the site in the active tab of the focused browser window and logs it to the Recupero
behaviors that auto-track that site (the Website tile under "Auto-track"), the same behaviors the phone's
Firefox watcher fills. Logs then reach the phone through cloud sync.

- Counting pauses when the browser isn't focused, and after 2 minutes with no mouse or keys unless the tab plays sound.
- Visits stay in the browser (`storage.local`, 8 days) until a Recupero web tab is open. `app-bridge.js` runs only
  on the app's site, tells `background.js` which sites the app tracks, and hands their visits to the page with
  `postMessage`. The app takes them in `src/hooks/use-browser-extension.ts`. Visits to untracked sites never leave the browser:
  the popup shows Google's site icon only for tracked sites.
- The popup shows today's time per site. **Track** opens Recupero on a new behavior for that site.

## Build

    pnpm build:extension

Add `RECUPERO_EXTENSION_DEV=1` in front to let the build talk to a dev server on `localhost`.

Writes `extension/dist/chrome`, `extension/dist/firefox` and a zip of each. The Web workflow copies the zips to
`/extension/recupero-<browser>.zip` on the site. Bump `extension/version.json` when the extension changes.

## Install unpacked

- **Chrome / Edge / Brave:** unzip, then `chrome://extensions` → Developer mode on → Load unpacked → the folder.
- **Firefox:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `manifest.json`. Firefox removes it on
  restart. If Firefox lists the app's site under the extension's permissions as not granted, allow it there.

## Files

- `src/tracker-core.js`: the bookkeeping as plain functions (tested in `.jest/browserExtension.test.ts`).
- `src/background.js`: watches tabs, windows and idle state; answers the bridge and the popup.
- `src/app-bridge.js`: content script on the app's site.
- `src/popup.*`: the toolbar popup.
- Generated at build: `config.js`, `manifest.json`.
