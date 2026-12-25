# Combined voting

On a **Combined** stage (`StageVotingMode.COMBINED`), every country gives one ballot, read out by its spokesperson, made from its two **halves**: its jury result and its televote result. That is Eurovision 2009–2015. The decision record is ADR 0004 (`docs/adr/0004-combined-ballot-follows-its-halves.md`). The terms are in `GLOSSARY.md` → Voting.

## 1. The rules

| Rounds | How a country's halves make one ballot |
| --- | --- |
| 2009 final, all 2010–2012 shows | **Points added.** Each half gives 12, 10, 8 … 1 to its top ten. A song's two scores are added, and the top ten of the sum get 12 … 1. A song outside one half's top ten gets 0 from that half. |
| All 2013–2015 shows | **Ranks added.** Each half ranks every song. A song's two ranks are added, lowest first, and the top ten get 12 … 1. Every place counts. |

- Under both rules, ties go to the better televote rank, then the better jury rank.
- A voter with one half only gives that half's ballot.
- The candidates are the stage's entries minus the voter.

The two rules can rank the same halves differently. Song A is 1st with the jury and 20th with the televote; song B is 6th with both:

- Points added: A has 12 + 0 = 12, B has 5 + 5 = 10, so A is ahead.
- Ranks added: A has 1 + 20 = 21, B has 6 + 6 = 12, so B is ahead.

### The setting (`EventStage.combineBy`)

- **Where:** Stage setup → General and the stage editor have a **How votes combine** select under the voting mode, shown only for Combined (`CombineBySelect`). Its options are "Points added (2009–2012)" and "Ranks added (2013–2015)", each with a hint.
- **Stored values:** `combineBy?: 'points' | 'ranks'` is read only on combined stages. A missing value means ranks added (`DEFAULT_COMBINE_BY`, `stageCombineBy`), which is how every combined stage worked before the setting, so saved contests keep their meaning. New stages start on ranks added too. Only `'points'` is stored, in the store and in snapshots (`combineByPayload` / `readCombineBy` in `contestSnapshot.ts`, and the `isSameAsSetup` comparison).
- **Where it's read:** the engine (`predefineStageVotes`, `drawStageVotes`, so Quick result too), Fill the rest, the matrix, Rank's starting draw and spreadsheet imports.
- **Changing it** on a stage whose ballots come from halves works every ballot out again from the halves and their stored rests (`rederiveCombinedVotes`, run when Stage setup commits). Nothing is redrawn. Ballots made directly stay as they are. Changing the voting mode itself works as before: random votes are redrawn when the stage starts, and hand-set votes start over in the matrix.
- **Replays:** a real-show replay sets points added for the 2009 final and every 2010–2012 show, and ranks added (nothing stored) for 2013–2015 (`replayCombineBy`). A Start after the replay simulates under that edition's rules.

Sources: Wikipedia's "Voting at the Eurovision Song Contest", ESC Insight (2013, 2014, 2018), ESC Today (2013) and EuroVisionWorld. They agree; the EBU rulebooks themselves couldn't be fetched. The notes are in `.scratch/combined-voting/investigation.md`.

## 2. The halves decide the ballot

A combined stage's votes (`StageVotes`) are in one of two states.

**From halves** (`fromHalves: true`):

- `jury` and `televote` hold the halves: each voter's 12–1 ballot per half.
- `rankingRest[half][voter]` holds the candidates that half gave no points to, best first. Ranks added needs every place, and a 12–1 ballot only has ten.
- `combined` is always worked out from them (`deriveCombined`, `combineBallot`) and stored. The reveal, Quick result, the tie-break, saved replays and the backend read `combined` exactly as before.

**Made directly** (no `fromHalves`, some `combined` ballot): there are no halves at all. These make ballots directly:

- Totals and Rank;
- a spreadsheet with a Combined section and no halves;
- a preset loaded onto the stage;
- a hand pick on the board that changes a combined ballot;
- "Set by hand" in the matrix;
- real-show replays.

An empty stage counts as "from halves" (`isDirectCombined`).

Everything lives in `src/state/scoreboard/combinedBallot.ts`, which is pure:

- `fullRanking` gives a half's full ranking: its ballot by points, then its rest, then anyone left.
- `combinedRanking` and `combineBallot` apply the two rules.
- `restAfterEdit`: a song pushed out of a half's top keeps its old place in the rest.
- `deriveCombined` works out every complete voter's combined ballot. A voter with a half missing or incomplete gets none yet. A missing rest is drawn by the engine (`createRestDrawer`) and kept; a rest that no longer matches its ballot is brought in line.
- `hasHalves(votes, mode)` is what every reader asks: the stats, the matrix, exports, the presets.
- `withoutHalves` and `normalizeCombinedVotes`.

