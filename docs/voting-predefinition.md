# Voting predefinition

How a user hand-authors a stage's votes before the reveal animation, instead of
letting the random engine generate them. Three authoring modes — **Detailed**,
**Rank**, **Totals** — all write the *same* per-voter vote matrix, which is then
saved and replayed by the simulation.

> Related reading: [voting-simulation-engine-and-diaspora.md](./voting-simulation-engine-and-diaspora.md)
> (the random engine these modes reuse), [running-order-and-tiebreaking.md](./running-order-and-tiebreaking.md)
> (the tiebreakers standings use), and [design/screens/voting-predefinition.md](./design/screens/voting-predefinition.md)
> (how it looks). `design/voting-predefinition-modal-spec.md` is the brief of the version before 2026-12-31.

---

## 1. The data model

Everything centres on one shape — the per-voter vote matrix for a stage
(`state/scoreboard/types.ts`):

```ts
type Vote = {
  countryCode: string;   // recipient
  points: number;        // 12, 10, 8…1
  pointsId: number;      // identity of the points slot (allows duplicate values)
  showDouzePointsAnimation: boolean;
};

type StageVotes = {
  jury?:     Record<string /* voterCode */, Vote[]>;
  televote?: Record<string, Vote[]>;
  combined?: Record<string, Vote[]>;
};
```

A **channel** is one of `jury` / `televote` / `combined`. Which channels a stage
uses depends on its `StageVotingMode`:

| Mode | Channels generated | Standings driven by |
|---|---|---|
| `JURY_AND_TELEVOTE` | jury + televote | jury + televote summed |
| `JURY_ONLY` | jury | jury |
| `TELEVOTE_ONLY` | televote | televote |
| `COMBINED` | jury + televote (the halves) + combined, worked out from them | **combined** (`docs/combined-voting.md`) |

**Validity contract** (`validateAllBeforeSave` in `useVotingPredefinition.ts`):
every voter in every required channel must use each `pointsId` exactly once, on
distinct non-self recipients. All three modes must produce matrices that satisfy
this or Save is blocked. A voter is only checked in the channels it is eligible
for (`isVoterInChannel` in `state/scoreboard/voterChannels.ts`): by default
`'WW'` ("Rest of the World") is televote-only, and the stage's `voterChannels`
overrides can make any voter jury-only / televote-only (see
`docs/voter-channels.md`).

The authored matrix is committed via `onSave(votes)` and stored in the scoreboard
store's `predefinedVotes[stageId]`; the reveal animation replays it verbatim.

---

