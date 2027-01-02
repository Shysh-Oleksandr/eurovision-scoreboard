# Design: Stats

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Stats modal (`simulation/finalStats/`, `.dp-stats-*`)

**Tables that keep their labels.** A finished stage's stats in six views:
Summary (the one it opens on), Split, 12 points (Top points), Breakdown,
Votes (the voting graphic) and Voting data. One flat `--p-950` surface; the views are the
modal's own components (`SummaryView`, `SplitView`, `TopPointsView`,
`BreakdownView`, `VotesView`), and each has a share image like it (below),
except Voting data, which offers no Share.

- **Header:** the modal frame (`placement: 'stack'`): "Stats", the six views
  as its tabs, Share (`cta`) and ×. Phones have the same, the views on a row
  under the title that scrolls and keeps the open one in sight; no bar at the
  bottom.
- **Controls row** under it, fitted by `useFitStep`: the stage's name as a
  title (a combo with a "Stage" caption and a menu once two stages have
  finished), then the Total / Jury / Televote switch (Breakdown; Split below
  720px, where it picks the one list shown) and the website's Export. The
  switch takes its own row when they don't fit.
- **Tables:** hairlines between rows only, no vertical rules; numbers
  right-aligned in tabular figures; headers in sentence case at 12.5px 700
  (70%). Each view scrolls in its own box, so the header row stays on top
  and the first column (place, flag, name) stays on the left.
- **Summary** draws each entry's total against the winner's as a 4px bar
  under the name, split into jury (white at 45%) and televote (the accent);
  the same two swatches mark the column headers. Each channel shows points,
  then the place in ordinal form (stacked below 560px).
- **Split** groups the three rankings by spacing (32px between groups), not
  rules. Pointing at an entry lights it in every list, its name in the
  accent tint.
