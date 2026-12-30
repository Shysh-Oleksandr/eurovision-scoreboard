# Store submission: privacy forms, ratings and review notes

Answers for the App Store Connect and Google Play Console forms, drafted
2026-10-23 from the privacy policy (`src/views/PrivacyPolicy.tsx`) and the
code. The store forms are edited in the consoles and never change with a
live update, so when the apps start collecting something new (a new upload
type, analytics, a new sign-in provider), update the privacy policy, this
document and both forms together. How the builds are made:
[native-apps.md](native-apps.md) §2.

## 1. What the apps collect

The facts every answer below rests on:

- **No account needed.** Settings, the current simulation, presets and
  drafts stay on the device until the user signs in and saves something.
- **Account data.** Google: account ID, name, email, profile picture.
  Apple: user ID, email (possibly a relay address), the name on the first
  sign-in, and Apple's refresh token (kept only to revoke it on deletion).
  Email: the address. Every account: a generated username, plus the display
  name, country and profile picture the user sets.
- **Content saved to the account.** Contests (setup, results, name,
  description, logo), seasons (name, year, description, logo, each
  country's entry, which public season a copy is based on), custom themes with uploaded images, sounds and fonts,
  designs with uploaded images, the font library, custom entries and their
  flags, flags uploaded for a contest's own country flags, calendar events
  (name, date and time zone, flag or uploaded image, linked contest) and
  which events the user saved, folders,
  quick-select pins, the daily Guess the entry puzzle's progress (which
  puzzles were played, the guesses and the points; `preferences.trivia`),
  synced preferences (including the user's own country
  names and flags for new contests), and the Your year recaps (statistics
  worked out from the account's own content, the short texts written about
  them, and whether the recap shows on the profile; [your-year.md](your-year.md)).
- **Activity.** Follows, likes, saves, remix origins, reports (reason and
  note), blocks.
- **Technical.** Session records (hashed token, user agent, IP address);
  sign-in rate limits per IP address and hashed email for up to a day.
  Error reports (message, stack, platform, user agent, language, screen
  size, live-update bundle, settings and scoreboard state) are **not linked
  to the user**: `POST /errors` has no auth guard, so the backend never sets
  their `userId`. The apps' crash reports, sent at the next launch, add what
  the app showed, its last UI changes, device memory and CPU cores
  ([native-apps.md](native-apps.md) §14): still Crash Data / Diagnostics.
