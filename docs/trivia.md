# Trivia

Eurovision trivia made from the data, never written by hand: **Guess the entry**, a daily puzzle with a streak, and later the **Quiz**, rounds of generated questions. The plan, the decisions and the phases are in `.scratch/trivia/spec.md`; the approved look is `.impeccable/mocks/trivia.html`.

Built: the data, the daily puzzle's engine and schedule, the screens and the account sync (§7–8). The Quiz is the second release.

## 1. What it may use

Only facts about the entries and the shows: country, artist, song, running order, places, points, who gave which points, host city and country, slogan, dates. No other people (presenters, writers, juries, spokespersons), lyrics or videos, for the reasons in `docs/entry-songs.md` §1.

Two of the dataset's fields are left out on purpose:

- **BPM and key.** Spot checks found half- and double-time readings on famous ballads (Amar pelos dois 172 BPM, Arcade 143, Rise Like a Phoenix 164). A tempo clue would mislead exactly where fans would notice.
- **Logos.** They print the city and the year (from 2002 the slogan too), so a "which year is this logo" question answers itself, and they are the EBU's artwork.

## 2. The data (`public/data/trivia/esc-trivia.json`)

`yarn import:trivia <dataset>/data` (`scripts/import-trivia.mjs`) reads the [Unofficial Eurovision Song Contest Dataset](https://github.com/EurovisionAPI/dataset), the same download as `yarn import:history` and `yarn import:songs`, and writes one file for every edition since 1956. After a rerun that changed it, bump `TRIVIA_DATA_VERSION` in `src/trivia/triviaData.ts`.

Size on 2026-12-01: 71 editions, 1,830 entries, 365 KB (72 KB gzipped).

```jsonc
{
  "series": "esc",
  "years": [                               // oldest first
    {"year":2023,"host":"GB","onBehalfOf":"UA","city":"Liverpool","slogan":"United By Music",
     "date":"2023-05-13",                  // the final's
     "rounds":[{"stage":"SF1","date":"2023-05-09","slots":15}, …, {"stage":"GF",…,"slots":26}]},
    {"year":2020,"host":"NL","city":"Rotterdam","slogan":"Open Up","cancelled":true},
    …
  ],
  "entries": [                             // by year, then id
    {"id":"2019-NO","year":2019,"code":"NO","artist":"KEiiNO","song":"Spirit In The Sky",
     "semi":{"stage":"SF2","running":15,"place":7,"points":210,"jury":40,"televote":170,"qualified":true},
     "final":{"running":15,"place":6,"points":331,"jury":40,"televote":291,
              "top":{"points":12,"televote":["AU","DE","DK","GB","IE","IS","NL","SE"]}}},
    …
  ]
}
```

- **`id`** is `<year>-<code>`. In 1956 every country sang twice; the second song in running order is `<year>-<code>-2`.
- **`final` / `semi`**: the entry's running slot, place and points in each round it sang. `jury` / `televote` where the round had both. `semi.qualified` means it reached the final or was disqualified before it (the Netherlands, 2024, which also gets `disqualified: true`). Entries out in a semi-final have no `final`; 2020's entries have neither.
- **`final.top`**, its top marks: the best single score any country gave it, and who gave it. `points` is 12 whenever it got a 12 (from any channel); otherwise its best score. Before 2016 the givers are in `from`; from 2016 in `jury` and `televote`, the two channels apart. Missing when it got no points at all. Before 1975 the scores follow that year's own system, so they aren't 12-point ballots.
- **`slots`**: a round's last running slot. Slots can skip a number (the Netherlands' empty 5th in the 2024 final), so it's "of 26" there with 25 songs.
- **Places** are the real ones. In 1956 only the winner is placed (no points either). Before 2008 entries level on points share a place; 1969 has four winners.
- **Codes** are the app's: the dataset's `WLD` (the Rest of the World, a voter since 2023) is `WW`. Yugoslavia (`YU`), Serbia and Montenegro (`CS`) and Morocco (`MA`) appear as they were.
- **Text** goes through the same cleaning as the lineups' songs (`cleanEntryText`). Two dataset slips are fixed in the script: Tallin → Tallinn (2002) and Join Us → #JoinUs (2014's slogan).

