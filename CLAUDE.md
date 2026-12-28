# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Next.js 16 frontend for **DouzePoints**, a Eurovision Song Contest scoreboard simulator. The backend lives in a separate private repo (`douze-points-backend`) — NestJS + MongoDB REST API.

Stack: React 19, Tailwind CSS, Zustand, GSAP animations, React Query, deployed to Cloudflare Workers via `opennextjs-cloudflare`.

## Commands

```bash
yarn dev              # Next.js dev server
yarn build            # Production build
yarn preview          # Cloudflare Workers local preview
yarn deploy           # Build + deploy to Cloudflare Workers
yarn lint             # JS + CSS + TypeScript type check + last-commit lint
yarn lint:js          # ESLint only
yarn lint:css         # Stylelint on styles.css
yarn lint:types-cli   # tsc --noEmit against tsconfig.production.json
yarn test             # Vitest (watch mode)
yarn test:run         # Vitest single run
yarn format           # Prettier write
yarn dev:native       # Dev server with the native app's code paths (IS_NATIVE_APP)
yarn build:native     # Static export for Capacitor into out/
yarn cap:sync         # build:native + copy into ios/ and android/
yarn cap:dev ios|android [--lan]  # Live reload inside the native shell
yarn gen:history-facts # History's computed facts (facts.json); run after yarn import:editions
yarn assets:native    # Regenerate app icons + splash screens from assets/
yarn live-update publish|store|status  # Live update: web bundles for the apps (--mode prompt|required), store-version gate
yarn store-screenshots          # App Store / Play screenshots from out/ (after yarn build:native)
yarn fastlane release version:X  # Bump, build, upload both apps to TestFlight / Play internal, tag (docs/store-builds.md)
yarn fastlane ios|android screenshots|metadata|submit|promote  # Store listings, screenshots, review
```

## Architecture

### State

Zustand stores are the source of truth for all client-side state:
- `scoreboardStore.ts` — main orchestrator, delegates to sub-modules in `state/scoreboard/`
- `generalStore.ts` — themes, user settings, active contest references
- `countriesStore.ts` — countries list and filtering
- `useAuthStore.ts` — JWT tokens with automatic refresh

