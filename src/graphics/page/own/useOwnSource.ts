import { useMemo } from 'react';

import { resolveSnapshotCountries } from '../../data/contestRows';
import type { DataBinding } from '../../model/design';
import type { OwnFacts, OwnInput } from '../../templates/own/types';

import { useContestSnapshotQuery } from '@/api/contests';

/**
 * The names of what the form's data source picked, for headings: another
 * stage of the show, or a saved contest and its stage.
 */
export function useOwnSource(
  data: DataBinding | undefined,
  facts: OwnFacts,
): OwnInput['source'] {
  const contestId = data?.source === 'contest' ? data.contestId : '';
  const { data: snapshot } = useContestSnapshotQuery(contestId, !!contestId);

  return useMemo(() => {
    if (data?.source === 'live') {
      const stage = facts.stages.find((s) => s.id === data.stageId)?.name;

      return stage ? { stage } : {};
    }
    if (data?.source !== 'contest') return {};
    const stage =
      snapshot && resolveSnapshotCountries(snapshot, data.stageId).stage?.name;

    return {
      ...(data.contestName ? { contest: data.contestName } : {}),
      ...(stage ? { stage } : {}),
    };
  }, [data, snapshot, facts.stages]);
}
