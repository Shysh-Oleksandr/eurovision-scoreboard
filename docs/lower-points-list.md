# The list of lower points ("List first")

At Eurovision a country's 1–10 points come up as a list, and only then does
the spokesperson give the 12. "List first" does the same: a voter's lower
points take the board's place for a few seconds, land on the board, and the 12
follows. It's the default since 2026-12-28, on every theme.

Code: `src/lowerPoints/` (what it shows, its pace, its sequence, its size, its
entrances) and `src/components/simulation/columnLayout/LowerPointsList.tsx`
(the screen). The intro before each vote (docs/vote-intro.md) comes right before the list,
which opens under it. The results so far (docs/results-so-far.md) stand in the same
place; what both need is in `src/boardScreens/` (one screen at a time, watching
the vote, the pausable timer, the pace) and `columnLayout/boardScreen.ts` (the
place, the entrance, the fade out). Spec, grilling log and references:
`.scratch/lower-points-reveal/`; mock: `.impeccable/mocks/lower-points-list.html`.

## 1. When it shows

The list is the voter's **first group of points**: every value before the
first special one (`showDouzePoints`, the 12). It's the group "Grouped" gives,
from the same helper (`state/scoreboard/juryPointsGroup.ts`).
`buildLowerPointsList` (`rows.ts`, pure) returns its rows, or null when:

- the vote has already started (the rest goes straight to the board);
- fewer than `MIN_LIST_ROWS` (3) values come before the special one;
- the stage's jury announces all at once, or nobody gives a ballot (a televote
  country by country does: docs/televote-by-country.md).

With no special value, the list is the whole vote. Several points for one
entry add up to one row ("Points to the same entry more than once", the ten
single points of 1957–1974): France 4, Denmark 3. The rows are counted after
that, so ten points for two entries go straight to the board.

`readList` (`store.ts`) adds what depends on the app: no list while picking
qualifiers, while another stage is viewed, or without a screen to show it
(`hasBoardScreen`, set by `BoardStage`). The classic layout and the JESC 2024
reveal have no screen, so there "List first" gives the points grouped.

It never shows for a country tapped on the board, for Random's next value, for
All juries or for a Quick result.

## 2. The sequence (`store.ts`)

1. **Open** (`openLowerPointsList`): the board fades out, the rows come in, the
   points strip lights the value after the list (`list.nextIndex`). The theme's
   points sound and the haptic play here, once.
2. **Close** (`closeLowerPointsList`): by itself after the entrance and a
   pause, or at once on a tap, Space or Random (`skipLowerPointsList`).
   `givePredefinedJuryPointsGrouped({ silent: true })` gives the points.
3. **Landed:** the board is back in its old order for `landedMs`
   (`getLandingDelayMs`, read by `useBoardAnimations` as the points land), then
   the rows move, flipping or teleporting.
4. **The 12:** in a presentation it's the next step. After Random's whole vote
   it comes by itself (`giveTheRestAfter`), 2 s after the rows move, so one
   press stays one vote.

**Nothing is given while the list is up.** It lives in its own store
(`useLowerPointsListStore`), not in the scoreboard's: it's never saved, never
in the undo history, and gone after a reload. `watchVote` compares whose
vote it is and how far it is on every scoreboard change, and cancels the list,
or the coming 12, when that changes: undo, restart, leaving, loading, All
juries, a country tapped. A new action that changes the vote needs nothing.

Undo while the list is up only takes it away (`useSimulationActions`).

## 3. Presentations and pace

`usePresentationLoop` opens the list, stops its own timer, and goes on when the
list has ended (`endedCount`). Pause keeps the list on screen
(`pauseLowerPointsList`); Present carries on from there; a tap closes it.

`timings.ts`: nine rows in 2.5 s and a pause of 2.5 s with Random and at the
default speed. The pause follows the speed slider, never under 1 s; at faster
speeds the rows come in faster too, down to about 1.2 s.

## 4. Size (`fit.ts`)

