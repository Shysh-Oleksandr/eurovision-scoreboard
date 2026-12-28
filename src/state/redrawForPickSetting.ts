import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import {
  isRankingDraw,
  settlesQualifiers,
} from '@/state/scoreboard/pickedDraw';
import {
  resolveStagePickQualifiers,
  resolveStagePointsSystem,
} from '@/state/scoreboard/stageOverrides';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * Settings' Pick qualifiers switched while a stage runs. A picked stage whose
 * ballots can't rank every place it sends on draws them N…1 (`pickedDraw.ts`),
 * and a scored stage always draws its own points; the board awards a vote by
 * its points id, so votes drawn one way can't be awarded the other. When the
 * votes the stage on the board holds don't suit the new choice, they are
 * drawn again: before any vote is on the board, with
 * the qualifiers already picked put back in their order (each pick swaps
 * votes so it ranks where it was put, as a pick always does). Votes already
 * on the board, a replay's saved votes and a finished stage stay as they
 * are.
 */

/** The stage on the board, when its votes don't suit the switch and can be drawn again. */
const needsRedraw = (wasPicking: boolean) => {
  const board = useScoreboardStore.getState();
  const stage = board.getCurrentStage();

  if (!stage || stage.isOver || board.isReplayingSavedVotes) return null;

  // A vote already on the board (jury, televote or the scale reveal) stays.
  if (
    board.votingCountryIndex > 0 ||
    board.votingPointsIndex > 0 ||
    board.televotingProgress > 0 ||
    board.juryScaleReveal?.stageId === stage.id
  ) {
    return null;
  }

  const general = useGeneralStore.getState();
  const isPicking = resolveStagePickQualifiers(stage, general.settings);
  const wasPicked = resolveStagePickQualifiers(stage, {
    isPickQualifiersMode: wasPicking,
  });

  // The stage's own choice stands over the setting: nothing changed.
  if (isPicking === wasPicked) return null;

  const votes = board.predefinedVotes[stage.id] ?? {};
  const suits = isPicking
    ? settlesQualifiers(stage, votes, board.countryPoints[stage.id] ?? {})
    : !isRankingDraw(votes, resolveStagePointsSystem(stage, general));

  return suits ? null : stage;
};

export const redrawForPickSetting = async (wasPicking: boolean) => {
  if (!needsRedraw(wasPicking)) return;

  await ensureScoreboardEngine();

  const stage = needsRedraw(wasPicking);

  if (!stage) return;

  const board = useScoreboardStore.getState();
  const order = board.qualificationOrder[stage.id] ?? {};
  const picked = Object.keys(order).sort((a, b) => order[a] - order[b]);

  // The picks come off, the stage is drawn again, then they go back.
  useScoreboardStore.setState((state) => ({
    eventStages: state.eventStages.map((s) =>
      s.id === stage.id
        ? {
            ...s,
            countries: s.countries.map((country) =>
              country.qualifiedFromStageIds?.includes(stage.id)
                ? {
                    ...country,
                    qualifiedFromStageIds: country.qualifiedFromStageIds.filter(
                      (id) => id !== stage.id,
                    ),
                  }
                : country,
            ),
          }
        : s,
    ),
    qualificationOrder: { ...state.qualificationOrder, [stage.id]: {} },
  }));

  const fresh = useScoreboardStore.getState().getCurrentStage();

  if (!fresh) return;

  useScoreboardStore.getState().predefineVotesForStage(fresh);

  for (const code of picked) {
    useScoreboardStore.getState().pickQualifier(code, { silent: true });
  }
};
