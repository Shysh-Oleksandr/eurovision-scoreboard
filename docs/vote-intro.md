# The intro before each vote

On air every jury's vote opens with a title card: the country's name in its
flag's colours. "Intro before each vote" does the same for about two seconds,
in the board's place. It's on in presentations by default since 2026-12-28, on
every theme.

Code: `src/voteIntro/` (settings, pace, colours, sequence, the looks) and
`src/components/simulation/columnLayout/VoteIntro.tsx` (the screen). It shares
`src/boardScreens/` with the list of lower points and the results so far.
Spec, grilling log and the broadcast clips: `.scratch/voting-country/`; mock:
`.impeccable/mocks/vote-intro.html`.

Voters can be jurors, so it's never "each country" in the interface. A
spokesperson with a name or photo isn't part of it.

## 1. When it plays

A voter who gives its jury's points and later its televote (docs/televote-by-
country.md) has two; the second says "Televote" under the name
(`isSecondRound`).

It's the first step of a voter's vote, the first voter included, and only
while that voter has given nothing (`votingPointsIndex` 0).

| `settings.voteIntro` | Presentations | Random's whole vote |
|---|---|---|
| `off` | no | no |
| `presentations` (default) | yes | no |
| `random` | yes | yes |

With Random the name was already on the button, so there it's a choice. Never
for Random's next value, a tapped country, All juries, All at once or a Quick
result, and never without a board to stand in for (`hasBoardScreen`: the
classic layout, the JESC 2024 reveal, Pick qualifiers). It doesn't depend on
"Jury points".

## 2. Which look

`pickVoteIntroLook`: the look picked in Settings (`settings.voteIntroLook`),
unless that's `theme`; then the theme's `themeSpecifics.voteIntroLook`: `heart`
for Eurovision 2026, `bands` for every other theme. A custom theme starts from
its base theme's and can have its own (theme editor → Animations), stored as
`voteIntroLook` on the theme (backend `theme-vote-intro.ts`). It's a field of
its own, not tied to the 12 points animation. Both settings sync; a value this
version doesn't know means the default.

- **`bands`** (ESC 2023): a ring in the flag's colours grows from the top left
  and wipes the board away, the name shrinks to its size inside it, a second
  ring rises from below and at the end sweeps over everything. The name goes
  under it and the list, or the board, comes out behind it.
- **`heart`** (ESC 2026): the board fades, the flag grows in a white heart,
  thin hearts in its colours spread and are gone before the name is read. At
  the end the heart grows past the screen over what follows.

## 3. The sequence (`store.ts`)

1. **Open** (`openVoteIntro`): takes the board (`takeBoard`), one light haptic.
   The theme's `voteIntro` sound follows the store (docs/sound-library.md
   §4). The timer runs to the look's `exitMs`.
2. **End** (`finish`): by itself, or on a tap, Space or Random
   (`skipVoteIntro`). `intro` goes to null with `outcome: 'done'`, and `onEnd`
   gives the turn back: with a list to follow at once, so it opens under the
   look on its way out; else after `BOARD_BACK_MS`, with the board back.
3. The look plays its way out on its own; `VoteIntro` unmounts it.

`cancelVoteIntro` takes it away with nothing following (`outcome: 'dropped'`,
a short fade): Pause, Undo, a presentation starting, the board leaving. It
plays again with the next step. (The list stays up on Pause because there's
something to read; this only hides the board.)

`introduced` says that this voter has had theirs; `watchVote` resets it when
the vote changes, so an undo back to the start of a vote brings it again.
Nothing is given, saved or put in the undo history.

**The window, the sheet and the stripe** keep the last voter until the intro
starts (`useAwaitsVoteIntro` in `useShownVoter`), or they'd give the next one
away. Only in presentations: with Random people need to see who's next.

**Order:** the 12, a new leader (docs/vote-popups.md), the results so far, the
intro, the list.

**Pace** (`timings.ts`): 2 s, down to 1.2 s with the speed slider, never
longer.

## 4. The screen

