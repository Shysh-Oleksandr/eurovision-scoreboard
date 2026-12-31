# Design: pages outside the scoreboard

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Error page (`app/error.tsx`)

**One sentence and Reload.** It says what is safe, not what broke. In the fan's
own theme, flat on `--p-950`, no card, no icon.

- **It uses no shared parts and no store in render**: the crash may come from
  one. Plain buttons with the `dp-*` classes, `<details>`, stores read only for
  the report and each inside a `try` (`error.test.tsx`). Keep it so.
- **It renders inside the root layout**, so it has no `<html>` of its own (that
  one used to force the 2022 theme on the whole page).
- **Reset asks in place**: the question takes the buttons' place, says what goes
  from the device, and its red button is further down than the one before it, so
  a double tap can't reach it. It clears all of localStorage on purpose: it's
  the last way out of a crash that keeps coming back.
- The error itself is folded, with Copy (the text and the device).
