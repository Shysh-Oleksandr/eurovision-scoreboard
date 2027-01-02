# Simulation view: the column layout

The redesigned simulation view ("spokesperson column"). It replaces the stacked
Controls / Presentation panels and the icon header of the classic layout. It is
the default since 2026-11-14; the classic layout still ships behind a
setting ("Use the classic simulation layout"), and it stays: some fans asked
to keep it (owner, 2026-12-31).

**The classic layout is only maintained.** New features, fixes and redesigns
target the column layout only. Changes don't have to bring the classic
layout along or match it; it only has to keep working (no crash, the vote
still runs). So don't delete it, and before removing a shared part or a
`Button` variant, check that the classic layout doesn't use it.

Code: `src/components/simulation/columnLayout/`. Design brief and direction:
`.impeccable/surfaces/src-components-simulation-simulation-tsx.md`; approved
state sketches: `.impeccable/mocks/sim-column-states.html`; Pick qualifiers
mode's options: `.impeccable/mocks/sim-pick-qualifiers.html` (option A built,
§7).

## 1. Switching layouts

`useSimLayout()` (`useSimLayout.ts`) picks `classic` or `column`:

- The setting `enableClassicSimulationLayout` (Settings → Scoreboard →
  Old simulation layout, off by default, synced with the account) turns on
  `classic`. It applies at once: the open simulation switches layouts
  without a reload.
- `?simLayout=classic` / `?simLayout=column` in the URL still set the
  setting. A choice stored before the setting existed (localStorage
  `dp-sim-layout`) moves into it once and the key is removed
  (`adoptLegacyChoice`, run when the module loads, before the first render,
  so the layout never flashes).
- The server render always uses `column`.

`Simulation.tsx` renders `SimulationColumnLayout` for every kind of vote.
Semi-finals in Pick qualifiers mode render it with `mode="qualifiers"` (§7),
the jury scale countdown with `mode="scale"` (§9). The winner modal,
confetti are shared. The qualification modal is the classic layout's alone:
here the qualifiers take the board's place (docs/qualifiers-screen.md), and
while picking them the column shows them.

Only the classic layout draws `ControlsPanel`, `PresentationPanel`,
`PhaseActions`, `SimulationHeader`, `PickQualifiersSimulation`,
`QualificationBoard`, `QualifiedCountriesList`, `SplitScreenQualifierModal`,
`QualificationResultsModal`, and `juryScaleReveal/` except `useRevealColumns`.

## 2. Structure

```
SimulationColumnLayout          usePresentationLoop(), the Share shortcut
├─ SimHeader                    logo (contest-logo.md) or heart, stage + contest, minimal view, the brand mark (brand-mark.md), Setup, ⋯
├─ BoardStage                   Board (or FinalTelevoteReveal) + column count + zoom
├─ VotingColumn | ResultsPanel  desktop ≥1024px or a phone on its side (§8), right of the board (.dp-sim-col)
├─ VotingSheet                  phones/tablets <1024px held upright, on BottomSheet (peek / open)
└─ SimStripe                    the minimal view, floating
   Pick qualifiers (mode="qualifiers"): QualifierBoard in BoardStage,
   QualifiersColumn, QualifiersSheet, SimStripe's qualifiers branch (§7)
   Scale countdown (mode="scale"): ScaleStage in BoardStage's place,
   ScaleColumn, ScaleSheet, SimStripe's scale branch (§9)
```

- **Who votes** comes from `useVoterInfo()`: phase (`jury` / `televote` /
  `reveal` for lowest-to-highest televote), the voter or the country receiving
  televote, `index` of `total`, progress and the next value.
- **The `reveal` window** has no voter to show, so `VoterWindow` fills it
  with `WaitingFlagsMosaic`: the flags of the countries still waiting for
  their televote (`!isVotingFinished`), board order, laid out by
  `planFlagMosaic` (the leaders' flags biggest). The flag that just got its
  points fades out in place (`.dp-sim-tile-out`, kept in state for
  `LEAVE_MS`) while the rest glide into the new mosaic
  (`.dp-sim-tile-glide`, switched on one frame after mount so the first
  measured re-plan doesn't animate). The value is only in the caption ("21
  points go to…"); the phone peek keeps its small value chip.
- **Who is shown** can lag behind it by one 12: the store moves to the next
  jury the moment the 12 lands, but the window (`VoterWindow`) and the voter
  line (`VoterLine`, sheet peek and stripe) pass it through
  `useShownVoter()`, which keeps the jury that gave the 12 up while any
  country's `showDouzePointsAnimation` is set (jury → jury, forwards only,
  capped at `MAX_HOLD_MS`), and while the results so far after its vote are
  on their way or up (docs/results-so-far.md), and in a presentation until the
  next one's intro starts (docs/vote-intro.md), and while a new leader is
  about to show. In a presentation's televote it keeps the country whose
  points are still animated (docs/televote-animation.md §4). A new leader's
  popup has the voter's place for a while
  (`VotePopup`, docs/vote-popups.md). Before the first vote the flag parade
  shows its entries there (`useVoterInfo`'s phase `parade`,
  docs/flag-parade.md). Display only: controls, hints, shortcuts and the
  progress line use the real voter, and the next award clears the 12, so a
  click during the hold ends it.
- **Random actions** come from `useRandomActions(voter)`: jury → next value,
  the voter's whole vote (`juryPointsReveal`: with the default the lower
  points come up as a list first, docs/lower-points-list.md), all juries;
  televote → this country, all countries. Their keyboard shortcuts (Space,
  N, V, F) are registered once by `SimulationShortcuts`, never per button
  (docs/keyboard-shortcuts.md).
