# Popups during the vote: "New leader" and "12 points from …"

On air a new leader, and every 12, gets a pop-up over the artist's reaction.
In the app they'd cover the board's rows, so they show where the app has its
camera: the voter's place (the window in the desktop column, the voter's line
on the phone's sheet, the stripe and the compact column). The theme's own
board row stands there under a title for about three seconds. New leader is on
by default since 2026-12-28, 12 points from … is off.

Code: `src/votePopups/` (the setting, the rules, the pace, the sequence) and
`src/components/simulation/columnLayout/VotePopup.tsx` (what's drawn). Spec,
grilling log and the broadcast pictures: `.scratch/broadcast-moments/`
(`spec-v2.md`, `decisions-v2.md`); mock:
`.impeccable/mocks/leader-and-douze.html`.

## 1. When they show

`settings.votePopups`: `off`, `leader` (default), `leaderAndDouze`. One
dropdown in Settings → The show, synced. Not in the presentation options: they
work by hand too.

**New leader** (`getNewLeader`): once a voter is done, whoever leads, if it
isn't who led before the voter started. The board's own order decides, ties
included. Not for the first seventh of the voters, at most five
(`getSkippedVoters`). No limit: the real 2018 final gets 13.

The board *before* the voter is worked out (the board now minus their ballot),
not remembered, so it's right after a reload or an undo in the middle of a
vote. A country tapped by hand is in the ballot by then.

**12 points from …**: 450 ms after the 12, for every voter from the first. In
another points system it's the highest value, with its own number, and only
if that value has the big animation (`getTopValueIndex`).

Both however the points were given: a presentation, Random, a tapped country.
No action knows about them: `onBoardChanged` reads the board before and after
(as the stop before the televote does).

| Case | Popups |
|---|---|
| All juries, All at once, Quick result | no |
| Combined, jury only | not after the last voter: the winner follows |
| The last jury before a televote | yes, then the stop. Not with Results so far off: the window is the televote's at once |
| Televote as totals | no: the window already shows who has just got points |
| Televote country by country | yes, the first seventh of its voters skipped again |
| JESC 2024 reveal, Pick qualifiers, the classic layout | no (`hasBoardScreen`) |

## 2. The sequence (`store.ts`)

The 12, the rows' move, **New leader**, the results so far, the next voter's
intro, their list.

1. **On its way** (`isDue`): the rows have to stand still first.
   `getSettleMs` is the theme's wait after a 12 (`getDouzeMoveDelayMs`: 1 to
   2.8 s) plus the move; while a board that teleports is still moving, it
   waits on. Not until the last points clear: that's seconds later.
2. **Up** for 3 s; in a presentation down to 1.5 s with the speed slider
   (`getLeaderMs`).
3. **Over** (`isOver`): it stays where the last voter would come back
   otherwise (the results are up, the intro hasn't started, the 12 still
   plays), until the next one takes over. `useShownVotePopup` decides that; it
   goes for good with the next change of the vote.

`useShownVoter` holds the last voter while one is on its way: some themes
clear the 12 before the rows have moved, and the next voter showed up for a
moment first.

**What waits for it** (`isNewLeaderBusy`, `afterNewLeader`): the presentation
loop, also with "Pause after animated points" off, and the results so far.
On most themes that adds nothing at the default speed, on ones whose rows
slide about a second. The 12's popup holds nothing up.

**It never takes a press.** It covers no rows, so a tap, Random or Space gives
the next points at once and `watchVote` takes it away; so does an undo. Pause
leaves it alone. It gives nothing, is never saved and never in the undo
history. No haptic of its own. New leader has the theme's `newLeader` sound
(docs/sound-library.md §4); "12 points from …" has none.

**Both for one voter:** the 12's stays until the leader's comes. The same
country keeps its row, only the title changes.

## 3. What's drawn

- **The row** is the board's `CountryItem` with `listRow="popup"`: the flag
  and the name, no place, no points. Zoomed to 46px in the window, 25px on a
  line, and brought in with the theme's list entrance
  (docs/lower-points-list.md §5), so a new entrance plays here too.
- **The title** is in the scoreboard's font. "12 points" is bold, the rest
  isn't: `<b>` in the message, since the word order differs.
- **Fitted by measuring** (`shrinkToFit`): names and titles shrink until
  they're whole, never cut, never a code. The text's own width is measured;
  `scrollWidth` rounds, and 0.3px too much draws an ellipsis.
- **In the window** it covers the picture and the caption, not the progress
  line, over the theme's background image (never its video), or the flat
  panel colour. It's marked `data-col-overlay`, so `useColumnFit` doesn't
  count it as height.
- **On a line** it's 46px in the middle, whatever the line's height; the flag
  and the name under it fade (`.dp-voter-line.is-away`), and Random, Pause and
  the points strip stay.
- **The way out** (`leaving`): once its time is over the row goes as it came,
  backwards (`getExit`), the title fades with it, and only then the background
  (or the line) gives way to the voter: 0.67 s in all, on top of its time but
  holding nothing up. The next points or an undo cut it (`cut`): a 0.2 s fade,
  since a voter who's giving points shouldn't be hidden.
- **Reduced motion:** the row fades in and out.

"From" plus a name has the wording of History's table (`history.grid.cell`):
names aren't inflected, so some miss their article ("von Vereinigtes
Königreich"). That was accepted.

## 4. Tests

`rules.test.ts` (the first voters, ties, points systems, and the real finals
from 2017 on in the replay's order) and `store.test.ts` (the sequence on the
real store with fake timers: each way to give points, a press, Undo, Pause,
the results, the stop, the intro and what the voter's place shows).

To look at it: replay the real 2025 final. Norway, the 10th jury, puts
Austria ahead. In 2026 it's the 9th, Israel, for Bulgaria.
