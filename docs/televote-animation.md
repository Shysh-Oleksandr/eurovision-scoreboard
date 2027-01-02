# The animation for televote points

When a country gets its televote points, its row plays the theme's 12 points
animation. On by default since 2027-01-02, on every theme. Fans asked for it
(R7: #464, #467, #421).

Code: `src/televoteAnimation/` (`timings.ts`: how long, pure; `store.ts`: who
plays, until when, what takes it away). The animations themselves are the 12's
(docs/theme-animations-and-specifics.md §5–10). Spec and grilling log:
`.scratch/televote-animation/`.

## 1. When it plays

`giveTelevotePoints` starts it (`startTelevoteAnimation`), right **before** the
store gets the points, so whatever watches the scoreboard for the next screen
already knows how long to wait.

| Case | Plays |
|---|---|
| Random, a presentation, typed points, a tap in "Lowest televote" | yes |
| 0 points, the setting off | no |
| All countries, Quick result | no: they don't go through that action |
| The last country in the final reveal (`fromFinalReveal`) | no: the reveal is its animation |
| The last country with the reveal off or skipped | yes, on the board |
| The classic layout | yes, it has the same rows |

A televote given country by country (docs/televote-by-country.md) has no totals:
its 12s are the jury vote's, with the 12's own flag, sound and haptic.

It's only a view in a store of its own: never saved, never in the undo history,
gone after a reload. It looks at the scoreboard while something plays and drops
a country whose points are gone (undo, restart, leaving, loading), or all of
them when another stage is on the board. A new action that changes the vote
needs nothing.

`showDouzePointsAnimation` stays the jury's 12 alone. Don't set it for the
televote: the popups, the held jury and a presentation's pause read it.

## 2. The row (`CountryItem`)

- `isUp` is for a televote what the 12's flag is for a 12. It goes up later
  where a teleporting board moves the row first (hearts, 2026), by time, and
  the row takes it down after three seconds (`hideTelevoteAnimation`).
- `isTelevote` on the overlays: any number plays, not just a 12 of the points
  system, and without the 12's sound and haptic. Animations with words say the
  number ("285 points").
- The points box stays until the animation is over (`useVotingFinished`'s
  `holdMs`): 2013 and 2016 draw on it past the usual three seconds.
- Rows outside the board (`listRow`) show the same countries and never play.

## 3. The board (`useBoardAnimations`, `isTelevotePlaying`)

It waits before it moves the row as after a 12 (`getDouzeMoveDelayMs`), also
for the stage's last country.

**Points given quickly:** the next points make the waiting move at once
(`pendingTelevoteMoveRef`), and the place numbers with it (`pendingPlacesRef`).
Every award used to start the wait over, which is fine with half a second but
not with two or three: nobody would have moved until the typing stopped. Points
that move nobody leave the wait alone. An undo during the wait cancels the move.

The animations don't stop each other: several rows can play at once.

## 4. Presentations

- With "Pause after animated points" on, a step is the time the animation and
  the move need (`getTelevoteAnimationLeftMs`) plus half a second in which the
  next country is lit, or the slider's pause if that's longer. Not the 12's
  fixed 4.5 or 6 s: it's every step. Off: the slider's pause.
- The next country waits (`useHoldsNextCountry`): no row is lit and the window
  keeps the country that's playing (`useShownVoter`). Only while presenting. By
  hand the window says whose points are typed, so it goes on at once.

`getTelevoteTimings` on a teleporting board, for a row that moves: 2022 2.7 s,
2024 3.35 s, 2026 4.55 s, 2016 5.4 s, hearts 5.95 s. A row that keeps its place
only takes the animation, and the 2013 and 2016 ones are shorter there (`when`
layers).

## 5. What waits for it

Each waits for the longer of its own time and `getTelevoteAnimationLeftMs()`:

- the final reveal (`Simulation.tsx`);
- "Who can still win?" (`openAfterMove`);
- the qualifiers screen (`openAfterTheBoard`);
- the winner popup (`WinnerModal`). The confetti, the winner's sound and the
  haptic wait through `celebrationOpen`.

A new screen that follows televote points has to ask it too.

## 6. Sound

The theme's televote sound, never its 12's. A total of exactly 12 used to be
silent: it was taken for a jury's 12, whose animation brings its own sound.

## 7. The setting

`settings.animateTelevotePoints`, "Animate televote points", in Settings → The
show → Televote. It syncs.

## 8. Tests

`store.test.ts` (the table in §1, undo, presentations, the screens that wait,
on the real store), `timings.test.ts`, and `useBoardAnimations.test.ts` (points
given quickly). Tests of other screens' own waits turn the setting off.
