# Voting data

Voting data is eurovision.tv's per-country table: for one voting country on one stage, every juror's ranking, the jury's rank and points, and the televote's rank and points. The app saves only each country's points ballot, so everything else in the table is **worked out from the saved ballots each time it's shown**. Nothing in it is saved except the jury size, and only when it isn't the default.

Spec and decisions: `.scratch/voting-data/spec.md` (grilled with the owner on 2026-12-24). Design mock: `.impeccable/mocks/voting-data.html`.

## 1. Why it's worked out, not drawn

The engine (`votesPredefinition.ts`) draws **one** jury ranking per country. Its header explains why: averaging several juror draws made juries agree too much and produced nul points that real juries don't hand out. Drawing jurors in the engine would break that calibration and the golden tests.

So the engine stays as it is, and the jurors are added afterwards, for display only. They are made to agree exactly with the ballot that's already on the board.

Storing the same data would cost about 6.9 kB per contest after Brotli for 5 jurors and the televote's full rankings. That roughly doubles a contest's ~7 kB on Atlas. Working it out costs nothing.

## 2. The module

Everything is in `src/state/scoreboard/votingData.ts`. It's pure: no store access.

- `buildVoterVotingData({ stage, votes, voterCode, jurySize, realShow })` gives one voter's table: per song it could vote for, in running order, each juror's place and each channel's rank and points. It also gives the layout and each channel's state (§5).
- `createVotingDataCache()` memoizes for the tab. Each channel's stage points are counted once per ballots object. Each table is built once per stage, voter, jury size and ballots object.
- `defaultJurySize(contestType, contestYear)` and `clampJurySize(value)` implement §6.
- `boardBallots` / `boardPoints` moved to `state/scoreboard/boardBallots.ts`, and the stats' `topPointsData.ts` re-exports them. A channel whose ballots don't add up to the board has no country rankings.

### Steps

1. **Ranked songs** (`rankedSongs`): the songs a ballot gives points to, best first. With several points to one entry, a song's points are added up. Ties go to the higher single award, then to the order on the ballot. This works for any points system.
2. **The rest of a full ranking** (`drawTail`): the places below the ballot.
   - Every other candidate is given the quality `q = ln(1 + P)`, where `P` is the song's points in that channel from all the stage's ballots.
   - The candidates are then drawn in Plackett–Luce order by `TAIL_LEAN · q + Gumbel`.
   - On a combined stage with halves, the stored `rankingRest` is used instead (`docs/combined-voting.md`).
3. **Jurors** (`drawJurors`):
   - Each juror is a noisy copy of the jury's full ranking `B`: the songs sorted by `−JUROR_AGREEMENT · ln(1 + place in B) + Gumbel`. The log means jurors agree near the top and much less below it.
   - The jurors are combined with the EBU's exponential weight, `w(P) = 12·e^(−0.0994·(P−1))`, as used since 2018. The constant isn't published; this is the commonly quoted fit. Ties go to the better place in `B`.
   - Then comes the **repair**. While the combined top doesn't equal the target, take the first wrong place `p` and the song `s` that belongs there. Pick a juror (seeded) who has an unsettled song above `s`, and swap `s` with the nearest unsettled song above it.
   - It always ends:
     - songs above `p` never move;
     - each swap raises `s` in one juror;
     - when no juror has an unsettled song above `s`, `s` leads the unsettled songs on score, or wins the tie, since it's ahead in `B`.
   - It's capped anyway at 20 × jurors × songs swaps. If the cap is hit, it redraws with doubled agreement, up to 3 times, and then every juror copies `B`, which is always consistent.
   - The target is the ballot's ranked songs. On a combined stage with halves, it's the whole jury ranking, because ranks added used every place.
4. **Televote**: the ballot's ranked songs, then the tail. No jurors.

A table whose ballot has no ranked songs for a channel has nothing to show for that channel (§5).

### Randomness

Only `createRng` (mulberry32) from `allocationDraw/rng.ts` is used. Each draw is keyed:

```
votingData:v<VOTING_DATA_VERSION>:<stageId>:<voterCode>:<channel>:<tail | jurors:<size>>:<ranked songs>
```

- The same ballots always give the same table, on every device.
- Editing a voter's ballot gives it new draws.
- The tail's quality comes from the whole stage, so editing *another* voter's ballot can reorder this voter's lower places a little. That's accepted: the tables follow the votes.
- **There's no version pinning.** Bumping `VOTING_DATA_VERSION`, or changing the constants, changes every contest's tables. They're a view, and the points never change.

## 3. Calibration

`scripts/votingDataShape.ts` tunes both constants against MIRoVision's real juror ranks (github.com/amsterdam-music-lab/mirovision, MIT): every juror's rank for every song in the 2016–2022 finals. The CSV is a development input; a copy lives in `.scratch/voting-data/data/`. The header says how to run it: bundle with esbuild, because ts-node doesn't resolve the `@/` paths.

Results with 60 simulated 2026 finals (2,100 juries) against 240 real juries (2026-12-24):

| | real 2016–22 | `JUROR_AGREEMENT = 1.5` |
|---|---|---|
| Spearman between two jurors of a country | 0.540 | 0.548 |
| A juror's first place is the jury's 12 | 47.4% | 46.8% |
| A juror ranks the jury's 12 outside their top ten | 1.4% | 0.0% |

- A linear place term couldn't match both of the first two: it gave either agreeing jurors or the right share of 12s, not both. Hence the log.
- The repair keeps a juror from burying the 12, so the last row stays a little below reality.
- `TAIL_LEAN = 0.35`: in real juries, places 11+ follow the stage's jury points with a Spearman of 0.314, and so do the simulated ones (0.314). The televote uses the same lean, because there are no real televote rankings to tune on.