`fitLowerPointsList` (pure) fits the rows into the board's place: one column
of rows up to 1.45 times the board's (1.36 on phones), two columns only when
one doesn't fit at the board's own row size, smaller rows when two don't
either. On a desktop one column takes about 13 rows, on a 390px phone about 18.
Two columns on a phone show short codes.

Until the first row comes in the list is `visibility: hidden`, so nothing in
it may have a transition: `transition-all` keeps a hidden part visible until it
ends (styles.css, `.dp-board-screen`).

The rows are the board's `CountryItem` with `listRow="points"`: no place number,
the jury's colours, points that stay over the flag (2017 flips them away on
the board). They're scaled with `zoom` like the board. The board stays mounted
underneath, unseen, so its fit never runs again.

## 5. Entrances (`entrances.ts`)

An entrance belongs to a **12 points animation** (`douzePointsAnimationMode`),
so a theme, a custom one included, gets the one that goes with its 12, and
there's no setting to add or store. Modes without their own play the 2023
slanted wipe (`slantedWipe`). Reduced motion: the rows fade in together.

Entrances bring the last row in first, since the highest points are on top. The
qualifiers screen isn't a ranking, so it hands them its rows the other way
round (`useScreenEntrance`'s `from`, docs/qualifiers-screen.md).

To add one:

1. Write a `ListEntrance`: `durationMs(rowCount, speed)` for all the rows, and
   `play(rows, speed)`, which gets the row elements from the top, hides the
   ones not in yet at once, and returns `cancel`. Play it with GSAP (or a
   canvas drawn per frame), not `element.animate()`: with it a finished row
   could vanish for one frame as its animation ended. Leave a row
   alone once it's in.
   Its way out is `exit` (`RowsExit`), the entrance backwards and quicker;
   without one the wipe's plays (`getExit`): the edge covers the rows again
   from the right, 0.42 s a row. The popups during the vote use it
   (docs/vote-popups.md §3) and the results so far when they close by
   themselves (docs/results-so-far.md §3). The list doesn't: its points land on the board as
   it goes, and a longer way out would cover them.
2. Add it to `ENTRANCES` under its mode.
3. Keep nine rows near 2.5 s, whatever the broadcast took: it plays for every
   country.
4. Effects that draw (glitter, waves, hearts) run on up to nine rows at once,
   where the 12 runs on one. Give them `maxRows: DRAWN_MAX_ROWS`: the results
   so far use the same entrances with up to a whole final, and more than ten
   rows get the wipe. Check a slow phone, and give slow devices the wipe
   if they can't.

What the references show:

| Year | Order | Look |
|---|---|---|
| 2016 | 10 first, 0.2 s apart | white flash, then glitter that settles (both in `src/douze/painters.ts`) |
| 2022 | almost together | waves in the flag's colours, then the numbers slide in (`waveFlow`) |
| 2023 | 1 first, 0.3 s apart | the slanted wipe (built) |
| 2025 | 1 first, 0.3 s apart | small hearts fill the row, the flag grows from a heart (not in the engine yet) |

## 6. Settings

One setting, **Jury points** (`settings.juryPointsReveal`), shown in the
presentation options and in Settings → The show. It decides presentations and
Random's whole vote alike:

| | Presentation | Random's whole vote |
|---|---|---|
| `individual` | one value at a time | all of it at once |
| `grouped` | the lower points, then the 12 | the same, a press each |
| `list` (default) | the list, the board, the 12 | the same, in one press |

It syncs. It replaced `presentationJuryGrouping` and `useGroupedJuryPoints`
under a **new name** on purpose: every setting is stored and synced whether it
was touched or not, so an old value can't tell a default from a choice, and a
new default would have reached new users only. The old ones are still stored
for apps up to 1.4. (It was two settings for a few hours: changing one and
seeing the whole vote ignore it read as a bug.)

## 7. Tests

`lowerPoints.test.ts` (rows, size, pace) and `store.test.ts` (the sequence on
the real store with fake timers: totals against the drawn ballots, undo,
leaving, taps, presentations with pause). `state/juryPointsSettings.test.ts`
holds the defaults for devices with the old settings.
