# The flag parade

At Eurovision every finalist is introduced before the voting. The flag parade
does the same before a final's first points: each entry on a card of its own
in the board's place, with its running order number, its name in its flag's
colours, its artist and its song. It's the first step of a presentation, on by
default since 2026-12-28, on every theme.

Code: `src/flagParade/` (the setting, who's in it and when, the pace, the
sequence) and `src/components/simulation/columnLayout/FlagParade.tsx` (the
screen). The cards are the looks of the intro before each vote
(`src/voteIntro/scenes/`, docs/vote-intro.md); it shares `src/boardScreens/`
with the other screens in the board's place. Spec and grilling log:
`.scratch/flag-parade/`; mock: `.impeccable/mocks/flag-parade.html`.

It shows entries, so it's never "countries" in the interface.

## 1. When it plays (`rules.ts`)

**By itself**, as a presentation's first step, once per start of a stage and
only before its first points (`hasNoPoints`: read from the points, since a
televote-only stage starts at the last country).

| `settings.flagParade` | Before |
|---|---|
| `off` | nothing |
| `finals` (default) | a stage that sends nobody on (`isFinalStage`) |
| `all` | every stage |

Always from 6 entries on (a superfinal's 3 to 5 were all just on screen), and
never when every entry has the same flag (`sharesOneFlag`,
docs/shared-flag.md): a national final would be the same colours 10 to 30
times. Not in a What if…: that final was usually just on screen.

**By hand:** "Play the flag parade" in the simulation's ⋯ menu until the first
points, from 2 entries, whatever the setting, the flags and the mode
(`canPlayByHand`).

Neither without a board to stand in for (`hasBoardScreen`: the classic layout,
the JESC 2024 reveal, Pick qualifiers).

## 2. The setting

"Flag parade" in Settings → The show and in the presentation options, where it
also shows before a televote-only stage. It syncs; a value this version
doesn't know means the default. Its look is the vote intro's: "Intro style",
else the theme's `voteIntroLook`.

## 3. The sequence (`store.ts`)

1. **Cards**, in the board's order at 0 points (`getParadeEntries`): the
   running order. Without one A–Z and no numbers. 1.6 s each, down to 1.2 s
   with the speed slider, which is read again for each card.
2. **`board`:** the last card uncovers the board, and everyone stands at 0 for
   1.5 s. Only while presenting: by hand, or paused, it ends with the board.
3. **The end** gives the turn back to `usePresentationLoop`: the first voter's
   intro, or the first points.

| | |
|---|---|
| A tap, Space | the next card; during the board's moment, on to the vote |
| "Skip parade", Enter, Undo | all of it |
| Pause | holds the card; a tap still goes on, to a card that's held too |
| Present | on with the next card once this one has had its time; it also takes over a parade started by hand |
| N, V, F | nothing |

`cancelFlagParade` takes it away: a changed vote (`watchVote`), an entry
withdrawn, the board leaving. Nothing is given, saved or put in the undo
history. `playedStart` says which start of a stage has had it: Restart and a
loaded contest (it brings its own voters) are others, by hand counts, and a
reload forgets it.

## 4. The cards (`FlagParade.tsx`)

- **One card over the last:** each card has a layer of its own. The new one's
  way in wipes the last one away (`previous.giveWay`) as an intro wipes the
  board, so every country arrives in its own colours and only the last card
  needs a way out. In Bands the new ring rests short of the corners, so the
  last card's rings leave by themselves meanwhile, larger and larger round the
  middle of the first one until both are off the screen. The last one goes at
  `CARD_IN_S`. Every second card is
  `mirrored`.
- **It rests** just before the look's way out (`playScene`'s `holdAt`) until
  `skipTo`. The looks' own times don't change.
- **The number** is the board's place badge (`CountryPlaceNumber`), above the
  name in Bands and before it in Heart.
- **The words** never get cut. The name goes on two lines and shrinks; the
  artist and the song are one line where they fit, else (always on phones) one
  below the other, a fifth smaller at most, then they wrap. The rings keep
  clear of all of it. The hard case is Estonia 2024.
- **Songs** by docs/entry-songs.md's rule, read as it opens. A national
  final's entries have the artist for a name, so the song stands alone.
- **A phone turned** draws the card again, at once and when the layout has
  followed (`RESIZE_SETTLE_MS`).
- **Reduced motion:** still cards that fade, at the same pace.

## 5. The controls

`useVoterInfo` has a phase of its own for it, `parade`: the window, the
sheet's line and the stripe show the entry and "7 of 26", the progress line
follows, and "Skip parade" stands in the points strip's place
(`SkipParadeButton`). No control of the first voter is mounted under it: the
televote field would take the focus.

On phones the button makes the sheet about 20px taller. The board isn't fitted
again for it: `SimulationColumnLayout` keeps the height it had
(`onFloatingHeight`).

## 6. Tests

`store.test.ts` (the sequence on the real stores with fake timers: which
stages, each way to skip, Pause, by hand, what takes it away, the window) and
the cards in `voteIntro/scenes/scenes.test.ts`. Tests that present a final and
aren't about the parade set `flagParade: 'off'`.
