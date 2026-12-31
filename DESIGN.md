---
name: DouzePoints
description: A song contest scoreboard simulator made by and for Eurovision fans.
colors:
  # Every colour is derived from the active theme at runtime
  # (src/design-system/tokens.css, src/theme/oklch.ts, interfaceAccents.ts).
  # Values below are the 2026 theme's; never hardcode them.
  surface-page: "oklch(0.3482 0.0536 86.5)" # --p-950
  surface-base: "oklch(0.386 0.067 86.5)" # --p-900
  surface-raised: "oklch(0.428 0.07504 86.5)" # --p-800
  surface-high: "oklch(0.47 0.08174 86.5)" # --p-750
  surface-highest: "oklch(0.512 0.08844 86.5)" # --p-700
  accent: "oklch(0.84 0.13 88)" # --accent
  accent-ink: "oklch(0.22 0.05 88)" # --accent-ink (text on an accent fill)
  accent-2: "oklch(0.65 0.105 101)" # --accent-2
  ink: "#ffffff" # --ink
  ink-muted: "rgba(255, 255, 255, 0.72)" # --ink-70
  ink-subtle: "rgba(255, 255, 255, 0.55)" # --ink-55
  hairline: "rgba(255, 255, 255, 0.1)" # --hair
  hairline-strong: "rgba(255, 255, 255, 0.16)" # --hair-2
typography:
  # The interface font is the theme's (`--dp-font-family` slot); country
  # rows use the theme's scoreboard font (`.dp-scoreboard-font`).
  headline:
    fontFamily: "var(--dp-font-family)"
    fontSize: "24px"
    fontWeight: 800
    letterSpacing: "-0.022em"
    lineHeight: 1.25
  title:
    fontFamily: "var(--dp-font-family)"
    fontSize: "20px"
    fontWeight: 800
    letterSpacing: "-0.024em"
  label:
    fontFamily: "var(--dp-font-family)"
    fontSize: "15px"
    fontWeight: 800
    letterSpacing: "-0.01em"
  body:
    fontFamily: "var(--dp-font-family)"
    fontSize: "13px"
    fontWeight: 600
  caption:
    fontFamily: "var(--dp-font-family)"
    fontSize: "12px"
    fontWeight: 600
  board-row:
    fontFamily: "var(--dp-scoreboard-font-family)"
    fontSize: "12.5px"
    fontWeight: 700
  voter-caption:
    fontFamily: "var(--dp-font-family)"
    fontSize: "19px"
    fontWeight: 800
    letterSpacing: "-0.01em"
    lineHeight: 1.25
rounded:
  board-row-square: "3px"
  control-sm: "9px"
  control: "12px"
  card: "14px"
  modal: "16px"
  sheet: "22px"
  pill: "999px"
spacing:
  tile-gap: "7px"
  control-gap: "8px"
  section-gap: "14px"
  section-gap-wide: "16px"
  modal-padding: "14px"
  modal-padding-wide: "20px"
components:
  library-button:
    backgroundColor: "rgba(255, 255, 255, 0.06)"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 14px"
  surface-button:
    backgroundColor: "{colors.surface-high}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "38px"
  cta:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.control}"
    height: "50px"
  stage-card:
    backgroundColor: "{colors.surface-base}"
    rounded: "{rounded.card}"
    padding: "14px"
  quiet-tile:
    backgroundColor: "rgba(255, 255, 255, 0.06)"
    textColor: "{colors.ink}"
    rounded: "10px"
  sim-panel:
    backgroundColor: "{colors.surface-page}"
    rounded: "{rounded.modal}"
    padding: "16px"
  sim-caption-bar:
    backgroundColor: "{colors.surface-base}"
    textColor: "{colors.ink}"
    typography: "{typography.voter-caption}"
    padding: "11px 16px 12px"
  sim-sheet:
    backgroundColor: "{colors.surface-page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
---

# Design System: DouzePoints

## Overview

**Creative North Star: "The Green Room"**

The interface is the green room, the scoreboard is the stage. Everything
around the board (setup, libraries, settings, dialogs) is calm, flat and
plainly worded, so the one thing with colour and drama is the contest
itself: country rows drawn in the theme's own board colours, the hosting
heart, the Start button. Playfulness lives in the simulation and in small
moments (rows sliding in like a board filling up, a fan's turn of phrase in
an empty state), never in decoration.

Every colour comes from the active theme, including themes users make, so
the app never looks like one product skinned over another. Personality comes
from type, shape, layout, motion and copy, never from hardcoded colour.

The audience is very online and spots generic AI design immediately (see
PRODUCT.md). The setup hub was rebuilt in 2026-10 to remove exactly those
tells; the rules below keep them out of the rest of the app.

**Key Characteristics:**

- Flat tonal surfaces with hairline borders; no drop shadows on surfaces or
  buttons, no glows, no gradients on cards.
- One loud element per screen (the CTA, or the board rows on the setup).
- Country rows mirror the theme's scoreboard: row colours, flag shape, row
  shape, points box, letter case and scoreboard font.
- Sentence case everywhere; numbers as plain words ("6 private, 3 public").
- Layouts decide by measuring the content, not the viewport alone, and are
  checked in German, Greek, Ukrainian and French.

## Colors

A small tonal ladder tinted by the theme's hue, plus one accent, all
re-derived for every theme.

### Surfaces

- **Page / base / raised / high / highest** (`--p-950` … `--p-700`): five
  OKLCH steps at the theme's hue. Cards sit on the next step up from what is
  behind them and are separated by a hairline, not a shadow.
- **Quiet fills**: `rgb(255 255 255 / 6%)` (11% on hover) for secondary
  surfaces that sit on a card: library buttons, pool tiles, chips.

### Accent

- **Accent** (`--accent`): hand-picked per theme in `interfaceAccents.ts`
  (auto curve for custom themes). Used for the CTA fill, selection outlines,
  the active state of toggles, library icons, state dots and progress lines
  (the simulation's voter progress, the televote budget). Text on an
  accent fill uses `--accent-ink`.
- **Accent 2** (`--accent-2`): only for tints that need a second hue (the
  contest card gradient, the avatar placeholder).

### Named Rules

**The Theme-Only Rule.** Never hardcode a hex, a Tailwind palette colour or
a fixed "tone" in interface code. If a colour isn't a token, it doesn't
belong. (The old pink/gold/teal widget tones were removed for this.) The one
exception is a picture of a contest or a theme: its tile takes that contest's
own theme (the theme cards, `ContestPicture` in History's Yours).

**The One Accent Rule.** The accent marks what is active, selected or
primary. It is never decoration, never a background wash behind a whole
section, and never a glow: no coloured drop shadows behind buttons or cards.

**The Board Colour Rule.** Country rows inside stages take the theme's
`countryItem` jury colours (`bg-countryItem-juryBg`,
`text-countryItem-juryCountryText`, `juryPointsBg`, place badge colours) and
`getSpecialBackgroundStyle` for gradients. They are the only place the
board's palette appears outside the board, together with the custom entry
editor's preview, which is a board row too, and the Your year recap's
numbers, set in the theme's last-points box colours.

## Typography

**Interface font:** the theme's (`--dp-font-family`), so a custom theme's
uploaded font carries through. **Board rows:** the theme's scoreboard font
(`.dp-scoreboard-font`), only on country rows and place badges.

The project's root font size is 14px, so Tailwind rem utilities run small
(`text-xs` is 10.5px, `h-10` is 35px). **Write sizes in px**
(`text-[13px]`, `h-[38px]`).

### Hierarchy

- **Headline** (800, 17px phone / 22px / 24px desktop): the contest title.
- **Title** (800, 17.5px / 20px): stage names, section titles.
- **Label** (800, 14–15px): button and library titles; buttons 13px.
- **Body** (600, 12.5–13px, `text-white/80`): one-line facts under a title.
- **Caption** (600, 12px, `text-white/75`): the small line inside a combo
  ("Eurovision" over "2026"), menu section headers (12.5px, 700).
- **Board row** (700, 12–12.5px uppercase when the theme says so, else 13px).
- **Voter caption** (800 uppercase, -0.01em; 19px in the simulation's voter
  window, 16px in the phone peek and the stripe): the voter's name, with the
  ordinal next to or under it (600, 14px / 12.5px, `text-white/75`).
- **Number input** (700, 16px): the televote points field. 16px keeps iOS
  from zooming the page when the field gets focus.

### Named Rules

**The No Tracked Caps Rule.** No small, letter-spaced uppercase labels
(`text-[10px] uppercase tracking-[.1em]`). Name things in sentence case at a
readable size, or put the name inside the control as a caption. Uppercase
is reserved for the CTA label, for country names when the theme's
scoreboard uses it, and for the voter's name on the simulation's caption
(large and untracked, like the broadcast's).

**The Plain Numbers Rule.** Stats are short phrases joined by commas
("18 custom, 28 saved"), never strings glued with middle dots. On phones,
show one number ("9 contests").

**The Non-Breaking Space Rule.** Never put U+00A0 in UI text: the 2026
theme's Gotham draws it 25em wide (a 525px gap at 21px). Use `text-balance`
to avoid orphans instead.

## Layout

- **Phone first.** Tailwind `max-[…]` variants are not generated here; write
  the phone layout, then add `2cols:` (576px), `sm:`, `md:`, `lg:`.
- **Fit by measuring, not by guessing.** When a row may not fit (long
  translations, long contest or theme names), give it ordered layout steps
  and let `useFitStep` (`src/hooks/useFitStep.ts`) pick the first one that
  fits (measure an element without horizontal padding, or pass `targets`
  for overflow inside grid cells), instead of `flex-wrap` (which leaves a ragged second row) or a fixed
  breakpoint (wrong for German at 1200px, wasteful for English at 800px).
  Steps are `data-*` attributes styled in `styles.css`; see the setup
  header and contest card.
- **Degrade in a fixed order:** first move a cluster to its own row, then
  shorten labels, then move secondary actions into a ⋯ menu, then drop
  labels from icon-recognisable actions. The primary action (Save, Start)
  keeps its label.
- **Titles never truncate to a stub.** A title gets its own row (and up to
  two balanced lines on phones) before it is cut.
- **The simulation board scales as a whole on desktop, with air around
  it.** CSS `zoom` fits it to the free width and 96% of the height under the
  header (columns 360–520 board px), never past 1.25× the chrome's zoom, and
  as if it had at least a final's 13 rows, so a semi-final's rows are as big
  as the final's instead of filling the screen. Row proportions never
  change. Header, column and stripe get a milder zoom on big screens (1.5 at
  2560×1440). The page's side inset (`clamp(40px, 4vw, 120px)`) is the same
  on both sides: the logo lines up with the board's first column, the ⋯
  button with the column's right edge; the column sits 1.5rem from the
  board.
  Anything that measures rows inside the zoomed board divides by the zoom
  (`patchRowRects`); see `docs/simulation-column-layout.md` §4.
- **Phones fit the simulation board by measuring.** One column if the whole
  board fits the height, otherwise two, but only if every name still fits
  at the theme's size (a long name may take two lines); otherwise one
  column after all and the board scrolls. Names never shrink, and every row
  keeps the theme's flag shape. Two columns picked in the sheet stay two:
  then sports-style codes (NOR, GER, SUI) replace names that don't fit, all
  rows alike. Rows grow into spare
  height (up to 44px) only as far as flags keep the theme's shape (a flag
  widens by 6px at most); the place badge grows with its row and a rounded
  theme's badge stays a circle. The rest
  becomes even spacing between rows (up to 6px), and a tap there goes to
  the nearest row.
- **Relayouts snap, entrances rise.** A new column count, row size or a
  window resize moves the rows straight to their places (no row transitions,
  no FLIP). A new stage instead keeps the board hidden until it is fitted,
  then every row rises 14px and fades in, top to bottom (0.55s each, about
  0.4s of cascade), the ones carried over from the previous stage included:
  nothing slides between stages.
- **Check every layout** at 320, 390, 720, 1100 and 1440px in English,
  German, Ukrainian and French, signed in and out.

## Elevation & Depth

Flat by default. Depth comes from the tonal ladder and hairlines.

### Named Rules

**The Flat Surface Rule.** Cards, buttons, combos and stages have no drop
shadow, no inset highlight and no glow inside the setup hub and the
simulation view (`.dp-hub` / `.dp-sim .dp-act:not(.is-on)`). Nested cards
never share a tint: a card on a card steps up the ladder or uses a quiet
fill.

Shadows are allowed only on things that float above the page: menus
(`.dp-menu`), the drag overlay, toasts, the slight lift of a board row
on hover, and the simulation's bottom sheet, floating stripe and popovers
(`.dp-sim-sheet`, `.dp-sim-float`). The spokesperson column sits flat.

## Shapes

- **Cards** 14px, **controls** 12px (`rounded-xl`), small controls 9–10px,
  chips and pills fully round.
- **Board rows follow the theme:** the board's own heights (28px phones,
  31.5px from `md`, 35px from `lg`, 31.5px for rounded themes), a pill for
  rounded themes (2026+), 3px corners otherwise; the points box is the
  theme's shape: the board's `RoundedTriangle` wedge in front of it, square,
  or transparent. Only the simulation's phone board grows rows past these
  heights (see Layout).
- **Floating simulation pieces:** sheets round their top corners only
  (22px), the stripe 18px, popovers 14px; the spokesperson column is a 16px
  panel.
- **Flags follow the theme's flag shape** on board rows (`getFlagPath` with
  the theme's `flagShape`, sized by the scoreboard's `useFlagClassName`).
  Heart flags appear only where the user's heart
  setting applies: the country pool, the hosting logo, the contest select.
