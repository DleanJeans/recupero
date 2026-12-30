1. Only include one React component per file. However, multiple Stateless, or Pure, Components are allowed per file.

2. Never add package-lock.json to commit

3. Update pnpm-lock.yaml when there is change to package.json dependencies or devDependencies

4. Put util functions in src/utils instead of in component files

5. Make sure behaviorStore is compatible with logs from previous versions

6. Run `format:imports {touched-files-paths}` and format:changed after completing coding

7. Minimize prop drilling. Save and read directly from stores if possible.

8. The app draws edge to edge on Android, so the system nav bar overlaps the bottom of the screen. Anything pinned to the bottom (bottom sheets, modals, floating Save/Use buttons, scroll content ends) must add `useSafeAreaInsets().bottom` to its bottom padding, e.g. `paddingBottom: 16 + insets.bottom`. A `<Modal>` does not inherit the screen's safe area, so sheets inside one need this too.

9. Dialogs, sheets and modals that contain a text input must dock to the TOP of the screen while the keyboard is showing, so the keyboard does not cover them. Use `useKeyboardVisible()` (src/hooks/use-keyboard-visible.ts): when true, set the overlay to `justifyContent: 'flex-start'` (and for a bottom sheet use rounded bottom corners and a max height of about 55-60%, plus `useSafeAreaInsets().top` when the Modal uses `statusBarTranslucent`). When the keyboard is hidden keep the dialog's normal position. Apply this to every new dialog that needs the keyboard. Needs sheets and pickers use FullScreenModal (src/components/full-screen-modal.tsx). Exception: the icon picker is full screen (its search box stays at the top; only the bottom Use button may sit under the keyboard).

10. Every user-facing change (new feature, visible fix, changed behavior) must append a plain-language bullet to the newest day in `src/data/patch-notes.ts` (add a new day at the top if today's is missing). Write for the app's user, not developers. Every bullet is an object with its ticket code, `{ text, ticket: 'REC-n' }` (several: `'REC-28 REC-32'`); the app shows it after the sentence (only to the owner's account, as a link to the ticket), so don't write it in `text`. Skip purely internal refactors and CI changes. Each bullet gets a checkbox in the app so DJ can tick it off while testing. When the change is on a screen that can be opened directly (any RootStackParamList route, e.g. 'NeedsSettings', 'Timer', 'CheckIn'), add `screen: 'NeedsSettings', params?, linkPhrase` to the bullet. `linkPhrase` is words already in the sentence (e.g. 'Needs settings', 'Timer screen') that get underlined and linked, so word the sentence to name the screen. Only when no phrase fits, use `linkLabel` instead, which appends an underlined label at the end. Leave the link fields out when no screen fits (e.g. changes to a sheet or tab with no route). Every patch note must be 1-2 short lines (one sentence, ideally under 120 characters): say what changed in plain words, no implementation detail, no lists of options or settings (DJ, 2026-11-24). Notes about a change that only exists on web are written `{ text, web: true }` (never start with "On web"): they get a blue Web badge and are hidden on mobile.
11. Value/number text on a row (e.g. "0/30m" at the right of a need bar) must stay on ONE line: give it `numberOfLines={1}`, `flexShrink: 0` and a `minWidth` (never a fixed `width`), so the bar track shrinks instead of the unit wrapping onto a second line.
12. Metadata inputs of a behaviour's log (Base amount, Manual numbers, Formula rows, Task/Behavior/Person links, Calculated values) are rendered ONLY by `BehaviorMetadataFields` (src/screens/behavior-screen/components/behavior-metadata-fields.tsx), and what gets saved is built ONLY by `buildBehaviorFormMetadata` and its helpers in src/utils/metadata-form-utils.ts. The main log form and the Stack cards both use them, so a new field kind, formula option or layout change is made there once. Never copy field rendering or save logic into a screen or card.

13. Pick the model per thread by complexity and say why. Use the most capable model for a new design or redesign (big overhaul) and for complex bugs or features (hard-to-diagnose bugs, cross-cutting changes); use a faster, cheaper model for contained bugs and features. With Claude models: Opus for the first, Sonnet for the second. Don't name any person in repo docs; write "the requester" or "the owner".

14. A new main screen gets its place on the sidebar (phone rail, All screens and web sidebar) from one entry in `src/data/sidebar-screens.ts`; an optional live value goes in `src/hooks/use-sidebar-value.ts`. Its header must be `TabHeader`, `CueScreenHeader` or `ScreenFrame`, or have `BackButton` at the start and `<SidebarMenuButton spot="end" />` at the end: that is where the ☰ button shows, because the sidebar is hidden by default. The open sidebar (or the phone's rail, with Always show on) takes width beside the screen, so size content by its own container, not the window width.

15. A new setting goes in the matching tab of Settings (`TAB_SECTIONS` in src/screens/settings-screen/index.tsx). One that only matters on a single screen goes in that screen's own sheet instead (src/components/screen-settings), opened by its gear and by a row under General.

16. Open a date or time picker with `openDateTimePicker` (src/utils/date-time-picker.ts), never with `DateTimePickerAndroid.open` alone: that does nothing on iPhone. It shows the system dialog on Android, the browser's input on web and a bottom sheet on iPhone.

17. A screen that holds something unsaved calls `useDiscardGuard` (src/hooks/use-discard-guard.ts) and its `leave()` right before closing itself after Save or Delete. Never stop a close with a `beforeRemove` listener: the iPhone's swipe back ignores it. A screen with a slider, a map or a canvas gets `EDGE_SWIPE_SCREEN_OPTIONS` in App.tsx, or dragging right closes it.

When creating an icon Button, use variant="icon"

See [REGRESSIONS.md](REGRESSIONS.md) for metadata regression contracts.

Read [docs/linear-workflow.md](docs/linear-workflow.md) before any task (each thread files and updates its own issue in team REC, In Review after push, never Done, push comments, commit format `REC-n: Screen or UI element — description`, `git pull --rebase` before pushing, mockup before new UI).

After every push to main, cloud threads may publish the OTA themselves with `pnpm ota` ([scripts/ota.sh](scripts/ota.sh): unit tests, then `eas update` to branch `preview` with APP_VARIANT=preview, so it matches the preview APK's runtime). Cloud threads have EXPO_TOKEN and expo.dev access; on the Mac use `eas login`. `OTA_DRY=1 pnpm ota` only runs the tests. Verify with `pnpm dlx eas-cli@latest update:list --branch preview`. The CI OTA in eas.yml still runs on push too; a second identical update is harmless.
Both also publish the update for the free iPhone version ([docs/ios-build.md](docs/ios-build.md)). Code that uses a module from `modules/` must work when it's `null`: they're Android only.
Unit tests use Vitest (files in `.jest/`, globals on, use `vi.*` not `jest.*`). Add or update a test with each fix or feature and run `pnpm test:unit` before pushing; CI runs `vitest run`.
