# Winner popup

Three seconds after a show ends, the winner appears over the dimmed board: who
won what with how many points, the song, and what to do next. Redesigned
2026-12-28: the first version (a card with a glow, sparkles, a springy box and
lines fading in one by one) looked AI-made. The flag's motion was the part
worth keeping, so the flag is the whole show now. The approved mock is
`.impeccable/mocks/winner-popup.html` (its A and C were built, B wasn't).

## 1. Two styles

`settings.winnerPopupStyle`, synced, under Settings → The show → Winner,
with a Preview and Off (`showWinnerModal`):

- **`flag`, "Raised flag"** (default): a flag on a pole is swung up from under
  the screen, goes a little past upright and keeps waving. The pole is the left
  edge the name, the lines and the buttons hang from.
- **`row`, "Scoreboard row"**: the winner's row leaves its place on the board
  (which stays empty meanwhile), lands in the middle in the theme's own design,
  and the flag shoots up from behind it. The points are in the row, so the line
  under it is only "wins Eurovision 2026".

Neither has a card, a "We have a winner!" title or a count from 0: the name is
the headline and the total is already on the board.

## 2. The code

| File | What |
| --- | --- |
| `simulation/WinnerModal.tsx` | When it opens (3 s, once per winner; after the last country's televote animation), its words, its buttons, the haptic, what runs after it closes. |
| `simulation/winner/WinnerPopup.tsx` | The dialog: layers, close button, Escape, Android back, focus. Also used by the settings' preview (`over="settings"`). |
| `simulation/winner/useWinnerScene.ts` | Measures the words, places everything, plays the scene, borrows the board's row. |
| `simulation/winner/layout.ts` | `fitWinner`: where everything rests (pure, tested). |
| `simulation/winner/choreography.ts` | `raiseFlag`, `liftRow`: the scene at time `t`. |
| `simulation/winner/flagCloth.ts` | The flag as cloth on a 2D canvas. |
| `simulation/winner/WinnerRow.tsx` | `CountryItem` as the finished board draws it. |
| `simulation/hooks/useEventLabel.ts` | "Eurovision 2023" and what a what-if changed, shared with the results panel. |

## 3. Motion

Every moving part is a function of the time since the popup opened
(`swing` is a damped swing: it passes its place once and settles), so any frame
can be drawn on its own. Styles are set on the elements, not through React: the
cloth is redrawn every frame.

- **The cloth** cuts the flag's image into 2-device-pixel strips, moves them
  along a wave and lights them by its slope. It's a 2D canvas on purpose: it
  can draw uploaded flags from another origin, which WebGL refuses. The image is
  cropped to 3:2, as on the board. `lag` makes the free end trail behind the
  moving pole.
- **Reduced motion**: the settled picture (`SETTLED_MS`) fades in, nothing
  moves.
- **Weak devices** (`useIsLowPerfDevice`): drawn at 1× and the flag stops
  waving once the entrance is over.
- The flag's image is requested as soon as the winner is known. The popup waits
  at most 0.8 s more for it, then plays without it.
- The board's row is hidden with `opacity`, not `visibility`: the points box
  has a transition on everything and would stay half a second longer. It comes
  back as the popup starts to close.

## 4. Layers

Scrim 150, **confetti 160** (`ConfettiShower`), winner 170: the confetti falls
between the dimmed board and the winner, and behind every modal (1000 and up).
The settings' preview sits at 1100. The brand mark is at 155, over the scrim
and under the confetti (`brand-mark.md` §5).

## 5. Fitting

The words are measured first and never shrink for the flag: the flag gives way
(down to 132px wide). A phone on its side puts the words beside the flag. A
name of more than 18 letters is set smaller; in the `row` style the row shrinks
to 68% before the name is cut, as on the board. When a half-width button's
label is long (Greek "Start over", "Back to Eurovision 2027"), those buttons
drop their icons on phones.

## 6. Buttons

Start over and Next year; Watch it anyway first after a Quick result
(quick-result.md); Make it a season when offered; in a season's national final
Start over, Back to and Next: (seasons.md §8). A tap outside the words, the
close button, Escape and Android's back only close. The popup fades for 280 ms
before an action runs, and a second tap in that time does nothing.
