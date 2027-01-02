# Results so far, and the stop before the televote

Broadcasts pause the jury vote now and then to show who leads, and show the
whole table before the televote. "Results so far" does both on a screen of its
own, in the board's place. It's on by default since 2026-12-28, on every theme.
Fans can also ask for it at any time of the jury vote (§3, since 2026-12-30).

Code: `src/resultsSoFar/` (when, how long, the size, the sequence) and
`src/components/simulation/columnLayout/ResultsScreen.tsx` (the screen). What
it shares with the list of lower points (docs/lower-points-list.md) is in
`src/boardScreens/` and `columnLayout/boardScreen.ts`, with the qualifiers
screen (docs/qualifiers-screen.md) too. Spec, grilling log and
the broadcast pictures: `.scratch/broadcast-moments/`; mock:
`.impeccable/mocks/recap.html`.

The same screen and store show who can still win near the end of a final's
televote (`kind: 'contenders'`, docs/contenders.md).

Never call it a recap in the interface: that's the year recap, and the song
clips at Eurovision.

## 1. When it shows

**During the vote** (`isResultsMoment`), after a voter's last points:

| Voters in the round | After |
|---|---|
| under 8 | never |
| 8–15 | half of them |
| 16 or more | every 10, if at least 6 are left |

So 10 and 20 of 35, as on air in 2026. Only for points the app gave: a
presentation or Random's whole vote. Those go through `giveWithResults`, which
compares the voter before and after. A tapped 12, Random's next value and All
juries don't, so they never bring it up. Whoever gives points that way asks for
it ("Asked for" in §3).

A televote given country by country (docs/televote-by-country.md) has them too,
by the same rule and by hand, and the title counts televotes.

**The stop**, after the last jury, comes however the points were given. It
isn't in any action: `watchForTheStop` sees the stage's `isJuryVoting` go off
with a televote to come and the same voters (a loaded contest brings its own).

| Case | During the vote | Stop |
|---|---|---|
| All juries, All at once (docs/jurors.md §10) | no | yes |
| Quick result | no | no: the stage ends in the same go, which cancels it |
| JESC 2024 reveal, Pick qualifiers, the classic layout | no | no: no board to stand in for (`hasBoardScreen`); the reveal has its own beat |
| Combined, jury only | yes | no, the results follow |
| Replay the real show | yes | yes |

## 2. The setting

`settings.resultsSoFar`, "Results so far", in Settings → The show and in the
presentation options: `off`, `stop` (only after all juries), `top3`, `top5`
(default), `top10`, `all`. Everything but `off` has the stop, which always
shows everyone. Asked for, `off` and `stop` show the top 5 (`getSizeByHand`),
so `off` means only when asked. It syncs; a value this version doesn't know means the default
(`resolveResultsSoFar`).

The dropdown's list is portaled to the body, so `Popover` leaves presses on
`[data-select-list]` alone.

## 3. The sequence (`store.ts`)

`phase` is set with the voter's last points, `open` once the screen is up.

1. **On its way:** it waits until the board has cleared the last points and
   isn't moving, and for a 12 at least 3.2 s (longer when the theme slows its
   12 down), plus 0.4 s. After 12 s it opens anyway.
2. **Up:** the board fades out, the rows come in, one light haptic. No points
   sound: nothing is given. The stop before the televote has the theme's
   `juryVoteOver` sound (docs/sound-library.md §4).
3. **Gone:** during the vote after 3 s and 0.1 s a row. The stop waits.

