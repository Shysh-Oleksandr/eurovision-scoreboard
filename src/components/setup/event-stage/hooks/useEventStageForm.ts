import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { zodResolver } from '@hookform/resolvers/zod';

import {
  EventStage,
  QualifierTarget,
  StageVotingMode,
} from '../../../../models';

import { useCountriesStore } from '@/state/countriesStore';

// Schema for qualifier target — amount is authoritative in amount-based mode; in rank-based
// mode (both ranks set) amount is derived on save and the UI may use 0 until ranges are edited.
const qualifierTargetSchema = z
  .object({
    targetStageId: z.string().min(1, 'Target stage is required'),
    amount: z.number(),
    minRank: z.number().optional(),
    maxRank: z.number().optional(),
  })
  .superRefine((data, ctx) => {
    const rankComplete =
      data.minRank != null &&
      data.maxRank != null &&
      data.minRank >= 1 &&
      data.maxRank >= data.minRank;

    if (rankComplete) {
      return;
    }
    const rankPartial = data.minRank != null || data.maxRank != null;

    if (rankPartial) {
      return;
    }
    if (data.amount < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Amount must be at least 1',
        path: ['amount'],
      });
    }
  });

// Base schema for common fields
const eventStageSchema = z
  .object({
    id: z.string().min(1, 'Id is required'),
    name: z.string().min(1, 'Name is required'),
    order: z.number().int(),
    votingMode: z.enum(Object.values(StageVotingMode)),
    combineBy: z.enum(['points', 'ranks']).optional(),
    qualifiesTo: z.array(qualifierTargetSchema).optional(),
    eventsOrder: z.array(z.string()),
  })
  .refine(
    (data) => {
      const qualifiesTo = data.qualifiesTo || [];

      // Check for incomplete rank ranges (one rank provided but not the other)
      const hasIncompleteRanks = qualifiesTo.some(
        (target) =>
          (target.minRank && !target.maxRank) ||
          (!target.minRank && target.maxRank),
      );

      // Check for invalid rank ranges (min > max or min < 1)
      const hasInvalidRanges = qualifiesTo.some(
        (target) =>
          target.minRank &&
          target.maxRank &&
          (target.minRank < 1 || target.maxRank < target.minRank),
      );

      // Check if using rank-based qualification
      const hasRankBased = qualifiesTo.some(
        (target) => target.minRank && target.maxRank,
      );
      const hasAmountBased = qualifiesTo.some(
        (target) => !target.minRank && !target.maxRank,
      );

      // If there's any incomplete ranks, invalid ranges, or mixed qualification modes, it's invalid
      if (
        hasIncompleteRanks ||
        hasInvalidRanges ||
        (hasRankBased && hasAmountBased)
      ) {
        return false;
      }

      // If not using rank-based qualification, skip range validation
      if (!hasRankBased) {
        return true;
      }

      // Validate rank-based qualification
      const ranges = qualifiesTo
        .filter((target) => target.minRank && target.maxRank)
        .map((target) => ({
          minRank: target.minRank!,
          maxRank: target.maxRank!,
          targetStageId: target.targetStageId,
        }))
        .sort((a, b) => a.minRank - b.minRank);

      // Check for overlapping ranges
      for (let i = 0; i < ranges.length - 1; i++) {
        const current = ranges[i];
        const next = ranges[i + 1];

        if (current.maxRank >= next.minRank) {
          return false; // Overlapping ranges
        }
      }

      // Check for gaps (non-consecutive ranges)
      let expectedMinRank = 1;

      for (const range of ranges) {
        if (range.minRank !== expectedMinRank) {
          return false; // Gap in ranges
        }
        expectedMinRank = range.maxRank + 1;
      }

      return true;
    },
    {
      message:
        'Rank ranges must not overlap, must cover consecutive positions starting from rank 1, cannot be mixed with amount-based qualification, and both min and max ranks must be provided.',
      path: ['qualifiesTo'],
    },
  );

export type EventStageFormData = z.infer<typeof eventStageSchema>;

/**
 * The stage as Save would store it, as a string: equal strings mean nothing
 * changed. Qualifier targets compare by content, whatever their key order.
 */
export const stageFormFingerprint = (data: Partial<EventStageFormData>) =>
  JSON.stringify([
    data.name ?? '',
    data.votingMode ?? '',
    // Only a combined stage's method counts; ranks is the default.
    data.votingMode === StageVotingMode.COMBINED
      ? data.combineBy ?? 'ranks'
      : '',
    data.order ?? 0,
    data.eventsOrder ?? [],
    [...(data.qualifiesTo ?? [])]
      .map((target) => [
        target.targetStageId,
        target.amount,
        target.minRank ?? null,
        target.maxRank ?? null,
      ])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ]);