- **The one-tap Random** (`useQuickRandomAction`: the stripe's split button,
  the sheet's peek) repeats the jury scope picked last,
  `simViewStore.quickRandom` (`next` by default, `voter` after a whole vote
  from the menu, the sheet or the column; "All juries" never sticks). It
  shows a "whole vote" line in that case. In the televote it is always this
  country. The stripe's chevron opens every scope and runs the one picked.
- **The presentation engine** is `usePresentationLoop()`
  (`presentationPanel/usePresentationLoop.ts`), shared with the classic panel.
  Mount it exactly once per layout.
- **Televote entry** state and validation live in `useTelevoteEntry()`
  (`controlsPanel/`), shared with the classic `TelevoteInput`. It has effects
  (the reveal value), so only one entry may be mounted at a time: the column,
  the sheet or the stripe, never two. The points given against the stage's
  total come from `useTelevoteProgress()`, which has no effects and can be
  used anywhere (`useRoundProgress`). `TelevoteEntry` shows the count
  quietly inside the field everywhere ("265 / 1044", the full "Awarded: …"
  for screen readers and as a tooltip); variants only place an error:
  `panel` (column, sheet) under the field, `stripe` in a bubble above the
  stripe so it keeps its height.
- **Round progress** (`useRoundProgress(voter)`): the juries through "Show
  jury voting progress", the televote as the points given of the stage's
  total (shown with the televote limit on). One value for every progress
  line: the window's 3px line under its caption (column; `shrink-0`, or a
  held column squeezes the empty box away), and `EdgeProgress`, 2px along
  the top edge of the stripe and the sheet, inset by their corner radius so
  the first steps show.
