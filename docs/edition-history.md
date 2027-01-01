# Edition history: the real results

Every official Eurovision edition the app has a lineup for, as it really ended: the running order, the places, the points and every country's ballot, round by round. The app replays them as the real show (§6). They are also the base for comparing a simulation with reality and a quiz, and they check the app's ranking and the lineup files (§4). History (`docs/history.md`), the browsable reference of every edition since 1956, has its own files (`yarn import:editions`), held to these by its tests.

## 1. Where they come from

`yarn import:history <dataset>/data` (`scripts/import-history.mjs`) reads the [Unofficial Eurovision Song Contest Dataset](https://github.com/EurovisionAPI/dataset), the same download as `yarn import:songs` (`docs/entry-songs.md` §1), and writes `public/data/history/esc-<year>.json` for every `public/data/countries/countries-<year>.json` the dataset has results for.

- **Coverage on 2026-11-30:** ESC 2004–2019 and 2021–2026. 2020 was cancelled. 2027 hasn't taken place. The lineups before 2004 have no results file yet (docs/adding-contest-editions.md §4.5).
- **Only results.** No people (spokespersons, juries, writers), lyrics or videos, for the reasons in `docs/entry-songs.md` §1.
- **No Junior Eurovision.** The dataset has JESC totals and the jury/online split, but no ballots.
- **Codes:** the dataset's `WLD` (Rest of the World) becomes the app's `WW`. `CS` (Serbia and Montenegro, 2004–2006) is the same in both.
- **Checks while writing.** Every ballot must be a full 12, 10, 8 … 1 ballot to ten different entries, with no vote for itself. Every entry's ballots must add up to its points, and no two entries can share a running slot. Any failure stops the script with the round and the country.
- After a rerun that changed files, bump `HISTORY_DATA_VERSION` in `src/data/history/editionHistory.ts`. Fetch the files through `buildEditionHistoryUrl(year)`, which adds the version, so browsers don't keep a stale copy.

Size: about 10–22 KB per edition, 368 KB in all, about 3.5 KB gzipped per edition.

## 2. The format

```jsonc
{
  "series": "esc",
  "year": 2024,
  "rounds": [                       // show order: SF1, SF2, GF
    {
      "stage": "SF2",               // StageId; 2004–2007's single semi-final is SF1
      "date": "2024-05-09",
      "votingMode": "TELEVOTE_ONLY",// StageVotingMode, see §3
      "disqualified": ["NL"],       // entries disqualified after this round
      "entries": [                  // running order
        {"code":"MT","running":1,"place":16,"points":13,"qualified":false},
        …
      ],
      "ballots": {                  // StageVotes channels: voter → { entry: points }, 12 first
        "televote": {
          "AM": {"NL":12,"GR":10,…},
          …
        }
      }
    },
    …
  ]
}
```

- **`running`** is the real slot, from 1. It can skip a number: the Netherlands' 5th slot in the 2024 final stayed empty.
- **`place`** is the real place. Before 2008 tied entries shared a place (two 5ths in the 2004 final). From 2008 every place is distinct.
- **`jury` / `televote`** on an entry only in rounds with both channels.
- **`qualified`** on semi-final entries only: it reached the final, or was disqualified before it (the Netherlands, 2024). The lineup's `isQualified` means "sings in the final", so it is `false` for the Netherlands.
- One line per entry and per ballot, so a rerun's diff shows exactly what changed.

`src/data/history/editionHistory.ts` has the types, `historyRunningOrder(round)` (a stage's `runningOrder`) and `historyStageVotes(round, pointsSystem)`. The second turns the ballots into the app's `StageVotes` (`predefinedVotes[stage.id]`), with each score as the points system's item of that value.

## 3. Voting modes

The dataset splits the jury and the televote only where the shows did (2016 on). Everywhere else it has one ballot per country, and `votingModeFor` in the script names the system:

| Rounds | `votingMode` | Ballots in |
| --- | --- | --- |
| 2004–2008, 2009 semi-finals | `TELEVOTE_ONLY` | `televote` |
| 2009 final, 2010–2015 | `COMBINED` (half jury, half televote) | `combined` |
| 2016–2022, the 2023–2026 finals, the 2026 semi-finals | `JURY_AND_TELEVOTE` | `jury` + `televote` |
| 2023–2025 semi-finals | `TELEVOTE_ONLY` | `televote` |

Notes:

- A televote-only round still has a back-up jury's ballot where a country's televote failed. It is that country's ballot.
- In 2008 and 2009 a jury picked each semi-final's 10th qualifier. That pick isn't on the ballots.
- An edition outside these eras stops the script until its row is added.

The lineup files carry these modes too, as their `realSetup` (`yarn import:real-setups`, docs/first-visit.md §1): an unchanged edition is simulated in its real format. `roundRules.ts` holds what the replay and that block share.

## 4. The checks (`src/data/history/editionHistory.test.ts`)

- **The ranking.** For every round, the app ranks the real ballots with `buildRankedCountriesFromVotes`, the board's comparator (`docs/running-order-and-tiebreaking.md`). Each entry's points must match, and the order must be the real places. Before 2008, entries that shared a place may come in either order. That covers all 46 real ties since 2008, two of them on 0 points (2015 final, 2023 SF2):
  - turning off the ballot step breaks 13 rounds, and qualifies the wrong country in 2012 SF2 (a tie at 45 points for 10th);
  - leaving out "points from more countries" breaks 13 rounds;
  - leaving out the televote step breaks 2022 SF2.
- **Qualification.** The app's top N of each semi-final are the real qualifiers. In 2008–2009 it's the top 9 plus the jury's pick (`JURY_PICKS`).
- **The lineup files.** For each edition, the lineup's codes, `semiFinalGroup`, `isAutoQualified` and `isQualified` must match who really sang where and who reached the final. Each auto-qualifier's `aqSemiFinalGroup` must be the semi-final whose ballots include its vote; none if it voted in none (France, Poland and Russia in 2004 didn't broadcast the semi-final). This check found two errors, fixed on 2026-11-30:
  - 2004: Spain and the United Kingdom had no `aqSemiFinalGroup`, though they voted in the semi-final.
  - 2009: all five auto-qualifiers were in the wrong semi-final. Germany and the United Kingdom voted in SF1. France, Russia and Spain voted in SF2 (Spain was drawn into SF1 and swapped).
- **Voters without an entry.** Every country with a ballot in the final is in the lineup file, as an entry or in its `voters` (Serbia & Montenegro in 2006), with the semi-final it voted in. The Rest of the World is left out.
- **Coverage.** `HISTORY_YEARS` (`editionHistory.ts`) must list exactly the files. When a new edition's results land, rerun the import and extend it.

## 5. After a contest

Once the dataset has the new edition:

1. `yarn import:history <dataset>/data`, then bump `HISTORY_DATA_VERSION`.
2. Add the year to `HISTORY_YEARS`. Its contest card then offers Replay the real show.
3. Run `npx vitest run src/data/history src/helpers/realShow.test.ts`.
4. Run `yarn import:real-setups` and bump `COUNTRIES_DATA_VERSION`, so the edition starts like the real show (docs/first-visit.md §1).
5. Rerun `yarn import:trivia` too: Trivia reads the same results (`docs/trivia.md` §5).

A failing lineup check means the lineup file is wrong, or the dataset is: compare both with a second source before changing either. A failing ranking check on a round with tied entries means the rules changed. Read the year's tie-break rule before changing `tiebreak.ts`.

## 6. Replaying a real show

**Replay the real show** is in the contest card's ⋯ menu (`ContestCard`, after Artists and songs; the owner picked this spot on 2026-11-30). It shows when the setup is on a Eurovision edition in `HISTORY_YEARS` (`useReplayRealShow`). It asks first if it would replace a show of the user's own (finished or not) or the open contest's unsaved changes. A real show or a what-if on screen goes without asking: it can always be replayed again. One tap otherwise.

### How it starts

`startRealShow({ year, whatIf })` (`src/helpers/realShow.ts`, loaded on first use):

1. Fetches the history file (`fetchEditionHistory`, once per session). If that fails, nothing has changed, and a toast says so.
2. Picks the edition as the header's picker does: contest name and type, `setYear`, then the theme sync. `setYear` now resolves once the lineup has loaded. It leaves any show, drops the open contest and starts the edition's names and flags afresh, historical names included (F.Y.R. Macedonia in 2008).
3. `buildRealShowSnapshot` (`src/data/history/realShowSnapshot.ts`, pure) turns the history into a saved contest. `applyContestSnapshotToStores` loads it in presentation mode, the same path as a saved contest's Replay. The show opens on the first stage with nothing awarded, and its votes are fixed (`isReplayingSavedVotes`).
4. Sets `realShow` (`{ year, whatIf? }`) in the scoreboard store, gives the board's stages `pickQualifiers: false` (Settings' Pick the qualifiers would hide the real votes) and clears the undo history.

### What the replay holds

- **Stages:** one per round, named as the app names them ("Semi-Final" for the single semi-final of 2004–2007). In Grand Final only mode, the final alone.
- **Voting modes:** from the file, with one exception. The 2004–2008 finals were televote only, but every country still read out one 12-point ballot, so the replay runs them as `COMBINED` with every voter set to Televote (`replayVotingMode`, `isTelevoteByBallot`). Each country's real ballot is its televote half (`fromHalves`) and its whole combined ballot, so the stats call it televote. A Start after the replay draws all-televote ballots, not 50/50.
- **Running order:** the real one for every stage. The final holds every real finalist from the start.
- **Voters:** every country with a ballot. The final's come in the lineup's spokesperson order, a semi-final's in lineup order (countries that voted without an entry are in both, from the file's `voters`), and the Rest of the World last. Voter channels are stored only where they differ from the defaults, and so far none do: the Rest of the World is televote only, which is the default.
- **Points system and odds:** the 12, 10, 8 … 1 system, which replaces a custom one as loading a contest does. The odds are the edition's.
- **How the halves combine:** a combined round of 2009–2012 gets `combineBy: 'points'` (points added), and 2013–2015 keeps the default, ranks added (`replayCombineBy`, `docs/combined-voting.md`). The replayed ballots are the real ones either way. The method matters once a Start after the replay simulates that format.
- **Qualifiers:** each semi-final puts through `qualifiersByRanking`: 10, or 9 in 2008 SF2 and 2009 SF1 and SF2. In those three semi-finals the jury's pick (Sweden, Finland, Croatia) came from outside the top 10, and it is already in the final. In 2008 SF1 the jury's pick, Poland, was the televote's 10th anyway.

### While a real show runs (`realShow` set)

- **No qualifiers handed on.** `prepareForNextStage` doesn't add qualifiers to the final, which already holds the real finalists. Without this, the Netherlands would join the 2024 final: it qualified, then was disqualified.
- **No stage setup between stages.** Continue goes straight to the next stage (`useContinueToNextPhase`).
- **Restart replays the real show** (the restart effect in `EventSetupModal`).
- **The label.** The header's contest line says it in its own words and style: "Eurovision 2008, real votes" (`useRealShowLabel`, `SimHeaderTitle`), while the contest year is the show's. A what-if names what it changed instead (§7). The first version was a "Real results" pill after the name; the owner dropped it on 2026-11-30 as an AI tell (DESIGN.md: no chips next to a title).
- **Votes can still be changed**, as in any replay: tap a row, or turn on hand-set votes. The label stays.

The final opens with the flag parade in a presentation, as any final does (docs/flag-parade.md). A what-if's final doesn't by itself.

### When it ends

The flag goes with:

- Leaving the show or changing the edition (`leaveEvent`), Next year included.
- Loading a contest (`applyContestSnapshotToStores`).
- A new Start from the setup. `startEvent` now resets `realShow` and `isReplayingSavedVotes` because a Start is always a new show with new votes. Before 2026-11-30, a Start after a saved contest's Replay kept `isReplayingSavedVotes` and drew no votes.

After the show, the setup holds the real format: its stages, voting modes, voters and running orders. Start simulates the edition in that format, and Save saves it like any contest.

**Saved, it stays marked.** A real show or what-if saved as a contest carries `setup.realShow: true`, so the backend leaves it out of the fans' numbers per edition (`contests-leaderboard-and-entry-stats.md` §2b). The scoreboard's `holdsRealShowVotes` drives it: `buildRealShowSnapshot` writes the marker into its own snapshot, so loading it sets the flag, and so does opening a saved contest that has the marker (the votes are still the real ones, though `realShow` resets). `startEvent`, `leaveEvent` and loading a contest without the marker clear it. Contests saved before 2026-12-24 have no marker. An older bundle loads a marked snapshot fine (the field is ignored) but drops the marker if it saves it again.

`realShow` and `isReplayingSavedVotes` are persisted in `scoreboard-storage`, so a reload mid-show keeps the real votes for the next stage. Before, a saved contest's Replay reloaded mid-show drew new votes at the next stage.

### Tests

`src/helpers/realShow.test.ts` plays every edition through the real stores: start, every vote of every stage, Continue as the button does. At each stage it checks:

- the real running order;
- every entry's points, with the jury and televote apart where the file has them;
- that each semi-final qualifies only real qualifiers;
- in the final, the real winner.

It also covers Grand Final only, Restart and Leave.

### Not yet

- **Spokesperson names:** people stay out of the files.
- **Junior Eurovision:** the dataset has no Junior ballots.
- **The label in the classic simulation layout.**

## 7. What if…

The real final with some of its real ballots left out. **What if…** opens one dialog (`WhatIfModal`, `src/components/realShow/`, mounted by `EventSetupModal`, `whatIfStore`). It opens from two places (the owner kept both, 2026-11-30):

- the contest card's ⋯ menu, under Replay the real show;
- the results panel once a real final (or a what-if) is over, above Next year: a full-width surface button in the column and the sheet, an icon in the stripe.

### Only the final

A what-if replays **the Grand Final alone, with the real finalists**. Changed semi-finals would send a country to the final that has no real votes there. The setup keeps the real edition, all of its stages: only the show is the final (the snapshot's `setup.stages` and `simulation.stages` differ).

### The switches (`WhatIf`, `realShowSnapshot.ts`)

The dialog shows only what the edition's final can take (`whatIfOptions`):

| Switch | Field | When | What changes |
| --- | --- | --- | --- |
| Whose votes count: Juries and televote / Juries only / Televote only | `only: 'jury' \| 'televote'` | finals with both, 2016–2026 | Juries only runs the final as `JURY_ONLY` with the jury ballots. Televote only runs it as `TELEVOTE_ONLY`, revealed the way a televote is today rather than ballot by ballot. |
| Without the Rest of the World | `withoutRestOfWorld` | it voted, 2023 on | Its televote ballot is dropped. Off and disabled under Juries only ("It only voted in the televote"). |
| Leave out the votes of: any countries | `leftOut: string[]` | every edition | Their ballots are dropped, every channel. They still sing. The field adds one country at a time; the ones left out are quiet tiles under it, each with × to count it again. At least one country keeps its votes. |

- The switches combine. Replay the final waits until at least one changes something (`isWhatIf`).
- Reopened after a what-if, the dialog starts from the one on screen.
- `applyWhatIf` filters the ballots; the voters follow from the ballots, so a left-out country isn't called.
- The 2004–2008 finals keep their one ballot per country (`COMBINED`) when only countries are left out.

### On screen

- **Header:** after the contest name, the what-if in plain words, joined by commas: "Eurovision 2023, televote only, without the Rest of the World, without votes from Cyprus and Greece". Up to two left-out countries are named (in the language's list style, `formatList`); more are counted ("without votes from 4 countries"). On phones it can take three lines under the stage name.
- **Results panel:** the winner's caption says "wins Eurovision 2023, juries only", so a what-if's winner never reads as the real one.
- **Restart** replays the same what-if; Replay the real show goes back to the real show.

### Tests

`src/helpers/realShow.test.ts`, "what if…":

- Juries only and Televote only (2019): the board equals the jury or televote ballots alone, and the winners are North Macedonia and Norway.
- Without the Rest of the World and Cyprus (2023): neither is called, and the points are the real ones minus their ballots.
- Without Greece in a `COMBINED` final (2008): Greece still sings.
- Without four countries (2021): none is called, all still sing, and the points are the real ones minus their ballots.
- Restart keeps the what-if.
- The setup keeps all three real stages while the show is the final.


## 8. The real running order in Stage setup

The Running order tab's Order menu starts with **The year's real running order**, as the Voters tab's Set voters starts with The year's real voters. It reads the stage's round from the history file and puts the stage's countries in their real slots. Those that weren't in that show go last. Details are in `docs/running-order-and-tiebreaking.md`, "Setup UI".
