# Seasons

A season groups a year's national finals and the main contest they lead up
to (GLOSSARY "Seasons", `.scratch/seasons/spec.md`, ADR 0001 and 0002). It is
a thin record over ordinary saved contests: every national final and the
main contest is a full contest with its own snapshot, stages, theme and
results. Phase 2 (issues 13–20) is built; Phase 3 (21–24) is next. This file
is the working notes; issue 24 turns it into the full doc.

## 1. The model

- **`ContestSeason`** (backend `src/seasons/`, frontend `src/seasons/types.ts`;
  `season.ts` belongs to the winter effects): name, year, description,
  logo, `isPublic` (always false until Phase 4), `kind`, `mainContestId`,
  `openContestId` (where Open on its card goes) and `countries`, the main
  contest's lineup by code:
  `{ selection: internal | national-final | withdrawn, contestId?, entry?, entrySource: season | official | edition | made-up }`.
- **Contests** gain `seasonId`, `seasonRole: main | national-final` and the
  derived `currentStageIndex` (the tiles' "3/7").
- **Contest ids never come from the client** in the countries map: the
  server keeps each country's national final (`sanitizeSeasonCountries`);
  only `POST/DELETE /seasons/:id/national-finals` change them. A withdrawn
  country keeps its national final.
- **Device ids** start with `local-` (`isLocalId`): a season (or contest)
  made signed out or offline that has never reached the account.

## 2. Backend (`douze-points-backend/src/seasons/`)

| Route | What |
|---|---|
| `POST /seasons` | Make it a season: `mainContestId` (in place) or `mainContest` (a new one), plus `nationalFinals` for a device season's upload. All or nothing. |
| `GET /seasons/me`, `GET /seasons/:id` | the season with its contests' summaries (owner only) |
| `PATCH /seasons/:id` | details, `countries`, `openContestId`; `baseUpdatedAt` |
| `POST/DELETE /seasons/:id/logo` | `seasons/logos/<user>/…` in R2 |
| `POST /seasons/:id/national-finals` | `{ countryCode, contest }`: a new private contest in the season |
| `DELETE /seasons/:id/national-finals/:contestId` | deletes it; the country keeps its selection ("Not set up") |
| `DELETE /seasons/:id?keepMain=true` | deletes all its contests; `keepMain` leaves the main contest as a regular one |

- Contests are created and deleted through `ContestsService` (`create(userId,
  dto, seasonLink)`, `deleteContest`), so the snapshot codec, size limits
  and the 200-a-day limit apply unchanged.
- `DELETE /contests/:id` refuses a main contest (409 `season_main_contest`)
  and unlinks a national final from its country.
- **Two devices**: season and contest PATCHes take `baseUpdatedAt`; when
  the stored `updatedAt` is newer the answer is 409 `season_conflict` with
  it. The season's own write also filters on the `updatedAt` it read.
- **Stats**: `NOT_A_NATIONAL_FINAL` (`contests/season-filter.ts`) is spread
  into the leaderboards, entry stats, Community lists, the profile summary
  and the stats backfill. `GET /contests/me` lists only main contests,
  each with `season` (the record and its finals' summaries).
- National finals are always private; their PATCH ignores `isPublic`. The
  main contest keeps its own visibility (links stay when made in place): a
  deliberate exception to "visibility belongs to the season" until public
  seasons (Phase 4).
- Likes and saves don't move a contest's `updatedAt` (`timestamps: false`),
  or a liked public main contest would read as changed on another device.
- **Limits**: 50 seasons per account (403 `season_limit`, `SEASON_LIMIT`),
  60 national finals per season (403 `national_final_limit`,
  `SEASON_NATIONAL_FINAL_LIMIT`).
- Account deletion deletes the seasons (and logos) before the contests.
- Tests: `season-rules.spec.ts`, `seasons.service.spec.ts`,
  `season-contests.spec.ts`, `national-finals-excluded.spec.ts`; a smoke
  run on a throwaway local mongod is the recipe in the memory notes.

## 3. Saving and sync (frontend `src/seasons/`)

- **Device first** (`seasonDevice.ts`, IndexedDB `seasons` and
  `seasonContests`, DB version 5): every save lands there, marked
  `pending`; signed out it's the only copy.
- **`seasonSync.ts`** (tested with in-memory adapters): `flush` sends what's
  pending, one request per contest or season however many saves came
  before, each with the `baseUpdatedAt` it last saw; a save made during a
  flush goes in another round right after. Offline: nothing is lost, the
  next flush (on reconnect) sends it. A 409 becomes a conflict the fan
  answers in "This season changed on another device" (`SeasonHost`, one
  conflict after another: `pendingConflicts`):
  **Keep this one** saves over the newer version, **Load the newer one**
  replaces the device copy (and the board, if it's the open contest).
  Device seasons never sync piece by piece: `uploadDeviceSeasons` sends each
  whole after sign-in (and on reconnect), oldest first; past the 50 limit
  or offline the rest stay; a device copy is removed only after its upload.
- **When it saves** (`seasonAutosave.ts`, tested through the real stores):
  when a stage ends, when a winner is decided, and 5 s after a setup edit
  (compared by `computeCurrentSetupFingerprint` with the last saved one);
  never on a vote. Switching contests always saves the open one first.
  Loads the season does itself are ignored (`isSeasonLoadInProgress`).
- **Logout** (`clearSignedInState`) removes the account's seasons from the
  device and closes an open one; device seasons stay
  (`clearAccountSeasonsFromDevice`, `closeAccountSeason`). `user.seasons` is
  a logout-cleared query key.
- **Waiting countries**: a pre-draw main contest (2027) keeps the countries
  waiting for the draw in `setup.toBeDrawn`, so a switch doesn't withdraw
  them; withdrawing one from the board edits that list too.
- `seasonStore.ts` persists only the open season's id and contest id; a
  reload reopens the season from the device copy (`restoreOpenSeason`).

## 4. Switching contests: the resume load

`SimulationLoadOptions.RESUME` (`helpers/contestSnapshot.ts`) puts a contest
back exactly where it was left: stage, voter, value, televote progress, the
qualifiers picked so far (`results.qualificationOrder`), the jury scale
reveal's cursor (`results.juryScaleReveal`), a replay's saved votes
(`results.replayingSavedVotes`); no presentation starts and the undo history
is cleared. Tests: `contestSnapshot.resume.test.ts`.

`switchToSeasonContest(id)` saves the open contest, reads the newest copy
(the device's unless the account's is newer and nothing is pending), applies
its theme and resumes it. Loading any contest also drops the entries the
previous one brought (`isImported`), so a national final's entries never
stay in the next contest's pool (ADR 0002).

## 5. Songs

`songResolver.ts` (tested): the season's own choice → the year's official
entry → the edition's song → made up. The season stores what it resolved
(`entry` + `entrySource`), so a song never changes by itself; a real entry
approved later is offered ("Real entry announced: … Use it") over made-up
and edition songs only. `mainContestSongs` writes the entries to the main
contest as its own songs (`contestSongs`), minus what the edition already
sings and withdrawn countries. Songs typed in the main contest's own
Artists and songs editor become the season's choice on its next save
(not once it has a result: its songs then stay as it ran with them). An
"edition" song counts as decided (it's the real entry of that year).

A national final's winner becomes its country's entry when the winner is
decided (`saveOpenSeasonContest({ winnerDecided })`): the entry's name is
the artist, its song from `setup.entrySongs` (ADR 0002), `sourceEntryCode`
the winner. A finished main contest keeps its result: changed entries show
"Entries changed since this result" with **Run it again**
(`runMainContestAgain`), and its tile says "Entries changed".

## 6. The hub

- **Contest card** (`ContestCard`): inside a season no Save and no "Unsaved
  changes": "Saved 14:05, in the <season>" (or "Saved on this device…",
  "Changed on another device"); ⋯ has Save a copy outside the season. Make
  it a season is last in ⋯ outside a season (needs a connection when signed
  in). The simulation's ⋯ drops Save inside a season.
- **Header line and row** (`SeasonSection`): logo, name, one fact (fitted:
  the fact moves under the name rather than cutting it), ⋯ Edit details /
  Countries / Delete the season; then the Calendar row's scroller with
  Countries, the main contest's tile, national finals (in progress, not set
  up, finished, withdrawn), the dashed + National final. A tile tap saves
  and switches with no dialog.
- **Picker**: its caption reads "Season" while one is open; seasons sit in
  its quick select (`season:<id>`, `useSeasonPickerItems`). Picking another
  edition, loading another contest or Next year leaves the season, saved
  (`leaveSeason`); loading a season's contest opens its season.
- **Countries board** (`CountriesBoard`, FramedModal): tabs with counts,
  board rows in the main contest's order with what each sends and where
  from, ⟳ (three made-up songs, at random, type your own), Open / Set up,
  Quick result, Send another entry, withdraw with Undo, and For every
  country (make up songs for the undecided, the library's national finals,
  every unfinished final's result).
- **Ask once** (`AskOnceDialog`): Start on the main contest with unfinished
  finals: Start anyway / Get their results (`quickResultForSeasonContests`:
  each final opened, started with its default voters if needed, run by
  `runQuickResult('contest')`, saved; then back to the main contest).
- **+ National final** (`AddNationalFinalDialog`): Phase 2's minimal
  version: a country without one, the library's official lineup when there
  is one, or one final of ten made-up entries (`nationalFinalSetups.ts`: the
  country's flag, 8 jury-only countries from the main contest, the
  country's televote with points × 4, the main contest's theme and jury
  points). Issue 22 adds the official format, the four generic formats and
  the rest.
- **Contests → New season** (Yours' list line, while no season is open):
  Make it a season for the contest on screen.
- **Contests → Yours**: a season's main contest is shown as the season's
  card (`SeasonListItem`), with Open (where it was left), Show its contests
  and Delete the season (`DeleteSeasonDialog`, "Keep <main> as a regular
  contest", off).

## 7. Not yet

- Translations: the eight other locales carry the English strings until
  issue 24.
- The countries board's phone layout keeps one visible action per row
  hidden below 576px (in ⋯ instead); German/Greek fit checks are issue 24.
- Signed-out fans reach device seasons through the picker's quick select
  only (the library's Yours needs an account).
- A national final's winner popup and results panel (Next / Back to, Next
  year hidden) are issue 23.
- Switching contests isn't measured for flashes in the kept-mounted hub yet.
- Signed-in flows (sync, the conflict dialog, sign-in upload) are covered
  by unit tests and the backend smoke run, not yet by a browser run against
  a local backend.
