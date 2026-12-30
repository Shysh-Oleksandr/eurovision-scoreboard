# Quick result

A stage's or the whole contest's result from the vote engine, without
watching it (GLOSSARY: Quick result). It is Phase 1 of the seasons work
(`.scratch/seasons/spec.md` §5), and the engine underneath is what seasons
will use to settle national finals that aren't open.

## 1. Where it is

- **Stage setup** (`PostSetupModal`, `StageSetupFooter`; behind Order and
  voters since 2026-12-29, docs/first-visit.md §3): a surface
  "Quick result" button between Cancel and Start. With a stage after this
  one it opens a menu: **This stage** (the stage ends, then the next stage's
  setup opens as usual) and **The whole contest** (every stage left, straight
  to the winner). On the last stage it runs at once. Phones show the icon
  only. Both save the setup's drafts first, exactly as Start does
  (`commitAndThen`), then `EventSetupModal.onPostSetupQuickResult` starts the
  stage (`closeAndStartEvent` or `continueToNextPhase`) and runs it.
- **The simulation's ⋯** (`SimHeader`): **Get this stage's result**, and
  **Get the whole contest's result** while another stage follows, under
  Start over, while a stage runs and the final reveal isn't on screen. Its
  hint says whether votes were already given ("Keeps the votes already given
  and fills in the rest").
- **Watch it anyway**: in the results panel (column, sheet, stripe) and the
  winner popup, while the board shows a Quick result.

## 2. How it runs (`components/simulation/quickResult/runQuickResult.ts`)

Loaded on demand (it pulls in the vote engine).

- **The stage on the board** ends the way the At random buttons end it:
  `finishJuryVotingRandomly`, then `finishTelevoteVotingRandomly`, or
  `pickAllQualifiersRandomly` in Pick qualifiers mode, or
  `finishJuryScaleRevealRandomly` when the jury scale reveal holds the stage.
  So the votes already on the board stay, and the stage's drawn votes
  (`predefinedVotes`) decide the rest.
- **The stages after it** (whole contest) run in the engine,
  `state/scoreboard/simulate.ts`: `prepareForNextStage` puts the next
  stage's qualifiers in, then `simulateStages` runs every stage left with
  - their voters as their stage setup would open with them
    (`getDefaultStageVoters`, `post-setup/defaultStageVoters.ts`, shared with
    the stage setup's form), unless the stage already has its own. The
    stage setup's Start keeps a stage's voters in the setup only when the
    user changed them (`votersToKeepInSetup`, 2026-12-24): defaults follow
    the entries, so a stage filled by qualifiers votes with this show's
    qualifiers after a Restart or Next year, not the last show's. So
    anything that reads a setup stage's voters goes through
    `getSetupStageVoters` (its list, else the defaults in the running order
    being saved): `startEventFromSetup` gives the first stage those, and the
    votes matrix shows them; reading `votingCountries` alone gives no voters
    and a stage where nobody scores;
  - votes from `drawStageVotes` (`predefinitionActions.ts`, the same draw as
    `predefineVotesForStage`). Votes a later stage holds are dropped first,
    since they belong to an older show, except in a replay
    (`isReplayingSavedVotes`), whose saved votes decide it.

  The result lands on the board in one `setState`: the stages, their votes
  and `countryPoints` (`tallyCountryPoints`), the last stage current and
  over, the winner. Only a stage that ended sends anyone on: if the stage
  on the board couldn't end (no votes to finish it with), nothing after it
  runs.
- **Pick qualifiers mode** (Settings, or a stage's own Pick the qualifiers
  switch: `resolveStagePickQualifiers`, never a stage that sends nobody on,
  whatever its id; its hidden draw ranks every entry N…1 when its own points
  can't settle the places it sends on, `pickedDraw.ts`, or those places
  would go by running order) picks the stage's qualifiers
  rather than
  voting, which only the board does, so there the stages left run on the
  board one after another (`prepareForNextStage`, `continueToNextPhase`,
  then the same finish), not in the engine.
- **From the stage setup** with predefined votes on, the predefinition step
  is skipped: the stage gets a fresh draw (`drawVotesForTheNewStage`; a
  replay keeps the votes it saved). `EventSetupModal` loads the module while
  the stage starts and the run turns an auto-started presentation off first,
  so no vote is given in between.
- **No qualifiers screen by itself** (docs/qualifiers-screen.md): the board is
  what was asked for. The results' Qualifiers button opens it.
- **No stop after the juries** (docs/results-so-far.md): the televote ends
  right after the jury vote, in the same go, which takes the stop away.
- **One undo step**: the temporal history is paused for the whole run (the
  draw, the finish, the engine, the clean-up), then the board as it was
  just after the draw (`partializeUndoable`, exported from
  `scoreboardStore.ts`) is pushed as one past state. `prepareForNextStage`
  copies the stage it marks prepared, so the history's stages stay as they
  were.
- **The finished board rises in** as on a new stage (`startCounter` + 1, the
  board's appear key); last-points timers and markers are cleared.

## 3. Watch it anyway (`state/quickResultStore.ts`)

`rememberQuickResult` keeps the board from before the Quick result while its
result is on the board; a store subscription forgets it as soon as the
current stage changes or isn't over (Undo, Restart, Continue, leaving).
`watchQuickResult` restores that board with every stage's votes kept (later
stages replay theirs: `isReplayingSavedVotes` after a whole contest) and
starts the presentation, so the show can't end differently.

## 4. The engine and its golden tests

- `qualification.ts`: `distributeQualifiers`, who goes through from a
  finished stage and into which stage (by amount or by places, the board's
  tie-break), used by `prepareForNextStage` and the engine.
  `qualifiersAmount.ts` counts the places.
- `simulate.ts`: `simulateStages(stages, predefinedVotes, { fromStageId,
  votesFor, prepareStage })` counts each channel's voters' ballots
  (`filterVotersByChannel`), ends the stage with `handleStageEnd` and sends
  its qualifiers on.
- `simulate.golden.test.ts` runs shows on the store (the At random actions,
  stage by stage, as Continue does) and in the engine with the board's
  votes, and expects the same totals, qualifiers, lineups and winner: two
  semi-finals and a final with pre-qualifiers, five heats with a second
  chance by places, a combined semi with a jury-only final, a final alone.
  Change the board's counting or qualification and these must still pass.
- `runQuickResult.test.ts`: the stage and the whole contest end, one undo
  step, and Watch it anyway ends the same way.

## 5. Not yet

- With predefined votes on, Quick result doesn't use hand-made votes the
  stage setup would have asked for; it draws them.
- A keyboard shortcut (none in the catalog yet).