**Checks while writing.** The script stops on the first failure, naming the round and the entry: two entries in one running slot; points that don't add up to the votes (each channel, and jury + televote = total); a ballot since 1975 that isn't 12, 10, 8 … 1 to ten different entries, or a vote for itself; an entry placed above one with more points; an edition with no winner.

**Tests** (`src/trivia/triviaData.test.ts`):

- every edition from 1956 to 2026 is there, 2020 cancelled, every final dated;
- ids are unique, and only 1956 has second songs;
- every entrant has a region (§3), and every entrant, voter and host has a flag in `public/flags`;
- the text is clean;
- per edition: one winner (four in 1969), places follow the points, slots in range;
- from 2004, the same slots, places, points and qualifiers as the history files (`docs/edition-history.md`), and the same top marks as their ballots;
- from 2004, the same artists and songs as the lineup files.

## 3. Regions (`src/trivia/regions.ts`)

One per country that ever sang, the daily puzzle's second clue and what a guess's Country mark compares. Fans' blocs more than strict geography:

| Region | Codes |
| --- | --- |
| The Nordics | DK FI IS NO SE |
| The Baltics | EE LT LV |
| The British Isles | GB IE |
| Western Europe | BE FR LU MC NL |
| German-speaking Europe | AT CH DE |
| Southern Europe | AD ES IT MT PT SM |
| The Eastern Mediterranean | CY GR IL TR |
| The Balkans | AL BA BG CS HR ME MK RO RS SI YU |
| Eastern Europe | BY CZ HU MD PL RU SK UA |
| The Caucasus | AM AZ GE |
| Beyond Europe | AU MA |

A country that debuts needs a row here first: the test fails on a code without a region, and on a region member that never sang.

## 4. Loading (`src/trivia/triviaData.ts`)

`loadTriviaData()` fetches the file once per session (`cache: 'force-cache'`, the version in the URL) and resolves a `TriviaIndex`: the entries, `byId`, `byYear` and `editions`. The types, `indexTriviaData` and the helpers live in `triviaIndex.ts`, which imports nothing from the app, so scripts and tests use it too: `finalistsOf(index, year)` (best place first), `winnersOf(index, year)`, `slotsOf(edition, stage)`.

- **Apps:** the file is in the bundle, so it loads offline from the first launch, and a live update ships a new one.
- **Website:** after a load it keeps a copy in IndexedDB (`appAssets`, key `trivia:esc`, rewritten when the version changes). Offline, a failed fetch falls back to that copy, whatever its version.

## 5. The daily schedule (`public/data/trivia/daily.json`)

Three puzzles a day, one per level, the same for everyone, written ahead by a script rather than worked out on the device, so that a new edition or a data fix never changes a puzzle people already played.

```jsonc
{
  "start": "2026-12-20",                  // puzzle #1's day (the launch day)
  "levels": {
    "easy":   ["2011-IT", "2025-AL", …],   // entry ids, a week per line
    "medium": [ … ],
    "hard":   [ … ]
  }
}
```

- **The day** is the player's local calendar day; the puzzle number counts days from `start` (`src/trivia/daily/dates.ts`, arithmetic on `YYYY-MM-DD` keys in UTC so daylight saving never shifts a day). Before `start` there's no puzzle.
- **The levels** (`pools.ts`, `levelOf`), named in the interface so players know what to expect. The pools don't overlap:

  | Level | Who | Pool (2026-12-20) |
  | --- | --- | --- |
  | Easy | the top 10 of a final since 2010 | 160 |
  | Medium | any other finalist since 2000 | 495 |
  | Hard | any finalist from 1975 to 1999 | 530 |

  Only entries with a place and points in a final since 1975 can be answers.
