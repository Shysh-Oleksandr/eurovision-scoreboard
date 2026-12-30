# Allocation draw

The semi-final allocation draw lets a user put the semi-finalists "into the
draw", split them into pots and draw them into the semi-finals and halves, the
way the EBU does every January. Official rules apply with no configuration;
everything else sits behind **Customize**. This document covers the parts that
are not obvious from the code. The plan that led here is
[plans/allocation-draw-plan.md](plans/allocation-draw-plan.md); the design
handoff lives in `currentTask/design_handoff_allocation_draw/`.

## 1. Model

- **Waiting countries** are ordinary participants assigned to
  `CountryAssignmentGroup.TO_BE_DRAWN` in `eventAssignments`. They count as
  participants (`getContestParticipants`) and have no stage. A saved snapshot
  keeps them as `setup.toBeDrawn` (a season's pre-draw main contest is saved
  and loaded on every switch), but a contest cannot start with countries
  waiting: `validateEventSetup` refuses and the footer CTA becomes "Go to
  the draw".
  Lineup list id: `group:TO_BE_DRAWN` (`listIds.ts`), drop zone id the same.
- **Draw state** is `useAllocationDrawStore` (`src/state/allocationDrawStore.ts`,
  persisted as `allocation-draw-storage`): `enabled` (draw mode), `waitingFrom`
  (where each waiting country came from, for "Put them back where they were"),
  `votesIn` (pre-qualified "Votes in" pins), `rules` and `drawn` (what a
  finished draw left per stage: code, members, voters, order mode, and the
  order the countries were drawn in, `drawOrder`, for the share image). It resets
  with the line-up on a year change (`updateCountriesForYear`) and is hydrated
  from `snapshot.setup.allocationDraw` on contest load.
- **Pins live in the line-up, not in Customize.** In draw mode every country
  inside a semi is *fixed* (it stays, only its half is drawn); a pre-qualified
  country's tile menu gets "Votes in: Drawn / Semi-Final 1 / …". Moving a
  country out of a stage drops its pin (`LineupProvider.move`).
- **Halves** are `EventStage.firstHalfSize` next to `runningOrder`
  (snapshot: `stages[].firstHalfSize`). Absent = no halves.
- **Official pots** are the optional `pot` field on semi-finalists in
  `public/data/countries/countries-YYYY.json`, curated for 2022–2026 (sources:
  eurovision.tv / Eurovisionworld / escXtra pot announcements). Years without
  it fall back to "Based on voting history".
- **Editions before their draw** mark the semi-finalists
  `"semiFinalGroup": "TO_BE_DRAWN"` in the countries JSON (ESC 2027). Such a
  line-up opens with empty SF1 + SF2, those countries waiting and draw mode on
  (`useInitialLineup`, `useCountryAssignments` → `enterPendingDraw`).
  `enterPendingDraw` records an alphabetical split as their `waitingFrom`
  (balanced, the odd one to the later semi: 15 + 16), so "Put them back where
  they were" fills the semis A–Z instead of emptying them into the pool. The
  pre-qualified then vote in no semi (the year data has no
  `aqSemiFinalGroup`). In Grand Final only mode they are simply not qualified.
- **"Drawn" chip**: `drawn[stageId]` is shown only while
  `isDrawnInfoCurrent(info, currentCodes)` — i.e. the stage still holds exactly
  the drawn line-up — so no move hook is needed to clear it.

## 2. Engine (`src/state/allocationDraw/`, pure, Vitest)

- `rng.ts` — string hash + mulberry32, Fisher–Yates `shuffle` (also used by the
  Running Order tab and the Voters tab instead of `sort(() => Math.random() - 0.5)`),
  draw codes (`XXX-XXX`). The code is internal only: it seeds the plan and the
  Apply shuffles so a plan is reproducible in memory, but there is no UI to
  enter or copy one (the "Repeat a draw" rule was dropped on 2026-10-03 as not
  worth its surface).
- `engine.ts` — `check(input)` returns a structured `DrawError`
  (`fewSemis | empty | sizesSum | semiFull | potFixed | preqFixed | noFit`);
  `solve(input, code)` returns a `DrawPlan` whose `steps` are the ceremony
  order (group intros, then one step per country). Even split backtracks over
  the pots' per-semi counts until every semi lands on its size with the fixed
  countries where they are. Sizes: balanced `floor(N/k)` with the remainder on
  the *later* semis (2025: 15/16), or custom. Pre-qualified: `floor/ceil(m/k)`
  honouring pins. Same input + same code = same plan.
