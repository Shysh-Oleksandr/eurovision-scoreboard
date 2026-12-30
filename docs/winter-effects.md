# Winter effects

Snow that belongs to the room: it falls in front of every screen, settles
only on the edges that face up, and takes its shade from the theme. Code in
`src/components/effects/snow/`. The proposal and its mock (the real app with
the snow drawn on top) are in `.impeccable/mocks/winter-effects.html`.

## 1. The setting and the season

`settings.winterEffects` is `'auto' | 'on' | 'off'` (Settings → Effects &
motion → Winter effects, a segmented control). It replaced the
`enableWinterEffects` switch. Unless it's `off`, two switches show under it,
for people who like one part and not the other: **Falling snow**
(`winterSnowfall`, with the intensity slider under it) and **Snow on panels
and buttons** (`winterSnowCaps`). `useSnowfallShown()` and
`useSnowCapsShown()` combine each with the mode and the date.

- **`auto`** shows the snow from **1 December until the end of February**
  (`isWinterSeason`, the device's own calendar), **`on`/`off`** always.
- **New installs start on `auto`.** Settings saved before the modes existed
  keep their choice: `enableWinterEffects: true` → `on`, `false` → `off`
  (`resolveWinterEffectsMode`, applied in `generalStore`'s persist `merge` and
  in `applyUserPreferences` for accounts saved by an older build). So every
  existing user with the old switch off stays off until they act on the
  toast below.
- **Synced** to the account (`SYNCED_SETTINGS_KEYS`): `winterEffects`,
  `winterSnowfall`, `winterSnowCaps` and `snowFallIntensity`. The backend stores the settings section as a blob, so
  the new key needed no backend change. An app build from before the modes
  still writes `enableWinterEffects`; the new client reads it when
  `winterEffects` is missing.
- `useWinterEffects()` is the one check (mode plus today's date). Everything
  below renders nothing when it's false.

**The once-a-winter toast** (`WinterSeasonToast`, mounted in `Main`): on the
first visit from 1 December, 4 s after load, once per winter and device
(`settings.winterToastSeason` holds the winter's December year; not synced).

| Mode | Toast | Action |
| --- | --- | --- |
| `off` | "Winter effects are back until spring." | Turn on → `auto` (stops again in spring; both parts back on if both were off) |
| `auto`, a part on | "Snow is falling until spring." | Turn off → `off` |
| `auto`, both parts off | none | |
| `on` | none (the winter is still marked as seen) | |

The store screenshots (`scripts/store-screenshots/app.mjs`) set `off` so the
date never puts snow in them.

## 2. Snow on the edges (`SnowCap`)

Drawn, not stamped: `buildSnowCap` (`snowCapPath.ts`, pure, tested) makes SVG
paths for the host's real width: one to three drifts with gaps, lumpy tops,
rounded ends, a short overhang with a soft sag or two, following the host's
rounded corners. The seed is the surface's name (`hashSeed`), so the setup
always gets the same snow and no two surfaces share a drift. Three fills
(`.dp-snow-*` in `styles.css`): a near-white lit top, the overhang shaded
with `--prim-hue`, a soft contact shade. No outline.

`<SnowCap seed depth lip />` sits on its parent's top edge (the parent must be
positioned), measures it with a `ResizeObserver`, renders nothing on the
server or while winter effects are off, is `aria-hidden` and ignores the
pointer, and carries `dp-fit-ignore` so `useFitStep` layouts don't count it
as an overflow.

**Where snow settles.** Only edges that face up, so it never repeats:

- **Modal tops** (`Modal` → `ModalSnowCap`): a see-through twin of the box in
  the overlay, measured from the box's layout and running the same scale and
  fade, so the box keeps `overflow-hidden` and its rounded clipping. The
  seed is `snowSeed`, else `ariaLabelledBy`, else the modal's place in the
  tree (`useId`). No snow when the box is within 12px of the top (full-screen
  phone modals have no top edge).
- **The button that moves the show forward**, one per screen, via
  `Button`'s `snowCap` prop: the setup's Start and Go to the draw, Start
  <stage>, Present (column and phone sheet), Continue to <stage> (results
  and qualifiers panels, the classic layout's qualification popup and its
  continue). A short drift over 30–60% of the top, none under 96px wide. Not
  on Save, Cancel, Close, Settings or any other button.
- **The spokesperson column** (`SimulationColumnLayout`): `.dp-sim-col`
  clips sideways only (`overflow: clip visible`, for the fold) so the snow
  can rise above the panel.

**Depth builds during a show** (`snowStore.ts`): caps start at 60% depth and
reach full depth after ten minutes of a show on screen (`useSnowDepthClock`,
counting while the simulation is mounted with the setup closed and the page
visible). Memory only: a reload starts fresh. Caps redraw in 5% steps.

## 3. Falling snow (`SnowfallAnimation`, `snowfall.ts`)

`SnowfallAnimation` is a static import in `Main`; the drawing code
(`snowfall.ts`) loads with `import()` only when the snow starts. Off under
reduced motion and while the graphics editor is open.

Two full-screen canvases portalled into `<body>`, one animation loop:

| Canvas | z-index | Bands |
| --- | --- | --- |
| back | 99, under every modal's backdrop (modals start at 100) | far (many small, slow, dim) and middle (the body) |
| near | 1250, above every modal and the winner confetti, below the offline strip (1500), sheets, menus and toasts | a few large soft-edged flakes |

Within a band size, speed and brightness go together. Each flake sways on its
own slow phase; the wind target turns every few seconds and flakes ease
toward it. Intensity (1–10, `intensityLevels`) works as two dials: 1–7 add
flakes and make them a little bigger at the same calm speed (59 flakes at 1,
376 at 7 on a 1440 × 900 screen; 7 is what 10 was before 2026-11-25), and
8–10 turn it into a blizzard: 814 flakes at 10, falling about twice as fast
and leaning with a stronger wind. Settings saved on the old scale move onto
the new one once (`rescaleOldSnowfallIntensity`: old 10 → 7, old 5 → 4), in
the persist `merge` and in `applyUserPreferences`, so everyone keeps the snow
they chose. Counts follow the screen area, with at least 6 near flakes on a
phone. Hard flakes are batched into one fill per alpha step; near flakes are
one soft sprite. Canvas resolution is capped at 2× DPR.

**30 fps in the Android app** (`ANDROID_APP_FPS`, `startSnowfall`'s `maxFps`):
Android's WebView puts the whole screen together again for every frame, however
small the change. On a Realme 10 the snow took 28% fewer CPU cycles at 30 fps
than at 60. The loop sleeps on a timer between frames: asking for a frame and
skipping it still wakes the WebView. The flakes fall as fast as ever.

**A new leader pushes through the snow.** When a country that just received
points takes first place (`getClimbHapticCue(...).lead`, only while the
current stage is voted on, `isBoardMoveHapticAllowed`), `useBoardAnimations`
reads its row and the top row before the rows move and calls `sweepSnow`
(`snowSweep.ts`, a relay that is a no-op while no snow falls). Flakes on the
path are carried along with the row, those beside it pushed aside; the push
fades in about a second (`sweepPushes`, tested).

## 4. Rules

- The snow is the decoration; the interface stays as it is. No snowflake
  icons or emoji, frosted-glass panels, icy blue glows, sparkles or holiday
  banners.
- New snow goes on an edge that faces up, through `SnowCap`, never as an
  image. Adding it to another button means it's that screen's
  show-forward action.
- A new full-screen layer between z-index 99 and 1250 sits between the two
  snow canvases: check which side of the near snow it belongs on.