**How they go.** When their time is over (during the vote, and the stop in a
presentation) the rows go as they came, backwards, the leader first, and the
title fades (`going`, `useScreenExit`, `getExit`: 0.6 s for five rows, 0.8 for
everyone, faster with the presentation's speed). The board stays away until
they have gone. Nothing waits for it: the vote has gone on already, and the
next points, a list or an intro cut it. Closed by a press ("Continue to
televote" too) they only fade.

**It's only a view.** The points are on the board, and at the stop the stage is
already in its televote: the store just holds the controls back. So it's never
saved, never in the undo history, and a reload at the stop opens the televote.
`watchVote` takes it away when the vote changes. A new action that changes the
vote needs nothing.

**During the vote** a tap, Space or Random closes it and gives nothing, and
Undo only takes it away. The next vote started before it came up drops it, the
next voter's list of lower points too: `takeBoard` lets one screen at a time
have the board.

**Asked for** (`byHand.ts`): "Show results so far" in the ⋯ menu, or L. The
minimal view has no menu, so there it's only the key.

- Offered from the jury vote's first points on (`canShowByHand`), with a board
  to stand in for. Not at the stop. In the televote the same button and
  key show who can still win (docs/contenders.md §2).
- It comes at once when the board is at rest, else once the last points are
  done. In the middle of a vote those stay on the board, so only a running
  animation counts, and the title is just "Results so far" (`voted: null`).
- While the app is giving a vote in one go (the intro or the list is up, or the
  12 comes next) it comes after that vote (`isGivingVote`). After the last jury
  the stop takes over.
- It stays until L, a tap, Space, Random, Undo or the next points. In a
  presentation it closes by itself and the show goes on. The next points given
  before it's up drop it, like any other.

**At the stop:**

- "Continue to televote", Enter or Space. A tap on the screen does nothing.
  Space only works once the screen is up, so pressing it through the last 12
  doesn't skip it.
- The window (and the sheet's and stripe's line) shows who's in the lead
  (`leaderCode`), not a top 3: the whole table is next to it. The last voter
  stays for their 12 first and hands over as the results come up. After All
  juries or All at once it's the leader right away, since nobody saw the last
  one vote.
- `useVoterInfo` returns `atStop`, so the televote field isn't mounted (it
  would take the focus). The column, sheet and stripe show
  `ContinueToTelevoteButton`: filled in Present's place, or quiet while
  presenting.
- The board keeps the jury's colours and takes no taps (`is-held`).
- Undo takes back the last jury points. That's two steps of the history when
  the board has already cleared the last points (a step of its own).

`useShownVoter` keeps the voter that has just finished in the window until the
results during the vote are gone.

**Before it,** a new leader (docs/vote-popups.md): the results open once its
time is over, and it stays in the window while they're up. At the stop it
turns into "In the lead".

**After it,** in a presentation, the next voter's intro (docs/vote-intro.md).

**Presentations:** the loop waits while `isResultsBusy` and goes on with
`endedCount`. How long the screen stays follows the speed slider, at least
1.5 s during the vote and 2 s at the stop, which goes on by itself. Pause keeps
it up, also when it was only on its way; Present carries on.

## 4. The screen

- **Rows** are the board's `CountryItem` with `listRow="results"`: always the
  place, no last points and no lane kept for them, the jury's colours. In the
  board's order (`createStageComparator`), so entries level on points can stand
  in another order than on air.
- **3, 5, 10** (`fitResults`): one column in the middle of the board's place,
  up to 1.55 times the board's rows (1.45 for more than five, 1.36 on phones).
- **Everyone on desktop** and on a phone on its side: the board's columns at
  the board's size, smaller only when the title leaves too little height.
- **Everyone on a phone** (`PhoneEveryone`): always two columns, since the
  usual phone board is one column that scrolls. Rows are fitted by measuring,
  like the board's (`fitPhoneRows`), names or codes by the board's own rule
  (`namesReadWell`). Without the lane for last points, 2026's names fit at
  390px.
- **The title** is measured first; the rows get what it leaves. "countries",
  "jurors" or "voters" as in the voter window.

## 5. Entrances

The theme's list entrance (docs/lower-points-list.md §5). One that draws on
every row sets `maxRows: DRAWN_MAX_ROWS` (10); with more rows the slanted wipe
plays.

## 6. Tests

`moments.test.ts`, `fit.test.ts` (sizes, pace, entrances) and `store.test.ts`
(the sequence on the real store with fake timers: each way to end the jury
vote, undo, leaving, presentations, asked for). To look at it: replay the real 2026 final.
Bulgaria leads with 64 after 10, 121 after 20 and 204 after all 35.