- **Results** use `usePhaseResults()` (the column layout's `PhaseActions`).
- **Board rows and the jury points strip** are the theme's own components
  (`Board`, `VotingPointsInfo`), never restyled here (only sizes: §4).
- **The voter's flag** (`CrossfadeFlag`) keeps the outgoing flag underneath
  while the next one fades in: the one animated moment of the chrome.
- **The phone sheet** opens with a tap on the grab handle or a drag anywhere
  on it (`useSheetDrag`, shared with the ⋯ sheet): pull the peek up, push the
  open sheet down from the peek or its controls. The peek and the safe area
  are `touch-action: none`; the controls scroll natively when they overflow,
  and a pull down moves the sheet only once they are back at their top (a
  non-passive `touchmove` cancels the scroll for a sheet drag; iOS holds a
  sheet-like move from its first `touchmove`, before it commits to its own
  pan). Moves under 6px, sideways moves and inputs (televote field, speed
  slider) never drag; a drag past 28px swallows the click it may end in.
  Its controls are a px height (the measured content, 0 closed): a drag sets
  a share of it, so the controls come in under the finger (no gap under the
  sheet), and past 28px the sheet opens or closes from where the finger left
  it. (`fr`
  rows can't do this: mid-transition a `0.5fr` row shows a quarter of the
  content in half its height.) The safe area is a spacer at the very bottom,
  so neither the peek nor the controls change padding when it opens. Any
  random scope from the open sheet closes it. The presentation options show
  in it only while presenting; otherwise just Present.
- The **"presentation mode" setting** hides Present and its options.
- **⋯ → "Save contest"** is the setup's contest-card Save
  (`useContestSave`, docs/event-setup-hub-and-design-tokens.md §4). It saves
  the results so far too:
  - one tap on the user's own saved contest;
  - the save dialog otherwise;
  - labelled "Save a copy" on someone else's contest.

  Saving never reloads the snapshot into the stores, so the board and a
  running vote carry on as they were.
- **⋯ → "Enable fullscreen mode"** toggles the same `enableFullscreen`
  setting as Settings (`useFullscreen` applies it), shown only where
  `document.fullscreenEnabled` and not in the apps (so not on iPhone Safari).
- **Column height** (`useColumnFit`, desktop). `BoardStage` reports the
  board's box (`onBoardBox`: top in the scroll container, height, viewport).
  While the board fits the screen the column is as tall as the board, or as
  tall as its controls need (the window at its 2:1 minimum, the
  `data-col-part` parts, the spacer's minimum) if that is more. A board taller
  than the screen gets a column of the screen's height, `position: sticky` at
  the board's top, unless the controls don't fit that either (then it takes
  the height they need and scrolls along). Results keep their natural height
  and stick the same way. The column is zoomed, so board px are divided by
  the chrome zoom (`top` included: CSS zoom scales it). The window's part of
  the need is counted from the caption and progress line one by one: a
  squeezed frame reports less than its content takes.
- **Desktop grid.** `.dp-sim` is a grid on desktop: the title in the first
  row, the board row (board + column) in the second, and a zero-width second
  track that carries the header actions down the right edge (they overflow
  to the left, the title keeps clear of them with a measured padding). That
  track spans both rows, so the actions can be `position: sticky` together
  with the column while a long board scrolls. Phones keep the one-row
  `SimHeader`.

## 3. Modes

| State | Desktop | Phone |
|---|---|---|
| Voting | board + column | board + sheet |
| Presenting (show mode: `presentationSettings.isPresenting` and the stage not over) | board + column (window, points strip, speed, Pause + options) | board + sheet (voter, Pause; open: options, columns) |
| Minimal view, voting | board wide + stripe (voter, points strip or televote field, Random split button, Present, options, leave) | two rows (voter, Present, leave; strip or field) |
| Minimal view, presenting | the same stripe: Present turns into Pause, Random and the televote field step out and leave their place empty | the same, Pause for Present (no field) |
| Results | board + results column | board + results sheet |
| Final televote reveal, last points not given yet | reveal + column (televote field, At random) | reveal + sheet |
| Final televote reveal, bar running | reveal centred, column folded away | reveal, no sheet |

**One minimal view.** `simViewStore.minimalView` is the only switch (header
button, ⋯ on phones, the stripe's leave button, Escape); Present and Pause
never change it, so a presentation runs in whichever view is on. In the
minimal view the header keeps only the title (clean for screen recording),
centred over the board, and the brand mark on its right (`brand-mark.md` §4;
phones move the title left for it).
The Android back button pauses a presentation first, then leaves it.

`simViewStore` (`sim-view-storage` in localStorage, not synced to the account)
holds `minimalView`, `phoneColumns` (`auto` / `1` / `2`), `quickRandom` and
`boardTapped`.

**The voting hint** ("Choose a country to give N points", `VotingHint`) is
the only thing that says the board's rows are what you tap, so it shows in
jury rounds and the lowest-to-highest reveal only until points are first
given by tapping a row on this device (`BoardStage` marks `boardTapped` on a
row click, capture phase; disabled rows take no clicks). Never in the
televote: the window names the country and the field says what to type.
"Hide voting hints" still hides it.

**Phones' ⋯ sheet** (`QuickActionsSheet`) slides up over a fading scrim
(320ms) and back down when closed (200ms, kept mounted for it); under reduced
motion it just appears and goes. A pull down anywhere on it (`useSheetDrag`)
follows the finger and fades the scrim; past 28px it closes from there,
shorter it springs back. Letting go over an action after a drag doesn't run
it.

**The stripe keeps its size.** Desktop: one width (970 own px, capped by the
screen) and one height in every round and while presenting: every control is
40px (`md` buttons forced to 40px; `md` is 35px under the 14px root), the
voter line has a fixed slot, the strip or field a 330px slot, and the
actions sit at the right edge, so starting a presentation moves nothing.
The speed is in the options popover (the gear), not in the stripe. The
round's progress is `EdgeProgress` along the stripe's top edge (both
sizes).

**The final televote reveal** (`useControlsHiddenForReveal`). The reveal
panel appears before the last country's televote is given, and the controls
are how the viewer gives it, so they stay until then. Once the last points
are in (the stage is over) the results they would show give the winner away:
the column folds away (`.dp-sim-col.is-folded`, width + opacity; the reveal
re-zooms into the freed width) and the sheet and stripe unmount while the bar
runs. 1.4s after it ends they come back with the results; "View scoreboard"
(`onBackToScoreboard`) is the filled button there. The Bar style draws its
teaser above its own panel.

## 4. Board sizing

`BoardLayoutContext` lets the host choose the column count. Without a provider
(the classic layout, share images, the setup hub) nothing changes. With one,
`Board` sets `data-cols`, `useReorderCountries` lays rows out column-major in
that many columns and `CountryItem` uses the compact two-column styling.
CSS (`styles.css`, `[data-cols]`) sets the grid and lets rows fill their track.

**Desktop (zoom to fit).** `BoardStage` wraps the board in an element with CSS
`zoom`, chosen so the board fits 96% of the height left under the header (and
above the stripe) and the width (a column must stay ≥360 board px wide), as if it had at least 13 rows (`MIN_SCALE_ROWS`: a semi-final's rows
are as big as a final's), and never more than 1.25× the chrome zoom. The
board's own px never change, so row proportions are untouched; extra width
becomes margin on the right (columns ≤520 board px; next to the column the
board starts at the page's inset, lined up with the header's logo; in the
wide modes it is centred). Header, column and stripe get a
milder chrome zoom on big screens (1 up to ~1700px wide / 960px tall, 1.5 at
2560×1440).

Rows that touch (`areRowsTogether`, theme-animations-and-specifics.md §12) are
14% shorter with nothing else changed. So the board may be scaled that much more
(`TOGETHER_ZOOM`), and a column may be 7px narrower: the place number touches its
row, so the name keeps its room. At 1440×900 a row is 47px instead of 44.

Two things break under `zoom` and are handled:

- **FLIP moves.** react-flip-toolkit measures rows with `getBoundingClientRect`
  (zoomed) and animates with transforms in the board's px (zoomed again), so
  rows overshoot. `patchRowRects` gives each `[data-flip-id]` row an own
  `getBoundingClientRect` that divides by the current zoom.
- **The douze overlay's name width.** `DouzePointsAnimation` reads the name's
  computed width (board px) instead of its bounding rect.

Anything new that measures rows on screen and writes px back inside the board
must do the same.

**Phones (fit by measuring).** `usePhoneColumnFit` runs in phases, re-measured
only when the line-up, the space or the fonts change (never on awards):

1. **Rows** (natural row height): one column if the whole board fits the
   screen height, otherwise two (Auto). Then the rows grow into the height left over
   (`data-tall`, `--sim-row-h`, max 44px), but only as far as the flag keeps
   the shape the theme gives it: a flag may widen by 6px at most
   (`--sim-flag-w`), so on a 390px phone two-column rows stop at 32px with the
   big flag and 36px with the square one.
   **A small or round flag** is lower than its row, so it holds no row back:
   those rows are always at least as high as the big flag's (about 43px at
   390×844, 35px at 360×740). A small flag grows with its row by the same 6px
   at most and keeps its shape (`flagHeight`, `--sim-flag-h`). In two columns
   its place badge doesn't widen with the row (`data-small-flags`: 28px, a
   rounded theme's circle 22px), or names that fit would be cut or turn into
   codes.
   Height the rows can't take becomes even spacing between them
   (`--sim-row-gap`, max 6px). The
   place badge grows with its row, both ways (`min-width`), except beside small
   flags; a rounded
   theme's badge is always a circle on phones (`aspect-ratio`, over the
   classic tablet width that made it a pill). Rows are measured at rest (the host
   renders `data-relayout` until the fit is done, which switches the theme's
   row transitions off).
   A tap in the spacing or on a place badge goes to the nearest row
   (`onBoardSpacingClick`), so each row's tap area is the full pitch (~44px).
   **Rows that touch** never spread apart: what they can't take stays under the
   board. Without height to spare a row takes over the gap it had (31.5px), so
   the list is as long and as easy to tap as with gaps. With the big flag,
   two-column rows stop at 32px, and so does the tap area: a wider flag turned
   names into codes. With a small or round flag they grow to 44px. The place number
   doesn't widen with its row: names need it more.
2. **Names** (at the final sizes): names keep the theme's size. In two
   columns (`data-names="wrap"`) a long name may take two lines; if one is
   still cut off (a long single word: on a phone under ~600px two columns
   leave a name 20-30px), Auto goes back to one column (step 3; the board
   scrolls a little under the sheet). Two columns picked in the sheet stay.
   They keep the names while the names read well enough
   (`namesReadWell` in `nameFit.ts`): at most a quarter of them (rounded
   up) may end in an ellipsis, and each cut name still shows at least 70%
   of its widest line next to an ellipsis taken as 1em ("MONTENE…" yes,
   "MON…" no). Otherwise the board shows short codes in place of names
   (`data-names="code"`, step `twoCodes`; `STEP_ORDER` lists each setting's
   steps). Measured on 2026-11-17: the 2023-style themes on a 390px phone
   cut only the longest names (Liechtenstein, Netherlands, Switzerland,
   Montenegro, Luxembourg, Bosnia & Herzegovina) by about 1em and keep
   names; the 2026 theme leaves a name about 41px at 390px (60px at 430px),
   so it still shows codes on most phones.
   **Always show full country names** (Settings → Scoreboard,
   `alwaysShowFullCountryNames`, synced with the account) turns two columns
   asked for into `TWO_FULL_NAMES` (just `two`): names in two columns
   however many end in an ellipsis, never codes and never one column. The
   owner's call (2026-11-17): these users asked for two columns and names
   both, so a narrow phone with the 2026 theme shows "BELG…", "MON…" rather
   than taking either away. In Auto and one column the setting changes
   nothing (they never cut names or show codes).
   The styling is the board's attribute, never per row, so rows remounted
   by an entrance need nothing.
   **Short codes** (`src/data/countries/shortCodes.ts`): sports-style
   three-letter codes (IOC; the football ones for England, Scotland, Wales,
   Northern Ireland, Macao, Guadeloupe, French Polynesia; ROW for the Rest
   of the World), a map keyed by `code` rather than a field on the countries
   (those are copied into saved contests and line-ups, and contests saved
   before would lack it). A custom entry uses the code its owner picked in
   the custom entry editor ("Short code": 1–3 letters or digits,
   upper-cased, stored on the entry as `shortCode` and copied into
   `customEntriesUsed` when a contest is saved), kept even if another entry
   has the same one. Callers pass these as `getShortCodes`' `chosen` map
   (`useChosenShortCodes` / `getChosenShortCodes`), read from
   `customCountries`, not from the line-up's copies, so voters and copies
   made before an edit get it too. Every other custom entry gets one from
   the name (`getShortCodes`): initials of three or more words, else the
   first three letters, else first letter + two consonants…, free of every
   other code in the event (all stages, so it stays the same across them);
   a number as the last resort. The editor shows that code as the field's
   placeholder (`suggestShortCode`). `BoardStage` passes them through
   `BoardLayoutOverride.shortCodes`; `CountryItem` shows the code (the name
   stays for screen readers) and the douze overlay follows. A code is never
   cut: it may run into the name's right margin, so it fits from a 345px
   phone up.
   Shrinking names (the first version) read too small next to the classic
   board and mixed sizes row to row.
3. **The douze overlay** copies the name's width and font size, and the
   board's name rules also match its `data-douze-name` (and its invisible
   flag `data-douze-flag` takes `--sim-flag-w`), so it lands on the row's
   name exactly.

The fit is keyed on the window's width, not the board's: a scrollbar that
appears while a step is measured would otherwise change the width and restart
the fit in a loop.

Each phase is a layout effect that sets state, so passes that keep restarting
each other never let the frame end, and React stops at 50 nested updates
(error #185, the error page). `fitLoopGuard.ts` (`createPassBudget`) answers
each pass:

- `later`, from the 11th pass in one frame, all line-ups together: the effect
  sets **no state** and runs again in the next frame. Only that ends React's
  run of commits. Until 2027-01-02 a loop was only settled, which sets state
  too: when settling changed the space the board gets, the fit started over in
  the same run, and three iPhones landed on the crash page (ticket 01;
  `phoneColumnFit.test.tsx` loops the real hook like that). React also counts
  everyone else's commits in the run, hence 10 and not just under 50.
- `loop`, after 16 passes for one line-up, over the frames it was put off to (a
  normal fit needs at most six): the fit settles (`settleAfterStop`) on the last
  finished layout if it was for the same stage and rows, else on the step it was
  trying at the natural row size, and runs again 400 ms later, up to twice for
  the same line-up and space (the key's last part counts the retries).
- `rest`, when a settled loop starts over at once: no state, again after 400 ms.

A Quick result in Pick qualifiers mode runs every stage left on the board within
one frame. That's no loop: each line-up has its own count, and the stage that
stays is fitted in the next frame.
The old fallback gave the new stage the previous one's row sizes: a Second Chance
of ten drawn with a heat of six's row height (ticket 13). The page posts
`Board fit loop stopped (phone)` to `/errors` once, with the key, the fit
state, the board's top, the visual viewport and the last 20 passes
(`passes`: ms before the stop, phase, step and key, newest last), the space
kept under the board and whether the page was visible, which show what cycles.
The crash page's report has the last passes too (`generalInfo.fitPasses`).

The sheet's peek must keep its height through a vote, since it is the board's
space: `VotingHint` keeps its line while the list of lower points or the
results so far are up (`keepsLine`). It used to leave, and the board was
fitted again at every list's start and end.

Overflow is measured from the name's text range, not `scrollWidth` (which
rounds, and a 0.3px overflow already draws an ellipsis): `measureName` in
`nameFit.ts`, with the decisions (`allNamesFit` for Auto, `namesReadWell`
for two columns) as pure functions under unit test. Margins for the row
height are read off one row at a time, because rows ease their height and a
mid-transition read would skew it. Two columns on narrow phones also narrow
the flags (26px) and give the rounded points cell room for three digits
(`[data-points-current]` / `[data-points-track]`, set by `PointsSection`).
Three columns only for line-ups of 32+ in the wide modes.

**Centring.** In the wide modes the board is centred on what is visible (place
badge to current points), because rounded rows keep an empty lane for the
latest points on their right.

**Relayouts snap** (`useRelayoutFlags`). While the window is resized
(`data-resizing`, set straight on the host so it lands before the browser
restyles) and for 220ms after the column count, row height, flag width, row
gap or name size changed (`data-relayout`, rendered in the same commit), CSS
switches every row transition off and `Board` skips FLIP moves
(`isBoardRelayout` in `shouldFlip`). Without it a resize resized and moved
rows at once with the slow FLIP spring, and could leave them mid-move.

**Entrance** (`BoardLayoutOverride.appearReady`). With a host, `Board` skips
its whole-board fade: on a new stage, restart, stage select or line-up
(`useBoardAnimations` `appearKey`) the rows are remounted (the Flipper is
keyed with `entranceKey`), the new order is applied at once (no teleport,
however the points changed), and the board stays hidden until the host has
fitted it (`appearReady`: zoom measured / phone fit settled) and the rows
show the new line-up in its new order; then the rows rise 14px and fade in
top to bottom (a GSAP stagger of about 0.4s). Before this, a restart after
some awards teleported the rows from their old order while they rose in.
No FLIP move runs while the entrance is pending or playing (`isEntranceActive` in `shouldUseFlipAnimationForCountry`): rows a
stage shares with the previous one (the qualifiers) would otherwise slide
from their old places, and GSAP would freeze the slide's offset into the
rise. A 1.5s fallback shows the board if it never settles.

**The list of lower points** takes the board's place while it's up
(`LowerPointsList`, a sibling of the scaled board inside the host; the board
stays mounted at opacity 0, so nothing is fitted again):
docs/lower-points-list.md. The intro before each vote (`VoteIntro`,
docs/vote-intro.md) fades and masks the board by hand and draws on a layer
behind the whole simulation; so does the flag parade (`FlagParade`,
docs/flag-parade.md), whose taller sheet doesn't have the board fitted again. The results so far do the same as the list (`ResultsScreen`,
docs/results-so-far.md); after the last jury they stop the show: `useVoterInfo`
returns `atStop`, and "Continue to televote" replaces the voting controls in
the column, the sheet and the stripe.

## 5. Styles and strings

- Chrome uses the theme tokens only (`--p-*`, `--accent`, hairlines); classes
  `dp-sim-*` in `styles.css` (components layer: keep the class names literal in
  source or Tailwind purges them). Floating pieces (sheet, stripe, popovers)
  are the only ones with a shadow.
- Strings live under `simulation.view.*` in all nine locales; run
  `yarn gen:messages` after editing them.

## 6. Not done yet (v2 ideas)

- Dragging the stripe to any edge of the screen.
- A point flying from the strip to the row when it's awarded.

## 7. Pick qualifiers mode

Semi-finals in Pick qualifiers mode (`settings.isPickQualifiersMode`): no
points, the user (or Random, or a presentation) names the qualifiers one by
one. `SimulationColumnLayout mode="qualifiers"` keeps everything else (header,
column sizing, sheet, stripe, minimal view, presenting) and swaps the parts:

- **State** (`useQualifiers`): the qualifiers in the order they were named
  (`qualificationOrder`), the places (`getTotalQualifiersAmount`), the latest
  qualifier, the split screen's candidates while it shows, and the heading
  from the existing `qualifiedForTheGrandFinal` / `qualifiedForStage` /
  `qualifiedEntries` strings with their line breaks flattened. The places
  come as `sections`: one for all of them, or one per target stage when the
  semi-final qualifies to several and "Show qualifier target stages" is on
  (`split`), each headed "Qualified for the {stage}" and numbered on from the
  last. Also `nextPlace`, `activeSection` (where the next pick goes) and
  `latestSection`.
- **Several target stages** (e.g. 1-10 to the final, 11-16 to a wildcard
  round): the picks fill the target stages one after another, so the first
  10 named go to the final whoever they are. The store keeps that true:
  `pickQualifier` swaps votes with the last entry that would take the open
  places of the target stage being filled (`getOpenPlacesInActiveSection`;
  with one target stage that's every place left, as before), Random and the
  split screen's anchor reveal one of those entries, and
  `getRankedCountriesWithPoints` ranks with the same comparator (ties
  included) that hands the qualifiers out when the stage ends. While picking,
  the list groups by pick order; once over, by rank
  (`qualification/useQualifierSections`, shared with the results modal),
  which comes to the same. When votes leave a picked entry fully level with
  others (hand-made votes; a drawn stage settles its places,
  `pickedDraw.ts`), the picks go through, not the running order
  (`qualifiedFirst` in `qualification.ts`). Captions name the target stage ("Grand Final,
  4 of 10"): the latest qualifier's under its name, the next pick's over the
  split screen.
- **Board** (`QualifierBoard`, rendered by `BoardStage` instead of `Board`):
  the line-up in running order as the theme's qualification rows
  (`CountryQualificationItem bare as="button"`), in the board's own structure
  (`.container-wrapping-flipper > div > .dp-scoreboard-font > button`, names
  with `data-entry-name`) so the zoom, the phone fit, the spacing taps and the
  hint's `boardTapped` all work unchanged. A qualified row stays in place,
  dimmed, as in the classic mode (nothing reflows); the split screen's
  candidates get an accent outline; once the stage is over the qualifiers are
  back in full colour and the rest take the theme's non-qualifier colours.
  Rows rise in like the board's when a stage starts.
- **Window** (`QualifierWindow`): the latest qualifier with "4 of 10
  qualified" and the progress line (the jury progress setting); before the
  first pick the hosting heart and the stage's name; with split screen on,
  the candidates as flush tiles (`SplitTiles`, tap one to qualify it; it plays
  the theme's `qualifierReveal` sound and the `qualifierCards` haptic, as the
  old modal did); once the stage is over the qualifiers' flags as a mosaic
  (`QualifiersFlagGrid`). `flagMosaic.ts` measures the box and splits the
  flags into rows (or columns) of different lengths, each line sized 1/n, so
  every flag has the same landscape shape near 3:2 and no cell stays empty:
  10 in the 3:2 window are columns of 3, 3 and 4, and 10 on the phone's
  118px strip are two rows of 5. Lines with fewer (bigger) flags come first,
  and no line holds more than twice the flags of another. The tiles are
  positioned absolutely, so a re-plan on resize doesn't remount them. The
  grid is part of the column, so the "Show qualifiers after each stage"
  setting (`showQualificationModal`) doesn't touch it; that setting governs
  the qualifiers screen after a stage with points
  (docs/qualifiers-screen.md) and the classic layout's popup
  (`QualificationResultsModal`), which has a "Qualified for the {stage}"
  title over each target stage's qualifiers.
- **Column** (`QualifiersColumn`): window, the hint (until the first row is
  tapped), "Qualified for the Grand Final" as numbered places in two columns
  filled top to bottom (`QualifiedList`, compact theme rows, dashed outlines
  for empty places, the next one in the accent; one such list per target
  stage when split, instead of a target label on every row), At random
  ("Next qualifier" or "One of these 3", "All 6 left"), Present pinned at the
  bottom. Over: the window's grid, the full list, Stats and Share side by
  side, Continue.
- **Every entry has the same flag** (a national final, `docs/shared-flag.md`):
  the window and the split screen's tiles are name cards, the places are
  numbers, and once it's over there's no window: the list takes one column
  with songs (`useListFit`).
- **The places as flags** (`PlaceChips`): one row while every circle can be
  22px or more, otherwise more rows (a contest with 20-odd places); an empty
  place's number is 46% of its circle (`cqi`, the circle is a size
  container).
- **Phones** (`QualifiersSheet`, on the shared `BottomSheet`): the peek is the
  latest qualifier, Random and the places as flags; the split
  screen floats above the sheet instead of growing the peek, because a
  taller peek would change the board's fit (one column, two columns) at
  every step. Open: the list, At random, Board columns, Present. Unlike the
  voting sheet, At random's next qualifier keeps the sheet open (as the
  peek's Random does); only "All left" closes it. Over: the peek shows the
  qualifiers' flags, Stats, Share and Continue (Stats and Share as icons
  next to the title), and the sheet still pulls up, to
  the full list (the desktop column's).
- **Minimal view** (`SimStripe mode="qualifiers"`): the latest qualifier,
  the places as flags in the jury strip's slot, a split Random (next; the
  chevron for all left), Present, options, leave; the split screen floats
  above the stripe. Results use `ResultsPanel`, Stats included.
- **Random**: `useQualifierRandom().next` picks among the split's candidates
  while it shows (`pickQualifierFromSplitScreenCandidatesRandomly`),
  otherwise `pickQualifierRandomly`; `pickAllQualifiersRandomly` fills every
  place left (also F in this mode).
- **Split screen auto-open** (`qualification/useSplitScreenStep`): shared
  with the classic `PickQualifiersSimulation`; mounted once per layout. A
  presentation opens and resolves it itself (`usePresentationLoop`).

### Offered on the board: "Just pick the 10 qualifiers"

New fans don't find the setting, so the board offers it before a stage's
first point (`qualifierChoice.ts`, `QualifierChoiceControls.tsx`; mock
`.impeccable/mocks/pick-qualifiers.html`). While picking, the same place says
"Give points instead". A press writes `isPickQualifiersMode` (synced), so the
next semi-final follows. It isn't the default on purpose: a new fan's first
contest starts with a semi-final, and the scoreboard is what they came for.

- **When** (`getQualifierChoice`): a stage that sends some of its entries on,
  with no point and no qualifier yet (Undo brings it back). Not when the stage
  has its own choice (`overrides.pickQualifiers`), since the setting wouldn't
  change it, and no "Just pick" when its votes were set by hand. Never while
  presenting or while a screen has the board's place.
- **Replays:** a real show never offers it and never picks (`startRealShow`
  gives its stages on the board `pickQualifiers: false`; the setup's stages
  keep following the setting). Another replay only offers "Give points
  instead": a save doesn't say whether a stage was picked, so the setting
  decides how it opens. Not with a ranking draw's votes.
- **Column:** in a slot above Present (`data-col-slot`). `useColumnFit`
  (`fitSlot`) counts it apart from the other parts: on a short screen the
  window gives up to 60px for the button (`--sim-give`), and once it's gone
  its place stays empty as far as the screen has room (`--sim-hold`), so
  Present doesn't move at the first point.
- **Phones:** in the closed sheet, with Present beside it, until one semi-final
  has started with it there (`simViewStore.qualifierChoiceSeen`, per device),
  then above Present in the pulled-up sheet. The row makes the board's rows
  about 10% smaller until the first tap, which is fine only once. With Voting
  hints off it's in the pulled-up sheet from the start.
- **A phone on its side:** above Present, and under the hint while picking,
  where the column scrolls.
- **Not in** the minimal view (it's for recording) or the classic layout.
- The press replaces the whole column or sheet, so the button that comes in
  its place takes the focus (`movesFocus`).

## 8. Compact: a phone on its side

A phone turned sideways (844 × 390 on an iPhone 13) was too short for the
bottom sheet: the sheet took about 40% of the height and 5 of 15 rows showed.
The same screen is what a TV shows when the phone is mirrored to it (AirPlay),
so this layout is also the "TV" layout. Fans asked for both (2026-12-24).

**When.** `useIsCompactLayout()` (`useSimLayout.ts`): landscape, at least
560px wide, and under 500px tall, or under 640px tall on a touch screen
(`pointer: coarse`, up to 1399px wide: a Pro Max at a smaller Display size).
A mouse needs under 500px, so laptops with short browser windows keep the
desktop layout. Portrait phones never get it.

**What.** The desktop arrangement (`isDesktop` is true: board + column, the
header row and its actions), with `compact` passed down:

- **Board** (`BoardStage`): zoom-to-fit may go below 1 (down to
  `COMPACT_MIN_ZOOM`, 0.4), fills the height whatever the line-up (no
  `MIN_SCALE_ROWS`), and columns may be 290 board px
  (`COMPACT_MIN_COLUMN_WIDTH`). A final's 13 rows fit 390px; a semi-final is
  limited by the width instead. Bottom gap 10px plus `--safe-bottom`
  (`useSafeAreaBottom`, a probe element: `#main` pads the home indicator but
  the fit measures from the window's edge).
- **Header**: one short line (17px title, 28px logo), `md` buttons; the
  title row and the board start 8px from the top.
- **Column** (`--sim-col-w: clamp(250px, 34vw, 320px)`): always the screen's
  height under the header (`useColumnFit`'s `fill`), its content scrolling
  inside when it needs more. `VotingColumn compact`: the sheet's `VoterLine`
  instead of the window, the round's progress as `EdgeProgress` on its top
  edge, the smaller voting hint, the jury strip or televote field (no
  autofocus: it would raise the keyboard; `TelevoteEntry stacked` puts Vote
  under the field, since one row cut the placeholder to "Enter poin…"),
  `RandomSplitButton stretch` (the
  one-tap Random, every scope on its chevron) instead of the three-button
  group, Present pinned at the bottom. `ResultsPanel compact`: the sheet's
  arrangement (winner line with the song, Stats and Share labelled under it)
  in the column's panel. `QualifiersColumn compact`: the window at 2:1 and the
  rest scrolling.
- **⋯** opens the phone's sheet, not the desktop menu (it would run off the
  short screen), in two columns (`QuickActionsSheet twoColumns`), padded
  clear of the notch (`--safe-left/right`).
- **Minimal view**: the desktop stripe, tighter (`SimStripe compact`: a 300px
  middle slot, icon-only Present). On an iPhone SE (667px) the voter is just
  the flag.
- **The final reveal**, while it waits for the last points: the stripe
  stands in for the column (`revealStripe`; no leave button, the header keeps
  its actions), because beside the column the reveal was width-bound and
  small. The ladder gets `fit.layout: 'compact'`: its height from the screen
  as on phones, `u` allowed up to 1/560 of it (`COMPACT_U_PER_HEIGHT_MAX`,
  not 1/1000) so a short ladder fills the ~300px panel, no side flags, no
  motion blur. Once the bar runs the stripe steps aside as before, and the
  results come back in the column.

Turning the phone switches layouts live (the sheet unmounts, the column
mounts), keeping the vote where it was.

## 9. Scale countdown mode

The jury scale reveal (Junior Eurovision 2024; `docs/jury-scale-reveal.md` has
the rules, the bars and what the window says). `columnLayout/scale/`:

- `ScaleRevealProvider` wraps the layout in every mode (`enabled` says whether a
  countdown runs), so the column isn't rebuilt when the televote takes over. It
  computes the reveal once for the board and the controls.
- `ScaleStage` stands in for `BoardStage`: no zoom and no phone fit steps. It
  measures the same free space (96% of the height on desktop), fits the bars to
  it and reports its box, so the column is as tall as the bars.
- The leaders' list sits in the column's spacer (`flex-1`, the one part
  `useColumnFit` doesn't count), so it never makes the column taller.
- `VotingPointsInfo` takes `activeIndex`: the countdown's next value isn't the
  board's `votingPointsIndex`.
- The random controls are the regular ones without their voter
  (`RandomActionsGroup`, `RandomActionsSplitButton` in `controls.tsx`).

## Jurors and "All at once"

A juror in the voter window, the sheet and the stripe is its picture or initials (`CrossfadeFlag`), and the caption counts jurors or voters (`useVoterInfo().voterKind`). On a stage whose jury announces all at once, the window shows the whole jury and the controls are one button, **Show the jury's points** (`JuryTogetherButton`). See `docs/jurors.md` §7 and §10.