- **Not collected.** Analytics (`build:native` blanks the Umami ID), ads or
  advertising IDs, location, contacts, purchases, search queries (profile
  search isn't stored). Feedback goes through a `mailto:` link. The
  live-update plugin's device ID never leaves the device.
- **No sharing or tracking.** Cloudflare, MongoDB Atlas and the API host
  process data on our behalf (service providers, which both stores exclude
  from "sharing"); Google and Apple only provide sign-in. Anthropic writes
  the Your year texts from statistics only (counts, years, standard country
  and edition names; never IDs, names, emails or anything the user typed),
  also as a service provider. The recap is derived from content already
  declared under User Content / Other user-generated content, so it adds no
  data type and changes neither store form.

## 2. App Store Connect: App Privacy

- Do you or your partners collect data from this app? **Yes.**
- Used to track users: **No**, for every data type.
- Privacy Policy URL: `https://douzepoints.app/privacy`. User Privacy
  Choices URL (optional): `https://douzepoints.app/privacy#delete-account`.

| Category | Data type | Linked to the user | Purpose | What it covers |
|---|---|---|---|---|
| Contact Info | Name | Yes | App Functionality | Google / Apple name, display name |
| Contact Info | Email Address | Yes | App Functionality | Sign-in, account linking |
| User Content | Photos or Videos | Yes | App Functionality | Profile pictures, theme background images and videos, design images, contest logos, flags |
| User Content | Audio Data | Yes | App Functionality | Theme sounds users upload |
| User Content | Other User Content | Yes | App Functionality | Contests, seasons, themes, designs, fonts, custom entries, lineup and entry suggestions for the national final library, sound suggestions for the official themes, report notes |
| User Content | Gameplay Content | Yes | App Functionality | The daily Guess the entry puzzle: puzzles played, guesses and points (the streak) |
| Identifiers | User ID | Yes | App Functionality | Account ID, Google and Apple IDs |
| Usage Data | Product Interaction | Yes | App Functionality | Likes, saves, follows, blocks |
| Diagnostics | Crash Data | No | App Functionality | Error reports |
| Diagnostics | Other Diagnostic Data | No | App Functionality | Device details and app state in error reports |
| Other Data | Other Data Types | Yes | App Functionality | IP address and user agent on sessions and sign-in rate limits |

Apple's App Functionality purpose includes preventing fraud, security
measures and minimizing crashes, so nothing here is Analytics. The label
then reads: Data Linked to You (Contact Info, User Content, Identifiers,
Usage Data, Other Data), Data Not Linked to You (Diagnostics).

## 3. Google Play: Data safety

- Does your app collect or share any of the required user data types?
  **Yes.**
- Is all of the user data collected by your app encrypted in transit?
  **Yes** (HTTPS only).
- Account creation: **OAuth** (Google) and email with a one-time code (the
  closest option, such as "Username and other authentication").
- Delete account URL: `https://douzepoints.app/privacy#delete-account`
  (section 6 of the policy lists the in-app steps and the email fallback).
- Can users request deletion of some data without deleting the account?
  **Yes**: they can delete any contest, theme, design, font or entry, and
  undo likes, saves and follows.
- **Shared: nothing.** Collected: as below. None of it is processed
  ephemerally.

| Data type | Required or optional | Purposes | What it covers |
|---|---|---|---|
| Personal info → Name | Optional | App functionality, Account management | Google / Apple name, display name |
| Personal info → Email address | Optional | App functionality, Account management | Sign-in codes, account linking |
| Personal info → User IDs | Optional | App functionality, Account management | Account ID, Google and Apple IDs |
| Photos and videos → Photos | Optional | App functionality | Uploaded images |
| Photos and videos → Videos | Optional | App functionality | Theme background videos |
| Audio → Other audio files | Optional | App functionality | Theme sounds |
| Files and docs | Optional | App functionality | Uploaded fonts |
| App activity → App interactions | Optional | App functionality | Likes, saves, follows |
| App activity → Other user-generated content | Optional | App functionality | Contests, seasons, themes, designs, custom entries, report notes, the daily puzzle's progress (guesses and points) |
| App activity → Other actions | Optional | Fraud prevention, security, and compliance | Reports, blocks |
| App info and performance → Crash logs | Required | Analytics | Error reports |
| App info and performance → Diagnostics | Required | Analytics | Device details and app state in error reports |
| Device or other IDs | Optional | Fraud prevention, security, and compliance; Account management | IP address on sessions and sign-in rate limits |

"Optional" because all of it needs an account, which the simulator doesn't.
Error reports are sent without asking, hence "Required". Play's Analytics
purpose is the one that names diagnosing bugs and crashes. Play's FAQ says
to declare IP addresses according to their use; they aren't used for
location, and Device or other IDs is the nearest type.

## 4. Ratings and other content forms

**App Store age rating.** The questionnaire gained social media questions
in July 2026 (required for submissions since September 2026). A social
media capability is "the ability to redistribute, amplify, or interact with
user-generated content through a social feed or similar discovery method";
the Community lists of Graphics, Contests and Themes, with
likes, saves, remixes and follows, are that. Answers:

- User-generated content: **Yes.** Social media capabilities: **Yes**
  (reportedly a 13+ floor and a Social Media descriptor; the terms say 13+
  anyway).
- Messaging or chat: **No** (no comments, no direct messages).
- Unrestricted web access: **No** (legal pages open in the browser).
- Violence, mature themes, gambling, contests with prizes, medical,
  alcohol and the rest: **None.** Made for Kids: **No.**
- If the result comes out below 13+, raise it to 13+ to match the terms.

**App Store, other fields.** Price free; availability without China
mainland (no ICP filing); category Entertainment (secondary: Music);
copyright line; support URL `https://douzepoints.app/about` (Apple wants
contact details at the support URL, and the home page only has them inside
the Feedback modal); screenshots for the
6.9″ iPhone and the 13″ iPad (§6).

**Google Play.**

- Content rating questionnaire: users can share content with each other,
  **Yes**; shares the user's location, **No**; digital purchases, **No**;
  no violence, sexual content, gambling or drugs.
- Target audience: **13–15, 16–17 and 18+**. Picking an under-13 group
  puts the app under the Families policy.
- Ads: **No.** Government, financial, health and news app: **No.**
- App access: **All or some functionality is restricted** → the demo
  account (§5).
- Category Entertainment; the 512 px icon is
  `assets/store/play-store-icon-512.png`; phone and tablet screenshots in
  §6. The 1024×500 feature graphic is a §6 banner (`play-feature`).

**Trademarks (both stores).** Keep "Eurovision" out of the app name, the
App Store subtitle and keyword field, and the start of Play's short
description: App Store guideline 2.3.7 bans trademarked terms there, and
Play's metadata policy is similar. The descriptions may mention it
descriptively, with "Unofficial fan project, not affiliated with or
endorsed by the EBU". The apps bundle official contest logos
(`public/hostingCountryLogos/<Country><Year>.svg`), show each edition's
logo, cropped to its symbol, on the scoreboard and in the contest picker by
default ([edition-logos.md](edition-logos.md); owner's decision,
2026-12-30), and have themes modelled on broadcast graphics, so a guideline 5.2.1 (intellectual property) question
from review is possible; see the not-affiliated line in the review notes.
The screenshots (§6) show the 2026 theme and host logo anyway (owner's
decision, 2026-10-24: the themes imitate the broadcasts, they don't copy
them); if review objects, retake them with a custom theme.

## 5. Review notes and demo account

**Demo account.** Email sign-in with a fixed code
([email-sign-in.md](email-sign-in.md) §6): set `EMAIL_REVIEW_ADDRESS` and
a 6-digit `EMAIL_REVIEW_CODE` on the backend and leave them set. Play wants
App access credentials "accessible at all times" and can review the app
again whenever it likes, and Apple reviews every update. The backend takes
one pair, so both stores get the same address and code and their reviewers
share one account; if one of them deletes it, the next sign-in creates it
again. No email is sent for that address. Never commit the pair; this
repository is public. If it leaks, change the code on the backend and in
both consoles.

- App Store Connect → App Review Information → Sign-in required: user name
  = the review address, password = the code.
- Play Console → App access → instructions: name "Demo account", the
  address and the code in the two fields, and under "Any other
  information": *Tap Sign in at the top of Event Setup, then Continue with
  email. Enter the address, then the code. No email is sent for this
  address. The simulator itself works without signing in.*

**App Store review notes.** The numbered sections answer what Apple's
"Guideline 2.1 - Information Needed" request asks for (purpose, steps to
the main features, external services, regional differences, regulated
industries, a screen recording from a physical device), so review doesn't
stop to ask. Paste into App Review Information → Notes (4,000 characters;
this is about 2,900), and attach the recording in the same section; without
one, drop section 8.

**Screen recording.** On an iPhone, with the build being submitted (from
TestFlight), Control Center's Screen Recording with the microphone off, and
Do Not Disturb on. Two to three minutes, trimmed in Photos, following the
notes' order:

1. Start on the Home Screen and tap the app icon, which shows a real device.
2. Event Setup: pick 2026 in the contest dropdown, tap Start.
3. Give one jury's points by hand, then let presentation mode play the rest
   of the jury, the televote and the winner.
4. Share → the share sheet → Save Image (the photo library prompt appears
   the first time).
5. Sign in → Continue with email → the review address and code.
6. Themes → Community → an item's "…" → Report: show the dialog and
   cancel. On a creator's profile, "…" → Report user and Block user, and
   cancel those too; real reports and blocks would reach the queue and the
   shared review account.
7. Edit profile → the profile picture → Take Photo: the camera prompt shows,
   then cancel.
8. Account → Delete account → confirm. Last, because it ends
   the session; the next sign-in creates the account again.

```text
DouzePoints is an unofficial, fan-made simulator of Eurovision-style song contest scoreboards. It is not affiliated with or endorsed by the European Broadcasting Union (EBU).

1. PURPOSE
Song contest fans use DouzePoints to replay or invent a contest's vote: pick a year's lineup or build their own, reveal the jury and televote points one by one, and share the results as images. The contests are simulations: there is no real voting, no prizes and no money involved.

2. ACCESS AND MAIN FEATURES
No account is needed for the main feature. The Event Setup screen opens at launch.
* Pick a contest year in the dropdown at the top, then tap Start.
* Step through the jury and televote reveals until the winner is shown.
* Share (top bar) makes an image of the scoreboard.

3. OPTIONAL SIGN-IN AND DEMO ACCOUNT
Signing in saves contests, themes and designs to an account and lets users publish them.
* Tap Sign in at the top of Event Setup and choose Apple, Google or email.
* Demo account: choose "Continue with email", enter the user name from the sign-in information, then the password as the 6-digit code. No email is sent for this address. Sign in with Apple also works with any Apple ID.
* Account deletion: tap the profile button at the top of Event Setup → Account → Delete account.

4. USER-GENERATED CONTENT AND MODERATION
Users' public content appears under Themes → Community, Contests → Community, Graphics → Community, and Public fonts in the theme editor's font picker.
* Every item has Report in its "…" menu, and other users' profiles have Report user and Block user in theirs.
* Blocking hides both users' content from each other.
* The Terms of Use, linked under the sign-in buttons, forbid objectionable content.
* Reports go to a moderation queue checked every day, and content or accounts that break the terms are removed within 24 hours.
* Contact: sasha.shysh23@gmail.com

5. EXTERNAL SERVICES
* Our own API server, hosted on Railway behind Cloudflare: accounts, saved and published content, follows, likes, reports and error reports.
* MongoDB Atlas: the API's database.
* Cloudflare R2: uploaded images, sounds and fonts, and the app's signed web-content updates.
* Cloudflare Email Service: sign-in code emails.
* Sign in with Apple and Google Sign-In: authentication.
No analytics, advertising, tracking, payment or AI services are used.

6. REGIONAL DIFFERENCES AND REGULATED CONTENT
The app works the same in every region; only the interface language follows the device (9 languages). It is not in a regulated industry and has no gambling, prizes, health or financial features.

7. DEVICE FEATURES
The system share sheet and Save to Photos for the images the app generates, the photo library or camera (Take Photo) for image uploads, haptics during the vote reveal, and Sign in with Apple. No location, contacts or tracking.

8. SCREEN RECORDING
A screen recording made on an iPhone is attached.
```

The external services are the processors in the privacy policy's
section 4 (which calls Railway "our cloud hosting provider"); change both
together.

On Play, the App access instructions above are what the reviewers read;
the release notes ("What's new") can stay short.

## 6. Screenshots

`yarn store-screenshots` (`scripts/store-screenshots.mjs`, the parts in
`scripts/store-screenshots/`) captures the real app from the static export,
so run `yarn build:native` first (and again after UI changes). Playwright
WebKit drives the iOS sizes and Chromium the Android ones. Each screenshot
is a capture placed 1:1 in a flat device outline (no tilt, shadow or glow)
on the slide's theme background, under a caption: a plain line, then the
key words as a board row in that theme's board colours. Output:
`assets/store/screenshots/<locale>/<device>/<NN>-<scene>.png` (gitignored),
for all nine app languages, plus two banners (below). `--device`,
`--locale` and `--scene` take comma-separated names (`--device
og,play-feature` makes only the banners), `--jobs` sets how many browsers
are open at a time (default 3; pages time out loading with many more),
`--keep-raw` keeps the bare captures. One language on one device is eight
sessions, about 3 minutes of browser time; every language and device takes
roughly 40 minutes. Don't rebuild `out/` or edit `messages/` during a run. A run removes slides that are no
longer in the list, as the upload takes the whole folder. `yarn fastlane ios screenshots` and `yarn fastlane
android screenshots` upload them ([store-builds.md](store-builds.md),
Listings and screenshots).

| Folder | Pixels | Upload to |
|---|---|---|
| `iphone` | 1320×2868 | App Store, iPhone 6.9″; smaller iPhones are scaled from it |
| `ipad` | 2752×2064, landscape | App Store, iPad 13″: required, the app runs on iPad |
| `android-phone` | 1242×2208 (9:16) | Play, phone screenshots |
| `android-tablet` | 2560×1440 (16:9) | Play, 7-inch and 10-inch tablet screenshots (the same files) |
| `play-feature` | 1024×500 PNG, every language | Play, feature graphic (`feature-graphic.png`, uploaded with the Android screenshots) |
| `og` | 1200×630 JPEG, English | The website's link preview image (`og-image.jpg`): upload it to the CDN by hand under a new name, then point `OG_IMAGE_URL` (`src/config/seo.ts`) at it |

**Banners** (`og`, `play-feature`; `banners.mjs`): the scoreboard slide's
caption on the left (its lead line, then "Douze points 12" as a gold board
row) and board places 1–7 of the real final on the right, on the 2026
background, with the app mark and name above the caption. Both come from
one desktop capture per language (`bannerSession` in `app.mjs`, scene
`banner`): 1200×630 at 3×, the column layout, frozen 1.3 s into Denmark's 12
for Bulgaria, when the row is gold with the name, and taken without the
page background so the rows keep their glow on the banner's. The layout is
drawn for 1200×630 and scaled by height for the feature graphic. Link
previews are English only: preview crawlers don't send the reader's
language. Facebook, X and LinkedIn cache a preview image by URL for weeks,
so a new image needs a new file name.

Slides, in upload order (the first three are what App Store search shows):

| # | Scene | Shows | Theme |
|---|---|---|---|
| 01 | `scoreboard` | The real final after 22 of 35 juries, Denmark's 12 to Bulgaria, the gold sweep frozen over its row | 2026 |
| 02 | `winner` | Bulgaria, 516 points, confetti | 2026 |
| 03 | `setup` | Event Setup, signed in, library counts, the official calendar events | 2026 |
| 04 | `history` | History, Sweden's page (`HISTORY_PATH`) | 2023 |
| 05 | `themes` | Themes → Community, most liked first | 2024 |
| 06 | `trivia` | Trivia → Years, the 2021 final half done, a row in play | 2021 |
| 07 | `stats` | Final stats, the Votes ring (`STATS_TAB`) | 2025 |
| 08 | `share` | The share screen | 2022 |

Play takes 8 screenshots per slot, so a new slide replaces another.

- **History** shows a country page because the front page is a wall of
  official contest logos (§4, Trademarks).
- **Trivia** is seeded (`trivia-storage`) with a Years board, never a daily
  puzzle, whose answer it would give away.
- **Votes.** `esc2026-final.csv` is the real ESC 2026 Grand Final (jury
  and televote per voter, from Wikipedia's detailed voting tables, checked
  against the published totals). It is imported in the predefinition modal
  and replayed in the spokesperson order: the stage setup's Voters → Set
  voters → The year's real voters, as the default Grand Final voters are the participants A–Z
  without the Rest of the World.
- **The signed-in screen** (03) uses a throwaway backend
  (`backend.mjs`): MongoDB 7 in Docker on :27019 and the sibling
  `douze-points-backend` compiled to a temp folder, on :8011, with a
  review address that signs in with a fixed code. Its environment is built
  from scratch and it runs without a .env, so it can't reach production;
  the browser's API calls are routed to it. Docker must be running. A seed
  session creates the account and gives it the app logo and the name
  DouzePoints. The setup's library counts and follower count are mock
  numbers (`MOCK_SUMMARY` in `app.mjs`, answered in place of
  `/profiles/me/summary`); the Graphics count is this device's drafts, so
  the session adds placeholder records to IndexedDB.
- **Read from production**, with GETs only and no token: the public themes
  (05), which show real creators' names as in the app, and the official
  calendar events (03). Other API calls of the signed-out sessions get a
  404, as with no answer the app shows its "Can't reach DouzePoints" strip.
- **Seasonal things stay off**: snow and its toast (`winterEffects`,
  `winterToastSeason`) and the "Your year" card (`your-year-card`).
- **Captions** are in `captions.json` (lead line, row label, points) for
  every locale; the translations want a native speaker's check. Lines that
  don't fit shrink (German and Greek run long). Board styles per slide are
  in `frame.mjs`, device frames in `devices.mjs`.
- A browser has no status bar or home indicator, so the script draws them
  (9:41 on iOS, 12:00 on Android) and passes the devices' safe areas in
  as `--safe-area-inset-*`. The home indicator / gesture handle turns dark
  over light content, as on the devices. Android phones get the tall status
  bar of a phone with a camera hole (46 px), with the hole, the time and the
  icons on its middle line (`insets.top`, `statusBarPadding`).
- The banners' still also differs: by Denmark's 12 the app has moved on
  to France, whose own row is dimmed while it votes; the capture shows it
  at full strength.
- One still differs from the app in motion: the winner's confetti is moved
  behind the card (in the app it falls in front).
- Apple's spec page also names the 6.1″ "Dynamic Island (medium display)"
  slot as required, filled by scaling down the 6.9″ screenshots. If App
  Store Connect asks for it anyway, add a device with a 402×874 viewport at
  3× (1206×2622).
- Play needs 2 phone screenshots to publish and 4 at 1080 px or more to be
  eligible for its recommendations. Tablet screenshots are optional;
  tablets can install the app either way.
- App Store screenshots belong to a version: once it is approved, they
  only change with the next version's submission. Play's can change any
  time (they are reviewed again).
- The app removes the douze points animation about 3 s after it starts. The
  script fails if that happens before the screenshot; run it again with
  `--scene scoreboard`.
- Adding a scene: a step in a session in `app.mjs` (`SESSIONS` says which
  session makes which scene), a row in `SLIDES` (`frame.mjs`) and its
  captions in `captions.json`.
