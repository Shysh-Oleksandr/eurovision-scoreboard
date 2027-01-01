'use client';
import { useMemo } from 'react';

import type { OwnStage } from '../../templates/own/types';

import { buildEventStagesFromAssignments } from '@/components/setup/utils/buildEventStagesFromAssignments';
import { resolveStageOrder } from '@/components/setup/utils/readyStage';
import { useEntrySongs } from '@/hooks/useEntrySongs';
import type { EventStage } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { isFinalStage } from '@/state/scoreboard/qualifiersAmount';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** In the order they sing, the ones without a place last. */
const inOrder = (stage: EventStage, order: readonly string[]) => {
  const at = new Map(order.map((code, i) => [code, i]));

  return [...stage.countries].sort(
    (a, b) => (at.get(a.code) ?? Infinity) - (at.get(b.code) ?? Infinity),
  );
};

/**
 * The contest's stages with their entries: the running show's, or before one
 * the setup's, in the order the show would start with.
 */
export function useOwnStages(): OwnStage[] {
  const eventStages = useScoreboardStore((s) => s.eventStages);
  const viewedId = useScoreboardStore(
    (s) =>
      (
        s.eventStages.find((stage) => stage.id === s.viewedStageId) ||
        s.getCurrentStage()
      )?.id,
  );
  const setupStages = useCountriesStore((s) => s.configuredEventStages);
  const eventAssignments = useCountriesStore((s) => s.eventAssignments);
  const customCountries = useCountriesStore((s) => s.customCountries);
  const entryOverrides = useCountriesStore((s) => s.entryOverrides);
  const songOf = useEntrySongs();

  return useMemo(() => {
    const isRunning = eventStages.length > 0;
    const stages = isRunning
      ? eventStages
      : buildEventStagesFromAssignments(
          useCountriesStore.getState().getAllCountries(),
          setupStages,
          eventAssignments,
        ).eventStagesWithCountries;

    return [...stages]
      .sort((a, b) => a.order - b.order)
      .map((stage): OwnStage => {
        const targets = (stage.qualifiesTo ?? []).flatMap(
          ({ targetStageId }) =>
            stages.find((s) => s.id === targetStageId) ?? [],
        );
        const order = isRunning
          ? stage.runningOrder ?? []
          : resolveStageOrder(stage, stage.runningOrder);

        return {
          id: stage.id,
          name: stage.name,
          isRunning,
          isInView: isRunning && stage.id === viewedId,
          isOver: isRunning && !!stage.isOver,
          goesTo: [...new Set(targets.map((s) => s.name))],
          toFinal: targets.length > 0 && targets.every(isFinalStage),
          entries: inOrder(stage, order).map(({ code, name, flag }) => ({
            code,
            name,
            ...(flag ? { flag } : {}),
            ...songOf(code),
          })),
        };
      });
    // The store's other inputs to `getAllCountries`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    eventStages,
    viewedId,
    setupStages,
    eventAssignments,
    customCountries,
    entryOverrides,
    songOf,
  ]);
}
