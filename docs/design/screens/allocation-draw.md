# Design: Allocation draw

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Allocation draw (`setup/allocation-draw/`, `.dp-dw-*`)

**The semis fill up like a board.** The shared frame's flat surface at 1240 ×
760: the title, then the rules in words ("Official rules", "2 changes from the
official rules") beside Customize, ×. Three regions, one loud thing: the
country being drawn.

- **The pots share one tray**, columns split by hairlines, not a card each.
  The pot being drawn is lit (`--p-750`, its name in the accent). A drawn
  country's flag is gone from the pot, because it's the flag that flew; its
  name stays, dimmed. Phones show flags only and dim them, and the tray
  scrolls to the pot being drawn.
- **The drawn country is words and a flag**: the name (36px), under it the
  semi-final in the accent and, after a hairline, the half. No pills, no
  arrows. The flag stays until the next one comes.
- **A placed country is the theme's jury row** (`useBoardRowLook`: colours,
  shape, case, scoreboard font) with the same flag that flew there, as on the
  share image. A free place is the same shape in a quiet fill, never a dashed
  box. The semi being drawn into gets the accent outline and its half's free
  places light up.
- Voters are flags with names on one line, no chips. Ready and Done are a
  heading and plain sentences, without icons.
