# Design: Trivia

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Trivia: Guess the entry (`src/trivia/`, `docs/trivia.md`)

**The puzzle plays like the show.** The theme's own pieces, sized and
never redrawn; the one loud moment is the answer landing.

- **The card** sits in the setup's Calendar row right after the Calendar
  tile: the quiet event card (`dp-cal-card`), its box counting like the
  board's points box: 12 to win, then today's points so far ("1 of 3
  done"), all three done in the douze colours with the streak. Before the
  first puzzle it counts the days. It stays in the row when the calendar
  row is switched off.
- **The frame** is the libraries' (`FramedModal`), full screen on phones,
  titled Trivia, with Today, Road, Years and Quiz as its tabs. Today's board starts with Easy,
  Medium and Hard as a switch (a done level shows its points in the
  accent) and a line naming the level ("Medium: any finalist since 2000"),
  so players know what to expect. The guesses are a board on
  top; the sheet under it (the left column from `2cols`) holds the clue
  window, the points strip, the points at stake with "N entries still fit"
  (a link, opening the list as board rows; from clue 5, clue 3 on Easy,
  quiet "Still fits opens at clue 5" text before) and the search.
- **Guesses are board rows** (`TriviaRow`: the theme's jury row, flag,
  country, the year in the points box) with the song and result under them
  and three marks beside: country (a pin for the same region), year and
  place (arrows point to where the answer is). Filled is right, ringed is
  close, quiet is off: no coloured tile grid.
- **The points strip** is the theme's own points strip (`panelInfo`
  colours, round or square as the theme's rows are): 12 10 8 7 6 5, each
  chip with its clue's name. A miss empties a chip and opens the next
  clue; open chips can be tapped to read that clue again.
- **The moment**: the solved answer's row drops into its slot and its
  points box pops in the douze colours (`dp-trivia-land`, once, not on
  reopening; none under reduced motion). A miss ends on "Nul points today"
  with the answer in the out colours.
- The search results are board rows too (with the song, never a place or
  points), opening above the field on phones and below it on wider screens.
- Hearts, not squares, in the shared text; one fan-voice line ("Nul points
  today"); the streak in plain words, no flame.
- **Years** (the fourth tab) is a map, not a course: a tile per final
  since 1975 grouped by decade, each with the host heart, the year, the
  city (or "N of M" once started) and a thin accent progress line; a
  finished board shows its points and a tick. All open, nothing locked, no
  badges. A year opens as its scoreboard: unsolved rows are dashed "?"
  pills with their points, found rows become the theme's board rows (a
  missed one in the out colours). The sheet asks about one row at a time
  ("Who finished 1st with 281 points?") with the same clue window and
  points strip; the candidates are that final's countries as a plain grid
  of flag buttons.

- **The road** is a path, not a list or a course: diamonds (the board
  rows' corners: round in rounded themes, nearly square otherwise) that
  stand up like blocks, a face over the same colour darker 8px below (the
  face lifts on hover and presses down when tapped), on a zig-zag with a
  dotted trail, the travelled part in the accent. Open
  tiles are the surface with their number, the next one the accent with a
  play mark, finished ones the points they won in the board's points-box
  colours (douze colours for 12, out colours for nul points). One lock per
  closed stage, on its header, never on tiles: a closed stage shows a faint
  outline of three tiles, the rest of its chapter one line. Chapters are
  named on the scoring ladder and carry the points strip's chip; reaching
  one fills that chip with the douze colours, once, with no badge or
  dialog. A pinned "N of 1,185 puzzles" bar; on wider screens the ladder
  (12 points at the top) beside the road. No mascots, clouds, coins or
  flames.

- **The Quiz** climbs the scoring ladder: ten questions, easiest first,
  worth 1 2 3 4 5 6 7 8 10 12 points, the ten chips sitting in the question
  window as the theme's points strip (the one played for ringed in the
  accent, right ones in the given-points colours, douze colours for 12,
  wrong ones struck out). The question is read out in the clue window; the
  options are the theme's board rows wherever the answer is a country or an
  entry (with its song under it), quiet tiles for cities, years, artists
  and songs. One tap answers, no timer: the right option's points box pops
  with what it scored, a wrong pick is struck out with nul points in the
  out colours, the rest fade. The verdict in plain words ("3 points",
  "Nul points", "Douze points"), one fact from the data and Next sit at
  thumb height (the left column from `2cols`, the options on the right).
  Four in order drags rows by the grip in their empty points box. The end
  shows the points of 58, the ladder as it ended and the answers as one
  line each.
