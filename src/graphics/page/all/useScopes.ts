'use client';
import { useMemo } from 'react';

import { buildScopes, openingScope, Scope } from './scopes';

import { buildEventStagesFromAssignments } from '@/components/setup/utils/buildEventStagesFromAssignments';
import { useEntrySongs } from '@/hooks/useEntrySongs';
import { useCountriesStore } from '@/state/countriesStore';
import { createStageComparator } from '@/state/scoreboard/helpers';
import { isFinalStage } from '@/state/scoreboard/qualifiersAmount';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * Who the open contest has to make pictures for: its stages from the running
 * show, or from the setup before one. Never the sample contest's.
 */
export function useScopes(isWinner: boolean): {
  scopes: Scope[];
  opening: Scope | undefined;
} {
  const eventStages = useScoreboardStore((s) => s.eventStages);
  const votes = useScoreboardStore((s) => s.predefinedVotes);
  const inView = useScoreboardStore(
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
    const store = useCountriesStore.getState();
    const stages = eventStages.length
      ? eventStages
      : buildEventStagesFromAssignments(
          store.getAllCountries(),
          setupStages,
          eventAssignments,
        ).eventStagesWithCountries;
    const over = eventStages.find((s) => s.isOver && isFinalStage(s));
    const scopes = buildScopes({
      participants: store.getContestParticipants(),
      songOf,
      stages,
      votes,
      final:
        over &&
        [...over.countries].sort(createStageComparator(over, votes[over.id])),
    });

    return {
      scopes,
      opening: openingScope(scopes, { stages, inView, votes, isWinner }),
    };
    // The store's other inputs to its two lists.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    eventStages,
    votes,
    inView,
    setupStages,
    eventAssignments,
    customCountries,
    entryOverrides,
    songOf,
    isWinner,
  ]);
}
