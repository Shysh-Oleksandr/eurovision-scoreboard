# Design: Calendar

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Calendar (`src/calendar/`, `.dp-cal-*`)

**Dates in the viewer's theme.** An event brings only its flag heart or an
uploaded image; everything else is the active theme. Mechanics in
`docs/calendar.md`.

- **The setup's row** sits under the library buttons and scrolls sideways
  (edge to edge on phones, ‹ › over a fade for a mouse). The first tile is
  the Calendar library, styled like Themes / Contests / Graphics; event
  cards are the same quiet tile with a count box on the right that works
  like the board's points box (days, hours and minutes, minutes, a Live
  dot). A dashed + closes the row. Numbers change once a minute; only the
  Live dot moves. No card menus: a card opens its event.
- **An event** is the spokesperson window: the flag full-bleed over a flat
  caption bar, then the countdown as the screen's one loud thing (digits
  roll up as they change; the units spread across the width with clear
  gaps, smaller on phones, so they never read as one number). Save is the
  only filled button until saved; with a lineup, Simulate is. The lineup
  lists every entry, stage by stage, scrolling inside the event's own
  height (on phones, Simulate stays at the bottom edge); no "Show all".
  Admin tools sit in a dashed "Only admins see this" strip, never in the
  lists.
- **The library** is an agenda: month headings, the day on the left, one
  row each, facts as small icons (Official in the accent, Fictional,
  Lineup, saves). Each row's end button undoes what put the event there.
- **The form** shows the event as the row draws it on top; matches already
  in Community sit right under the name.
