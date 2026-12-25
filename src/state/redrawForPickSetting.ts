import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { resolveStageDrawPoints } from '@/state/scoreboard/stageOverrides';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * Settings' Pick qualifiers switched while a stage runs. A picked stage that
 * sends on more places than one ballot reaches draws its hidden votes N…1
 * (`resolveStageDrawPoints`), and a scored stage draws its own points; the
 * board awards a vote by its points id, so votes drawn one way can't be
 * awarded the other. When the switch changes how the stage on the board
 * draws, its votes are drawn again: before any vote is on the board, with
 * the qualifiers already picked put back in their order (each pick swaps
 * votes so it ranks where it was put, as a pick always does). Votes already
 * on the board, a replay's saved votes and a finished stage stay as they
 * are.
 */

const values = (list: { value: number }[]) => list.map((p) => p.value).join();

/** Whether the switch from `wasPicking` changes how the stage on the board draws, and it can be drawn again. */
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
  const before = resolveStageDrawPoints(stage, {
    ...general,
    settings: { ...general.settings, isPickQualifiersMode: wasPicking },
  });
  const after = resolveStageDrawPoints(stage, general);

  const same =
    values(before.pointsSystem) === values(after.pointsSystem) &&
    values(before.televotePointsSystem) === values(after.televotePointsSystem);

  return same ? null : stage;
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