- **An edition's logo** comes before the heart in the header, on the contest
  card and in the contest select from 2004 on: cropped to its symbol, rounded
  corners or a light backing, the contest's name always beside it
  (docs/edition-logos.md).
- **A contest's own logo** takes the hosting heart's place (header, contest
  card, library card): whole, never cropped, never taller than the header's
  buttons, on a light backing when it's dark ink on nothing. A wide one
  replaces the contest's name too, never the stage's (docs/contest-logo.md).
- **The brand mark** (the app's heart and "DouzePoints.app" in the
  simulation's header) is the one thing on the board whose colours don't
  follow the theme. It animates once per contest, then stays still at 80%,
  and gives way to the title (docs/brand-mark.md).

## Components

### Library buttons (`WidgetContainer`, `.dp-lib`)

One neutral fill per library (Themes, Contests, Graphics), accent icon,
title, and a stat line only for signed-in users. No descriptions that
restate the title. On phones a 15px icon sits before the title, or above it
for the whole row when one title wouldn't fit beside it ("Wettbewerbe").

### Header (`SetupHubHeader`, `.dp-hub-header`)

Contest and theme combos carry their name as a caption inside the control.
One row while everything fits at its natural width; otherwise the combos
share the first row and Profile / Settings stretch across the second; on
narrow screens the profile button shrinks to the avatar. The feedback button
is the original bare 40px icon.

**The picker (`EditionPicker`, `src/components/setup/hub/picker/`): a
series, then a year.** What opens from either combo, the same content in two
shells: a `.dp-menu` panel under the combo on desktop and tablets (392px,
no entrance animation, the combo turns into its search field), the
simulation's ⋯ sheet on phones (below 576px wide or 521px tall; the search
field isn't focused on open). Never a native select.

- **Latest** first: the newest edition of each series plus every edition of
  the current year, newest first, at most four (`getLatestEditions`). Tiles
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

### Contest card (`ContestCard`, `.dp-contest-card`)

Hosting heart or the contest's logo (a button: where the logo is added or
changed), title, then one line of facts: where the contest lives
(icon + "On this device" / "Private" / "Public" / "Community") and its save
state ("Saved Oct 25, 14:05", or an accent dot + "Unsaved changes"). Draw
and participant counts are not repeated here; the stage list shows them.
Actions follow the fit steps above. The ⋯ menu is there at every step: it
always holds Artists and songs, then, for a past Eurovision, Replay the real
show and What if… (docs/edition-history.md §6–7).

For an unsaved edition the line says "Set up like the real show" (check
icon) or "Your version" with a text button, "Back to the real setup".

### Start screen and calmer setup (`src/firstVisit/`, `.dp-start*`)

A new fan's first screen, in the setup's place (docs/first-visit.md §4). One
loud thing: the picked contest with Start. The first show's running order is
the picture, in the theme's board rows, as many as fit, fading at the end.
"Make your own" sits under a hairline with two quiet buttons. Desktop: the
choices on the left decide the height, the rows fill it on the right.

The calmer setup shows the setup's own stage cards (`StageCard` `readOnly`),
folded: the count without its menu, no pencil, empty points boxes. It has
one tool, Change the lineup.

### Setup footer (`SetupFooter`, `.dp-setup-foot`)

Close and Start, plus Next year from `2cols` once a show is over: never more
than two buttons on a phone. Start is a **split button** (`SplitButton`): the
button does the usual thing, the arrow (a hairline in the accent's ink apart)
opens a menu upwards with the other ways to start, each named by what it does
("Set up Semi-Final 1 first") over a line of what's in it. Continue in the
results is the same. Use it when a filled button has a rarer variant that new
fans shouldn't have to weigh up; don't put a second button beside it. Its
halves brighten together and never scale.

### Stage cards and board rows (`StageCard`, `CountryTile`)

Flat `--p-900` card, place-badge number in the board's colours, collapsible
(remembered per contest in `stageAccordionStore`). The body clips only while
collapsing or sliding open, so a selected tile's outline is never cut. Stage
tiles are board rows; pool and draw-bucket tiles are quiet tiles. While
selecting, the checkbox sits in the points box so names never shift.

### Buttons

`Button` `variant="cta"` for the one primary action per screen: one flat
accent fill with its ink, uppercase label, no glow, no gloss gradient, no
inset highlight, no text shadow and no border; hover brightens it (no lift),
a press scales it to 0.985, focus shows a 2px accent outline. `surface` /
`surfaceStrong` for everything else, `size`
`md` with `!h-[38px]` in toolbars. Toggles show state with `.is-on` (accent
border and ring).

Rare or destructive actions next to a surface button are **quiet**
(`surface` + `dp-act--quiet`: no fill until hovered), so a row of them
doesn't read as a wall of equal buttons: Remove beside Change, Undo, Delete
account. A permanent action adds `dp-act--danger` (red text only); its
confirmation dialog carries the alarm, never a filled red button on the
screen. A quiet button at a column's edge shifts by its padding so its label
lines up with the text or buttons around it. Legacy `tertiary` /
`destructive` (gradient, shadow, all caps) don't belong on redesigned
screens.

### Forms and account screens (`EditProfileModal`, `AccountModal`)

- **One commit model per screen.** A screen with Save holds only what Save
  saves; actions that apply at once (sign-in methods, blocking, log out,
  deletion) live on a screen with Close only. Never mix the two under one
  Save bar.
- **Save waits for a change** (`saveButtonDisabled`), and Enter in a text
  field saves.
- **Every field says where its value shows** in a one-line hint under it
  (`InputField` `hint`), with format rules before they're broken; an error
  replaces the hint, in the user's language, under the field it's about.
  A fixed prefix that's part of how the value is shown ("@" for the
  username) sits inside the field (`prefix`).
- **Staged changes say so:** a picked or removed picture shows "Removed
  when you save" and an Undo until Save.
- Avatars without a picture use the theme's placeholder (`.dp-profile-ph`),
  not the grey silhouette image.
- Screens redesigned in the hub's style add `dp-flat` to the modal content
  so their surface buttons lose the drop shadow, as in the hub.

### Profile modals (`ProfileModal`, `UserProfileModal`, `.dp-profile-*`)

