## Running order + tie-breaking (reference)

This document summarizes the **running order selection** feature added to the simulation setup flow and the related **tie-breaking** behavior used across the app (board, stats, winner, qualification).

---

### Running order: what it is

- **Running order** is a user-defined ordering of participants **per stage**.
- It is stored on the stage as `EventStage.runningOrder?: string[]` (array of country codes).
- It is used as:
  - **initial display order** before points are awarded (so the board is stable and matches the user’s chosen order)
  - the **last tie-break step** when totals, televote points and the ballots are level

Key model:

- `src/models/index.ts` → `EventStage.runningOrder?: string[]`

---

### Setup UI: selecting running order

- The stage setup modal (`PostSetupModal`) has a **Running order** tab: the entries as the theme's board rows, numbered, in two columns that read down (one on phones); drag a row to move it. Sorts, the halves draw and "Back to the saved order" live in its Order menu, each with an Undo line (DESIGN.md, "Stage setup").
- Implementation was extracted into:
  - `src/components/setup/post-setup/running-order/useRunningOrder.ts`
  - `src/components/setup/post-setup/running-order/RunningOrderTab.tsx`

Notes:

- Default list ordering (when there is no saved running order yet) is the real show's while the contest follows its edition's real setup (docs/first-visit.md §1), else **by country name (A–Z)**, not by code.
- Quick-sort actions `A–Z` / `Z–A` also sort **by country name**.
- **The year's real running order** (first in the Order menu) puts the stage in the real show's order, from the lineup file's `realSetup` (`realRunningOrder.ts`: `useRealRunningOrder` matches the stage by id, SF1 / SF2 / GF). Countries that weren't in that show, like a simulated finalist that didn't really qualify, take the places of those missing (`placeInRealOrder`). It drops drawn halves, since the real order is the whole order. It is disabled ("No running order for this show") for editions without results (2020, 2027, Junior 2026, Asia 2026, Next year), for stages the real show didn't have, and when fewer than two of the stage's countries sang in it.

---

### Board sorting rules

#### Primary ranking (high → low)

The official ESC tie-break (applied to every place since 2008, the current
order since 2016), used by the board, the winner, qualification, the stats and
the final reveal:

1. **Total points** (descending)
2. **Televote points** (descending)
3. **Points from more countries** (the ballots: how many voters gave the entry
   points; the Rest of the World is one country, and so is each juror
   (`docs/jurors.md`), a voter that gave one entry several scores counts once)
4. **Countback** (the ballots: more 12s, then more 10s, 8s … down to 1s; with a
   custom points system, the highest scores first)
5. **Running order** (ascending; earlier in running order wins)
6. **Alphabetical name** (safety fallback only if running order is missing/unknown)