## 4. Layouts

`layoutFor(votingMode, votes)`:

- **split** (Jury and televote): jurors, then jury rank and points, then televote rank and points.
- **jury** / **televote**: one channel.
- **halves** (combined with `fromHalves`): jurors and the jury half's rank, the televote half's rank, then the combined ballot's points.
- **combined** (combined without halves: set directly, the 2009–2015 replays, old contests): the ballot's rank and points only.

## 5. Channel states

Each channel the layout shows has one of four states:

- `ok`: the channel's rankings are shown.
- `noRankings`: the channel's ballots don't add up to the board (`boardBallots`). Examples are the televote typed in during the final reveal, or Totals mode's best-fit ballots. The tab says "The televote was entered as totals, so it has no country rankings."
- `noBallot`: the voter should vote here and has no ballot.
- `notVoting`: the voter doesn't vote in this channel, by `isVoterInChannel` and the stage's effective voter channels. An example is the Rest of the World's jury.
  - A ballot always counts, even from a voter the defaults leave out.
  - With halves, a half is `notVoting` when the voter has a combined ballot without it, meaning it voted with one half.

**Real shows** (`realShow`, What if… included): only the ranks that earned points are filled, every other rank is null, and there are no jurors. The history files have no juror rankings. Importing them from MIRoVision and Wikipedia is a planned follow-up (`.scratch/voting-data-real/`).

## 6. Jury size

- **Range:** 1–10 (Juror A–J).
- **Default:** 7 for an ESC contest of 2026 or later (the EBU went from 5 to 7 jurors for 2026), else 5.
- **Where it lives.** It's the countries store's `jurySize`, persisted with the store. `undefined` means the default (`useJurySize()` gives the effective size). `pickJurySize()` stores the year's default as `undefined`. The pure rules are in `state/scoreboard/jurySize.ts`, so the store doesn't import the rest of the module.
- **Saved** as `setup.jurySize`, only when one was picked. `applyContestSnapshotToStores` reads it with `clampJurySize`, so a missing or invalid value gives the default, and the previous contest's size never stays.
- **A new edition resets it** (`updateCountriesForYear`). Next year keeps it: the year moves in place, so a contest on the default goes from 5 to 7 jurors at 2026, and a picked size stays.
- **Copies keep it**, because they copy the snapshot's setup: Save a copy, Make it yours, season copies.
- **It's part of the setup fingerprint**, so changing it marks the open contest unsaved (`useContestDirtyState` watches it).
- **No backend change.** `setup` is free-form JSON inside the snapshot blob. An older app bundle ignores the field, and re-saving from it drops a picked size.
- **Changing it redraws only the juror columns** and the jury rank's lower places. The ballot's places and the televote never move.
- **Tests:** `src/state/jurySize.test.ts`.

## 7. The tab

`FinalStatsModal` → `votingData/VotingDataView.tsx` (the table) and `VotingDataControls.tsx` (the Country combo, previous / next, the Jurors stepper). The design mock is `.impeccable/mocks/voting-data.html`, which the owner approved on 2026-12-24.

- **Controls row.**
  - The Stage combo, then the Country combo and previous / next, then Jurors on the right. Jurors is a contest setting, so it's set apart from the country.
  - Jurors shows only where the stage has a jury and the jurors are made up: not on real shows.
  - The Country menu lists the stage's voting entries A to Z, then "Only voting" A to Z with the Rest of the World last. Previous / next follow the same order, and so do ← / → while the table has focus.
  - Below 720px, when jurors are shown and both channels have rankings, a Jury / Televote switch picks one channel (`dp-vd-switch`, hidden from 720px by a container query). In the stacked layout, the Country combo gets its own row.
- **The table** uses the stats tables' vocabulary (`dp-stats-table`, frozen country column, hairlines between rows) with `dp-vd-*` rules:
  - groups set apart by spacing (Jurors, Jury, Televote; with halves, Ranks and Ballot), with the stats' swatches on a jury and televote stage;
  - a fixed layout: the country column and the gaps keep their width, and the cells share the rest, from 40 to 88px each. Below 560px it's 26 to 72px, and ranks and points keep 42 / 48px when jurors are shown;
  - codes replace names below 560px, and the running order number goes;
  - juror cells are shaded by rank inside the points zone (1st to the number of songs the jury gave points to), and a 1st is in the accent tint. Points cells are shaded as in the Breakdown, the top value in the accent tint. A rank is dim where it earned no points, and "–" where it isn't shown (real shows);
  - sorting: running order by default, and the Country / Rank headers sort (`aria-sort`).
- **The line above the table**, in order of priority:
  1. the pointed cell ("Juror C put Israel 3rd. Jury: 2nd, 8 points.");
  2. a note with an info icon: a real show, a channel entered as totals, a one-channel voter, or no ballot;
  3. how to read the table for this stage.

  The ramp on the right (1st … 10th) reads the juror shading.
- **Ways in.** In the Votes tab's Given view, a "Voting data" link opens the tab on the middle country (`onOpenVotingData`). In 12 points, a giver chip opens it: with a mouse on click, on touch with a second tap, since the first lights it.
- **Width.** The view measures itself (`ResizeObserver`). A hidden tab measures 0, so the last width is kept.
- **`AnchoredMenu`** now ignores scrolling inside a menu that scrolls itself (`className` with a max height), so the long Country menu can scroll.