- **Each day's pick** (`extendSchedule`, `schedule.ts`), per level: an entry not used since the level's pool last ran out (and, when the pool starts over, not one of the last 30 days', `REST_DAYS`), not the previous day's country, and not a year from the last six days. The rules give way only when nothing else is left, near the end of a pool (under 2.5% of days for Easy). Seeded by the level and the day's number (`createRng`), so the same data and days always give the same result.
- **It only grows.** `yarn gen:trivia-daily` replays the days in the file (with the same resets) and adds days at the end, three years past the later of today and `start`. Run it after `yarn import:trivia`, or yearly; it never changes a day it has.
- **The lock** (`src/trivia/daily/scheduleLock.ts`): `start`, the number of days written on the first run and a fingerprint of every level's. `schedule.test.ts` fails when they differ. Before launch, `yarn gen:trivia-daily --rebuild [--start YYYY-MM-DD]` writes the file and the lock from scratch; it refuses once puzzle #1's day has come, unless `--unreleased` says nobody has played it yet. Before the start day the card counts the days and the puzzle says when it starts.
- **Past the file's end** (an app bundle years old), `answerIdFor` picks from the level's pool with a seed of the day's number, so there's always a puzzle.
- Size: 1,096 days a level to 19 December 2029, about 40 KB. `TRIVIA_DATA_VERSION` (in the file URLs) must be bumped whenever `daily.json` or `esc-trivia.json` changes: the files are fetched with `force-cache`.

**Tests** (`src/trivia/daily/schedule.test.ts`): the lock; every level as long, three years ahead; per level: answers from its own pool with all six clues, no country two days in a row, a year twice in a week on under 2.5% of days, the whole pool used once before anything repeats, no answer back within 30 days; no answer shared between levels on a day; extending keeps every day and is repeatable; an answer past the end; the levels split every final entry since 1975.

## 6. The daily engine (`src/trivia/daily/`)

Pure functions, no screens; the interface words everything.

- **The clues** (`clues.ts`, `cluesFor(index, entry)`): six, in order, built to narrow fast, so a casual fan gets there and a fan who knows it scores high. After the third most players pick among a few countries; the last names the country, so nearly everyone solves it.
  1. `eraRegion`: the decade and the region ("The 2010s, the Nordics").
  2. `result`: place and points, `shared` when another entry had the same place (before 2008).
  3. `yearCity`: the year and the host city.
  4. `title`: the song title's shape (`titleShape`): each word's first letter, the other letters blanked, punctuation kept ("R___ L___ a P______"). Drawn as letters and short lines; screen readers hear each word's letter and length.
  5. `initials`: the artist's, as written ("E. d. F.", "R. & K.").
  6. `country`: the flag and the name.
  
  The top marks and the running slot moved to the result screen (they meant little as clues). Null for an entry that can't be an answer.
- **What still fits** (`stillFits(index, pool, clues, shown, guessed)`): the level's entries that the open clues allow, by what a fan can check against a list: decade and region, year, country. The result, title and initials aren't matched (that would hand over the answer); they're for the player to weigh. Guessed entries drop out; the answer is always in it until guessed. It opens only from clue 5 on Medium and Hard, clue 3 on Easy (`STILL_FITS_FROM_CLUE`): a safety net for the last guesses, not a shortcut to the high scores. Before that the link's place says when it opens.
- **How close a guess was** (`compare.ts`, `markGuess(guess, answer)`): three marks, each `hit`, `near` or `miss`. Country: the same country, or `near` for the same region. Year: `near` within 5 years, with `earlier` / `later` for where the answer is. Place: `near` within 3 places, with `higher` / `lower`; a guess with no place in a final (out in a semi-final, 1956, 2020) puts the answer `higher`.
- **The game** (`game.ts`): a guess is an entry id, or null for a skip. `dailyGameState(guesses, answerId)` gives what counts: solved, finished, misses, clues open (one, plus one per miss; all six once finished), points at stake (12, 10, 8, 7, 6, 5) and the points (0 after six misses). Guesses after the answer or a sixth miss don't count; `addGuess` takes no entry twice. `applyGuess(progress, puzzle, level, answerId, guess)` (`play.ts`) puts one into the progress.
- **The shared text** (`share.ts`): a row per guess of three hearts, country, year, place: 💚 right, 💛 close, 🖤 off, ⬜⬜⬜ for a skip, no names or flags. `buildShareText(title, rows)` puts the translated title ("DouzePoints #3 Easy: 8 points") first and `https://douzepoints.app/?daily=1` last.
- **Progress** (`progress.ts`): `results`, `<puzzle>:<level>` → points (0 for a miss), and `current`, each level's latest game (its guesses, and its points once finished). Streaks and stats are worked out from the results, never stored:
  - `streakOf(results, today)`: days in a row with at least one finished puzzle, solved or not, up to today, or up to yesterday while today isn't played: a streak breaks only once a whole day passes without one.
  - `bestStreakOf`, `statsOf(results, level?)` (played, solved, puzzles per score), `resultOf`.
  - `mergeProgress(a, b)` joins this device's copy and the account's: every finished puzzle from either (the better score when both have one, a finished game in either copy included) and each level's latest game (the finished copy, else the longer one, since guesses only grow). Nothing is ever lost.
  - The store's persisted copy is version 3 (2: three levels, an earlier copy starts over; 3: lost road tiles put back, §7).

**Tests:** `daily.test.ts` (days across clock changes and leap days, Denmark 2013's six clues, title shapes, shared places, initials, what still fits, every mark and its edges, every guess number's points, skips, the shared rows), `progress.test.ts` (streaks across levels with an unplayed today, a gap, a nul-points day; best streak; stats per level; two devices; road tiles put back from kept guesses), `play.test.ts` (guesses per level, the road and boards kept when a puzzle ends, search, country names) and `progressSync.test.ts` (two devices syncing through an account that replaces its copy whole); the year boards' engine has `boards/board.test.ts` (§9).

## 7. Saving the progress (`SyncTriviaProgress`)

Progress (`results` and `current`, §6; `boards`, §9; `road`, §10) lives in `useTriviaStore` (`trivia-storage`, this device) and, signed in, in a section of its own in the account's preferences: `preferences.trivia` (the backend's `UpdatePreferencesDto.trivia`, replaced as a whole like any section; an older backend drops it and the device copy keeps working: deploy the backend first).

