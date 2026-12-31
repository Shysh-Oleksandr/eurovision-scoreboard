# Design: Settings

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Settings modal and Odds (`settings/`, `.dp-settings-*`, `.dp-odds-*`)

**The libraries' frame, the simulation's layout.** Settings uses the
libraries' frame (`SettingsModal`, `SegmentedTabs`): the title with
General / Odds / Relations beside it and × in the header; on phones the
tabs sit in a bar at the bottom. Each tab scrolls on its own and is
remembered. General and Relations keep their own content inside it.

- **Odds is the board with its column** (`OddsSettings`): the countries on
  the left, one 288px column of controls on the right that stays put
  (sticky) while the list scrolls under its sticky header. In order: Numbers
  / Ranking, Jury / Televote (Ranking), one line of help or the last
  change's line with Undo, Set all odds, then Randomness and Points spread
  under a hairline. Narrower than 700px (a container query, so the stage
  setup's Odds tab gets it on narrow windows too) the column folds above the list: Numbers
  / Ranking shares a row with "Set all", and the two sliders become caption
  combos (name over value) that open their slider in place.
- **Numbers is a table that keeps its labels** (`OddsTable`): flag, name,
  then Jury and Televote fields under column headers with the stats
  Summary's swatches (white 45%, accent). Headers sort on click (A–Z,
  highest first), never while typing. Fields are text with the decimal
  keypad, right-aligned tabular figures in the language's decimal mark;
  Enter / ↓ / ↑ move down and up a column; empty shows a faint 50; over
  1000 is outlined red while typed and becomes 1000.
- **Ranking is the scoreboard it predicts** (`OddsRankList`): the theme's
  jury rows (`BoardFlag`, `BoardCap` widened for "83.5") with the country's
  real odds in the points box, places in their own column that stays put
  while a row is dragged. No medal colours, no coloured side bars. A drop
  re-spaces the channel; the help line says so before, and the change's
  line with Undo after, while the dropped row keeps an accent ring.
  Keyboard: Space picks a row up, arrows move it, Space puts it down.
- **Bulk changes are one menu that names outcomes** (Set all odds): Default
  odds ("Based on the real 2026 results"), Even odds, Random odds, the two
  copy directions, and in a stage's override Global odds first. Each leaves
  a line ("Every country is at 50. Undo") until the next change; never a
  row of equal uppercase buttons.
