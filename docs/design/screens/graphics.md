# Design: Graphics

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Graphics library and a design's page (`widgets-section/graphics/`, `graphics/components/`, `.gfx-*`)

In the modal frame (DESIGN.md), with its places at the bottom.

**The picture is the card** (`DesignGrid`), in all three places and in fans'
profiles. Fans pick a design by looking at it, and half of them are called
"Untitled design".

- **Rows of one height, every picture whole and in its own shape**
  (`justifyRows`): each row as wide as the list, the order kept, about 205px
  high on a desktop and 170px on a phone, where two pictures usually share a
  row. Never crop a design or put it in a box of another shape. Only a short
  last row stays short.
- **Under it the name** (13.5px 700, up to two lines) **and one line.**
  Others' designs: the creator, and the 12s once there are any. Your own:
  Public / Private with its icon, then when it changed. No size, field count,
  chips or buttons: a press opens the design's page, which has the rest.
- **⋯ only on your own designs in Yours**, 44px to press, drawn as the dots
  alone.
- **Yours starts with "Start a new design"** (`StarterStrip`): Blank, then the
  starters drawn with the contest on the board, one height, scrolling to the
  modal's edges when they don't fit. It's also what an empty Yours offers.
- **One list in Yours**, newest first: drafts on this device and designs
  published from another one ("Online only"). The search shows from 7 designs
  on; Import is the link at the end of the count line.
- **Community** has the libraries' toolbar: search, Sort by, Shape, Includes.
  Loading, errors and offline are `QueryNotice`, the rest `LibraryEmpty`.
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
