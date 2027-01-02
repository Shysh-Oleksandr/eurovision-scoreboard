# Design: Settings

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Settings modal and Odds (`settings/`, `.dp-settings-*`, `.dp-odds-*`)

**The libraries' frame, the simulation's layout.** Settings uses the
libraries' frame (`SettingsModal`, `SegmentedTabs`): the title with
General / Odds / Relations beside it and × in the header; on phones the
tabs sit in a bar at the bottom. Each tab scrolls on its own and is
remembered.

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

## Relations (`settings/RelationsSettings.tsx`, `settings/relations/`, `.dp-rel-*`)

**One question, answered for one country: who are its friends and rivals?**
Odds' layout (`.dp-odds-*`): the list on the left, the 288px column on the
right, folded above the list when narrower than 700px.

- **A country's table** (`CountryTable`): what it gives each of the others and
  what they give it, side by side, like Odds' Jury and Televote. It has every
  relation in effect, whichever set it comes from; the sets aren't named in
  the rows. Countries outside the contest come last, under "Not in …". The
  order is set when the country or the sets change, so a row never moves or
  goes while its value changes.
- **Words first, the number second** ("Much more +77"). Warmer accent = closer
  friend, near black = rival, a plain well = no effect. No colours of its own.
- **A press opens the pair in place** (`PairEditor`): a slider for each
  direction, "Same both ways" (most changes are), what it does to the points,
  and the way back. A changed value keeps a dot.
- **What a change does is said in points** ("10 in the televote instead of
  4"), averages from the real engine with the fan's odds. Never a sure result.
- **The example vote** stands under the table on the theme's rows, a heart
  beside friends. Its text says it's one of many. It keeps its seed, so a
  change shows only what it moved.
- **Built in is one choice:** The strongest / All since 2004 / None, only
  mine. Blocs keep a switch each.
- **Blocs are voting grids** (`BlocGrid`): rows give, columns get. Names
  become the board's short codes on phones. One is open at a time; above 24
  countries there's no grid.
- **Your changes are a line in the column** ("You changed 5 votes. Show / Back
  to the defaults"), not a section. What changes many values leaves a line
  with Undo, as in Odds. Deleting a bloc doesn't ask: Undo is in the toast.
- **Off dims everything but the switch and the example**, and takes it out of
  the keyboard's way (`inert`).

## General (`settings/general/`, `.dp-set-*`)

One list, `model/settingsModel.tsx`, drives the groups, the search, What's
new's links and the rows. Adding a setting is an entry there, with its texts
in nine languages.

- **Six groups:** The show, Points, Scoreboard, Sound, App, Keyboard shortcuts.
  The show runs **in show order** (before the vote, jury vote, televote,
  qualifiers and winner) on one page; its parts are in the navigation too and
  follow the scroll. A new screen or popup of the show goes where it happens.
- **The groups stand beside the settings, which scroll alone.** Up to 720px
  they're a row over them, words only, and the search waits behind an icon in
  the header.
- **A setting is a line:** its name, one line of plain words about it, its
  control at the right. When both don't fit, the control goes under the words
  and takes the line. No ⓘ: if a line isn't enough, the setting is too
  complicated. No line that repeats the name.
- **A switch and its style are one choice** ("Raised flag / Scoreboard row /
  Off"), not a switch with a list under it. The stored keys stay
  (`model/choices.ts`), so accounts and older versions keep working. A merged
  id becomes an alias, so old links still open it.
- **Which control:** a switch for on and off; side by side for two to four
  short names; a list for more or longer ones; **pictures when it's about how
  something looks** (Jury points, Final reveal, Winner). Off comes last.
- **Pictures** (`pictures/`) are small drawings in the theme's jury colours and
  row shape, on a darkened page. They show the difference, not the screen.
- **A setting another choice makes useless goes** (`needs`), wherever it stands:
  with the televote country by country there's no final reveal to pick. The
  search still finds it and says which option it needs.
- **Settings of a setting** sit under it, indented, only while they do
  something. Rare ones wait behind a line ("Amount, length and speed").
- **Preview** plays what's picked, over the window, next to the choice.
- **Scoreboard keeps a preview in sight** (`ScoreboardPreview`): the open
  contest's header, the theme's own rows, and flags as lists show them. Every
  setting of that group that can be seen shows there at once.
- **The search** looks through names, lines and options, in Odds and Relations
  too. A setting of another one says which, and whether that one is off.
- **What belongs to a contest isn't here:** its name, year and host are in the
  contest card's Edit details, for every contest (`DeviceDetailsDialog` when
  the account has none to edit).
- **Reset** (`state/resetSettings.ts`) puts back settings, points, odds,
  relations and presentation options. The open contest, the show and what the
  fan made stay. Something new kept among the settings that isn't a setting
  goes in its `KEPT_KEYS`.
- **Taking a setting out:** remove its key and code, and list the key in
  `RETIRED_SETTINGS` (`generalStore.ts`).
