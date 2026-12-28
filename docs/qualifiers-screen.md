# The qualifiers screen

When a stage that sends entries on is over, its qualifiers come up in the
board's place and stay until the fan goes back to the board or on to the next
stage. It replaced a modal in 2026-12 that covered the board, repeated its top
ten and its Continue, and took ten seconds.

Code: `src/qualifiersScreen/` (`who.ts` who's on it, `store.ts` when,
`fit.ts` the size) and
`src/components/simulation/columnLayout/QualifiersScreen.tsx` (the screen).
What it shares with the other screens in the board's place is in
`src/boardScreens/` and `columnLayout/boardScreen.ts`. Spec and grilling log:
`.scratch/qualifiers-screen/`; mock: `.impeccable/mocks/qualifiers-screen.html`.

## 1. When it opens

By itself 3 s after the last points: the final board is seen first. Later when
rows are still teleporting, and after a last 12's animation (3.2 s, longer
when the theme slows its 12 down).

It's recognised from the stage's `isOver` going on in the same show
(`watchForTheEnd`), so no action knows about it: by hand, Random, All
countries, a presentation, a real show.

It does **not** wait for the last points to be cleared, as the results so far
do. After the end nobody clears them when the theme's rows slide: the finished
board just doesn't show them.

| Case | By itself | Button (§3) |
|---|---|---|
| `showQualificationModal` off | no | yes |
| Quick result | no: it's asked for to see the board right away | yes |
| A reload, a loaded contest | no | yes |
| JESC 2024 countdown that ends a jury-only stage, Pick qualifiers | no | no: no board to stand in for (`hasBoardScreen`) |
| Classic layout | keeps the old modal (`QualificationResultsModal`) | no |

A Quick result only says it was one once it's done
(`useQuickResultStore.watchable`), so that's asked when the screen would open.

## 2. Who is on it (`getQualifiers`)

- The stage's `qualifiedFromStageIds`, **in the running order**
  (`stage.runningOrder`; `countries` may be in another), with neither places
  nor points. It says who goes through, not how they did: the board does that.
- **One destination:** "Qualified for the Grand Final", or the stage's own
  name ("Final", "Second chance").
- **Several:** "Heat 1 qualifiers" and a heading for each, best places first,
  each in the running order. Two ranges of places to the same stage are one
  group.
- **"Show qualifier target stages" off:** "Heat 1 qualifiers", one list. The
  final is still named when everyone goes there.

An entry withdrawn while it's up (docs/withdrawals.md) goes from it.

## 3. Going back and on

- **To the board:** a tap on the screen, Space, or the button.
- **The button** in the results (`ResultsPanel`) is "View scoreboard" while
  the screen is up and "Qualifiers" on the board, which plays it again. A
  full-width button in the column; an icon in the sheet and the stripe, since
  a taller sheet would shrink the board. Pressed before the screen has come by
  itself, it opens it at once.
- **On:** Continue and Enter work from the moment the stage ends. Continue
  before the screen has come drops it (`dropDueQualifiers`).
- **Undo** takes the last points back in one press. Clearing them is a step of
  its own in some themes and only the 12's flag in others, so
  `useSimulationActions` skips every step that only took something landing off
  the board. (`getCurrentStage()` reads the live store, also when it's called
  on an older state: compare `eventStages`.)

It's only a view: never saved, never in the undo history. `watchVote` takes it
away when the stage changes.

## 4. The screen

- **Rows:** `CountryItem` with `listRow="qualifier"`: flag and name. The
  jury's colours in rounded themes (2026: white), the finished board's in
  square ones (2025: magenta), as the modal had them. When every entry has the
  same flag, the song takes its place, as on the board.
- **Size** (`fitQualifiers`): one column for as long as its rows are no smaller
  than the board's, however many there are; then the board's columns, two on a
  phone. The rows use the whole height down to the edge, the sheet or the
  stripe, up to 1.45 times the board's rows (1.36 on phones).
- **Width:** without points there's nothing to line up, so on desktop a row is
  as wide as the longest name needs, 310 to 430 of its own px. On phones, the
  screen's width.
- Two columns on a phone: names while they read well, else short codes, by the
  board's rule (`namesReadWell`).
- A resize fits it again without playing the entrance.

## 5. Entrance, sound, haptics

The theme's list entrance (docs/lower-points-list.md §5), **the first row
first**: `useScreenEntrance(…, 'top')`. No sound of its own; the theme's
"stage complete" plays 1 s after the last points. One light haptic (`snap`).

## 6. The setting

`settings.showQualificationModal`, "Show qualifiers after each stage", on by
default. The key is the modal's: whoever had turned that off keeps it off.

## 7. Tests

`who.test.ts` (who, titles, groups, sizes), `store.test.ts` (the sequence on
the real store with fake timers, both ways last points are cleared, undo, a
Quick result, a presentation, the real first semi-final of 2026) and
`ResultsPanel.qualifiers.test.tsx` (the button). To look at it: replay the
real 2026 show and press F twice.
