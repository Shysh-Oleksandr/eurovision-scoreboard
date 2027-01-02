import { pickAllQualifiersRandomly } from '../columnLayout/useQualifiers';

import { readyStage } from '@/components/setup/utils/readyStage';
import { EventStage, StageVotingMode } from '@/models';
import { useGeneralStore } from '@/state/generalStore';
import {
  QuickResultScope,
  rememberQuickResult,
} from '@/state/quickResultStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import {
  drawStageVotes,
  tallyCountryPoints,
} from '@/state/scoreboard/predefinitionActions';
import { simulateStages } from '@/state/scoreboard/simulate';
import { resolveStagePickQualifiers } from '@/state/scoreboard/stageOverrides';
import { withTypedTelevote } from '@/state/scoreboard/typedTelevote';
import {
  partializeUndoable,
  useScoreboardStore,
} from '@/state/scoreboardStore';

/*
 * Quick result (seasons spec §5): a stage's or the whole contest's result
 * from the vote engine, without watching it. The stage on the board ends the
 * way the At random buttons end it (so the votes already given stay); the
 * stages after it run in the engine (`simulate.ts`, held to the board by
 * its golden tests) and land on the board in one change. Either way it is
 * one undo step, and the board's rows rise in as on a new stage.
 *
 * Loaded on demand: it pulls in the vote engine.
 */

const store = () => useScoreboardStore.getState();

/** Whether the stage's qualifiers are picked by hand, not voted for. */
const isPickingQualifiers = (stage: EventStage) =>
  resolveStagePickQualifiers(stage, useGeneralStore.getState().settings);

/** Ends the stage on the board with the votes it holds. */
const finishStageOnTheBoard = () => {
  // A phase per pass: the jury, then the televote (or the qualifiers).
  for (let guard = 0; guard < 6; guard += 1) {
    const state = store();
    const stage = state.getCurrentStage();

    if (!stage || stage.isOver) return;

    if (
      state.juryScaleReveal?.stageId === stage.id &&
      state.juryScaleReveal.phase !== 'done' &&
      stage.isJuryVoting
    ) {
      state.finishJuryScaleRevealRandomly();
    } else if (isPickingQualifiers(stage)) {
      pickAllQualifiersRandomly();
    } else if (stage.isJuryVoting) {
      state.finishJuryVotingRandomly();
    } else {
      state.finishTelevoteVotingRandomly();
    }
  }
};

/** Runs every stage after the current one in the engine, onto the board. */
const runTheRestInTheEngine = () => {
  const state = store();
  const next = state.getNextStage();

  if (!next) return;

  // As Continue does before the next stage's setup: qualifiers in.
  if (!next.isPreparedForNextStage) state.prepareForNextStage();

  const { eventStages, predefinedVotes, typedTelevote, isReplayingSavedVotes } =
    store();
  const startIndex = eventStages.findIndex((s) => s.id === next.id);
  const votes = { ...predefinedVotes };

  // Stages that haven't started have no votes of their own yet, except in a
  // replay, whose saved votes decide them.
  if (!isReplayingSavedVotes) {
    eventStages.slice(startIndex).forEach((s) => delete votes[s.id]);
  }

  const result = simulateStages(eventStages, votes, {
    fromStageId: next.id,
    votesFor: (stage) => drawStageVotes(stage),
    // The voters and running order it would start with after Continue.
    prepareStage: readyStage,
    typedTelevote,
  });
  const last = result.stages[result.stages.length - 1];
  const countryPoints = { ...store().countryPoints };

  result.stages.slice(startIndex).forEach((stage) => {
    countryPoints[stage.id] = withTypedTelevote(
      tallyCountryPoints(stage, result.predefinedVotes[stage.id] ?? {}),
      typedTelevote[stage.id],
    );
  });

  useScoreboardStore.setState({
    eventStages: result.stages,
    predefinedVotes: result.predefinedVotes,
    countryPoints,
    currentStageId: last.id,
    winnerCountry: result.winner,
    votingCountryIndex: -1,
    votingPointsIndex: 0,
    televotingProgress:
      last.votingMode === StageVotingMode.JURY_ONLY ||
      last.votingMode === StageVotingMode.COMBINED
        ? 0
        : last.countries.length,
    showQualificationResults: false,
    shouldShowLastPoints: false,
    shouldClearPoints: true,
  });
};

