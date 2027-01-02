# Event Setup Hub and the hue-derived design tokens

The Event Setup Modal (`src/components/setup/EventSetupModal.tsx`) is the
screen a user configures before running a contest. It was redesigned from the
`design_handoff_event_setup_modal` handoff (direction D "Hub"). This document
covers the parts that are not obvious from the code: the palette that follows
the theme hue, the lineup data flow, drag-and-drop, and dirty tracking. The
visual rules (flat surfaces, board rows, sentence case, fitted layouts, what
counts as an "AI tell") are in `DESIGN.md` at the package root; read it before
changing any UI, in the hub or elsewhere.

## 1. Hue-derived palette (reusable app-wide)

Every surface and accent in the modal derives from a few bare-number CSS
variables computed by `getInterfaceTokens()` in `src/theme/oklch.ts`:
`--prim-hue` (OKLCH hue of `primary.800`), `--prim-l` and `--prim-c`
(lightness and chroma of `primary.900`), `--accent-h/-l/-c`,
`--accent-2-h/-l/-c` and the ink flags `--accent-ink-dark` /
`--accent-2-ink-dark`. The tokens live in `src/design-system/tokens.css`
(imported globally):

| Token                                | Meaning                                                        |
| ------------------------------------ | -------------------------------------------------------------- |
| `--p-950 … --p-700`                  | five OKLCH surface levels (page → highest)                     |
| `--accent`                           | primary accent (CTA, `.is-on` rings, selection, tray, library icons, state dots) |
| `--accent-2`                         | secondary hue for tints (contest card gradient, avatar placeholder) |
| `--accent-ink`, `--accent-2-ink`     | text on an accent fill: white, or deep on-hue for light accents |
| `--gold`                             | fixed, hue-independent (draw-mode pieces)                      |
| `--ink*`, `--hair`, `--hair-2`       | white text and hairlines at fixed alphas                       |

**Surfaces follow the theme's lightness.** `--p-900` sits at the theme's own
`primary.900` lightness (clamped to 17–40 L% so white text stays readable) and
each level above adds a fixed 4.2 L% step; chroma follows `primary.900` too
(clamped to 0.035–0.12, rising slightly with lightness). A light or pastel
theme therefore yields a lighter modal, a dark or gray one a darker/grayer
modal, and cards always separate from their background by the same step.

**Accents are picked by eye, not computed from a rule.** Both accents come
from data in `src/theme/interfaceAccents.ts`:

- `BUILTIN_INTERFACE_ACCENTS`: one hand-picked accent (and optionally an
  `accent2`) per built-in theme, seeded from the theme's own scoreboard
  colours (`animatedBorder`, `douzePointsBg`, `juryLastPointsBg`, …).
