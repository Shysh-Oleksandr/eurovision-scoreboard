# Design: Graphics

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Graphics library and a design's page (`widgets-section/graphics/`, `graphics/components/`, `.gfx-*`)

In the modal frame (DESIGN.md), with its places at the bottom.

- Graphics' Yours has a fitted toolbar: the note on where drafts live beside
  Import and New blank design, else the note on its own row and the buttons
  sharing the next. Its cards, Community's search and filter chips are
  still the studio's own (`gfx-*`), next in line for the libraries' toolbar.
- **A design's page** (the design sheet, `TemplateSheet`): the picture
  leads. Two columns from 760px of sheet: the live preview in the design's
  own shape, and a 320px column with the post (creator, date, description),
  12 points / Save / ⋯, the reactions as one plain line ("34 gave 12 points,
  9 saved, 21 used it"), Make it yours (the fields) and More by (the
  creator's other designs as small tiles, two to a row). One column on
  phones: picture, post, form, result, More by. Generate stays the one
  accent fill, in the footer.
- **12 points** replaces the like on designs: the number in a small box,
  outlined, filled with the accent once given (a short pop right after the
  tap). The button around it shows state with the accent border and ring,
  never a fill.
