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
- **Yours starts with "Start a new design"** (`StarterStrip`): Blank, our 12
  designs, then the starters, drawn with the contest on the board at one
  height. In lines while the fan has no designs, then one row that scrolls to
  the modal's edges, with Show all at the heading's end.
- **Ours in Community** only under their type, first on its first page, with
  "DouzePoints" for a creator. No 12 points, no Save, not in the count.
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
- **Ours have a few more controls:** what only this design has under Country
  (message, stage, how many hosts), and at the end, after a line, Shape,
  Background, Theme and the words' language. Their post says "Made by
  DouzePoints" and nothing else.
- **No country yet** (the winner before a result): the board row says "Pick a
  country", and the line under it why.
- Generate is the one accent fill. Start again is quiet, and only there after
  a change.

## Make all 26 (`graphics/page/all/`, `.gfx-all-*`)

Mock: `.impeccable/mocks/graphics-all.html`.

- **The button** stands right under Country's line, across the column, and is
  quieter than Generate. It counts who it starts with.
- **The list takes the form's place**, as the country list does: Back and Add
  photos stay in view, then what's chosen for all, then one tick for everyone
  with the gaps beside it in plain words. Gaps never look like errors.
- **A row** is 56px: tick, number, flag, name over "Artist – Song", and at its end
  its photo or its message. The tick and the row are two buttons. No flags where
  everyone has the same one. The open row has the accent's line around it and
  the form's own fields in it.
- **A photo's place** is as large as the form's (62 × 44): dashed with a plus
  while it's empty, just the photo when there is one.
- **Swapping uses the list**, not a window: the bar on top asks "Swap Spain's
  photo with…", every other photo shows two arrows, a press on a row does it.
- **One loud button:** Make, then Save, then Done. What's second stands beside it
  as a surface button and gets less room.
- **The pictures:** the one that's shown stays on top with its name, Change,
  Share and Save; under it a grid in the picture's own shape, two columns on a
  phone (three for tall ones), four and six on a computer. Not made yet: the flag
  on a quiet tile. Changed: dimmed, with the word on it.
- **While they're made** the picture on top is the one being drawn. The count and
  the bar move, everything else waits, Stop is the only button.

## Our designs (`templates/own/`)

Spec and mock: `.scratch/graphics-v2/templates-spec.md`.

- **Ten bars as long as a country's points** (12, 10, 8, 7 … 1) behind every
  picture, in three colours: 12–8, 7–5, 4–1. The flag's on cards about a
  country and over a ranking, the theme's on lists. Round ends in themes with
  round rows, 8px corners otherwise.
- **Flat colours.** The only gradients are a photo's fade and the dark edge
  under white words on it. No glow, no outline, no ornament.
- **Large words on the left**, names up to 300px in at most two lines, one left
  edge, the brand mark small at the bottom left.
- **Backgrounds:** a dark shade of the flag for a country, the accent for lists,
  the theme's darkest for rankings. The fan can change each.
- **Rows, hearts and flags are the app's**, sized and never redrawn.
- **Names in a row share one size** where they're compared (hosts).
- Test words on a white photo, in the widest and the narrowest font, in Greek
  and Ukrainian, and with Bosnia & Herzegovina.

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
