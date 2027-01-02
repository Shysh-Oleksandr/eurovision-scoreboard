# Native apps (Capacitor)

DouzePoints ships as iOS and Android apps by wrapping this same Next.js
frontend in **Capacitor 8**: a static export of the app runs inside the
system WebView (WKWebView on iOS, Android System WebView), and native
features are reached through Capacitor's JS bridge. There is no separate app
codebase. This document covers how the native build works today and the
rules for code that has to behave differently in the apps. The phased
roadmap, research findings and status live in
[plans/native-apps-plan.md](plans/native-apps-plan.md).

## 1. Build pipeline

- **Two flags.**
  - `NATIVE_EXPORT=1` is read by `next.config.ts` only. It spreads
    `output: 'export'`, `images.unoptimized: true` and
    `pageExtensions: ['tsx', 'jsx']`. The last one drops the
    `src/app/api/**/route.ts` handlers from the export without moving any
    file. Consequence: every page, layout and error file must stay `.tsx`;
    a new `.ts` special file (`route.ts`, `sitemap.ts`, `robots.ts`, …) is
    silently absent from the apps. The web build adds `web.tsx` to its page
    extensions, so a `page.web.tsx` is a website-only page: `/about`,
    `/privacy`, `/admin/errors` and `/dev/*` use it (§4, website-only
    features).
  - `NEXT_PUBLIC_NATIVE_APP=1` is the client-side flag, exported as
    `IS_NATIVE_APP` from `src/native/platform.ts`. It means "this is the app
    bundle". `yarn build:native` sets both flags, `yarn dev:native` sets only
    this one.
- **`yarn build:native`** runs `fetch:fonts` and `gen:messages`, then `next build` with both
  flags, `NEXT_PUBLIC_API_URL=https://api.douzepoints.app` and an empty
  Umami id (app sessions must not count as website traffic). Output: `out/`
  (gitignored), which holds the HTML, `/_next/static` and all of `public/`.
  `next.config.ts` also bakes in the live-update values: the bundle version
  (the UTC build time) and both native runtime fingerprints (§11). The build
  log prints them (`[live-update] bundle …, runtimes ios …, android …`).
- **Locale on the server:** `src/i18n/request.ts` returns a fixed `en`
  when `NEXT_PUBLIC_NATIVE_APP` is set. A static export has no request, so
  `cookies()` / `headers()` would fail the build. The real locale is picked
  on the client (§5).
- **`yarn cap:sync`** = `scripts/native-config.mjs` + `build:native` +
  `cap sync`. The first step updates `Info.plist` before the build
  fingerprints it (§11); sync runs it again as its hook. It copies `out/` into
  `ios/App/App/public` and `android/app/src/main/assets/public` (both
  gitignored) and regenerates each platform's `capacitor.config.json` from
  `capacitor.config.ts`.
- **Native projects** `ios/` (Xcode project, Swift Package Manager, no
  CocoaPods) and `android/` (Gradle) are committed source. Native config
  (Info.plist, AndroidManifest, icons, signing) is edited there.
- **`capacitor.config.ts`**: `appId: 'app.douzepoints'` (becomes the
  permanent bundle ID / package name at the first store upload),
  `appName: 'DouzePoints'`, `webDir: 'out'`.
- **Origins:** the app runs at `capacitor://localhost` on iOS and
  `https://localhost` on Android. Capacitor serves the root `index.html`
  for every path without a file extension (SPA fallback).
- **Env:** besides the flags, the native build reads
  `NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID`
  from `.env` (§7).
- **Generated files:** every build regenerates
  `src/i18n/messagesManifest.generated.ts`. Commit it whenever it changes;
  `messagesManifest.test.ts` fails when the committed manifest is stale.
  Builds also flip `next-env.d.ts` between `.next/types` and
  `.next/dev/types`; revert that one.
- **Size:** `out/` is about 18 MB. The native build has no browser source
  maps (they were 22 MB); `NATIVE_SOURCEMAPS=1 yarn cap:sync` adds them
  for a debugging session.

## 2. Commands

| Command | What it does |
|---|---|
| `yarn build:native` | Static export into `out/` |
| `yarn cap:sync` | Export + copy into both native projects |
| `yarn cap:open:ios` / `yarn cap:open:android` | Open Xcode / Android Studio |
| `yarn cap:android` | Build, install and launch on an emulator or USB device |
| `yarn cap:ios` | Same for iOS. **Broken on simulators with Xcode 27**, see below |
| `yarn dev:native` | Dev server with the app's code paths (`IS_NATIVE_APP`) |
| `yarn cap:dev ios\|android [--lan]` | Live reload in the native shell (§3) |
| `yarn assets:native` | Regenerate icons and splash screens from `assets/` (§8) |
| `yarn live-update publish` | Build, sign and upload a live update to R2 (§11) |
| `yarn live-update status` | What is published for this tree's native runtimes |

`cap sync` also runs the app's `capacitor:sync:after` hook,
`scripts/native-config.mjs` (§7).

**Xcode 27:** it replaced `Simulator.app` with `DeviceHub.app`
(`com.apple.dt.Devices`). `native-run` 2.0.3, which `cap run ios` uses,
still opens `<Xcode>/Applications/Simulator.app` and fails after installing
the app. Until a fixed release ships, press Run in Xcode, or build headless:

```bash
U=<simulator udid>   # xcrun simctl list devices available
xcrun xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination id=$U -derivedDataPath ios/DerivedData/$U
xcrun simctl install $U ios/DerivedData/$U/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl launch --console-pty $U app.douzepoints   # JS console on stdout
```

**Real devices.** iPhone: Xcode → Settings → Accounts → add an Apple ID;
App target → Signing & Capabilities → Personal Team; enable Developer Mode on
the phone and trust the developer under General → VPN & Device Management.
Free-signed builds expire after 7 days. Android: enable USB debugging, then
`yarn cap:android` and pick the device. For a sideloadable APK:
`cd android && ./gradlew assembleDebug` →
`android/app/build/outputs/apk/debug/app-debug.apk`.

**Store builds:** step by step in [store-builds.md](store-builds.md); the
store forms and review notes in [store-submission.md](store-submission.md).
The build bakes in the native runtime fingerprints, so store binaries are
built right after `yarn cap:sync` from a committed tree, then tagged (§11).

- **iOS** uses automatic signing with team `524WC6G2D9`, which makes the
  distribution certificate and profile at the first archive. Build
  (`CURRENT_PROJECT_VERSION`) goes up for every upload, Version
  (`MARKETING_VERSION`) for every App Store release. Archiving is not
  affected by the Xcode 27 simulator problem.
- **Android:** `android/app/build.gradle` signs release builds from the
  gitignored `android/keystore.properties` (template
  `keystore.properties.example`): the upload keystore
  `~/keys/douzepoints-upload.jks`, alias `upload`. Without the file the
  release bundle is unsigned; debug builds never use it. Android Studio's
  Build → Generate Signed App Bundle works without the file (output in the
  gitignored `android/app/release/`). `versionCode` goes up for every
  upload. Only builds installed from Play carry the Play App Signing key
  that the Android OAuth client and `assetlinks.json` expect, so test from
  internal testing.