### The engine

`predefineStageVotes` on COMBINED (`drawCombinedStageVotes`) draws each voter's jury ranking and televote ranking once, with the usual thetas and diaspora offsets. The top of each ranking is that half's ballot, and the remainder is its rest. The combined ballot follows from the two. Several points to one entry never apply on a combined stage.

`completeStageVotes` (Fill the rest) on a stage from halves fills the halves, then works the ballots out again. On a stage made directly it fills the combined ballots themselves: the missing points follow a fresh pair of halves, and none are kept.

### Old contests

Contests saved before ADR 0004 stored unrelated random halves next to their combined ballots, with no `fromHalves`.

- **When the contest loads:** `applyContestSnapshotToStores` drops those halves (`normalizeCombinedVotes`).
- **When it's saved:** `encodePredefinedVotes` drops them too, which also covers the persisted scoreboard store from before the update.
- Their combined ballots, and so their results, stay as saved.
- Their stats show the combined result alone.

### Voters

Every voter of a combined stage gives one ballot. Its channel in the Voters tab (Both / Jury / Televote, `docs/voter-channels.md`) says which halves make it (`isVoterInHalf`, `halvesOf`). This is the 2009–2015 fallback rule: a country with no valid televote used its jury alone, and San Marino voted jury only.

- **Both** (the default): two halves, combined by the stage's method.
- **Jury:** the jury half only, so the ballot is all jury.
- **Televote:** the televote half only, so the ballot is all televote. The Rest of the World keeps this default, so it votes on combined stages, read last.

The engine draws only the halves a voter gives. The matrix's Jury and Televote tabs show only the voters giving that half, and the stats count a one-half voter in its half only.

**Voters without a ballot.** On a combined stage's phase, the board calls only voters with a combined ballot (`getStageVotingCountries`), and "N of M voted" counts only them. In a contest saved before every voter gave one, the Rest of the World has none and is skipped instead of stalling the show. The jury scale reveal reads the same voters.

**The 2004–2008 finals** replay as combined stages with every voter on Televote (`edition-history.md` §6). Each country's real ballot is its televote half and its whole ballot.

### Points systems

A combined stage uses one points system, the stage's main (jury) one, for both halves and its ballots. `resolveStagePointsSystem` returns it as the televote system too, with several points to one entry off, and the matrix does the same. Stage setup hides "Separate jury and televote points" on a combined stage. The stored setting is kept for when the stage switches back. Snapshots decode a combined stage's televote half with the main system (`decodePredefinedVotes`, `combinedStageIds`).

## 3. Hand authoring (the votes matrix)

`useVotingPredefinition` / `VotingPredefinitionModal`:

- **From halves:**
  - The Jury and Televote tabs are edited as usual. Every edit (`withBallot`) moves that half's rest and works the voter's combined ballot out again.
  - The Combined tab is read-only, with "Worked out from the jury and televote. Edit those, or set the ballots by hand." and a **Set by hand** button (once there are combined ballots).
  - Set by hand asks first (`combined-set-by-hand`), then removes the halves.
- **Made directly:** there are no Jury or Televote tabs, and the Combined tab is edited itself (`getActiveSource() === 'combined'`).
- **Randomize** draws a fresh stage from halves. **Fill the rest** works as `completeStageVotes` does.
- **Validation** (`channelsToValidate`): from halves, every voter's halves must be complete for its channels; made directly, every voter's combined ballot.
- **Rank and Totals** set the combined ballots directly (`mergeChannels: ['combined']`), and Rank has no Jury / Televote target on a combined stage. If the stage has halves, generating asks first (`combined-drop-halves`). Entering Rank doesn't draw a baseline over halves typed in.
- **Spreadsheets** (`vote-spreadsheet-import-export.md`):
  - Export writes Jury, Televote and the worked-out Combined section from halves, Combined only otherwise.
  - On import, Jury and Televote sections are the halves (a Combined section next to them is skipped), their rests are drawn afresh, and the ballots are worked out.
  - Only a Combined section alone sets the ballots directly.
- **Presets:** a combined stage's preset saves its combined ballots only (`buildDetailedPresetPayload`). Loaded, they are set directly.
- **Several points to one entry:** disabled on combined stages in Stage setup, with "Not available on combined stages." The matrix and spreadsheet imports ignore the setting there.

