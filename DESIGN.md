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

This file holds the parts every screen shares: buttons, forms, the modal frame,
menus, toasts, motion. What belongs to one screen is in `docs/design/screens/`.
Before working on a screen, read its file, and the file of the closest finished
screen. A pointer elsewhere to a DESIGN.md section by name ("Share image
modal") means the row below.

| Sections | File |
|---|---|
| Library buttons, Header and the picker, Contest card, Start screen and calmer setup, Setup footer, Stage cards and board rows | `setup.md` |
| Libraries (Themes and Contests), Load contest dialog | `libraries.md` |
| Profile modals, Signing in, Lists of people | `profile.md` |
| Settings modal and Odds | `settings.md` |
| Theme editor, Sounds | `theme-editor.md` |
| Graphics library, a design's page | `graphics.md` |
| Custom entry editor, Name and flag editor, Artists and songs editor | `entries.md` |
| Stage editor, Reorder stages, Stage setup | `stages.md` |
| Allocation draw | `allocation-draw.md` |
| Voting predefinition | `voting-predefinition.md` |
| Simulation view, Winner popup | `simulation.md` |
| Stats modal | `stats.md` |
| Share image modal | `share-image.md` |
| Seasons | `seasons.md` |
| Calendar | `calendar.md` |
| Trivia | `trivia.md` |
| Your year | `your-year.md` |
| What's new and Upcoming, Feedback | `whats-new.md` |
| Help | `help.md` |
| Error page, About, Privacy, Terms, admin pages | `pages.md` |
| Winter effects | `winter-effects.md` |

History has no file yet: see `.impeccable/surfaces/src-history.md` and
`docs/history.md`.

Patterns to borrow, described where they were first used:

- a list's toolbar, caption selects, the phones' filter sheet, empty states:
  `libraries.md`
- a split button: Setup footer in `setup.md`
- controls in a column beside a list, a bulk change with its Undo line:
  Odds in `settings.md`
- choices as pictures: `theme-editor.md`
- options beside a picture, an action bar: `share-image.md`
- tables of numbers: `stats.md`

**Adding to these files.** A rule or part that a second screen uses goes here;
everything else goes to the screen's file, and a new file gets a row in the
table. Keep this file short: every design task reads all of it.

**`/dev/ui` shows every shared part in every state, with a theme switch.**
Look there before making a control or a dialog. When a part doesn't do what a
screen needs, change the part.

### Buttons (`Button`)

| `variant` | For |
|---|---|
| `cta` | the one main action of a screen: a flat accent fill with its ink, no glow or gradient. In capitals everywhere (the variant does it; don't add `uppercase`), two lines when a translation is long |
| `surface` (default) | every other action; `surfaceStrong` one step louder |
| `quiet` | rare ones: no fill until hovered (Undo, Cancel, Remove). `dp-act--danger` makes the words red |
| `danger` | the button that deletes for good, only in the dialog that asks. **The one red button in the app** |

- Sizes `sm` 34, `md` 40 (default), `lg` 46, `xl` 50px. A press scales to
  0.985. `.is-on` shows a toggle's state (accent border and ring). A hand-made
  one (a link) takes the same heights in px: `h-10` is 35px here, not 40.
- On a card in another theme's colours (theme and contest cards) buttons take
  `dp-act--soft`: a see-through fill instead of the app's surface.
- A quiet button at a column's edge shifts by its padding so its label lines
  up with the text or buttons around it.
- `primary`, `secondary`, `tertiary` and `destructive` are the look before the
  redesign. Only the classic simulation layout uses them.
- **Focus:** one ring for everything reached from the keyboard (`styles.css`,
  the top): 2px of the accent. Don't add one per part.

### Small dialog (`common/Modal/Dialog.tsx`)

A question, a short form, a short list. Screens use `FramedModal`.

- **Flat, no icon.** The title says what happens; one line under it says what
  is lost or what it's for. A flag or a logo may stand before the title.
- **Buttons name the action** ("End the show", "Send report"), never Confirm
  or OK. The way back is quiet: Cancel, or words of its own where Cancel could
  mean either ("Keep going"). As wide as their words, at the bottom right, the
  main one last; `lead` (Delete in an edit dialog) at the far left.
- **× instead of buttons** when there's nothing to confirm (a list, a card).
- **Phones: a sheet from the bottom**, its buttons sharing the width. When they
  don't fit, the main one takes the top line. It stays above the keyboard.
- Enter in a field presses the main button, except one that deletes.
- **Long forms too** (stage, entries, name and flag, calendar event). `tall`
  keeps a phone's sheet as high as the screen allows, so what it shows can
  change without moving the buttons. `footStart` takes something to tick
  beside them ("Add another").
- Every modal closes on Esc (only the innermost layer), takes the focus, keeps
  Tab inside and gives the focus back (`Modal`, `useModalFocus`). Don't write
  key listeners for that. Menus and lists have an Esc of their own.

### Confirmations (`useConfirmation`)

Ask only about something that can't come back.

- **What can come back just happens**, with Undo in the toast (a saved theme,
  a votes preset). What only adds something doesn't ask either.
- **`type: 'danger'`** (deletes for good) always asks, whatever was ticked
  before. `alwaysAsk` does the same where nothing is deleted (Block, Publish).
- Others offer "Don't ask again". A new key needs its name in
  `settings/general/custom/TurnedOffQuestions.tsx`, where it can be brought back.
- `once`: something to know rather than to weigh, shown the first time only.

### Fields, selects, switches

- **`TextField` / `TextAreaField`** (`common/Field`): a recessed well with the
  name inside, over the value; under it a hint, or what went wrong. `Input` is
  the bare well, for a number in a row.
- **`CustomSelect`** in forms (the same well; flags, groups, a search from nine
  options on, the system's picker on touch), **`CaptionSelect`** in toolbars.
- **`SwitchRow`** for on and off, **`Checkbox`** for a detail in a form,
  **`ChoiceRow`** when each choice needs a line of explanation.
- **On is the accent with `--accent-ink` on it**, so a pale accent gets a dark
  knob or tick. Off is a dark well with a line around it. Never
  `primary-700`: it's invisible in half the themes.
- **`Segmented`** for two to five short choices, `sm` / `md` / `lg` by where it
  stands, `scrolls` when a phone can't hold them; **`SegmentedTabs`** for a
  modal's places. Both move with the arrows. Places that are links use
  `.dp-sim-seg` with `a.is-on`.
- **`ChoiceTiles`** for choices as pictures (the theme editor, Settings).
- 44px to press on phones. Tailwind's `h-11` is 38.5px here: write px.

### People (`UserInfo`, `UserAvatar`, `PeopleDialog`)

Without a picture: the first letter on the theme's colour (`.dp-profile-ph`),
the silhouette only while signed out. The same colour holds a picture's place
until it loads. Follow is a small button that turns quiet as Following.

What needs an account isn't greyed out while signed out: it opens the sign-in
dialog with its reason (`openSignIn`, `docs/design/screens/profile.md`).

### Forms and account screens (`EditProfileModal`, `AccountModal`)

- **One commit model per screen.** A screen with Save holds only what Save
  saves; actions that apply at once (sign-in methods, blocking, log out,
  deletion) live on a screen with Close only. Never mix the two under one
  Save bar.
- **Save waits for a change** (`saveButtonDisabled`), and Enter in a text
  field saves.
- **Every field says where its value shows** in a one-line hint under it
  (`TextField` `hint`), with format rules before they're broken; an error
  replaces the hint, in the user's language, under the field it's about.
  A fixed prefix that's part of how the value is shown ("@" for the
  username) sits inside the field (`prefix`).
- **Staged changes say so:** a picked or removed picture shows "Removed
  when you save" and an Undo until Save.

### Modal frame (`src/components/common/Modal/FramedModal.tsx`, `.dp-frame-*`)

**One frame for every screen in a window.** A flat `--p-950` surface,
the title (with a flag or a Beta pill beside it when the modal has one),
the tabs as the simulation's segmented well beside it, × to close. No Close
bar, no in-content title, no old pill tabs. Phones get the whole screen.
Each tab mounts on its first visit, scrolls on its own and keeps its scroll.
Don't copy it: Settings, the libraries, the profiles, the stage setup and the
stats use it too. A tab that lays itself out takes `panelScrolls`. The share
window and the draw have headers of their own with the same title and ×.

- **Places go to the bottom** (`placement: 'bar'`: Graphics' Yours / Saved /
  Community, Settings, Profile, Feedback): beside the title when they fit,
  else in a bar at the bottom, always on phones. Never truncated.
- **An editor's sections dock** (`placement: 'dock'`: the theme editor):
  beside the title, else on a row under it; on phones a tab bar at the bottom,
  an icon over each name, only the open one's name when they don't fit. Its
  Save, Undo and ⋯ are in the header.
- **Sections stack** (`placement: 'stack'`: Trivia, predefined votes, the stage setup, Stats): beside the title, else on a
  row under it (always on phones), then with less padding.

### Menus (`AnchoredMenu`)

No entrance animation (a fade reads as a slow click). Section headers in
sentence case. `OverflowMenu` is the ⋯ button of a card with this menu.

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