- **Two parts.** What's drawn is a fixed layer behind the whole simulation and
  in front of the theme's background: `z-index: -1` inside `.dp-sim`, which is
  isolated only while the intro is up (`data-vote-intro`). So the bands run to
  the edges of the screen, under the header and the controls. A transparent
  screen over the board's place takes the tap: the rows under it are disabled
  buttons, which would swallow it.
- **The name** (`createName`): the scoreboard's font, in capitals when the
  theme writes names so, at the biggest size that fits; on two lines when
  that's clearly bigger. Never cut, never a code. The bands rest clear of it.
- **Colours** (`colors.ts`): a custom entry's picked ones; else the flag's
  three largest (the confetti's `loadFlagColors`: by area, so San Marino is
  white and light blue, not its emblem's brown), real colours before white and
  white before black. Black stays black. Jurors and flags that can't be read
  get the theme's. Read while the voter before still gives points.
- **The heart:** the 2026 white hearts, else the flag or a juror's picture cut
  to one, else the initials.
- **The clock** (`scenes/play.ts`): a scene is a paused GSAP timeline, set to
  the time on the wall every frame. GSAP's own clock slows down after a long
  frame, so on a slow phone the scene fell behind the show and left before the
  name had come in.
- **The board** is faded and masked by hand (inline styles, `clear()` removes
  them), inside its zoomed box: mask positions are in the element's own px.
- **What moves is on a canvas** (`scenes/canvas.ts`): the bands, the ripples and
  the big names (`paintName` writes them as the page lays them out). As an SVG
  and page text they were drawn in tiles, every frame again, and on a sharp
  screen at 120 Hz with a busy theme some weren't ready: bands and letters were
  cut off along straight lines (2026-12-28). A canvas shows a frame whole or not
  at all. CSS masks only go on small parts (the number, the song: `createPart`)
  and on the board, and stay on until the scene is cleared.
- **A canvas can fail.** When the browser can't give it its memory, Firefox
  throws on every call, and from a layout effect that took the whole page down
  (2026-12-29). `begin()` catches it, and `paint.ctx` is null from then on, so
  read it after `begin()`. Bands then shows the name as page text. Every canvas
  gives its memory back in `clear()` (`release`), the name's shadow too.
- **Reduced motion:** the look at rest (`STILL_AT`), fading in and out.

## 5. Adding a look

1. Its name in `VOTE_INTRO_LOOKS` (`looks.ts`) and in the backend's
   `THEME_VOTE_INTRO_LOOKS`. The backend goes out first: it refuses a theme
   with a look it doesn't know. Older apps play the base theme's.
2. `exitMs` and `totalMs` in `LOOK_TIMES`. Keep about 2 s: it plays for every
   voter.
3. A `BuildScene` in `scenes/`: draw into `stage.layer`, what moves on its
   canvas (`createPaint`), keep the name clear,
   fade or wipe `stage.board`, uncover `stage.getNext()` on the way out, and
   leave nothing behind in `clear()`. It must also work with no board (the
   preview) and with one to three colours.

   The flag parade plays the same looks (docs/flag-parade.md §4), so it also
   has to:
   - draw `stage.card` (the number, the artist and the song: `createNumber`,
     `createSong`) and keep clear of all of the words;
   - with `stage.previous`, take that card's place instead of the board's,
     telling it how far in it is (`giveWay`), and answer `giveWay` itself;
   - come from the other side when `stage.mirrored`;
   - stand still at any moment just before `exitMs`, for as long as it's held.
4. Its label: `simulation.voteIntro.looks.<name>` in nine languages.
5. The theme it belongs to: `voteIntroLook` in `themes.ts`.

Settings, the theme editor (with a still at `STILL_AT`, `IntroPicture`) and both
previews pick it up from the list.

## 6. Preview

`PreviewButton` plays a look once over Settings or the theme editor, on the
theme's background, with the voter whose turn it is or the host country
(`VoteIntroPreview`, loaded when pressed). It closes by itself, on a tap, with
Escape or the back button.

## 7. Tests

`store.test.ts` (the sequence on the real store with fake timers: each setting
with each "Jury points" option, skip, Pause, Undo, what takes it away, the
window) and `voteIntro.test.ts` (which look, colours, name lines).
