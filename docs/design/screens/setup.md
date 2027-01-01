# Design: Setup screen

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Library buttons (`WidgetContainer`, `.dp-lib`)

One neutral fill per library (Themes, Contests, Graphics), accent icon,
title, and a stat line only for signed-in users. No descriptions that
restate the title. On phones a 15px icon sits before the title, or above it
for the whole row when one title wouldn't fit beside it ("Wettbewerbe").

## Header (`SetupHubHeader`, `.dp-hub-header`)

Contest and theme combos carry their name as a caption inside the control.
One row while the buttons fit beside two 220px combos; there a combo is 220 to
300px wide and a longer name truncates, so names never decide the layout, and
opening a combo never changes its width. Otherwise the combos
share the first row and Profile / Settings stretch across the second; on
narrow screens the profile button shrinks to the avatar, and where even that
leaves no room for the word Settings (Ukrainian at 320px), it's the gear alone. The feedback button
is the original bare 40px icon.

**The picker (`EditionPicker`, `src/components/setup/hub/picker/`): a
series, then a year.** What opens from either combo, the same content in two
shells: a `.dp-menu` panel under the combo on desktop and tablets (392px,
no entrance animation, the combo turns into its search field), the
simulation's ⋯ sheet on phones (below 576px wide or 521px tall; the search
field isn't focused on open). Never a native select.

- **Latest** first: the two newest Eurovisions (the next one and the last one
  that took place) and the newest Junior and Asia, newest first
  (`getLatestEditions`; never the date, so nothing drops out on 1 January). Tiles
  are a heart over the year over the series' tab name.
- **Tabs** in the segmented well: Quick select (only when it has entries),
  then the series ("Eurovision", "Junior", "Asia"). A series whose editions
  all show in Latest gets no tab (ESC Asia while it has one edition). The
  picker opens on the tab holding the current pick. Too long for the row, the
  Quick select tab keeps only its pin.
- **The grid**: four across, newest first, heart (from 2004 on the
  edition's logo, at most 32px wide) + year. A long one
  (Eurovision, since 1956) has a plain heading per decade that scrolls along,
  and opens with the current pick in the middle. The tab panel is as
  tall as the tallest tab, up to 360px, so switching tabs moves nothing; search results
  keep that height too.
- **Built-in themes show their background**: the tile is a 2 kB thumbnail
  (`public/bgImages/thumbs/`, `scripts/theme-thumbnails.mjs`) darkened under
  the year; quick select themes keep their swatch.
- The current pick has the accent ring (1px, 2px on pictures). Search matches
  series names (Eurovision, Junior, JESC, Asia), years, host countries and
  quick select names, and lists full names ("Eurovision 2026", "Austria").

## One promo card (`SetupPromo`)

**Never two.** They pushed the lineup off a phone's first screen. Your year
while it's on (December and January), else the app. Hiding Your year doesn't
bring the app's card in its place: that one waits for the next visit.

## Contest card (`ContestCard`, `.dp-contest-card`)

Hosting heart or the contest's logo (a button: where the logo is added or
changed), title, then one line of facts: where the contest lives
(icon + "On this device" / "Private" / "Public" / "Community") and its save
state ("Saved Oct 25, 14:05", or an accent dot + "Unsaved changes"). Draw
and participant counts are not repeated here; the stage list shows them.
Actions follow the fit steps in DESIGN.md (Layout). The ⋯ menu is there at every step: it
always holds Artists and songs, then, for a past Eurovision, Replay the real
show and What if… (docs/edition-history.md §6–7).

For an unsaved edition the line says "Set up like the real show" (check
icon) or "Your version" with a text button, "Back to the real setup".

## Start screen and calmer setup (`src/firstVisit/`, `.dp-start*`)

A new fan's first screen, in the setup's place (docs/first-visit.md §4). One
loud thing: the picked contest with Start. The first show's running order is
the picture, in the theme's board rows, as many as fit, fading at the end.
"Make your own" sits under a hairline with two quiet buttons. Desktop: the
choices on the left decide the height, the rows fill it on the right.

The calmer setup shows the setup's own stage cards (`StageCard` `readOnly`),
folded: the count without its menu, no pencil, empty points boxes. It has
one tool, Change the lineup.

## Setup footer (`SetupFooter`, `.dp-setup-foot`)

Close and Start, plus Next year from `2cols` once a show is over: never more
than two buttons on a phone. Start is a **split button** (`SplitButton`): the
button does the usual thing, the arrow (a hairline in the accent's ink apart)
opens a menu upwards with the other ways to start, each named by what it does
("Set up Semi-Final 1 first") over a line of what's in it. Continue in the
results is the same. Use it when a filled button has a rarer variant that new
fans shouldn't have to weigh up; don't put a second button beside it. Its
halves brighten together and never scale.

## Stage cards and board rows (`StageCard`, `CountryTile`)

Flat `--p-900` card, place-badge number in the board's colours, collapsible
(remembered per contest in `stageAccordionStore`). The body clips only while
collapsing or sliding open, so a selected tile's outline is never cut. Stage
tiles are board rows; pool and draw-bucket tiles are quiet tiles. While
selecting, the checkbox sits in the points box so names never shift.
