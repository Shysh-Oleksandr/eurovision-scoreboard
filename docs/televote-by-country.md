# The televote country by country

After the juries, the televote is one total per entry. With "Country by
country" every country gives its televote 1 to 12 instead, voter by voter, and
it works like the jury vote. Off by default; fans asked for it (R6: #291, #357,
#233, #110).

Nothing new is drawn by the engine: every voter's televote ballot is there
anyway (`predefinedVotes[stage].televote`) and totals only add them up.

Code: `src/state/scoreboard/televoteGiving.ts` (the choice and whose ballots
are given now, pure), `src/state/scoreboard/ballotRound.ts` (the same on the
stores, with hooks). The actions and screens are the jury vote's. Spec and
grilling log: `.scratch/televote-by-country/`; mock:
`.impeccable/mocks/televote-by-country.html`.

## 1. The choice

- `settings.televoteGiving`: `total` (default) or `country`, in Settings → The
  show → Televote. It syncs; a value this version doesn't know means the
  default.
- `stage.overrides.televoteByCountry`: the stage's own, yes or no, from the
  stage setup's General tab. Saved with the contest. Unset follows Settings.
- `stage.televoteByCountry: true`: the running stage's televote **started** this
  way. Written with its first points.

`isTelevoteByCountry` puts them together:

| Case | Country by country |
|---|---|
| Jury and televote, Televote only | by the choice |
| Jury only, Combined (the 2004–2008 finals too) | no |
| It started so | yes, whatever the choice is by now |
| It started with totals (an entry has its televote) | no |
| Pick the qualifiers, the classic layout | no |
| A replay whose televote was typed as totals (`typedTelevote`) | no: nobody is known to have given it |

So the choice counts until the televote's first points, and can still change at
"Continue to televote". An undo back before them frees it again. A save from the
middle goes on as it was; watched again, a contest follows the choice.

The classic layout ignores the choice but still shows a round that had started:
its controls ask `useBallotChannel` too.

## 2. Whose turn it is

**Ask `ballotRound.ts`, not `stage.isJuryVoting`,** for anything that means "a
voter is giving points". `isJuryVoting` is only the phase, and stays false here:
saves, the tie-break and the voter channels read it.

- `readBallotChannel(state)` / `useBallotChannel()`: `jury`, `combined`,
  `televote`, or null (totals, or the stage is over).
- `getVoterIndex(state, channel)`: how many voters are done. In this round it's
  **`televotingProgress`**, not `votingCountryIndex`, which keeps pointing at the
  entry the totals would start with. That's why changing the choice before the
  first points needs nothing.
- `readBallotPoints(channel)`: the televote can have its own points system.
  `useGivenPointsSystem()` is for what's on the board already: the last jury's
  12 still plays when this round has begun.
- `getStageVotingCountries()` without a channel gives this round's voters in
  order, without jury-only ones and without a voter that has no televote ballot.

They take the state they're given: in a subscriber pass `before` to ask about
the state before. `getCurrentStage()` always reads the store as it is now.

## 3. Giving points

The jury's actions give them (`giveJuryPoints`, `givePredefinedJuryPoint`,
`…Grouped`, `giveRandomJuryPoints`, `finishJuryVotingRandomly`). `readRound` in
`votingActions.ts` tells them where the points, the ballots and the progress
go. `giveTelevotePoints` and `givePredefinedTelevotePoints` do nothing here, and
`finishTelevoteVotingRandomly` finishes the round.

A tapped entry rewrites the voter's televote ballot, so the stats know who gave
what.

**The end:** the last voter's points end the stage. Every entry gets
`isVotingFinished` then, as after totals. There's no last country, so no final
reveal (`getFinalRevealInfo`), and the winner or the qualifiers follow.

## 4. On screen

- Rows look as in the jury vote; the points just given have the theme's televote
  colour (`isTelevotePoints`). Half of our themes have the same one for both.
- `useVoterInfo`: phase `jury` with `isTelevote`. `isSecondRound` when the stage
  had a jury vote before: then the words say which round it is.

| Where | Second round | Televote only |
|---|---|---|
| The intro | "Televote" under the name (the flag parade's card without a number) | just the name |
| Under the voter's flag | "11th of 36 televotes" | "11th of 36 countries" |
| Results so far | "Results after 10 of 36 televotes" | "… of 36 countries" |

- The intro, the jury points setting, the popups and the results so far cover
  both rounds. The JESC 2024 countdown is the juries' alone; the televote after
  it uses the jury points setting stored under it.
- Results so far and New leader keep the jury's rhythm. No stop at the end.
- **Who can still win?** has its own moment here (docs/contenders.md §1).

## 5. Settings

What only matters for totals has `needs: TELEVOTE_TOTALS` in `settingsModel.tsx`:
who gets points first, the limit, Animate televote points, the final reveal. They
go with "Country by country", the search says what they need, and a link to one
lands on the choice.

## 6. Saves and older apps

An app version from before this opens a save from the middle of such a televote
as one of totals, and adds them to the points already given (2026 after 12
voters: 2784 televote points instead of 2088). Only saves from the middle of
this round, until that device has the new version.

## 7. Tests

`televoteGiving.test.ts` (§1's table), `src/helpers/televoteByCountry.test.ts`
(every real final since 2016 ends as with totals, by hand, undo, saves) and
`televoteByCountryScreens.test.ts` (new leaders, results, who can still win and
a whole presentation on the real finals).
