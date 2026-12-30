# The brand mark on the scoreboard

The app's heart and "DouzePoints.app" on the scoreboard, so whoever watches a
stream, a screen share or a recording can see which app it is. It's painted
and written once when a contest's first show opens, then stands still.

Code: `src/brandMark/`. Decisions: `.scratch/brand-mark/`; mock:
`.impeccable/mocks/brand-mark.html`. Not to be mixed up with the contest's own
logo (`contest-logo.md`), and share images have their own `BrandingElement`.

| File | What |
| --- | --- |
| `BrandMark.tsx` | Draws it: size, with ".app", without, or the heart alone; `entrance` as it mounts. |
| `timing.ts` | The animation as a function of time. Pure, tested. |
| `shapes.generated.ts` | The ribbons, the mic, the letters and the pen's line through each. |
| `fit.ts`, `useHeaderBrandMark.tsx` | What fits in the simulation's header, and the element for it. |
| `store.ts` | Whether a contest has just opened; whether the winner popup has the mark. |
| `WinnerBrandMark.tsx` | The mark while the winner popup is up. |

## 1. The shapes

Everything is SVG outlines: no font loads, and it looks the same in every
theme and language. Its colours never follow the theme. Only the board's
header adds a soft shadow, like the title's.

`yarn gen:brand-mark` (`scripts/brand-mark/`) writes `shapes.generated.ts`
from the app icon's SVG and `letters.json`, the name's outlines in Neulis
Cursive Bold. For each ribbon and letter it finds the line along its middle
and fails when a stroke along it would leave more than 2% uncovered.

**Another font:** `letters.py <font file>` (its header lists what to install)
writes a new `letters.json`; `strokes.mjs` says in which order a hand writes
each letter and needs adjusting. Then `yarn gen:brand-mark`, and check
`NAME_SCALE` and `NAME_GAP` in `BrandMark.tsx`.

The mic stands behind the front ribbon and is clipped along that ribbon's
middle (`MIC_CLIP`).

## 2. The animation

2.2 s: the gold lobes, the pink ribbons, the mic rising, the front ribbon from
left to right, and from it straight into the D. Each shape sits behind a mask
that a thick stroke along its line uncovers (`stroke-dashoffset`). Frames are
set on the elements, not through React. Once it's done the masks go and only
plain shapes are left. 0.9 s later it fades to `restOpacity` (80% on the
board).

Reduced motion: it fades in.

`entrance` counts as it mounts. To play it again, change the `key`.

## 3. When it animates

Once per contest, in its first show. `noteShowStart()` (`startEvent`,
`startRealShow`) counts an opening; `expectRestart()` (`triggerRestartEvent`)
makes the start that follows not count. The header's mark is keyed by the
opening and asks `playsOpening` as it mounts: an opening nobody has seen, the
first stage, no points yet.

So the next stage, Restart, a reload, a saved contest opened partway and going
in and out of the minimal view all just show it. On phones, which only have it
in the minimal view, it still plays when that view is opened before the first
points, and fades in after them.

## 4. In the header

- **Desktop:** left of the buttons. In the minimal view, at the board's right
  edge (`BoardBox.right`), or the page's when a narrow board leaves no room;
  the title stays centred.
- **Phones:** only in the minimal view. The title moves to the left while the
  mark is there.
- **A phone on its side:** as on desktop, 28px.

`fitMark` decides: heart and name, the heart alone, or nothing. The title's
width on one line comes first, so the mark never shortens or wraps it. It's
measured again when the row, the buttons, the title's text or the fonts
change.

The classic layout doesn't have it.

## 5. The winner popup

The header is under the popup's scrim, so `WinnerBrandMark` draws the mark at
z-index 155, between the scrim and the confetti, and the header hides its own
(`useBrandMarkStore.popup`).

- **Desktop** (`lifted`): in the header's place, at full strength. In the
  minimal view it steps left, clear of the close button. As the popup closes
  it goes back to the header's strength and place, then the header shows its
  own again.
- **Phones** (`corner`): top left over the header's title, painted and written
  again 1.3 s after the popup opens. The title is hidden meanwhile.
- **A phone on its side:** the flag is up there, so the header's mark stays
  dimmed with the board.
- Not in the settings' Preview.

`fitWinner` keeps the flag 72px from the top, clear of the mark and the close
button.

## 6. The setting

`settings.showBrandMark`, on by default, synced: Settings → Look & feel →
Show the DouzePoints logo. Off removes it from the scoreboard and the winner
popup.
