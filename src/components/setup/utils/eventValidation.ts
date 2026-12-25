import { EventStage, PointsItem, StageVotingMode } from '../../../models';

import { getQualifiersBreakdown } from './getQualifiersBreakdown';

import { getSetupStageVoters } from '@/components/setup/post-setup/defaultStageVoters';
import { GeneralState } from '@/state/generalStore';
import { resolveStagePointsSystem } from '@/state/scoreboard/stageOverrides';

interface ValidationParams {
  stages: EventStage[];
  /** Countries still in the allocation draw's "To be drawn" bucket. */
  toBeDrawnCount?: number;
}

type ValidationGeneralState = Pick<
  GeneralState,
  'settings' | 'settingsPointsSystem' | 'settingsTelevotePointsSystem'
>;

export type EventSetupValidationResult =
  | { kind: 'error'; message: string }
  | {
      kind: 'warning';
      title: string;
      description: string;
      /**
       * The stage, and how many entries each voter can give points to: the
       * warning offers that many to 1 as the stage's own points.
       */
      fewerEntries?: { stageId: string; count: number };
    }
  | null;

/**
 * A stage's own points, `count` to 1 for the jury and the televote alike
 * (lowest first, as points systems are kept; no douze).
 */
export const rankedPointsOverride = (count: number) => {
  const points: PointsItem[] = Array.from({ length: count }, (_, id) => ({
    id,
    value: id + 1,
    showDouzePoints: false,
  }));

  return {
    pointsSystem: points,
    televotePointsSystem: points.map((p) => ({ ...p })),
    splitPointsSystem: true,
    allowMultiplePointsToSameEntry: false,
  };
};

export const validateEventSetup = (
  general: ValidationGeneralState,
  params: ValidationParams,
  t: any,
): EventSetupValidationResult => {
  const { stages, toBeDrawnCount = 0 } = params;

  if (toBeDrawnCount > 0) {
    return {
      kind: 'error',
      message: t('setup.allocationDraw.validationWaiting', {
        count: toBeDrawnCount,
      }),
    };
  }

  const resolvedGeneral = {
    pointsSystem: general.settingsPointsSystem,
    televotePointsSystem: general.settingsTelevotePointsSystem,
    settings: general.settings,
  };

  // Sort stages by order
  const sortedStages = [...stages].sort((a, b) => a.order - b.order);

  // Every entry of the contest: a voter among them can't vote for itself,
  // so a stage it votes in needs one entry more than its point values (a
  // national final's voters are countries, its entries contest entries).
  const contestEntries = new Set(
    sortedStages.flatMap((stage) => stage.countries.map((c) => c.code)),
  );

  // Validate each stage
  for (const stage of sortedStages) {
    const qualifiersBreakdown = getQualifiersBreakdown(stage, sortedStages);
    const totalQualifiersFromOtherStages =
      qualifiersBreakdown?.reduce((sum, q) => sum + q.amount, 0) || 0;
    const totalParticipants =
      stage.countries.length + totalQualifiersFromOtherStages;

    if (totalParticipants === 0) {
      return {
        kind: 'error',
        message: t('setup.validation.noCountriesInStage', {
          stageName: stage.name,
        }),
      };
    }

    if (stage.votingMode !== StageVotingMode.TELEVOTE_ONLY) {
      const resolved = resolveStagePointsSystem(stage, resolvedGeneral);
      const { pointsSystem, allowMultiplePointsToSameEntry } = resolved;

      if (allowMultiplePointsToSameEntry) {
        if (totalParticipants < 2) {
          return {
            kind: 'error',
            message: t('setup.validation.participantsMustBeAtLeastTwo', {
              stageName: stage.name,
            }),
          };
        }
      } else {
        const selfVote = getSetupStageVoters(stage).some((voter) =>
          contestEntries.has(voter.code),
        );
        const minStageParticipants = pointsSystem.length + (selfVote ? 1 : 0);

        if (totalParticipants < minStageParticipants) {
          const count = totalParticipants - (selfVote ? 1 : 0);

          return {
            kind: 'warning',
            title: t('setup.eventSetupModal.confirmLowParticipantsTitle'),
            description: t(
              'setup.eventSetupModal.confirmLowParticipantsDescription',
              {
                stageName: stage.name,
                entries: totalParticipants,
                points: pointsSystem.length,
                needed: minStageParticipants,
              },
            ),
            ...(count > 0
              ? { fewerEntries: { stageId: stage.id, count } }
              : {}),
          };
        }
      }
    }

    // Validate qualifier relationships
    if (stage.qualifiesTo && stage.qualifiesTo.length > 0) {
      const totalQualifiersFromThisStage = stage.qualifiesTo.reduce(
        (sum, target) => {
          // If using rank ranges, calculate based on ranges
          if (target.minRank && target.maxRank) {
            return sum + (target.maxRank - target.minRank + 1);
          }

          // Amount-based (backward compatibility)
          return sum + target.amount;
        },
        0,
      );

      if (totalQualifiersFromThisStage > totalParticipants) {
        return {
          kind: 'error',
          message: t('setup.validation.qualifiersExceedParticipants', {
            stageName: stage.name,
          }),
        };
      }
      // Validate that qualifiers don't move to precedent stages
      for (const target of stage.qualifiesTo) {
        const targetStage = sortedStages.find(
          (s) => s.id === target.targetStageId,
        );

        if (!targetStage) {
          return {
            kind: 'error',
            message: t('setup.validation.targetStageNotFound', {
              targetStageId: target.targetStageId,
            }),
          };
        }

        if (targetStage.order <= stage.order) {
          return {
            kind: 'error',
            message: t(
              'setup.validation.qualifiersCannotMoveToPrecedentStage',
              {
                stageName: stage.name,
                targetStageName: targetStage.name,
              },
            ),
          };
        }
      }
    }
  }

  // Validate stage order uniqueness
  const orders = sortedStages.map((s) => s.order);
  const uniqueOrders = new Set(orders);

  if (orders.length !== uniqueOrders.size) {
    return {
      kind: 'error',
      message: t('setup.validation.stageOrderMustBeUnique'),
    };
  }

  return null;
};
