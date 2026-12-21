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
  only `POST/DELETE /seasons/:id/national-finals` change them.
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
| `POST /seasons/:id/national-finals` | `{ countryCode, contest }`: a new private contest in the season |
| `DELETE /seasons/:id/national-finals/:contestId` | deletes it; the country keeps its selection ("Not set up") |
| `DELETE /seasons/:id?keepMain=true` | deletes all its contests; `keepMain` leaves the main contest as a regular one |

- Contests are created and deleted through `ContestsService` (`create(userId,
  dto, seasonLink)`, `deleteContest`), so the snapshot codec, size limits
  and the 200-a-day limit apply unchanged (a new national final counts, an
  update doesn't).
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
- Tests: `season-rules.spec.ts`, `seasons.service.spec.ts`,
  `season-contests.spec.ts`, `national-finals-excluded.spec.ts`; a smoke
  run on a throwaway local mongod is the recipe in the memory notes.

## 3. Saving and sync (frontend `src/seasons/`)

No Save button and no "Unsaved changes" inside a season: the contest card
says "Saved 14:05, in the <season>" (or "Saved on this device…", "Changed
on another device"); ⋯ has **Save a copy outside the season**.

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
- **A finished main contest keeps its result**: changed entries show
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
  preset or an image link: no uploads (`FlagPicker` `tabs`).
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

One dialog (mock 02 §4 variant A): the country (only countries of the main
contest without a national final in this season), then where to start, in
this order:

1. **The library's official lineup** of that country and year
   (`fromOfficialLineup`): "Official lineup, 18 entries, by @x" ("… known so
   far" while still being announced). Missing it, the row says "No official
   lineup for <country> yet" and the generic formats are picked.
2. **The official format with made-up entries** (last year's official
   lineup, `officialFormatWithMadeUpEntries`): its stages, qualification,
   voters and points, every entry replaced by a made-up one (codes remapped
   everywhere, seeded). Shown only when last year has one. Tests:
   `officialFormat.test.ts`.
3. **A generic format** (`FORMATS`, `nationalFinalFromFormat`), revealing the
   four and a name field:

   | Format | Stages |
   |---|---|
   | One final | a final of 10 |
   | Semis and a final | 2 × 8, 5 each → a final of 10 |
   | Heats and a final | 3 × 8, 3 each → a final of 9 |
   | Heats, second chance and a final | 5 × 6: places 1–2 to the final, 3–4 to the second chance; 4 of its 10 → a final of 14 |

4. **From scratch**: one empty final with the default voters.

Defaults for 3 and 4: entries made up from the country's name pools
(`makeUpEntrySong`, seeded), with the country's flag; voters are 8
jury-only countries of the main contest (never the country itself) and the
country's own televote, one ballot on the jury points × 4
(`defaultNationalFinalVoters`, `voterChannels`, a stage points override);
each stage gives at most one mark fewer than it has entries (a heat of 6
gives 12, 10, 8, 7, 6), so the stage setup never warns; the main contest's
theme and jury points. Stage names come in the fan's language. Every number
is editable afterwards. Tests: `nationalFinalFormats.test.ts` (each format
started from its setup and run to a winner by Quick result).

Create adds it to the season (`addNationalFinal`: the account's when signed
in, the device's otherwise) and opens it, its tile selected.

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
- **Header line and row** (`SeasonSection`): logo, name, one fact (fitted:
  the fact moves under the name rather than cutting it), ⋯ Edit details /
  Countries / Delete the season; then the Calendar row's scroller with
  Countries, the main contest's tile, national finals (in progress, not set
  up, finished, withdrawn), the dashed + National final. A tile tap saves
  and switches with no dialog. An empty row says "Add national finals in
  any order. Every country already has a song."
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
  public season offers Copy link.
- **The Contests library**: a Show select (Contests / Seasons) beside Sort
  in Yours, Saved and Community. Seasons are `SeasonsPlace` with one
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

- Phase 5: lineup update notices, a winner's strength in the odds, the
  Calendar link, real results.
- `?season=` links open the website, not the apps, until a store build
  moves `season` into `SHARE_PARAM_KEYS` (and the two app link files).
- Seasons aren't in profile content or the following feed.
- Signed out, Yours shows the sign-in prompt, so device seasons are reached
  through the picker's quick select (and Yours → Seasons once signed in).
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
- The countries board's phone layout keeps one visible action per row
  (the rest in ⋯ below 576px).
- Switching contests isn't measured for flashes in the kept-mounted hub.
- The conflict dialog, sign-in upload of older device seasons and Save to
  my entries are covered by unit tests only; public seasons, copies (signed
  in and out), likes, saves, the share link and the share image were run in
  the browser against a local backend. German and Greek were checked at
  390px (header line, tiles, board tabs); the other locales weren't.
