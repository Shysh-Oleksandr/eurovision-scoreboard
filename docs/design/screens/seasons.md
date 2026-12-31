# Design: Seasons

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Seasons (`components/seasons/`, `.dp-season-*`)

**Nothing new in the hub until a fan opens a season; then one quiet row.**
The setup stays a prelude: a season adds a header line and a row under the
contest card, and every dialog reuses a frame that already exists.
Mechanics in `docs/seasons.md`.

- **The header line**: the season's logo (else the main contest's heart),
  its name (800), then one fact after a comma (600, 70%), always the
  progress: "3 of 14 national finals finished". Where the season is saved
  is the contest card's line ("Saved on this device"), said once. The fact
  moves under the name before the name is ever cut (`useFitStep`), and ⋯
  (Edit details, Countries, Delete the season) is a quiet 34px button.
- **The row** is the Calendar's scroller and cards: Countries first (an
  accent globe, the count), then the main contest and one tile per
  national final, then a dashed + National final. A tile is the Calendar
  card: heart, name (two lines at most), one state line ("Heat 3", "Not
  set up", the winner's artist; the main contest counts songs: "3 chosen,
  33 stand-ins") and a box on the right like the points box: "3/7" while
  it runs, ✓ once it has a winner, and no box at all when there's nothing
  to say (never a dash; every entry of a national final carries its
  country's flag, so the flag isn't shown either). The
  open contest's tile carries the picker's ring (`--p-750`, 1px accent);
  a withdrawn country's is dimmed. An empty row says what to do in one fan
  line ("Add national finals in any order. Every country already has a
  song."). A changed main contest's state line gets the accent dot, as
  Unsaved changes does.
- **A winner arrives quietly**: when the hub shows again after a national
  final, its tile's state line and box crossfade to the winner (0.6s, the
  new content from 1.04×; off under reduced motion). Nothing else moves.
- **The countries board** is a `FramedModal`: tabs with counts in the
  segmented well (All, National finals, Internal, Withdrawn). The counts
  always show: on a narrow row the short names come in ("Finals"), then
  the strip scrolls, never stubs. Then board rows in the main contest's order,
  each with what the country sends as a second line ("Loreen – Tattoo,
  official", the source quieter) and two controls. No row ⋯: each row has its kind's
  action (⟳, Open with a chevron menu, or Undo) and then the way it picks
  as a framed select-like button ("Internal ⌄", an icon on phones) that
  opens a dialog of three `ChoiceRow`s saying what each means (never a
  list of ticked menu rows). After a made-up or typed song, ⟳ ends with
  "Back to the real song" and the song under it.
  "For every country" is a surface button with a menu whose rows say how
  many they'd touch; while it runs it says "Getting results, 3 of 14"
  beside a quiet Stop, and afterwards the help line becomes what it did,
  with Undo where it can be undone, as in Odds. Withdrawn rows are dimmed
  with Undo. The National finals
  tab ends with a dashed + National final.
- **Dialogs are the shared `Dialog`** (DESIGN.md "Small dialog"). + National final is
  one screen: the countries as the picker's heart rows, two across, with a
  search (those with an official lineup first, nothing picked for the
  fan); a pick folds the grid into that country's row with a quiet Change,
  then "Start from" as `ChoiceRow`s in a fixed order: the library's
  official lineup (or one quiet line saying there's none, never a dead
  row), last year's format (only when there is one), A generic format,
  From scratch. Picking "A generic format" reveals the four as an
  indented 2-column grid of smaller rows, each shape in words ("2 semis of
  8, then a final of 10"); the name, in the save dialog's well, follows
  for every start but the official lineup (which keeps its name). The
  ask-once dialog lists exactly which finals are unfinished and what each
  country sends meanwhile; Start anyway is the quiet action, Get their
  results the CTA, which counts "Getting results, 2 of 5" while Start
  anyway becomes Stop.
- **A contest entry's editor** is the custom entry editor's frame with
  less in it: the row preview, Artist with a short code, Song, and a flag
  picker with Presets and Countries only (no uploads), plus "Use an image
  link". One line under the title says it stays in this contest.
- **Hints that seasons exist** are where a fan is already halfway there,
  never on a first visit: Make it a season beside Next year after the
  coming Eurovision's winner (one more popup button, a quiet button in the
  results panel), and one quiet line on the contest card (13px 600 at 70%,
  the action as an accent-tint link): during the national final season
  once a contest has been seen through, with × for the year; and on a
  national final opened from the library ("Picks Sweden's entry for
  Eurovision 2027. Start a season with it"). No banners, badges or dots.
- **Public seasons in the Contests library** reuse the contest card: a
  season card is the same logo panel and fact lines ("Season, 14 national
  finals", then progress, then the quiet line with the date, Public /
  Private or the creator, and "Based on <season> by @<user>"). Seasons are
  a Show select (Contests / Seasons) among the toolbar's caption selects,
  not a fourth tab. On someone's season the CTA is **Make it yours**; its
  dialog is two `ChoiceRow`s (Start fresh, the default; Keep their results)
  and one quiet line saying theirs doesn't change. The season image is the
  share modal's frame with a scoreboard of flags and songs: no points, no
  places.
- **A national final's end** adds one sentence, never a new screen: "Goes
  to Eurovision 2027 for Sweden" under the winner's song (white, bold).
  Next: <final> is the filled button (below the rest in the popup, at the
  panel's foot); Back to <main contest> is a surface button, filled only
  when no final is left. Next year isn't offered there.
