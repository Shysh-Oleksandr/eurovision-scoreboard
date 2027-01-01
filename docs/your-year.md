# Your year in DouzePoints

A signed-in fan's year-end recap: their year's numbers told one fact at a
time like a jury spokesperson, a personality label, short texts written by
Claude from their own facts, a share image, and an optional public copy on
their profile. Built 2026-12-24 from `.scratch/your-year/spec.md` (the
decisions and why) and `.impeccable/surfaces/src-components-youryear-youryearmodal-tsx.md`
(the design direction). The visual rules are DESIGN.md's "Your year"
section. Backend paths are relative to `douze-points-backend/`.

## 1. When and for whom

- A year is the calendar year in UTC. The hub card shows from 1 December
  to 31 January (`src/yourYear/window.ts`, `offeredRecapYear`); in
  development `?yourYear=preview` shows it at any time. The server refuses
  to build a year before 1 December of that year or before 2026
  (`src/your-year/recap-rules.ts`, `yearAccess`; 403 `your_year_not_open`,
  400 `your_year_invalid`). Built years stay readable.
- The card's × hides it for that year on this device (`yourYearCardStore`,
  localStorage `your-year-card`), after a confirmation (key
  `hide-your-year-card`) saying the recap stays in Profile; it comes back
  the next December.
- Signed-in only. Signed out, the hub card says so and opens the Profile
  modal, which hosts sign-in.