- **Breakdown** codes the voters (ALB, ARM…) under their flags; below 560px
  the frozen column shows codes instead of names. Shading is white, growing
  with the points (26% at the top value, curved so high values stand out);
  the top value (a 12, or 24 for a jury and televote 12 in Total) is in the
  accent tint. A country's own cell is a dim "–". Pointing at or tapping a
  cell lights its row and column, outlines the cell in the accent and says
  the vote in the line above the table ("Croatia gave Israel 16 points: jury
  8, televote 8"); a ramp on that line's right reads the shading.
- **12 points** (`TopPointsView`, `topPointsData.ts`) lists who got the
  stage's top score and from whom, the Wikipedia table done as rows. The
  top score is read off the ballots (a 12, or a custom system's top), so
  the tab says "12 points" when every channel shares it, else "Top points".
  Jury and televote sit side by side (the swatches in their headers, the
  top score on the right), one by a Jury / Televote switch below 720px.
  A row is the count (once per group of equal counts, a stronger rule
  above each group), the entry's flag and name (a button: it opens the
  Votes tab on that entry) and its givers as chips (flag + name, sorted by
  name; flag + code below 560px; "×2" when one voter gave it twice). Rows
  tie by final place. Entries with none close the list in one muted
  "Got none:" line. Pointing at or tapping any country lights it
  everywhere, the chip in an accent tint. A channel whose ballots don't
  add up to the board (a televote typed in by hand) says so instead of
  listing anything. Breakdown and Votes, and their share images, then show
  the jury's points alone with one line saying why; where only the televote
  would be left, just the note.
  A "12 points / All scores" switch beside the stage swaps the rows for
  the countback (`ScoreTableView`, `scoreTableData.ts`): the Breakdown's
  matrix with a Countries column (how many gave it points) and one column
  per score on the ballots (12, 10 … 1), counts shaded white by the
  highest count, the top score's column in the accent. One vote at a
  time (the Jury / Televote switch stays at every width), ranked by
  points, then countries, then more of the highest scores. Where entries
  level on points split, the deciding cells are outlined in the accent
  and the line above the table says what the outline means.
- **Votes** (`votes/`) is the one graphic among the tables, so it gets the
  boldness: one country in the middle, a ring of round flags around it
  (everyone who gave it points, or every entry it gave points to), sized
  by area, the biggest just after 12 o'clock and clockwise down to the
  least, each joined to the middle by a spoke (white, stronger with the
  points; an arrowhead past its middle shows the way). It sits in a dark
  well (the share picture slot's) under the controls row: a band with the
  middle's name (20px / 17px, 800), its artist and song when it has one
  ("Loreen – Tattoo", 13px, the song white; the flags' hover cards repeat
  it under the name), one plain line
  ("Winner, 576 points from 36 countries") and the key to the pills with the view's totals
  ("289 Jury, 287 Televote" as pills), Received / Given on the right; a
  toolbar with Countries, the "Jury and televote" toggle (a check and the
  two swatches; the label goes before the swatches do), and Replay / Full
  screen. Jury pills are near-white with `--p-950` ink, televote pills the
  accent with its ink (the stats' swatches), just outside the flag's rim
  so they never cover its number, always jury counter-clockwise of
  televote. They start hidden when the ring is too crowded for them
  (under 44px of ring per flag: a final on a phone) until the toggle says
  otherwise. Numbers sit on a dark radial scrim inside the flag with a
  tight dark edge, so they read on white fields. The middle flag is
  ringed in the accent, and when its country both got and gave points a
  click on it switches Received / Given (it grows 4% when pointed at, and
  a small pill over it says "Switch to Given"); a pointed flag grows 7% with an accent ring and
  its spoke in the accent, and its card floats beside it (the popovers'
  shadow): name, place line, the Breakdown's sentence ("Denmark gave
  Bulgaria 24 points"), the two pills. On touch the first tap shows the
  card with Open, so a tap never opens a country by surprise. Countries
  lists the entries as the theme's board rows (numbered by place, reading
  down the columns) and the voting-only countries as quiet tiles whose
  names wrap rather than cut, the middle one ringed. Zero points is "Nul
  points" (the surface's one fan line).
- **Voting data** (`votingData/`, docs/voting-data.md) is the Breakdown's
  table for one voting country: every song in running order (codes below
  560px), then groups set apart by spacing (Jurors A…, Jury, Televote; with
  halves Ranks and Ballot) under group headers with the swatches. Juror
  cells are shaded white by rank inside the points zone, a 1st in the
  accent tint; points cells as in the Breakdown; a rank that earned nothing
  is dim, one that isn't known (real shows) a dim "–". Fixed layout: the
  country column and the gaps keep their width, cells share the rest
  between 40 and 88px, so a two-column voter never stretches. The controls
  row adds the Country combo with previous / next and, on the right, the
  Jurors stepper (the contest's jury size, the simulation's well with − / +);
  below 720px a Jury / Televote switch shows one channel. The line above
  says the pointed cell, else a note with an info icon (real show, totals,
  one-channel voter), else how to read it.
- **The voting graphic moves, the tables don't.** Entrance (and Replay, and
  a pick from the list): the middle opens, the ring's flags land as dots
  (from just outside for Received, out of the middle for Given), then the
  sweep: clockwise each flag grows to its size, its spoke draws in and the
  middle's total counts up with it (about 1.5s for a final). A clicked
  flag (the usual way to explore) is quicker: it comes in to the middle
  while the flags in both views travel round the ring to their new places
  (elliptic polar paths, so nothing cuts across the middle; clockwise
  movers take an inner lane a flag's width inside the ring, the others
  stay on it), the old middle leaving a beat later beneath it, then a
  short sweep; numbers read within about a second. A flag that
  lands under a resting pointer isn't hovered until the pointer moves.
  Resizes snap, except during a move: then the move re-aims at the new
  layout (the band gains a line as the list closes or the name changes);
  reduced motion fades the finished ring in.

## Share images (`finalStats/image/`, `.dp-simg-*`)

What people see outside the app, mostly on a phone: the window's views as
still pictures, with the same bars, swatches, codes, shading and words.
`StatsImage` picks one; the graphics `StatsElement` draws it.

- **Bigger than the window.** Judge a picture 390px wide: names are about
  11px there in Summary (12px in a top 10), 9px in Split (10px). Places offers All or
  Top 10. The Breakdown stays a full-size file.
- **First place is the big row**: flag, name and total larger, its song under
  the name. No medals, no tint. Bars start at the same place in every row, or
  they can't be compared.
- **White text sits on `--p-950`**, the windows' surface, with the theme's
  picture at 13% over it. Never on the theme's own shade: light themes made
  the old tables unreadable. More picture than that takes the 70% text under
  4.5:1.
- **Fixed widths**, no tables sized by their content: what's measured is what's
  exported. Only the picture sets the width: a long contest title wraps, in
  balanced lines, and never widens it (`wrap: 'content'`). A long name takes
  two lines, a long word a smaller size, never a split.
- **Points with decimals or four digits** widen the picture and its number
  columns (`data-long`). Check a split points system in the 2023 theme, whose
  font runs wide.
- **Votes** is the ring standing still (same `layoutRing`, `pillPoint`,
  `spokeGeometry`), the country's name as the headline. Share opens it on the
  country and direction in the window; the options can change both.
- **12 points** stacks the jury's list over the televote's, givers by flag and
  code, six to a line.
