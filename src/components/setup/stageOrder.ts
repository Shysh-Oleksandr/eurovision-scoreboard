import { EventStage } from '@/models';

/** The stages in running order (the last stage always runs last). */
export const sortByOrder = (stages: EventStage[]): EventStage[] =>
  [...stages].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

export interface StageMoveResult {
  stages: EventStage[];
  /** Names of stages nobody goes to any more: they run earlier now. */
  removedTargets: string[];
}

/**
 * Moves the stage at `from` to `to` (positions in running order) and renumbers
 * every stage. A stage can only send entries to a stage that runs after it, so
 * targets that now run earlier are dropped, as in the stage editor.
 */
export const moveStage = (
  stages: EventStage[],
  from: number,
  to: number,
): StageMoveResult => {
  const ordered = sortByOrder(stages);
  const [moved] = ordered.splice(from, 1);

  ordered.splice(to, 0, moved);

  const position = new Map(ordered.map((stage, index) => [stage.id, index]));
  const removed = new Set<string>();

  const next = ordered.map((stage, index) => {
    const kept = stage.qualifiesTo?.filter((target) => {
      const runsAfter = (position.get(target.targetStageId) ?? -1) > index;

      if (!runsAfter) removed.add(target.targetStageId);

      return runsAfter;
    });

    return {
      ...stage,
      order: index,
      ...(stage.qualifiesTo ? { qualifiesTo: kept } : {}),
    };
  });

  return {
    stages: next,
    removedTargets: ordered
      .filter((stage) => removed.has(stage.id))
      .map((stage) => stage.name),
  };
};

/** How many entries a target takes: its places when set by place. */
export const targetCount = (target: {
  amount: number;
  minRank?: number;
  maxRank?: number;
}): number =>
  target.minRank !== undefined && target.maxRank !== undefined
    ? Math.max(0, target.maxRank - target.minRank + 1)
    : target.amount;
