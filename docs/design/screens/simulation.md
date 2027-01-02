# Design: Simulation and winner popup

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Simulation view (`columnLayout/`, `.dp-sim-*`)

The default since 2026-11-14 (a setting brings back the old layout, which
is deprecated: don't design for it); the mechanics are in
`docs/simulation-column-layout.md`. Where the broadcast shows the
spokesperson, the app shows the voter and their controls. The
board rows and the theme's jury points strip (`VotingPointsInfo`) are drawn
by the theme and never restyled here, only sized.

- **Spokesperson column** (desktop ≥1024px, 320–440px wide): one flat
  `--p-950` panel with a hairline border. On top the voter window: the
  voter's flag full-bleed over a flat `--p-900` caption bar (name, then
  "6th of 35 countries"), and a 3px accent progress line under it (the
  round's progress: juries, or the televote points given). The
  window is a flag's own 3:2 at the column's width (it gives way first, down
  to 2:1). Under it the hint (until the first row is tapped; never in the
  televote), the points strip (or the televote field and
  Vote) and At random; Present (CTA) and the options gear stay pinned at the
  bottom, with free space above them. While a presentation runs, the same
  column shows the points strip (read-only), the speed and Pause where
  Present was. The column is as tall as the board while the board fits the
  screen (taller only if its controls need it); with a board taller than the
  screen it takes the screen's height and stays put while the board
  scrolls, and so do the header's actions above it.
- **Phone sheet** (<1024px): the column folded into a bottom sheet. The peek
  keeps the same first line in every round (flag, name, ordinal, Random),
  then the hint and the points strip, or the televote field. Pulling it up
  (the grab handle, or a drag past 28px; the controls follow the finger)
  adds the random scopes, Board columns (Auto / 1 / 2) and Present; the
  presentation options only while presenting. Sheet buttons and segmented
  options are at least 44px tall.
- **Floating stripe** (the minimal view): the board goes wide and centred,
  and one floating stripe keeps the voter and the controls: the points strip
  or televote field, Random, Present, the presentation options (a gear with
  the speed inside) and leave. Starting a presentation changes as little as
  possible: Present turns into Pause, Random and the televote field step out
  and leave their place empty; the stripe keeps its height and width, and
  every control in it is 40px. The progress is a 2px line along its top
  edge (the phone sheet has the same). The header keeps only its title,
  centred over the board, so a screen recording can be posted
  as it is. A presentation runs in either view: the minimal view is one
  switch (header button, Escape, leave), and Present and Pause never change
  it.
- **Televote count** ("Awarded: n / x") is secondary: a quiet "265 / 1044"
  inside the field everywhere; its share is the round's progress line. An
  over-the-limit error floats above the stripe rather than growing it.
- **The televote country by country** (docs/televote-by-country.md) is the jury
  vote again: same rows, window, strip and screens. Only three small things say
  which round it is: "Televote" under the name in the intro, "11th of 36
  televotes" under the flag, and the theme's own televote colour on the points
  just given. Count televotes rather than adding a word before the count: a
  phone cuts "Televote, 11th of 36 countries" off.
- **Real votes label:** while a real show replays, the header's contest
  line says so in words, in its own font and colour: "Eurovision 2008, real
  votes". A what-if names what it changed instead ("Eurovision 2023, juries
  only"). Never a pill or chip after the title: the first version had one and
  read as AI-made. A what-if's winner caption carries the same words ("wins
  Eurovision 2023, juries only").
- **What if…** sits above Next year in the results panel after a real final
  (a surface button; an icon in the stripe). Its dialog is the load dialog's
  frame and rows (`ChoiceRow`, now in `common/`): radio rows for whose votes
  count, a check row for the Rest of the World, and a captioned country
  field ("Leave out the votes of", flags, "Nobody" with no swatch) that adds
  one country at a time, the ones left out listed under it as quiet tiles
  (flag, name, × to count it again; two columns from `2cols`); Replay the
  final waits for a change.
- **Header actions** are 46px (`lg`) on every screen size. The ⋯ menu adds
  "Enable fullscreen mode" (the Settings switch) where the browser has the
  Fullscreen API: not in the apps, not on iPhone Safari.
- **At random:** a labelled group with one `surface` button per scope, each
  naming what gets randomised: the next value ("4 points"), the voter's
  whole vote ("Belgium" over "whole vote"), all juries; in the televote, the
  country and all countries. It replaces Random / Vote randomly / Finish
  randomly. The stripe and the peek have a one-tap Random that repeats the
  jury scope picked last (the next value by default; "whole vote" shows
  under it once that was picked; never "all juries"). On the stripe it is a
  split button: the left part runs it, the chevron opens every scope and
  runs the one picked.
- **The list of lower points** ("List first") takes the board's place, and
  only the board's: the column, sheet or stripe stay, with the next value lit
  in the points strip. Its rows are the theme's board rows without the place
  badge, highest value on top, in one centred column of rows up to 1.45 times
  the board's; two columns only when a long points system doesn't fit in one.
  No title (the voter is named next to it) and no close button: it leaves by
  itself, or on a tap anywhere on it.
- **The intro before each vote** is the one moment that leaves the board's
  place: the voter's name stands there, huge, in the scoreboard's font, and
  the bands or hearts in the flag's colours run behind the header and the
  controls to the edges of the screen, never boxed in. Flat colours, real
  black, nothing across the name while it's read. Two looks (Bands, Heart),
  the theme's own unless one is picked in Settings (docs/vote-intro.md).
- **The flag parade** is the same looks with more words: the number in the
  board's own place badge, the name, then the artist (bold) and the song in
  the scoreboard's font. Each card's colours wipe the last card away, from
  alternating sides, with no empty screen between them. The voter's window
  shows the entry's flag and "7 of 26"; "Skip parade" is a quiet button
  where the points strip was (docs/flag-parade.md).
- **The popups during the vote** ("New leader", "12 points from …") stay out of
  the board: the voter's window shows the theme's own board row, flag and name
  only, under a title in the scoreboard's font, on the theme's background. On
  the voter's line (sheet, stripe) it's the same at 46px, with no background
  of its own. A row under a title can't be taken for the next voter; a big
  flag with a caption could. They take no taps and move nothing around them
  (docs/vote-popups.md).
- **Results so far** take the board's place the same way: a white title in
  the scoreboard's font, centred, over the theme's board rows with their
  places and without last points (the row takes their lane). The first 3, 5
  or 10 are one column of big rows in the middle; everyone keeps the board's
  columns and size, on phones always two columns so nobody is under the sheet.
  After the last jury they stay, the voter window shows the leader ("In the
  lead"), and "Continue to televote" is the one filled
  button, in Present's place (quiet while presenting).
- **The qualifiers** take the board's place once a stage is over
  (docs/qualifiers-screen.md): a white title, the theme's rows with flag and
  name only, in the running order, from the first one down. One column for as
  long as its rows are no smaller than the board's, using the whole height;
  rows are only as wide as the longest name needs, since nothing lines up at
  their right end. Several destinations get a heading each, left over their
  rows. They stay until a tap, and one quiet button in the results goes back
  and forth ("View scoreboard", "Qualifiers"; an icon where a full button
  would shrink the board).
- **Results** take the controls' place (column, sheet or stripe): the
  winner's window after every stage ("wins Semi-Final 1"), so the column
  never shrinks to a few buttons, with Continue the only filled
  button. After a Quick result (docs/quick-result.md), Watch it anyway is a
  surface button above Stats (an icon in the stripe, a third button in the
  winner popup), and the finished board rises in as on a new stage: no
  vote-by-vote replay, no new result screen. A winner with a song gets it as a line of its own under the name
  ("Loreen – Tattoo", the song in white); the stripe leaves it out to keep
  its height. The final televote reveal keeps the controls until the last
  points are given (they are how the viewer gives them), then gets the stage
  to itself: the controls step aside while the bar runs (the results would
  give the winner away) and come back 1.4s after it ends, with "View
  scoreboard" as the filled button.
- **The final reveal's Bar style** is two board rows drawn big: each country's
  card in its row's colours, in the scoreboard font and letter case, meeting
  under the bar, whose two levels take the cards' colours. Rounded themes
  round it like their rows. The names stay below the bar and the flags at the
  outer edges, so the points travelling along it cover neither. The winner
  gets its card's colours swapped on a WINNER tag; the other card darkens.
- **The final reveal side by side** is two board rows with their flags above
  them: the flag at 3:2, waving, never cropped; the total in the points box's
  colours in its inner corner, under it on phones. Waiting, lit and finished
  are the row's own three looks. The winner gets a WINNER tag and a light
  around its box in the 12 points colours, the only ornament; the other box
  darkens. Junior 2026's frames aren't copied: a theme brings the year.
- **Controls side by side are one height**: a select drawn as a button
  (the stage select) matches the button next to it (46px in the column and
  sheet, 35px in the stripe); a label that needs two lines wraps inside it.
- **Segmented choices** (`Segmented`): options in a dark well, the chosen
  one on `--p-750` with a 1px accent ring.
- **Pick qualifiers mode** (semi-finals without points) keeps the same
  layout. The board is the line-up in running order (the theme's
  qualification rows); a qualified row stays in place, dimmed, so nothing
  reflows. The window shows the latest qualifier with "4 of 10 qualified";
  the split screen splits it into the candidates (flush tiles, a 2px seam,
  ringed in the accent on the board too); the stage's end turns it into the
  qualifiers' flags. Under it, "Qualified for the Grand Final" as numbered
  places (dashed outlines while empty), At random ("Next qualifier", "All 6
  left"), Present. Phones and the stripe show the places as a row of flags
  where the jury points strip sits; the split screen floats above them.
- **The way into that mode** is a full-width `surface` button above Present,
  there only until the first point ("Just pick the 10 qualifiers"), and the
  way back takes its exact place ("Give points instead"). It's never filled:
  Present stays the one filled button. Its place stays empty afterwards so
  Present doesn't move. Phones have it in the closed sheet once, then in the
  pulled-up one: a row there costs the board 10% of its rows' size.
- **A flag everyone shares says nothing** (national finals,
  `docs/shared-flag.md`): rows lose it and show the song after the artist,
  medium weight at 72% of the row's own colour, never in capitals, and never
  at the cost of the name. Where a flag would fill a box there's a name card:
  flat `--p-900`, the artist as large as fits at the bottom left, the song
  under it. The winner keeps the flag. Never tint, crop or colour a repeated
  flag to tell entries apart.
- **Scale countdown** (`columnLayout/scale/`, `.dp-scale-*`): the board as
  upright bars, each the theme's board row stood on its end: its flag is the
  foot, the name runs up it, the total sits under it in the points box's
  colours. Only the points just given are coloured (last points; the douze
  colours for a spokesperson's 12), and the juries' flags hang from the top of
  the bar, never in a reserved strip above it. Every bar is always on screen (a
  final on a phone is two rows) and only ever climbs. While every jury gives
  one value the window is that value as a single huge numeral; then it's each
  spokesperson. The column's spare height lists the leaders as board rows.
- The accent fills only Present, Vote, Pause, Continue and View scoreboard;
  everything else is a `surface` button.
- **Shortcut hints** (website, mouse or trackpad): the key in a button's
  top-right corner is plain text, 10px bold in the button's own colour at
  55%, never a keycap, chip or badge. Menu rows show it right-aligned, an
  icon button in its tooltip. Space is drawn as ␣ and Enter as ↵: a
  spelled-out "Leertaste" collides with the label in a narrow button. A hint never changes a fitted
  layout: buttons of 40px and less make room with right padding
  (docs/keyboard-shortcuts.md §3).

## Winner popup (`simulation/winner/`, `.dp-winner-*`)

**The flag is the show.** The one full-screen moment of the simulation, 3 s
after it ends; the mechanics are in `docs/winner-popup.md`.

- **No card.** The board dims (87% black) and the winner stands on it: a flag
  on a pole whose line is the left edge of everything (default), or the
  theme's own board row with the flag hoisted behind it (centred). No glow, no
  sparkles, no "We have a winner!", no count from 0.
- **Type:** the country's name is the headline (800 uppercase, 34–60px), then
  "wins Eurovision 2026 with 519 points" and the song at 16 / 18px 600, 82%
  white, the points and the song's title in white.
- **One motion, one material:** the flag is cloth. It arrives with weight
  (swung or shot up, past its place once) and keeps waving; the words come out
  in one piece from the pole or the row, never line by line. Reduced motion
  fades in the settled picture.
- **Buttons** are `surface` with icons, 46px, two to a row; only a season's way
  on is filled. A quiet close button sits in the screen's top corner.
- **Confetti falls behind the winner,** never over the words.