/**
 * Gives the stage on the board a fresh draw before a Quick result started
 * from its stage setup: with predefined votes on, the stage hasn't had one
 * (the predefinition step is skipped), and any votes it holds are an older
 * show's. A replay keeps the votes it saved.
 */
const drawVotesForTheNewStage = () => {
  const state = store();
  const stage = state.getCurrentStage();

  if (!stage) return;
  if (state.isReplayingSavedVotes && state.predefinedVotes[stage.id]) return;

  const enablePredefined =
    stage.overrides?.enablePredefinedVotes ??
    useGeneralStore.getState().settings.enablePredefinedVotes;

  if (enablePredefined || !state.predefinedVotes[stage.id]) {
    state.predefineVotesForStage(stage);
  }
};

/**
 * Pick qualifiers mode: the semi-finals pick their qualifiers rather than
 * vote, which only the board does, so every stage left runs there, one
 * after the other, as Continue would start it.
 */
const runTheRestOnTheBoard = async () => {
  for (let guard = 0; guard < 50; guard += 1) {
    const state = store();
    const stage = state.getCurrentStage();

    if (!stage?.isOver || stage.isLastStage || !state.getNextStage()) return;

    if (!state.getNextStage()?.isPreparedForNextStage) {
      state.prepareForNextStage();
    }
    await store().continueToNextPhase();
    stopPresenting();
    drawVotesForTheNewStage();
    finishStageOnTheBoard();
  }
};

/** A running presentation would keep giving votes on top. */
const stopPresenting = () =>
  useGeneralStore.getState().setPresentationSettings({ isPresenting: false });

/** What's left of the last award on the board, cleared. */
const clearLastAwards = () => {
  const timerId = store().lastPointsResetTimerId;

  if (timerId) clearTimeout(timerId);

  useScoreboardStore.setState((state) => ({
    lastPointsResetTimerId: null,
    eventStages: state.eventStages.map((stage) =>
      stage.isOver
        ? {
            ...stage,
            countries: stage.countries.map((country) =>
              country.lastReceivedPoints === null &&
              !country.showDouzePointsAnimation
                ? country
                : {
                    ...country,
                    lastReceivedPoints: null,
                    showDouzePointsAnimation: false,
                  },
            ),
          }
        : stage,
    ),
    isLastSimulationAnimationFinished: true,
    isWinnerAnimationAlreadyDisplayed: false,
    revealData: null,
    isRevealAnimationComplete: false,
    pendingFinalRevealTelevote: null,
    viewedStageId: null,
    showAllParticipants: false,
    // The finished board rises in as on a new stage.
    startCounter: state.startCounter + 1,
  }));
};

/**
 * The result of the stage on the board (`stage`) or of every stage left
 * (`contest`), as one undo step. `fromSetup`: the stage was just started
 * from its stage setup, without its predefinition step.
 */
export const runQuickResult = async (
  scope: QuickResultScope,
  { fromSetup = false }: { fromSetup?: boolean } = {},
) => {
  stopPresenting();
  await ensureScoreboardEngine();

  if (!store().getCurrentStage()) return;

  const { temporal } = useScoreboardStore;

  temporal.getState().pause();

  // A stage started from its setup starts with its draw: Undo and Watch it
  // anyway go back to it, not before it.
  if (fromSetup) drawVotesForTheNewStage();

  const before = partializeUndoable(store());

  try {
    finishStageOnTheBoard();

    const current = store().getCurrentStage();

    // Only a stage that ended sends anyone on.
    if (scope === 'contest' && current?.isOver && !current.isLastStage) {
      if (isPickingQualifiers(current)) {
        await runTheRestOnTheBoard();
      } else {
        runTheRestInTheEngine();
      }
    }
    clearLastAwards();
  } finally {
    temporal.getState().resume();
  }

  // The whole Quick result is the one step Undo takes back.
  temporal.setState((history) => ({
    pastStates: [...history.pastStates, before].slice(-100),
    futureStates: [],
  }));

  const end = store();

  if (end.currentStageId && end.getCurrentStage()?.isOver) {
    rememberQuickResult({ scope, endStageId: end.currentStageId, before });
  }
};
