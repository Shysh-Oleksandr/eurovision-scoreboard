# Design: Stages: editor, order, setup

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Stage editor (`EventStageModal`, `setup/event-stage/`)

**Say where everyone goes, in places.** A stage ends as a ranking, so "Who
goes through" is written in its terms: one line under the rows reads the
result back ("10 of 15 entries go through.", "Places 1–10: Grand Final,
11–14: Semi-Final 2, 15: out."), with the stage's size only when it's known
(not while earlier stages still send entries in).

- **Name and Voting mode are wells with their caption inside**
  (`dialogFields` `Field`; the voting well covers a native select), and the
  selected voting mode explains itself in one hint line.
- **Two ways to set qualifiers are one segmented well** (How many / Which
  places), not a switch: switching converts the numbers both ways.
- **One row per stage in running order** (`.dp-qual-row`): the stage being
  edited is an outlined row marked "This stage", stages that run earlier
  say "Runs earlier" instead of showing disabled controls, and later stages
  get −/count/+ or a first–last place pair. A row's × appears only when it
  has a value, in a slot kept so the fields never shift. Names wrap to two
  lines; when the list is too narrow for a readable name beside the fields
  (a container query), the fields move under the name.
- **Errors name the rows** while you type ("Place 8 goes to two stages: …",
  "Place 11 has no stage yet.") and outline only the fields involved; a
  half-typed range waits until you leave its row. An empty first field
  shows the next free place as its placeholder.
- **Order is dragged by the grip** (`SortableKnob`, so rows scroll on
  touch). A move that leaves a target running earlier says so under the
  rows, with Undo.
- A small dialog (`Dialog`). Save waits for a change; Enter in any field
  saves; Delete stage is quiet red text at the far left.

## Reorder stages (`StageReorderModal`)

The modal frame (title and ×, no Close bar; full screen on phones) around
the stage editor's rows (`.dp-qual-row`): a grip, the stage number as the
board's place badge, the name with where its entries go ("10 go to Grand
Final"), and a quiet trash that turns red on hover and asks first. The last
stage is an outlined row with "Runs last" and no grip or delete. Moves apply
at once; the moved row keeps an accent ring until the next move. The grip is
a button: ↑ / ↓ move the row and a live region says where it went. A move
that leaves a target running earlier drops it (`stageOrder.ts`) and says so
under the rows with Undo, as in the stage editor.

## Stage setup (`PostSetupModal`, `setup/post-setup/`, `.dp-ss-*`)

**The last look before the show.** Start opens it before each stage. The
libraries' frame at 1040 × 740: the stage's name as the title, Running order
/ Voters / Odds / General as the segmented well beside it (under it when they
don't fit, fitted with `useFitStep`: then the short "Order" label, then less
padding; always under it on phones), × to close. The footer reads the stage
back ("15 entries, 17 voters", a hairline, the voting mode) beside a quiet
Cancel, Quick result (a surface button whose menu names outcomes, This
stage / The whole contest; one tap on the last stage; an icon on phones) and
Start, the one filled button ("Next: votes" with an arrow when predefined
votes are on: that window comes first); phones keep Quick result's icon and Start. Closing asks
first only when something differs from what the modal opened with (Undo back
to the start counts as nothing). Each tab mounts on its first visit and
scrolls on its own.

- **Bulk changes are one menu that names outcomes**, as in Odds: the running
  order's Order (The year's real running order, A to Z, Z to A, Shuffle,
  Draw halves with its explanation, Remove halves, Back to the saved order) and the voters' Set voters
  ("Replace the list with": the year's real voters, this stage's entries,
  entries from other stages, every entry; then the sorts, then Clear all in
  red text). Each leaves a line under the toolbar with Undo; the line is the
  tab's help until then. No rows of unlabeled icons.
- **The running order is the board before the first vote**: the theme's jury
  rows (`useBoardRowLook`, `BoardFlag`, `BoardCap`), numbered outside the row,
  in two columns that read down from 600px (one on phones). Drawn halves are
  the two columns; the points box of each row moves it to the other half.
  Songs and Share are surface buttons in the toolbar (icons only on phones).
  When the contest has songs, each row has a quiet line under it ("Loreen –
  Tattoo", 12.5px, the song a step brighter), never inside the row
  (docs/entry-songs.md).
- **Voters are numbered**, because the order is the spokespersons' order, as
  quiet tiles with a quiet line under the name only for exceptions (Auto-Q,
  the stage a voter performs in, Jury only); one column on phones so names
  never become stubs. Add voters is a 336px column beside them (search, one
  Group caption select, the group's countries with their stage, "18
  countries" with Add all) and the simulation's sheet behind Add on phones.
- **Channels is a labelled toggle** that turns the voters into a table that
  keeps its labels: Jury and Televote columns with the stats' swatches and
  the counts in the headers, 44px check buttons, the last channel locked.
  No channel empty: the error bar above the footer offers both fixes in place.
- **General** is the stage editor's voting well with its hint, the televote
  country by country right under it (it says how that mode's televote runs), then pressed
  toggles with a check (`StageToggle`) whose hint says whether the stage
  follows Settings, then Points with "Same as Settings." or "Only this
  stage. Use Settings' points", a preset well, and each points system as a
  strip of tiles in a well: the value as a field, its star (the douze
  animation) and × inside the tile, a dashed + tile, a legend under it.
- Buttons inside sortable rows use `noDrag` so a tap never starts a drag; a
  dragged row lives in `<body>` (`dp-ss-dragged`, above the modal).
