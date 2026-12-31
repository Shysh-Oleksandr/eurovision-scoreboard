# Design: Share images

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Share image modal (`simulation/share/`, `.dp-share-*`)

**The picture is the screen.** Most people never change an option, so the
modal opens on the finished image and Save image is the only filled button.
The mechanics are in docs/graphics-studio.md §6.

- **One picture slot**, in a dark well with a hairline: the exported image,
  made when the modal opens, and the live stage in its place once an option
  has changed it (every change shows at once). Save makes the file again only
  if something changed (a 2px accent line runs along the picture's top edge
  meanwhile). Never a preview and a second "result" copy, and never a
  Generate button. A corner button opens the current image at full size.
- **Options beside it, never in front of it.** From 1024px a 336px column
  next to the picture (the spokesperson column's idea); the well keeps its
  size when the format changes, the picture fits inside it. Below 1024px the
  picture comes first, then the primary option (Format, or Picture for stats)
  and one Customize row (title + what it holds, a chevron). Customize unfolds
  the rest in place and the picture stays pinned above it, smaller, so every
  change is visible.
- **Choices, not parameters.** Groups have a sentence-case label (13px 700 at
  70%) with Auto, or a Reset link in the accent tint, on its right. Segmented
  choices use the simulation's well (`dp-sim-seg`) and fall back to one per
  row when a label doesn't fit (`useFitStep`); Format shows each shape as an
  outline above its name. Text fields carry their name as a caption inside the
  frame (16px values for iOS). Five options are three and two (`inThrees`). On/off options are pressed buttons with a check
  (`dp-share-toggle`); numbers are steppers. Pixel sizes and paddings belong
  to the graphics editor, reached by the last row. Show has Places, Points
  and Short names, plus Songs once a shown row has an artist and song (then
  two columns on phones, four from 576px); a song sits on a line under its
  row, in the row's font at 85% white.
- **A shared page's link** (`link`, History): its address in a field-like row
  with a small Copy link button, under the options. A window with one option
  shows just that option and the link, with no Customize row.
- **The action bar replaces the Close bar**: Save image (`cta`), Share where
  the device can share, Copy image on desktop browsers, all 46px. On desktop
  the file's format and size sit on the left ("JPG, 2400 × 1260"). Save turns
  into "Preparing…" while it waits for the image and into "Saved" with a check
  for two seconds after. × in the header closes.
