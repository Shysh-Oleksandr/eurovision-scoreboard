## Theme animations & specifics overview

This document summarizes the logic implemented around board animations, Douze Points animations, points count-up, and theme-specific configuration. Use this as a reference when extending or debugging the system.

---

### 1. ThemeSpecifics model

Shared type in `src/theme/types.ts`:

- `ThemeSpecifics`:
  - `flagShape: FlagShape`
  - `pointsContainerShape: PointsContainerShape`
  - `lastPointsPosition: 'total' | 'flag' | 'flagFlip'`: where a row shows the points it was just given (§11)
  - `boardAnimationMode: 'flip' | 'teleport'`
  - `douzePointsAnimationMode: 'parallelograms' | 'heartsGrid' | 'year2016' | 'year2017' | 'year2018' | 'year2019' | 'year2021' | 'year2022' | 'year2023' | 'year2024' | 'year2026'` (the year modes are spec-driven, §10)
  - `voteIntroLook: 'bands' | 'heart'`: the title card before a jury votes (docs/vote-intro.md)
  - `uppercaseEntryName: boolean`
  - `juryActivePointsUnderline: boolean`
  - `isJuryPointsPanelRounded: boolean`
  - `usePointsCountUpAnimation: boolean`
  - `roundedCountryContainer: boolean` — pill country row, points track, panel glow (see [rounded-country-layout-and-2026-theme.md](./rounded-country-layout-and-2026-theme.md))
  - `rowsTogether: boolean` — straight rows without gaps (§12)
  - `fontAlias?: string` — interface font (e.g. Gotham on 2026)
  - `scoreboardFontAlias?: string` — built-in font for scoreboard surfaces only; absent means "same as `fontAlias`" (custom uploaded fonts live on the theme as `fontId` / `scoreboardFontId`, see [custom-fonts-and-font-library.md](./custom-fonts-and-font-library.md))

`Theme` now has:

- `themeSpecifics?: Partial<ThemeSpecifics>`

**Global defaults** (`DEFAULT_THEME_SPECIFICS` in `src/theme/themeSpecifics.ts`):

- `flagShape: 'big-rectangle'`
- `pointsContainerShape: 'triangle'`
- `lastPointsPosition: 'total'`
- `boardAnimationMode: 'teleport'`
- `douzePointsAnimationMode: 'heartsGrid'`
- `uppercaseEntryName: true`
- `juryActivePointsUnderline: true`
- `isJuryPointsPanelRounded: false`
- `usePointsCountUpAnimation: true`
- `roundedCountryContainer: false`
- `rowsTogether: false`

**Rounded pill layout (2026+):** See [rounded-country-layout-and-2026-theme.md](./rounded-country-layout-and-2026-theme.md) for country row structure, points section breakpoints, televote glow, side panels, qualification UI, and a year-cloning checklist.

---

### 2. Resolving theme specifics

All consumers should rely on the resolver functions in `src/theme/themeSpecifics.ts` instead of reading raw fields directly.

#### 2.1. Sanitization

`sanitizeThemeSpecifics`:

- Takes `Partial<ThemeSpecifics> | null | undefined`
- Filters out invalid values:
  - Only accepts known union members for `boardAnimationMode` and `douzePointsAnimationMode`
  - Only keeps booleans for boolean fields
  - Omits fields entirely instead of setting them to `undefined`
- This is important so that spreading sanitized objects does **not overwrite defaults** with `undefined`.

#### 2.2. Main resolver

`resolveThemeSpecifics(defaultThemeSpecifics, customTheme)`:

Merge order:

1. `DEFAULT_THEME_SPECIFICS`
2. `sanitizeThemeSpecifics(defaultThemeSpecifics)`  
   (from base theme `theme.themeSpecifics`)
3. `sanitizeThemeSpecifics(mapLegacyCustomThemeSpecifics(customTheme))`  
   (legacy top-level fields on `CustomTheme`)
4. `sanitizeThemeSpecifics(customTheme?.themeSpecifics)`  
   (nested overrides on the custom theme)

This gives a final `ThemeSpecifics` instance with all defaults and overrides applied.

#### 2.3. Convenience resolvers

- `resolveThemeSpecificsForGeneralState({ themeYear, customTheme })`
  - Used by `useThemeSpecifics()` and runtime logic.
- `resolveThemeSpecificsForCustomTheme(customTheme)`
  - Used in theme previews (`ThemeListItem`, the theme editor).
- `resolveThemeSpecificsForBaseThemeYear(baseThemeYear)`
  - Used to compare against base-theme defaults when building create/update payloads.

---

### 3. Runtime consumption (useThemeSpecifics)

Hook: `src/theme/useThemeSpecifics.ts`

- Reads:
  - `themeYear` and `customTheme` from `generalStore`
- Returns:
  - `ThemeSpecifics` resolved via `resolveThemeSpecificsForGeneralState`

Key consumers:

- `CountryItem` (flag shape, points container shape, uppercase entry name)
- `ShareCountryItem`, `CountryQualificationItem` (same fields for share/qualification UIs)
- `ControlsPanel` (jury panel rounding and underline)
- `Board` (default `boardAnimationMode` selection, with a winner override to forced `flip`)
- `PointsSection` (points count-up enable/disable)
- `useDouzePointsAnimation` (board animation mode, for teleport delay)
- `useAnimatePoints` (parallelogram vs heartsGrid logic)
- `DouzePointsAnimation` (active douze points variant)
- `PresentationPanel` (presentation delay tuning based on `teleport` vs `flip`)

---

### 4. Board animation modes (flip vs teleport)

#### 4.1. Selection logic in `Board.tsx`

- `boardAnimationMode` from `useThemeSpecifics()` is the default.
- If `winnerCountry` is set **and** `isLastSimulationAnimationFinished` is `true`, board forcibly uses `'flip'` (for non-simulation browsing).
- Otherwise uses the mode from theme specifics:
  - `'flip'`: pure FLIP movement via `react-flip-toolkit`
  - `'teleport'`: GSAP-based teleport fade-in/out animation (with complex choreography and queueing, implemented in `useBoardAnimations`)

#### 4.2. Voting / teleport interplay

- Store actions in `scoreboard/votingActions.ts` determine whether to defer last-points reset and when to queue teleport updates, based on an `isTeleportBoardAnimationEnabled` helper that uses `resolveThemeSpecificsForGeneralState` to check the current `boardAnimationMode`.
- Teleport sequence:
  - Out phase: staggered bottom-to-top fade-out/move with direction based on rank change.
  - In phase: reordering + staggered fade-in.
  - Non-receiving countries move with FLIP only; receiving countries run teleport.
  - Total duration is fixed; stagger auto-adjusts by item count.

---

#### 4.3. A layer per row in the Android app

`Board` sets `data-row-layers` in the Android app, and `styles.css` gives each
row `will-change: transform`. `react-flip-toolkit` writes 2D transforms from JS,
so without a layer every frame of a move redraws the board's tiles, and the GPU
is what a mid-range phone runs out of (not JS). On a Realme 10 with 25 rows of
the 2026 theme, one voter's ten points went from 31 to 55 fps, and frames over
33 ms from 49% to 5%, with less graphics memory (131 MB against 230 MB: no
layers made and dropped at each move).