**Voting logic** lives in `state/scoreboard/votingActions.ts` (the largest file). Tiebreaker order: total points → televote → points from more countries → most 12s, 10s … (the televote's ballots, only once on the board) → running order → alphabetical (`tiebreak.ts`, `docs/running-order-and-tiebreaking.md`).

### API Layer

`src/api/`: Axios client with JWT injection and 401-triggered token refresh. React Query (`@tanstack/react-query`) handles server state caching. Query key factory is in `api/queryKeys.ts`.

### Theme System

`src/theme/`: Year-based themes (2004–2025) plus user-created custom themes stored in IndexedDB. Theme application uses CSS variables injected at runtime to prevent FOUC.

### Routing & Views

Next.js App Router. Main app lives under `app/(main)/`. Page-level React components are in `views/`.

### Deployment

`opennextjs-cloudflare` adapter wraps the Next.js build for Cloudflare Workers. `wrangler.toml` configures the target.

### Native Apps

The same frontend ships to iOS/Android via Capacitor 8 as a static export (`NATIVE_EXPORT`, `IS_NATIVE_APP` in `src/native/platform.ts`). The apps have no server: no API routes, `cookies()`/`headers()` or server actions. See `docs/native-apps.md` before touching anything that fetches same-origin `/api/*`, the locale flow, or export image loading.

### Docs

**UI work:** read `DESIGN.md` (package root) first. It holds the visual rules every screen follows (theme-derived colours only, flat surfaces, board-row country tiles, sentence case, layouts fitted by measuring with `useFitStep`, the AI-design tells to avoid) and is the reference for redesigning the rest of the app. `PRODUCT.md` says who the users are.

Read `docs/` before touching non-obvious subsystems:
- `general-app-features-overview.md`
- `final-televote-reveal.md`
- `jury-scale-reveal.md` — the opt-in JESC 2024 jury presentation (scale countdown, then spokespersons): the cursor and its traps, points by hand, and its board in the column layout (`columnLayout/scale/`, `mode="scale"`: bars as the theme's rows on end, the steady scale, the fit, the track's colour)
- `simulation-column-layout.md` — the redesigned simulation view, the default since 2026-11-14 (the old one is behind the "Use the classic simulation layout" setting and **deprecated**: new work targets the column layout only, the classic one just has to keep working): spokesperson column / phone sheet / floating stripe, show mode and minimal view, the board's zoom-to-fit (and the FLIP rect patch it needs), phone column fit, `BoardLayoutContext`, shared hooks (`usePresentationLoop`, `useTelevoteEntry`)
- `running-order-and-tiebreaking.md`
- `contests-leaderboard-and-entry-stats.md`
- `theme-animations-and-specifics.md`
- `background-video.md` — custom themes' background video: the fields and `/themes/:id/background-video` (byte sniffing, R2 cleanup), client limits, the editor field and first-frame still, when it plays (`useBackgroundVideo`, covers, per-device setting, reduced motion) and the `<body>` z-index layer, and the optional phone image for portrait screens (§6: `?variant=portrait` upload, one injected media-query rule); read before touching theme backgrounds or adding a full-screen overlay
- `rounded-country-layout-and-2026-theme.md`
- `custom-fonts-and-font-library.md` — uploaded fonts, the per-user font library (fork-on-use, content-addressed R2 blobs), UI vs scoreboard font slots, weight fallback, FOUC script contract, R2 CORS prerequisite
- `voting-simulation-engine-and-diaspora.md` — the random-vote (Plackett–Luce) engine, the diaspora/affinity layer, and the Phase 2 (v2) plan
- `voting-predefinition.md` — hand-authoring a stage's votes (Detailed/Rank/Totals modes): the Detailed matrix (points bar and chips, whole-vote mode, `ballotEdits.ts` outcomes, keyboard, "Fill the rest" via `completeStageVotes`, the measured modal size), the totals best-fit algorithm, sharing, presets
- `combined-voting.md` — combined stages (Eurovision 2009–2015, ADR 0004): the rules (points added 2009–2012, ranks added 2013–2015), the halves deciding each country's ballot (`combinedBallot.ts`: `fromHalves`, `rankingRest`, `deriveCombined`), ballots set directly (Totals, Rank, presets, Set by hand, hand picks, replays) with no halves, old contests' halves dropped, the matrix's Combined tab and Set by hand, validation, spreadsheets, stats split only with halves, what opts out; read before touching combined stages, `StageVotes` channels or the votes matrix
- `voting-data.md` — Voting data (eurovision.tv's per-country table: Juror A…, jury and televote ranks and points), worked out from the saved ballots each time, never stored or drawn by the engine (`state/scoreboard/votingData.ts`): ranked songs, the tails (Plackett–Luce on the stage's points, `rankingRest` with halves), jurors as noisy copies combined with the EBU weights and repaired until they give back the ballot (why it ends, the fallbacks), seeded keys and `VOTING_DATA_VERSION` (no pinning), the calibration against MIRoVision's real jurors (`scripts/votingDataShape.ts`), layouts and channel states (`boardBallots` moved to `state/scoreboard/boardBallots.ts`), real shows, the jury size and its default; read before touching it or the stats' Voting data tab
- `national-final-library.md` — the national final library: fans suggest a real show's lineup ("Suggest as the real lineup", from private contests too) or a country's real entry, the admin makes one official in `/admin/lineups` (a versioned copy, credited, ADR 0003), the National finals tab in the contest picker (`openOfficialLineup`), official entries shown as a year's songs (`officialEntriesStore`, `withOfficialSongs`), backend `lineup-library` routes, statuses, limits, account deletion and the Wikipedia seed (`npm run seed:lineups`); read before touching suggestions, the picker's tabs or how songs are resolved
- `seasons.md` — seasons (a year's national finals and main contest over ordinary contests, ADR 0001): the `ContestSeason` model and backend `seasons` routes, the device copy and sync (`seasonSync`: pending saves, `baseUpdatedAt` and the 409 conflict dialog, sign-in upload), when a season contest saves (`seasonAutosave`), the resume load used to switch contests, the song order (`songResolver`) and national final winners as entries, contest entries (ADR 0002, `contestEntries.ts`: a national final's entries in its snapshot, Save to my entries), + National final (official lineup with its show's scoring and picked stages, last year's format with made-up entries, the four generic formats, the default voters, Start's low-participants warning and its N-to-1 points, `isFinalStage` instead of the `GF` id), a national final's end (Goes to / Back to / Next:, Next year hidden, the tile crossfade, Start over), the hub's header line and row, the countries board, the ask-once dialog, the season card in Contests, public seasons (§10: the season's Public / Private driving its contests, `canReadSeason`, Community / Saved / likes, the Contests / Seasons select, Make it yours copies made in the app with `basedOn`, `?season=` links, the season share image, reports); read before touching seasons, contest switching, imported entries or `SimulationLoadOptions`
- `lower-points-list.md` — the list of lower points ("List first", the default: a voter's 1–10 on their own screen, then the points land on the board and the 12 follows): when it shows (`src/lowerPoints/rows.ts`, the group Grouped gives), its sequence and transient store (nothing given while it's up, cancelled when the vote changes under it, Random's automatic 12, pause), the pace, the size (one column, two when it doesn't fit), entrances tied to the theme's 12 points animation and how to add one, the one Jury points setting (`juryPointsReveal`, presentations and Random alike) and why it has a new name; read before touching grouped jury points, Random's whole vote, the presentation loop or the board's move after an award
- `results-so-far.md` — Results so far (the top 3 / 5 / 10 or everyone on a screen in the board's place, now and then during the jury vote; the top 5 by default) and the stop before the televote (everyone, waiting for "Continue to televote"): the moments (`isResultsMoment`), `giveWithResults` for points the app gives, how the stop is recognised from the stage instead of in each action, the transient store (a view over a committed jury vote, `atStop` in `useVoterInfo`), the one setting (`resultsSoFar`, with Off), sizes and the phones' two columns, entrances' `maxRows`, what it shares with the list of lower points (`src/boardScreens/`); read before touching the end of the jury vote, the presentation loop or the screens in the board's place
- `quick-result.md` — Quick result (a stage's or the whole contest's result without watching it): the stage setup's Quick result button and menu, the simulation ⋯ "Get this stage's result", Watch it anyway (`quickResultStore`), how it runs (`runQuickResult`: the board's At random actions for the stage on the board, the engine for the rest, one undo step), the pure engine (`simulate.ts`, `qualification.ts`) and its golden tests against the store; read before touching stage transitions, qualification or vote counting
- `winner-popup.md` — the winner popup: its two styles (`winnerPopupStyle`: Raised flag, the default, and Scoreboard row; Settings with a Preview), the scene as a function of time, the flag as cloth on a 2D canvas (and why not WebGL), the board's row it borrows, layers with the confetti between scrim and winner (150 / 160 / 170), fitting by measuring the words, buttons per ending; read before touching the popup, the confetti's z-index or adding an action to it
- `withdrawals.md` — Withdraw or disqualify: an entry taken out of a stage that hasn't started (simulation ⋯, the stage setup's Order menu), the next in line from the stage it qualified from in its place by default (`withdrawal.ts`: `findNextInLine`, `withdrawEntry`, `StageWithdrawal` on the stage), one undo step (`withdrawEntryOnBoard`), WD/DQ in the points box, voters, replays and `simulation.stages[].withdrawals`; read before touching qualification, a stage's entries after the show started, or the NQ label
- `allocation-draw.md` — the semi-final allocation draw: `TO_BE_DRAWN` bucket, draw store, pure engine (pots / even split / halves / seeded codes), the GSAP ceremony contract, Apply, running-order halves, snapshot fields, the "Share the draw" image (`draw` graphics element)
- `jurors.md` — jurors (voters that aren't countries: a person or a group, one jury ballot each): the contest's list (`setup.jurors`, `juror-n` codes, `countriesStore.jurors`), stages picking them by code beside countries, jury only (`voterChannels`), saving and loading (`toVotingCountry` / `voterLookup`), the store actions (`contestJurors.ts`: add, edit, remove with an undo), `JurorMark` / `VoterMark` (picture or initials), what's offered where (national finals first); read before touching voter lists, voter flags or a contest's voters
- `voter-channels.md` — per-voter jury/televote eligibility (`EventStage.voterChannels`), the Rest of the World default, and the channel-aware `getStageVotingCountries`
- `entry-overrides.md` — a contest's own name and flag for a standard country (F.Y.R. Macedonia, a globe for the Rest of the World): the country keeps its code so stats are untouched, `getAllCountries` vs `getCanonicalCountries`, redrawing every copy (setup voters, the show, its undo history), `setup.entryOverrides` in the snapshot, flags by another country's code (shapes, hearts), the tile-menu editor, uploaded flags (`/entry-flags`, content-addressed, kept until account deletion), historical names (`HISTORICAL_NAMES`, the Historical names setting, Next year), the account's defaults for new contests (`freshEntryOverrides`, Settings → Contest), the backend's sanitizing and `Contest.winner`
- `contest-logo.md` — a contest's own logo on the scoreboard, in place of the host's heart: logo or banner (`logoDisplay`; older images stay banners), sizes and the contest name rule (`src/contestLogo/model.ts`), preparing an image (margins, 1024px, SVGs drawn, the dark-logo backing), `draftLogo` before the contest is saved and what clears it, `attachLogo` (every way to create a contest must call it), copies and Next year's "Use last year's logo", the upload checks; read before touching the simulation header, the contest card or saving contests
- `entry-songs.md` — artists and songs: the lineup files' `artist` / `song` (`yarn import:songs`, only those two fields from the EurovisionAPI dataset), `lineupSongs` (the edition's) and `contestSongs` (the contest's own, only what differs; `setup.entrySongs`, backend `entry-songs.ts`), the rule that shows the edition's only while the contest is its year, the Artists and songs editor (card ⋯, tile menu, running order Songs; Set all with Undo), the made-up artist and song generator (`yarn gen:song-pools`: per-country name pools in agreement classes, hashes of real names, seeded, Next year's New songs) and where songs appear (winner screens, running order, share images and the graphics scoreboard's `showSongs` with `useDesignData().songOf`, the stats' Votes heading, the lineup search); read before touching songs, the winner screens' text, the lineup loader, share-image rows or Next year's songs
- `event-setup-hub-and-design-tokens.md` — the Event Setup modal (hue-derived OKLCH tokens `--prim-hue`/`--p-*`/`--accent`, hand-picked accents in `interfaceAccents.ts` + the dev-only Palette Lab at `/dev/palette-lab` and `?palette` panel, `dp-*` classes, Button `cta`/`surface` variants, lineup ListIds + setupUiStore, lazy dnd-kit, contest dirty fingerprint, contest save limits and their toasts, sync-theme setting, profile summary endpoint, Next year §8: its four trial placements, `planNextYear`, "Changes in who takes part" (`participation.ts`, `yarn gen:participation-history`), the chain group/visibility defaults)
- `adding-contest-editions.md` — adding a new ESC/JESC/ESC Asia year or a new contest series to the Contest select: `ContestType`, lineup JSON format and field rules, hosting logos, cache-busting, odds/spokesperson updates, verification checklist
- `edition-history.md` — the real results of every ESC edition since 2004 (`public/data/history/esc-<year>.json`, `yarn import:history` from the EurovisionAPI dataset): running order, places, points and every country's ballot, the voting mode per era, `historyStageVotes`, the tests that check the app's ranking (all real ties since 2008) and the lineup files against them, Replay the real show (contest card ⋯: `startRealShow` loads the history as a saved contest in presentation mode, `realShow`, the final pre-filled with the real finalists, no stage setup between stages, Restart, the "real votes" words in the header) and What if… (the final alone with ballots left out: juries only / televote only, without the Rest of the World, without any chosen countries; `WhatIfModal` from the card ⋯ and the results panel); read before touching the replay or comparing with reality
- `trivia.md` — Trivia (Guess the entry: Today's three daily levels, the Road, the Years; the Quiz; plan in `.scratch/trivia/spec.md`): what it may use (no BPM or logos, no people but the artists), the data file (`public/data/trivia/esc-trivia.json`, `yarn import:trivia` from the EurovisionAPI dataset, every entry 1956–2026: ids, `final`/`semi` results, top marks, the script's checks, the tests against the history files and lineups), the regions (`src/trivia/regions.ts`), loading (`loadTriviaData`, the website's IndexedDB copy), the daily schedule (`public/data/trivia/daily.json`, `yarn gen:trivia-daily`: three levels, append-only with a lock the tests hold it to, `--rebuild` before launch only), the daily engine (`src/trivia/daily/`: clues, how-close marks, scoring, still fits, the hearts share text, streaks and `mergeProgress`), the screens (`PuzzlePlay`, the card), Complete the scoreboard (`src/trivia/boards/`) the road to douze points (`src/trivia/road/`, `yarn gen:trivia-road` → `road.json`: difficulty order, chapters on the points ladder, stages opening at 15 of 20, append-only with a lock, the map and the chapter award) and the Quiz (`src/trivia/quiz/`: a generator per question type, the exactly-one-right tests, difficulty, seeded rounds of ten scored on the points ladder, `?quiz=` links and hearts share text; the `Quiz*` screens, the round kept on the device); read before touching trivia or its data
- `history.md` — History (every Eurovision since 1956 and Junior since 2003 to look up, `/history`): what it may show (no lyrics or people but the artists), the data (`yarn import:editions` → `public/data/editions/`: index + a file per edition, languages from the lyrics files' names, the DQ moved to the final, 1956 / 2020 / 1969, tests against the history and trivia files, `editionYears.generated.ts`), the logos (`yarn history:logos`, R2 `history/logos/`, the backing rule, `EditionLogo`), the URL-driven layer over the scoreboard (`pushState` entries with a depth, `HistoryHost` in `Main`, z-index 1004, `/history` alone in the static export, the website's `[...path]/page.web.tsx`), the pages (front page, search, country list, edition with voting eras, entry panel / sheet, the grid), the actions (leave History, then Replay / What if… for a year / Trivia / lineup; theme with Undo), SEO (server text, `historyMeta`, JSON-LD, sitemap) and the ways in, the country pages, Countries, two countries' votes, Records, On this day and Fans vs reality (v2 §11: `src/history/stats/`, votes.json, meetings, eras, the year strip, `useEditionEntryStatsQuery`), Worth knowing (v3 §12: computed facts in `facts.json` via `yarn gen:history-facts`, the researched stories and their source rule), Share and the share images; read before touching History, its data or `openHistory`
- `graphics-studio.md` — the design document model, element registry, deterministic export (snapdom + html-to-image fallback) and the share-image templates; read before touching share images or the graphics editor
- `native-apps.md` — the Capacitor iOS/Android build: static-export flags, commands (Xcode 27 caveat), live reload, rules for native-aware code, client-side locale, native image fetching for exports, saving/sharing files (`fileActions`, Android MediaStore plugin), native Google sign-in + Sign in with Apple (iOS + website) + Keychain/Keystore refresh tokens, icons/splash, system bars + `--safe-*` vars, Android back button (`useBackHandler`), haptics, the Display size setting (viewport scale, `DouzeDisplay` plugin on Android), the store rating prompt (`src/native/review`: when and whom it asks, Feedback's "Rate" card), per-app languages, live updates (`yarn live-update publish`, native runtime fingerprints, signed bundles on R2), the one-time What's new toast after an update, universal links / Android App Links (share links only, `.well-known` files, Android 15+ query matching), promoting the store apps on the website (§13: `NEXT_PUBLIC_APP_STORES_LIVE` release-date flag, Smart App Banner, setup hub card + winner reminder rules, `/get-app`, Android install check + "Open the app" intent link), crashes (§14: Android renderer-crash recovery in `RendererCrashRecovery`, the `DouzeDiagnostics` plugin, `src/native/crashWatch` crash reports with screen context and crumbs, how to test without reaching production), what doesn't work yet, emulator/simulator testing recipes. Roadmap, research and phase status: `plans/native-apps-plan.md`
- `haptics.md` — the native apps' haptics: the cue catalog (`src/native/haptics/cues.ts`) and where each cue fires, the neutral pattern format and its iOS (Core Haptics) / Android (composition primitives) / fallback renderers, priorities, the `DouzeHaptics` plugins (`ios/App/App/DouzeHapticsPlugin.swift`, `android/.../DouzeHapticsPlugin.java`), the dev-only Haptics lab at `/dev/haptics-lab` and the `dp-haptics-debug` log; read before adding or moving a haptic
- `keyboard-shortcuts.md` — the simulation's keyboard shortcuts (website, mouse or trackpad): the default keys, the action catalog and `useShortcut` registration, the guard (fields, the televote field's passthrough, open overlays via `useBackHandler`, keyboard focus), shortcut hints on buttons and menus (`Button` `shortcut` prop), Settings → Keyboard shortcuts (overrides only, synced), Enter in confirmations; read before adding a simulation action or a key listener
- `calendar.md` — the Calendar: events fans count down to (`CalendarEvent`, backend `calendar-events`), Real show / Fictional (also on contests), the admin's Official label and the guard that removes it on date/lineup/visibility edits, `until` and what counts as upcoming, the setup row (`buildCalendarRow`: live, pinned, saved, the official layer; pins/hidden/layer size in synced settings, signed-out saves on the device), the event view (rolling countdown, lineup + Simulate with `pendingStageFocus`, admin strip), the library agenda, the form (matches, `/entry-flags` images, zoned times), `?event=` links (web-only until a store build); read before touching events, the row or contest `kind`
- `email-sign-in.md` — passwordless email sign-in (website + apps): the code dialog and `loginWithEmailCode`, the `/auth/email/*` API and error codes, account linking and normalized addresses, code storage and rate limits, sliding refresh-token rotation, Cloudflare Email Service sending (env, owner setup, review account); read before touching sign-in, sessions or sending email
- `sign-in-methods.md` — one account, up to three sign-in methods (Google, Apple, email codes): the profile fields and sparse indexes, the connect/remove rules (`in_use`, `already_connected`, `last_method`, no merging), `/auth/methods/*`, the website's redirect connects (link cookie, Google `state`, Apple `.link` mark, `?link=` landing), the apps' sheets, Profile → Account → Sign-in methods and the email dialog's link mode; read before touching sign-in, account linking or the Google/Apple callbacks
- `moderation-and-account-deletion.md` — reports (all content types + users, the app-wide `openReportDialog`), blocking (both directions, server-side list filtering), the admin queue at `/admin/reports`, in-app account deletion (what is deleted, in which order, Apple token revocation), the legal pages and the Terms agreement under the sign-in buttons
- `store-builds.md` — the iOS and Android store builds with fastlane (`fastlane/Fastfile`, `yarn fastlane …`: credentials wizard `scripts/fastlane-credentials.sh`, `release`, TestFlight / Play internal uploads, submit / promote, listing texts and screenshot uploads per language) and the same steps by hand; what a later update needs
- `store-submission.md` — what the apps collect and the matching App Store privacy labels and Play Data safety answers, age rating and content forms, trademark rules for the listings, review notes and the demo account, the store screenshots (`yarn store-screenshots`: sizes, scenes, upload slots); update it with the privacy policy whenever data collection changes
- `offline-mode.md` — the offline mode (apps and website): the connectivity store (`@capacitor/network`, API probes, `offline` vs `unreachable`), `NetworkError` and request timeouts, sessions kept unverified offline, the offline strip and `--offline-strip-h`, `useQueryView` + `QueryNotice` for lists, what's disabled offline, the IndexedDB copy of the account's lists (allow-list, gcTime limit), preferences and custom entries changed offline; read before adding a list, an account action or a full-screen surface
- `winter-effects.md` — winter effects: the `auto`/`on`/`off` setting (1 December until spring, old switch → on/off, synced) and its two parts (falling snow, snow on panels and buttons), the intensity scale (7 = the old 10, 8–10 a blizzard), the once-a-winter toast, snow drawn on edges (`SnowCap`, where it settles, `ModalSnowCap` outside the clipped box, depth building during a show), the two snowfall canvases and their z-indexes (99 under modal backdrops, 1250 above modals), a new leader sweeping the snow; read before touching the snow, adding a full-screen layer or a show-forward button
- `your-year.md` — Your year in DouzePoints (a signed-in fan's year-end recap, 1 December to 31 January): the facts built on demand from the account's own contests (`year_recaps`, `YEAR_FACTS_VERSION`, tiers, 6-hour refresh then frozen), the personality label rules, the spokesperson screens (`YourYearModal`, calls, Show all, the hub card, Profile and fans' profiles), the share image, the AI text (`POST /your-year/:year/blurbs`, closed-vocabulary prompt, fact check, `npm run try:your-year-prompt`), public recaps and what viewers don't see, reports (`year-recap`) and deletion; read before touching the recap or adding a stat to it
- `ai-module.md` — the backend's `ai` module: the key on the server only, `AiService.generate` (disabled, monthly budget, per-feature daily quota, structured output, refusals), the `ai_usage` spend log and its anonymizing on account deletion, prices, and how to add an AI feature; read before calling Claude from anywhere
- `USER_DATA_CLEARING.md`

## Releasing to the apps (live updates)

**Never run `yarn live-update publish` or `yarn live-update store`, in any form (`--dry-run` and `--out` included).** The owner runs them by hand. `yarn live-update status` is read-only and fine.

Instead, suggest the release. Do it when a task that changes what app users get is finished: frontend code that ships in the native bundle, or a backend change the apps depend on. In multi-step work, suggest it at the first step where the change could ship on its own. If more steps have to land first, say which ones and hold the suggestion until they're done. End with one line:

> Live update: `yarn live-update publish --mode <mode>` (<one-line reason>)

Pick the mode:

- **No live update.** Website-only changes (`*.web.tsx`, admin, API routes, SEO), docs, scripts and tests need none. Native changes (a plugin or its version, `capacitor.config.ts`, `Info.plist`, entitlements, `AndroidManifest.xml`, Swift/Java) need a store build instead: bundles from the new tree won't reach older binaries. Once that build is live in the store, suggest `yarn live-update store <ios|android> --recommended <version>`. Suggest `--required <version>` only if older binaries would break.
- **`silent`** (the default) for fixes and improvements that can wait for the next launch.
- **`prompt`** when users would want it now: a fix for a crash or broken flow on a common path, a big new feature or redesign.
- **`required`** only when the old bundle would break or damage data alongside the new state: an incompatible backend API change, a persisted-state or storage format the old bundle can't read, a security fix. First say whether keeping the backend backward compatible would avoid it, which is the better fix.

Also mention anything the release depends on: deploy the backend first, commit (publish needs a clean tree), or set an env var. The levels and the store gate are explained in `docs/native-apps.md` §11.

## Code Style

Prettier: `singleQuote: true`, `trailingComma: 'all'`, `endOfLine: 'auto'`.

ESLint enforces import ordering: built-in → external → internal (`@/*`) → relative siblings → index. Run `yarn lint:js` after reorganizing imports.

`tsconfig.production.json` is stricter than `tsconfig.json` — `yarn lint:types-cli` catches type errors the dev build misses.

## Agent skills

### Issue tracker

Local markdown under `.scratch/<feature>/` in the frontend repo (gitignored), covering frontend and backend work. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as `Status:` lines in issue files. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` in the frontend repo, covering the backend too. See `docs/agents/domain.md`.
