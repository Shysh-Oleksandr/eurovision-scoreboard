import { hasNoPoints } from '@/flagParade/rules';
import { getTotalQualifiersAmount } from '@/helpers/qualifierTargetResolution';
import type { EventStage } from '@/models';
import { playHaptic } from '@/native/haptics';
import { type GeneralState, useGeneralStore } from '@/state/generalStore';
import { isRankingDraw } from '@/state/scoreboard/pickedDraw';
import { isFinalStage } from '@/state/scoreboard/qualifiersAmount';
import { resolveStagePointsSystem } from '@/state/scoreboard/stageOverrides';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * "Just pick the 10 qualifiers" / "Give points instead": Settings' Pick the
 * qualifiers, offered on the board before a stage's first point
 * (docs/simulation-column-layout.md §7).
 */

/** Nothing is on the stage's board yet: no point, no qualifier. */
export const isStageUntouched = (
  stage: EventStage,
  board: Pick<
    ScoreboardState,
    'votingCountryIndex' | 'votingPointsIndex' | 'televotingProgress'
  >,
): boolean =>
  hasNoPoints(stage, board) &&
  !stage.countries.some((country) =>
    country.qualifiedFromStageIds?.includes(stage.id),
  );

/**
 * Which way the stage on the board can switch, or null when the choice isn't
 * the fan's to make here (spec §2's table).
 */
export const getQualifierChoice = (
  board: ScoreboardState,
  general: Pick<
    GeneralState,
    'settings' | 'pointsSystem' | 'televotePointsSystem'
  >,
): 'pick' | 'give' | null => {
  const stage = board.getCurrentStage();

  if (!stage || isFinalStage(stage) || board.realShow) return null;
  if (board.viewedStageId && board.viewedStageId !== stage.id) return null;
  // The stage's own choice stands over the setting.
  if (stage.overrides?.pickQualifiers !== undefined) return null;
  if (!isStageUntouched(stage, board)) return null;

  const places = getTotalQualifiersAmount(stage.qualifiesTo);

  // Everyone goes through: nobody to pick.
  if (places <= 0 || places >= stage.countries.length) return null;

  const { isPickQualifiersMode, enablePredefinedVotes } = general.settings;

  if (isPickQualifiersMode) {
    // A replay keeps its votes, and the board can't award a ranking draw's.
    return board.isReplayingSavedVotes &&
      isRankingDraw(
        board.predefinedVotes[stage.id],
        resolveStagePointsSystem(stage, general),
      )
      ? null
      : 'give';
  }

  // Votes that are already there are there to be watched.
  return board.isReplayingSavedVotes ||
    (stage.overrides?.enablePredefinedVotes ?? enablePredefinedVotes)
    ? null
    : 'pick';
};

/**
 * Switches the setting, so the next semi-final follows it too. The stage's
 * votes are drawn again where they must be (`redrawForPickSetting`).
 */
export const switchQualifierChoice = (choice: 'pick' | 'give') => {
  const board = useScoreboardStore.getState();

  if (board.splitScreenQualifierModalOpen) {
    board.closeSplitScreenQualifierModal();
  }

  useGeneralStore
    .getState()
    .setSettings({ isPickQualifiersMode: choice === 'pick' });
  playHaptic({ id: 'selection' });
};
