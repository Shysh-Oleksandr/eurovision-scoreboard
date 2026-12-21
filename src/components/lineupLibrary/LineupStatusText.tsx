'use client';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { useOpenOfficialLineup } from './useOpenOfficialLineup';

import { useMySuggestionsQuery } from '@/api/lineupLibrary';
import { useAuthStore } from '@/state/useAuthStore';
import type { MySuggestion, SuggestionStatus } from '@/types/lineupLibrary';

/** The newest lineup suggestion made from a contest, if any. */
export const useLineupSuggestion = (
  contestId: string | undefined,
): MySuggestion | null => {
  const user = useAuthStore((state) => state.user);
  const { data } = useMySuggestionsQuery(!!user && !!contestId);

  return useMemo(() => {
    const [latest] = (data ?? [])
      .filter((s) => s.kind === 'lineup' && s.sourceContestId === contestId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return latest ?? null;
  }, [data, contestId]);
};

/** Where the newest lineup suggestion made from a contest stands. */
export const useLineupSuggestionStatus = (
  contestId: string | undefined,
): SuggestionStatus | null => useLineupSuggestion(contestId)?.status ?? null;

/**
 * Where a contest suggested as a real lineup stands, as words in its facts
 * line: suggested, chosen as the official lineup (the one accent words, a
 * link that opens the official lineup), another lineup was chosen, not
 * chosen. Never a pill.
 */
const LineupStatusText = ({
  contestId,
  className = '',
}: {
  contestId: string | undefined;
  className?: string;
}) => {
  const t = useTranslations('lineupLibrary.status');
  const suggestion = useLineupSuggestion(contestId);
  const openLineup = useOpenOfficialLineup();
  const status = suggestion?.status;

  if (!status) return null;

  if (status === 'official' && suggestion.officialId) {
    const { officialId } = suggestion;

    return (
      <button
        type="button"
        onClick={() => openLineup(officialId)}
        className={`whitespace-nowrap font-bold underline decoration-1 underline-offset-2 ${className}`}
        style={{ color: 'color-mix(in oklch, var(--accent) 70%, white)' }}
      >
        {t(status)}
      </button>
    );
  }

  return (
    <span
      className={`whitespace-nowrap ${
        status === 'official' ? 'font-bold' : 'text-white/60'
      } ${className}`}
      style={
        status === 'official'
          ? { color: 'color-mix(in oklch, var(--accent) 70%, white)' }
          : undefined
      }
    >
      {t(status)}
    </span>
  );
};

export default LineupStatusText;