- **Stacking.** A layer is a stacking context, so a 12's effects would go under
  the rows below. `CountryItem` marks its row with `data-douze-playing`, which
  lifts it to the overlay's level (45), but only while the row has no
  `transform` of its own: a moving row was always a stacking context and passes
  under the rows after it. A spec's `raise` (2021) is inline and still wins.
- **Not on iOS**: iPhones die at a stage's start for a reason not found yet
  (`.scratch/production-errors`, ticket 11), so its board stays as it is.
- Tried on the phone without a gain: flags as bitmaps instead of SVGs (once the
  rows have layers), layers for the list of lower points' rows, a 2× canvas for
  the vote intro.
- An endless animation, however small, keeps the whole screen redrawing in
  Android's WebView. Let it end, or stop it when it's not needed.

### 5. Douze Points animations

Televote points play them too, one country at a time: [televote-animation.md](./televote-animation.md).

Three variants, controlled by `ThemeSpecifics.douzePointsAnimationMode`:

- `'parallelograms'`: original overlay with moving parallelograms.
- `'heartsGrid'`: hearts grid animation (default).
- `'year2013'`: the 2013 broadcast's ice shatter, from a spec (§10), for custom themes only (there's no 2013 theme): the row turns to ice and forms again at its new place (`reorder: 'during'`).
- `'year2016'`: the 2016 broadcast's white flash and magenta glitter, from a spec (§10), the 2016 theme's default since 2026-11-29 (with its last points over the flag, §11); a row the 12 moves leaves behind a second flash and comes back behind a third at its new place (`reorder: 'during'`, since 2026-12-24).
- `'year2017'`: the 2017 broadcast's red fill, from a spec (§10), the 2017 theme's default since 2026-11-29 (with its last points over the flag, §11).
- `'year2018'`: the 2018 broadcast's glittering yellow fill, from a spec (§10), the 2018 theme's default since 2026-11-29 (with its last points over the flag, §11).
- `'year2019'`: the 2019 broadcast's glowing cream sweep, from a spec (§10), the 2019 theme's default since 2026-11-29 (with its last points over the flag, §11).
- `'year2021'`: the 2021 broadcast's pop-out row, from a spec (§10), the 2021 theme's default since 2026-11-22 (with a flipping board, so the raised row flies to its place).
- `'year2022'`: the 2022 broadcast animation, played from a spec (§10). `DouzePointsAnimation` renders nothing for spec modes; `DouzeRowOverlay` plays them instead.
- `'year2023'`: the 2023 broadcast's circles and flashing words, from a spec (§10), the 2023 theme's default since 2026-11-22. The parallelograms stay as they were (JESC 2026 and custom themes use them, with their block colours).
- `'year2024'`: the 2024 broadcast's colour wipe, from a spec (§10), the 2024 theme's default.
- `'year2026'`: the 2026 broadcast's gold sweep, from a spec (§10), the 2026 theme's default.

#### 5.1. Selection and rendering

Component: `src/components/countryItem/DouzePointsAnimation.tsx`

- Reads `douzePointsAnimationMode` from `useThemeSpecifics()` unless a `douzePointsAnimationModeOverride` prop is provided (used in theme previews).
- Normalizes the mode:
  - If resolved mode is not a known key, falls back to `DEFAULT_THEME_SPECIFICS.douzePointsAnimationMode` (currently `'heartsGrid'`).
- Variant map:
  - `parallelograms` → `LegacyParallelogramsAnimation`
  - `heartsGrid` → `HeartsGridAnimation`
- Container positioning:
  - heartsGrid mirrors the row's own layout instead of hard-coded offsets: the caller passes its `flagClassName` (from `useFlagClassName`), its `nameClassName` and a ref to its name `<h4>`. The overlay renders an invisible flag-sized spacer (so the hearts start exactly at the flag's right edge), then the name with the same classes, and copies the row name's width (so truncation matches in the rounded layout, where the overlay also spans the points). The overlay name therefore sits pixel-on-pixel over the row's name for every flag shape, breakpoint, two-column layout and theme preview. Don't reintroduce per-shape offsets: they drifted out of sync with `useFlagClassName`, and the preview read `roundedCountryContainer` from the active theme instead of the previewed one.
- Trigger condition:
  - In normal runtime:
    - Only renders if the `pointsSystem` entry has `showDouzePoints` and `value === pointsAmount`.
  - In theme preview (`isThemePreview`):
    - Always treats the click as Douze Points (bypassing pointsSystem gating).

Hearts grid details:

- Uses `ResizeObserver` to set number of columns (`min=8`, `max=20`) based on overlay width.
- Renders 5 rows (3 visible, 1 above, 1 below) for full fill effect.
- Grows columns right-to-left, then shrinks left-to-right, with:
  - `HEARTS_GROW_COLUMN_DURATION_SECONDS`
  - `HEARTS_SHRINK_COLUMN_DURATION_SECONDS`
  - `HEARTS_GROW_STAGGER_SPAN_SECONDS`
  - `HEARTS_SHRINK_STAGGER_SPAN_SECONDS`
  - `HEARTS_REVERSE_DELAY_SECONDS`
- Uses `HeartIcon` with `fill-countryItem-douzePointsBg` by default or a solid color derived from `countryItem.douzePointsBg` via `extractSolidColorFromColorValue` and `toOpaqueColorValue`.
- Country name:
  - Fades in early in the timeline, fades out around shrink phase start, uses `text-countryItem-douzePointsText` and different font size for preview vs full scoreboard.

#### 5.2. Legacy parallelogram logic and hearts

`useAnimatePoints` (in `src/hooks/useAnimatePoints.ts`):

- Responsible for:
  - Douze Points **parallelogram** animation timeline (old variant).
  - Last-points slide-in/out animation.
- For Douze Points:
  - Now gated by `douzePointsAnimationMode`:
    - If mode is **not** `'parallelograms'`, it returns early (no parallelogram animation).
  - In theme preview:
    - Uses `douzePointsAnimationModeOverride` to force the decision for the compact preview UI.

---

### 6. Douze Points animation hook (`useDouzePointsAnimation`)

File: `src/components/countryItem/hooks/useDouzePointsAnimation.ts`

Purpose:

- Controls when to render the Douze Points overlay for a given country.

Inputs:

- `isDouzePoints: boolean`
- `countryCode: string`
- `initialPoints: number | null`
- `ignoreBoardTeleportDelay: boolean` (preview-only path)

Runtime behavior (normal scoreboard):

- Reads from `scoreboardStore`:
  - `hideDouzePointsAnimation`
  - `isBoardTeleportAnimationRunning`
- Reads `boardAnimationMode` via `useThemeSpecifics()`.
- If `boardAnimationMode === 'teleport'` and teleport animation is running:
  - Defers Douze Points until teleport finishes.