**Who it is stays beside what they made.** From 1024px the person sits in
a 290px column left of the list (the spokesperson column's idea): flat
`--p-950`, hairline, 16px radius, sticky while the list scrolls; the modal
widens to 1040px. Below that the same block is a band above the list that
scrolls away. The frame is the libraries': a header with "Profile", your
own profile's two views beside it, and × to close; no Close bar. On phones
the views move to a bar at the bottom.

- **Identity:** avatar (88px in the column, 64px in the band; the theme's
  placeholder without a picture), the name (22px / 19px, 800) with the
  heart flag, @username, the joined date, then one hairline-framed line of
  plain stats: "128 followers ›" (opens the list) and "12 public items".
  No big-number stat blocks.
- **Actions** (`ProfileActions`): a stack of 46px buttons in the column; on
  phones one row, the first stretching and the others dropping their
  labels when they don't fit (`dp-act-label`). Another fan: Follow is the
  one accent fill (a surface "Following" once followed; signed out the
  disabled button says "Sign in to follow"), then Share profile and Entry
  leaderboard; report and block sit in the ⋯ in the corner. Your own:
  Edit profile, Account, Share profile, all surface buttons, left-aligned
  in the column.
- **Your profile / Following feed** are tabs in the segmented well, like
  the libraries' places: in the header from `2cols`, in the bottom bar on
  phones (44px segments that share its width). Both views stay mounted.
- **The list's toolbar** (`ContentListToolbar`): All / Themes / Contests /
  Designs as a segmented well (`ContentTypeBadges`: icons, then labels
  only, then two rows) beside the search while both fit, else above it;
  under them Sort by and Created as caption selects (`WidgetSortBadges`,
  `CaptionSelect`: the name in small type over the value, a menu with the
  choice checked) and "Found 12 items" at the row's end, or under the
  selects when it doesn't fit. Never rows of filter chips.
- Theme, contest and design cards are the libraries' own; neighbouring
  designs share one gallery grid, so they sit two to a row. Previous /
  Next (`WidgetPager`) are quiet buttons with chevrons, sentence case.

### Libraries: Themes and Contests (`widgets-section/library/`, `.dp-lib-*`)

**The list gets the screen.** One frame for both modals (`LibraryModal`):
a flat `--p-950` surface, the title with the three places beside it,
**Yours / Saved / Community** (the simulation's segmented well, real tabs
with arrow keys), and × to close. Saved is a place of its own, as in the
Graphics library. On phones the places move to a bar at the bottom where
Close used to be; × stays at the top. Each place mounts on its first
visit and keeps its search, sort and page.

- **Toolbar** (`LibraryToolbar`, fitted): the search (a recessed frame,
  16px text on phones), then Sort by, Created (Community) and Includes
  (themes' Community: audio, custom fonts, background video, any mix) as
  caption selects (`CaptionSelect`, `LibraryMultiSelect`), then the place's
  one action as a surface button (New theme, Save current contest). When
  the row doesn't fit, the selects share a row under the search. Phones
  keep one row: the search, a Sort button that names the current sort (an
  accent dot when a filter is also set) and opens Sort and filter as the
  simulation's sheet (choices as tiles, Clear, Done), and the action as an
  icon.
- **Groups** (`LibraryFolderRail`, Yours): one row of pills that scrolls
  sideways and fades at its edges; the chosen one is followed by its Edit
  button, then a quiet New group.
- **The toolbar and groups scroll away with the list** (they're used less
  than the height is needed); the header with the places stays. Previous /
  Next scroll back to the top.
- **One quiet line over the list** (`LibraryListHeader`, 13px 700 at 70%):
  the count ("21,895 themes", grouped by the locale), Clear filters in the
  accent tint while Created or Includes is set, and the list's stats as a
  labelled link at the end (Your entry stats, Country leaderboard). Never an
  unlabelled chart icon.
- **In use**: the applied theme / loaded contest heads Yours under its own
  line on page 1 while nothing narrows the list.
- **Empty states** say what would be here and offer one action: New
  theme / Save current contest, Clear search, Clear filters, or Browse the
  community from an empty Saved.
- **Cards** keep their layout, never a tracked-caps kicker or chips. A
  theme card: the name with its date on the right, then one line of facts
  with small icons: Private / Public (your own only), the group, what it
  adds (Audio, Custom fonts, Background video). A contest card's name lives
  in the host panel; its right column ranks the facts by type instead of
  giving each an icon: the description, then the stages (14px 700, white),
  the entries ("137 participants, 25 finalists", 13px, 75%), then the rest
  quietly (12.5px, 55%, at most two lines, each fact kept whole): the date,
  Private / Public, the group, custom entries, theme, venue, hosts, points
  system. The status (winner, In progress, Not started yet) is one neutral
  pill in the host panel. Load is the flat `cta`, like Apply. Your own
  items skip the creator row. Theme cards keep the theme's own surface and
  accent; contest cards are flat `--p-900`.
- **A theme preview's state** (Jury, Televote, Active, Finished,
  Unqualified) sits in the preview's top-left corner as a quiet tint, never
  a row of five: ‹ › step through the states (round the end, the arrows
  first so they stay put), the name opens them all as a menu. No
  translation outgrows it, and the card loses a row. A tap on the row
  still awards 12.
- Counts drop the locale's no-break space ("21 903 теми"): Gotham draws it
  25em wide.

### Modal frame (`common/Modal/FramedModal.tsx`, `.dp-frame-*`)

**The libraries' frame for every other modal.** A flat `--p-950` surface,
the title (with a flag or a Beta pill beside it when the modal has one),
the tabs as the simulation's segmented well beside it, × to close. No Close
bar, no in-content title, no old pill tabs. Phones get the whole screen.
Each tab mounts on its first visit, scrolls on its own and keeps its scroll.
Used by Graphics, the Guide, Feedback, the theme editor, the graphics
studio's font window, country stats and both leaderboards.

- **Places go to the bottom** (`placement: 'bar'`: Graphics' Yours / Saved /
  Community, Feedback): beside the title when they fit,
  else in a bar at the bottom, always on phones. Never truncated.
- **An editor's sections dock** (`placement: 'dock'`: the theme editor):
  beside the title, else on a row under it; on phones a tab bar at the bottom,
  an icon over each name, only the open one's name when they don't fit. Its
  Save, Undo and ⋯ are in the header.
- **Sections stack** (`placement: 'stack'`: the Guide's five tabs): beside the title, else on a
  row under it (always on phones), then with less padding.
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

### Theme editor (`custom-themes/`, `.dp-te-*`, `.dp-font*`)

**Look at the board, not at a form.** Six sections and a piece of the real
scoreboard beside them (over them on phones), always in sight. Every change
shows there at once; nothing is kept until Save. The window wears the theme's
interface colour and stays in the app's font. docs/theme-editor.md.

- **The preview** is the board's own rows, scaled when the room is narrow, never
  redrawn. Eight rows on a computer, three on a phone. A tap gives 12 points,
  the strip gives its own; in Colors a tap picks the part under it.
- **A choice is a tile with a picture** (`ChoiceTiles`): the theme's own row with
  that one thing changed, the name under it in 12.5px. 6% white fill; the chosen
  one is `--p-750` with a 1px accent border. Tiles never move by themselves: an
  animation's is a still. What can't be picked is dimmed, with the reason under
  the group's title. No drawn icons, no selects.
- **On/off options** are buttons with a check in a box (`EditorToggle`).
- **Colors** come twice. "Colors in this theme": each different colour once, as a
  38px swatch; changing one changes it everywhere. "Part by part": a line per
  state, a column per part, each cell a sample in the row's shape and font. An
  accent dot marks what isn't the base theme's.
- **The picker** takes the section's place, with "‹ Colors" back, the part as
  its title and its state beside it. Colour area and hue on the left, hex and the
  theme's colours on the right; one column on phones, hex first. Gradients keep
  their stops on a bar. "Also use for" copies the colour to the same part of
  other states, shown as samples.
- **Going back is always one word away**: "Back to 2026's" on a colour or the
  interface colour, "Reset Gold sweep" on an animation, "Start over" on a draft.
- **One line over the section** (`EditorNotice`) for what has to be said: a draft
  from yesterday, a file that didn't upload. A dot, the sentence, one action.
- **Closing with changes** asks once: Keep draft is the filled button, Discard
  is quiet red.
- **Fonts:** Interface and Scoreboard rows as slots, the name of each font in
  itself, the open one with the accent outline. The list is quiet, so the
  preview can be loud: 56px rows on hairlines, the font's name (19px, 700) in
  itself over one line of plain facts (12.5px), and the jury's points, 1 to 12,
  in the font (not on phones). The pick has the accent outline and a check. No
  cards, chips, avatars or Follow. Edit font and Upload font open in the list's
  place with "‹ Fonts" back.
- **Sound** has no preview on phones: the list gets the whole height.

### What's new and Upcoming (`feedbackInfo/UpdateList.tsx`, `.dp-up-*`)

**A list to scan, not to read through.** Entries on hairlines, no cards.
From 600px of list (a container query) the date has a column of its own;
narrower, it's a line above. Either way it stays in view with its entry.

- An entry's 4–6 main changes have a name (800, 16.5px) and a sentence or two
  (500, 14.5px, 66ch at most); the rest are single lines under "Also new".
- **Settings are links, never directions in the text**: "Change in Settings"
  under a feature, a quiet "Settings ›" at the end of a line. They open
  Settings with that row centred and ringed in the accent for two seconds
  (`openAt(category, settingId)`, `.dp-set-row`).
- "New" beside the date, in the accent, for entries since the last visit;
  nothing on a first visit.

### Settings modal and Odds (`settings/`, `.dp-settings-*`, `.dp-odds-*`)

**The libraries' frame, the simulation's layout.** Settings uses the
libraries' frame (`SettingsModal`, `SegmentedTabs`): the title with
General / Odds / Relations beside it and × in the header; on phones the
tabs sit in a bar at the bottom. Each tab scrolls on its own and is
remembered. General and Relations keep their own content inside it.

- **Odds is the board with its column** (`OddsSettings`): the countries on
  the left, one 288px column of controls on the right that stays put
  (sticky) while the list scrolls under its sticky header. In order: Numbers
  / Ranking, Jury / Televote (Ranking), one line of help or the last
  change's line with Undo, Set all odds, then Randomness and Points spread
  under a hairline. Narrower than 700px (a container query, so the stage
  setup's Odds tab gets it on narrow windows too) the column folds above the list: Numbers
  / Ranking shares a row with "Set all", and the two sliders become caption
  combos (name over value) that open their slider in place.
- **Numbers is a table that keeps its labels** (`OddsTable`): flag, name,
  then Jury and Televote fields under column headers with the stats
  Summary's swatches (white 45%, accent). Headers sort on click (A–Z,
  highest first), never while typing. Fields are text with the decimal
  keypad, right-aligned tabular figures in the language's decimal mark;
  Enter / ↓ / ↑ move down and up a column; empty shows a faint 50; over
  1000 is outlined red while typed and becomes 1000.
- **Ranking is the scoreboard it predicts** (`OddsRankList`): the theme's
  jury rows (`BoardFlag`, `BoardCap` widened for "83.5") with the country's
  real odds in the points box, places in their own column that stays put
  while a row is dragged. No medal colours, no coloured side bars. A drop
  re-spaces the channel; the help line says so before, and the change's
  line with Undo after, while the dropped row keeps an accent ring.
  Keyboard: Space picks a row up, arrows move it, Space puts it down.
- **Bulk changes are one menu that names outcomes** (Set all odds): Default
  odds ("Based on the real 2026 results"), Even odds, Random odds, the two
  copy directions, and in a stage's override Global odds first. Each leaves
  a line ("Every country is at 50. Undo") until the next change; never a
  row of equal uppercase buttons.

### Custom entry editor (`CustomCountryModal`, `setup/custom-entry/`)

**The entry is shown as the board will draw it.** On top, the entry as the
active theme's jury row (`EntryRowPreview`: `useBoardRowLook`, `BoardFlag`,
`BoardCap` from `CountryTile`), with 12 in the points box: one full row,
no short-code version (the Short code field's hint says where the code
shows). It updates as you type and pick, so the flag is checked in the
theme's flag shape, not in a loose rectangle.

- **One flag picker, not one control per source.** The group's label line
  holds Upload image (a `surface` button; on desktop an image dropped
  anywhere on the modal does the same). Under it one hint line: the upload
  rules, a staged upload with Undo, or the error. Then the simulation's
  segmented well (`ShareSegmented`: Your flags, Presets, Countries) over one
  grid of 3:2 tiles (`.dp-flag-tile`), the chosen one ringed in the accent.
  Countries and long lists of your own flags get a search field; lists show
  20 tiles until "Show all". An image link is the rare path: a quiet "Use an
  image link" opens the field. Uploaded and preset flags never show up as a
  URL.
- **The last flag chosen wins:** a tile, an upload or a typed link replaces
  the others. A new entry starts on the World preset, ringed.
- **Saving never loses data.** A staged upload goes up after the entry is
  saved and replaces the flag only once it has arrived; if it fails, the
  hint line says the entry was saved without it and Save retries on the same
  entry. A link that doesn't load an image blocks Save with an error under
  the field.
- **Colors** (`EntryColorsField`) sit under the flag: the same segmented
  well (From the flag, Custom) and, for Custom, up to three 46px swatches
  (main colour first) and a quiet + tile. Custom starts from the colours
  read from the chosen flag (one white swatch with the picker open when it
  can't be read). A tapped swatch takes the accent ring and opens the
  theme editor's colour picker inline under the row (no popover: the modal is
  full screen on phones), its presets the flag's colours, then common flag
  colours; Remove color (quiet) and Done under it. The swatches show the
  entry's own data, so they're the one place here with colours that aren't
  the theme's.
- **Footer** (`EntryActionBar`): Delete entry is quiet red text, and when
  creating, an "Add another" check (kept for the session) sits there instead:
  Save then clears the form and keeps the group. The bar is fitted: one row,
  then Delete as its icon, then the leading action on its own row.
- Each custom-entry group's header has a + that opens a new entry in that
  group.

### Name and flag editor (`EntryOverrideModal`, `setup/entry-override/`)

A standard country's own name and flag in one contest (docs/entry-overrides.md)
uses the custom entry editor's parts, so the two read as one tool: the
board-row preview drawn with the country's code (its flag in the theme's
shapes), one Name field and the same flag picker. One quiet line under the
title says the change is for this contest only and the results still count
as the country in the stats. The name is prefilled; the built-in name is the
placeholder and the hint, and an empty field means the built-in name. The
country's own flag is the ringed tile of Countries until another is picked.
The flag group's label line holds Upload image and the same hint line
(rules, staged upload with Undo, or the error) as the custom entry editor;
an image dropped on the modal on desktop does the same. Under the picker, one
check row like "Add another": "Use in my new contests", with its hint. The
footer's leading slot holds a quiet "Use the original" (RotateCcw) while
the draft differs from the country as it ships. The tile menu's "Edit name
and flag" opens it; "Use the original name and flag" there resets in one tap.

