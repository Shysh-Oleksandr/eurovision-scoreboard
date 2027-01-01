# Seasons

A season groups a year's national finals and the main contest they lead up
to, played in any order over many days. Words: GLOSSARY "Seasons" (Season,
Main contest, Selection, National final, Internal selection, Entry, Contest
entry, Withdrawn, Quick result). Decisions: `docs/adr/0001` (a season wraps
regular contests) and `0002` (national final entries live in their contest).
Plan and mocks: `.scratch/seasons/spec.md`, `.impeccable/mocks/seasons.html`.
Built in Phases 2, 3 and 4 (issues 13–30): public seasons, copies and share
links are §10.

## 1. The model

A season is a thin record over ordinary saved contests: every national
final and the main contest is a full contest with its own snapshot, stages,
theme, points system and results. Saving, loading, the 1 MB limit, Replay,
stats, share images and the graphics studio work on them unchanged.

- **`ContestSeason`** (backend `src/seasons/`, frontend `src/seasons/types.ts`;
  `season.ts` belongs to the winter effects): name, year, description,
  logo, `isPublic` (§10), `likes`, `saves`, `basedOn` (a copy's source),
  `kind`, `mainContestId`,
  `openContestId` (where Open on its card goes) and `countries`, the main
  contest's lineup by code:
  `{ selection: internal | national-final | withdrawn, contestId?, entry?, entrySource: season | official | edition | made-up }`.
  A country has at most one national final; a withdrawn country keeps it.
- **Contests** gain `seasonId`, `seasonRole: main | national-final` and the
  derived `currentStageIndex` (the tiles' "3/7").
- **Contest ids never come from the client** in the countries map: the
  server keeps each country's national final (`sanitizeSeasonCountries`);
  only the `/seasons/:id/national-finals` routes change them.
- **Device ids** start with `local-` (`isLocalId`): a season (or contest)
  made signed out or offline that has never reached the account.

## 2. Backend (`douze-points-backend/src/seasons/`)

| Route | What |
|---|---|
| `POST /seasons` | Make it a season: `mainContestId` (in place) or `mainContest` (a new one), plus `nationalFinals` for a device season's upload. All or nothing. |
| `GET /seasons/me`, `GET /seasons/:id` | the season with its contests' summaries; `:id` also someone's public season (optional auth, `creator`) |
| `PATCH /seasons/:id` | details, `isPublic` (all its contests too), `countries`, `openContestId`; `baseUpdatedAt` |
| `GET /seasons/public`, `GET /seasons/me/saved`, `GET /seasons/state?ids=` | Community, Saved, liked/saved state |
| `POST /seasons/:id/like`, `/save` | not your own; counters don't move `updatedAt` |
| `POST/DELETE /seasons/:id/logo` | `seasons/logos/<user>/…` in R2 |
| `POST /seasons/:id/national-finals` | `{ finals: [{ countryCode, contest }] }`: one or several new contests in the season, all or none |
| `POST /seasons/:id/national-finals/remove` | `{ contestIds }`: deletes them; their countries keep their selection ("Not set up") |
| `DELETE /seasons/:id?keepMain=true` | deletes all its contests; `keepMain` leaves the main contest as a regular one |

- Contests are created and deleted through `ContestsService` (`create(userId,
  dto, seasonLink)`, `deleteContest`), so the snapshot codec, size limits
  and the 200-a-day limit apply unchanged (a new national final counts, an
  update doesn't).
- **National finals go in and out in one go**: `createMany` and
  `deleteContests` take a fixed number of queries however many there are
  (the library adds twenty-odd; one request each took about 20 s). The
  daily limit counts every one, and a batch that doesn't fit gives its
  count back (`RateLimitService.hit`'s `cost`).
- `DELETE /contests/:id` refuses a main contest (409 `season_main_contest`)
  and unlinks a national final from its country.
- **Two devices**: season and contest PATCHes take `baseUpdatedAt`; when
  the stored `updatedAt` is newer the answer is 409 `season_conflict` with
  it. The season's own write also filters on the `updatedAt` it read.
- **Stats**: national finals never count. `NOT_A_NATIONAL_FINAL`
  (`contests/season-filter.ts`) is spread into the leaderboards, entry
  stats, Community lists, the profile summary and the stats backfill.
  `GET /contests/me` lists only main contests, each with `season` (the
  record and its finals' summaries). The main contest counts like any
  contest.
- **Visibility belongs to the season** (spec §12): its Public / Private
  sets the main contest and the national finals too (`updateMany`,
  `timestamps: false`); a contest PATCH inside a season ignores
  `isPublic`. National finals of a public season are readable but never
  listed or counted. A season made from a saved contest keeps its
  visibility (its links stay); a new one starts private.
- Likes and saves don't move a contest's `updatedAt` (`timestamps: false`),
  or a liked public main contest would read as changed on another device.
- **Limits** (env-tunable): 50 seasons per account (403 `season_limit`,
  `SEASON_LIMIT`), 60 national finals per season (403
  `national_final_limit`, `SEASON_NATIONAL_FINAL_LIMIT`).
- Account deletion deletes the seasons (and logos) before the contests.
- A contest's own logo (docs/contest-logo.md) is apart from the season's.
  `makeItASeason` uploads one the contest had only on the device; season
  contests that aren't on the account can't have one.
- Tests: `season-rules.spec.ts`, `seasons.service.spec.ts`,
  `season-contests.spec.ts`, `national-finals-excluded.spec.ts`; a smoke
  run on a throwaway local mongod is the recipe in the memory notes.

## 3. Saving and sync (frontend `src/seasons/`)

No Save button and no "Unsaved changes" inside a season: the contest card
says "Saved 14:05" (or "Saved on this device", "Changed on another
device"); the season's name is the header line right under it. Where it's
saved is said there only, once: the header line always shows progress. ⋯
has **Save a copy outside the season**.

- **Device first** (`seasonDevice.ts`, IndexedDB `seasons` and
  `seasonContests`, DB version 5): every save lands there, marked
  `pending`; signed out it's the only copy ("on this device, sign in to
  keep it").
- **`seasonSync.ts`** (tested with in-memory adapters): `flush` sends what's
  pending, one request per contest or season however many saves came
  before, each with the `baseUpdatedAt` it last saw; a save made during a
  flush goes in another round right after. Offline: nothing is lost, the
  next flush (on reconnect) sends it. A 409 becomes a conflict the fan
  answers in "This season changed on another device" (`SeasonHost`, one
  conflict after another: `pendingConflicts`):
  **Keep this one** saves over the newer version, **Load the newer one**
  replaces the device copy (and the board, if it's the open contest).
  There's no merging.
- **Sign-in upload**: device seasons never sync piece by piece:
  `uploadDeviceSeasons` sends each whole after sign-in (and on reconnect),
  oldest first ("2 seasons saved to your account"); past the 50 limit or
  offline the rest stay with a note; a device copy is removed only after
  its upload.
- **When it saves** (`seasonAutosave.ts`, tested through the real stores):
  when a stage ends, when a winner is decided, and 5 s after a setup edit
  (compared by `computeCurrentSetupFingerprint` with the last saved one);
  never on a vote. Switching contests always saves the open one first.
  Loads the season does itself are ignored (`isSeasonLoadInProgress`).
- **Logout** (`clearSignedInState`) removes the account's seasons from the
  device and closes an open one; device seasons stay
  (`clearAccountSeasonsFromDevice`, `closeAccountSeason`). `user.seasons` is
  a logout-cleared query key (`docs/USER_DATA_CLEARING.md`).
- **The account's answer never overwrites this device's countries**: after
  adding or removing a national final the device's entries win and, if
  they hadn't been sent yet, stay pending. And saving the main contest
  reads back as the fan's own only songs the season didn't write there
  itself (`seasonWrittenSongs`), so a stand-in is never relabelled
  "yours".
- **Bulk Quick result** (`quickResultForSeasonContests`) takes
  `onProgress` and `shouldStop`: the countries board and the ask-once
  dialog show "Getting results, 3 of 14" and a Stop that keeps the finals
  already finished.
- **Waiting countries**: a pre-draw main contest (2027) keeps the countries
  waiting for the draw in `setup.toBeDrawn`, so a switch doesn't withdraw
  them; withdrawing one from the board edits that list too.
- `seasonStore.ts` persists only the open season's id and contest id; a
  reload reopens the season from the device copy (`restoreOpenSeason`).
  `useOpenNationalFinalCountry()` tells whether the open contest is a
  national final, and whose.

## 4. Switching contests: the resume load

`SimulationLoadOptions.RESUME` (`helpers/contestSnapshot.ts`) puts a contest
back exactly where it was left: stage, voter, value, televote progress, the
qualifiers picked so far (`results.qualificationOrder`), the jury scale
reveal's cursor (`results.juryScaleReveal`), a replay's saved votes
(`results.replayingSavedVotes`); no presentation starts and the undo history
is cleared. Tests: `contestSnapshot.resume.test.ts`.

`switchToSeasonContest(id)` saves the open contest, reads the newest copy
(the device's unless the account's is newer and nothing is pending), applies
its own theme and resumes it. Loading any contest also drops the entries the
previous one brought (`isImported`), so a national final's entries never
stay in the next contest's pool (ADR 0002).

## 5. Songs and entries

A country's song comes from the first of these (`songResolver.ts`, tested):
the season's own choice (a national final's winner, Send another entry, one
picked or typed) → the year's official entry → the edition's song → made
up. The season stores what it resolved (`entry` + `entrySource`), so a song
never changes by itself; a real entry approved later is offered ("Real
entry announced: … Use it") over made-up and edition songs only. An
"edition" song counts as decided (it's that year's real entry).

- **Into the main contest**: `mainContestSongs` writes the entries as its
  own songs (`contestSongs`, `docs/entry-songs.md`), minus what the edition
  already sings and withdrawn countries. The country keeps its code, flag,
  stats and odds (a winner's strength carrying over is Phase 5). Songs
  typed in the main contest's own Artists and songs editor become the
  season's choice on its next save (not once it has a result: its songs
  then stay as it ran with them).
- **A national final's winner** becomes its country's entry when the winner
  is decided (`saveOpenSeasonContest({ winnerDecided })`): the entry's name
  is the artist, its song from `setup.entrySongs`, `sourceEntryCode` the
  winner. Start over replaces it with the next run's winner; there's no run
  history.
- **A finished main contest keeps its result** (a country it ran without a
  song that now only has a made-up stand-in hasn't changed): changed
  entries show
  "Entries changed since this result" with **Run it again**
  (`runMainContestAgain`), and its tile says "Entries changed". It's never
  rewritten silently.

## 6. Contest entries (ADR 0002, `src/state/contestEntries.ts`)

A national final's ~30 entries live only in its contest, never in the
account's custom entries (which would bury that library and cost a
`custom-entries` document per entry):

- They're the contest's imported entries (`isImported`,
  `generalStore.importedCustomEntries`, codes `custom-nf-…` from a format,
  `custom-ce-…` typed in), saved in its snapshot's `customEntriesUsed`.
  The snapshot keeps every imported entry, a pool one too
  (`buildContestSnapshotFromStores`).
- The artist is the board row's name, the song the contest song
  (`contestSongs[code].song`). The flag is the country's (the default), a
  preset or an image link: no uploads (`FlagPicker` `tabs`). While every
  entry has the country's flag, the scoreboard shows the song in its place
  (docs/shared-flag.md); the editor says so under the row's preview.
- `addContestEntry` / `updateContestEntry` / `removeContestEntry` change the
  open contest only; an edit redraws the running show's copies (stages,
  winner, undo history) like entry overrides do. `saveContestEntryToAccount`
  (the tile menu's **Save to my entries**, signed in) copies one into the
  account; the contest keeps its own. Tests: `contestEntries.test.ts`.
- **In the hub** (`ContestEntryModal`, `contestEntryEditorStore`): in a
  national final the pool's first category is "This final's entries",
  shown even when empty, with + for a new entry (signed out too) and no
  bulk "Save to your custom entries"; any imported entry's tile menu has
  Edit entry (and Save to my entries). Outside a season, + still makes
  account entries.
- Nothing else turns them into account entries: a save keeps them in the
  snapshot, Copy parts brings them as imported entries, and Next year
  isn't offered from a national final.

## 7. + National final (`AddNationalFinalDialog`, `nationalFinalSetups.ts`)

One dialog (mock 02 §4 variant A): the country, then where to start. The
country is a grid of hearts (the picker's rows, two across, a search over
eight): only countries of the main contest without a national final in
this season, those with an official lineup this year first ("Official
lineup" under the name), then A to Z. Nothing is picked unless the dialog
opened from a country's row; once picked, the grid folds into that
country's row with a quiet Change, and the rest appears, in this order:

1. **The library's official lineup** of that country and year, with its
   show's scoring (each stage's own points, e.g. Vidbir's 10…1 from the jury
   and from the public; percentage splits as a scaled televote) and its
   picked stages (an online wildcard opens as the pick board, Settings or
   not); `docs/national-final-library.md`, Scoring in the seed
   (`fromOfficialLineup`): "Official lineup, 18 entries, by @x" ("… known so
   far" while still being announced). Missing it, there's no row: one quiet
   line under "Start from" says "No official lineup for <country> yet" and
   the generic formats are picked.
2. **The official format with made-up entries** (last year's official
   lineup, `officialFormatWithMadeUpEntries`): its stages, qualification,
   voters and points, every entry replaced by a made-up one (codes remapped
   everywhere, seeded). Shown only when last year has one. Tests:
   `officialFormat.test.ts`.
3. **A generic format** (`FORMATS`, `nationalFinalFromFormat`), revealing the
   four, each with its shape in words ("2 semis of 8, then a final of 10"),
   and a name field (the save dialog's well):

   | Format | Stages |
   |---|---|
   | One final | a final of 10 |
   | Semis and a final | 2 × 8, 5 each → a final of 10 |
   | Heats and a final | 3 × 8, 3 each → a final of 9 |
   | Heats and a second chance | 5 × 6: places 1–2 to the final, 3–4 to the second chance; 4 of its 10 → a final of 14 |

4. **From scratch**: one empty final with the default voters.

Defaults for 3 and 4: entries made up from the country's name pools
(`makeUpEntrySong`, seeded), with the country's flag; voters are 8
jury-only countries of the main contest (never the country itself) and the
country's own televote, one ballot on the jury points × 4
(`defaultNationalFinalVoters`, `voterChannels`, a stage points override;
switched to Combined, the 8 juries give all-jury ballots and the home
televote an all-televote one, `docs/combined-voting.md`);
each stage gives at most one mark fewer than it has entries (a heat of 6
gives 12, 10, 8, 7, 6), so the stage setup never warns; the main contest's
theme and jury points. Stage names come in the fan's language. Every number
is editable afterwards. Tests: `nationalFinalFormats.test.ts` (each format
started from its setup and run to a winner by Quick result).

Create adds it to the season (`addNationalFinal`: the account's when signed
in, the device's otherwise) and opens it, its tile selected.

**Start's low-participants warning** (`validateEventSetup`) asks for one
entry more than the point values only when one of the stage's voters is
also an entry somewhere in the contest (a voter can't vote for itself): a
national final's voters are countries, its entries contest entries, so a
final of 10 with ten values starts quietly. When it still warns, its CTA
is **Use N to 1 points** (the stage's own points, `rankedPointsOverride`),
with Continue anyway under the text (`ConfirmationModal`'s `confirmText` /
`secondaryAction`). Tests: `eventValidation.test.ts`.

**A national final's stages by id**: its final is `F` (a superfinal `SF`),
never `GF`, so whatever asks "is this the final" asks whether the stage
sends anyone on (`isFinalStage`): its entries aren't greyed as non-qualified
once it's over (`useQualificationStatus`), Pick qualifiers never applies to
it, and a stage sending everyone to it says "Qualified for the Final"
(`namedFinalTarget`), not "the Grand Final".

**A picked stage's hidden draw** (`pickedDraw.ts`, used by
`drawStageVotes`): the stage's own points, since its stats show them
afterwards. The votes also rank its entries, so they must settle who takes
each target stage's last place without the running order
(`settlesQualifiers`). Five draws that don't (a 67-act selection with one
ballot of 10 values, places 11–15 to a wildcard) and every ballot ranks all
entries N…1 instead (a ranking draw, seen as such in its stats). Until
2026-12-28 any stage sending on more than 10 places drew N…1. Saves keep
only points ids, and a ranking draw's go past the points system, so loading
reads such a stage as id + 1 (`decodePredefinedVotes`; they used to load as
0 points, the best entries last). Switching Settings' Pick qualifiers while
a stage runs draws it again (`redrawForPickSetting`, from `Simulation`):
only when its votes don't suit the switch and no vote is on the board yet; the
qualifiers already picked go back in their order (`pickQualifier`'s
`silent`), a replay's saved votes and votes already given stay. Tests:
`pickedDraw.test.ts`, `stageOverrides.pick.test.ts`,
`seasons/pickedStage.test.ts`.

## 8. The end of a national final (mock 02 §5)

- **Winner popup** (`WinnerModal`) and **results panel** (`ResultsPanel`:
  column, sheet, stripe) through `useNationalFinalEnd`: the line "Goes to
  <main contest> for <country>", **Back to <main contest>** (surface) and
  **Next: <next unfinished final>** (CTA, `nextUnfinishedFinal` in the row's
  order; tests in `seasonFacts.test.ts`). With no final left, Back is the
  CTA. Both switch contests and show the hub. The results panel waits for
  View scoreboard after the final reveal.
- **Next year** is hidden in a national final (`useCanStartNextYear` is
  false there): it belongs to the main contest.
- **The tile crossfades** to the winner (its flag and name) when the hub
  shows again (`TileCrossfade` holds the change while the kept-mounted hub
  is hidden; off under reduced motion).
- **Start over**: in the hub, a national final that already has a winner
  says "<country>'s entry changes if a new winner wins"
  (`NationalFinalRerunLine`); the next winner replaces the entry.

## 9. The hub

- **Contest card** (`ContestCard`): inside a season no Save and no "Unsaved
  changes" (§3). Make it a season is last in ⋯ outside a season (needs a
  connection when signed in). The simulation's ⋯ drops Save inside a
  season.
- **Header line and row** (`SeasonSection`): logo, name, one fact, always
  the progress ("3 of 14 national finals finished", signed out too; fitted:
  the fact moves under the name rather than cutting it), ⋯ Edit details /
  Countries / Delete the season; then the Calendar row's scroller with
  Countries, the main contest's tile, national finals (in progress, not set
  up, finished, withdrawn), the dashed + National final. The main tile's
  line counts songs ("36 stand-in songs", "3 chosen, 33 stand-ins", "All
  36 entries chosen"); a tile's box shows "3/7" while it runs and ✓ once
  it has a winner, and there's no box otherwise (its line gets the width).
  A tile tap saves and switches with no dialog. An empty row says "Add national finals in
  any order. Every country already has a song." When the library has
  official lineups this season can take (`availableLibraryFinals`: one per
  country) and the fan is online, a quiet link under it, "Or use the
  library's 23 national finals", adds them all: the countries board's
  action (`libraryFinals.ts`, shared). The row says "Adding 23
  national finals…" (their lineups are fetched together and saved in one
  request, all or none), then a toast's Undo takes them out again, also in
  one request (not one opened or started since). `seasonStore.addingFinals`
  keeps a second run from starting; leaving the season while the lineups
  load adds nothing.
- **Picker**: its caption reads "Season" while one is open; seasons sit in
  its quick select (`season:<id>`, `useSeasonPickerItems`) with a caption
  ("Season, 3 of 14 national finals finished"). While a season is open its
  row is the current pick (`contestValue` is `season:<id>`): the picker
  opens on Quick select with it ringed, and the edition's tile isn't. Picking another
  edition, loading another contest or Next year leaves the season, saved
  (`leaveSeason`); loading a season's contest opens its season.
- **Countries board** (`CountriesBoard`, FramedModal): tabs with counts
  (short names when they don't fit, "Finals"; past that the strip scrolls:
  FramedModal's `short` and `scroll` steps, `dp-frame-tab-short`), board
  rows in the main contest's order with what each sends and where from.
  Each row has two controls, on phones too: what its kind does (⟳ for an
  internal selection: three made-up songs, at random, type your own and,
  after a made-up or typed song, "Back to the real song" via
  `restorableRealSong`; Open / Set up for a national final, with a chevron
  menu for Quick result and Send another entry; Undo for a withdrawn
  country), then how it picks its entry as a select-like button
  ("Internal", "National final", "Withdrawn"; an icon below 576px) that
  opens the selection dialog. There's no row ⋯. For every country (make up stand-in songs, the library's
  national finals, every unfinished final's result). Each bulk change
  replaces the help line with what it did, with Undo for the first two
  (`removeNationalFinal` takes the added finals out again); a row change
  drops it. The National finals tab ends with a dashed + National final.
  The selection dialog is three `ChoiceRow`s (Internal selection, National
  final, Withdrawn) that say what each means; picking a national final the
  country doesn't have yet turns Save into "Set up the national final",
  which goes on to + National final. Type your own is
  the save dialog's wells, and Save waits for a change.
- **Ask once** (`AskOnceDialog`): Start on the main contest with unfinished
  finals: Start anyway / Get their results (`quickResultForSeasonContests`:
  each final opened, started with its default voters if needed, run by
  `runQuickResult('contest')`, saved; then back to the main contest). While
  it runs the button says "Getting results, 2 of 5" and Start anyway turns
  into Stop.
- **Hints that seasons exist** (`seasonHints.ts`, `useMakeItASeason`,
  `SeasonHintLine`), never in front of a first-time fan; the main contest
  stays the default start. All three only for the coming Eurovision
  (`nationalFinalSeasonYear`: this year's until May, next year's from
  June), outside a season, on a contest the fan may make one of:
  - **after its winner**: Make it a season in the winner popup (under Start
    over / Next year) and the results panel (quiet, above Next year; an
    icon in the stripe); it makes the season in place and opens the hub
    on its row;
  - **on its card during the national final season** (1 January to 15
    March), once this device has seen a contest through to its winner
    (`finishedShows`, counted with the rating prompt's gate in
    `useReviewShowCounter`): "It's national final season. Make Eurovision
    2027 a season", with × closing it for that year (`dismissedYear`,
    device only);
  - **on a national final opened from the library** (`openedLineup`, set by
    `useOpenOfficialLineup`, valid while that unsaved contest is on
    screen): "Picks Sweden's entry for Eurovision 2027." with Add it to
    <season> (one of that year whose country has no final yet) or, with no
    season that year, Start a season with it (`addOpenContestToSeason`: the
    contest as it is now, into the season or a new one over a fresh
    edition, then opened). Nothing when that year's seasons can't take it.
- **Contests → New season** (Yours' list line, while no season is open):
  Make it a season for the contest on screen.
- **Contests → Yours**: a season's main contest is shown as the season's
  card (`SeasonListItem`), with Open (where it was left), Show its contests
  and Delete the season (`DeleteSeasonDialog`, "Keep <main> as a regular
  contest", off).
- **The Guide**: Setup → "Seasons: national finals and the main contest".

## 10. Public seasons (Phase 4, issues 25–30)

- **Who reads a season** (`canReadSeason`, backend `season-rules.ts`): its
  owner; anyone else only a public one whose owner they haven't blocked,
  nor been blocked by. Its contests follow it. Private: 404.
- **Edit details** has Private / Public (the contest dialog's `Segmented`):
  `setSeasonVisibility` goes straight to the account (a device season, or
  offline: disabled with "Sign in and connect to make it public"); a newly
  public season offers Copy link. The dialog uses the contest dialogs'
  fields (`dialogFields`: name and year in one row, the description well,
  the year's error line, Enter saves) and their logo drop area, which only
  shows when the logo can be uploaded (signed in, synced, online);
  otherwise the Logo caption says "Sign in to add a logo".
- **The Contests library**: a Show select (Contests / Seasons) beside Sort
  in Yours, Saved and Community. Signed out with seasons on the device,
  Yours alone opens on Seasons (its contests are a sign-in prompt) until the
  fan picks; Saved and Community open on Contests. A pick applies to all
  three. Seasons are `SeasonsPlace` with one
  `SeasonCard` each: Yours lists the account's and the device's seasons
  (`useAllMySeasons`), Saved and Community page through the API
  (`usePublicSeasonsQuery`, `useSavedSeasonsQuery`, keys under `['public',
  …]` and `['user', 'saved-seasons']`, so blocking refreshes them). Your
  card: Open, Show its contests, ⋯ (Copy link and Share when public, Share
  image, Delete). Someone's: their profile, like and save, **Make it
  yours**, Show its contests (each opens on its own, like any public
  contest: `ContestLoadFlow` opens a season contest in its season only
  when it's the fan's own), ⋯ (Copy link, Share, Share image, Report).
  The Yours / Contests view's season card says Public or Private and
  "Based on <season> by @<user>".
- **Make it yours** (`CopySeasonDialog`, `copyPublicSeason`, pure
  `planSeasonCopy` in `seasonCopy.ts`, tested): **Start fresh** (default)
  or **Keep their results**. The app reads their season and contests and
  writes a device season of yours (new ids, private, logos dropped since
  they're the source owner's uploads, `basedOn`); signed in it uploads at
  once (`uploadDeviceSeasons`, the server checks `basedOn` and fills its
  name and username), signed out it stays on the device. Start fresh drops
  every simulation and turns national final winners back into stand-ins
  (official → edition → made up, `standInEntries`); other choices stay.
  Counts toward the 50 seasons and the 200 contests a day.
- **Share links** `?season=<id>` (`SeasonShareModal`: the card over the
  hub), web-only until a store build (`WEB_ONLY_SHARE_PARAM_KEYS`,
  docs/native-apps.md §12).
- **The season share image** (`SeasonShareImageModal`, header ⋯ and card
  ⋯): "My <main contest>", every country of the main contest with its flag
  and entry in its order, withdrawn left out (`graphics/templates/season.ts`,
  tested): a scoreboard of provided rows with `showSongs`, no points or
  places, `fit: 'auto'`; the songs come in as `providedSongs`
  (`DesignDataProvider`).
- **Reports** take `season`; moderation removes one with all its contests.
  Account deletion: seasons' likes and saves, and the user's own of others'.
- Tests: backend `seasons.public.spec.ts` (mocked models), `season-rules`
  (`canReadSeason`), reports and moderation specs; a smoke run against a
  local mongod (create, make public, Community, anonymous reads of a
  national final, likes/saves without moving `updatedAt`, a copy's
  `basedOn`, report, back to private); frontend `seasonCopy.test.ts`,
  `graphics/templates/season.test.ts`.

## 11. Not yet

- Percentage splits (MGP 60/40, UMK 75/25) are approximated by scaling the
  one televote ballot, not computed as weighted results; a domestic jury of
  several people is one jury ballot. Proportional televotes (points by vote
  share) become ranked ballots.
- Juries that gave 2, 4, 6, 8, 10, 12 (UMK, LSC) get the Eurovision scale
  in the seed, the closest one; MGP's 1, 2, 4, 6, 8, 10, 12 is the seed's
  `melodifestivalen` scale.
- Phase 5: lineup update notices, a winner's strength in the odds, the
  Calendar link, real results.
- `?season=` links open the website, not the apps, until a store build
  moves `season` into `SHARE_PARAM_KEYS` (and the two app link files).
- Seasons aren't in profile content or the following feed.
- A copy made signed out of a season that turns private before the fan
  signs in can't upload (`basedOn` 404); it stays on the device.
- Open in the graphics editor from the season image keeps the rows but not
  their songs (manual rows have none).
- Suggested (not yet official) lineups aren't a starting point (the agreed
  mock dropped them). An official lineup still being announced starts with
  the entries known so far; the rest aren't made up (the library has no
  total).
- Contest entries have no colour picker (colours come from the flag).
- The Start over line shows in the hub whenever the national final has a
  winner (the hub is where a new run starts), not on the board during the
  new run.
- A finished final's tile moves to the finished group of the row, so its
  crossfade can play out of view.
- German, French and Italian keep "Heat" (the fans' loanword) in stage and
  format names.
- Bulk Quick result opens each final in turn behind the board (each switch
  applies that contest's theme); it isn't run off-screen.
- Switching contests isn't measured for flashes in the kept-mounted hub.
- The conflict dialog, sign-in upload of older device seasons and Save to
  my entries are covered by unit tests only; public seasons, copies (signed
  in and out), likes, saves, the share link and the share image were run in
  the browser against a local backend. German and Greek were checked at
  390px (header line, tiles, board tabs); the other locales weren't.
