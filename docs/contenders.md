# Who can still win?

Near the end of a final's televote, once only four entries can still win, they
show on a screen of their own in the board's place, with the points each one
needs to take the lead. On by default since 2026-12-30, on every theme.

A fan asked for it (E38: "a top 4 contenders animation when four acts are
left"). It comes before the final reveal, which has only the last country and
is skipped when that one leads already.

Code: `src/contenders/` (`rules.ts`: who and when, pure; `current.ts`: with the
stage's votes, voters and points). The screen and its sequence are the results
so far's (docs/results-so-far.md), as a third kind: `kind: 'contenders'` in
`src/resultsSoFar/store.ts` and `ResultsScreen.tsx`.

## 1. Who and when

**Who** (`getContenders`): the leader, and everyone who still waits for the
televote and could pass the leader with it. An entry that has its points and
doesn't lead can't win any more. Neither can one that needs more than every
other voter's highest points (`maxTelevote`).

It only looks at the board, never at the points to come, so it can't give the
result away. The winner is always one of them.

**When** (`isContendersMoment`): the televote points that bring them from more
than four to four or fewer. On the real finals since 2016 that's four entries
in both orders of the televote (three in 2024 with the lowest points first),
with 3 or 4 countries left; `rules.test.ts` runs them all.

| Case | Shows |
|---|---|
| A final with a televote, 8 entries or more, 2 or more still waiting | yes |
| Jury only, combined, a stage that sends entries on | no |
| All countries, Quick result | no: many are done at once |
| Televote from the lowest points up | yes |
| Pick qualifiers, the classic layout | no: no board to stand in for |

**Country by country** (docs/televote-by-country.md) nobody waits for the
televote: everyone gets points until the last voter. Four or fewer can win with
11 to 26 voters left, far too early. So there it comes once at a set time, before
the last 5 voters (`isBallotContendersMoment`), if two to ten entries can still
win and there are 8 televoters or more. `contendersOf` counts only the voters
left. By hand it's offered from the last ten voters on. On the real finals: 2016
(three), 2019, 2021 and 2024 (two each); the other six are decided by then.

It isn't in any action: `watchForContenders` sees it from the stage, so
presentations, Random and typed points all have it, and so does a replay.

**The points needed** (`toLead`) are `getFinalRevealPlaces`' `winAt`, as in the
final reveal: a tie the televote would win needs one point less. They're for
the lead *as the board is now*. A leader who still waits can go further, so
the words are "to lead", not "to win".

## 2. The sequence

1. **On its way:** 2.6 s, for the points to count up and the row to move
   (`getTelevoteSettleMs`; at least 1.6 s in a fast presentation). A
   country's televote points stay on the board, so there's no clearing to wait
   for. Longer when the theme's animation for them is
   (docs/televote-animation.md §5).
2. **Up:** 4 s and 0.1 s a row after they're in, in a presentation at the
   slider's pace and at least 2.5 s. Then they go as they came.
3. A tap, Space or Random closes it and gives nothing; Undo only takes it
   away; the next points close it. The points field keeps its focus.

**Asked for:** "Show who can still win" in the ⋯ menu, or L: the results so
far's button and key, which have nothing to show in the televote
(`src/resultsSoFar/byHand.ts`). Offered in any final with a televote, whatever
its size, while two to nine entries wait (`canShowContendersByHand`), so with
up to ten rows. Not once the leader can't be caught. It comes at once when the
last row has moved, and stays until L, a tap, Space, Random or the next points;
in a presentation it closes by itself. With the setting off it's the only way.
The automatic one still comes at its own moment.

A presentation waits for it like for the results so far. `watchVote` knows
`televotingProgress`: from the lowest points up the index can stay the same.

## 3. The screen

- Board rows with `listRow="contender"`: the televote's colours, so a leader
  who's done looks done, and the place on the whole board.
- Beside each row "+105 to lead", or "In the lead" (`ContenderNeeds`, 78px of
  the row's own). `fitResults` gets it as `asideWidth`: wider rows on desktop,
  smaller ones on phones, so the names keep their room.

## 4. The setting

`settings.showContenders`, "Who can still win?", in Settings → The show, Televote,
above the final reveal. It syncs.