Settings → Contest has a "Country names and flags" subhead: the Historical
names switch, then "Your names and flags", the account's defaults as plain
rows (28×20 flag, name, what it replaces, a quiet ✕), like the keyboard
shortcuts list.

### Artists and songs editor (`EntrySongsModal`, `setup/entry-songs/`, `.dp-songs-*`)

**A table to type in, like Odds' Numbers.** The libraries' frame with Cancel
and Save, opened from the contest card's ⋯, a tile's menu (on that entry,
its artist field focused) or the running order's Songs (at that stage).
"35 entries" over the Set all menu, then one line: the help ("For this
contest only…") or the last bulk change with Undo. The entries by stage
under quiet stage captions, A–Z: flag and name, Artist and Song as fields,
a die (`Dice5`) that makes up both. From 620px (a container query) one row
per entry under sticky column names; narrower, the name and die on top and
the two fields side by side under them. Fields are 16px on phones so iOS
doesn't zoom. Set all names outcomes, as in Odds: make up the empty ones,
make up new ones for all, the real {year} songs, Clear all in red text.

### Sounds (`src/soundLibrary/`, `custom-themes/sounds/`, `/admin/sounds`)

- **A sound is a row:** a round play button on the left, its label ("12
  points 2025"), its own waveform, its length, one action. Labels say little,
  so the waveform (real peaks, never decoration) tells sounds apart; while it
  plays, the accent runs through it. Pressing the row plays it, only the
  button takes it. Pressing the waveform goes to that
  place in the sound. The waveform is the only one in the app.
- **The Sound tab:** sets first, then the moments in the show's order, in flat
  groups with a sentence-case heading. A moment's row opens the picker; an
  empty one has a dashed circle with a plus. A sound that can't play says why
  in words, with a warning sign in the accent and "Choose another".
- **The picker** is the modal frame with Library / Your own. The sound in use
  stands over the list, outlined in the accent, with its delay and Remove.
- **The sound button** (`SoundButton`) sits next to Setup, or in the minimal
  view's stripe, only when the theme has sound. Its panel is a popover: one
  switch, one or two sliders. The one-time offer uses the same popover and
  stays until it's answered.
- **Whose sounds** (official themes): under the sliders, after a hairline, one
  bold line with the fan's name as a quiet underlined link, one sentence that
  says the sounds are fans' work in progress, and "Suggest sounds" as a link in
  the accent. No avatar, no box.
- **A set in show order** (admin): the heard part of each sound as its real
  waveform, wide as it's long, gaps between sounds. A warning or a change is an
  accent line under its part, never a colour of the bars.

### Stage editor (`EventStageModal`, `setup/event-stage/`)

**Say where everyone goes, in places.** A stage ends as a ranking, so "Who
goes through" is written in its terms: one line under the rows reads the
result back ("10 of 15 entries go through.", "Places 1–10: Grand Final,
11–14: Semi-Final 2, 15: out."), with the stage's size only when it's known
(not while earlier stages still send entries in).

- **Name and Voting mode are wells with their caption inside**
  (`dialogFields` `Field`; the voting well covers a native select), and the
  selected voting mode explains itself in one hint line.
- **Two ways to set qualifiers are one segmented well** (How many / Which
  places), not a switch: switching converts the numbers both ways.
- **One row per stage in running order** (`.dp-qual-row`): the stage being
  edited is an outlined row marked "This stage", stages that run earlier
  say "Runs earlier" instead of showing disabled controls, and later stages
  get −/count/+ or a first–last place pair. A row's × appears only when it
  has a value, in a slot kept so the fields never shift. Names wrap to two
  lines; when the list is too narrow for a readable name beside the fields
  (a container query), the fields move under the name.
- **Errors name the rows** while you type ("Place 8 goes to two stages: …",
  "Place 11 has no stage yet.") and outline only the fields involved; a
  half-typed range waits until you leave its row. An empty first field
  shows the next free place as its placeholder.
- **Order is dragged by the grip** (`SortableKnob`, so rows scroll on
  touch). A move that leaves a target running earlier says so under the
  rows, with Undo.
- Save waits for a change; Enter in any field saves; Delete stage is quiet
  red text in `EntryActionBar`.

### Reorder stages (`StageReorderModal`)

The modal frame (title and ×, no Close bar; full screen on phones) around
the stage editor's rows (`.dp-qual-row`): a grip, the stage number as the
board's place badge, the name with where its entries go ("10 go to Grand
Final"), and a quiet trash that turns red on hover and asks first. The last
stage is an outlined row with "Runs last" and no grip or delete. Moves apply
at once; the moved row keeps an accent ring until the next move. The grip is
a button: ↑ / ↓ move the row and a live region says where it went. A move
that leaves a target running earlier drops it (`stageOrder.ts`) and says so
under the rows with Undo, as in the stage editor.

### Stage setup (`PostSetupModal`, `setup/post-setup/`, `.dp-ss-*`)

**The last look before the show.** Start opens it before each stage. The
libraries' frame at 1040 × 740: the stage's name as the title, Running order
/ Voters / Odds / General as the segmented well beside it (under it when they
don't fit, fitted with `useFitStep`: then the short "Order" label, then less
padding; always under it on phones), × to close. The footer reads the stage
back ("15 entries, 17 voters", a hairline, the voting mode) beside a quiet
Cancel, Quick result (a surface button whose menu names outcomes, This
stage / The whole contest; one tap on the last stage; an icon on phones) and
Start, the one filled button; phones keep Quick result's icon and Start. Closing asks
first only when something differs from what the modal opened with (Undo back
to the start counts as nothing). Each tab mounts on its first visit and
scrolls on its own.

- **Bulk changes are one menu that names outcomes**, as in Odds: the running
  order's Order (The year's real running order, A to Z, Z to A, Shuffle,
  Draw halves with its explanation, Remove halves, Back to the saved order) and the voters' Set voters
  ("Replace the list with": the year's real voters, this stage's entries,
  entries from other stages, every entry; then the sorts, then Clear all in
  red text). Each leaves a line under the toolbar with Undo; the line is the
  tab's help until then. No rows of unlabeled icons.
- **The running order is the board before the first vote**: the theme's jury
  rows (`useBoardRowLook`, `BoardFlag`, `BoardCap`), numbered outside the row,
  in two columns that read down from 600px (one on phones). Drawn halves are
  the two columns; the points box of each row moves it to the other half.
  Songs and Share are surface buttons in the toolbar (icons only on phones).
  When the contest has songs, each row has a quiet line under it ("Loreen –
  Tattoo", 12.5px, the song a step brighter), never inside the row
  (docs/entry-songs.md).
- **Voters are numbered**, because the order is the spokespersons' order, as
  quiet tiles with a quiet line under the name only for exceptions (Auto-Q,
  the stage a voter performs in, Jury only); one column on phones so names
  never become stubs. Add voters is a 336px column beside them (search, one
  Group caption select, the group's countries with their stage, "18
  countries" with Add all) and the simulation's sheet behind Add on phones.
- **Channels is a labelled toggle** that turns the voters into a table that
  keeps its labels: Jury and Televote columns with the stats' swatches and
  the counts in the headers, 44px check buttons, the last channel locked.
  No channel empty: the error bar above the footer offers both fixes in place.
- **General** is the stage editor's voting well with its hint, then pressed
  toggles with a check (`StageToggle`) whose hint says whether the stage
  follows Settings, then Points with "Same as Settings." or "Only this
  stage. Use Settings' points", a preset well, and each points system as a
  strip of tiles in a well: the value as a field, its star (the douze
  animation) and × inside the tile, a dashed + tile, a legend under it.
- Buttons inside sortable rows use `noDrag` so a tap never starts a drag; a
  dragged row lives in `<body>` (`dp-ss-dragged`, above the modal).

### Allocation draw (`setup/allocation-draw/`, `.dp-dw-*`)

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

### Winter effects (`components/effects/snow/`, `.dp-snow-*`)

Seasonal, `auto` from 1 December until spring (docs/winter-effects.md). The
snow is the only decoration; the interface stays as it is.

- **Snow settles only on edges that face up:** modal tops, the spokesperson
  column, and the one button per screen that moves the show forward (Start,
  Present, Continue to …; `Button` `snowCap`). Never on Save, Cancel, Close
  or tool buttons.
- **Drawn per edge, never stamped:** `SnowCap` draws drifts for the edge's
  real width, seeded by the surface's name, following its corners. No image
  assets, no outline, nothing stretched.
- **The theme lights the snow:** a near-white top, the overhang shaded with
  `--prim-hue`, a soft contact shade. No blue tint, no glow.
- **Falling snow has depth:** small, slow, dim flakes behind every modal's
  backdrop; a few large soft ones in front of every modal. Off under reduced
  motion.
- **Not:** snowflake icons or emoji, frosted-glass panels, icy gradients,
  sparkles, holiday banners.

### Calendar (`src/calendar/`, `.dp-cal-*`)

**Dates in the viewer's theme.** An event brings only its flag heart or an
uploaded image; everything else is the active theme. Mechanics in
`docs/calendar.md`.

- **The setup's row** sits under the library buttons and scrolls sideways
  (edge to edge on phones, ‹ › over a fade for a mouse). The first tile is
  the Calendar library, styled like Themes / Contests / Graphics; event
  cards are the same quiet tile with a count box on the right that works
  like the board's points box (days, hours and minutes, minutes, a Live
  dot). A dashed + closes the row. Numbers change once a minute; only the
  Live dot moves. No card menus: a card opens its event.
- **An event** is the spokesperson window: the flag full-bleed over a flat
  caption bar, then the countdown as the screen's one loud thing (digits
  roll up as they change; the units spread across the width with clear
  gaps, smaller on phones, so they never read as one number). Save is the
  only filled button until saved; with a lineup, Simulate is. The lineup
  lists every entry, stage by stage, scrolling inside the event's own
  height (on phones, Simulate stays at the bottom edge); no "Show all".
  Admin tools sit in a dashed "Only admins see this" strip, never in the
  lists.
- **The library** is an agenda: month headings, the day on the left, one
  row each, facts as small icons (Official in the accent, Fictional,
  Lineup, saves). Each row's end button undoes what put the event there.
- **The form** shows the event as the row draws it on top; matches already
  in Community sit right under the name.

### Seasons (`components/seasons/`, `.dp-season-*`)

**Nothing new in the hub until a fan opens a season; then one quiet row.**
The setup stays a prelude: a season adds a header line and a row under the
contest card, and every dialog reuses a frame that already exists.
Mechanics in `docs/seasons.md`.

- **The header line**: the season's logo (else the main contest's heart),
  its name (800), then one fact after a comma (600, 70%), always the
  progress: "3 of 14 national finals finished". Where the season is saved
  is the contest card's line ("Saved on this device"), said once. The fact
  moves under the name before the name is ever cut (`useFitStep`), and ⋯
  (Edit details, Countries, Delete the season) is a quiet 34px button.
- **The row** is the Calendar's scroller and cards: Countries first (an
  accent globe, the count), then the main contest and one tile per
  national final, then a dashed + National final. A tile is the Calendar
  card: heart, name (two lines at most), one state line ("Heat 3", "Not
  set up", the winner's artist; the main contest counts songs: "3 chosen,
  33 stand-ins") and a box on the right like the points box: "3/7" while
  it runs, ✓ once it has a winner, and no box at all when there's nothing
  to say (never a dash; every entry of a national final carries its
  country's flag, so the flag isn't shown either). The
  open contest's tile carries the picker's ring (`--p-750`, 1px accent);
  a withdrawn country's is dimmed. An empty row says what to do in one fan
  line ("Add national finals in any order. Every country already has a
  song."). A changed main contest's state line gets the accent dot, as
  Unsaved changes does.
- **A winner arrives quietly**: when the hub shows again after a national
  final, its tile's state line and box crossfade to the winner (0.6s, the
  new content from 1.04×; off under reduced motion). Nothing else moves.
- **The countries board** is a `FramedModal`: tabs with counts in the
  segmented well (All, National finals, Internal, Withdrawn). The counts
  always show: on a narrow row the short names come in ("Finals"), then
  the strip scrolls, never stubs. Then board rows in the main contest's order,
  each with what the country sends as a second line ("Loreen – Tattoo,
  official", the source quieter) and two controls. No row ⋯: each row has its kind's
  action (⟳, Open with a chevron menu, or Undo) and then the way it picks
  as a framed select-like button ("Internal ⌄", an icon on phones) that
  opens a dialog of three `ChoiceRow`s saying what each means (never a
  list of ticked menu rows). After a made-up or typed song, ⟳ ends with
  "Back to the real song" and the song under it.
  "For every country" is a surface button with a menu whose rows say how
  many they'd touch; while it runs it says "Getting results, 3 of 14"
  beside a quiet Stop, and afterwards the help line becomes what it did,
  with Undo where it can be undone, as in Odds. Withdrawn rows are dimmed
  with Undo. The National finals
  tab ends with a dashed + National final.
- **Dialogs use the save dialog's frame** (`SeasonDialog`): a title, one
  line under it, the body, a quiet action and one CTA. + National final is
  one screen: the countries as the picker's heart rows, two across, with a
  search (those with an official lineup first, nothing picked for the
  fan); a pick folds the grid into that country's row with a quiet Change,
  then "Start from" as `ChoiceRow`s in a fixed order: the library's
  official lineup (or one quiet line saying there's none, never a dead
  row), last year's format (only when there is one), A generic format,
  From scratch. Picking "A generic format" reveals the four as an
  indented 2-column grid of smaller rows, each shape in words ("2 semis of
  8, then a final of 10"); the name, in the save dialog's well, follows
  for every start but the official lineup (which keeps its name). The
  ask-once dialog lists exactly which finals are unfinished and what each
  country sends meanwhile; Start anyway is the quiet action, Get their
  results the CTA, which counts "Getting results, 2 of 5" while Start
  anyway becomes Stop.
- **A contest entry's editor** is the custom entry editor's frame with
  less in it: the row preview, Artist with a short code, Song, and a flag
  picker with Presets and Countries only (no uploads), plus "Use an image
  link". One line under the title says it stays in this contest.
- **Hints that seasons exist** are where a fan is already halfway there,
  never on a first visit: Make it a season beside Next year after the
  coming Eurovision's winner (one more popup button, a quiet button in the
  results panel), and one quiet line on the contest card (13px 600 at 70%,
  the action as an accent-tint link): during the national final season
  once a contest has been seen through, with × for the year; and on a
  national final opened from the library ("Picks Sweden's entry for
  Eurovision 2027. Start a season with it"). No banners, badges or dots.
- **Public seasons in the Contests library** reuse the contest card: a
  season card is the same logo panel and fact lines ("Season, 14 national
  finals", then progress, then the quiet line with the date, Public /
  Private or the creator, and "Based on <season> by @<user>"). Seasons are
  a Show select (Contests / Seasons) among the toolbar's caption selects,
  not a fourth tab. On someone's season the CTA is **Make it yours**; its
  dialog is two `ChoiceRow`s (Start fresh, the default; Keep their results)
  and one quiet line saying theirs doesn't change. The season image is the
  share modal's frame with a scoreboard of flags and songs: no points, no
  places.
- **A national final's end** adds one sentence, never a new screen: "Goes
  to Eurovision 2027 for Sweden" under the winner's song (white, bold).
  Next: <final> is the filled button (below the rest in the popup, at the
  panel's foot); Back to <main contest> is a surface button, filled only
  when no final is left. Next year isn't offered there.

### Your year (`components/yourYear/`, `.dp-yy-*`)

**Announced like a jury spokesperson.** One call at a time in the
simulation's voter window, reused whole (`dp-sim-window`, `dp-sim-caption`,
`dp-sim-progress`); no story slides, no stat cards.

- **A call** is a 3:2 picture over the caption bar (the voter caption's
  19px uppercase title, 17px sentence case for a phrase; a 14px caption on
  every call, so the bar keeps its height), the 3px progress line, then
  one line under the panel (15px 600 at 85%). The picture, Next or →
  calls the next; pictures crossfade like the voter's flag
  (`dp-sim-window-img`), and under reduced motion the new one simply
  replaces the old.
- **Pictures are real assets, each tied to its own fact:** a flag
  full-bleed (champion, douze magnet, host), two whole flags side by side on
  the window's ground (closest finish), an edition's or theme's own
  background, or a number in the scoreboard font on the theme's last-points
  colours, named by the title or by a label under it (Jury / Televote).
- **The finale is the label:** "And our 12 points go to…" before it, the
  title at 26px (the surface's one big type moment), the 12 over the active
  theme's picture.
- **The accent fills only Share image**, which takes Next's place on the
  last call and ends Show all; Back, Next and the header's Show all stay
  quiet. The share image is a picture, not a paragraph: the champion's
  heart flag (the user's heart setting) with its one fact, then "And our 12
  points go to…" and the label set big; the reason only when the fan turns
  it on. Tall and Square stack it, Wide puts the heart beside the words; all
  on the theme's surface over its background.
- **Show all** lists every call: a 96px still picture, the compact caption
  and the line, hairlines between rows.
- **The hub card** (1 December to 31 January) is the app announcement's
  quiet row (`dp-app-promo`): the champion's flag once known, the title,
  one line, a surface Open (Sign in when signed out) and × to hide it for
  the year (a confirmation says it stays in Profile). Gone once a recap
  comes back empty.

### Load contest dialog (`LoadContestModal`, `ContestLoadFlow`, `.dp-load-*`)

**Loading takes one tap; the dialog is for a real choice.** It opens only
for a simulated contest (how to open it) or when the open contest has
unsaved changes, and always for Copy parts. The save dialog's frame
(`dp-dialog`, 480px): the hosting heart, the contest's name and year, one
line of facts ("3 stages, 37 participants"); never the winner, which would
spoil Watch the vote again.

- **Choices are whole rows** (`.dp-load-row`, 56px+): a radio or `dp-check`,
  the title (14px 800), a one-line hint (12.5px, 75%). The picked row gets
  the picker's selection ring (`--p-750`, 1px accent). A part that needs
  another (Votes needs the line-up) is indented under it and disabled with
  the reason as its hint.
- **Unsaved changes** are one line with the accent dot, as on the contest
  card, and a quiet Save first only on your own contest.
- **Opening and copying are two views of one dialog**, switched by a
  chevron link (chevron first, so a wrapped label keeps it). Copy starts
  with nothing ticked and the CTA waits for a pick.
- A failed load keeps the dialog open with the error under the choices.

### Trivia: Guess the entry (`src/trivia/`, `docs/trivia.md`)

**The puzzle plays like the show.** The theme's own pieces, sized and
never redrawn; the one loud moment is the answer landing.

- **The card** sits in the setup's Calendar row right after the Calendar
  tile: the quiet event card (`dp-cal-card`), its box counting like the
  board's points box: 12 to win, then today's points so far ("1 of 3
  done"), all three done in the douze colours with the streak. Before the
  first puzzle it counts the days. It stays in the row when the calendar
  row is switched off.
- **The frame** is the libraries' (`FramedModal`), full screen on phones,
  titled Trivia, with Today, Road, Years and Quiz as its tabs. Today's board starts with Easy,
  Medium and Hard as a switch (a done level shows its points in the
  accent) and a line naming the level ("Medium: any finalist since 2000"),
  so players know what to expect. The guesses are a board on
  top; the sheet under it (the left column from `2cols`) holds the clue
  window, the points strip, the points at stake with "N entries still fit"
  (a link, opening the list as board rows; from clue 5, clue 3 on Easy,
  quiet "Still fits opens at clue 5" text before) and the search.
- **Guesses are board rows** (`TriviaRow`: the theme's jury row, flag,
  country, the year in the points box) with the song and result under them
  and three marks beside: country (a pin for the same region), year and
  place (arrows point to where the answer is). Filled is right, ringed is
  close, quiet is off: no coloured tile grid.
- **The points strip** is the theme's own points strip (`panelInfo`
  colours, round or square as the theme's rows are): 12 10 8 7 6 5, each
  chip with its clue's name. A miss empties a chip and opens the next
  clue; open chips can be tapped to read that clue again.
- **The moment**: the solved answer's row drops into its slot and its
  points box pops in the douze colours (`dp-trivia-land`, once, not on
  reopening; none under reduced motion). A miss ends on "Nul points today"
  with the answer in the out colours.
- The search results are board rows too (with the song, never a place or
  points), opening above the field on phones and below it on wider screens.
- Hearts, not squares, in the shared text; one fan-voice line ("Nul points
  today"); the streak in plain words, no flame.
- **Years** (the fourth tab) is a map, not a course: a tile per final
  since 1975 grouped by decade, each with the host heart, the year, the
  city (or "N of M" once started) and a thin accent progress line; a
  finished board shows its points and a tick. All open, nothing locked, no
  badges. A year opens as its scoreboard: unsolved rows are dashed "?"
  pills with their points, found rows become the theme's board rows (a
  missed one in the out colours). The sheet asks about one row at a time
  ("Who finished 1st with 281 points?") with the same clue window and
  points strip; the candidates are that final's countries as a plain grid
  of flag buttons.

- **The road** is a path, not a list or a course: diamonds (the board
  rows' corners: round in rounded themes, nearly square otherwise) that
  stand up like blocks, a face over the same colour darker 8px below (the
  face lifts on hover and presses down when tapped), on a zig-zag with a
  dotted trail, the travelled part in the accent. Open
  tiles are the surface with their number, the next one the accent with a
  play mark, finished ones the points they won in the board's points-box
  colours (douze colours for 12, out colours for nul points). One lock per
  closed stage, on its header, never on tiles: a closed stage shows a faint
  outline of three tiles, the rest of its chapter one line. Chapters are
  named on the scoring ladder and carry the points strip's chip; reaching
  one fills that chip with the douze colours, once, with no badge or
  dialog. A pinned "N of 1,185 puzzles" bar; on wider screens the ladder
  (12 points at the top) beside the road. No mascots, clouds, coins or
  flames.

- **The Quiz** climbs the scoring ladder: ten questions, easiest first,
  worth 1 2 3 4 5 6 7 8 10 12 points, the ten chips sitting in the question
  window as the theme's points strip (the one played for ringed in the
  accent, right ones in the given-points colours, douze colours for 12,
  wrong ones struck out). The question is read out in the clue window; the
  options are the theme's board rows wherever the answer is a country or an
  entry (with its song under it), quiet tiles for cities, years, artists
  and songs. One tap answers, no timer: the right option's points box pops
  with what it scored, a wrong pick is struck out with nul points in the
  out colours, the rest fade. The verdict in plain words ("3 points",
  "Nul points", "Douze points"), one fact from the data and Next sit at
  thumb height (the left column from `2cols`, the options on the right).
  Four in order drags rows by the grip in their empty points box. The end
  shows the points of 58, the ladder as it ended and the answers as one
  line each.

### Menus (`AnchoredMenu`)

No entrance animation (a fade reads as a slow click). Section headers in
sentence case (`plainHeaders`).

### Toasts (`src/app/toast-root.tsx`, `src/helpers/toast.ts`, `.dp-toast`)

**The answer, not an interruption.** A toast says what just happened when
the place it happened can't (a menu closed, a dialog saved and left, a
background event). When the answer can sit where the user is looking, it
goes there instead: a field's error under the field, a toggle's new state
on the toggle (likes and follows have no success toast).

- **Top centre, as wide as the text** (up to 420px): every header keeps its
  actions top right, and the centre is free on all of them. Phones: a card
  8px under the status bar (and the offline strip), never a full-width band.
  Newest on top, 8px apart, three at most.
- **The menus' material:** `.dp-menu`'s dark gradient, `--hair-2` border,
  14px corners, a shadow (toasts float), the theme's interface font at
  13.5px/700, 46px minimum height. No fills by status and no countdown bar.
- **Status is the icon's colour only:** the accent for done, the ballot dots'
  fixed hues for warnings (#e6b23c) and errors (#ff5d70, plus a faint red
  border), `--ink-70` for information and decisions.
- **One action at most**, as text in the accent tint (`toastWithAction`):
  it follows the message, or moves under it with its label lined up with the
  text when both don't fit. It answers in place ("Copied") and the toast
  leaves 1.2s later; it never raises a second toast. A decision (update
  ready, What's new: `ActionToast`) is the only toast with a CTA, beside a
  quiet Later, and stays until answered.
- **Timing by reading time** (`toastDuration`): confirmations 2–6s, a toast
  with an action 6s, errors and warnings 5–10s with a close button. All pause
  while hovered. Dismiss: tap, or swipe up.
- **Screen readers:** confirmations are `role="status"`, only errors
  `alert`. The same text of the same type isn't stacked twice.
- **Motion:** rises 12px from the top edge and settles (320ms, ease-out),
  leaves by lifting 8px and fading (180ms); a fade under reduced motion.
- Import `toast` from `@/helpers/toast`, not from react-toastify, so these
  defaults apply. Text is always translated; English only for admin pages.

### Simulation view (`columnLayout/`, `.dp-sim-*`)

The default since 2026-11-14 (a setting brings back the old layout, which
is deprecated: don't design for it); the mechanics are in
`docs/simulation-column-layout.md`. Where the broadcast shows the
spokesperson, the app shows the voter and their controls. The
board rows and the theme's jury points strip (`VotingPointsInfo`) are drawn
by the theme and never restyled here, only sized.

- **Spokesperson column** (desktop ≥1024px, 320–440px wide): one flat
  `--p-950` panel with a hairline border. On top the voter window: the
  voter's flag full-bleed over a flat `--p-900` caption bar (name, then
  "6th of 35 countries"), and a 3px accent progress line under it (the
  round's progress: juries, or the televote points given). The
  window is a flag's own 3:2 at the column's width (it gives way first, down
  to 2:1). Under it the hint (until the first row is tapped; never in the
  televote), the points strip (or the televote field and
  Vote) and At random; Present (CTA) and the options gear stay pinned at the
  bottom, with free space above them. While a presentation runs, the same
  column shows the points strip (read-only), the speed and Pause where
  Present was. The column is as tall as the board while the board fits the
  screen (taller only if its controls need it); with a board taller than the
  screen it takes the screen's height and stays put while the board
  scrolls, and so do the header's actions above it.
- **Phone sheet** (<1024px): the column folded into a bottom sheet. The peek
  keeps the same first line in every round (flag, name, ordinal, Random),
  then the hint and the points strip, or the televote field. Pulling it up
  (the grab handle, or a drag past 28px; the controls follow the finger)
  adds the random scopes, Board columns (Auto / 1 / 2) and Present; the
  presentation options only while presenting. Sheet buttons and segmented
  options are at least 44px tall.
- **Floating stripe** (the minimal view): the board goes wide and centred,
  and one floating stripe keeps the voter and the controls: the points strip
  or televote field, Random, Present, the presentation options (a gear with
  the speed inside) and leave. Starting a presentation changes as little as
  possible: Present turns into Pause, Random and the televote field step out
  and leave their place empty; the stripe keeps its height and width, and
  every control in it is 40px. The progress is a 2px line along its top
  edge (the phone sheet has the same). The header keeps only its title,
  centred over the board, so a screen recording can be posted
  as it is. A presentation runs in either view: the minimal view is one
  switch (header button, Escape, leave), and Present and Pause never change
  it.
- **Televote count** ("Awarded: n / x") is secondary: a quiet "265 / 1044"
  inside the field everywhere; its share is the round's progress line. An
  over-the-limit error floats above the stripe rather than growing it.
- **Real votes label:** while a real show replays, the header's contest
  line says so in words, in its own font and colour: "Eurovision 2008, real
  votes". A what-if names what it changed instead ("Eurovision 2023, juries
  only"). Never a pill or chip after the title: the first version had one and
  read as AI-made. A what-if's winner caption carries the same words ("wins
  Eurovision 2023, juries only").
- **What if…** sits above Next year in the results panel after a real final
  (a surface button; an icon in the stripe). Its dialog is the load dialog's
  frame and rows (`ChoiceRow`, now in `common/`): radio rows for whose votes
  count, a check row for the Rest of the World, and a captioned country
  field ("Leave out the votes of", flags, "Nobody" with no swatch) that adds
  one country at a time, the ones left out listed under it as quiet tiles
  (flag, name, × to count it again; two columns from `2cols`); Replay the
  final waits for a change.
- **Header actions** are 46px (`lg`) on every screen size. The ⋯ menu adds
  "Enable fullscreen mode" (the Settings switch) where the browser has the
  Fullscreen API: not in the apps, not on iPhone Safari.
- **At random:** a labelled group with one `surface` button per scope, each
  naming what gets randomised: the next value ("4 points"), the voter's
  whole vote ("Belgium" over "whole vote"), all juries; in the televote, the
  country and all countries. It replaces Random / Vote randomly / Finish
  randomly. The stripe and the peek have a one-tap Random that repeats the
  jury scope picked last (the next value by default; "whole vote" shows
  under it once that was picked; never "all juries"). On the stripe it is a
  split button: the left part runs it, the chevron opens every scope and
  runs the one picked.
- **The list of lower points** ("List first") takes the board's place, and
  only the board's: the column, sheet or stripe stay, with the next value lit
  in the points strip. Its rows are the theme's board rows without the place
  badge, highest value on top, in one centred column of rows up to 1.45 times
  the board's; two columns only when a long points system doesn't fit in one.
  No title (the voter is named next to it) and no close button: it leaves by
  itself, or on a tap anywhere on it.
- **The intro before each vote** is the one moment that leaves the board's
  place: the voter's name stands there, huge, in the scoreboard's font, and
  the bands or hearts in the flag's colours run behind the header and the
  controls to the edges of the screen, never boxed in. Flat colours, real
  black, nothing across the name while it's read. Two looks (Bands, Heart),
  the theme's own unless one is picked in Settings (docs/vote-intro.md).
- **The flag parade** is the same looks with more words: the number in the
  board's own place badge, the name, then the artist (bold) and the song in
  the scoreboard's font. Each card's colours wipe the last card away, from
  alternating sides, with no empty screen between them. The voter's window
  shows the entry's flag and "7 of 26"; "Skip parade" is a quiet button
  where the points strip was (docs/flag-parade.md).
- **The popups during the vote** ("New leader", "12 points from …") stay out of
  the board: the voter's window shows the theme's own board row, flag and name
  only, under a title in the scoreboard's font, on the theme's background. On
  the voter's line (sheet, stripe) it's the same at 46px, with no background
  of its own. A row under a title can't be taken for the next voter; a big
  flag with a caption could. They take no taps and move nothing around them
  (docs/vote-popups.md).
- **Results so far** take the board's place the same way: a white title in
  the scoreboard's font, centred, over the theme's board rows with their
  places and without last points (the row takes their lane). The first 3, 5
  or 10 are one column of big rows in the middle; everyone keeps the board's
  columns and size, on phones always two columns so nobody is under the sheet.
  After the last jury they stay, the voter window shows the leader ("In the
  lead"), and "Continue to televote" is the one filled
  button, in Present's place (quiet while presenting).
- **The qualifiers** take the board's place once a stage is over
  (docs/qualifiers-screen.md): a white title, the theme's rows with flag and
  name only, in the running order, from the first one down. One column for as
  long as its rows are no smaller than the board's, using the whole height;
  rows are only as wide as the longest name needs, since nothing lines up at
  their right end. Several destinations get a heading each, left over their
  rows. They stay until a tap, and one quiet button in the results goes back
  and forth ("View scoreboard", "Qualifiers"; an icon where a full button
  would shrink the board).
- **Results** take the controls' place (column, sheet or stripe): the
  winner's window after every stage ("wins Semi-Final 1"), so the column
  never shrinks to a few buttons, with Continue the only filled
  button. After a Quick result (docs/quick-result.md), Watch it anyway is a
  surface button above Stats (an icon in the stripe, a third button in the
  winner popup), and the finished board rises in as on a new stage: no
  vote-by-vote replay, no new result screen. A winner with a song gets it as a line of its own under the name
  ("Loreen – Tattoo", the song in white); the stripe leaves it out to keep
  its height. The final televote reveal keeps the controls until the last
  points are given (they are how the viewer gives them), then gets the stage
  to itself: the controls step aside while the bar runs (the results would
  give the winner away) and come back 1.4s after it ends, with "View
  scoreboard" as the filled button.
- **Controls side by side are one height**: a select drawn as a button
  (the stage select) matches the button next to it (46px in the column and
  sheet, 35px in the stripe); a label that needs two lines wraps inside it.
- **Segmented choices** (`Segmented`): options in a dark well, the chosen
  one on `--p-750` with a 1px accent ring.
- **Pick qualifiers mode** (semi-finals without points) keeps the same
  layout. The board is the line-up in running order (the theme's
  qualification rows); a qualified row stays in place, dimmed, so nothing
  reflows. The window shows the latest qualifier with "4 of 10 qualified";
  the split screen splits it into the candidates (flush tiles, a 2px seam,
  ringed in the accent on the board too); the stage's end turns it into the
  qualifiers' flags. Under it, "Qualified for the Grand Final" as numbered
  places (dashed outlines while empty), At random ("Next qualifier", "All 6
  left"), Present. Phones and the stripe show the places as a row of flags
  where the jury points strip sits; the split screen floats above them.
- **A flag everyone shares says nothing** (national finals,
  `docs/shared-flag.md`): rows lose it and show the song after the artist,
  medium weight at 72% of the row's own colour, never in capitals, and never
  at the cost of the name. Where a flag would fill a box there's a name card:
  flat `--p-900`, the artist as large as fits at the bottom left, the song
  under it. The winner keeps the flag. Never tint, crop or colour a repeated
  flag to tell entries apart.
- **Scale countdown** (`columnLayout/scale/`, `.dp-scale-*`): the board as
  upright bars, each the theme's board row stood on its end: its flag is the
  foot, the name runs up it, the total sits under it in the points box's
  colours. Only the points just given are coloured (last points; the douze
  colours for a spokesperson's 12), and the juries' flags hang from the top of
  the bar, never in a reserved strip above it. Every bar is always on screen (a
  final on a phone is two rows) and only ever climbs. While every jury gives
  one value the window is that value as a single huge numeral; then it's each
  spokesperson. The column's spare height lists the leaders as board rows.
- The accent fills only Present, Vote, Pause, Continue and View scoreboard;
  everything else is a `surface` button.
- **Shortcut hints** (website, mouse or trackpad): the key in a button's
  top-right corner is plain text, 10px bold in the button's own colour at
  55%, never a keycap, chip or badge. Menu rows show it right-aligned, an
  icon button in its tooltip. Space is drawn as ␣ and Enter as ↵: a
  spelled-out "Leertaste" collides with the label in a narrow button. A hint never changes a fitted
  layout: buttons of 40px and less make room with right padding
  (docs/keyboard-shortcuts.md §3).

### Winner popup (`simulation/winner/`, `.dp-winner-*`)

**The flag is the show.** The one full-screen moment of the simulation, 3 s
after it ends; the mechanics are in `docs/winner-popup.md`.

- **No card.** The board dims (87% black) and the winner stands on it: a flag
  on a pole whose line is the left edge of everything (default), or the
  theme's own board row with the flag hoisted behind it (centred). No glow, no
  sparkles, no "We have a winner!", no count from 0.
- **Type:** the country's name is the headline (800 uppercase, 34–60px), then
  "wins Eurovision 2026 with 519 points" and the song at 16 / 18px 600, 82%
  white, the points and the song's title in white.
- **One motion, one material:** the flag is cloth. It arrives with weight
  (swung or shot up, past its place once) and keeps waving; the words come out
  in one piece from the pole or the row, never line by line. Reduced motion
  fades in the settled picture.
- **Buttons** are `surface` with icons, 46px, two to a row; only a season's way
  on is filled. A quiet close button sits in the screen's top corner.
- **Confetti falls behind the winner,** never over the words.

### Stats modal (`simulation/finalStats/`, `.dp-stats-*`)

**Tables that keep their labels.** A finished stage's stats in six views:
Summary (the one it opens on), Split, 12 points (Top points), Breakdown,
Votes (the voting graphic) and Voting data. One flat `--p-950` surface; the views are the
modal's own components (`SummaryView`, `SplitView`, `TopPointsView`,
`BreakdownView`, `VotesView`), and the share image keeps drawing its own
tables (`SummaryStats`, `SplitStats`, `StatsTable`), so changing one never
changes the other. 12 points, Votes and Voting data have no share image yet:
Share opens on the Summary there.

- **Header:** the views as the simulation's segmented well (`dp-sim-seg`),
  Share (`cta`) and × on the right from `2cols`. The tabs are fitted by
  `useFitStep`: stretched, then tighter (7px sides, 13.5px), then a strip
  that scrolls and keeps the active tab in sight. Phones move Close and Share
  to a bottom bar under the thumb.
- **Controls row** under it, fitted by `useFitStep`: the stage's name as a
  title (a combo with a "Stage" caption and a menu once two stages have
  finished), then the Total / Jury / Televote switch (Breakdown; Split below
  720px, where it picks the one list shown) and the website's Export. The
  switch takes its own row when they don't fit.
- **Tables:** hairlines between rows only, no vertical rules; numbers
  right-aligned in tabular figures; headers in sentence case at 12.5px 700
  (70%). Each view scrolls in its own box, so the header row stays on top
  and the first column (place, flag, name) stays on the left.
- **Summary** draws each entry's total against the winner's as a 4px bar
  under the name, split into jury (white at 45%) and televote (the accent);
  the same two swatches mark the column headers. Each channel shows points,
  then the place in ordinal form (stacked below 560px).
- **Split** groups the three rankings by spacing (32px between groups), not
  rules. Pointing at an entry lights it in every list, its name in the
  accent tint.
- **Breakdown** codes the voters (ALB, ARM…) under their flags; below 560px
  the frozen column shows codes instead of names. Shading is white, growing
  with the points (26% at the top value, curved so high values stand out);
  the top value (a 12, or 24 for a jury and televote 12 in Total) is in the
  accent tint. A country's own cell is a dim "–". Pointing at or tapping a
  cell lights its row and column, outlines the cell in the accent and says
  the vote in the line above the table ("Croatia gave Israel 16 points: jury
  8, televote 8"); a ramp on that line's right reads the shading.
- **12 points** (`TopPointsView`, `topPointsData.ts`) lists who got the
  stage's top score and from whom, the Wikipedia table done as rows. The
  top score is read off the ballots (a 12, or a custom system's top), so
  the tab says "12 points" when every channel shares it, else "Top points".
  Jury and televote sit side by side (the swatches in their headers, the
  top score on the right), one by a Jury / Televote switch below 720px.
  A row is the count (once per group of equal counts, a stronger rule
  above each group), the entry's flag and name (a button: it opens the
  Votes tab on that entry) and its givers as chips (flag + name, sorted by
  name; flag + code below 560px; "×2" when one voter gave it twice). Rows
  tie by final place. Entries with none close the list in one muted
  "Got none:" line. Pointing at or tapping any country lights it
  everywhere, the chip in an accent tint. A channel whose ballots don't
  add up to the board (a televote typed in by hand) says so instead of
  listing anything.
  A "12 points / All scores" switch beside the stage swaps the rows for
  the countback (`ScoreTableView`, `scoreTableData.ts`): the Breakdown's
  matrix with a Countries column (how many gave it points) and one column
  per score on the ballots (12, 10 … 1), counts shaded white by the
  highest count, the top score's column in the accent. One vote at a
  time (the Jury / Televote switch stays at every width), ranked by
  points, then countries, then more of the highest scores. Where entries
  level on points split, the deciding cells are outlined in the accent
  and the line above the table says what the outline means.
- **Votes** (`votes/`) is the one graphic among the tables, so it gets the
  boldness: one country in the middle, a ring of round flags around it
  (everyone who gave it points, or every entry it gave points to), sized
  by area, the biggest just after 12 o'clock and clockwise down to the
  least, each joined to the middle by a spoke (white, stronger with the
  points; an arrowhead past its middle shows the way). It sits in a dark
  well (the share picture slot's) under the controls row: a band with the
  middle's name (20px / 17px, 800), its artist and song when it has one
  ("Loreen – Tattoo", 13px, the song white; the flags' hover cards repeat
  it under the name), one plain line
  ("Winner, 576 points from 36 countries") and the key to the pills with the view's totals
  ("289 Jury, 287 Televote" as pills), Received / Given on the right; a
  toolbar with Countries, the "Jury and televote" toggle (a check and the
  two swatches; the label goes before the swatches do), and Replay / Full
  screen. Jury pills are near-white with `--p-950` ink, televote pills the
  accent with its ink (the stats' swatches), just outside the flag's rim
  so they never cover its number, always jury counter-clockwise of
  televote. They start hidden when the ring is too crowded for them
  (under 44px of ring per flag: a final on a phone) until the toggle says
  otherwise. Numbers sit on a dark radial scrim inside the flag with a
  tight dark edge, so they read on white fields. The middle flag is
  ringed in the accent, and when its country both got and gave points a
  click on it switches Received / Given (it grows 4% when pointed at, and
  a small pill over it says "Switch to Given"); a pointed flag grows 7% with an accent ring and
  its spoke in the accent, and its card floats beside it (the popovers'
  shadow): name, place line, the Breakdown's sentence ("Denmark gave
  Bulgaria 24 points"), the two pills. On touch the first tap shows the
  card with Open, so a tap never opens a country by surprise. Countries
  lists the entries as the theme's board rows (numbered by place, reading
  down the columns) and the voting-only countries as quiet tiles whose
  names wrap rather than cut, the middle one ringed. Zero points is "Nul
  points" (the surface's one fan line).
- **Voting data** (`votingData/`, docs/voting-data.md) is the Breakdown's
  table for one voting country: every song in running order (codes below
  560px), then groups set apart by spacing (Jurors A…, Jury, Televote; with
  halves Ranks and Ballot) under group headers with the swatches. Juror
  cells are shaded white by rank inside the points zone, a 1st in the
  accent tint; points cells as in the Breakdown; a rank that earned nothing
  is dim, one that isn't known (real shows) a dim "–". Fixed layout: the
  country column and the gaps keep their width, cells share the rest
  between 40 and 88px, so a two-column voter never stretches. The controls
  row adds the Country combo with previous / next and, on the right, the
  Jurors stepper (the contest's jury size, the simulation's well with − / +);
  below 720px a Jury / Televote switch shows one channel. The line above
  says the pointed cell, else a note with an info icon (real show, totals,
  one-channel voter), else how to read it.
- **The voting graphic moves, the tables don't.** Entrance (and Replay, and
  a pick from the list): the middle opens, the ring's flags land as dots
  (from just outside for Received, out of the middle for Given), then the
  sweep: clockwise each flag grows to its size, its spoke draws in and the
  middle's total counts up with it (about 1.5s for a final). A clicked
  flag (the usual way to explore) is quicker: it comes in to the middle
  while the flags in both views travel round the ring to their new places
  (elliptic polar paths, so nothing cuts across the middle; clockwise
  movers take an inner lane a flag's width inside the ring, the others
  stay on it), the old middle leaving a beat later beneath it, then a
  short sweep; numbers read within about a second. A flag that
  lands under a resting pointer isn't hovered until the pointer moves.
  Resizes snap, except during a move: then the move re-aims at the new
  layout (the band gains a line as the list closes or the name changes);
  reduced motion fades the finished ring in.

### Voting predefinition (`setup/voting-predefinition/`, `.dp-vp-*`)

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

### Share image modal (`simulation/share/`, `.dp-share-*`)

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
  picture comes first, then the primary option (Format, or Table for stats)
  and one Customize row (title + what it holds, a chevron). Customize unfolds
  the rest in place and the picture stays pinned above it, smaller, so every
  change is visible.
- **Choices, not parameters.** Groups have a sentence-case label (13px 700 at
  70%) with Auto, or a Reset link in the accent tint, on its right. Segmented
  choices use the simulation's well (`dp-sim-seg`) and fall back to one per
  row when a label doesn't fit (`useFitStep`); Format shows each shape as an
  outline above its name. Text fields carry their name as a caption inside the
  frame (16px values for iOS). On/off options are pressed buttons with a check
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

### Motion

- **Board rows enter staggered** (`useTileEntrance`): 420ms, 30ms per row
  (tighter on long stages, the last row starts by 600ms), ease-out, slide +
  clip reveal. On first open, on
  expanding a stage, on a new line-up, and for countries that just arrived.
  Never on reopening the setup. Off under reduced motion.
- **The voter's flag crossfades** (`CrossfadeFlag`): when the voter changes,
  the new flag fades in from 1.04× over the old one (320ms, ease-out), so the
  window never flashes empty and nothing else moves. It is the simulation
  chrome's one authored moment; the sheet's slide, the scrim and the
  progress line are plain transitions. All off under reduced motion.
- **The simulation's controls come and go quietly:** the stripe rises 14px
  and fades in (360ms), the sheet slides up from below (420ms), the phones'
  ⋯ sheet slides up over a fading scrim (320ms; down again in 200ms), and the
  spokesperson column folds its width away for the final reveal (500ms,
  ease-in-out, fading first) and unfolds after it. All off under reduced
  motion.
- Hover lifts by 1px at most; presses scale to 0.985.

## Do's and Don'ts

### Do:

- **Do** derive every colour from the theme tokens and check two contrasting
  themes (2026 gold, JESC purple) plus a light custom theme.
- **Do** spend boldness in one place per screen.
- **Do** keep copy plain, with at most one fan-voice line per surface
  ("169 countries waiting in the wings").
- **Do** keep screens that reopen often mounted (`Modal` `keepMounted`) and
  narrow store selectors so hidden trees don't follow the board's updates.

### Don't:

- **Don't** build rows of identical feature cards with tinted icon tiles,
  descriptions and chevrons.
- **Don't** use small spaced-out uppercase labels or middle-dot stat strings.
- **Don't** float badges on a card's edge or stack chips next to a title.
- **Don't** nest a card in a card of the same tint, or add glows, inset
  highlights and drop shadows to make surfaces "pop".
- **Don't** use NBSP (U+00A0) in UI strings.
- **Don't** pick a layout from the viewport width when the content length
  decides whether it fits.
- **Don't** restyle the theme's board rows or jury points strip to suit new
  chrome: size them, never redraw them.
