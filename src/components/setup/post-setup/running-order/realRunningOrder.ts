import { useEffect, useState } from 'react';

import {
  fetchEditionHistory,
  hasEditionHistory,
  historyRunningOrder,
} from '@/data/history/editionHistory';
import { useGeneralStore } from '@/state/generalStore';

/**
 * The stage's countries in the real show's running order
 * (docs/edition-history.md): those that sang in it by their real slot, then
 * the rest (a lineup that differs from the real one) in the order they had.
 */
export const orderByRealRunningOrder = (
  codes: string[],
  realCodes: string[],
): { codes: string[]; notInShow: number } => {
  const slot = new Map(realCodes.map((code, index) => [code, index]));
  const inShow = codes
    .filter((code) => slot.has(code))
    .sort((a, b) => (slot.get(a) ?? 0) - (slot.get(b) ?? 0));
  const rest = codes.filter((code) => !slot.has(code));

  return { codes: [...inShow, ...rest], notInShow: rest.length };
};

/**
 * The real running order of the stage's round (SF1, SF2 or GF) in the
 * setup's edition, when the app has the edition's results: null for other
 * series, editions without results, and stages the real show didn't have.
 */
export const useRealRunningOrder = (stageId: string) => {
  const year = useGeneralStore((state) => state.year);
  const contestType = useGeneralStore((state) => state.settings.contestType);
  const hasHistory = contestType === 'esc' && hasEditionHistory(year);
  const [codes, setCodes] = useState<string[] | null>(null);

  useEffect(() => {
    setCodes(null);
    if (!hasHistory) return undefined;

    let cancelled = false;

    fetchEditionHistory(Number(year)).then(
      (history) => {
        if (cancelled) return;
        const round = history.rounds.find((r) => r.stage === stageId);

        setCodes(round ? historyRunningOrder(round) : null);
      },
      () => undefined,
    );

    return () => {
      cancelled = true;
    };
  }, [hasHistory, stageId, year]);

  return { year, codes };
};
