# Design: Voting predefinition

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Voting predefinition (`setup/voting-predefinition/`, `.dp-vp-*`)

**The matrix is the Breakdown, made editable.** The Detailed tab draws the
stats Breakdown's table (codes under the voters' flags with each vote's
status dot, hairlines between rows only, white shading, the top value in the
accent tint, "–" for a country's own cell, codes in the frozen column below
560px) in a flat `--p-950` well. The mechanics are in
docs/voting-predefinition.md §3.1.

- **The modal fits the matrix.** From `md` it grows, measured, until the
  whole table shows (up to the viewport), never below its usual 64rem ×
  720px, and keeps that size on every tab.
- **One selected cell**, outlined in the accent, its voter's code and
  country's name in the accent tint, its row and column lit. With a mouse
  cells are fields; on touch they are 40px buttons, and no keyboard opens.
- **The points bar** sits under the matrix: one line (the voter's flag, the
  readout or a notice, quiet actions on the right, labels dropping to icons
  when they don't fit) over the voter's points as chips in balanced rows
  (10 chips are one row or two of 5, never 9 and 1). Free chips are quiet
  fills; a used one is a hairline outline with its holder's code under the
  value; the cell's own one is ringed in the accent; in a whole vote the
  next value is the accent fill. With nothing selected the chips are a
  disabled legend, so the bar's height never jumps.
- **A whole vote** lights the voter's column (white tint, its header
  outlined in the accent like a selected cell) and shows the next value
  faintly in an empty field on hover.
- **Header:** fitted (one row; the tab's controls on a second row; on
  phones stretched tabs, Reset only in ⋯, icon-only Share and Randomize).
  "Predefine votes" is a sentence-case caption before the stage name, left
  out on phones.
