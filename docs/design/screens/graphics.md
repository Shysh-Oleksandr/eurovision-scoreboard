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
- **Community** has the libraries' toolbar: search, Sort by, Type, Shape,
  Includes. Loading, errors and offline are `QueryNotice`, the rest
  `LibraryEmpty`. It opens with **Our picks** (`PicksStrip`): larger pictures
  in a row that scrolls to the modal's edges, name and creator under each, and
  "All designs" with the count over the list. The row goes while something is
  searched or filtered, and never leaves a gap.

## A design's page (`TemplateSheet`, `graphics/page/`)

**The form comes first.** Fans open a design to make it theirs, so it has a
column of its own (364px) beside the picture, and comes right after it on
phones. The post and More by follow the picture.

- **Order:** Country, the texts it fills (Number and Name on one line, then
  Artist and song), photos, the other texts from top to bottom of the picture,
  then data, size and the rest.
- **Country is a board row** with the arrow in its points box: the board's own
  flag and box, sized to 46px, never redrawn. The name gets smaller in steps
  before it's cut ("Bosnia & Herzegovina" fits in every theme).
- **One line under it** says what it fills, or what's left out and why. Never
  an error: the fan did nothing wrong.
- **The list opens in the form's place**, not in a window: the picture stays,
  and shows the pick at once. Back and the search stay in view.
- **A text field shows only its words.** No "Text" labels; the maker's words
  become its caption once they're changed.
- **A photo** is a row with what's there now; pressing it changes it. Edit and
  Remove are quiet words under it, only while there is a photo; an empty place
  says "Add a photo".
- **The photo window** is a `Dialog`: the photo on a dark well, full colour in
  the place's shape (heart and circle too) with a white line around it, dimmed
  outside. Zoom and Black and white under it, beside it in a low window. The
  well takes the focus, so the arrows, + and − work at once and Enter is Done.
- **Several flags:** a row each, or a numbered list with handles from eight on.
  Countries without a place stay in it, dimmed, under "Not shown".
- **The field in focus is outlined in the picture**, a text around its words:
  2px of the accent with a dark line outside, on any background.
- **Phones:** the picture starts as wide as the screen (half of its height at
  most) and gets smaller with the scroll, so it's always in view. With the
  keyboard open the footer goes.
- Generate is the one accent fill. Start again is quiet, and only there after
  a change.

## Publish design (`editor/chrome/PublishDialog.tsx`)

Two sides: settings, and the design with another country. What people can
change is a list of ticks with names to edit; Country's parts are small
toggles under it. The line under the picture says how the test went in plain
words, red only when a name doesn't fit.

## 12 points

- **12 points** replaces the like on designs: the number in a small box,
  outlined, filled with the accent once given (a short pop right after the
  tap). The button around it shows state with the accent border and ring,
  never a fill.