Unlike the settings it isn't "the account wins" (`SyncUserPreferences`), because a puzzle played offline or on another device must never be lost. Every sync is one round of `syncTriviaProgress` (`src/trivia/progressSync.ts`): **fetch** the account's copy (always from the server, never the cached or IndexedDB-restored query), **merge** it into the device's (`mergeProgress`: every day, row and tile from either, the better score, the longer game), and **send** the result only if the account lacks something (`progressKey` compares). Because the section is replaced whole, it is always read just before it's written, so a device never overwrites what another saved since it last looked. Rounds run one at a time (`serialized`).

- **When:** on login and at launch with a session; after a change (one-second debounce); when the puzzle screen opens; when the page returns to the foreground (at most every 30 s); on reconnect. A failed round retries at the next of these.
- A cached copy of the preferences that arrives another way (restored at launch, a refetch) is merged in too, never trusted for a save.
- Nothing is written while neither copy holds any progress.
- Signed out, nothing leaves the device. Signing out keeps the progress on the device.
- **The 2026-12-23 repair:** until then `applyGuess` dropped `boards` and `road` whenever a daily puzzle finished, and the sync only merged at login (and from the possibly days-old IndexedDB copy), so the road reset to stage 1 and devices drifted apart. Store version 3 puts back the road tiles from the guesses kept on the device (`withKeptRoadTiles`, `roadGuesses`); the rest comes back from whichever device or account copy still has it on its next sync.