- `ACCENT_KEYFRAMES`: the auto curve custom themes use. One row per OKLCH
  hue of the primary (every 30°), one stop per custom-theme shade (35 / 60 /
  85, stored with that shade's `primary.900` lightness as `primL`).
  `getAutoAccents()` interpolates between the two nearest rows and, inside a
  row, between the stops around the theme's lightness, so dragging the
  editor's hue or shade never makes the accent jump. Hue travels the short
  way round the wheel. A stop without `accent2` uses the old hue − 40° rule.

Every accent is gamut-clamped (`clampAccentToGamut`) and gets an ink from
`pickAccentInk()`: white while it reaches 3:1 on the CTA fill, otherwise a
deep on-hue ink (`oklch(22% 0.05 h)`) when that reads better. That is what
lets gold, lime, mint and cream be real accents: the old CTA darkened every
accent to L 66% so white text would pass, which turned them mustard or olive
and left only pinks and blues usable. `.dp-cta`, `.dp-check`,
`.dp-board-check` (selected) and Tailwind's `text-accent-ink` use the ink.
`getCtaStops()[0]` is the `.dp-cta` fill; keep them in sync. The CTA is flat
everywhere (no glow, inset highlight, gradient or text shadow); hover
brightens it, a press scales it. `oklch.test.ts` checks that every shipped
accent reaches 3:1 and that the shipped curve has no jumps.

Cross-hue tints (`dp-contest-card`, `dp-tray`) use `color-mix(in oklab, …)`
so a blue accent on a gold surface does not sweep through green. Everything
else in the hub is flat: stages sit on `--p-900` with a hairline, and hub
buttons drop their shadows (`.dp-hub .dp-act:not(.is-on)`).

### Palette Lab (dev only)

`/dev/palette-lab` (dev server only; the route 404s in production and its
import is compiled out) is the tool for changing those values:

- One row per built-in theme (over its background image) and per keyframe
  cell (12 hues × 3 shades, each rendered on the custom theme the editor
  would produce). Each row shows a full hub mock built from the real `dp-*`
  classes, sliders, and candidate swatches: in code, the old bands, tonal,
  the theme's brand colours, analogous ±45°, triads, splits, complement.
  Hover previews a candidate in the mock, click picks it. The header switches
  between editing `accent` and `accent2`.
- A scrubber and three strips show the interpolated result for any editor
  hue/shade, so jumps between rows are easy to spot.
- Picks persist in `localStorage` (`dp-palette-lab:v1`). **Export** produces a
  Prettier-clean replacement for `src/theme/interfaceAccents.ts`
  (`components/dev/palette/codegen.ts`).
- Open the app with `?palette` for a floating panel
  (`components/dev/palette/PaletteDevPanel.tsx`) that repaints the live
  modal: the active theme, any built-in theme (its background shown behind
  the modal), or any custom hue/shade, with or without the lab's picks, plus
  per-accent sliders. It only writes the interface variables on `<html>`,
  never stores or the server, and restores the active theme's values on
  close.

Previews can sit side by side because `tokens.css` declares the derived
palette on `:root, .dp-palette-scope`: a custom property that reads other
variables is resolved where it is declared, so an element that sets its own
bare numbers must re-declare the palette to see them.

Each colour also has a `*-raw` triplet so Tailwind can append an alpha:
`bg-p-800/50`, `border-accent/40`, `text-accent-2`, `bg-gold` (see
`theme.extend.colors` in `tailwind.config.js`). Shadows `shadow-card`,
`shadow-contest`, `shadow-menu`, `shadow-act` and borders `border-hair`,
`border-hair-2` are registered too.

### Where the interface tokens come from

- **Built-in year themes**: emitted at build time. A Tailwind plugin in
  `tailwind.config.js` writes `.theme-YYYY, [data-theme="YYYY"] { … }` with
  all the interface variables for every `YEARS_WITH_THEME`, using
  `getThemeInterfaceVars()` from `src/theme/oklch.ts` (which applies the
  theme's entry in `BUILTIN_INTERFACE_ACCENTS`). No FOUC.
- **Custom themes**: `applyCustomTheme()` in `src/theme/themeUtils.ts` sets
  them inline on `<html>` from `getCustomThemeInterfaceVars()` (same basis,
  the generated primary ramp, so the shade slider lightens/darkens the modal
  and moves along the accent curve),
  and `clearCustomTheme()` removes them (`INTERFACE_TOKEN_VARS`). The theme
  editor preview block carries its own copy.

`src/theme/oklch.ts` is dependency-free sRGB ↔ OKLab ↔ OKLCH math (plus gamut
and WCAG contrast helpers) and is safe to import from the Tailwind config.

### Component classes

Anything needing `color-mix()`, gradients, pseudo-elements or data-attribute
layouts is a `dp-*` class in `src/styles.css` (`@layer components`; write the
class literally: Tailwind only emits `@layer components` classes it finds
verbatim in the source): `dp-cta` (the primary action, flat accent fill),
`dp-act` (filled buttons, `--strong`, `--feedback`, `.is-on`), `dp-combo` /
`dp-combo-chip`, `dp-lib` / `dp-lib-icon` (library buttons),
`dp-contest-card` (+ the `dp-cc-*` parts), `dp-stage` (`--draw`),
`dp-board-tile` / `dp-board-cap--*` / `dp-board-check` (stage tiles as board
rows), `dp-tile` (quiet tiles in the pool and draw buckets), `dp-drop-on`,
`dp-tray`, `dp-menu`, `dp-pool`, `dp-cat`, `dp-group`, `dp-search`,
`dp-count-pill`, `dp-icon-btn`, `dp-tile-grid` / `dp-pool-grid` (auto-fill
grids driven by `--tmin` / `--pmin`, set per breakpoint on `.dp-hub`).

### Board rows

Stage lists (`stage:<id>`) draw their tiles as the theme's jury-state board
row (`useBoardRowLook` → `CountryTile` `boardRow`): the board's row heights
(`h-8 md:h-9 lg:h-10`, `lg:h-9` when rounded, as in `useItemState`),
`bg-countryItem-juryBg` / `juryCountryText`, the theme's flag shape via
`getFlagPath(country, flagShape, enableMinimalisticFlags)` sized by the
scoreboard's `useFlagClassName`, pill or 3px corners
(`roundedCountryContainer`), uppercase names (`uppercaseEntryName`), the
scoreboard font, and the points box (`pointsContainerShape`; the triangle is
the board's `RoundedTriangle` wedge in front of the box, with a margin
keeping it off the name) holding the menu chevron, or the checkbox while
selecting. The desktop grid keeps 5 columns (`--tmin: 180px`), so the
longest names ("Switzerland", "Montenegro") truncate next to the full-size
flags. Gradient backgrounds go through
`getSpecialBackgroundStyle`. Stage numbers use the place-badge colours. Pool,
"Not qualified" and "To be drawn" tiles stay quiet `dp-tile`s with the heart
flags (`shouldShowHeartFlagIcon`).

`useTileEntrance` plays the staggered entrance with the Web Animations API
(no classes left behind): every row when a grid first mounts, when the
line-up is replaced wholesale, and when the user expands the stage again
(`StageCard` bumps `replayKey`); otherwise only the codes that just arrived.
Its refs make the effect re-run on an `<Activity>` reveal a no-op, so
reopening the setup never replays it. Reduced motion skips it. Every tile
gets its own delay (30ms steps, tightened on long stages so the last one
starts by 600ms); grids remounted by the drag-and-drop swap skip it (§3).

### Fitted layouts

The header and the contest card choose their layout with `useFitStep`
(`src/hooks/useFitStep.ts`): an ordered list of steps (`{ layout: 'row',
tools: 'all', … }`), each written as `data-*` attributes, and the hook picks
the first step at which the element has no horizontal overflow. It measures
by setting each step's attributes plus `data-fit-measuring` (CSS gives every
item its natural width then), reading `scrollWidth`, and restoring React's
attributes, all inside a layout effect, so nothing flashes. It re-measures
after each render of the host, on width changes, on text changes inside
(MutationObserver) and when fonts load.

- Header (`HEADER_STEPS`): one row (measured with both combos at their
  narrowest, 220px, whatever their names) → combos on the first row with the rest
  stretched across the second → the same with the profile button reduced to
  the avatar.
- Header picker tabs (`TAB_STEPS` in `hub/picker/PickerBody.tsx`, `targets:
  '.dp-pick-tab-text'`): labels → the Quick select tab as its pin alone
  (visually hidden text), when a label would be cut (long locales, four tabs
  on a phone). The picker itself is described in DESIGN.md, "Header"; its logos in
  [edition-logos.md](edition-logos.md).
- Contest card (`CARD_STEPS`, measured on the padding-free `.dp-cc-layout`
  inside the card): one row → short draw label → buttons under the title →
  Reset / Reorder / Add stage into ⋯ → Select without its label → the draw
  toggle into ⋯. Save keeps its label.
- Library row (`LIBRARY_STEPS`, phones only): small icons before the titles →
  above them. It passes `targets: '.dp-lib-head'`, since a title overflowing
  its own grid cell never reaches the row's edge.

`scrollWidth` stops at the padding box, so measure an element without
horizontal padding (that is why the contest card measures an inner
wrapper). Decorations that may poke out carry `dp-fit-ignore` (hidden while
measuring), e.g. the winter snow pile on Save.

The CSS for each step lives next to the component's rules in `styles.css`
("Fitted layouts"). A measuring rule must beat the layout rules
(`!important`), or the shrinkable items squeeze and every step "fits".

`Button` gained variants `cta`, `surface`, `surfaceStrong`, `ghost` and a
`size` prop (`sm|md|lg|xl` = 34/40/46/54px) so the accent CTA and the filled
surfaces can be reused elsewhere. `Modal` accepts `unstyledSurface` to skip its
default gradient. Do not hardcode a font on these surfaces: they inherit the
app's `--dp-font-family` slot.

`Modal` also accepts `fullScreenOnPhone`. Below `2cols` the box stretches to the
overlay, which is always exactly the visible viewport (browser bars, PWA mode),
instead of relying on `vh` math that never matched the screen. The setup modal
and the other screen-like modals (Settings, Themes, Contests, Profile,
leaderboards, stats, share, theme editor, font picker, post-setup, voting
predefinition) use it; short dialogs stay centred. The app runs with
`viewport-fit=cover`, so the full-screen box pads its top by
`env(safe-area-inset-top)` and exposes `--modal-safe-bottom` (the
`--safe-bottom-bar` inset, trimmed on iOS; docs/native-apps.md §4). The iOS status
bar is the opaque `default` style tinted from `theme-color`, which
`useStatusBarThemeColor` keeps on the active theme's `--p-900`:
`black-translucent` gets an iOS 26 Liquid Glass blur band under the status bar
and a standalone viewport that ends short of the bottom by the top inset
(WebKit bug 301108).

Modal footers: a quiet `lg` (46px) Cancel and an `lg` `cta`, as wide as their
words at the bottom right, sharing the width on phones; `xl` stays reserved
for the setup modal's Start. **A footer passed as `bottomContent` to a full-screen
modal must add `var(--modal-safe-bottom, 0px)` to its bottom padding** (see
`SetupFooter`, `ModalBottomContent`), or its buttons
end up under the iOS home indicator / Android gesture bar. Full-page surfaces
outside modals use the plain `.safe-area-padding` class (`#main`, About,
Privacy).

### Breakpoints

Tailwind arbitrary `max-[…]:` variants are **not** generated in this project
(the fluid-tailwind extractor drops them). Write phone-first and add
`2cols:` (576px) for the wider layout, e.g. `grid-cols-1 2cols:grid-cols-3`.

## 2. Lineup data flow

A new fan on an unchanged real contest sees `CalmLineup` instead of all this, and the start screen before it (docs/first-visit.md §4).

```
useCountryAssignments()  ──►  useLineupModel()  ──►  <LineupProvider>
 (eventAssignments map)        stable code[] per       model + stable actions
                               list, byCode Map        (move, open menus, …)
                                                          │
             StageList ─ StageCard ─ TileGrid ─ Tile ◄────┤
             CountryPool ─ PoolCategory ─ CustomGroupSection ─ TileGrid
             SelectionTray, LineupMenus (one AnchoredMenu for all menus)
```

- **Lists are identified by `ListId`** (`hub/lineup/listIds.ts`): `stage:<id>`,
  `group:NOT_QUALIFIED`, `pool`, `pool:<category>`,
  `pool:Custom:<groupId|__ungrouped__>`. Drop-zone ids are the same strings.
- **Tiles render from `codes: string[]` + `model.byCode`**, and
  `useLineupModel` keeps unchanged code arrays referentially stable, so moving
  one country re-renders only the source and target lists.
- **Transient UI state** (selection mode + selected set, expanded pool lists,
  pool open, search, the active menu, drag state) lives in
  `hub/state/setupUiStore.ts` (zustand, not persisted; `resetUi()` on close).
  Stage cards (`isStageCardList`: stages, "Not qualified", "To be drawn") are
  the exception: `setExpanded` / `toggleExpanded` route them to
  `hub/state/stageAccordionStore.ts`, persisted in localStorage
  (`stage-accordion-storage`) and scoped to the contest
  (`activeContest._id` or `getContestKey(year, contestType)`, set by
  `EventSetupModal`). Collapsed stages stay collapsed across closes and
  reloads; switching to another contest opens them all again.
  Tiles subscribe with `s => s.selected.has(code)`. **Keep DOM nodes and
  React elements out of this state**: the store uses the devtools middleware
  in development, which serializes the whole state on every action, and a
  React-owned element drags the full fiber tree (~20k objects) through the
  Redux DevTools serializer. That is why `openMenu(menu, anchor)` stores the
  anchor element in a module variable read via `getMenuAnchor()`, and
  `activeMenu` holds only plain data.
- **Menus**: `LineupMenus` builds the entries for the tile "Move to", the
  header count pill "Move all to…" and the tray "Move to…" from
  `setupUiStore.activeMenu`, and renders a single
  `src/components/common/AnchoredMenu.tsx` (portal, viewport flip, keyboard,
  outside/scroll close, no entrance animation so it opens on the click).
  Custom-entry extras (regroup, edit, bulk delete) are added when every
  selected code is a custom entry; the Custom category header's "Move all"
  deliberately offers no regroup (it would move every folder's entries).
- **Collapsible headers** (stages, pool, categories, groups) toggle on a click
  anywhere in the header row except on their own controls
  (`hub/lineup/headerToggle.ts`). Stages start expanded (until the user
  collapses one, see above); the pool, every pool
  category (Custom included) and every custom group ("No group" included)
  start collapsed. `toggleExpanded(listId, defaultExpanded)` takes the list's
  default so the first toggle of a list without explicit state flips what is
  on screen.
- **Move semantics**: `LineupProvider.move(codes, group)` assigns, expands the
  target list (and opens the pool when returning countries), and toasts.
  Countries return to their own category (`country.category`), so no "home"
  field is needed. `stage.runningOrder` is never touched by a move.
- **Search** (`useLineupSearch`) is deferred and yields one `matches` set; a
  list with a hit renders expanded regardless of its toggle.
- **GF-only** mode adds a stage-styled "Not qualified" card
  (`CountryAssignmentGroup.NOT_QUALIFIED`) below the final.

## 3. Drag-and-drop

`@dnd-kit/core` is loaded lazily by `hub/lineup/dnd/LineupDndBoundary.tsx`
(its own chunk). Until it arrives the lineup renders plain tiles; the
implementation (`LineupDndProvider.tsx`) swaps draggable tiles / droppable
zones in through `DndComponentsContext`, so the lineup never imports dnd-kit.

That swap remounts the whole lineup (new wrapper, new tile and zone types).
So the boundary waits until no tile entrance is playing
(`afterTileEntrances`), and it sets `DndSwapContext` during its commit, which
makes the remounted grids skip the entrance. Without both, a reload showed the
entrance start, every tile vanish, and the entrance start over.

Sensors: mouse needs 6px of travel, touch a 250ms hold — a plain click or tap
still opens the tile menu (`onClickCapture` suppresses the click that follows a
completed drag). The `DragOverlay` is portaled to `document.body`: the modal
box carries a `transform`, which would otherwise become the containing block of
the overlay's `position: fixed` and offset the dragged tile from the pointer. Collision picks the innermost zone (custom group > category >
pool root). Hovering a collapsed zone for 600ms expands it. Dragging a selected
tile in selection mode moves the whole selection; dropping on a custom group
also regroups the entries.

## 4. Saving and "Unsaved changes"

**Save on the contest card** (`ContestCard`) depends on whose contest is
loaded. The simulation's ⋯ menu has the same Save, and so does Save first in
the load dialog. All use `useContestSave` (`contests/useContestSave.tsx`),
which also renders the dialog:

- **The signed-in user's own saved contest**: no dialog.
  `useSaveOpenContest` sends one PATCH with the snapshot, the theme
  (`getContestThemePayload` in `contests/saveContest.ts`) and the
  name/year/host/description from `settings`. The new baseline is the
  fingerprint taken *before* the request, so edits made while it runs stay
  unsaved. The card's ⋯ menu (always shown then, `data-save-menu`) holds
  "Edit details" and "Save as a new contest".
  - **It asks first when another year would replace a finished contest**
    (`replacesFinishedYear`: the saved contest has a winner and the year in
    the settings differs). The server keeps no earlier version, and fans lost
    contests by starting a new one on top of an old one. "Save as new" (the
    default, also Enter) opens the dialog below; "Replace 2025" saves over it.
    There's no "Don't show again". Edit details never asks: the year is
    changed there on purpose.
- **Anything else** opens `CreateContestModal` in mode `new`, which reads
  the open contest when it mounts:
  - "Save contest" when nothing is loaded ("On this device").
  - "Save as a new contest" for the user's own contest.
  - "Save a copy" for someone else's. It says "Based on X by Y", but nothing
    stores that link yet.

  It creates the contest with the snapshot and theme, then makes it the
  loaded contest. It only writes the typed general info into `settings`; it
  never reloads the snapshot into the stores, because that would reset the
  board in the middle of a simulation.

A logo picked before the contest was saved (`draftLogo`) is uploaded by any
of these, and the card's heart is the button that adds one: see
[contest-logo.md](contest-logo.md) §4.

**From the contest list:**

- The list's Create opens mode `new`.
- Edit (in the list, on a profile or from a share link) opens mode
  `details`.

**`details` mode** changes the name, year, host, visibility, group,
description, venue, hosts and logo only. It never sends a snapshot or a
theme. When the edited contest is the loaded one, it also writes the general
info into `settings`. `rebaseLoadedContestGeneralInfo()` then moves the
baseline's general info to the new values, so the badge keeps showing only
the setup edits that weren't saved.

**Details of the dialog:**

- Cleared description, venue and hosts are sent as `''` (the backend only
  writes strings).
- The host can be a custom entry (`useHostingCountryOptions`: the account's
  and the open contest's entries in a "Custom entries" group above the
  countries), so a custom winner hosts next year. The snapshot carries the
  host entry in `customEntriesUsed` even outside the line-up, and the
  backend stores its name and flag as `Contest.host` (`customEntryHost`,
  re-read from the stored snapshot when only the host changes). Lists draw
  it with `contestHostCountry()`; a custom code with neither shows the globe.
- A create whose later step fails (logo upload, loading it) is remembered,
  so Save again updates that contest instead of creating a second one.
- The parents remount the dialog per open (`key`), so its form always starts
  from the current state.
- Signed out, Save opens the sign-in dialog (`openSignIn`). Offline it is disabled with "Needs
  a connection".
- The server limits new contests to 200 per account per UTC day and one
  contest to 1 MB of storage (backend `contests/contest-limits.ts`).
  `toastContestSaveError` (`saveContest.ts`) turns its `contest_daily_limit`
  (429) and `contest_too_large` (413) codes into translated toasts; every
  save path uses it. Updating a saved contest doesn't count against the
  daily limit.

`generalStore.loadedContestFingerprint` holds the fingerprint of the setup as
last loaded from / saved to `activeContest`. `markContestSetupClean()`
(`src/helpers/contestFingerprint.ts`) is called after a snapshot is applied
(`EventSetupModal.handleConfirmLoadContest`, a new contest saved from the
dialog) and the field is cleared by `setYear` / `setActiveContest(null)`.
`useContestDirtyState()` recomputes the fingerprint from the stores (deferred)
and the badge shows only while a saved contest is active and the two differ.
The fingerprint covers the snapshot `setup` section (stages sorted by order,
odds sorted by code, points systems) plus contest name/description/year/host;
simulation state and the chosen theme are excluded.

## 5. Sync theme to contest year

`settings.syncThemeWithContest` (default on, synced to the account) makes a
contest-year change apply that year's theme via
`applyThemeForContestYear()` in `src/theme/syncThemeToContest.ts`. Toggling on
applies immediately; picking a theme by hand while it is on switches it off
(toast). Years without a built-in theme are a no-op.

## 6. Keeping the hub mounted

The setup is reopened from the board all the time, so `EventSetupModal`
passes `keepMounted` to `Modal`: after the first open, the content stays
mounted inside `<Activity mode="hidden">` while closed (React keeps the DOM
and state, disconnects effects and renders updates at idle priority). In a
4x-throttled development build, reopening went from ~350ms to show (~250ms
of long tasks rebuilding stages, tiles and drag-and-drop) to ~220ms (~165ms,
mostly effects reconnecting and layout). `Activity` comes from the React
canary bundled with Next.js; `src/types/react-activity.d.ts` declares it
until @types/react catches up, and Vitest's plain React has no `Activity`, so
tests must not render a `keepMounted` modal (`Modal.test.tsx` stubs it).

Modals opened from inside (the Calendar's, Trivia, the libraries) are
portaled to `<body>` but stay children of the hub in React. Hiding the hub
under an open one used to freeze it on screen: effects disconnected, so ✕ and
Esc did nothing. `Modal` now keeps its tree shown until they're gone, and
Esc / Android's back on it goes to the innermost open one
(`common/Modal/nestedModals.ts`).

While hidden, the hub still receives store updates (at idle priority), so
keep its selectors narrow: e.g. `useContestField` reads
`eventStages.length > 0`, not `eventStages`, which changes on every vote.

## 7. Widget stats

`GET /profiles/me/summary` (backend `src/profile-summary/`) returns followers,
following, custom/saved themes, private/public contests and published /
public / saved designs in one call; `useMyProfileSummaryQuery` feeds the
three library buttons (Themes, Contests, Graphics) and the followers line of
the header's `ProfileButton` (which replaced the Profile widget on
2026-10-06). From `md` the buttons show two counts ("6 private, 3 public");
below `md` one (`shortStat`: custom themes, all contests, local designs).
Signed out they show just their names. The query is invalidated by follow, theme, contest and design
visibility mutations and cleared on logout.

## 8. Next year

Starts the following contest from a finished one (a user's suggestion,
2026-11-21): the winner hosts and goes straight to the final, the year counts
up, this year's host goes back to the semi-finals, the semi-finalists go back
into the allocation draw (or keep their semis), and the finished contest can
be saved first.

**Where the button is.** In four places (the owner kept all of them,
2026-11-21), all calling `openNextYear(source)` (`state/nextYearStore.ts`)
and shown only once the final is over with a winner (`useCanStartNextYear`):

1. the winner popup, next to Start over (`WinnerModal`);
2. the results panel after the final, where Continue sits during the show
   (`ResultsPanel`: a full-width surface button in the column and the sheet,
   an icon in the stripe);
3. the simulation's ⋯ menu (`SimHeader`);
4. the setup footer, between Close and Start (`SetupFooter` `onNextYear`;
   below `2cols` in the menu of Start's arrow).

Each spot carries a "Next year placement N of 4" comment. The classic
(deprecated) layout's `PhaseActions` has none.

**The plan** is pure: `planNextYear` (`state/nextYear/planNextYear.ts`,
tested) works on the setup's stages and `eventAssignments`, not the
simulation's:

- The winner moves into the final, unless its check is off
  (`winnerPreQualifies`); a chosen host that isn't the winner always does
  (the UK hosting for Ukraine in 2023). The check shows when the winner's
  place is a choice (`canChooseWinner`): it was a semi-finalist, or it won at
  home and holds a host's place. A Big Five winner just stays.
- "Then: Go to the draw" (`useDraw`), when the draw is available
  (`drawAvailable`: two or more drawn semis, not Grand Final only): every
  country in the drawn semis goes to `TO_BE_DRAWN`, with `waitingFrom` set to
  its semi so "Put them back where they were" works. "Review the setup"
  skips the draw: the semis keep their line-ups and the Allocation draw
  button in the setup is one tap away.
- A country leaving the final (this year's host when it isn't the winner or
  the new host, or an unticked winner that won at home) goes into the draw
  (its `waitingFrom` is the smaller semi) or, without it, into the smallest
  first-round semi. The host's check defaults to on, except for the Big Five
  at Eurovision (`hostLeavesFinalByDefault`).
- In Grand Final only mode only the pre-qualifiers change.

**New songs** (`state/nextYear/newSongs.ts`, tested): a check under "What
changes", on every time the dialog opens. Without it the year's odds carry
over, so the same favourite wins year after year (the 2026 data gives
Bulgaria 99 and 99). With it, every performer next year gets the jury and
televote odds of one of its own past editions in the series, nudged by up to
±6 and kept within 1–99 in half steps; a country with fewer than three past
editions (custom entries, newcomers, most of the one-edition ESC Asia) gets
those of a random past entry of any country. The history is
`oddsHistory.generated.json`, built from `public/data/countries/*.json` by
`yarn gen:odds-history` (rerun when odds change; `oddsHistory.test.ts`
checks it). Each country's draw is seeded with `seed:code`, so the
"Favourites" preview (top three by jury + televote) is exactly what Start
applies and moving the host in or out doesn't reshuffle the rest. The preview
would spoil next year's likely top three, so it stays behind "Show the
favourites" every time the dialog opens; once shown, the reroll button draws a
new seed and the eye button hides it again. Applying merges the odds into `countryOdds` and
clears stages' odds overrides, which belonged to the old songs. New songs
also give every performer a made-up artist and song, seeded with the same
seed (`makeUpNextYearSongs`); without it, each keeps the song it has
(`keepEntrySongs`). Either way they become the contest's own songs, since the
edition's stop showing once the year moves on (`docs/entry-songs.md` §6).

Only the 20 editions of the series closest to next year's year count
(`ERA_EDITIONS`): with every edition since 1956 in the data, Ireland's 1990s
would otherwise make it a favourite in 2027, and a 1974 contest would get
today's form. A year far ahead, or none, uses the newest 20.

**Changes in who takes part** (`state/nextYear/participation.ts`, tested;
asked for 2026-12-24): its own "Who takes part" section with one check,
"Withdrawals, returns and debuts", off by default and remembered
(`prefs.participation`), since it can take out the country the user
follows. On, it lists a season's changes, each with ✕ ("Leave <country> as
it is"), an "Add a change" select (Withdraws / Returns / Debuts / Custom
entries) and a draw-again button. No reasons are made up: a line says
"<country> withdraws", "returns after N years", "debuts", or for one of the
user's custom entries (by hand only, kind `joins`: no history says whether
it's a return) "joins".

- **How many**: by chance from fixed odds shaped on Eurovision since 2005
  (`COUNT_ODDS`: about two withdrawals and two returns a year, a debut every
  few years), capped at 12% of the performers each.
- **Who withdraws**: next year's performers, weighted by this year's result
  (`resultWeights`: 0.5 at the top of the final to 3 at the bottom of a
  semi). Never the winner, the new host or anyone pre-qualified, and at
  random never the Big Five at Eurovision; a semi without the draw keeps
  three entries.
- **Who returns**: countries in the series' history
  (`participationHistory.generated.json`, by `yarn gen:participation-history`
  from the trivia file's every edition since 1956 plus the line-up files;
  `participation.test.ts` fails while it's stale) that don't take part,
  weighted 1 / years since they last did. Never at random: Russia, Belarus,
  Yugoslavia, Serbia and Montenegro (all can be added by hand). "After N
  years" shows only while the year left is within the real editions
  (`yearsAway`): a long chain of made-up years has withdrawals the history
  doesn't know.
- **Who debuts**: a short list per series (`DEBUT_POOL`: Liechtenstein,
  Kosovo, Kazakhstan, the Faroe Islands at Eurovision; Asia-Pacific countries
  for ESC Asia; Eurovision countries that never sent a child for Junior). By
  hand, any standard country that never took part.
- **Seeded** (`seed:participation`) from the year the dialog opened with, so
  the lines are what Start applies; ✕ and added lines are kept apart from
  the draw and dropped when they no longer apply (a new host).
- **Placing them**: `planNextYear`'s `participation` input runs last.
  Withdrawn countries become `NOT_PARTICIPATING` (and leave the draw);
  joining ones go where a host leaving the final goes: the draw (balanced
  between its semis), else the smallest first-round semi, else the final in
  Grand Final only mode. The dialog plans twice: once without changes to
  draw them from, once with them for the preview and Start, so the draw
  count, New songs' odds and the made-up songs include the newcomers.

**Applying it** (`components/nextYear/applyNextYear.ts`) first forgets the
voters stage setups kept that were only this show's defaults
(`forgetDefaultVoters`: the same countries as the finished stage's default
voters, in any order), so a second stage or the final votes with next
year's qualifiers and participants; setups saved before
`votersToKeepInSetup` (2026-12-24) kept every stage's list. Then it writes
the assignments, drops "Votes in" pins of countries that moved, turns draw mode on
with the waiting countries, sets `contestYear` / `hostingCountryCode` (the
lineup preset `year` and the theme stay), clears the description and
`activeContest`, sets the logo (none, or last year's with "Use last year's
logo": contest-logo.md §5), then `leaveEvent()` opens the setup. Clearing `activeContest`
matters: Save must create next year's contest, not overwrite this one. With
the draw it also opens the draw window. The header's Contest combo then
shows the new contest as the contest card does ("Custom contest",
"Eurovision 2027", the new host's heart), not the edition its line-up data
came from: `useContestField`'s `isOwnContest` (no saved contest, and a
`contestYear` other than the edition's `year` or a name other than the
series'). Its value then matches no edition, so picking the edition starts
it afresh.

**The dialog** (`NextYearModal`, one instance in `Providers` via
`NextYearHost`, mounted per open so it reads the finished contest as it is
then): host and year fields, "What changes" with the old host's check, "Who
takes part", the "Then" choice when countries wait for the draw, and the
save section. 480px and one column on phones; from `md` it's up to 900px
wide in two columns (What changes and Then on the left, Who takes part and
the save section on the right): the column wrappers are `display: contents`
below `md`, and `order-*` keeps the phone order.

- Signed in and online: "Save <contest> first" (or "Save the results to
  <contest>" for the user's own saved contest, which updates it in place),
  visibility and group, with "New group" creating one on Start (reused if the
  save then fails). Signed out or offline it says the results are cleared.
- A failed save keeps the dialog open and nothing changes.
- Group and visibility start from the finished contest's own when it's the
  user's saved contest, read fresh from `GET /contests/:id` on open (its group
  may have changed in the contest list since it was loaded), until the user
  picks something here.
- `prefs` (save on/off, visibility, Then) are remembered. The group is not: it
  belongs to the chain. Next year stores `chain` = next contest's name, year,
  group and visibility, and both the next Next year (for an unsaved contest)
  and the save dialog (`CreateContestModal`, kind `save`) start from it while
  the open contest still has that name and year (`getChainDefaults`). A
  deleted group falls back to none.