## 4. During the show

- **Where the points are kept.** A combined stage's points live in each entry's `juryPoints`, with `televotePoints` at 0. Every path follows this: spokespersons (`giveJuryPoints`), Quick result (`countVotes`), and picked qualifiers (`assignPointsToCountry`). Snapshots and the backend's stats read only jury and televote points. Until 2026-12-24, picked qualifiers put a combined stage's total in `points` alone, so a saved contest came back with zeros: its stats ranked the semi-final in running order, and so did the backend's entry stats.

- A hand pick on the board (`giveJuryPoints`) that changes a combined ballot removes the stage's halves (`withPickedBallot`).
- Hand picks never repeat an entry on a combined stage.
- Swapping two countries' votes (`swapVotesBetweenCountries`) swaps them in the rests too.

## 5. Stats

- `stageHasSplit(stage, votes)` is true for Jury and televote stages and for combined stages with halves.
  - With halves, the Summary and Split views show each half's 12–1 points added up, the way the EBU published its split results. The Breakdown gets its Jury / Televote / Combined switch (`useFinalStats`).
  - Without halves (made directly, replays, old contests), only the combined result shows: `aggregateOnly` for the share images and `aggregateTotalsOnly` for the graphics stats element.
- **Voting data** (`docs/voting-data.md`) reads the halves too: with halves, the jurors and the jury half's rank, the televote half's rank (from `rankingRest`, so the ranks shown are the ones that were added), then the combined points.
- **The 12-points tab and the Votes tab** show the combined ballots on every combined stage. They show what each spokesperson gave, and a jury/televote split there wouldn't add up to the total shown.

## 6. Not supported on combined stages

Non-core features that would need complicated code to handle halves opt out (ADR 0004). The control stays visible and disabled, with a line saying so.

- **Several points to one entry.**
- **Rank and Totals for one half.**
- **Presets beyond the combined ballots.**
- **A screen for the rest order:** it is never shown or edited. To control a ranks-added ballot fully, use Set by hand.

## 7. The shape check

`scripts/combinedShapeCheck.ts` simulates every real 2009–2015 final under both methods: the real finalists, every country of the edition voting, the lineup's odds, default knobs and diaspora. It compares the combined results with the real finals of each era, using the calibration metrics (`scripts/shapeMetrics.ts`). The command:

```
TS_NODE_TRANSPILE_ONLY=1 npx ts-node -r tsconfig-paths/register -P tsconfig.scripts.json scripts/combinedShapeCheck.ts 200
```

Results on 2026-12-24, 200 finals per edition:

**Real 2009–2012 finals (points added)**

| metric | real | sim, points added | sim, ranks added |
| --- | --- | --- | --- |
| winner share | 0.13 | 0.16 | 0.16 |
| winner margin | 0.04 | 0.04 | 0.03 |
| top-10 share | 0.67 | 0.77 | 0.82 |
| # zeros | 0.00 | 0.23 | 1.08 |
| # near-nul (<5%) | 0.75 | 4.27 | 6.80 |
| max/median | 4.06 | 6.45 | 7.45 |
| Gini | 0.37 | 0.50 | 0.55 |
| effective # | 16.83 | 12.76 | 11.71 |
| curve @50% | 0.28 | 0.17 | 0.15 |

**Real 2013–2015 finals (ranks added)**

| metric | real | sim, points added | sim, ranks added |
| --- | --- | --- | --- |
| winner share | 0.14 | 0.16 | 0.16 |
| winner margin | 0.02 | 0.03 | 0.02 |
| top-10 share | 0.76 | 0.81 | 0.85 |
| # zeros | 0.67 | 0.34 | 1.45 |
| # near-nul (<5%) | 4.67 | 6.15 | 8.93 |
| max/median | 6.13 | 8.56 | 10.30 |
| Gini | 0.50 | 0.56 | 0.60 |
| effective # | 13.58 | 11.53 | 10.63 |
| curve @50% | 0.18 | 0.12 | 0.10 |

What it says:

- **The two methods differ the way the real eras do.** Points added spreads points more widely than ranks added, and the real 2009–2012 finals were flatter than the 2013–2015 ones.
- **Both methods come out spikier than the real finals:** a bigger top ten share, more near-nul entries and a higher Gini. The gap is largest against 2009–2012.
- **The engine wasn't retuned** (decided 2026-12-24). Its jury and televote knobs are calibrated on 2016–2026. Tuning combined stages on their own would be a separate task.