- Once allowed:
  - Sets `shouldRender = true`, saves `animationPoints`.
  - Starts timer (`ANIMATION_DURATION`) that calls `hideDouzePointsAnimation(countryCode)` to clear the overlay.
- On non-Douze states (`isDouzePoints === false`) while `shouldRender` is true:
  - Sets a shorter timer to turn off and clear `animationPoints`: half of `ANIMATION_DURATION`, or the spec's whole duration when that is longer. When the row doesn't move, the next jury clears the 12 at once, and 1.5 s cut the longer specs short (2024's tail, 2026's exit).

Preview behavior (`ignoreBoardTeleportDelay = true`):

- Bypasses store and timers entirely:
  - `shouldRender` mirrors `isDouzePoints`.
  - `points` mirrors `initialPoints` when active.
  - No cooldown between runs; the preview can be re-triggered immediately after each animation.

This makes the preview UX responsive while keeping the main scoreboard sequence intact.

---

### 7. Points count-up animation

Component: `src/components/countryItem/PointsSection.tsx`

- Uses `countup.js` to animate changes in the main points display.
- Reads:
  - `winnerCountry` and `isLastSimulationAnimationFinished` from `scoreboardStore`.
  - `usePointsCountUpAnimation` from `useThemeSpecifics()`, with optional override prop `usePointsCountUpAnimationOverride` (used in theme preview).
- Logic:
  - `shouldDisableAnimation` is `true` if:
    - `usePointsCountUpAnimation` is `false`, or
    - `winnerCountry` exists **and** `isLastSimulationAnimationFinished` is `true`.
  - When disabled: `duration: 0` (instant updates).
  - Otherwise: `duration: 1` second.
- Handles a number of edge cases:
  - NQ label (no animation).
  - Same-value updates (skip CountUp to avoid jitter).

---

### 8. Theme previews and defaults

#### 8.1. Theme list preview (`ThemeListItem`)

File: `src/components/setup/widgets-section/custom-themes/ThemeListItem.tsx`

- Computes `cssVars` via `getCssVarsForCustomTheme(theme)`.
- Resolves animation- and shape-related specifics via:
  - `resolveThemeSpecificsForCustomTheme(theme)`
- Passes resolved values into `ThemeCardPreview` as its look:
  - `uppercaseEntryName`
  - `pointsContainerShape`
  - `flagShape`
  - `isJuryPointsPanelRounded`
  - `juryActivePointsUnderline`
  - `usePointsCountUpAnimation`
  - `douzePointsAnimationMode`

This ensures preview and applied behavior match, even for old themes where fields may be missing or partially nested.

#### 8.2. The theme editor

The editor, its preview and what it saves are in [theme-editor.md](theme-editor.md). It opens a theme through `resolveThemeSpecificsForCustomTheme` and sends only what differs from `resolveThemeSpecificsForBaseThemeYear`, with `null` to unset a field on update. Theme cards draw three rows of the same preview (`ThemeCardPreview`).

---

### 9. Things to keep in mind when extending

- **Always go through `ThemeSpecifics` and resolvers**:
  - If you add a new visual/animation field:
    - Add it to `ThemeSpecifics`.
    - Extend `DEFAULT_THEME_SPECIFICS`.
    - Make sure `sanitizeThemeSpecifics` and resolvers handle it correctly.
    - Add it to the theme editor (theme-editor.md §8).
- **Avoid reading raw `customTheme` fields directly in UI**:
  - Prefer `useThemeSpecifics()` or `resolveThemeSpecificsForCustomTheme`.
- **Preview vs runtime**:
  - Preview often needs to bypass global store logic (timers, teleport delays) and use local state directly.
  - We use flags like `ignoreBoardTeleportDelay` and override props to achieve this:
    - `douzePointsAnimationModeOverride`
    - `usePointsCountUpAnimationOverride`
    - `isThemePreview`
- **Defaults should be consistent**:
  - The same default values should be:
    - In `DEFAULT_THEME_SPECIFICS`
    - Honored by resolvers
    - Used by the theme editor (`draft/payload.ts`) when deciding what to save/unset

If you follow these patterns, adding new theme-specific visual behaviors (e.g. new Douze Points styles, additional board animations, or extra decorations) will integrate cleanly with both custom themes and default themes.


---

### 10. Spec-driven douze animations (`src/douze/`)