**Saved on the device as tuples.** `scoreboard-storage` keeps them under
`predefinedVotesV2`, each vote `[countryCode, points, pointsId]` (a 4th `1` for
a douze) instead of an object (`state/scoreboard/compactVotes.ts`, encoded in
the store's `partialize`, decoded in its `merge`). A contest of 130–209
voters with a points system that ranks everyone saved 5–12 MB as objects,
over the quota (about 5 MB on iPhones), so the show wasn't saved and a reload
lost it (2026-12-28, ticket 05). Tuples are about 5.6 times smaller. The new
key means a bundle from before this (a rolled-back live update, an old tab)
finds no `predefinedVotes` instead of misreading tuples, and the new code still
reads a `predefinedVotes` saved the old way.

## 2. Architecture at a glance

```
VotingPredefinitionModal.tsx         ← shell: FramedModal, toolbars, menus, share images
├── useVotingPredefinition.ts        ← the state hook (the brain)
│     • votes matrix (source of truth for the session), getProgress
│     • Detailed editing (applyInputValue, getCellValue, validity)
│     • Rank     (getRankOrder / rankInOrder / getRankTotals)
│     • Totals   (setTotal / redrawTotals / loadTotals / getChannelTotals)
│     • Undo     (takeSnapshot / noteChange / undoChange)
│     → delegates generation to the algorithm modules ↓
│
├── Every tab      → VotingToolbar (fitted row), VotingMenuButton,
│                    VotingChangeLine (help, or the last change with Undo),
│                    VotingFooter (where the votes stand, Fill the rest, Start)
├── Detailed mode  → VotingPredefinitionTable (the matrix)
│                    VotingPointsBar (readout + points chips under it)
│                    ballotEdits.ts (pure cell / ballot edits)
├── Rank mode      → VotingRankView (the theme's board rows)
├── Totals mode    → VotingTotalsView (fields, one table or two)
│
├── Presets        → useVotingPresetsFlow.ts + presetMappers.ts + VotingPresetDialogs
├── Spreadsheet    → voteSpreadsheet(.ts/Parse.ts) (⋯ menu + drag-drop)
└── Sharing        → ShareResultsModal / ShareStatsModal fed by share adapters

Algorithm modules (pure, framework-free, unit-tested):
  state/scoreboard/rankToStageVotes.ts    ← Rank: order → matrix
  state/scoreboard/totalsToStageVotes.ts  ← Totals: typed totals → matrix
  state/scoreboard/votesPredefinition.ts  ← the shared random engine
                                             (+ completeStageVotes: "Fill the rest")
```

The hook is the single source of truth for the session's `votes`. The modal is
presentation + orchestration; the algorithm modules are pure functions the hook
calls. Keep it that way — the modules have no React/store dependencies and are
tested in isolation.

---

## 3. The three modes

All three read and write the same `votes` state through the hook, so switching
tabs never loses data — you're looking at one object three ways.

### 3.1 Detailed

The raw N×M matrix. Rows = participants, columns = voting countries, cells =
the points one voter gives one participant in the selected channel. The
`Total / Jury / Televote` segmented control in the command bar selects the
channel; `Total` is a read-only aggregate view (a cell there only shows its
vote in the bar: "Croatia gives Israel 16 points: jury 8, televote 8").

**Look.** The stats Breakdown's (`DESIGN.md` → Voting predefinition): codes
(`getShortCodes` + `useChosenShortCodes`) under the voters' flags with the
ballot's validity dot, white shading growing with the points up to the
channel's top value (`cellTop`: 12, or a jury plus a televote 12 on Total),
the top value in the accent, a dim "–" for a country's own cell. Below a
560px container the frozen column shows codes instead of names, unless the
"Always show full country names" setting is on.

**Selecting a cell** (`selected` in the modal) lights its row and column (the
crosshair, toggled on the DOM like Breakdown's; it follows the mouse while
it's over the table) and fills the **points bar** under the matrix
(`VotingPointsBar`): the readout ("Sweden gives Israel 12 points") and the
voter's points as chips, top value first. A used chip shows who has it
("12 / NOR"); picking it moves it to the selected cell, picking the cell's
own chip takes it back. With nothing selected the chips are the points
system as a legend and the line is a hint.

- **Mouse or trackpad** (`useHasFinePointer`): cells are fields. Typing
  still works; Enter / Shift+Enter and the arrows move between fields
  (skipping a country's own cell) and leaving a field commits it. Chips keep
  the field focused (`mousedown` is prevented), so clicking and typing mix.
- **Touch:** cells are buttons (40px rows), so no keyboard opens: a tap
  selects, the chips give the points.

**Every edit goes through `ballotEdits.ts`** (pure, `ballotEdits.test.ts`),
which returns the new ballot and what happened, shown as a notice in the bar
for 5 s:

| Edit | Function | Notes |
|---|---|---|
| Typing | `typeCellValue` | A value the voter gave someone else moves from them ("Moved 12 points from Norway"); a value not in the system ("9") keeps the cell as it was and says so; blank or 0 empties it. With several points per entry (jury only), the number is the cell's total, built from free slots by an exact subset-sum search (not greedy), or "No points left add up to 30". |
| Picking a chip | `pickCellPoint` | Toggle on the cell's own slot; moves a slot held by someone else. |
| Whole vote tap | `giveNextPoint` | Below. |
| Clear | `clearCell` | The bar's Clear. |

The hook (`useVotingPredefinition`) runs them through `editBallot`, which
reads and writes the matrix through a ref as well as state, so two edits in
one tick (a blur commit, then a pick) never start from a stale matrix.

**Whole vote** (`ballotVoter`): a voter's flag on top (or the bar's "Whole
vote") gives that country's points in order, the way a spokesperson reads
them: each tap on a row (its cell or its name) gives the top free value; a
second tap on the same row takes it back. A free chip picked in the bar goes
next instead; a used chip is taken back and goes next. When the vote is
complete the next incomplete voter (in column order) takes over and their
column scrolls into view; when every vote is complete the mode ends. The
bar has "Fill at random" (the rest of this vote, then the next voter), Clear
vote and Done; Escape and Android back end it too, as does selecting a cell
in another column or switching channel.

**Randomize** acts at once while the open tab has no points. Once it has,
it opens a menu: **Fill the rest** (`completeStageVotes`: every incomplete
ballot in the tab's channels gets its missing slots from the random engine,
every point already given stays; on a combined stage the combined ballots are
then worked out from the halves again) or **Replace all** (`randomizeAll`, as
before).

**Size.** From `md` the modal grows, measured, until the matrix fits: the
table's natural width and height plus the modal's chrome (`--vp-w` /
`--vp-h` on the container, capped by the viewport, never smaller than the
usual 64rem × 720px). It's measured with layout sizes (`offsetWidth`), not
bounding rects: the modal opens scaled to 95% and a transform resizes
nothing, so a rect measured then would stick. The size is kept while Rank
and Totals are open, so switching tabs doesn't resize the modal.

**Start.** The window comes after the stage setup, whose button is "Next: votes"
when predefined votes are on, and its own button starts the stage ("Start Grand
Final", ⌘S). It's off until every voter gave all their points (`getProgress`);
the footer says how many are complete, names the first who aren't and offers
**Fill the rest** (`fillEveryVote`, every channel, whichever is open).

**Closing keeps the votes.** The modal stays mounted between opens, so × and
Close don't ask anything.

**Combined voting** (`docs/combined-voting.md` §3): the halves decide the
ballots. Editing a Jury or Televote cell works the voter's combined ballot out
again; the Combined tab is read-only with a **Set by hand** button that drops
the halves (then the Combined tab is edited itself and the half tabs go).
Validation checks the halves, or the combined ballots once they're set by
hand.

### 3.2 Rank — `rankToStageVotes.ts`

Drag participants into the desired final order; the app generates a realistic
matrix that *respects that order*. The channel switch (the same one as
Detailed's) picks what's ranked: Total, or the jury or televote alone. Opening
the tab makes no votes: without any, it shows the running order with empty points
boxes, and the first drop (or Randomize) makes them. Randomize has "New order"
(`randomizeAll`) and "Same order, new points" (`rankInOrder`). Pipeline
(`generateRankConsistentVotes`):

1. `resolveRankTarget(target, votingMode)` → which engine mode, which channels to
   keep (`mergeChannels`), which channel(s) define the ranking (`rankChannels`).
   For COMBINED: keep and rank only `combined`; the stage has no halves
   afterwards (the change line says so).
2. `buildRankOdds` maps the drag order → an odds map (ordinal, via
   `rankToOdds.ts`), seeding the random engine so its natural output already
   roughly matches the order.
3. `predefineStageVotes(...)` (the shared engine) draws the matrix, with the fan's
   relations (off here until 2027-01-01, so Greece and Cyprus often gave each other nothing).
4. `repairMonotonicTotals` fixes any remaining order inversions with the
   **recipient-swap primitive** (`swapRecipients`): relabel one third-party
   voter's two recipients to move points from the over- to the under-ranked code,
   which keeps every ballot valid. Bounded by `swapCap`. A swap that costs a voter a
   friend is the last one picked.

Guarantee: aggregate totals are non-increasing down the drag order (tail ties at
0 accepted). The order is kept with the votes it made (`RankSession.result`), so
ties stay where they were dropped; once the votes change elsewhere, it's read
from their totals again.

### 3.3 Totals — `totalsToStageVotes.ts`

Type a country's total and the others follow at once: there's no separate
"Generate" step (there was one until 2026-12-31). Typed numbers are **pinned**
(bold); every other number is worked out (faint).

Points move where friends and rivals mind least (`closeness` in `fitChannelToTotals`, from
Settings → Relations): a voter mostly keeps a friend's points while others can give theirs up. The
typed totals always win, and without relations the fit is the same as before.

**A session** (`TotalsSession` in the hook) remembers `base`, the votes before
anything was typed; `full`, the same with its missing ballots drawn at random
(`completeStageVotes`: that's where the first numbers come from on an empty
stage); and `typed`. Each number is fitted from `full` with everything typed so
far, never from the last result, so the order of typing doesn't matter, and
clearing every number brings `base` back, hand-made votes included. The session
counts only while the votes are still the ones it made (`result`): an edit in
Detailed, a new ranking or a preset ends it.

**The fit** (`fitChannelToTotals`), per channel; a channel without a typed number
keeps its ballots:

1. **Targets.** A typed number, capped at what the country can get (`maxFor`:
   every *other* voter's top value). The points left are shared by the others in
   proportion to what they have now (or a preset's numbers), in whole points
   (`shareOut`). When every number is typed and they don't add up to the budget,
   they're scaled to it, and a line over the table says so.
2. **Moves inside ballots.** A voter's 10 and 3 change places, or a value goes to
   a country the voter had left out. Both keep a ballot valid. A move counts only
   if it lowers the squared misses, where a miss on a typed number weighs 200
   times one on a number that follows.
3. **Three phases.** Random improving moves for the typed numbers, voters in random
   order (so a big number is spread over the show, not over its first voters);
   then each voter's best move; then moves that only pass a miss on, until two
   misses meet and cancel.

The seven real finals of 2016–2025 with every total typed come back **exactly**
(`totalsToStageVotes.test.ts`), in a few ms each. The version before missed by 2
points on average and changed 5–10 places, silently.

The seed is one per open window, so the same numbers give the same ballots.

**`blank ≠ 0`**: a typed `0` pins the country to nul points; emptying a field lets
it follow again.

---

## 4. The Totals table (`VotingTotalsView`)

- **A number counts** 350 ms after the last key, on leaving the field, and on ⌘S.
  Enter and the arrows go down the column.
- **Rows keep their places while a field is in use** (the place numbers don't) and
  sort when it's left; otherwise a row would jump away between its two fields.
- **Not possible?** The field shows the number the country really gets, and a line
  under the row says what was typed and what the most (or the closest) is.
- **Points left** per channel stand in the toolbar: the budget minus the typed
  numbers, or how many are too many.
- **Two tables** that read down from 780px, one below. Codes instead of names
  below 420px, unless full names are asked for.
- **Randomize the rest** draws new numbers for everything that isn't typed.

---

## 5. Undo

Every change that rewrites many votes (randomize, a ranking, a typed total,
clearing, a preset, an import) goes through the modal's `change()`: it takes a
snapshot (`votes`, the rank and totals sessions), runs, and leaves a line with
Undo under the toolbar of every tab. Typing one number is one step
(`noteChange`'s `key`). 30 steps are kept. An edit by hand in the matrix ends
the list, because undoing an older change would take the edit with it. That's
why nothing here asks first, except "Set by hand" on combined stages.

---

## 6. Sharing

Users can export images (podium, split table, summary table, breakdown grid)
without running the simulation. The share components consume a small contract —
`rankedCountries`, `getPoints(country, type?)`, and for the grid
`getCellPoints(participant, voter)` — so any data source that produces those
adapters works. Here they always read the matrix (`votesShareHelpers.ts`), also
on Totals: a typed total has its votes at once. `aggregateOnly` is passed for a
combined stage without halves (no jury/televote split). `Breakdown` is off while
there are no votes.

---

## 7. Presets & spreadsheets

- **Presets** (`useVotingPresetsFlow.ts`, `presetMappers.ts`,
  `votingPresetsStore.ts`), on the device only. Two kinds in one list: every vote
  (`detailed`, saved on Detailed and Rank) and totals (`totals`, saved on
  Totals: every country's numbers plus which were `typed`; older ones have no
  `typed`, so all of theirs count as typed). Loading totals opens the Totals
  tab. The pencil renames and leaves the votes alone (it used to save the votes
  on screen over them); saving under a name that exists replaces that preset,
  and the dialog says so first.
- **Spreadsheets** (`voteSpreadsheet.ts`, `voteSpreadsheetParse.ts`,
  `VoteSpreadsheetButtons.tsx`): .xlsx/.xls/.csv import/export of the matrix,
  including drag-and-drop onto the modal body (Detailed mode only). Their format is
  explained in ⋯ → How it works.

---

## 8. File map

**Algorithm (pure, tested):**
- `state/scoreboard/votesPredefinition.ts` — shared Plackett–Luce random engine,
  and `completeStageVotes` ("Fill the rest", `completeStageVotes.test.ts`)
- `state/scoreboard/rankToStageVotes.ts` — Rank pipeline + `swapRecipients` repair
- `state/scoreboard/rankToOdds.ts` — order → odds band
- `state/scoreboard/totalsToStageVotes.ts` — typed totals → ballots (`fitVotesToTotals`)
- `*.test.ts` for `rankToStageVotes` and `totalsToStageVotes`

**Share adapters:**
- `state/scoreboard/manualShareTotalsHelpers.ts` — `getDisplayTotal`
- `state/scoreboard/votesShareHelpers.ts` — from the matrix

**UI:**
- `components/setup/voting-predefinition/VotingPredefinitionModal.tsx` — shell
  (selection, whole-vote mode, the points bar's content, measured size)
- `useVotingPredefinition.ts` — state hook
- `ballotEdits.ts` — pure cell / ballot edits and their outcomes (`ballotEdits.test.ts`)
- `VotingPointsBar.tsx` — the readout line and the points chips under the matrix
- `VotingToolbar.tsx`, `VotingMenuButton.tsx`, `VotingChangeLine.tsx`,
  `VotingFooter.tsx` — what every tab has
- `VotingPredefinitionTable.tsx` — Detailed
- `VotingRankView.tsx` — Rank
- `VotingTotalsView.tsx` — Totals
- `useVotingPresetsFlow.ts`, `presetMappers.ts`, `VotingPresetDialogs.tsx` — presets
- `VoteSpreadsheetButtons.tsx` (its format tooltip only; the buttons themselves
  are used by the simulation stats header), `voteSpreadsheet.ts`,
  `voteSpreadsheetParse.ts` — I/O

**i18n:** keys under `setup.votingPredefinition.*` in all 9 locales
(`messages/{en,de,fr,es,it,pt,pl,uk,gr}.json`).

---

## 9. Testing & verification

- **Unit** (Vitest, `Math.random` mocked with a seeded LCG for determinism):
  `totalsToStageVotes.test.ts` covers the fit (real finals back exactly, valid
  ballots, caps, spread over the voters, scaling);
  `useVotingPredefinition.totals.test.ts` the sessions, Rank and Undo;
  `useVotingPresetsFlow.test.tsx` the presets;
  `rankToStageVotes.test.ts` covers the monotonic-order guarantee, ballot
  validity, and the swap repair; `completeStageVotes.test.ts` covers "Fill
  the rest" (kept points, complete ballots untouched, voter filter, several
  points per entry, combined rebuild); `ballotEdits.test.ts` covers typing,
  picking, moving and whole-vote taps. Run:
  `yarn test:run src/state/scoreboard/ src/components/setup/voting-predefinition/`.
- **Types:** `yarn lint:types-cli` (stricter than the dev build).
- Per project memory, prefer these targeted checks over the noisy global lint/test.

### Invariants any change here must preserve
1. Every mode produces a matrix passing `validateAllBeforeSave` (each voter uses
   each pointsId once, distinct non-self recipients; voters ineligible for a
   channel — by default `WW` for jury — are skipped, see `voterChannels.ts`).
2. Total channel points always equal `voters × Σ(pointsSystem)` — you can't add or
   remove points, only move them between recipients.
3. Totals: `blank ≠ 0`; a number that isn't possible is said in its row, never
   changed silently.
4. The three modes stay in sync through the shared `votes` state.
5. Algorithm modules stay pure (no React/store imports) so they remain unit-testable.
6. A cell edit never changes a ballot silently: every outcome that isn't
   "set" or "cleared" (moved, not in the system, unreachable) is said in the
   points bar, and an invalid value keeps the cell as it was.