- Where it opens: the hub card (`YourYearHubCard`, in the app promo
  card's place while it's on: `SetupPromo`), one button per year in your Profile
  (`ProfileModal`, `profileRecapYears`: the year on offer, the last year
  that ended even if it was never opened, since the server builds past
  years on demand, and every built year from `GET /your-year`; so a recap
  stays reachable after the hub card's window), and a fan's public years on their profile
  (`UserProfileModal`). `YourYearHost` is mounted app-wide in
  `src/app/providers.tsx`, before `ReportDialogHost`.

## 2. The facts (backend `src/your-year/`)

`YourYearService.getMyRecap` reads the account's contests made in the year
(by `createdAt`), decodes the snapshots of the 500 most recent ones, counts
the other collections and builds `YearFacts` with the pure functions in
`year-facts.ts` (`YEAR_FACTS_VERSION` 2):

- numbers (made, finished = has a winner, stages run, national finals
  counted apart, busiest day and month), edition (series + base year from
  the snapshots), champion (with up to 24 winners), douze (top scores in
  each stage's deciding channels; a combined stage's halves never count),
  jury against televote (split finals with stats v2+), closest finish,
  favourite theme and host, what was made, likes and follows gained;
- `customNames` and `customFlags` for custom entry codes (the user's own,
  never sent to the AI). The flags come from the contests' `customEntries`
  and aren't in `factsHash`, so adding one doesn't rewrite the AI text;
- `tier`: `none` (nothing made), `basic` (fewer than 3 finished, no AI) or
  `full`.

Facts are stored in `year_recaps` (`YearRecap`, one per user and year),
rebuilt on read when older than 6 hours while the year runs, built once
more after it ends and then frozen (`refreshDecision`). Nothing new is
stored per contest. The label is picked on every read by `pickLabel`
(`label-rules.ts`, 12 archetypes from the user's choices, first match
wins), never stored.

## 3. The screens (frontend)

- `src/yourYear/types.ts` mirrors the response; `cards.ts` holds the
  template text (`buildCards`, `visibleCards`, `aiBlurb`, `shownLabelWhy`,
  `headlineStats`); `calls.ts` turns cards into spokesperson calls (picture
  kind, title, caption, one line).
- `YourYearModal`: the Spokesperson view (one call at a time, Back / Next,
  ← →, tap the picture) and Show all. Owner mode adds Share image and the
  "Show on my profile" switch on the last call and in Show all; viewer mode
  (a fan's recap) is read only with a Report flag in the header.
  `CallPicture` draws the pictures and the crossfade (none under reduced
  motion, `useReducedMotion`).
- `YourYearShareImageModal` + `src/graphics/templates/yourYear.ts`: the
  share image in the share modal's frame: the champion's heart flag
  (`shouldUse2026WhiteHeartFlags` picks the heart) with its one fact, the
  announcement and the label; "The reason under the label" (Customize) adds
  the reason. Wide puts the heart beside the words. No heart for a custom
  entry champion.
- Messages: the `yourYear` namespace in all 9 files. No string may say the
  fan voted or gave points (`cards.test.ts` checks every locale).
- Offline: `['user', 'your-year', { year }]` and `['user', 'your-year-years']`
  are kept on the device (`persistedQueries.ts`); queries don't run
  offline, so an opened recap still shows and shares.

## 4. The AI text (issue 06)

- `POST /your-year/:year/blurbs { locale }` (`YourYearBlurbsService`): the
  label's "why" and one sentence per visible card, written once per
  `factsHash` and locale and kept in `YearRecap.ai`. Only the `full` tier,
  never a moderated recap. Answers `{ ai }` or `{ ai: null, reason }`
  (`tier`, `moderated`, or `AiService`'s `disabled` / `budget` / `quota` /
  `api` / `refusal` / `invalid`).
- The app sends its own UI locale (one of the 9), not the profile's, so the
  text matches what the fan reads. `useRecapBlurbs` asks once per facts and
  locale while online; the answer replaces each call's line in place.
  Viewers never ask; they see the AI text only in its own language.
- The prompt (`recap-prompt.ts`) holds a closed vocabulary only: counts,
  years, dates, English country names (`country-names.ts`: `Intl` plus the
  app's own wording, custom entries as "a custom entry"), built-in edition
  and theme names, and the label with what earned it. Never IDs, usernames,
  contest names, custom entry or custom theme names.
- The fact check (`fact-check.ts`) drops a sentence whose numbers aren't
  the prompt's, that names a standard country the facts don't (in English
  or the output language), or that says the fan voted or gave (patterns in
  the 9 languages). A dropped sentence leaves the template line.
- Reading the output before a release: `npm run try:your-year-prompt -- de`
  (backend) runs the prompt once on sample facts and prints each sentence
  with the check's verdict. 2026-12-24 runs: every sentence passed; one
  German sentence turned "31 times" into "31 Jahre" (the check can't see
  meaning), and the marathon-host "why" was read as hosting. If that shows
  up for real fans, Sonnet 5.5 is one line in `src/ai/ai-features.ts`.

## 5. Public recaps (issue 07)

- `PATCH /your-year/:year { isPublic }`: the owner's built, non-empty recap.
- `GET /your-year/user/:userId` (the public years) and
  `GET /your-year/:year/user/:userId` (optional auth): public only, hidden
  when either user blocked the other (`BlocksService.isBlockedEitherWay`).
  Never builds or refreshes. The viewer's copy drops private contests'
  names, every custom entry and custom theme name, and a moderated
  recap's AI text (`toPublicResponse`).

## 6. Reports and deletion (issues 08, 09)

- Report target `year-recap` (the `YearRecap` id): owner-only while
  private. The admin action "Make private, drop AI text"
  (`ModerationService` → `YourYearService.moderate`) sets `isPublic: false`,
  `ai: null`, `moderated: true`; the owner may show it again, template
  text only. See [moderation-and-account-deletion.md](moderation-and-account-deletion.md).
- Account deletion removes the user's recaps and anonymizes their
  `ai_usage` rows ([ai-module.md](ai-module.md)).
- Privacy: the policy names Anthropic and the public recap;
  [store-submission.md](store-submission.md) §1 explains why the store
  forms don't change.

## 7. Release

Everything the app calls is on the backend: deploy it first, with
`CLAUDE_API_KEY` and `AI_MONTHLY_BUDGET_USD` set and a Console spend limit,
then the website, then a live update (`prompt`). The steps and the open
branch question are in `.scratch/your-year/issues/10-release.md`.