Year animations recreated from broadcast footage are data, not components: a `DouzeAnimationSpec` (`model.ts`) is a list of layers placed against the row's parts, each with keyframes on one shared clock. The format is meant to be what a remix form, and later an editor, edits. The first one is `specs/year2022.ts` (the 2022 theme's default); `specs/year2026.ts` (the 2026 theme's) is the second: a gold sweep over the name strip and on into the 12 box (the total on square rows), a hold, and the same sweep back. `specs/year2024.ts` (the 2024 theme's) is one `rect`: a gradient band 3.3 row widths long (yellow, magenta, yellow, with soft ends, the colour changes blended in linear light through `color-mix(in srgb-linear, …)` stops) that slides through the whole row with a constant deceleration, plus a `text` caption. `specs/year2023.ts` (the 2023 theme's) grows three circles (magenta, blue, yellow) out of the row's bottom-left corner, each a `rect` with `radius: 50%` sized in row widths across and row heights down (a circle on the broadcast's row) whose `scale` and `y` keyframes are generated every 20 ms from one fitted curve (the centre rises as it grows, so the front straightens into the 2023 slant); the yellow stays with "12 POINTS" on it (`revealX` from the same curve), then giant words ("12 POINTS" and the country's name, `text` layers with `size` and `align`) cut in and out on broadcast frames (`steps(1, end)` opacity), over the yellow and, once it cuts away, over the row. `specs/year2017.ts` (the 2017 theme's) is the simplest: as the app's own 12 box lands over the flag (§11), red fills the row from the flag's edge to its end (its course measured frame by frame on two clips), holds, and drains back the way it came before the row climbs (`reorder: 'after'`); on pill rows it fills the strip only. `specs/year2018.ts` (the 2018 theme's) is the same shape with more on it: a copy lights the 12 box yellow as it lands, the yellow sweeps behind a dark smear (the edge's own course 20 ms early, so it is as wide as the edge is fast) and a soft light riding the edge, the name comes in navy 0.46 row heights to the right and drifts back into place, and a `glitter` canvas twinkles over the yellow (under the copies, so text stays clean) while two more scatter cyan sparkles on the rows above and below. Keyframes that share a layer share their times, so each eased stretch moves one thing: a keyframe in the middle of one bends the other's course (each property is filled in linearly between the keyframes that set it). `specs/year2016.ts` (the 2016 theme's): a copy lights the 12 box magenta, then a white flash (a `rect` with a soft tail, moved with `x` placements in three fitted stretches: slowly across the box, fast across the row, off its end) runs over everything, and the row's deeper magenta (`shade`) and fine pink `glitter` are revealed up to its leading edge, the same stretches as `revealX`. When the 12 moves the row (`reorder: 'during'`, `when`, as 2013), the same flash runs again 1.32 s later and takes the row away behind it (a `part` layer and the magenta's copies shown between two edges, `revealX` and `revealLeftX`), leaving only the box's copy and a trail of glitter thickest toward the row's end; the board moves it at 2.77 s while it's gone, and a third flash (3.57 s, the broadcast's time) brings it back at its new place, where the magenta holds and drains as on a row that stays (5.4 s in all; a row that stays is done by 2.2 s). All three flashes run on the same measured course. `specs/year2019.ts` (the 2019 theme's): a cream copy of the card slaps down over the 12 box (from bigger and tilted), a white light with a soft front sweeps the row (a row-long band riding the edge with `x`) with a glow riding it past the row's top and bottom, hiding the name, then gives way to cream with dark text, and the row keeps a warm halo. Its course is sampled every 20 ms from the fitted curve, as placements a `share` of the way from the flag's edge `toward` the row's end, so the light's fade sits on the course's own keyframes. `specs/year2021.ts` (the 2021 theme's) moves the row itself: a `part` layer zooms it toward the camera about a point far below and right of it (transform-origin `170% 460%`, fitted on the broadcast's pop) and settles it a quarter of a row height up and to the left, and a `slabSides` canvas draws the slab's sides between where the row rests and where it is, in the flag's first two colours; the board flies it to its place while raised (`moveAtMs`) and it lands.

`specs/year2013.ts` (custom themes only) was the first that knows whether the 12 moves the row (2016 is the second). A white glint crosses the 12 box, ice bursts from the row's left end and sweeps to its end (an `iceShards` canvas over a soft `rect` band whose bright end rides the measured course, sampled every 20 ms), and on a row that moves the row goes with it: a `part` layer wipes it away behind the ice (`revealX`, `revealFrom: 'right'`) and fades what's left, the board moves it while it's hidden (`reorder: 'during'`, `moveAtMs` 1.95 s), and it fades in under a second ice pass at its new place, where the glint crosses the box again. A row that keeps its place (the leader, or one that passes no one) only has the ice pass over it. The ice always starts at the row's left end, where the broadcast's box sits (over the flag); the glints play on the 12 box wherever the theme puts it.

**Boxes.** A layer's `box` is shares of an anchor's box plus row heights; its `left` (a position in the row: row widths or a part's edge) moves only its left edge, so a box can run from one part to another (the 2017 fill, from the flag's edge to the row's end; without a flag, from the row's start).

**Anchors.** Layers are placed against `data-douze-anchor` parts: `row` (the main container in `CountryItemBase`), `strip` (its content div: the flag and name's background; on rounded rows a strip whose round end lies over the total, on square rows the whole row under the points), `flag`, `name` (`CountryItem`, `ThemePreviewCountryItemUI`), `lastPoints` and `total` (`PointsSection`, both layouts). Boxes are shares of the anchor's box plus lengths in row heights (`…Rh`), so one spec fits every breakpoint, the two-column board and the zoomed column layout. Anchors are measured to the fraction of a pixel (`rectWithin` in `anchors.ts`): on screen with the browser's own `getBoundingClientRect` (the column layout patches the rows' own to divide by the zoom, for FLIP: see simulation-column-layout.md), divided by the board's CSS zoom (`currentCSSZoom`), and without the translations of the part and its parents, so a part mid-entrance counts where it comes to rest. Layout offsets round every step to whole pixels, which put copies laid over the row (the 2026 name over the gold) a pixel or two off on small screens. Keep these attributes on any new row variant that should play spec animations.

**Keyframes.** Each property is its own track: a keyframe that leaves a property out gets it interpolated in time between the nearest keyframes that set it, and before the first / after the last it holds (`fillKeyframes`). So give every layer an explicit `opacity` where it should start hidden, or it holds its first defined value back to t = 0. `x` is a move in row widths or a placement against a part (`{ on, at, align, offset, offsetRh }`: the layer's `align` edge on the part's `at` edge, plus row widths and row heights; the 2026 round edge rests 0.6 row heights past the row's end, so its corners clear the row's on narrow phone rows too). Placements are resolved to distances first, so one track can mix them with numbers and still interpolate. A placement with `toward` (another part's edge) and `share` sits that share of the way between the two edges: a course sampled along a curve stays between the same parts on any row. Example: the 2022 beam's path ends "tip on the 12 box", wherever the theme puts it.

**Layers.**
- `rect`: a CSS background and shadow.
- `effect`: SVG generated at the layer's size in `effects.ts` (torn bar, arc, ring, star, rays, strands, spear-shaped beam, cross lines). Seeded, so deterministic.
- `clone`: a copy of a row part taken at the start. `hideSource` hides the real part until the end, which is how the 2022 12 box slides in. `glitch` tears it with an SVG displacement filter.
- `text`: a line of text centred in its box, set in the type of a row part (`font`: its computed face, size, weight, spacing and case, `typeStyleOf` in `anchors.ts`), so it reads as part of the row on any theme and custom font. `text: 'points'` is the points just given in the app's language ("12 points", `simulation.douzePoints`), which `DouzeRowOverlay` passes to the player as `pointsLabel` (the lab passes "12 points"); without it the layer isn't drawn. The 2024 "12 POINTS" rises from under the row and rides out ahead of the band's tail. `text: 'name'` is the country's name as the row shows it (`shownTextOf` the name part: a phone row's short code, not its screen-reader copy); a row without one doesn't draw it. `size` sets the font size in row heights instead of the part's (letter and word spacing scale with it, `resizeType`), and `align` (`left` / `centre` / `right`) places the line in its box, so a word too long for the row overflows to one side and `clipTo` cuts it: the 2023 words two to three row heights tall.
- `part`: moves one of the row's real parts (`part: 'row'`), not a copy: its keyframes' transform and opacity play on the part itself (a Web Animation on the element, with the layer's `origin` as its transform-origin), so everything in it stays live: the app's own 12 box entrance, the total's count-up, the name. Its `box` is the part's own; clips, cuts and filters don't apply. The animation is cancelled when the run ends or is torn down, so the part is as it was. The player cancels its own part animations before measuring the row again (a flag loading mid-run re-measures, and the lifted row would count as the row's place). 2021 lifts the whole row. A `revealX` on a part layer clips the real part (2013 wipes the row away): the clip's other sides are a row height out, so what the row draws past its box (a 12 box taller than the row, a shadow) is cut only by the moving edge, and the edge at rest sits a row height left of the row.
- `canvas`: drawn every frame by a painter in `painters.ts` from the shared clock, for effects whose shape changes over time. `waveFlow` is the 2022 mesh: a lattice of waves flowing right at a set speed, pinched through a point that rides the beam and then sits on the 12 box. Its `pinch` and window come from keyframes (linear), and lines are erased softly around the pinch so they vanish into whatever white covers it. It is drawn at the zoomed size in the column layout. `glitter` scatters seeded soft dots over its canvas (`glitterDots`: so many per square row height, 30–100 % of a size in row heights) that twinkle on their own phase (`twinkle`); each colour's dot is a tinted sprite drawn once, and the layer's opacity is its rise and fall (speed rescales `twinkleMs`). `slabSides` and `slabLines` follow a `part` layer (`follow`: its id): the painter samples that layer's keyframes as its Web Animation plays them (`transformSampler` in `timeline.ts`: each keyframe's CSS ease, `easingFunction`, and placements resolved up front; 2021's are generated every 20 ms and linear) and draws between the part's resting box (the slab's back) and its transformed box (the face). The sides are convex hulls of the two boxes' outline parts a lift up and to the left uncovers (`slabChains`: the right edge from the top-right corner's middle, the bottom edge to the bottom-left corner's middle, corner arcs included, so a pill row is a pill-shaped slab): the whole region in `colors[0]` (the bottom side), the right side over it in `colors[1]`, then the face is erased from the canvas (`destination-out`), so the sides never cover the row. `slabLines` draws thin lines across the bottom side at shares of the face's width with a slant, in `colors[0]` turned lighter on a dark side and darker on a light one (`slabLineColor`, the broadcast's). `iceShards` is the 2013 ice: seeded crystal shards, flat facets and thin splinters stamped from soft sprites drawn once per colour (`shardSprite`), that light up and grow as the band's front passes them, are brightest just behind it and fade at its tail (`iceLight`); the front and tail are the layer's `windowRight` / `windowLeft` (shares of the canvas, past 0..1 to run off it). Facets and light splinters add up (`lighter`), so the ice glows where they cross, and the crevices are cut out of it (`destination-out`); the layer is blended `plus-lighter` onto the row. Its tints come from three colours (ice, light, deep) plus the ice turned toward lavender and green (`iceTints`), and each shard shimmers on its own phase (speed rescales `shimmerMs`).

**Layer options.**
- `layout: 'rounded' | 'square'` draws a layer only on rows of that layout (the row's `data-douze-layout`, from `CountryItemBase`'s `useInlineContentLayout`). The two stack their parts differently: on pill rows the strip lies over the total and the 12 box, on square rows the 12 box sits between the strip and the total, over the strip. 2026 gilds the 12 box on pill rows and the total on square ones, where a gold 12 box would run into the gold strip.
- `clipTo: 'row'` clips a layer to the row in its shape: the clip wrapper takes the row's computed `border-radius`, so on rounded themes (the 2026 pill rows) nothing shows square corners past the pill's ends. Everything that sits inside the row is clipped: flag glitch copies, sweeps, waves, spear, wash, flash. Only soft glows (bloom, star, rays, spear glow) reach outside it. A `rect` with `radius: 'anchor'` takes its anchor's radius, so the halo is a pill on pill rows. A layer clipped to another part (2026: the strip) is clipped by the row too, as the row clips its content: the strip's left end is the pill's round end, which shows round flags and small rectangles leave uncovered.
- With `clipTo`, `windowLeft` / `windowRight` keyframes animate a clip window that stays put while the layer moves through it. The 2022 waves flow under an edge that sweeps after them.
- `revealX` keyframes reveal a layer up to an edge that is a position in the row (row widths or a placement, like `pinch`), not a share of the layer. The clip is set in the row's frame (its full height, from its left edge), so layers on the same track are cut along one line whatever their boxes: the 2026 gold and the copy of the name over it. `revealEdge: 'round'` gives the edge a half circle the row's height across (the 2026 strip's end). Insets aren't clamped, so the edge stays in step on every layer. `revealLeftX` (with `revealFrom` left, the default) adds a second edge, the window's left one: the layer shows between the two, so one track brings a part in behind one sweep and takes it away behind the next (2016's row and its magenta leave behind the second flash and come back behind the third). Without it the window starts at the row's left edge.
- `clipPath` is a static CSS clip-path (layers with `reveal` / `revealX` animate their own). The 2026 halo cuts a notch on its left at the row's height, so its shadow doesn't lighten the 12 box's left part.
- `filter` is a static CSS filter. `brightness(0) invert(1)` on a clone gives a white silhouette in the part's own shape.
- `paint` on a clone repaints the copy: `fill` its background and its SVG shapes, `text` all its text (`paintCopy`, set as important, so a custom theme's transparent points, `!bg-transparent`, still turn gold instead of leaving ink text on the page). The 2026 12 box (or total) is a gold copy over the real one, and the name over the gold takes `--douze-ink`. Copies keep their part's text while they play (`mirrorText`): a total copied at the award is still counting up. A copy takes its part's computed font size and line height, and a copied name carries `data-douze-name`, so host rules that restyle the board's names (`[data-entry-name]`: the phone's two-line names and short codes in styles.css) style it too; without them the 2026 name sat lower than the row's on two-column phone boards. Where a layer meets an opaque part edge to edge, draw the part again over it rather than cutting it out: a cut leaves a light seam (2026 draws the flag over its gold).
- `cutBy` (with `clipTo`) cuts out of the layer whatever those row parts draw over the copied part (`buildCutMask`: each part's own box, with its corner radii, plus the filled shapes of its SVGs). A part's box is cut whatever its background: a custom theme's transparent points still hold their text, which a layer passing under them must not hide, so the row's own colour shows there instead (square rows with transparent points keep the 12 box in the row's colour under the 2026 gold). Reading the background colour to decide went wrong: `rgb(128, 0, 0)` parsed as clear, so a dark red or yellow total lost its curved edge over the 12 box copies. Only parts that paint over the copied part (a clone's source, else the `clipTo` part) count, by paint order (`drawsOver` in `anchors.ts`: z-index levels under the closest common ancestor, then tree order). One spec fits both layouts that way: on rounded rows the strip lies over the total and the 12 box, on square rows the total and the box lie over the strip. Covers are measured on screen at the start, without their own translation, so a part mid-entrance (the 12 box's GSAP slide) is cut where it comes to rest. The mask is measured on screen, divided by the board's zoom, and set on the static clip wrapper. Without it the 2022 12 box copies come out square: on the board the total's curved edge (its `RoundedTriangle`) covers the box's right end. With it, the box slides out from under the total and the white flash keeps both curved edges, whatever box shape the theme uses.
- **Copies of the 12 box** always need `cutBy: ['total']`: the total's curved edge lies over the box, and without the cut the copy ends in a straight line (a test in `registry.test.ts` checks every spec). A repainted copy is cut one screen pixel inside the total, so no line of the box's own colour shows between them.
- **Edges the layers share with the row.** Browsers put every animated layer on whole screen pixels by itself, so on a zoomed board or preview a layer exactly as big as the row can end a pixel short, and a line of the row's colours shows. The player makes up for it, specs do nothing: clipped `rect` layers, and a backing behind copies (`copyBacking`), reach a screen pixel past the clip on the sides they share with it (`bleedPastClip`); the clip cuts them where the row ends. Safari also ends such a clip early on the right, so there its sides go on whole pixels (`clipRectsOf`).
- `aroundFlag` (with `clipTo`) and `at: 'fill'` are for colour that fills the row beside the flag (2016–2019). A flag that fills the row's height keeps the fill at its right edge. A small rectangle or a round flag leaves the row showing round it (`flagLeavesGap`), so there `{ on: 'flag', at: 'fill' }` is the row's left edge, and `aroundFlag` cuts the flag, with a 12 box over it, out of the layer (0.6 px smaller than it is, so no line shows between). Before, the fill stopped at the small flag's edge and left the row's own colour round it. A cut, not a copy of the flag on top: the 2017 box folds away mid-animation and must stay live. In the lab, try each flag shape on square and pill rows, with the 12 box over the flag and beside the total.
- `blend` sets mix-blend-mode.
- `heavy` layers are left out on low-performance and reduced-motion devices (`useIsLowPerfDevice`).
- `when: 'moves' | 'stays'` draws a layer only when the 12 moves the row to a new place, or only when the row keeps its place. The board knows as the 12 lands: `useBoardAnimations` returns `pendingMoveCodes` (rows whose place in the order shown isn't their place in the new one), `Board` passes `douzeMoves` to a row with a 12, and `DouzeRowOverlay` reads it once at mount (`rowMoves` on the player; once the board has moved the row, the flag is false). Previews without a board (the theme editor, the lab unless "Row moves" is ticked) play `stays`. Only a `reorder: 'during'` spec uses it (`registry.test.ts`).
- A spec's `raise` gives the row's whole item (the player's positioned parent) `z-index: 40` while it plays: the 2021 face reaches over the row above, and on a flipping board the raised row flies over the rows it passes (later items paint over earlier ones otherwise, and the 2026 strip is z-21).

Colours go through `var(--douze-<key>)`. With `paletteFrom: 'flag'` (the 2022 spec), `c1`, `c2`, `c3` and `glow` come from the row's flag (`flagPalette.ts`), as in the broadcast: bar = first colour, second sweep = second, ring = third, and a two-colour flag reuses the first (a spec's `twoColorFlagC3: 'second'` reuses the second instead: the 2023 blue words sit on the c1 fill and would vanish into it). With `paletteFrom: 'theme'` (a custom theme's choice, below) they come from the row's theme colours (`themePalette.ts`, read from the `--twc-countryItem-*` variables, so overrides and the editor's preview count): by default the 12 box, the douze colour and the name text; a spec's `themeColors` sets another order (2026: the douze colour first, so the gold is the theme's douze colour; 2023: the douze colour, its text colour and the parallelograms' first block, the 2023 theme's yellow, magenta and blue). The douze ones among them (`douzePointsBg`, `douzePointsText`, `douzePointsBlock1`) are edited under the animation in the theme editor while theme colours are chosen. Either way `paletteFromColors` fills the keys, and the spec's fixed `palette` is the fallback. It also derives keys from c1: `glow` (a pale tint), `sheen` and `shade` (a richer lighter and darker band, for a metallic fill; greys stay grey) and `ink` (black or white, whichever contrasts more: text on a c1 fill). The 2026 spec uses only these: one colour and what's mixed from it.
- The flag image on the row is sampled at 96×64. Blends on stripe edges are dropped, and saturated colours count from 3 % of the flag (Korea's red and blue), whites and greys from 7 %.
- Order: colours in reading order (top to bottom, then left to right), then neutrals, lightest first. So Serbia is red, blue, white, and Germany is red, gold, then black.
- A flag's very dark colours are lifted, never the theme's: those are picked by hand and play as they are (navy once came out as a pale violet). Lifted means below a relative luminance of 0.12, or the spec's `liftBelow` (2021 keeps the flags' own blues, as the broadcast's sides are, and lifts only near-black below 0.03). Results are cached per image.
- A flag the canvas can't read (another origin without CORS) keeps the spec's `palette`, and a flag still loading is read once it loads. That covers most custom entries' flags: presets and uploads come from the CDN, links from anywhere, and in the apps even country flags are absolute URLs.
- **A custom entry's own colours** (`BaseCountry.colors`, 1–3 `#rrggbb`, main first; `src/data/countries/entryColors.ts`) take the flag's place wherever its colours are read: `CountryItem` looks them up by code in `customCountries` (`useEntryColors`: line-up and stage copies made before an edit don't carry them) and passes `entryColors` to `DouzeRowOverlay` → `DouzeSpecPlayer` (used instead of sampling the flag when `paletteFrom` is `'flag'`) and to `DouzePointsAnimation` → `useRowFlagColors` (the hearts' bands and the parallelograms' blocks). They go through `paletteFromColors` like a flag's, so very dark ones are lifted too. The winner confetti's Flag colours use them as they are (`useConfettiColors`). They're picked in the custom entry editor (`EntryColorsField`: "From the flag" stores nothing; "Custom" starts from the colours read from the chosen flag, via the website's image proxy or the CDN's CORS, `loadFlagImageColors`), saved with the entry (backend `custom-entries/dto/entry-colors.ts`) and in contests' `customEntriesUsed`, so shared contests play with them.

**Player.** `DouzeSpecPlayer` renders an empty layer at the top-left of its positioned parent, next to the row rather than inside it: the row container clips, and the rays and halo reach past it. Every layer runs one Web Animation over the whole duration (`timeline.ts`). Canvas painters read that animation's `currentTime` on each frame. So `heldAtMs` freezes everything at any moment. Only transform, opacity and clip-path animate. Copies of row parts drop GSAP's in-flight inline styles (`cloneRowPart`), or the 12's label would be copied at opacity 0.

**Motion.** Broadcast animations of this kind never stop moving until they end. In the 2022 one, the waves keep flowing right and drain into the 12 box while their trailing edge sweeps after them, and the wash arrives from the left. Holding a layer in place and fading it out reads as a slow-down. When rebuilding a year, check the second half in the lab at 50 ms steps (strip step, from, to).

**Every 12 plays.** `useDouzePointsAnimation` returns a `runId` that grows with each new 12, and `CountryItem` / `ThemePreviewCountryItemUI` key the overlay (and the hearts) by it. A new 12 is the flag going up, or the country's total changing while the flag is still up: a whole jury vote given at once can set the flag again before it was cleared. Without the key, a country given 12 again before its previous overlay unmounted kept the finished one and showed nothing.

**Board timing.** A spec with `reorder: 'after'` (2022, 2024) plays where the row is and the row climbs afterwards: `useDouzePointsAnimation` doesn't wait for the teleport, and `useBoardAnimations` waits `getDouzeMoveDelayMs` (duration + 150 ms) instead of 1000 ms before moving. A spec with `reorder: 'before'` (2026) keeps the board's own order, as the hearts do: on a teleporting board (the default, and the 2026 theme) the row teleports 1 s after the 12 and the animation plays at its new place once the teleport ends; on a flipping board it plays at once and the row flips 1 s in, under it (the overlay is in the item's root, so it moves with the row). So a `before` spec holds its middle long enough for a flip (2026: the gold holds until about 2 s). A `before` spec's `moveAtMs` sets when a flipping board moves instead of 1 s (`getDouzeMoveDelayMs(mode, options, boardAnimationMode)`; Board passes its mode, and speed rescales it like the keyframes): the 2021 row lifts, holds, and the flip (about 500 ms) starts at 1.7 s, as the broadcast's move, so it lands at its new place at 2.3 s and the spec's landing plays there. A teleporting board keeps its 1 s and plays the whole animation at the new place. The overlay stays mounted until the spec has played out even when the 12 is cleared sooner (`useDouzePointsAnimation`, §6). Sound and the `douzeBloom` haptic fire when `DouzeRowOverlay` mounts. A spec with `reorder: 'during'` (2013, 2016) starts at once too (`doesDouzeStartBeforeMove`), and the board moves the row at its `moveAtMs` whichever board mode (`getDouzeMoveDelayMs`), while the spec has it hidden: on a flipping board the hidden row slides with the others, on a teleporting board its fade out and back in (1.95–2.91 s) happen while it's invisible, and the spec's second pass starts once the fade-in is mostly over (2.6 s). 2016 moves the row at 2.77 s, so its third flash (3.57 s) starts 200 ms into the eased fade-in, when the row is mostly back; on a flipping board the box waits about 250 ms at its new place.

**Custom themes.** Any custom theme can pick a spec mode: the editor lists every mode in `DOUZE_POINTS_ANIMATION_MODES` as tiles, newest first, each a still of the animation (`custom-themes/animations/douzeStills.ts`), and the backend accepts it (`THEME_DOUZE_POINTS_ANIMATION_MODES` in `douze-points-backend/src/themes/theme-douze-modes.ts`, kept in sync with `DOUZE_POINTS_ANIMATION_MODES`). The douze colours (background, text, the parallelograms' blocks) are edited with the animation, not in the Colors table. A theme saved with a mode an older app bundle doesn't know falls back to the hearts there (`sanitizeThemeSpecifics` drops unknown modes). Adding a mode means adding it in both lists, and deploying the backend first.

**Its options (`options.ts`).** A custom theme can change its douze animation, whichever of the three it uses: the editor's Animations section shows its options under the tiles (`DouzeOptionsPanel`). The choices are a small diff over an animation built by hand, so every combination still looks finished. What each animation offers is its `DouzeOptionsSupport` (`getDouzeOptionsSupport(mode)` in `registry.ts`): a spec's comes from its `parts`, `paletteFrom` and tagged layers, the hand-written hearts' and parallelograms' from a small table there.
- **Colors:** the animation's own first (2022: flag colours; 2026: the broadcast gold, "Original"; hearts and parallelograms: the theme's douze colours), then the others it offers. The custom swatches are as many as the spec's layers use (`customColors` in the support: the highest `c1`–`c3` referenced; 2026 has one), and the hint that the others are in Colors shows only when the theme colours used include the 12 box or the name colour (`themeColorsHint`). The theme's douze colours are edited right there (`themeColors` in the support: `countryItem.douzePoints*` overrides, shown while they're in use: not the hearts' or blocks' colour once flag colours replace it, not a colour whose part is off, and for a spec only its douze ones, with theme colours chosen: the douze colour for 2022, 2024 and 2026, also the text and block 1 colours for 2023). Every colour in the section, overrides and custom colours alike, opens the editor's colour picker in the section's place (`ColorEditor`); options store custom and veil colours as `#rrggbb`. 2022 also offers theme colours and three custom colours (glow is a tint of the first, and picked colours are not lifted). Hearts and parallelograms offer flag colours: the row's flag read with `useRowFlagColors`, the hearts in bands across the row in the flag's reading order, the parallelograms' two sweeping blocks in its first two colours.
- **Speed:** a slider from 0.5× to 2× (steps of 0.05). On a spec it rescales every keyframe, the duration and the painters' flow speed, so the player, the board's move delay (`getDouzeMoveDelayMs(mode, options)`) and the lab follow the returned spec. The hearts' CSS times and the parallelograms' GSAP tweens are multiplied by `douzeDurationScale(options)` (1 / speed). So are the overlay's timers in `useDouzePointsAnimation` and the editor preview's, and a presentation that pauses after animated points pauses that much longer when the animation is slower.
- **Parts:** a spec's layers carry a `group`, and the spec lists them as `parts` in the editor's order. Hearts have `name` (the country name over the hearts), parallelograms `blocks` and `label` (the blocks stay mounted but hidden, since useAnimatePoints' tweens need them). Labels are under `widgets.themes.editor.animations.parts`. A switched-off part's layers are left out; layers without a group always play (the 2022 box slide takes over the real box).
- **Glow and veil strength** (specs with `intensity`-tagged layers): 0–100 %. They multiply the opacity of layers tagged `intensity: 'glow'` or `'wash'` (the veil's controls hide while its part is off). The spec's peaks are already at full opacity, so there is no "more".
- **Veil colour** (a spec whose palette has `veil` and whose veil fills use `var(--douze-veil)`): the 2022 white wash in any colour.
- **Hearts over the flag** (`coverFlag`, hearts only, off by default): the hearts start at the flag's edge because the overlay lays out an invisible copy of the flag first. With the option on, that copy moves inside the hearts' box, so the hearts span the whole row (the row clips them) and the overlay name stays on the row's name. The parallelograms already span the row.

They're stored on the theme as `douzeOptions` (`{ colors?, custom?, speed?, off?, glow?, wash?, veil?, coverFlag? }`, defaults left out, null when everything is a default). `sanitizeDouzeOptions` (frontend) and `normalizeDouzeOptions` (backend, `theme-douze-options.ts`) keep the same rules: unknown keys dropped, numbers clamped, part ids only checked for shape, so new animations and parts need no backend change. The editor keeps whatever was chosen while switching animations, but saves and plays only what the chosen one offers (`restrictDouzeOptions`); the hand-written animations read the theme's options through `useThemeSpecifics` (the editor preview passes its own as overrides). `getDouzeSpec(mode, options)` applies them to a spec (`withDouzeOptions`, memoised per spec and options). Every change replays the 12 on the preview (350 ms after the last change), once: `DouzeRowOverlay` plays the spec it was mounted with, so the preview's overlay, which stays mounted a few seconds after its run, doesn't restart the moment the options change (it did, then played again with the replay). They count as content in both fingerprints (only when set, so older themes keep theirs) and as real customization for remix linking. Older app bundles ignore the field and play the animation as built. The lab has the same controls.

**Dev lab.** `/dev/douze-lab` (dev builds only) plays a spec on a themed preview row, holds it at any moment (slider, ±1 frame), lays out a strip of held frames and plays a local reference video next to it at the same time. Its pickers try a custom theme's look over the base theme's: flag shape, pill or square rows, the points' shape (triangle, square, transparent) and the total's colour. `scripts/douze-frames.mjs` cuts the matching frames out of a clip (`ref`) and puts each strip frame next to its reference (`compare`, from a full-page screenshot and the rows' `data-lab-t` boxes).

**Adding an animation.** Follow the `add-douze-animation` skill (`.claude/skills/add-douze-animation/SKILL.md`): footage, frame reading, a breakdown with the owner's answers, the spec, lab comparison, the board, then shipping (labels, the year's `themeSpecifics`, the backend list). `registry.test.ts` checks every registered spec: id and mode, keyframes inside the duration, colours defined, windows and cuts clipped, `parts` matching the layers' groups, and labels (modes and parts) in every language. The editor's list is `DOUZE_POINTS_ANIMATION_MODES`, in its order: by the year of the show each animation recreates (the year in its label; `registry.test.ts` checks it), so a new one goes in at its year.


---

The list of lower points and the results so far (docs/results-so-far.md) take
their entrance from the 12 points animation too
(`src/lowerPoints/entrances.ts`, docs/lower-points-list.md §5). A new mode
plays the 2023 wipe there until it has its own.

The intro before each vote has a field of its own, `voteIntroLook`
(docs/vote-intro.md §2): changing the 12 points animation doesn't change it.

### 11. Last points over the flag, and rows holding points

The ESC 2016–2019 boards show the points a row was just given in a box **over its flag**, not beside the total, and light up every row holding the current jury's points.

**Where the box goes.** `ThemeSpecifics.lastPointsPosition`:
- `'total'` (the default): the box beside the total (`PointsSection`).
- `'flag'` (2016, 2018, 2019): the box over the flag.
- `'flagFlip'` (2017): over the flag, then it folds down to its bottom edge about a second after landing (`scaleY` from the bottom), uncovering the flag again.

`resolveLastPointsPosition` (`themeSpecifics.ts`) returns `'total'` for pill rows (`roundedCountryContainer`, which keep a column for the box beside the total) and for rows without a flag. The editor's "Last points position" select (Visuals) shows only where the choice applies (`canShowLastPointsOverFlag`).

**How it's drawn.**
- `FlagWithLastPoints` wraps the flag. The box takes the flag's own classes (`useFlagClassName`: size, margin, shape), so it covers a round or small flag exactly.
- The phone board's tall rows resize flags in CSS (`--sim-flag-w`, height 100 %, `styles.css`). The box carries `data-douze-flag` so the same rule sizes it, and the wrapper stretches to the row's height (`self-stretch`) with the box centred in it (`inset-y-0 my-auto`): sized by its classes alone, it left part of the bigger flag uncovered.
- While the box covers the flag, `useAnimatePoints` trims the flag a pixel inside it (`clip-path: inset(1px)`, set once the box lands and undone as it folds or fades). The two share their edges, and the flag showed through the box's anti-aliased edge as a thin line.
- The box is always filled, even with a transparent points shape, so the flag never shows through the number.
- It carries `data-douze-anchor="lastPoints"`, so douze specs find the 12 box wherever it is. The specs were built against the box beside the total, so check one in the lab before pairing it with the box over the flag.
- The 2016–2019 specs work with the box in either place (a custom theme can move it beside the total; the lab's "12 box" picker switches it). The 2016, 2018 and 2019 fills aren't cut by the box beside the total (`cutBy: ['lastPoints']` left a seam between the fill and the box's copy), and the copy is clipped to the row (`clipTo: 'row'`), as that box's curved edge is taller than the row. 2017 has no copy of the box, so its fill keeps the cut and the box keeps its own look. On pill rows, where the row's box runs on past the 12 column's round end, 2019's halo is a separate layer from the row's left edge to the 12 box's right edge, in the pill's shape.
- `PointsSection` then gets `showLastPoints={false}`, and the total sits alone on the right.
- `useAnimatePoints` takes `lastPointsAnimation` (`lastPointsAnimationFor(position, rounded, pointsShape)`):
  - beside a see-through total (`pointsContainerShape: 'transparent'`) the box fades in where it stands (`in-place`): the usual slide starts under the total, and was seen crossing its number;
  - over the flag, the box drops in from above (the row clips the drop) and fades out;
  - the broadcasts fly it in from a points bank under the board, which the app doesn't have.
- Board rows (`CountryItem`) and the editor's preview row (`ThemePreviewCountryItemUI`) both use it.
- The field is stored on custom themes like `pointsContainerShape`:
  - backend `THEME_LAST_POINTS_POSITIONS` in `douze-points-backend/src/themes/theme-last-points.ts`, kept in sync with `LAST_POINTS_POSITIONS`;
  - it counts in both fingerprints only when set.
- Older app bundles ignore it and show the box beside the total.

**Rows holding points.**
- During jury voting, a row whose `lastReceivedPoints` isn't null takes the `countryItem.juryReceived*` colours:
  - `useItemState`: `juryReceivedBg` / `juryReceivedText` for the row;
  - `useCountryItemColors`: `juryReceivedPointsBg` / `juryReceivedPointsText` for its total.
- Every other built-in theme repeats its plain jury colours there, so nothing changes on them (a test checks it).
- 2016 and 2019 use gradients, read off the broadcasts, painted inline through `getSpecialBackgroundStyle` like `juryBg`. The preview row now paints a base theme's gradient too, not only an override's.
- Their totals take the gradient's end colour, so the total box disappears into the row as it does on the broadcast.
- The four keys are the "Got points" line of the editor's Colors table.

### 12. Rows without gaps

On the 2011–2014 broadcasts the scoreboard's rows touch. `ThemeSpecifics.rowsTogether` does that on straight rows. Off by default, and no built-in theme has it on.

**Ask `areRowsTogether`** (`themeSpecifics.ts`), never the field: a theme that has rounded rows too has pills. The editor offers both as one choice, so this only happens with a theme made elsewhere.

**How it's drawn.** `rowShapeClass(specifics)` (`src/theme/rowsTogether.ts`) gives a container of `CountryItemBase` rows its class: `rounded-design`, `rows-together` or none. `.rows-together` in `styles.css` is the whole look:
- The row and its place number (`data-place-number`) lose their margin, shadow and rounded corners.
- A line under each, over the flag and the points: the row's own text colour at 22% (`currentcolor`), so it's light on dark rows and dark on light ones. It's a border: a 1px box comes out uneven under the board's zoom. At `z-index: 21` it's over the points and under the 12 points animations.
- No line under a column's last row. The board fills its grid row by row, so CSS finds them by the column count; a list that fills column by column marks them with `data-column-end` (`isColumnEnd`).
- `data-outlined` (the row getting its televote, a split screen's candidate) lifts a row over its neighbours, or they would cut its outline.

**Distances.** Columns stand 10px apart with place numbers and 4px without, 7px and 4px on phones. Closer, a total is right beside the next column's place ("78 14"). The numbers are in `styles.css` and in `togetherColumnGap`, which the fits use.

**Where.** The board, Pick qualifiers' board, the screens in the board's place (each `fit.ts` takes `together` and `columnGap`), share images and the Graphics board look (`boardRowsOf`: not with a line of songs under each row), the theme editor and theme cards. How the board uses the room: [simulation-column-layout.md](./simulation-column-layout.md) §4. Setup, History, Trivia and the final televote reveal don't change.

**On custom themes** it's stored like `lastPointsPosition`, and counts in both fingerprints when it's set, `false` too: that undoes a base theme's own. Graphics designs keep a copy of their theme, field by field (`toCustomThemeSnapshot`): a new option has to be added there. Older apps ignore it and show the gaps.