interface UseEventStageFormProps {
  eventStageToEdit?: EventStage;
  localEventStagesLength: number;
  isOpen: boolean;
}

export const useEventStageForm = ({
  eventStageToEdit,
  localEventStagesLength,
  isOpen,
}: UseEventStageFormProps) => {
  const isEditMode = !!eventStageToEdit;
  const configuredEventStages = useCountriesStore(
    (state) => state.configuredEventStages,
  );
  const semiFinalVotingMode = useCountriesStore(
    (state) => state.semiFinalVotingMode,
  );

  // Determine if this is the last stage (highest order)
  const isLastStage: boolean = useMemo(() => {
    if (!eventStageToEdit) return false;
    if (configuredEventStages.length === 0) return false;

    const maxOrder = Math.max(
      ...configuredEventStages.map((s) => s.order ?? 0),
    );

    return (eventStageToEdit.order ?? 0) === maxOrder;
  }, [eventStageToEdit, configuredEventStages]);

  const getDefaultOrder = () => {
    if (eventStageToEdit) {
      return eventStageToEdit.order ?? 0;
    }

    const minOrder = Math.min(
      ...configuredEventStages.map((s) => s.order ?? 0),
    );

    return minOrder - 1;
  };

  const form = useForm<EventStageFormData>({
    resolver: zodResolver(eventStageSchema),
    defaultValues: {
      id: new Date().toISOString(),
      name: '',
      order: getDefaultOrder(),
      votingMode: semiFinalVotingMode,
      qualifiesTo: [],
      eventsOrder: [],
    },
  });

  // What the form held when it was opened, to tell whether Save has
  // anything to store.
  const [openedFingerprint, setOpenedFingerprint] = useState<string | null>(
    null,
  );

  // Reset form when modal opens or eventStageToEdit changes
  useEffect(() => {
    if (!isOpen) return;

    const sortedStagesIds = [...configuredEventStages]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((s) => s.id);

    if (eventStageToEdit) {
      const values = {
        id: eventStageToEdit.id,
        name: eventStageToEdit.name,
        order: eventStageToEdit.order ?? 0,
        votingMode: eventStageToEdit.votingMode,
        combineBy: eventStageToEdit.combineBy ?? 'ranks',
        qualifiesTo: (eventStageToEdit.qualifiesTo as any) || [],
        eventsOrder: sortedStagesIds,
      };

      form.reset(values, { keepDefaultValues: false });
      setOpenedFingerprint(stageFormFingerprint(values));
    } else {
      // When creating a new stage, initialize qualifiesTo with the last stage
      // Default: 10 qualifiers for the last stage (highest order)
      // Only include entries with amount > 0 to satisfy validation
      const sortedStages = [...configuredEventStages].sort(
        (a, b) => (b.order ?? 0) - (a.order ?? 0),
      );
      const lastStage = sortedStages[0];
      const defaultQualifiesTo: QualifierTarget[] = lastStage
        ? [
            {
              targetStageId: lastStage.id,
              amount: 10,
            },
          ]
        : [];

      form.reset(
        {
          id: new Date().toISOString(),
          name: `Stage ${localEventStagesLength + 1}`,
          order: getDefaultOrder(),
          votingMode: semiFinalVotingMode,
          qualifiesTo: defaultQualifiesTo,
          eventsOrder: sortedStagesIds,
        },
        { keepDefaultValues: false },
      );
      setOpenedFingerprint(null);
    }
  }, [eventStageToEdit, isOpen, localEventStagesLength, form]);

  const onSubmit = (data: EventStageFormData) => {
    // Process qualifiesTo based on whether it's rank-based or amount-based
    const validQualifiesTo = (data.qualifiesTo || [])
      .filter((target) => {
        // For rank-based, check if ranks are valid
        if (target.minRank && target.maxRank) {
          return target.minRank >= 1 && target.maxRank >= target.minRank;
        }

        // For amount-based, check amount
        return target.amount > 0;
      })
      .map((target) => {
        // For rank-based, update amount to match the range size
        if (target.minRank && target.maxRank) {
          return {
            ...target,
            amount: target.maxRank - target.minRank + 1,
          };
        }

        return target;
      });

    return {
      id: data.id,
      name: data.name,
      order: data.order,
      qualifiesTo: validQualifiesTo,
      votingMode: data.votingMode,
      // Stored only when it isn't the default (ranks added).
      combineBy:
        data.votingMode === StageVotingMode.COMBINED &&
        data.combineBy === 'points'
          ? ('points' as const)
          : undefined,
    };
  };

  return {
    form,
    onSubmit,
    isEditMode,
    isLastStage,
    configuredEventStages,
    /** The edited stage as it was opened; null while adding a stage. */
    openedFingerprint,
  };
};