Privacy: the results are new account data. The privacy policy and `docs/store-submission.md` (App Store "Gameplay Content", Play's "Other user-generated content") name it.

## 8. The screens (`src/trivia/components/`, mock `.impeccable/mocks/trivia.html`, rules in DESIGN.md "Trivia")

- **`TriviaCard`**: in the Calendar row after the Calendar tile (alone when the calendar row is switched off). States from `useDailyCardState`: nothing done today (12 to win, or "Keep your N days going" with a streak), some done ("1 of 3 done", today's points so far), all three done (the total in the douze colours, the streak; once the road is started, "Road: 27 of 1,185" instead, and the card opens the road), before the start (days to go). It loads only `daily.json` (13 KB); `TriviaHost` loads the modal and the 365 KB data on the first opening.
- **`DailyModal`** (`FramedModal`, full screen on phones), with three tabs: **Today** (the daily puzzles), **Road** (§10) and **Years** (§9). A puzzle is `PuzzlePlay` (shared by the daily and the road): the board of guesses on top and the sheet under it (the left column from `2cols`). `useDailyPuzzle` loads the data and schedule, takes the player's local day (`useDailyDay`: rolls over at midnight, and when the page returns to the foreground) and plays it with `dailyGameState`.
  - `DailyBoard` + `GuessMarks`: guesses as `TriviaRow`s (the theme's jury row via `useBoardRowLook`; `BoardCap` got a `tone` for the douze and "out" colours) with three marks and the song under them.
  - `ClueWindow` + `PointsStrip`: the open clue, and the theme's points strip with each chip's clue name. Tapping an open chip rereads that clue.
  - `GuessSearch`: `searchEntries` (words start-matched across country, artist, song and year, accents ignored, newest first, 30 at most); results never show a place or points, and a query of numbers alone never matches the year (`isNumbersOnlyQuery`: "1991" would list the whole final and let anyone guess by elimination; it still finds a song like "1944", and "denmark 2013" still narrows), so the field says to add a country, artist or song.
  - `DailyResult`: how it ended, the answer's row, what the clues would have said, Share (`shareText`: share sheet in the apps and on phones' browsers, copy on desktop), Replay this final (2004 on: `useReplayRealShow().replay(undefined, year)`), the streak and the countdown to the next puzzle.
  - `TriviaDialogs`: How it works and Your stats (the streak, best, played, solved and a scoreboard of days per score).
- **Link:** `?daily=1` (in the shared text) opens the puzzle (`openShareLink`); web-only until a store build adds it to the AASA file and AndroidManifest.xml.
- **Haptics:** a pick is `selection`; solving is `douzeHit` (10 or 12 points) or `success`; nul points is `nulPoints`.
- **Levels in the puzzle:** Easy, Medium and Hard are a switch at the top of Today's board (`SegmentedTabs`; a done level shows its points), with a line naming the level ("Medium: any finalist since 2000"). The card opens on the first level not finished today. A finished level offers "Play <next level>" while one is left, then "Play the road" (§10).
- **Still fits:** from its clue (5, or 3 on Easy; before that "Still fits opens at clue 5"), a link beside the points at stake ("11 entries still fit") opens `StillFitsDialog`, the `stillFits` list as board rows with the song; tapping one guesses it.
- **Trying other days:** in development, `?triviaDay=2026-12-23` makes that the puzzle's "today" (`useDailyDay`; ignored in production). To start over, remove `trivia-storage` from localStorage.
- **Text:** `trivia.*` in the 9 message files. Country names stay English like the board's; ordinals through `board.placeLabel` (`selectordinal` where the language has them); the weekday and date are formatted in UTC from the day key.

## 9. Complete the scoreboard (`src/trivia/boards/`, the Years tab)

The play-as-much-as-you-like mode, in place of practice puzzles: every final since 1975 (51 boards, 1,185 rows, no 2020) as a scoreboard whose places and points are shown and whose countries are hidden. Fans fill it row by row. Knowing the year makes it far easier than the daily, and the map gives a visible goal.

- **Engine** (`board.ts`): `boardYears` (newest first), `boardRows` (by place, shared places in running order), `rowCluesFor` (region, running order "Sang 18th of 26", title shape, initials, artist, song: one more per miss), `rowCandidates` (that final's countries not yet placed), `rowGameState` (the daily's `dailyGameState`: 12/10/8/7/6/5, nul points after six misses, skips count as misses), `boardProgressOf` (rows done, found, points, best = rows × 12, complete) and `nextOpenRow`.
- **Saved:** a finished row is `progress.boards[entryId] = points` (0 when missed; the row is then filled anyway), in the same `DailyProgress` that syncs (§7); `mergeProgress` keeps the better score per row and `progressKey` counts them. Rows in progress are `boardGuesses` in the store (this device). They don't count for the streak or the daily stats.
- **Screens:** `YearsView` (loads the index) shows `YearsMap` (decades, a tile per final with the host heart from `getHostingCountryLogo`, the year, the host city or "N of M", a progress line; a finished board shows its points and a tick) or `YearBoard`: the rows as dashed "?" pills with their points, filled as `TriviaRow`s (tone "out" for a missed one), and the sheet with the row's question ("Who finished 1st with 281 points?"), the clue window, the points strip with the row clues' names, the misses ("Not:", a ring when the region was right), Skip and the candidates as a grid of country buttons. A found or missed row moves on to the next open one with a line saying how it went. A complete board shows its total, Replay this final (2004 on) and All years.
- **Haptics** as in the daily (a pick is `selection`, a 10 or 12 is `douzeHit`).

## 10. The road to douze points (`src/trivia/road/`, the Road tab; mock `.impeccable/mocks/trivia-road.html`, plan `.scratch/trivia/road.md`)

Every Guess the entry puzzle on one road, easiest first, for players who want more than three a day and a long goal: 1,185 tiles in ten chapters named after the scoring ladder ("1 point" … "8 points", "10 points", "12 points"), each in six stages of about 20.

- **The order** (`road.ts`, `yarn gen:trivia-road` → `public/data/trivia/road.json`, 13 KB): every daily candidate (§5) sorted by `roadDifficulty` = era tier (2016 on 0, 2010–15 1, 2000s 2, 1990s 3, 1975–89 4) + place tier (winner 0, 2nd–5th 1, 6th–10th 2, 11th–18th 3, 19th on 4), then place, then newest; cut into ten equal chapters and those into stages (`layRoad`); each stage shuffled with a seed from its ids (`shuffleStage`) so it doesn't read as a sorted list. The first chapter averages 3.8th place and 2018; the last, 19.7th and 1988. Each chapter has a hand-written line (`trivia.road.chapters.c1`–`c10`) saying what's in it: rewrite them if the road is ever laid again.
- **Append-only:** a rerun keeps every stage and adds candidates not on the road (a new contest's) as a stage of their year (`extendRoad`, `bonus` in the file), shown open above the chapters. `--rebuild` lays it again from scratch and rewrites the lock (`roadLock.ts`: tile count and `roadFingerprint`), before release only: a finished stage must never change under a player.
- **State** (`roadStateOf`): finished tiles are `progress.road[entryId] = points` (0 for a miss), synced and merged like the boards (§7, §9). The first stage is open; each next one opens when three in four of the one before are finished (`openAtOf`: 15 of 20; a miss counts, since the last clue is the country and the gate is about pace); year stages are always open. The next tile is the first unfinished one in an open stage (year stages first); a chapter is reached when the next chapter's first stage opens (the last chapter: 15 of its last stage). Not part of the streak or the daily stats.
- **Playing a tile** (`RoadView` → `RoadPuzzle` on `PuzzlePlay`): the daily's six clues, marks and points; "still fits" lists from every candidate and opens at clue 3 in the first three chapters, then clue 5 (`roadStillFitsFrom`). A tile's guesses stay on the device after it's finished (`roadGuesses`), to show it again; on another device a finished tile is rebuilt from its points (skips, then the answer). The result has **Next puzzle** (`nextTileAfter`: the rest of the stage first), Road, Replay this final (2004 on) and a line with the stage's count and when the next stage opens. There's no share text: the road isn't the same for everyone's day.
- **The map** (`RoadMap`): a sticky "N of 1,185 puzzles" with the points and a bar; on phones a pinned line for the current chapter, on wider screens the ladder (12 points at the top, 1 point at the bottom, the current chapter barred) picking which chapter's road shows. The chapter's header (the points strip's chip carrying its points, its line, its count), then its stages: open stages draw every tile, the first closed stage its header with one lock and the outline of three tiles, the rest of the chapter one line ("3 more stages, 59 puzzles"); other chapters are folded rows on phones. Tiles are diamonds standing as blocks (`RoadTile`: the board rows' corners, a face over the same colour darker 8px lower; it lifts on hover and presses down on tap) on a zig-zag (`OFFSETS`, 46 px steps) with a dotted trail, the travelled part in the accent: open = the surface with its number, next = the accent with a play mark, done = the points won in the board's points-box colours (douze colours for 12, the out colours for 0). It opens scrolled to the next tile.
- **The award:** a chapter reached since the map was last seen (`roadAwarded` in the store) shows in full above the next one, its chip filling with the douze colours (`dp-road-award`, a `douzeHit` haptic); the tile just finished drops into place (`roadLanded`, `dp-road-drop`). Both are off under reduced motion.

## 11. After a contest

1. `yarn import:trivia <dataset>/data`, then bump `TRIVIA_DATA_VERSION`.
2. A debuting country: add it to a region (§3) and check its flag exists.
3. `yarn gen:trivia-daily` to extend the schedule (the new entries join the pools for days not written yet).
4. `yarn gen:trivia-road` to add the new entries to the road as a stage of their year.
5. Bump `TRIVIA_DATA_VERSION` (every changed file is fetched again), then `npx vitest run src/trivia`.