- `pots.ts` — `resolvePots` (official → nearest pot for extras; history
  clustering; custom; none) and `historyPots`: balanced clustering on the
  symmetric affinity (greedy seeding by the strongest pairs, then pairwise-swap
  local search; countries without data fill the remaining seats).
  `potSizeFor(semis)` = 6 for two or three semis.
- `affinity.ts` — the symmetric matrix from `diasporaPresets.json` (every
  preset layer, regardless of the user's diaspora settings). Loaded lazily by
  `useDrawAffinity` so the 46 KB JSON only ships with the draw.
- `drawInput.ts` — builds the engine input from stages + assignments + the
  store. Drawable semis = every stage with `qualifiesTo` except the last; the
  final = the last stage by order; pre-qualified = countries in the final.
  The draw fills the *first round* by default (`getDefaultDrawSemis`): the
  drawable stages no other stage qualifies into, so heats → semi-finals →
  final draws into the heats only. If that leaves fewer than two (a small
  pre-qualifying round feeding semis), it falls back to every drawable stage.
  Customize → "Choose" (shown with three or more drawable stages) starts from
  the same set; `semisPick` stores explicit ticks either way.
- The engine is translation-free. `allocation-draw/drawCopy.ts` turns steps,
  errors, intro lines and the Grand Final description into copy
  (`setup.allocationDraw.*` in `messages/en.json`; other locales fall back).

## 3. UI (`src/components/setup/allocation-draw/`)

- `drawShare.ts` (+ test) — the share image's rows from a plan or from the
  line-up (see "Share the draw" below).
- `useAllocationDraw` computes the model once in `EventSetupModal` and shares
  it through `AllocationDrawProvider`: availability (needs ≥ 2 drawable semis
  and not GF-only), input, `check` error, target sizes, waiting codes.
- Line-up: `ToBeDrawnCard` (pot rows are display only), `DrawPlaceholderTile`
  ("+N from the draw" / "N too many fixed"), pins on `CountryTile`, `DrawnChip`,
  the Grand Final description, the contest-card toggle (`DrawToggleButton`,
  phone: first item of the ⋯ menu) and the enter / leave choice dialogs
  (`DrawModeDialogs`, state in `drawUiStore`). A disabled toggle stays
  clickable and explains itself in an anchored menu (`variant: 'note'`).
- `AllocationDrawModal` is the window: Ready / Drawing / Done / Error in one
  layout, `CustomizePanel` as a drawer (custom pots: tap a chip for a "Move
  to Pot N" menu, or drag it onto another pot), Space = Draw next, Esc closes
  the drawer then the window, `aria-live` announcements. The exact-positions
  lane fills column by column (1…⌈n/2⌉ down the first column), like a
  scoreboard. The look is described in DESIGN.md ("Allocation draw").
- **Window height.** The spotlight takes whatever the pots and the semis leave
  (`.dp-dw-spotlight`), and the drawn country's size steps with the window's
  height (below 780px, 780, 860): the semis have to stay in view, since that's
  where the flags land. Exact positions are twice as tall, so there it stays
  at the small step (`data-compact`).
- `useDrawCeremony` holds the ceremony state and builds **one GSAP timeline
  per step** (timings from the handoff §7, `timeScale` 0.5 / 0.75 / 1 / 2 / 5,
  `prefers-reduced-motion` = fades only). The timelines only mutate
  attributes, text, classes and inline styles of React-rendered nodes, never
  their structure, and the React state is committed at the end of each step so
  the re-render lands on the same DOM. A reveal cut short (Skip to result,
  Close) leaves changes on nodes React sees no reason to re-render, so
  `stopAll` puts them back (`clearReveal`). Flyers are appended to a dedicated
  empty layer.
- **The flag's flight** (`flightBetween`, `containedRect`). Out of the pot it's
  the spotlight's own `<img>` that moves: laid out at full size from the
  start, scaled *down* onto the pot's flag and released to its place. Never
  scale a small flag up (the browser draws the layer once, at the small size,
  so it arrives blurred) and never swap pictures on arrival (it shows as a
  jump). The pot's copy disappears in the same frame. To the slot a full-size
  copy is scaled down the same way and fades over the slot's own flag, which
  lies on the same pixels; then the board row opens from the flag to the
  right (`data-slot-row`, `clip-path`). Boxes have different shapes, so
  flights are measured between the pictures inside them (`object-contain`),
  and relative to the flyer layer, not the window, whose border would put
  them 1px off. The country leaving the spotlight fades out as a clone.
- **Targets** are addressed with `data-*` attributes
  (`data-pc`, `data-fx`, `data-slot`, `data-lane`, `data-panel`, `data-vl`,
  `data-spot`). "Draw next" during a reveal jumps it to its end
  (`progress(1)`) and schedules the next step after the commit.
- `applyDraw.ts` — Apply writes assignments, each semi's `runningOrder`
  (first half then second, each shuffled with `rng(code + ':ro')`; or the
  drawn positions) and `firstHalfSize`, the voters (entrants, any extra voter
  that is neither a semi-finalist nor pre-qualified such as Rest of the World,
  then the drawn pre-qualified), clears the semis' predefined votes, records
  `drawn` and turns draw mode off. The Done-state warning ("…already has votes
  set up", "Apply and reset votes") lists only semis with predefined votes
  *enabled* (`stagesWithVotes`); with them off, the stored votes are random
  leftovers from the last Start (persisted) and are cleared silently.
- Running order tab: `useRunningOrder` keeps `firstHalfSize`; A–Z / Z–A /
  Shuffle (the Order menu) work inside each half. From 600px the halves are
  the two columns (first left, second right, placed with `--ro-col` /
  `--ro-row`); on phones they stack under "First half" / "Second half"
  headers. Dragging across moves the country to the other half (the split
  moves with it), and every row's points box is a "Move to the other half"
  button that puts it first in that half (keyboard-friendly stand-in for
  dropping across). Both leave "Greece moved to the second half. Undo" under
  the toolbar instead of a toast. The headers are plain children of the
  `react-easy-sort` list (only `SortableItem`s register as items, so indices
  are unaffected). A stage without halves (the Grand Final, custom contests)
  offers **Draw halves** in the Order menu: a random order split ⌊n/2⌋ /
  ⌈n/2⌉, the way the final's halves (and the host's exact slot, which is just
  its position in that order) are drawn; **Remove halves** undoes it.
- **Share the draw** (`ShareDrawModal`, the share modal's frame from
  graphics-studio.md §6): an image of the semi-finals, from two places. The
  draw window's Done state has a Share button next to Redraw (the plan,
  before Apply: `drawShareFromPlan`); after Apply, a semi's "Drawn" chip is
  a button that opens the same image for every semi still holding that
  draw's countries (`LineupDrawShare` → `drawShareFromLineup`, by draw
  `code` + `isDrawnInfoCurrent`). Halves follow the current running order
  and `firstHalfSize` (a country moved across shows there); inside a half
  countries keep the order they were drawn in (`drawn[stage].drawOrder`,
  recorded by Apply; older draws fall back to the running order), so the
  image is the same before and after Apply. Exact positions list the
  running order numbered; "no order" lists A–Z. Options: Format, Text,
  Flags (hearts by default, or the theme's flags), and "Pre-qualified
  voters" (off by default; only shown when the draw placed any). The
  choices live in `drawUiStore.shareOptions` for the session. The image is
  a design with one `draw` element (graphics-studio.md §3), so "Open in
  the graphics editor" works as for the other share images. While the
  share modal is open the draw window ignores Space / Esc.
- Default semi voters (no draw): `usePostSetupStageForm` now adds the
  pre-qualified countries whose year-data `aqSemiFinalGroup` names the stage,
  as long as they take part elsewhere in the contest, so year presets vote
  the official way out of the box.

## 4. Persistence

`buildContestSnapshotFromStores` writes `stages[].firstHalfSize` and
`setup.allocationDraw = { rules?, drawn? }` only when they differ from a fresh
contest, so existing contests keep their fingerprint; the fingerprint and
`useContestDirtyState` include them. The backend stores the snapshot as an
opaque blob — no backend change.

## 5. Deliberately not built

- **Replay / share a draw by code.** Dropped (2026-10-03): too few users would
  use it for the UI surface it costs. The seed still exists internally.
- **The "board" layout** of the draw window (prototype `lay-board`: pots in a
  left column, a compact spotlight banner, semis as dense tables with 29px
  rows). It only pays off when the broadcast layout gets too tall: 3+ semis
  or 40+ entrants, where names of every placed country should stay readable
  without scrolling. Revisit only if such contests show up in feedback.
- **Final-half ceremony at qualification time.** The Grand Final gets its
  halves from the "Draw halves" action instead of an animated draw after each
  semi; the effect on the running order is identical.
