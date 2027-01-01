'use client';
import { useMemo } from 'react';

import type { OwnName } from '../templates/countryNames';

import { buildFillGroups, FillGroup } from './fillEntries';

import { getCanonicalCountry } from '@/data/countries/entryOverrides';
import { useEntrySongs } from '@/hooks/useEntrySongs';
import type { EventStage } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { createStageComparator } from '@/state/scoreboard/helpers';
import { isFinalStage } from '@/state/scoreboard/qualifiersAmount';
import { useScoreboardStore } from '@/state/scoreboardStore';

export interface FillData {
  groups: FillGroup[];
  /** The contest's own names and its custom entries, to recognise them. */
  own: OwnName[];
  /** "Eurovision 2026". */
  contestName: string;
  /** The stage numbers and points come from has a running order. */
  hasOrder: boolean;
}

/**
 * Everything the Country field can fill in, from the contest in the app. The
 * sample rows shown while nothing is running are never used: their points
 * and places are made up.
 */
export function useFillGroups(): FillData {
  const eventAssignments = useCountriesStore((s) => s.eventAssignments);
  const customCountries = useCountriesStore((s) => s.customCountries);
  const entryOverrides = useCountriesStore((s) => s.entryOverrides);
  const setupStages = useCountriesStore((s) => s.configuredEventStages);
  const contestName = useGeneralStore((s) =>
    `${s.settings.contestName} ${s.settings.contestYear}`.trim(),
  );
  const songOf = useEntrySongs();
  const running = useScoreboardStore(
    (s) =>
      s.eventStages.find((stage) => stage.id === s.viewedStageId) ||
      s.getCurrentStage(),
  );
  const stage: EventStage | undefined =
    running || setupStages.find((s) => isFinalStage(s));
  const finalStage = useScoreboardStore((s) =>
    s.eventStages.find((x) => x.isOver && isFinalStage(x)),
  );
  const finalVotes = useScoreboardStore((s) =>
    finalStage ? s.predefinedVotes[finalStage.id] : undefined,
  );
  const final = useMemo(
    () =>
      finalStage &&
      [...finalStage.countries].sort(
        createStageComparator(finalStage, finalVotes),
      ),
    [finalStage, finalVotes],
  );

  const groups = useMemo(() => {
    const store = useCountriesStore.getState();

    return buildFillGroups({
      participants: store.getContestParticipants(),
      countries: store.getAllCountries(),
      songOf,
      stage,
      final,
    });
    // The store's inputs to both lists.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventAssignments, customCountries, entryOverrides, songOf, stage, final]);
  const own = useMemo(
    () => [
      ...customCountries.map(({ code, name }) => ({ code, name })),
      ...Object.entries(entryOverrides).flatMap(([code, override]) =>
        override.name && getCanonicalCountry(code)
          ? [{ code, name: override.name }]
          : [],
      ),
    ],
    [customCountries, entryOverrides],
  );

  const hasOrder = !!stage?.runningOrder?.length;

  return useMemo(
    () => ({ groups, own, contestName, hasOrder }),
    [groups, own, contestName, hasOrder],
  );
}