Sources: Wikipedia's "Voting at the Eurovision Song Contest" and "Rules of the
Eurovision Song Contest" (citing eurovision.tv). The EBU's public summary of
the rules (eurovision.com, 2026 and 2027) only states step 2 ("the highest
overall rank from all the National Audiences and the RoW Audience").

Steps 3 and 4 count the **televote**, as the official rules do. A stage without
a televote counts its only vote: the jury (`JURY_ONLY`) or the combined vote
(`COMBINED`), which is how the rules read before 2016.

Implemented as:

- `src/state/scoreboard/tiebreak.ts` (+ test) → `buildStageTiebreak(votingMode, stageVotes)` reads the stage's ballots (`predefinedVotes[stage.id]`) into one record per entry (`total`, `voters`, `scores` highest first); `createTiebreakComparator` runs steps 3–4.
- `src/state/scoreboard/helpers.ts` → `createCountriesComparator(runningOrder?, tiebreak?)`, and `createStageComparator(stage, stageVotes)` which builds both from a stage. `getWinnerCountry(countries, stage, stageVotes)` and `handleStageEnd(countries, stage, stageVotes)` take the ballots too.

**Only ballots that are on the board count.** An entry's record is used only
when its ballot total equals its points in that channel on the board
(`televotePoints`, `juryPoints`, or `points` for combined). So:

- a televote not revealed yet (0 on the board, ballots ready in the store), or a
  jury still voting, never decides a tie: it goes on to the running order;
- televote points typed by hand have no ballots behind them, so they never
  match and the running order decides, as before;
- a stage without ballots (`predefinedVotes[stage.id]` missing) ranks exactly
  as before.

Without the ballots, ties fell straight to the running order. That rule still
covers everything above; the ballots only come first when they're known.

**Checked against reality.** `src/data/history/editionHistory.test.ts` ranks
the real ballots of every round from 2004 to 2026 with this comparator and
expects the real places. That includes all 46 real ties since 2008, and each
step (televote, countries, countback) decides at least one of them
(`docs/edition-history.md` §4).

Cost: building the records is one pass over the ballots (~40 voters × 10
scores), done once per sort; the extra comparisons only run on ties of
total and televote.

Board usage:

- `src/components/board/hooks/useCountrySorter.ts` sorts with `createStageComparator` for the stage the rows come from (the viewed stage, like `useCountryDisplay`, or the stage the graphics studio picked).
- The special `showAllParticipants` path ranks the final's entries with the same comparator; non-qualifiers still sort by semi-final points, televote, then name.

Why the running order at all: it prevents large “tie blocks” (e.g. many countries on 0 points) from snapping to A–Z after the first score event.

---

### Winner + qualification consistency

To ensure the entire app resolves ties the same way:

- Winner:
  - `src/state/scoreboard/helpers.ts` → `getWinnerCountry(countries, stage, stageVotes)`
  - `src/components/board/BoardHeader.tsx` and `usePhaseResults` pass the viewed stage and its ballots
  - Loading a saved contest (`applyContestSnapshotToStores`) re-ranks the final: when the saved winner and the board's first are level on points and televote and the ballots put the other one first, the board's first becomes the winner. Contests saved before the ballots counted follow today's rule.
- Qualification and qualification previews:
  - `handleStageEnd` and `src/state/scoreboard/eventActions.ts` (handing qualifiers to their target stages) both use `createStageComparator(currentStage, predefinedVotes[currentStage.id])`
  - Pick qualifiers mode ranks with the same comparator (`getRankedCountriesWithPoints`), after any vote swap
  - `QualificationResultsModal`, `useQualifierSections` and `useQualifierTargetStageNames` sort with `createStageComparator` too
  - A contest saved before the ballots counted keeps who qualified (it's history); in the rare full tie at the cut-off its board can now show a non-qualifier above a qualifier.
- Final reveal: `getFinalRevealInfo(stage, enableFinalReveal, stageVotes)` and `getFinalRevealPlaces(countries, lastCode, runningOrder, tiebreak)` use the board's comparator (`docs/final-televote-reveal.md`, "Places and ties").

---

### Final Stats modal sorting

The final stats modal has multiple sorts:

- Main `rankedCountries` is produced in:
  - `src/components/simulation/finalStats/statsAccessors.ts` (`buildStatsAccessors`, via `useFinalStats`)
  - On **Total** it uses `createStageComparator(stage, votes)`, returned as `compareTotal`; on Jury or Televote it ranks by that channel, then televote, then running order

Additional sorts inside tables were updated to match Eurovision-style expectations:

- `statsRankings.ts` (`buildStageRankings`, the modal's Summary and Split views): by total with `compareTotal` (the board's order); jury/televote rankings use running order for ties (fallback to name). Independent of the Breakdown's Total / Jury / Televote switch.
- `SummaryStats.tsx` (graphics designs saved before 2026-12): jury/televote placement tie-break uses running order (fallback to name)
- `SplitStats.tsx` (share image):
  - “Total” column uses the `compareTotal` prop (the stats modal and the graphics stats element pass it, the predefinition modal passes `buildCompareTotalFromVotes` for its matrix); without it, televote then running order
  - jury/televote columns use running order for ties (fallback to name)
- `votesShareHelpers.ts` (`buildRankedCountriesFromVotes`, the predefinition modal's share) ranks the matrix totals with the same steps. Typed totals (`manualShareTotalsHelpers.ts`) have no ballots: televote, then running order.

### Backend stats

`douze-points-backend/src/contests/stats-extract.ts` saves each stage's board
order for entry stats and leaderboards (`gfResults`, `semiResults`). It
mirrors the steps in `src/contests/ballot-tiebreak.ts`, decoding the snapshot's
compact ballots (`[countryCode, pointsId]`) with the contest's points systems
as `applyContestSnapshotToStores` does. Stats version 3; see
`contest-snapshot-compression-and-stats-denormalization.md` §7b for the
backfill.

---

### Persistence: snapshot + DB storage (optimized)

Storage principle: **avoid adding new fields** to the DB snapshot for running order.

- `ContestSnapshot.setup.stages[].participants: string[]` is treated as an **ordered list**.
- Simulation also preserves ordering using:
  - `ContestSnapshot.simulation.stages[].participants` (when stored)
  - and `ContestSnapshot.simulation.countriesStateByStage[stageId]` ordering (used to rebuild stage country arrays on load)

Implementation:

- Snapshot build: `src/helpers/contestSnapshot.ts` (`buildContestSnapshotFromStores`)
  - Uses `stage.runningOrder` (filtered to participants) as the source of truth for participants order
  - Appends any missing participants alphabetically (stable when participants change)
  - Ensures `countriesStateByStage` is serialized in that same order

- Snapshot load: `src/helpers/contestSnapshot.ts` (`applyContestSnapshotToStores`)
  - Rebuilds scoreboard stages with `runningOrder` derived from the best available participants list:
    - Prefer **simulation participants** (important for Grand Final with qualifiers)
    - Fall back to setup participants if simulation order is not present
  - Reorders reconstructed `countries` arrays based on participants ordering (so downstream logic sees the same order)
  - Rebuilds `configuredEventStages` (setup UI) with `runningOrder` preferring simulation participants when available

Why this matters:

- Some stages (notably the Grand Final) may have `setup.participants` that only represent “base” participants (e.g., auto-qualifiers), while `simulation.participants` contains the full stage lineup. Using simulation participants prevents “AQs then alphabetical” ordering after load.

---

### Share: sharing running order

Running order can be shared from the Running Order tab by opening the existing share modal with an explicit ordered list:

- `ShareResultsModal` now supports:
  - `countriesOverride?: Country[]`
  - `titleOverride?: string`
  - `subtitleOverride?: string`
- `ImageGenerator` supports `countriesOverride` too.

Files:

- `src/components/simulation/share/ShareResultsModal.tsx`
- `src/components/simulation/share/ImageGenerator.tsx`

---

### Voters initialization (no lazy-tab gotchas)

Previously, default voters were only initialized when the Voters tab mounted (lazy), which could block starting the event.

Now:

- `usePostSetupStageForm` pre-fills `votingCountries` on modal open:
  - If stage already has voters → use them
  - Else, while the contest follows its edition's real setup → the real voters in calling order (docs/first-visit.md §1)
  - Else if Grand Final → default to all contest participants
  - Else → default to stage participants
- A stage that starts without its stage setup gets the same (`readyStage`, docs/first-visit.md §3).
- The Voters tab (`voters/VotersTab.tsx`) reads and writes the form store directly; it never re-seeds the voters on mount.

Files:

- `src/components/setup/post-setup/hooks/usePostSetupStageForm.ts`
- `src/components/setup/post-setup/voters/VotersTab.tsx`

---

### Common pitfalls (fixed)

- **Tie blocks re-sorting to A–Z after first points**: resolved by using running order as a late tie-break step in the core comparator.
- **Saving contest resets order**: resolved by snapshot build/load always using `runningOrder`/participants ordering consistently (including simulation + countriesStateByStage).
- **Grand Final with qualifiers**: resolved by preferring simulation participants for `runningOrder` (both in scoreboard stages and configured setup stages).
- **Maximum update depth** in Voters tab: resolved by preventing form initialization effects from depending on watched values that they also update.