**Debugging:** Safari → Develop → *device* → `localhost` (enable "Show
features for web developers" first); Chrome → `chrome://inspect` for
Android. Debug builds are inspectable by default.

## 3. Live reload

Step-by-step for real phones: [native-dev-on-devices.md](native-dev-on-devices.md).

```bash
yarn dev:native                 # or `yarn dev` for the website's code paths
yarn cap:dev ios                # simulator; opens Xcode, press Run
yarn cap:dev android            # emulator or USB phone
yarn cap:dev ios --lan          # real iPhone on the same Wi-Fi
```

`scripts/cap-dev.mjs` points the native shell at the dev server
(`server.url`) instead of the bundled export:

- The URL is `http://localhost:3000`, so the app's origin matches the web
  dev setup and the local backend's CORS and `NEXT_PUBLIC_API_URL` work
  unchanged. On Android the script keeps `adb reverse tcp:3000` and
  `tcp:8001` applied to every connected device (re-applied every 3 s,
  because `cap run` may boot an emulator later and `native-run` drops its
  own forwards on exit) and removes them on exit.
- iOS: the script writes `server.url` into
  `ios/App/App/capacitor.config.json` and opens Xcode; it does not use
  `cap run ios` (Xcode 27, §2). The file is bundled at build time, so it
  only has to hold the URL while Xcode builds.
- Android: `cap run android --live-reload`, which also allows cleartext.
- Ctrl+C restores the config, but the installed app keeps loading the dev
  server until it is built again without the script. If the terminal is
  closed instead, `yarn cap:sync` regenerates the config.
- `--lan` uses the Mac's Wi-Fi IP. The phone then also needs
  `NEXT_PUBLIC_API_URL=http://<ip>:8001` on the dev server, `http://<ip>:3000`
  appended to the local backend's `FRONTEND_URL` (after the localhost entry),
  and the iOS "Local Network" prompt accepted. The script prints these.
- Dev mode is still a server: `/api/*` routes exist and fetches to them
  succeed. Anything that depends on the export (missing routes, SPA
  fallback, bundled catalogs) must be checked in a `yarn cap:sync` build.

## 4. Writing native-aware code

- **Which check.** `IS_NATIVE_APP` = "this is the app bundle" (also true in
  `yarn dev:native` in a desktop browser). `Capacitor.isNativePlatform()` =
  "the native bridge is really there". Use the second before calling a
  plugin.
- **Keep `@capacitor/core` lazy.** Turbopack does not constant-fold
  `IS_NATIVE_APP` across modules, so native branches stay in the web build
  as runtime-false checks. Import Capacitor with `await import(...)` inside
  those branches: it then lands in a lazy chunk the website never fetches
  (checked 2026-10-09: only `react-loadable-manifest.json` references it).
- **Never return a plugin object from an async function.** Capacitor
  plugin proxies answer to every property, `then` included, so
  `async () => (await import('…')).SomePlugin` resolves by calling a native
  "then" method ("`SecureStorage.then()` is not implemented on android").
  Destructure the plugin where it is used (see `src/native/nativeAuth.ts`).
- **No server in the apps.** No API routes, `cookies()`, `headers()`,
  server actions or middleware. Every same-origin `/api/*` fetch needs a
  native branch. Today's three routes and their native replacements:
  `/api/locale` → §5, `/api/messages` → §5, `/api/image-proxy` → §6.
- **Only `/` is safe to land on.** Client-side navigation with `next/link`
  works (it fetches the exported `.txt` payloads). A full navigation or a
  reload on another path (`<a href="/privacy">`, `location.reload()` on
  `/about`) gets the root `index.html` through Capacitor's SPA fallback and
  shows the main screen (verified on Android). The app never links to
  `/about` or `/privacy` today; link to `https://douzepoints.app/...` if it
  ever needs to.
- **CORS still applies to the WebView.** Requests from the app's origins
  (§1) need those origins on the server's allowlist. Native HTTP
  (`CapacitorHttp`, always registered in Capacitor 8) is not subject to CORS;
  it is used for export images (§6). Do not enable its global `fetch`
  patching: it changes upload, cookie and blob semantics app-wide.
- **Storage** is the WebView's localStorage / IndexedDB. iOS 17.4+ has a
  WKWebView bug where IndexedDB connections drop after long backgrounding.
  IndexedDB holds graphics and theme drafts and seasons; `getDB()`
  (`src/helpers/indexedDB.ts`) opens a fresh connection per call, which is
  the usual workaround. "Clear data" (`localStorage.clear()`) also wipes the
  app's saved language, which then falls back to the device language.
- **Website-only features** (decided 2026-10-09) are hidden with
  `IS_NATIVE_APP` rather than ported: the fullscreen toggle (the settings
  row, and `useFullscreen` does nothing, so the account-synced
  `enableFullscreen` is never reset by the app) and vote spreadsheet
  import/export (`.xlsx`: the Voting Predefinition menu and the Final Stats
  export button). Nothing in the app or on the website asks for donations
  (the Patreon card went on 2026-12-31); an in-app donation link would be an
  unpaid digital purchase under App Store 3.1.1.
  The about, privacy, terms, admin and dev pages are `page.web.tsx` and
  absent from the export (§1); the apps open the privacy policy and terms
  on the website (`ABOUT_URL`, `PRIVACY_POLICY_URL`, `TERMS_OF_USE_URL` in
  `src/helpers/shareUrl.ts`). Add to this list rather than porting a
  desktop-shaped feature by default.
- **Files and links go through `src/helpers/fileActions.ts`.** Never use
  `<a download>`, `navigator.share` or `window.location` for a share link
  directly: `saveFile()`, `shareFile()` and `shareLink()` pick the native
  path (§6), and `buildShareUrl()` (`src/helpers/shareUrl.ts`) points app
  links at `https://douzepoints.app/`. Show `common.savedTo` when
  `saveFile()` returns `saved`. A new kind of share link also needs the
  universal link / App Link configuration (§12).
- **Every dismissable overlay registers for Android back** with
  `useBackHandler(open, close)` (`src/hooks/useBackHandler.ts`). `Modal`,
  `AnchoredMenu`, `OverflowMenu`, `VotingBarMenu`, the editor's `Dialog`
  and popovers already do; a custom overlay that doesn't is skipped and back
  closes whatever is under it. An overlay that must not close registers a
  no-op (as `Modal` does without `onClose`). See §8. On the website the same
  layers decide what Esc closes (docs/keyboard-shortcuts.md §5). On every platform the
  same call also pauses keyboard shortcuts while the overlay is open; pass
  `{ blocksShortcuts: false }` for layers that are controls, not overlays
  (docs/keyboard-shortcuts.md §2).
- **Safe areas: use `var(--safe-top)` etc.** (`src/styles.css` `:root`),
  never `env(safe-area-inset-*)` directly, also in Tailwind arbitrary values
  (`pt-[var(--safe-top)]`). Capacitor's Android `SystemBars` sets
  `--safe-area-inset-*` because old WebViews report wrong `env()` values
  edge to edge; the variables fall back to `env()` everywhere else.
  A bar whose background runs to the bottom edge (modal footers via
  `--modal-safe-bottom`, bottom sheets, the editor's tab bar) pads with
  `var(--safe-bottom-bar)` instead: the whole inset on Android, but at most
  14px on iOS, where the home indicator only fills the bottom 13px of its
  34px inset. Floating elements keep `--safe-bottom`.
- **The apps don't zoom.** The app bundle's viewport adds
  `maximum-scale=1, user-scalable=no` (`src/app/layout.tsx`): iOS otherwise
  zooms into every focused input under 16px and stays zoomed, and the
  WKWebView honours the limits (it also stops pinch-zoom; Android's WebView
  never had it, `zoomEnabled` is off). Inputs can keep any font size. The
  website keeps zoom. The one scale the apps change is the Display size
  setting (§8), which pins all three scales to its zoom.
- **Offline is a normal state** ([offline-mode.md](offline-mode.md)). A
  list backed by the API renders through `useQueryView` + `QueryNotice`,
  never a bare `isLoading` spinner; an account action is disabled while
  `useIsOffline()`; a full-screen surface that pads with `--safe-top` adds
  `var(--offline-strip-h, 0px)`.
- **Live updates ship JS, never native changes.** A web change reaches
  installed apps through `yarn live-update publish` (§11). Anything that
  changes the native runtime fingerprint (a plugin or its version,
  `capacitor.config.ts`, the iOS delegates, `Info.plist`, entitlements,
  Android's Java code, `AndroidManifest.xml`, `res/xml`) needs a store
  release, and its bundles only reach the new binary.

## 5. Locale

Website: the server reads a `locale` cookie (or `Accept-Language`) and
renders that language; switching POSTs to `/api/locale` and calls
`router.refresh()`. The app has neither a server nor a reliable cookie, so:

- `AppIntlProvider` renders the static English shell first, then resolves
  the locale after mount with `resolveNativeLocale()`
  (`src/i18n/nativeLocale.ts`): the saved choice under localStorage key
  `app-locale`, else the first supported entry of `navigator.languages`,
  else English. It fetches that locale's bundled catalog
  (`catalogUrlFor()`, `src/i18n/catalogUrl.ts`; the hashed
  `/messages/<locale>.<hash>.json` in builds, `/api/messages/<locale>` in
  dev) and only then marks the catalog ready, so the main view never paints
  in the wrong language. There is no `/api/messages` fallback in the apps.
- `useSetAppLocale()` switches and persists the locale on the client.
  `LanguageSelector` uses it in the apps, and still updates the signed-in
  user's `preferredLocale`. Switching is live, with no reload; the previous
  language keeps rendering until the new catalog is loaded.
- `AppBootstrap` applies the user's `preferredLocale` once per session
  when no in-app choice is saved (the cookie check it uses on the web is
  meaningless in the apps, where `IntlProvider` writes the cookie on every
  render).
- `<html lang>` is updated on the client; the layout skips the English
  catalog preload in native builds.
- `matchLocale()` (`src/i18n/catalog.ts`) maps the BCP 47 Greek tag `el`
  to the app's `gr`. This also fixed the website, where Greek browsers used
  to get English from `Accept-Language`.
- The WKWebView reports the device's preferred languages (checked on an
  iOS 26.4 simulator set to Ukrainian: the app came up in Ukrainian).

## 6. Images, saving and sharing

- `next/image` is unoptimized in the export: it renders the raw `src`.
- **Foreign images in exports.** On the web, `getFlagPathForImageGeneration`
  and `getBackgroundImageForImageGeneration` rewrite non-DouzePoints image
  URLs to `/api/image-proxy?url=…`, so the preview and the export read them
  same-origin. In the apps they return the raw URL (`toImageProxyUrl` in
  `src/helpers/getFlagPath.ts`); a plain `<img>` displays fine without CORS.
  At export time `exportNode`'s `loadDataUrl` sends every cross-origin URL
  through `fetchImageDataUrlNatively()` (`src/native/nativeImage.ts`): a
  `CapacitorHttp.get` with `responseType: 'blob'` that returns base64. It
  enforces the proxy's `image/*` guard and strips the line breaks Android
  puts in the base64. Verified 2026-10-09 on Android by exporting a share
  image with an injected flagcdn.com image: the plugin call shows in logcat
  and the pixels are in the output.
- Custom fonts are fetched from R2 (`cdn.douzepoints.app`), whose CORS
  allowlist includes both app origins (applied by the owner, checked
  2026-10-23).
- **Saving** (`saveFile()`: share images, stats images, editor exports,
  design JSON backups). WKWebView ignores `<a download>`, so:
  - Android 10+: the app's own `MediaSaver` plugin
    (`android/app/src/main/java/app/douzepoints/MediaSaverPlugin.java`,
    registered in `MainActivity`) writes through MediaStore, which needs no
    permission: images to `Pictures/DouzePoints` (they show in the
    gallery), other files to `Download/DouzePoints`. The caller toasts
    "Saved to …". Android 9 and older fall back to the share sheet.
  - iOS: the share sheet on the file; its "Save Image" needs
    `NSPhotoLibraryAddUsageDescription` (Info.plist, set).
- **Uploads** (`<input type="file">`): on iOS an image input offers Take
  Photo next to the photo library, and taking a photo crashes the app
  without `NSCameraUsageDescription` (Info.plist, set 2026-10-24). Audio and
  font inputs only offer Choose File. Android's file chooser has no camera
  option, so nothing is needed there.
- **Sharing** (`shareFile()`, `shareLink()`): `@capacitor/filesystem`
  writes the file to `cache/exports/` (emptied before each new file) and
  `@capacitor/share` opens the system sheet on it. Android's WebView has no
  Web Share API, so this path is required there. Dismissing the sheet is
  not an error.
- **Many files** (`saveFiles()`, `shareFiles()`: Graphics' "Make all"). iOS:
  every file is written to `cache/exports/` first, which is emptied once, then
  one sheet opens with all of them ("Save 26 Images"); `activityType` says
  whether they went to Photos. Android: `MediaSaver` one after another, with a
  count; the first one that isn't taken ends it, and what's saved is
  remembered. Android 9 and older get the sheet. Only one file at a time is held
  as base64.
- **Copy image** buttons are hidden in the apps: async clipboard image
  writes are unreliable in the WebViews, and the share sheet has Copy.
- Verified 2026-10-09 on the Android 14 emulator: saving a share image
  (MediaStore row in `Pictures/DouzePoints`, toast), and the share sheet
  with the image preview. Not yet tried on iOS.

## 7. Sign-in and tokens

The website signs in with a full-page redirect to the backend's Google OAuth
flow and keeps the refresh token in an httpOnly cookie on
`api.douzepoints.app`. Neither works in the apps: Google refuses OAuth inside
WebViews (`disallowed_useragent`), and the WebView won't keep that cross-site
cookie. The app flow (`src/native/nativeAuth.ts`, native branches in
`src/state/useAuthStore.ts`):

1. `login()` opens the platform's Google account sheet
   (`@capgo/capacitor-social-login`, `mode: 'online'`) and gets an ID token.
   Dismissing the sheet does nothing; a failure shows the usual login-error
   toast (the store fires `NATIVE_LOGIN_EVENT`, `AppBootstrap` shows it).
2. `POST /auth/google/native { idToken }` verifies the token with
   `google-auth-library` (signature, issuer, expiry, audience = the backend's
   `GOOGLE_CLIENT_ID` plus `GOOGLE_NATIVE_CLIENT_IDS`), finds or creates the
   profile like the web strategy (email is only used for linking when
   `email_verified`), and returns `{ accessToken, refreshToken }` in the body.
3. The refresh token goes to the Keychain / Android Keystore
   (`@aparajita/capacitor-secure-storage`, key `refresh-token`). Then the
   normal `handlePostLogin(true)` path runs.
4. `/auth/refresh` and `/auth/logout` get `Authorization: Bearer <refresh>`
   (an explicit header wins over the access token in `src/api/client.ts`).
   When the backend rotates a header-borne token, the successor comes back as
   `refreshToken` in the body and replaces the stored one. Only a 401 deletes
   the stored token; a network error keeps it for the next launch.
5. On launch, the app restores the session when a refresh token is stored
   (not when a user is persisted, as on the web), so an offline launch
   doesn't sign the user out. Without an answer the persisted user stays on
   screen, unverified, and the restore runs again on reconnect
   ([offline-mode.md](offline-mode.md) §3).
6. Logout revokes the token on the server, deletes it locally and signs out
   of the Google SDK so the next sign-in shows the account sheet.

The backend allows the app origins for CORS through `NATIVE_APP_ORIGINS`
(default `capacitor://localhost,https://localhost`), never through
`FRONTEND_URL`: any `FRONTEND_URL` containing "localhost" makes the auth
controller treat the server as dev and weaken the refresh cookie.

**Configuration (all public values):**

| Where | Name | Value |
|---|---|---|
| Frontend `.env` | `NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID` | The "Web application" OAuth client = the backend's `GOOGLE_CLIENT_ID` |
| Frontend `.env` | `NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID` | The "iOS" OAuth client for bundle ID `app.douzepoints` |
| Backend env | `GOOGLE_NATIVE_CLIENT_IDS` | The iOS client ID (iOS may put it in `aud`); comma-separated |
| Google Cloud | "Android" OAuth client | Package `app.douzepoints` + the SHA-1 of every signing key (debug, upload, Play App Signing); its ID is never passed to the app |

`scripts/native-config.mjs` writes the iOS client's reversed ID
(`com.googleusercontent.apps.…`) into `Info.plist` as a URL scheme on every
sync; GoogleSignIn throws at sign-in without it. `SceneDelegate.swift` passes
URL callbacks to `GIDSignIn` as the plugin's docs ask (iOS 15+ normally
completes inside the auth session). Without the env values the app refuses
to start Google sign-in with a readable error. Debug SHA-1:
`cd android && ./gradlew signingReport`. Android needs a Google account on
the device or emulator.

Never pass `scopes` to the Google login on Android. `MainActivity` is not
the plugin's `ModifiedMainActivityForSocialLoginPlugin`, so any `scopes`
make the plugin reject at once ("You CANNOT use scopes without modifying the
main activity"): no account sheet, just the login-error toast. The defaults
(openid, email, profile) are all the ID token needs. Android Google sign-in
failed this way in store builds 1.0–1.2 until the JS fix of 2026-11-11.

**Sign in with Apple** (added 2026-10-10; App Store guideline 4.8 requires
it next to Google). `SignInButtons` (`src/components/common/`) shows
"Continue with Apple" on the website and in the iOS app, and hides it in the
Android app (`nativePlatform()` in `src/native/platform.ts` reads the
platform synchronously from the bridge's `window.Capacitor`). The button
uses Apple's white style for dark backgrounds (`Button` variant `apple`).

- **iOS app:** `getAppleCredential()` initializes the plugin's Apple provider
  with `useProperTokenExchange: true` and no redirect URL, so the system
  sheet's identity token, authorization code and (first time only) name come
  back to JS. `POST /auth/apple/native` verifies the token (audience = the
  bundle ID), redeems the code for Apple's refresh token, and returns the
  same token pair as Google; everything after that is the Google path. A
  dismissed sheet rejects with code `USER_CANCELLED` and does nothing. The
  entitlement is `ios/App/App/App.entitlements`
  (`com.apple.developer.applesignin`), referenced by `CODE_SIGN_ENTITLEMENTS`.
- **Website:** `login('apple')` navigates to `GET /auth/apple`, which sets a
  short-lived `apple_oauth` cookie (state + nonce, SameSite=None) and
  redirects to Apple with the Services ID `app.douzepoints.web`. Apple posts
  the result to `https://api.douzepoints.app/auth/apple/callback`, which sets
  the refresh cookie and redirects to `?provider=apple`, handled exactly like
  `?provider=google`. Failures add `&error=1` (AppBootstrap shows the error
  toast for a sign-in started in this browser, see `email-sign-in.md` §4,
  and keeps any earlier session); cancelling returns to the site
  without either. Apple refuses `localhost` return URLs, so this flow only
  runs against a public HTTPS backend.
- **Accounts:** profiles match by `appleId`, then by a verified email (which
  links the Apple ID to the existing profile, e.g. a Google account with the
  same address). A "Hide My Email" relay address matches nothing, so it
  makes a new account.
- **Revocation:** the backend keeps Apple's refresh token
  (`Profile.appleRefreshToken`, never selected) so in-app account deletion
  can revoke it, as Apple requires.

| Where | Name | Value |
|---|---|---|
| Backend env | `APPLE_TEAM_ID`, `APPLE_KEY_ID` | Team ID and the Sign in with Apple key's ID |
| Backend env | `APPLE_PRIVATE_KEY` | The `.p8` contents (literal `\n` line breaks are fine) |
| Backend env | `APPLE_CALLBACK_URL` | `https://api.douzepoints.app/auth/apple/callback` in production |
| Backend env | `APPLE_BUNDLE_ID`, `APPLE_SERVICES_ID` | Defaults `app.douzepoints`, `app.douzepoints.web` |
| Apple portal | Services ID `app.douzepoints.web` | Domains `douzepoints.app`, `api.douzepoints.app`; the return URL above. Its description is the name Apple's web sheet shows |

**Email sign-in** (added 2026-10-10, every platform): "Continue with email"
in `SignInButtons` opens a code dialog that needs no native plugin. In the
apps, `loginWithEmailCode()` sends `native: true` to `/auth/email/verify`,
stores the returned refresh token in the Keychain / Keystore and then runs
the same path as above. On Android it is the way in for anyone without
Google, including iPhone users who signed in with Apple. Details:
[email-sign-in.md](email-sign-in.md).

## 8. Shell: icons, splash, system bars, back button, haptics, rating prompt, languages

- **App icon.** The artwork is the design handoff's vectors in
  `assets/brand/` (heart strokes + cyan mic on `#020B2F`), in two variants
  that differ only in the mic capsule: V1 round, V2 squarer (default).
  Per variant: `ios-1024` (full bleed, iOS crops the stroke ends),
  `android-foreground-1024[-transparent]` (the mark at scale 0.619, inside
  the 626 px safe circle of the 108 dp canvas) and
  `mono-1024-transparent` (iOS tinted). Never redraw: rasterize.
  `node scripts/compose-app-assets.mjs [--variant V1]` writes everything
  from one variant, then `yarn assets:native` updates the projects:
  - native sources in `assets/` (@capacitor/assets "Custom Mode"):
    `icon-only` (iOS), `icon-foreground` + `icon-background` (Android
    adaptive; the tool insets both layers by 16.7%, so the foreground is
    the central two-thirds of the 108 dp framing), `android/icon` (legacy
    square/round icons; without it the tool crops `icon-only` into a
    circle), `splash`, `splash-dark`, `icon-tinted` and
    `store/play-store-icon-512.png` (upload by hand);
  - the website set in `public/img/brand/` (`favicon.ico` and `icon.svg`
    transparent and edge to edge, opaque navy `icon-192/512.png` and
    `apple-touch-icon.png` with 10% padding, wired in
    `src/app/layout.tsx`), plus `public/favicon.ico`. Nothing masks these
    to a circle, so they use the mark cropped to its strokes, not the
    Android framing;
  - `public/img/brand/mark.png`, the mark alone on transparent, cropped to
    a square, used by the share-image branding (`BrandingElement.tsx`,
    1.75em but laid out as 1.4em so saved designs don't shift).
    Sharp resizes before it extends or composites whatever the call order,
    so the script resizes in a separate pipeline.
- `yarn assets:native` runs `scripts/ios-icon-appearances.mjs` after the
  tool, which re-adds the iOS 18 tinted icon to `AppIcon.appiconset`
  (the tool rewrites its `Contents.json`). No dark icon: the default one is
  already navy. Not done yet: an Android 13 monochrome (themed) layer.
- The asset tool also reformats `AndroidManifest.xml` (whitespace only);
  revert that.
- Android 12+ shows the launcher icon on `windowSplashScreenBackground`
  (`android/app/src/main/res/values/styles.xml`), kept in sync with
  `SPLASH_BACKGROUND` in `capacitor.config.ts`, which also colours the
  WebView before its first paint.
- `@capacitor/splash-screen` keeps the splash up until the first screen
  has painted: `hideSplashWhenPainted()` (`src/native/splash.ts`) runs when
  the first `Modal` becomes active (usually Event Setup) or the simulation
  board mounts; `src/app/(main)/page.tsx` calls it 1.5 s after the catalog
  is ready as a fallback, and `launchShowDuration: 4000` is the safety net.
- **System bars** (`SystemBars` in `capacitor.config.ts`): `style: 'DARK'`
  (light icons; every theme is dark) and edge to edge, so the theme shows
  behind the status and navigation bars and `--safe-*` (§4) pads content.
  Android 15+ enforces edge to edge; `MainActivity` turns it on for 14 and
  older with `EdgeToEdge.enable` (transparent bars, light icons, no
  3-button nav scrim). Without that call, Capacitor passes WebView 140+ the
  real insets as `--safe-area-inset-*` while the window still pads the
  WebView: double padding at the top and bottom, and the bars show
  `android:windowBackground` (seen on an Android 14 phone, 2026-10-23).
  Android WebViews older than 140 can't go edge to edge: Capacitor pads the
  WebView instead and the bars show `android:windowBackground`
  (`styles.xml`, the splash navy; the white of the default theme before).
  Verified on WebView 136 (emulator), WebView 155 on an Android 14 phone
  (full-screen WebView, single insets) and the iOS 26 simulator; Android
  15+ with WebView 140+ is untested.
  `useStatusBarThemeColor` only matters on the website.
- **Android back button** (`src/native/backButton.ts`, `@capacitor/app`):
  closes the innermost overlay registered with `useBackHandler` (§4), else
  goes back in history (the graphics editor is a history entry; its own
  handler first unwinds export → panel → sheet → selection), else
  minimises the app. Verified on Android: nested modals close one by one,
  the editor closes, the root minimises. The keyboard takes the first press
  itself.
- **Haptics** (`src/native/haptics/`, the app's own `DouzeHaptics` plugin:
  Core Haptics on iOS, composition primitives on Android, `@capacitor/haptics`
  presets for binaries without it): cues for every award, the douze, the
  board's moves, the final reveal and the winner, plus drag and drop, the
  allocation draw, controls, snapping and toasts, fired at the frame each
  moment is seen, independent of theme audio. Settings `enableHaptics` and
  `hapticsStrength` (Effects, shown only in the apps, device-local). The
  plugins are registered in `SceneDelegate.swift` (`AppBridgeViewController`)
  and `MainActivity.java`. Details, the cue catalog and the dev-only Haptics
  lab: [haptics.md](haptics.md).
- **Store rating prompt** (`src/native/review/`,
  `@capacitor-community/in-app-review`: StoreKit's `requestReview` on iOS,
  Play In-App Review on Android; added 2026-11-08, from the store build
  after 1.2). The system draws the sheet, throttles it (iOS: three times a
  year) and never says whether it appeared or whether anyone rated, so the
  app decides only *who* is asked and *when*:
  - **When:** right after a success, never during one. 1.5 s after the
    winner popup closes (`WinnerModal`'s `startClose`, so every button and
    a tap outside), or 1 s after a result image is shared or saved
    (share results, stats, graphics exports and template images; not
    design backups). `askForReviewSoon(moment)`.
  - **Who** (`reviewPolicy.ts`, unit tested): three finished contests, or
    contests finished on two different local days. A contest counts when
    its winner's celebration starts (`useReviewShowCounter`, the
    fireworks haptic's gate). Not in a session with an error toast
    (`toast-root.tsx`) or the error screen (`error.tsx`). At most once per
    app version, 120 days apart, three times in all; an ask counts when
    it is made. State in localStorage `review-prompt-storage`.
  - **No question before it** ("Enjoying DouzePoints?"): Google Play bans
    questions before or around the prompt, and routing unhappy users
    elsewhere breaks both stores' rules. Never call it from a button
    either: iOS may show nothing.
  - **Always there:** Feedback → "Rate DouzePoints" (`RateApp`, apps
    only) links to Apple's
    write-a-review sheet (`?action=write-review`) or the Play listing
    (`STORE_REVIEW_URLS`).
  - **Testing:** iOS builds run from Xcode always show the sheet (Submit
    does nothing); TestFlight never does. Android shows it only in a build
    installed from Play (internal testing track or internal app sharing);
    sideloads and emulators without Play reject quietly (logged as
    `In-app review failed`). In development,
    `localStorage['dp-review-debug'] = '1'` makes every moment ask
    regardless of the rules and logs each decision as `[review]`. Clear
    `review-prompt-storage` to start over.
- **Display size** (`src/native/displaySize.ts`, added 2026-11-19): Look &
  feel → "Display size", 75% / 85% / 100%, per device (`displaySize`, not
  synced). It makes the whole app smaller the way Safari's page zoom does a
  website; a user compared the app with the website at Safari's 75% and
  found the website denser. At 75% a 402pt phone lays the page out 536px
  wide, so breakpoints and every measured layout see the wider viewport
  (the setup hub gets three columns).
  - **How:** the viewport tag gets `initial-`, `minimum-` and
    `maximum-scale` set to the zoom; both engines then widen the layout to
    the screen width divided by the zoom. Not CSS `zoom` (`vh`/`dvh` and
    measurements would stay at 100%), and not WKWebView's `pageZoom`
    (tested: it scales the page but keeps the 402px layout, so the page
    fills only 75% of the screen). Next renders the tag again when it
    renders the head, so a MutationObserver keeps the scaled one.
    `startDisplaySizeSync` (`app-bootstrap.tsx`, module scope) applies the
    saved size before the first render and follows the setting.
  - **Platforms:** every iOS binary (WKWebView honours the tag), so iOS
    gets it with a live update. Android's WebView ignores the tag's scales
    unless the wide viewport is on (the layout widens but stays at 100%,
    cropped), so it needs the `DouzeDisplay` plugin
    (`DouzeDisplayPlugin.java`, turns on `setUseWideViewPort`, no
    methods); the setting shows only where `isDisplaySizeSupported()`
    finds it. The plugin waits on the `android-display-plugin` branch
    (one commit) so master keeps the Android runtime of the store build and
    its live updates still reach current Android users: build the next
    Android store release from that branch merged with master, and merge it
    into master once that build is live.
  - **Safe areas:** `env(safe-area-inset-*)` and Capacitor's
    `--safe-area-inset-*` stay in unscaled CSS px, so `--safe-*` divide
    by `--dp-display-zoom` (`styles.css`); checked on the iOS 26 simulator
    (62/34pt insets → 82.7/45.3px at 75%).
  - **WebKit relayout:** a grid row of bare `1fr` keeps its old height
    when the page gets wider (also on rotation and Safari window resizes),
    leaving an empty band under the setup hub's lineups. Collapsible
    sections use `collapsibleRows()` (`minmax(0, 1fr)`, which animates the
    same).
- **Keyboard:** no plugin. Android resizes the WebView for the keyboard
  (Capacitor's insets handling) and focused inputs stay visible (checked in
  Event Setup's country search); iOS keeps WKWebView's default scrolling.
  Revisit with `@capacitor/keyboard` only for a concrete problem; with
  Capacitor 8 on Android, don't set `Keyboard.resizeOnFullScreen`.
- **Orientation:** not locked (portrait and landscape on phones, all four
  on iPad); the scoreboard uses the width in landscape.
- **Audio:** Capacitor lets media play without a user gesture on both
  platforms, so theme sounds and music behave as on desktop. iOS mutes
  them with the silent switch (the WebView's default audio session), unlike
  the website. Effects are kept on the device (docs/sound-library.md §6).
- **Per-app language:** iOS lists the app's languages in Settings via
  `CFBundleLocalizations` (Info.plist), Android 13+ via
  `res/xml/locales_config.xml` (`android:localeConfig`). The choice reaches
  `navigator.languages`, so it applies when no in-app language is saved
  (§5); verified on Android with `adb shell cmd locale set-app-locales
  app.douzepoints --locales uk`.

## 9. Not working yet

Tracked in the plan with the phase that fixes each item:

- Account deletion, blocking, reports and email sign-in until the backend's
  `feat/app-store-readiness` work is deployed (production answered 404 for
  `DELETE /account` and `/auth/email/start` on 2026-10-23; Google and Apple
  sign-in and the app-origin CORS are live).
- Shared links open the website, not the app, on Android 14 and older
  (§12). The `.well-known` files are deployed (both answered 200
  `application/json` on 2026-11-06).

## 10. Testing recipes

- **Android WebView over the DevTools protocol:** find the socket with
  `adb shell cat /proc/net/unix | grep webview_devtools_remote`, then
  `adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>`;
  `http://localhost:9333/json` lists the page. A small Node script with the
  global `WebSocket` can `Runtime.evaluate` (click buttons, read
  localStorage) and collect console errors via `Runtime.enable` /
  `Log.enable`. The UI follows the device language, so match aria-labels
  or translated text accordingly.
- **Logs:** `adb logcat | grep -E "Capacitor/Console|Capacitor/Plugin"`
  (debug builds log every plugin call with its arguments);
  `xcrun simctl launch --console-pty` for iOS.
- **Screenshots:** `adb exec-out screencap -p > shot.png`;
  `xcrun simctl io <udid> screenshot <absolute path>` (relative paths fail
  with "Read-only file system").
- **Emulator gotchas:** the AVD `Pixel_8a_API_35_KLUU_` hides newly
  installed apps (managed profile), so use `Pixel_8_API_34`. The emulator's
  GPU pipe can stall the whole guest: the status-bar clock freezes and
  `adb shell input` hangs. `adb emu screenrecord screenshot <path>` still
  works, and a cold boot fixes it. `-gpu swiftshader_indirect` is stable but
  too slow for share-image exports.
- **Auth end to end without Google:** run the backend on a spare port
  against a throwaway database (`docker run --rm -p 27018:27017 mongo:7`,
  `PORT=8011 MONGODB_URI=mongodb://localhost:27018/test node dist/src/main`),
  seed a profile plus a `refresh_tokens` document (sha256 `tokenHash` of a
  random hex token), and plant the raw token in the app with
  `Capacitor.nativePromise('SecureStorage', 'internalSetItem',
  { prefixedKey: 'capacitor-storage_refresh-token', data, sync: false })`.
  A relaunch then restores the session. Moving the document's `expiresAt`
  within a day forces a rotation. A test build that calls an `http://` API
  on Android needs `server.cleartext` and `android.allowMixedContent`
  temporarily (`ERR_CLEARTEXT_NOT_PERMITTED` otherwise). Never point these
  tests at the real database.
- **Do not click the iOS Simulator with AppleScript.** The window is often
  not frontmost and the clicks land in other apps. For iOS interaction, use
  Safari Web Inspector by hand or a real device.
- Capacitor 8 on Android logs "Error injecting safe area CSS" at startup.
  It is Capacitor's own injector running before the DOM exists, and it is
  harmless.

## 11. Live updates

The apps update their web bundle without a store release (added
2026-10-10): `@capgo/capacitor-updater` in manual mode, our own manifests
and bundles on R2, no Capgo account or cloud. Apple's license agreement
allows downloaded interpreted code that doesn't change the app's purpose,
and Google's device and network abuse policy exempts WebView JavaScript.
Native code,
plugins and anything the binary reads (`capacitor.config.ts`, `Info.plist`,
`AndroidManifest.xml`) still need a store release.

### How an app updates

1. **Check** (`startLiveUpdateChecks()`, `src/native/liveUpdate.ts`): 10 s
   after launch, and on resume when the last check is an hour old, the app
   fetches `https://cdn.douzepoints.app/app-updates/<platform>/<runtime>.json`
   with `CapacitorHttp` (native, so no CORS rule is needed). A 404 means
   nothing is published for its runtime. If the manifest's version is newer
   than the running bundle's and hasn't failed on this device,
   `CapacitorUpdater.download()` fetches the zip, verifies the signature and
   unzips it. Older downloads that never ran are deleted first.
2. **Switch on the next launch** (`liveUpdateBoot()`): every launch asks the
   plugin for a downloaded bundle newer than the running one
   (`pickBundleToApply()`, `liveUpdateManifest.ts`) and `set()`s it, which
   reloads the WebView. It runs before anything that must not be cut off:
   `AppBootstrap` awaits it before restoring the session (a reload during a
   refresh-token rotation would lose the new token), and
   `hideSplashWhenPainted()` awaits it, so the splash covers the switch
   (`SplashScreen.show()` brings it back if the launch splash already timed
   out). The plugin's own install-on-background (`next()`) is never used: it
   would reload the app whenever the user switches away, e.g. to share. A
   check that takes longer than 8 s gives up for that launch.
   **A resume after 30 minutes or more in the background** also switches
   (`restartIntoUpdate()`), behind the splash, when nothing is open that
   could hold input (`isQuietMoment()`: at most one overlay on the
   `useBackHandler` stack, which allows Event Setup, no graphics editor, no
   focused field). Short trips away never reload the app.
3. **Confirm** (`confirmLiveBundle()`): `src/app/(main)/page.tsx` calls
   `notifyAppReady()` once `Main` has mounted. A bundle that doesn't get
   there within `appReadyTimeout` (20 s; the plugin uses at least 30 s for a
   bundle's first run on Android) is rolled back to the last bundle that
   worked and deleted. The next launch reads `getFailedUpdate()` and stores
   the version under localStorage `live-update-failed`, so that version is
   never downloaded again on this device. It also reports the rollback to
   `/errors` once per version (`Live update rolled back`, §14), since the
   failed page can't report anything itself: search for it after a
   publish to see whether a bundle fails on users' phones.
4. A store update drops all downloaded bundles (`resetWhenUpdate`, default),
   so the new binary starts from its own bundle.

### Update levels and the store gate

Silent switching leaves users on the old bundle until they relaunch or come
back after a break. When that's not good enough:

| | Set by | What the app does |
| --- | --- | --- |
| Silent | `publish` (default) | Switches on the next launch, or on a resume after 30 minutes away |
| Prompt | `publish --mode prompt` | Also shows a "new version is ready" toast with **Restart** / **Later** once the bundle has downloaded |
| Required | `publish --mode required` | Blocks the app with a screen that downloads the bundle (progress bar) and restarts into it; **Try again** if the download fails |
| Store recommended | `store <platform> --recommended 1.2` | A toast with **Update** (opens the store listing) / **Later** (not shown again until a newer version is recommended) |
| Store required | `store <platform> --required 1.2` | Blocks the app with a screen linking to the store |

- **Bundle levels are floors, not flags.** The manifest stores
  `requiredVersion` and `promptVersion`: running bundles older than these get
  the blocking screen or the prompt. `publish` carries both forward from the
  manifest it replaces, so a later silent bundle doesn't let an app that
  missed a required one off the hook (`bundleUpdateLevel()`). Floors are per
  runtime; a new binary starts with none.
- **Use required only when an old bundle would break**, e.g. after an
  incompatible API change that couldn't be kept backward compatible. A
  required bundle that fails and rolls back on a device is never retried
  there, so that device stays on its old bundle without a blocking screen
  (no restart loops).
- **The store gate reaches every binary**, whatever its runtime:
  `app-updates/<platform>/store.json` holds `required`, `recommended` (the
  marketing version, `CFBundleShortVersionString` / `versionName`, compared
  part by part) and the listing `url` (default: `src/config/appStores.ts`).
  It is how an app on an older native runtime, which no new bundle reaches,
  learns that it has to update. Only raise `required` once that version is
  live in the store, or users get a screen with nothing to install.
  `store` refuses a version above the tree's native project version unless
  `--force`; `--required none` clears a value, and values not passed are kept.
- **Restarting mid-session** (prompt, required, long resume) waits for any
  token refresh in flight (`waitForTokenRefreshes()` in `useAuthStore`), so
  the reload never lands between the server rotating the refresh token and
  the app storing it.
- The UI is `src/components/liveUpdate/LiveUpdateNotices.tsx`, mounted by
  `AppBootstrap` in native builds only (lazy chunk). It reads the notices
  from `subscribeLiveUpdateNotices()`. Both checks run together: 10 s after
  launch and on hourly resumes, so a required update shows up within seconds
  of a launch, not before.
- Strings live under `liveUpdate` in `messages/*.json`. The prompt and store
  toasts use react-toastify; the blocking screens sit at `z-[2000]` and
  swallow Android back.

### After an update: the What's new toast

An update (store build or live bundle) that brings a new What's new entry
(`WHATS_NEW` in `src/components/feedbackInfo/data.ts`) says so once per
device: "DouzePoints has been updated." with **See what's new** (opens the
Feedback modal on What's new, which also clears the feedback button's dot) and
**Later**. It closes by itself after 10 s.
`src/components/feedbackInfo/WhatsNewToast.tsx`, mounted lazily by
`AppBootstrap` in native builds only; the website keeps just the dot.

- **Every new entry is announced**, so add one only for news worth a toast;
  fold small fixes into the next entry.
- It shows 3 s after `liveUpdateBoot()`, not while a live-update notice
  (prompt, required, store gate) is up; that launch skips it and the next
  one tries again.
- `localStorage['dp-whats-new-announced']` holds the last entry announced
  (`announcedUpdate.ts`): its id or date, never its text (`updateKey.ts`), so
  rewording an entry announces nothing. A first launch (no `countries_initialized` yet)
  stores the current entry, so new installs get no toast; an update from a
  build without the toast (1.2 and older) has nothing stored and gets it.
  Opening What's new before the toast (`lastSeenUpdate`) also skips it.
- Strings: `feedbackInfo.updatedToast` / `seeWhatsNew`, plus `liveUpdate.later`.

Versions are the UTC build time, `YYYYMMDD.HHmmss`, baked into every native
build as `NEXT_PUBLIC_LIVE_UPDATE_VERSION`. A store binary built after a
published bundle therefore never downloads it. Error reports from the apps
carry the running version as `userDetails.appBundle`.

### Native runtimes

An app only reads the manifest of its own **runtime**, a fingerprint of its
native side per platform (`scripts/native-runtime.mjs`): the Capacitor
runtime and every native plugin with its installed version,
`capacitor.config.ts`, `live-update-public.pem`, and for iOS the Swift files,
`Info.plist` and the entitlements in `ios/App/App`; for Android the Java
sources, `AndroidManifest.xml` and `res/xml` (minus the generated
`config.xml`). Whitespace doesn't count. Version numbers, icons, Xcode and
Gradle settings are left out, so a release that only bumps the version keeps
its runtime and keeps receiving updates.

`build:native` bakes both runtimes into the bundle; `publish` files the
bundle under the runtimes of the tree it builds from. So:

- After a native change, bundles published from the new tree only reach
  binaries built from it. Users who haven't updated from the store stay on
  whatever their runtime last got.
- Build store binaries right after `yarn cap:sync` with no native edits in
  between (Xcode edits to `Info.plist` count), or the binary's real runtime
  differs from the baked one and it never sees an update.
- To ship a fix to an older runtime, publish from a checkout of the commit
  its binary was built from (plus the fix). `yarn live-update status` shows
  the runtimes of the current tree and what is published for them.

### Publishing

```bash
npx wrangler login                     # once; needs access to the R2 bucket
yarn live-update publish               # from a clean tree
yarn live-update publish --mode prompt # or required (see Update levels)
yarn live-update publish --platform ios # one platform only (see below)
yarn live-update publish --dry-run     # build and sign, upload nothing
yarn live-update store android --recommended 1.1
yarn live-update store ios --required 1.2 --dry-run
yarn live-update status                # bundles, floors and store gates
```

`publish` refuses a dirty tree (`--allow-dirty` overrides; the manifest then
says `<commit>-dirty`). It runs `yarn build:native` with a fresh version,
checks that the version made it into the JS, zips `out/` (about 6.5 MB),
encrypts and signs it, verifies the result with the public key, and uploads
with `wrangler r2 object put --remote` to the `douzepoints-assets` bucket
(`LIVE_UPDATE_BUCKET` overrides): first
`app-updates/bundles/<version>.zip` (immutable, cached for a year), then one
`app-updates/<platform>/<runtime>.json` per platform (`no-cache`). The
manifest holds the version, platform, runtime, zip URL, signed checksum,
session key, the update floors, size, commit and publish time. `publish`
reads the current manifests before building (to carry the floors forward)
and stops if the CDN can't be read.

- **One platform only:** `--platform ios` (or `android`) uploads the bundle
  zip but writes only that platform's manifest, so the other platform's apps
  keep the bundle they have, and their floors stay as they were. The next
  publish without `--platform` reaches both. Useful to ship to one store's
  users first, or a fix that only matters on one platform. `status` still
  shows both platforms.
- **Rolling back** means publishing again from a good commit: it gets a new,
  newer version. Apps that already run the bad bundle move to the new one
  on their next launch after a check. Deleting a manifest only stops further
  downloads.
- **Size:** every update downloads the whole zip; Capgo's delta updates
  (per-file manifests) are not used.

### Signing

The binaries carry the RSA public key `live-update-public.pem` (committed;
`capacitor.config.ts` reads it into `CapacitorUpdater.publicKey`). With a
key configured the plugin only accepts bundles encrypted with the plugin's
"encryption v2": the zip is AES-128-CBC encrypted with a random key, and
that key and the zip's SHA-256 are signed with the private key
(`privateEncrypt`, PKCS#1 v1.5). Someone with write access to the bucket but
without the private key cannot ship code to the apps.

- The private key lives at `~/keys/douzepoints-live-update.pem`
  (`LIVE_UPDATE_PRIVATE_KEY` overrides), outside both repos. **Back it up.**
  Without it no installed app can be updated until a store release ships a
  new public key.
- `yarn live-update keygen` made the pair on 2026-10-10. Running it again
  (`--force`) cuts off every installed app: their binaries keep the old key.
- `publish` refuses a private key that doesn't match the committed public
  key.

### Plugin configuration

`capacitor.config.ts` → `CapacitorUpdater`: `autoUpdate: false`, and
`updateUrl`, `channelUrl`, `statsUrl` all empty, so the plugin never talks to
Capgo (its stats would include crash and JS-error reports). It still keeps a
random device ID in the Keychain / app preferences, which nothing sends
anywhere. `responseTimeout: 120` (on iOS it caps the whole download),
`disableJSLogging: true` (Android still echoes its logs into the WebView
console after the first download; read them in logcat / Xcode either way).
The plugin uses UserDefaults, file timestamps and free disk space, declared
with the other plugins' required-reason APIs in
`ios/App/App/PrivacyInfo.xcprivacy`.

### Testing locally

Point a build and a publish at a local server instead of the CDN:

```bash
mkdir -p /tmp/lu/app-updates && python3 -m http.server 8787 --directory /tmp/lu
NEXT_PUBLIC_LIVE_UPDATE_URL=http://localhost:8787/app-updates yarn cap:sync
# build and install the app, launch it once, then:
NEXT_PUBLIC_LIVE_UPDATE_URL=http://localhost:8787/app-updates \
  yarn live-update publish --allow-dirty --out /tmp/lu/app-updates
```

Launch the app, wait for the check (logcat / the Xcode console show
`[live-update] downloaded bundle …`), then kill and relaunch it: it switches.
The iOS simulator reaches `http://localhost` as is. Android needs
`adb reverse tcp:8787 tcp:8787` and, temporarily,
`android:usesCleartextTraffic="true"` on `<application>` (which also changes
the Android runtime, consistently for the build and the publish). Run
`yarn cap:sync` without the variable afterwards, or the projects keep the
local URL.

Verified 2026-10-10 on the Android 14 emulator and the iOS 26 simulator:
download, switch on relaunch with the splash covering it, a bundle that
never confirms rolled back after 30 s and not downloaded again, a newer good
bundle installed after that, a bundle signed with another key rejected at
download, and old bundles deleted from disk. Not tried yet: real phones and
the R2 upload.

## 12. Universal links and App Links

A tapped share link (`https://douzepoints.app/?profile=…`, `?contest=…`,
`?theme=…`, `?design=…`, made by `buildShareUrl()`) opens the installed app
on that item instead of the website (added 2026-10-10). Every other
douzepoints.app URL keeps opening the website: the home page, `/about`,
and above all the sign-in redirect back from Google or Apple
(`/?provider=…`), which has to land in the browser tab that holds the
session.

**Website** (`public/.well-known/`, served by the Worker's static assets):

- `apple-app-site-association`: app ID `524WC6G2D9.app.douzepoints` (team
  ID + bundle ID) and one component per share parameter: path `/` and the
  parameter with at least one character (`"?*"`); other parameters may be
  present. A URL no component matches stays in Safari. Devices read the
  file through Apple's CDN, which caches it, so an edit takes a while to
  arrive (`curl https://app-site-association.cdn-apple.com/a/v1/douzepoints.app`
  shows Apple's copy).
- `assetlinks.json`: package `app.douzepoints` and the SHA-256 fingerprint
  of the Play App Signing key, which signs every build installed from Play
  (Play Console → the app → Test and release → App integrity → App
  signing). A release build installed another way is signed with the
  upload key instead and needs that key's fingerprint added; debug builds
  are left out (see testing).
- `public/_headers` serves the Apple file as `application/json`: it has no
  extension, so Workers would send it untyped. A comment on a path line
  becomes part of the path and the rule then matches nothing, which is why
  the comment sits on its own line. (The `/*` rule at the top of the file
  has that problem: production doesn't send its headers, checked
  2026-10-10.)

**iOS:** `App.entitlements` has `com.apple.developer.associated-domains` =
`applinks:douzepoints.app`. The App ID has Associated Domains enabled, so
automatic signing adds it to the profiles. `SceneDelegate` already passes
`scene(_:continue:)` and the launch's connection options to Capacitor's
`SceneDelegateProxy`, which hands the link to the App plugin.

**Android:** an `autoVerify` intent filter on `MainActivity`
(`AndroidManifest.xml`) with one `<uri-relative-filter-group>` per share
parameter: path `/` and `queryAdvancedPattern="contest=.+"` (matched against
each `name=value` pair). Query matching exists only on Android 15 (API 35)
and later. Older versions skip the groups, so the filter also lists a path
no link uses (`/app-links-need-android-15`): on Android 14 and older nothing
opens the app and share links open the website. Without that path the
filter would be scheme + host only there, and every douzepoints.app URL,
the sign-in redirect included, could open the app. Dynamic App Links
(rules inside `assetlinks.json`) are also Android 15+, so they would not
help older phones either.

**JS:** `installAppLinkHandler()` (`src/native/appLinks.ts`, started by
`AppBootstrap`) listens for the App plugin's `appUrlOpen`. The plugin fires
it for a link that reaches the running app and, retained until a listener
exists, for the link that launched it (`BridgeActivity` replays the launch
intent on Android; `SceneDelegateProxy` replays the connection options once
the first view appears on iOS). So `getLaunchUrl()` is not needed, and
using both would open the item twice. The listener is attached after
`liveUpdateBoot()`: attaching consumes the retained launch link, and a
live-update switch reloads the WebView. URLs on other origins (iOS URL
scheme callbacks also arrive here) are ignored (`parsePublicSiteUrl()`);
the rest go to `openShareLink()` (`src/hooks/useShareLinks.ts`), the code
the website runs for its own share URL on load. It opens Event Setup (the
Graphics modal for a design) with the item over whatever is on screen.

**Adding a share parameter:** add it to `SHARE_PARAM_KEYS`
(`src/helpers/shareUrl.ts`), the Apple file's components and the manifest's
groups; `shareUrl.test.ts` fails until the three agree. The manifest change
reaches users with a store release (it changes the Android runtime, §11);
the Apple file with the next website deploy. Until that store build, a
new key goes in `WEB_ONLY_SHARE_PARAM_KEYS` instead: the website and the
apps open it, but a tap outside the app opens the website. Waiting there:
`event`, `daily` and `season` (public seasons, docs/seasons.md §10).

**Testing:**

- Android, matching without verification:
  `adb shell "cmd package query-activities --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d '<url>'"`
  lists `app.douzepoints/.MainActivity` when the filter matches.
- Android, verification: `adb shell pm get-app-links app.douzepoints`
  (`verified`, or `1024` when the check failed);
  `adb shell pm verify-app-links --re-verify app.douzepoints` after a
  deploy. A debug build's key is not in `assetlinks.json`; approve the
  domain by hand instead:
  `adb shell pm set-app-links-user-selection --user cur --package app.douzepoints true douzepoints.app`,
  then open a link the way another app would:
  `adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d '<url>'`.
- iOS needs the Apple file live. Tap a link in Notes or Messages, or run
  `xcrun simctl openurl booted '<url>'`. Links on douzepoints.app pages and
  URLs typed into Safari stay in Safari (Apple's rule); long-press a link
  for "Open in DouzePoints".
- Verified 2026-10-10 on an Android 15 emulator (tablet, debug build,
  domain approved by hand): all four kinds of share link match the app;
  `/`, `/?provider=google`, `/?contest=` and `/about?contest=…` don't. A
  contest link from a cold start, a theme link while running and a design
  link from the background each opened their item. On an Android 14
  emulator no share link matches. iOS builds with the entitlement; not
  tried end to end until the Apple file is deployed.

## 13. Promoting the apps on the website

The website points visitors to the store apps from release day
(added 2026-11-06). Everything is off until `NEXT_PUBLIC_APP_STORES_LIVE`
holds the public release date (`2026-11-12`): set it in the Workers Builds
variables (and in `.env` for CLI deploys) once both listings are public, then
rebuild. `src/config/appStores.ts` holds the flag (`APP_STORES_LIVE`, never
true in the apps), the App Store ID `6821299332`, the store URLs and the
custom URL scheme. To try it locally:
`NEXT_PUBLIC_APP_STORES_LIVE=2026-11-12 yarn dev`.

**Surfaces:**

- **Safari's Smart App Banner** (`itunes` in the root layout's metadata):
  "Open" when the app is installed, "View" when not; Safari remembers when
  it's closed. Safari only: no Chrome on iOS, no in-app browsers. It carries
  no `app-argument`: share links are cleaned from the address bar on load and
  the layout can't read the query anyway.
- **The setup hub card** (`src/components/appPromo/AppPromoCard.tsx`, under
  the header; not while the Your year card is on, `SetupPromo`): the store for this device (both on desktop, plus a QR code to
  `/get-app`), "Why the app?" (the benefits, then what's coming: offline
  mode), and "Not now". Its actions sit beside the text when they fit
  (`useFitStep`), else below, and wrap when even that row is too narrow
  (desktop at phone width). Store links are surface buttons with plain
  names, not badges.
- **The reminder under the winner** (`AppPromoReminder` in `WinnerModal`):
  one line and a store link, on phones only.
- **Settings → App → DouzePoints app**: both store links for good.
- **What's new**: an entry dated by the flag, slotted in by date
  (`insertByDate` in `feedbackInfo/data.ts`); the "Mobile app" upcoming item
  disappears.
- **About** (`#app`) and **`/get-app`** (`src/app/get-app/page.web.tsx`,
  website only, a 404 until the flag): the official badges
  (`public/img/store-badges/`, per language; Apple has no Ukrainian badge,
  so `uk` is English; Google's PNGs are trimmed to the badge). `/get-app`
  sends iPhones and iPads (by user agent) to the App Store and Android to
  Play with a 307; computers, iPads asking for desktop pages and link
  preview bots get the badges, the QR code (`public/img/get-app-qr.svg`,
  black on white, regenerate with
  `npx qrcode -t svg -e M -q 2 -o get-app-qr.svg https://douzepoints.app/get-app`)
  and the benefits. It's the link to post anywhere.

**When the card and the reminder show** (`appPromoPolicy.ts`, unit tested;
state per browser in localStorage `app-promo-storage`):

- The card: from the release date for 60 days. "Not now" ends it on desktop;
  a phone gets it back once after 21 days. Following a store link doesn't
  hide it (people close it themselves).
- The reminder: phones only, at most twice, 30 days apart, within the same
  60 days, until the card has ended for good. It is decided when the winner
  card opens (and counted then), so it doesn't vanish while shown.
- Neither for an account that has signed in on an app: the backend sets
  `Profile.appSignedInAt` on every native sign-in (Google, Apple, email with
  `native: true`) and on the weekly rotation of a header-borne refresh
  token, which only the apps send; `/auth/me` returns it.

**Android: "Open the app".** Chrome's `navigator.getInstalledRelatedApps()`
tells the website whether the app is installed, once both sides vouch for
each other: `public/app.webmanifest` lists the app (`related_applications`,
linked from the layout only while the flag is on; `display: browser` and
`prefer_related_applications` keep Chrome from offering the website as an
installable app), and the app lists the website (`asset_statements`
meta-data in `AndroidManifest.xml` + the statement in `strings.xml`,
from the 2026-11 store build). With the app installed, the hub card turns
into "Open the app" (until dismissed once, no campaign window): an intent
link to the app's custom scheme with the Play listing as the fallback,
`intent://open?contest=…#Intent;scheme=app.douzepoints;package=app.douzepoints;S.browser_fallback_url=…;end`
(`androidOpenAppUrl()`). It carries the share parameter the page was opened
with (`rememberLandingShareParam()`, since `useShareLinks` cleans the
address bar). The app gets `app.douzepoints://open?contest=…` through a
non-verified intent filter (host `open`) on `MainActivity`, and
`appLinks.ts` turns it back into the share link (`parseAppSchemeUrl()`), so
it works on every Android version, unlike App Links. Both native changes
are part of the Android runtime (§11): older binaries don't answer the
install check and don't know the scheme. iOS has no install check: the
Smart App Banner is its "Open".

**Testing:** desktop and phones can be emulated with Playwright user agents
(`detectDevicePlatform()` reads the UA, not the width: a narrow desktop
window still gets both stores, and Chrome DevTools' device mode reports an
Android phone unless an iPhone preset is picked, so it shows Google Play
only; an iPad asking for desktop pages counts as iOS when it has touch
points). Stub
`navigator.getInstalledRelatedApps` in an init script to see the Android
"Open" variant. Clear `app-promo-storage` to see the card again. On a phone:
`adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'app.douzepoints://open?contest=<id>'`
should open the contest in the app. Verified 2026-11-06 in Chromium: the
card on desktop (QR code decodes to `/get-app`), iPhone and Android in
English, German, French, Greek and Ukrainian down to 320px, the dismissal
rules, the reminder after a Grand Final, Settings, `/get-app` redirects and
the head tags. Not yet tried: the Smart App Banner, the install check and
the intent link on real devices.

## 14. Crashes: renderer recovery and crash reports

Added 2026-11-13, after Play vitals showed a 3.38% user-perceived crash rate
on Android 1.2 (the bad-behaviour threshold is 1.09%).

**What crashed.** 38 of the 39 affected users had one crash cluster: a
SIGTRAP on the main thread inside the WebView library
(`libwebviewchromium.so`). It is Chromium's `FATAL: Render process (N)'s
crash wasn't handled by all associated webviews, triggering application
crash`. When the WebView's renderer process dies, Capacitor's
`BridgeWebViewClient.onRenderProcessGone` answers "not handled" unless a
`WebViewListener` returns true, and the WebView then kills the app.
capgo-updater's listener also returns false (it only reports to Capgo stats,
which are off). Why the renderer dies is invisible to us: its crash dump
goes to Google. The crash rate was higher on 4–6 GB phones than on 8 GB
ones, so memory pressure is the suspect. iOS doesn't crash this way:
Capacitor reloads the page when the WebContent process ends.
Play's crash clusters, sample reports and crash rates by dimension
(`deviceRamBucket`, `versionCode`…) can be read with the Play Developer
Reporting API and the fastlane service account key.

**Recovery (Android).** `RendererCrashRecovery` is a `WebViewListener`
added in `MainActivity.onCreate` once the bridge exists. A plugin's `load()`
can't add it: the bridge builder replaces the listener list after the
plugins load. On a renderer death it records the event in the
`douze_diagnostics` SharedPreferences, takes the dead WebView out of the
layout, destroys it and calls `recreate()`. That builds a fresh bridge and
loads the page again; the persisted stores bring the contest back, but
in-progress UI (an open modal) is lost. A death in the background waits for
the next resume. After 3 recoveries within 60 s it gives up and returns
false, so a crash loop crashes the app and still shows in Play vitals.

`DouzeDiagnosticsPlugin` saves the foreground state with `commit()` at every
resume and pause. `takeLastExit()` answers `{ foreground?, rendererGone? }`:
`foreground` is how the previous launch ended (read in `load()`, before the
first resume overwrites it), answered once per launch; `rendererGone` once
per death. Both classes are native changes, so they need a store build
(§11). Older binaries don't have the plugin; the JS side checks
`isPluginAvailable`.

**Crash reports (`src/native/crashWatch/`).** AppBootstrap starts it in the
apps. Each launch keeps `dp:app-session` in localStorage:

- the state, `visible`, `hidden` or `closed`, from `visibilitychange`,
  `pagehide` and the App plugin's `pause` and `resume`;
- what the app shows, sampled every 5 s and at stage or winner changes:
  path (query parameter names only), open overlays (`useBackHandler`),
  `role="dialog"` labels, graphics editor, stage, winner, theme, DOM nodes
  and canvases;
- the load (`context.load`, added 2026-12-12 for the renderer deaths, tickets
  03/04): JS heap and its limit in MB (`performance.memory`: Android only,
  null on iOS), `<img>` and `<video>` counts, running animations
  (`document.getAnimations()`), modals kept mounted after a close
  (`data-kept-modal` on `Modal`: `open` or `hidden`), the device pixel ratio
  and the settings that change what is drawn (modal blur, winter modes,
  background video, display size; since 2026-12-24 also the board's
  animation, the douze mode, a custom background image, the page's font
  faces and the safe relaunch mode, ticket 11; since 2027-01-02 the title cards
  drawn since the launch, `intros`, and what comes up once per voter in a
  presentation: `presentation`, `voteIntro`, `flagParade`, `juryReveal`,
  `resultsSoFar`, ticket 17). The `overlays:` and `stage:` crumbs end
  with ` h<heapMB> i<images> d<domNodes> k<keptModals>` (no `h` on iOS), and a
  stage change is sampled again 2 s later, once its board has mounted. The
  record keeps `peakHeapMB` next to `peakDomNodes`;
- the DOM peak and the last 30 changes as crumbs. The same crumb several
  times in a row is one crumb at its newest time (since 2026-12-30:
  `douze:start year2023 flip ×12 in 48s`; `in 0s` is a burst), so a fast
  show's 12s don't push out how the session got there;
- crumbs for steps the samples can't see, saved at once through `noteCrumb`
  (`crumbs.ts`; the newest 10 from before the crash watch starts are handed
  over when it does, and the website never sends them): a stage's board
  mounting (`useBoardMountCrumbs`: `board:mounted <rows> rows <board mode>
  <douze mode>`, `board:images <n> <ms>`, `board:fonts <faces> <ms>`, the
  stage's first FLIP move `board:flip <ms after mount>` from the Flipper's
  `onStart`), the rows' entrance (`useBoardAnimations`: `board:entrance <n>
  rows`, `board:entered`, `board:entrance fallback`), each 12 as it starts
  (`useDouzePointsAnimation`: `douze:start <douze mode> <board mode>`), image
  exports (`exportNode`: `export:<w>x<h>@<scale>` with ` (asked N)` when
  capped and ` cap<level>` on a lowered device, `export:done <size> <KB>
  <ms>`, `export:failed`)
  and files handed to the system (`nativeShare.ts`: `share:file <KB>`,
  `share:sheet`, `share:done|cancelled|failed`, `save:file`), and Next year's
  steps (`NextYearModal`, ticket 16: `nextyear:open`, `nextyear:open painted`,
  `nextyear:start`, `nextyear:saved`, `nextyear:apply`, `nextyear:applied`,
  `nextyear:hub painted`; "painted" is two frames later). Added
  2026-11-17: every iOS report from 1.3 died on the winner screen with two
  overlays open, mostly right after the app came back to the screen, which
  looks like sharing the results image.

At the next launch `assessPreviousSession()` (`core.ts`) decides what to
report:

- a renderer that crashed, or died on screen:
  `App crash: Android renderer crashed|was killed on screen|in the background`,
  plus ` (crash loop)` when the guard gave up;
- a record still `visible` while the native side says the app was in the
  foreground: `App crash: app ended on screen`. That covers Java crashes,
  foreground out-of-memory kills, and a force stop or reinstall while on
  screen;
- a record still `visible` and sessionStorage shows that the same WebView
  loaded the page again: `App crash: web content process ended on screen`.
  That is Capacitor's reload on iOS. Not when the page came back on another
  bundle: `CapacitorUpdater.set()` reloads the WebView without a `pagehide`
  the record sees, so every live-update switch used to look like this
  (316 of 397 iOS reports, 2026-11-17 to 11-29, all 0 s into the old
  bundle);
- otherwise nothing.

A live update the plugin rolled back (§11, step 3) goes through the same
queue as `Live update rolled back` (`reportLiveUpdateRollback()`, called by
`liveUpdate.ts` once per bundle version per device).
`generalInfo` holds the failed and the running bundle, the platform,
runtime and binary version, and `failedBundleRan`: true with that
session's record in `previousSession` when the bundle's code started but
the main view didn't mount within `appReadyTimeout`; false when it never
ran at all (a page that didn't load).

The page's record alone is no evidence. Android's WebView reports `hidden`
about 2 s after the app leaves the screen, and localStorage reaches the
disk seconds later, so a swipe-away right after leaving would look like a
crash.

**After a crash (2026-12-24).** Two things change on the device:

- *Safe relaunch* (`src/native/safeLaunch.ts`, ticket 11). iPhones die 2–10 s
  after a stage starts (mostly the Grand Final), and the relaunch, which
  restores the same board, dies again before its first sample, up to three
  times in a minute. When the module loads (before the crash watch writes
  this launch's record) `stageEntryCrash()` (`core.ts`) reads the last
  record with the iOS evidence above (`visible`, same WebView, same bundle):
  a death ≤ 12 s after a `stage:` crumb, or ≤ 6 s into a launch with a
  stage on. Then `Main` shows `SafeLaunchNotice` in the board's place ("The
  last show closed unexpectedly": Continue the show / Open setup; starting
  another stage counts as Continue), and for the rest of the launch the
  active theme's specifics are overridden (`setActiveThemeSpecificsOverride`):
  teleport instead of flip, the hearts grid instead of the theme's douze.
  The record notes `safe:held <reason>` and `safe:lite`, so a report from a
  lite board says the rows themselves were enough. A second reason (added
  2026-12-28): one iPhone died again and again 30–300 s into a flip-board
  Grand Final, outside the 12 s. Each crash on a flip board (`diedOnFlipBoard`:
  the same iOS evidence, a stage on, `load.settings.boardMode` `flip`) is
  kept in `dp:flip-board-crashes` (`nextFlipBoardCrashes`, 30 minutes, once
  per session), and a second one within 30 minutes makes the next launch
  lite at once, without the notice (reason `repeat`, `safe:lite repeat`). A
  crash during a lite launch isn't on a flip board, so it doesn't count, and
  the launch after goes back to the theme's board.
  Android has only `repeat` (since 2026-12-30, ticket 10). A process death
  takes sessionStorage with it, and `takeLastExit()` answers too late to
  decide before the board mounts. So the crash just before the launch goes by
  the record alone (`isSecondFlipBoardCrash`), while the one before it must
  have been confirmed: `crashWatch/index.ts` saves a flip board's crash once
  the native side says the app was on screen, or its renderer died there.
  One swipe-away that looks like a crash never makes a launch lite.
- *Smaller exports* (`exportSize.ts`, ticket 10). A crash whose last
  `export:` crumb has no `export:done` / `export:failed` and came ≤ 30 s
  before the end (`diedDuringExport()`) raises `dp:export-cap-level`: the
  touch export cap goes from 8 MP to 4 MP, then 2 MP (`export:cap<level>`
  crumb). One Redmi died at 1080×1350@2 (5.8 MP) every time for three weeks.

Reports queue in `dp:app-crash-reports` (newest 3). They go out about 5 s
after the live-update boot check, so a bundle switch can't cut them off. A
report sent offline, or one that fails with a network error, waits for a
reconnect. Each device sends at most 5 a day (`dp:app-crash-sent`). A
report can still go out more than once: the app that sent it may die before
the queue's removal reaches the disk (ticket 12: up to four copies, some
weeks late). Each report carries `generalInfo.reportId` (the session's start
time, or `rollback:<bundle>:<downloadedAt>`, plus `deviceKey()` of the user
agent, screen and pixel ratio), `queuedAt` and `sentAt`; the backend stores a
report id once (`ErrorsService.create`, a sparse unique index on
`generalInfo.reportId`). `userDetails.appBundle` is the bundle that queued
the report. A crash
also calls `noteReviewSetback()`. In the admin errors page, search for
`App crash:`: `generalInfo.previousSession` holds the context and crumbs,
`generalInfo.renderer` the native record.

**Testing.** Use the emulator with a debug APK and crash the renderer with
CDP `Page.crash` on the page target (§10's DevTools recipe). Block the
WebView's network first, so no test report reaches production:
`adb shell settings put global http_proxy 127.0.0.1:1` (`:0` undoes it; the
WebView follows it, native CapacitorHttp doesn't).
`localStorage['dp-crash-watch-debug'] = '1'` logs the decisions to the
console (`adb logcat | grep crash-watch`). To test sending, intercept
`*/errors*` with CDP `Fetch` before lifting the proxy, and answer the CORS
preflight too.

Verified 2026-11-13 on `Pixel_6a_API_34`:

- renderer crashes on screen and in the background recover (same process,
  page back);
- the loop guard lets the 4th crash within a minute through;
- Home and a force stop 0.3 s later: no report;
- a force stop on screen: a report;
- a reload: no report;
- queued reports go out after a reconnect.

Not tested: real devices, and iOS.
