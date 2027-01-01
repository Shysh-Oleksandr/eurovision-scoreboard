# Design: Voting predefinition

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Voting predefinition (`setup/voting-predefinition/`, `.dp-vp-*`)

**The next step after the stage setup.** The same frame (`FramedModal`,
`stack`): the stage's name, Detailed / Rank / Totals, then Share, ⋯ and × as
icons. The stage setup's button is "Next: votes" with an arrow; here it's
"Start Grand Final" with the play icon. Nothing asks on ×, because the votes are
kept.

- **Every tab has the same three rows:** a toolbar (what it shows on the left,
  its actions on the right), one line (help, or the last change with Undo, in
  every tab), then the content. The toolbar is fitted: labels, icons, less
  padding, then a row for the actions.
- **The accent is Start's alone.** Randomize is a surface button, with a menu
  where there's a choice to make.
- **The footer says where the votes stand** ("12 of 36 votes complete", a
  hairline, who is missing, Fill the rest). On phones it's a line over Start,
  without names, and goes once everything is complete.
- **What rewrites votes doesn't ask first:** it leaves the line with Undo.

**Rank is the finished board:** the theme's rows (`useBoardRowLook`, `BoardFlag`,
`BoardCap`), numbered outside the row, the points in the points box, in the
running order's grid (two columns that read down from 600px, one on phones).
No medals and no layout switch. Keyboard as in Odds.

**Totals is a table of fields** (`.dp-vp-totals`), two side by side from 780px.
A typed number is white and heavy, one that follows is lighter in colour and
weight: the difference is the tab's whole explanation, so nothing else may be
bold there but the sums. A number that isn't possible gets a line under its row
in the warning tone, with both numbers. The points left stand in the toolbar as
its heading.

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
