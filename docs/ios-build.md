# iPhone builds

The same setup as Lyricsionary's (REC-121). Two ways to get Recupero on an iPhone: `pnpm iphone` with a free Apple
account, or an EAS build with a paid one.

## Free version, with a free Apple account
`pnpm iphone` builds the app on a Mac with Xcode and installs it on a plugged-in iPhone. It's a Release build with its code
inside, so it opens without the Mac. Apple stops it opening 7 days after each install; running the command again brings it
back with its data, as long as the app isn't deleted first. It makes the `ios` folder and installs CocoaPods again only
when dependencies, app config, plugins, modules, patches or assets changed; `pnpm iphone --clean` forces it.

scripts/iphone.sh prepares the project, then scripts/installIphone.js calls Apple's own tools (`xcodebuild`, `devicectl`).

It's the `free` variant in app.config.ts, otherwise the same as `preview`:
- No push entitlement, which free accounts can't sign (plugins/withoutPush.js). Every notification Recupero sends is
  scheduled on the phone, so none needs it.
- Its own bundle ID, `com.dleanjeans.recupero.free`. Apple won't move an ID from a free account to a paid one, so the
  free version must never use another. A paid build later is a separate app: move the data with Cloud sync or a backup.
- Works with Xcode 27 (plugins/withXcode27.js). Expo only does so by itself from SDK 58, and an app from before that closes
  as it opens. The paid profiles don't have this fix, so they need Xcode 26, or SDK 58.

First time (steps 1 to 3 are done already on a Mac and iPhone that have Lyricsionary's free version):
1. Install Xcode from the App Store (27, or 26.2 or later on macOS 26), open it once and let it add iOS. Also needed: Node
   20.19 or later, pnpm and CocoaPods (`brew install node cocoapods`, `npm install -g pnpm`).
2. In Xcode > Settings > Accounts, add your Apple Account, then Manage Certificates > + > Apple Development.
3. Plug in the iPhone and tap Trust. Turn on Settings > Privacy & Security > Developer Mode, which restarts it.
4. In the repo: `pnpm dlx eas-cli@latest login`. The build reads Google sign-in's client id from EAS (or from `.env.local`).
5. `git pull`, then `pnpm iphone`. If the Mac asks for its password for `codesign`, choose Always Allow.
6. On the iPhone, in Settings > General > VPN & Device Management, trust your Apple Account. Then open the app.

After that, step 5 every 7 days. A free account can have 3 apps installed this way at a time, and Lyricsionary is one.
When the command stops, it says what to do next, and the whole build log is in `.expo/xcodebuild.log`. If signing still
fails, open `ios/Recupero.xcworkspace`, pick your Personal Team under Signing & Capabilities, and set Product > Scheme >
Edit Scheme > Run to Release before pressing Run.

## Google sign-in, Cloud sync and Fitbit
Nothing to add in Firebase or Google Cloud, and no `GoogleService-Info.plist`: the phone signs in on Google's web page with
the iOS-type OAuth client in `GOOGLE_HEALTH_CLIENT_ID`, the same one as Android, and iOS hands the answer back to the app
without a URL scheme in the app config. Maps are Apple's, which need no key.

## Updates over the air
A push to main publishes updates for Android and for the free iPhone version (the "iPhone OTA Update" job in
.github/workflows/eas.yml; `pnpm ota` does both by hand). `skip-ota` in the commit message skips both. An update can't bring
native changes (a new native library, plugins, icons) or make the 7 days longer: run `pnpm iphone` for those.

The runtime version is fixed at `1` on both phones, so an update that needs a new native library must check that it's there,
as for the APK. A paid build would get the free version's updates too, so it needs its own channel first.

## Checking without an iPhone
"iOS test build" in the Actions tab builds the free version for the simulator on a GitHub Mac with Xcode 27, opens it, and
keeps pictures and the app's log. It takes about 30 minutes. It doesn't cover signing, a real iPhone's permissions, or
anything after the first screen. If it fails with "The job was not acquired by Runner", GitHub had no Mac free: run it
again, or pick `macos-26`, which has Xcode 26.

## EAS builds, with a paid account
| Profile | Makes | Needs |
| --- | --- | --- |
| `ios-simulator` | The simulator app above | Nothing from Apple |
| `preview` | An app for registered iPhones (up to 100 a year), installed from a link, `com.dleanjeans.recupero.preview` | Apple Developer Program, each iPhone registered first |
| `testflight` | An app for TestFlight, `com.dleanjeans.recupero`, numbered by its UTC build time | Apple Developer Program |

Both signed profiles use the `preview` update channel, like the preview APK.

1. Join the [Apple Developer Program](https://developer.apple.com/programs/).
2. For `preview` only: `pnpm dlx eas-cli@latest device:create`, and open its link on the iPhone.
3. `pnpm dlx eas-cli@latest build --platform ios --profile testflight` (or `preview`), and sign in to Apple when it asks.
   EAS makes and keeps the certificates.
4. For `testflight` only: `pnpm dlx eas-cli@latest submit --platform ios`, then add yourself as an internal tester in App
   Store Connect. Apple asks about encryption for each build until that's answered in the app config.

## Missing on iPhone
The four modules in `modules/` have only Android code. They come back as `null` on iPhone, and the app goes without:
- **App usage** (`app-usage`): no tracking of apps, websites, music or chats, no "when I open an app" reminders, no floating
  timer over other apps, and Recupero can't open another app. iOS lets no app read any of this.
- **Live timer and sunlight notifications** (`timer-notification`, `sunlight-notification`): no running bar with a Stop
  button. Rank-up alerts are scheduled as plain notifications. A Live Activity could replace these, with new native code.
- **Send to dev** (`dev-handoff`): move a backup with Export and Import.

## Different on iPhone
- **Places:** iOS watches at most 20 places per app and is reliable from about 100 m, so more places than that, and
  Sunlight's small circles, can miss an arrival or a leave.
- **Location:** the first question offers only While Using; answer the second one with Change to Always Allow.
- **Notification buttons:** Start timer, Later and Stop work in the background only on Android. With the app closed, a tap may
  wait until it's opened.
- **Notifications:** iOS keeps the next 64 scheduled ones, and none stays pinned.
- **Two phones on one account:** place visits are logged by each phone that's allowed location Always. Allow it on one.
- There's no Back button: swipe right from the left edge.
